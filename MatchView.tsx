import React,{useState} from 'react'
import {scorecard} from './card.ts'
import {teams,player} from './teams.ts'
import {summarize,type Delivery} from './recovery.ts'

function Stadium(){
  return <svg className="stadium" aria-hidden="true" viewBox="0 0 500 250" preserveAspectRatio="xMaxYMax slice">
    <defs>
      <radialGradient id="glow"><stop stopColor="#b5fdf2" stopOpacity=".58"/><stop offset="1" stopColor="#3199ac" stopOpacity="0"/></radialGradient>
      <pattern id="bulbs" width="5" height="5" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.55" fill="#e2ffff"/></pattern>
      <linearGradient id="fade"><stop stopColor="#0e213a"/><stop offset="1" stopColor="#0e213a" stopOpacity="0"/></linearGradient>
    </defs>
    <circle cx="395" cy="108" r="168" fill="url(#glow)" opacity=".48"/>
    {[196,375].map((x,i)=><g key={x} transform={'translate('+x+' '+(i?64:114)+') scale('+(i?1:.63)+') rotate('+(i?14:-10)+')'}>
      <path d="M-3 0L-6 134H6L3 0" fill="#142f49"/>
      <circle r="86" fill="url(#glow)"/>
      <path d="M-34 10L-205 175H-25L33 10" fill="#9af6ff" opacity=".075"/>
      <rect x="-35" y="-12" width="70" height="25" fill="url(#bulbs)"/>
    </g>)}
    <g transform="rotate(-9 390 190)">
      <ellipse cx="308" cy="255" rx="300" ry="98" fill="#112a43" stroke="#548790" strokeWidth="2"/>
      {[0,1,2,3,4,5,6,7].map(i=><ellipse key={i} cx="308" cy="255" rx={298-i*5} ry={94-i*5} fill="none" stroke={i===3?'#97eddc':'#6f9caf'} strokeWidth={i===3?2:3} strokeDasharray={i===3?'30 2':(1+i%3)+' 4 1 7 2 3'} opacity={i===3?.65:.42}/>)}
      <ellipse cx="308" cy="255" rx="255" ry="52" fill="#195659" stroke="#91dcb0"/>
      <ellipse cx="308" cy="255" rx="238" ry="47" fill="#206367"/>
    </g>
    <rect width="300" height="250" fill="url(#fade)"/>
  </svg>
}

