import assert from 'node:assert/strict'
import test from 'node:test'
import {next,type Ball} from './score.ts'
import {checkpoint,recovery,summarize} from './recovery.ts'
const balls:Ball[]=[]
for(const event of ['0','4','Wd','W','1','2'])balls.push(next(balls.at(-1),event))

test('fresh visits and stale cursors use the snapshot without a false recap',()=>{
  for(const raw of [null,'','invalid','0','-1','9','2.5'])assert.equal(checkpoint(raw,6),6)
  assert.deepEqual(recovery(6,6).finish(6),[])
})
test('a live ball during replay stays outside the fixed gap, extras count once',()=>{
  const gap=recovery(checkpoint('1',5),5)
  assert.equal(gap.push(balls[0]),'duplicate')
  for(const b of balls.slice(1,5))assert.equal(gap.push(b),'replay')
  assert.equal(gap.push(balls[5]),'live')
  const recovered=gap.finish(6)
  assert.deepEqual(recovered.map(b=>b.seq),[2,3,4,5])
  assert.deepEqual(summarize(recovered),{before:'0/0',after:'6/1',runs:6,wickets:1})
})
test('interrupted replay must restart at the committed cursor',()=>{
  const gap=recovery(1,4)
  gap.push(balls[1])
  assert.throws(()=>gap.push(balls[3]))
  assert.throws(()=>gap.finish(2))
  const resumed=recovery(1,6)
  for(const b of balls.slice(1))resumed.push(b)
  assert.deepEqual(resumed.finish(6),balls.slice(1))
})
test('multi-innings recaps never subtract unrelated team totals',()=>{
  const batch:Ball[]=[]
  for(let i=0;i<620;i++)batch.push(next(batch.at(-1),'1'))
  const gap=recovery(1,620)
  batch.slice(1).forEach(b=>gap.push(b))
  const rows=gap.finish(620)
  assert.equal(rows.length,619)
  assert.equal(summarize(rows).before,null)
  assert.equal(summarize(rows).runs,619)
})

test('HTTP recovery and a delayed WebSocket copy share one sequence cursor',()=>{
  const gap=recovery(1,1)
  gap.finish(1)
  assert.equal(gap.push(balls[1]),'live')
  assert.equal(gap.push(balls[1]),'duplicate')
  assert.equal(gap.push(balls[2]),'live')
  assert.equal(gap.push(balls[1]),'duplicate')
  assert.equal(gap.push(balls[2]),'duplicate')
  assert.equal(gap.push(balls[3]),'live')
})
