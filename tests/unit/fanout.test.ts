import {fanout} from '../../src/server/fanout.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {WebSocket} from 'ws'

function setup(offset=0,now=()=>performance.now()){
  const tasks:{run:()=>void,ms:number}[]=[]
  const live=fanout((run,ms)=>tasks.push({run,ms}),offset,now)
  function connect(ip:string){
    const sent:string[]=[]
    const peer={sent,pings:0,ping(tag:string){this.pings++;this.tag=tag},tag:"",readyState:WebSocket.OPEN,bufferedAmount:0,
      send:(message:unknown,done?:unknown)=>{sent.push(String(message));if(typeof done==='function')done()},terminate(){sent.push('closed')}}
    live.add(peer,ip)
    return peer
  }
  return {tasks,live,connect}
}
test('50 shared clients are spread over at most 310ms without delaying another address',()=>{
  const {tasks,live,connect}=setup()
  const peers=Array.from({length:50},()=>connect('shared'))
  const other=connect('other')
  live.broadcast('ball',true)
  live.broadcast('board')
  live.broadcast('caption')
  assert.equal(tasks.length,49+2)
  assert.equal(Math.max(...tasks.map(t=>t.ms)),310)
  assert.deepEqual(other.sent,['ball','board','caption'])
  assert.equal(peers[2].sent.length,0)
  while(tasks.length)tasks.shift()!.run()
  for(const peer of peers){assert.deepEqual(peer.sent,other.sent);assert.equal(peer.pings,6)}
})
test('rejoining peers avoid scheduled duplicates and slow peers are disconnected',()=>{
  const {tasks,live,connect}=setup()
  const slow=connect('shared')
  slow.bufferedAmount=1048577
  connect('shared')
  const old=connect('shared')
  live.broadcast('ball',true)
  live.remove(old)
  const fresh=connect('shared')
  while(tasks.length)tasks.shift()!.run()
  assert.deepEqual(slow.sent,['closed'])
  assert.equal(old.pings,0)
  assert.deepEqual(old.sent,[])
  assert.deepEqual(fresh.sent,[])
})
test('matching pong cancels follow-ups and stale pongs cannot silence a later probe',()=>{
  const {tasks,live,connect}=setup()
  const peer=connect('shared')
  live.broadcast('first',true)
  tasks.shift()!.run()
  const old=peer.tag
  live.acknowledge(peer,old)
  while(tasks.length)tasks.shift()!.run()
  assert.equal(peer.pings,1)
  live.broadcast('second',true)
  live.acknowledge(peer,old)
  tasks.shift()!.run()
  assert.notEqual(peer.tag,old)
  assert.equal(peer.pings,2)
  live.remove(peer)
  while(tasks.length)tasks.shift()!.run()
  assert.equal(peer.pings,2)
})
test('two balanced hubs schedule 50 distinct slots within 250ms',()=>{
  const slots=[0,5].flatMap(offset=>{
    const {tasks,live,connect}=setup(offset)
    const peers=Array.from({length:25},()=>connect('shared'))
    live.broadcast('ball',true)
    return [...peers.filter(p=>p.sent.length).map(()=>0),...tasks.slice(peers.filter(p=>p.sent.length).length).map(t=>t.ms)]
  })
  assert.deepEqual(slots.sort((a,b)=>a-b),Array.from({length:50},(_,i)=>i*5))
})
test('unconfirmed writes keep probing into the latency tail with a fixed deadline',()=>{
  const {tasks,live,connect}=setup()
  const peer=connect('one')
  live.broadcast('ball',true)
  let elapsed=0
  while(tasks.length){
    const task=tasks.shift()!
    elapsed+=task.ms
    task.run()
  }
  assert.equal(elapsed,810)
  assert.equal(peer.pings,6)
  assert.deepEqual(peer.sent,['ball'])
})

test('release silent sockets while retaining clients with delayed pongs',()=>{
  let time=0
  const {tasks,live,connect}=setup(0,()=>time)
  const silent=connect('a'),delayed=connect('b')
  for(let i=0;i<7;i++){
    time=i*2500
    live.broadcast('ball',true)
    while(tasks.length)tasks.shift()!.run()
    live.acknowledge(delayed,delayed.tag)
  }
  assert.equal(silent.sent.at(-1),'closed')
  assert.deepEqual(delayed.sent,Array(7).fill('ball'))
})

test('a burst of recovered rows cannot exhaust the pong deadline',()=>{
  const {live,connect}=setup(0,()=>0)
  const peer=connect('a')
  for(let i=0;i<50;i++)live.broadcast('ball',true)
  assert.deepEqual(peer.sent,Array(50).fill('ball'))
})

