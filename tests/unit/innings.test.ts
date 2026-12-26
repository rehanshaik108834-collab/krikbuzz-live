import {test} from 'node:test'
import assert from 'node:assert/strict'
import {facts,compose,selectHighlights} from '../../src/ai/innings.ts'
import {next,type Ball} from '../../src/cricket/score.ts'

function play(events:string[]){
  const rows:Ball[]=[]
  for(const e of events)rows.push(next(rows.at(-1),e,()=>0))
  return rows
}
const ducks=Array(10).fill('W')
const rows=play(['Nb4','6','Wd','Lb',...ducks])
test('first innings summary verifies extras, boundaries, best batter and over',()=>{
  const data=facts(rows)
  assert.equal(data.base.score,'13/10 (2.0 ov)')
  assert.match(data.base.summary,/target is 14/)
  assert.equal(data.options[0].text,'Asha Rao scored 10 runs off 4 balls.')
  assert.match(data.options[2].text,/Over 1 produced 13 runs/)
  assert.match(data.options.at(-1)!.text,/3 runs/)
  assert.match(data.options.at(-2)!.text,/10 runs/)
})
test('only three distinct known IDs can select highlights',async()=>{
  const data=facts(rows)
  const {summary}=await selectHighlights(data,async()=>({text:'C,A,D',ms:1,cost:.3}))
  assert.equal(summary.source,'granite')
  assert.deepEqual(summary.highlights,[data.options[2],data.options[0],data.options[3]])
  for(const bad of ['A,A,B','GBC','A,B,C,D','A 999 runs','AB','']){
    const s=compose(data,bad)
    assert.equal(s.source,'scorecard')
    assert.equal(new Set(s.highlights).size,3)
    assert.doesNotMatch(JSON.stringify(s),/999/)
  }
})
test('one-wide chase, tied match and ten-wicket loss retain three grounded facts',()=>{
  for(const events of [[...ducks,'Wd'],[...ducks,...ducks],['1',...ducks,...ducks]]){
    const chase=play(events).filter(b=>b.innings===2)
    const summary=compose(facts(chase),'ABC')
    assert.equal(summary.highlights.length,3)
    assert.ok(summary.summary.includes(chase.at(-1)!.result!))
    assert.doesNotMatch(summary.summary,/target/)
  }
})
test('reject incomplete, inconsistent and mixed innings',()=>{
  for(const broken of [[],rows.slice(1),rows.slice(0,-1),[...rows.slice(0,2),...rows.slice(3)],
    [...rows,next(rows.at(-1),'Wd')],[...rows.slice(0,-1),{...rows.at(-1)!,runs:999}]])
    assert.throws(()=>facts(broken))
})
