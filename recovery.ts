import type {Ball} from './score.ts'

export type Delivery=Ball & {line?:string}
export type Centre={current:Delivery[],recent:Delivery[]}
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
