import {chatRule,infer,model,moderation} from './workers.ts'

export function cleanMessage(value:unknown){
  if(typeof value!=='string')return null
  const text=value.normalize('NFKC').replace(/[\u200b\u2060\ufeff]/gu,'').trim()
  if(!text||Array.from(text).length>280||/[\p{Cc}\p{Cs}\u202a-\u202e\u2066-\u2069]/u.test(text)
    ||!/[^\p{Cf}\p{Z}]/u.test(text))return null
  return text
}

export async function classify(text:string){
  return infer(chatRule,text,8,fetch,model,'chat')
}

// A clear local veto remains effective even when the provider is down.
export function abusive(text:string){
  const plain=text.toLowerCase().replace(/\p{Cf}/gu,'').replace(/0/g,'o').replace(/1/g,'i')
  return /\b(?:kill yourself|go die|you(?:['’]re| are)?\s+(?:an?\s+)?(?:worthless\s+|complete\s+|total\s+)?(?:idiot|moron|loser)|fuck you)\b/.test(plain)
}

export function verdict(text:string,label:string){
  return abusive(text)?422:moderation(label)
}

// Every attempt is separately metered. An unknown cost retains its full debit.
export async function moderate(text:string,debit:()=>Promise<string|null>,
  settle:(day:string,cost:number)=>Promise<void>,request=classify){
  if(abusive(text))return 422
  for(let attempt=0;attempt<2;attempt++){
    const day=await debit()
    if(!day)return 503
    let result
    try{result=await request(text)}
    catch(error){
      const message=error instanceof Error?error.message:''
      if(!/HTTP 5\d\d$|Invalid Workers AI response|fetch failed/.test(message)&&
        !(error instanceof Error&&error.name==='TimeoutError'))return 503
      continue
    }
    if(result.cost!==null)await settle(day,result.cost)
    const status=verdict(text,result.text)
    if(status!==503)return status
  }
  return 503
}
