// Run in the existing audit image with docs/rehearsal.html mounted read-only at /practice.html.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
  for(const width of [320,1280]){
    const page=await browser.newPage({viewport:{width,height:720}})
    await page.clock.install()
    await page.goto('file:///practice.html')
    await page.getByText('Start rehearsal').click()
    for(let i=0;i<10;i++){
      assert.match(await page.locator('#topic').innerText(),new RegExp('^'+(i+1)+' / 10'))
      assert.ok(await page.locator('h1').evaluate(h=>h===document.activeElement))
      await page.locator('summary').click()
      assert.ok(await page.locator('#answer').isVisible())
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      await page.locator(i===3?'#review':'#ready').click()
    }
    assert.equal(await page.locator('h1').innerText(),'9 of 10 explained')
    assert.match(await page.locator('#result').innerText(),/Predictions/)
    await page.getByText('Practise again').click()
    await page.clock.fastForward(1201000)
    assert.equal(await page.locator('time').innerText(),'00:00')
    assert.equal(await page.locator('h1').innerText(),'0 of 10 explained')
    console.log(width,'focus, evidence, layout, review, restart and time limit passed')
    await page.close()
  }
}finally{await browser.close()}
