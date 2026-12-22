import React,{useEffect,useState} from 'react'
import type {Card} from './card.ts'
import type {Ball} from './score.ts'
export function Scorecard({ball}:{ball:Ball}){
 const [card,set]=useState<{cycle:number;innings:Card;reconstructed:boolean}>()
 const [error,fail]=useState(false)
 useEffect(()=>{
   let active=true
   fetch('/api/matches/demo/scorecard').then(r=>{
     if(!r.ok)throw Error()
     return r.json()
   }).then(data=>{if(active){set(data);fail(false)}}).catch(()=>{if(active)fail(true)})
   return ()=>{active=false}
 },[ball.seq])
 if(!card||card.cycle!==ball.cycle)return <p>{error?'Scorecard unavailable. Retrying…':'Loading scorecard…'}</p>
 return <div className="card">
 {error&&<p role="status">Updating scorecard…</p>}
 {card.reconstructed&&<p>Earlier player assignments reconstructed from the original demo.</p>}
 {card.innings.slice().reverse().map(c=><div key={c.innings}>
 <h3>{c.team} <small>{c.runs}/{c.wickets} · {c.overs} ov</small></h3>
 <table><thead><tr><th>Batting</th><th>R</th><th>B</th><th>4s</th><th>6s</th><th>SR</th></tr></thead>
 <tbody>{c.batting.filter(p=>p.status!=='Did not bat').map(p=><tr key={p.id}>
 <th>{p.name}{p.onStrike?' *':''}<small>{p.status}</small></th><td>{p.runs}</td><td>{p.balls}</td><td>{p.fours}</td><td>{p.sixes}</td><td>{p.strikeRate?.toFixed(1)??'—'}</td></tr>)}</tbody></table>
 <p>Extras · {c.extras.wide} Wd　{c.extras.noBall} Nb　{c.extras.bye} B　{c.extras.legBye} Lb</p>
 <p>Yet to bat · {c.batting.filter(p=>p.status==='Did not bat').map(p=>p.name).join(', ')||'—'}</p>
 <table><thead><tr><th>Bowling</th><th>O</th><th>M</th><th>R</th><th>W</th><th>Econ</th></tr></thead>
 <tbody>{c.bowling.map(p=><tr key={p.id}><th>{p.name}<small>{p.role}</small></th><td>{p.overs}</td><td>{p.maidens}</td><td>{p.runs}</td><td>{p.wickets}</td><td>{p.economy?.toFixed(2)??'—'}</td></tr>)}</tbody></table>
 <h3>Partnerships</h3>
 {c.partnerships.map((p,i)=><p key={i}>{p.pair.join(' & ')} · <b>{p.runs}</b> ({p.balls})</p>)}
 <h3>Fall of wickets</h3>
 <p>{c.falls.map(w=>w.score+'/'+w.wicket+' '+w.name+' ('+w.overs+')').join(' · ')||'No wickets'}</p>
 </div>)}</div>
}
