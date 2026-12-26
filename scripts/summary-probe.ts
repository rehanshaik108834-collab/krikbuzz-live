import {teams} from '../src/cricket/teams.ts'
import WebSocket from 'ws'
import assert from 'node:assert/strict'
import {facts} from '../src/ai/innings.ts'
import type {Summary} from '../src/ai/innings.ts'
import type {Ball} from '../src/cricket/score.ts'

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
  // Cross-check selected numbers directly against the log without using src/cricket/card.ts.
  const count=(events:Ball[],read:(b:Ball)=>number)=>events.reduce((n,b)=>n+read(b),0)
  for(const h of highlights){
    const numbers=h.text.match(/\d+/g)?.map(Number)
    const players=teams[s.innings-1].players
    const named=(innings:number)=>teams[innings-1].players.find(p=>h.text.startsWith(p.name+' '))!.id
    switch(h.kind){
      case 'Batting':{
        const batter=named(s.innings)
        const faced=rows.filter(b=>b.batter===batter)
        const runs=count(faced,b=>b.bat)
        assert.deepEqual(numbers,[runs,faced.filter(b=>!b.wide).length])
        for(const p of players)assert.ok(count(rows,b=>b.batter===p.id?b.bat:0)<=runs)
        break
      }
      case 'Bowling':{
        const bowler=named(3-s.innings)
        const spell=rows.filter(b=>b.bowler===bowler)
        assert.deepEqual(numbers,[spell.filter(b=>b.event==='W').length,count(spell,b=>b.added-b.bye-b.legBye)])
        break
      }
      case 'Top over':{
        const totals=Array.from({length:rows.at(-1)!.over},(_,i)=>count(rows,b=>b.over===i+1?b.added:0))
        const peak=Math.max(...totals)
        assert.deepEqual(numbers,[totals.indexOf(peak)+1,peak])
        break
      }
      case 'Extras':assert.deepEqual(numbers,[count(rows,b=>b.added-b.bat)]);break
      case 'Boundaries':assert.deepEqual(numbers,[count(rows,b=>b.bat>=4?b.bat:0)]);break
      case 'Partnership':{
        const pair=players.filter(p=>h.text.includes(p.name))
        assert.equal(pair.length,2)
        assert.deepEqual(numbers,[count(rows,b=>pair.every(p=>p.id===b.batter||p.id===b.partner)?b.added:0)])
        break
      }
      default:assert.fail('Unknown highlight category')
    }
  }
  const total=rows.reduce((n,b)=>n+b.added,0)
  assert.ok(s.summary.includes(total+'/'+rows.filter(b=>b.event==='W').length))
  console.log(s.cycle,s.innings,s.source,s.summary,highlights.map(h=>h.text))
}
const reports=await latest()
assert.ok(reports.length>0,'No completed innings available')
for(const row of reports){
  await check(row)
  if(process.argv.includes('--require-ai'))assert.equal(row.source,'granite')
}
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
