import assert from 'node:assert/strict'
import test from 'node:test'
import {next,type Ball} from '../../src/cricket/score.ts'
import {inspectInnings,stumpFor,fallFor} from '../../src/client/explorer.ts'

function play(events:string[]){
  const rows:Ball[]=[]
  for(const event of events)rows.push(next(rows.at(-1),event,()=>0))
  return rows
}
test('slots retain extras in delivery order without advancing the legal ball',()=>{
  const rows=play(['Wd','Nb4','1','0','4','2','0','Wd'])
  const {groups,latest}=inspectInnings(rows,1)
  assert.deepEqual(groups[0].map(g=>g.map(b=>b.event)),[['Wd','Nb4','1'],['0'],['4'],['2'],['0'],['Wd']])
  assert.deepEqual(latest,[5,0,0])
  assert.deepEqual(groups[2][0],rows)
})
test('a winning wide can be the only delivery of the chase',()=>{
  const rows=play([...Array(60).fill('0'),'Wd'])
  const first=inspectInnings(rows,1),second=inspectInnings(rows,2)
  assert.equal(first.groups[2].flat().length,60)
  assert.equal(first.latest[2],9)
  assert.equal(second.last?.ended,true)
  assert.deepEqual(second.groups[0][0],[rows.at(-1)])
  assert.deepEqual(second.latest,[0,0,0])
})
test('each stump selects a real recent wicket, older dismissals remain available',()=>{
  for(let n=1;n<=10;n++){
    const {groups,latest}=inspectInnings(play(Array(n).fill('W')),1)
    assert.equal(latest[1],n-1)
    assert.equal(groups[1].length,n)
    for(let i=0;i<n;i++){
      const stump=stumpFor(i,n)
      if(i<n-3)assert.equal(stump,-1)
      else assert.equal(fallFor(stump,n),i)
    }
    assert.equal(fallFor(2,n),n-1)
  }
  assert.equal(stumpFor(0,0),-1)
})
