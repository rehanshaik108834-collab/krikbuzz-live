import assert from 'node:assert/strict'
import WebSocket from 'ws'
import type {Ball} from './score.ts'

const origin = process.argv[2] ?? 'http://127.0.0.1:8080'
const count = Number(process.argv[3] ?? 5)
assert(Number.isInteger(count) && count > 0)
async function get(path:string){
  const r = await fetch(origin+'/api/'+path)
  assert.equal(r.status,200)
  return r.json()
}
assert.deepEqual(await get('health'),{status:'ok'})
const [match] = await get('matches')
assert.equal(match.id,'demo')
const start:number = match.lastSeq
const maxLatency:number[] = []
const connectedAt=Date.now()
let ready=0,latest=start,baseline:number|undefined
const joining:number[]=[]
function receive(after:number, replayEnd?:number){
  const measure=replayEnd===undefined
  let synced=false
  const end=()=>replayEnd??(baseline===undefined?Infinity:baseline+count)
  return new Promise<Ball[]>((resolve,reject)=>{
    const balls:Ball[]=[]
    const socket=new WebSocket(origin.replace(/^http/,'ws')+'/ws?matchId=demo&sync=1&since='+after)
    const timer=setTimeout(()=>socket.terminate(),30000+4000*count)
    socket.on('error',reject)
    socket.on('close',()=>{
      clearTimeout(timer)
      if(balls.length!==end()-after)reject(Error('Incomplete stream'))
    })
    socket.on('message',data=>{
      const b=JSON.parse(data.toString())
      if(measure&&b.type==='sync'){
        assert(!synced)
        assert.equal(b.throughSeq,after+balls.length)
        synced=true
        if(++ready===50){
          baseline=latest
          console.log({allSyncedMs:Date.now()-connectedAt,baseline})
        }
      }
      if(b.type!=='ball')return
      assert.equal(b.seq,after+balls.length+1)
      if(measure){
        latest=Math.max(latest,b.seq)
        const age=Date.now()-b.generatedAt
        if(baseline===undefined||b.seq<=baseline)joining.push(age)
        else maxLatency.push(age)
      }
      balls.push(b)
      if(b.seq===end()){socket.close();resolve(balls)}
    })
  })
}
const streams=await Promise.all(Array.from({length:50},()=>receive(start)))
for(const stream of streams)assert.deepEqual(stream,streams[0])
assert.ok(baseline!==undefined)
assert.equal(maxLatency.length,count*50)
assert.equal(joining.length,(baseline-start)*50)
const replay=await receive(start,baseline+count+1)
const {balls}=await get('matches/demo/balls?since='+start)
assert.deepEqual(replay,balls.slice(0,replay.length))
maxLatency.sort((a,b)=>a-b)
const worst=Math.max(...maxLatency)
console.log({p50:maxLatency[Math.ceil(maxLatency.length*.5)-1],p99:maxLatency[Math.ceil(maxLatency.length*.99)-1],late:maxLatency.filter(ms=>ms>1000).length})
console.log({clients:50,receipts:maxLatency.length,start,joining:joining.length,joinWorstMs:Math.max(0,...joining),bestMs:Math.min(...maxLatency),end:replay.at(-1)?.seq,worstMs:worst})
assert(worst<=1000 && Math.min(...maxLatency)>=0,'Latency or clock skew outside target')
