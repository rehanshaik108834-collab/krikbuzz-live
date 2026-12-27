import {publisher} from './bus.ts'
import {matchSocketOptions,attach} from './replay.ts'
import {summaries} from './summaries.ts'
import {fanout} from './fanout.ts'
import {alerts,notify} from './wickets.ts'
import {ask} from './ask.ts'
import {setupChat,chat} from './chat.ts'
import {setupPicks,predictions,writer,persist} from './picks.ts'
import {upcoming} from '../cricket/prediction.ts'
import {auth,authorize} from './auth.ts'
import {archiveProbeActivity,migrate} from './accounts.ts'
import {scorecard} from '../cricket/card.ts'
import {dispatcher,fallback,type Caption} from '../ai/hosted.ts'
import {config} from '../ai/workers.ts'
import express from 'express'
import pg from 'pg'
import {WebSocketServer} from 'ws'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {next,type Ball} from '../cricket/score.ts'

// A blocked write must fail before it can leave an apparently healthy frozen demo.
// Restart from the committed head, including when a write acknowledgement was lost.
const db=new pg.Client({connectionTimeoutMillis:6000,query_timeout:10000,statement_timeout:8000})
await db.connect()
db.on('error',err=>{console.error(err.message);process.exit(1)})
// Exactly one writer for demo. Its entire restart state lives on the latest row.
if(!(await db.query('select pg_try_advisory_lock(17701) as ok')).rows[0].ok)
  throw Error('demo already running')
await db.query('create table if not exists demo_balls(seq bigint primary key, ball jsonb not null)')
let head:Ball|undefined=(await db.query('select ball from demo_balls order by seq desc limit 1')).rows[0]?.ball
// Restore only the latest contest. Older rows remain immutable for since= replay.
let history:Ball[]=[]
if(head){
  const rows=await db.query(`select ball from demo_balls where seq >= (
    select coalesce(max(seq),0)+1 from (
      select seq,ball from demo_balls order by seq desc limit 512
    ) recent where (ball->>'cycle')::int <> $1
  ) order by seq`,[head.cycle])
  let prev:Ball|undefined
  for(const {ball} of rows.rows){
    if(ball.cycle!==head.cycle)continue
    if(ball.batter===undefined){
      // Day-one rows had no player data or free hits. Reconstruct the order only.
      const rebuilt:Ball=next(prev,ball.event,()=>0)
      Object.assign(ball,{...rebuilt,...ball,nextFreeHit:false,dismissal:ball.event==='W'?'Out':null,reconstructed:true})
    }
    history.push(ball)
    prev=ball
  }
  head=history.at(-1)
}
const app=express()
app.disable('x-powered-by')
app.use('/api',(_,res,next)=>{res.set('Cache-Control','no-store');next()})
// Release Compose publishes only Caddy. Trust exactly one forwarding hop.
if(process.env.BEHIND_CADDY==='yes')app.set('trust proxy',1)
const accounts=new pg.Pool()
accounts.on('error',()=>console.warn('Idle API database connection lost'))
// Long public history reads must never queue ahead of the simulator's inserts.
const readers=new pg.Pool({max:4,options:'-c default_transaction_read_only=on',connectionTimeoutMillis:5000,query_timeout:10000})
readers.on('error',()=>console.warn('Idle history connection lost'))
await migrate(accounts)
app.use('/api/matches/demo/wickets',await alerts(accounts))
app.use('/api/matches/demo/ask',await ask(accounts,()=>history))
await setupPicks(db)
const enqueue=writer()
app.use('/api/matches/demo',predictions(db,accounts,()=>head!,enqueue))
app.use('/api/auth',auth(accounts))
setInterval(()=>accounts.query('delete from sessions where expires_at<=now()').catch(()=>console.warn('Session cleanup failed')),3600000).unref()
const http=createServer(app)
const sockets=process.env.REDIS_URL?null:new WebSocketServer({server:http,...matchSocketOptions})
const live=fanout()
const broadcast=publisher(process.env.REDIS_URL,live.broadcast)
await setupChat(accounts)
await archiveProbeActivity(accounts)
app.use('/api/matches/demo/chat',chat(accounts,message=>{
  const data=JSON.stringify({type:'chat',matchId:'demo',message})
  broadcast(data)
}))
const enabled=process.env.CF_BENCH_FREE==='yes'
if(enabled)config(process.env)
const reports=await summaries(accounts,summary=>broadcast(JSON.stringify({type:'summary',summary})),enabled)
app.get('/api/matches/demo/summaries',async(_,res)=>{
  res.set('Cache-Control','no-store').json({summaries:await reports.latest()})
})
const captions=new pg.Client()
await captions.connect()
await captions.query('create table if not exists caption_budget(day date primary key, used numeric not null)')
await captions.query('create table if not exists demo_captions(seq bigint primary key, line text not null, source text not null)')
const recent=new Map<number,Caption>()
for(const row of (await captions.query('select * from demo_captions order by seq desc limit 100')).rows)
  recent.set(Number(row.seq),{line:row.line,source:row.source})
