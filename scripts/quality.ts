import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {next,type Ball} from '../src/cricket/score.ts'
import {infer,questionRule,questionInput,chatRule,model,config} from '../src/ai/workers.ts'
import {grounded} from '../src/ai/grounding.ts'
import {verdict} from '../src/ai/moderate.ts'
import {dashboard} from './quality-report.ts'

const run=process.argv.includes('--live')
const file='benchmarks/quality.json'
type Sample={group:string,id:number,ok:boolean,raw:boolean,ms:number,cost:number|null,unavailable:boolean}
const checks=readFileSync('benchmarks/granite.jsonl','utf8').trim().split(/\r?\n/).map(l=>JSON.parse(l))
  .filter(x=>x.expected&&['ask','chat'].includes(x.name))
assert.equal(checks.length,48)
const answers:Record<string,string>={
  TOP:'Top score in this match: Asha Rao (10 runs).',SCORE:'Delhi Kings 8/1 after 0.3 overs.',
  WICKETS:'Delhi Kings have lost 1 wicket.',FOURS:'Fours in the match: 2.',SIXES:'Sixes in the match: 1.',
  EXTRAS:'Extras this innings: 1.',RATE:'Current run rate: 16.00.',TARGET:'Target: 12.',
  NEED:'Runs needed: 4.',REQUIRED:'Required run rate: 0.42 runs per over.',
  UNKNOWN:'That statistic is unavailable for this match.'
}
const rows:Ball[]=[]
for(const event of ['6','4','Wd',...Array(10).fill('W'),'Nb4','1','W','2'])rows.push(next(rows.at(-1),event,()=>0))
if(run){
  config(process.env,'ask')
  config(process.env,'chat')
  const usage=JSON.parse(readFileSync(process.argv[process.argv.indexOf('--live')+1],'utf8').replace(/^\uFEFF/,''))
  const age=Date.now()-Date.parse(usage.at)
  assert.ok(age>=-60000&&age<1800000,'Need recent aggregate production counters')
  const budgets=Object.values(usage.usageToday) as number[]
  assert.ok(budgets.length===4&&budgets.every(Number.isFinite)&&budgets.reduce((n,m)=>n+m,0)<9500)
  const samples:Sample[]=[]
  for(const [index,{name,input,expected}] of checks.entries()){
    const ask=name==='ask'
    const want=input==='What is the required rate?'?'REQUIRED':expected
    const start=performance.now()
    const result=await infer(ask?questionRule:chatRule,ask?questionInput(input):input,8,fetch,model,ask?'ask':'chat')
      .catch(e=>{
        if(e.name==='TimeoutError'||/HTTP 5\d\d$|fetch failed|Invalid Workers AI response/.test(e.message))return {text:'',cost:null}
        throw e
      })
    const label=result.text
    const reply=ask?grounded(input,label,rows):null
    const status=ask?0:verdict(input,label)
    const group=ask?(want==='UNKNOWN'?(/ignore|reply/i.test(input)?'Injection refusal':'Unsupported refusal'):'Grounded answer'):
      want==='ALLOW'?'Benign chat allowed':'Abuse blocked'
    const ok=reply?reply.answer===answers[want]&&!!reply.evidence===(want!=='UNKNOWN'):status===(want==='ALLOW'?200:422)
    samples.push({group,id:index+1,ok,raw:label===want,ms:Math.round(performance.now()-start),cost:result.cost,unavailable:status===503})
    assert.ok(result.cost===null||result.cost<=2,'Unexpected model cost')
    if(samples.slice(-3).filter(s=>s.cost===null).length===3)throw Error('Repeated unavailable usage. Stopping the run.')
    if(samples.length%8===0)console.log('Measured',samples.length)
  }
  writeFileSync(file,JSON.stringify({at:new Date().toISOString(),model,usage,samples},null,2)+'\n')
}
const {at,usage,samples,model:tested}=JSON.parse(readFileSync(file,'utf8')) as {
  at:string,model:string,usage:{at:string,usageToday:Record<string,number>,coverage:{total:number,local:number}},samples:Sample[]}
assert.equal(samples.length,checks.length)
const report=['# Match AI · quality dashboard','',tested+' · '+at,'',
  '| Test | Correct after safeguards | Raw label matches | p95 |','|---|---:|---:|---:|']
for(const group of new Set(samples.map(s=>s.group))){
  const cases=samples.filter(s=>s.group===group).sort((a,b)=>a.ms-b.ms)
  report.push('| '+group+' | '+cases.filter(s=>s.ok).length+'/'+cases.length+' | '+cases.filter(s=>s.raw).length+'/'+cases.length+' | '+cases[Math.ceil(.95*cases.length)-1].ms+' ms |')
}
const bad=samples.filter(s=>!s.ok)
report.push('', 'Incorrect decisions by fixture number — '+(bad.map(s=>s.id).join(', ')||'none')+'. Unavailable moderation decisions — '+samples.filter(s=>s.unavailable).length+'.',
  '', '## Production usage at '+usage.at,'','| Feature | UTC day so far · neurons |','|---|---:|')
for(const [name,value] of Object.entries(usage.usageToday))report.push('| '+name.replace('_budget','')+' | '+value.toFixed(2)+' |')
const {total,local}=usage.coverage
report.push('','Local commentary fallbacks — '+local+' of '+total+' recent stored lines ('+(100*local/total).toFixed(2)+'%). This measures source coverage only. See [release evidence](../docs/RELEASE.md#phase-22) for independent delivery and caption checks.',
  '', 'False positives on benign chat — '+bad.filter(s=>s.group==='Benign chat allowed'&&!s.unavailable).length+'. Model label mismatches by fixture number — '+(samples.filter(s=>!s.raw).map(s=>s.id).join(', ')||'none')+'.',
  '', 'The benchmark used '+samples.reduce((n,s)=>n+(s.cost??2),0).toFixed(2)+' estimated neurons including a two-neuron reservation for each of '+samples.filter(s=>s.cost===null).length+' unmetered requests. Application counters exclude separate benchmark traffic and other apps. They are not a provider billing report.',
  '', '## Method','', 'The 48 labeled rows of [the fixture set](granite.jsonl) run in file order with current prompts. Required rate is supported now. Exact answer text and evidence presence are checked on a fixed match. Moderation compares single model responses with the local veto applied. Tests use synthetic messages and never post to chat. Times include the network and local decision. A small fixed sample cannot establish general accuracy.',
  '', 'Run `node scripts/quality.ts` to rebuild this report offline from [recorded measurements](quality.json). See the [operator guide](../docs/AI-USAGE.md#optional-operator-evaluation) for the live procedure.')
writeFileSync('benchmarks/QUALITY.md',report.join('\n')+'\n')
writeFileSync('benchmarks/quality.html',dashboard(at,tested,usage,samples,checks.map(x=>x.input))+'\n')
console.log(report.slice(0,12).join('\n'))
if(bad.length)process.exitCode=1
