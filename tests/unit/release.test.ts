import {test} from 'node:test'
import assert from 'node:assert/strict'
import {next,type Ball} from '../../src/cricket/score.ts'
import {checkpoint,recovery} from '../../src/client/recovery.ts'
import {loadSaved,persistScore} from '../../src/client/offline.ts'
import {scorecard} from '../../src/cricket/card.ts'
import {writer} from '../../src/server/picks.ts'
import {upcoming} from '../../src/cricket/prediction.ts'
import {analyse} from '../../src/ai/analyst.ts'
import {turns} from '../../src/ai/turns.ts'
import {dispatcher,fallback} from '../../src/ai/hosted.ts'

function ledger(events:string[]){
  const rows:Ball[]=[]
  for(const e of events)rows.push(next(rows.at(-1),e,()=>0))
  return rows
}

test('repeated interrupted replays cross innings and cycles without advancing a partial checkpoint',()=>{
  const rows=ledger(Array(360).fill('0'))
  const confirmed=57
  for(const stop of [60,119,120,236,299]){
    const gap=recovery(confirmed,300)
    for(const b of rows.slice(confirmed,stop))gap.push(b)
    assert.throws(()=>gap.finish(stop))
  }
  const gap=recovery(checkpoint(String(confirmed),300),300)
  for(const b of rows.slice(confirmed,301)){
    assert.equal(gap.push(b),b.seq<=300?'replay':'live')
    assert.equal(gap.push(b),'duplicate')
  }
  assert.deepEqual(gap.finish(301),rows.slice(confirmed,300))
  assert.equal(gap.push(rows[301]),'live')
  assert.equal(rows[300].cycle,3)
})

test('offline scorecard remains intact until a complete new match snapshot replaces it',t=>{
  let data=''
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    setItem:(_:string,v:string)=>{data=v},getItem:()=>data}})
  t.after(()=>{if(original)Object.defineProperty(globalThis,'localStorage',original)
    else Reflect.deleteProperty(globalThis,'localStorage')})
  const rows=ledger(Array(370).fill('0'))
  assert.ok(persistScore(rows.slice(0,75)))
  const gap=recovery(75,370)
  for(const b of rows.slice(75))gap.push(b)
  assert.deepEqual(scorecard(loadSaved()!.current),scorecard(rows.slice(0,75)))
  assert.equal(gap.finish(370).length,295)
  assert.ok(persistScore(rows.slice(360)))
  assert.deepEqual(loadSaved()!.current,rows.slice(360))
})

test('the writer orders picks on either side of a wide and recovers from rejected work',async()=>{
  const enqueue=writer()
  const rows=ledger([...Array(6).fill('0'),'Wd'])
  let head=rows[5]
  const pick=()=>enqueue(async()=>upcoming(head).over)
  const early=pick()
  const rejected=enqueue(async()=>{throw Error('rejected pick')})
  const firstWide=enqueue(async()=>{await Promise.resolve();head=rows[6]})
  const late=pick()
  await assert.rejects(rejected,/rejected pick/)
  await firstWide
  assert.deepEqual(await Promise.all([early,late]),[2,3])
  assert.equal(head.legalBalls,6)
})

test('reads do not extend the ten-minute conversation lifetime across a new match',()=>{
  const rows=ledger(['4','6'])
  const lead=analyse('Top scorer?',null,rows)
  const cache=turns()
  const key=cache.save('fan:a',{rows,subject:lead.subject!},1000)
  assert.equal(cache.read('fan:b',key,600999),undefined)
  const still=cache.read('fan:a',key,600999)
  assert.ok(still)
  const live=ledger(Array(130).fill('0'))
  assert.equal(analyse('Her strike rate?',null,live,still).throughSeq,2)
  assert.equal(cache.read('fan:a',key,601000),undefined)
  assert.equal(analyse('Her strike rate?',null,live).source,'clarify')
  for(const q of ['What was her economy in the previous match?', 'How many runs will Asha Rao score tomorrow?']){
    const reply=analyse(q,'PLAYER RUNS',live,still)
    assert.equal(reply.source,'unavailable')
    assert.doesNotMatch(reply.answer,/\d/)
  }
})

test('provider rejection across UTC midnight preserves backoff and uses the next day budget only after expiry',async()=>{
  let time=Date.UTC(2026,11,25,23,59,59)
  const days:string[]=[]
  const send=dispatcher(async day=>{days.push(day);return true},async()=>assert.fail('unexpected refund'),
    async()=>{throw Error('Workers AI HTTP 429')},()=>time)
  for(const [i,b] of ledger(['4','Wd','6']).entries()){
    if(i===1)time+=59999
    if(i===2)time++
    assert.deepEqual(await send(b),fallback(b))
  }
  assert.deepEqual(days,['2026-12-25','2026-12-26'])
})
