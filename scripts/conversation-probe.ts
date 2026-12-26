// Operator test. Creates one synthetic fan and revokes the session at the end.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {player} from '../src/cricket/teams.ts'
import type {Ball} from '../src/cricket/score.ts'

const origin=new URL(process.argv[2]).origin
const api=origin+'/api/'
const path='matches/demo/ask'
const post=(route:string,data:object,token?:string)=>fetch(api+route,{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(16000),
  headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(data)
})
const registration=await post('auth/signup',{email:randomUUID()+'@example.test',name:'Analyst check',password:randomUUID()})
assert.equal(registration.status,200)
const {token}=await registration.json()
async function ask(question:string,context?:string){
  const r=await post(path,{question,context},token)
  assert.equal(r.status,200,question)
  const data=await r.json()
  console.log(data.throughSeq,data.source,question,data.answer)
  return data
}
async function snapshot(seq:number){
  const response=await fetch(api+'matches/demo/balls?since='+Math.max(0,seq-256))
  const balls:Ball[]=(await response.json()).balls
  const last=balls.find(b=>b.seq===seq)!
  return balls.filter(b=>b.seq<=seq&&b.cycle===last.cycle)
}
try{
  const top=await ask('Who is the top scorer?')
  const rows=await snapshot(top.throughSeq)
  const totals=new Map<string,number>()
  for(const b of rows){
    for(const id of [b.partner,b.batter]){
      const name=player(b.innings,id).name
      totals.set(name,(totals.get(name)??0)+(id===b.batter?b.bat:0))
    }
  }
  const scores=[...new Set(totals.values())].sort((a,b)=>b-a)
  const leaders=[...totals.keys()].filter(n=>totals.get(n)===scores[0])
  assert.deepEqual(top.players.slice().sort(),leaders.slice().sort())
  assert.ok(top.context)
  assert.equal((await post(path,{question:'Her strike rate?',context:top.context})).status,409)
  let cursor=top.context
  const name=leaders[0]
  async function follow(q:string){
    const reply=await ask(q,cursor)
    assert.equal(reply.throughSeq,top.throughSeq)
    assert.equal(reply.follow,true)
    assert.equal(reply.cycle,top.cycle)
    if(reply.context)cursor=reply.context
    return reply
  }
  if(leaders.length>1){
    assert.equal((await follow('How many sixes did she hit?')).source,'clarify')
    await follow(name)
  }
  const atBat=rows.filter(b=>player(b.innings,b.batter).name===name)
  const sixes=atBat.filter(b=>b.bat===6).length
  const balls=atBat.filter(b=>!b.wide).length
  const runs=scores[0]
  const boundary=6*sixes+4*atBat.filter(b=>b.bat===4).length
  const six=await follow('How many sixes did he hit?')
  assert.ok(six.answer.includes(name)&&six.answer.includes('· '+sixes+' six'))
  assert.deepEqual(six.evidence.deliveries.map((b:Ball)=>b.seq),atBat.map(b=>b.seq))
  const rate=await follow('What is his strike rate?')
  assert.ok(rate.answer.includes(balls?(runs*100/balls).toFixed(2):'not faced'))
  const compare=await follow('Compare him with the second-highest scorer')
  if(scores.length>1){
    for(const [n,r] of totals)if(r===scores[1])assert.ok(compare.answer.includes(n+' · '+r+' run'))
  }else assert.match(compare.answer,/no second/)
  const pct=await follow('What percentage of his runs came from boundaries?')
  assert.ok(pct.answer.includes(runs?(boundary*100/runs).toFixed(1)+'%':'no boundary percentage'))
  const fresh=await ask('What is the current score?',top.context)
  assert.ok(!fresh.follow&&fresh.throughSeq>=top.throughSeq)
  const side=await ask('What percentage of Mumbai runs came from boundaries?')
  const other=await ask('What about Delhi?',side.context)
  assert.ok(other.follow&&other.throughSeq===side.throughSeq&&other.answer.startsWith('Delhi Kings'))
  const delhi=(await snapshot(side.throughSeq)).filter(b=>b.innings===2)
  if(delhi.length){
    const n=delhi.reduce((s,b)=>s+([4,6].includes(b.bat)?b.bat:0),0)
    assert.ok(other.answer.includes(n+' of '+delhi.at(-1)!.runs+' runs'))
  }else assert.match(other.answer,/not started/)
  // Team switches must preserve the kind of ranking, not just the metric.
  const second=await ask('Who has the second highest score for Mumbai?')
  const frozen=await snapshot(second.throughSeq)
  function runners(innings:number){
    const batters=new Map<string,number>()
    const sideRows=frozen.filter(b=>b.innings===innings)
    for(const b of sideRows){
      const ids=[b.batter,b.partner]
      if(!b.ended)ids.push(b.striker,b.nonStriker)
      for(const id of new Set(ids)){
        const n=player(innings,id).name
        batters.set(n,(batters.get(n)??0)+(b.batter===id?b.bat:0))
      }
    }
    const target=[...new Set(batters.values())].sort((a,b)=>b-a)[1]
    return [...batters].filter(([,score])=>score===target).map(([n])=>n).sort()
  }
  assert.deepEqual((second.players??[]).sort(),runners(1))
  if(second.context){
    const switched=await ask('And Delhi?',second.context)
    assert.equal(switched.throughSeq,second.throughSeq)
    assert.equal(switched.follow,true)
    const expected=runners(2)
    if(expected.length)assert.match(switched.answer,/Delhi Kings · Second-highest score/)
    else assert.match(switched.answer,/no second distinct score/)
    assert.deepEqual((switched.players??[]).sort(),expected)
  }else assert.match(second.answer,/no second distinct score/)
  for(const highest of [false,true]){
    const bowl=await ask(highest?'Who has the highest bowling economy?':'Who has the best economy?')
    const ledger=await snapshot(bowl.throughSeq)
    const table=new Map<string,{balls:number,runs:number}>()
    for(const b of ledger){
      const n=player(3-b.innings,b.bowler).name
      const f=table.get(n)??{balls:0,runs:0}
      f.balls+=Number(b.legal)
      f.runs+=b.added-b.bye-b.legBye
      table.set(n,f)
    }
    if(highest&&bowl.context){
      const regional=await ask('Same for Delhi?',bowl.context)
      assert.equal(regional.throughSeq,bowl.throughSeq)
      assert.equal(regional.follow,true)
      const names=new Set(ledger.filter(b=>b.innings===1).map(b=>player(2,b.bowler).name))
      const eligible=[...table].filter(([name,f])=>names.has(name)&&f.balls>0)
      const max=Math.max(...eligible.map(([,f])=>f.runs/f.balls))
      const expected=eligible.filter(([,f])=>f.runs/f.balls===max).map(([name])=>name).sort()
      assert.match(regional.answer,/Delhi Kings · Highest economy/)
      assert.deepEqual(regional.players.slice().sort(),expected)
    }
    const rates=[...table.values()].filter(f=>f.balls).map(f=>f.runs/f.balls)
    const target=highest?Math.max(...rates):Math.min(...rates)
    if(!rates.length)assert.match(bowl.answer,/No qualifying/)
    else assert.ok(bowl.answer.startsWith(highest?'Highest economy':'Best economy'))
    for(const [n,f] of table){
      const included=bowl.answer.includes(n+' · ')
      assert.equal(included,f.balls>0&&f.runs/f.balls===target)
      if(included)assert.ok(bowl.answer.includes(n+' · '+(6*f.runs/f.balls).toFixed(2)))
    }
  }
  assert.equal((await ask('How many runs will Asha Rao score tomorrow?',top.context)).source,'unavailable')
  for(const question of ['How many runs came from illegal deliveries?','How many runs were scored after the last wicket?','What percentage of dismissed batters were bowled?']){
    const reply=await ask(question)
    const innings=(await snapshot(reply.throughSeq)).filter(b=>b.innings===reply.innings)
    assert.ok(innings.length)
    const wickets=innings.filter(b=>b.dismissal)
    if(question.includes('illegal')){
      const runs=innings.filter(b=>!b.legal).reduce((total,b)=>total+b.added,0)
      assert.ok(reply.answer.endsWith(' · '+runs+(runs===1?' run':' runs')+' from illegal deliveries.'))
    }else if(question.includes('last wicket')){
      const after=innings.filter(b=>b.seq>(wickets.at(-1)?.seq??0))
      const runs=after.reduce((total,b)=>total+b.added,0)
      assert.ok(reply.answer.endsWith(': '+runs+(runs===1?' run':' runs')+' from '+after.filter(b=>b.legal).length+
        (after.filter(b=>b.legal).length===1?' legal ball.':' legal balls.')))
    }else{
      const n=wickets.filter(b=>b.dismissal==='Bowled').length
      const share=wickets.length?+(n*100/wickets.length).toFixed(1)+'%':'no percentage yet'
      assert.ok(reply.answer.includes(n+' of '+wickets.length+' dismissals ('+share+')'))
    }
  }
  console.log('Verified frozen chain, identity isolation, both sides, bowling and refusal')
}finally{
  assert.equal((await post('auth/logout',{},token)).status,204)
}
