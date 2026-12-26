import assert from 'node:assert/strict'
import test from 'node:test'
import {cleanMessage,verdict} from '../../src/ai/moderate.ts'
import {config} from '../../src/ai/workers.ts'

test('trim, normalize and bound chat without splitting emoji',()=>{
  assert.equal(cleanMessage('  Ｆour! 🏏  '),'Four! 🏏')
  assert.equal(cleanMessage('🏏'.repeat(280))?.length,560)
  for(const input of [null,{},0,[], '  ','\u200d','\u202eabc','a\nb','🏏'.repeat(281)])
    assert.equal(cleanMessage(input),null)
})
test('only explicit approvals pass and the local veto can only block',()=>{
  assert.equal(verdict('What a killer shot!','ALLOW'),200)
  assert.equal(verdict('you are an id10t','ALLOW'),422)
  assert.equal(verdict('harassment','BLOCK'),422)
  for(const label of ['','allow','ALLOW.','ALLOW BLOCK'])assert.equal(verdict('Hi',label),503)
})
test('commentary consent and chat consent stay independent',()=>{
  const env={CLOUDFLARE_ACCOUNT_ID:'a'.repeat(32),CLOUDFLARE_API_TOKEN:'fake',CF_BENCH_FREE:'yes'}
  assert.throws(()=>config(env,'chat'))
  assert.equal(config({...env,WORKERS_FREE_CHAT:'yes'},'chat').token,'fake')
})
import {mergeChat} from '../../src/client/chatHistory.ts'
test('overlapping HTTP, history and socket updates show the newest 50 once',()=>{
  const rows=Array.from({length:53},(_,i)=>({id:String(i+1),name:'Fan',text:'Hi',sentAt:'',userId:'test'}))
  const seen=mergeChat(rows.slice(-3),rows.slice(0,52))
  assert.deepEqual(mergeChat(seen,[rows[52]]),rows.slice(3).reverse())
})
test('guest and fan renders escape messages and limit composing to fans',async()=>{
  const {createServer}=await import('vite')
  const {createElement}=await import('react')
  const {renderToStaticMarkup}=await import('react-dom/server')
  const v=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false},appType:'custom'})
  try{
    const {FanChat}=await v.ssrLoadModule('/src/client/FanChat.tsx')
    for(const session of [null,{user:{id:'demo'}}]){
      const messages=[{id:'1',name:'Fan',userId:'demo',sentAt:new Date().toISOString(),text:'<em>Test</em>'}]
      const html=renderToStaticMarkup(createElement(FanChat,{session,live:true,messages}))
      assert.ok(html.includes('&lt;em&gt;'))
      assert.equal(html.includes('Join the conversation'),!!session)
    }
  }finally{await v.close()}
})

import {moderate} from '../../src/ai/moderate.ts'
test('local veto covers direct insults even during a provider outage',async()=>{
  for(const text of ['You are a worthless idiot.',"You’re a total loser",'you are an id10t']){
    assert.equal(await moderate(text,async()=>{throw Error('unexpected debit')},async()=>{}),422)
  }
  assert.equal(verdict('That shot was a complete disaster','ALLOW'),200)
})
test('one paid-from-quota retry for transient or malformed decisions, never bypass approval',async()=>{
  for(const failure of ['Workers AI HTTP 503','fetch failed','Invalid Workers AI response','ambiguous','Workers AI HTTP 429','Workers AI HTTP 403']){
    let calls=0
    const settled:string[]=[]
    const status=await moderate('Nice shot',async()=>String(calls+1),async day=>{settled.push(day)},async()=>{
      if(!calls++&&failure!=='ambiguous')throw Error(failure)
      return {text:calls===1?'ALLOW.':'ALLOW',cost:.3,ms:5}
    })
    const restricted=failure.includes('HTTP 4')
    assert.equal(status,restricted?503:200)
    assert.equal(calls,restricted?1:2)
    assert.deepEqual(settled,restricted?[]:failure==='ambiguous'?['1','2']:['2'])
  }
  let calls=0
  assert.equal(await moderate('Hi',async()=>calls?null:'today',async()=>{},async()=>{
    calls++
    throw Error('fetch failed')
  }),503)
  assert.equal(calls,1)
})
