import test from 'node:test'
import assert from 'node:assert/strict'
import {dispatcher,fallback,caption} from '../../src/ai/hosted.ts'
import {next} from '../../src/cricket/score.ts'
import {fact,render} from '../../src/ai/call.ts'
const ball=next(undefined,'Nb4')
const allow=async()=>true
const noop=async()=>{}
const examples=[
  ['0','Bowler concedes no runs.'],['0','Bowler delivers dot ball.'],
  ['1','Batter scores single.'],['1','Batter hits single.'],['2','Batter scores two runs.'],
  ['3','Batter scores three runs.'],['4','Batter scores four runs.'],['4','Batter hits boundary.'],
  ['6','Batter hits six.'],['Wd','Bowler concedes extra run.'],['Nb','Bowler delivers no-ball.'],
  ['B','Team scores one run.'],['Lb2','Team scores two runs.'],['Wd5','Team scores five runs.'],
  ['W','Bowler successfully dismisses batter.']
]
test('accept only the scored outcome across real Granite samples',()=>{
  for(const [event,text] of examples)for(const [other] of examples){
    const b=next(undefined,other,()=>0)
    assert.equal(!!render(b,text),event===other,text+' on '+other)
  }
  assert.equal(render(next(undefined,'W',()=>.5),'Batter caught by fielder.'),'Asha Rao is caught by a fielder.')
  assert.equal(render(next(undefined,'W',()=>.9),'Batter dismissed LBW.'),'Asha Rao is dismissed LBW.')
  assert.equal(render(next(undefined,'NbB1'),'Team scores one run.'),'No-ball! Bye! The batting side scores one run.')
})
test('send no choices, names, history or totals and preserve original wording',async()=>{
  const {verified}=await caption({...ball,runs:999},async(_,input)=>{
    assert.equal(input,'Batter: four runs')
    return {text:'Batter collects four runs!',cost:.12,ms:1}
  })
  assert.deepEqual(verified,{line:'No-ball! Asha Rao collects four runs!',source:'granite-generated'})
  assert.equal(fact(next(undefined,'NbLb2')),'Team: two runs')
})
test('reject invented dismissals, totals, shots, actors, numbers and extra clauses and settle usage',async()=>{
  assert.equal(render(next(undefined,'0'),'Rao has been dismissed without scoring any runs.'),null)
  for(const text of ['1','Batter scores four runs.\nSix!','Batter scores four runs, bringing the total to 4.',
    'Batter consistently hits four.','Batter hits six.','Bowler scores four runs.','Batter drives through cover.']){
    let charge=1
    const run=dispatcher(allow,async cost=>{charge=cost},async()=>({text,cost:.12,ms:1}))
    assert.deepEqual(await run(ball),fallback(ball))
    assert.equal(charge,.12)
  }
})
test('bound in-flight requests and keep UTC reservations independent across midnight',async()=>{
  let time=Date.parse('2026-12-23T23:59:59Z')
  const days:string[]=[]
  let release!:()=>void
  const gate=new Promise<void>(resolve=>{release=resolve})
  const run=dispatcher(allow,async(_,day)=>{days.push(day)},async()=>{
    await gate
    return {text:'Batter scores four runs.',cost:.12,ms:1}
  },()=>time)
  const first=run(ball)
  time+=2500
  const pending=Array.from({length:7},()=>run(ball))
  assert.deepEqual(await run(ball),fallback(ball))
  release()
  assert.ok((await Promise.all([first,...pending])).every(c=>c.source==='granite-generated'))
  assert.deepEqual(days,['2026-12-23',...Array(7).fill('2026-12-24')])
  let calls=0
  assert.deepEqual(await dispatcher(async()=>false,noop,async()=>{calls++;throw Error()})(ball),fallback(ball))
  assert.equal(calls,0)
})
test('a transient provider error can recover by the next ball, while quota failures back off',async()=>{
  for(const [code,delay] of [[401,60000],[429,60000],[403,60000]]){
    let time=0,calls=0
    const run=dispatcher(allow,noop,async()=>{
      if(!calls++)throw Error('Workers AI HTTP '+code)
      return {text:'Batter scores four runs.',cost:0.1,ms:10}
    },()=>time)
    assert.equal((await run(ball)).source,'local')
    time=delay-1
    assert.equal((await run(ball)).source,'local')
    time=delay
    assert.equal((await run(ball)).source,'granite-generated')
    assert.equal(calls,2)
  }
})

test('transient retry reserves separately, respects the cap and suppresses retry storms',async()=>{
  let calls=0,debits=0,time=100
  const reasons:string[]=[]
  const run=dispatcher(async()=>++debits<5,noop,async()=>{
    if(++calls!==2)throw Error('Workers AI HTTP 503')
    return {text:'Batter adds four runs',cost:.12,ms:1}
  },()=>time,r=>reasons.push(r))
  assert.equal((await run(ball)).source,'granite-generated')
  assert.equal(debits,2)
  time+=2500
  assert.equal((await run(ball)).source,'local')
  assert.equal(calls,3)
  time+=60000
  assert.equal((await run(ball)).source,'local')
  assert.equal(calls,4)
  assert.equal(debits,5)
  assert.deepEqual(reasons,['failure','budget'])
})
