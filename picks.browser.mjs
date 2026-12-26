import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const page=await browser.newPage({viewport:{width:320,height:760},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(16000)
  const button=name=>page.getByRole('button',{name,exact:true})
  await page.goto(process.env.TEST_ORIGIN??'http://localhost:8080')
  await page.locator('.signal.on').waitFor()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  assert.equal(await page.locator(':focus').innerText(),'Skip to prediction')
  await page.keyboard.press('Enter')
  assert.equal(await page.locator(':focus').getAttribute('id'),'predict')
  await button('6–10').press('Space')
  await page.locator('.lock').press('Enter')
  const dialog=page.getByRole('dialog')
  await button('Create account').click()
  await dialog.getByLabel('Display name').fill('Pick review')
  await dialog.getByLabel('Email').fill(randomUUID()+'@example.test')
  await dialog.getByLabel(/Password/).fill(randomUUID())
  await button('Join as a fan').press('Enter')
  await dialog.waitFor({state:'hidden'})
  assert.equal(await page.locator(':focus').getAttribute('id'),'predict')
  await page.locator('.pick-log summary').press('Enter')
  await page.getByText('Choose a range and lock your first pick.').waitFor()
  // Avoid a nearly closed window during a live run.
  await page.waitForFunction(()=>document.querySelectorAll('.hero .empty').length>=2,null,{timeout:25000})
  await button('6–10').press('Space')
  const response=page.waitForResponse(r=>r.url().endsWith('/predictions')&&r.request().method()==='POST')
  await button('Lock 6–10 runs').press('Enter')
  const pick=await (await response).json()
  assert.equal(pick.bucket,'6-10')
  await page.locator('.locked').waitFor()
  await page.getByText('Awaiting result',{exact:true}).waitFor()
  assert.equal(await page.locator(':focus').getAttribute('id'),'pick-title')
  // Optional second scenario: let the server settle the pick while the tab has no network.
  const disconnect=process.env.TEST_AWAY==='yes'
  if(disconnect){
    const from=await page.evaluate(()=>sessionStorage.getItem('krikbuzz:demo:confirmed'))
    assert.ok(from)
    await page.context().setOffline(true)
    await page.locator('.notice').waitFor()
    const deadline=Date.now()+75000
    for(;;){
      assert.ok(Date.now()<deadline,'Pick did not settle during disconnect')
      await new Promise(resolve=>setTimeout(resolve,2000))
      const {balls}=await (await fetch(new URL('/api/matches/demo/balls?since='+from,page.url()))).json()
      if(balls.some(b=>b.cycle===pick.cycle&&b.innings===pick.innings&&
        (b.ended||b.over===pick.over&&b.legal&&b.legalBalls%6===0)))break
    }
    await page.context().setOffline(false)
    const recap=page.locator('.recap')
    await recap.locator('summary').click()
    assert.match(await recap.locator('summary').innerText(),/\d+s away/)
    await recap.getByText('Your predictions while away').waitFor()
    const personal=await recap.locator('.moment').filter({hasText:'Your predictions'}).innerText()
    assert.ok(personal.includes('Over '+pick.over)&&personal.includes('Picked 6-10'))
    console.log(personal)
    // Offline mode unmounts the prediction rail, so open its fresh history disclosure.
    if(!await page.locator('.pick-log').evaluate(el=>el.open))await page.locator('.pick-log summary').click()
  }
  const card=page.locator('.result-card')
  await card.waitFor({timeout:75000})
  const result=await card.innerText()
  assert.ok(result.includes('Over '+pick.over))
  assert.ok(result.includes('Your pick 6-10'))
  const scored=!result.includes('Void')
  const exact=result.includes('Exact')
  if(scored)assert.match(result,/\+(3|10) pts/)
  if(scored){
    const pts=exact?'10':'3'
    assert.equal(await page.locator('.recent-form li').first().innerText(),pts)
    assert.deepEqual(await page.locator('.pick-split tbody tr').nth(1).locator('td').allTextContents(),
      [exact?'1/1':'0/1',exact?'0':'1',pts])
  }
  assert.deepEqual(await page.locator('.pick-log dd').allTextContents(),[scored?exact?'100%':'0%':'—',exact?'1':'0',exact?'1':'0'])
  await page.route('**/leaderboard?scope=all',route=>route.fulfill({status:503,body:'{}'}),{times:1})
  await button('All Time').press('Enter')
  await button('Retry rankings').waitFor()
  assert.equal(await card.innerText(),result)
  await button('Retry rankings').press('Enter')
  const rank=page.locator('.personal-rank')
  await rank.waitFor()
  if(scored)assert.match(await rank.innerText(),/Your rank #\d+/)
  for(const width of [320,390,768,1024,1440]){
    await page.setViewportSize({width,height:780})
    assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.predict,.ranks,.pick-log')].filter(el=>el.scrollWidth>el.clientWidth+1).map(el=>el.className)),[])
  }
  assert.deepEqual(errors,[])
  console.log(result,await rank.innerText())
  await page.locator('.login').click()
  await button('Sign out').click()
  await dialog.waitFor({state:'hidden'})
  assert.equal(await page.locator('.pick-log').count(),0)
  assert.equal(await page.getByText('Your predictions while away').count(),0)
}finally{await browser.close()}
