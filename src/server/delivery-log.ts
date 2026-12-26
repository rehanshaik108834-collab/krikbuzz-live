import type {Ball} from '../cricket/score.ts'

// Only gaps need to wait for database catch-up. A late Redis message and a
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
    async receive(ball:Ball){
      // Redis publishes only committed rows. accept advances synchronously, so
      // a pending SQL read can safely return a duplicate of this sequence.
      if(ball.seq<=head+1)return accept(ball)
      await enqueue(async()=>{
        if(ball.seq>head+1)await recover()
        accept(ball)
      })
    }
  }
}
