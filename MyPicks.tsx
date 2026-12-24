import React,{useState} from 'react'
import type {PickResult,PickStats} from './prediction.ts'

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
      {!picks.length?<p>Choose a range and lock your first pick.</p>:<>
        <h4>Recent picks</h4>
        <ol>{picks.slice(0,limit).map(p=><li key={p.id}>
          <small>Match {p.cycle} · Innings {p.innings} · Over {p.over}</small>
          <div>Picked {p.bucket} runs</div><b>{outcome(p)}</b>
        </li>)}</ol>
        {limit<picks.length&&<button onClick={()=>more(n=>n+5)}>Show older picks</button>}
      </>}
    </details>
  </>
}
