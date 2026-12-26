import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'

const origin=new URL(process.argv[2]).origin
const windows=[
  ['16','--require-compression','--reconnect'],
  ['16','--plain'],
  ['24','--require-compression'],
  ['60','--require-compression','--reconnect']
]
const failures=[]
for(const args of windows){
  const name=args.join(' ')
  console.log('50 clients, live balls and options:',name)
  const result=spawnSync(process.execPath,[fileURLToPath(new URL('./probe.ts',import.meta.url)),origin,...args,'--two-hubs'],
    {stdio:'inherit',timeout:240000})
  if(result.error)console.error(result.error)
  if(result.status!==0||result.error)failures.push(name)
}
console.log({windows:windows.length,failures})
if(failures.length)process.exitCode=1
