// Generated with an explicit allowlist of this build's public resources.
// Let old tabs keep their matching worker until they close.
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(version).then(cache=>cache.addAll(files.map(path=>new Request(path,{cache:'reload'})))))
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const name of await caches.keys()){
      if(name.startsWith('krikbuzz-shell-')&&name!==version)await caches.delete(name)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const req=event.request
  const url=new URL(req.url)
  if(req.method!=='GET'||url.origin!==self.location.origin||req.headers.has('Authorization'))return
  const path=url.pathname==='/index.html'?'/':url.pathname
  if(!files.includes(path))return
  event.respondWith(caches.open(version).then(async cache=>(await cache.match(path))||fetch(req)))
})
