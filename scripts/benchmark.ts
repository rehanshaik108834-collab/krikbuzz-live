import WebSocket from 'ws'
import assert from 'node:assert/strict'
import {generate,model} from '../src/ai/commentary.ts'
import {next,type Ball} from '../src/cricket/score.ts'
import {setTimeout as sleep} from 'node:timers/promises'

const stats=(values:number[])=>{
  const sorted=[...values].sort((a,b)=>a-b)
  const pct=(p:number)=>sorted[Math.ceil(p*sorted.length)-1]
  return {n:values.length,p50:pct(.5),p95:pct(.95),max:pct(1)}
}
const api='http://127.0.0.1:8080/api/'
const sample=['0','1','2','3','4','6','Wd','Wd5','Nb','Nb4','NbB1','B','Lb','W']
if(process.argv.includes('--samples')){
  for(const [i,event] of sample.entries()){
    const b={...next(undefined,event,()=>0),seq:i+1}
    console.log(JSON.stringify({event,free:await generate(b,false),verified:await generate(b)}))
  }
  process.exit(0)
}
const live=!process.argv.includes('--baseline')
const total=Number(process.argv[2]||60)
const clients=50
const times:number[]=[],service:number[]=[],delays:number[]=[],gaps:number[]=[]
const queue:Ball[]=[],done:number[]=[],log:Ball[]=[]
let busy=false,paused=false,resumeAt=0,recoveryMs:number|null=null,peak=0
async function drain(){
  if(paused||busy)return
  busy=true
  while(!paused&&queue.length){
    const job=queue.shift()!
    const out=await generate(job)
    service.push(out.ms)
    delays.push(Date.now()-job.generatedAt)
    done.push(job.seq)
    console.log(JSON.stringify({seq:job.seq,event:job.event,...out}))
  }
  if(resumeAt && !queue.length && recoveryMs===null)recoveryMs=Date.now()-resumeAt
  busy=false
}
if(live)console.log({model,warmup:await generate(next(undefined,'4'))})
const [match]=await (await fetch(api+'matches')).json()
const start=match.lastSeq
const streams=Array.from({length:clients},(_,i)=>new Promise<void>((resolve,reject)=>{
  let seq=start
  const ws=new WebSocket('ws://127.0.0.1:8080/ws?matchId=demo&since='+start)
  ws.on('error',reject)
  ws.on('close',()=>{if(seq!==start+total)reject(Error('Early disconnect'))})
  ws.on('message',data=>{
    const ball:Ball=JSON.parse(data.toString())
    if(ball.type!=='ball')return
    assert.equal(ball.seq,++seq)
    times.push(Date.now()-ball.generatedAt)
    if(i===0){
      if(log.length)gaps.push(ball.generatedAt-log.at(-1)!.generatedAt)
      log.push(ball)
      if(live){
        if(log.length===13){
          paused=true
          setTimeout(()=>{paused=false;resumeAt=Date.now();void drain()},60000)
        }
        queue.push(ball)
        peak=Math.max(peak,queue.length)
        void drain()
      }
    }
    if(seq===start+total){ws.close();resolve()}
  })
}))
const watchdog=setTimeout(()=>{throw Error('Benchmark timeout')},total*3500+120000)
await Promise.all(streams)
while(busy||queue.length)await sleep(100)
clearTimeout(watchdog)
const {balls}=await (await fetch(api+'matches/demo/balls?since='+start)).json()
assert.deepEqual(log,balls.slice(0,total))
if(live)assert.deepEqual(done,log.map(b=>b.seq))
const capacity=live?Math.round(60000*service.length/service.reduce((a,b)=>a+b,0)):0
console.log(JSON.stringify({start,clients,live,transportMs:stats(times),interBallMs:stats(gaps),
  inferenceMs:stats(service),captionDelayMs:stats(delays),peak,recoveryMs,capacityPerMinute:capacity}))
assert(times.length===clients*total && Math.min(...times)>=0 && Math.max(...times)<=1000)
assert(Math.max(...gaps)<=3000)
if(live)assert(capacity>24 && recoveryMs!==null && recoveryMs<120000)

