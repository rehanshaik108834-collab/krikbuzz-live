import {test} from 'node:test'
import assert from 'node:assert/strict'
import {diagnostics,execute,plan} from './competition.mjs'
import {existsSync} from 'node:fs'

test('timing logs preserve early receipt bounds in both modes even after a failure',()=>{
  const data='lateReceipt: first\n'+'x'.repeat(4000)+'\nlast window'
  for(const full of [true,false])for(const failed of [true,false]){
    assert.equal(diagnostics(plan(full).at(-1)[2],data,failed),data)
  }
  assert.equal(diagnostics(['verify.ts'],data,false).length,800)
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
    for(const file of ['analyst-benchmark.ts','conversation-probe.ts','analyst.browser.mjs'])assert.ok(steps.some(s=>s[2][0]===file||s[3]===file))
    for(const [,command,args,file] of steps)assert.ok(existsSync(command==='docker'?file:args[0]==='--test'?'test.ts':args[0]))
    assert.equal(steps.at(-1)[2][0],full?'latency-suite.mjs':'probe.ts')
  }
})
