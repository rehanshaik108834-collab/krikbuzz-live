import assert from 'node:assert/strict'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'
import {createRequire} from 'node:module'
const require=createRequire(import.meta.url)
const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const page=await browser.newPage({reducedMotion:'reduce'})
  await page.addInitScript({path:require.resolve('axe-core/axe.min.js')})
  await page.goto(process.env.TEST_ORIGIN)
  await page.locator('.signal.on').waitFor()
  const seen=new Set()
  for(const width of [320,1280]){
    await page.setViewportSize({width,height:800})
    for(const view of ['Commentary','Scorecard','Ask','Fan chat','Account','Alerts','Offline Scoreboard']){
      if(view==='Account')await page.locator('.login').click()
      else if(view==='Alerts'||view==='Offline Scoreboard'){
        await page.getByRole('button',{name:view,exact:true}).click()
        await page.locator('.device-tools section:visible').waitFor()
      }
      else await page.locator('nav').getByText(view,{exact:true}).click()
      const result=await page.evaluate(async()=>{
        await document.fonts.ready
        const {violations,incomplete}=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']}})
        return {violations:violations.map(v=>[v.id,v.nodes.map(n=>[n.target.join(' '),n.failureSummary])]),review:incomplete.map(v=>v.id)}
      })
      console.log(width,view,JSON.stringify(result.review))
      for(const [id,nodes] of result.violations)for(const [target,reason] of nodes){
        const key=id+' '+target.replaceAll(/:nth-child\(\d+\)/g,'')
        if(!seen.has(key))console.log(key,reason?.replaceAll('\n',' ').slice(0,205))
        seen.add(key)
      }
      if(['Account','Alerts','Offline Scoreboard'].includes(view))await page.keyboard.press('Escape')
    }
  }
  assert.equal(seen.size,0,'Review automated accessibility findings')
}finally{await browser.close()}
