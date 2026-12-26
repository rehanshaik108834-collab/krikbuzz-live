import {test} from 'node:test'
import assert from 'node:assert/strict'
import {next,type Ball} from '../../src/cricket/score.ts'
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

import {scorecard} from '../../src/cricket/card.ts'
test('extras, batter credit, wicket and stand reconcile',()=>{
  const rows:Ball[]=[]
  for(const e of ['Wd','Nb4','B','Lb','W','6'])rows.push(next(rows.at(-1),e))
  const [c]=scorecard(rows)
  assert.deepEqual(c.extras,{wide:1,noBall:1,bye:1,legBye:1})
  assert.deepEqual([c.runs,c.bowling[0].runs,c.bowling[0].wickets,c.batting[0].fours],[14,12,1,1])
  assert.deepEqual(c.partnerships.map(p=>p.runs),[8,6])
  assert.equal(c.falls[0].score,8)
})
test('100 seeded T10 matches reconcile at each innings boundary',()=>{
  let seed=127, last:Ball|undefined
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
  for(let i=0;i<100;i++){
    const match:Ball[]=[]
    do{
      const b:Ball=next(last,undefined,random)
      assert.notEqual(b.batter,b.partner)
      assert.equal(b.seq,(last?.seq??0)+1)
      assert.equal(b.cycle,i+1)
      assert(b.legalBalls<=60 && b.wickets<=10 && b.over<=10)
      if(b.freeHit)assert.equal(b.dismissal,null)
      match.push(b)
      last=b
    }while(!last.result)
    const cards=scorecard(match)
    assert.equal(cards.length,2)
    for(const c of cards){
      const sums=(arr:{runs:number}[])=>arr.reduce((x,p)=>x+p.runs,0)
      assert.equal(sums(c.batting)+Object.values(c.extras).reduce((a,n)=>a+n),c.runs)
      assert.equal(sums(c.bowling)+c.extras.bye+c.extras.legBye,c.runs)
      assert.equal(sums(c.partnerships),c.runs)
      assert.equal(sums(c.overTotals),c.runs)
      assert.equal(c.falls.length,c.wickets)
      assert.equal(c.bowling.reduce((v,p)=>v+p.wickets,0),c.wickets)
    }
  }
})

test('compound extras and winning runs',()=>{
  const one=next(undefined,'NbB1')
  assert.deepEqual([one.runs,one.striker,one.bat,one.legalBalls],[2,1,0,0])
  assert.equal(scorecard([one])[0].bowling[0].runs,1)
  const first=play(['1',...Array(10).fill('W')])
  for(const e of ['NbLb3','Nb2','Wd3','3','B3'])assert.equal(next(first,e).runs,2)
  assert.equal(next(first,'Nb4').runs,5)
})
test('byes do not break a maiden, illegal balls do not close the over',()=>{
  const rows:Ball[]=[]
  for(const e of ['B','Lb','0','0','0','0'])rows.push(next(rows.at(-1),e))
  assert.equal(scorecard(rows)[0].bowling[0].maidens,1)
  const b=next(rows[4],'Wd')
  assert.equal(b.overs,'0.5')
  assert.equal(next(b,'0').overs,'1.0')
})
