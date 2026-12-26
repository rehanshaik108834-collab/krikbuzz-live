import React,{useEffect,useRef,useState} from 'react'
import type {Session} from './Account.tsx'
import type {Ball} from '../cricket/score.ts'
import {teams} from '../cricket/teams.ts'
import {Install} from './Install.tsx'
import {Alerts} from './Alerts.tsx'

type Panel='alerts'|'offline'
type Props={session:Session|null,signIn:()=>void,live:boolean,saved:boolean,ball?:Ball,openCard:()=>void}

export function DeviceTools({session,signIn,live,saved,ball,openCard}:Props){
  const [active,set]=useState<Panel|null>(null)
  const group=useRef<HTMLDivElement>(null)
  function close(){
    group.current?.querySelector<HTMLButtonElement>('.tools[aria-expanded=true]')?.focus()
    set(null)
  }
  useEffect(()=>{
    if(!active)return
    function outside(event:Event){
      if(!group.current?.contains(event.target as Node))set(null)
    }
    function escape(event:KeyboardEvent){if(event.key==='Escape')close()}
    document.addEventListener('pointerdown',outside)
    document.addEventListener('focusin',outside)
    document.addEventListener('keydown',escape)
    return ()=>{
      document.removeEventListener('pointerdown',outside)
      document.removeEventListener('focusin',outside)
      document.removeEventListener('keydown',escape)
    }
  },[active])
  function trigger(panel:Panel,label:string,path:string){
    return <button className="tools" aria-label={label} title={label} aria-expanded={active===panel}
      aria-controls={panel+'-panel'} onClick={()=>set(active===panel?null:panel)}>
      <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d={path}/>
      </svg>
      <span>{label}</span>
    </button>
  }
  return <div className="device-tools" ref={group}>
    {trigger('alerts','Alerts','M18.5 9a6.5 6.5 0 0 0-13 0c0 5-2.5 5.5-2.5 8h18c0-2.5-2.5-3-2.5-8M10 20a2.5 2.5 0 0 0 4 0')}
    <section id="alerts-panel" hidden={active!=='alerts'} className="install panel" aria-label="Wicket alerts">
      <strong>Wicket alerts</strong>
      <small>Get notified about wickets for 10 minutes, even in the background.</small>
      <Alerts session={session} signIn={()=>{close();signIn()}} live={live}/>
    </section>
    {trigger('offline','Offline Scoreboard','M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4')}
    <section id="offline-panel" hidden={active!=='offline'} className="install panel" aria-label="Offline Scoreboard">
      <Install saved={saved}>
        {saved&&ball&&<>
          <div className="device-score">
            <b>{teams[ball.innings-1].name} · {ball.runs}/{ball.wickets}</b>
            <small>{ball.overs} ov · Last ball {new Date(ball.generatedAt).toLocaleTimeString()}</small>
          </div>
          <button onClick={()=>{set(null);openCard()}}>Open scorecard</button>
        </>}
      </Install>
    </section>
  </div>
}
