import React,{useState} from 'react'
import {buckets,type PickResult,type PickStats} from '../cricket/prediction.ts'

export function outcome(p:PickResult){
  if(p.status==='pending')return 'Awaiting result'
  if(p.status==='void')return 'Void · '+p.reason
  return (p.points===10?'Exact':p.points===3?'Adjacent range':'Outside range')+
    ' · '+p.actualRuns+(p.actualRuns===1?' run':' runs')+' · +'+p.points+' pts'
}

export function MyPicks({picks,stats,lockedId}:{lockedId?:string,picks:PickResult[],stats:PickStats}){
  const [limit,more]=useState(5)
  const latest=picks.find(p=>p.status!=='pending')
  const active=picks.find(p=>p.status==='pending'&&p.id!==lockedId)
  return <>
    {active&&<small className="active-pick">In play · Innings {active.innings} · Over {active.over} · {active.bucket} runs</small>}
    <div role="status" aria-atomic="true">
      {latest&&<div key={latest.id} className={'result-card pts'+latest.points}>
        <small>Match {latest.cycle} · Innings {latest.innings} · Over {latest.over}</small>
        <strong>{outcome(latest)}</strong>
        <small>Your pick {latest.bucket} {latest.actualBucket?'· Actual '+latest.actualBucket:''}</small>
      </div>}
    </div>
    <details className="pick-log">
      <summary>My picks · {stats.played} scored</summary>
      <dl className="metrics">
        <div><dt>Exact</dt><dd>{stats.played?Math.round(100*stats.exact/stats.played)+'%':'—'}</dd></div>
        <div><dt>Streak</dt><dd>{stats.current}</dd></div>
        <div><dt>Best</dt><dd>{stats.best}</dd></div>
      </dl>
      <small>All time · {stats.exact} exact out of {stats.played} scored. Streaks count consecutive exact picks. Void overs don’t break a streak.</small>
      {!!stats.form?.length&&<div className="recent-form">
        <h3>Recent points</h3>
        <ol aria-label="Scored picks, newest first">{stats.form.map((score,i)=>
          <li key={i} data-points={score}>{score}</li>)}</ol>
        <small>Newest first · Exact 10 · Adjacent 3 · Miss 0</small>
      </div>}
      {stats.ranges&&stats.played>0&&<>
        <h3>Performance by pick</h3>
        <table className="pick-split" aria-label="All scored predictions by chosen range">
          <thead><tr><th scope="col">Runs</th><th scope="col">Exact</th><th scope="col">Adjacent</th><th scope="col">Pts</th></tr></thead>
          <tbody>{buckets.map(range=>{
            const item=stats.ranges?.[range]
            return <tr key={range}><th scope="row">{range}</th>
              {item?<><td>{item.exact}/{item.played}</td><td>{item.adjacent}</td><td>{item.points}</td></>:
                <td colSpan={3}>No scored picks</td>}</tr>
          })}</tbody>
        </table>
      </>}
      {!picks.length?<p>Choose a range and lock your first pick.</p>:<>
        <h3>Recent picks</h3>
        <ol>{picks.slice(0,limit).map(p=><li key={p.id}>
          <small>Match {p.cycle} · Innings {p.innings} · Over {p.over}</small>
          <div>Picked {p.bucket} runs</div><b>{outcome(p)}</b>
          {p.status==='scored'&&p.actualBucket&&<small>Actual {p.actualBucket} · {p.points===10?'Same range':p.points===3?'One range away':'Two ranges away'}</small>}
        </li>)}</ol>
        {limit<picks.length&&<button onClick={()=>more(n=>n+5)}>Show older picks</button>}
      </>}
    </details>
  </>
}
