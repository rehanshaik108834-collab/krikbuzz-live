import test from 'node:test'
import assert from 'node:assert/strict'
import pg from 'pg'
import {randomBytes} from 'node:crypto'
import {summaries} from '../../src/server/summaries.ts'
import {next,type Ball} from '../../src/cricket/score.ts'
import {compose,type Summary} from '../../src/ai/innings.ts'

test('recover recent innings, charge once, keep order and serve quota fallback',async()=>{
  const name='summaries_'+randomBytes(8).toString('hex')
  const root=new pg.Client()
  await root.connect()
  await root.query('create database '+name)
  const pool=new pg.Pool({database:name})
  try{
    await pool.query('create table demo_balls(seq bigint primary key,ball jsonb not null)')
    const emitted:Summary[]=[]
    let calls=0
    const reports=await summaries(pool,s=>emitted.push(s),true,async d=>{
      calls++
      return {summary:compose(d,'CAB'),cost:.25}
    })
    const log:Ball[]=[]
    async function innings(){
      const rows:Ball[]=[]
      do{
        const b=next(log.at(-1),'W')
        rows.push(b)
        log.push(b)
        await pool.query('insert into demo_balls values ($1,$2)',[b.seq,b])
      }while(!rows.at(-1)!.ended)
      return rows
    }
    await innings()
    const second=await innings()
    await Promise.all([reports.finish(second),reports.finish(second)])
    await reports.recover()
    await reports.recover()
    assert.equal(calls,2)
    assert.deepEqual((await reports.latest()).map(s=>s.throughSeq),[20,10])
    assert.equal(Number((await pool.query('select used from summary_budget')).rows[0].used),.5)
    const outage=await summaries(pool,s=>emitted.push(s),true,async()=>{throw Error('offline')})
    await outage.finish(await innings())
    assert.equal(emitted.at(-1)?.source,'scorecard')
    await pool.query('update summary_budget set used=500')
    await reports.finish(await innings())
    assert.equal(calls,2)
    assert.equal(emitted.length,4)
    assert.ok(emitted.every(s=>s.highlights.length===3))
    assert.deepEqual((await reports.latest()).map(s=>s.throughSeq),[40,30])
    await reports.recover()
    assert.equal(emitted.length,4)
  }finally{
    await pool.end()
    await root.query('drop database '+name)
    await root.end()
  }
})
