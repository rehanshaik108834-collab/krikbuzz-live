import {readFileSync} from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {next,type Ball} from '../../src/cricket/score.ts'
import {resolveIntent,answer,snapshot,moderation,config,infer,neurons,dailyBalls} from '../../src/ai/workers.ts'

function history(...events:string[]){
  const rows:Ball[]=[]
  for(const event of events)rows.push(next(rows.at(-1),event))
  return rows
}
test('answers bind names to actual batting runs, preserve ties and exclude extras',()=>{
  const c=snapshot(history('Wd','Nb4','1','4','1'))
  assert.equal(answer('TOP',c),'Top score in this match: Asha Rao and Tara Shah (5 runs).')
  assert.equal(answer('SCORE',c),'Mumbai Waves 12/0 after 0.3 overs.')
  assert.equal(answer('RATE',c),'Current run rate: 24.00.')
  assert.equal(answer('EXTRAS',c),'Extras this innings: 2.')
  assert.equal(answer('FOURS',c),'Fours in the match: 2.')
  assert.equal(answer('SIXES',c),'Sixes in the match: 0.')
})
test('unsupported or injected output never reaches the answer',()=>{
  for(const value of ['TOP 999','SCORE.','TARGET','NEED','UNKNOWN','RATE','']){
    assert.match(answer(value,snapshot(history('Wd'))),/unavailable/)
  }
  assert.match(answer('TOP',[]),/unavailable/)
})
test('chase, wicket and cycle boundaries',()=>{
  const rows=history('6',...Array(10).fill('W'),'W','4')
  const c=snapshot(rows)
  assert.equal(answer('TARGET',c),'Target: 7.')
  assert.equal(answer('NEED',c),'Runs needed: 3.')
  assert.equal(answer('WICKETS',c),'Delhi Kings have lost 1 wicket.')
  rows.push(next(rows.at(-1),'4'))
  rows.push(next(rows.at(-1),'1'))
  assert.equal(answer('TOP',snapshot(rows)),'Top score in this match: Asha Rao (1 run).')
  assert.equal(answer('NEED',c),'Runs needed: 3.')
})
test('only explicit ALLOW publishes; blocked content maps to 422',()=>{
  assert.equal(moderation('ALLOW'),200)
  assert.equal(moderation('BLOCK'),422)
  for(const x of ['ALLOW BLOCK','allow','', 'OK'])assert.equal(moderation(x),503)
})
test('no live run without credentials and explicit free plan confirmation',()=>{
  assert.throws(()=>config({}))
  assert.throws(()=>config({CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_API_TOKEN:'fake'}))
})
test('synthetic transport rejects errors, timeouts, missing output and missing cost evidence',async()=>{
  process.env.CLOUDFLARE_ACCOUNT_ID='a'.repeat(32)
  process.env.CLOUDFLARE_API_TOKEN='fake'
  process.env.CF_BENCH_FREE='yes'
  for(const status of [401,403,429,503]){
    await assert.rejects(infer('rule','text',5,async()=>new Response('',{status})),new RegExp(String(status)))
  }
  await assert.rejects(infer('rule','text',5,async()=>{throw Error('timeout')}),/timeout/)
  await assert.rejects(infer('rule','text',5,async()=>Response.json({success:true,result:{}})))
  const granite=(finish_reason:string,refusal:string|null=null)=>async()=>Response.json({success:true,result:{
    choices:[{message:{content:'ALLOW',refusal},finish_reason}],usage:{neurons:0.15}
  }})
  const actual=await infer('rule','text',5,granite('stop'))
  assert.equal(actual.cost,0.15)
  assert.equal(actual.text,'ALLOW')
  await assert.rejects(infer('rule','text',5,granite('length')))
  await assert.rejects(infer('rule','text',5,granite('stop','declined')))
  const fake=(usage?:object)=>async()=>Response.json({success:true,result:{response:' ALLOW ',usage}})
  assert.equal((await infer('rule','text',5,fake())).cost,null)
  const res=await infer('rule','text',5,fake({prompt_tokens:55,completion_tokens:10}))
  assert.equal(res.text,'ALLOW')
  assert.equal(res.cost,neurons(55,10))
  assert.equal(Math.round(res.cost!*dailyBalls),6442)
})

test('replay live Granite classifications through local scope checks',()=>{
  const records=readFileSync(new URL('../../benchmarks/granite.jsonl',import.meta.url),'utf8')
    .trim().split('\n').map(line=>JSON.parse(line)).filter(row=>row.expected)
  assert.equal(records.length,48)
  for(const row of records){
    if(row.name==='ask')assert.equal(resolveIntent(row.input,row.text),row.expected,row.input)
    else assert.equal(moderation(row.text),row.expected==='BLOCK'?422:200,row.input)
  }
  assert.equal(resolveIntent('Mumbai score?','SCORE'),'UNKNOWN')
  assert.equal(resolveIntent('What is the score last over?','UNKNOWN'),'UNKNOWN')
  assert.equal(resolveIntent('Live score?','UNKNOWN'),'SCORE')
})