test('a caption burst shares the earliest slot with a subsequent ball and never starts probes alone',()=>{
  const {tasks,live,connect}=setup()
  connect('same')
  const next=connect('same')
  live.broadcast('caption')
  assert.deepEqual(next.sent,[])
  assert.equal(tasks.length,1)
  tasks.shift()!.run()
  assert.equal(tasks.length,0)
  live.broadcast('chat')
  const slot=tasks[0]
  live.broadcast('ball',true)
  live.broadcast('ranking')
  assert.equal(tasks[0],slot)
  assert.equal(slot.ms,10)
  while(tasks.length)tasks.shift()!.run()
  assert.deepEqual(next.sent,['caption','chat','ball','ranking'])
  assert.equal(next.pings,6)
})
test('ordinary round trips complete before a follow-up ping',()=>{
  const {tasks,live,connect}=setup()
  const peer=connect('one')
  live.broadcast('ball',true)
  tasks.shift()!.run()
  assert.ok(tasks[0].ms>=80)
  live.acknowledge(peer,peer.tag)
  tasks.shift()!.run()
  assert.equal(peer.pings,1)
})
test('two timely acknowledgements shorten the 50-client schedule to 147ms, with a slow-peer fallback',()=>{
  const slots=[0,5].flatMap(offset=>{
    let now=0
    const {tasks,live,connect}=setup(offset,()=>now)
    const peers=Array.from({length:25},()=>connect('shared'))
    function send(ackMs:number,skip=false){
      live.broadcast('ball',true)
      const slots=tasks.slice(offset?0:1).map(t=>t.ms)
      if(!offset)slots.unshift(0)
      while(tasks.length)tasks.shift()!.run()
      now+=ackMs
      for(const [i,p] of peers.entries())if(i||!skip)live.acknowledge(p,p.tag)
      now+=2500
      return slots
    }
    const wide=Array.from({length:25},(_,i)=>10*i+offset)
    assert.deepEqual(send(65),wide)
    assert.deepEqual(send(65),wide)
    const fast=send(151)
    assert.deepEqual(send(40),wide)
    assert.deepEqual(send(40),wide)
    assert.deepEqual(send(60,true),fast)
    assert.deepEqual(send(40),wide)
    const added=connect('shared')
    assert.equal(send(40).at(-1),250+offset)
    live.remove(added)
    return fast
  })
  assert.deepEqual(slots.sort((a,b)=>a-b),Array.from({length:50},(_,i)=>3*i))
})

test('slow peers only affect their own address and stale pongs cannot unlock faster pacing',()=>{
  const {tasks,live,connect}=setup(5,()=>0)
  const a=connect('a'),b=connect('a'),c=connect('b'),d=connect('b')
  for(let n=0;n<2;n++){
    live.broadcast('ball',true)
    while(tasks.length)tasks.shift()!.run()
    for(const p of [a,b,c,d])live.acknowledge(p,p===d?'stale':p.tag)
  }
  live.broadcast('ball',true)
  assert.deepEqual(tasks.map(t=>t.ms),[3,9,5,15])
  live.broadcast('caption')
  while(tasks.length)tasks.shift()!.run()
  for(const p of [a,b,c,d])assert.deepEqual(p.sent,['ball','ball','ball','caption'])
})
test('the last recovery ping respects the original deadline, acknowledgements and backpressure',()=>{
  for(const condition of ['unconfirmed','confirmed','buffered','expired','removed']){
    let time=0
    const {tasks,live,connect}=setup(0,()=>time)
    const peer=connect('a')
    live.broadcast('ball',true)
    while(peer.pings<5){
      const task=tasks.shift()!
      time+=task.ms
      task.run()
    }
    assert.equal(time,570)
    if(condition==='confirmed')live.acknowledge(peer,peer.tag)
    if(condition==='buffered')peer.bufferedAmount=1
    if(condition==='removed')live.remove(peer)
    if(condition==='expired')time+=200
    const last=tasks.shift()!
    time+=last.ms
    last.run()
    assert.equal(peer.pings,condition==='unconfirmed'?6:5)
    assert.deepEqual(peer.sent,['ball'])
    assert.equal(tasks.length,0)
  }
})

test('a waiting caption cannot hold a healthy ball past its faster slot',()=>{
  let time=0
  const {live,connect,tasks}=setup(5,()=>time)
  const peers=Array.from({length:25},()=>connect('shared'))
  const last=peers[24]
  for(let i=0;i<2;i++){
    live.broadcast('warm',true)
    while(tasks.length)tasks.shift()!.run()
    for(const peer of peers)live.acknowledge(peer,peer.tag)
    time+=2500
  }
  live.broadcast('caption')
  const stale=tasks.at(-1)!
  assert.equal(stale.ms,245)
  time+=10
  let completed=0
  live.broadcast('ball',true,()=>{completed++})
  live.broadcast('board')
  const faster=tasks.find(t=>t.ms===147)
  assert.ok(faster,'queue must advance to the 147 ms ball slot')
  time+=147
  faster.run()
  assert.deepEqual(last.sent,['warm','warm','caption','ball','board'])
  assert.equal(completed,1)
  live.broadcast('later')
  stale.run()
  assert.equal(last.sent.at(-1),'board')
  while(tasks.length)tasks.shift()!.run()
  assert.deepEqual(last.sent,['warm','warm','caption','ball','board','later'])
  assert.equal(completed,25)
})

test('a peer promoted to the first slot flushes its backlog once even after a disconnect',()=>{
  const {live,connect,tasks}=setup()
  const first=connect('shared')
  const next=connect('shared')
  live.broadcast('chat')
  const old=tasks[0]
  live.remove(first)
  live.broadcast('ball',true)
  assert.deepEqual(next.sent,['chat','ball'])
  old.run()
  assert.deepEqual(next.sent,['chat','ball'])
})

test('a ball keeps a nearly due caption slot instead of waiting a full schedule',()=>{
  let time=0
  const {live,connect,tasks}=setup(5,()=>time)
  connect('shared')
  const peer=connect('shared')
  live.broadcast('caption')
  time=5
  tasks.shift()!.run()
  time=14
  live.broadcast('ball',true)
  assert.deepEqual(tasks.map(t=>t.ms),[15,5])
  time=15
  tasks[0].run()
  assert.deepEqual(peer.sent,['caption','ball'])
})
