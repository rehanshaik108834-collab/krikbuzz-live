import {WebSocket} from 'ws'

type Peer=Pick<WebSocket,'readyState'|'bufferedAmount'|'send'|'terminate'|'ping'>
// A healthy ~40 ms connection used to get a second ping before its first
// reply could arrive. Reserve the follow-ups for actual tail loss.
const intervals=[12,88,105,155,210] // 12, 100, 205, 360, 570 ms
type Schedule=(fn:()=>void,ms:number)=>void
// A burst into a shared access link can drop packets across many TCP flows.
// Stagger the hubs sharing that link, with bounded delay even on a single hub.
export function fanout(schedule:Schedule=setTimeout,offset=0,now=()=>performance.now()){
  const peers=new Map<Peer,string>()
  type Frame={data:string,flushed?:(err?:Error)=>void}
  const pending=new Map<Peer,{messages:Frame[],ballTag?:string,issued:number,due:number}>()
  function write(peer:Peer,{data,flushed}:Frame){
    if(peer.readyState!==WebSocket.OPEN)return
    if(peer.bufferedAmount>1048576)peer.terminate()
    else if(flushed)peer.send(data,flushed)
    else peer.send(data)
  }
  // A Pong confirms receipt of the preceding TCP bytes. Only an unconfirmed
  // write needs further probes to trigger recovery of a lost tail segment.
  const waiting=new Map<Peer,{tag:string,started:number}>()
  // Require two timely ball acknowledgements from every peer sharing an
  // address on this hub. New, missing or slow Pongs restore conservative pacing.
  const timely=new Map<Peer,number>()
  // A burst of recovered rows must not age a socket by multiple heartbeats.
  const unconfirmed=new Map<Peer,number>()
  let generation=0
  function trail(peer:Peer,tag:string,issued:number){
    if(peer.readyState!==WebSocket.OPEN)return
    const since=unconfirmed.get(peer)??now()
    if(now()-since>=15000){
      peer.terminate()
      return
    }
    unconfirmed.set(peer,since)
    if(waiting.has(peer))timely.delete(peer)
    waiting.set(peer,{tag,started:now()})
    function probe(index:number){
      schedule(()=>{
        if(waiting.get(peer)?.tag!==tag||peer.readyState!==WebSocket.OPEN)return
        if(!peer.bufferedAmount)peer.ping(tag)
        if(index+1<intervals.length)probe(index+1)
        else {
          // Give an outstanding tail one final chance before the next 2.5 s tick.
          // Factor in pacing and spread the timers to avoid a synchronized burst.
          const elapsed=now()-issued
          const deadline=810+Math.min(100,Math.max(0,elapsed-570)/3)
          const delay=Math.round(Math.min(240,deadline-elapsed))
          if(delay>=40)schedule(()=>{
            if(waiting.get(peer)?.tag===tag&&peer.readyState===WebSocket.OPEN&&
              !peer.bufferedAmount&&now()-issued<950)peer.ping(tag)
          },delay)
        }
        // Keep the tag until the next write so a late Pong still counts.
      },intervals[index])
    }
    probe(0)
  }
  function broadcast(data:string,pace=false,flushed?:Frame['flushed']){
    const issued=now()
    const frame={data,flushed}
    const tag=String(++generation)
    const ranks=new Map<string,number>()
    const conservative=new Set<string>()
    if(pace)for(const [peer,address] of peers){
      if(waiting.has(peer)||(timely.get(peer)??0)<2)conservative.add(address)
    }
    for(const [peer,address] of peers){
      // Schedule captions and ranking changes too. An unpaced burst of
      // earlier frames can otherwise block a later ball on the same TCP flow.
      const rank=ranks.get(address)??0
      ranks.set(address,rank+1)
      // Separate healthy balanced hubs by 3 ms and other traffic by 5 ms. Beyond 32 peers per hub,
      // distribute spillover between existing slots instead of delaying
      // an arbitrary number of viewers behind the same NAT.
      const fast=pace&&!conservative.has(address)
      const delay=(fast?Math.round(offset*0.6):offset)+(fast?6:10)*(rank%32)+(Math.floor(rank/32)%2)*2
      const queue=pending.get(peer)
      if(!queue&&!delay){
        write(peer,frame)
        if(pace)trail(peer,tag,issued)
        continue
      }
      const due=issued+delay
      if(queue){
        queue.messages.push(frame)
        if(!pace)continue
        queue.ballTag=tag
        queue.issued=issued
        if(queue.due<=due)continue
      }
      // Move an existing queue forward when the ball has an earlier slot.
      // Preserve frame order. The old timer sees a different batch and exits.
      const batch={issued,due,messages:queue?.messages??[frame],ballTag:pace?tag:undefined}
      pending.set(peer,batch)
      function flush(){
        if(pending.get(peer)!==batch)return
        pending.delete(peer)
        for(const message of batch.messages)write(peer,message)
        if(batch.ballTag)trail(peer,batch.ballTag,batch.issued)
      }
      if(delay)schedule(flush,delay)
      else flush()
    }
  }
  return {
    size:()=>peers.size,
    add:(peer:Peer,address:string)=>peers.set(peer,address),
    acknowledge(peer:Peer,tag:string){
      const sent=waiting.get(peer)
      if(!sent||sent.tag!==tag)return
      if(now()-sent.started<=150)timely.set(peer,Math.min(2,(timely.get(peer)??0)+1))
      else timely.delete(peer)
      waiting.delete(peer)
      unconfirmed.delete(peer)
    },
    remove(peer:Peer){peers.delete(peer);timely.delete(peer);unconfirmed.delete(peer);waiting.delete(peer);pending.delete(peer)},
    broadcast
  }
}
