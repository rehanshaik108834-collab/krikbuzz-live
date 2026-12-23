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
  assert.deepEqual(issues,[])
}finally{await browser.close()}
