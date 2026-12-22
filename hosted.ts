import {choices} from './commentary.ts'
import {infer} from './workers.ts'
import type {Ball} from './score.ts'

export const rule='Pick the best cricket commentary. Return only its number.'
export const numbered=(lines:string[])=>lines.map((s,i)=>i+1+'. '+s).join('\n')
export type Caption={line:string,source:'local'|'granite'}
export function fallback(ball:Ball):Caption{
  const lines=choices(ball)
  return {line:lines[ball.seq%lines.length],source:'local'}
}
export async function caption(ball:Ball,request=infer){
  const lines=choices(ball)
  const offset=ball.seq%lines.length
  const options=lines.slice(offset).concat(lines.slice(0,offset))
  const result=await request(rule,numbered(options),5)
  const line=options.find((_,i)=>String(i+1)===result.text)
  const verified:Caption=line?{line,source:'granite'}:fallback(ball)
  return {verified,cost:result.cost}
}

// Single simulator writer. Debit before requesting so a crash cannot erase usage.
export function dispatcher(reserve:()=>Promise<boolean>,refund:(cost:number)=>Promise<void>,request=infer,now=Date.now){
  let busy=false, retryAt=0, failures=0
  return async(ball:Ball):Promise<Caption>=>{
    if(busy||now()<retryAt)return fallback(ball)
    busy=true
    try{
      if(!await reserve())return fallback(ball)
      const {verified,cost}=await caption(ball,request)
      if(cost!==null)await refund(cost)
      failures=0
      return verified
    }catch(error){
      const restricted=error instanceof Error&&/\b(401|403|429)\b/.test(error.message)
      const delay=restricted?60000:Math.min(60000,2000*2**Math.min(failures,5))
      failures++
      retryAt=now()+delay
      return fallback(ball)
    }finally{busy=false}
  }
}
