import {test} from 'node:test'
import assert from 'node:assert/strict'
import {choices} from '../../src/ai/commentary.ts'
import {next} from '../../src/cricket/score.ts'
test('caption options are grounded in the delivery, not score or history',()=>{
  for(const event of ['0','1','2','3','4','6','Wd','Wd5','W','Nb','Nb4','NbB1','Lb','B']){
    const ball=next(undefined,event)
    const pool=choices(ball)
    assert.deepEqual(pool,choices({...ball,runs:125,target:140,seq:555}))
    assert(pool.length>=2)
    for(const line of pool)assert(!/undefined|NaN|\n/.test(line))
  }
})
test('do not credit byes as bat runs or extras as boundaries',()=>{
  assert(choices(next(undefined,'NbB1')).every(line=>line.includes('No-ball')&&line.includes('bye')))
  assert(choices(next(undefined,'Wd5')).every(line=>line.includes('5 wides')))
  assert(choices(next(undefined,'Nb4')).every(line=>/No-ball.*four/i.test(line)))
})
