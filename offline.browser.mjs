import assert from 'node:assert/strict'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const context=await browser.newContext({viewport:{width:390,height:844}})
  const page=await context.newPage()
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  page.setDefaultTimeout(15000)
  await context.addInitScript(()=>{
    window.SpeechRecognition=class {
      start(){
        if(window.denyVoice)this.onerror({error:'not-allowed'})
        else {
          if(!this.continuous||!this.interimResults)throw Error('Incomplete recognition mode')
          window.mic=this
          if(!window.resumed)this.onresult({results:[[{transcript:'Who'}]]})
        }
      }
      stop(){this.onend()}
      abort(){}
    }
  })
  let sentQuestions=0
  page.on('request',request=>{if(request.url().endsWith('/ask'))sentQuestions++})
  await page.goto(process.env.TEST_ORIGIN ?? 'http://localhost:8080/')
  const live=page.locator('.signal.on')
  await live.waitFor()
  const alerts=page.getByRole('button',{name:'Alerts',exact:true})
  const offline=page.getByRole('button',{name:'Offline Scoreboard',exact:true})
  // Allow the release suite to verify the previous public build while rollout is pending.
  const combined=page.getByRole('button',{name:'Wicket alerts and offline access'})
  const legacy=page.url().startsWith('https://krikbuzz-13-205-161-132.sslip.io/')&&await combined.isVisible()
  const tools=legacy?combined:offline
  const widths=[320,360,390,480,768,861,1024,1280]
  await tools.click()
  await page.getByText('Offline scorecard ready').waitFor()
  if(await page.getByText('How to install').isVisible()){
    await page.getByText('How to install').click()
    await page.getByText(/In Chrome, open/).waitFor()
  }else await page.getByRole('button',{name:'Install app'}).waitFor()
  await tools.click()
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  for(const icon of ['.kicker svg','nav svg:not(.navicon)']){
    const glyph=page.locator(icon)
    assert.equal(await glyph.getAttribute('aria-hidden'),'true')
    assert.ok((await glyph.boundingBox()).width>=14)
  }
  assert.equal(await page.locator('.total small').evaluate(el=>getComputedStyle(el).color),'rgb(240, 246, 255)')
  const paths=await page.evaluate(async()=>{
    const cache=await caches.open((await caches.keys()).find(k=>k.startsWith('krikbuzz-shell-')))
    return (await cache.keys()).map(r=>new URL(r.url).pathname)
  })
  assert.ok(paths.includes('/')&&paths.includes('/app.webmanifest')&&paths.some(p=>p.endsWith('.js'))&&paths.some(p=>p.endsWith('.css')))
  assert.equal(paths.filter(p=>p.endsWith('.woff2')).length,2)
  assert.ok(paths.some(p=>p.endsWith('.svg')))
  assert.ok(paths.every(p=>!p.startsWith('/api')))
  const button=name=>page.getByRole('button',{name,exact:true})
  for(const width of widths){
    await page.setViewportSize({width,height:840})
    if(!legacy){
      const a=await alerts.boundingBox(),b=await offline.boundingBox()
      assert.ok(a.width>=44&&a.height>=44&&b.width>=44&&b.height>=44&&a.y===b.y&&a.x+a.width<=b.x,width+' adjacent controls')
      for(const trigger of [alerts,offline]){
        await trigger.click()
        const panel=page.locator('#'+await trigger.getAttribute('aria-controls'))
        const rect=await panel.boundingBox()
        assert.ok(rect&&rect.x>=0&&rect.x+rect.width<=width,width+' visible panel')
        assert.equal(await page.locator('.device-tools section:visible').count(),1)
        assert.equal(await panel.locator('.device-score').count(),trigger===offline?1:0)
      }
      await page.keyboard.press('Escape')
      assert.ok(await offline.evaluate(el=>document.activeElement===el))
      await alerts.press('Enter')
      await page.locator('#alerts-panel').waitFor()
      await page.locator('.brand').click()
      await page.locator('#alerts-panel').waitFor({state:'hidden'})
    }
    for(const view of ['Commentary','Scorecard','Fan chat','Ask']){
      await page.locator('nav button').filter({hasText:view}).click()
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),width+' '+view)
    }
    const placement=await page.evaluate(()=>{
      const score=document.querySelector('.hero').getBoundingClientRect()
      const pick=document.querySelector('.predict').getBoundingClientRect()
      return innerWidth<=860?pick.top>=score.bottom:pick.left>=score.right
    })
    assert.ok(placement)
  }
  await button('Speak question').click()
  const input=page.locator('#question')
  assert.equal(await input.inputValue(),'Who')
  await page.evaluate(()=>{
    window.mic.onresult({results:[[{transcript:'Who is'}],[{transcript:'the curr'}]]})
    window.mic.onresult({results:[[{transcript:'Who is'}],[{transcript:'the current'}]]})
    window.resumed=true
    window.oldMic=window.mic
    window.mic.onend()
  })
  await page.waitForFunction(()=>window.oldMic!==window.mic)
  await page.waitForTimeout(850)
  await page.evaluate(()=>window.mic.onresult({results:[[{transcript:'batsmen?'}]]}))
  await button('Done').click()
  assert.equal(await input.inputValue(),'Who is the current batsmen?')
  await input.fill('Who are the current batsmen?')
  await page.evaluate(()=>window.oldMic.onresult({results:[[{transcript:'stale'}]]}))
  assert.equal(await input.inputValue(),'Who are the current batsmen?')
  await button('Speak question').click()
  await page.evaluate(()=>window.mic.onresult({results:[[{transcript:'Who is bowling?'}]]}))
  await button('Speak question').waitFor({timeout:6000})
  assert.equal(await input.inputValue(),'Who is bowling?')
  await page.evaluate(()=>{window.denyVoice=true})
  await button('Speak question').click()
  await page.getByText(/Microphone permission denied/).waitFor()
  assert.equal(sentQuestions,0)
  const worker=context.serviceWorkers()[0]
  assert.ok(worker)
  const alert=await worker.evaluate(async()=>{
    let notice
    self.registration.showNotification=async(title,options)=>{notice={title,...options}}
    const event=new Event('push')
    event.data={json:()=>({title:'Wicket!',body:'Bowled',seq:123})}
    event.waitUntil=()=>{}
    self.dispatchEvent(event)
    return notice
  })
  assert.equal(alert.tag,'demo-wicket-123')
  assert.equal(alert.body,'Bowled')
  console.log('Simulated voice, denied permission and push events passed')
  await button('Sign in').click()
  await page.locator('dialog[open]').waitFor()
  await page.keyboard.press('Escape')
  await page.locator('dialog').waitFor({state:'hidden'})
  await button('Scorecard').click()
  await page.locator('.card table').first().waitFor()
  await context.setOffline(true)
  await page.locator('.notice').waitFor()
  await page.getByRole('region',{name:'Saved score',exact:true}).waitFor()
  const before=await page.locator('.card').innerText()
  await page.reload({waitUntil:'domcontentloaded'})
  await page.locator('.notice').waitFor()
  await page.getByRole('region',{name:'Saved score',exact:true}).waitFor()
  await page.evaluate(()=>document.fonts.ready)
  assert.ok(await page.evaluate(()=>document.fonts.check('700 24px "Barlow Condensed"')&&document.fonts.check('16px "DM Sans"')))
  assert.equal(await page.locator('.signal').innerText().then(s=>s.toLowerCase()),'offline')
  assert.equal(await page.locator('.card').innerText(),before)
  if(!legacy){
    await offline.click()
    await button('Open scorecard').click()
    assert.ok(await page.locator('#offline-panel').isHidden())
    assert.ok(await page.locator('#scorecard-tab').evaluate(el=>document.activeElement===el))
  }
  assert.equal(await page.locator('.predict').count(),0)
  await page.waitForTimeout(8200)
  assert.equal(await page.locator('.card').innerText(),before)
  assert.ok(await page.locator('.progress').evaluate(el=>el.open))
  await page.locator('.progress summary').press('Enter')
  assert.ok(await page.locator('.progress input').isHidden())
  await page.locator('.progress summary').press('Enter')
  const slider=page.locator('.progress input')
  if(await slider.isEnabled()){
    await slider.press('Home')
    assert.equal(await slider.inputValue(),'0')
    await page.locator('.progress button').click()
    assert.equal(await slider.inputValue(),await slider.getAttribute('max'))
  }
  const chart=page.locator('.chart').first()
  await chart.getByRole('button',{name:'Inspect over 1',exact:true}).press('Enter')
  assert.match(await chart.locator('.over-detail').innerText(),/Over 1/)
  assert.ok(await chart.locator('.balls em').count())
  await chart.getByText('Follow latest').click()
  for(const width of [320,390,768,1280]){
    await page.setViewportSize({width,height:820})
    assert.ok(await page.locator('.card').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  }
  await page.setViewportSize({width:320,height:780})
  await context.setOffline(false)
  await live.waitFor()
  await page.locator('.recap summary').click()
  const ids=await page.locator('.recap article small').allTextContents()
  const seq=ids.map(x=>Number(x.split('#').pop()))
  assert.ok(seq.length>=3&&seq.every((n,i)=>!i||n===seq[i-1]+1))
  const controls=page.locator('.review-controls button')
  assert.equal(await controls.count(),3)
  for(const i of [1,2,0]){
    const control=controls.nth(i)
    if(await control.isDisabled())continue
    await control.click()
    const expected=Number((await control.innerText()).split(' ').at(-1))
    assert.equal(await page.locator('.recap article').count(),Math.min(30,expected))
    if(i)assert.equal(await page.locator(i===1?'.recap .boundary-row':'.recap .wicket-row').count(),Math.min(30,expected))
  }
  assert.ok(await page.locator('.recap').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
  await button('Dismiss missed deliveries').click()
  assert.equal(await page.locator('.recap').count(),0)
  assert.deepEqual(errors,[])
  console.log({shell:paths.length,widths,splitControls:!legacy,offlineReload:true,seq})
}finally{await browser.close()}
