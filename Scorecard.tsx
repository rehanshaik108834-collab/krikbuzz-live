import React from 'react'
import {Crest} from './MatchView.tsx'
import {scorecard,type Card} from './card.ts'
import type {Ball} from './score.ts'
function OverChart({overs}:{overs:Card[number]['overTotals']}){
  const high=Math.max(1,...overs.map(o=>o.runs))
  const count=(n:number,unit:string)=>n+' '+unit+(n===1?'':'s')
  return <figure className="chart">
    <figcaption>Runs per over <small>● Wicket</small></figcaption>
    <ol>{Array.from({length:10},(_,i)=>{
      const over=overs[i]
      return <li key={i}>
        <span className="sr">Over {i+1}, {over?[count(over.runs,'run'),count(over.wickets,'wicket'),count(over.balls,'legal ball')].join(', '):'not played'}</span>
        <div aria-hidden="true">{over&&<b style={{height:(over.runs/high)*74+'%'}}>
          <span>{over.runs}</span>
          {over.wickets>0&&<i>{over.wickets}</i>}
        </b>}</div>
        <small aria-hidden="true">{i+1}</small>
      </li>
    })}</ol>
  </figure>
}
export function Scorecard({current}:{current:Ball[]}){
 const card={innings:scorecard(current),reconstructed:current.some(b=>'reconstructed' in b)}
 return <div className="card">
 {card.reconstructed&&<p>Earlier player assignments reconstructed from the original demo.</p>}
 {card.innings.slice().reverse().map(c=><div key={c.innings}>
 <h3><span><Crest innings={c.innings}/>{c.team}</span> <small>{c.runs}/{c.wickets} · {c.overs} ov</small></h3>
 <OverChart overs={c.overTotals}/>
 <table aria-label={c.team+' batting'}><thead><tr><th>Batting</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
 <tbody>{c.batting.filter(p=>p.status!=='Did not bat').map(p=><tr key={p.id}>
 <th scope="row">{p.name}{p.onStrike?' *':''}<small>{p.status}</small></th><td>{p.runs}</td><td>{p.balls}</td><td>{p.fours}</td><td>{p.sixes}</td><td>{p.strikeRate?.toFixed(1)??'—'}</td></tr>)}</tbody></table>
 <p>Extras · {c.extras.wide} Wd　{c.extras.noBall} Nb　{c.extras.bye} B　{c.extras.legBye} Lb</p>
 <p>Yet to bat · {c.batting.filter(p=>p.status==='Did not bat').map(p=>p.name).join(', ')||'—'}</p>
 <table aria-label={c.team+' bowling'}><thead><tr><th>Bowling</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
 <tbody>{c.bowling.map(p=><tr key={p.id}><th scope="row">{p.name}<small>{p.role}</small></th><td>{p.overs}</td><td>{p.maidens}</td><td>{p.runs}</td><td>{p.wickets}</td><td>{p.economy?.toFixed(2)??'—'}</td></tr>)}</tbody></table>
 <h3>Partnerships</h3>
 {c.partnerships.map((p,i)=><p key={i}>{p.pair.join(' & ')} · <b>{p.runs}</b> ({p.balls})</p>)}
 <h3>Fall of wickets</h3>
 <p>{c.falls.map(w=>w.score+'/'+w.wicket+' '+w.name+' ('+w.overs+')').join(' · ')||'No wickets'}</p>
 </div>)}</div>
}
