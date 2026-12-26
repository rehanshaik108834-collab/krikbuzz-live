import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'

function worker(){
  const events:Record<string,(event:object)=>void>={}
  const actions:string[]=[]
  const cache={addAll:async()=>{actions.push('cached')},match:async()=>new Response('saved')}
  const scope={
    addEventListener:(type:string,handler:(event:object)=>void)=>{events[type]=handler},
    skipWaiting:async()=>{actions.push('activate')},
    location:{origin:'https://demo.test'}
  }
  const env={self:scope,version:'test',files:['/','/assets/a.js'],URL,AbortSignal,
    Request:class {constructor(path:string,init:RequestInit){requests.push([path,init.cache!])}},caches:{open:async()=>cache},fetch:async()=>new Response('latest')}
  const requests:string[][]=[]
  runInNewContext(readFileSync('src/client/worker.js','utf8'),env)
  function request(path:string){
    let response:Promise<Response>|undefined
    events.fetch({request:{method:'GET',url:scope.location.origin+path,mode:'navigate',headers:new Headers()},
      respondWith:(r:Promise<Response>)=>{response=r}})
    return response
  }
  function install(){
    let done:Promise<void>|undefined
    events.install({waitUntil:(p:Promise<void>)=>{done=p}})
    return done!
  }
  return {actions,env,request,cache,install,requests}
}

test('only a completed precache may replace the working app',async()=>{
  const w=worker()
  await w.install()
  assert.deepEqual(w.requests,[['/','reload'],['/assets/a.js','default']])
  assert.deepEqual(w.actions,['cached','activate'])
  const interrupted=worker()
  interrupted.cache.addAll=async()=>{throw Error('interrupted')}
  await assert.rejects(interrupted.install(),/interrupted/)
  assert.deepEqual(interrupted.actions,[])
})
test('online navigation bypasses stale HTML, failures retain offline access and APIs bypass cache',async()=>{
  const w=worker()
  assert.equal(await (await w.request('/'))?.text(),'latest')
  assert.equal(await (await w.request('/index.html'))?.text(),'latest')
  w.env.fetch=async()=>new Response('maintenance',{status:503})
  assert.equal(await (await w.request('/'))?.text(),'saved')
  w.env.fetch=async()=>{throw Error('offline')}
  assert.equal(await (await w.request('/?pwa'))?.text(),'saved')
  assert.equal(w.request('/api/matches'),undefined)
  assert.equal(w.request('/assets/unknown.js'),undefined)
})
