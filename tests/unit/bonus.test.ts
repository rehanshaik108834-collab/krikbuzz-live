import test from 'node:test'
import assert from 'node:assert/strict'
import webpush from 'web-push'
import type pg from 'pg'
import {next,type Ball} from '../../src/cricket/score.ts'
import {scorecard} from '../../src/cricket/card.ts'
import {notify,payload,subscription} from '../../src/server/wickets.ts'
import {persistScore,loadSaved} from '../../src/client/offline.ts'

test('offline history reconstructs both innings, tolerates unavailable or corrupt storage',()=>{
  const rows:Ball[]=[]
  for(const event of ['4','Wd',...Array(10).fill('W'),'Nb','1'])rows.push(next(rows.at(-1),event))
  let data=''
  const original=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
      setItem:(_:string,value:string)=>{data=value},getItem:()=>data}})
    assert.ok(persistScore(rows))
    const restored=loadSaved()!
    assert.deepEqual(scorecard(restored.current),scorecard(rows))
    assert.equal(restored.recent[0].seq,rows.length)
    for(const invalid of ['{','[]','null',JSON.stringify(rows.slice(2,6).concat(rows.slice(-1)))]){
      data=invalid
      assert.equal(loadSaved(),undefined)
    }
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get(){throw Error('unavailable')}})
    assert.equal(persistScore(rows),false)
    assert.equal(loadSaved(),undefined)
  }finally{
    if(original)Object.defineProperty(globalThis,'localStorage',original)
    else Reflect.deleteProperty(globalThis,'localStorage')
  }
})

test('only supported push origins and valid subscription shapes reach dispatch',()=>{
  const pair=webpush.generateVAPIDKeys()
  const sub={endpoint:'https://fcm.googleapis.com/fcm/send/example',keys:{auth:'a'.repeat(22),p256dh:pair.publicKey}}
  assert.deepEqual(subscription(sub),sub)
  for(const endpoint of ['http://fcm.googleapis.com/fcm/send/example','https://example.org/fcm/send/example','https://fcm.googleapis.com:9999/fcm/send/example'])
    assert.equal(subscription({...sub,endpoint}),null)
  assert.equal(subscription({}),null)
  const envelope=webpush.generateRequestDetails(sub,'test',{vapidDetails:{subject:'https://example.org',...webpush.generateVAPIDKeys()}})
  assert.equal(envelope.method,'POST')
  assert.equal(envelope.endpoint,sub.endpoint)
})

test('dispatch once per subscriber on wickets and remove expired registrations',async()=>{
  const calls:string[]=[],removed:string[]=[]
  const pool={query:async(_sql:string,args?:string[])=>{
    if(args)removed.push(args[0])
    return {rows:[{endpoint:'active'},{endpoint:'expired'}]}
  }} as unknown as pg.Pool
  const send=(async(sub:webpush.PushSubscription,body:string)=>{
    calls.push(sub.endpoint)
    assert.match(body,/Asha Rao/)
    if(sub.endpoint==='expired')throw {statusCode:410}
    return {statusCode:201,headers:{},body:''}
  }) as typeof webpush.sendNotification
  assert.equal(payload(next(undefined,'6')),null)
  await notify(pool,next(undefined,'4'),send)
  assert.deepEqual(calls,[])
  await notify(pool,next(undefined,'W'),send)
  assert.deepEqual(calls.sort(),['active','expired'])
  assert.deepEqual(removed,['expired'])
})
