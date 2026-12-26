import {WebSocket,type WebSocketServer} from 'ws'
import type {fanout} from './fanout.ts'
import type {Ball} from '../cricket/score.ts'
import type {Caption} from '../ai/hosted.ts'

// Only public match events travel on this socket. Reuse a small dictionary
// per viewer for repetitive ball JSON. Unextended clients still get plain JSON.
export const matchSocketOptions={
  path:'/ws',maxPayload:1024,
  perMessageDeflate:{
    serverMaxWindowBits:11,clientNoContextTakeover:true,
    zlibDeflateOptions:{level:1,memLevel:4},concurrencyLimit:4
  }
}

export function attach(sockets:WebSocketServer,live:ReturnType<typeof fanout>,head:()=>number,
  batch:(after:number,end:number)=>Promise<Ball[]>,recent:Map<number,Caption>,
  refresh:()=>Promise<void>=async()=>{}){
  sockets.on('connection',(ws,req)=>{
    ws.on('error',()=>ws.terminate())
    ws.on('pong',data=>live.acknowledge(ws,data.toString()))
    ws.on('close',()=>live.remove(ws))
    const params=new URL(req.url!,'http://localhost').searchParams
    const raw=params.get('since')
    let pos=raw===null?0:/^\d+$/.test(raw)?Number(raw):-1
    if(params.get('matchId')!=='demo'||!Number.isSafeInteger(pos)||pos<0){ws.close(1008,'Invalid subscription');return}
    // Centre already supplies historical lines. Include replayed deliveries and
    // a short overlap for captions still in flight when the cursor was saved.
    const firstCaption=Math.max(1,pos-2)
    // ws deflates each message asynchronously. Without a short write batch
    // even a 1 KB reconnect can reach the TLS proxy in dozens of tiny writes.
    // Never wait for a send callback to uncork: it needs the socket to flush.
    let batched=false
    function batchWrites(){
      if(batched||!ws.extensions.includes('permessage-deflate'))return
      batched=true
      req.socket.cork()
      setTimeout(()=>req.socket.uncork(),8)
    }
    async function replay(){
      // The durable log doubles as the buffer. Recheck the head after each await.
      if(pos>head())await refresh()
      if(pos>head()){ws.close(1008,'Invalid cursor');return}
      while(ws.readyState===WebSocket.OPEN&&pos<head()){
        const page=await batch(pos,head())
        if(ws.readyState!==WebSocket.OPEN)return
        if(!page.length)throw Error('history gap')
        // Large cold replays must not monopolize the shared zlib workers.
        const compress=head()-pos<=32
        if(compress)batchWrites()
        for(const ball of page){
          if(ball.seq!==pos+1)throw Error('history gap')
          ws.send(JSON.stringify(ball),{compress})
          pos=ball.seq
        }
        if(ws.bufferedAmount>262144&&!await drainReplay(ws))return
      }
      // No await between the final comparison and registration on this one event loop.
      if(ws.readyState===WebSocket.OPEN){
        const forwarded=process.env.BEHIND_CADDY==='yes'?req.headers['x-forwarded-for']:undefined
        const address=typeof forwarded==='string'?forwarded.split(',').at(-1)?.trim():undefined
        live.add(ws,address||req.socket.remoteAddress||'unknown')
        // Include late lines for deliveries received before a disconnect.
        for(const [seq,c] of recent)if(seq>=firstCaption){
          batchWrites()
          ws.send(JSON.stringify({type:'commentary',seq,...c}))
        }
        if(params.get('sync')==='1')ws.send(JSON.stringify({type:'sync',throughSeq:pos,serverTime:Date.now()}))
      }
    }
    replay().catch(()=>ws.close(1011,'Replay failed'))
  })
}

// Share identical in-flight reads only. Cursors and backpressure stay per socket.
export function sharedPage(read:(after:number,end:number)=>Promise<Ball[]>){
  const pending=new Map<string,Promise<Ball[]>>()
  return (after:number,end:number)=>{
    const key=after+':'+end
    const existing=pending.get(key)
    if(existing)return existing
    const page=read(after,end).finally(()=>pending.delete(key))
    pending.set(key,page)
    return page
  }
}

// A suspended reader must not hold a polling timer and replay page forever.
// Measure lack of progress, allowing slow readers that are still draining.
export async function drainReplay(ws:Pick<WebSocket,'bufferedAmount'|'readyState'|'terminate'>,
  now=()=>performance.now(),pause=()=>new Promise<void>(resolve=>setTimeout(resolve,20))){
  let pending=ws.bufferedAmount
  let changed=now()
  while(ws.readyState===WebSocket.OPEN&&pending>262144){
    await pause()
    if(ws.readyState!==WebSocket.OPEN)return false
    if(ws.bufferedAmount<pending)changed=now()
    else if(now()-changed>=30000){ws.terminate();return false}
    pending=ws.bufferedAmount
  }
  return ws.readyState===WebSocket.OPEN
}
