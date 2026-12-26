import React,{useState} from 'react'
import type {User} from '../server/accounts.ts'

export type Session={token:string,user:User}
export function Account({session,save}:{session:Session|null,save:(s:Session|null)=>void}){
 const [mode,change]=useState<'login'|'signup'|null>(session?null:'login')
 const [busy,setBusy]=useState(false)
 const [error,report]=useState('')
 const [message,notify]=useState('')
 function open(next:typeof mode){
   change(next)
   report('')
   notify('')
 }
 async function submit(action:'login'|'signup'|'logout'|'simulate',input?:FormData){
   setBusy(true)
   report('')
   notify('')
   try{
     const r=await fetch('/api/'+(action==='simulate'?'matches/demo/simulate':'auth/'+action),{
       method:'POST',signal:AbortSignal.timeout(12000),
       headers:{'Content-Type':'application/json',...(session?{Authorization:'Bearer '+session.token}:{})},
       body:input?JSON.stringify(Object.fromEntries(input)):undefined
     })
     if(r.status===401&&session){
       save(null)
       open('login')
       report('Session expired. Please sign in again.')
       return
     }
     if(action==='logout'&&r.ok){save(null);notify('Signed out.');return}
     const result=await r.json()
     if(!r.ok){report(result.error||'Request failed. Please try again.');return}
     if(action==='simulate'){notify('Demo running · Delivery #'+result.lastSeq);return}
     save(result)
     open(null)
   }catch{report('Could not reach the account service. Please retry.')}
   finally{setBusy(false)}
 }
 return <aside aria-label="Account" className="account">
   <div>{session?<><strong>{session.user.name} · {session.user.role}</strong>
     {session.user.role==='admin'&&<button disabled={busy} onClick={()=>submit('simulate')}>Ensure running</button>}
     <button disabled={busy} onClick={()=>submit('logout')}>Sign out</button></>:
     <><button disabled={busy} aria-expanded={mode==='login'} onClick={()=>open('login')}>Sign in</button>
     <button disabled={busy} aria-expanded={mode==='signup'} onClick={()=>open('signup')}>Create account</button></>}</div>
   {mode&&<form key={mode} onSubmit={e=>{e.preventDefault();void submit(mode,new FormData(e.currentTarget))}}>
     {mode==='signup'&&<label>Display name<input name="name" autoComplete="nickname" required maxLength={60}/></label>}
     <label>Email<input name="email" type="email" autoComplete="username" required maxLength={254}/></label>
     <label>Password · 8–128 characters<input name="password" type="password" autoComplete={mode==='login'?'current-password':'new-password'} minLength={8} maxLength={128} required/></label>
     <small>Refreshing the page signs you out on this tab.</small>
     <div><button disabled={busy} type="button" onClick={e=>e.currentTarget.closest('dialog')?.close()}>Cancel</button>
     <button disabled={busy} type="submit">{mode==='login'?'Sign in':'Join as a fan'}</button></div>
   </form>}
   {error&&<div role="alert">{error}</div>}
   <div role="status">{busy?'Working…':message}</div>
 </aside>
}
