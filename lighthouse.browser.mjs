import {launch} from 'chrome-launcher'
import lighthouse from 'lighthouse'
const chrome=await launch({chromePath:'/usr/bin/chromium',chromeFlags:['--headless','--no-sandbox','--disable-dev-shm-usage','--disable-gpu']})
try{
  const {lhr}=await lighthouse(process.env.TEST_ORIGIN,{port:chrome.port,logLevel:'error',onlyCategories:['performance','accessibility'],maxWaitForLoad:30000})
  if(lhr.runtimeError)throw Error(lhr.runtimeError.message)
  const metrics=['first-contentful-paint','largest-contentful-paint','total-blocking-time','cumulative-layout-shift','total-byte-weight','speed-index']
  for(const id of metrics)if(lhr.audits[id].errorMessage)console.log(id,lhr.audits[id].errorMessage)
  console.log(JSON.stringify({performance:lhr.categories.performance.score,accessibility:lhr.categories.accessibility.score,
    metrics:Object.fromEntries(metrics.map(id=>[id,lhr.audits[id].numericValue])),warnings:lhr.runWarnings}))
  for(const {id} of lhr.categories.accessibility.auditRefs)if(lhr.audits[id].score===0)console.log('Review',id)
  if(!Number.isFinite(lhr.categories.performance.score)||!Number.isFinite(lhr.categories.accessibility.score))throw Error('Incomplete Lighthouse audit')
}finally{await chrome.kill()}
