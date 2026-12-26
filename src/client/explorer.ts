import type {Delivery} from './recovery.ts'

// Each of the six slots holds one legal ball plus any preceding illegal deliveries.
// At the end of a chase a trailing wide can be the entire slot.
export function inspectInnings(snapshot:Delivery[],innings:number){
  const rows=snapshot.filter(b=>b.innings===innings)
  const last=rows.at(-1)
  const wickets=rows.filter(b=>b.dismissal)
  const slots:Delivery[][]=Array.from({length:6},()=>[])
  const overs:Delivery[][]=Array.from({length:10},()=>[])
  let slot=0
  for(const b of rows){
    overs[b.over-1].push(b)
    if(b.over!==last?.over)continue
    slots[slot].push(b)
    if(b.legal)slot++
  }
  const latest=[Math.max(0,slots.findLastIndex(s=>s.length>0)),Math.max(0,wickets.length-1),(last?.over??1)-1]
  return {last,latest,groups:[slots,wickets.map(b=>[b]),overs]}
}

export function stumpFor(index:number,count:number){
  const offset=index-Math.max(0,count-3)
  return index<count&&offset>=0?offset:-1
}

export function fallFor(stump:number,count:number){
  return Math.min(Math.max(0,count-1),Math.max(0,count-3)+stump)
}
