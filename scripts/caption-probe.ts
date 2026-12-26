import assert from 'node:assert/strict'
import {choices} from '../src/ai/commentary.ts'
import {player} from '../src/cricket/teams.ts'
import type {Ball} from '../src/cricket/score.ts'
import type {Caption} from '../src/ai/hosted.ts'
const origin=process.argv[2]??'http://127.0.0.1:8080'
const count=Number(process.argv[3]??3)
assert.ok(Number.isInteger(count)&&count>0&&count<=80)
const [{lastSeq}]=await (await fetch(origin+'/api/matches')).json()
const url=origin.replace(/^http/,'ws')+'/ws?matchId=demo&since='+lastSeq
const timer=setTimeout(()=>{throw Error('Missing commentary')},count*3000+30000)
const seen=new Map<number,number>()
const lines=new Map<number,Caption>()
const delays:number[]=[]
let generated=0
function check(b:Ball,c:Caption){
  if(c.source==='local')return assert.ok(choices(b).includes(c.line))
  assert.equal(c.source,'granite-generated')
  const bat=player(b.innings,b.batter).name
  const bow=player(3-b.innings,b.bowler).name
  const line=c.line
  assert.doesNotMatch(line,/[0-9\r\n]/)
  assert.equal(line.includes('No-ball!'),!!b.noBall&&b.added>1)
  if(b.dismissal){
    assert.ok(line.includes(bat)&&line.toLowerCase().includes(b.dismissal.toLowerCase()))
  }else if(b.bye||b.legBye||b.wide>1||b.bat){
    const amount=b.bye||b.legBye||b.wide||b.bat
    assert.ok(line.includes(['','single','two','three','four','five','six'][amount])||amount===1&&line.includes('one run'))
    if(b.bat)assert.ok(line.includes(bat))
    else assert.ok(line.includes(b.bye?'Bye':b.legBye?'Leg bye':'Wide')&&!line.includes(bat))
  }else{
    assert.ok(line.includes(bow))
    assert.match(line,b.wide?/Wide!/:b.noBall?/no-ball/:/dot ball|no runs/)
  }
  generated++
}
async function observe(replay:boolean){
  const socket=new WebSocket(url+(replay?'&sync=1':''))
  const received=new Set<number>()
  await new Promise<void>((resolve,reject)=>{
    socket.onerror=()=>reject(Error('socket error'))
    socket.onmessage=e=>{
      const data=JSON.parse(e.data)
      if(data.type==='sync'){
        assert.equal(received.size,count)
        socket.close()
        resolve()
        return
      }
      const {seq,line,source}=data
      if(seq<=lastSeq||seq>lastSeq+count)return
      if(data.type==='ball'&&!replay){
        assert.equal(seq,lastSeq+seen.size+1)
        seen.set(seq,performance.now())
      }
      if(data.type!=='commentary')return
      assert.ok(!received.has(seq)&&seen.has(seq))
      received.add(seq)
      if(replay)return assert.deepEqual({line,source},lines.get(seq))
      delays.push(Math.round(performance.now()-seen.get(seq)!))
      lines.set(seq,{line,source})
      if(lines.size===count){socket.close();resolve()}
    }
  })
}
await observe(false)
const {balls}=await (await fetch(origin+'/api/matches/demo/balls?since='+lastSeq)).json()
assert.ok(balls.length>=count)
for(const b of balls.slice(0,count))check(b,lines.get(b.seq)!)
await observe(true)
clearTimeout(timer)
const captions=Array.from(lines.entries()).sort(([a],[b])=>a-b).map(([,c])=>c.line)
const adjacentRepeats=captions.filter((line,i)=>line===captions[i-1]).length
const sorted=delays.slice().sort((a,b)=>a-b)
console.log({distinctLines:new Set(captions).size,adjacentRepeats,
  medianPatchMs:sorted[Math.ceil(count*.5)-1],p95PatchMs:sorted[Math.ceil(count*.95)-1]})
console.log({lastSeq,count,generated,local:count-generated,replayed:count,maxPatchDelayMs:Math.max(...delays)})
if(process.argv.includes('--require-ai'))assert.equal(generated,count)
