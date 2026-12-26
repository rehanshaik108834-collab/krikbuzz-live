import assert from 'node:assert/strict'
import test from 'node:test'
import {deliveryLog} from '../../src/server/delivery-log.ts'
import {next,type Ball} from '../../src/cricket/score.ts'

const rows:Ball[]=[]
for(let i=0;i<520;i++)rows.push(next(rows.at(-1),'1'))
test('recover a multi-page Redis gap before admitting a newer ball and ignore duplicates',async()=>{
  const sent:number[]=[]
  const log=deliveryLog(1,async seq=>rows.slice(seq,seq+256),b=>sent.push(b.seq))
  await Promise.all([log.receive(rows[519]),log.receive(rows[2]),log.refresh()])
  assert.deepEqual(sent,rows.slice(1).map(b=>b.seq))
})
test('a poll racing the Redis subscription delivers each ball just once',async()=>{
  const sent:number[]=[]
  const log=deliveryLog(0,async seq=>rows.slice(seq,2),b=>sent.push(b.seq))
  await Promise.all([log.refresh(),log.receive(rows[0]),log.receive(rows[1]),log.receive(rows[2])])
  assert.deepEqual(sent,[1,2,3])
})
test('fail closed at a missing sequence then catch up on a healthy read',async()=>{
  let broken=true
  const sent:number[]=[]
  const log=deliveryLog(0,async()=>broken?[rows[2]]:rows.slice(0,3),b=>sent.push(b.seq))
  await assert.rejects(log.refresh(),/gap/)
  assert.equal(log.head(),0)
  broken=false
  await log.refresh()
  assert.deepEqual(sent,[1,2,3])
})

import {sharedPage,drainReplay} from '../../src/server/replay.ts'
test('100 reconnects share one pending read per range and retry after failures',async()=>{
  let reads=0
  const page=sharedPage(async(a,b)=>{
    reads++
    if(reads===1)throw Error('outage')
    return rows.slice(a,b)
  })
  await assert.rejects(page(1,4),/outage/)
  const results=await Promise.all(Array.from({length:100},()=>page(1,4)).concat(page(1,3),page(2,4)))
  assert.equal(reads,4)
  assert.ok(results.slice(0,100).every(batch=>batch===results[0]))
  assert.deepEqual(results[100],rows.slice(1,3))
  assert.deepEqual(results[101],rows.slice(2,4))
  await page(1,4)
  assert.equal(reads,5)
})

test('stalled replay releases its page while a progressing slow reader remains connected',async()=>{
  for(const drains of [true,false]){
    let elapsed=0,closed=false
    const ws={readyState:1 as const,bufferedAmount:400000,terminate(){closed=true}}
    const ok=await drainReplay(ws,()=>elapsed,async()=>{
      elapsed+=10000
      if(drains)ws.bufferedAmount-=30000
    })
    assert.equal(ok,drains)
    assert.equal(closed,!drains)
    assert.equal(elapsed,drains?50000:30000)
  }
})

test('a stalled SQL poll cannot block consecutive committed Redis deliveries',async()=>{
  const sent:number[]=[]
  let release!:(batch:Ball[])=>void
  const pending=new Promise<Ball[]>(resolve=>{release=resolve})
  const log=deliveryLog(0,()=>pending,b=>sent.push(b.seq))
  const poll=log.refresh()
  await Promise.resolve()
  const a=log.receive(rows[0]),b=log.receive(rows[1])
  assert.deepEqual(sent,[1,2])
  const fourth=log.receive(rows[3])
  assert.equal(log.head(),2)
  release(rows.slice(0,3))
  await Promise.all([poll,a,b,fourth])
  assert.deepEqual(sent,[1,2,3,4])
})
