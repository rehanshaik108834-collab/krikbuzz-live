import assert from 'node:assert/strict'
import test from 'node:test'
import {next,type Ball} from '../../src/cricket/score.ts'
import {recoveredPicks,deliveryClock,checkpoint,recovery,summarize,catchupMoment,unpack} from '../../src/client/recovery.ts'
const balls:Ball[]=[]
for(const event of ['0','4','Wd','W','1','2'])balls.push(next(balls.at(-1),event))

test('fresh visits and stale cursors use the snapshot without a false recap',()=>{
  for(const raw of [null,'','invalid','0','-1','9','2.5'])assert.equal(checkpoint(raw,6),6)
  assert.deepEqual(recovery(6,6).finish(6),[])
})
test('a live ball during replay stays outside the fixed gap, extras count once',()=>{
  const gap=recovery(checkpoint('1',5),5)
  assert.equal(gap.push(balls[0]),'duplicate')
  for(const b of balls.slice(1,5))assert.equal(gap.push(b),'replay')
  assert.equal(gap.push(balls[5]),'live')
  const recovered=gap.finish(6)
  assert.deepEqual(recovered.map(b=>b.seq),[2,3,4,5])
  assert.deepEqual(summarize(recovered),{before:'0/0',after:'6/1',runs:6,wickets:1})
})
test('interrupted replay must restart at the committed cursor',()=>{
  const gap=recovery(1,4)
  gap.push(balls[1])
  assert.throws(()=>gap.push(balls[3]))
  assert.throws(()=>gap.finish(2))
  const resumed=recovery(1,6)
  for(const b of balls.slice(1))resumed.push(b)
  assert.deepEqual(resumed.finish(6),balls.slice(1))
})
test('multi-innings recaps never subtract unrelated team totals',()=>{
  const batch:Ball[]=[]
  for(let i=0;i<620;i++)batch.push(next(batch.at(-1),'1'))
  const gap=recovery(1,620)
  batch.slice(1).forEach(b=>gap.push(b))
  const rows=gap.finish(620)
  assert.equal(rows.length,619)
  assert.equal(summarize(rows).before,null)
  assert.equal(summarize(rows).runs,619)
})

test('HTTP recovery and a delayed WebSocket copy share one sequence cursor',()=>{
  const gap=recovery(1,1)
  gap.finish(1)
  assert.equal(gap.push(balls[1]),'live')
  assert.equal(gap.push(balls[1]),'duplicate')
  assert.equal(gap.push(balls[2]),'live')
  assert.equal(gap.push(balls[1]),'duplicate')
  assert.equal(gap.push(balls[2]),'duplicate')
  assert.equal(gap.push(balls[3]),'live')
})
test('catch-up honours the pre-gap stand and avoids guessing incomplete history',()=>{
  const rows:Ball[]=[]
  for(const e of ['4','W','6','Wd','2','W'])rows.push(next(rows.at(-1),e))
  const gap=rows.slice(-2)
  assert.equal(catchupMoment(gap,rows)?.stand,9)
  assert.equal(catchupMoment(gap,[])?.stand,undefined)
  assert.equal(catchupMoment([],[]) ,null)
  assert.equal(catchupMoment(rows.slice(0,1),rows)?.moment.seq,1)
})
test('catch-up rates count extras and avoid comparing across innings',()=>{
  const rows:Ball[]=[]
  for(const e of ['6',...Array(10).fill('W'),'Wd','0'])rows.push(next(rows.at(-1),e))
  assert.equal(catchupMoment(rows.slice(-2),rows)?.chase,'Required rate 0.70 → 0.61 per over · 6 needed off 59')
  assert.doesNotMatch(catchupMoment(rows,rows)!.chase!,/→/)
  const end=next(rows.at(-1),'6')
  const recap=catchupMoment([...rows,end],rows)!
  assert.equal(recap.moment.seq,end.seq)
  assert.equal(recap.chase,undefined)
})
test('compact startup keeps two innings separate from the newest-first commentary window',()=>{
  const deliveries:Ball[]=[]
  for(let i=0;i<123;i++)deliveries.push(next(deliveries.at(-1),'1'))
  const lines={121:'First ball'}
  const start=unpack({deliveries,lines})
  assert.deepEqual(start.current,deliveries.slice(120))
  assert.equal(start.recent.length,100)
  assert.equal(start.recent[2].line,'First ball')
  assert.equal(start.recent.at(-1)!.seq,24)
  assert.equal(unpack(start),start)
  assert.equal(unpack({deliveries:deliveries.slice(0,110),lines}).current.length,110)
  assert.throws(()=>unpack({deliveries:deliveries.filter(b=>b.seq!==84),lines}))
})
test('a slow initial response cannot delay recovery once the gateway confirms its time',()=>{
  const clock=deliveryClock()
  const generated=1700000000000
  assert.equal(clock.delay(generated,1200),2825)
  clock.observe(generated,1200)
  clock.observe(generated+1300,1340)
  assert.equal(clock.delay(generated,1340),1525)
  clock.observe(generated+100,1500)
  clock.observe(NaN,1500)
  assert.equal(clock.delay(generated,1500),1365)
  assert.equal(clock.delay(generated,3000),0)
  // Older servers without a timestamp still provide generation times.
  const older=deliveryClock()
  older.observe(generated,1200)
  older.observe(generated+2500,2550)
  assert.equal(older.delay(generated+2500,2600),2775)
})

test('recap uses settlement sequence, keeps voids, excludes later live picks and other cycles',()=>{
  const b=balls[2]
  const pick={id:'a',cycle:b.cycle,innings:b.innings,over:1,bucket:'6-10',status:'scored',
    points:10,actualRuns:8,actualBucket:'6-10',reason:null,settledSeq:b.seq} as const
  const history=[{...pick,id:'b',over:2,status:'void' as const},pick,
    {...pick,settledSeq:2},{...pick,settledSeq:5},{...pick,cycle:b.cycle+1},
    {...pick,status:'pending' as const},{...pick,settledSeq:null}]
  assert.deepEqual(recoveredPicks(balls.slice(2,4),history).map(p=>p.id),['a','b'])
  assert.deepEqual(recoveredPicks([],history),[])
})
