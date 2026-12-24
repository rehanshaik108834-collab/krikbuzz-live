import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'

// Only use the isolated loopback Compose project. Never accept a remote target.
const docker=(...args)=>execFileSync('docker',args,{encoding:'utf8',timeout:30000}).trim()
const web='kb-g1-web-1',db='kb-g1-db-1'
for(const name of [web,db]){
  assert.equal(docker('inspect','--format','{{index .Config.Labels "com.docker.compose.project"}}',name),'kb-g1')
}
const restarts=()=>Number(docker('inspect','--format','{{.RestartCount}}',web))
const sql=q=>docker('exec',db,'psql','-U','postgres','-XAtq','-v','ON_ERROR_STOP=1','-c',q)
const previous=restarts()
const before=Number(sql('select max(seq) from demo_balls'))
assert.ok(before>0)
// Block inserts past the eight-second statement timeout. The transaction
// releases its own lock even if the test process is interrupted.
sql('begin; lock table demo_balls in share mode; select pg_sleep(12); rollback')
const url='https://localhost:18444/api/matches/demo/balls?since='+before
let passed=false
for(let i=0;i<30;i++){
  await wait(1000)
  const response=await fetch(url,{signal:AbortSignal.timeout(2000)}).catch(()=>null)
  if(!response?.ok)continue
  const {balls}=await response.json()
  if(balls.length<3)continue
  assert.ok(restarts()>previous)
  for(const [index,b] of balls.entries())assert.equal(b.seq,before+index+1)
  assert.equal(sql('select count(*)=max(seq) from demo_balls'),'t')
  console.log({before,after:balls.at(-1).seq,restarts:restarts()-previous})
  passed=true
  break
}
assert.ok(passed,'Writer failed to resume after a blocked transaction')
