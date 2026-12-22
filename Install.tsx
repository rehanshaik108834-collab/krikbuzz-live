import React,{useState,useEffect} from 'react'

type Prompt=Event & {prompt:()=>Promise<void>}
export function Install({saved,children}:{saved:boolean,children:React.ReactNode}){
  const [prompt,offer]=useState<Prompt>()
  const [state,status]=useState('Preparing offline access…')
  useEffect(()=>{
    function capture(e:Event){e.preventDefault();offer(e as Prompt)}
    window.addEventListener('beforeinstallprompt',capture)
    if('serviceWorker' in navigator&&window.isSecureContext){
      if(navigator.serviceWorker.controller)status('Offline scorecard ready')
      navigator.serviceWorker.register('/sw.js',{updateViaCache:'none'}).then(reg=>{
        reg.installing?.addEventListener('statechange',e=>{
          if((e.target as ServiceWorker).state==='redundant')status('Offline access unavailable')
        })
        return navigator.serviceWorker.ready
      }).then(()=>status('Offline scorecard ready')).catch(()=>status(navigator.serviceWorker.controller?'Offline scorecard ready':'Offline access unavailable'))
    }else status('Offline access unavailable')
    return ()=>window.removeEventListener('beforeinstallprompt',capture)
  },[])
  return <div className="install">
    <small>{saved?state:'No saved scorecard'}</small>
    {children}
    {prompt&&<button onClick={()=>{void prompt.prompt();offer(undefined)}}>Install app</button>}
  </div>
}
