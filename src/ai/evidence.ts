import {scorecard} from '../cricket/card.ts'
import {deliveryLabel,type Ball} from '../cricket/score.ts'
import {player} from '../cricket/teams.ts'

// Build the audit trail from the same frozen match as the answer.
// No question text, model output or later live state enters the calculation.
export function evidence(intent:string,rows:Ball[]){
  const last=rows.at(-1)!
  const current=rows.filter(b=>b.innings===last.innings)
  let selected=current
  const notes:string[]=[]
  const {runs,legalBalls,wickets,target}=last
  const left=60-legalBalls
  const extra=(b:Ball)=>b.added-b.bat
  const total=(key:'wide'|'noBall'|'bye'|'legBye')=>current.reduce((n,b)=>n+b[key],0)
  switch(intent){
    case 'TOP':case 'STRIKE':case 'BOUNDARYLEAD':case 'FAST20':{
      const batters=scorecard(rows).flatMap(c=>c.batting.filter(p=>p.status!=='Did not bat'))
      const reached=new Map<string,number>()
      if(intent==='FAST20'){
        const sums=new Map<string,number>()
        for(const b of rows){
          const name=player(b.innings,b.batter).name
          const n=(sums.get(name)??0)+b.bat
          sums.set(name,n)
          if(n>=20&&!reached.has(name))reached.set(name,b.seq)
        }
      }
      const metric=(p:typeof batters[number])=>intent==='TOP'?p.runs:
        intent==='STRIKE'?(p.balls?p.runs/p.balls:-1):intent==='BOUNDARYLEAD'?p.fours+p.sixes:
        reached.has(p.name)?-rows.filter(b=>b.seq<=reached.get(p.name)!&&!b.wide&&player(b.innings,b.batter).name===p.name).length:-Infinity
      const best=Math.max(...batters.map(metric))
      const winners=batters.filter(p=>metric(p)===best)
      for(const p of winners){
        notes.push(intent==='FAST20'?p.name+' reached 20 in '+(-best)+' balls at #'+reached.get(p.name):
          p.name+' · '+p.runs+' runs off '+p.balls+' balls · '+p.fours+' fours · '+p.sixes+' sixes'+
          (p.balls?' · Strike rate '+(100*(p.runs/p.balls)).toFixed(2):''))
      }
      notes.push(intent==='STRIKE'?'Strike rate = runs ÷ balls faced × 100.':'Only runs off the bat count. Wides do not count as balls faced.')
      selected=rows.filter(b=>{
        const name=player(b.innings,b.batter).name
        return winners.some(p=>p.name===name)&&!b.wide&&(intent!=='FAST20'||b.seq<=reached.get(name)!)
      })
      break
    }
    case 'EXPENSIVE':{
      const overs=scorecard(rows).flatMap(c=>c.overTotals.map((o,i)=>({innings:c.innings,over:i+1,runs:o.runs})))
      const best=Math.max(...overs.map(o=>o.runs))
      selected=rows.filter(b=>overs.some(o=>o.runs===best&&o.innings===b.innings&&o.over===b.over))
      notes.push('All runs including extras, grouped by innings and over. The current over counts so far.')
      break
    }
    case 'BOUNDARIES':case 'FOURS':case 'SIXES':{
      selected=rows.filter(b=>(b.bat===4&&intent!=='SIXES')||(b.bat===6&&intent!=='FOURS'))
      notes.push('Count matching hits off the bat across the match. Extras are excluded.')
      break
    }
    case 'LAST12':case 'SINCEWICKET':case 'PAIR':{
      const start=current.findLast(b=>intent!=='LAST12'?!!b.dismissal:b.legal&&b.legalBalls===legalBalls-12)
      selected=current.filter(b=>b.seq>(start?.seq??0))
      notes.push(runs+' − '+(start?.runs??0)+' = '+(runs-(start?.runs??0))+' runs including extras since '+(start?'#'+start.seq:'the innings began')+'.')
      break
    }
    case 'BATTERS':case 'BOWLER':
      selected=[last]
      notes.push(intent==='BATTERS'?'Batting ends after the latest delivery, including any change of strike.':'Bowler on the most recent delivery.')
      break
    case 'DOTS':case 'MATCHDOTS':
      selected=(intent==='DOTS'?current:rows).filter(b=>b.legal)
      notes.push('Zero-run legal deliveries ÷ all legal deliveries × 100, rounded to the nearest percent. Wides and no-balls are excluded.')
      break
    case 'LEFT':
      notes.push(last.ended?'The innings has ended.':'60 scheduled balls − '+legalBalls+' legal balls bowled.')
      break
    case 'CHASE':
      selected=rows
      notes.push(last.innings===1?'First-innings total plus one sets the target once the innings ends.':
        'First innings '+(target!-1)+' + 1 sets the target. Delhi Kings have scored '+runs+' from '+legalBalls+' legal balls.')
      break
    case 'WICKETS':
      selected=current.filter(b=>b.dismissal)
      notes.push('Count dismissals in innings '+last.innings+'.')
      break
    case 'EXTRAS':
      selected=current.filter(extra)
      notes.push(total('wide')+' wides + '+total('noBall')+' no-balls + '+total('bye')+' byes + '+total('legBye')+' leg byes.')
      break
    case 'RATE':notes.push(runs+' runs × 6 ÷ '+legalBalls+' legal balls.');break
    case 'TARGET':
      selected=rows.filter(b=>b.innings===1)
      notes.push(selected.at(-1)!.runs+' first-innings runs + 1 to win.')
      break
    case 'NEED':case 'REQUIRED':
      notes.push(last.result?'First innings '+(target!-1)+' · Chase '+runs+'/'+wickets:
        target+' target − '+runs+' scored = '+(target!-runs)+' needed'+(intent==='REQUIRED'?' × 6 ÷ '+left+' balls left.':'.'))
      break
    case 'SCORE':notes.push((runs-current.reduce((s,b)=>s+extra(b),0))+' off the bat + '+current.reduce((s,b)=>s+extra(b),0)+' extras · '+legalBalls+' legal balls.');break
    default:return undefined
  }
  return {notes,fromSeq:rows[0].seq,deliveries:selected.map(b=>({
    seq:b.seq,innings:b.innings,overs:b.overs,name:player(b.innings,b.batter).name,
    label:deliveryLabel(b),bat:b.bat,extras:extra(b)
  }))}
}
export type Evidence=NonNullable<ReturnType<typeof evidence>>
