import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {connect} from 'node:net'
import WebSocket,{WebSocketServer} from 'ws'
import {fanout} from '../../src/server/fanout.ts'
import {attach,matchSocketOptions} from '../../src/server/replay.ts'
import {next,type Ball} from '../../src/cricket/score.ts'

test('ordinary and compressed sockets recover identical JSON then receive live balls',async t=>{
  const rows:Ball[]=[]
  for(let i=0;i<320;i++)rows.push(next(rows.at(-1),'1'))
  const server=createServer()
  const sockets=new WebSocketServer({server,...matchSocketOptions})
  const live=fanout()
  const captions=new Map(rows.slice(-16).map(b=>[b.seq,{line:'Delivery '+b.seq,source:'local' as const}]))
  attach(sockets,live,()=>rows.length,async(after,end)=>rows.slice(after,Math.min(after+256,end)),captions)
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
    let reads=0
    net.on('data',()=>{reads++})
    const ws=new WebSocket('ws://127.0.0.1:'+port+'/ws?matchId=demo&sync=1&since='+since,{
      perMessageDeflate:compress,createConnection:()=>net
    })
    const received:Ball[]=[]
    const lines:number[]=[]
    let flushed=0
    const closed=once(ws,'close')
    const tail=next(rows.at(-1),'4')
    ws.on('message',raw=>{
      const frame=JSON.parse(raw.toString())
      if(frame.type==='sync'){
        t.diagnostic('TCP reads through sync: '+reads+' (compressed='+compress+', since='+since+')')
        assert.equal(frame.throughSeq,rows.length)
        assert.ok(Number.isSafeInteger(frame.serverTime)&&frame.serverTime>0&&frame.serverTime<=Date.now())
        assert.deepEqual(received,rows.slice(since))
        assert.deepEqual(lines,[...captions.keys()].filter(seq=>seq>=since-2))
        assert.equal(live.size(),1)
        live.broadcast(JSON.stringify(tail),true,err=>{assert.ifError(err);flushed++})
      }else if(frame.type==='commentary'){
        lines.push(frame.seq)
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
  await read(true,320)
  await read(true,0)
})
