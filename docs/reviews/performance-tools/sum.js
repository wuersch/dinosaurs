const a=JSON.parse(require('fs').readFileSync(process.argv[2]||'scan.json','utf8'));
const by={};for(const r of a)(by[r.region]??=[]).push(r);
for(const[k,v]of Object.entries(by)){v.sort((x,y)=>y.ms-x.ms);const m=v.map(r=>r.ms).sort((x,y)=>x-y);console.log('\n'+k,'n',v.length,'median',m[m.length>>1],'min',m[0],'max',m[m.length-1]);for(const r of v.slice(0,4))console.log(JSON.stringify(r));}
const all=a.map(r=>r.ms).sort((x,y)=>x-y);console.log('all median',all[all.length>>1],'p95',all[Math.floor(all.length*.95)]);
const s=(k)=>{const m=a.map(r=>r[k]).sort((x,y)=>x-y);return k+' med '+m[m.length>>1]+' max '+m[m.length-1]};console.log(s('step'),s('cull'),s('pipeCpu'),s('ui'),s('gpuWait'),s('calls'),s('tris'));
for(const n of [0,1]){const m=a.filter(r=>r.neck===n).map(r=>r.ms).sort((x,y)=>x-y);console.log('neck',n,'median',m[m.length>>1]);}
