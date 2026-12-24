import {answer,snapshot} from './workers.ts'
import {evidence} from './evidence.ts'
import {player} from './teams.ts'
import type {Ball} from './score.ts'

// The model may select only a statistic whose scope the question supports.
// Full-string checks keep player, team, over and time qualifiers out of match totals.
const rules:Record<string,RegExp>={
  BOUNDARYLEAD:/^(?:who (?:has |has hit |hit |scored )?|which batter hit )(?:the )?most boundaries$/,
  STRIKE:/^(?:who has |which batter has )?(?:the )?(?:highest|best) (?:batting )?strike rate$/,
  EXPENSIVE:/^(?:which over (?:was|is|has been) (?:the )?(?:most expensive|highest scoring)|most expensive over)$/,
  LAST12:/^(?:how many )?runs (?:(?:were|have been) scored |did they score )?(?:in|from|off) (?:the )?last (?:12|twelve) legal balls$/,
  PAIR:/^(?:what is )?(?:the )?(?:current |live )?partnership$/,
  REQUIRED:/^(?:what is )?(?:the )?(?:required run rate|required rate|rrr)$/,
  FAST20:/^(?:who (?:got to|reached|scored|made) (?:the )?fastest (?:20|twenty)(?: runs)?|who reached (?:20|twenty)(?: runs)? fastest)$/,
  TOP:/^(?:(?:who (?:is |has |has scored |scored |made |got )?|which (?:player|batter|batsman) (?:has |has scored |scored |made ))?(?:the )?(?:top (?:run )?scorer|top scoring (?:batter|batsman|player)|highest (?:individual )?score|highest (?:run )?scorer|leading run scorer|most runs)|who (?:leads|tops) (?:the )?run charts|(?:who|which batter) (?:leads|is leading) in runs)$/,
  SCORE:/^(?:(?:what is |show me |give me )?(?:the )?(?:live |current )?score(?: update)?|how many runs (?:have they scored|are on the board))$/,
  WICKETS:/^(?:(?:how many |total |count )?wickets(?: have fallen| fallen| lost| have they lost| are down)?|wicket count)$/,
  BOUNDARIES:/^(?:(?:how many |count (?:all )?(?:the )?|total (?:number of )?)?boundaries(?: have been hit| were hit| hit| across both teams)?|boundary count)$/,
  SIXES:/^(?:(?:how many |count (?:all )?(?:the )?|total (?:number of )?)?sixes(?: have been hit| were hit| hit| across both teams)?|six count)$/,
  FOURS:/^(?:(?:how many |count (?:all )?(?:the )?|total (?:number of )?)?fours(?: have been hit| were hit| hit| across both teams)?|four count)$/,
  RATE:/^(?:what is )?(?:the )?(?:current )?(?:run rate|runs per over|rr|crr)$/,
  EXTRAS:/^(?:(?:how many |total |count )?extras(?: have been conceded)?|how many runs (?:came from|were) extras)$/,
  TARGET:/^(?:what target are they chasing|what are they chasing|(?:what is )?(?:the )?(?:chase )?target(?: to win)?)$/,
  NEED:/^(?:how many (?:more )?runs (?:are |do they )?(?:needed|need|required|left)(?: to win)?|(?:how many )?(?:more )?runs (?:needed |required )?to win|runs (?:needed|remaining)|kitne runs? (?:aur )?chahiye(?: jeetne ke liye)?)$/
}
export function scope(question:string){
  const q=question.normalize('NFKC').trim().toLowerCase().replace(/[?.!]+$/,'')
    .replace(/[’']/g,"'").replace(/^(who|what)'s /,'$1 is ').replace(/-/g,' ').replace(/\s+/g,' ')
    .replace(/^(?:please |can you tell me |tell me )/,'').replace(/ please$/,'')
    .replace(/ (?:right now|now|so far|currently)$/,'')
  for(const [key,rule] of Object.entries(rules)){
    const local=['WICKETS','RATE','EXTRAS','SCORE','LAST12','PAIR','REQUIRED'].includes(key)
    const phrase=local&&key!=='SCORE'?q.replace(/ (?:in )?(?:the current|this) innings$/,''):
      q.replace(/ (?:in |of |for )?(?:this|the) (?:match|game)$/,'')
    if(rule.test(phrase.replace(/ (?:right now|now|so far|currently)$/,''))||(key==='SCORE'&&rule.test(q.replace(/ (?:in )?(?:the current|this) innings$/,''))))return key
  }
  return 'UNKNOWN'
}

function deliveryAnswer(intent:string, rows:Ball[]){
  const last=rows.at(-1)!
  const current=rows.filter(b=>b.innings===last.innings)
  if(intent==='LAST12'){
    if(last.legalBalls<12)return null
    const prefix=current.find(b=>b.legalBalls===last.legalBalls-12&&b.legal)
    return 'Last 12 legal balls including extras: '+(last.runs-(prefix?.runs??0))+' runs.'
  }
  if(intent==='PAIR'){
    if(last.ended)return null
    const wicket=current.findLast(b=>b.dismissal)
    const balls=last.legalBalls-(wicket?.legalBalls??0)
    const runs=last.runs-(wicket?.runs??0)
    return 'Current partnership: '+runs+(runs===1?' run from ':' runs from ')+
      balls+(balls===1?' legal ball.':' legal balls.')
  }
  if(intent==='REQUIRED'){
    if(last.ended||!last.target||last.legalBalls>=60)return null
    return 'Required run rate: '+((last.target-last.runs)*6/(60-last.legalBalls)).toFixed(2)+' runs per over.'
  }
  if(intent==='FAST20'){
    const stats=new Map<string,{runs:number,balls:number}>()
    for(const b of rows){
      if(b.wide)continue
      const name=player(b.innings,b.batter).name
      const stat=stats.get(name)??{runs:0,balls:0}
      if(stat.runs>=20)continue
      stat.runs+=b.bat
      stat.balls++
      stats.set(name,stat)
    }
    const reached=[...stats].filter(([,p])=>p.runs>=20)
    if(!reached.length)return null
    const best=Math.min(...reached.map(([,p])=>p.balls))
    return 'Fastest to 20: '+reached.filter(([,p])=>p.balls===best).map(([name])=>name).join(' and ')+' ('+best+' balls).'
  }
  return answer(intent,snapshot(rows))
}

// Less direct paraphrases require both an AI label and an independent scope check.
const paraphrases:Record<string,RegExp>={
  TOP:/^(?:who|which batter) (?:is leading|leads|is ahead|is on top|is out in front) (?:with the bat|in runs|on runs|in the run charts|with most runs)(?: so far)?$/,
  SIXES:/^(?:how many|count the) (?:maximums|sixes) (?:so far|in total|altogether|in both innings)$/,
  SCORE:/^(?:where does the score stand|what is the score looking like|how is the batting side doing)$/,
  NEED:/^(?:how far (?:away )?are they from (?:victory|the target)|how many more do they need to win)$/
}
export function grounded(question:string,label:string|null,history:Ball[]){
  const last=history.at(-1)
  const direct=scope(question)
  const normalized=question.toLowerCase().trim().replace(/[?.!]+$/,'')
  const inferred=label&&Object.hasOwn(paraphrases,label)&&paraphrases[label].test(normalized)
  const intent=inferred?label:direct
  const rows=history.filter(b=>b.cycle===last?.cycle)
  const valid=last&&rows[0].innings===1&&rows.every((b,i)=>{
    const prev=rows[i-1]
    const reset=!prev||prev.ended
    return !('reconstructed' in b)&&b.batter!=null&&(!prev||b.seq===prev.seq+1)&&
      b.added===b.bat+b.wide+b.noBall+b.bye+b.legBye&&b.legal===!(b.wide||b.noBall)&&
      (b.innings===1?b.target===null:b.target===(reset?prev.runs+1:prev.target))&&
      b.innings===(reset?(prev?2:1):prev.innings)&&
      b.runs===(reset?0:prev.runs)+b.added&&
      b.legalBalls===(reset?0:prev.legalBalls)+Number(b.legal)&&
      b.wickets===(reset?0:prev.wickets)+Number(!!b.dismissal)
  })
  // A mismatched label cannot change scope. A known phrase still works offline.
  const source=label===intent?'cloudflare':'local'
  const refusal=answer('UNKNOWN',[])
  let text=refusal
  if(valid&&intent!=='UNKNOWN'){
    // Once a chase is over there are no more deliveries on which to score.
    text=intent==='NEED'&&last.result?last.result:deliveryAnswer(intent,rows)??refusal
  }
  return {answer:text,source:text===refusal?'unavailable':source,
    evidence:text===refusal?undefined:evidence(intent,rows),
    cycle:last?.cycle,throughSeq:last?.seq,innings:last?.innings,overs:last?.overs}
}
