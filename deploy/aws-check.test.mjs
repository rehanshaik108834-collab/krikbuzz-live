import {test} from 'node:test'
import assert from 'node:assert/strict'
import {review,inspectAccount} from './aws-check.mjs'
const example={accountPlanType:'FREE',accountPlanStatus:'ACTIVE',
  accountPlanRemainingCredits:{unit:'USD',amount:100},accountPlanExpirationDate:'2027-02-01T00:00:00+05:30'}
const now=Date.parse('2026-12-22')
test('hosting includes all of 31 January IST',()=>{
  assert.equal(review(example,now).creditsUSD,100)
  assert.throws(()=>review({...example,accountPlanExpirationDate:'2027-01-31T23:59:59+05:30'},now))
  assert.throws(()=>review(example,Date.parse('2027-02-01')))
})
test('unknown or depleted credits fail closed',()=>{
  for(const amount of [undefined,0,-1,'100',Infinity])
    assert.throws(()=>review({...example,accountPlanRemainingCredits:{unit:'USD',amount}},now))
  assert.throws(()=>review({...example,accountPlanExpirationDate:'invalid'},now))
})
test('unconfirmed Free Plan stops before EC2',()=>{
  for(const changes of [{accountPlanType:'PAID'},{accountPlanStatus:'EXPIRED'},{accountPlanStatus:'NOT_STARTED'}]){
    const calls=[]
    assert.throws(()=>inspectAccount((...args)=>{calls.push(args);return {...example,...changes}}))
    assert.deepEqual(calls,[['us-east-1','freetier','get-account-plan-state']])
  }
})
test('requires eligible compute and a default subnet using only read operations',()=>{
  const check=(types,zones)=>inspectAccount((region,service,action)=>{
    if(action==='get-account-plan-state')return {...example,accountPlanExpirationDate:'2099-01-01'}
    assert.equal(region,'ap-south-1')
    assert.equal(service,'ec2')
    if(action==='describe-instance-types')return types
    assert.equal(action,'describe-subnets')
    return zones
  })
  assert.throws(()=>check([],[]),/eligibility/)
  assert.throws(()=>check(['t3.small'],[]),/subnet/)
  assert.equal(check(['t3.small'],['ap-south-1a']).creditsUSD,100)
})
