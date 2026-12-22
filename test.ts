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