const generateLine=dispatcher(async day=>{
  const debit=await captions.query(
    'insert into caption_budget values ($1,1) on conflict(day) do update set used=caption_budget.used+1 where caption_budget.used<=6499',[day])
  return debit.rowCount===1
},async(cost,day)=>{
  await captions.query('update caption_budget set used=used-1+$2 where day=$1',[day,cost])
},undefined,Date.now,reason=>console.warn('Caption fallback',reason))
async function publish(ball:Ball){
  const value=enabled?await generateLine(ball):fallback(ball)
  await captions.query('insert into demo_captions values ($1,$2,$3)',[ball.seq,value.line,value.source])
  if(ball.seq<=head!.seq-100)return
  recent.set(ball.seq,value)
  for(const seq of recent.keys())if(seq<=head!.seq-100)recent.delete(seq)
  const data=JSON.stringify({type:'commentary',seq:ball.seq,...value})
  broadcast(data)
}
// Snapshot before the first tick so recovery never races new requests.
// Repair the same window sent on WebSocket joins, newest first.
async function recoverCaptions(){
  const {rows}=await captions.query('select ball from demo_balls where seq<=$1 order by seq desc limit 100',[head?.seq??0])
  for(const {ball} of rows){
    if(ball.batter!==undefined&&!recent.has(ball.seq))await publish(ball)
  }
}
void recoverCaptions().catch(()=>console.warn('Caption recovery failed'))
let lastCommit=performance.now()
async function tick(){
  const previousCycle=head?.cycle
  const ball=next(head)
  const settled=await persist(db,ball,history)
  lastCommit=performance.now()
  head=ball
  if(history.at(-1)?.cycle!==ball.cycle)history=[]
  history.push(ball)
  const data=JSON.stringify(ball)
  broadcast(data,true)
  if(settled||ball.cycle!==previousCycle){
    const update=JSON.stringify({type:'leaderboard',matchId:'demo',cycle:ball.cycle,settledSeq:ball.seq})
    broadcast(update)
  }
  if(ball.event==='W')void notify(accounts,ball).catch(()=>console.warn('Wicket alert unavailable',ball.seq))
  if(ball.ended)void reports.finish(history.filter(b=>b.innings===ball.innings))
    .catch(()=>console.warn('Summary storage failed',ball.seq))
  void publish(ball).catch(()=>console.warn('Caption storage failed',ball.seq))
  setTimeout(()=>enqueue(tick).catch(fatal),Math.max(0,ball.generatedAt+2500-Date.now()))
}
function fatal(e:unknown){console.error(e);process.exit(1)}
void reports.recover().catch(()=>console.warn('Summary recovery failed'))
let started:Promise<void>|undefined
function ensureRunning(){return started??=tick()}
await ensureRunning()
setInterval(()=>{
  if(performance.now()-lastCommit>15000)fatal(new Error('Delivery writer stalled'))
},2500).unref()
app.post('/api/matches/demo/simulate',authorize(accounts,true),async(_,res)=>{
  await ensureRunning()
  res.json({matchId:'demo',running:true,lastSeq:head!.seq})
})
function cursor(value:unknown){
  const n=value==null?0:typeof value==='string'&&/^\d+$/.test(value)?Number(value):NaN
  return Number.isSafeInteger(n)&&n<=head!.seq?n:-1
}
async function batch(after:number,end:number):Promise<Ball[]>{
  const rows=await readers.query('select ball from demo_balls where seq>$1 and seq<=$2 order by seq limit 256',[after,end])
  return rows.rows.map(r=>r.ball)
}
app.get('/api/matches/demo/centre',async(req,res)=>{
  const end=head!.seq
  const current=history.slice()
  if(req.query.compact==='1'){
    // Snapshot before yielding. The current match is already in memory.
    const first=current[0].seq,after=Math.max(0,end-100)
    const older=first>after+1?await batch(after,first-1):[]
    const deliveries=older.concat(current)
    const lines=Object.fromEntries(deliveries.slice(-100).map(b=>[b.seq,recent.get(b.seq)?.line]))
    res.set('X-Server-Time-Ms',String(Date.now())).set('Cache-Control','no-store').json({deliveries,lines})
    return
  }
  const deliveries=await batch(Math.max(0,end-100),end)
  res.set('X-Server-Time-Ms',String(Date.now())).set('Cache-Control','no-store').json({current,recent:deliveries.reverse().map(b=>({...b,line:recent.get(b.seq)?.line}))})
})
app.get('/api/health',(_,res)=>res.set('X-Server-Time-Ms',String(Date.now())).json({status:'ok'}))
app.get('/api/matches',(_,res)=>res.json([{id:'demo',cycle:head!.cycle,innings:head!.innings,nextPrediction:upcoming(head!),lastSeq:head!.seq,score:head}]))
app.get('/api/matches/demo/scorecard',(_,res)=>{
  res.set('Cache-Control','no-store').json({cycle:head!.cycle,lastSeq:head!.seq,result:head!.result,
    reconstructed:history.some(b=>'reconstructed' in b),innings:scorecard(history)})
})
app.get('/api/matches/demo/balls',async(req,res)=>{
  let pos=cursor(req.query.since)
  if(pos<0){res.status(400).json({error:'Invalid delivery cursor.'});return}
  const end=head!.seq
  res.type('json').write('{"balls":[')
  let comma=''
  while(pos<end && !res.destroyed){
    const page=await batch(pos,end)
    if(res.destroyed)return
    pos=page.at(-1)!.seq
    if(!res.write(comma+JSON.stringify(page).slice(1,-1))){
      const abort=new AbortController()
      const stop=()=>abort.abort()
      res.once('close',stop)
      await once(res,'drain',{signal:abort.signal}).catch(stop)
      res.off('close',stop)
    }
    comma=','
  }
  res.end(']}')
})
app.use('/api',(_,res)=>{res.status(404).json({error:'API route not found.'})})
const apiFailure:express.ErrorRequestHandler=(error,_,res,next)=>{
  if(res.headersSent){next(error);return}
  const status=[400,413,415].includes(error.status)?error.status:503
  res.status(status).json({error:status===503?'Service temporarily unavailable.':'Invalid request body.'})
}
app.use('/api',apiFailure)
app.use('/assets',express.static('dist/assets',{immutable:true,maxAge:'1y'}))
app.use(express.static('dist'))
if(sockets)attach(sockets,live,()=>head!.seq,batch,recent)
http.listen(8080,()=>console.log('demo ready at',head!.seq))
