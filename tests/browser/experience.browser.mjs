import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage'],headless:true})
try{
  for(const mobile of [true,false]){
    const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},isMobile:mobile,hasTouch:mobile})
    const cdp=await page.context().newCDPSession(page)
    if(mobile){
      await cdp.send('Network.enable')
      await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:200000,uploadThroughput:95000})
      await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
    }
    await page.addInitScript(()=>{
      window.measurements={lcp:0,events:[],tasks:[],cls:0}
      const m=window.measurements
      let start=-Infinity,previous=-Infinity,shift=0
      for(const type of ['largest-contentful-paint','event','layout-shift','longtask']){
        new PerformanceObserver(list=>{
          for(const e of list.getEntries()){
            if(type==='largest-contentful-paint')m.lcp=e.startTime
            if(type==='event'&&e.interactionId)m.events.push(e.duration)
            if(type==='longtask')m.tasks.push(e.duration)
            if(type==='layout-shift'&&!e.hadRecentInput){
              if(e.startTime-previous>1000||e.startTime-start>5000){start=e.startTime;shift=0}
              previous=e.startTime
              shift+=e.value
              m.cls=Math.max(m.cls,shift)
            }
          }
        }).observe({type,buffered:true,durationThreshold:16})
      }
    })
    await page.goto(process.env.TEST_ORIGIN)
    await page.locator('.signal.on').waitFor()
    const ready=await page.evaluate(()=>Math.round(performance.now()))
    const startup=await page.evaluate(()=>performance.getEntriesByType('resource').filter(r=>r.name.includes('/demo/centre?compact=1')).map(r=>r.transferSize))
    assert.equal(startup.length,1,'A cold visit should request one match snapshot')
    await page.evaluate(()=>document.fonts.ready)
    for(const view of ['Scorecard','Ask','Fan chat','Commentary']){
      await page.locator('nav').getByText(view,{exact:true}).click()
      await page.waitForTimeout(400)
    }
    const metrics=await page.evaluate(()=>window.measurements)
    assert.ok(metrics.lcp>0,'Missing LCP')
    console.log(JSON.stringify({mobile,readyMs:ready,startupBytes:startup[0],lcpMs:Math.round(metrics.lcp),cls:+metrics.cls.toFixed(4),
      slowestInteractionMs:metrics.events.length?Math.max(...metrics.events):null,longestTaskMs:Math.max(0,...metrics.tasks)}))
    await page.close()
  }
}finally{await browser.close()}
