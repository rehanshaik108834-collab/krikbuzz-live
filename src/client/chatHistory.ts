import type {Message} from '../server/chat.ts'
export function mergeChat(old:Message[],incoming:Message[]){
  const rows=new Map(old.map(m=>[m.id,m]))
  for(const m of incoming)rows.set(m.id,m)
  return [...rows.values()].sort((a,b)=>Number(BigInt(b.id)-BigInt(a.id))).slice(0,50)
}
