type Sample={group:string,id:number,ok:boolean,raw:boolean,ms:number,cost:number|null,unavailable:boolean}
type Usage={at:string,usageToday:Record<string,number>,coverage:{total:number,local:number}}
const escape=(s:string)=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function dashboard(at:string,model:string,usage:Usage,samples:Sample[],questions:string[]){
  const {total,local}=usage.coverage
  const groups=[...new Set(samples.map(s=>s.group))]
  const stats=(label:string,metric:string)=>'<section><b>'+metric+'</b>'+label+'</section>'
  const day=Object.values(usage.usageToday).reduce((n,x)=>n+x,0)
  return `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'">
<title>Match AI · Krikbuzz Live</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f4f5ef;color:#132e29;font:16px/1.5 system-ui;font-variant-numeric:tabular-nums}
main{margin:auto;max-width:940px;padding:4vw 5vw 72px}header{border-bottom:1px solid #b8c9c0;padding-bottom:14px;font-weight:750}
h1{font-size:clamp(32px,5vw,54px);letter-spacing:-.05em;line-height:1.1;margin:32px 0 8px}p,small{color:#465e55;overflow-wrap:anywhere}h2{margin-top:36px;letter-spacing:-.03em;font-size:22px}
.metrics{display:grid;grid-template-columns:repeat(3,1fr);gap:1px;background:#285046;border-radius:14px;overflow:hidden;margin-top:24px}
section{background:#0b3029;color:white;padding:18px;font-size:14px}section b{display:block;color:#eaff82;font-size:clamp(24px,4vw,36px);letter-spacing:-.04em}
details{background:white;border-bottom:1px solid #dbe3de}summary{cursor:pointer;padding:15px;font-weight:700}summary span{float:right;font-weight:550;color:#075c47}
summary:focus-visible{outline:3px solid #bf5206}details p{padding:0 15px}ol{margin:0;padding:0 16px 12px;list-style:none}
li{border-top:1px solid #dbe3de;padding:9px 0}li small{display:block}mark{background:#ffedc2;color:#704207;padding:2px 5px}
dl{display:grid;grid-template-columns:1fr auto;gap:8px}dd{font-weight:700}
@media(max-width:600px){.metrics{grid-template-columns:1fr}section{display:flex;justify-content:space-between;align-items:center}summary span{float:none;display:block;padding-left:18px}}
</style><main><header>Krikbuzz Live &nbsp; / &nbsp; Engineering</header>
<h1>Match AI quality</h1><small>Recorded ${escape(at)} · ${escape(model)}</small>
<div class="metrics">${stats('Correct decisions',samples.filter(s=>s.ok).length+' / '+samples.length)}
${stats('Raw label matches',samples.filter(s=>s.raw).length+' / '+samples.length)}
${stats('Local captions',local+' / '+total)}</div>
<h2>Decision review</h2><p>Expand a row to inspect synthetic inputs. Timing includes the provider request and the local decision. Amber marks a label that differed from the expected one.</p>
${groups.map(group=>{
  const list=samples.filter(s=>s.group===group)
  const ms=list.map(s=>s.ms).sort((a,b)=>a-b)
  return '<details><summary>'+escape(group)+'<span>'+list.filter(s=>s.ok).length+' / '+list.length+' · p95 '+ms[Math.ceil(.95*ms.length)-1]+' ms</span></summary><ol>'+
    list.map(s=>'<li>'+escape(questions[s.id-1])+'<small>#'+s.id+' · '+s.ms+' ms · '+(s.ok?'Correct':s.unavailable?'Unavailable':'Incorrect')+(s.raw?'':' · <mark>Label mismatch</mark>')+'</small></li>').join('')+'</ol></details>'
}).join('')}
<h2>Production usage</h2><p>UTC day through ${escape(usage.at)}. App estimates exclude standalone tests and other applications.</p><dl>
${Object.entries(usage.usageToday).map(([name,n])=>'<dt>'+escape(name.replace('_budget',''))+'</dt><dd>'+n.toFixed(2)+'</dd>').join('')}
<dt>Total neurons</dt><dd>${day.toFixed(2)}</dd></dl>
<p>Caption coverage is a rolling source count, not a factual accuracy score. The fixed evaluation set tests known examples. Performance on other inputs may differ.</p></main></html>`
}
