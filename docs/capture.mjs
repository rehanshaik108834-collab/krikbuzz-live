// Run in the browser test image with the docs directory mounted at /capture.
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
try{
  // One anonymous page avoids recording signed-in details or other tabs.
  const page=await browser.newPage({viewport:{width:1440,height:970},reducedMotion:'reduce'})
  await page.goto('https://krikbuzz-13-205-161-132.sslip.io/',{waitUntil:'domcontentloaded'})
  await page.locator('.signal.on').waitFor({timeout:20000})
  await page.evaluate(()=>document.fonts.ready)
  for(const [name,width,height] of [['desktop',1440,970],['mobile',390,844]]){
    await page.setViewportSize({width,height})
    await page.locator('.signal.on').waitFor()
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    for(const label of ['Alerts','Offline Scoreboard']){
      await page.getByRole('button',{name:label,exact:true}).waitFor()
    }
    await page.screenshot({path:'/capture/'+name+'.png',animations:'disabled'})
    console.log(name,(await page.locator('.hero').innerText()).slice(0,140))
  }
}finally{await browser.close()}
