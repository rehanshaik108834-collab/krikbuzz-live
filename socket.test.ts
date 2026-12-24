import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {connect} from 'node:net'
import WebSocket,{WebSocketServer} from 'ws'
import {fanout} from './fanout.ts'
import {attach,matchSocketOptions} from './replay.ts'
import {next,type Ball} from './score.ts'

test('ordinary and compressed sockets recover identical JSON then receive live balls',async t=>{
  const rows:Ball[]=[]
  for(let i=0;i<320;i++)rows.push(next(rows.at(-1),'1'))
  const server=createServer()
  const sockets=new WebSocketServer({server,...matchSocketOptions})
  const live=fanout()
  attach(sockets,live,()=>rows.length,async(after,end)=>rows.slice(after,Math.min(after+256,end)),new Map())
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  t.after(()=>{
    for(const peer of sockets.clients)peer.terminate()
    sockets.close()
    server.close()
  })
  const addr=server.address()
  assert.ok(addr&&typeof addr==='object')
  const {port}=addr
  async function read(compress:boolean,since:number){
    const net=connect(port,'127.0.0.1')
    const ws=new WebSocket('ws://127.0.0.1:'+port+'/ws?matchId=demo&sync=1&since='+since,{
      perMessageDeflate:compress,createConnection:()=>net
    })
    const received:Ball[]=[]
    let flushed=0
    const closed=once(ws,'close')
    const tail=next(rows.at(-1),'4')
    ws.on('message',raw=>{
      const frame=JSON.parse(raw.toString())
      if(frame.type==='sync'){
        assert.equal(frame.throughSeq,rows.length)
        assert.deepEqual(received,rows.slice(since))
        assert.equal(live.size(),1)
        live.broadcast(JSON.stringify(tail),true,err=>{assert.ifError(err);flushed++})
      }else{
        received.push(frame)
        if(frame.seq===tail.seq)ws.close()
      }
    })
    await closed
    assert.equal(flushed,1)
    assert.equal(ws.extensions,compress?'permessage-deflate':'')
    assert.deepEqual(received,[...rows.slice(since),tail])
    return net.bytesRead
  }
  const plain=await read(false,308)
  const compressed=await read(true,308)
  t.diagnostic('Replay, upgrade and live frame bytes: '+plain+' plain, '+compressed+' compressed')
  assert.ok(compressed<plain/2)
  await read(true,0)
})
