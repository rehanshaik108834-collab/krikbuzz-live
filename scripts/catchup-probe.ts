import assert from 'node:assert/strict'
import WebSocket from 'ws'
import {setTimeout as wait} from 'node:timers/promises'
import {recovery,type Centre,type Delivery} from '../src/client/recovery.ts'

const host=process.argv[2]??'http://127.0.0.1:8080'
const url=host+'/api/matches/demo/'
async function snapshot(){
  const r=await fetch(url+'centre',{signal:AbortSignal.timeout(5000)})
  assert.equal(r.status,200)
  const data:Centre=await r.json()
  assert.equal(data.recent[0].seq,data.current.at(-1)?.seq)
  return data.recent[0].seq
}

async function connect(from:number,end:number){
  const ws=new WebSocket(host.replace(/^http/,'ws')+'/ws?matchId=demo&since='+from+'&sync=1')
  const gap=recovery(from,end)
  let replay:Delivery[]|undefined
  const fresh:Delivery[]=[]
  try{
    await new Promise<void>((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('Timed out waiting for live play')),10000)
      ws.on('close',()=>{clearTimeout(timer);reject(Error('Disconnected'))})
      ws.on('error',reject)
      ws.on('message',raw=>{
        const event=JSON.parse(raw.toString())
        if(event.type==='sync')replay=gap.finish(event.throughSeq)
        if(event.type==='ball'&&gap.push(event)==='live'){
          fresh.push(event)
          if(replay)resolve()
        }
      })
    })
    return {replay:replay!,fresh}
  }finally{ws.close()}
}
const initial=await snapshot()
const first=await connect(initial,initial)
assert.equal(first.replay.length,0)
const from=first.fresh.at(-1)!.seq
await wait(8100)
const end=await snapshot()
assert.ok(end>=from+3)
await wait(2800) // force another ball between snapshot and socket join
const {replay,fresh}=await connect(from,end)
assert.equal(replay.length,end-from)
assert.ok(fresh.length>=2)
const {balls}=await (await fetch(url+'balls?since='+from)).json()
assert.deepEqual([...replay,...fresh],balls.slice(0,replay.length+fresh.length))
console.log({from,end,recovered:replay.length,latest:fresh.at(-1)?.seq})
