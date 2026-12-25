// installed in the page after load: true cost per frame, renders back to back with a GPU sync
window.B = (() => {
  const g = dbg.game, gl = g.r.getContext(), px = new Uint8Array(4);
  const sync = () => { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
  const med = (a) => { const s = a.slice().sort((x, y) => x - y); return +s[s.length >> 1].toFixed(2); }, p90 = (a) => { const s = a.slice().sort((x, y) => x - y); return +s[Math.floor(s.length * 0.9)].toFixed(2); };
  let tc = 0, tp = 0, td = 0; const cull = g.world.cull.bind(g.world), pr = g.pipe.render.bind(g.pipe), dr = g.slice.draw.bind(g.slice);
  g.world.cull = (a, b) => { const t = performance.now(); cull(a, b); tc += performance.now() - t; };
  g.pipe.render = (a, b) => { const t = performance.now(); pr(a, b); tp += performance.now() - t; };
  g.slice.draw = (a) => { const t = performance.now(); dr(a); td += performance.now() - t; };
  const cost = (n = 30, warm = 12, act = true) => { for (let i = 0; i < warm; i++) { if (act) g.step(1 / 60); g.render(); sync(); } const T = [], St = [], Cu = [], Pi = [], Dr = [], Sy = []; for (let i = 0; i < n; i++) { const s = performance.now(); if (act) g.step(1 / 60); const s1 = performance.now(); tc = tp = td = 0; g.render(); const s2 = performance.now(); sync(); const e = performance.now(); T.push(e - s); St.push(s1 - s); Cu.push(tc); Pi.push(tp); Dr.push(td); Sy.push(e - s2); } return { ms: med(T), p90: p90(T), step: med(St), cull: med(Cu), pipeCpu: med(Pi), ui: med(Dr), gpuWait: med(Sy), calls: g.pipe.stats.calls, tris: g.pipe.stats.tris }; };
  const place = (x, z, o = {}) => { g.slice.mute(); g.frozen = true; g.rig.locked = false; g.override = { moveX: 0, moveY: 0, neckX: 0, neckY: o.neck ?? 0, run: false, sneak: false, camX: 0, own: false, ...(o.act ?? {}) }; dbg.setTime(o.hour ?? 12); g.world.reveal.fill(o.reveal ?? 1); dbg.teleport(x, z, o.yaw ?? 1.2); for (let i = 0; i < (o.settle ?? 100); i++) { g.step(1 / 60); if (i % 4 === 0) { g.world.cull(g.rig.cam, g.rig.focus); } } if (o.reveal !== 0) g.world.reveal.fill(o.reveal ?? 1); };
  return { g, gl, sync, cost, place, med, p90 };
})();
