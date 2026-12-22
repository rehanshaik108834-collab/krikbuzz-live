import express,{type ErrorRequestHandler} from 'express'
import type pg from 'pg'
import {authorize} from './auth.ts'
import {classify,cleanMessage,verdict} from './moderate.ts'
import {writer} from './picks.ts'

export type Message={id:string,userId:string,name:string,text:string,sentAt:string}
export async function setupChat(pool:pg.Pool){
  await pool.query(`
    create table if not exists demo_chat(
      id bigint generated always as identity primary key,
      user_id uuid not null references users,
      body text not null check(char_length(body) between 1 and 280),
      sent_at timestamptz not null default clock_timestamp());
    create table if not exists chat_attempts(
      user_id uuid not null references users on delete cascade,
      attempted_at timestamptz not null default clock_timestamp());
    create index if not exists chat_attempt_user on chat_attempts(user_id,attempted_at);
    create table if not exists chat_budget(day date primary key, used numeric not null);
  `)
}

// Lock one fan across tabs and sessions. No database lock is held during inference.
async function reserve(pool:pg.Pool,id:string){
  const db=await pool.connect()
  try{
    await db.query('begin')
    await db.query('select id from users where id=$1 for update',[id])
    await db.query("delete from chat_attempts where user_id=$1 and attempted_at<=clock_timestamp()-interval '10 seconds'",[id])
    const {rows:[{count,retry}]}=await db.query(`select count(*)::int,
      greatest(1,ceil(extract(epoch from min(attempted_at)+interval '10 seconds'-clock_timestamp()))) as retry
      from chat_attempts where user_id=$1`,[id])
    if(count>=5){
      await db.query('commit')
      return {retry:String(retry)}
    }
    await db.query('insert into chat_attempts(user_id) values($1)',[id])
    const day=new Date().toISOString().slice(0,10)
    const debit=await db.query(`insert into chat_budget values($1,2)
      on conflict(day) do update set used=chat_budget.used+2 where chat_budget.used<=1998`,[day])
    await db.query('commit')
    return {day:debit.rowCount?day:null}
  }catch(e){
    await db.query('rollback')
    throw e
  }finally{db.release()}
}

const fields='id,user_id as "userId",body as text,sent_at as "sentAt"'
export function chat(pool:pg.Pool,broadcast:(message:Message)=>void){
  const router=express.Router()
  const publish=writer()
  router.use((_,res,next)=>{res.set('Cache-Control','no-store');next()})
  router.get('/',async(_,res)=>{
    const result=await pool.query(`select c.*,u.name from
      (select ${fields} from demo_chat order by id desc limit 50) c
      join users u on u.id=c."userId" order by c.id`)
    res.json({messages:result.rows})
  })
  router.post('/',authorize(pool),express.json({limit:'4kb'}),async(req,res)=>{
    const text=cleanMessage(req.body?.text)
    if(!text){res.status(400).json({error:'Write one line of 1–280 characters.'});return}
    const {id,name}=res.locals.user
    const unavailable=()=>res.status(503).json({error:'Moderation unavailable. Message withheld.'})
    if(process.env.WORKERS_FREE_CHAT!=='yes'){unavailable();return}
    const slot=await reserve(pool,id)
    if(slot.retry){
      res.set('Retry-After',slot.retry).status(429).json({error:'Five attempts per 10 seconds. Please wait.'})
      return
    }
    if(!slot.day){unavailable();return}
    const result=await classify(text).catch(()=>null)
    if(!result){unavailable();return}
    if(result.cost!==null)await pool.query('update chat_budget set used=used-2+$2 where day=$1',[slot.day,result.cost])
    const status=verdict(text,result.text)
    if(status===422){res.status(422).json({error:'Message blocked. Keep it respectful.'});return}
    if(status!==200){unavailable();return}
    const message=await publish(async()=>{
      const saved=await pool.query('insert into demo_chat(user_id,body) values($1,$2) returning '+fields,[id,text])
      const value={...saved.rows[0],name}
      broadcast(value)
      return value
    })
    res.json({message})
  })
  const failure:ErrorRequestHandler=(err,_,res,_next)=>{
    const status=[400,413,415].includes(err.status)?err.status:503
    res.status(status).json({error:status===503?'Chat unavailable.':'Invalid message body.'})
  }
  router.use(failure)
  return router
}
