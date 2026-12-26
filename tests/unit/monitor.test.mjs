import test from 'node:test'
import assert from 'node:assert/strict'
import {checkFeed,inspect} from '../../scripts/monitor.mjs'
const now=Date.parse('2026-12-25T10:00:00Z')
const sample=[
 'demo.dump: OK','STORAGE 22000000000 5000000 5000','demo:events','2',
 'GATEWAY a 99999 true','GATEWAY b 100000 true','DATABASE 90000000 100000',
 'AI_USAGE '+JSON.stringify({at:new Date(now).toISOString(),coverage:{total:2048,local:0},
   usageToday:{caption_budget:1200,summary_budget:32,chat_budget:5,ask_budget:10}})
].join('\r\n')
test('read-only monitor catches stalls, gaps, slow ticks and out-of-order deliveries',()=>{
 const balls=[1,2,3].map(seq=>({matchId:'demo',seq,generatedAt:seq*2500}))
 assert.equal(checkFeed(0,2,balls).maxGapMs,2500)
 assert.throws(()=>checkFeed(0,0,balls))
 assert.throws(()=>checkFeed(0,3,balls.slice(1)))
 assert.throws(()=>checkFeed(0,2,balls.slice().reverse()))
 assert.throws(()=>checkFeed(0,2,[balls[0],{...balls[1],generatedAt:5501}]))
})
test('host evidence must be recent, restorable in available space and agree across Redis and both hubs',()=>{
 assert.deepEqual(inspect(sample,now).warnings,[])
 assert.throws(()=>inspect(sample,now+900000))
 for(const [from,to] of [['OK','FAILED'],['22000000000','1000000000'],[' 5000\r',' 94000\r'],['events\r\n2','events\r\n1'],['99999','99998'],['true','false'],['2048','2000'],['1200','null']]){
   assert.throws(()=>inspect(sample.replace(from,to),now),from)
 }
})
test('operator flags local commentary and high AI usage without spending quota',()=>{
 const degraded=sample.replace('"local":0','"local":2').replace('"ask_budget":10','"ask_budget":720')
 assert.equal(inspect(degraded,now).warnings.length,2)
})
