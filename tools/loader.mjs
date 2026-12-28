// The loading picture: the game itself paints him with a long neck, and his head and the fruit. index.html gets the pictures at build time (vite.config.js).
// Run again after a change to his model, his paint or his line; check says when it was forgotten. usage: loader [--check: paint him, store nothing, and say whether he still looks like the stored pictures; exits with 1 if not] [--k=1.5 pictures' pixels for one of the loading page's units] [--q=0.8]   (the dev server must run)
import { open, mkdirSync, readFileSync, writeFileSync } from './lib.mjs';
const arg = (n, d) => Number(process.argv.find((a) => a.startsWith(`--${n}=`))?.split('=')[1] ?? d),
  K = arg('k', 1.5),
  Q = arg('q', 0.8),
  /** where he holds the fruit: up, ahead, turned */ FRUIT = (process.env.FRUIT ?? '-0.2,0.16,0.9').split(',').map(Number),
  /** the loading page's units for a metre */ UNIT = 105,
  /** how much longer the neck gets, metres */ LONG = 6.6;
process.env.HEADLESS ??= '1';
const { browser, page, errors } = await open({
  w: 2400,
  h: 1350,
  query: '?new&skip',
  /* the same start every time, or he blinks */ steady: true,
});
/* eats: once more, with the fruit in his mouth as the game holds it and his eyes shut; of that only the head is kept */
const paint = (page, eats) =>
  page.evaluate(
    async ([K, Q, UNIT, LONG, eats, FRUIT]) => {
      const g = dbg.game,
        h = g.hero,
        pipe = g.pipe,
        V3 = h.pos.constructor,
        M4 = h.mouth.constructor,
        Q4 = h.b.head.q.constructor,
        v3 = (x = 0, y = 0, z = 0) => new V3(x, y, z);
      dbg.freeze(true);
      dbg.story.mute();
      dbg.story.noSave();
      dbg.setTime(9);
      dbg.reveal(1);
      dbg.teleport(0, 0.5, Math.PI / 2);
      dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, own: false });
      for (let i = 0; i < 90; i++) {
        h.shut = eats ? 1 : 0;
        g.step(1 / 60);
      }
      /* ---- his bones: the body as he stands, the neck laid forward by hand */
      const B = h.b,
        mat = (b) => new M4().compose(b.p, b.q, v3(1, 1, 1)).multiply(new M4().makeTranslation(-b.p0.x, -b.p0.y, -b.p0.z)),
        M = {},
        NECK = ['neck1', 'neck2', 'neck3', 'neck4', 'neck5', 'neck6', 'head'],
        /** which way each part points, degrees over the horizon */ UP = [56, 40, 24, 12, 5, 3];
      for (const n in B) M[n] = mat(B[n]);
      const headWas = M.head.clone().invert();
      let at = B.neck1.p.clone();
      NECK.forEach((n, i) => {
        const b = B[n],
          next = B[NECK[i + 1]],
          d = next ? next.p0.clone().sub(b.p0) : null,
          rest = d ? Math.atan2(d.y, d.z) : 0,
          up = d ? (UP[i] * Math.PI) / 180 : 0.04,
          q = new Q4().setFromAxisAngle(v3(1, 0, 0), rest - up);
        M[n] = new M4().compose(at.clone(), q, v3(1, 1, 1)).multiply(new M4().makeTranslation(-b.p0.x, -b.p0.y, -b.p0.z));
        if (d) at.add(d.applyQuaternion(q));
      });
      for (const n in B) if (/^(bag|eye|lid|wig)/.test(n)) M[n] = M.head.clone().multiply(headWas).multiply(M[n]);
      /* ---- every point where the bones put it; then the neck drawn out between two points */
      const cut = M.neck5.clone().multiply(new M4().makeTranslation(0, 0, 0)),
        n5 = B.neck5.p0.clone().applyMatrix4(cut),
        n4 = B.neck4.p0.clone().applyMatrix4(M.neck4),
        A = n4.z + 0.1,
        Z = n5.z + 0.12,
        long = (z) => LONG * Math.min(1, Math.max(0, (z - A) / (Z - A))),
        /** a long neck is not a pipe: it sags a little and comes up again */ bend = (z) => {
          const t = Math.min(1, Math.max(0, (z - A) / (Z + LONG - A)));
          return -0.16 * Math.sin(Math.PI * t) ** 2;
        };
      const him = [];
      pipe.scene.traverse((o) => {
        if (o.isSkinnedMesh && /uPart/.test(o.material.fragmentShader ?? '')) him.push(o);
      });
      const depths = [];
      pipe.heroShadow.traverse((o) => o.isSkinnedMesh && him.some((q) => q.geometry === o.geometry) && depths.push(o));
      const done = new Set();
      for (const o of [...him, ...depths]) {
        const G = o.geometry;
        if (done.has(G)) continue;
        done.add(G);
        const P = G.attributes.position,
          N = G.attributes.normal,
          I = G.attributes.skinIndex,
          W = G.attributes.skinWeight,
          side = G.attributes._side,
          nrm = G.attributes._nrm,
          names = o.skeleton.bones.map((b) => b.name),
          n = P.count,
          rest = new Float32Array(P.array.length),
          shift = new Float32Array(n),
          a = v3(),
          t = v3(),
          s = v3();
        const skin = (i, v, dir) => {
          s.set(0, 0, 0);
          for (let k = 0; k < 4; k++) {
            const w = W.getComponent(i, k);
            if (!w) continue;
            const m = M[names[I.getComponent(i, k)]];
            t.copy(v);
            if (dir) t.transformDirection(m).multiplyScalar(v.length());
            else t.applyMatrix4(m);
            s.addScaledVector(t, w);
          }
          return s;
        };
        const pos = [],
          nor = [];
        for (let i = 0; i < n; i++) {
          a.fromBufferAttribute(P, i);
          rest.set([a.x, a.y, a.z], i * 3);
          pos.push(skin(i, a).clone());
          if (N) nor.push(skin(i, a.fromBufferAttribute(N, i), true).clone().normalize());
        }
        /* strokes stay as long as they are: each moves as one piece */
        const own = new Float32Array(n).fill(NaN);
        let more = null;
        if (side) {
          for (const at of [side, nrm])
            for (let i = 0; i < n; i++) {
              a.set(at.getX(i), at.getZ(i), -at.getY(i));
              skin(i, a, true);
              at.setXYZ(i, s.x, -s.z, s.y);
            }
          const up = Int32Array.from({ length: n }, (_, i) => i),
            root = (i) => (up[i] === i ? i : (up[i] = root(up[i])));
          const X = G.index;
          for (let i = 0; i < X.count; i += 3) {
            up[root(X.getX(i))] = root(X.getX(i + 1));
            up[root(X.getX(i + 1))] = root(X.getX(i + 2));
          }
          const parts = {};
          for (let i = 0; i < n; i++) (parts[root(i)] ??= []).push(i);
          more = [];
          for (const p of Object.values(parts)) {
            const z = p.reduce((q, i) => q + pos[i].z, 0) / p.length;
            for (const i of p) own[i] = long(z);
            const y = p.reduce((q, i) => q + pos[i].y, 0) / p.length;
            if (z > A - 0.45 && z < Z + 0.05 && y > n4.y - 0.12) more.push({ p, z });
          }
          for (let i = 0; i < n; i++) pos[i].z += own[i];
        } else
          for (let i = 0; i < n; i++) {
            own[i] = long(pos[i].z);
            pos[i].z += own[i];
          }
        for (let i = 0; i < n; i++) {
          shift[i] = own[i];
          pos[i].y += bend(pos[i].z);
        }
        const F = (a) => new P.constructor(a, 3);
        G.setAttribute('position', F(new Float32Array(pos.flatMap((p) => [p.x, p.y, p.z]))));
        if (N) G.setAttribute('normal', F(new Float32Array(nor.flatMap((p) => [p.x, p.y, p.z]))));
        G.setAttribute('_rest', F(rest));
        G.setAttribute('_shift', new P.constructor(shift, 1));
        window.__marks = more?.length ?? window.__marks;
        if (more?.length) {
          /* the strokes on his nape go on along the longer neck, not evenly */
          const src = {};
          for (const k in G.attributes) src[k] = G.attributes[k];
          const add = Object.fromEntries(Object.keys(src).map((k) => [k, []])),
            ix = Array.from(G.index.array);
          let c = n,
            r = 7;
          const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
          const tri = {};
          const of = new Map();
          more.forEach((m, q) => m.p.forEach((i) => of.set(i, q)));
          for (let i = 0; i < G.index.count; i += 3) {
            const q = of.get(G.index.getX(i));
            if (q !== undefined) (tri[q] ??= []).push(G.index.getX(i), G.index.getX(i + 1), G.index.getX(i + 2));
          }
          for (let go = 0.35; go < LONG - 0.2; go += 0.42 + 0.5 * rnd())
            more.forEach((m, q) => {
              if (rnd() < 0.45) return;
              const map = new Map(),
                dz = go + 0.2 * rnd() - own[m.p[0]];
              for (const i of m.p) {
                map.set(i, c++);
                for (const k in src)
                  for (let e = 0; e < src[k].itemSize; e++) {
                    let v = src[k].array[i * src[k].itemSize + e];
                    if (k === 'position' && e === 2) v += dz;
                    if (k === 'position' && e === 1) v += bend(pos[i].z + dz) - bend(pos[i].z);
                    add[k].push(v);
                  }
              }
              for (const i of tri[q] ?? []) ix.push(map.get(i));
            });
          for (const k in src) {
            const T = src[k].array.constructor,
              all = new T(src[k].array.length + add[k].length);
            all.set(src[k].array);
            all.set(add[k], src[k].array.length);
            G.setAttribute(k, new P.constructor(all, src[k].itemSize, src[k].normalized));
          }
          G.setIndex(ix);
        }
      }
      /* the points already stand where they belong: the bones do nothing more */
      for (const o of [...him, ...depths])
        o.skeleton.bones.forEach((b, i) =>
          b.matrixWorld.copy(h.root.matrixWorld).multiply(o.skeleton.boneInverses[i].clone().invert()),
        );
      /* the paint is laid on the long neck, not drawn out with it */
      for (const o of him) {
        const m = o.material;
        m.vertexShader = m.vertexShader
          .replace('out vec3 vRest', 'in vec3 _rest; in float _shift; out float vShift; out vec3 vRest')
          .replace('vRest=position;', 'vRest=_rest; vShift=_shift;');
        m.fragmentShader = m.fragmentShader
          .replace('in vec3 vRest', 'in float vShift; in vec3 vRest')
          .replace(
            'void main(){ vec4 n3=nz(vRest*1.9), n=nz(vRest*.23+.13+(n3.rga-.5)*.022), n2=nz(vRest*.50+.4+(n3.gar-.5)*.03);',
            'void main(){ vec3 vLong=vRest+vec3(0.,vShift,0.); vec4 n3=nz(vLong*1.9), n=nz(vLong*.23+.13+(n3.rga-.5)*.022), n2=nz(vLong*.50+.4+(n3.gar-.5)*.03);',
          )
          .replace('hatch(vRest,', 'hatch(vLong,');
        if (!m.fragmentShader.includes('vLong'))
          throw new Error('his shader has changed: tools/loader.mjs no longer finds the place');
        m.needsUpdate = true;
      }
      /* ---- the picture: from the side, a little from above, no perspective to speak of */
      const PX = UNIT * K,
        D = 90,
        EL = 0.13,
        cam = g.rig.cam.clone(),
        H = g.r.domElement.height,
        WW = g.r.domElement.width,
        mid = 3.2;
      cam.clearViewOffset();
      cam.aspect = WW / H;
      cam.fov = (2 * Math.atan(H / PX / 2 / D) * 180) / Math.PI;
      cam.near = 1;
      cam.far = 200;
      const o0 = h.root.matrixWorld.elements;
      const gx = o0[12],
        gy = o0[13],
        gz = o0[14];
      cam.position.set(gx + mid, gy + 1.6 + Math.sin(EL) * D, gz + Math.cos(EL) * D);
      cam.lookAt(gx + mid, gy + 1.6, gz);
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      const only = (list) => {
          const keep = new Set(list);
          for (const o of list) for (let p = o.parent; p; p = p.parent) keep.add(p);
          pipe.scene.traverse((o) => {
            if (o !== pipe.scene) o.visible = keep.has(o);
          });
        },
        cv = document.createElement('canvas'),
        c = cv.getContext('2d', { willReadFrequently: true });
      cv.width = WW;
      cv.height = H;
      const focus = v3(gx, gy + 1, gz),
        take = (list) => {
          only(list);
          pipe.render(cam, focus);
          c.drawImage(g.r.domElement, 0, 0);
          return c.getImageData(0, 0, WW, H);
        };
      if (pipe.lights) pipe.lights.scene.visible = false;
      take([]);
      const paper = take([]);
      /** how much darker than the paper, and everything outside him clear */ const lift = (list) => {
        const im = take(list),
          d = im.data,
          p = paper.data,
          n = WW * H,
          out = new Uint8Array(n),
          st = [];
        for (let i = 0; i < n * 4; i += 4) for (let e = 0; e < 3; e++) d[i + e] = Math.min(255, (255 * d[i + e]) / p[i + e]);
        const bare = (i) => Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) > 238;
        const push = (i) => {
          if (!out[i] && bare(i)) {
            out[i] = 1;
            st.push(i);
          }
        };
        for (let x = 0; x < WW; x++) (push(x), push(n - 1 - x));
        while (st.length) {
          const i = st.pop(),
            x = i % WW;
          if (x) push(i - 1);
          if (x < WW - 1) push(i + 1);
          if (i >= WW) push(i - WW);
          if (i < n - WW) push(i + WW);
        }
        let x0 = WW,
          x1 = 0,
          y0 = H,
          y1 = 0;
        for (let i = 0; i < n; i++)
          if (out[i]) d[i * 4 + 3] = 0;
          else {
            const x = i % WW,
              y = (i / WW) | 0;
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
          }
        return { im, box: [x0 - 2, y0 - 2, x1 + 3, y1 + 3] };
      };
      const spot = (x, y) => {
          const p = v3(gx + x, gy + y, gz).project(cam);
          return [((p.x + 1) / 2) * WW, ((1 - p.y) / 2) * H];
        },
        save = async (im, [x0, y0, x1, y1], fade) => {
          const a = document.createElement('canvas');
          a.width = Math.ceil(x1 - x0);
          a.height = Math.ceil(y1 - y0);
          const q = a.getContext('2d');
          q.putImageData(im, -x0, -y0);
          if (fade) {
            /* where head and neck meet, one passes into the other */ const f = q.createLinearGradient(
              fade[0] - x0,
              0,
              fade[1] - x0,
              0,
            );
            f.addColorStop(0, fade[2] ? '#000' : '#0000');
            f.addColorStop(1, fade[2] ? '#0000' : '#000');
            q.globalCompositeOperation = 'destination-in';
            q.fillStyle = f;
            q.fillRect(0, 0, a.width, a.height);
          }
          const b = await new Promise((r) => a.toBlob(r, 'image/webp', Q));
          const u = await new Promise((r) => {
            const f = new FileReader();
            f.onload = () => r(f.result);
            f.readAsDataURL(b);
          });
          return { data: u.split(',')[1], w: a.width, h: a.height };
        };
      const l = g.session.loot.find((q) => q.kind === 'fruit'),
        skin = l.prop.all.filter((m) => {
          let p = m;
          while (p.parent) p = p.parent;
          return p === pipe.scene;
        });
      l.prop.visible = true;
      if (eats) {
        const inHead = h.mouth.clone().premultiply(h.root.matrixWorld.clone().multiply(mat(B.head)).invert()),
          away = M.head
            .clone()
            .premultiply(new M4().makeTranslation(0, 0, LONG))
            .premultiply(h.root.matrixWorld);
        l.prop.follow(
          away
            .multiply(inHead)
            .multiply(new M4().makeTranslation(0, FRUIT[0], FRUIT[1]))
            .multiply(
              new M4().makeRotationX(FRUIT[2]) /* a little lower than in the game: from the side his nose is to be seen */,
            ),
        );
      }
      const all = lift(eats ? [...him, ...skin] : him),
        [x0, y0, x1, y1] = all.box.map(Math.round),
        J = Math.round(spot(Z + LONG - 0.12, 0)[0]),
        S = Math.round(0.3 * PX),
        J0 = Math.round(spot(A + 0.3, 0)[0]),
        ground = spot(0, 0)[1];
      const STEP = 34,
        edge = (x) => {
          let a = 0,
            b = 0,
            n = 0;
          for (let u = x - 4; u <= x + 4; u++) {
            const dark = [];
            for (let y = y0; y < y1; y++) {
              const i = (y * WW + u) * 4;
              if (all.im.data[i + 3] && all.im.data[i] < 90) dark.push(y);
            }
            a += dark[0];
            b += dark.at(-1);
            n++;
          }
          return [Math.round((a / n - y0) * 10) / 10, Math.round((b / n - y0) * 10) / 10];
        },
        edges = [];
      for (let x = J0; x < J + STEP; x += STEP) edges.push(edge(x));
      const debug = (() => {
        c.putImageData(all.im, 0, 0);
        return cv.toDataURL('image/png').split(',')[1];
      })();
      const body = await save(all.im, [x0, y0, J + 2, y1]),
        hy = (() => {
          /* only the rows his head needs */ let a = H,
            b = 0;
          for (let y = y0; y < y1; y++)
            for (let x = J - S; x < x1; x++)
              if (all.im.data[(y * WW + x) * 4 + 3]) {
                a = Math.min(a, y);
                b = Math.max(b, y);
              }
          return [a - 2, b + 3];
        })(),
        head = await save(all.im, [J - S, hy[0], x1, hy[1]], [J - S, J, 0]);
      l.prop.place(gx + 2, gy + 1.6, gz, 0.6, 0, 1);
      const fr = lift(skin);
      const fb = fr.box.map(Math.round),
        fruit = await save(fr.im, fb);
      const mouth = v3(0, -0.16, 0.74).add(B.head.p0).applyMatrix4(M.head);
      mouth.z += LONG;
      const mm = spot(mouth.z, mouth.y);
      return {
        debug,
        marks: window.__marks,
        pics: { body, head, fruit },
        /* everything in the pictures' own pixels, from the body's left upper corner */ at: {
          k: K,
          ground: Math.round(ground - y0),
          from: J0 - x0,
          to: J - x0,
          soft: S,
          head: [J - S - x0, hy[0] - y0],
          mouth: mm.map((v, i) => Math.round(v - [x0, y0][i])),
          /* the neck's upper and lower edge, every `step` from `from` on: the head is put on so that both go on */ step: STEP,
          edges,
        },
      };
    },
    [K, Q, UNIT, LONG, eats, FRUIT],
  );
