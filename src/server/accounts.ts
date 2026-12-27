import {argon2,randomBytes,timingSafeEqual,createHash,randomUUID} from 'node:crypto'
import type pg from 'pg'

type DB=Pick<pg.Pool,'query'>
export type User={id:string,email:string,name:string,role:'fan'|'admin'}
export async function migrate(db:DB){
  await db.query(`
    create table if not exists users(
      id uuid primary key,email text unique not null,name text not null,
      salt bytea not null,password_hash bytea not null,
      role text not null default 'fan' check(role in ('fan','admin')));
    create table if not exists sessions(
      digest text primary key,user_id uuid not null references users on delete cascade,
      expires_at timestamptz not null);
    create index if not exists sessions_expiry on sessions(expires_at);
  `)
}
// Snapshot existing probe activity at startup. A new verification run can still
// exercise the real public endpoints until the next restart.
export async function archiveProbeActivity(db:DB){
  await db.query(`
    create table if not exists probe_archive(
      fan_id uuid primary key references users on delete cascade,
      last_pick bigint not null, last_chat bigint not null);
    insert into probe_archive
      select id,coalesce((select max(id) from demo_picks),0),
        coalesce((select max(id) from demo_chat),0)
      from users where role='fan'
        and name in ('Demo Fan','Match review','Pick review','Match visitor')
        and email ~ '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}@example[.]test$'
      on conflict(fan_id) do update set last_pick=excluded.last_pick,last_chat=excluded.last_chat
  `)
}
export function credentials(body:any,signup:boolean){
  const email=typeof body?.email==='string'?body.email.trim().toLowerCase():''
  const name=typeof body?.name==='string'?body.name.trim():''
  const password=body?.password
  if(/[\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(email)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||
    typeof password!=='string'||password.length<8||password.length>128||!password.trim()||/\p{Cs}/u.test(password)||
    signup&&(!name.replace(/\p{Cf}/gu,'').trim()||name.length>60||/[\p{Cc}\p{Cs}\p{Bidi_Control}]/u.test(name)))return null
  return {email,name,password}
}
type Input=NonNullable<ReturnType<typeof credentials>>
function hash(password:string,salt:Buffer){
  return new Promise<Buffer>((resolve,reject)=>argon2('argon2id',{
    message:password,nonce:salt,memory:19456,passes:2,parallelism:1,tagLength:32
  },(error,key)=>error?reject(error):resolve(key)))
}
export async function createUser(db:DB,input:Input,role:User['role']='fan'){
  const salt=randomBytes(16)
  const result=await db.query<User>(
    'insert into users values($1,$2,$3,$4,$5,$6) on conflict(email) do nothing returning id,email,name,role',
    [randomUUID(),input.email,input.name,salt,await hash(input.password,salt),role])
  return result.rows[0]
}
export async function login(db:DB,input:Input):Promise<User|undefined>{
  const row=(await db.query('select * from users where email=$1',[input.email])).rows[0]
  const key=await hash(input.password,row?.salt??randomBytes(16))
  if(!row||!timingSafeEqual(key,row.password_hash))return
  const {id,email,name,role}=row
  return {id,email,name,role}
}
const digest=(token:string)=>createHash('sha256').update(token).digest('hex')
export async function issue(db:DB,user:User){
  const token=randomBytes(32).toString('base64url')
  await db.query("insert into sessions values($1,$2,now()+interval '24 hours')",[digest(token),user.id])
  return {token,user}
}
export async function identify(db:DB,token:string){
  return (await db.query<User>('select id,email,name,role from sessions join users on users.id=user_id where digest=$1 and expires_at>now()',[digest(token)])).rows[0]
}
export async function revoke(db:DB,token:string){
  await db.query('delete from sessions where digest=$1',[digest(token)])
}
