// Original Krikbuzz figures. The unmodified Hairline kernel is loaded from the same origin.
// The React controls and the pointer share a selection; only pointer changes emit a pick.
export function mount(shape,stage,svg,pick){
  if(typeof HL==='undefined')return {destroy(){},focus(){}}
  const {Cam,proj,fit,facing,rings,prism,put,solid,mk,open,seg,poly,rrect,ringAt,disposer,register,pointer,tween,tval,tset,tdone,clamp}=HL
  const scale={balls:1.84,wicket:1.88,scorebook:1.73}[shape]
  const bag=disposer(),C=Cam(45,.5,scale)
  if(shape==='balls')fit(C,[[-21,-20,0],[196,20,0],[-21,-20,62],[196,20,62]],200,166)
  if(shape==='wicket')fit(C,[[-55,-25,0],[55,25,0],[0,0,141]],200,166)
  if(shape==='scorebook')fit(C,[[-66,-52,0],[66,52,0],[0,0,84]],200,177)
  const P=proj(C),front=facing(C),root=mk('g',{},svg)
  const slab=(x,y,w,d,r,z,h)=>{
    const s=solid(root),[a,b]=rings(x,y,x+w,y+d,r,.75)
    put(s,prism(P,front,a,b,z,z+h))
    return s
  }
  const stroke=(g,d,kind='nf lo')=>mk('path',{d,class:kind},g)
  const items=[]
  let hit
  if(shape==='balls'){

    slab(-21,-20,217,40,8,0,5);
    for(let i=0;i<6;i++){
      const x=i*35, r=13*1.84;
      const [cx,cy]=P(x,0,19+[0,2,4,10,4,0][i]);
      stroke(root,poly(ringAt(P,rrect(x-14,-14,x+14,14,14,12),5)));
      const g=mk('g',{},root);
      const edge=stroke(g,poly(Array.from({length:60},(_,k)=>[r*Math.cos(k*Math.PI/30),r*Math.sin(k*Math.PI/30)])),'sil');
      for(let j=-1;j<=1;j++){
        const pts=Array.from({length:31},(_,k)=>{
          const a=(.02+.96*k/30)*Math.PI;
          return [r*.41*Math.sin(a)+j*2,r*.98*Math.cos(a)];
        });
        stroke(g,open(pts),j?'nf lo':'nf');
        if(!j)stroke(g,pts.filter((_,k)=>k%2).map(([u,v])=>seg([u-3,v-1],[u+3,v+1])).join(''));
      }
      items.push({idx:i,rest:i===3,edge,target:a=>a===i?1:Math.abs(i-a)===1?.35:.09,
        draw:v=>g.setAttribute('transform','translate('+cx+' '+(cy-45*v)+') rotate('+(-38+i*16+28*v)+')')});
    }
    hit=([x,y])=>clamp(Math.round((x-P(0,0,0)[0])/(P(35,0,0)[0]-P(0,0,0)[0])),0,5)
  }
  if(shape==='wicket'){

    slab(-59,-23,118,46,9,0,5);
    stroke(root,seg(P(-55,13,5),P(55,13,5)),'nf');

    for(let i=0;i<3;i++){
      const x=(i-1)*36;
      slab(x-10,-10,20,20,10,5,3);
      const s=slab(x-6,-6,12,12,6,8,95);
      [20,23,92,95].forEach(z=>stroke(root,open(ringAt(P,rrect(x-6,-6,x+6,6,6,7),z).slice(0,14))));
      items.push({idx:i,edge:s.sil,rest:i===1,target:()=>0,draw:()=>{}});
    }
    for(let i=0;i<2;i++){
      const x=(i-1)*36,mid=P(x+18,0,107);
      const g=mk('g',{},root);
      const shape=[[0,-2],[7,-2],[8,-4],[27,-4],[29,-2],[36,-2],[36,2],[29,2],[27,4],[8,4],[7,2],[0,2]];
      const path=shape.map(([u,v])=>P(x+u,0,107+v));
      const edge=stroke(g,poly(HL.fillet(path,path.map(()=>1))),'sil');
      for(const k of [10,13,23,26])stroke(g,seg(P(x+k,0,104),P(x+k,0,110)));
      items.push({idx:i*2,edge,rest:false,target:a=>a===1?.75:a===i*2?1:0,
        draw:v=>g.setAttribute('transform','translate(0 '+(-35*v)+') rotate('+((i?1:-1)*(v*34+2))+' '+mid.join(' ')+')')});
    }
    hit=([x,y])=>x<176?0:x>224?2:1
  }
  if(shape==='scorebook'){

    slab(-67,-50,134,100,7,0,5);
    for(let i=0;i<10;i++){
      const z=5+4*i, y=48-i*1.45;
      const s=slab(-64,y-96,128,96,6,z,3);
      const edge=s.sil;
      for(let j=0;j<6;j++)stroke(s.g,seg(P(-39,y-75+j*12,z+3),P(54,y-75+j*12,z+3)));
      for(const x of [-20,13,35])stroke(s.g,seg(P(x,y-79,z+3),P(x,y-9,z+3)));
      for(let j=0;j<5;j++)stroke(s.g,poly(ringAt(P,rrect(-57,y-84+j*17,-51,y-78+j*17,3,6),z+3)));
      items.push({idx:i,edge,rest:i===9,target:a=>i>a?1:i===a?.32:0,
        draw:v=>s.g.setAttribute('transform','translate(0 '+(-48*v)+')')});
    }
    hit=([x,y])=>clamp(Math.round((270-y)/12),0,9)
  }
  for(const item of items){
    item.tw=tween(0)
    item.draw(0)
    item.prev=0
    item.edge.classList.toggle('hi',item.rest)
  }
  const loop=register(stage,(_,now)=>{
    let busy=false
    for(const item of items){
      const v=tval(item.tw,now)
      if(item.prev!==v){item.draw(v);item.prev=v}
      if(!tdone(item.tw,now))busy=true
    }
    return busy
  })
  let active=-1
  function focus(i){
    if(active===i)return
    const from=i<0?active:i,now=performance.now()
    active=i
    for(const item of items){
      tset(item.tw,i<0?0:item.target(i),now,Math.abs(from-item.idx)*35)
      item.edge.classList.toggle('hi',i<0?item.rest:item.idx===i)
    }
    loop.wake()
  }
  // React maps a stump to an actual dismissal and clamps empty slots.
  const point=p=>pick(hit(p))
  bag.add(pointer(stage,{move:point,down:point,leave:()=>{}}))
  bag.add(loop.unregister)
  bag.add(()=>svg.replaceChildren())
  return {focus,destroy:bag.dispose}
}
