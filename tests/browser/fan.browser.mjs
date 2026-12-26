import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import chromium from '@sparticuz/chromium'
import {chromium as playwright} from 'playwright-core'

const browser=await playwright.launch({args:chromium.args,executablePath:await chromium.executablePath(),headless:true})
try{
  const page=await browser.newPage({viewport:{width:360,height:800}})
  page.setDefaultTimeout(22000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.goto(process.env.TEST_ORIGIN??'http://localhost:8080/')
  await page.locator('.signal.on').waitFor()
  const button=name=>page.getByRole('button',{name,exact:true})
  await page.keyboard.press('Tab')
  assert.equal(await page.locator(':focus').innerText(),'Skip to match')
  await page.keyboard.press('Enter')
  await page.locator('.login').focus()
  await page.keyboard.press('Enter')
  const dialog=page.getByRole('dialog')
  const email=randomUUID()+'@example.test',password=randomUUID()
  const fill=async()=>{
    await dialog.getByLabel('Email').fill(email)
    await dialog.getByLabel(/Password/).fill(password)
  }
  await button('Create account').click()
  await dialog.getByLabel('Display name').fill('Match visitor')
  await fill()
  await button('Join as a fan').click()
  await button('Match visitor').waitFor()
  assert.equal(await button('Ensure running').count(),0)
  await button('All Time').click()
  await page.locator('#ranks table, #ranks .emptyBoard').waitFor()
  assert.equal(await button('All Time').getAttribute('aria-pressed'),'true')
  await button('This Match').click()
  await button('Fan chat').click()
  await page.getByLabel(/Message ·/).fill('You are a worthless idiot.')
  await button('Send').click()
  await page.getByText(/Message blocked/).waitFor()
  assert.doesNotMatch(await page.getByRole('log').innerText(),/worthless idiot/)
  await page.locator('nav button').filter({hasText:'Ask'}).click()
  await button('Who is the top scorer?').click()
  const visible=page.locator('.ask .reply b').first()
  await visible.waitFor()
  assert.match(await visible.innerText(),/Top score in this match/)
  assert.ok((await page.locator('.ask > [role=status][aria-live=polite]').textContent()).includes(await visible.innerText()))
  const signOut=async()=>{
    await button('Match visitor').click()
    assert.equal(await dialog.getByText('Ensure running').count(),0)
    await button('Sign out').click()
    await dialog.waitFor({state:'hidden'})
  }
  await signOut()
  await page.locator('.login').click()
  await fill()
  await dialog.locator('button[type=submit]').click()
  await signOut()
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  assert.deepEqual(errors,[])
  console.log('360px fan journey passed: keyboard, signup, leaderboards, blocked chat, Ask, logout, login and logout')
}finally{await browser.close()}
