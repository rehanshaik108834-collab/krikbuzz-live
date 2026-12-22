import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,unlinkSync,rmdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {parseEnv} from 'node:util'
import assert from 'node:assert/strict'

const [project,mode,confirmation]=process.argv.slice(2)
assert.match(project??'',/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/)
assert.ok(['create','upload','check'].includes(mode))
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
assert.equal(git('status','--porcelain'),'','Commit all changes before packaging')
const revision=git('rev-parse','HEAD')
const files=git('ls-tree','-r','--name-only',revision).split('\n')
assert.ok(files.includes('deploy/install.sh'))
assert.ok(!files.some(path=>/(^|\/)\.env($|\.(?!example$))|\.(pem|key|dump|sql|tar\.gz)$/i.test(path)))
const dir=mkdtempSync(join(tmpdir(),'kb-release-'))
const archive=join(dir,'release.tar.gz')
try{
  git('archive','--format=tar.gz','-o',archive,revision)
  const args=['run','--rm','-i','--mount','type=bind,source='+archive+',target=/release.tar.gz,readonly',
    '--mount','type=bind,source='+resolve('deploy')+',target=/deploy,readonly']
  if(mode==='check'){
    execFileSync('docker',[...args,'--network','none','kb-gcloud-cli','bash','-ec',
      'bash -n /deploy/cloud.sh && bash -n /deploy/install.sh && tar -xzf /release.tar.gz -C /tmp && test -s /tmp/compose.release.yaml && test ! -e /tmp/.env && cmp /deploy/install.sh /tmp/deploy/install.sh'],{stdio:'inherit'})
    console.log('Checked release',revision)
  }else{
    const isAWS=project==='aws-demo'
    if(isAWS)assert.equal(mode,'upload')
    assert.equal(confirmation,isAWS?'--workers-free':'--confirmed-free-trial-and-workers-free')
    const env=parseEnv(readFileSync('.env','utf8'))
    const account=env.CLOUDFLARE_ACCOUNT_ID,token=env.CLOUDFLARE_API_TOKEN
    if(!/^[a-f0-9]{32}$/i.test(account??'')||!/^[\w.-]{20,}$/.test(token??''))throw Error('Check Workers credentials')
    if(isAWS)await (await import('./aws-upload.mjs')).upload(args,revision,account+'\n'+token+'\n')
    else execFileSync('docker',[...args,'-v','kb-gcloud:/root/.config/gcloud','-v','kb-deploy-ssh:/root/.ssh',
      'kb-gcloud-cli','bash','/deploy/cloud.sh',project,revision,mode],{
      input:account+'\n'+token+'\n',stdio:['pipe','inherit','inherit']})
  }
}finally{
  try{unlinkSync(archive)}catch(e){if(e.code!=='ENOENT')throw e}
  rmdirSync(dir)
}
