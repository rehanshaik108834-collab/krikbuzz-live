import assert from 'node:assert/strict'
import test from 'node:test'
import {cleanMessage,verdict} from './moderate.ts'
import {config} from './workers.ts'

test('trim, normalize and bound chat without splitting emoji',()=>{
  assert.equal(cleanMessage('  Ｆour! 🏏  '),'Four! 🏏')
  assert.equal(cleanMessage('🏏'.repeat(280))?.length,560)
  for(const input of [null,{},0,[], '  ','\u200d','\u202eabc','a\nb','🏏'.repeat(281)])
    assert.equal(cleanMessage(input),null)
})
test('only explicit approvals pass and the local veto can only block',()=>{
  assert.equal(verdict('What a killer shot!','ALLOW'),200)
  assert.equal(verdict('you are an id10t','ALLOW'),422)
  assert.equal(verdict('harassment','BLOCK'),422)
  for(const label of ['','allow','ALLOW.','ALLOW BLOCK'])assert.equal(verdict('Hi',label),503)
})
test('commentary consent and chat consent stay independent',()=>{
  const env={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_API_TOKEN:'fake',CF_BENCH_FREE:'yes'}
  assert.throws(()=>config(env,'chat'))
  assert.equal(config({...env,WORKERS_FREE_CHAT:'yes'},'chat').token,'fake')
})
