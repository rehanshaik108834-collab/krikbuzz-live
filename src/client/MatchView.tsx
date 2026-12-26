import {Lens} from './Lens.tsx'
import {Leather} from './Leather.tsx'
import React,{useState} from 'react'
import {scorecard} from '../cricket/card.ts'
import {deliveryLabel} from '../cricket/score.ts'
import {teams,player} from '../cricket/teams.ts'
import {recoveredPicks,summarize,type Delivery,type catchupMoment} from './recovery.ts'

export function Crest({innings}:{innings:number}){
  const waves=innings===1
  return <svg className="crest" viewBox="0 0 40 44" aria-hidden="true">
    <path d="M20 2L38 8v13q0 13-18 21Q2 34 2 21V8Z" fill={waves?'#0a56b0':'#86233e'} stroke={waves?'#98f5ff':'#ffdc89'} strokeWidth="2.5"/>
    {waves?<path fill="#a3fbff" d="M6 24Q19 1 33 17Q21 12 22 21Q27 28 34 20Q29 35 19 27Q11 19 6 24M8 28Q13 24 19 30Q23 34 28 30Q23 38 16 32Z"/>:
      <path fill="#ffdf8d" d="M8 14l7 5 5-10 5 10 7-5-3 12H11zm4 15h16l-2 3H14z"/>}
  </svg>
}
const count=(n:number,unit:string)=>n+' '+unit+(n===1?'':'s')
export function Pip({b}:{b:Delivery}){

  const label=deliveryLabel(b)
  return <em role="img" aria-label={label} className={b.event==='W'?'out':b.bat===6?'six':b.bat===4?'four':!b.legal?'extra':''}>{b.event==='0'?'•':b.event}</em>
}
export function Score({current,saved=false}:{current:Delivery[],saved?:boolean}){
  const b=current.at(-1)!
  const c=scorecard(current).at(-1)!
  const over=current.filter(x=>x.innings===b.innings&&x.over===b.over)
  const previous=current.findLast(x=>x.innings===1)
  const left=60-b.legalBalls
  const overRuns=c.overTotals.at(-1)?.runs??0
  const name=teams[2-b.innings].name
  return <section className="hero panel" aria-label={saved?'Saved score':'Live score'}>
    <div className="sky"><Leather seq={b.seq} saved={saved}/>
      <div className="eyebrow">T10 <span> / </span> MATCH {b.cycle} <span> / </span> {b.innings===1?'1ST':'2ND'} INNINGS</div>
      <h1><Crest innings={b.innings}/>{c.team} <small>vs {name} {b.innings===2&&previous?previous.runs+'/'+previous.wickets:''}</small></h1>
      <span className="sr">{count(b.runs,'run')} for {count(b.wickets,'wicket')} after {count(Math.floor(b.legalBalls/6),'over')} and {count(b.legalBalls%6,'ball')}.</span>
      <div className="total" aria-hidden="true"><b key={b.seq}>{b.runs}<span>/{b.wickets}</span></b><small>{b.overs} <span>/ 10 ov</span></small></div>
      <div className="chase">{b.result|| (b.ended?'Innings complete':b.target?'Need '+(b.target-b.runs)+' from '+left+' ball'+(left===1?'':'s'):'Batting first')}
        <span>{b.target?'Target '+b.target:'CRR '+(b.rate?.toFixed(2)??'—')}</span>
        {b.target&&!b.ended&&left>0&&<span>RRR {((b.target-b.runs)*6/left).toFixed(2)}</span>}</div>
    </div>
    <div className="players">
      {!b.ended?[b.striker,b.nonStriker].map((id,i)=>{
        const p=c.batting[id]
        return <div key={id}><span>{p.name}</span> <b>{p.runs}{i===0?'*':''}</b> <small>({p.balls})</small></div>
      }):<div>Innings {b.innings} complete</div>}
      <div className="bowling"><span>{b.ended||b.legal&&b.legalBalls%6===0?'Last bowler':'Bowling'} <b>{player(3-b.innings,b.bowler).name}</b></span>
        {b.target!==null&&<span>CRR <b>{b.rate?.toFixed(2)??'—'}</b></span>}
      </div>
    </div>
    <div className="over"><strong>Over {b.over}</strong><div className="balls" role="group" aria-label="This over">
      {over.map(x=><Pip key={x.seq} b={x}/>)}{Array.from({length:b.over*6-b.legalBalls},(_,i)=><em aria-hidden="true" className="empty" key={'e'+i}/>)}
    </div><b>{overRuns} run{overRuns===1?'':'s'}</b>{b.nextFreeHit&&!b.ended&&<small>Free hit</small>}</div>
    <Lens current={current}/>
  </section>
}
export function Row({b}:{b:Delivery}){
  const bow=b.bowler!=null?player(3-b.innings,b.bowler).name:''
  const bat=b.batter!=null?player(b.innings,b.batter).name:''
  const fallback=b.dismissal||(!b.legal?(b.wide?'Wide':'No-ball')+' · '+b.added+' total':
    b.bye?b.bye+' bye'+(b.bye===1?'':'s'):b.legBye?b.legBye+' leg bye'+(b.legBye===1?'':'s'):b.added===0?'Dot ball':b.added===1?'Single':b.added+' runs')
  return <article className={b.dismissal?'wicket-row':b.bat>=4?'boundary-row':undefined}><time>{b.overs}</time><Pip b={b}/><div><strong>{b.line||fallback}</strong>
    <small>{bow?bow+' to '+bat :''}<span className="sr"> · #{b.seq}</span></small></div><b>{b.runs}/{b.wickets}</b></article>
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
  const [limit,expand]=useState(18)
  function resume(){
    hold(null)
    expand(18)
  }
  const visible=frozen??rows
  const count=frozen?rows[0].seq-frozen[0].seq:0
  return <>
    <div className="reading">
      <small>{frozen?'Reading at #'+frozen[0].seq:'Latest first'}</small>
      <button aria-pressed={!!frozen} onClick={()=>frozen?resume():hold(rows)}>
        {frozen?'Resume live'+(count>0?' · '+count+' new':''):'Pause feed'}
      </button>
    </div>
    <DeliveryList rows={visible.slice(0,limit)}/>
    {limit<visible.length&&<button className="older" onClick={()=>{
      if(!frozen)hold(rows)
      expand(n=>n+18)
    }}>Show earlier balls · {visible.length-limit} remaining</button>}
    {frozen&&<button className="older" onClick={e=>{
      const stream=e.currentTarget.closest('.stream')
      stream?.querySelector<HTMLButtonElement>('nav [aria-pressed=true]')?.focus()
      stream?.scrollTo(0,0)
      resume()
    }}>Return to live feed ↑</button>}
  </>
}
export function Recap({rows,history=[],awaySeconds=null,dismiss,highlight}:{rows:Delivery[],history?:import('../cricket/prediction.ts').PickResult[],awaySeconds?:number|null,dismiss:()=>void,highlight?:ReturnType<typeof catchupMoment>}){
  const results=recoveredPicks(rows,history)
  const b=highlight?.moment
  const [limit,more]=useState(30)
  const [filter,select]=useState('All')
  const s=summarize(rows)
  const big=rows.filter(b=>b.bat===4||b.bat===6)
  const wickets=rows.filter(b=>b.dismissal)
  const groups:Record<string,Delivery[]>={All:rows,Boundaries:big,Wickets:wickets}
  const visible=groups[filter]
  const page=visible.slice(0,limit)
  const sections:Delivery[][]=[]
  for(const b of page){
    const previous=sections.at(-1)?.[0]
    if(!previous||previous.cycle!==b.cycle||previous.innings!==b.innings)sections.push([])
    sections.at(-1)!.push(b)
  }
  return <div className="recap panel">
    <details><summary>Back in sync · {rows.length} missed{awaySeconds!=null&&awaySeconds>0?' · '+awaySeconds+'s away':''} <span>+{count(s.runs,'run')} · {count(s.wickets,'wicket')} · {big.length} {big.length===1?'boundary':'boundaries'}</span></summary>
      <div className="review-controls">
        <div className="range">{s.before?s.before+' → '+s.after:'Across innings'} · Oldest first</div>
        <div role="group" aria-label="Review missed deliveries">
          {Object.entries(groups).map(([name,events])=><button key={name} aria-pressed={filter===name}
            disabled={!events.length} onClick={e=>{select(name);more(30);e.currentTarget.closest('details')?.scrollTo(0,0)}}>{name} {events.length}</button>)}
        </div>
      </div>
      {filter==='All'&&results.length>0&&<div className="moment" role="status">
        <strong>Your predictions while away</strong>
        {results.map(p=><div key={p.id}>
          <small>Match {p.cycle} · Innings {p.innings} · Over {p.over}</small>
          <div>Picked {p.bucket} · {p.status==='void'?'Void · '+p.reason:
            p.actualRuns+' runs · +'+p.points+' pts'}</div>
        </div>)}
      </div>}
      {b&&filter==='All'&&<div className="moment">
        <small>Match {b.cycle} · Innings {b.innings} · #{b.seq}</small>
        <strong>{b.result||player(b.innings,b.batter).name+(b.dismissal?' · '+b.dismissal:
          b.bat===6?' hit a six':b.bat===4?' hit a four':' · '+b.runs+'/'+b.wickets+' after '+b.overs+' overs')}</strong>
        {highlight.stand!=null&&<div>Partnership ended at {count(highlight.stand,'run')}.</div>}
        {highlight.chase&&<div>Match {rows.at(-1)!.cycle} · {highlight.chase}</div>}
      </div>}
      {sections.map(part=>{
        const first=part[0]
        const totals=summarize(part)
        return <React.Fragment key={first.seq}>
          {!s.before&&filter==='All'&&<div className="split-score">Match {first.cycle} · {teams[first.innings-1].name} · {totals.before} → {totals.after}</div>}
          <DeliveryList rows={part}/>
        </React.Fragment>
      })}
      {visible.length>limit&&<button onClick={()=>more(n=>n+30)}>Show more ({visible.length-limit} left)</button>}
    </details>
    <button aria-label="Dismiss missed deliveries" onClick={dismiss}>×</button>
  </div>
}
