import {Ask} from './Ask.tsx'
import {mergeChat} from './chatHistory.ts'
import {FanChat} from './FanChat.tsx'
import type {Message} from './chat.ts'
import {Predict} from './Predict.tsx'
import type {Session} from './Account.tsx'
import {Account} from './Account.tsx'
import {Scorecard} from './Scorecard.tsx'
import {player} from './teams.ts'
import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import type {Ball} from './score.ts'
import './style.css'
const names=['Mumbai Waves','Delhi Kings']
const labels:Record<string,string>={W:'Wicket',Wd:'Wide',Nb:'No-ball',B:'Bye',Lb:'Leg bye','0':'Dot ball','1':'Single','2':'Two runs','4':'Four','6':'Six'}
function label(b:Ball){
  return b.dismissal||labels[b.event]||(b.noBall?'No-ball + '+(b.bye?b.bye+' bye':b.legBye?b.legBye+' leg bye':b.bat):b.added+' runs')
}
function Match(){
 const [session,save]=useState<Session|null>(null)
 const [revision,refresh]=useState(0)
 const [view,show]=useState('Live feed')
 const [messages,update]=useState<Message[]>([])
 const [feed,set]=useState<(Ball & {line?:string})[]>([])
 const [status,state]=useState('Connecting')
 const [missed,recap]=useState<Ball[]>([])
 useEffect(()=>{
   let pos=0,first=true,buffer:Ball[]=[]
   async function join(){
     try{
       if(!pos){
         const [match]=await (await fetch('/api/matches')).json()
         pos=Math.max(0,match.lastSeq-16)
       }
       const ws=new WebSocket(location.origin.replace('http','ws')+'/ws?matchId=demo&sync=1&since='+pos)
       let syncing=true
       ws.onopen=()=>state('Syncing')
       ws.onmessage=e=>{
         const b=JSON.parse(e.data)
         if(b.type==='chat'){update(old=>mergeChat(old,[b.message]));return}
         if(b.type==='commentary'){
           set(old=>old.map(x=>x.seq===b.seq?{...x,line:b.line}:x))
           return
         }
         if(b.type==='leaderboard'){refresh(n=>n+1);return}
         if(b.type==='sync'){
           refresh(n=>n+1)
           if(buffer.length)recap(buffer)
           first=false;buffer=[];syncing=false;state('Live');return
         }
         if(b.type!=='ball'||b.seq<=pos)return
         if(b.seq!==pos+1){ws.close();return}
         pos=b.seq
         if(!first&&syncing)buffer.push(b)
         set(old=>[b,...old.slice(0,99)])
       }
       ws.onclose=retry
     }catch{retry()}
   }
   function retry(){state('Reconnecting');setTimeout(join,1200)}
   join()
 },[])
 const b=feed[0]
 return <main><header><strong><i>///</i> krikbuzz</strong><span role="status">● {status}</span></header><Account session={session} save={save}/>
 {!b?<p>Waiting for the match…</p>:<>
 <section><small>T10　 /　 DEMO　 /　 MATCH {b.cycle}</small>
 <h2>{names[b.innings-1]}</h2>
 <div className="score">{b.runs}/{b.wickets} <small>{b.overs} / 10 ov</small></div>
 <b>{b.result|| (b.ended?'Innings complete':b.target?'Need '+(b.target-b.runs)+' from '+(60-b.legalBalls)+' balls':'Batting first against Delhi Kings')}</b>
 <footer>Run rate　{b.rate?.toFixed(2)??'—'}　　 Innings　{b.innings}</footer>
 {!b.ended&&b.striker!=null&&<footer>{player(b.innings,b.striker).name} *　 {player(b.innings,b.nonStriker).name} {b.nextFreeHit?' · Free hit':''}</footer>}</section>
 <Predict key={session?.user.id??'guest'} ball={b} live={status==='Live'} session={session} revision={revision} expire={()=>save(null)}/>
 {missed.length>0&&<details><summary>Back in sync · {missed.length} deliveries recovered</summary>{missed.map(x=><p key={x.seq}>#{x.seq} · {names[x.innings-1]} · {label(x)} · {x.runs}/{x.wickets}</p>)}</details>}
 <nav>{['Live feed','Scorecard','Fan chat','Ask'].map(v=><button key={v} aria-pressed={view===v} onClick={()=>show(v)}>{v}</button>)}</nav>
 <div hidden={view!=='Fan chat'}><FanChat key={session?.user.id??'guest'} session={session} live={status==='Live'} messages={messages} update={update} expire={()=>save(null)}/></div>
 <div hidden={view!=='Ask'}><Ask key={session?.user.id??'guest'} session={session} live={status==='Live'} expire={()=>save(null)}/></div>
 {view==='Fan chat'||view==='Ask'?null:view==='Scorecard'?<Scorecard ball={b}/>:<><h3>Ball by ball <small>Latest first</small></h3>
 {feed.map(x=><article key={x.seq}><time>{x.overs}</time><em className={'e'+x.event}>{x.event}</em><div>{x.line||label(x)}<small>{x.batter!=null?player(3-x.innings,x.bowler).name+' to '+player(x.innings,x.batter).name+' · ':''}{names[x.innings-1]} · #{x.seq}</small></div><strong>{x.runs}/{x.wickets}</strong></article>)}</>}
 </>}</main>
}
createRoot(document.getElementById('root')!).render(<Match/>)
