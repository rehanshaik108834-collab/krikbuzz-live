// Install the whole offline shell before taking over from the previous build.
self.addEventListener('install',event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(version)
    // Vite's content hashes change on edits. Reuse those downloads when
    // available while explicitly refreshing the HTML and unversioned files.
    await cache.addAll(files.map(path=>new Request(path,{cache:path.startsWith('/assets/')?'default':'reload'})))
    await self.skipWaiting()
  })())
})

async function updateTab(tab){
  const url=new URL(tab.url)
  if(url.origin!==self.location.origin||!['/','/index.html'].includes(url.pathname))return
  // Older releases have no update listener. Only those releases need a navigation.
  const channel=new MessageChannel()
  const handled=await new Promise(resolve=>{
    const timeout=setTimeout(()=>resolve(false),3000)
    channel.port1.onmessage=()=>{clearTimeout(timeout);resolve(true)}
    tab.postMessage({type:'shell-ready',files},[channel.port2])
  })
  channel.port1.close()
  if(!handled)void tab.navigate(tab.url).catch(()=>{})
}

self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    const previous=(await caches.keys()).filter(k=>k.startsWith('krikbuzz-shell-')&&k!==version)
    await self.clients.claim()
    if(previous.length){
      const tabs=await self.clients.matchAll({type:'window'})
      await Promise.allSettled(tabs.map(updateTab))
      await Promise.all(previous.map(k=>caches.delete(k)))
    }
  })())
})

async function documentResponse(req){
  try{
    const response=await fetch(req,{cache:'no-store',signal:AbortSignal.timeout(4000)})
    if(response.ok)return response
  }catch{}
  return (await caches.open(version)).match('/')
}
self.addEventListener('fetch',event=>{
  const req=event.request
  const url=new URL(req.url)
  if(req.method!=='GET'||url.origin!==self.location.origin||req.headers.has('Authorization'))return
  const path=url.pathname==='/index.html'?'/':url.pathname
  if(!files.includes(path))return
  if(path==='/'&&req.mode==='navigate'){
    event.respondWith(documentResponse(req))
    return
  }
  event.respondWith(caches.open(version).then(async cache=>(await cache.match(path))||fetch(req)))
})
self.addEventListener('push',event=>{
  if(!event.data)return
  const {title,body,seq}=event.data.json()
  event.waitUntil(self.registration.showNotification(title,{
    body,tag:'demo-wicket-'+seq,icon:'/icon-192.png'
  }))
})
self.addEventListener('notificationclick',event=>{
  event.notification.close()
  event.waitUntil((async()=>{
    const tabs=await self.clients.matchAll({type:'window'})
    const match=tabs.find(tab=>new URL(tab.url).pathname==='/')
    if(match)return match.focus()
    return self.clients.openWindow('/')
  })())
})
