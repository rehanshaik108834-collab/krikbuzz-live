import {InningsReview} from './InningsReview.tsx'
import {Alerts} from './Alerts.tsx'
import {Install} from './Install.tsx'
import React,{useRef,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {Account,type Session} from './Account.tsx'
import {Predict} from './Predict.tsx'
import {Ask} from './Ask.tsx'
import {FanChat} from './FanChat.tsx'
import {Scorecard} from './Scorecard.tsx'
import {Commentary,Recap,Score} from './MatchView.tsx'
import {useMatch} from './useMatch.ts'
import './style.css'

function Match(){
  const {centre,saved,reports,messages,update,revision,status,missed,dismiss,retry}=useMatch()
  const [session,save]=useState<Session|null>(null)
  const [view,show]=useState(navigator.onLine?'Commentary':'Scorecard')
  const [tools,toggleTools]=useState(false)
  const [opened,open]=useState(false)
  const dialog=useRef<HTMLDialogElement>(null)
  const signIn=()=>{open(true);dialog.current?.showModal()}
  const expire=()=>{save(null);signIn()}
  const ball=centre?.current.at(-1)
  const live=status==='Live'
  const offline=status==='Reconnecting'||status==='Offline'
  const cached=offline||status==='Connecting'
  const gap=live?missed.length:0
  const id=session?.user.id??'guest'
  return <>
    <a className="skip" href="#match">Skip to match</a>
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
      {opened&&<Account key={id} session={session} save={s=>{save(s);dialog.current?.close()}}/>}
    </dialog>
    <section id="device" className="wrap" hidden={!tools} aria-label="Match on this device">
      <Install saved={saved}><Alerts session={session} signIn={signIn} live={live}/></Install>
    </section>
    <main id="match" className="wrap" tabIndex={-1}>
      {cached&&ball&&<div className="notice" role="status">Saved score · {new Date(ball.generatedAt).toLocaleString()} · #{ball.seq} <button onClick={()=>show('Scorecard')}>Scorecard</button> <button onClick={retry}>Retry now</button></div>}
      <div role="status" className="sr">{gap?'Recovered '+gap+' missed deliveries.':''}</div>
      <div role="status" className="sr">{live&&ball?.event==='W'?'Wicket at '+ball.overs+' overs.':''}</div>
      {ball&&centre?<div className="layout">
        <div className="primary">
          <Score current={centre.current} saved={cached}/>
          {!!gap&&<Recap key={missed[0].seq} rows={missed} dismiss={dismiss}/>}
          {live&&<InningsReview reports={reports}/>}
          <section className="panel stream">
            <nav aria-label="Match views">{['Commentary','Scorecard','Fan chat','Ask'].map(v=>
              <button key={v} aria-pressed={view===v} onClick={()=>show(v)}>{v==='Ask'&&<svg aria-hidden="true" viewBox="0 0 24 24" width="15" height="15" fill="currentColor">
                <path d="M10 2Q11 11 20 12Q11 13 10 22Q9 13 0 12Q9 11 10 2M19 0Q20 4 24 5Q20 6 19 10Q18 6 14 5Q18 4 19 0"/>
              </svg>}{v}</button>)}</nav>
            <div hidden={view!=='Fan chat'}><FanChat key={id} session={session} live={live} messages={messages} update={update} expire={expire}/></div>
            <div hidden={view!=='Ask'}><Ask visible={view==='Ask'} key={id} session={session} live={live} expire={expire}/></div>
            {view==='Scorecard'&&<Scorecard current={centre.current}/>}
            {view==='Commentary'&&<Commentary rows={centre.recent}/>}
          </section>
        </div>
        <aside className="rail" aria-label="Fan competition">
          {cached?<div className="panel waiting">Predictions and rankings resume when connected.</div>:<Predict key={id} ball={ball} live={live} session={session} revision={revision} expire={expire} signIn={signIn}/> }
        </aside>
      </div>:<div className="panel waiting" role="status">{offline?'No saved match yet. Connect once to save the scorecard.':'Connecting to the live match…'}</div>}
      {ball&&<a className="back" href="#match">Back to score ↑</a>}
    </main>
  </>
}
createRoot(document.getElementById('root')!).render(<Match/>)
