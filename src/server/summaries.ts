import type pg from 'pg'
import type {Ball} from '../cricket/score.ts'
import {facts,compose,selectHighlights,type Summary} from '../ai/innings.ts'

// Only the simulator lock holder calls this worker. Reads never run inference.
export async function summaries(pool:pg.Pool,broadcast:(s:Summary)=>void,enabled:boolean,select=selectHighlights){
  await pool.query(`create table if not exists demo_summaries(
    through_seq bigint primary key references demo_balls(seq),
    cycle integer not null, innings integer not null,
    body jsonb not null, unique(cycle,innings));
    create table if not exists summary_budget(day date primary key,used numeric not null)`)
  async function latest(){
    const result=await pool.query<{body:Summary}>('select body from demo_summaries order by through_seq desc limit 2')
    return result.rows.map(r=>r.body)
  }
  const pending=new Set<number>()
  async function finish(rows:Ball[]){
    const end=rows.at(-1)!
    if(pending.has(end.seq))return
    pending.add(end.seq)
    try{
      const data=facts(rows)
      if((await pool.query('select 1 from demo_summaries where through_seq=$1',[end.seq])).rowCount)return
      let summary=compose(data)
      if(enabled){
        const day=new Date().toISOString().slice(0,10)
        const debit=await pool.query(`insert into summary_budget values($1,2) on conflict(day)
          do update set used=summary_budget.used+2 where summary_budget.used<=498`,[day])
        if(debit.rowCount){
          try{
            const value=await select(data)
            summary=value.summary
            if(value.cost!==null)await pool.query('update summary_budget set used=used-2+$2 where day=$1',[day,value.cost])
          }catch{console.warn('Innings summary using scorecard fallback',end.seq)}
        }
      }
      const saved=await pool.query('insert into demo_summaries values($1,$2,$3,$4) on conflict do nothing',
        [end.seq,end.cycle,end.innings,summary])
      if(saved.rowCount)broadcast(summary)
    }finally{pending.delete(end.seq)}
  }
  // Recover a finish interrupted by a restart, including the previous cycle.
  // Locate the last three ends using an index rather than scanning past matches.
  await pool.query(`create index if not exists demo_ends on demo_balls(seq) where ball->>'ended'='true'`)
  async function recover(){
    const {rows}=await pool.query(`select seq from demo_balls where ball->>'ended'='true' order by seq desc limit 3`)
    const cached=await latest()
    for(let i=0;i<Math.min(2,rows.length);i++){
      if(cached.some(s=>s.throughSeq===Number(rows[i].seq)))continue
      const result=await pool.query('select ball from demo_balls where seq>$1 and seq<=$2 order by seq',
        [rows[i+1]?.seq??0,rows[i].seq])
      await finish(result.rows.map(r=>r.ball))
    }
  }
  return {finish,latest,recover}
}
