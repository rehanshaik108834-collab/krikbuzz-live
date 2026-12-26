// Run against a demo you operate. Creates a fan for the four-question check.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {player} from '../src/cricket/teams.ts'
import type {Ball} from '../src/cricket/score.ts'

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
  for(const question of ['What is boundary runs percentage','What is a percentage of runs','what os percentage of batsmen form delhi who go bowled','What percentage of Delhi wickets were bowled?', 'What fraction of Mumbai’s total came via the ropes?']){
    const {answer,evidence,source,throughSeq,cycle,innings}=await post('matches/demo/ask',{question},token)
    const {balls}=await (await fetch(origin+'/api/matches/demo/balls?since='+(throughSeq-256))).json()
    const side=/delhi/i.test(question)?2:question.includes('Mumbai')?1:innings
    const rows:Ball[]=balls.filter((b:Ball)=>b.seq<=throughSeq&&b.cycle===cycle&&b.innings===side)
    console.log(throughSeq,question,source,answer)
    if(!rows.length){assert.match(answer,/not started batting/);continue}
    const b=rows.at(-1)!
    assert.deepEqual(evidence.deliveries.map((d:{seq:number})=>d.seq),rows.map(r=>r.seq))
    if(question.includes('bowled')){
      const ids=new Set(rows.flatMap(r=>[r.batter,r.partner]))
      if(!b.ended){ids.add(b.striker);ids.add(b.nonStriker)}
      const n=rows.filter(r=>r.dismissal==='Bowled').length
      const d=question.includes('wickets')?b.wickets:ids.size
      assert.ok(answer.includes(n+' of '+d+' '))
      if(d)assert.ok(answer.includes(Number((n*100/d).toFixed(1))+'%'))
    }else{
      const n=rows.reduce((s,r)=>s+([4,6].includes(r.bat)?r.bat:0),0)
      if(question.includes('a percentage'))assert.equal(source,'clarify')
      else assert.ok(answer.includes(n+' of '+b.runs+' runs'))
      if(b.runs)assert.ok(answer.includes(Number((n*100/b.runs).toFixed(1))+'%'))
    }
  }
}finally{
  const r=await fetch(origin+'/api/auth/logout',{method:'POST',headers:{Authorization:'Bearer '+token}})
  assert.ok(r.ok)
}
