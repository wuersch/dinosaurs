import * as THREE from 'three';
import type { Game } from '../main';
import type { Intent } from '../core/input';
import { Rng } from '../core/rng';
/** Named views used by every capture. Keep names stable: before/after comparisons depend on them. */
interface Mark {
  hero: [number, number, number];
  reveal?: number;
  explore?: boolean;
  act?: Partial<Intent>;
  run?: number;
  hour?: number;
  cam?: [number, number, number, number];
}
export const BOOKMARKS: Record<string, Mark> = {
  portrait: { hero: [0, 0.5, 1.25], reveal: 1, run: 1.2, cam: [2.0, 2.3, 8.6, 27] },
  hero_card: { hero: [0, 0.5, 1.25], reveal: 0, run: 0.5, cam: [0, 2.1, 10.5, 27] },
  stage: { hero: [0, 0.5, 1.25], reveal: 1, run: 1.0 },
  first_look: { hero: [0, 0.5, 1.25], explore: true, run: 1.6 },
  wash_front: { hero: [-2, 1, -1.7], explore: true, act: { moveX: -0.8, moveY: 0.35 }, run: 2.6 },
  scout: { hero: [1, -1, 0.7], reveal: 1, act: { neckY: 1 }, run: 1.8 },
  duck: { hero: [-2.4, 1.2, -1.35], reveal: 1, act: { neckY: -1, sneak: true }, run: 1.6 },
  pond: { hero: [6.4, -1.2, 1.2], reveal: 1, act: { moveX: 0.7, moveY: 0.1 }, run: 1.9 },
  thicket: { hero: [-6, 1.5, -1.9], reveal: 1, act: { moveX: -1, moveY: 0.2 }, run: 1.6 },
  dusk: { hero: [-1, 0, -1.2], reveal: 1, hour: 19, run: 1 },
  // the swamp: middle at 46.5, -15.4
  bog_edge: { hero: [24.5, -9.0, 1.9], reveal: 1, act: { moveX: 0.8, moveY: -0.1 }, run: 1.2 },
  bog_gate: { hero: [28.9, -9.8, 1.4], reveal: 1, run: 1.2 },
  bog_mere: { hero: [46.0, -12.6, 1.2], reveal: 1, act: { neckY: 0.3 }, run: 1.6 },
  bog_heron: { hero: [44.0, -12.0, 1.0], reveal: 1, act: { neckY: 0.8 }, run: 8.5, hour: 10 },
  bog_under: { hero: [39.0, -6.4, 1.3], reveal: 1, act: { neckY: -1 }, run: 2.2 },
  bog_toad: { hero: [49.4, -20.4, -2.6], reveal: 1, run: 1.4 },
  bog_moor: { hero: [62.6, -13.4, 2.6], reveal: 1, run: 1.2 },
  bog_dusk: { hero: [46.4, -12.0, -1.3], reveal: 1, act: { neckY: 0.6 }, hour: 19, run: 1.6 },
  bog_night: { hero: [44.0, -12.4, 1.2], reveal: 1, act: { neckY: 0.4 }, hour: 22, run: 1.6 },
};
type Loot = Game['slice']['loot'][number];
type Man = Game['slice']['men'][number];
/** The story, for the tools. They ask here and nowhere else: when something moves, the type check fails in this one place and not a tool half way through its run. */
function probe(sl: Game['slice']) {
  return {
    get S() {
      return sl.S;
    },
    get men() {
      return sl.men;
    },
    get loot() {
      return sl.loot;
    },
    get friend() {
      return sl.friend;
    },
    get senses() {
      return sl.senses;
    },
    get page() {
      return sl.page;
    },
    get counts() {
      return sl.counts;
    },
    get steps() {
      return sl.steps;
    },
    get busy() {
      return sl.busy;
    },
    get anyGiven() {
      return sl['anyGiven'];
    },
    get swamp() {
      return sl.marsh;
    },
    get fisher() {
      return sl.marsh.man;
    },
    get carry() {
      return sl.carry;
    },
    set carry(v) {
      sl.carry = v;
    },
    get walked() {
      return sl['walked'];
    },
    set walked(v) {
      sl['walked'] = v;
    },
    get idle() {
      return sl['idle'];
    },
    set idle(v) {
      sl['idle'] = v;
    },
    get nap() {
      return sl['nap'];
    },
    set nap(v) {
      sl['nap'] = v;
    },
    get trip() {
      return sl['trip'].t;
    },
    set trip(v) {
      sl['trip'].t = v;
    },
    get grace() {
      return sl['grace'];
    },
    set grace(v) {
      sl['grace'] = v;
    },
    plan: () => sl['plan'](),
    reachable: (l: Loot) => sl['reachable'](l),
    eat: (l: Loot) => sl['eat'](l),
    letGo: (l: Loot) => sl['letGo'](l),
    caught: (m: Man) => sl['caught'](m),
    report: () => sl.report(),
    save: () => sl.save(),
    /** nothing is written any more: a tool must not leave a save behind, or overwrite the one it has just planted */ noSave:
      () => {
        sl.save = () => {};
      },
    /** no intro, no scene, nobody about in the swamp */ mute: () => sl.mute(),
  };
}
export function install(game: Game) {
  const errors: string[] = [];
  addEventListener('error', (e) => errors.push(e.message));
  addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));
  const F = 1 / 60;
  const api = {
    game,
    errors,
    bookmarks: Object.keys(BOOKMARKS),
    teleport: (x: number, z: number, yaw?: number) => {
      game.hero.teleport(x, z, yaw);
      game.rig.snap(game.hero);
    },
    setTime: (h: number) => {
      game.clock = h;
      game.pipe.setTime(h);
    },
    seed: (n: number) => {
      const u = new URL(location.href);
      u.searchParams.set('seed', String(n));
      location.href = u.href;
    },
    freeze: (v = true) => {
      game.frozen = v;
    },
    step: (n = 1, dt = F) => {
      for (let i = 0; i < n; i++) game.step(dt);
      game.render();
    },
    force: (i: Partial<Intent> | null) => {
      game.override = i;
    },
    reveal: (v: number) => game.world.reveal.fill(v),
    grain: (v: number) => {
      game.pipe.grain = v;
      game.render();
    },
    view: (v: number) => {
      game.pipe.view = v;
      game.render();
    },
    jump(name: string) {
      const b = BOOKMARKS[name]!;
      game.slice.mute();
      game.frozen = true;
      game.rig.locked = false;
      game.hero['rng'] = new Rng(5);
      Object.assign(game.hero, { blink: -9, blinkT: game.hero['time'] + 20 });
      /* no bookmark catches him mid-blink; the blink case in tools/cases.mjs sets its own */ game.override = {
        moveX: 0,
        moveY: 0,
        neckX: 0,
        neckY: 0,
        run: false,
        sneak: false,
        camX: 0,
        own: false,
      };
      api.setTime(b.hour ?? 9.5);
      game.world.reveal.fill(b.reveal ?? 0);
      api.teleport(...b.hero);
      for (let i = 0; i < 40; i++) game.step(F);
      Object.assign(game.override, b.act ?? {});
      if (b.reveal !== undefined) game.world.reveal.fill(b.reveal);
      for (let i = 0; i < (b.run ?? 1) * 60; i++) game.step(F);
      if (b.reveal !== undefined) game.world.reveal.fill(b.reveal);
      if (b.cam) {
        const c = game.rig.cam,
          h = game.hero.pos;
        game.rig.locked = true;
        c.position.set(h.x + b.cam[0], h.y + b.cam[1], h.z + b.cam[2]);
        c.fov = b.cam[3];
        c.lookAt(h.x + 0.2, h.y + 1.9, h.z);
        game.rig.focus.set(h.x, h.y + 1.9, h.z);
      }
      c0(game).updateProjectionMatrix();
      game.render();
    },
    /** anti-aliasing, 2 or 4 times; also on the number keys, to compare in motion */ aa: (n: number) => {
      if (game.pipe.samples === n) return;
      game.pipe.samples = n;
      game.pipe.resize();
    },
    story: probe(game.slice),
    trial: (x: number, z: number) => game.slice.trial(x, z),
    report: () => {
      const h = game.hero;
      return {
        x: h.pos.x,
        z: h.pos.z,
        yaw: h.yaw,
        gait: h.gait,
        speed: Math.hypot(h.vel.x, h.vel.z),
        blocked: h.blocked,
        neckY: h.neckY,
        head: h.headPos.toArray(),
        revealed: game.world.reveal.measure(),
        events: { ...game.bus.counts },
        slice: game.slice.report(),
        errors: errors.slice(),
        calls: game.pipe.stats.calls,
        tris: game.pipe.stats.tris,
        geometries: game.r.info.memory.geometries,
        textures: game.r.info.memory.textures,
        firstFrame: game.firstFrame,
        renderScale: game.pipe.scale,
        clip: clipping(game),
      };
    },
  };
  addEventListener('keydown', (e) => {
    if (e.code === 'Digit2') api.aa(2);
    if (e.code === 'Digit4') api.aa(4);
  });
  (window as unknown as { dbg: typeof api }).dbg = api;
}
const c0 = (g: Game) => g.rig.cam as THREE.PerspectiveCamera;
function clipping(g: Game) {
  let n = 0;
  for (const s of [g.hero.spheres[0]!, g.hero.spheres[2]!])
    for (const o of g.world.obstacles) if (Math.hypot(s.x - o.x, s.z - o.z) < o.r + 0.35) n++;
  return n;
}
