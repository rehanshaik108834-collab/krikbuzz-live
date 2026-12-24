import React,{useState} from 'react'
import {teams} from './teams.ts'
import {overs,type Ball} from './score.ts'

export function Progress({rows}:{rows:Ball[]}){
  const [pin,choose]=useState<number|null>(null)
  const last=rows.at(-1)!
  const lines=[1,2].map(i=>rows.filter(b=>b.innings===i)).filter(line=>line.length)
  const at=pin??last.legalBalls
  const high=Math.max(10,Math.ceil(Math.max(...lines.map(line=>line.at(-1)!.runs))/10)*10)
  const x=(n:number)=>28+n*4.6
  const y=(n:number)=>106-n*96/high
  const labels=lines.map((line,i)=>{
    const b=line.findLast(row=>row.legalBalls<=at)
    const past=line.at(-1)!.legalBalls<at
    return teams[i].name+' '+(b?.runs??0)+'/'+(b?.wickets??0)+(past?' final':'')
  })
  return <details className="progress">
    <summary>Score progression <small>{last.innings===1?'First innings':'Compare innings'}</small></summary>
    <div className="legend">{labels.map(label=><strong key={label}>{label}</strong>)}</div>
    <svg viewBox="0 0 320 130" aria-hidden="true">
      {[0,high/2,high].map(n=><g key={n}>
        <path d={'M28 '+y(n)+'H304'} stroke="#dbe4f4"/>
        <text x="22" y={y(n)+4} textAnchor="end">{n}</text>
      </g>)}
      {[0,2,4,6,8,10].map(n=><text key={n} x={x(n*6)} y="124" textAnchor="middle">{n}</text>)}
      {lines.map((line,i)=><polyline key={i} fill="none" stroke={i?'#ab2854':'#254ee0'} strokeWidth="2.6"
        strokeLinejoin="round" strokeDasharray={i?'6 2':undefined}
        points={'28,106 '+line.map(b=>x(b.legalBalls)+','+y(b.runs)).join(' ')}/>)}
      <path d={'M'+x(at)+' 5v104'} stroke="#162849" strokeDasharray="3 3"/>
    </svg>
    <div className="scrub"><strong>{overs(at)} ov</strong>
      <input type="range" aria-label="Inspect score by legal ball" min={0} max={last.legalBalls}
        aria-valuetext={overs(at)+' overs, '+labels.join(', ')} disabled={!last.legalBalls}
        value={at} onChange={e=>choose(Number(e.target.value))}/>
      <button disabled={pin===null} onClick={()=>choose(null)}>Latest</button>
    </div>
    <small>Move the slider to see each score, including extras before the next legal ball.</small>
  </details>
}
