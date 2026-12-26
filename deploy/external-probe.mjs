import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {setTimeout as sleep} from 'node:timers/promises'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {aws,review} from './aws-check.mjs'

// Identical checks to the workstation. No local configuration or credentials leave it.
const source=stripTypeScriptTypes(readFileSync('scripts/probe.ts','utf8')).replace(
  "import WebSocket from 'ws'", "import {createRequire} from 'node:module';const WebSocket=createRequire(import.meta.url)('ws')")
const script=`#!/bin/bash
set -eu
exec > /dev/console 2>&1
shutdown -P +8
trap 'echo KB-FINISHED; sleep 40; shutdown -P now' EXIT
echo KB-BOOT
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install --no-install-recommends -y nodejs node-ws >/tmp/packages.log
cat >/tmp/probe.mjs <<'ENDJS'
${source}
ENDJS
echo KB-START
timeout 230 node /tmp/probe.mjs https://krikbuzz-13-205-161-132.sslip.io 60 --two-hubs --reconnect --require-compression
echo KB-PASS`
assert.ok(Buffer.byteLength(script)<16384)
if(process.argv[2]!=='--launch')throw Error('Requires --launch')
assert.ok(review(aws('us-east-1','freetier','get-account-plan-state')).creditsUSD>=50)
const run=(...args)=>aws('ap-southeast-1','ec2',...args)
const type='t3.micro'
assert.ok(run('describe-instance-types','--instance-types',type,'--query','InstanceTypes[?FreeTierEligible].InstanceType').includes(type))
const image=run('describe-images','--owners','099720109477','--filters',
  'Name=name,Values=ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*',
  'Name=free-tier-eligible,Values=true','--query','sort_by(Images,&CreationDate)[-1].ImageId')
assert.match(image,/^ami-[0-9a-f]+$/)
const tag='kb-probe-'+randomUUID()
const group=run('create-security-group','--group-name',tag,'--description','Temporary outbound-only demo verification').GroupId
let id
try{
  const vm=run('run-instances','--image-id',image,'--instance-type',type,'--count','1',
    '--security-group-ids',group,'--associate-public-ip-address','--client-token',tag,
    '--instance-initiated-shutdown-behavior','terminate','--credit-specification','CpuCredits=standard',
    '--metadata-options','HttpTokens=required','--tag-specifications','ResourceType=instance,Tags=[{Key=Name,Value='+tag+'}]',
    '--user-data',script)
  id=vm.Instances[0].InstanceId
  console.log('Singapore probe launched')
  // Console delivery can lag boot and package installation by minutes.
  // Allow a full test and console flush after observing KB-START.
  const launched=Date.now()
  let deadline=launched+240000,testing=false
  for(;;){
    await sleep(12000)
    const output=run('get-console-output','--instance-id',id,'--latest').Output??''
    if(output.includes('KB-FINISHED')||output.includes('KB-PASS')){
      console.log(output.slice(output.lastIndexOf('KB-BOOT')).slice(-1400))
      assert.ok(output.includes('KB-PASS'))
      break
    }
    if(!testing&&output.includes('KB-START')){
      testing=true
      deadline=Math.min(launched+510000,Date.now()+300000)
    }
    if(Date.now()>=deadline)throw Error(testing?'Probe deadline exceeded':'Probe bootstrap deadline exceeded')
    console.log(testing?'Testing':'Bootstrapping')
  }
}finally{
  if(id){
    run('terminate-instances','--instance-ids',id)
    run('wait','instance-terminated','--instance-ids',id)
  }
  run('delete-security-group','--group-id',group)
  console.log('Probe resources removed')
}
