import {execFileSync,spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync,readdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

const site='https://krikbuzz-13-205-161-132.sslip.io'
const node=process.execPath
const image='kb-audit18'
const read=file=>readFileSync(file,'utf8')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
export function plan(full){
  const tests=readdirSync('tests/unit').filter(f=>/\.test\.(ts|mjs)$/.test(f)).map(f=>'tests/unit/'+f)
  const browser=(label,name)=>[label,'docker',['run','--rm','-i','-e','TEST_ORIGIN='+site,image,'node','--input-type=module'],'tests/browser/'+name+'.browser.mjs']
  return [
    ['TypeScript',node,['node_modules/typescript/bin/tsc','--noEmit']],
    ['Unit and regression checks',node,['--test',...tests,'deploy/aws-check.test.mjs']],
    ['M6 · 270 analyst questions with absent, wrong and invalid model labels',node,['scripts/analyst-benchmark.ts']],
    ['Browser test runtime','docker',['build','-t','krikbuzz-browser-test','-'],'Dockerfile.browser'],
    ['Audit runtime','docker',['build','-t',image,'-'],'Dockerfile.audit'],
    ['Release files, HTTPS policy and public PWA assets',node,['scripts/readiness.mjs',site]],
    ['M1 M2 M4 M5 M6 · roles, ledger, duplicates, quotas and answer scope',node,['scripts/judge.ts',site,'--extended']],
    ['M1 M4 M5 · login, settlement, rankings, moderated chat and logout',node,['scripts/verify.ts',site]],
    ['M6 · conversational API, frozen players and cross-team calculations',node,['scripts/conversation-probe.ts',site]],
    ['M3 · reconnect during live play',node,['scripts/catchup-probe.ts',site]],
    ['G1 · Redis hub handoff',node,['scripts/hub-probe.ts',site]],
    ['M6 · generated captions and replay',node,['scripts/caption-probe.ts',site,'12','--require-ai']],
    ['G2 · generated summaries and three highlights',node,['scripts/summary-probe.ts',site,'--require-ai']],
    browser('M7 · keyboard, focus and reduced motion','accessibility'),
    browser('M7 · axe at two widths and seven views','audit'),
    browser('M7 · mobile Lighthouse measurement','lighthouse'),
    browser('M7 · slow mobile and desktop interactions','experience'),
    browser('M7 · four views across eight widths','design'),
    browser('M4 · pick confirmation and live result','picks'),
    browser('M6 · frozen calculation and refusal','evidence'),
    browser('M6 · follow-up controls, reset and resume','analyst'),
    browser('M3 · ordered recap filters','recap'),
    browser('M3 · delayed WebSocket recovery','late-ball'),
    browser('Bonus · offline reload and simulated voice and push','offline'),
    // Keep timed windows isolated from the other browser and API probes.
    ['M3 · 50-client timing',node,full?['scripts/latency-suite.mjs',site]:['scripts/probe.ts',site,'24','--two-hubs','--require-compression','--reconnect']]
  ]
}

export function diagnostics(args,output,failed){
  // Preserve every window and clock bound, including the earliest outlier.
  if(args[0]==='scripts/latency-suite.mjs'||args[0]==='scripts/probe.ts')return output
  return output.slice(failed?-1600:-800)
}

export function execute(steps,run,record){
  const results=[]
  for(const step of steps){
    const start=Date.now()
    let result
    try{result=run(step)}catch(error){result={error}}
    const ok=result.status===0&&!result.error&&!result.signal
    const item={check:step[0],ok,ms:Date.now()-start}
    results.push(item)
    record(item,results)
  }
  return results.every(r=>r.ok)
}

function main(){
  const full=process.argv.includes('--full')
  assert.ok(process.argv.slice(2).every(a=>a==='--full'),'Only --full is supported')
  const start=new Date().toISOString()
  const revision=git('rev-parse','HEAD')
  const steps=plan(full)
  const dir='reports/'+start.replace(/[:.]/g,'-')
  mkdirSync(dir,{recursive:true})
  const env={...process.env}
  delete env.VERIFY_ADMIN_TOKEN
  const run=([label,cmd,args,file])=>{
    console.log('\nChecking '+label)
    const build=args[0]==='build'
    const result=spawnSync(cmd,args,{env,encoding:'utf8',input:file?read(file):undefined,
      timeout:build?600000:args[0]==='scripts/latency-suite.mjs'?1020000:240000,maxBuffer:8*1024*1024})
    const output=[result.stdout,result.stderr,result.error?.message].filter(Boolean).join('\n')
    const failed=result.status!==0||Boolean(result.error)
    const detail=diagnostics(args,output,failed)
    if(args[0]==='scripts/latency-suite.mjs'||args[0]==='scripts/probe.ts')writeFileSync(dir+'/timing.log',detail)
    if(failed)console.error(detail)
    else if(!build)console.log(detail)
    return result
  }
  const passed=execute(steps,run,(item,results)=>{
    const state=results.some(r=>!r.ok)?'FAILED':results.length===steps.length?'PASSED':'INCOMPLETE'
    const report=['# Competition checks · '+state,'',site,'',start+' · '+revision+' · '+(full?'four latency windows':'one latency window'),'',
      '| Check | Result | Seconds |','|---|---|---:|',...steps.map(([label],i)=>{
        const r=results[i]
        return '| '+label+' | '+(r?r.ok?'PASS':'FAIL':'Pending')+' | '+(r?(r.ms/1000).toFixed(1):'—')+' |'
      }),'','Manual checks remain separate. Verify physical voice and locked-screen notifications, authorized admin success, GitHub visibility, five genuine work dates and submission declarations. Lighthouse scores are measurements.','']
    writeFileSync(dir+'/report.md',report.join('\n'))
    writeFileSync(dir+'/results.json',JSON.stringify({state,site,start,revision,full,results},null,2))
    console.log(item.ok?'PASS':'FAIL',item.check)
  })
  console.log('Report',dir+'/report.md')
  if(!passed)process.exitCode=1
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)main()
