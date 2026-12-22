import {test} from 'node:test'
import assert from 'node:assert/strict'
import {next,type Ball} from './score.ts'
test('extras and rate',()=>{
  let b=next(undefined,'Wd')
  assert.equal(b.rate,null)
  for(const x of ['Nb','B','Lb','0','0','4','W'])b=next(b,x)
  assert.deepEqual([b.runs,b.overs,b.rate,b.wickets],[8,'1.0',8,1])
})
test('T10 chase and cycle',()=>{
  let b:Ball|undefined
  for(let i=0;i<60;i++)b=next(b,'0')
  const win=next(b,'Wd')
  assert.equal(win.ended,true)
  const first=next(win,'1')
  assert.deepEqual([first.cycle,first.seq,first.innings,first.runs],[2,62,1,1])
})

function play(events:string[],prev?:Ball){
  for(const e of events)prev=next(prev,e,()=>0)
  return prev!
}
test('physical runs change strike, penalty runs do not',()=>{
  const a=play(['Wd2','Nb4'])
  assert.deepEqual([a.batter,a.striker,a.runs,a.legalBalls],[1,1,7,0])
  assert.equal(next(a,'Wd').nextFreeHit,true)
  assert.throws(()=>next(a,'W'))
  assert.equal(next(a,'1').nextFreeHit,false)
  assert.equal(play(['1','0','0','0','0','1']).striker,1)
})
test('replacement at over end and bowler change',()=>{
  const a=play(['0','0','0','0','0','W'])
  assert.deepEqual([a.striker,a.nonStriker],[1,2])
  assert.notEqual(next(a,'0').bowler,a.bowler)
})
test('all out, ties, runs and wicket margins',()=>{
  const all=play(Array(10).fill('W'))
  assert.equal(all.ended,true)
  assert.equal(play(Array(10).fill('W'),all).result,'Match tied')
  assert.equal(next(all,'Nb4').runs,1)
  assert.equal(next(all,'4').result,'Delhi Kings won by 10 wickets')
  assert.equal(play([...Array(60).fill('1'),...Array(60).fill('0')]).result,'Mumbai Waves won by 60 runs')
})
