import React,{useId,useState} from 'react'
import {teams} from '../cricket/teams.ts'
import {overs,type Ball} from '../cricket/score.ts'

const colors=['#087558','#b32852']
export function Progress({rows}:{rows:Ball[]}){
  const id=useId()
  const [pin,choose]=useState<number|null>(null)
  const [hover,preview]=useState<number|null>(null)
  const last=rows.at(-1)!
  const lines=[1,2].map(i=>rows.filter(b=>b.innings===i)).filter(line=>line.length)
  const at=hover??pin??last.legalBalls
  const high=Math.max(20,Math.ceil(Math.max(...lines.map(line=>line.at(-1)!.runs))/20)*20)
  const x=(n:number)=>30+4.6*n
  const y=(n:number)=>130-n*112/high
  const points=lines.map(line=>line.findLast(b=>b.legalBalls<=at))
  const labels=points.map((b,i)=>teams[i].name+' '+(b?.runs??0)+'/'+(b?.wickets??0)+
    (lines[i].at(-1)!.legalBalls<at?' final':''))
  const delta=(points[1]?.runs??0)-(points[0]?.runs??0)
  function position(e:React.PointerEvent<SVGSVGElement>){
    const rect=e.currentTarget.getBoundingClientRect()
    return Math.min(last.legalBalls,Math.max(0,Math.round(((e.clientX-rect.left)*320/rect.width-30)/4.6)))
  }
  return <details className="progress" open>
    <summary>Score progression <small>{last.innings===1?'First innings':'Compare innings'}</small></summary>
    <div className="legend">{labels.map((label,i)=><strong key={i}>{label}</strong>)}</div>
    <div className="plot">
      <svg viewBox="0 0 320 154" aria-hidden="true"
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);preview(null);choose(position(e))}}
        onPointerMove={e=>{
          if(e.currentTarget.hasPointerCapture(e.pointerId))choose(position(e))
          else if(e.pointerType==='mouse')preview(position(e))
        }}
        onPointerLeave={()=>preview(null)} onPointerCancel={()=>preview(null)}>
        <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor={colors[last.innings-1]} stopOpacity=".18"/>
          <stop offset="1" stopColor={colors[last.innings-1]} stopOpacity=".01"/>
        </linearGradient></defs>
        {[0,1,2,3,4].map(i=>i*high/4).map(n=><g key={n}>
          <path d={'M30 '+y(n)+'H306'} stroke="#d3e0d9" strokeDasharray={n?'3 3':undefined}/>
          <text x="24" y={y(n)+3} textAnchor="end">{n}</text>
        </g>)}
        {[0,2,4,6,8,10].map(n=><text key={n} x={x(n*6)} y="146" textAnchor="middle">{n}</text>)}
        {lines.map((line,i)=>{
          const path='M30 130 '+line.map(b=>'L'+x(b.legalBalls)+' '+y(b.runs)).join(' ')
          return <g key={i}>
            {i===last.innings-1&&<path d={path+'V130Z'} fill={'url(#'+id+')'}/>}
            <path fill="none" stroke={colors[i]} strokeWidth="2.2" strokeLinecap="round"
              strokeLinejoin="round" strokeDasharray={i?'6 3':undefined} d={path}/>
            {line.filter(b=>b.dismissal).map(b=><circle key={b.seq} cx={x(b.legalBalls)} cy={y(b.runs)}
              r="2.7" fill="white" stroke={colors[i]} strokeWidth="1.5"/>)}
          </g>
        })}
        <path d={'M'+x(at)+' 10V130'} stroke="#314d42" strokeDasharray="3 3"/>
        {points.map((b,i)=>lines[i].at(-1)!.legalBalls>=at&&<circle key={i} cx={x(at)} cy={y(b?.runs??0)}
          r="4" stroke="white" strokeWidth="1.5" fill={colors[i]}/>)}
      </svg>
      {(hover!==null||pin!==null)&&<div className="plot-tip" aria-hidden="true" data-right={at<30}>
        <b>{overs(at)} ov</b>{labels.map((label,i)=><span key={i}>{label}</span>)}
      </div>}
    </div>
    <div className="axes"><span>Runs by over</span><span>○ Wicket</span></div>
    <div className="scrub"><strong>{overs(at)} ov</strong>
      <input type="range" aria-label="Inspect score by legal ball" min={0} max={last.legalBalls}
        aria-valuetext={overs(at)+' overs, '+labels.join(', ')} disabled={!last.legalBalls}
        value={at} onChange={e=>{preview(null);choose(Number(e.target.value))}}/>
      <button disabled={pin===null} onClick={()=>{preview(null);choose(null)}}>Latest</button>
    </div>
    <small>{last.result&&at===last.legalBalls?last.result+' ':lines.length===2&&at<=lines[0].at(-1)!.legalBalls?
      (delta===0?'Scores level':teams[1].name+' '+Math.abs(delta)+(Math.abs(delta)===1?' run':' runs')+(delta>0?' ahead':' behind'))+' after '+overs(at)+' overs. ':
      'Tap or drag to inspect the score. '}Extras count before the next legal ball.</small>
  </details>
}
