import React,{useState,useEffect} from 'react'
import type {Message} from '../server/chat.ts'
import type {Session} from './Account.tsx'

import {mergeChat} from './chatHistory.ts'
const url='/api/matches/demo/chat'
export function FanChat({session,live,messages,update,expire,signIn}:{
  signIn:()=>void,
  session:Session|null,live:boolean,messages:Message[],
  update:React.Dispatch<React.SetStateAction<Message[]>>,expire:()=>void
}){
  const [draft,write]=useState('')
  const [sending,busy]=useState(false)
  const [error,report]=useState('')
  const [history,status]=useState('Loading chat…')
  const [retry,reload]=useState(0)
  useEffect(()=>{
    if(!live)return
    const abort=new AbortController()
    async function load(){
      status('Loading chat…')
      try{
        const r=await fetch(url,{signal:abort.signal})
        if(!r.ok)throw Error()
        const data=await r.json()
        if(abort.signal.aborted)return
        update(old=>mergeChat(old,data.messages))
        status('')
      }catch{if(!abort.signal.aborted)status('Could not load chat.')}
    }
    void load()
    return ()=>abort.abort()
  },[live,retry,update])
  async function send(){
    if(!session||sending||!draft.trim())return
    busy(true)
    report('')
    try{
      const r=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+session.token,
        'Content-Type':'application/json'},body:JSON.stringify({text:draft}),signal:AbortSignal.timeout(20000)})
      if(r.status===401){expire();return}
      const data=await r.json()
      if(!r.ok){
        report(r.status===429?'Try again in '+r.headers.get('Retry-After')+' seconds.':data.error||'Message withheld.')
        return
      }
      update(old=>mergeChat(old,[data.message]))
      write('')
    }catch{report('Could not confirm delivery. Check the chat before retrying.')}
    finally{busy(false)}
  }
  return <div className="chat">
    <h2>Fan chat <small>Latest first</small></h2>
    {session?<form onSubmit={e=>{e.preventDefault();void send()}}>
      <label htmlFor="draft">Message · 280 characters max</label>
      <div><input id="draft" value={draft} disabled={sending} maxLength={280} autoComplete="off"
        onChange={e=>write(e.target.value)} placeholder="Join the conversation"/>
        <button disabled={!live||sending||!draft.trim()}>{sending?'Checking…':'Send'}</button></div>
      <small>Cloudflare AI checks messages before they appear. Keep personal details private.</small>
    </form>:<button className="join" disabled={!live} onClick={signIn}>Sign in to chat</button>}
    {error&&<div role="alert">{error}</div>}
    <div role="status">{live?history:'Reconnecting…'}{live&&history==='Could not load chat.'&&
      <button onClick={()=>reload(n=>n+1)}>Retry</button>}</div>
    {!history&&!messages.length&&<p>No messages yet. Start the conversation.</p>}
    <div role="log" aria-label="Approved messages" aria-relevant="additions">
      {messages.map(m=><p key={m.id}><span className="avatar" aria-hidden="true">{Array.from(m.name)[0]?.toUpperCase()}</span><strong>{m.name}{session?.user.id===m.userId?' (you)':''}</strong>
        <small> · {new Date(m.sentAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small><br/>{m.text}</p>)}
    </div>
  </div>
}
