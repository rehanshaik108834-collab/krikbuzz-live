import express,{type ErrorRequestHandler} from 'express'
import type pg from 'pg'
import {createHash,randomUUID} from 'node:crypto'
import {authorize} from './auth.ts'
import {infer,model,questionInput,questionRule} from '../ai/workers.ts'
import {needsPlan,plannerInput,plannerRule} from '../ai/analysis-plan.ts'
import {scope} from '../ai/grounding.ts'
import {analyse,isFollowUp,wantsTool,toolInput,toolRule} from '../ai/analyst.ts'
import {bowling} from '../ai/cricket-tools.ts'
import {turns} from '../ai/turns.ts'
import {teams} from '../cricket/teams.ts'
import type {Ball} from '../cricket/score.ts'

const period=600000
export function limiter(){
  const groups=new Map<string,number[]>()
  let cleanup=0
  return (key:string,network:string,limit:number,now=Date.now())=>{
    if(now>=cleanup){
      for(const [id,values] of groups)if(values.at(-1)!<=now-period)groups.delete(id)
      cleanup=now+period
    }
    const recent=(id:string)=>(groups.get(id)??[]).filter(t=>t>now-period)
    const individual=recent(key),shared=recent(network)
    const reset=Math.max(individual.length>=limit?individual[0]+period:0,shared.length>=120?shared[0]+period:0)
    if(reset)return {remaining:0,retry:Math.ceil((reset-now)/1000)}
    groups.set(key,[...individual,now])
    groups.set(network,[...shared,now])
    return {remaining:limit-individual.length-1,retry:0}
  }
}

async function interpret(pool:pg.Pool,q:string){
  if(process.env.WORKERS_FREE_ASK!=='yes')return null
  const day=new Date().toISOString().slice(0,10)
  const debit=await pool.query('insert into ask_budget values($1,2) on conflict(day) do update set used=ask_budget.used+2 where ask_budget.used<=798',[day])
  if(!debit.rowCount)return null
  const usePlan=scope(q)==='UNKNOWN'&&needsPlan(q)
  const result=wantsTool(q)?await infer(toolRule,toolInput(q),16,fetch,model,'ask'):
    usePlan?await infer(plannerRule,plannerInput(q),32,fetch,model,'ask'):
    await infer(questionRule,questionInput(q),8,fetch,model,'ask')
  if(result.cost!==null)await pool.query('update ask_budget set used=used-2+$2 where day=$1',[day,result.cost])
  return result.text
}

export async function ask(pool:pg.Pool,history:()=>Ball[]){
  await pool.query('create table if not exists ask_budget(day date primary key, used numeric not null)')
  const router=express.Router()
  const authenticate=authorize(pool)
  const consume=limiter()
  const conversations=turns()
  // Cache only model instructions, never a score or a player's identity.
  const plans=new Map<string,Promise<string|null>>()
  function lookup(question:string){
    const key=createHash('sha256').update(question).digest('base64url')
    const cached=plans.get(key)
    if(cached)return cached
    const value=interpret(pool,question).catch(()=>null).then(label=>{
      if(!label||!/^[A-Z]+(?: [A-Z]+){0,2}$/.test(label)){
        plans.delete(key)
        return null
      }
      return label
    })
    if(plans.size>=512)plans.delete(plans.keys().next().value!)
    plans.set(key,value)
    return value
  }
  // Parallel first requests without a cookie share a provisional guest identity.
  const guestLimits=new Map<string,{key:string,until:number}>()
  const guests=new Map<string,{id:string,until:number}>()
  router.use((_,res,next)=>{res.set('Cache-Control','no-store');next()})
  router.post('/',(req,res,next)=>req.get('authorization')===undefined?next():authenticate(req,res,next),
    express.json({limit:'4kb'}),async(req,res)=>{
      const q=req.body?.question
      if(typeof q!=='string'||!q.trim()||q.length>240||/[\p{Cc}\p{Cf}\p{Cs}]/u.test(q)){
        res.status(400).json({error:'Ask one question of up to 240 characters.'});return
      }
      const token=req.body?.context
      if(token!==undefined&&(typeof token!=='string'||!/^[0-9a-f-]{36}$/.test(token))){
        res.status(400).json({error:'Invalid follow-up. Start a new question.'});return
      }
      const network='ip:'+req.ip
      const user=res.locals.user
      let key='fan:'+user?.id
      let owner=key
      if(!user){
        const cookie=/(?:^|;\s*)askGuest=([0-9a-f-]{36})(?:;|$)/.exec(req.headers.cookie??'')?.[1]
        if(cookie){
          owner='guest:'+cookie
          const limit=guestLimits.get(cookie)
          key=limit&&limit.until>Date.now()?limit.key:owner
        }
        else{
          const now=Date.now()
          for(const [id,limit] of guestLimits)if(limit.until<=now)guestLimits.delete(id)
          for(const [ip,guest] of guests)if(guest.until<=now)guests.delete(ip)
          const entry=guests.get(network)??{id:randomUUID(),until:now+2000}
          guests.set(network,entry)
          // Parallel requests share only the initial throttle, never a conversation.
          const guest=randomUUID()
          owner='guest:'+guest
          res.cookie('askGuest',guest,{httpOnly:true,sameSite:'strict',path:'/api/matches/demo/ask',secure:req.secure})
          key='guest:'+entry.id
        }
      }
      const follow=token&&isFollowUp(q)
      const previous=follow?conversations.read(owner,token):undefined
      if(follow&&!previous){
        res.status(409).json({error:'This snapshot expired. Ask a new question about the live match.'});return
      }
      const {remaining,retry}=consume(key,network,user?20:3)
      if(retry){
        res.set('Retry-After',String(retry)).status(429).json({remaining,error:'Question limit reached.'})
        return
      }
      if(!user&&owner!==key)guestLimits.set(owner.slice(6),{key,until:Date.now()+period})
      const live=history().slice()
      const label=previous&&/^(?:and|what about|how about|(?:the )?same for) (?:mumbai(?: waves)?|delhi(?: kings)?)[?.!]*$/i.test(q.trim())?null:await lookup(q.trim())
      const {rows,subject,...reply}=analyse(q,label,live,previous)
      const context=subject?conversations.save(owner,{rows,subject}):undefined
      res.json({...reply,remaining,context,team:subject?.calculation&&subject.side?teams[subject.side-1].name:undefined,players:subject?.names,role:subject?(bowling(subject.metric)?'bowling':'batting'):undefined})
    })
  const failure:ErrorRequestHandler=(err,_,res,_next)=>{
    const status=[400,413,415].includes(err.status)?err.status:503
    res.status(status).json({error:status===503?'Match data unavailable.':'Invalid question body.'})
  }
  router.use(failure)
  return router
}
