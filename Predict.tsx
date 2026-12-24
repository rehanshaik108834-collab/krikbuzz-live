import {MyPicks} from './MyPicks.tsx'
import React,{useEffect,useState} from 'react'
import type {Session} from './Account.tsx'
import type {Ball} from './score.ts'
import {upcoming,buckets,type Bucket,type PickStats,type PickResult,type Entry,type Window} from './prediction.ts'

export function Predict({ball,session,revision,live,expire,signIn,draft,choose}:{
  draft:(Window & {bucket:Bucket})|null,choose:(pick:Window & {bucket:Bucket})=>void,
  ball:Ball,session:Session|null,revision:number,live:boolean,expire:()=>void,signIn:()=>void
}){
  const window=upcoming(ball)
  const selected=draft&&draft.cycle===window.cycle&&draft.innings===window.innings&&draft.over===window.over?draft.bucket:null
  const [picks,store]=useState<PickResult[]>([])
  const [stats,setStats]=useState<PickStats|null>(null)
  const [entries,rank]=useState<Entry[]>([])
  const [position,setPosition]=useState<{key:string,rank:number,delta:number}|null>(null)
  const [scope,select]=useState('match')
  const [loading,wait]=useState(true)
  const [sending,send]=useState(false)
  const [error,report]=useState('')
  const [retry,reload]=useState(0)
  const token=session?.token
  const url='/api/matches/demo/'
  const headers=token?{Authorization:'Bearer '+token}:undefined
  const chosen=picks.find(p=>p.cycle===window.cycle&&p.innings===window.innings&&p.over===window.over)
  useEffect(()=>{
    const abort=new AbortController()
    const signal=abort.signal
    async function refresh(){
      report('')
      wait(true)
      try{
        const [board,mine]=await Promise.all([
          fetch(url+'leaderboard?scope='+scope,{signal}),
          token?fetch(url+'predictions/me',{signal,headers}):null])
        if(mine?.status===401){if(!signal.aborted)expire();return}
        if(!board.ok||mine&&!mine.ok)throw Error()
        const rows:Entry[]=(await board.json()).leaderboard
        const history=mine?await mine.json():null
        if(signal.aborted)return
        rank(rows)
        store(history?.predictions??[])
        setStats(history?.stats??null)
        const me=rows.find(row=>row.userId===session?.user.id)
        const key=scope==='all'?scope:String(ball.cycle)
        setPosition(old=>me?{key,rank:me.rank,delta:old?.key===key?old.rank-me.rank:0}:null)
      }catch{if(!signal.aborted)report('Could not refresh rankings and picks.')}
      finally{if(!signal.aborted)wait(false)}
    }
    void refresh()
    return ()=>abort.abort()
  },[scope,token,revision,retry,ball.cycle])
  async function submit(bucket:Bucket){
    send(true)
    report('')
    try{
      const r=await fetch(url+'predictions',{method:'POST',headers:{...headers,'Content-Type':'application/json'},
        body:JSON.stringify({...window,bucket}),signal:AbortSignal.timeout(8000)})
      if(r.status===401){expire();return}
      const result=await r.json()
      if(!r.ok){report(result.error||'Pick failed.');return}
      store(old=>[result,...old.filter(p=>p.id!==result.id)].slice(0,40))
      reload(n=>n+1)
    }catch{report('Could not confirm your pick. Refresh to check.')}
    finally{send(false)}
  }
  return <><section className="panel predict" id="predict">
    <div className="kicker"><svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" strokeWidth="2" fill="none">
      <circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>
    </svg> Over prediction <small>+10 pts</small></div>
    <h3>Predict over {window.over}<small>{window.cycle!==ball.cycle?'Next match · ':''}Innings {window.innings}</small></h3>
    <small>Runs including extras · Locks on ball one</small>
    <div className="options" role="group" aria-label="Predicted runs">{buckets.map(k=><button key={k} aria-pressed={(chosen?.bucket??selected)===k}
      disabled={!live||loading||sending||!!chosen} onClick={()=>choose({...window,bucket:k})}>{k.replace('-','–')}</button>)}</div>
    {chosen?<div className="locked" role="status">Pick locked · {chosen.bucket} runs</div>:
      <button className="lock" disabled={!live||sending||loading||!!session&&!selected}
        onClick={()=>session?selected&&submit(selected):signIn()}>
        {!live?'Waiting for play…':sending?'Locking pick…':loading?'Checking picks…':!session?selected?'Sign in to confirm '+selected.replace('-','–'):'Sign in to predict':
          selected?'Lock '+selected.replace('-','–')+' runs':'Select a range'}
      </button>}
    <span role="status" className="sr">{selected&&!chosen?'Selected '+selected+' runs for over '+window.over:''}</span>
    {error&&<div role="alert">{error} <button onClick={()=>reload(n=>n+1)}>Refresh</button></div>}
    {session&&stats&&<MyPicks picks={picks} lockedId={chosen?.id} stats={stats}/>}
    <a className="jump" href="#ranks">Leaderboard ↓</a>
    <details className="rules"><summary>Scoring rules</summary><p>10 points for an exact pick, 3 for a neighboring range and 0 otherwise. Incomplete overs are void. Picks lock on the first delivery.</p></details>
  </section>
  <section className="panel ranks" id="ranks">
    <h3><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7M12 15v5m-5 1h10"/></svg>Leaderboard<a className="jump" href="#predict">Predict ↑</a></h3>
    <div className="options" role="group" aria-label="Ranking period">{['match','all'].map(s=><button key={s} aria-pressed={scope===s}
      onClick={()=>select(s)}>{s==='match'?'This Match':'All Time'}</button>)}</div>
    {!loading&&!error&&session&&<div className="personal-rank" role="status">
      {position?<><strong>Your rank #{position.rank}</strong>
        {position.delta!==0&&<span>{position.delta>0?'Up ':'Down '}{Math.abs(position.delta)}</span>}
        <b>{entries.find(e=>e.userId===session.user.id)?.points} pts</b></>:'Your rank appears after a scored pick.'}
    </div>}
    {loading?'Updating…':error?null:!entries.length?<p className="emptyBoard">No scored picks yet.<small>Rankings update after a predicted over ends.</small></p>:
      <table aria-label="Leaderboard"><thead><tr><th>Rank · Fan</th><th>Picks</th><th>Exact</th><th>Pts</th></tr></thead>
      <tbody>{entries.map(r=><tr key={r.userId} className={session?.user.id===r.userId?'mine':undefined}><th scope="row"><span className="rankno">{r.rank}</span> {r.name}{session?.user.id===r.userId?' (you)':''}</th>
        <td>{r.played}</td><td>{Math.round(100*r.exact/r.played)}%</td><td>{r.points}</td></tr>)}</tbody></table>}
  </section></>
}
