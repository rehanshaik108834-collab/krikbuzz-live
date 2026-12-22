const outcomes = ['0','0','0','1','1','1','1','2','2','4','4','6','W','Wd','Nb','Lb','B']
export function next(prev?:Ball, event=outcomes[Math.floor(Math.random()*outcomes.length)]):Ball {
  const reset=!prev || prev.ended
  const innings=reset ? (prev?.innings===1?2:1) : prev.innings
  const cycle=(prev?.cycle??0)+Number(reset && innings===1)
  const target=innings===1?null:reset?prev!.runs+1:prev.target
  const legal=event!=='Wd' && event!=='Nb'
  const before=reset?0:prev.legalBalls
  const legalBalls=before+Number(legal)
  const added=event==='W'?0:Number.isNaN(+event)?1:+event
  const runs=(reset?0:prev.runs)+added
  const wickets=(reset?0:prev.wickets)+Number(event==='W')
  const ended=legalBalls===60 || wickets===10 || (target!==null && runs>=target)
  return {type:'ball',matchId:'demo',seq:(prev?.seq??0)+1,cycle,innings,target,event,added,legal,
    legalBalls,runs,wickets,ended,over:Math.floor(before/6)+1,
    overs:Math.floor(legalBalls/6)+'.'+legalBalls%6,
    rate:legalBalls?+(runs*6/legalBalls).toFixed(2):null,generatedAt:Date.now()}
}
export interface Ball {
  type:'ball';matchId:'demo';seq:number;cycle:number;innings:number;target:number|null;
  event:string;added:number;legal:boolean;legalBalls:number;runs:number;wickets:number;
  ended:boolean;over:number;overs:string;rate:number|null;generatedAt:number
}
