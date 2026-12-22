import {aws,inspectAccount} from './aws-check.mjs'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

assert.equal(process.argv[2],'--create-mumbai-demo')
const plan=inspectAccount()
assert.ok(plan.creditsUSD>=50,'Review remaining credit headroom')
const ec2=(...args)=>aws(plan.region,'ec2',...args)
const name='krikbuzz-live'
const tags=type=>'ResourceType='+type+',Tags=[{Key=Name,Value='+name+'}]'
const list=(resource,query)=>ec2('describe-'+resource,'--filters','Name=tag:Name,Values='+name,'--query',query)
assert.equal(list('instances','Reservations[].Instances[].InstanceId').length,0,'Instance already exists')
assert.equal(list('addresses','Addresses[].AllocationId').length,0,'Address already exists')
const image=ec2('describe-images','--owners','099720109477','--filters',
  'Name=name,Values=ubuntu/images/hvm-ssd-gp3/ubuntu-noble-24.04-amd64-server-*',
  'Name=free-tier-eligible,Values=true','Name=state,Values=available','--query','sort_by(Images,&CreationDate)[-1].ImageId')
assert.match(image??'',/^ami-[0-9a-f]+$/)
const key=execFileSync('docker',['run','--rm','--network','none','-v','kb-ec2-key:/keys','kb-gcloud-cli',
  'bash','-ec',`test -f /keys/demo || ssh-keygen -q -t ed25519 -N '' -f /keys/demo; cat /keys/demo.pub`],{encoding:'utf8'})
ec2('import-key-pair','--key-name',name,'--public-key-material',Buffer.from(key).toString('base64'),'--tag-specifications',tags('key-pair'))
const {GroupId}=ec2('create-security-group','--group-name',name,'--description','Krikbuzz HTTPS and ACME','--tag-specifications',tags('security-group'))
ec2('authorize-security-group-ingress','--group-id',GroupId,'--ip-permissions',
  ...[80,443].map(p=>'IpProtocol=tcp,FromPort='+p+',ToPort='+p+',IpRanges=[{CidrIp=0.0.0.0/0}]'))
const vm=ec2('run-instances','--image-id',image,'--instance-type','t3.small','--count','1',
  '--key-name',name,'--security-group-ids',GroupId,'--no-associate-public-ip-address',
  '--credit-specification','CpuCredits=standard','--metadata-options','HttpTokens=required,HttpPutResponseHopLimit=1',
  '--block-device-mappings','DeviceName=/dev/sda1,Ebs={VolumeSize=30,VolumeType=gp3,Encrypted=true,DeleteOnTermination=true}',
  '--tag-specifications',tags('instance'),tags('volume'),'--client-token','krikbuzz-demo-202612')
const id=vm.Instances[0].InstanceId
console.log('Created one instance, waiting for running state')
ec2('wait','instance-running','--instance-ids',id)
const address=ec2('allocate-address','--domain','vpc','--tag-specifications',tags('elastic-ip'))
ec2('associate-address','--instance-id',id,'--allocation-id',address.AllocationId)
console.log('Reserved',address.PublicIp)
