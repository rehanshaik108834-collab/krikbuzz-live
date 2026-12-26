import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {WebSocketServer} from 'ws'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {once} from 'node:events'

for(const [lag,size,history] of [[0,50],[1250,50],[0,100],[0,50,0],[1250,50,2]])test((history===undefined?'sync ':'contract '+history+' replay ')+size+'-client probe with a 4s clock offset and '+lag+'ms simulated age',async t=>{
  const serverTime=()=>Date.now()+4000
  const log:{seq:number,type:string,generatedAt:number}[]=[]
  const head=history??0
  for(let seq=1;seq<=head;seq++)log.push({type:'ball',seq,generatedAt:serverTime()-5000})
  const server=createServer((req,res)=>{
    res.setHeader('X-Server-Time-Ms',serverTime())
    res.end(JSON.stringify(req.url==='/api/health'?{status:'ok'}:
      req.url==='/api/matches'?[{id:'demo',lastSeq:head}]:{balls:log}))
  })
  const ws=new WebSocketServer({server})
  t.after(()=>{
    for(const peer of ws.clients)peer.terminate()
    ws.close()
    server.closeAllConnections()
    server.close()
  })
  let connections=0
  ws.on('connection',(socket,request)=>{
    if(history!==undefined)assert.equal(request.url,'/ws?matchId=demo&since=0')
    if(++connections===size+1){
      for(const row of log)socket.send(JSON.stringify(row))
      return
    }
    if(history===undefined)socket.send(JSON.stringify({type:'sync',throughSeq:0}))
    else for(const row of log)socket.send(JSON.stringify(row))
    if(connections===size)setTimeout(()=>{
      for(const seq of [head+1,head+2])log.push({type:'ball',seq,generatedAt:serverTime()-lag})
      // Deliver one extra frame immediately, before the close handshake finishes.
      for(const peer of ws.clients)for(const row of log.slice(head))peer.send(JSON.stringify(row))
    },100)
  })
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const addr=server.address()
  assert.ok(addr&&typeof addr==='object')
  const result=promisify(execFile)(process.execPath,['scripts/probe.ts','http://127.0.0.1:'+addr.port,'1','--trace',size===100?'--capacity':'',...history===undefined?[]:['--contract','--reconnect']],{timeout:12000})
  if(lag)await assert.rejects(result,(error:Error & {stdout:string})=>{
    assert.match(error.message,/Latency or clock skew outside target/)
    assert.match(error.stdout,/^TIMING \d+ \d+ \d+ \d+/m)
    assert.match(error.stdout,/firstLiveClients: 50/)
    assert.match(error.stdout,/firstLiveLate: 50,\s+laterLate: 0,\s+affectedBalls: 1/)
    return true
  })
  else {
    const {stdout}=await result
    assert.match(stdout,new RegExp('firstLiveClients: '+size+','))
    assert.match(stdout,/late: 0/)
    assert.match(stdout,/^TIMING 1 \d+ \d+ \d+/m)
    assert.match(stdout,new RegExp('receipts: '+size+','))
  }
})
