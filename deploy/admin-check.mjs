// Stream to the deployed web container over verified SSH. Do not export credentials.
import pg from 'pg'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {existsSync} from 'node:fs'
// Executed via stdin from the deployed /app, including pre-reorganization images.
const {createUser}=await import(existsSync('src/server/accounts.ts')?'./src/server/accounts.ts':'./accounts.ts')

const origin=process.argv[2]
assert.equal(origin,process.env.VAPID_SUBJECT)
assert.equal(new URL(origin).protocol,'https:')
const db=new pg.Pool()
const email=randomUUID()+'@example.test'
const password=randomUUID()
let id
try{
  const admin=await createUser(db,{email,password,name:'Temporary readiness check'},'admin')
  assert.ok(admin)
  id=admin.id
  const post=(path,token)=>fetch(origin+'/api/'+path,{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
    body:JSON.stringify(token?{}:{email,password})})
  const login=await post('auth/login')
  assert.equal(login.status,200)
  const {token,user}=await login.json()
  assert.equal(user.id,id)
  assert.equal(user.role,'admin')
  const path='matches/demo/simulate'
  const start=await post(path,token)
  assert.equal(start.status,200)
  assert.equal((await start.json()).running,true)
  assert.equal((await post('auth/logout',token)).status,204)
  assert.equal((await post(path,token)).status,401)
  console.log('Admin login, simulation and revocation passed')
  const audit=await db.query(`with recent as (
    select seq,ball from demo_balls order by seq desc limit 2048 offset 10
  ) select count(*) as deliveries, max(seq)-min(seq)+1-count(*) as gaps,
    count(distinct ball->>'cycle') as cycles, count(*)-count(c.seq) as missing_captions,
    count(*) filter(where c.source='granite-generated') as generated,
    pg_size_pretty(pg_database_size(current_database())) as database_size
    from recent left join demo_captions c using(seq)`)
  console.log(audit.rows[0])
  for(const table of ['caption_budget','ask_budget','chat_budget','summary_budget']){
    const {rows}=await db.query("select round(used,2) as used from "+table+" where day=(now() at time zone 'UTC')::date")
    console.log(table,rows[0]?.used??0)
  }
}finally{
  try{
    if(id){
      const result=await db.query("delete from users where id=$1 and email=$2 and role='admin'",[id,email])
      assert.equal(result.rowCount,1)
      console.log('Temporary administrator removed')
    }
  }finally{await db.end()}
}
