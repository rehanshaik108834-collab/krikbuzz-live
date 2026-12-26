// Operator-only comparison through the same public endpoint. No new hosts.
import {spawn} from 'node:child_process'
import assert from 'node:assert/strict'
const url='https://krikbuzz-13-205-161-132.sslip.io'
let external
function run(name,args){
  const child=spawn(process.execPath,args,{stdio:['ignore','pipe','inherit']})
  let log=''
  child.stdout.setEncoding('utf8').on('data',part=>{
    log+=part
    if(name==='server'&&!external&&log.includes('allSyncedMs')){
      external=run('workstation',['scripts/probe.ts',url,'60','--contract','--two-hubs','--require-compression','--trace'])
    }
  })
  return new Promise(resolve=>child.on('close',code=>{
    console.log(name,log)
    if(code!==0)process.exitCode=1
    const times=new Map()
    for(const row of log.matchAll(/^TIMING (\d+) (\d+) (\d+) (\d+)/gm)){
      const [,seq,min,median,max]=row.map(Number)
      times.set(seq,{min,median,max})
    }
    resolve(times)
  }))
}
const local=await run('server',['deploy/aws-upload.mjs','--paired'])
assert(external,'Server probe did not synchronize')
const remote=await external
const shared=[...remote.keys()].filter(seq=>local.has(seq))
for(const seq of shared){
  const server=local.get(seq),workstation=remote.get(seq)
  if(Math.max(server.max,workstation.max)>750)console.log({seq,server,workstation})
}
console.log({shared:shared.length,first:shared[0],last:shared.at(-1)})
assert.equal(local.size,64)
assert.equal(remote.size,60)
assert(shared.length>=55,'Insufficient overlap')
