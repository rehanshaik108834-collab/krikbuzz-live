import {archiveProbeActivity} from '../../src/server/accounts.ts'
import {persist} from '../../src/server/picks.ts'
import {next,type Ball} from '../../src/cricket/score.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import pg from 'pg'

test('isolated PostgreSQL and HTTP prediction lifecycle',{timeout:90000},async t=>{
  const name='pick_test_'+randomBytes(10).toString('hex')
  const root=new pg.Client()
  await root.connect()
  await root.query('create database '+name)
  const env={...process.env,PGDATABASE:name,CF_BENCH_FREE:'no'}
  const db=new pg.Client({database:name})
  const server=spawn(process.execPath,['src/server/server.ts'],{env,stdio:['ignore','pipe','inherit']})
  t.after(async()=>{
    if(server.exitCode===null&&server.signalCode===null){
      const closed=once(server,'exit')
      server.kill()
      await closed
    }
    await db.end()
    await root.query('drop database '+name)
    await root.end()
  })
  await db.connect()
  await once(server.stdout,'data')
  const base='http://127.0.0.1:8080/api/'
  const call=async(path:string,token?:string,body?:object)=>{
    const r=await fetch(base+path,{method:body?'POST':'GET',
      headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
      body:JSON.stringify(body)})
    return {status:r.status,data:await r.json()}
  }
  const signup=async(i:number)=>(await call('auth/signup',undefined,{name:'Fan',email:i+'@example.test',password:'test-only'})).data
  const [a,b,c]=await Promise.all([1,2,3].map(signup))
  const path='matches/demo/predictions',board='matches/demo/leaderboard'
  const match=(await call('matches')).data[0]
  const pick={...match.nextPrediction,bucket:'6-10'}
  assert.equal(pick.over,2)
  assert.equal((await call(path,undefined,pick)).status,401)
  for(const change of [{innings:0},{over:11},{bucket:'11'},{over:'2'}]){
    assert.equal((await call(path,a.token,{...pick,...change})).status,400)
  }
  assert.equal((await call(path,a.token,{...pick,cycle:9})).data.code,'STALE')
  assert.equal((await call(path,a.token,{...pick,over:1})).data.code,'LOCKED')
  const pair=await Promise.all([1,2].map(()=>call(path,a.token,pick)))
  assert.deepEqual(pair.map(r=>r.status).sort(),[200,409])
  assert.equal(pair.find(r=>r.status===409)?.data.code,'DUPLICATE')
  assert.equal((await call(path,b.token,{innings:1,over:2,bucket:'6-10'})).status,200)
  assert.equal((await call(path+'/me',c.token)).data.predictions.length,0)
  assert.equal((await call(board+'?scope=bad')).status,400)
  assert.deepEqual((await call(board)).data.leaderboard,[])
  const ws=new WebSocket('ws://127.0.0.1:8080/ws?matchId=demo&since=0')
  t.after(()=>ws.close())
  const events:any[]=[]
  await new Promise<void>((resolve,reject)=>{
    ws.onmessage=e=>{
      const d=JSON.parse(e.data)
      if(d.type==='ball')events.push(d)
      if(d.type==='leaderboard'&&events.at(-1)?.over===2){
        if(d.settledSeq!==events.at(-1).seq||'bucket' in d)reject(Error('invalid refresh'))
        resolve()
      }
    }
    ws.onerror=()=>reject(Error('websocket'))
  })
  const actual=events.filter(x=>x.over===2).reduce((n,x)=>n+x.added,0)
  const result=(await call(path+'/me',a.token)).data.predictions[0]
  assert.equal(result.status,'scored')
  assert.equal(result.actualRuns,actual)
  assert.equal(result.points,actual>=6&&actual<=10?10:3)
  assert.equal((await call(path,c.token,pick)).data.code,'LOCKED')
  const rows=(await call(board)).data.leaderboard
  assert.deepEqual(rows.map((r:any)=>r.rank),[1,1])
  assert.equal(rows[0].points,result.points)
  assert.ok(rows[0].userId<rows[1].userId)
  assert.ok(!JSON.stringify(rows).includes('@'))
  await db.query("insert into demo_picks(user_id,cycle,innings,over_no,bucket,status,points) values($1,0,1,2,'0-5','scored',10),($1,0,1,3,'11+','void',0)",[c.user.id])
  assert.equal((await call(board)).data.leaderboard.length,2)
  const all=(await call(board+'?scope=all')).data.leaderboard
  assert.equal(all.length,3)
  assert.equal(all.find((r:any)=>r.userId===c.user.id).played,1)
  // History is capped at forty. Statistics must include older scored picks.
  await db.query(`insert into demo_picks(user_id,cycle,innings,over_no,bucket,status,points)
    select $1,100+i,1,1,'0-5',case when i=44 then 'void' else 'scored' end,
    case when i=42 then 3 when i=44 then 0 else 10 end from generate_series(1,45) i order by i`,[c.user.id])
  const profile=(await call(path+'/me',c.token)).data
  assert.equal(profile.predictions.length,40)
  assert.equal(typeof profile.predictions[0].id,'string')
  assert.equal(profile.predictions[0].cycle,145)
  assert.deepEqual(profile.stats,{played:45,exact:44,current:2,best:42,
    ranges:{'0-5':{played:45,exact:44,adjacent:1,points:443}},form:[10,10,3,10,10]})
  assert.equal((await call(path+'/me',a.token)).data.stats.played,1)
  // Equal points with different accuracy, a shared rank, then the next dense rank.
  const fans=await Promise.all([4,5,6,7,8].map(signup))
  for(const [i,values] of [[10],[10],[10,0],[3],[0]].entries()){
    await db.query(`insert into demo_picks(user_id,cycle,innings,over_no,bucket,status,points)
      select $1,$2,2,n,'0-5','scored',p from unnest($3::int[]) with ordinality as t(p,n)`,
      [fans[i].user.id,pick.cycle,values])
  }
  for(const scope of ['match','all']){
    const entries=(await call(board+'?scope='+scope)).data.leaderboard
    const rank=(i:number)=>entries.find((e:any)=>e.userId===fans[i].user.id).rank
    assert.deepEqual([0,1,2,3,4].map(rank),scope==='match'?[1,1,2,3,4]:[2,2,3,4,5])
  }
  const [probe,sameName,otherName]=fans
  await db.query("update users set name='Demo Fan' where id in ($1,$2)",[probe.user.id,sameName.user.id])
  await db.query("update users set email=gen_random_uuid()::text||'@example.test' where id in ($1,$2)",[probe.user.id,otherName.user.id])
  await db.query("insert into demo_chat(user_id,body) values ($1,'Keep')",[sameName.user.id])
  await db.query("insert into demo_chat(user_id,body) select $1,'Probe' from generate_series(1,50)",[probe.user.id])
  await archiveProbeActivity(db)
  await archiveProbeActivity(db)
  for(const scope of ['match','all']){
    const entries=(await call(board+'?scope='+scope)).data.leaderboard
    const ids=entries.map((e:any)=>e.userId)
    assert.ok(!ids.includes(probe.user.id)&&ids.includes(sameName.user.id)&&ids.includes(otherName.user.id))
  }
  assert.equal((await call(path+'/me',probe.token)).data.stats.played,1)
  assert.deepEqual((await call('matches/demo/chat')).data.messages.map((m:any)=>m.text),['Keep'])
  // Exercise actual settlement SQL without changing the live test match.
  await db.query('begin')
  try{
    await db.query("insert into demo_picks(user_id,cycle,innings,over_no,bucket) values($1,88,2,1,'0-5'),($1,88,2,2,'11+'),($1,89,1,1,'0-5')",[a.user.id])
    const history:Ball[]=[]
    for(const event of Array(10).fill('W'))history.push(next(history.at(-1),event))
    const winning={...next(history.at(-1),'Wd'),seq:99999,cycle:88}
    await persist(db,winning,history)
    const voids=(await db.query('select status,points,actual_runs,reason from demo_picks where cycle in (88,89) order by id')).rows
    assert.deepEqual(voids,[
      {status:'void',points:0,actual_runs:1,reason:'Incomplete over'},
      {status:'void',points:0,actual_runs:null,reason:'Over never started'},
      {status:'pending',points:null,actual_runs:null,reason:null}
    ])
  }finally{await db.query('rollback')}
})
