import * as THREE from 'three';
import { Rng } from './core/rng';
import { loading } from './core/loading';
import { loadModel } from './core/model';
import { inSlices } from './core/work';
import { Bus } from './core/events';
import { Sound } from './audio/audio';
import { Input, type Intent } from './core/input';
import { onSetting, settings } from './core/settings';
import { Pipeline } from './render/pipeline';
import { Sheet } from './render/sheet';
import { U, makeNoise } from './render/glsl';
import { castMaterials, heroMaterials } from './render/materials';
import { fromWig } from './game/props';
import { loadMountain } from './world/mountain';
import { World } from './world/world';
import { Critters } from './world/critters';
import { Fireflies } from './world/fireflies';
import { Hero } from './hero/hero';
import { Rig } from './camera';
import { Session } from './game/session';
const t0 = performance.now(),
  params = new URLSearchParams(location.search);
export class Game {
  readonly bus = new Bus();
  readonly sound = new Sound(this.bus);
  readonly r: THREE.WebGLRenderer;
  readonly pipe: Pipeline;
  readonly rig = new Rig();
  hero!: Hero;
  /** his model as it was loaded: the page Credits makes a second one of him */ body!: THREE.Group;
  world!: World;
  critters!: Critters;
  fireflies!: Fireflies;
  session!: Session;
  input: Input;
  readonly gray = import.meta.env.DEV && params.has('gray');
  time = 0;
  /** tuning runs play faster than real time */ rate = import.meta.env.DEV ? Number(params.get('rate') ?? 1) : 1;
  clock = 9.5;
  frozen = false;
  override: Partial<Intent> | null = null;
  frames = 0;
  firstFrame = 0;
  onFrame?: (ms: number) => void;
  private last = 0;
  constructor(
    readonly canvas: HTMLCanvasElement,
    readonly seed: number,
  ) {
    this.r = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.input = new Input(canvas);
    this.fit(false);
    this.pipe = new Pipeline(this.r);
    addEventListener('resize', () => this.fit(true));
    onSetting(() => {
      if (this.pipe.samples === settings.aa) return;
      this.pipe.samples = settings.aa;
      this.pipe.resize();
    });
    this.fit(false);
  }
  private fit(re: boolean) {
    const target = Math.min(devicePixelRatio, Math.max(1, 1200 / innerHeight));
    this.r.setPixelRatio(target);
    this.r.setSize(innerWidth, innerHeight);
    this.rig.cam.aspect = innerWidth / innerHeight;
    this.rig.cam.updateProjectionMatrix();
    if (re) this.pipe.resize();
  }
  /** Every part of his model gets the game's paint and line, and stands in that scene; what throws his shadow in the other. */
  dress(model: THREE.Object3D, hero: Hero, into: THREE.Scene, shadow: THREE.Scene | null = null) {
    model.traverse((o) => {
      const m = o as THREE.SkinnedMesh;
      if (!m.isSkinnedMesh) return;
      let n: THREE.Object3D = m;
      while (!/^(Body|Ink|Eyes|Pupils|Nails|Lids|Wig)/.test(n.name) && n.parent) n = n.parent;
      const wig = n.name === 'Wig',
        q = wig ? castMaterials(0.9) : heroMaterials(n.name),
        dup = (mat: THREE.Material) => {
          const c = new THREE.SkinnedMesh(m.geometry, mat);
          c.bind(m.skeleton, m.bindMatrix);
          c.frustumCulled = false;
          c.matrixAutoUpdate = false;
          if (wig) hero.wig.push(c);
          return c;
        };
      for (const a of ['_side', '_nrm', '_tint']) {
        const up = m.geometry.attributes[a.toUpperCase()];
        if (m.geometry.attributes[a] === undefined && up) m.geometry.setAttribute(a, up);
      }
      m.visible = false;
      if (wig) fromWig(m.geometry);
      into.add(dup(q.main));
      if (q.hull) into.add(dup(q.hull));
      if (shadow && !/Ink|Pupils/.test(n.name)) shadow.add(dup(q.depth));
    });
  }
  async load() {
    U.uNoise.value = makeNoise();
    const [g] = await Promise.all([loadModel('hero'), loadMountain()]),
      rng = new Rng(this.seed);
    this.body = g.scene;
    this.hero = new Hero(g.scene, this.bus, new Rng(this.seed + 1));
    this.dress(g.scene, this.hero, this.pipe.scene, this.pipe.heroShadow);
    this.world = new World(this.pipe, this.bus);
    await inSlices(this.world.build(this.seed, this.gray), (k) => loading?.built(k * 0.95));
    /* everything painted, near and far; nothing of it is saved */ if (import.meta.env.DEV && params.has('coloured')) {
      U.uRevealAll.value = 1;
      this.world.far.brush = this.world.far.all = 60;
    }
    this.critters = new Critters(this.pipe.scene, this.bus, rng, new Rng(this.seed + 31));
    this.pipe.lights = this.fireflies = new Fireflies(this.seed, this.critters.homes);
    this.hero.obstacles = this.world.obstacles;
    this.hero.onStep = (x, z, y, w, landing) => this.world.print(x, z, y, w, landing);
    this.hero.teleport(0, 0.5, 1.25);
    this.rig.snap(this.hero);
    this.pipe.setTime(this.clock);
    this.session = new Session(this, this.gray);
    await this.session.load();
    this.pipe.setTime(this.clock);
    loading?.built(0.97);
  }
  /** What the player sees first. Behind the menu the world stands still, so it takes a few steps before: he stands, and everybody is where he belongs. */
  enter() {
    const { entry, front } = this.session;
    if (entry === 'game') return;
    if (entry === 'title') front.begin();
    this.rig.paper = front.menu.plan.share;
    this.rig.snap(this.hero);
    for (let i = 0; i < 40; i++) this.step(1 / 60);
    if (entry === 'menu') front.show();
  }
  step(dt: number) {
    /* over the page Credits only he on it moves */ if (this.session.front.portrait) return this.session.front.portrait.step(dt);
    const it = this.session.control({ ...this.input.read(dt), ...(this.override ?? {}) }, dt);
    if (this.session.paused) return;
    this.time += dt;
    U.uTime.value = this.time;
    this.hero.eyeTo.copy(this.rig.cam.position);
    this.hero.update(dt, it, this.rig.yaw);
    const h = this.hero;
    h.spheres.forEach((s, i) => U.uSph.value[i]!.copy(s));
    const sp = Math.hypot(h.vel.x, h.vel.z);
    this.world.update(dt, h.spheres, h.vel.x, h.vel.z, this.time);
    this.critters.update(dt, this.time, h.pos.x, h.pos.z, sp, it.sneak, this.clock);
    this.fireflies.update(this.time, this.clock, h.pos.x, h.pos.z);
    this.session.update(dt, it);
    this.rig.update(dt, h, it.camX, it.camD);
  }
  private drawn = 0;
  render() {
    const { front } = this.session;
    if (front.portrait) {
      front.portrait.render(this, front.menu.upright, front.menu.ground);
      this.frames++;
      return;
    }
    this.world.cull(this.rig.cam, this.rig.focus);
    this.session.lamps();
    this.pipe.render(this.rig.cam, this.rig.focus);
    this.session.draw(Math.max(0, this.time - this.drawn));
    this.drawn = this.time;
    this.frames++;
    if (!this.firstFrame) this.firstFrame = performance.now() - t0;
  }
  private readonly sheet = new Sheet();
  private adapt(ms: number) {
    if (this.frames < 90 || document.hidden || ms > 200) return;
    if (this.sheet.frame(ms)) {
      this.pipe.scale = this.sheet.scale;
      this.pipe.resize();
    }
  }
  /** the browser has taken the graphics card away: nothing can be drawn, so nothing goes on either */ private lost = false;
  /** Often the picture comes back within a moment, and three.js puts everything in place again. If it does not, the page says so. */
  private watch() {
    let late = 0;
    this.canvas.addEventListener('webglcontextlost', () => {
      this.lost = true;
      this.session.save();
      late = window.setTimeout(() => loading?.fail('The graphics card has stopped drawing the game. Please reload the page.'), 1500);
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      clearTimeout(late);
      this.lost = false;
      loading?.done(true);
    });
  }
  start() {
    this.watch();
    const loop = (t: number) => {
      requestAnimationFrame(loop);
      const ms = this.last ? t - this.last : 16.7;
      this.last = t;
      if (!this.frozen && !this.lost) {
        this.session.front.pad(Math.min(ms / 1000, 0.1));
        const dt = Math.min(ms / 1000, 0.1) * this.rate,
          n = Math.max(1, Math.ceil(dt * 60 - 0.15));
        /* equal parts of about 1/60 s; the slack keeps a 60 Hz display, which is never quite on time, at one */ for (
          let i = 0;
          i < n && dt > 0;
          i++
        )
          this.step(dt / n);
        if (!this.session.front.still) {
          this.render();
          this.adapt(ms);
        }
      }
      this.sound.frame(Math.min(ms / 1000, 0.5), { x: this.hero.pos.x, z: this.hero.pos.z, yaw: this.rig.yaw, clock: this.clock, still: this.session.paused, brush: this.world.brush });
      this.onFrame?.(ms);
    };
    requestAnimationFrame(loop);
  }
}
/* what cannot run says so on the loading page */ if (loading?.ok !== false)
  try {
    /* the code is there */ loading?.built(0);
    const game = new Game(document.querySelector('canvas')!, Number(params.get('seed') ?? 11));
    await game.load();
    game.enter();
    if (import.meta.env.DEV) (await import('./dev/debug')).install(game);
    /* the first picture is the slowest, its shaders are made for it: it still belongs to the loading. Not for the tools: the grain of the paper is laid from the first picture on, and theirs are compared to the pixel */ if (game.session.entry !== 'game') game.render();
    loading?.built(1);
    loading?.done(game.session.entry === 'game');
    game.start();
  } catch (e) {
    loading?.fail('The game couldn’t be loaded. Please check your internet connection and reload the page.');
    throw e;
  }
