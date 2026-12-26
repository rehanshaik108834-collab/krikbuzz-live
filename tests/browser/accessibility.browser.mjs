import assert from 'node:assert/strict'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const page=await browser.newPage({viewport:{width:320,height:720},reducedMotion:'reduce'})
  page.setDefaultTimeout(10000)
  await page.goto(process.env.TEST_ORIGIN??'http://localhost:8080')
  await page.locator('.signal.on').waitFor()
  const keyboard=page.keyboard
  for(const name of ['Skip to match','Skip to prediction','Skip to leaderboard']){
    await keyboard.press('Tab')
    assert.equal(await page.locator(':focus').innerText(),name)
  }
  await keyboard.press('Enter')
  assert.equal(await page.locator(':focus').getAttribute('id'),'ranks')
  await page.getByRole('region',{name:'Fan rankings'}).waitFor()
  await page.getByRole('group',{name:'Predicted runs'}).waitFor()
  for(const view of ['Scorecard','Fan chat','Ask','Commentary']){
    await page.locator('nav').getByText(view,{exact:true}).press('Enter')
    const levels=await page.getByRole('heading').evaluateAll(nodes=>nodes.map(n=>Number(n.tagName.slice(1))))
    assert.equal(levels.filter(n=>n===1).length,1)
    assert.ok(levels.every((n,i)=>n<=(levels[i-1]??0)+1),view+' heading order')
  }
  await page.getByRole('button',{name:'6–10',exact:true}).press('Space')
  assert.equal(await page.getByRole('button',{name:'6–10',pressed:true}).count(),1)
  await page.locator('.lock').press('Enter')
  await page.getByRole('dialog',{name:'Fan account'}).waitFor()
  await keyboard.press('Escape')
  await page.waitForFunction(()=>document.activeElement.id==='predict')
  await page.locator('nav').getByText('Scorecard').press('Enter')
  assert.ok(await page.locator('.progress').evaluate(el=>el.open))
  await page.locator('.progress summary').press('Enter')
  assert.ok(await page.locator('.progress input').isHidden())
  await page.locator('.progress summary').press('Enter')
  const tree=await page.locator('.progress').ariaSnapshot()
  assert.match(tree,/slider "Inspect score by legal ball"/)
  const score=await page.locator('.hero').ariaSnapshot()
  assert.match(score,/\d+ runs? for \d+ wickets? after/)
  assert.equal(await page.evaluate(()=>document.getAnimations().length),0)
  console.log('Skip links, focus return, pressed state, score and slider semantics, reduced motion passed')
}finally{await browser.close()}
