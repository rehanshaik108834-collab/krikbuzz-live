import {overs,type Ball} from './score.ts'
import {teams} from './teams.ts'

function figures(n:number,d:number){
  return d ? Number((n/d).toFixed(2)) : null
}

// Build both innings from the current contest only. Never write a second score ledger.
export function scorecard(history:Ball[]){
  return [1,2].flatMap(innings=>{
    const balls=history.filter(b=>b.innings===innings)
    const last=balls.at(-1)
    if(!last)return []
    const team=teams[innings-1],field=teams[2-innings]
    const batting=team.players.map(p=>({...p,runs:0,balls:0,fours:0,sixes:0,status:'Did not bat'}))
    const bowling=field.players.map(p=>({...p,balls:0,runs:0,wickets:0,wides:0,noBalls:0,maidens:0,used:false}))
    const extras={wide:0,noBall:0,bye:0,legBye:0}
    const falls=[],partnerships=[]
    const overTotals=Array.from({length:last.over},()=>({runs:0,charged:0,balls:0,wickets:0}))
    let runs=0,legal=0
    for(const b of balls){
      const bat=batting[b.batter],bow=bowling[b.bowler],over=overTotals[b.over-1]
      batting[b.partner].status=bat.status='Not out'
      bat.runs+=b.bat
      bat.balls+=Number(!b.wide)
      bat.fours+=Number(b.bat===4)
      bat.sixes+=Number(b.bat===6)
      bow.used=true
      bow.balls+=Number(b.legal)
      bow.wides+=b.wide
      bow.noBalls+=b.noBall
      const charged=b.bat+b.wide+b.noBall
      bow.runs+=charged
      over.charged+=charged
      over.runs+=b.added
      over.balls+=Number(b.legal)
      if(b.legal && over.balls===6 && !over.charged)bow.maidens++
      extras.wide+=b.wide
      extras.noBall+=b.noBall
      extras.bye+=b.bye
      extras.legBye+=b.legBye
      runs+=b.added
      legal+=Number(b.legal)
      if(b.dismissal){
        bow.wickets++
        over.wickets++
        bat.status=b.dismissal+' · '+bow.name
        falls.push({name:bat.name,score:b.runs,wicket:b.wickets,overs:b.overs})
      }
      if(b.dismissal || b===last){
        partnerships.push({pair:[bat.name,batting[b.partner].name],runs,balls:legal})
        runs=legal=0
      }
    }
    if(!last.ended)batting[last.striker].status=batting[last.nonStriker].status='Not out'
    return [{team:team.name,innings,runs:last.runs,wickets:last.wickets,overs:last.overs,extras,
      batting:batting.map(p=>({...p,strikeRate:figures(p.runs*100,p.balls),onStrike:!last.ended&&p.id===last.striker})),
      bowling:bowling.filter(p=>p.used).map(p=>({...p,overs:overs(p.balls),economy:figures(p.runs*6,p.balls)})),
      falls,partnerships,overTotals}]
  })
}
export type Card=ReturnType<typeof scorecard>
