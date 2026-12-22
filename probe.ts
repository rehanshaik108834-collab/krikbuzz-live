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
function receive(after:number, end:number, measure:boolean){
  return new Promise<Ball[]>((resolve,reject)=>{
    const balls:Ball[]=[]
    const socket=new WebSocket(origin.replace(/^http/,'ws')+'/ws?matchId=demo&since='+after)
    const timer=setTimeout(()=>socket.terminate(),4000*(end-after+2))
    socket.on('error',reject)
    socket.on('close',()=>{
      clearTimeout(timer)
      if(balls.length!==end-after)reject(Error('Incomplete stream'))
    })
    socket.on('message',data=>{
      const b=JSON.parse(data.toString())
      if(b.type!=='ball')return
      assert.equal(b.seq,after+balls.length+1)
      if(measure)maxLatency.push(Date.now()-b.generatedAt)
      balls.push(b)
      if(b.seq===end){socket.close();resolve(balls)}
    })
  })
}
const streams=await Promise.all(Array.from({length:50},()=>receive(start,start+count,true)))
for(const stream of streams)assert.deepEqual(stream,streams[0])
const replay=await receive(start,start+count+1,false)
const {balls}=await get('matches/demo/balls?since='+start)
assert.deepEqual(replay,balls.slice(0,replay.length))
const worst=Math.max(...maxLatency)
console.log({clients:50,receipts:maxLatency.length,start,end:replay.at(-1)?.seq,worstMs:worst})
assert(worst<=1000 && Math.min(...maxLatency)>=0,'Latency or clock skew outside target')
