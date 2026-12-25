// Shared by the checks in this folder: opens the game, real keys and mouse. From the triage of 2026-12-25; to be tidied up with C5 (docs/NEXT.md).
import { chromium } from 'playwright-core'; import { fileURLToPath } from 'node:url'; export { chromium };
export const D = fileURLToPath(new URL('../../captures/triage/', import.meta.url));
export async function open({ q='?new&skip&steer=screen', w=1280, h=720, headless=true, patch={}, url=process.env.URL??'http://localhost:5173/', init, dsf=1, args=[], ctxo={} }={}) {
  const browser = await chromium.launch({ channel:'chrome', headless, args:['--disable-features=MacWebContentsOcclusion,CalculateNativeWinOcclusion','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--js-flags=--expose-gc','--enable-precise-memory-info',...args] });
  const ctx = await browser.newContext({ viewport:{width:w,height:h}, deviceScaleFactor:dsf, ...ctxo }); if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(), errors=[]; page.on('pageerror',e=>errors.push(e.message)); page.on('console',m=>{ if(m.type()==='error') errors.push(m.text().slice(0,300)); });
  // patch: {'game/layout.ts': [[from,to],...]} rewrites what the dev server sends; the repo stays as it is
  for (const [f, subs] of Object.entries(patch)) await page.route('**/src/'+f+'*', async r => { const s = await r.fetch(); let t = await s.text(); for (const [a,b] of subs) { const hit = a instanceof RegExp ? a.test(t) : t.includes(a); if (!hit) { console.log("PATCH MISS", f, String(a)); } t = t.replace(a, b); } await r.fulfill({ response:s, body:t }); });
  await page.goto(url+q); const started = await page.waitForFunction(()=>window.dbg?.game.frames>2,null,{timeout:20000}).then(()=>true,()=>false);
  const held=new Set(), k=page.keyboard, wait=ms=>page.waitForTimeout(ms);
  const key=async(c,on)=>{ if(on&&!held.has(c)){held.add(c);await k.down(c);} else if(!on&&held.has(c)){held.delete(c);await k.up(c);} };
  const stop=async()=>{ for(const c of [...held]) await key(c,false); };
  const see=()=>page.evaluate(()=>{ const r=dbg.report(), g=dbg.game; return {t:+g.time.toFixed(2),clock:+g.clock.toFixed(2),x:+r.x.toFixed(2),z:+r.z.toFixed(2),yaw:r.yaw,neckY:+r.neckY.toFixed(2),head:r.head,speed:+r.speed.toFixed(2),cam:g.rig.yaw,busy:g.slice.busy,s:r.slice,gait:r.gait,blocked:r.blocked}; });
  const steer=async(s,x,z,{run=false,sneak=false}={})=>{ const a=Math.atan2(x-s.x,z-s.z)-s.cam,dx=Math.sin(a),dz=Math.cos(a); await key('d',dx>.38);await key('a',dx<-.38);await key('s',dz>.38);await key('w',dz<-.38);await key('Shift',run);await key('Space',sneak); };
  const go=async(x,z,o={})=>{ const t0=Date.now(); let still=0,last=null,side=0,sT=0; while(Date.now()-t0<(o.max??30)*1000){ const s=await see(); if(o.until?.(s)){await stop();return 'until';} if(Math.hypot(s.x-x,s.z-z)<(o.near??.8)){ if(!o.flow) await stop(); return 'there'; } if(last&&Math.hypot(s.x-last.x,s.z-last.z)<.02&&!s.busy) still++; else still=0; last=s; if(still>9){side=side>0?-1.4:1.4;sT=12;still=0;} let tx=x,tz=z; if(sT-->0){const a=Math.atan2(x-s.x,z-s.z)+side;tx=s.x+Math.sin(a)*5;tz=s.z+Math.cos(a)*5;} await steer(s,tx,tz,o); await wait(45);} await stop(); return 'time'; };
  const way=async(pts,o={})=>{ let r; for(const [i,p] of pts.entries()){ r=await go(p[0],p[1],{...o,flow:i<pts.length-1,near:i<pts.length-1?1.2:(o.near??.8)}); if(r==='until') return r; } return r; };
  const neck=(nx,ny)=>page.mouse.move(w/2+nx*w/2,h/2-ny*h/2,{steps:5}); const tap=async(c='e',ms=90)=>{await k.down(c);await wait(ms);await k.up(c);};
  const shot=n=>page.screenshot({path:D+'img/'+n+'.png'}); const js=(f,a)=>page.evaluate(f,a);
  return {browser,ctx,page,errors,started,key,stop,see,go,way,neck,tap,shot,js,wait,steer};
}
export const C=(x,z)=>[-23.2+x,-39.7+z];
