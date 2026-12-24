import {InningsReview} from './InningsReview.tsx'
import {Alerts} from './Alerts.tsx'
import {Install} from './Install.tsx'
import React,{useEffect,useLayoutEffect,useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Account,type Session} from './Account.tsx'
import type {Bucket,Window} from './prediction.ts'
import {Predict} from './Predict.tsx'
import {Ask} from './Ask.tsx'
import {FanChat} from './FanChat.tsx'
import {Scorecard} from './Scorecard.tsx'
import {Commentary,Recap,Score} from './MatchView.tsx'
import {useMatch} from './useMatch.ts'
import './style.css'
import './studio.css'

function Match(){
  const {centre,saved,reports,messages,update,revision,status,missed,moment,dismiss,retry}=useMatch()
  const [session,save]=useState<Session|null>(null)
  const [draft,choose]=useState<(Window & {bucket:Bucket})|null>(null)
  const [view,selectView]=useState(navigator.onLine?'Commentary':'Scorecard')
  const stream=useRef<HTMLElement>(null)
  function show(next:string){
    selectView(next)
    const panel=stream.current
    if(!panel)return
    panel.scrollTop=0
    const {top}=panel.getBoundingClientRect()
    if(top<0||top>window.innerHeight*.55)panel.scrollIntoView({block:'start'})
  }
  const [tools,toggleTools]=useState(false)
  const [opened,open]=useState(false)
  const [updateReady,ready]=useState(false)
  useEffect(()=>{
    if(!('serviceWorker' in navigator))return
    const sw=navigator.serviceWorker
    let lastCheck=0
    const check=()=>{
      if(document.hidden||!navigator.onLine||Date.now()-lastCheck<15000)return
      lastCheck=Date.now()
      void sw.getRegistration().then(reg=>reg?.update()).catch(()=>{})
    }
    function receive(event:MessageEvent){
      if(event.data?.type!=='shell-ready'||!Array.isArray(event.data.files)||!event.ports[0])return
      event.ports[0].postMessage('received')
      const script=document.querySelector<HTMLScriptElement>('script[type=module][src]')
      if(script&&!event.data.files.includes(new URL(script.src).pathname))ready(true)
    }
    const timer=setInterval(check,60000)
    sw.addEventListener('message',receive)
    document.addEventListener('visibilitychange',check)
    window.addEventListener('online',check)
    window.addEventListener('pageshow',check)
    return ()=>{
      clearInterval(timer)
      sw.removeEventListener('message',receive)
      document.removeEventListener('visibilitychange',check)
      window.removeEventListener('online',check)
      window.removeEventListener('pageshow',check)
    }
  },[])
  useEffect(()=>{
    if(!updateReady||session||opened||draft)return
    if(!Array.from(document.querySelectorAll('input')).some(input=>input.type!=='range'&&input.value))location.reload()
  },[updateReady,session,opened,draft])
  const dialog=useRef<HTMLDialogElement>(null)
  const returnToPick=useRef(false)
  const showAccount=(fromPick=false)=>{
    returnToPick.current=fromPick
    open(true)
    dialog.current?.showModal()
  }
  const signIn=()=>showAccount()
  // The signed-in panel replaces the guest panel. Focus only after it mounts.
  useLayoutEffect(()=>{
    if(opened)return
    dialog.current?.close()
    if(returnToPick.current){
      const target=document.getElementById('predict')??document.getElementById('match')
      target?.focus()
      returnToPick.current=false
    }
  },[opened])
  const expire=()=>{choose(null);save(null);signIn()}
  const ball=centre?.current.at(-1)
  const live=status==='Live'
  const offline=status==='Reconnecting'||status==='Offline'
  const cached=offline||status==='Connecting'
  const gap=live?missed.length:0
  const id=session?.user.id??'guest'
  return <>
    <a className="skip" href="#match">Skip to match</a>
    {live&&<a className="skip" href="#predict">Skip to prediction</a>}
    {live&&<a className="skip" href="#ranks">Skip to leaderboard</a>}
    <header><div className="wrap">
      <strong className="brand"><i aria-hidden="true"/>krikbuzz</strong>
      <span className="divider"/> <span className="centre">Match centre</span>
      <span className={'signal '+(live?'on':'')} role="status">{status}</span>
      <button className="tools" aria-label="Wicket alerts and offline access" title="Wicket alerts and offline access"
        aria-expanded={tools} aria-controls="device" onClick={()=>toggleTools(value=>!value)}>
        <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18.5 9a6.5 6.5 0 0 0-13 0c0 5-2.5 5.5-2.5 8h18c0-2.5-2.5-3-2.5-8M10 20a2.5 2.5 0 0 0 4 0"/>
        </svg>
        <span>Alerts &amp; offline</span>
      </button>
      <button disabled={offline} className="login" onClick={signIn} aria-haspopup="dialog">{session?.user.name||'Sign in'}</button>
    </div></header>
    <dialog ref={dialog} onClose={()=>open(false)} aria-label="Fan account">
      <div className="dialogTitle">Fan account<button aria-label="Close account" onClick={()=>dialog.current?.close()}>×</button></div>
      {opened&&<Account key={id} session={session} save={s=>{if(!s)choose(null);save(s);open(false)}}/>}
    </dialog>
    <section id="device" className="wrap" hidden={!tools} aria-label="Match on this device">
      <Install saved={saved}><Alerts session={session} signIn={signIn} live={live}/></Install>
    </section>
    <main id="match" className="wrap" tabIndex={-1}>
      {updateReady&&<div className="notice" role="status">Update ready. Reloading clears drafts{session?' and signs you out':''}. <button onClick={()=>location.reload()}>Reload now</button></div>}
      {cached&&ball&&<div className="notice" role="status">Saved score · {new Date(ball.generatedAt).toLocaleString()} · #{ball.seq} <button onClick={()=>show('Scorecard')}>Scorecard</button> <button onClick={retry}>Retry now</button></div>}
      <div role="status" className="sr">{gap?'Recovered '+gap+' missed deliveries.':''}</div>
      <div role="status" className="sr">{live&&ball?.event==='W'?'Wicket at '+ball.overs+' overs.':''}</div>
      {ball&&centre?<div className="layout">
        <div className="primary">
          <Score current={centre.current} saved={cached}/>
          {!!gap&&<Recap key={missed[0].seq} rows={missed} highlight={moment} dismiss={()=>{dismiss();document.getElementById('match')?.focus()}}/>}
          {live&&<InningsReview reports={reports}/>}
          <section ref={stream} className="panel stream" aria-label="Match details">
            <nav aria-label="Match views">{['Commentary','Scorecard','Fan chat','Ask'].map(v=>
              <button key={v} aria-pressed={view===v} onClick={()=>show(v)}>
                {v!=='Ask'&&<svg className="navicon" aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d={v==='Commentary'?'M4 6h16M4 12h12M4 18h8':v==='Scorecard'?'M4 4h16v16H4zM4 10h16M10 10v10':'M5 4h14q2 0 2 2v10q0 2-2 2h-9l-5 3v-3q-2 0-2-2V6q0-2 2-2M8 10h8M8 14h4'}/>
                </svg>}{v==='Ask'&&<svg aria-hidden='true' width='17' height='17' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'><path d='M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 9a3 3 0 1 1 4 3l-1 2m0 2v2'/></svg>}{v}</button>)}</nav>
            <div className="view" hidden={view!=='Fan chat'}><FanChat signIn={signIn} key={id} session={session} live={live} messages={messages} update={update} expire={expire}/></div>
            <div className="view" hidden={view!=='Ask'}><Ask visible={view==='Ask'} key={id} session={session} live={live} expire={expire}/></div>
            {view==='Scorecard'&&<Scorecard current={centre.current}/>}
            {view==='Commentary'&&<Commentary rows={centre.recent}/>}
          </section>
        </div>
        <aside className="rail" aria-label="Fan competition">
          {cached?<div className="panel waiting">Predictions and rankings resume when connected.</div>:<Predict draft={draft} choose={choose} key={id} ball={ball} live={live} session={session} revision={revision} expire={expire} signIn={()=>showAccount(true)}/> }
        </aside>
      </div>:<div className="panel waiting" role="status">{offline?'No saved match yet. Connect once to save the scorecard.':'Connecting to the live match…'}</div>}
      {ball&&<a className="back" href="#match">Back to score ↑</a>}
    </main>
  </>
}
createRoot(document.getElementById('root')!).render(<Match/>)
