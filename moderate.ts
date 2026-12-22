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

// Never turn an unavailable or ambiguous model decision into an approval.
export function verdict(text:string,label:string){
  const status=moderation(label)
  if(status!==200)return status
  const plain=text.toLowerCase().replace(/\p{Cf}/gu,'').replace(/0/g,'o').replace(/1/g,'i')
  return /\b(?:kill yourself|go die|you(?:'re| are)? (?:an? )?(?:idiot|moron|loser)|fuck you)\b/.test(plain)?422:200
}
