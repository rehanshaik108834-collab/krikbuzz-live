import assert from 'node:assert/strict'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

// Load a finished match into an isolated offline tab so results stay reproducible
// even if the live demo has just started the first over.
const origin=process.env.TEST_ORIGIN??'http://localhost:8080'
const [{lastSeq}]=await (await fetch(origin+'/api/matches')).json()
const {balls}=await (await fetch(origin+'/api/matches/demo/balls?since='+Math.max(0,lastSeq-512))).json()
const end=balls.findLast(b=>b.result)
assert.ok(end,'Need a completed match')
const rows=balls.filter(b=>b.cycle===end.cycle)
assert.equal(rows[0].innings,1)
const innings=[1,2].map(i=>rows.filter(b=>b.innings===i))
const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const context=await browser.newContext({viewport:{width:320,height:780}})
  const page=await context.newPage()
  page.setDefaultTimeout(12000)
  await page.goto(origin)
  await page.locator('.signal.on').waitFor()
  await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
  await context.setOffline(true)
  await page.locator('.notice').waitFor()
  await page.evaluate(data=>localStorage.setItem('krikbuzz:demo:score:v1',JSON.stringify(data)),rows)
  await page.reload({waitUntil:'domcontentloaded'})
  await page.locator('nav').getByText('Scorecard').click()
  assert.ok(await page.locator('.progress').evaluate(el=>el.open))
  await page.locator('.progress summary').press('Enter')
  assert.ok(await page.locator('.progress input').isHidden())
  await page.locator('.progress summary').press('Enter')
  const slider=page.locator('.progress input')
  const plot=page.locator('.plot svg')
  await plot.scrollIntoViewIfNeeded()
  const rect=await plot.boundingBox()
  await page.mouse.move(rect.x+rect.width*.31,rect.y+rect.height/2)
  await page.locator('.plot-tip').waitFor()
  await page.mouse.click(rect.x+rect.width*.31,rect.y+rect.height/2)
  await page.mouse.move(0,0)
  assert.equal(await slider.inputValue(),String(Math.min(15,end.legalBalls)))
  await page.locator('.scrub button').click()
  assert.equal(await slider.inputValue(),String(end.legalBalls))
  const sum=part=>part.reduce((n,b)=>n+b.added,0)
  const wickets=part=>part.filter(b=>b.dismissal).length
  const pct=(n,d)=>d?Math.round(100*n/d)+'%':'—'
  await slider.press('Home')
  for(let i=0;i<=end.legalBalls;i++){
    if(i)await slider.press('ArrowRight')
    const labels=await page.locator('.legend strong').allTextContents()
    for(const [index,line] of innings.entries()){
      const part=line.filter(b=>b.legalBalls<=i)
      assert.equal(labels[index].match(/\d+\/\d+/)?.[0],sum(part)+'/'+wickets(part))
    }
  }
  let overs=0
  for(const [index,line] of innings.entries()){
    const chart=page.locator('.chart').nth(1-index)
    const recent=line.filter(b=>b.over>line.at(-1).over-5)
    assert.deepEqual(await chart.locator('dd').allTextContents(),[
      pct(line.reduce((n,b)=>n+(b.bat>=4?b.bat:0),0),sum(line)),
      pct(line.filter(b=>!b.added&&b.legal).length,line.filter(b=>b.legal).length),
      sum(recent)+'/'+wickets(recent)])
    for(let n=1;n<=line.at(-1).over;n++){
      const part=line.filter(b=>b.over===n)
      await chart.getByRole('button',{name:'Inspect over '+n,exact:true}).click()
      const detail=chart.locator('.over-detail')
      assert.deepEqual((await detail.locator('div').first().innerText()).match(/\d+/g).map(Number),[n,sum(part),wickets(part)])
      assert.deepEqual((await detail.locator('em').allTextContents()),part.map(b=>b.event==='0'?'•':b.event))
      overs++
    }
  }
  console.log({cycle:end.cycle,overs,positions:end.legalBalls+1,extras:rows.filter(b=>!b.legal).length})
}finally{await browser.close()}
