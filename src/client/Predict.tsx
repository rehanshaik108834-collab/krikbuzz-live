import {MyPicks} from './MyPicks.tsx'
import {useEffect,useState} from 'react'
import type {Session} from './Account.tsx'
import type {Ball} from '../cricket/score.ts'
import {upcoming,buckets,type Bucket,type PickStats,type PickResult,type Entry,type Window} from '../cricket/prediction.ts'

export function Predict({ball,onHistory,session,revision,live,expire,signIn,draft,choose}:{
  onHistory:(results:PickResult[])=>void,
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
  const [limit,expand]=useState(10)
  const [notice,announce]=useState('')
  const [issue,feedback]=useState('')
  const [loading,wait]=useState(true)
  // Keep only the current competition's standings visible during a background refresh.
  const boardKey=scope==='all'?'all':'match-'+ball.cycle
  const [loadedBoard,loaded]=useState('')
  const initial=loadedBoard!==boardKey
  const [sending,send]=useState(false)
  const [error,report]=useState('')
  const [retry,reload]=useState(0)
  const [historyError,setHistoryError]=useState(false)
  const ready=!!stats||!session
  const token=session?.token
  const url='/api/matches/demo/'
  const headers=token?{Authorization:'Bearer '+token}:undefined
  const chosen=picks.find(p=>p.cycle===window.cycle&&p.innings===window.innings&&p.over===window.over)
  useEffect(()=>{
    const abort=new AbortController()
    const signal=AbortSignal.any([abort.signal,AbortSignal.timeout(8000)])
    async function refresh(){
      report('')
      wait(true)
      try{
        const board=await fetch(url+'leaderboard?scope='+scope,{signal})
        if(!board.ok)throw Error()
        const rows:Entry[]=(await board.json()).leaderboard
        if(signal.aborted)return
        rank(rows)
        loaded(boardKey)
        const me=rows.find(row=>row.userId===session?.user.id)
        const key=scope==='all'?scope:String(ball.cycle)
        setPosition(old=>me?{key,rank:me.rank,delta:old?.key===key?old.rank-me.rank:0}:null)
      }catch{if(!abort.signal.aborted)report('Could not refresh rankings.')}
      finally{if(!abort.signal.aborted)wait(false)}
    }
    void refresh()
    return ()=>abort.abort()
  },[scope,token,revision,retry,ball.cycle,boardKey])
  // Keep private results independent of the selected leaderboard and its availability.
  useEffect(()=>{
    if(!token)return
    const abort=new AbortController()
    const signal=AbortSignal.any([abort.signal,AbortSignal.timeout(8000)])
    async function refreshPicks(){
      try{
        const response=await fetch(url+'predictions/me',{signal,headers})
        if(response.status===401){if(!signal.aborted)expire();return}
        if(!response.ok)throw Error()
        const history=await response.json()
        if(signal.aborted)return
        store(history.predictions)
        onHistory(history.predictions)
        setStats(history.stats)
        setHistoryError(false)
      }catch{if(!abort.signal.aborted)setHistoryError(true)}
    }
    void refreshPicks()
    return ()=>abort.abort()
  },[token,revision,retry,ball.cycle,onHistory])
  async function submit(bucket:Bucket){
    const title=document.getElementById('pick-title')
    if(document.activeElement?.classList.contains('lock'))title?.focus({preventScroll:true})
    send(true)
    feedback('')
    try{
      const r=await fetch(url+'predictions',{method:'POST',headers:{...headers,'Content-Type':'application/json'},
        body:JSON.stringify({...window,bucket}),signal:AbortSignal.timeout(8000)})
      if(r.status===401){expire();return}
      const result=await r.json()
      if(!r.ok){
        if(result.code==='DUPLICATE')reload(n=>n+1)
        feedback(result.error||'Pick failed.')
        return
      }
      announce('Pick locked for innings '+result.innings+', over '+result.over+', '+result.bucket+' runs.')
      store(old=>[result,...old.filter(p=>p.id!==result.id)].slice(0,40))
      reload(n=>n+1)
    }catch{feedback('Could not confirm your pick. Refresh to check.')}
    finally{send(false)}
  }
  return <><section className="panel predict" id="predict" tabIndex={-1} aria-labelledby="pick-title">
    <div className="kicker"><svg aria-hidden="true" viewBox="0 0 24 24" width="21" height="21" stroke="currentColor" strokeWidth="2" fill="none">
      <circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>
    </svg> Your pick <small>+10 pts</small></div>
    <h2 id="pick-title" tabIndex={-1}><span>Predict over {window.over}</span><small>{window.cycle!==ball.cycle?'Next match · ':''}Innings {window.innings}</small></h2>
    <small id="lock-rule">Includes extras · Locks at first ball</small>
    <div className="pick-clock">{!live?'Syncing the next over…':chosen?'Pick saved for over '+chosen.over:ball.ended||ball.legalBalls===ball.over*6?
      'Next delivery locks this pick':(ball.over*6-ball.legalBalls)+' legal '+(ball.over*6-ball.legalBalls===1?'ball':'balls')+' left this over'}</div>
    <div className="options" role="group" aria-label="Predicted runs" aria-describedby="pick-title lock-rule">{buckets.map(k=><button key={k} aria-pressed={(chosen?.bucket??selected)===k}
      disabled={!live||!ready||sending||!!chosen} onClick={()=>{feedback('');announce('');choose({...window,bucket:k})}}>{k.replace('-','–')}</button>)}</div>
    {chosen?<div className="locked">Pick locked · {chosen.bucket} runs</div>:
      <button className="lock" disabled={!live||sending||!ready||!!session&&!selected}
        onClick={()=>session?selected&&submit(selected):signIn()}>
        {!live?'Waiting for play…':sending?'Locking pick…':!ready?historyError?'Picks unavailable':'Checking picks…':!session?selected?'Sign in to confirm '+selected.replace('-','–'):'Sign in to predict':
          selected?'Lock '+selected.replace('-','–')+' runs':'Select a range'}
      </button>}
    <span role="status" className="sr">{selected&&!chosen?'Selected '+selected+' runs for over '+window.over:notice}</span>
    {(issue||historyError)&&<div role="alert">{issue||'Could not refresh your picks.'} <button onClick={()=>{feedback('');reload(n=>n+1)}}>Refresh</button></div>}
    {session&&stats&&<MyPicks picks={picks} lockedId={chosen?.id} stats={stats}/>}
    <a className="jump" href="#ranks">Leaderboard ↓</a>
    <details className="rules"><summary>Scoring rules</summary><p>10 points for an exact pick, 3 for a neighboring range and 0 otherwise. Incomplete overs are void. Picks lock on the first delivery.</p></details>
  </section>
  <section className="panel ranks" id="ranks" tabIndex={-1} aria-label="Fan rankings">
    <h2><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7M12 15v5m-5 1h10"/></svg>Leaderboard<a className="jump" href="#predict">Predict ↑</a></h2>
    <div className="options" role="group" aria-label="Ranking period">{['match','all'].map(s=><button key={s} aria-pressed={scope===s}
      onClick={()=>{expand(10);select(s)}}>{s==='match'?'This Match':'All Time'}</button>)}</div>
    <details className="rules"><summary>How ranks work</summary><p>Points come first, then exact-pick percentage before rounding, then total exact picks. Fans still tied share a rank. The next rank follows without a gap.</p></details>
    {loading&&!initial&&<span role="status" className="sr">Updating rankings…</span>}
    {!initial&&!error&&session&&<div className="personal-rank" role="status">
      {position?<><strong>Your rank #{position.rank}</strong>
        {position.delta!==0&&<span>{position.delta>0?'Up ':'Down '}{Math.abs(position.delta)}</span>}
        <b>{entries.find(e=>e.userId===session.user.id)?.points} pts</b></>:'Your rank appears after a scored pick.'}
    </div>}
    {initial&&!error?<div role="status" className="emptyBoard">Loading rankings…</div>:error?<div role="alert">{error} <button onClick={()=>reload(n=>n+1)}>Retry rankings</button></div>:!entries.length?<p className="emptyBoard">No scored picks yet.<small>Rankings update after a predicted over ends.</small></p>:
      <table aria-label="Leaderboard"><thead><tr><th>Rank · Fan</th><th>Picks</th><th>Exact</th><th>Pts</th></tr></thead>
      <tbody>{entries.slice(0,limit).map(r=><tr key={r.userId} className={session?.user.id===r.userId?'mine':undefined}><th scope="row"><span className="rankno">{r.rank}</span> {r.name}{session?.user.id===r.userId?' (you)':''}</th>
        <td>{r.played}</td><td>{Math.round(100*r.exact/r.played)}%</td><td>{r.points}</td></tr>)}</tbody></table>}
    {!initial&&!error&&entries.length>limit&&<button className="older" onClick={()=>expand(n=>n+10)}>Show more fans · {entries.length-limit} remaining</button>}
  </section></>
}
