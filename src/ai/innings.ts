import {scorecard} from '../cricket/card.ts'
import {overs,type Ball} from '../cricket/score.ts'
import {infer} from './workers.ts'

export type Highlight={kind:string,text:string}
export type Summary={
  cycle:number,innings:number,fromSeq:number,throughSeq:number,team:string,
  score:string,summary:string,highlights:Highlight[],source:'granite'|'scorecard'
}
const runs=(n:number)=>n+(n===1?' run':' runs')
const balls=(n:number)=>n+(n===1?' ball':' balls')

export function facts(rows:Ball[]){
  const last=rows.at(-1)
  if(!last?.ended)throw Error('Incomplete innings')
  let total=0,legal=0,out=0
  for(const [i,b] of rows.entries()){
    total+=b.bat+b.wide+b.noBall+b.bye+b.legBye
    legal+=Number(!b.wide&&!b.noBall)
    out+=Number(!!b.dismissal)
    if(b.seq!==rows[0].seq+i||b.cycle!==last.cycle||b.innings!==last.innings||
      b.ended!==(b===last)||b.runs!==total||b.legalBalls!==legal||b.overs!==overs(legal)||
      b.wickets!==out||b.legal!==(!b.wide&&!b.noBall)||'reconstructed' in b)
      throw Error('Inconsistent innings history')
  }
  const [card]=scorecard(rows)
  const best=card.batting.filter(p=>p.status!=='Did not bat').sort((a,b)=>b.runs-a.runs)[0]
  const spell=card.bowling.sort((a,b)=>b.wickets-a.wickets||a.runs-b.runs)[0]
  const peak=card.overTotals.reduce((idx,o,i,all)=>o.runs>all[idx].runs?i:idx,0)
  const stand=card.partnerships.sort((a,b)=>b.runs-a.runs)[0]
  const boundaryRuns=rows.reduce((n,b)=>n+([4,6].includes(b.bat)?b.bat:0),0)
  const extras=Object.values(card.extras).reduce((a,b)=>a+b,0)
  const options:Highlight[]=[
    {kind:'Batting',text:best.name+' scored '+runs(best.runs)+' off '+balls(best.balls)+'.'},
    {kind:'Bowling',text:spell.name+' finished with '+spell.wickets+' for '+spell.runs+'.'},
    {kind:'Top over',text:'Over '+(peak+1)+' produced '+runs(card.overTotals[peak].runs)+'.'}
  ]
  if(stand.runs)options.push({kind:'Partnership',text:stand.pair.join(' and ')+' added '+runs(stand.runs)+' together.'})
  if(boundaryRuns)options.push({kind:'Boundaries',text:'Fours and sixes accounted for '+runs(boundaryRuns)+'.'})
  if(extras)options.push({kind:'Extras',text:'Extras contributed '+runs(extras)+'.'})
  const score=total+'/'+out+' ('+overs(legal)+' ov)'
  return {base:{cycle:last.cycle,innings:last.innings,team:card.team,score,
    fromSeq:rows[0].seq,throughSeq:last.seq,
    summary:card.team+' finished on '+total+'/'+out+' after '+overs(legal)+' overs. '+
      (last.result?last.result+'.':'The target is '+(total+1)+'.')},options}
}

export function compose(data:ReturnType<typeof facts>,selection=''):Summary{
  const ids=selection.trim().toUpperCase().replace(/[\s,]+/g,'')
  const picks=[...ids].map(id=>data.options[id.charCodeAt(0)-65])
  const valid=/^[A-F]{3}$/.test(ids)&&new Set(ids).size===3&&picks.every(Boolean)
  return {...data.base,highlights:valid?picks:data.options.slice(0,3),source:valid?'granite':'scorecard'}
}

export async function selectHighlights(data:ReturnType<typeof facts>,request=infer){
  const prompt=[data.base.summary,...data.options.map((o,i)=>String.fromCharCode(65+i)+'. '+o.text)].join('\n')
  const response=await request('You are a cricket editor. Pick the three most newsworthy, distinct facts for an innings summary, strongest first. Return only three distinct option letters separated by commas.',prompt,12)
  return {summary:compose(data,response.text),cost:response.cost}
}
