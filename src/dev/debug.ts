import * as THREE from 'three';
import type { Game } from '../main';
import type { Intent } from '../core/input';
import { Rng } from '../core/rng';
import { Jungle } from '../game/jungle';
import { Swamp } from '../game/swamp';
import { Caves } from '../game/caves';
import { CAMP } from '../world/lines';
import { installMarker } from './marker';
/** Named views used by every capture. Keep names stable: before/after comparisons depend on them. */
interface Mark {
  hero: [number, number, number];
  reveal?: number;
  explore?: boolean;
  act?: Partial<Intent>;
  run?: number;
  hour?: number;
  cam?: [number, number, number, number];
  /** how far the caves' story has come */ den?: Parameters<Caves['stage']>[0];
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
  // the caves: steps at 16, -75, hall round 21, -98, outlook at 61, -97
  den_path: { hero: [10.6, -42.0, -2.6], reveal: 1, act: { moveX: 0.3, moveY: 0.8 }, run: 1.2 },
  den_steps: { hero: [15.6, -73, 1.2], reveal: 1, run: 7.4 },
  den_mouth: { hero: [19.4, -82.2, 2.7], reveal: 1, run: 1.4 },
  den_hall: { hero: [20.0, -101.2, 1.35], reveal: 1, run: 1.6 },
  den_giant: { hero: [28.6, -99.6, -1.4], reveal: 1, act: { neckY: 0.55 }, run: 1.8 },
  den_kitten: { hero: [23.2, -100, 1.2], reveal: 1, run: 1.4 },
  den_plug: { hero: [31.8, -98.2, 1.5], reveal: 1, run: 1.6 },
  den_dark: { hero: [9.6, -98.4, -1.5], reveal: 1, act: { neckY: 0.7 }, run: 2.0 },
  den_view: { hero: [61, -100.6, 2.6], reveal: 1, run: 9, den: { open: true, told: true, poses: 3 } },
  den_gate: { hero: [18.6, -80.4, 2.6], reveal: 1, run: 2.6 },
  den_hearth: { hero: [12.8, -79.4, -2.4], reveal: 1, run: 1.6, den: { fed: true } },
  den_wall: { hero: [20.5, -99.4, 1.3], reveal: 1, run: 1.6, den: { poses: 3 } },
  bog_night: { hero: [44.0, -12.4, 1.2], reveal: 1, act: { neckY: 0.4 }, hour: 22, run: 1.6 },
};
type Loot = Game['session']['loot'][number];
type Man = Jungle['men'][number];
/** The story, for the tools. They ask here and nowhere else: when something moves, the type check fails in this one place and not a tool half way through its run. */
function probe(s: Game['session']) {
  const jungle = s.regions.find((r) => r instanceof Jungle)!,
    swamp = s.regions.find((r) => r instanceof Swamp)!,
    caves = s.regions.find((r) => r instanceof Caves)!;
  return {
    get S() {
      return s.S;
    },
    get men() {
      return jungle.men;
    },
    get loot() {
      return s.loot;
    },
    get friend() {
      return jungle.friend;
    },
    get senses() {
      return s.senses;
    },
    get page() {
      return s.page;
    },
    get counts() {
      return s.counts;
    },
    get steps() {
      return s.steps;
    },
    get busy() {
      return s.busy;
    },
    get anyGiven() {
      return jungle['anyGiven'];
    },
    get swamp() {
      return swamp;
    },
    get caves() {
      return caves;
    },
    get fisher() {
      return swamp.man;
    },
    get carry() {
      return s.carry;
    },
    set carry(v) {
      s.carry = v;
    },
    get walked() {
      return s.walked;
    },
    set walked(v) {
      s.walked = v;
    },
    get idle() {
      return s.idle;
    },
    set idle(v) {
      s.idle = v;
    },
    get nap() {
      return jungle['nap'];
    },
    set nap(v) {
      jungle['nap'] = v;
    },
    get trip() {
      return jungle['trip'].t;
    },
    set trip(v) {
      jungle['trip'].t = v;
    },
    get grace() {
      return jungle['grace'];
    },
    set grace(v) {
      jungle['grace'] = v;
    },
    plan: () => jungle.plan(),
    reachable: (l: Loot) => s['reachable'](l),
    eat: (l: Loot) => s['eat'](l),
    letGo: (l: Loot) => s['letGo'](l),
    caught: (m: Man) => jungle['caught'](m),
    report: () => s.report(),
    save: () => s.save(),
    /** nothing is written any more: a tool must not leave a save behind, or overwrite the one it has just planted */ noSave:
      () => {
        s.save = () => {};
      },
    /** no intro, no scene, nobody about in the swamp */ mute: () => s.mute(),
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
      game.session.mute();
      game.frozen = true;
      game.rig.locked = false;
      game.hero['rng'] = new Rng(5);
      Object.assign(game.hero, { blink: -9, blinkT: game.hero['time'] + 20 });
      /* no bookmark catches him mid-blink */ game.override = {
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
      if (name.startsWith('den_'))
        game.session.regions
          .find((r) => r instanceof Caves)!
          .stage({
            fed: !['den_gate', 'den_steps'].includes(name),
            open: false,
            told: false,
            seen: false,
            cat: false,
            poses: 0,
            ...b.den,
          });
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
    story: probe(game.session),
    trial: (x: number, z: number) => game.session.trial(x, z, Math.atan2(CAMP.x - x, CAMP.z - z)),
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
        slice: story(game.session.report()),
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
  /* M: which plant is that? */ installMarker(game);
  (window as unknown as { dbg: typeof api }).dbg = api;
  /* ?new&skip&try: by day at the gate of the camp, to hear the moments one hears seldom, for the listening page and `cues`. Or try=dusk, dawn, fire, tent, hall, volcano, ferns, friend, stump, giant, end, pick, kids, fisher. Nothing is saved */ if (new URLSearchParams(location.search).has('try')) {
    api.story.noSave();
    const [hour, x, z, yaw] = ({ dusk: [18.4, 0, 0.5, 0], dawn: [4.6, 0, 0.5, 0], tent: [10, -38.3, 21, 2], fire: [21, -23.2, -29, Math.PI], hall: [10, 20, -98.5, 1.5], volcano: [10, 58, -100, 1.5], ferns: [10, -13, -9, 0], friend: [10, 0, 2.5, 0], stump: [10, 62.5, -98, 1.5], giant: [10, 27.5, -98, 1.5], kids: [10, 27.5, -99, 1.5], end: [21.5, 0, 0.5, 0], pick: [10, 0, 2.5, 0], fisher: [10, 48, -14, 1.5] } as Record<string, number[]>)[new URLSearchParams(location.search).get('try')!] ?? [10, -13.9, -26, 0.66 + Math.PI];
    api.setTime(hour!);
    api.teleport(x!, z!, yaw);
    const at = new URLSearchParams(location.search).get('try'),
      { session } = game,
      caves = session.regions.find((r) => r instanceof Caves)!,
      small = session.regions.find((r) => 'fin' in r) as unknown as { fin: number; S: { pal: string }; settle: () => void; mute: () => void; friend: { w: { x: number; z: number }; set: (m: 'follow') => void } };
    /* stump: he is about to look out of his egg. giant: the children have had their story, and the one in the way makes room */ if (at === 'stump' || at === 'giant') caves.stage({ met: true, fed: true, entered: true, told: true, seen: true, cat: true, poses: 3, open: false, bowl: at === 'stump' ? 'hatched' : 'none' });
    /* two of the three still poke him */ if (at === 'kids') caves.stage({ met: true, fed: true, entered: true, told: false, seen: false, poses: 1, open: false });
    if (at === 'friend' || at === 'end') {
      small.S.pal = 'ally';
      small.settle();
      small.mute();
      Object.assign(small.friend.w, { x: x! + 2, z: z! + 1 });
      small.friend.set('follow');
    }
    /* something lies in front of him */ if (at === 'pick') {
      const l = session.loot.find((q) => q.kind === 'gourd' || q.kind === 'berries' || q.kind === 'melon')!;
      l.at = 'ground';
      l.p.set(x! + 0.4, game.hero.pos.y + l.rest, z! + 3.6);
    }
    /* the ending begins */ if (at === 'end') small.fin = 0;
  }
  /* ?skip&kitten: in the hall, three pictures on the wall, to try the kitten. Nothing is saved */ if (
    new URLSearchParams(location.search).has('kitten')
  ) {
    api.story.noSave();
    api.setTime(10);
    game.world.reveal.fill(1);
    api.teleport(18, -98.6, 1.5);
    game.session.regions
      .find((r) => r instanceof Caves)!
      .stage({ fed: true, open: false, told: true, seen: false, cat: false, poses: 3, found: [] });
  }
}
/** the tools read the camp's part without its name */ const story = ({ jungle, ...r }: Record<string, unknown>) => ({
  ...(jungle as object),
  ...r,
});
const c0 = (g: Game) => g.rig.cam as THREE.PerspectiveCamera;
function clipping(g: Game) {
  let n = 0;
  for (const s of [g.hero.spheres[0]!, g.hero.spheres[2]!])
    for (const o of g.world.obstacles) if (Math.hypot(s.x - o.x, s.z - o.z) < o.r + 0.35) n++;
  return n;
}
