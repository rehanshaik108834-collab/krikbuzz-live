import React,{useState,useEffect} from 'react'

type Prompt=Event & {prompt:()=>Promise<void>}
export function Install({saved,children}:{saved:boolean,children:React.ReactNode}){
  const [prompt,offer]=useState<Prompt>()
  const [state,status]=useState('Preparing offline access…')
  useEffect(()=>{
    function capture(e:Event){e.preventDefault();offer(e as Prompt)}
    const installed=()=>offer(undefined)
    window.addEventListener('appinstalled',installed)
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
    return ()=>{
      window.removeEventListener('beforeinstallprompt',capture)
      window.removeEventListener('appinstalled',installed)
    }
  },[])
  return <div className="install panel">
    <div>
      <strong>Wicket alerts</strong>
      <small>Get a notification for each wicket for 10 minutes, even in the background.</small>
      {children}
    </div>
    <div>
      <strong role="status">{saved?state:'No saved scorecard'}</strong>
      <small>Reopen the last saved scorecard without a connection.</small>
      {prompt?<button onClick={async()=>{
        offer(undefined)
        try{await prompt.prompt()}catch{ /* Manual instructions remain available. */ }
      }}>Install app</button>:<details><summary>How to install</summary>
        <small>In Chrome, open the browser menu and choose Add to Home screen. In Safari, use Share and then Add to Home Screen.</small>
      </details>}
    </div>
  </div>
}
