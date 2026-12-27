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
  // Match a separate copy. Preserve the original message for contextual AI review.
  const words=text.normalize('NFKC').toLowerCase().replace(/\p{Cf}/gu,'')
    .replace(/[’']/g,'').replace(/0/g,'o').replace(/1/g,'i').replace(/@/g,'a')
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim()
    .replace(/\b(?:youre|ur)\b/g,'you are').replace(/\bu\b/g,'you').replace(/\br\b/g,'are')
  if(/\b(?:kill yourself|go die|fuck you)\b/.test(words))return true
  // Keep criticism of a shot and questions about frustration out of this veto.
  const targeted=words.replace(/\b(?:you|tu|tum|aap)(?: (?:are|ho|hai|hain|h))?(?: an?)?(?: (?:worthless|complete|total|so|such a|really|bilkul|ek))* /g,'# ')
  if(/# (?:idiot|moron|loser|stupid|dumb|paa?ga+l|be[wv]ak(?:oo?|u)f|chutiya|gadha|nalayak|imbecile)\b/.test(targeted))return true
  if(/# (?:crazy|insane|mad+)\b(?! (?:at|about|with|for|over|after|because|shot|six|catch|bowling|batting|fan|fans|good|skills)\b)/.test(targeted))return true
  if(/\byou are a monster$/.test(words))return true
  return /\b(?:paa?ga+l|be[wv]ak(?:oo?|u)f|chutiya|gadha) (?:hai|hain|h|ho) (?:kya|tu|tum|aap)\b/.test(words)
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
