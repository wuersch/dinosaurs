import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js';
/** A workbench for the form of the camp's ridge: the real mountain, the land and the ridge in plain gray, no paint and no game. The ridge is worked out anew on every load, coarser than in the game. Every single thing can be clicked, moved, turned, scaled and marked as deleted; what was changed is kept in the browser and can be copied as text. Only on the dev server: http://localhost:5173/gray.html */
const at = new URL(location.href);
if (at.searchParams.get('camp') !== 'wall') {
  at.searchParams.set('camp', 'wall');
  location.replace(at);
} else void run();
async function run() {
  const [{ skin }, { face }, { heightAt }, { plantAll }] = await Promise.all([import('../world/rock'), import('../world/face'), import('../world/terrain'), import('../world/homewood')]),
    bar = document.getElementById('bar')!,
    scene = new THREE.Scene(),
    gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }),
    cam = new THREE.PerspectiveCamera(27, 1, 0.5, 400),
    turn = new OrbitControls(cam, gl.domElement),
    gray = (c: number) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, side: THREE.DoubleSide }),
    add = (g: THREE.BufferGeometry, m: THREE.Material) => {
      const o = new THREE.Mesh(g, m);
      o.castShadow = o.receiveShadow = true;
      scene.add(o);
      return o;
    };
  document.body.append(gl.domElement);
  scene.background = new THREE.Color(0xd9dcdf);
  gl.shadowMap.enabled = true;
  const sun = new THREE.DirectionalLight(0xffffff, 2.6);
  sun.position.set(-28, 45, -20);
  sun.target.position.set(4, 0, -58);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0006;
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 140 });
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 1.5));
  /* the mountain as it is in the game */ {
    const data = await (await fetch('/assets/rock.bin')).arrayBuffer(),
      n = new Uint32Array(data, 0, 1)[0]!,
      head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, n))),
      N = head.corners as number,
      pos = new Uint16Array(data, 4 + n, N * 4),
      nor = new Int8Array(data, 4 + n + N * 8, N * 4),
      idx = new Uint16Array(data, 4 + n + N * 20, head.indices),
      m = gray(0xb9b9b9);
    for (const [v, c, i, k] of head.parts) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from({ length: c * 3 }, (_, q) => head.low[q % 3] + (pos[(v + Math.floor(q / 3)) * 4 + (q % 3)]! / 65535) * head.size), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: c * 3 }, (_, q) => nor[(v + Math.floor(q / 3)) * 4 + (q % 3)]! / 127), 3));
      g.setIndex(new THREE.BufferAttribute(idx.slice(i, i + k), 1));
      add(g, m);
    }
  }
  /* the land */ {
    const g = new THREE.PlaneGeometry(80, 90, 160, 180).rotateX(-Math.PI / 2).translate(0, 0, -55),
      p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    add(g, gray(0x9aa394));
  }
  /* single things, only as lumps: half their width, height, depth */ const things: THREE.Mesh[] = [],
    SIZE: Record<string, [number, number, number]> = {
      crag: [1.25, 1.5, 0.75], ridge: [0.95, 0.85, 0.5], boulder: [0.9, 1.5, 0.8], dome: [2.2, 3.6, 2.2], block: [0.9, 0.7, 0.8], rock: [0.9, 0.7, 0.8],
      waymark: [0.55, 1.2, 0.25], juniper: [0.25, 1.6, 0.25], treefern: [0.25, 2.4, 0.25], cycad: [0.4, 0.9, 0.4], bigtree: [0.5, 4, 0.5], pit: [0.6, 0.2, 0.6], cave: [1, 0.9, 1], cave2: [1, 0.9, 1],
    };
  for (const i of plantAll(7, [])) {
    const s = SIZE[i.s];
    if (!s || i.z > -14 || i.z < -90 || Math.abs(i.x) > 38) continue;
    const o = add(new THREE.IcosahedronGeometry(1, 2), gray(['juniper', 'treefern', 'cycad', 'bigtree'].includes(i.s) ? 0x7d8f78 : i.s === 'waymark' ? 0xc99a8a : 0x8d9196));
    o.scale.set(s[0] * i.k, s[1] * i.k, s[2] * i.k);
    o.position.set(i.x, heightAt(i.x, i.z) + 0.25 * i.k, i.z);
    o.rotation.y = i.yaw;
    o.name = `${i.s} ${i.x.toFixed(1)},${i.z.toFixed(1)}`;
    /* two that lie at the same place still need names of their own */ while (things.some((q) => q.name === o.name)) o.name += "'";
    things.push(o);
  }
  /* he, about as large as he is */ const he = new THREE.Group();
  for (const [r, l, x, y, tilt] of [[0.6, 1, 0, 1.25, Math.PI / 2], [0.2, 1.9, 0.95, 2.5, -0.15], [0.3, 0.35, 1.3, 3.5, Math.PI / 2], [0.22, 0.7, -0.4, 0.5, 0], [0.22, 0.7, 0.4, 0.5, 0]] as const) {
    const o = new THREE.Mesh(new THREE.CapsuleGeometry(r, l), gray(0xb0687c));
    o.position.set(x, y, 0);
    o.rotation.z = tilt;
    o.castShadow = true;
    he.add(o);
  }
  scene.add(he);
  /* the ridge */ const body = face();
  body.cell = 0.14;
  const made = skin(body);
  /* where grass lies over the rock it is as green as the land */ {
    const r = made.geo.attributes.aRock as THREE.BufferAttribute,
      c = new Float32Array(r.count * 3),
      a = new THREE.Color(0xc9c2b6),
      b = new THREE.Color(0x9aa394);
    for (let i = 0; i < r.count; i++) a.clone().lerp(b, THREE.MathUtils.smoothstep(r.getW(i), 0.1, 0.2)).toArray(c, i * 3);
    made.geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = gray(0xffffff);
    m.vertexColors = true;
    add(made.geo, m);
  }
  /* as the game's camera sees him, and from above; the mouse turns it freely */ const views: [string, number, number, number, number][] = [
      ['1 At the gate', -8, -27.5, 17, 22],
      ['2 On the road', 1, -30, 17, 20],
      ['3 Along the ridge', 6.5, -51, 19, 20],
      ['4 At the stacks', 8.5, -66, 19, 20],
      ['5 At the mountain', 9, -76, 19, 16],
      ['6 From above', 4, -56, 95, 48],
    ],
    look = ([, x, z, d, pitch]: (typeof views)[number]) => {
      const y = heightAt(x, z) + 1.6,
        a = (pitch * Math.PI) / 180;
      he.position.set(x, y - 1.6, z);
      turn.target.set(x - 1.5, y, z);
      cam.position.set(x - 1.5, y + Math.sin(a) * d, z + Math.cos(a) * d);
      turn.update();
    };
  /* the whole ridge at once */ const whole = () => {
    turn.target.set(0, 2, -55);
    cam.position.set(34, 30, -8);
    turn.update();
  };
  views.forEach((v, i) => {
    const b = document.createElement('button');
    b.textContent = v[0];
    b.onclick = () => look(v);
    bar.append(b);
    addEventListener('keydown', (e) => e.key === String(i + 1) && look(v));
  });
  {
    const b = document.createElement('button');
    b.textContent = '7 All of it';
    b.onclick = whole;
    bar.append(b);
    addEventListener('keydown', (e) => e.key === '7' && whole());
  }
  bar.append(`ridge made in ${(made.ms / 1000).toFixed(1)} s`);
  edit(things, scene, cam, gl, turn);
  const size = () => {
    gl.setPixelRatio(Math.min(2, devicePixelRatio));
    gl.setSize(innerWidth, innerHeight);
    cam.aspect = innerWidth / innerHeight;
    cam.updateProjectionMatrix();
  };
  addEventListener('resize', size);
  size();
  whole();
  gl.setAnimationLoop(() => gl.render(scene, cam));
  Object.assign(window, { ready: true, look: (i: number) => (i > 5 ? whole() : look(views[i]!)) });
}
/** Click picks a thing, W E R move, turn and scale it, Del marks it as deleted or takes the mark off, H hides what is marked, Cmd+Z goes back one step. */
function edit(things: THREE.Mesh[], scene: THREE.Scene, cam: THREE.Camera, gl: THREE.WebGLRenderer, turn: OrbitControls) {
  type State = { p: number[]; r: number[]; s: number[]; gone: boolean };
  const KEY = 'gray.things',
    R = (v: number) => Math.round(v * 1000) / 1000,
    state = (o: THREE.Mesh): State => ({ p: o.position.toArray().map(R), r: [o.rotation.x, o.rotation.y, o.rotation.z].map(R), s: o.scale.toArray().map(R), gone: !!o.userData.gone }),
    same = (a: State, b: State) => JSON.stringify(a) === JSON.stringify(b),
    first = new Map(things.map((o) => [o, state(o)])),
    color = new Map(things.map((o) => [o, (o.material as THREE.MeshStandardMaterial).color.getHex()])),
    tool = new TransformControls(cam, gl.domElement),
    past: [THREE.Mesh, State][] = [],
    note = document.createElement('span');
  let picked: THREE.Mesh | null = null,
    hide = false,
    before: State | null = null;
  scene.add(tool.getHelper());
  tool.setSize(0.8);
  const paint = () => {
      for (const o of things) {
        const m = o.material as THREE.MeshStandardMaterial,
          gone = !!o.userData.gone;
        m.color.setHex(gone ? 0xd0342c : color.get(o)!);
        m.emissive.setHex(o === picked ? 0x3a4a10 : 0);
        m.transparent = gone;
        m.opacity = gone ? 0.35 : 1;
        m.depthWrite = !gone;
        m.needsUpdate = true;
        o.castShadow = !gone;
        o.visible = !(gone && hide);
      }
      const n = changes();
      note.textContent = `${picked ? picked.name + (picked.userData.gone ? ' (deleted)' : '') + ' | ' : ''}${n.filter((c) => !c.gone).length} changed, ${n.filter((c) => c.gone).length} deleted`;
    },
    changes = () => things.filter((o) => !same(state(o), first.get(o)!)).map((o) => ({ what: o.name, ...state(o) })),
    save = () => {
      localStorage.setItem(KEY, JSON.stringify(changes()));
      paint();
    },
    set = (o: THREE.Mesh, s: State) => {
      o.position.fromArray(s.p);
      o.rotation.set(s.r[0]!, s.r[1]!, s.r[2]!);
      o.scale.fromArray(s.s);
      o.userData.gone = s.gone;
    },
    pick = (o: THREE.Mesh | null) => {
      picked = o;
      if (o) tool.attach(o);
      else tool.detach();
      paint();
    },
    mark = () => {
      if (!picked) return;
      past.push([picked, state(picked)]);
      picked.userData.gone = !picked.userData.gone;
      if (picked.userData.gone && hide) pick(null);
      save();
    },
    undo = () => {
      const last = past.pop();
      if (!last) return;
      set(...last);
      pick(last[0]);
      save();
    },
    button = (text: string, f: (b: HTMLButtonElement) => void) => {
      const b = document.createElement('button');
      b.textContent = text;
      b.onclick = () => (f(b), b.blur());
      row.append(b);
    },
    row = document.createElement('div');
  tool.addEventListener('dragging-changed', (e) => {
    turn.enabled = !e.value;
    if (e.value) before = picked && state(picked);
    else if (picked && before && !same(before, state(picked))) {
      past.push([picked, before]);
      save();
    }
  });
  let down: [number, number] | null = null;
  gl.domElement.addEventListener('pointerdown', (e) => (down = e.button === 0 && !tool.axis ? [e.clientX, e.clientY] : null));
  gl.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return;
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), cam);
    /* whatever is in front hides what is behind it, the land and the rock too */ const hit = ray.intersectObjects(scene.children.filter((o) => o !== tool.getHelper() && o.visible))[0]?.object;
    pick(things.includes(hit as THREE.Mesh) ? (hit as THREE.Mesh) : null);
  });
  const MODES: Record<string, 'translate' | 'rotate' | 'scale'> = { w: 'translate', e: 'rotate', r: 'scale' },
    toggle = () => {
      hide = !hide;
      if (hide && picked?.userData.gone) pick(null);
      paint();
    };
  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if ((e.metaKey || e.ctrlKey) && k === 'z') {
      e.preventDefault();
      undo();
    } else if (e.metaKey || e.ctrlKey || e.altKey) return;
    else if (k === 'delete' || k === 'backspace') {
      e.preventDefault();
      if (!e.repeat) mark();
    } else if (k === 'escape') pick(null);
    else if (k === 'h') toggle();
    else if (MODES[k]) tool.setMode(MODES[k]);
  });
  row.style.cssText = 'position:fixed;left:12px;bottom:12px;display:flex;gap:6px;align-items:center';
  document.body.append(row);
  button('W Move', () => tool.setMode('translate'));
  button('E Turn', () => tool.setMode('rotate'));
  button('R Scale', () => tool.setMode('scale'));
  button('Del Delete / restore', mark);
  button('H Hide deleted', toggle);
  button('Undo', undo);
  button('Copy changes', (b) => {
    void navigator.clipboard.writeText(JSON.stringify(changes())).then(
      () => (b.textContent = 'Copied'),
      () => (b.textContent = 'Could not copy'),
    );
    setTimeout(() => (b.textContent = 'Copy changes'), 1500);
  });
  row.append(note);
  for (const c of JSON.parse(localStorage.getItem(KEY) ?? '[]') as (State & { what: string })[]) {
    const o = things.find((q) => q.name === c.what);
    if (o) set(o, c);
  }
  paint();
  Object.assign(window, { gray: { things, pick, changes, tool, cam } });
}
