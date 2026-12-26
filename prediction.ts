import type {Ball} from './score.ts'

export const buckets=['0-5','6-10','11+'] as const
export type Bucket=typeof buckets[number]
export type Window={cycle:number,innings:number,over:number}
export type PickResult=Window & {settledSeq?:number|null,id:string,bucket:Bucket,status:'pending'|'scored'|'void',
  points:number|null,actualRuns:number|null,actualBucket:Bucket|null,reason:string|null}
export type Entry={userId:string,name:string,points:number,rank:number,played:number,exact:number}
export function upcoming(b:Ball):Window{
  if(!b.ended&&b.over<10)return {cycle:b.cycle,innings:b.innings,over:b.over+1}
  return {cycle:b.cycle+Number(b.innings===2),innings:3-b.innings,over:1}
}
export function runsBucket(runs:number){return buckets[runs<=5?0:runs<=10?1:2]}
export function points(pick:Bucket,actual:Bucket){
  return [10,3,0][Math.abs(buckets.indexOf(pick)-buckets.indexOf(actual))]
}
export function settlement(b:Ball,history:Ball[]){
  const complete=b.legal&&b.legalBalls%6===0
  if(!complete&&!b.ended)return null
  let runs=b.added
  for(let i=history.length-1;i>=0;i--){
    const prev=history[i]
    if(prev.cycle!==b.cycle||prev.innings!==b.innings||prev.over!==b.over)break
    runs+=prev.added
  }
  return {runs,actual:complete?runsBucket(runs):null}
}

type RangeStats={played:number,exact:number,adjacent:number,points:number}
export type PickStats={played:number,exact:number,current:number,best:number,ranges?:Partial<Record<Bucket,RangeStats>>,form?:number[]}
