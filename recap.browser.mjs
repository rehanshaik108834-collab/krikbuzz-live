import assert from 'node:assert/strict'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

const origin=process.env.TEST_ORIGIN??'http://localhost:8080'
const [{lastSeq}]=await (await fetch(origin+'/api/matches')).json()
const from=Math.max(1,lastSeq-155)
assert.ok(lastSeq-from>=31,'The demo needs at least 32 deliveries')
const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const page=await browser.newPage({viewport:{width:320,height:780}})
  page.setDefaultTimeout(15000)
  await page.addInitScript(n=>sessionStorage.setItem('krikbuzz:demo:confirmed',String(n)),from)
  await page.goto(origin)
  const box=page.locator('.recap')
  await box.locator('summary').click()
  const controls=box.locator('.review-controls button')
  const n=Number((await controls.first().innerText()).split(' ').at(-1))
  const {balls}=await (await fetch(origin+'/api/matches/demo/balls?since='+from)).json()
  const rows=balls.slice(0,n)
  const moment=rows.findLast(b=>b.result)||rows.findLast(b=>b.dismissal)||rows.findLast(b=>b.bat===6)||rows.findLast(b=>b.bat===4)||rows.at(-1)
  assert.ok((await box.locator('.moment').innerText()).includes('#'+moment.seq))
  assert.equal(rows.length,n)
  for(const [i,expected] of [rows,rows.filter(b=>b.bat===4||b.bat===6),rows.filter(b=>b.dismissal)].entries()){
    const btn=controls.nth(i)
    if(!expected.length){assert.ok(await btn.isDisabled());continue}
    await btn.click()
    assert.equal(await box.locator('details').evaluate(el=>el.scrollTop),0)
    const more=box.getByRole('button',{name:/Show more/})
    while(await more.count())await more.click()
    const actual=await box.locator('article small').allTextContents()
    assert.deepEqual(actual.map(t=>Number(t.split('#').at(-1))),expected.map(b=>b.seq))
    console.log(i,expected.length,'matched HTTP history')
  }
  await page.waitForFunction(end=>Number(sessionStorage.getItem('krikbuzz:demo:confirmed'))>end,from+n)
  assert.equal(await controls.first().innerText(),'All '+n)
  console.log('Live play advanced beyond the fixed recap',from+n)
}finally{await browser.close()}
