import React,{useEffect,useRef,useState} from 'react'
import type {Delivery} from './recovery.ts'
import {player,teams} from '../cricket/teams.ts'

const modes=['balls','wicket','scorebook'] as const
const names=['This over','Wickets','Scorebook']
import {mount,type Shape} from './figures.js'
import {inspectInnings,fallFor,stumpFor} from './explorer.ts'

function Model({shape,choose,selected}:{selected:number,shape:Shape,choose:(index:number)=>void}){
  const model=useRef<ReturnType<typeof mount>|null>(null)
  const root=useRef<HTMLDivElement>(null)
  const pick=useRef(choose)
  pick.current=choose
  useEffect(()=>{
    const stage=root.current!
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    svg.setAttribute('viewBox','0 0 400 320')
    stage.append(svg)
    const handle=mount(shape,stage,svg,i=>pick.current(i))
    model.current=handle
    return ()=>{handle.destroy();svg.remove()}
  },[shape])
  useEffect(()=>{model.current?.focus(selected)},[selected,shape])
  return <div ref={root} data-hairline={shape} aria-hidden="true" className="figure"/>
}

export function Lens({current}:{current:Delivery[]}){
  const modal=useRef<HTMLDialogElement>(null)
  const [snapshot,store]=useState<Delivery[]>([])
  const [mode,change]=useState(0)
  const [index,choose]=useState(0)
  const [innings,setInnings]=useState(1)
  const {last,latest,groups}=React.useMemo(()=>inspectInnings(snapshot,innings),[snapshot,innings])
  const group=groups[mode][index]??[]
  const count=groups[mode].length
  const runs=group.reduce((sum,b)=>sum+b.added,0)
  function open(m:number){
    const n=current.at(-1)!.innings
    store(current)
    setInnings(n)
    change(m)
    choose(inspectInnings(current,n).latest[m])
  }
  function switchInnings(){
    const n=3-innings
    setInnings(n)
    choose(inspectInnings(snapshot,n).latest[mode])
  }
  React.useLayoutEffect(()=>{if(snapshot.length)modal.current?.showModal()},[snapshot])
  return <><div className="lenslinks">{names.map((name,i)=>
    <button key={name} onClick={()=>open(i)} aria-haspopup="dialog">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M6 6Q16 6 18 18M8 4Q18 5 20 16','M5 6v14M12 6v14M19 6v14M4 3h6m4 0h6M2 21h20','M6 3h14v18H6Q3 21 3 18V6q0-3 3-3ZM4 17h16M8 3v14m3-9h6m-6 4h4'][i]}/>
    </svg>{name}</button>)}</div>
    {last&&<dialog className="lens" ref={modal} onClose={()=>store([])} aria-label="Match explorer">
      <div className="dialogTitle">Match explorer<button aria-label="Close explorer" onClick={()=>modal.current?.close()}>×</button></div>

        <div className="lensmodes">{names.map((label,i)=><button key={label} aria-pressed={mode===i} onClick={()=>{change(i);choose(latest[i])}}>{label}</button>)}</div>
        <div className="stamp">{teams[innings-1].name} · {last.overs} overs · Match {last.cycle}
        {snapshot.at(-1)?.innings===2&&<button onClick={switchInnings}>Innings {3-innings} ↗</button>}</div>
        <div className="showcase">
          <Model shape={modes[mode]} selected={mode===1?stumpFor(index,count):index} choose={i=>choose(mode===1?fallFor(i,count):i)}/>
          <div aria-live="polite"><h2>{mode===0?'Over '+last.over+' · Ball '+(index+1):mode===1?count?'Wicket '+(index+1):'No wickets yet':'Over '+(index+1)}</h2>
          <p>{group.length?mode===1?group[0].dismissal:runs+' run'+(runs===1?'':'s'):mode===1?'No dismissals':last.ended?'Not played':'Yet to come'}</p>
          <small>{['Scrub the balls or choose a slot. Extras stay with the next legal ball.','The stumps recall the last three dismissals. Choose any fall below.','Move up the pages or select an over below.'][mode]}</small></div>
        </div>
        <div className="scrubber" data-mode={mode} role="group" aria-label={["Ball","Wicket","Over"][mode]}>{Array.from({length:count},(_,i)=><button key={i} aria-pressed={index===i} onClick={()=>choose(i)}>{i+1}</button>)}</div>
        <section aria-live="polite">{group.map(b=><div key={b.seq} className="inspect"><span>{b.overs}</span><b>{player(b.innings,b.batter).name} · {b.dismissal||b.event}</b><span>{b.runs}/{b.wickets}</span></div>)}</section>
        <button className="lock" onClick={()=>modal.current?.close()}>Back to match</button>

    </dialog>}</>
}