const out = await paint(page, false);
await page.reload();
await page.waitForFunction(() => window.dbg?.game.frames > 3);
const bite = await paint(page, true);
out.pics.bite = bite.pics.head;
out.at.bite = bite.at.head;
const dir = 'src/ui/loading';
if (process.argv.includes('--check')) {
  const at = readFileSync(`${dir}/at.json`, 'utf8').trim() === JSON.stringify(out.at),
    seen = [];
  for (const [n, p] of Object.entries(out.pics))
    seen.push([
      n,
      await page.evaluate(
        async (two) => {
          const [a, b] = await Promise.all(
            two.map(async (d) => {
              const i = new Image();
              i.src = 'data:image/webp;base64,' + d;
              await i.decode();
              const c = document.createElement('canvas');
              c.width = i.width;
              c.height = i.height;
              const q = c.getContext('2d');
              q.fillStyle = '#fff';
              q.fillRect(0, 0, c.width, c.height);
              q.drawImage(i, 0, 0);
              return q.getImageData(0, 0, c.width, c.height);
            }),
          );
          if (a.width !== b.width || a.height !== b.height) return { size: [a.width, a.height, b.width, b.height] };
          let sum = 0,
            most = 0,
            clear = 0;
          for (let i = 0; i < a.data.length; i += 4) {
            const d = Math.max(...[0, 1, 2].map((e) => Math.abs(a.data[i + e] - b.data[i + e])));
            sum += d;
            most = Math.max(most, d);
            if (d > 24) clear++;
          }
          const n = a.data.length / 4;
          return { mean: +(sum / n).toFixed(3), most, clear: +((100 * clear) / n).toFixed(3) };
        },
        [readFileSync(`${dir}/${n}.webp`).toString('base64'), p.data],
      ),
    ]);
  /* two runs on one machine agree to the pixel; the little that is let through is for another graphics card or browser */
  const off = seen.filter(([, d]) => d.size || d.mean > 0.05 || d.clear > 0.01);
  if (!at) off.push(['at.json', 'measures differ']);
  if (errors.length) off.push(['errors', errors.slice(0, 3)]);
  console.log(off.length ? 'he looks different now: ' + JSON.stringify(Object.fromEntries(off)) : 'as stored');
  await browser.close();
  process.exit(off.length ? 1 : 0);
}
mkdirSync(dir, { recursive: true });
mkdirSync('captures', { recursive: true });
writeFileSync('captures/loader.png', Buffer.from(out.debug, 'base64'));
for (const [n, p] of Object.entries(out.pics)) {
  writeFileSync(`${dir}/${n}.webp`, Buffer.from(p.data, 'base64'));
  console.log(n, p.w + 'x' + p.h, Buffer.from(p.data, 'base64').length, 'bytes');
}
writeFileSync(`${dir}/at.json`, JSON.stringify(out.at) + '\n');
console.log(JSON.stringify(out.at), 'strokes on the neck', out.marks);
console.log('errors', errors.length, errors.slice(0, 3).join('\n'));
await browser.close();
