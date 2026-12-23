// Start against the previous public release before deploying a changed shell.
import assert from 'node:assert/strict'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'
import {setTimeout as wait} from 'node:timers/promises'
const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const origin=process.env.TEST_ORIGIN
  const ctx=await browser.newContext()
  const pages=[await ctx.newPage(),await ctx.newPage()]
  const read=async()=> (await ctx.request.get(origin+'/sw.js')).text()
  const before=await read()
  for(const page of pages){
    await page.goto(origin)
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
    await page.locator('.signal.on').waitFor()
    await page.evaluate(()=>{window.oldDocument=true})
  }
  console.log('Two controlled tabs ready',before.slice(0,48))
  let next=before
  for(let i=0;i<120&&next===before;i++){
    await wait(5000)
    try{
      const data=await read()
      if(data.includes('krikbuzz-shell-'))next=data
    }catch{}
  }
  assert.notEqual(next,before)
  // Request browser discovery only. No reload or forced activation in the test.
  await pages[0].evaluate(async()=>{await (await navigator.serviceWorker.ready).update()}).catch(()=>{})
  for(const page of pages){
    await page.waitForFunction(()=>!window.oldDocument&&document.querySelector('.signal.on'))
    assert.ok(next.includes(await page.locator('script[type=module]').getAttribute('src')))
    await page.getByRole('button',{name:'Scorecard',exact:true}).click()
    await page.locator('.chart').first().waitFor()
  }
  await wait(2000)
  const keys=await pages[0].evaluate(()=>caches.keys())
  assert.deepEqual(keys.filter(k=>k.startsWith('krikbuzz-shell-')),[JSON.parse(next.split(', files=')[0].split('=')[1])])
  console.log('Both open tabs switched to',keys)
  await ctx.setOffline(true)
  await pages[0].reload({waitUntil:'domcontentloaded'})
  await pages[0].locator('.chart').first().waitFor()
  console.log('Updated offline chart passed')
}finally{await browser.close()}
