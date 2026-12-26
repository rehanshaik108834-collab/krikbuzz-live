import {rotation,teams} from './teams.ts'

export interface Ball {
  type:'ball'; matchId:'demo'; seq:number; cycle:number; innings:number; target:number|null
  event:string; added:number; legal:boolean; legalBalls:number; runs:number; wickets:number
  ended:boolean; over:number; overs:string; rate:number|null; generatedAt:number
  batter:number; partner:number; bowler:number; striker:number; nonStriker:number
  bat:number; wide:number; noBall:number; bye:number; legBye:number
  dismissal:string|null; freeHit:boolean; nextFreeHit:boolean; result:string|null
}
export function overs(n:number){return Math.floor(n/6)+'.'+n%6}

export function deliveryLabel(b:Ball){
  const count=(n:number,unit:string)=>n+' '+unit+(n===1?'':'s')
  return b.dismissal?'Wicket, '+b.dismissal:b.wide?count(b.wide,'wide'):
    [b.noBall?'No-ball':'',b.bye?count(b.bye,'bye'):b.legBye?count(b.legBye,'leg bye'):
      b.bat?count(b.bat,'run'):b.noBall?'':'Dot ball'].filter(Boolean).join(', ')
}

function sample(random:()=>number,over:number,free:boolean) {
  const n=random()
  if(n<.035)return 'Wd'
  if(n<.055)return ['Nb','Nb','Nb1','Nb4','NbB1'][Math.floor(random()*5)]
  if(n<.07)return 'Lb'
  if(n<.08)return 'B'
  if(!free && n<.14)return 'W'
  if(n<.35)return '0'
  if(n<.66)return '1'
  if(n<.77)return '2'
  if(n<.78)return '3'
  return n<(over>=9 ? .88 : .93)?'4':'6'
}

export function next(prev?:Ball, forced?:string, random=Math.random):Ball {
  const reset=!prev || prev.ended
  const innings=reset ? (prev?.innings===1?2:1) : prev.innings
  const cycle=(prev?.cycle??0)+Number(reset && innings===1)
  const target=innings===1?null:reset?prev!.runs+1:prev.target
  const before=reset?0:prev.legalBalls
  const over=Math.floor(before/6)+1
  const batter=reset?0:prev.striker
  const partner=reset?1:prev.nonStriker
  const freeHit=!reset && prev.nextFreeHit
  let event=forced??sample(random,over,freeHit)
  // An immediate penalty can finish the chase before any other runs count.
  if(target){
    const need=target-(reset?0:prev.runs)
    if(need===1 && /^(Nb|Wd)/.test(event))event=event.slice(0,2)
    const running=/^(Nb)?(B|Lb)?([123])$/.exec(event)
    if(running)event=event.slice(0,-1)+Math.min(need-Number(!!running[1]),+running[3])
    if(/^Wd[234]$/.test(event))event='Wd'+Math.min(need,+event.slice(2))
  }
  if(!/^(?:[012346]|W|Wd[1-5]?|Nb(?:[012346]|(?:Lb|B)[1-4])?|Lb[1-4]?|B[1-4]?)$/.test(event))
    throw Error('Unsupported event '+event)
  const out=event==='W'
  if(out && freeHit)throw Error('Invalid free-hit dismissal')
  const wide=event.startsWith('Wd')?Number(event.slice(2)||1):0
  const noBall=Number(event.startsWith('Nb'))
  const contact=noBall?event.slice(2):event
  const bye=contact.startsWith('B')?Number(contact.slice(1)||1):0
  const legBye=contact.startsWith('Lb')?Number(contact.slice(2)||1):0
  const bat=Number(contact)||0
  const legal=!wide&&!noBall
  const legalBalls=before+Number(legal)
  const added=bat+wide+noBall+bye+legBye
  const runs=(reset?0:prev.runs)+added
  const wickets=(reset?0:prev.wickets)+Number(out)
  const ended=legalBalls===60 || wickets===10 || (target!==null && runs>=target)
  let striker=batter,nonStriker=partner
  if(!ended){
    if(out)striker=wickets+1
    const crossed=(added-noBall-Number(wide>0))%2===1
    const overEnd=legal && legalBalls%6===0
    if(crossed!==overEnd)[striker,nonStriker]=[partner,striker]
  }
  let result=null
  if(ended && target!==null){
    const margin=target-1-runs
    result=margin===0?'Match tied':margin>0?
      teams[0].name+' won by '+margin+' run'+(margin===1?'':'s'):
      teams[1].name+' won by '+(10-wickets)+' wicket'+(wickets===9?'':'s')
  }
  return {type:'ball',matchId:'demo',seq:(prev?.seq??0)+1,cycle,innings,target,event,added,legal,
    legalBalls,runs,wickets,ended,over,overs:overs(legalBalls),rate:legalBalls?+(runs*6/legalBalls).toFixed(2):null,
    generatedAt:Date.now(),batter,partner,bowler:rotation[over-1],striker,nonStriker,
    bat,wide,noBall,bye,legBye,dismissal:out?['Bowled','Caught','LBW'][Math.floor(random()*3)]:null,
    freeHit,nextFreeHit:!ended && (!!noBall || (freeHit&&!legal)),result}
}
