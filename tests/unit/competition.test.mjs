import {test} from 'node:test'
import assert from 'node:assert/strict'
import {diagnostics,execute,plan} from '../../scripts/competition.mjs'
import {existsSync} from 'node:fs'

test('timing logs preserve early receipt bounds in both modes even after a failure',()=>{
  const data='lateReceipt: first\n'+'x'.repeat(4000)+'\nlast window'
  for(const full of [true,false])for(const failed of [true,false]){
    assert.equal(diagnostics(plan(full).at(-1)[2],data,failed),data)
  }
  assert.equal(diagnostics(['scripts/verify.ts'],data,false).length,800)
})

test('one failure, timeout or spawn error fails the suite without skipping the next check',()=>{
  for(const bad of [{status:1},{status:null,signal:'SIGTERM'},{status:0,error:new Error('failed')},null]){
    const checks=[]
    const passed=execute([['one'],['two']],([name])=>{
      if(name==='two')return {status:0}
      if(!bad)throw Error('not found')
      return bad
    },r=>checks.push(r.ok))
    assert.equal(passed,false)
    assert.deepEqual(checks,[false,true])
  }
  assert.ok(execute([['one']],()=>({status:0}),()=>{}))
})
test('every competition probe is present and the full mode retains strict windows',()=>{
  for(const full of [true,false]){
    const steps=plan(full)
    assert.equal(steps.length,25)
    for(const file of ['scripts/analyst-benchmark.ts','scripts/conversation-probe.ts','tests/browser/analyst.browser.mjs'])assert.ok(steps.some(s=>s[2][0]===file||s[3]===file))
    for(const [,command,args,file] of steps)assert.ok(existsSync(command==='docker'?file:args[0]==='--test'?'tests/unit/score.test.ts':args[0]))
    assert.equal(steps.at(-1)[2][0],full?'scripts/latency-suite.mjs':'scripts/probe.ts')
  }
})
import {correlate} from '../../scripts/delivery-audit.mjs'

test('correlate both gateways by delivery, including quiet clients, extra peers and clock uncertainty',()=>{
  const log="hubs: { b: 25, a: 25 }, firstLiveSeq: 40, end: 41, clients: 50, receipts: 50, worstUpperMs: 1030, late: 1\n"+
    "lateReceipt: { seq: 40, hub: 'b', client: 33 }, lowerMs: 990, ms: 1030"
  const status='a seq/expected/completed/errors/maxMs 40/26/26/0/209\nb seq/expected/completed/errors/maxMs 40/25/25/0/186'
  const [row]=correlate(log,status)
  assert.equal(row.maxWriteMs,209)
  assert.deepEqual(row.exceptions,[{seq:40,hub:'b',lowerMs:990,upperMs:1030,gatewayMaxMs:186}])
  for(const broken of [status.replace('40/','39/'),status.replace('26/26','26/25'),status.replace('25/25','23/23'),status.replace('/0/','/1/'),status.split('\n')[0]]){
    assert.throws(()=>correlate(log,broken))
  }
  assert.throws(()=>correlate(log.split('\n')[0],status))
})
