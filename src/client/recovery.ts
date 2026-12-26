import type {Ball} from '../cricket/score.ts'

export type Delivery=Ball & {line?:string}
export type Centre={current:Delivery[],recent:Delivery[]}
type Compact={deliveries:Ball[],lines:Record<number,string>}
export function unpack(snapshot:Centre|Compact):Centre{
  if('current' in snapshot)return snapshot
  const {deliveries,lines}=snapshot
  const last=deliveries.at(-1)
  if(!last||deliveries.some((b,i)=>i>0&&deliveries[i-1].seq+1!==b.seq))throw Error('Incomplete match snapshot')
  return {current:deliveries.filter(b=>b.cycle===last.cycle),
    recent:deliveries.slice(-100).reverse().map(b=>({...b,line:lines[b.seq]}))}
}
// Each observation gives a lower bound on server time at receipt. A slow
// response can never move a better bound backwards. Use monotonic client time.
export function deliveryClock(){
  let offset=-Infinity
  return {
    observe(server:number,received:number){
      if(Number.isSafeInteger(server)&&server>0)offset=Math.max(offset,server-received)
    },
    delay(generated:number,now:number){
      const age=Math.max(0,now+offset-generated)
      return Math.max(0,2825-age)
    }
  }
}

export function checkpoint(raw:string|null,end:number){
  const n=Number(raw)
  return Number.isSafeInteger(n)&&n>0&&n<=end?n:end
}

// The snapshot fixes the recap boundary. Neither old replay nor a late
// commentary patch can advance the displayed score or the confirmed cursor.
export function recovery(from:number,end:number){
  let cursor=from
  const missed:Delivery[]=[]
  return {
    push(ball:Delivery){
      if(ball.seq<=cursor)return 'duplicate'
      if(ball.seq!==cursor+1)throw Error('Missing delivery')
      cursor=ball.seq
      if(cursor>end)return 'live'
      missed.push(ball)
      return 'replay'
    },
    finish(through:number){
      if(cursor!==through||cursor<end)throw Error('Incomplete sync')
      return missed
    }
  }
}
export function summarize(rows:Delivery[]){
  const first=rows[0],last=rows.at(-1)!
  return {
    runs:rows.reduce((n,b)=>n+b.added,0),
    wickets:rows.filter(b=>b.event==='W').length,
    before:first.cycle===last.cycle&&first.innings===last.innings?
      (first.runs-first.added)+'/'+(first.wickets-Number(first.event==='W')):null,
    after:last.runs+'/'+last.wickets
  }
}
export function catchupMoment(rows:Delivery[],snapshot:Delivery[]){
  const first=rows[0],last=rows.at(-1)
  if(!last)return null
  const moment=rows.findLast(b=>b.result)||rows.findLast(b=>b.dismissal)||
    rows.findLast(b=>b.bat===6)||rows.findLast(b=>b.bat===4)||last
  const same=(b:Delivery)=>b.cycle===moment.cycle&&b.innings===moment.innings
  let stand:number|undefined
  if(moment.dismissal){
    // The snapshot includes the full current cycle. Older cycles may have
    // an incomplete prefix, in which case only use a known previous wicket.
    const history=snapshot.some(b=>b.seq===moment.seq)?snapshot:rows
    const prev=history.findLast(b=>same(b)&&b.seq<moment.seq&&b.dismissal)
    if(prev||moment.wickets===1)stand=moment.runs-(prev?.runs??0)
  }
  let chase:string|undefined
  if(last.target&&!last.ended&&last.legalBalls<60){
    const rate=(runs:number,balls:number)=>((last.target!-runs)*6/(60-balls)).toFixed(2)
    const before=first.cycle===last.cycle&&first.innings===last.innings?
      rate(first.runs-first.added,first.legalBalls-Number(first.legal))+' → ':''
    chase='Required rate '+before+rate(last.runs,last.legalBalls)+' per over · '+
      (last.target-last.runs)+' needed off '+(60-last.legalBalls)
  }
  return {moment,stand,chase}
}

/** Only authoritative settlements inside the fixed replay window belong in the recap.
 * A single innings-ending ball can settle a pick and void a later one. */
export function recoveredPicks(rows:Delivery[],history:import('../cricket/prediction.ts').PickResult[]){
  if(!rows.length)return []
  return history.filter(p=>{
    if(p.status==='pending'||p.settledSeq==null)return false
    const b=rows[p.settledSeq-rows[0].seq]
    return b?.seq===p.settledSeq&&b.cycle===p.cycle&&b.innings===p.innings
  }).sort((a,b)=>a.settledSeq!-b.settledSeq!||a.over-b.over)
}
