import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(20000)
  const button=name=>page.getByRole('button',{name,exact:true})
  let picks=0
  page.on('request',r=>{if(r.method()==='POST'&&r.url().endsWith('/predictions'))picks++})
  await page.goto(process.env.TEST_ORIGIN||'http://localhost:8080/')
  await page.locator('.signal.on').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  for(const width of [320,360,390,430,768,861,1024,1440]){
    await page.setViewportSize({width,height:850})
    for(const name of ['Commentary','Fan chat','Ask','Scorecard']){
      await page.locator('nav').getByRole('button',{name,exact:true}).click()
      const crowded=await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.stream,.hero,.predict,.card,.chat,.ranks,header')].filter(el=>el.offsetWidth&&el.scrollWidth>el.clientWidth+1).map(e=>e.className||e.tagName))
      assert.deepEqual(crowded,[],width+' '+name+' '+crowded)
      assert.equal(await page.evaluate(()=>document.getAnimations().length),0)
    }
    assert.equal(await page.locator('.chart').first().locator('li').count(),10)
    assert.ok(await page.locator('.chart b').first().evaluate(e=>e.offsetHeight>0))
  }
  console.log('Four views at eight widths with reduced motion and no horizontal overflow')
  await page.setViewportSize({width:360,height:800})
  await button('Commentary').click()
  await page.locator('.stream .older').waitFor({timeout:60000})
  await button('Pause feed').click()
  const first=page.locator('.stream article small').first()
  const previous=await first.textContent()
  await page.waitForTimeout(3000)
  assert.equal(await first.textContent(),previous)
  await page.locator('.reading button').click()
  assert.notEqual(await first.textContent(),previous)
  await page.locator('.stream .older').first().click()
  assert.ok(await page.locator('.stream article').count()>18)
  await button('Return to live feed ↑').click()
  assert.equal(await page.locator('.stream article').count(),18)
  const pick=button('6–10')
  await pick.click()
  assert.equal(picks,0)
  await page.locator('.lock').click()
  const dialog=page.getByRole('dialog')
  await button('Create account').click()
  await dialog.getByLabel('Display name').fill('Match visitor')
  await dialog.getByLabel('Email').fill(randomUUID()+'@example.test')
  await dialog.getByLabel(/Password/).fill(randomUUID())
  await button('Join as a fan').click()
  await dialog.waitFor({state:'hidden'})
  assert.equal(picks,0)
  // An over may have started during sign-in. Choose again for the current open window.
  await page.waitForFunction(()=>document.querySelector('.balls .empty'))
  await pick.click()
  await button('Lock 6–10 runs').click()
  await page.locator('.locked').waitFor()
  assert.equal(picks,1)
  assert.deepEqual(errors,[])
  await page.locator('.login').click()
  await button('Sign out').click()
  await dialog.waitFor({state:'hidden'})
  console.log('Pause, resume, earlier deliveries, guest choice, explicit lock and logout passed')
}finally{await browser.close()}
