import assert from 'node:assert/strict'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const origin=process.env.TEST_ORIGIN
  assert.ok(origin)
  const context=await browser.newContext({viewport:{width:390,height:844}})
  const page=await context.newPage()
  page.setDefaultTimeout(15000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    window.violations=[]
    document.addEventListener('securitypolicyviolation',e=>window.violations.push(e.violatedDirective))
  })
  await page.goto(origin)
  await page.locator('.signal.on').waitFor()
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  const figure=page.locator('.figure')
  const pressed=page.locator('.scrubber [aria-pressed=true]')
  const buttons=page.locator('.lenslinks button')
  const open=async i=>{
    await buttons.nth(i).click()
    await figure.locator('svg path').first().waitFor({state:'attached'})
    assert.equal(await figure.getAttribute('data-hairline'),['balls','wicket','scorebook'][i])
    assert.equal(await figure.locator('path.nf').first().evaluate(el=>getComputedStyle(el).fill),'none')
  }
  await open(0)
  const stamp=await page.locator('.stamp').textContent()
  const total=page.locator('.total small')
  const before=await total.textContent()
  const pointer=async (x,y)=>{
    const rect=await figure.boundingBox()
    await page.mouse.move(rect.x+x*rect.width,rect.y+y*rect.height)
  }
  await pointer(.2,.4)
  await page.waitForFunction(()=>document.querySelector('.scrubber [aria-pressed=true]')?.textContent==='1')
  await pointer(.78,.6)
  await page.waitForFunction(()=>document.querySelector('.scrubber [aria-pressed=true]')?.textContent==='6')
  await page.waitForFunction(value=>document.querySelector('.total small').textContent!==value,before)
  assert.equal(await page.locator('.stamp').textContent(),stamp)
  await page.keyboard.press('Escape')
  assert.equal(await buttons.first().evaluate(el=>el===document.activeElement),true)
  await open(1)
  await pointer(.51,.46)
  const falls=await page.locator('.scrubber button').count()
  if(falls){
    await page.locator('.scrubber button').first().click()
    assert.equal(await pressed.textContent(),'1')
    assert.equal(await page.locator('.inspect').count(),1)
  }else assert.equal(await page.locator('.showcase h2').textContent(),'No wickets yet')
  await page.keyboard.press('Escape')
  await open(2)
  assert.equal(await page.locator('.scrubber button').count(),10)
  await page.locator('.scrubber button').first().press('Enter')
  assert.equal(await pressed.textContent(),'1')
  assert.ok(await page.locator('.inspect').count()>0)
  const switcher=page.locator('.stamp button')
  if(await switcher.count()){
    const team=await page.locator('.stamp').textContent()
    await switcher.click()
    assert.notEqual(await page.locator('.stamp').textContent(),team)
    await switcher.click()
  }
  for(const width of [320,360,390,430,768,861,1024,1440]){
    await page.setViewportSize({width,height:800})
    for(let i=0;i<3;i++){
      await page.locator('.lensmodes button').nth(i).click()
      assert.ok(await page.locator('.lens').evaluate(el=>el.scrollWidth<=el.clientWidth+1),width+' mode '+i)
    }
  }
  assert.deepEqual(await page.evaluate(()=>window.violations),[])
  await page.keyboard.press('Escape')
  await context.setOffline(true)
  await page.reload({waitUntil:'domcontentloaded'})
  await page.locator('.notice').waitFor()
  for(let i=0;i<3;i++){await open(i);await page.keyboard.press('Escape')}
  assert.deepEqual(errors,[])
  console.log({stamp,falls,layoutChecks:24,offlineFigures:3,errors})
}finally{await browser.close()}
