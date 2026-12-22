import React,{useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import type {Ball} from './score.ts'
import './style.css'
const names=['Mumbai Waves','Delhi Kings']
const labels:Record<string,string>={W:'Wicket',Wd:'Wide',Nb:'No-ball',B:'Bye',Lb:'Leg bye','0':'Dot ball','1':'Single','2':'Two runs','4':'Four','6':'Six'}
function Match(){
 const [feed,set]=useState<Ball[]>([])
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
         if(b.type==='sync'){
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
 return <main><header><strong><i>///</i> krikbuzz</strong><span role="status">● {status}</span></header>
 {!b?<p>Waiting for the match…</p>:<>
 <section><small>T10　 /　 DEMO　 /　 MATCH {b.cycle}</small>
 <h2>{names[b.innings-1]}</h2>
 <div className="score">{b.runs}/{b.wickets} <small>{b.overs} / 10 ov</small></div>
 <b>{b.ended?'Innings complete':b.target?'Need '+(b.target-b.runs)+' from '+(60-b.legalBalls)+' balls':'Batting first against Delhi Kings'}</b>
 <footer>Run rate　{b.rate?.toFixed(2)??'—'}　　 Innings　{b.innings}</footer></section>
 {missed.length>0&&<details><summary>Back in sync · {missed.length} deliveries recovered</summary>{missed.map(x=><p key={x.seq}>#{x.seq} · {names[x.innings-1]} · {labels[x.event]} · {x.runs}/{x.wickets}</p>)}</details>}
 <h3>Ball by ball <small>Latest first</small></h3>
 {feed.map(x=><article key={x.seq}><time>{x.overs}</time><em className={'e'+x.event}>{x.event}</em><div>{labels[x.event]}<small>{names[x.innings-1]} · #{x.seq}</small></div><strong>{x.runs}/{x.wickets}</strong></article>)}
 </>}</main>
}
createRoot(document.getElementById('root')!).render(<Match/>)
