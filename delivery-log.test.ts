import assert from 'node:assert/strict'
import test from 'node:test'
import {deliveryLog} from './delivery-log.ts'
import {next,type Ball} from './score.ts'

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
