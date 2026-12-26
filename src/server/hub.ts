import {createServer} from 'node:http'
import {WebSocketServer} from 'ws'
import pg from 'pg'
import {broker,channel} from './bus.ts'
import {deliveryLog} from './delivery-log.ts'
import {fanout} from './fanout.ts'
import {monitorEventLoopDelay} from 'node:perf_hooks'
import {matchSocketOptions,attach,sharedPage} from './replay.ts'
import type {Caption} from '../ai/hosted.ts'
import type {Ball} from '../cricket/score.ts'

const id=process.env.HUB_ID
if(!id||!process.env.REDIS_URL)throw Error('Hub needs HUB_ID and REDIS_URL')
const pool=new pg.Pool({max:6,options:'-c default_transaction_read_only=on',connectionTimeoutMillis:3000,query_timeout:5000})
pool.on('error',()=>console.warn('Idle database connection lost'))
async function batch(after:number,end=Number.MAX_SAFE_INTEGER):Promise<Ball[]>{
  const result=await pool.query('select ball from demo_balls where seq>$1 and seq<=$2 order by seq limit 256',[after,end])
  return result.rows.map(row=>row.ball)
}
const live=fanout(setTimeout,id==='b'?5:0)
const recent=new Map<number,Caption>()
const latest=(await pool.query('select seq,ball from demo_balls order by seq desc limit 1')).rows[0]
let cycle=latest?.ball.cycle
let worstArrival={seq:0,ms:0}
// Internal diagnostics only. A completed write measures the hub-to-proxy
// socket, including compression and scheduled pacing, not client receipt.
const writes:{seq:number,expected:number,completed:number,errors:number,maxMs:number}[]=[]
const log=deliveryLog(Number(latest?.seq??0),batch,b=>{
  const age=Date.now()-b.generatedAt
  if(age>worstArrival.ms)worstArrival={seq:b.seq,ms:age}
  const sample={seq:b.seq,expected:live.size(),completed:0,errors:0,maxMs:0}
  if(sample.expected){
    writes.push(sample)
    if(writes.length>180)writes.shift()
  }
  live.broadcast(JSON.stringify(b),true,err=>{
    if(err)sample.errors++
    else {
      sample.completed++
      sample.maxMs=Math.max(sample.maxMs,Date.now()-b.generatedAt)
    }
  })
  // Settlement and the delivery share a database transaction. Derive the
  // invalidation from that row even when the Redis notification was missed.
  if(b.ended||b.legal&&b.legalBalls%6===0||b.cycle!==cycle){
    live.broadcast(JSON.stringify({type:'leaderboard',matchId:'demo',cycle:b.cycle,settledSeq:b.seq}))
  }
  cycle=b.cycle
})
for(const row of (await pool.query('select * from demo_captions order by seq desc limit 100')).rows)
  recent.set(Number(row.seq),{line:row.line,source:row.source})
const sub=broker(process.env.REDIS_URL)
let subscribed=false
sub.on('close',()=>{subscribed=false})
sub.on('ready',()=>{
  sub.subscribe(channel).then(()=>{subscribed=true}).catch(()=>sub.disconnect(true))
})
const failed=()=>console.warn('Failed to synchronize delivery log')
sub.on('message',(_,data)=>{
  let event
  try{event=JSON.parse(data)}catch{return}
  if(event.type==='ball'){void log.receive(event).catch(failed);return}
  if(event.type==='leaderboard')return
  if(event.type==='commentary'){
    recent.set(event.seq,{line:event.line,source:event.source})
    for(const seq of recent.keys())if(seq<=log.head()-100)recent.delete(seq)
  }
  live.broadcast(data)
})
// Redis Pub/Sub has no history. Poll per hub, never per socket. Also covers
// a publisher outage while the subscriber still appears connected.
await log.refresh()
let checked=Date.now(),busy=false
setInterval(async()=>{
  if(busy)return
  busy=true
  try{await log.refresh();checked=Date.now()}catch{failed()}finally{busy=false}
},350)
const loop=monitorEventLoopDelay({resolution:10})
loop.enable()
const http=createServer((req,res)=>{
  if(req.url!=='/ready'){res.writeHead(404).end();return}
  res.writeHead(Date.now()-checked<6000?200:503,{'Content-Type':'application/json'})
  res.end(JSON.stringify({id,subscribed,seq:log.head(),worstArrival,writes,clients:sockets.clients.size,
    rssMiB:Math.round(process.memoryUsage().rss/1048576),loopP99Ms:loop.percentile(99)/1e6,loopMaxMs:loop.max/1e6}))
})
const sockets=new WebSocketServer({server:http,...matchSocketOptions})
sockets.on('headers',headers=>{
  headers.push('X-Krikbuzz-Hub: '+id,'X-Krikbuzz-Transport: '+(subscribed?'redis':'recovery'))
})
attach(sockets,live,log.head,sharedPage(batch),recent,log.refresh)
http.listen(8080,()=>console.log('Hub ready',id,log.head()))
