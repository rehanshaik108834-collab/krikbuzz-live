import type {Calculation} from './analysis-plan.ts'
import {scorecard} from '../cricket/card.ts'
import {teams,player} from '../cricket/teams.ts'
import {deliveryLabel,type Ball} from '../cricket/score.ts'
import type {Evidence} from './evidence.ts'

export const roster=teams.flatMap((t,i)=>t.players.map(p=>({...p,side:i+1})))
export const metrics=['RUNS','BALLS','FOURS','SIXES','BOUNDARIES','STRIKE','SHARE','DOTS','WICKETS','ECONOMY','CONCEDED','FIGURES','DISMISSAL'] as const
export type Metric=typeof metrics[number]
export type Subject={names:string[],side?:number,metric:Metric,calculation?:Calculation,rank?:'best'|'highestEconomy'|'second'}
export type Plan=Subject & {tool:'PLAYER'|'COMPARE'|'RANK'|'TEAMS'|'OVER'|'PARTNERSHIP',second?:boolean,over?:number}
export type Finding={answer:string,evidence?:Evidence,subject?:Subject,clarify?:boolean}
const fmt=(v:number)=>v.toFixed(2)
const percent=(n:number,d:number)=>d?(100*n/d).toFixed(1)+'%':'undefined'
const quantity=(n:number,word:string)=>n+' '+word+(n===1?'':'s')
export const bowling=(metric:Metric)=>['WICKETS','ECONOMY','CONCEDED','FIGURES'].includes(metric)

function proof(rows:Ball[],selected:Ball[],notes:string[]):Evidence{
  return {fromSeq:rows[0].seq,notes,deliveries:selected.map(b=>({
    seq:b.seq,innings:b.innings,overs:b.overs,name:player(b.innings,b.batter).name,
    label:deliveryLabel(b),bat:b.bat,extras:b.added-b.bat
  }))}
}

function records(rows:Ball[],metric:Metric){
  const cards=scorecard(rows)
  return roster.map(p=>{
    const field=bowling(metric)
    const card=cards.find(c=>c.innings===(field?3-p.side:p.side))
    const events=rows.filter(b=>b.innings===card?.innings&&(field?b.bowler:b.batter)===p.id)
    const base={name:p.name,side:p.side,events}
    const missing=(text:string)=>({...base,value:null,text})
    const value=(v:number,text:string)=>({...base,value:v,text})
    if(field){
      const bow=card?.bowling.find(b=>b.id===p.id)
      if(!bow)return missing('has not bowled yet')
      const line=bow.wickets+'/'+bow.runs+' in '+bow.overs+' ov'
      if(metric==='ECONOMY')return bow.balls?value(bow.runs/bow.balls,fmt(6*bow.runs/bow.balls)+' runs per over ('+line+')'):missing('no legal balls bowled yet')
      if(metric==='CONCEDED')return value(bow.runs,quantity(bow.runs,'run')+' conceded')
      return value(bow.wickets,metric==='WICKETS'?quantity(bow.wickets,'wicket'):line)
    }
    const bat=card?.batting[p.id]
    if(!bat||bat.status==='Did not bat')return missing('has not batted yet')
    const {runs,balls,fours,sixes}=bat
    const boundaries=fours*4+sixes*6
    switch(metric){
      case 'FOURS':return value(fours,quantity(fours,'four'))
      case 'SIXES':return value(sixes,sixes===1?'1 six':sixes+' sixes')
      case 'BALLS':return value(balls,quantity(balls,'ball')+' faced')
      case 'DISMISSAL':return value(Number(bat.status!=='Not out'),bat.status)
      case 'BOUNDARIES':return value(fours+sixes,(fours+sixes===1?'1 boundary':fours+sixes+' boundaries')+' ('+boundaries+' runs)')
      case 'SHARE':return runs?value(boundaries/runs,percent(boundaries,runs)+' of runs from boundaries ('+boundaries+' of '+runs+')'):missing('no runs yet, so there is no boundary percentage')
      case 'STRIKE':return balls?value(runs/balls,'strike rate '+fmt(100*runs/balls)+' ('+runs+' off '+balls+')'):missing('has not faced a ball yet')
      case 'DOTS':{
        const legal=events.filter(b=>b.legal)
        const n=legal.filter(b=>!b.added).length
        return legal.length?value(n/legal.length,n+' dots in '+legal.length+' legal balls ('+percent(n,legal.length)+')'):missing('no legal balls faced yet')
      }
      default:return value(runs,quantity(runs,'run')+' off '+quantity(balls,'ball'))
    }
  })
}

const rules:Partial<Record<Metric,string>>={
 STRIKE:'Runs off the bat ÷ balls faced × 100. Wides are excluded.',
 SHARE:'(Fours × 4 + sixes × 6) ÷ individual runs × 100. Zero scores have no percentage.',
 ECONOMY:'Runs charged to the bowler × 6 ÷ legal balls. Byes and leg byes are excluded.',
 CONCEDED:'Bat runs plus wides and no-ball penalties. Byes and leg byes are excluded.',
 DOTS:'Zero-run legal balls faced ÷ all legal balls faced × 100.',
 WICKETS:'Dismissals credited to the bowler in this simulation.'
}

