// Offline cross-check. No socket addresses, credentials or individual payloads.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

export function correlate(timing,status){
  const hubs=new Map()
  for(const line of status.split(/\r?\n/)){
    const match=/^([ab]) seq\/expected\/completed\/errors\/maxMs (.+)$/.exec(line)
    if(!match)continue
    const rows=new Map()
    for(const part of match[2].trim().split(/\s+/)){
      assert.match(part,/^\d+\/\d+\/\d+\/\d+\/\d+$/)
      const [seq,total,sent,errors,ms]=part.split('/').map(Number)
      assert(!rows.has(seq),'Repeated gateway sample')
      rows.set(seq,{total,sent,errors,ms})
    }
    assert(!hubs.has(match[1]),'Provide one gateway snapshot')
    hubs.set(match[1],rows)
  }
  assert.equal(hubs.size,2,'Need both gateway histories')
  const windows=timing.split(/(?=^50 clients, live balls and options:)/m).filter(s=>s.trim())
  assert(windows.length)
  return windows.map(window=>{
    function number(key){
      const matches=[...window.matchAll(new RegExp('\\b'+key+':\\s*(\\d+)','g'))]
      assert.equal(matches.length,1,'Missing or repeated timing field '+key)
      return Number(matches[0][1])
    }
    const first=number('firstLiveSeq'), clients=number('clients'), receipts=number('receipts')
    const last=first+receipts/clients-1
    assert(Number.isSafeInteger(last)&&last>=first&&last<first+10000)
    assert.equal(number('end'),last+1)
    const split={a:number('a'),b:number('b')}
    assert.equal(split.a+split.b,clients)
    const late=[...window.matchAll(/lateReceipt:\s*\{\s*seq:\s*(\d+),\s*hub:\s*'([ab])',\s*client:\s*\d+\s*\},\s*lowerMs:\s*(\d+),\s*ms:\s*(\d+)/g)]
    assert.equal(late.length,number('late'),'Incomplete late receipt evidence')
    let maxWriteMs=0
    for(let seq=first;seq<=last;seq++){
      for(const [id,rows] of hubs){
        const row=rows.get(seq)
        assert(row,'Gateway history missing for '+id+' #'+seq)
        assert(row.total>=split[id]&&row.sent===row.total&&!row.errors,'Incomplete gateway writes on '+id+' #'+seq)
        maxWriteMs=Math.max(maxWriteMs,row.ms)
      }
    }
    const exceptions=late.map(([,n,hub,lower,upper])=>{
      const seq=Number(n)
      assert(seq>=first&&seq<=last&&Number(upper)>1000)
      return {seq,hub,lowerMs:Number(lower),upperMs:Number(upper),gatewayMaxMs:hubs.get(hub).get(seq).ms}
    })
    return {first,last,receipts,maxWriteMs,worstUpperMs:number('worstUpperMs'),exceptions}
  })
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [timing,status]=process.argv.slice(2,4).map(path=>readFileSync(path,'utf8'))
  const results=correlate(timing,status)
  console.log(JSON.stringify(results,null,2))
  if(timing.startsWith('50 clients,')){
    assert.equal(results.length,4,'Expected four timing windows')
    if(!/windows: 4, failures: \[\]/.test(timing))process.exitCode=1
  }
  if(results.some(r=>r.worstUpperMs>1000||r.exceptions.length))process.exitCode=1
}
