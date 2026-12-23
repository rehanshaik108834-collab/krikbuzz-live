import {fanout} from './fanout.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {WebSocket} from 'ws'

function setup(offset=0){
  const tasks:{run:()=>void,ms:number}[]=[]
  const live=fanout((run,ms)=>tasks.push({run,ms}),offset)
  function connect(ip:string){
    const sent:string[]=[]
    const peer={sent,pings:0,ping(tag:string){this.pings++;this.tag=tag},tag:"",readyState:WebSocket.OPEN,bufferedAmount:0,
      send:(message:unknown)=>{sent.push(String(message))},terminate(){sent.push('closed')}}
    live.add(peer,ip)
    return peer
  }
  return {tasks,live,connect}
}
test('50 shared clients are spread over 196ms without delaying another address',()=>{
  const {tasks,live,connect}=setup()
  const peers=Array.from({length:50},()=>connect('shared'))
  const other=connect('other')
  live.broadcast('ball',true)
  live.broadcast('board')
  live.broadcast('caption')
  assert.equal(tasks.length,49+2)
  assert.equal(Math.max(...tasks.map(t=>t.ms)),196)
  assert.deepEqual(other.sent,['ball','board','caption'])
  assert.equal(peers[2].sent.length,0)
  while(tasks.length)tasks.shift()!.run()
  for(const peer of peers){assert.deepEqual(peer.sent,other.sent);assert.equal(peer.pings,8)}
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
test('two balanced hubs schedule 50 distinct slots within 100ms',()=>{
  const slots=[0,2].flatMap(offset=>{
    const {tasks,live,connect}=setup(offset)
    const peers=Array.from({length:25},()=>connect('shared'))
    live.broadcast('ball',true)
    return [...peers.filter(p=>p.sent.length).map(()=>0),...tasks.slice(peers.filter(p=>p.sent.length).length).map(t=>t.ms)]
  })
  assert.deepEqual(slots.sort((a,b)=>a-b),Array.from({length:50},(_,i)=>i*2))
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
  assert.equal(elapsed,610)
  assert.equal(peer.pings,8)
  assert.deepEqual(peer.sent,['ball'])
})
