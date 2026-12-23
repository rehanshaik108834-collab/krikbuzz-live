import WebSocket from 'ws'
import assert from 'node:assert/strict'
import {facts} from './innings.ts'
import type {Summary} from './innings.ts'
import type {Ball} from './score.ts'

const origin=process.argv[2]??'http://127.0.0.1:18088'
const get=async(path:string)=>{
  const r=await fetch(origin+'/api/matches'+path,{signal:AbortSignal.timeout(15000)})
  assert.equal(r.status,200,path)
  return r.json()
}
const latest=async():Promise<Summary[]>=>(await get('/demo/summaries')).summaries
async function check(s:Summary){
  const {balls}=await get('/demo/balls?since='+(s.fromSeq-1))
  const rows:Ball[]=balls.filter((b:Ball)=>b.seq<=s.throughSeq)
  const {base,options}=facts(rows)
  const {source,highlights,...visible}=s
  assert.deepEqual(visible,base)
  assert.ok(['granite','scorecard'].includes(source))
  assert.equal(highlights.length,3)
  assert.equal(new Set(highlights.map(h=>h.kind)).size,3)
  for(const h of highlights)assert.ok(options.some(o=>o.kind===h.kind&&o.text===h.text))
  const total=rows.reduce((n,b)=>n+b.added,0)
  assert.ok(s.summary.includes(total+'/'+rows.filter(b=>b.event==='W').length))
  console.log(s.cycle,s.innings,s.source,s.summary,highlights.map(h=>h.text))
}
for(const row of await latest())await check(row)
if(process.argv.includes('--live')){
  const [match]=await get('')
  let seq=match.lastSeq,finish=0,report:Summary|undefined
  const ws=new WebSocket(origin.replace(/^http/,'ws')+'/ws?matchId=demo&since='+seq)
  try{
    await new Promise<void>((resolve,reject)=>{
      const timer=setTimeout(()=>reject(Error('No end-of-innings summary')),240000)
      ws.on('close',()=>{clearTimeout(timer);reject(Error('Unexpected disconnect'))})
      ws.on('error',reject)
      ws.on('message',raw=>{
        const frame=JSON.parse(raw.toString())
        if(frame.type==='ball'){
          assert.equal(frame.seq,seq+1)
          seq=frame.seq
          if(frame.ended&&!finish)finish=seq
        }
        if(frame.type==='summary'&&frame.summary.throughSeq===finish){
          assert.ok(!report)
          report=frame.summary
        }
        if(report&&seq>finish){clearTimeout(timer);resolve()}
      })
    })
    assert.ok(report)
    await check(report)
    assert.deepEqual((await latest()).find(s=>s.throughSeq===finish),report)
    if(process.argv.includes('--require-ai'))assert.equal(report.source,'granite')
    console.log('Live sequence continued through',seq)
  }finally{ws.close()}
}
