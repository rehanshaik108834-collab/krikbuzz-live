import React,{useState} from 'react'
import type {Summary} from '../ai/innings.ts'

export function InningsReview({reports}:{reports:Summary[]}){
  const [selected,select]=useState<{latest:number,seq:number}>()
  const active=selected&&selected.latest===reports[0]?.throughSeq?selected.seq:undefined
  const report=reports.find(r=>r.throughSeq===active)??reports[0]
  if(!report)return null
  return <details className="panel innings-review">
    <summary>
      <span><small>{report.source==='granite'?'AI innings summary':'Innings summary'} · Match {report.cycle} · I{report.innings}</small>
        <strong>{report.team} {report.score}</strong></span>
      <span>3 highlights</span>
    </summary>
    <div className="review-body">
      {reports.length>1&&<div className="options" aria-label="Completed innings" role="group">
        {reports.map(r=><button key={r.throughSeq} aria-pressed={r===report}
          onClick={()=>select({latest:reports[0].throughSeq,seq:r.throughSeq})}>Match {r.cycle} · I{r.innings}</button>)}
      </div>}
      <p>{report.summary}</p>
      <ol>{report.highlights.map(h=><li key={h.kind}><strong>{h.kind}</strong> {h.text}</li>)}</ol>
      <small>{report.source==='granite'?'Selected by Granite':'Scorecard fallback'} · Verified from #{report.fromSeq}–{report.throughSeq}</small>
    </div>
  </details>
}
