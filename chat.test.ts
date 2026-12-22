import assert from 'node:assert/strict'
import test from 'node:test'
import {cleanMessage,verdict} from './moderate.ts'
import {config} from './workers.ts'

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
import {mergeChat} from './chatHistory.ts'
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
    const {FanChat}=await v.ssrLoadModule('/FanChat.tsx')
    for(const session of [null,{user:{id:'demo'}}]){
      const messages=[{id:'1',name:'Fan',userId:'demo',sentAt:new Date().toISOString(),text:'<em>Test</em>'}]
      const html=renderToStaticMarkup(createElement(FanChat,{session,live:true,messages}))
      assert.ok(html.includes('&lt;em&gt;'))
      assert.equal(html.includes('Join the conversation'),!!session)
    }
  }finally{await v.close()}
})
