import {Voice} from './Voice.tsx'
import React,{useState} from 'react'
import type {Session} from './Account.tsx'

import type {Evidence} from './evidence.ts'
type Reply={id:number,question:string,answer:string,source:string,cycle:number,innings:number,overs:string,throughSeq:number,evidence?:Evidence}
function Proof({proof}:{proof:Evidence}){
  const [limit,show]=useState(6)
  const {notes,deliveries}=proof
  return <details className="proof">
    <summary>View calculation</summary>
    {notes.map(note=><div key={note}>{note}</div>)}
    {deliveries.length?<><strong>Source deliveries · {deliveries.length}</strong>
      <ol>{deliveries.slice(0,limit).map(b=><li key={b.seq}>
        <small>#{b.seq} · Innings {b.innings} · {b.overs} ov</small>
        <div>{b.name} · {b.label}</div>
      </li>)}</ol>
      {limit<deliveries.length&&<button type="button" onClick={e=>{
        const firstNew=e.currentTarget.previousElementSibling?.children.length??0
        const list=e.currentTarget.previousElementSibling
        show(limit+12)
        requestAnimationFrame(()=>{
          const target=list?.children[firstNew] as HTMLElement|undefined
          if(target){target.tabIndex=-1;target.focus()}
        })
      }}>More deliveries ({deliveries.length-limit} left)</button>}
    </>:<small>No matching deliveries in this snapshot.</small>}
  </details>
}
const examples=['Who is the top scorer?','How many sixes?','Current partnership?','Who hit the most boundaries?','Who are the current batsmen?','Who is the current bowler?','What is the dot-ball percentage?','How many runs does Delhi Kings need to win?']
export function Ask({session,live,expire,visible=true}:{visible?:boolean,session:Session|null,live:boolean,expire:()=>void}){
  const [draft,write]=useState('')
  const [listening,record]=useState(false)
  const [busy,wait]=useState(false)
  const [error,report]=useState('')
  const [remaining,quota]=useState<number>()
  const [replies,save]=useState<Reply[]>([])
  async function submit(question:string){
    if(!question||listening||busy||!live)return
    wait(true)
    report('')
    try{
      const response=await fetch('/api/matches/demo/ask',{
        method:'POST',signal:AbortSignal.timeout(12000),
        headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session.token}:{})},
        body:JSON.stringify({question})
      })
      if(response.status===401){expire();return}
      const data=await response.json()
      quota(data.remaining)
      if(response.status===429){
        report('Question limit reached. Try again in '+response.headers.get('Retry-After')+' seconds.'+
          (session?'':' Sign in for a higher limit.'))
        return
      }
      if(!response.ok){report(data.error||'Could not answer. Please retry.');return}
      save(old=>[{...data,question,id:(old[0]?.id??0)+1},...old.slice(0,9)])
      write('')
    }catch{report('Could not reach Ask the Match. Please retry.')}
    finally{wait(false)}
  }
  return <div className="chat ask">
    <h2>Ask the Match</h2>
    <form onSubmit={e=>{e.preventDefault();void submit(draft.trim())}}>
      <label htmlFor="question">Ask about players, the chase or scoring patterns.</label>
      <div className="ask-entry"><textarea rows={2} id="question" onKeyDown={e=>{
          if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();void submit(draft.trim())}
        }} readOnly={listening} disabled={busy} maxLength={240} value={draft}
        placeholder="Who is on strike?" onChange={e=>write(e.target.value.replace(/[\r\n]+/g,' '))}/>
        <button disabled={!live||busy||listening||!draft.trim()}>Ask</button></div>
      {visible&&live&&!busy&&<Voice write={write} active={record}/>}
      <small className="ask-info">Figures come from the scorecard. Cloudflare AI may interpret your question. Keep personal details private.</small>
      <div className="suggestions">{examples.slice(0,2).map(q=><button key={q} type="button" disabled={!live||busy||listening} onClick={()=>submit(q)}>{q}</button>)}</div>
      <details className="topics"><summary>More questions</summary><div className="suggestions">{examples.slice(2).map(q=><button key={q} type="button"
        disabled={!live||busy||listening} onClick={()=>submit(q)}>{q}</button>)}</div></details>
      <small>{session?'Fans · 20':'Guests · 3'} questions per 10 minutes{remaining!=null?' · '+remaining+' left at last request':''}</small>
    </form>
    {error&&<div role="alert">{error}</div>}
    <div role="status" aria-live="polite" aria-atomic="true">{!live?'Waiting for the live feed…':busy?'Checking the scorecard…':
      replies[0]&&<span className="sr">{replies[0].answer}{replies[0].evidence?' Calculation available below.':''}</span>}</div>
    <div className="answers">{replies.map(r=><div className="reply" key={r.id}><p><small>{r.question}</small><br/>
      <b>{r.answer}</b><br/><small>Match {r.cycle} · Innings {r.innings} · {r.overs} ov · #{r.throughSeq}
      {r.source==='clarify'?' · Choose a measure':r.source==='unavailable'?' · Try a suggested question':r.source==='cloudflare'?' · AI + scorecard':' · Scorecard'}</small></p>
      {r.evidence&&<Proof proof={r.evidence}/>}</div>)}</div>
  </div>
}
