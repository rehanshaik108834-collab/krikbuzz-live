import {answer,snapshot} from './workers.ts'
import type {Ball} from './score.ts'

// The model may select only a statistic whose scope the question supports.
// Full-string checks keep player, team, over and time qualifiers out of match totals.
const rules:Record<string,RegExp>={
  TOP:/^(?:(?:who (?:is |has |has scored |scored |made |got )?|which (?:player|batter|batsman) (?:has |has scored |scored |made ))?(?:the )?(?:top (?:run )?scorer|top scoring (?:batter|batsman|player)|highest (?:individual )?score|highest (?:run )?scorer|leading run scorer|most runs)|who (?:leads|tops) (?:the )?run charts)$/,
  SCORE:/^(?:(?:what is |show me |give me )?(?:the )?(?:live |current )?score(?: update)?|how many runs (?:have they scored|are on the board))$/,
  WICKETS:/^(?:(?:how many |total |count )?wickets(?: have fallen| fallen| lost| have they lost| are down)?|wicket count)$/,
  BOUNDARIES:/^(?:(?:how many |count (?:all )?(?:the )?|total (?:number of )?)?boundaries(?: have been hit| were hit| hit| across both teams)?|boundary count)$/,
  SIXES:/^(?:(?:how many |count (?:all )?(?:the )?|total (?:number of )?)?sixes(?: have been hit| were hit| hit| across both teams)?|six count)$/,
  FOURS:/^(?:(?:how many |count (?:all )?(?:the )?|total (?:number of )?)?fours(?: have been hit| were hit| hit| across both teams)?|four count)$/,
  RATE:/^(?:what is )?(?:the )?(?:current )?(?:run rate|runs per over|rr|crr)$/,
  EXTRAS:/^(?:how many |total |count )?extras(?: have been conceded)?$/,
  TARGET:/^(?:what target are they chasing|what are they chasing|(?:what is )?(?:the )?(?:chase )?target(?: to win)?)$/,
  NEED:/^(?:how many (?:more )?runs (?:are |do they )?(?:needed|need|required|left)(?: to win)?|(?:how many )?(?:more )?runs (?:needed |required )?to win|runs (?:needed|remaining)|kitne runs? (?:aur )?chahiye(?: jeetne ke liye)?)$/
}
export function scope(question:string){
  const q=question.normalize('NFKC').trim().toLowerCase().replace(/[?.!]+$/,'')
    .replace(/[’']/g,"'").replace(/^(who|what)'s /,'$1 is ').replace(/-/g,' ').replace(/\s+/g,' ')
    .replace(/^(?:please |can you tell me |tell me )/,'').replace(/ please$/,'')
    .replace(/ (?:right now|now|so far|currently)$/,'')
  for(const [key,rule] of Object.entries(rules)){
    const local=['WICKETS','RATE','EXTRAS','SCORE'].includes(key)
    const phrase=local&&key!=='SCORE'?q.replace(/ (?:in )?(?:the current|this) innings$/,''):
      q.replace(/ (?:in |of |for )?(?:this|the) (?:match|game)$/,'')
    if(rule.test(phrase.replace(/ (?:right now|now|so far|currently)$/,''))||(key==='SCORE'&&rule.test(q.replace(/ (?:in )?(?:the current|this) innings$/,''))))return key
  }
  return 'UNKNOWN'
}

// Less direct paraphrases require both an AI label and an independent scope check.
const paraphrases:Record<string,RegExp>={
  TOP:/^(?:who|which batter) (?:is leading|leads|is ahead|is on top|is out in front) (?:with the bat|in runs|on runs|in the run charts|with most runs)(?: so far)?$/,
  BOUNDARIES:/^(?:(?:how many |count (?:all )?(?:the )?|total (?:number of )?)?boundaries(?: have been hit| were hit| hit| across both teams)?|boundary count)$/,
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
      b.innings===(reset?(prev?2:1):prev.innings)&&
      b.runs===(reset?0:prev.runs)+b.added&&
      b.legalBalls===(reset?0:prev.legalBalls)+Number(b.legal)&&
      b.wickets===(reset?0:prev.wickets)+Number(!!b.dismissal)
  })
  // A mismatched label cannot change scope. A known phrase still works offline.
  const source=label===intent?'cloudflare':'local'
  const refusal=answer('UNKNOWN',[])
  const text=valid&&intent!=='UNKNOWN'?answer(intent,snapshot(rows)):refusal
  return {answer:text,source:text===refusal?'unavailable':source,
    cycle:last?.cycle,throughSeq:last?.seq,innings:last?.innings,overs:last?.overs}
}
