import React,{useEffect,useRef} from 'react'

// Orthographic sphere. Light and grain are sampled in surface coordinates.
// Changing the seam normal rotates the stitched great circle over the leather.
export function Leather({seq,saved}:{seq:number,saved:boolean}){
  const ref=useRef<HTMLCanvasElement>(null)
  const pulse=useRef<()=>void>(()=>{})
  useEffect(()=>{
    const el=ref.current!,ctx=el.getContext('2d')
    if(!ctx)return
    const size=matchMedia("(max-width:560px)").matches?220:340
    el.width=el.height=size
    const r=size/2,pixels=ctx.createImageData(size,size),buf=pixels.data
    const points:number[]=[],xs:number[]=[],ys:number[]=[],zs:number[]=[]
    const leather=new Uint8ClampedArray(buf.length)
    let seed=1653
    const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
    for(let j=0;j<size;j++)for(let i=0;i<size;i++){
      const x=(i+.5-r)/r,y=(j+.5-r)/r,p=1-x*x-y*y
      if(p<0)continue
      const z=Math.sqrt(p),k=(j*size+i)*4
      points.push(k);xs.push(x);ys.push(y);zs.push(z)
      const diffuse=Math.max(0,-.48*x-.66*y+.55*z)
      const rim=(1-z)**2*(y*.6+.6)
      const grain=(rand()-.5)*19+(rand()-.5)*8+3*Math.sin(x*70+Math.sin(45*y))*Math.sin(63*y)
      const spec=(Math.max(0,-.38*x-.48*y+.79*z)**18)*(72+rand()*40)
      const value=grain+spec
      leather[k]=44+181*diffuse+value+rim*152
      leather[k+1]=3+18*diffuse+value*.79+rim*58
      leather[k+2]=11+21*diffuse+value*.78+rim*20
      leather[k+3]=Math.min(255,p*21000)
    }
    function draw(a:number){
      const c=Math.cos(-.58+a*.4),s=Math.sin(-.58+a*.4),t=Math.sin(.28+a),u=Math.cos(.28+a)
      buf.set(leather)
      for(let q=0;q<points.length;q++){
        const k=points[q],x=xs[q],y=ys[q],z=zs[q],h=x*c+y*s,v=-x*s+y*c
        const d=(h*u-z*t)*170,m=Math.abs(d)
        if(m>30)continue
        const light=.35+.65*Math.max(0,-.48*x-.66*y+.55*z)
        const arc=Math.atan2(v,h*t+z*u)*170
        const lane=Math.round((m-6)/6.2)
        const row=m-6-lane*6.2
        const stitch=((arc+row*.48+lane*2+9000)%10)-5
        const inset=row*row/3.8+stitch*stitch/24
        let b=m<1.9?.19:m<3.2?1.48:m<22?.88:.95
        if(lane>=0&&lane<3&&inset<1.9){
          const f=(inset>1?.10:1-row*.18)*light
          buf[k]=255*f;buf[k+1]=228*f;buf[k+2]=180*f
        }else{
          if(Math.abs(m-23)<1)b=.60
          for(let l=0;l<3;l++)buf[k+l]*=b
        }
      }
      ctx!.putImageData(pixels,0,0)
    }
    let visible=true
    const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting})
    io.observe(el)
    const mq=matchMedia('(prefers-reduced-motion: reduce)')
    let now=0,goal=0,frame=0,boost=0
    const tick=()=>{
      frame=0
      if(!visible)return
      if(mq.matches){draw(0);return}
      boost*=.86;now+=(goal+boost-now)*.18;draw(now)
      if(Math.abs(now-goal)>.002||boost>.001)frame=requestAnimationFrame(tick)
    }
    function move(x:number){goal=x;if(visible&&!frame&&!mq.matches)frame=requestAnimationFrame(tick)}
    pulse.current=()=>{boost=.34;move(goal)}
    const onMove=(e:PointerEvent)=>move(.9*(e.offsetX/el.clientWidth-.5))
    const leave=()=>move(0)
    draw(0)
    el.addEventListener('pointermove',onMove)
    el.addEventListener('pointerleave',leave)
    return ()=>{io.disconnect();cancelAnimationFrame(frame);el.removeEventListener('pointermove',onMove);el.removeEventListener('pointerleave',leave)}
  },[])
  useEffect(()=>{if(!saved)pulse.current()},[seq,saved])
  return <div className="flight" aria-hidden="true">
    <svg viewBox="0 0 430 300" preserveAspectRatio="xMaxYMid slice">
      {Array.from({length:31},(_,i)=><path key={i} d={'M -25 '+(280+i*5)+' C 160 '+(280-i*6)+' 215 '+(70+i*9)+' 475 '+(-90+i*8)}/>)}
    </svg>
    <canvas ref={ref} width="340" height="340"/>
  </div>
}