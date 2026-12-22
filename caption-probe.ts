import assert from 'node:assert/strict'
import {choices} from './commentary.ts'
import type {Ball} from './score.ts'
const origin=process.argv[2]??'http://127.0.0.1:8080'
const [match]=await (await fetch(origin+'/api/matches')).json()
const socket=new WebSocket(origin.replace(/^http/,'ws')+'/ws?matchId=demo&since='+match.lastSeq)
const timer=setTimeout(()=>{throw Error('No matching commentary')},20000)
const balls=new Map<number,Ball>()
let count=0
socket.onmessage=e=>{
  const data=JSON.parse(e.data)
  if(data.type==='ball')balls.set(data.seq,data)
  if(data.type!=='commentary'||data.seq<=match.lastSeq)return
  const b=balls.get(data.seq)
  assert.ok(b&&choices(b).includes(data.line))
  console.log(data.seq,data.source,data.line)
  balls.delete(data.seq)
  if(++count===3){clearTimeout(timer);socket.close()}
}
