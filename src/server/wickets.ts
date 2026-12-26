import express,{type ErrorRequestHandler} from 'express'
import type pg from 'pg'
import webpush from 'web-push'
import type {Ball} from '../cricket/score.ts'
import {player,teams} from '../cricket/teams.ts'
import {authorize} from './auth.ts'

const hosts=new Set(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'])
export function subscription(input:any):webpush.PushSubscription|null{
  const endpoint=input?.endpoint
  const {auth,p256dh}=input?.keys??{}
  if(typeof endpoint!=='string'||endpoint.length>1500||
    typeof auth!=='string'||typeof p256dh!=='string'||
    !/^[\w-]{22}$/.test(auth)||!/^B[\w-]{86}$/.test(p256dh))return null
  try{
    const url=new URL(endpoint)
    if(url.protocol!=='https:'||url.username||url.password||url.port||url.search||url.hash||
      !hosts.has(url.hostname)||url.href!==endpoint||url.pathname.length<10)return null
    return {endpoint,keys:{auth,p256dh}}
  }catch{return null}
}

export function payload(b:Ball){
  if(b.event!=='W'||!b.dismissal)return null
  return JSON.stringify({title:'Wicket! '+player(b.innings,b.batter).name+' out',
    body:b.dismissal+' · '+teams[b.innings-1].name+' '+b.runs+'/'+b.wickets+' in '+b.overs+' ov',
    seq:b.seq})
}

export async function notify(pool:pg.Pool,b:Ball,send=webpush.sendNotification){
  const data=payload(b)
  if(!data)return
  await pool.query('delete from wicket_alerts where expires<=now()')
  const {rows}=await pool.query('select endpoint,keys from wicket_alerts where expires>now()')
  async function deliver(){
    while(rows.length){
      const sub=rows.pop()
      try{
        await send(sub,data,{TTL:30,timeout:5000,urgency:'high'})
      }catch(error:any){
        if([404,410].includes(error.statusCode)){
          await pool.query('delete from wicket_alerts where endpoint=$1',[sub.endpoint])
        }else console.warn('Wicket notification failed',b.seq)
      }
    }
  }
  await Promise.all(Array.from({length:Math.min(6,rows.length)},deliver))
}

export async function alerts(pool:pg.Pool){
  await pool.query(`
    create table if not exists wicket_alerts(
      endpoint text primary key,keys jsonb not null,user_id uuid not null references users on delete cascade,
      expires timestamptz not null);
    create table if not exists push_identity(
      id int primary key check(id=1),public_key text not null,private_key text not null)`)
  let identity=(await pool.query('select * from push_identity')).rows[0]
  if(!identity){
    const pair=webpush.generateVAPIDKeys()
    await pool.query('insert into push_identity values(1,$1,$2)',[pair.publicKey,pair.privateKey])
    identity={public_key:pair.publicKey,private_key:pair.privateKey}
  }
  webpush.setVapidDetails(process.env.VAPID_SUBJECT||'https://localhost:8080',identity.public_key,identity.private_key)
  const router=express.Router()
  router.get('/',(_,res)=>{res.json({publicKey:identity.public_key})})
  router.use(express.json({limit:'4kb'}))
  router.post('/',authorize(pool),async(req,res)=>{
    const sub=subscription(req.body)
    if(!sub){res.status(400).json({error:'Invalid subscription.'});return}
    const result=await pool.query(`insert into wicket_alerts values($1,$2,$3,now()+interval '10 minutes')
      on conflict(endpoint) do update set keys=excluded.keys,user_id=excluded.user_id,expires=excluded.expires returning expires`,
      [sub.endpoint,sub.keys,res.locals.user.id])
    res.json(result.rows[0])
  })
  // The browser can revoke its exact subscription after logout.
  router.delete('/',async(req,res)=>{
    const sub=subscription(req.body)
    if(!sub){res.status(400).json({error:'Invalid subscription.'});return}
    await pool.query('delete from wicket_alerts where endpoint=$1 and keys=$2',[sub.endpoint,sub.keys])
    res.sendStatus(204)
  })
  const failure:ErrorRequestHandler=(err,_,res,_next)=>{
    const status=[400,413,415].includes(err.status)?err.status:503
    res.status(status).json({error:status===503?'Alerts unavailable.':'Invalid request body.'})
  }
  router.use(failure)
  return router
}
