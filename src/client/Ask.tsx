import {Voice} from './Voice.tsx'
import React,{useState,useRef,useEffect} from 'react'
import type {Session} from './Account.tsx'

import type {Evidence} from '../ai/evidence.ts'
type Reply={team?:string,role?:'bowling'|'batting',context?:string,players?:string[],follow?:boolean,id:number,question:string,answer:string,source:string,cycle:number,innings:number,overs:string,throughSeq:number,evidence?:Evidence}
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
const examples=['Who is the top scorer?','How many sixes?','Current partnership?','Who hit the most boundaries?','Who are the current batsmen?','Who is the current bowler?','What is the dot-ball percentage?','How many runs does Delhi Kings need to win?', 'Who has the best economy?', 'Who hit the most sixes?', 'Which Delhi batter has the highest boundary share?', 'Compare both teams', 'What is the highest partnership?', 'What happened in over 1?']
export function Ask({session,live,expire,visible=true}:{visible?:boolean,session:Session|null,live:boolean,expire:()=>void}){
  const [draft,write]=useState('')
  const [listening,record]=useState(false)
  const [busy,wait]=useState(false)
  const [error,report]=useState('')
  const [remaining,quota]=useState<number>()
  const [replies,save]=useState<Reply[]>([])
  const [focus,select]=useState<Reply>()
  const active=focus?.players??[]
  const blocked=!live||busy||listening
  const followUps=focus?.team?[['Mumbai Waves','What about Mumbai Waves?'],['Delhi Kings','What about Delhi Kings?']]:active.length>1?active.map(name=>[name,name]):focus?.role==='bowling'?[
    ['Economy','What is their economy?'],['Wickets','How many wickets have they taken?'],['Conceded','How many runs have they conceded?']
  ]:[
    ['Sixes','How many sixes did they hit?'],
    ['Strike rate','What is their strike rate?'],
    ['Boundary share','What percentage of their runs came from boundaries?'],
    ['Compare','Compare them with the second-highest scorer']
  ]
  async function submit(question:string){
    if(!question||listening||busy||!live)return
    wait(true)
    report('')
    try{
      const response=await fetch('/api/matches/demo/ask',{
        method:'POST',signal:AbortSignal.timeout(12000),
        headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session.token}:{})},
        body:JSON.stringify({question,context:focus?.context})
      })
      if(response.status===401){expire();return}
      const data=await response.json()
      if(response.status===409)select(undefined)
      if(data.remaining!=null)quota(data.remaining)
      if(response.status===429){
        report('Question limit reached. Try again in '+response.headers.get('Retry-After')+' seconds.'+
          (session?'':' Sign in for a higher limit.'))
        return
      }
      if(!response.ok){report(data.error||'Could not answer. Please retry.');return}
      const reply={...data,question,id:(replies[0]?.id??0)+1}
      select(reply.context?reply:undefined)
      save(old=>[reply,...old.slice(0,9)])
      write('')
    }catch{report('Could not reach Ask the Match. Please retry.')}
    finally{wait(false)}
  }
  const answer=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const latest=answer.current
    if(!latest?.getClientRects().length)return
    latest.focus({preventScroll:true})
    latest.scrollIntoView({block:'nearest'})
  },[replies])
  const composer=
    <form key="composer" onSubmit={e=>{e.preventDefault();void submit(draft.trim())}}>
      {focus&&<section className="ask-focus" aria-label="Follow-up context">
        <section className="ask-focus-title"><span>Match {focus.cycle} · #{focus.throughSeq}</span>
          <button type="button" disabled={blocked} onClick={()=>{select(undefined);report('')}}>New question</button>
        </section>
        <strong>{focus.team??active.join(' · ')}</strong>
        <small>{focus.team?'Check the same calculation for either side.':active.length>1?'Choose a player to continue.':'Follow-ups use this snapshot. New topics use live data.'}</small>
        <section className="ask-chips" aria-label="Follow-up questions">
          {followUps.map(([label,q])=><button key={q} type="button" disabled={blocked} onClick={()=>submit(q)}>{label}</button>)}
        </section>
      </section>}
      <label htmlFor="question">{focus?'Ask a follow-up or change the topic':'Ask about players, compare teams or explore a statistic.'}</label>
      <div className="ask-entry"><textarea rows={2} id="question" onKeyDown={e=>{
          if(e.key==='Enter'&&!e.nativeEvent.isComposing){e.preventDefault();void submit(draft.trim())}
        }} readOnly={listening} disabled={busy} maxLength={240} value={draft}
        placeholder={focus?followUps[0][1]:"Who is on strike?"} onChange={e=>write(e.target.value.replace(/[\r\n]+/g,' '))}/>
        <button disabled={!live||busy||listening||!draft.trim()}>Ask</button></div>
      {visible&&live&&!busy&&<Voice write={write} active={record}/>}
      <small className="ask-info">Figures come from the scorecard. Cloudflare AI may interpret your question. Keep personal details private.</small>
      {!focus&&<div className="suggestions">{examples.slice(0,2).map(q=><button key={q} type="button" disabled={!live||busy||listening} onClick={()=>submit(q)}>{q}</button>)}</div>}
      <details className="topics" key={replies[0]?.id}><summary>More questions</summary><div className="suggestions">{examples.slice(focus?0:2).map(q=><button key={q} type="button"
        disabled={!live||busy||listening} onClick={()=>submit(q)}>{q}</button>)}</div></details>
      <small>{session?'Fans · 20':'Guests · 3'} questions per 10 minutes{remaining!=null?' · '+remaining+' left at last request':''}</small>
    {error&&<div role="alert">{error}</div>}
    </form>
  const responses=replies.map(r=><div className="reply" tabIndex={-1} ref={r===replies[0]?answer:null} key={r.id}><p><small>{r.question}</small><br/>
      <b>{r.answer}</b><br/><small>Match {r.cycle} · Innings {r.innings} · {r.overs} ov · #{r.throughSeq}
      {r.follow?' · Follow-up':''}{r.source==='clarify'?' · Choose a measure':r.source==='unavailable'?' · Try a suggested question':r.source==='cloudflare'?' · AI + scorecard':' · Scorecard'}</small></p>
      {r.evidence&&<Proof proof={r.evidence}/>}
      {r.context&&focus?.id!==r.id&&<button className="continue-ask" type="button" disabled={blocked} onClick={()=>{select(r);report('');document.getElementById('question')?.focus()}}>Follow up on this answer</button>}</div>)
  return <div className="chat ask">
    <h2>Ask the Match</h2>
    <div role="status" aria-live="polite" aria-atomic="true">{!live?'Waiting for the live feed…':busy?'Checking the scorecard…':
      replies[0]&&<span className="sr">{replies[0].answer}{replies[0].evidence?' Calculation available below.':''}</span>}</div>
    <div className="answers">{[...responses.slice(0,1),composer,...responses.slice(1)]}</div>
  </div>
}
