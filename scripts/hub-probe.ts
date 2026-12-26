import WebSocket from 'ws'
import {execFileSync} from 'node:child_process'
import {once} from 'node:events'
import assert from 'node:assert/strict'
import {setTimeout as wait} from 'node:timers/promises'
import type {Ball} from '../src/cricket/score.ts'

const origin=process.argv[2]
const chaos=process.argv.includes('--local-failure')
const all:WebSocket[]=[]
async function until(check:()=>boolean){
  for(let i=0;i<200;i++){
    if(check())return
    await wait(100)
  }
  throw Error('Timed out waiting for hub')
}
async function connect(after:number){
  const ws=new WebSocket(origin.replace(/^http/,'ws')+'/ws?matchId=demo&sync=1&since='+after,{handshakeTimeout:10000})
  all.push(ws)
  const balls:Ball[]=[],captions=new Map<number,string>(),events:string[]=[]
  let hub='',transport='',sync=-1
  ws.on('upgrade',r=>{
    hub=String(r.headers['x-krikbuzz-hub'])
    transport=String(r.headers['x-krikbuzz-transport'])
  })
  ws.on('message',raw=>{
    const msg=JSON.parse(raw.toString())
    if(msg.type==='ball'){
      assert.equal(msg.seq,after+balls.length+1)
      balls.push(msg)
    }
    if(msg.type==='commentary'&&msg.seq>after)captions.set(msg.seq,msg.line)
    if(msg.type==='chat'||msg.type==='leaderboard'||msg.type==='summary')events.push(raw.toString())
    if(msg.type==='sync'){
      assert.equal(msg.throughSeq,after+balls.length)
      sync=msg.throughSeq
    }
  })
  await once(ws,'open')
  ws.on('error',()=>{})
  await until(()=>sync>=0)
  assert.match(hub,/^[ab]$/)
  assert.equal(transport,'redis')
  return {ws,hub,balls,captions,events,sync}
}
async function other(after:number,id:string){
  for(let i=0;i<8;i++){
    const c=await connect(after)
    if(c.hub!==id)return c
    c.ws.close()
    // Allow the proxy health check to observe a recently restarted peer.
    if(i<7)await wait(800)
  }
  throw Error('Both hubs not reachable')
}
async function get(path:string){
  const r=await fetch(origin+'/api/matches'+path,{signal:AbortSignal.timeout(12000)})
  assert.equal(r.status,200)
  return r.json()
}
function docker(...args:string[]){
  assert.equal(origin,'https://localhost:18444')
  return execFileSync('docker',args,{encoding:'utf8'}).trim()
}
try{
  const [match]=await get('')
  const start=match.lastSeq
  const a=await connect(start),b=await other(start,a.hub)
  console.log('Subscribed',a.hub,b.hub,start)
  await until(()=>a.balls.length>=3&&b.balls.length>=3&&a.captions.has(start+1)&&b.captions.has(start+1))
  assert.deepEqual(a.balls.slice(0,3),b.balls.slice(0,3))
  assert.equal(a.captions.get(start+1),b.captions.get(start+1))
  if(process.argv.includes('--events')){
    // Observe activity from the normal contract probe and the next innings end.
    const expected=['chat','leaderboard','summary']
    const deadline=Date.now()+220000
    for(const type of expected){
      let common:string|undefined
      while(Date.now()<deadline){
        common=a.events.find(e=>JSON.parse(e).type===type&&b.events.includes(e))
        if(common)break
        await wait(250)
      }
      assert.ok(common,'Missing shared '+type)
      for(const client of [a,b])assert.equal(client.events.filter(e=>e===common).length,1)
      console.log(type,'identical on both hubs')
    }
  }
  if(chaos){
    const baseline=b.balls.length
    try{
      docker('stop','kb-g1-redis-1')
      const during=b.balls.length
      const settles=(ball:Ball)=>ball.ended||ball.legal&&ball.legalBalls%6===0
      const boundary=()=>b.balls.slice(during).find(settles)
      const received=(client:typeof a)=>client.events.filter(raw=>{
        const event=JSON.parse(raw)
        return event.type==='leaderboard'&&event.settledSeq===boundary()?.seq
      }).length
      for(let i=0;i<400&&(!boundary()||!received(a)||!received(b)||a.balls.length<during+3||b.balls.length<during+3);i++)await wait(100)
      assert.ok(boundary())
      assert.deepEqual([received(a),received(b)],[1,1])
      const end=Math.max(during+3,b.balls.indexOf(boundary()!)+1)
      assert.ok(a.balls.length>=end&&b.balls.length>=end)
      assert.deepEqual(a.balls.slice(baseline,end),b.balls.slice(baseline,end))
      console.log('Redis outage: both hubs recovered deliveries and one ranking update at',boundary()!.seq)
    }finally{docker('start','kb-g1-redis-1')}
    await wait(4500)
    assert.equal(docker('exec','kb-g1-redis-1','redis-cli','--raw','pubsub','numsub','demo:events').split(/\s+/).at(-1),'2')
    try{
      docker('stop','kb-g1-hub-'+a.hub+'-1')
      await until(()=>a.ws.readyState===WebSocket.CLOSED)
      await wait(3500)
      const survivor=await other(start+a.balls.length,a.hub)
      assert.equal(survivor.hub,b.hub)
      await until(()=>survivor.balls.length>=2)
      console.log('Failover to',survivor.hub)
    }finally{docker('start','kb-g1-hub-'+a.hub+'-1')}
    await wait(5000)
  }
  a.ws.close()
  await until(()=>a.ws.readyState===WebSocket.CLOSED)
  const cursor=start+a.balls.length
  await until(()=>b.balls.length>=a.balls.length+3)
  const c=await other(cursor,a.hub)
  assert.ok(c.sync>=cursor+3)
  await until(()=>c.balls.at(-1)!.seq>c.sync&&b.balls.at(-1)!.seq>c.sync)
  const end=c.sync+1
  const {balls}=await get('/demo/balls?since='+start)
  const expected=balls.slice(0,end-start)
  assert.deepEqual([...a.balls,...c.balls].slice(0,end-start),expected)
  assert.deepEqual(b.balls.slice(0,end-start),expected)
  console.log({from:a.hub,to:c.hub,cursor,replayed:c.sync-cursor,end,commonUpdates:b.events.filter(e=>a.events.includes(e)).length})
}finally{for(const ws of all)ws.close()}
