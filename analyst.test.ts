import test from 'node:test'
import assert from 'node:assert/strict'
import {next,type Ball} from './score.ts'
import {executePlan,type Plan,type Metric} from './cricket-tools.ts'
function make(...events:string[]){
 const rows:Ball[]=[]
 for(const e of events)rows.push(next(rows.at(-1),e,()=>0))
 return rows
}
const rows=make('Wd','Nb4','6','2','W','4','W','0')
const player=(metric:Metric,name='Asha Rao')=>executePlan({tool:'PLAYER',names:[name],metric},rows)
test('player tools separate team extras, batting and bowling from the same log',()=>{
 assert.match(player('SHARE').answer,/83.3%.*10 of 12/)
 assert.match(player('STRIKE').answer,/300.00/)
 assert.match(player('SIXES').answer,/1 six/)
 assert.match(player('FIGURES','Leela Khan').answer,/2\/18 in 1.0/)
 assert.match(player('ECONOMY','Leela Khan').answer,/18.00/)
 assert.match(player('DISMISSAL').answer,/Bowled/)
 assert.match(player('WICKETS','Leela Khan').answer,/2 wickets/)
 assert.match(player('RUNS','Leela Khan').answer,/not batted/)
 assert.deepEqual(player('SHARE').evidence?.deliveries.map(b=>b.seq),[1,2,3,4,5])
})
test('ties, empty denominators, team population and runner-up selection',()=>{
 const plan:Plan={tool:'RANK',metric:'SHARE',names:[]}
 assert.match(executePlan(plan,rows).answer,/Neha Roy.*100.0%/)
 assert.match(executePlan({...plan,side:2},rows).answer,/No qualifying/)
 assert.match(executePlan({...plan,metric:'RUNS',second:true},rows).answer,/Neha Roy.*4 runs/)
 assert.match(executePlan({...plan,metric:'RUNS'},make('4','W','4')).answer,/Asha Rao.*Neha Roy/)
 assert.match(executePlan({...plan,metric:'RUNS',second:true},make('0')).answer,/no second/)
 assert.match(executePlan({...plan,tool:'OVER',over:1},rows).answer,/18 runs and 2 wickets/)
 assert.match(executePlan({...plan,tool:'PARTNERSHIP'},rows).answer,/14 off 3/)
 assert.match(executePlan({...plan,tool:'TEAMS'},rows).answer,/77.8%.*not batted/)
})
