import type {Ball} from './score.ts'

// Serialize Redis callbacks with database catch-up. A late Redis message and a
// concurrently fetched row can describe the same ball. Only the first advances.
export function deliveryLog(initial:number,read:(cursor:number)=>Promise<Ball[]>,send:(b:Ball)=>void){
  let head=initial
  let queue=Promise.resolve()
  function enqueue(task:()=>Promise<void>){
    const result=queue.then(task)
    queue=result.catch(()=>{})
    return result
  }
  function accept(ball:Ball){
    if(ball.seq<=head)return
    if(ball.seq!==head+1)throw Error('Delivery log gap')
    send(ball)
    head=ball.seq
  }
  async function recover(){
    for(;;){
      const rows=await read(head)
      for(const row of rows)accept(row)
      if(rows.length<256)return
    }
  }
  return {
    head:()=>head,
    refresh:()=>enqueue(recover),
    receive:(ball:Ball)=>enqueue(async()=>{
      if(ball.seq>head+1)await recover()
      accept(ball)
    })
  }
}
