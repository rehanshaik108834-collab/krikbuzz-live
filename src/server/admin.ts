import pg from 'pg'
import {credentials,createUser,migrate} from './accounts.ts'
import {randomBytes} from 'node:crypto'

// Private terminal only. Never promote an existing public signup by email.
const password=randomBytes(24).toString('base64url')
const input=credentials({email:process.argv[2],name:'Match admin',password},true)
if(!input)throw Error('Supply a valid unused admin email')
const db=new pg.Pool()
try{
  await migrate(db)
  if(!await createUser(db,input,'admin'))throw Error('Email already registered')
  console.log('Save this admin password privately:',password)
}finally{await db.end()}
