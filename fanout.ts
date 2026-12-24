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
  const pending=new Map<Peer,{messages:Frame[],ballTag?:string}>()
  function write(peer:Peer,{data,flushed}:Frame){
    if(peer.readyState!==WebSocket.OPEN)return
    if(peer.bufferedAmount>1048576)peer.terminate()
    else if(flushed)peer.send(data,flushed)
    else peer.send(data)
  }
  // A Pong confirms receipt of the preceding TCP bytes. Only an unconfirmed
  // write needs further probes to trigger recovery of a lost tail segment.
  const waiting=new Map<Peer,string>()
  // A burst of recovered rows must not age a socket by multiple heartbeats.
  const unconfirmed=new Map<Peer,number>()
  let generation=0
  function trail(peer:Peer,tag:string){
    if(peer.readyState!==WebSocket.OPEN)return
    const since=unconfirmed.get(peer)??now()
    if(now()-since>=15000){
      peer.terminate()
      return
    }
    unconfirmed.set(peer,since)
    waiting.set(peer,tag)
    function probe(index:number){
      schedule(()=>{
        if(waiting.get(peer)!==tag||peer.readyState!==WebSocket.OPEN)return
        if(!peer.bufferedAmount)peer.ping(tag)
        if(index+1<intervals.length)probe(index+1)
        // Keep the tag until the next write so a late Pong still counts.
      },intervals[index])
    }
    probe(0)
  }
  function broadcast(data:string,pace=false,flushed?:Frame['flushed']){
    const frame={data,flushed}
    const tag=String(++generation)
    const ranks=new Map<string,number>()
    for(const [peer,address] of peers){
      // Schedule captions and ranking changes too. An unpaced burst of
      // earlier frames can otherwise block a later ball on the same TCP flow.
      const rank=ranks.get(address)??0
      ranks.set(address,rank+1)
      const queue=pending.get(peer)
      if(queue){
        queue.messages.push(frame)
        if(pace)queue.ballTag=tag
        continue
      }
      // Separate two balanced hubs by 5 ms. Beyond 32 peers per hub,
      // distribute spillover between existing slots instead of delaying
      // an arbitrary number of viewers behind the same NAT.
      const delay=offset+10*(rank%32)+(Math.floor(rank/32)%2)*2
      if(!delay){
        write(peer,frame)
        if(pace)trail(peer,tag)
        continue
      }
      // Reuse the earliest slot. A caption must never reset a ball deadline.
      const batch={messages:[frame],ballTag:pace?tag:undefined}
      pending.set(peer,batch)
      schedule(()=>{
        if(pending.get(peer)!==batch)return
        pending.delete(peer)
        for(const message of batch.messages)write(peer,message)
        if(batch.ballTag)trail(peer,batch.ballTag)
      },delay)
    }
  }
  return {
    size:()=>peers.size,
    add:(peer:Peer,address:string)=>peers.set(peer,address),
    acknowledge(peer:Peer,tag:string){if(waiting.get(peer)===tag){
        waiting.delete(peer)
        unconfirmed.delete(peer)
      }},
    remove(peer:Peer){peers.delete(peer);unconfirmed.delete(peer);waiting.delete(peer);pending.delete(peer)},
    broadcast
  }
}
