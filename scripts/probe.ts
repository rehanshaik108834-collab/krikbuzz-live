import assert from 'node:assert/strict'
import WebSocket from 'ws'
import {monitorEventLoopDelay} from 'node:perf_hooks'
import type {Ball} from '../src/cricket/score.ts'

const origin = process.argv[2] ?? 'http://127.0.0.1:8080'
const count = Number(process.argv[3] ?? 5)
assert(Number.isInteger(count) && count > 0)
async function get(path:string){
  const r = await fetch(origin+'/api/'+path)
  assert.equal(r.status,200)
  return r.json()
}
// Compare timestamps on a monotonic timeline. A server timestamp is taken
// between request and response. Keep the narrowest interval on each side
// of the run. Never subtract an assumed half-RTT from a slow receipt.
const now=()=>performance.timeOrigin+performance.now()
async function bounds(){
  let low=-Infinity,high=Infinity
  for(let i=0;i<5;i++){
    const before=now()
    const r=await fetch(origin+'/api/health',{cache:'no-store',signal:AbortSignal.timeout(8000)})
    const after=now()
    assert.equal(r.status,200)
    assert.deepEqual(await r.json(),{status:'ok'})
    const stamp=Number(r.headers.get('x-server-time-ms'))
    assert(stamp>0,'Expected server clock header')
    low=Math.max(low,stamp-after-1)
    high=Math.min(high,stamp-before+1)
  }
  assert(low<=high,'Server clock discontinuity during calibration')
  return {low,high}
}
const beforeRun=await bounds()
const raw:number[]=[]
const hubs=new Map<string,number>()
const clients=process.argv.includes('--capacity')?100:50
const reconnect=process.argv.includes('--reconnect')
const contract=process.argv.includes('--contract')
const plain=process.argv.includes('--plain')
const requireCompression=process.argv.includes('--require-compression')
assert(!(plain&&requireCompression))
let compressed=0
const requireTwo=process.argv.includes('--two-hubs')
const [match] = await get('matches')
assert.equal(match.id,'demo')
const start:number = reconnect?Math.max(0,match.lastSeq-12):match.lastSeq
const maxLatency:number[] = []
const receipts:{seq:number,hub:string,client:number}[]=[]
const loop=monitorEventLoopDelay({resolution:10})
loop.enable()
const connectedAt=Date.now()
let ready=0,latest=start,baseline:number|undefined
const joining:number[]=[]
function receive(after:number, replayEnd?:number,client=0){
  let hub='unknown'
  const measure=replayEnd===undefined
  let synced=false
  const end=()=>replayEnd??(baseline===undefined?Infinity:baseline+count)
  return new Promise<Ball[]>((resolve,reject)=>{
    const balls:Ball[]=[]
    function markReady(){
      assert(!synced)
      synced=true
      if(++ready===clients){
        baseline=latest
        console.log({allSyncedMs:Date.now()-connectedAt,baseline,contract})
      }
    }
    const path=contract?'/ws?matchId=demo&since=':'/ws?matchId=demo&sync=1&since='
    const socket=new WebSocket(origin.replace(/^http/,'ws')+path+after,{perMessageDeflate:!plain})
    socket.on('open',()=>{
      if(contract&&measure&&after===match.lastSeq)markReady()
      if(plain)assert.equal(socket.extensions,'')
      if(requireCompression)assert.equal(socket.extensions,'permessage-deflate')
      if(measure&&socket.extensions==='permessage-deflate')compressed++
    })
    const timer=setTimeout(()=>socket.terminate(),30000+4000*count)
    if(measure)socket.on('upgrade',response=>{
      const id=String(response.headers['x-krikbuzz-hub']??'standalone')
      if(requireTwo)assert.equal(response.headers['x-krikbuzz-transport'],'redis')
      hub=id
      hubs.set(id,(hubs.get(id)??0)+1)
    })
    socket.on('error',reject)
    socket.on('close',()=>{
      clearTimeout(timer)
      if(balls.length!==end()-after)reject(Error('Incomplete stream'))
    })
    function onFrame(data:WebSocket.RawData){
      const b=JSON.parse(data.toString())
      if(measure&&b.type==='sync'){
        assert(!contract,'Unexpected sync marker on the standard URL')
        assert.equal(b.throughSeq,after+balls.length)
        markReady()
      }
      if(b.type!=='ball')return
      assert.equal(b.seq,after+balls.length+1)
      if(measure){
        latest=Math.max(latest,b.seq)
        const age=now()-b.generatedAt
        if(baseline===undefined||b.seq<=baseline)joining.push(age)
        else {
          receipts.push({seq:b.seq,hub,client})
          raw.push(Date.now()-b.generatedAt)
          maxLatency.push(age)
        }
      }
      balls.push(b)
      // Standard clients know only the pre-connect HTTP head. Require every
      // client to reach it in order before measuring the next common ball.
      if(contract&&measure&&b.seq===match.lastSeq)markReady()
      if(b.seq===end()){
        // A slow closing handshake can still deliver queued frames. Freeze the
        // completed sample before comparing it with replay and clock bounds.
        socket.off('message',onFrame)
        socket.close()
        resolve(balls)
      }
    }
    socket.on('message',onFrame)
  })
}
const streams=await Promise.all(Array.from({length:clients},(_,i)=>receive(start,undefined,i+1)))
loop.disable()
console.log({compressed,hubs:Object.fromEntries(hubs),clientLoopP99Ms:loop.percentile(99)/1e6,clientLoopMaxMs:loop.max/1e6})
if(requireTwo)assert.deepEqual([...hubs.keys()].sort(),['a','b'])
for(const stream of streams)assert.deepEqual(stream,streams[0])
assert.ok(baseline!==undefined)
assert.equal(maxLatency.length,count*clients)
assert.equal(joining.length,(baseline-start)*clients)
const replay=await receive(start,baseline+count+1)
const {balls}=await get('matches/demo/balls?since='+start)
assert.deepEqual(streams[0],replay.slice(0,streams[0].length))
assert.deepEqual(replay,balls.slice(0,replay.length))
const afterRun=await bounds()
const low=Math.max(beforeRun.low,afterRun.low),high=Math.min(beforeRun.high,afterRun.high)
console.log({rawMinMs:Math.min(...raw),rawMaxMs:Math.max(...raw),rawLate:raw.filter(x=>x>1000).length,
  beforeRun,afterRun})
