import {execFileSync} from 'node:child_process'
import {pathToFileURL} from 'node:url'

const deadline=Date.parse('2027-02-01T00:00:00+05:30')
export function review(plan,now=Date.now()){
  if(plan?.accountPlanType!=='FREE'||plan.accountPlanStatus!=='ACTIVE')
    throw Error('Active AWS Free Plan required')
  const expiry=Date.parse(plan.accountPlanExpirationDate)
  if(!(expiry>=deadline && expiry>now))throw Error('Check expiry through 31 January IST')
  const credits=plan.accountPlanRemainingCredits
  if(credits?.unit!=='USD'||!Number.isFinite(credits.amount)||credits.amount<=0)
    throw Error('Positive USD credit balance required')
  return {creditsUSD:credits.amount,expiry:new Date(expiry).toISOString()}
}

export function aws(region,...args){
  const result=execFileSync('docker',['run','--rm','-v','kb-aws:/root/.aws',
    'public.ecr.aws/aws-cli/aws-cli@sha256:e07188145126632ca45119edb68b75d58d1892d208eb5700b3ac669c1f0b5991',
    '--no-cli-pager','--region',region,'--output','json',...args],{encoding:'utf8',stdio:['ignore','pipe','inherit']})
  return result.trim()?JSON.parse(result):null
}

export function inspectAccount(run=aws){
  const plan=review(run('us-east-1','freetier','get-account-plan-state'))
  const ec2=(...args)=>run('ap-south-1','ec2',...args)
  const types=ec2('describe-instance-types','--instance-types','t3.small',
    '--query','InstanceTypes[?FreeTierEligible].InstanceType')
  if(!types?.includes('t3.small'))throw Error('Check Mumbai t3.small eligibility')
  const subnets=ec2('describe-subnets','--filters','Name=default-for-az,Values=true',
    'Name=state,Values=available','--query','Subnets[].AvailabilityZone')
  if(!subnets?.length)throw Error('No available default subnet')
  return {...plan,region:'ap-south-1',zones:subnets}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  console.log(inspectAccount())
  console.log('Review estimated VM, storage, IPv4 and traffic costs against remaining credits before launching.')
}
