import express from 'express'
import type pg from 'pg'
import type {Ball} from '../cricket/score.ts'
import {authorize} from './auth.ts'
import {buckets,points,settlement,upcoming} from '../cricket/prediction.ts'

export async function setupPicks(db:pg.Client){
  await db.query(`
    create table if not exists demo_picks(
      id bigint generated always as identity primary key,
      user_id uuid not null references users, cycle integer not null,
      innings integer not null check(innings between 1 and 2),
      over_no integer not null check(over_no between 1 and 10),
      bucket text not null check(bucket in ('0-5','6-10','11+')),
      created_at timestamptz not null default now(),
      status text not null default 'pending' check(status in ('pending','scored','void')),
      actual_runs integer, actual_bucket text, points integer check(points in (0,3,10)),
      reason text, settled_seq bigint, settled_at timestamptz,
      unique(user_id,cycle,innings,over_no));
    create index if not exists open_picks on demo_picks(cycle,innings,over_no) where status='pending';
  `)
}

// A single match writer owns the advisory lock. Serialize window checks with ticks.
export function writer(){
  let tail=Promise.resolve()
  return function enqueue<T>(task:()=>Promise<T>){
    const result=tail.then(task)
    tail=result.then(()=>{},()=>{})
    return result
  }
}
export async function persist(db:pg.Client,b:Ball,history:Ball[]){
  const s=settlement(b,history)
  if(!s){
    await db.query('insert into demo_balls values ($1,$2)',[b.seq,b])
    return false
  }
  const scores=buckets.map(p=>s.actual?points(p,s.actual):0)
  await db.query(`with delivery as (
    insert into demo_balls values ($1,$2) returning seq
  ) update demo_picks set
    settled_seq=delivery.seq, settled_at=now(),
    actual_runs=case when over_no=$5 then $6::int end,
    actual_bucket=case when over_no=$5 then $7::text end,
    status=case when over_no=$5 and $7::text is not null then 'scored' else 'void' end,
    reason=case when over_no<>$5 then 'Over never started' when $7::text is null then 'Incomplete over' end,
    points=case when over_no<>$5 then 0 when bucket='0-5' then $8::int
      when bucket='6-10' then $9::int else $10::int end
    from delivery where cycle=$3 and innings=$4 and status='pending' and (over_no=$5 or $11)`,
    [b.seq,b,b.cycle,b.innings,b.over,s.runs,s.actual,...scores,b.ended])
  return true
}
const fields='id,cycle,innings,over_no as "over",bucket,status,points,actual_runs as "actualRuns",actual_bucket as "actualBucket",reason'
export function predictions(db:pg.Client,pool:pg.Pool,head:()=>Ball,enqueue:ReturnType<typeof writer>){
  const router=express.Router()
  router.use((_,res,next)=>{res.set('Cache-Control','no-store');next()})
  router.get('/predictions/me',authorize(pool),async(_,res)=>{
    // Each non-exact result starts a group when scanning newest first.
    // Group zero contains only the uninterrupted current run of exact picks.
    const {rows}=await pool.query(`with scored as (
      select id,bucket,points,count(*) filter(where points<>10) over(order by id desc) as misses
      from demo_picks where user_id=$1 and status='scored'
    ), streaks as (
      select misses,count(*) filter(where points=10) as hits from scored group by misses
    ), ranges as (
      select bucket,count(*) as played,count(*) filter(where points=10) as exact,
        count(*) filter(where points=3) as adjacent,sum(points) as points
      from scored group by bucket
    ), recent as (
      select ${fields},settled_seq as "settledSeq" from demo_picks where user_id=$1 order by id desc limit 40
    )
    select coalesce((select json_agg(to_jsonb(recent) || jsonb_build_object('id',recent.id::text) order by id desc) from recent),'[]') as predictions,
      json_build_object('played',count(*),'exact',count(*) filter(where points=10),
        'ranges',coalesce((select jsonb_object_agg(bucket,to_jsonb(ranges)-'bucket') from ranges),'{}'),
        'form',coalesce((select json_agg(points order by id desc) from
          (select id,points from scored order by id desc limit 5) last_five),'[]'),
        'current',count(*) filter(where misses=0),'best',coalesce((select max(hits) from streaks),0))
      as stats from scored`,[res.locals.user.id])
    res.json(rows[0])
  })
  router.post('/predictions',authorize(pool),express.json({limit:'2kb'}),async(req,res)=>{
    const {cycle,innings,over,bucket}=req.body??{}
    if(![1,2].includes(innings)||!Number.isInteger(over)||over<1||over>10||
      !buckets.includes(bucket)||cycle!==undefined&&(!Number.isSafeInteger(cycle)||cycle<1)){
      res.status(400).json({error:'Invalid prediction.'});return
    }
    await enqueue(async()=>{
      const b=head(), window=upcoming(b)
      if(cycle!==undefined&&cycle!==window.cycle){
        res.status(409).json({code:'STALE',error:'Match changed. Refresh your pick.'});return
      }
      if(innings!==window.innings||over!==window.over){
        res.status(409).json({code:'LOCKED',error:'Only the next over is open.'});return
      }
      const result=await db.query('insert into demo_picks(user_id,cycle,innings,over_no,bucket) values($1,$2,$3,$4,$5) on conflict do nothing returning '+fields,
        [res.locals.user.id,window.cycle,innings,over,bucket])
      if(!result.rowCount){res.status(409).json({code:'DUPLICATE',error:'Already picked this over.'});return}
      res.json(result.rows[0])
    })
  })
  router.get('/leaderboard',async(req,res)=>{
    const scope=req.query.scope??'match'
    if(scope!=='match'&&scope!=='all'){res.status(400).json({error:'Unknown leaderboard scope.'});return}
    const cycle=head().cycle
    const rows=await pool.query(`with totals as (
      select user_id,sum(points)::int as points,count(*)::int as played,
        count(*) filter(where points=10)::int as exact
      from demo_picks where status='scored' and ($1::boolean or cycle=$2)
        and not exists (select 1 from probe_archive where fan_id=user_id and id<=last_pick)
      group by user_id
    ) select dense_rank() over(order by points desc,exact::numeric/played desc,exact desc)::int as rank,user_id as "userId",
      name,points,played,exact from totals join users on users.id=user_id
      order by rank,user_id`,[scope==='all',cycle])
    res.json({cycle,scope,leaderboard:rows.rows})
  })
  return router
}