assert(low<=high,'Server and client clocks drifted outside the measured uncertainty')
const lower=Math.min(beforeRun.low,afterRun.low)
const upper=Math.max(beforeRun.high,afterRun.high)
const lowerBounds=maxLatency.map(age=>Math.floor(age+lower))
for(let i=0;i<maxLatency.length;i++)maxLatency[i]=Math.ceil(maxLatency[i]+upper)
if(process.argv.includes('--trace')){
  const ranges=new Map<number,number[]>()
  receipts.forEach(({seq},i)=>{
    const values=ranges.get(seq)??[]
    values.push(maxLatency[i])
    ranges.set(seq,values)
  })
  for(const [seq,values] of ranges){
    assert.equal(values.length,clients)
    values.sort((a,b)=>a-b)
    console.log('TIMING',seq,values[0],values[Math.ceil(clients/2)-1],values.at(-1))
  }
}
for(const [index,ms] of maxLatency.entries()){
  if(ms<=1000)continue
  const lowerMs=lowerBounds[index]
  const receipt=receipts[index]
  const sameBall=maxLatency.filter((_,i)=>receipts[i].seq===receipt.seq)
  console.log({lateReceipt:receipt,lowerMs,ms,fastestPeerMs:Math.min(...sameBall),lateOnBall:sameBall.filter(x=>x>1000).length})
}
// Keep the first post-sync ball in the strict total. Separate it in the
// diagnostics to distinguish join-time bursts from later stalls.
const firstLiveSeq=baseline+1
const firstLive=maxLatency.filter((_,i)=>receipts[i].seq===firstLiveSeq)
assert.equal(firstLive.length,clients)
console.log({firstLiveClients:firstLive.length,firstLiveBestMs:Math.min(...firstLive),firstLiveWorstMs:Math.max(...firstLive)})
const lateReceipts=receipts.filter((_,i)=>maxLatency[i]>1000)
const firstLiveLate=lateReceipts.filter(r=>r.seq===firstLiveSeq).length
console.log({firstLiveSeq,firstLiveLate,laterLate:lateReceipts.length-firstLiveLate,
  affectedBalls:new Set(lateReceipts.map(r=>r.seq)).size})
maxLatency.sort((a,b)=>a-b)
const worst=Math.max(...maxLatency)
console.log({p95:maxLatency[Math.ceil(maxLatency.length*.95)-1]})
console.log({p50:maxLatency[Math.ceil(maxLatency.length*.5)-1],p99:maxLatency[Math.ceil(maxLatency.length*.99)-1],late:maxLatency.filter(ms=>ms>1000).length})
console.log({clients,receipts:maxLatency.length,start,joining:joining.length,oldestJoiningBallAgeMs:joining.length?Math.ceil(Math.max(...joining)+upper):0,bestUpperMs:Math.min(...maxLatency),end:replay.at(-1)?.seq,worstUpperMs:worst})
assert(worst<=1000 && Math.min(...maxLatency)>=0,'Latency or clock skew outside target')
