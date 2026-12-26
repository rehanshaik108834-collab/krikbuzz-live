import assert from 'node:assert/strict'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const page=await browser.newPage({viewport:{width:360,height:800},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.setDefaultTimeout(20000)
  const origin=process.env.TEST_ORIGIN
  await page.goto(origin)
  await page.locator('.signal.on').waitFor()
  await page.locator('nav').getByText('Ask').click()
  async function ask(action){
    const pending=page.waitForResponse(r=>r.url().endsWith('/ask')&&r.request().method()==='POST')
    if(typeof action==='string'){
      await page.locator('#question').fill(action)
      await page.locator('#question').press('Enter')
    }else await action.press('Enter')
    const res=await pending
    assert.equal(res.status(),200)
    const reply=await res.json()
    await page.locator('.reply').first().locator('p').getByText(reply.answer,{exact:true}).waitFor()
    return reply
  }
  const top=await ask('Who is the top scorer?')
  const box=page.locator('.ask-focus')
  await box.waitFor()
  assert.ok(await page.locator('.reply').first().evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('.ask-focus').getBoundingClientRect().top))
  assert.ok(top.context&&top.players.length)
  assert.ok((await box.innerText()).includes('#'+top.throughSeq))
  for(const width of [320,390,768,1024,1440]){
    await page.setViewportSize({width,height:810})
    assert.deepEqual(await page.evaluate(()=>[document.documentElement,...document.querySelectorAll('.ask,.ask-focus,.ask-chips,.reply')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className)),[])
  }
  await page.waitForTimeout(3000)
  const button=name=>box.getByRole('button',{name,exact:true})
  const selected=top.players[0]
  const middle=await ask(button(top.players.length>1?selected:'Sixes'))
  assert.equal(middle.throughSeq,top.throughSeq)
  assert.ok(middle.follow&&middle.answer.includes(selected))
  const end=await ask(button('Strike rate'))
  assert.ok(end.follow&&end.answer.includes(selected))
  assert.equal(end.throughSeq,top.throughSeq)
  assert.equal(end.remaining,0)
  await button('New question').click()
  await box.waitFor({state:'hidden'})
  await page.locator('.continue-ask').last().press('Enter')
  await box.waitFor()
  assert.ok((await box.innerText()).includes('#'+top.throughSeq))
  assert.deepEqual(errors,[])
  console.log({through:top.throughSeq,selected,answer:end.answer,quota:end.remaining})
}finally{await browser.close()}
