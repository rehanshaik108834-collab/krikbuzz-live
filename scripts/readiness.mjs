import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'

const site=new URL(process.argv[2])
assert.equal(site.protocol,'https:')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
const tracked=git('ls-files').split(/\r?\n/)
for(const path of ['README.md','ARCHITECTURE.md','.env.example','SUBMISSION.txt']){
  assert.ok(tracked.includes(path),path)
  assert.ok(readFileSync(path,'utf8').trim(),path)
}
assert.ok(!tracked.some(path=>/(^|\/)\.env($|\.(?!example$))/.test(path)),'Tracked environment file')
const draft=readFileSync('SUBMISSION.txt','utf8').trimEnd()
assert.equal(draft.split(/\r?\n/).filter(s=>s.trim()).length,3)
assert.equal(draft.split(/\r?\n/).length,3)
assert.ok(draft.length<=600)
const date=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',dateStyle:'short'})
const dates=[...new Set(git('log','--format=%at').split(/\s+/).map(t=>date.format(Number(t)*1000)))]
console.log({characters:draft.length,authorDatesIST:dates,configuredRemotes:git('remote').split('\n').filter(Boolean),clean:!git('status','--porcelain')})
if(dates.length<5)console.warn('Pending five distinct author dates. Preserve genuine history.')
async function get(path){
  const r=await fetch(new URL(path,site.origin),{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)})
  assert.equal(r.status,200,path)
  return r
}
const json=async path=>(await get(path)).json()
assert.deepEqual(await json('/api/health'),{status:'ok'})
const head=async()=>(await json('/api/matches')).find(m=>m.id==='demo').lastSeq
const start=await head()
const home=await get('/')
for(const [key,value] of Object.entries({
  'x-content-type-options':'nosniff','x-frame-options':'DENY','cross-origin-opener-policy':'same-origin',
  'cross-origin-resource-policy':'same-origin','referrer-policy':'same-origin'
}))assert.equal(home.headers.get(key),value,key)
assert.match(home.headers.get('strict-transport-security')??'',/max-age=[1-9]\d*/)
for(const policy of ["frame-ancestors 'none'","base-uri 'none'","object-src 'none'","form-action 'self'"]){
  assert.ok(home.headers.get('content-security-policy')?.includes(policy),policy)
}
for(const response of [home,await get('/sw.js'),await get('/api/health')]){
  assert.match(response.headers.get('cache-control')??'',/no-store/)
  assert.equal(response.headers.get('x-powered-by'),null)
}
const html=await home.text()
const assets=[...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(m=>m[1])
assert.ok(assets.some(path=>path.endsWith('.js'))&&assets.some(path=>path.endsWith('.css')))
const manifest=await json('/app.webmanifest')
assert.equal(manifest.display,'standalone')
assert.equal(manifest.start_url,'/')
const worker=await (await get('/sw.js')).text()
for(const path of new Set([...assets,...manifest.icons.map(icon=>icon.src)])){
  assert.ok(worker.includes(path),'Missing from offline shell '+path)
  const r=await get(path)
  if(path.startsWith('/assets/'))assert.match(r.headers.get('cache-control')??'',/immutable/)
  assert.match(r.headers.get('content-type')??'',path.endsWith('.png')?/image\/png/:path.endsWith('.css')?/text\/css/:/javascript/)
  assert.ok((await r.arrayBuffer()).byteLength)
}
const push=await json('/api/matches/demo/wickets')
assert.deepEqual(Object.keys(push),['publicKey'])
assert.equal(push.publicKey.length,87)
await delay(3200)
const end=await head()
assert.ok(end>start,'Demo has stalled')
const {balls}=await json('/api/matches/demo/balls?since='+start)
assert.ok(balls.length>=end-start)
balls.forEach((b,i)=>assert.equal(b.seq,start+i+1))
console.log({site:site.origin,assets,start,end,manifest:manifest.name,pushConfig:'public key only'})
if(process.argv.includes('--submission')){
  const origin=git('remote','get-url','origin').replace(/\.git$/,'')
  const repo=/^https:\/\/github\.com\/([\w.-]+\/[\w.-]+)$/.exec(origin)
  assert.ok(repo,'Expected a public GitHub HTTPS origin')
  const response=await fetch('https://api.github.com/repos/'+repo[1]+'/commits/HEAD',{
    redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)
  })
  assert.equal(response.status,200,'Could not verify the default branch anonymously')
  const publicHead=(await response.json()).sha
  const localHead=git('rev-parse','HEAD')
  console.log({publicHead,localHead})
  const pending=[]
  if(publicHead!==localHead)pending.push('Public default branch differs from local HEAD')
  if(git('status','--porcelain'))pending.push('Uncommitted changes')
  if(dates.length<5)pending.push('Fewer than five distinct IST author dates')
  if(pending.length){
    for(const reason of pending)console.error('Pending — '+reason)
    process.exitCode=1
  }
}
console.log('Review device results and personal declarations separately. No form was submitted.')
