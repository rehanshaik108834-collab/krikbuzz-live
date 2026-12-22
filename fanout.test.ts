import {fanout} from './fanout.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {WebSocket} from 'ws'

function setup(){
  const tasks:{run:()=>void,ms:number}[]=[]
  const live=fanout((run,ms)=>tasks.push({run,ms}))
  function connect(ip:string){
    const sent:string[]=[]
    const peer={sent,pongs:0,pong(){this.pongs++},readyState:WebSocket.OPEN,bufferedAmount:0,
      send:(message:unknown)=>{sent.push(String(message))},terminate(){sent.push('closed')}}
    live.add(peer,ip)
    return peer
  }
  return {tasks,live,connect}
}
test('50 shared clients are spread over 96ms without delaying another address',()=>{
  const {tasks,live,connect}=setup()
  const peers=Array.from({length:50},()=>connect('shared'))
  const other=connect('other')
  live.broadcast('ball',true)
  live.broadcast('board')
  live.broadcast('caption')
  assert.equal(tasks.length,48+3*3)
  assert.equal(Math.max(...tasks.map(t=>t.ms)),96)
  assert.deepEqual(other.sent,['ball','board','caption'])
  assert.equal(peers[2].sent.length,0)
  while(tasks.length)tasks.shift()!.run()
  for(const peer of peers){assert.deepEqual(peer.sent,other.sent);assert.equal(peer.pongs,3)}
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
  assert.equal(old.pongs,0)
  assert.deepEqual(old.sent,[])
  assert.deepEqual(fresh.sent,[])
})
