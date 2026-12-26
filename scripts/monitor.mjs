import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {pathToFileURL} from 'node:url'

const url='https://krikbuzz-13-205-161-132.sslip.io/api/'
const limits={caption_budget:6500,ask_budget:800,chat_budget:2000,summary_budget:500}
export function checkFeed(start,end,balls){
  assert(Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&end>start,'Demo stalled or cursor regressed')
  assert(balls.length>=end-start,'Missing stored deliveries')
  let maxGapMs=0
  for(const [i,b] of balls.entries()){
    assert(b.matchId==='demo'&&b.seq===start+i+1,'Out-of-order history')
    assert(Number.isSafeInteger(b.generatedAt),'Missing timestamp')
    if(i){
      const gap=b.generatedAt-balls[i-1].generatedAt
      assert(gap>0&&gap<=3000,'Delivery interval outside (0,3000] ms at '+b.seq)
      maxGapMs=Math.max(gap,maxGapMs)
    }
  }
  return {start,end,receipts:balls.length,maxGapMs}
}

export function inspect(log,now=Date.now()){
  const match=re=>{
    const found=log.match(re)
    assert(found,'Missing operator evidence: '+re.source)
    return found.slice(1)
  }
  const [free,dump,age]=match(/^STORAGE (\d+) (\d+) (\d+)\r?$/m).map(Number)
  const [bytes,head]=match(/^DATABASE (\d+) (\d+)\r?$/m).map(Number)
  const {at,coverage,usageToday}=JSON.parse(match(/^AI_USAGE (.+)$/m)[0])
  const elapsed=now-Date.parse(at)
  assert(elapsed>=-60000&&elapsed<900000,'Stale operator snapshot')
  assert(/^demo\.dump: OK\r?$/m.test(log)&&dump>0&&age+elapsed/1000<93600,'Backup missing, invalid or older than 26h')
  assert(/^demo:events\r?\n2\r?$/m.test(log),'Expected two Redis subscribers')
  assert(head>0&&bytes>0,'Empty database')
  for(const hub of ['a','b']){
    const [seq]=match(new RegExp('^GATEWAY '+hub+' (\\d+) true\\r?$','m'))
    assert(head>=Number(seq)&&head-Number(seq)<=1,'Hub '+hub+' behind database')
  }
  // Scenario estimate, not a measurement of future traffic or storage needs.
  const days=Math.max(0,Math.ceil((Date.parse('2027-02-01T00:00:00+05:30')-now)/86400000))
  const growth=Math.ceil(days*34560*bytes/head)
  const projected=bytes+growth
  const reserve=3*projected+2*1024**3
  assert(free-growth-3*Math.ceil(dump*projected/bytes)>reserve,'Review disk and restore space')
  const warnings=[]
  for(const [name,cap] of Object.entries(limits)){
    const used=usageToday[name]
    assert(Number.isFinite(used)&&used>=0,'Invalid AI counter '+name)
    if(used>=cap*.9)warnings.push(name+' at or above 90%')
  }
  assert(coverage.total===Math.min(head,2048)&&Number.isInteger(coverage.local)&&coverage.local>=0&&coverage.local<=coverage.total,'Incomplete commentary sample')
  if(coverage.local)warnings.push('Local fallback detected in recent commentary')
  return {at,head,bytes,free,dump,age,days,projected,reserve,coverage,usageToday,warnings}
}

async function get(path){
  const response=await fetch(url+path,{signal:AbortSignal.timeout(10000),cache:'no-store',redirect:'error'})
  assert.equal(response.status,200,path)
  return response.json()
}
export async function monitor(){
  assert.deepEqual(await get('health'),{status:'ok'})
  const cursor=async()=>(await get('matches')).find(m=>m.id==='demo').lastSeq
  const start=await cursor()
  await delay(6500)
  const end=await cursor()
  const {balls}=await get('matches/demo/balls?since='+Math.max(0,start-1))
  assert(end>start,'Demo stalled or cursor regressed')
  return checkFeed(Math.max(0,start-1),end,balls)
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  console.log(await monitor())
  if(process.argv[2]){
    const result=inspect(readFileSync(process.argv[2],'utf8'))
    console.log(result)
    if(result.warnings.length)process.exitCode=2
  }
}
