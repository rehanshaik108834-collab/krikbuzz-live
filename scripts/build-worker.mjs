import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const files=['/','/hairline-034f4bf.js','/app.webmanifest','/icon-180.png','/icon-192.png','/icon-512.png',
  ...readdirSync('dist/assets').map(name=>'/assets/'+name)]
const worker=readFileSync('src/client/worker.js','utf8')
const hash=createHash('sha256').update(worker)
for(const path of files)hash.update(path).update(readFileSync(path==='/'?'dist/index.html':'dist'+path))
const name='krikbuzz-shell-'+hash.digest('hex').slice(0,16)
writeFileSync('dist/sw.js','const version='+JSON.stringify(name)+', files='+JSON.stringify(files)+'\n'+worker)
