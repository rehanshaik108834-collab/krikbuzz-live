import {player} from '../cricket/teams.ts'
import type {Ball} from '../cricket/score.ts'

export const instruction='Convert cricket stats to a 5-word sentence. Present tense.'
const words=['zero','one','two','three','four','five','six']
const runs=(n:number)=>words[n]+(n===1?' run':' runs')

// Isolate the claim to be verbalised. Compound events get an exact scorer's label.
export function fact(b:Ball){
  if(b.dismissal)return b.dismissal==='Bowled'?'Bowler: bowled the batter':
    b.dismissal==='Caught'?'Batter: caught':'Batter: out LBW'
  if(b.bye||b.legBye||b.wide>1)return 'Team: '+runs(b.bye||b.legBye||b.wide)
  if(b.wide)return 'Bowler: one wide'
  if(b.legalBalls%2){
    if(b.bat===1)return 'Batter: a single'
    if(b.bat===4)return 'Batter: boundary'
    if(b.bat===6)return 'Batter: six runs'
    if(!b.bat&&!b.noBall)return 'Bowler: dot ball'
  }
  if(b.bat)return 'Batter: '+(b.bat===6?'six':runs(b.bat))
  if(b.noBall)return 'Bowler: a no-ball'
  return 'Bowler: no run'
}

function scoring(text:string,subject:string,n:number,actor:string){
  const object=n===1?'(?:a single|one run)':runs(n)
  const verbs=subject==='Team'?'scores|adds|collects':'scores|hits|picks up|collects|takes|adds|gets'
  const match=new RegExp('^'+subject+' ((?:'+verbs+') '+object+'[.!])$').exec(text)
  return match?actor+' '+match[1]:null
}

// Fail closed on the entire utterance, including adjectives, other numbers and extra clauses.
// Restore articles omitted in headline style and resolve roles from this delivery only.
export function render(b:Ball,raw:string):string|null{
  // Normalise headline punctuation only. Still validate the entire factual clause.
  if(/^[A-Za-z -]{1,72}$/.test(raw))raw+='.'
  if(!/^[A-Za-z -]{1,72}[.!]$/.test(raw))return null
  const bat=player(b.innings,b.batter).name
  const bow=player(3-b.innings,b.bowler).name
  const prefix=b.noBall?'No-ball! ':''
  if(b.dismissal){
    if(b.dismissal==='Bowled'&&/^Bowler (successfully )?(dismisses|bowls) (the )?batter[.!]$/.test(raw))
      return 'Bowled! '+raw.replace('Bowler',bow).replace(/(the )?batter/,bat)
    if(b.dismissal==='Caught'&&/^Batter (is )?caught( by (a )?fielder)?[.!]$/.test(raw))
      return raw.replace(/^Batter (is )?/,bat+' is ').replace('by fielder','by a fielder')
    if(b.dismissal==='LBW'&&/^Batter (is )?(dismissed|out) LBW[.!]$/.test(raw))
      return raw.replace(/^Batter (is )?/,bat+' is ')
    return null
  }
  if(b.bye||b.legBye||b.wide>1){
    const n=b.bye||b.legBye||b.wide
    const label=b.bye?'Bye':b.legBye?'Leg bye':'Wide'
    const line=scoring(raw,'Team',n,'The batting side')
    return line?prefix+label+(n>1?'s! ':'! ')+line:null
  }
  if(b.wide)return /^Bowler (concedes|allows) (an )?extra run[.!]$/.test(raw)?
    'Wide! '+raw.replace('Bowler',bow).replace(/(an )?extra run/,'an extra run'):null
  if(b.bat){
    if(b.bat===4&&/^Batter hits (a )?boundary[.!]$/.test(raw))
      return prefix+raw.replace('Batter',bat).replace(/(a )?boundary/,'a boundary for four')
    const line=scoring(raw.replace(/ (hits|scores|takes) single/,' $1 a single')
      .replace(/ (hits|scores) (?:a )?six([.!])$/,' $1 six runs$2'),'Batter',b.bat,bat)
    return line?prefix+line:null
  }
  if(b.noBall)return /^Bowler (delivers|bowls) (a )?no-ball[.!]$/.test(raw)?
    raw.replace('Bowler',bow).replace(/(a )?no-ball/,'a no-ball'):null
  if(/^Bowler (bowls|delivers) (a )?dot ball[.!]$/.test(raw))
    return raw.replace('Bowler',bow).replace(/(a )?dot ball/,'a dot ball')
  return /^Bowler (concedes|allows) no runs[.!]$/.test(raw)?raw.replace('Bowler',bow):null
}
