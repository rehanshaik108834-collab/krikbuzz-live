import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {networkInterfaces} from 'node:os'
import {readFileSync} from 'node:fs'
import WebSocket,{WebSocketServer} from 'ws'
import {fanout} from '../src/server/fanout.ts'

// Run only in the disposable, network-disabled test container.
assert.equal(process.env.KB_LOOPBACK_TEST,'isolated')
assert.deepEqual(Object.keys(networkInterfaces()),['lo'])
const tc=(...args:string[])=>execFileSync('tc',['qdisc',...args])
const pause=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms))
const delayed=process.argv.includes('--wan')
// Both directions traverse loopback. Keep the same delay during handshakes,
// ordinary traffic and recovery so TCP learns the simulated path RTT.
const delay=delayed?['delay','20ms']:[]
const network=(loss:number)=>tc('replace','dev','lo','root','netem',...delay,'loss',loss+'%')
network(0)
const setting=(key:string)=>readFileSync('/proc/sys/net/ipv4/'+key,'utf8').trim()
console.log({linear:setting('tcp_thin_linear_timeouts'),minUs:setting('tcp_rto_min_us')})
const hubs=[fanout(),fanout(setTimeout,5)]
const server=new WebSocketServer({host:'127.0.0.1',port:0})
let index=0
server.on('connection',peer=>{
  const hub=hubs[index++%2]
  hub.add(peer,'loopback')
  peer.on('pong',data=>hub.acknowledge(peer,data.toString()))
  peer.on('close',()=>hub.remove(peer))
})
await once(server,'listening')
const addr=server.address()
assert.ok(addr&&typeof addr==='object')
const clients=Array.from({length:50},()=>new WebSocket('ws://127.0.0.1:'+addr.port))
await Promise.all(clients.map(c=>once(c,'open')))
await pause(100)
try {
  for(const lossMs of [0,250,450,650,810]){
    // Exercise an outage immediately after an acknowledged healthy streak.
    if(process.argv.includes('--warm'))for(let i=0;i<2;i++){
      const received=clients.map(c=>once(c,'message',{signal:AbortSignal.timeout(2000)}))
      for(const hub of hubs)hub.broadcast('warm',true)
      for(const [data] of await Promise.all(received))assert.equal(data.toString(),'warm')
      await pause(180)
    }
    const frame=JSON.stringify({type:'ball',seq:lossMs+1,padding:'x'.repeat(350)})
    const times=clients.map(async c=>{
      const [data]=await once(c,'message',{signal:AbortSignal.timeout(5000)})
      assert.equal(data.toString(),frame)
      return Math.ceil(performance.now()-start)
    })
    if(lossMs)network(100)
    const start=performance.now()
    try{
      for(const hub of hubs)hub.broadcast(frame,true)
      if(lossMs)await pause(lossMs)
    }finally{if(lossMs)network(0)}
    const ms=await Promise.all(times)
    const worst=Math.max(...ms)
    console.log({lossMs,worst,late:ms.filter(t=>t>1000).length})
    if(process.argv.includes('--strict'))assert.ok(worst<=1000)
    await pause(1200)
  }
}finally{
  tc('del','dev','lo','root')
  for(const c of clients)c.terminate()
  server.close()
}
