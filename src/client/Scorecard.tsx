import {Progress} from './Progress.tsx'
import React,{useState} from 'react'
import {Crest,Pip} from './MatchView.tsx'
import {scorecard,type Card} from '../cricket/card.ts'
import {inningsStats} from '../cricket/insights.ts'
import type {Ball} from '../cricket/score.ts'
const runs=(n:number)=>n+(n===1?' run':' runs')
function OverChart({overs,rows}:{overs:Card[number]['overTotals'],rows:Ball[]}){
  const [focus,pin]=useState<number|null>(null)
  const [hover,preview]=useState<number|null>(null)
  const selected=hover??focus??overs.length
  const part=rows.filter(b=>b.over===selected)
  const total=overs[selected-1]
  const stats=inningsStats(rows)
  const high=Math.max(6,...overs.map(o=>o.runs))
  const count=(n:number,unit:string)=>n+' '+unit+(n===1?'':'s')
  return <figure className="chart">
    <figcaption>Runs per over <small>● Wicket</small></figcaption>
    <ol>{Array.from({length:10},(_,i)=>{
      const over=overs[i]
      return <li key={i} className={selected===i+1?'chosen':undefined}>
        {over&&<button aria-label={'Inspect over '+(i+1)} aria-pressed={(focus??overs.length)===i+1}
          onPointerEnter={e=>{if(e.pointerType==='mouse')preview(i+1)}}
          onPointerLeave={()=>preview(null)} onClick={()=>{preview(null);pin(i+1)}}/>}
        {over&&hover===i+1&&<span aria-hidden="true" className="bar-tip" data-align={i<3?'start':i>6?'end':'center'}>
          Over {i+1} · {over.runs}/{over.wickets} · {over.balls} legal
        </span>}
        <span className="sr">Over {i+1}, {over?[count(over.runs,'run'),count(over.wickets,'wicket'),count(over.balls,'legal ball')].join(', '):'not played'}</span>
        <div aria-hidden="true">{over&&<b style={{height:(over.runs/high)*74+'%'}}>
          <span>{over.runs}</span>
          {over.wickets>0&&<i>{over.wickets}</i>}
        </b>}</div>
        <small aria-hidden="true">{i+1}</small>
      </li>
    })}</ol>
    <div className="over-detail">
      <div><strong>Over {selected}</strong> · {count(total.runs,'run')} · {count(total.wickets,'wicket')}
        {focus!==null&&<button onClick={()=>pin(null)}>Follow latest</button>}
      </div>
      <div className="balls" role="group" aria-label={'Deliveries in over '+selected}>
        {part.map(b=><Pip key={b.seq} b={b}/>)}
      </div>
      <small>{count(total.balls,'legal ball')} · {count(part.reduce((n,b)=>n+b.added-b.bat,0),'extra')}</small>
    </div>
    <dl className="metrics">
      <div><dt>Boundary runs</dt><dd>{stats.boundaryShare}</dd></div>
      <div><dt>Dot balls</dt><dd>{stats.dotShare}</dd></div>
      <div><dt>{stats.start===overs.length?'Over '+stats.start:'Ov '+stats.start+'–'+overs.length}</dt><dd>{stats.runs}/{stats.lost}</dd></div>
    </dl>
    <small>Boundary share of runs · Dots per legal ball · Recent runs/wickets</small>
  </figure>
}
export function Scorecard({current}:{current:Ball[]}){
 const card={innings:scorecard(current),reconstructed:current.some(b=>'reconstructed' in b)}
 return <div className="card">
 <Progress key={current[0].cycle+'/'+current.at(-1)!.innings} rows={current}/>
 {card.reconstructed&&<p>Earlier player assignments reconstructed from the original demo.</p>}
 {card.innings.slice().reverse().map(c=><div key={current[0].cycle+'-'+c.innings}>
 <h2><span><Crest innings={c.innings}/>{c.team}</span> <small>{c.runs}/{c.wickets} · {c.overs} ov</small></h2>
 {c.innings===current.at(-1)!.innings&&!current.at(-1)!.ended&&<div className="stand">
   Current partnership · {runs(c.runs-(c.falls.at(-1)?.score??0))}
 </div>}
 <OverChart overs={c.overTotals} rows={current.filter(b=>b.innings===c.innings)}/>
 <table aria-label={c.team+' batting'}><thead><tr><th>Batting</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
 <tbody>{c.batting.filter(p=>p.status!=='Did not bat').map(p=><tr key={p.id}>
 <th scope="row">{p.name}{p.onStrike?' *':''}<small>{p.status}</small></th><td>{p.runs}</td><td>{p.balls}</td><td>{p.fours}</td><td>{p.sixes}</td><td>{p.strikeRate?.toFixed(1)??'—'}</td></tr>)}</tbody></table>
 <p>Extras · {c.extras.wide} Wd　{c.extras.noBall} Nb　{c.extras.bye} B　{c.extras.legBye} Lb</p>
 <p>Yet to bat · {c.batting.filter(p=>p.status==='Did not bat').map(p=>p.name).join(', ')||'—'}</p>
 <table aria-label={c.team+' bowling'}><thead><tr><th>Bowling</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
 <tbody>{c.bowling.map(p=><tr key={p.id}><th scope="row">{p.name}<small>{p.role}</small></th><td>{p.overs}</td><td>{p.maidens}</td><td>{p.runs}</td><td>{p.wickets}</td><td>{p.economy?.toFixed(2)??'—'}</td></tr>)}</tbody></table>
 <h2>Partnerships</h2>
 {c.partnerships.map((p,i)=><p key={i}>{p.pair.join(' & ')} · <b>{p.runs}</b> ({p.balls})</p>)}
 <h2>Fall of wickets</h2>
 <p>{c.falls.map(w=>w.score+'/'+w.wicket+' '+w.name+' ('+w.overs+')').join(' · ')||'No wickets'}</p>
 </div>)}</div>
}
