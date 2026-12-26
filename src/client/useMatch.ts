import type {Summary} from '../ai/innings.ts'
import {loadSaved,persistScore} from './offline.ts'
import {useEffect,useRef,useState} from 'react'
import {deliveryClock,checkpoint,recovery,catchupMoment,unpack,type Centre,type Delivery} from './recovery.ts'
import {mergeChat} from './chatHistory.ts'
import type {Message} from '../server/chat.ts'

const key='krikbuzz:demo:confirmed'
function save(seq:number){try{sessionStorage.setItem(key,String(seq))}catch{}}
function read(){try{return sessionStorage.getItem(key)}catch{return null}}

export function useMatch(){
  const [centre,set]=useState<Centre|undefined>(loadSaved)
  const [reports,setReports]=useState<Summary[]>([])
  function mergeReports(incoming:Summary[]){
    setReports(old=>[...new Map([...old,...incoming].map(r=>[r.throughSeq,r])).values()]
      .sort((a,b)=>b.throughSeq-a.throughSeq).slice(0,2))
  }
  const [messages,update]=useState<Message[]>([])
  const [revision,refresh]=useState(0)
  const [status,state]=useState(navigator.onLine?'Connecting':'Offline')
  const [missed,recap]=useState<Delivery[]>([])
  const [moment,highlight]=useState<ReturnType<typeof catchupMoment>>(null)
  const [saved,stored]=useState(!!centre)
  useEffect(()=>{
    if(centre&&status==='Live')stored(persistScore(centre.current))
  },[centre?.current,status])
  const disconnected=useRef<number|null>(null)
  const [awaySeconds,setAway]=useState<number|null>(null)
  function markGap(){disconnected.current??=performance.now()}
  const [attempt,retry]=useState(0)
  useEffect(()=>{
    let stopped=false,ws:WebSocket|undefined,timer:number,watch:number,overdue:number
    let confirmed=read()
    const connect=async()=>{
      const controller=new AbortController()
      let closed=false
      function reconnect(){
        if(stopped||closed)return
        markGap()
        closed=true
        clearTimeout(overdue)
        controller.abort()
        clearTimeout(watch)
        ws?.close()
        state(navigator.onLine?'Reconnecting':'Offline')
        timer=window.setTimeout(connect,1800)
      }
      const heartbeat=()=>{
        clearTimeout(watch)
        watch=window.setTimeout(reconnect,10000)
      }
      heartbeat()
      try{
        if(!navigator.onLine)return reconnect()
        const response=await fetch('/api/matches/demo/centre?compact=1',{signal:controller.signal,cache:'no-store'})
        if(!response.ok)throw Error()
        const clock=deliveryClock()
        clock.observe(Number(response.headers.get('X-Server-Time-Ms')),performance.now())
        const snapshot=unpack(await response.json())
        if(stopped||closed)return
        const end=snapshot.current.at(-1)!.seq
        const from=checkpoint(confirmed,end)
        const gap=recovery(from,end)
        let syncing=true
        let latest=snapshot.current.at(-1)!
        // Use the server timestamp and monotonic elapsed time to avoid device clock skew.
        // Only hedge a late ball. HTTP never extends the WebSocket liveness deadline.
        function arm(){
          clearTimeout(overdue)
          const cursor=latest.seq
          async function readHistory(){
            if(stopped||closed||latest.seq!==cursor)return
            try{
              const r=await fetch('/api/matches/demo/balls?since='+cursor,{signal:controller.signal,cache:'no-store'})
              if(!r.ok)return
              const {balls}=await r.json()
              if(stopped||closed)return
              for(const ball of balls)accept(ball)
            }catch{} // The socket watchdog still handles persistent failures.
          }
          overdue=window.setTimeout(()=>{
            if(stopped||closed||latest.seq!==cursor)return
            // Only one extra read if the first stalls, fails or returns too early.
            overdue=window.setTimeout(readHistory,220)
            void readHistory()
          },clock.delay(latest.generatedAt,performance.now()))
        }
        function accept(b:Delivery){
          if(gap.push(b)!=='live')return
          clock.observe(b.generatedAt,performance.now())
          latest=b
          set(old=>old&&({current:old.current.at(-1)?.cycle===b.cycle?[...old.current,b]:[b],
            recent:[b,...old.recent.slice(0,99)]}))
          if(!syncing){
            confirmed=String(b.seq)
            save(b.seq)
            arm()
          }
        }
        state(from<end?'Catching up':'Syncing')
        set(snapshot)
        ws=new WebSocket(location.origin.replace(/^http/,'ws')+'/ws?matchId=demo&sync=1&since='+from)
        ws.onclose=reconnect
        ws.onerror=reconnect
        ws.onmessage=e=>{
          if(stopped||closed)return
          try{
            const b=JSON.parse(e.data)
            if(b.type==='summary'){mergeReports([b.summary]);return}
            if(b.type==='chat'){update(old=>mergeChat(old,[b.message]));return}
            if(b.type==='commentary'){
              set(old=>old&&({...old,recent:old.recent.map(x=>x.seq===b.seq?{...x,line:b.line}:x)}))
              return
            }
            if(b.type==='leaderboard'){refresh(n=>n+1);return}
            if(b.type==='sync'){
              const recovered=gap.finish(b.throughSeq)
              clock.observe(b.serverTime,performance.now())
              setAway(disconnected.current===null?null:Math.round((performance.now()-disconnected.current)/1000))
              disconnected.current=null
              recap(recovered)
              highlight(catchupMoment(recovered,snapshot.current))
              syncing=false
              arm()
              confirmed=String(b.throughSeq)
              save(b.throughSeq)
              refresh(n=>n+1)
              state('Live')
              // Subscribe before reading so a finish during the request cannot be missed.
              void fetch('/api/matches/demo/summaries',{signal:controller.signal,cache:'no-store'})
                .then(r=>r.ok?r.json():null)
                .then(data=>{if(!closed&&!stopped&&data?.summaries)mergeReports(data.summaries)})
                .catch(()=>{}) // The next live finish or reconnect repopulates this optional card.
              heartbeat()
              return
            }
            if(b.type!=='ball')return
            heartbeat()
            accept(b)
          }catch{reconnect()}
        }
      }catch{reconnect()}
    }
    const restart=()=>{if(!navigator.onLine)markGap();retry(n=>n+1)}
    window.addEventListener('online',restart)
    window.addEventListener('offline',restart)
    void connect()
    return ()=>{
      stopped=true
      clearTimeout(overdue)
      clearTimeout(timer)
      clearTimeout(watch)
      ws?.close()
      window.removeEventListener('online',restart)
      window.removeEventListener('offline',restart)
    }
  },[attempt])
  return {centre,saved,reports,messages,update,revision,status,missed,awaySeconds,moment,dismiss:()=>{recap([]);highlight(null)},retry:()=>retry(n=>n+1)}
}
