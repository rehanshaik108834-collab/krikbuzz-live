import test from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {next,type Ball} from '../../src/cricket/score.ts'

test('score, batter figures, pips and fixed recap render from the same deliveries',async()=>{
  const v=await createServer({optimizeDeps:{noDiscovery:true},server:{middlewareMode:true,hmr:false},appType:'custom'})
  try{
    const {Score,Recap,DeliveryList,Commentary}=await v.ssrLoadModule('/src/client/MatchView.tsx')
    const {Predict}=await v.ssrLoadModule('/src/client/Predict.tsx')
    const {Scorecard}=await v.ssrLoadModule('/src/client/Scorecard.tsx')
    const {Account}=await v.ssrLoadModule('/src/client/Account.tsx')
    const render=(component:any,props:object)=>renderToStaticMarkup(createElement(component,props))
    const current:Ball[]=[]
    const add=(e:string)=>current.push(next(current.at(-1),e,()=>0))
    ;['4','Wd','0','W','6'].forEach(add)
    const html=render(Score,{current})
    assert.match(html,/11<span>\/1/)
    assert.doesNotMatch(html,/Asha Rao/)
    assert.match(html,/Neha Roy/)
    assert.match(html,/6\*/)
    assert.match(html,/Delhi Kings/)
    assert.match(html,/16.50/)
    assert.equal(html.match(/class="empty"/g)?.length,2)
    assert.match(html,/Dot ball/)
    assert.match(html,/11 runs for 1 wicket after 0 overs and 4 balls/)
    assert.match(html,/aria-label="1 wide"/)
    assert.match(render(Score,{current,saved:true}),/aria-label="Saved score"/)
    assert.match(render(Score,{current:[next(undefined,'NbB1')]}),/aria-label="No-ball, 1 bye"/)
    const rows=current.slice(1)
    const recap=render(Recap,{rows})
    assert.match(recap,/Back in sync · 4 missed/)
    assert.match(recap,/\+7 runs · 1 wicket/)
    assert.doesNotMatch(recap,/s away|Your predictions while away/)
    assert.match(render(Recap,{rows,awaySeconds:13}),/13s away/)
    assert.match(recap,/Boundaries 1/)
    assert.match(recap,/Wickets 1/)
    assert.match(recap,/4\/0 → 11\/1/)
    assert.ok(recap.indexOf('#2')<recap.indexOf('#5'))
    assert.match(render(Commentary,{rows}),/Pause feed/)
    const patched=render(DeliveryList,{rows:[{...rows[0],line:'Delayed <update>'}]})
    assert.match(patched,/Delayed &lt;update&gt;/)
    assert.equal(patched.match(/<article\b/g)?.length,1)
    const predict=render(Predict,{ball:current.at(-1),session:null,live:true})
    for(const label of ['Predict over 2','0–5','6–10','11+','This Match','All Time','href="#ranks"'])assert.ok(predict.includes(label))
    const chart=render(Scorecard,{current})
    assert.match(chart,/Over 1, 11 runs, 1 wicket, 4 legal balls/)
    assert.match(chart,/aria-label="Mumbai Waves batting"/)
    const {MyPicks}=await v.ssrLoadModule('/src/client/MyPicks.tsx')
    const log=render(MyPicks,{stats:{played:4,exact:2,current:1,best:2},picks:
      [10,3,0,null,null].map((points,id)=>({id,points,bucket:id===2?'0-5':'6-10',cycle:7,innings:2,over:6-id,
        status:id===3?'void':id===4?'pending':'scored',reason:'Incomplete over',actualRuns:[7,1,14][id]}))})
    for(const label of ['Exact · 7 runs · +10 pts','Adjacent range · 1 run · +3 pts','Outside range','Void · Incomplete over','Awaiting result','50%'])assert.ok(log.includes(label),label)
    const draft={cycle:1,innings:1,over:2,bucket:'6-10'}
    const selected=render(Predict,{ball:current.at(-1),draft,session:null,live:true})
    assert.match(selected,/Selected 6-10 runs for over 2/)
    const stale=render(Predict,{ball:current.at(-1),draft:{...draft,cycle:0},session:null,live:true})
    assert.doesNotMatch(stale,/Selected 6-10/)
    const account=render(Account,{session:{user:{role:'fan',name:'Test Fan'}}})
    assert.ok(account.includes('Sign out')&&!account.includes('Password')&&!account.includes('Ensure running'))
    for(let i=0;i<9;i++)add('W')
    add('1')
    const comparison=render(Scorecard,{current})
    assert.match(comparison,/Compare innings/)
    assert.match(comparison,/Mumbai Waves 5\/0/)
    assert.match(comparison,/Delhi Kings 1\/0/)
    assert.match(render(Score,{current}),/Need 11 from 59 balls/)
    assert.match(render(Score,{current}),/RRR 1.12/)
    assert.match(render(Recap,{rows:current}),/Across innings/)
    assert.match(render(Recap,{rows:current}),/Delhi Kings · 0\/0 → 1\/0/)
    const more=render(Recap,{rows:Array.from({length:45},(_,i)=>({...current[0],seq:i+1}))})
    assert.equal(more.match(/<article\b/g)?.length,30)
    assert.match(more,/Show more \(15 left\)/)
  }finally{await v.close()}
})

import {inningsStats} from '../../src/cricket/insights.ts'
test('innings percentages separate penalty runs and dots, and roll at over six',()=>{
  const rows:Ball[]=[]
  function add(event:string){rows.push(next(rows.at(-1),event))}
  add('Wd')
  assert.equal(inningsStats(rows).dotShare,'—')
  add('Nb4');add('0');add('4')
  assert.deepEqual(inningsStats(rows),{start:1,runs:10,lost:0,boundaryShare:'80%',dotShare:'50%'})
  for(let i=0;i<28;i++)add('0')
  add('W');add('Wd')
  const result=inningsStats(rows)
  assert.deepEqual([result.start,result.runs,result.lost],[2,1,1])
})
