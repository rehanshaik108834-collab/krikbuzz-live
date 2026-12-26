export const rule='Pick the best cricket commentary. Return only its number.'
export const numbered=(lines:string[])=>lines.map((s,i)=>i+1+'. '+s).join('\n')
import {readFileSync} from 'node:fs'
import {next} from '../src/cricket/score.ts'
import {infer,model} from '../src/ai/workers.ts'
import {choices} from '../src/ai/commentary.ts'
const indexed=process.argv.includes('--index')
const events=JSON.parse(readFileSync('benchmarks/fixtures.json','utf8'))
for(const engine of indexed?[model]:[model,'@cf/meta/llama-3.2-1b-instruct','@cf/meta/llama-3.2-3b-instruct']){
  for(const {event} of events){
    const options=choices(next(undefined,event,()=>0))
    try{
      const result=indexed?await infer(rule,numbered(options),5):await infer('Cricket commentator. Repeat one option verbatim. No explanation.',options.join('\n'),24,fetch,engine)
      console.log(JSON.stringify({engine,event,...result,valid:indexed?options.some((_,i)=>String(i+1)===result.text):options.includes(result.text)}))
    }catch(e){
      console.log(JSON.stringify({engine,event,error:e instanceof Error?e.message:'error'}))
      if(String(e).includes('HTTP'))break
    }
  }
}