export function executePlan(plan:Plan,rows:Ball[]):Finding{
  const {metric,side,tool}=plan
  const cards=scorecard(rows)
  if(tool==='TEAMS'){
    const notes=cards.map(c=>{
      const r=rows.filter(b=>b.innings===c.innings)
      const legal=r.filter(b=>b.legal).length
      const dots=r.filter(b=>b.legal&&!b.added).length
      const fours=r.filter(b=>b.bat===4).length,sixes=r.filter(b=>b.bat===6).length
      const boundaryRuns=4*fours+6*sixes
      const stat=metric==='SHARE'?(c.runs?percent(boundaryRuns,c.runs)+' from boundaries ('+boundaryRuns+'/'+c.runs+')':'no runs yet'):
        metric==='DOTS'?(legal?percent(dots,legal)+' dots ('+dots+'/'+legal+')':'no legal balls yet'):
        metric==='FOURS'?'fours '+fours:metric==='SIXES'?'sixes '+sixes:
        metric==='BOUNDARIES'?'boundaries '+(fours+sixes):c.runs+'/'+c.wickets
      return c.team+' · '+stat+' after '+c.overs+' ov'
    })
    if(cards.length===1)notes.push(teams[1].name+' have not batted yet')
    return {answer:notes.join('. ')+'.',evidence:proof(rows,rows,['Each side is measured at its own latest delivery, including any unfinished over.'])}
  }
  const card=side?cards.find(c=>c.innings===side):cards.at(-1)
  if((tool==='OVER'||tool==='PARTNERSHIP')&&!card)return {answer:teams[side!-1].name+' have not batted yet.'}
  if(tool==='OVER'&&card){
    const n=plan.over??card.overTotals.length
    const over=card.overTotals[n-1]
    if(!over)return {answer:'That over has not started for '+card.team+'.'}
    const selected=rows.filter(b=>b.innings===card.innings&&b.over===n)
    const extras=selected.reduce((s,b)=>s+b.added-b.bat,0)
    return {answer:card.team+' · Over '+n+' produced '+over.runs+' runs and '+quantity(over.wickets,'wicket')+' from '+quantity(over.balls,'legal ball')+'.',
      evidence:proof(rows,selected,[(over.runs-extras)+' off the bat + '+extras+' extras.'])}
  }
  if(tool==='PARTNERSHIP'&&card){
    const best=Math.max(...card.partnerships.map(p=>p.runs))
    const pairs=card.partnerships.filter(p=>p.runs===best)
    return {answer:card.team+' · Highest partnership: '+pairs.map(p=>p.pair.join(' and ')+' ('+p.runs+' off '+p.balls+')').join(', ')+'.',
      evidence:proof(rows,rows.filter(b=>b.innings===card.innings),['Runs between wickets include extras. The current stand counts.'])}
  }
  const pool=records(rows,metric).filter(p=>!side||side===p.side)
  let chosen=pool.filter(p=>plan.names.includes(p.name))
  const notes:string[]=[]
  if(tool==='RANK'||plan.second){
    const eligible=pool.filter(p=>p.value!==null)
    const distinct=[...new Set(eligible.map(p=>p.value!))].sort((a,b)=>metric==='ECONOMY'&&plan.rank!=='highestEconomy'?a-b:b-a)
    const target=distinct[plan.second?1:0]
    if(target===undefined)return {answer:plan.second?'There is no second distinct score yet.':'No qualifying figures yet for '+(side?teams[side-1].name:'this match')+'.'}
    const leaders=eligible.filter(p=>p.value===target)
    chosen=tool==='RANK'?leaders:[...new Set([...chosen,...leaders])]
    notes.push(plan.second?'Second place uses the next distinct score. Ties are included.':'All ties are included.')
    notes.push(...eligible.map(p=>p.name+' · '+p.text))
  }
  if(!chosen.length)return {answer:'Which player do you mean?',clarify:true}
  const title=tool==='RANK'?(side?teams[side-1].name+' · ':'')+(plan.second?'Second-highest score':metric==='ECONOMY'?(plan.rank==='highestEconomy'?'Highest economy':'Best economy'):metric==='SHARE'?'Highest boundary share':metric==='STRIKE'?'Highest strike rate':metric==='DOTS'?'Highest dot-ball share':metric==='RUNS'?'Top score':'Most '+metric.toLowerCase())+' · ':''
  const answer=title+chosen.map(p=>p.name+' · '+p.text).join('. ')+'.'
  if(tool!=='RANK'&&chosen.length===1&&chosen[0].value===null)return {answer}
  notes.push(rules[metric]??(bowling(metric)?'Bowling figures are wickets/runs conceded.':'Batting figures exclude extras. Wides do not count as balls faced.'))
  const selected=new Set(chosen.flatMap(p=>p.events))
  return {answer,evidence:proof(rows,rows.filter(b=>selected.has(b)),notes),
    subject:{names:chosen.map(p=>p.name),side,metric,rank:tool==='RANK'?(plan.second?'second':plan.rank??'best'):undefined}}
}
