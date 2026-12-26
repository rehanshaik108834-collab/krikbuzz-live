import React,{useEffect,useRef,useState} from 'react'

type Recognition={
  lang:string,continuous:boolean,interimResults:boolean,start:()=>void,stop:()=>void,abort:()=>void,
  onresult:(e:{results:ArrayLike<ArrayLike<{transcript:string}>>})=>void,
  onend:()=>void,onerror:(e:{error:string})=>void
}
type Engine=new()=>Recognition
type Session={finish:()=>void,cancel:()=>void}
export function Voice({write,active}:{write:(text:string)=>void,active:(value:boolean)=>void}){
  const api=globalThis as typeof globalThis & {SpeechRecognition?:Engine,webkitSpeechRecognition?:Engine}
  const Engine=api.SpeechRecognition??api.webkitSpeechRecognition
  const ref=useRef<Session|null>(null)
  const [listening,set]=useState(false)
  const [hint,status]=useState('Speech may be processed online. You can edit before asking.')
  useEffect(()=>()=>ref.current?.cancel(),[])
  if(!Engine)return <small>Voice input unavailable in this browser. Type your question.</small>
  function toggle(){
    if(ref.current){ref.current.finish();return}
    if(!Engine)return
    const Recognizer=Engine
    let mic:Recognition|undefined
    let prefix='',draft='',stopping=false,restarts=0
    let silence:number,limit:number,resume:number
    function close(message?:string){
      if(ref.current!==session)return
      ref.current=null
      clearTimeout(silence)
      clearTimeout(limit)
      clearTimeout(resume)
      active(false)
      if(message){set(false);status(message)}
      mic?.abort()
    }
    function review(){
      close(draft.length>240?'Question shortened to 240 characters. Review before asking.':
        draft?'Review your question, then press Ask.':'No speech detected. Try again or type.')
    }
    function finish(){
      if(stopping)return
      stopping=true
      clearTimeout(silence)
      clearTimeout(resume)
      if(!mic){review();return}
      // stop() flushes final alternatives. Keep the interim draft if no end arrives.
      silence=window.setTimeout(review,1300)
      try{mic.stop()}catch{review()}
    }
    function start(){
      if(ref.current!==session||stopping)return
      try{
        const speech=new Recognizer()
        mic=speech
        speech.lang='en-IN'
        speech.continuous=true
        speech.interimResults=true
        speech.onresult=e=>{
          if(ref.current!==session||mic!==speech)return
          // Each event contains the entire current session, including revisions.
          const text=Array.from(e.results,r=>r[0]?.transcript.trim()).filter(Boolean).join(' ')
          if(!text)return
          draft=(prefix+' '+text).trim().replace(/\s+([?.,!])/g,'$1')
          write(draft.slice(0,240))
          if(stopping)return
          clearTimeout(silence)
          if(draft.length>=240)finish()
          else silence=window.setTimeout(finish,3500)
        }
        speech.onerror=e=>{
          if(mic!==speech)return
          if(stopping||e.error==='no-speech'){review();return}
          close(e.error==='not-allowed'?'Microphone permission denied. Type your question.':'Speech unavailable. Please type or try again.')
        }
        speech.onend=()=>{
          if(ref.current!==session||mic!==speech)return
          mic=undefined
          // Some mobile recognizers end after each phrase despite continuous mode.
          if(!stopping&&draft&&draft!==prefix&&restarts++<8){
            prefix=draft
            resume=window.setTimeout(start,150)
          }else review()
        }
        speech.start()
      }catch{close('Voice input unavailable. Type your question.')}
    }
    const session={finish,cancel:()=>close()}
    ref.current=session
    set(true)
    active(true)
    status('Listening… Pause briefly or tap Done to review.')
    limit=window.setTimeout(finish,30000)
    start()
  }
  return <div className="voice">
    <button type="button" onClick={toggle} aria-pressed={listening}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="17" height="17">
      <rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>
    </svg>{listening?'Done':'Speak question'}</button>
    <small role="status">{hint}</small>
  </div>
}
