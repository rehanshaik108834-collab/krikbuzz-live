import assert from 'node:assert/strict'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const page=await browser.newPage()
  await page.addInitScript(()=>{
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
  })
  let reads=0
  page.on('request',request=>{if(request.url().includes('/balls?since='))reads++})
  const failFirst=process.env.FAIL_FIRST==='yes'
  if(failFirst)await page.route('**/balls?since=*',route=>route.abort('failed'),{times:1})
  await page.goto(process.env.TEST_ORIGIN)
  await page.waitForFunction(()=>window.released&&window.commits.at(-1)?.seq>window.delayed.seq,null,{timeout:18000})
  const {delayed,commits}=await page.evaluate(()=>({delayed:window.delayed,commits:window.commits}))
  const recovered=commits.filter(c=>c.seq===delayed.seq)
  assert.equal(recovered.length,1)
  assert.ok(reads>=(failFirst?2:1),'history reads: '+reads)
  const ms=Math.round(recovered[0].at-delayed.at)
  assert.ok(ms>=0&&ms<1000,'recovery took '+ms+'ms')
  console.log({seq:delayed.seq,failFirst,reads,ms,duplicateCommits:0})
}finally{await browser.close()}
