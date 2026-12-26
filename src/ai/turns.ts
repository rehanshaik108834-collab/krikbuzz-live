import {randomUUID} from 'node:crypto'
import type {Turn} from './analyst.ts'

// Only public match rows and validated identities are retained. No question text.
export function turns(capacity=512,lifetime=10*60_000){
  const entries=new Map<string,{owner:string,until:number,turn:Turn}>()
  function prune(now:number){
    for(const [id,item] of entries){
      if(item.until>now)break
      entries.delete(id)
    }
  }
  return {
    save(owner:string,turn:Turn,now=Date.now()){
      prune(now)
      if(entries.size>=capacity)entries.delete(entries.keys().next().value!)
      const token=randomUUID()
      entries.set(token,{owner,turn,until:now+lifetime})
      return token
    },
    read(owner:string,token:string,now=Date.now()){
      prune(now)
      const item=entries.get(token)
      return item?.owner===owner?item.turn:undefined
    }
  }
}
