// Read-only contract exercise. Interrupt half the clients twice during replay.
// The last cut deliberately uses different cursors while the other half stay connected.
import assert from 'node:assert/strict'
import WebSocket from 'ws'

const site=new URL(process.argv[2]??'http://localhost:8080')
async function read(path){
  const r=await fetch(new URL('/api/matches'+path,site),{signal:AbortSignal.timeout(10000),cache:'no-store'})
  assert.equal(r.status,200)
  return r.json()
}
const head=(await read('')).find(m=>m.id==='demo').lastSeq
assert.ok(head>=20,'Wait for 20 stored balls before running')
const start=head-18
const streams=Array.from({length:50},()=>[])
const sockets=new Set()
let end
function leg(rows,cut){
  return new Promise((resolve,reject)=>{
    const url=new URL('/ws?matchId=demo&since='+(start+rows.length),site)
    url.protocol=site.protocol==='https:'?'wss:':'ws:'
    const ws=new WebSocket(url)
    sockets.add(ws)
    let done=false
    const timeout=setTimeout(()=>ws.terminate(),45000)
    ws.once('error',reject)
    ws.once('close',()=>{
      sockets.delete(ws)
      clearTimeout(timeout)
      if(!done)reject(Error('Premature close at '+(start+rows.length)))
    })
    ws.on('message',frame=>{
      if(done)return
      try{
        const b=JSON.parse(frame.toString())
        if(b.type!=='ball')return
        assert.equal(b.seq,start+rows.length+1)
        rows.push(b)
        if(b.seq===(cut??end)){
          done=true
          if(cut)ws.terminate()
          else ws.close()
          resolve()
        }
      }catch(error){reject(error)}
    })
  })
}
try{
  const live=Promise.all(streams.slice(0,25).map(rows=>leg(rows)))
  const reconnect=Promise.all(streams.slice(25).map(async(rows,i)=>{
    await leg(rows,start+1+i%5)
    await leg(rows,start+8+i%7)
    await leg(rows)
  }))
  // Require new live balls after all final connections have received their backlog.
  const ready=async()=>{
    const deadline=Date.now()+35000
    while(streams.some(rows=>rows.length<head-start)){
      assert.ok(Date.now()<deadline,'Replay did not converge')
      await new Promise(resolve=>setTimeout(resolve,50))
    }
    end=start+Math.max(...streams.map(rows=>rows.length))+3
  }
  await Promise.all([live,reconnect,ready()])
  const {balls}=await read('/demo/balls?since='+start)
  const expected=balls.slice(0,end-start)
  assert.equal(expected.length,end-start)
  for(const rows of streams)assert.deepEqual(rows,expected)
  console.log({start,end,continuous:25,reconnected:25,interruptions:50,verified:streams.length*expected.length})
}finally{
  for(const ws of sockets)ws.terminate()
}
