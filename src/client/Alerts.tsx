import React,{useEffect,useState} from 'react'
import type {Session} from './Account.tsx'

const path='/api/matches/demo/wickets'
const key='krikbuzz:demo:alertExpiry'
export function Alerts({session,signIn,live}:{session:Session|null,signIn:()=>void,live:boolean}){
  const [until,expiry]=useState(()=>{try{return Number(localStorage.getItem(key))||0}catch{return 0}})
  const [busy,wait]=useState(false)
  const [error,report]=useState('')
  const supported=typeof window!=='undefined'&&window.isSecureContext&&'PushManager' in window&&
    'Notification' in window&&'serviceWorker' in navigator
  useEffect(()=>{
    if(!until)return
    if(!supported||Notification.permission!=='granted'){
      expiry(0)
      try{localStorage.removeItem(key)}catch{}
      return
    }
    const timer=setTimeout(()=>expiry(0),Math.max(0,until-Date.now()))
    return ()=>clearTimeout(timer)
  },[until,supported])
  if(!supported)return <small>Push alerts unavailable here</small>
  async function toggle(){
    if(!until&&!session){signIn();return}
    wait(true)
    report('')
    try{
      if(!until&&await Notification.requestPermission()!=='granted'){
        report('Notifications are disabled. Check browser permissions.')
        return
      }
      const reg=await navigator.serviceWorker.getRegistration()
      if(!reg?.active)throw Error()
      let sub=await reg.pushManager.getSubscription()
      if(until){
        if(sub){
          await fetch(path,{method:'DELETE',headers:{'Content-Type':'application/json'},
            body:JSON.stringify(sub),signal:AbortSignal.timeout(6000)}).catch(()=>null)
          await sub.unsubscribe()
        }
        expiry(0)
        try{localStorage.removeItem(key)}catch{}
        return
      }
      const {publicKey}=await (await fetch(path,{cache:'no-store',signal:AbortSignal.timeout(8000)})).json()
      if(!sub)sub=await reg.pushManager.subscribe({applicationServerKey:publicKey,userVisibleOnly:true})
      const response=await fetch(path,{method:'POST',body:JSON.stringify(sub),
        headers:{Authorization:'Bearer '+session!.token,'Content-Type':'application/json'},signal:AbortSignal.timeout(8000)})
      if(!response.ok)throw Error()
      const end=Date.parse((await response.json()).expires)
      expiry(end)
      try{localStorage.setItem(key,String(end))}catch{}
    }catch{report('Could not change wicket alerts. Check your connection and browser support.')}
    finally{wait(false)}
  }
  return <>
    <button disabled={busy||!live} aria-pressed={!!until} onClick={toggle}>
      {busy?'Updating…':until?'Stop wicket alerts':session?'Wicket alerts · 10 min':'Sign in for wicket alerts'}
    </button>
    {!!until&&<small role="status">Alerts on until {new Date(until).toLocaleTimeString([], {hour:'numeric',minute:'2-digit'})}</small>}
    {error&&<small role="alert">{error}</small>}
  </>
}
