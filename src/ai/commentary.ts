import {player} from '../cricket/teams.ts'
import type {Ball} from '../cricket/score.ts'

// Only the delivery itself can supply facts. No history, totals, field placements or inferred shots.
export function choices(b:Ball):string[]{
  const bat=player(b.innings,b.batter).name
  const bow=player(3-b.innings,b.bowler).name
  if(b.dismissal)return [
    b.dismissal+'! '+bat+' is out.',
    'Wicket for '+bow+'! '+bat+' departs.',
    bat+' falls to '+bow+'.'
  ]
  if(b.wide)return b.wide===1?['Wide from '+bow+'.',bow+' concedes a wide.']:
    [b.wide+' wides from '+bow+'.',bow+' gives away '+b.wide+' wides.']
  const prefix=b.noBall?'No-ball! ':''
  if(b.bye || b.legBye){
    const n=b.bye||b.legBye
    const kind=(b.bye?'bye':'leg bye')+(n===1?'':'s')
    return [prefix+n+' '+kind+'.',prefix+'They collect '+n+' '+kind+'.']
  }
  if(!b.bat)return b.noBall?['No-ball from '+bow+'.',bow+' delivers a no-ball.']:
    ['Dot ball from '+bow+'.','No run for '+bat+'.',bow+' keeps '+bat+' scoreless here.']
  const word:Record<number,string>={1:'a single',2:'two',3:'three',4:'four',6:'six'}
  return [prefix+bat+' picks up '+word[b.bat]+'.',prefix+word[b.bat][0].toUpperCase()+word[b.bat].slice(1)+' for '+bat+'!',prefix+bat+' scores '+word[b.bat]+'.']
}

export const model='qwen2.5:0.5b'
export async function generate(b:Ball, constrained=true){
  const lines=choices(b)
  const facts={batter:player(b.innings,b.batter).name,bowler:player(3-b.innings,b.bowler).name,
    batRuns:b.bat,wide:b.wide,noBall:b.noBall,bye:b.bye,legBye:b.legBye,dismissal:b.dismissal}
  const start=performance.now()
  const response=await fetch('http://127.0.0.1:11439/api/generate',{
    method:'POST',headers:{'Content-Type':'application/json'},signal:AbortSignal.timeout(30000),
    body:JSON.stringify({model,stream:false,keep_alive:'10m',
      prompt:'Write one short cricket commentary line. Use only these facts. No invented details. '+JSON.stringify(facts),
      ...(constrained?{format:{type:'string',enum:lines}}:{}),
      options:{num_thread:1,num_ctx:512,num_predict:40,temperature:0.65,seed:b.seq}})
  })
  if(!response.ok)throw Error('Ollama HTTP '+response.status+' '+await response.text())
  const data=await response.json()
  const line=constrained?JSON.parse(data.response):data.response.trim()
  if(!line || (constrained&&!lines.includes(line)))throw Error('Invalid caption')
  return {line,ms:Math.round(performance.now()-start),tokens:data.eval_count,loadMs:Math.round(data.load_duration/1e6)}
}
