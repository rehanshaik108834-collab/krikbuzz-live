import express,{type RequestHandler,type ErrorRequestHandler} from 'express'
import type pg from 'pg'
import {credentials,createUser,login,issue,identify,revoke} from './accounts.ts'

export function authorize(db:pg.Pool,admin=false):RequestHandler{
  return async(req,res,next)=>{
    const token=/^Bearer ([\w-]{43})$/i.exec(req.get('Authorization')??'')?.[1]
    const user=token&&await identify(db,token)
    if(!user){res.set('WWW-Authenticate','Bearer').status(401).json({error:'Please sign in.'});return}
    if(admin&&user.role!=='admin'){res.status(403).json({error:'Admin access required.'});return}
    res.locals.user=user
    res.locals.token=token
    next()
  }
}
export function auth(db:pg.Pool){
  const router=express.Router()
  const attempts=new Map<string,number[]>()
  const windowMs=60000
  const cleanup=setInterval(()=>{
    for(const [key,list] of attempts)if(list.at(-1)!<=Date.now()-windowMs)attempts.delete(key)
  },windowMs)
  cleanup.unref()
  router.use((_,res,next)=>{res.set('Cache-Control','no-store');next()})
  router.use(express.json({limit:'4kb'}))
  for(const action of ['signup','login']){
    router.post('/'+action,async(req,res)=>{
      const signup=action==='signup'
      const input=credentials(req.body,signup)
      if(!input){res.status(400).json({error:'Use a valid email, an 8–128 character password and a name of up to 60 characters for signup.'});return}
      const now=Date.now()
      for(const [key,limit] of [['ip:'+req.ip,40],[action+':'+input.email,10]] as const){
        const list=(attempts.get(key)??[]).filter(t=>t>now-windowMs)
        if(list.length>=limit){
          res.set('Retry-After',String(Math.ceil((list[0]+windowMs-now)/1000))).status(429).json({error:'Too many attempts. Try again in a minute.'})
          return
        }
        list.push(now)
        attempts.set(key,list)
      }
      const user=signup?await createUser(db,input):await login(db,input)
      if(!user){res.status(signup?409:401).json({error:signup?'Email already registered.':'Incorrect email or password.'});return}
      res.json(await issue(db,user))
    })
  }
  router.get('/me',authorize(db),(_,res)=>{res.json({user:res.locals.user})})
  router.post('/logout',authorize(db),async(_,res)=>{
    await revoke(db,res.locals.token)
    res.sendStatus(204)
  })
  const failure:ErrorRequestHandler=(err,_,res,_next)=>{
    const status=[400,413,415].includes(err.status)?err.status:500
    res.status(status).json({error:status===500?'Account service unavailable.':'Invalid request body.'})
  }
  router.use(failure)
  return router
}