const count=(n:number,unit:string)=>n+' '+unit+(n===1?'':'s')
export function Pip({b}:{b:Delivery}){

  const label=b.dismissal?'Wicket, '+b.dismissal:b.wide?count(b.wide,'wide'):
    [b.noBall?'No-ball':'',b.bye?count(b.bye,'bye'):b.legBye?count(b.legBye,'leg bye'):
      b.bat?count(b.bat,'run'):b.noBall?'':'Dot ball'].filter(Boolean).join(', ')
  return <em role="img" aria-label={label} className={b.event==='W'?'out':b.bat===6?'six':b.bat===4?'four':!b.legal?'extra':''}>{b.event==='0'?'•':b.event}</em>
}
export function Score({current,saved=false}:{current:Delivery[],saved?:boolean}){
  const b=current.at(-1)!
  const c=scorecard(current).at(-1)!
  const over=current.filter(x=>x.innings===b.innings&&x.over===b.over)
  const left=60-b.legalBalls
  const overRuns=c.overTotals.at(-1)?.runs??0
  const name=teams[2-b.innings].name
  return <section className="hero panel" aria-label={saved?'Saved score':'Live score'}>
    <div className="sky"><Stadium/>
      <div className="eyebrow">T10 <span> / </span> MATCH {b.cycle} <span> / </span> {b.innings===1?'1ST':'2ND'} INNINGS</div>
      <h1>{c.team} <small>vs {name}</small></h1>
      <span className="sr">{count(b.runs,'run')} for {count(b.wickets,'wicket')} after {count(Math.floor(b.legalBalls/6),'over')} and {count(b.legalBalls%6,'ball')}.</span>
      <div className="total" aria-hidden="true">{b.runs}<span>/{b.wickets}</span><small>{b.overs} <span>/ 10 ov</span></small></div>
      <div className="chase">{b.result|| (b.ended?'Innings complete':b.target?'Need '+(b.target-b.runs)+' from '+left+' ball'+(left===1?'':'s'):'Batting first')}
        <span>{b.target?'Target '+b.target:'CRR '+(b.rate?.toFixed(2)??'—')}</span></div>
    </div>
    <div className="players">
      {!b.ended?[b.striker,b.nonStriker].map((id,i)=>{
        const p=c.batting[id]
        return <div key={id}><span>{p.name}</span> <b>{p.runs}{i===0?'*':''}</b> <small>({p.balls})</small></div>
      }):<div>Innings {b.innings} complete</div>}
      <div>{b.target?'CRR':'Bowling'} <b>{b.target?b.rate?.toFixed(2)??'—':player(3-b.innings,b.bowler).name}</b></div>
    </div>
    <div className="over"><strong>Over {b.over}</strong><div className="balls">
      {over.map(x=><Pip key={x.seq} b={x}/>)}{Array.from({length:b.over*6-b.legalBalls},(_,i)=><em aria-hidden="true" className="empty" key={'e'+i}/>)}
    </div><b>{overRuns} run{overRuns===1?'':'s'}</b>{b.nextFreeHit&&!b.ended&&<small>Free hit</small>}</div>
  </section>
}
export function Row({b}:{b:Delivery}){
  const bow=b.bowler!=null?player(3-b.innings,b.bowler).name:''
  const bat=b.batter!=null?player(b.innings,b.batter).name:''
  const fallback=b.dismissal||(!b.legal?(b.wide?'Wide':'No-ball')+' · '+b.added+' total':
    b.bye?b.bye+' bye'+(b.bye===1?'':'s'):b.legBye?b.legBye+' leg bye'+(b.legBye===1?'':'s'):b.added===0?'Dot ball':b.added===1?'Single':b.added+' runs')
  return <article><time>{b.overs}</time><Pip b={b}/><div><strong>{b.line||fallback}</strong>
    <small>{bow?bow+' to '+bat+' · ':''}#{b.seq}</small></div><b>{b.runs}/{b.wickets}</b></article>
}
function boundary(b:Delivery,prev?:Delivery){
  return !prev||b.cycle!==prev.cycle||b.innings!==prev.innings||b.over!==prev.over
}
export function DeliveryList({rows}:{rows:Delivery[]}){
  return <>{rows.map((b,i)=><React.Fragment key={b.seq}>
    {boundary(b,rows[i-1])&&<div className="group">Match {b.cycle} · {teams[b.innings-1].name} <b>Over {b.over}</b></div>}
    <Row b={b}/>
  </React.Fragment>)}</>
}
export function Commentary({rows}:{rows:Delivery[]}){
  const [frozen,hold]=useState<Delivery[]|null>(null)
  const count=frozen?rows[0].seq-frozen[0].seq:0
  return <>
    <div className="reading">
      <small>{frozen?'Reading at #'+frozen[0].seq:'Latest first'}</small>
      <button aria-pressed={!!frozen} onClick={()=>hold(frozen?null:rows)}>
        {frozen?'Resume live'+(count>0?' · '+count+' new':''):'Pause feed'}
      </button>
    </div>
    <DeliveryList rows={frozen??rows}/>
  </>
}
export function Recap({rows,dismiss}:{rows:Delivery[],dismiss:()=>void}){
  const [limit,more]=useState(30)
  const s=summarize(rows)
  const title=rows.length+' missed '+(rows.length===1?'delivery':'deliveries')
  return <div className="recap panel">
    <details><summary>Back in sync · {rows.length} missed <span>+{s.runs} run{s.runs===1?'':'s'} · {s.wickets} wicket{s.wickets===1?'':'s'}</span></summary>
      <div className="range">{title} · {s.before?s.before+' → '+s.after:'Across innings'} · Oldest first</div>
      <DeliveryList rows={rows.slice(0,limit)}/>
      {rows.length>limit&&<button onClick={()=>more(n=>n+30)}>Show more ({rows.length-limit} left)</button>}
    </details>
    <button aria-label="Dismiss missed deliveries" onClick={dismiss}>×</button>
  </div>
}
