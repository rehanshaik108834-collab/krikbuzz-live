import type {Centre,Delivery} from './recovery.ts'
import {scorecard} from '../cricket/card.ts'

export const storageKey='krikbuzz:demo:score:v1'
export function loadSaved():Centre|undefined{
  try{
    const raw=localStorage.getItem(storageKey)
    if(!raw)return
    const current:Delivery[]=JSON.parse(raw)
    if(!Array.isArray(current)||current[0]?.innings!==1)return
    const last=current.at(-1)!
    if(!current.every((b,i)=>b.type==='ball'&&b.matchId==='demo'&&b.cycle===last.cycle&&
      Number.isSafeInteger(b.seq)&&(!i||b.seq===current[i-1].seq+1)&&
      [1,2].includes(b.innings)&&[b.striker,b.nonStriker,b.batter,b.partner,b.bowler].every(id=>Number.isInteger(id)&&id>=0&&id<=10)&&
      Number.isFinite(b.generatedAt)&&Number.isInteger(b.over)&&b.over>0&&b.over<=10))return
    scorecard(current)
    return {current,recent:current.slice(-100).reverse()}
  }catch{return}
}
export function persistScore(current:Delivery[]){
  try{
    localStorage.setItem(storageKey,JSON.stringify(current))
    return true
  }catch{return false}
}
