import {WebSocket,type WebSocketServer} from 'ws'
import type {fanout} from './fanout.ts'
import type {Ball} from './score.ts'
import type {Caption} from './hosted.ts'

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
    async function replay(){
      // The durable log doubles as the buffer. Recheck the head after each await.
      if(pos>head())await refresh()
      if(pos>head()){ws.close(1008,'Invalid cursor');return}
      while(pos<head()){
        const page=await batch(pos,head())
        if(ws.readyState!==WebSocket.OPEN)return
        if(!page.length)throw Error('history gap')
        for(const ball of page){
          if(ball.seq!==pos+1)throw Error('history gap')
          ws.send(JSON.stringify(ball))
          pos=ball.seq
        }
        while(ws.bufferedAmount>262144 && ws.readyState===WebSocket.OPEN)
          await new Promise(resolve=>setTimeout(resolve,20))
      }
      // No await between the final comparison and registration on this one event loop.
      if(ws.readyState===WebSocket.OPEN){
        const forwarded=process.env.BEHIND_CADDY==='yes'?req.headers['x-forwarded-for']:undefined
        const address=typeof forwarded==='string'?forwarded.split(',').at(-1)?.trim():undefined
        live.add(ws,address||req.socket.remoteAddress||'unknown')
        // Include late lines for deliveries received before a disconnect.
        for(const [seq,c] of recent)if(seq>=firstCaption)ws.send(JSON.stringify({type:'commentary',seq,...c}))
        if(params.get('sync')==='1')ws.send(JSON.stringify({type:'sync',throughSeq:pos}))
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
