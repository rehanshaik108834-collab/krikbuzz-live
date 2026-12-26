import {choices} from './commentary.ts'
import {infer} from './workers.ts'
import type {Ball} from '../cricket/score.ts'

import {instruction,fact,render} from './call.ts'
export type Caption={line:string,source:'local'|'granite'|'granite-generated'}
export function fallback(ball:Ball):Caption{
  const lines=choices(ball)
  return {line:lines[ball.seq%lines.length],source:'local'}
}
export async function caption(ball:Ball,request=infer){
  const result=await request(instruction,fact(ball),14)
  const line=render(ball,result.text)
  const verified:Caption=line?{line,source:'granite-generated'}:fallback(ball)
  return {verified,cost:result.cost}
}
// Single simulator writer. Debit before requesting so a crash cannot erase usage.
export function dispatcher(reserve:(day:string)=>Promise<boolean>,refund:(cost:number,day:string)=>Promise<void>,request=infer,now=Date.now,
  report:(reason:string)=>void=()=>{}){
  let retryAllowed=0
  let active=0, retryAt=0, failures=0
  return async(ball:Ball):Promise<Caption>=>{
    const local=(reason:string)=>{report(reason);return fallback(ball)}
    if(active>=8)return local('busy')
    if(now()<retryAt)return local('backoff')
    active++
    try{
      async function attempt(){
        const day=new Date(now()).toISOString().slice(0,10)
        if(!await reserve(day))return local('budget')
        const {verified,cost}=await caption(ball,request)
        if(cost!==null)await refund(cost,day)
        if(verified.source==='local')report('validation')
        failures=0
        return verified
      }
      try{return await attempt()}catch(error){
        // Retry only transient provider failures, once per minute across all balls.
        const transient=error instanceof Error&&(/^Workers AI HTTP 5\d\d$/.test(error.message)||
          error.name==='TimeoutError'||error.message==='fetch failed')
        if(!transient||now()<retryAllowed||now()<retryAt)throw error
        retryAllowed=now()+60000
        return await attempt()
      }
    }catch(error){
      const restricted=error instanceof Error&&/\b(401|403|429)\b/.test(error.message)
      const delay=restricted?60000:Math.min(60000,2000*2**Math.min(failures,5))
      failures++
      retryAt=Math.max(retryAt,now()+delay)
      return local(restricted?'restricted':'failure')
    }finally{active--}
  }
}
