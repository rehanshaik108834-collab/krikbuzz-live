import React,{useEffect,useRef,useState} from 'react'

type Recognition={
  lang:string,start:()=>void,abort:()=>void,
  onresult:(e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void,
  onend:()=>void,onerror:(e:{error:string})=>void
}
type Engine=new()=>Recognition
export function Voice({write}:{write:(text:string)=>void}){
  const api=globalThis as typeof globalThis & {SpeechRecognition?:Engine,webkitSpeechRecognition?:Engine}
  const Engine=api.SpeechRecognition??api.webkitSpeechRecognition
  const ref=useRef<Recognition|null>(null)
  const [listening,set]=useState(false)
  const [hint,status]=useState('Your browser may process speech online. Review the text before asking.')
  useEffect(()=>()=>{
    const active=ref.current
    ref.current=null
    active?.abort()
  },[])
  if(!Engine)return <small>Voice input unavailable in this browser. Type your question.</small>
  function toggle(){
    if(ref.current){
      const active=ref.current
      ref.current=null
      active.abort()
      set(false)
      status('Stopped listening.')
      return
    }
    if(!Engine)return
    try{
      const speech=new Engine()
      ref.current=speech
      speech.lang='en-IN'
      function finish(message:string){
        if(ref.current!==speech)return
        ref.current=null
        set(false)
        status(message)
      }
      speech.onresult=e=>{
        if(ref.current!==speech)return
        const text=e.results[0]?.[0]?.transcript.trim()
        if(text&&text.length<=240){
          write(text)
          finish('Review your question, then press Ask.')
        }else finish('Please try a shorter question.')
      }
      speech.onerror=e=>finish(e.error==='not-allowed'?'Microphone permission denied. Type your question.':'Speech unavailable. Please type or try again.')
      speech.onend=()=>finish('No speech detected. Try again or type.')
      set(true)
      status('Listening…')
      speech.start()
    }catch{ref.current=null;set(false);status('Voice input unavailable. Type your question.')}
  }
  return <div className="voice">
    <button type="button" onClick={toggle} aria-pressed={listening}>{listening?'Cancel voice':'Speak question'}</button>
    <small role="status">{hint}</small>
  </div>
}
