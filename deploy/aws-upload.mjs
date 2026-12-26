import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import {isIPv4} from 'node:net'
import assert from 'node:assert/strict'
import {aws,review} from './aws-check.mjs'

export async function upload(args,revision,input){
  review(aws('us-east-1','freetier','get-account-plan-state'))
  const ec2=(...cmd)=>aws('ap-south-1','ec2',...cmd)
  const instances=ec2('describe-instances','--filters','Name=tag:Name,Values=krikbuzz-live',
    'Name=instance-state-name,Values=running','--query','Reservations[].Instances[]')
  assert.equal(instances.length,1)
  const vm=instances[0]
  assert.equal(vm.KeyName,'krikbuzz-live')
  assert.ok(isIPv4(vm.PublicIpAddress))
  const group=vm.SecurityGroups.find(g=>g.GroupName==='krikbuzz-live').GroupId
  const output=ec2('get-console-output','--latest','--instance-id',vm.InstanceId).Output
  const fingerprint=output?.match(/256 (SHA256:[a-zA-Z0-9+/]+) [^\n]+\(ED25519\)/)?.[1]
  assert.ok(fingerprint,'Host fingerprint unavailable in EC2 console')
  const source=(await (await fetch('https://checkip.amazonaws.com',{signal:AbortSignal.timeout(10000)})).text()).trim()
  assert.ok(isIPv4(source))
  const rule=ec2('authorize-security-group-ingress','--group-id',group,'--protocol','tcp',
    '--port','22','--cidr',source+'/32').SecurityGroupRules[0].SecurityGroupRuleId
  try{
    execFileSync('docker',[...args,'-v','kb-ec2-key:/keys:ro','kb-gcloud-cli',
      'bash','/deploy/aws-upload.sh',vm.PublicIpAddress,revision,fingerprint],
      {input,stdio:['pipe','inherit','inherit'],timeout:900000})
  }finally{
    ec2('revoke-security-group-ingress','--group-id',group,'--security-group-rule-ids',rule)
    console.log('Temporary SSH rule removed')
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  assert.ok(['--probe','--paired','--admin-check','--hub-status','--backup','--verify-timer'].includes(process.argv[2]))
  await upload(['run','--rm','-i','--mount','type=bind,source='+resolve('deploy')+',target=/deploy,readonly'],
    process.argv[2].slice(2),['--hub-status','--backup','--verify-timer'].includes(process.argv[2])?'':readFileSync(process.argv[2]==='--admin-check'?'deploy/admin-check.mjs':'scripts/probe.ts'))
}
