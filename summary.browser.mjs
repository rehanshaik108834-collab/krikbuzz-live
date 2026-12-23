import assert from 'node:assert/strict'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'
const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const site=process.env.TEST_ORIGIN??'http://localhost:8080'
  const page=await browser.newPage()
  const issues=[]
  page.on('pageerror',e=>issues.push(e.message))
  for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:850})
    await page.goto(site)
    const card=page.locator('.innings-review')
    const toggle=card.locator('summary')
    await toggle.focus()
    await page.keyboard.press('Enter')
    await card.locator('ol').waitFor()
    const reports=(await (await page.request.get(site+'/api/matches/demo/summaries')).json()).summaries
    assert.equal(reports.length,2)
    for(const report of reports){
      await card.getByRole('button',{name:'Match '+report.cycle+' · I'+report.innings}).click()
      assert.equal(await card.locator('p').innerText(),report.summary)
      assert.equal(await card.locator('li').count(),3)
      for(const h of report.highlights)assert.ok((await card.locator('ol').innerText()).includes(h.text))
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
    console.log('Checked both innings at',width)
  }
  if(process.env.WAIT_FOR_FINISH==='yes'){
    const card=page.locator('.innings-review')
    const endpoint=site+'/api/matches/demo/summaries'
    const latest=async()=> (await (await page.request.get(endpoint)).json()).summaries[0]
    const start=await latest()
    const changed=page.waitForEvent('websocket',{timeout:20000})
    await page.reload()
    const socket=await changed
    const event=socket.waitForEvent('framereceived',{
      timeout:240000,
      predicate:({payload})=>{
        const msg=JSON.parse(payload.toString())
        return msg.type==='summary'&&msg.summary.throughSeq>start.throughSeq
      }
    })
    await card.locator('summary').click()
    const {summary:report}=JSON.parse((await event).payload.toString())
    await card.getByText(report.summary,{exact:true}).waitFor()
    assert.deepEqual(await latest(),report)
    assert.equal(await card.locator('li').count(),3)
    for(const h of report.highlights)assert.ok((await card.locator('ol').innerText()).includes(h.text))
    console.log('New finish rendered without reload',report.cycle,report.innings,report.throughSeq,report.source)
    await page.reload()
    await card.locator('summary').click()
    await card.getByText(report.summary,{exact:true}).waitFor()
    console.log('Same report restored after refresh')
  }
  assert.deepEqual(issues,[])
}finally{await browser.close()}
