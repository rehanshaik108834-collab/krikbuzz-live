import test from 'node:test'
import assert from 'node:assert/strict'
import {dispatcher,fallback} from './hosted.ts'
import {next} from './score.ts'
import {choices} from './commentary.ts'
const ball=next(undefined,'Nb4')
const allow=async()=>true
const noop=async()=>{}
test('only exact in-range selections can publish a verified line',async()=>{
  for(const text of ['0','4','2.','Wicket!','2']){
    let charge=1
    const run=dispatcher(allow,async cost=>{charge=cost},async()=>({text,cost:.12,ms:1}))
    const c=await run(ball)
    assert.equal(c.source,text==='2'?'granite':'local')
    assert.ok(choices(ball).includes(c.line))
    assert.equal(charge,.12)
  }
})
test('quota, concurrency and provider failure bound requests',async()=>{
  let calls=0
  const fail=async()=>{calls++;throw Error('429')}
  assert.deepEqual(await dispatcher(async()=>false,noop,fail)(ball),fallback(ball))
  assert.equal(calls,0)
  const run=dispatcher(allow,noop,fail)
  const pending=run(ball)
  assert.deepEqual(await run(ball),fallback(ball))
  assert.deepEqual(await pending,fallback(ball))
  assert.deepEqual(await run(ball),fallback(ball))
  assert.equal(calls,1)
})
