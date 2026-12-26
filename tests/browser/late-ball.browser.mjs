import assert from 'node:assert/strict'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const page=await browser.newPage()
  const slowSnapshot=process.env.SLOW_SNAPSHOT==='yes'
  await page.addInitScript(slow=>{
    const fetchOriginal=window.fetch
    window.historyStarts=[]
    window.held=0
    window.fetch=async(...args)=>{
      const url=String(args[0])
      if(url.includes('/balls?since='))window.historyStarts.push(performance.now())
      const response=await fetchOriginal(...args)
      if(slow&&url.includes('/centre?compact=1')){
        await new Promise(resolve=>setTimeout(resolve,1200))
        window.held++
      }
      return response
    }
    const prop=Object.getOwnPropertyDescriptor(WebSocket.prototype,'onmessage')
    const original=Storage.prototype.setItem
    window.commits=[]
    Storage.prototype.setItem=function(key,value){
      if(key==='krikbuzz:demo:confirmed')window.commits.push({seq:Number(value),at:performance.now()})
      return original.call(this,key,value)
    }
    Object.defineProperty(WebSocket.prototype,'onmessage',{...prop,set(handler){
      let synced=false
      prop.set.call(this,event=>{
        const data=JSON.parse(event.data)
        if(data.type==='sync')synced=true
        if(synced&&data.type==='ball'&&!window.delayed){
          window.delayed={seq:data.seq,at:performance.now()}
          setTimeout(()=>{handler.call(this,event);window.released=true},1800)
          return
        }
        handler.call(this,event)
      })
    }})
  },slowSnapshot)
  let reads=0
  page.on('request',request=>{if(request.url().includes('/balls?since='))reads++})
  const failFirst=process.env.FAIL_FIRST==='yes'
  if(failFirst)await page.route('**/balls?since=*',route=>route.abort('failed'),{times:1})
  await page.goto(process.env.TEST_ORIGIN)
  await page.waitForFunction(()=>window.released&&window.commits.at(-1)?.seq>window.delayed.seq,null,{timeout:18000})
  const {delayed,commits,held,historyStarts}=await page.evaluate(()=>({
    delayed:window.delayed,commits:window.commits,held:window.held,historyStarts:window.historyStarts
  }))
  if(slowSnapshot)assert.ok(held>0,'The compact centre response was not delayed')
  const recovered=commits.filter(c=>c.seq===delayed.seq)
  assert.equal(recovered.length,1)
  assert.ok(reads>=(failFirst?2:1),'history reads: '+reads)
  const ms=Math.round(recovered[0].at-delayed.at)
  const requestsMs=historyStarts.map(at=>Math.round(at-delayed.at))
  console.log({seq:delayed.seq,failFirst,slowSnapshot,reads,requestsMs,ms,duplicateCommits:0})
  assert.ok(ms>=0&&ms<1000,'recovery took '+ms+'ms')
}finally{await browser.close()}
