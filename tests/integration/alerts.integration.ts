import test from 'node:test'
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {once} from 'node:events'
import express from 'express'
import pg from 'pg'
import webpush from 'web-push'
import {alerts,notify} from '../../src/server/wickets.ts'
import {next} from '../../src/cricket/score.ts'
import {migrate,createUser,issue} from '../../src/server/accounts.ts'

test('wicket subscriptions are private, idempotent, revocable and expire without contacting a push provider',async t=>{
  const name='alerts_test_'+randomBytes(8).toString('hex')
  const root=new pg.Client()
  await root.connect()
  await root.query('create database '+name)
  const pool=new pg.Pool({database:name})
  const app=express()
  const server=app.listen(0,'127.0.0.1')
  t.after(async()=>{
    server.close()
    await pool.end()
    await root.query('drop database '+name)
    await root.end()
  })
  await once(server,'listening')
  const address=server.address()
  assert.ok(address&&typeof address==='object')
  const url='http://127.0.0.1:'+address.port+'/wickets'
  await migrate(pool)
  const user=await createUser(pool,{email:'test@example.test',name:'Fan',password:'test-only'})
  const {token}=await issue(pool,user)
  app.use('/wickets',await alerts(pool))
  const config=await (await fetch(url)).json()
  assert.deepEqual(Object.keys(config),['publicKey'])
  assert.equal(config.publicKey.length,87)
  const sub={endpoint:'https://fcm.googleapis.com/fcm/send/synthetic',keys:{
    auth:randomBytes(16).toString('base64url'),p256dh:webpush.generateVAPIDKeys().publicKey}}
  const call=(method='POST',body:object=sub,auth=true)=>fetch(url,{method,body:JSON.stringify(body),
    headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+token}:{})}})
  assert.equal((await call('POST',sub,false)).status,401)
  assert.equal((await call('POST',{})).status,400)
  const first=await call()
  assert.equal(first.status,200)
  const ttl=Date.parse((await first.json()).expires)-Date.now()
  assert.ok(ttl>590000&&ttl<=600000)
  await call()
  const count=async()=>(await pool.query('select count(*)::int as n from wicket_alerts')).rows[0].n
  assert.equal(await count(),1)
  assert.equal((await call('DELETE',sub,false)).status,204)
  assert.equal(await count(),0)
  await call()
  await pool.query("update wicket_alerts set expires=now()-interval '1 second'")
  let sent=false
  await notify(pool,next(undefined,'W'),async()=>{sent=true;throw Error()})
  assert.equal(sent,false)
  assert.equal(await count(),0)
})
