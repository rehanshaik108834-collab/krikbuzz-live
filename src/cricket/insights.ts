import type {Ball} from './score.ts'

export function dotStats(rows:Ball[]){
  const legal=rows.filter(b=>b.legal)
  const dots=legal.filter(b=>b.added===0).length
  return {dots,balls:legal.length,share:legal.length?Math.round(100*dots/legal.length)+'%':'—'}
}

// One innings only. Include the in-progress over in the five-over window.
export function inningsStats(rows:Ball[]){
  const last=rows.at(-1)!
  const start=Math.max(1,last.over-4)
  const recent=rows.filter(b=>b.over>=start)
  const boundary=rows.reduce((n,b)=>n+([4,6].includes(b.bat)?b.bat:0),0)
  const percentage=(n:number,d:number)=>d?Math.round(n*100/d)+'%':'—'
  return {start,runs:recent.reduce((n,b)=>n+b.added,0),lost:recent.filter(b=>b.dismissal).length,
    boundaryShare:percentage(boundary,last.runs),dotShare:dotStats(rows).share}
}
