import test from 'node:test'
import assert from 'node:assert/strict'
import {next,type Ball} from '../../src/cricket/score.ts'
import {buckets,points,runsBucket,settlement,upcoming} from '../../src/cricket/prediction.ts'

test('all nine outcomes and inclusive cutoffs',()=>{
  assert.deepEqual(buckets.map(p=>buckets.map(a=>points(p,a))),[[10,3,0],[3,10,3],[0,3,10]])
  assert.deepEqual([0,5,6,10,11,40].map(runsBucket),['0-5','0-5','6-10','6-10','11+','11+'])
})
function play(...events:string[]){
  const history:Ball[]=[]
  for(const event of events)history.push(next(history.at(-1),event))
  const b=history.pop()!
  return {b,result:settlement(b,history)}
}
test('extras count once and only the sixth legal ball settles',()=>{
  const first=['4','1','1','0','0','0']
  assert.deepEqual(play(...first).result,{runs:6,actual:'6-10'})
  const start=play(...first,'Wd')
  assert.equal(start.result,null)
  assert.equal(upcoming(start.b).over,3)
  assert.deepEqual(play(...first,'Wd','Nb4','B','Lb','0','0','0','3').result,{runs:11,actual:'11+'})
})
test('chase ending on wide voids partial over, sixth legal ball still scores',()=>{
  const innings=Array(10).fill('W')
  const partial=play(...innings,'Wd')
  assert.deepEqual(partial.result,{runs:1,actual:null})
  assert.deepEqual(upcoming(partial.b),{cycle:2,innings:1,over:1})
  assert.deepEqual(upcoming(play(...innings).b),{cycle:1,innings:2,over:1})
  assert.deepEqual(play(...innings,'0','0','0','0','0','1').result,{runs:1,actual:'0-5'})
})
