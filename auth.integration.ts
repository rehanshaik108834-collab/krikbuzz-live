import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {randomBytes} from 'node:crypto'
import pg from 'pg'

test('isolated PostgreSQL and HTTP authentication lifecycle',{timeout:45000},async t=>{
  const name='auth_test_'+randomBytes(10).toString('hex')
  const root=new pg.Client()
  await root.connect()
  await root.query('create database '+name)
  const env={...process.env,PGDATABASE:name,CF_BENCH_FREE:'no'}
  const db=new pg.Client({database:name})
  const server=spawn(process.execPath,['server.ts'],{env,stdio:['ignore','pipe','inherit']})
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
  const call=async(path:string,status:number,body?:unknown,token?:string)=>{
    const r=await fetch('http://127.0.0.1:8080/api/'+path,{
      method:path==='auth/me'?'GET':'POST',
      headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},
      body:typeof body==='string'?body:JSON.stringify(body)
    })
    assert.equal(r.status,status,path)
    if(status===429)assert.ok(Number(r.headers.get('retry-after'))>0)
    if(path.startsWith('auth'))assert.equal(r.headers.get('cache-control'),'no-store')
    if(status!==204)return r.json()
  }
  const fan={email:' Fan@Example.org ',name:'Test Fan',password:'test-pass-111',role:'admin'}
  const sim='matches/demo/simulate'
  for(const body of ['{',{}, {...fan,email:'invalid'}, {...fan,password:'short'}, {...fan,name:' '},
    {...fan,email:'first\u0000last@example.test'},{...fan,name:'\u200b'},
    {...fan,name:'Fan\u202e'},{...fan,password:'password\ud800'}]){
    await call('auth/signup',400,body)
  }
  await call('auth/signup',413,{...fan,name:'x'.repeat(5000)})
  const a=await call('auth/signup',200,fan)
  await call('matches/demo/predictions',400,'{',a.token)
  await call('matches/demo/wickets',400,'{',a.token)
  await call('matches/demo/predictions',413,{text:'x'.repeat(3000)},a.token)
  for(const [path,status] of [['demo/balls?since=-1',400],['missing/balls',404]] as const){
    const response=await fetch('http://127.0.0.1:8080/api/matches/'+path)
    assert.equal(response.status,status)
    assert.equal(typeof (await response.json()).error,'string')
  }
  assert.deepEqual(a.user,{id:a.user.id,email:'fan@example.org',name:fan.name,role:'fan'})
  assert.match(a.token,/^[\w-]{43}$/)
  await call('auth/signup',409,{...fan,email:a.user.email})
  const race=await Promise.all([1,2].map(()=>fetch('http://127.0.0.1:8080/api/auth/signup',{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...fan,email:'other@example.org'})})))
  assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
  const stored=(await db.query('select * from users')).rows
  assert.equal(stored.length,2)
  assert.ok(!stored[0].password_hash.equals(stored[1].password_hash))
  assert.equal((await db.query('select * from sessions where digest=$1',[a.token])).rowCount,0)
  await call('auth/login',401,{...fan,password:'not-right'})
  const b=await call('auth/login',200,fan)
  assert.deepEqual(b.user,a.user)
  assert.notEqual(b.token,a.token)
  await call(sim,401)
  await call(sim,401,undefined,'x'.repeat(43))
  await call(sim,403,{role:'admin'},a.token)
  await call('auth/logout',204,undefined,a.token)
  await call('auth/me',401,undefined,a.token)
  await call('auth/me',200,undefined,b.token)
  await db.query('update sessions set expires_at=now()')
  await call('auth/me',401,undefined,b.token)
  const email='admin@example.org'
  const password=execFileSync(process.execPath,['admin.ts',email],{env,encoding:'utf8'}).trim().split(' ').at(-1)
  const admin=await call('auth/login',200,{email,password})
  assert.equal(admin.user.role,'admin')
  const start=await call(sim,200,undefined,admin.token)
  assert.equal(start.running,true)
  assert.equal(start.matchId,'demo')
  await Promise.all(Array.from({length:5},()=>call(sim,200,undefined,admin.token)))
  await new Promise(resolve=>setTimeout(resolve,2800))
  const end=await call(sim,200,undefined,admin.token)
  assert.ok([1,2].includes(end.lastSeq-start.lastSeq))
  await db.query("update users set role='fan' where email=$1",[email])
  await call(sim,403,undefined,admin.token)
  for(let i=0;i<=10;i++)await call('auth/login',i===10?429:401,{...fan,email:'missing@example.org'})
})
