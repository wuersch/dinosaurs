import * as THREE from 'three';
import { clamp, damp, smooth } from '../core/rng';
import { ICONS, MOUTH_KEY, Pen2, type Icon } from './icons';
/** The sheet on top of the picture: marks over heads, thought bubbles, key caps, sound rings, the white of a fresh page. Drawn anew every frame from what the game asks for; nothing here knows any rules. */
export class Page {
  readonly el = document.createElement('canvas');
  private c: CanvasRenderingContext2D;
  private cache = new Map<string, HTMLCanvasElement>();
  private age = new Map<string, { t: number; on: boolean }>();
  private boil = 0;
  private time = 0;
  private cam!: THREE.Camera;
  private W = 0;
  private H = 0;
  private v = new THREE.Vector3();
  private u = 1;
  private dirty = true;
  /** 0 the picture, 1 blank paper */
  blank = 0;
  private blankS = 0;
  private rings: { x: number; z: number; y: number; t: number; n: Icon }[] = [];
  private puffs: { icon: Icon; p: THREE.Vector3; t: number; vx: number; life: number }[] = [];
  private asked = new Set<string>();
  constructor() {
    this.el.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none';
    document.body.append(this.el);
    this.c = this.el.getContext('2d')!;
  }
  begin(cam: THREE.Camera, dt: number) {
    this.cam = cam;
    this.time += dt;
    this.boil = Math.floor(this.time * 5) % 3;
    const d = Math.min(devicePixelRatio, 2),
      w = Math.round(innerWidth * d),
      h = Math.round(innerHeight * d);
    if (w !== this.el.width || h !== this.el.height) {
      this.el.width = w;
      this.el.height = h;
    }
    this.W = innerWidth;
    this.H = innerHeight;
    this.u = clamp(Math.min(innerHeight / 1080, innerWidth / 1500), 0.55, 1.4);
    this.c.setTransform(d, 0, 0, d, 0, 0);
    if (this.dirty) this.c.clearRect(0, 0, this.W, this.H);
    this.dirty = false;
    this.asked.clear();
    this.taken.length = 0;
    this.pointed = false;
  }
  private icon(n: Icon, x: number, y: number, s: number, a = 1, rot = 0) {
    const id = `${n}${this.boil}`;
    let q = this.cache.get(id);
    if (!q) {
      q = document.createElement('canvas');
      q.width = q.height = 232;
      const g = q.getContext('2d')!;
      g.scale(2, 2);
      g.translate(8, 8);
      ICONS[n]!(new Pen2(g, 11 + this.boil * 37 + n.length));
      this.cache.set(id, q);
    }
    const c = this.c;
    this.dirty = true;
    c.save();
    c.globalAlpha *= a;
    c.translate(x, y);
    if (rot) c.rotate(rot);
    c.drawImage(q, -s * 0.58, -s * 0.58, s * 1.16, s * 1.16);
    c.restore();
  }
  /** world point to css pixels; null when behind the viewer */
  private at(p: THREE.Vector3) {
    const v = this.v.copy(p).project(this.cam);
    return v.z > 1 ? null : { x: (v.x * 0.5 + 0.5) * this.W, y: (0.5 - v.y * 0.5) * this.H };
  }
  /** 0..1 since this thing first asked to be shown, with a little overshoot */
  private pop(id: string, dt: number) {
    this.asked.add(id);
    let a = this.age.get(id);
    if (!a) this.age.set(id, (a = { t: 0, on: true }));
    a.on = true;
    a.t = Math.min(1, a.t + dt * 4.5);
    const t = a.t;
    return t >= 1 ? 1 : 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
  }
  /** A mark over a head. fill 0..1 pours ink into it. */
  mark(id: string, p: THREE.Vector3, n: Icon, dt: number, fill = 1, size = 62) {
    const q = this.at(p);
    if (!q) return;
    const s = size * this.u * this.pop(id + n, dt),
      y = q.y - s * 0.6;
    if (fill >= 1) return this.icon(n, q.x, y, s, 1, n === 'bang' ? 0.06 * Math.sin(this.time * 40) : 0);
    this.icon(n, q.x, y, s, 0.22);
    const c = this.c;
    c.save();
    c.beginPath();
    c.rect(q.x - s, y + s * 0.5 - s * fill, s * 2, s);
    c.clip();
    this.icon(n, q.x, y, s);
    c.restore();
  }
  /** Something thought or said, in pictures. Lines are split at 'arrow'-free groups by the caller. */
  bubble(id: string, p: THREE.Vector3, icons: Icon[], dt: number, think = true, size = 58) {
    const q = this.at(p);
    if (!q) return;
    const a = this.pop(id, dt),
      s = size * this.u * a,
      small = new Set<Icon>(['arrow', 'plus']),
      wide = icons.map((n) => (small.has(n) ? 0.62 : 1.08)),
      w = wide.reduce((x, y) => x + y, 0) * s + s * 0.7,
      h = s * 1.55,
      x = clamp(q.x + s * 0.5, w / 2 + 8, this.W - w / 2 - 8),
      y = clamp(q.y - h * 0.95, h / 2 + 8, this.H - h / 2 - 8),
      c = this.c;
    this.dirty = true;
    const blob = (o: number) => {
      c.beginPath();
      const n = 26;
      for (let i = 0; i <= n; i++) {
        const g = (i / n) * 6.2832,
          sq = Math.pow(Math.abs(Math.cos(g)), 0.55) * Math.sign(Math.cos(g)),
          sr = Math.pow(Math.abs(Math.sin(g)), 0.6) * Math.sign(Math.sin(g)),
          r = 1 + (think ? 0.045 * Math.abs(Math.sin(g * 4.5)) : 0) + 0.01 * Math.sin(i * 2.3 + o + this.boil * 1.7);
        c[i ? 'lineTo' : 'moveTo'](x + (sq * w * r) / 2, y + (sr * h * r) / 2);
      }
      c.closePath();
    };
    c.save();
    c.globalAlpha = 0.95;
    c.fillStyle = '#fdfaf1';
    blob(0);
    c.fill();
    c.strokeStyle = '#1b181d';
    c.lineJoin = 'round';
    c.lineWidth = 3 * this.u;
    c.stroke();
    blob(1.6);
    c.lineWidth = 1.4 * this.u;
    c.globalAlpha = 0.6;
    c.stroke();
    c.globalAlpha = 1;
    const tx = q.x,
      ty = q.y;
    if (think)
      for (const [t, r] of [
        [0.3, 7],
        [0.72, 4.4],
      ] as const) {
        c.beginPath();
        c.arc(x + (tx - x) * (0.55 + t * 0.45), y + h / 2 + (ty - y - h / 2) * t + 4, r * this.u, 0, 7);
        c.fillStyle = '#fdfaf1';
        c.fill();
        c.lineWidth = 2.4 * this.u;
        c.stroke();
      }
    else {
      const bx = clamp(tx, x - w * 0.36, x + w * 0.36);
      c.beginPath();
      c.moveTo(bx - s * 0.18, y + h / 2 - 5);
      c.lineTo(tx, Math.max(ty, y + h / 2 + 6));
      c.lineTo(bx + s * 0.16, y + h / 2 - 5);
      c.fillStyle = '#fdfaf1';
      c.fill();
      c.lineWidth = 2.6 * this.u;
      c.stroke();
    }
    c.restore();
    let cx = x - w / 2 + s * 0.35;
    icons.forEach((n, i) => {
      const k = wide[i]! * s;
      if (n !== 'dots' || true) this.icon(n, cx + k / 2, y, small.has(n) ? s * 0.52 : s);
      cx += k;
    });
  }
  private taken: { x: number; y: number; w: number; h: number }[] = [];
  /** Where a prompt of this size may go: down past every prompt already drawn in this frame, or above them when the page ends there. Returns its middle. */
  private free(x: number, y: number, w: number, h: number) {
    const gap = 6 * this.u,
      slide = (dir: number) => {
        let v = y;
        for (let i = 0; i <= this.taken.length; i++) {
          const t = this.taken.find((o) => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - v) < (o.h + h) / 2 + gap - 0.01);
          if (!t) break;
          v = t.y + dir * ((t.h + h) / 2 + gap);
        }
        return v;
      };
    let v = slide(1);
    if (v !== y && v + h / 2 > this.H) v = slide(-1);
    this.taken.push({ x, y: v, w, h });
    return v;
  }
  private body: { x: number; y: number; r: number }[] = [];
  private shift = new Map<string, { x: number; y: number }>();
  /** Where he is on the page, so that a prompt next to a thing can keep off him. */
  shun(s: { x: number; y: number; z: number; w: number }[], cam: THREE.PerspectiveCamera) {
    const k = this.H / (2 * Math.tan((cam.fov * Math.PI) / 360));
    this.body = s.flatMap((q) => {
      const p = new THREE.Vector3(q.x, q.y, q.z),
        d = cam.position.distanceTo(p),
        a = this.at(p);
      return a ? [{ x: a.x, y: a.y, r: (q.w * k) / d }] : [];
    });
  }
  /** The nearest place round the thing that is not on him; it stays there until another is clearly better. */
  private beside(id: string, x: number, y: number, w: number, h: number, dt: number) {
    const cost = (dx: number, dy: number) =>
      this.body.reduce(
        (n, b) => n + Math.max(0, b.r + h * 0.5 - Math.hypot(Math.max(0, Math.abs(b.x - x - dx) - w / 2), b.y - y - dy)),
        0,
      ) +
      0.05 * Math.hypot(dx, dy) +
      (Math.abs(x + dx - this.W / 2) + w / 2 > this.W / 2 || y + dy + h / 2 > this.H || y + dy < h / 2 ? 999 : 0);
    const X = w / 2 + h * 0.55,
      Y = h * 0.8,
      spots = [
        [0, 0],
        [X, Y],
        [-X, Y],
        [0, Y * 2],
        [X, 0],
        [-X, 0],
      ] as const,
      was = this.shift.get(id);
    let best: readonly [number, number] = spots[0],
      c = cost(0, 0);
    for (const s of spots) {
      const q = cost(s[0], s[1]);
      if (q < c - 0.5) {
        c = q;
        best = s;
      }
    }
    if (!was || !this.age.has(id)) {
      const s = { x: best[0], y: best[1] };
      this.shift.set(id, s);
      return s;
    }
    if (cost(was.x, was.y) > c + 6) {
      was.x = damp(was.x, best[0], 12, dt);
      was.y = damp(was.y, best[1], 12, dt);
    }
    return was;
  }
  /** Key caps and small pictures in a row, on the picture itself. ring 0..1 draws a closing circle round the first one. */
  hint(
    id: string,
    p: THREE.Vector3,
    icons: Icon[],
    dt: number,
    dy = 0,
    ring = 0,
    press = false,
    /** belongs to a thing he stands next to: keeps off his body */ aside = false,
  ) {
    const q = this.at(p);
    if (!q) return;
    const full = 52 * this.u;
    if (aside) {
      const o = this.beside(id, q.x, q.y, icons.length * full * 1.05, full * 1.1, dt);
      q.x += o.x;
      q.y += o.y;
    }
    const Y = this.free(q.x, q.y + dy * this.u, icons.length * full * 1.05, full * 1.1),
      s = full * this.pop(id, dt),
      w = icons.length * s * 1.05,
      b = press ? Math.max(0, Math.sin(this.time * 6)) * 5 * this.u : 0;
    icons.forEach((n, i) => this.icon(n, q.x - w / 2 + s * 0.52 + i * s * 1.05, Y + (i === 0 || press ? b : 0), s));
    if (ring > 0) {
      const c = this.c;
      c.save();
      c.strokeStyle = '#d9482b';
      c.lineWidth = 5 * this.u;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(q.x - w / 2 + s * 0.52, Y, s * 0.66, -1.57, -1.57 + 6.283 * ring);
      c.stroke();
      c.restore();
    }
  }
  /** The four walking keys, laid out like on the keyboard. */
  wasd(p: THREE.Vector3, dt: number) {
    const q = this.at(p);
    if (!q) return;
    const s = 54 * this.u * this.pop('wasd', dt),
      y = q.y + 74 * this.u,
      n = Math.floor(this.time * 1.5) % 4,
      k0 = 54 * this.u;
    this.taken.push({ x: q.x, y, w: k0 * 1.1, h: k0 * 1.1 }, { x: q.x, y: y + k0 * 1.02, w: k0 * 3.3, h: k0 * 1.2 });
    (
      [
        ['keyW', 0, 0],
        ['keyA', -1, 1],
        ['keyS', 0, 1],
        ['keyD', 1, 1],
      ] as const
    ).forEach(([k, i, j], m) => this.icon(k, q.x + i * s * 1.08, y + j * s * 1.02 + (m === n ? 4 : 0), s * (m === n ? 1.1 : 1)));
  }
  /** a sound: rings where it happens, or n at the margin on the side it comes from */
  ring(x: number, y: number, z: number, n: Icon = 'drum') {
    if (this.rings.length < 8) this.rings.push({ x, y, z, t: 0, n });
  }
  /** What is left of a breath: five bubbles over the water, the next one to go is shrinking. */
  breath(p: THREE.Vector3, k: number) {
    const q = this.at(p);
    if (!q) return;
    const s = 34 * this.u;
    for (let i = 0; i < 5; i++) {
      const f = clamp(k * 5 - i),
        a = (i - 2) * 0.36,
        x = q.x + Math.sin(a) * 118 * this.u,
        y = q.y - Math.cos(a) * 118 * this.u + Math.sin(this.time * 3 + i) * 3 * this.u;
      if (f > 0) this.icon('bubble', x, y, s * (0.45 + 0.65 * f));
      else this.icon('bubble', x, y, s * 0.4, 0.22);
    }
  }
  /** Where the net will come down: a ring on the water that closes. k 0..1 */
  target(p: THREE.Vector3, r: number, k: number) {
    const q = this.at(p),
      e = this.at(p.clone().add(new THREE.Vector3(r, 0, 0)));
    if (!q || !e) return;
    const R = Math.abs(e.x - q.x),
      c = this.c,
      S = Math.sin;
    this.dirty = true;
    c.save();
    c.strokeStyle = c.fillStyle = '#cf4427';
    c.lineCap = 'round';
    const ring = (R: number, w: number, seed: number, gaps: boolean) => {
      const n = 46,
        P = (i: number) => {
          const a = (i / n) * 6.2832,
            j = 1 + 0.022 * S(a * 3 + seed) + 0.014 * S(a * 7 + seed * 2);
          return [q.x + Math.cos(a) * R * j, q.y + S(a) * R * 0.42 * j] as const;
        };
      for (let i = 0; i < n; i++) {
        if (gaps && S(i * 1.9 + seed * 3) > 0.55) continue;
        const [x, y] = P(i),
          [X, Y] = P(i + 1.15);
        c.lineWidth = w * this.u * (0.65 + 0.55 * Math.abs(S(i * 0.37 + seed)));
        c.beginPath();
        c.moveTo(x, y);
        c.lineTo(X, Y);
        c.stroke();
      }
    };
    c.globalAlpha = 0.2;
    c.beginPath();
    c.ellipse(q.x, q.y, R, R * 0.42, 0, 0, 7);
    c.fill();
    c.globalAlpha = 0.92;
    ring(R, 9, 1.3, false);
    ring(R * (2.2 - 1.2 * k), 6, 4.1, true);
    c.restore();
  }
  /** the margin pointer exists only in the easy game */ pointers = false;
  /** one at a time: whoever asks first in a frame has it */ private pointed = false;
  private way: { n: Icon | null; t: number } = { n: null, t: 0 };
  /** A small picture at the margin, on the side where the thing is. Nothing when it can be seen. */
  point(p: THREE.Vector3, n: Icon, hero: THREE.Vector3) {
    if (!this.pointers || this.pointed) return;
    this.pointed = true;
    const q = this.at(p),
      m = 66 * this.u;
    if (q && q.x > m && q.x < this.W - m && q.y > m && q.y < this.H - m) return;
    const h = this.at(hero);
    if (!h) return;
    const e = this.at(p.clone().sub(hero).setY(0).normalize().multiplyScalar(3).add(hero));
    if (!e) return;
    const a = Math.atan2(e.y - h.y, e.x - h.x),
      dx = Math.cos(a),
      dy = Math.sin(a),
      t = Math.min(
        dx > 0 ? (this.W - m - h.x) / dx : dx < 0 ? (m - h.x) / dx : 1e9,
        dy > 0 ? (this.H - m - h.y) / dy : dy < 0 ? (m - h.y) / dy : 1e9,
      ),
      b = 5 * this.u * Math.sin(this.time * 3),
      x = h.x + dx * (t + b),
      y = h.y + dy * (t + b);
    /* a new one comes in large, so that it is seen once */ if (this.way.n !== n) this.way = { n, t: this.time };
    const c = this.c,
      s = this.u * (1 + 0.9 * Math.exp(-(this.time - this.way.t) * 1.6)),
      ix = x - dx * 40 * s,
      iy = y - dy * 40 * s;
    c.save();
    c.beginPath();
    for (let i = 0; i <= 26; i++) {
      const q = (i / 26) * 6.283,
        r = (37 + 1.6 * Math.sin(q * 3 + 1) + 1.1 * Math.sin(q * 5)) * s;
      c.lineTo(ix + Math.cos(q) * r, iy + Math.sin(q) * r);
    }
    c.closePath();
    c.fillStyle = '#fffdf6';
    c.fill();
    c.lineWidth = 2.6 * this.u;
    c.strokeStyle = '#2a2422';
    c.stroke();
    c.restore();
    /* the arrow has paper of its own: in the cave the ground is black */ c.save();
    c.beginPath();
    c.arc(x + dx * 20 * s, y + dy * 20 * s, 21 * s, 0, 6.3);
    c.fillStyle = '#fffdf6';
    c.fill();
    c.restore();
    this.icon(n, ix, iy, 52 * s);
    this.icon('arrow', x + dx * 20 * s, y + dy * 20 * s, 40 * s, 1, a);
  }
  puff(icon: Icon, p: THREE.Vector3, life = 1.4) {
    this.puffs.push({ icon, p: p.clone(), t: 0, vx: (this.puffs.length % 3) - 1, life });
  }
  end(dt: number, hero: THREE.Vector3) {
    const c = this.c,
      u = this.u;
    for (const [id, a] of this.age)
      if (!this.asked.has(id)) {
        a.t -= dt * 6;
        if (a.t <= 0) this.age.delete(id);
      }
    // drum beats: rings where they happen, or arcs at the margin on the side they come from
    this.rings = this.rings.filter((r) => (r.t += dt * 0.75) < 1);
    for (const r of this.rings) {
      this.dirty = true;
      const q = this.at(new THREE.Vector3(r.x, r.y, r.z)),
        out = !q || q.x < 0 || q.x > this.W || q.y < 0 || q.y > this.H,
        far = Math.hypot(r.x - hero.x, r.z - hero.z);
      c.save();
      c.strokeStyle = '#1b181d';
      c.lineCap = 'round';
      if (out) {
        const h = this.at(hero),
          e = new THREE.Vector3(r.x - hero.x, 0, r.z - hero.z).normalize().multiplyScalar(3).add(hero),
          g = this.at(e);
        if (!h || !g) {
          c.restore();
          continue;
        }
        const a = Math.atan2(g.y - h.y, g.x - h.x),
          L = r.n === 'drum' ? this.loud : 1,
          m = 34 * u * L,
          dx = Math.cos(a),
          dy = Math.sin(a),
          t = Math.min(
            dx > 0 ? (this.W - m - h.x) / dx : dx < 0 ? (m - h.x) / dx : 1e9,
            dy > 0 ? (this.H - m - h.y) / dy : dy < 0 ? (m - h.y) / dy : 1e9,
          ),
          X = h.x + dx * t,
          Y = h.y + dy * t;
        for (let i = 0; i < 3; i++) {
          const k = clamp(r.t * 2.4 - i * 0.3);
          if (k <= 0) continue;
          c.globalAlpha = (1 - r.t) * 0.85 * clamp(1.5 - far / 90 + (L - 1), 0.4, 1);
          c.lineWidth = (6 - i * 1.4) * u * L;
          c.beginPath();
          c.arc(X + dx * 26 * u, Y + dy * 26 * u, (30 + i * 24 + k * 14) * u * L, a + Math.PI - 0.62, a + Math.PI + 0.62);
          c.stroke();
        }
        this.icon(r.n, X - dx * 2 * u, Y - dy * 2 * u, 50 * u * L * (1 + 0.25 * Math.max(0, 1 - r.t * 5)), clamp((1 - r.t) * 2));
      } else
        for (let i = 0; i < 2; i++) {
          const k = clamp(r.t * 1.5 - i * 0.22);
          if (k <= 0) continue;
          c.globalAlpha = (1 - k) * 0.6;
          c.lineWidth = 4 * (1 - k * 0.6) * u;
          c.setLineDash([40 * u, 12 * u, 90 * u, 18 * u]);
          c.beginPath();
          c.ellipse(q!.x, q!.y, (20 + k * 120) * u, (9 + k * 56) * u, 0, 0, 7);
          c.stroke();
        }
      c.restore();
    }
    this.puffs = this.puffs.filter((p) => (p.t += dt) < p.life);
    for (const p of this.puffs) {
      const q = this.at(p.p);
      if (q) {
        const t = p.t / p.life;
        this.icon(
          p.icon,
          q.x + p.vx * 26 * t * u,
          q.y - (20 + 64 * t) * u,
          (p.icon === 'sleep' ? 64 : 44) * u * (0.6 + 0.5 * smooth(0, 0.2, t)),
          1 - smooth(0.6, 1, t),
        );
      }
    }
    this.blankS = damp(this.blankS, this.blank, 9, dt);
    if (this.blankS > 0.004) {
      this.dirty = true;
      const R = Math.hypot(this.W, this.H) * 0.62,
        h = this.at(hero) ?? { x: this.W / 2, y: this.H / 2 },
        r = R * (1 - this.blankS) * 1.6;
      c.save();
      c.fillStyle = '#fbf8f0';
      c.beginPath();
      c.rect(0, 0, this.W, this.H);
      const n = 64;
      for (let i = 0; i <= n; i++) {
        const a = (-i / n) * 6.2832,
          k = r * (1 + 0.07 * Math.sin(a * 5 + 1) + 0.04 * Math.sin(a * 11 + 2));
        c[i ? 'lineTo' : 'moveTo'](h.x + Math.cos(a) * k, h.y + Math.sin(a) * k);
      }
      c.closePath();
      c.fill('evenodd');
      c.restore();
    }
  }
  /** how big sounds from far away are drawn */ loud = 1;
  /** Lying awake: the drum, a dial whose hands run, an eye that will not close. */
  wait(hours: number, beat: number) {
    const s = 104 * this.u,
      y = this.H * 0.15,
      x = this.W / 2,
      c = this.c;
    this.icon('drum', x - s * 1.45, y, s * (1.15 + 0.45 * beat), 1, 0.12 * beat * Math.sin(this.time * 50));
    this.icon('dial', x, y, s);
    this.icon('awake', x + s * 1.35, y, s);
    c.save();
    c.strokeStyle = '#1b181d';
    c.lineCap = 'round';
    for (const [a, l, w] of [
      [(hours / 12) * 6.2832, 0.24, 6],
      [hours * 6.2832, 0.36, 4],
    ] as const) {
      c.lineWidth = w * this.u;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + Math.sin(a) * l * s, y - Math.cos(a) * l * s);
      c.stroke();
    }
    c.restore();
  }
  /** Pictures on the blank page, in the middle. */
  plate(icons: Icon[], y = 0.5, size = 120) {
    const s = size * this.u,
      w = icons.length * s * 1.1;
    icons.forEach((n, i) => this.icon(n, this.W / 2 - w / 2 + s * 0.55 + i * s * 1.1, this.H * y, s));
  }
  /** Paused: everything he can do, as a page of pictures. */
  help(touch: boolean, holdN: number, own: boolean, easy: boolean) {
    const c = this.c,
      u = this.u,
      W = this.W,
      H = this.H;
    this.dirty = true;
    c.save();
    c.globalAlpha = 0.93;
    c.fillStyle = '#fbf8f0';
    c.fillRect(0, 0, W, H);
    c.restore();
    const rows: Icon[][] = [
        ['keyW', 'keyA', 'keyS', 'keyD', 'arrow', 'me'],
        [touch ? 'hand' : 'mouse', 'up', 'down', 'arrow', 'eyeOpen'],
        ['keyQ', 'keyE', 'arrow', 'camera'],
        ['keyC', 'arrow', 'eyeShut'],
        ['keyShift', 'arrow', 'gallop'],
        [MOUTH_KEY, 'arrow', 'melon'],
        ['keyN', 'arrow', 'nome', 'sheet'],
        ['keyV', 'arrow', own ? 'me' : 'up'],
        ['keyH', 'arrow', 'roam', 'guide'],
      ],
      s = 74 * u;
    rows.forEach((r, i) => {
      const x = W / 2 + (i % 2 ? 0.6 : -6.2) * s * 1.12,
        y = H / 2 + (Math.floor(i / 2) - 2) * s * 1.6;
      /* left as he likes, or shown the way: the one that holds is framed */ const mode = r[0] === 'keyH' ? (easy ? 3 : 2) : -1;
      r.forEach((n, j) =>
        this.icon(n, x + j * s * 1.05 + (mode > 0 && j === 3 ? s * 0.35 : 0), y, s, mode > 0 && j > 1 && j !== mode ? 0.35 : 1),
      );
      if (mode > 0) {
        c.save();
        c.strokeStyle = '#1b181d';
        c.lineWidth = 4 * u;
        c.beginPath();
        c.ellipse(x + mode * s * 1.05 + (easy ? s * 0.35 : 0), y, s * 0.72, s * 0.68, 0.1, 0, 7);
        c.stroke();
        c.restore();
      }
      if (r[0] === 'keyN' && holdN > 0) {
        c.save();
        c.strokeStyle = '#d9482b';
        c.lineWidth = 6 * u;
        c.beginPath();
        c.arc(x, y, s * 0.68, -1.57, -1.57 + 6.283 * holdN);
        c.stroke();
        c.restore();
      }
    });
  }
}
