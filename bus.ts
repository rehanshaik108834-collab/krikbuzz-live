import {Redis} from 'ioredis'

export const channel='demo:events'
export function broker(url:string){
  const redis=new Redis(url,{
    enableOfflineQueue:false,maxRetriesPerRequest:0,connectTimeout:3000,
    retryStrategy:n=>Math.min(n*200,2000)
  })
  redis.on('error',()=>{}) // Connection transitions below avoid per-command log storms.
  redis.on('close',()=>console.warn('Redis disconnected, using the delivery log'))
  redis.on('ready',()=>console.log('Redis connected'))
  return redis
}

export function publisher(url:string|undefined,local:(data:string,pace?:boolean)=>void){
  if(!url)return local
  const client=broker(url)
  return (data:string,_pace?:boolean)=>{
    // Never hold up a tick or replay stale events from a client-side Redis queue.
    if(client.status==='ready')void client.publish(channel,data).catch(()=>{})
  }
}
