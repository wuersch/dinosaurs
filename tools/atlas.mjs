// The whole world from straight above, revealed and by day, as one picture; and the same with paths, walkable ground, stops, regions, people and places drawn over it.
// usage: atlas [outdir=docs/survey] [--box=-80,-32,-60,12] [--only: map.jpg alone] [--px=24: pixels per metre]   writes map.jpg, map_overlay.jpg, map.json. Needs the dev server.
import { open, mkdirSync, writeFileSync } from './lib.mjs';
const pos = process.argv.slice(2).filter((a) => !a.startsWith('--')),
  dir = pos[0] ?? 'docs/survey',
  PX = +(process.argv.find((a) => a.startsWith('--px='))?.slice(5) ?? 24),
  /* the picture, in metres; --box=x0,x1,z0,z1 for a piece of it */ [X0, X1, Z0, Z1] = process.argv.find((a) => a.startsWith('--box='))?.slice(6).split(',').map(Number) ?? [-62, 82, -114, 30],
  /* one tile, and what is drawn round it and cut off again, so that no edge shows */ TILE = 24,
  PAD = 5,
  side = (TILE + 2 * PAD) * PX;
mkdirSync(dir, { recursive: true });
const { browser, page, errors } = await open({ query: '?skip', w: side, h: side, steady: true });
const tiles = await page.evaluate(
  ([X0, X1, Z0, Z1, TILE, PAD, PX]) => {
    const g = dbg.game,
      st = dbg.story,
      pipe = g.pipe,
      cav = st.caves;
    g.frozen = true;
    st.noSave();
    st.mute();
    dbg.force({ moveX: 0, moveY: 0, neckX: 0, neckY: 0, run: false, sneak: false, camX: 0, own: false });
    dbg.setTime(11);
    dbg.reveal(1);
    g.rig.locked = true;
    /* two rules that keep his view free are what an overview must not have: "far from him only a breath of colour", and "what stands close to the camera
       folds into the ground", which seen from above empties a circle in the middle of every tile */ const RULES = [
      ['fragmentShader', 'float farAt(vec3 w){', 'float farAt(vec3 w){return 0.;'],
      ['vertexShader', 'float nc=length(P0.xz-uCam.xz);', 'float nc=99.;'],
    ];
    for (const [part, from, to] of RULES) {
      let n = 0;
      for (const s of [pipe.scene, pipe.shadowScene])
        s.traverse((o) => {
          const m = o.material;
          if (!m?.[part]?.includes(from)) return;
          m[part] = m[part].replace(from, to);
          m.needsUpdate = true;
          n++;
        });
      if (!n) throw new Error(`"${from}" is gone from the shaders: the map would show less than there is`);
    }
    const bone = g.hero.wig[0].skeleton.bones[0],
      cam = g.rig.cam.clone(),
      far = 900,
      c = document.createElement('canvas'),
      uni = pipe.scene.children.find((o) => o.material?.uniforms?.uSph).material.uniforms;
    c.width = (X1 - X0) * PX;
    c.height = (Z1 - Z0) * PX;
    const ctx = c.getContext('2d');
    cam.fov = (Math.atan((TILE / 2 + PAD) / far) * 360) / Math.PI;
    cam.aspect = 1;
    cam.near = far - 40;
    cam.far = far + 40;
    cam.up.set(0, 0, -1);
    cam.updateProjectionMatrix();
    g.world.far.brush = g.world.far.all = 90;
    window.atlasCanvas = c;
    let n = 0;
    for (let z = Z0; z < Z1; z += TILE)
      for (let x = X0; x < X1; x += TILE) {
        const cx = x + TILE / 2,
          cz = z + TILE / 2;
        /* he stands in the middle for a moment, so that people and things there are put out; time as good as stands still */ g.hero.teleport(
          cx,
          cz,
          0,
        );
        for (let i = 0; i < 3; i++) {
          cav.dark = 0.3;
          uni.uCave.value = 0.3;
          g.step(1e-5);
        }
        for (const o of pipe.scene.children) if (o.isSkinnedMesh && o.skeleton.bones[0] === bone) o.visible = false;
        pipe.heroShadow.visible = false;
        uni.uCave.value = uni.uGone.value = uni.uFire.value.w = uni.uBeam.value.w = uni.uLens.value.z = 0;
        pipe.fire = null;
        pipe.bog = 0;
        pipe.setTime(11);
        pipe.lamps.forEach((l) => (l.w = 0));
        /* and he himself is out of the way of every rule that keeps the view on him free */ uni.uSph.value.forEach((s) =>
          s.set(cx + 500, 3000, cz, 0),
        );
        g.world.pPos.array.fill(-99);
        g.world.pPos.needsUpdate = true;
        for (const b of g.world.batches) {
          b.ghost.fill(0);
          b.duck.fill(1);
          b.bend.fill(0);
          b.vel.fill(0);
        }
        cam.position.set(cx, far, cz);
        cam.lookAt(cx, 0, cz);
        const focus = g.rig.focus.clone().set(cx, 0, cz),
          H = uni.uRes.value.y,
          k = 1080 / H;
        /* one sheet of paper under all tiles */ pipe.lastFocus = null;
        pipe.paperScale = 1;
        pipe.paperOff.set(cx * PX * k, -cz * PX * k);
        g.world.cull(cam, focus);
        pipe.render(cam, focus);
        const s = g.canvas.width / (TILE + 2 * PAD);
        ctx.drawImage(g.canvas, PAD * s, PAD * s, TILE * s, TILE * s, (x - X0) * PX, (z - Z0) * PX, TILE * PX, TILE * PX);
        n++;
      }
    return n;
  },
  [X0, X1, Z0, Z1, TILE, PAD, PX],
);
const save = async (name) => {
  const b = await page.evaluate(() => atlasCanvas.toDataURL('image/jpeg', 0.82));
  writeFileSync(`${dir}/${name}`, Buffer.from(b.split(',')[1], 'base64'));
  console.log('wrote', `${dir}/${name}`);
};
await save('map.jpg');
if (process.argv.includes('--only')) {
  await browser.close();
  process.exit(0);
}
const data = await page.evaluate(
  async ([X0, X1, Z0, Z1, PX]) => {
    const A = await import('/src/dev/atlas.ts'),
      g = dbg.game,
      st = dbg.story,
      cav = st.caves,
      all = g.world.obstacles,
      /* as a new game begins */ before = all.map((o) => ({ ...o })),
      names = [
        [cav.door, 'hungry one, wants bread'],
        [cav.block, 'armoured one, cannot sleep'],
        ...cav.side.map((o) => [o, 'armoured one, cannot sleep']),
        [st.men.find((m) => m.p.id === 'guard') && all.find((o) => o.his), 'guard, wants a frog'],
      ],
      story = names.map(([o, name]) => ({ o: before[all.indexOf(o)], name }));
    /* the guard is only put in the way while the hero is near */ const bar = before.find((o) => o.his),
      m = st.men.find((q) => q.p.id === 'guard');
    bar.x = m.w.x;
    bar.z = m.w.z;
    const now = A.flood(before.filter((o) => !o.push));
    cav.stage({ fed: true, open: true, told: true });
    g.step(1e-5);
    const later = A.flood(all.filter((o) => !o.push && !o.his).map((o) => ({ ...o })));
    /* the cliffs are meshes and not in the list of plants */ const T_ = await import('/src/world/terrain.ts'), W_ = await import('/src/world/warmland.ts');
    const rock = [];
    g.pipe.scene.traverse((o) => {
      const p = o.geometry?.attributes?.aRock && o.geometry.attributes.position;
      if (!p) return;
      /* rock that stands out of the ground he is on, or falls away from it: the warm ground lies 2.5 m up. Large faces count along their sides too, not only at their corners */ const ix = o.geometry.index,
        n = ix ? ix.count : p.count,
        at = (i) => { const k = ix ? ix.getX(i) : i; return [p.getX(k), p.getY(k), p.getZ(k)]; },
        put = (x, y, z) => { const d = y - T_.heightAt(x, z); if ((y > 0.2 && y < 3) || (x > 48 && z < -72 && d > 0.3 && d < 3)) rock.push({ x, z }); };
      for (let i = 0; i < n; i += 3) {
        const t = [at(i), at(i + 1), at(i + 2)];
        for (let e = 0; e < 3; e++) {
          const a = t[e], b = t[(e + 1) % 3], m = Math.max(1, Math.ceil(Math.hypot(a[0] - b[0], a[2] - b[2])));
          for (let j = 0; j < m; j++) put(...a.map((v, q) => v + ((b[q] - v) * j) / m));
        }
      }
    });
    /* and the raised rims of the pools and the shore of the lake */ for (let x = W_.WARM_BOX.x0; x < W_.WARM_BOX.x1; x += 0.4)
      for (let z = W_.WARM_BOX.z0; z < W_.WARM_BOX.z1; z += 0.4) if (Math.abs(W_.rimNear(x, z)) < 0.3 || W_.warmWater(x, z) > 0.3) rock.push({ x, z });
    /* solid, but nothing drawn there: he would bump into air */ const drawn = g.world.items,
      air = all
        .filter((o) => !o.push && !o.his && o.x > -400 && drawn.every((i) => Math.hypot(i.x - o.x, i.z - o.z) > o.r + 0.9))
        .map((o) => ({ x: +o.x.toFixed(1), z: +o.z.toFixed(1), r: +o.r.toFixed(2) }));
    const ends = A.stops(g, later, rock, []),
      gates = A.stops(g, now, rock, story).filter((s) => s.why === 'story'),
      watch = A.sights(g, st.men, st.fisher, cav.artist),
      paths = A.PATHS.map((p) => A.survey(p, later)),
      bare = A.stretches(ends.filter((s) => s.why === 'nothing')).filter((s) => s.metres >= 1.4);
    // ---- drawing
    const c = atlasCanvas,
      q = c.getContext('2d'),
      X = (x) => (x - X0) * PX,
      Z = (z) => (z - Z0) * PX,
      u = PX / 24;
    q.fillStyle = 'rgba(255,255,255,.38)';
    q.fillRect(0, 0, c.width, c.height);
    const cell = (k, col) => {
      const [i, j] = k.split(',').map(Number),
        w = A.CELL * PX;
      q.fillStyle = col;
      q.fillRect(X(i * A.CELL) - w / 2, Z(j * A.CELL) - w / 2, w + 0.5, w + 0.5);
    };
    for (const k of later.cells) cell(k, now.cells.has(k) ? 'rgba(70,150,255,.20)' : 'rgba(150,80,220,.24)');
    q.setLineDash([22 * u, 14 * u]);
    q.lineWidth = 4 * u;
    q.strokeStyle = 'rgba(40,40,40,.55)';
    for (const r of A.REGIONS) {
      q.beginPath();
      if (r.line) {
        const [a, b] = r.line;
        q.roundRect(X(a.x - r.w), Z(a.z - r.w), (b.x - a.x + 2 * r.w) * PX, 2 * r.w * PX, r.w * PX);
      } else q.arc(X(r.x), Z(r.z), r.r * PX, 0, 7);
      q.stroke();
    }
    q.setLineDash([]);
    for (const w of watch) {
      if (w.fan.length) {
        q.fillStyle = 'rgba(255,150,0,.20)';
        q.strokeStyle = 'rgba(210,110,0,.7)';
        q.lineWidth = 2 * u;
        q.beginPath();
        q.moveTo(X(w.x), Z(w.z));
        for (const p of w.fan) q.lineTo(X(p.x), Z(p.z));
        q.closePath();
        q.fill();
        q.stroke();
      }
    }
    const HUE = { thing: '#5b4636', green: '#1f9a4c', cliff: '#777', page: '#e8a23a', nothing: '#ff0030' };
    for (const s of ends) {
      q.fillStyle = HUE[s.why];
      const w = (s.why === 'nothing' ? 10 : 5) * u;
      q.fillRect(X(s.x + s.nx * 0.2) - w / 2, Z(s.z + s.nz * 0.2) - w / 2, w, w);
    }
    q.lineJoin = q.lineCap = 'round';
    for (const p of A.PATHS) {
      for (const [w, col] of [
        [11, '#fff'],
        [6, '#1446d8'],
      ]) {
        q.lineWidth = w * u;
        q.strokeStyle = col;
        q.beginPath();
        p.line.forEach((a, i) => (i ? q.lineTo(X(a.x), Z(a.z)) : q.moveTo(X(a.x), Z(a.z))));
        q.stroke();
      }
    }
    const taken = [],
      text = (t, x, z, size, col, box) => {
        q.font = `700 ${size * u}px system-ui, sans-serif`;
        const w = q.measureText(t).width,
          h = size * u * 1.15;
        let a = X(x) + 12 * u,
          b = Z(z);
        if (box)
          for (const [dx, dy] of [
            [12, 0],
            [12, -30],
            [12, 30],
            [-12 - w / u, 0],
            [-12 - w / u, -30],
            [-12 - w / u, 30],
            [12, 60],
            [12, -60],
            [-12 - w / u, 60],
          ]) {
            a = X(x) + dx * u;
            b = Z(z) + dy * u;
            if (a > 0 && a + w < c.width && taken.every((r) => a > r[2] || a + w < r[0] || b - h / 2 > r[3] || b + h / 2 < r[1]))
              break;
          }
        if (box) taken.push([a, b - h / 2, a + w, b + h / 2]);
        q.textBaseline = 'middle';
        q.lineWidth = 7 * u;
        q.strokeStyle = 'rgba(255,255,255,.95)';
        q.strokeText(t, a, b);
        q.fillStyle = col;
        q.fillText(t, a, b);
      };
    const dot = (x, z, r, col) => {
      q.beginPath();
      q.arc(X(x), Z(z), r * u, 0, 7);
      q.fillStyle = col;
      q.fill();
      q.lineWidth = 3 * u;
      q.strokeStyle = '#fff';
      q.stroke();
    };
    for (const r of A.REGIONS) text(r.name, r.x - 3, r.z + (r.w ?? r.r) - 1.6, 42, 'rgba(40,40,40,.8)', true);
    for (const w of watch) dot(w.x, w.z, w.watches ? 9 : 7, w.watches ? '#e07000' : '#c9a200');
    for (const p of A.PLACES) {
      dot(p.x, p.z, 8, '#111');
      text(p.name, p.x, p.z, 25, '#111', true);
    }
    const said = new Set();
    for (const w of watch)
      if (w.watches && !said.has(w.name)) {
        said.add(w.name);
        text(w.name, w.x, w.z, 25, '#b35400', true);
      }
    const g0 = {};
    for (const s of gates) (g0[s.what] ??= []).push(s);
    for (const [n, l] of Object.entries(g0)) {
      for (const s of l) dot(s.x, s.z, 6, '#9a1fd0');
      text(n, l[0].x, l[0].z, 25, '#9a1fd0', true);
    }
    bare.forEach((s, i) => {
      s.id = i + 1;
      dot(s.x + s.nx * 1.2, s.z + s.nz * 1.2, 17, '#ff0030');
      q.font = `700 ${20 * u}px system-ui`;
      q.fillStyle = '#fff';
      q.textAlign = 'center';
      q.fillText(i + 1, X(s.x + s.nx * 1.2), Z(s.z + s.nz * 1.2) + u);
      q.textAlign = 'left';
    });
    /* a grid to read positions from, and what the colours mean */ q.lineWidth = 1.5 * u;
    q.strokeStyle = 'rgba(0,0,0,.16)';
    q.font = `600 ${22 * u}px system-ui`;
    for (let x = Math.ceil(X0 / 10) * 10; x <= X1; x += 10) {
      q.beginPath();
      q.moveTo(X(x), 0);
      q.lineTo(X(x), c.height);
      q.stroke();
      q.fillStyle = '#000';
      q.fillText('x ' + x, X(x) + 4, 16 * u);
    }
    for (let z = Math.ceil(Z0 / 10) * 10; z <= Z1; z += 10) {
      q.beginPath();
      q.moveTo(0, Z(z));
      q.lineTo(c.width, Z(z));
      q.stroke();
      q.fillStyle = '#000';
      q.fillText('z ' + z, 4, Z(z) - 14 * u);
    }
    const key = [
      ['rgba(70,150,255,.45)', 'ground he can walk on in a new game'],
      ['rgba(150,80,220,.5)', 'opens later in the story'],
      ['#1446d8', 'path, as the code draws it'],
      [HUE.thing, 'stops: a solid thing'],
      [HUE.green, 'stops: edge of the land, plants there'],
      [HUE.cliff, 'stops: cliff'],
      [HUE.page, 'stops: the drawing runs out'],
      [HUE.nothing, 'stops: NOTHING to be seen (numbered)'],
      ['#9a1fd0', 'stops: somebody or something of the story'],
      ['rgba(255,150,0,.6)', 'what a person sees, at every stop of the day'],
    ];
    const kx = 70 * u,
      ky = 60 * u;
    q.fillStyle = 'rgba(255,255,255,.93)';
    q.fillRect(kx, ky, 660 * u, (key.length * 38 + 70) * u);
    key.forEach(([col, t], i) => {
      q.fillStyle = col;
      q.fillRect(kx + 16 * u, ky + (18 + i * 38) * u, 40 * u, 24 * u);
      q.fillStyle = '#111';
      q.font = `600 ${25 * u}px system-ui`;
      q.fillText(t, kx + 70 * u, ky + (31 + i * 38) * u);
    });
    q.fillStyle = '#111';
    q.fillRect(kx + 16 * u, ky + (key.length * 38 + 40) * u, 10 * PX, 6 * u);
    q.fillText('10 m', kx + 30 * u + 10 * PX, ky + (key.length * 38 + 42) * u);
    const sum = {};
    for (const s of ends) sum[s.why] = +((sum[s.why] ?? 0) + A.CELL * 0.85).toFixed(1);
    const things = {};
    for (const s of ends) if (s.why === 'thing') things[s.what] = (things[s.what] ?? 0) + 1;
    return {
      walkable: { now: Math.round(now.cells.size * A.CELL ** 2), later: Math.round(later.cells.size * A.CELL ** 2) },
      stopsMetres: sum,
      stoppedBy: things,
      nothing: bare,
      solidWithoutBody: air,
      paths,
    };
  },
  [X0, X1, Z0, Z1, PX],
);
await save('map_overlay.jpg');
writeFileSync(
  `${dir}/map.json`,
  JSON.stringify(data, (k, v) => (k === 'pts' ? v.map((p) => JSON.stringify(p)) : v), 1),
);
console.log(tiles, 'tiles', JSON.stringify({ ...data, paths: undefined, nothing: undefined }));
for (const s of data.nothing)
  console.log(
    `nothing ${s.id}`.padEnd(11),
    `at ${s.x}, ${s.z}`.padEnd(18),
    `${s.metres} m long, trodden ground beyond ${s.open}`,
  );
for (const p of data.paths) {
  const bad = p.pts.filter((q) => !q.stand).length,
    dim = p.pts.filter((q) => q.open < 0.5).length;
  console.log(
    p.name.padEnd(32),
    `${p.metres} m, straight for ${p.straight.metres} m,`,
    `cannot stand on ${bad} of ${p.pts.length} points, overgrown on ${dim}, in water on ${p.pts.filter((q) => q.wet > 0.1).length}`,
  );
}
console.log('console errors', errors.length, errors.slice(0, 3).join('\n'));
await browser.close();
