// Run against a demo you operate. Creates a fan for the four-question check.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {player} from './teams.ts'
import type {Ball} from './score.ts'

const origin=new URL(process.argv[2]).origin
const post=async(path:string,body:object,token?:string)=>{
  const response=await fetch(origin+'/api/'+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(15000),
    headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body)})
  assert.equal(response.status,200,path)
  return response.json()
}
const {token}=await post('auth/signup',{email:randomUUID()+'@example.test',password:randomUUID(),name:'Question check'})
try{
  for(const question of ['Who are the current batsmen?','How many runs does Delhi Kings need to win the match?',
    'Who is the current bowler?','What is the dot-ball percentage?']){
    const reply=await post('matches/demo/ask',{question},token)
    const {answer,evidence,throughSeq,cycle,innings}=reply
    assert.ok(evidence,question)
    const {balls}=await (await fetch(origin+'/api/matches/demo/balls?since='+(evidence.fromSeq-1))).json()
    const rows:Ball[]=balls.filter((b:Ball)=>b.seq<=throughSeq&&b.cycle===cycle)
    const b=rows.at(-1)!
    assert.equal(b.seq,throughSeq)
    const legal=rows.filter(r=>r.innings===innings&&r.legal)
    if(question.includes('dot-ball')){
      const dots=legal.filter(r=>!r.added).length
      assert.ok(answer.includes(legal.length?dots+' of '+legal.length+' legal balls ('+Math.round(100*dots/legal.length)+'%)':'No legal balls'))
    }else if(b.result)assert.equal(answer,b.result)
    else if(question.includes('Delhi')){
      const first=rows.findLast(r=>r.innings===1)!
      if(first.ended){
        const target=first.runs+1
        assert.ok(answer.includes('need '+(target-(innings===2?b.runs:0))+' run')&&answer.includes('target '+target+')'))
      }else assert.ok(answer.includes(first.runs+'/'+first.wickets))
    }else if(b.ended)assert.match(answer,/innings has ended/)
    else if(question.includes('bowler'))assert.ok(answer.includes(player(3-innings,b.bowler).name))
    else for(const id of [b.striker,b.nonStriker])assert.ok(answer.includes(player(innings,id).name))
    console.log(throughSeq,question,answer,reply.source)
  }
}finally{
  const r=await fetch(origin+'/api/auth/logout',{method:'POST',headers:{Authorization:'Bearer '+token}})
  assert.ok(r.ok)
}
