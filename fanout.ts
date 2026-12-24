import {WebSocket} from 'ws'

type Peer=Pick<WebSocket,'readyState'|'bufferedAmount'|'send'|'terminate'|'ping'>
// Cumulative probe times are 12, 40, 72, 115, 180, 275, 415 and 610 ms.
const intervals=[12,28,32,43,65,95,140,195]
type Schedule=(fn:()=>void,ms:number)=>void
// A burst into a shared access link can drop packets across many TCP flows.
// Stagger the hubs sharing that link, with bounded delay even on a single hub.
export function fanout(schedule:Schedule=setTimeout,offset=0,now=()=>performance.now()){
  const peers=new Map<Peer,string>()
  const pending=new Map<Peer,string[]>()
  function write(peer:Peer,data:string){
    if(peer.readyState!==WebSocket.OPEN)return
    if(peer.bufferedAmount>1048576)peer.terminate()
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
  function broadcast(data:string,pace=false){
    const tag=String(++generation)
    const ranks=new Map<string,number>()
    for(const [peer,address] of peers){
      const queue=pending.get(peer)
      if(queue){queue.push(data);continue}
      if(!pace){write(peer,data);continue}
      const rank=ranks.get(address)??0
      ranks.set(address,rank+1)
      const delay=offset+4*(rank%50)
      if(!delay){write(peer,data);trail(peer,tag);continue}
      const batch=[data]
      pending.set(peer,batch)
      schedule(()=>{
        if(pending.get(peer)!==batch)return
        pending.delete(peer)
        for(const message of batch)write(peer,message)
        trail(peer,tag)
      },delay)
    }
  }
  return {
    add:(peer:Peer,address:string)=>peers.set(peer,address),
    acknowledge(peer:Peer,tag:string){if(waiting.get(peer)===tag){
        waiting.delete(peer)
        unconfirmed.delete(peer)
      }},
    remove(peer:Peer){peers.delete(peer);unconfirmed.delete(peer);waiting.delete(peer);pending.delete(peer)},
    broadcast
  }
}
