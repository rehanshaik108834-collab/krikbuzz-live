import {WebSocket} from 'ws'

type Peer=Pick<WebSocket,'readyState'|'bufferedAmount'|'send'|'terminate'>
type Schedule=(fn:()=>void,ms:number)=>void
// A burst into a shared access link can drop packets across many TCP flows.
// Keep the first pair immediate and cap the spread independently of crowd size.
export function fanout(schedule:Schedule=setTimeout){
  const peers=new Map<Peer,string>()
  const pending=new Map<Peer,string[]>()
  function write(peer:Peer,data:string){
    if(peer.readyState!==WebSocket.OPEN)return
    if(peer.bufferedAmount>1048576)peer.terminate()
    else peer.send(data)
  }
  function broadcast(data:string,pace=false){
    const ranks=new Map<string,number>()
    for(const [peer,address] of peers){
      const queue=pending.get(peer)
      if(queue){queue.push(data);continue}
      if(!pace){write(peer,data);continue}
      const rank=ranks.get(address)??0
      ranks.set(address,rank+1)
      const delay=4*Math.floor((rank%50)/2)
      if(!delay){write(peer,data);continue}
      const batch=[data]
      pending.set(peer,batch)
      schedule(()=>{
        if(pending.get(peer)!==batch)return
        pending.delete(peer)
        for(const message of batch)write(peer,message)
      },delay)
    }
  }
  return {
    add:(peer:Peer,address:string)=>peers.set(peer,address),
    remove(peer:Peer){peers.delete(peer);pending.delete(peer)},
    broadcast
  }
}
