import {summaries} from './summaries.ts'
import {fanout} from './fanout.ts'
import {alerts,notify} from './wickets.ts'
import {ask} from './ask.ts'
import {setupChat,chat} from './chat.ts'
import {setupPicks,predictions,writer,persist} from './picks.ts'
import {upcoming} from './prediction.ts'
import {auth,authorize} from './auth.ts'
import {migrate} from './accounts.ts'
import {scorecard} from './card.ts'
import {dispatcher,fallback,type Caption} from './hosted.ts'
import {config} from './workers.ts'
import express from 'express'
import pg from 'pg'
import {WebSocketServer,WebSocket} from 'ws'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {next,type Ball} from './score.ts'

const db=new pg.Client()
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
// Release Compose publishes only Caddy. Trust exactly one forwarding hop.
if(process.env.BEHIND_CADDY==='yes')app.set('trust proxy',1)
const accounts=new pg.Pool()
await migrate(accounts)
app.use('/api/matches/demo/wickets',await alerts(accounts))
app.use('/api/matches/demo/ask',await ask(accounts,()=>history))
await setupPicks(db)
const enqueue=writer()
app.use('/api/matches/demo',predictions(db,accounts,()=>head!,enqueue))
app.use('/api/auth',auth(accounts))
setInterval(()=>accounts.query('delete from sessions where expires_at<=now()').catch(()=>console.warn('Session cleanup failed')),3600000).unref()
const http=createServer(app)
const sockets=new WebSocketServer({server:http,path:'/ws',maxPayload:1024})
const live=fanout()
await setupChat(accounts)
app.use('/api/matches/demo/chat',chat(accounts,message=>{
  const data=JSON.stringify({type:'chat',matchId:'demo',message})
  live.broadcast(data)
}))
const enabled=process.env.CF_BENCH_FREE==='yes'
if(enabled)config(process.env)
const reports=await summaries(accounts,summary=>live.broadcast(JSON.stringify({type:'summary',summary})),enabled)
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
let day=''
const selectLine=dispatcher(async()=>{
  day=new Date().toISOString().slice(0,10)
  const debit=await captions.query(
    'insert into caption_budget values ($1,1) on conflict(day) do update set used=caption_budget.used+1 where caption_budget.used<=6499',[day])
  return debit.rowCount===1
},async cost=>{
  await captions.query('update caption_budget set used=used-1+$2 where day=$1',[day,cost])
})
async function publish(ball:Ball){
  const value=enabled?await selectLine(ball):fallback(ball)
  await captions.query('insert into demo_captions values ($1,$2,$3)',[ball.seq,value.line,value.source])
  if(ball.seq<=head!.seq-100)return
  recent.set(ball.seq,value)
  for(const seq of recent.keys())if(seq<=head!.seq-100)recent.delete(seq)
  const data=JSON.stringify({type:'commentary',seq:ball.seq,...value})
  live.broadcast(data)
}
async function tick(){
  const previousCycle=head?.cycle
  const ball=next(head)
  const settled=await persist(db,ball,history)
  head=ball
  if(history.at(-1)?.cycle!==ball.cycle)history=[]
  history.push(ball)
  const data=JSON.stringify(ball)
  live.broadcast(data,true)
  if(settled||ball.cycle!==previousCycle){
    const update=JSON.stringify({type:'leaderboard',matchId:'demo',cycle:ball.cycle,settledSeq:ball.seq})
    live.broadcast(update)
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
app.post('/api/matches/demo/simulate',authorize(accounts,true),async(_,res)=>{
  await ensureRunning()
  res.json({matchId:'demo',running:true,lastSeq:head!.seq})
})
function cursor(value:unknown){
  const n=value==null?0:typeof value==='string'&&/^\d+$/.test(value)?Number(value):NaN
  return Number.isSafeInteger(n)&&n<=head!.seq?n:-1
}
async function batch(after:number,end:number):Promise<Ball[]>{
  const rows=await db.query('select ball from demo_balls where seq>$1 and seq<=$2 order by seq limit 256',[after,end])
  return rows.rows.map(r=>r.ball)
}
app.get('/api/matches/demo/centre',async(_,res)=>{
  const end=head!.seq
  const current=history.slice()
  const deliveries=await batch(Math.max(0,end-100),end)
  res.set('Cache-Control','no-store').json({current,recent:deliveries.reverse().map(b=>({...b,line:recent.get(b.seq)?.line}))})
})
app.get('/api/health',(_,res)=>res.set('X-Server-Time-Ms',String(Date.now())).json({status:'ok'}))
app.get('/api/matches',(_,res)=>res.json([{id:'demo',cycle:head!.cycle,innings:head!.innings,nextPrediction:upcoming(head!),lastSeq:head!.seq,score:head}]))
app.get('/api/matches/demo/scorecard',(_,res)=>{
  res.set('Cache-Control','no-store').json({cycle:head!.cycle,lastSeq:head!.seq,result:head!.result,
    reconstructed:history.some(b=>'reconstructed' in b),innings:scorecard(history)})
})
app.get('/api/matches/demo/balls',async(req,res)=>{
  let pos=cursor(req.query.since)
  if(pos<0){res.sendStatus(400);return}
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
app.use(express.static('dist'))
sockets.on('connection',(ws,req)=>{
  ws.on('error',()=>ws.terminate())
  ws.on('close',()=>live.remove(ws))
  const params=new URL(req.url!,'http://localhost').searchParams
  let pos=cursor(params.get('since'))
  if(params.get('matchId')!=='demo'||pos<0){ws.close(1008,'Invalid subscription');return}
  // Centre already supplies historical lines. Include replayed deliveries and
  // a short overlap for captions still in flight when the cursor was saved.
  const firstCaption=Math.max(1,pos-2)
  async function replay(){
    // The durable log doubles as the buffer. Recheck the head after each await.
    while(pos<head!.seq){
      const page=await batch(pos,head!.seq)
      if(ws.readyState!==WebSocket.OPEN)return
      for(const ball of page){
        if(ball.seq!==pos+1)throw Error('history gap')
        ws.send(JSON.stringify(ball))
        pos=ball.seq
      }
      while(ws.bufferedAmount>262144 && ws.readyState===WebSocket.OPEN)
        await new Promise(resolve=>setTimeout(resolve,20))
    }
    // No await between the final comparison and registration on this one event loop.
    if(ws.readyState===WebSocket.OPEN){
      const forwarded=process.env.BEHIND_CADDY==='yes'?req.headers['x-forwarded-for']:undefined
      const address=typeof forwarded==='string'?forwarded.split(',').at(-1)?.trim():undefined
      live.add(ws,address||req.socket.remoteAddress||'unknown')
      // Include late lines for deliveries received before a disconnect.
      for(const [seq,c] of recent)if(seq>=firstCaption)ws.send(JSON.stringify({type:'commentary',seq,...c}))
      if(params.get('sync')==='1')ws.send(JSON.stringify({type:'sync',throughSeq:pos}))
    }
  }
  replay().catch(()=>ws.close(1011,'Replay failed'))
})
http.listen(8080,()=>console.log('demo ready at',head!.seq))
