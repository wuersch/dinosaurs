import * as THREE from 'three';
import { Rng } from '../core/rng';
import { PICTURES } from '../render/materials';
import { MURAL, PRINTS } from '../world/stone';
import { ICONS, Pen2, type Icon } from '../ui/icons';
/** The wall. Everything on it is drawn here, in ochre, soot and chalk; x and y are metres on the wall, y from the floor. */
const PX = 112,
  RED = '#a2452c',
  RUST = '#bf6c36',
  SOOT = '#2a2220',
  STRAW = '#d9a44c',
  CHALK = '#fbf7ec';
/** a shadow as a row of discs: tail, back, neck, head, muzzle; then four feet. x, y, radius in metres on the wall */
export type Shape = [number, number, number][];
/** icon, place and size in a square of a hundred */
export const TALE: [Icon, number, number, number][][] = [
  [
    ['croc', 4, 26, 0.62],
    ['stone', 58, 52, 0.4],
  ],
  [
    ['volcano', 8, 2, 0.74],
    ['stone', 34, 60, 0.38],
  ],
  [
    ['moon', 58, 0, 0.36],
    ['pal', 14, 30, 0.66],
  ],
  [
    ['pal', 0, 34, 0.52],
    ['post', 44, 26, 0.5],
    ['boom', 58, 0, 0.34],
  ],
  [
    ['drum', 0, 48, 0.42],
    ['me', 34, 22, 0.62],
    ['sleep', 66, 0, 0.32],
  ],
];
/** where on the wall each of the five is: two to the left of the neck in the second great picture, three to the right of it */
export const TALE_X = [16.5, 18.8, 24.9, 27.2, 29.5];
export class Mural {
  readonly c = document.createElement('canvas');
  private g: CanvasRenderingContext2D;
  private tex: THREE.CanvasTexture;
  constructor() {
    this.c.width = (MURAL.x1 - MURAL.x0) * PX;
    this.c.height = MURAL.h * PX;
    this.g = this.c.getContext('2d')!;
    this.tex = new THREE.CanvasTexture(this.c);
    const h = this.herd(),
      ht = new THREE.CanvasTexture(h);
    for (const t of [this.tex, ht]) {
      t.colorSpace = THREE.NoColorSpace;
      t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.premultiplyAlpha = false;
      t.anisotropy = 4;
    }
    PICTURES.uMural.value = this.tex;
    PICTURES.uHerd.value = ht;
  }
  private X = (x: number) => (x - MURAL.x0) * PX;
  private Y = (y: number) => this.c.height - y * PX;
  /** the whole wall again: what was always there, his pictures so far, the outline that is waiting, his nose */
  paint(done: Shape[], next: Shape | null, nose: boolean, told = 0) {
    const g = this.g,
      r = new Rng(12);
    g.clearRect(0, 0, this.c.width, this.c.height);
    // hands, blown round with ochre
    for (const [x, y, a, s] of [
      [-1.3, 1.5, -0.2, 1],
      [-0.5, 2.2, 0.15, 0.9],
      [0.45, 1.75, 0.3, 1.05],
      [-0.95, 2.95, -0.1, 0.85],
      [0.2, 3.1, 0.2, 0.95],
      [1.2, 2.55, 0.4, 0.8],
    ] as const)
      this.hand(PRINTS.x + x, y, a, s, r);
    if (nose) this.nose();
    // small hunters who are sure they are winning; the story is painted over them
    if (told) this.tale(told);
    else this.rest(r);
    /* as big as his shadow was and where it was (user, 2026-12-28) */ done.forEach((s, i) =>
      this.beast(this.whole(s), [RED, RUST, '#8f3b27'][i % 3]!, new Rng(30 + i)),
    );
    if (next) this.outline(next);
    this.tex.needsUpdate = true;
  }
  /** where his head lay on the floor in front of the wall, the old man puts it at the foot of the wall, or it would be a hill without a head */
  private whole(s: Shape): Shape {
    return s.map(([x, y, R], i): Shape[number] => [x, i > 4 && i < 8 ? Math.max(y, R + 0.12) : y, R]);
  }
  private rest(r: Rng) {
    const g = this.g;
    for (const [x, y] of [
      [26.6, 4.5],
      [27.6, 4.85],
      [28.6, 4.45],
    ] as const)
      this.hunter(x, y, r);
    // a sun, a fern, a line of dots nobody can explain
    g.strokeStyle = RUST;
    g.lineWidth = 8;
    this.wobble(25.4, 6.1, 0.42, r);
    for (let k = 0; k < 11; k++) {
      const a = k * 0.571;
      this.line([
        [25.4 + Math.cos(a) * 0.55, 6.1 + Math.sin(a) * 0.55],
        [25.4 + Math.cos(a) * 0.82, 6.1 + Math.sin(a) * 0.82],
      ]);
    }
    g.fillStyle = SOOT;
    for (let k = 0; k < 15; k++) {
      g.beginPath();
      g.arc(this.X(26.8 + k * 0.33), this.Y(4.35 + 0.12 * Math.sin(k * 0.7)), 7 + 3 * r.next(), 0, 7);
      g.fill();
    }
  }
  /** What the children hear before they sleep, and what he has to do: five pictures, from the left, and they stay. */
  private tale(n: number) {
    const g = this.g;
    TALE.slice(0, n).forEach((row, i) => {
      const x = this.X(TALE_X[i]!),
        y = this.Y(5.35),
        k = document.createElement('canvas');
      k.width = k.height = 260;
      const q = k.getContext('2d')!;
      row.forEach(([icon, u, v, s], j) => {
        q.save();
        q.translate(u * 2.6, v * 2.6);
        q.scale(s * 2.6, s * 2.6);
        ICONS[icon]!(new Pen2(q, 7 + j * 5 + i));
        q.restore();
      });
      /* in the colours of the wall */ q.globalCompositeOperation = 'source-atop';
      q.globalAlpha = 0.42;
      q.fillStyle = [RUST, STRAW, RED, RUST, RED][i]!;
      q.fillRect(0, 0, 260, 260);
      g.drawImage(k, x - 130, y - 150);
      g.strokeStyle = SOOT;
      g.lineWidth = 6;
      if (i)
        for (let d = 0; d < 3; d++) {
          g.beginPath();
          g.arc(x - 142 + d * 11, y + 90 - 7 * d, 3.5, 0, 7);
          g.stroke();
        }
    });
  }
  private line(p: [number, number][]) {
    const g = this.g;
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    p.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](this.X(x), this.Y(y)));
    g.stroke();
  }
  private wobble(x: number, y: number, R: number, r: Rng) {
    this.line(
      Array.from({ length: 25 }, (_, i) => {
        const a = (i / 24) * 6.283,
          q = R * (1 + 0.06 * (r.next() - 0.5));
        return [x + Math.cos(a) * q, y + Math.sin(a) * q] as [number, number];
      }),
    );
  }
  private hand(x: number, y: number, a: number, s: number, r: Rng) {
    const g = this.g;
    g.save();
    g.translate(this.X(x), this.Y(y));
    g.rotate(a);
    g.scale(s, s);
    g.fillStyle = r.next() < 0.4 ? RUST : RED;
    for (let k = 0; k < 260; k++) {
      const q = r.range(0, 6.283),
        d = 34 + 30 * Math.pow(r.next(), 1.6);
      g.globalAlpha = 0.75 * (1 - (d - 34) / 34);
      g.beginPath();
      g.arc(Math.cos(q) * d, Math.sin(q) * d * 1.1 - 8, r.range(2, 6.5), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';
    g.lineCap = 'round';
    g.beginPath();
    g.arc(0, 8, 19, 0, 7);
    g.fill();
    for (let k = 0; k < 5; k++) {
      const b = -0.95 + k * 0.42 - (k === 0 ? 0.35 : 0),
        L = k === 0 ? 36 : 50;
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(Math.sin(b) * 12, 8 - Math.cos(b) * 12);
      g.lineTo(Math.sin(b) * L, 8 - Math.cos(b) * L);
      g.stroke();
    }
    g.restore();
  }
  /** where everybody else has put a hand */
  private nose() {
    const g = this.g,
      x = this.X(PRINTS.x + 1.35),
      y = this.Y(1.55);
    g.save();
    g.fillStyle = RED;
    g.beginPath();
    g.ellipse(x, y, 62, 46, 0.05, 0, 7);
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(x + s * 21, y - 10, 9, 13, s * 0.3, 0, 7);
      g.fill();
    }
    g.lineWidth = 7;
    g.lineCap = 'round';
    g.beginPath();
    g.arc(x, y + 44, 34, 3.6, 5.8);
    g.stroke();
    g.restore();
  }
  private hunter(x: number, y: number, r: Rng) {
    const g = this.g;
    g.strokeStyle = SOOT;
    g.fillStyle = SOOT;
    g.lineWidth = 9;
    const s = 0.9 + 0.2 * r.next();
    this.line([
      [x, y + 0.75 * s],
      [x + 0.02, y + 0.4 * s],
      [x - 0.18, y],
    ]);
    this.line([
      [x + 0.02, y + 0.4 * s],
      [x + 0.24, y + 0.02],
    ]);
    this.line([
      [x - 0.25, y + 0.5 * s],
      [x, y + 0.68 * s],
      [x + 0.32, y + 0.78 * s],
    ]);
    g.beginPath();
    g.arc(this.X(x + 0.02), this.Y(y + 0.92 * s), 13, 0, 7);
    g.fill();
    g.lineWidth = 5;
    this.line([
      [x - 0.1, y + 0.95 * s],
      [x + 0.95, y + 0.62 * s],
    ]);
  }
  private body(s: Shape, grow: number, col: string) {
    const g = this.g,
      spine = s.slice(0, 8),
      feet = s.slice(8);
    g.fillStyle = g.strokeStyle = col;
    const link = (a: Shape[number], b: Shape[number]) => {
      for (let k = 0; k <= 14; k++) {
        const t = k / 14;
        g.beginPath();
        g.arc(
          this.X(a[0] + (b[0] - a[0]) * t),
          this.Y(a[1] + (b[1] - a[1]) * t),
          Math.max(1, (a[2] + (b[2] - a[2]) * t) * PX + grow),
          0,
          7,
        );
        g.fill();
      }
    };
    for (let i = 0; i < spine.length - 1; i++) link(spine[i]!, spine[i + 1]!);
    for (const f of feet) {
      const b = [spine[2]!, spine[4]!].reduce((p, q) => (Math.abs(p[0] - f[0]) < Math.abs(q[0] - f[0]) ? p : q));
      link([f[0], b[1], f[2] * 1.15], [f[0], Math.max(0.12, f[1]), f[2]]);
    }
  }
  /** chalk: where he would like the shadow to be */
  private outline(s: Shape) {
    const k = document.createElement('canvas');
    k.width = this.c.width;
    k.height = this.c.height;
    const keep = this.g;
    this.g = k.getContext('2d')!;
    this.body(s, 13, CHALK);
    this.g.globalCompositeOperation = 'destination-out';
    this.body(s, -9, '#000');
    /* rubbed in lightly, so that it is a body and not a crack */ this.g.globalCompositeOperation = 'source-over';
    this.g.globalAlpha = 1;
    const soft = document.createElement('canvas');
    soft.width = k.width;
    soft.height = k.height;
    const line = this.g;
    this.g = soft.getContext('2d')!;
    this.body(s, 0, CHALK);
    /* strokes of the flat of the stick, all one way */ const h = this.g;
    h.globalCompositeOperation = 'destination-in';
    h.strokeStyle = '#000';
    h.lineWidth = 6;
    h.beginPath();
    for (let x = -soft.height; x < soft.width; x += 19) {
      h.moveTo(x + 5 * Math.sin(x), soft.height);
      h.lineTo(x + soft.height * 0.8, 0);
    }
    h.stroke();
    line.drawImage(soft, 0, 0);
    this.g = line;
    this.g = keep;
    /* a dry stick: the line skips */ const r = new Rng(5),
      q = k.getContext('2d')!;
    q.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 420; i++) {
      q.globalAlpha = 0.8;
      q.beginPath();
      q.arc(this.X(s[2]![0] + r.range(-4.5, 4.5)), this.Y(r.range(0, 7)), r.range(1, 4), 0, 7);
      q.fill();
    }
    keep.drawImage(k, 0, 0);
  }
  /** finished: ochre laid on with a pad, soot round the edge, an eye that has seen enough */
  private beast(s: Shape, col: string, r: Rng) {
    /* on a sheet of its own, or the blots would colour its neighbours too */ const keep = this.g,
      k = document.createElement('canvas');
    k.width = this.c.width;
    k.height = this.c.height;
    const g = (this.g = k.getContext('2d')!);
    this.body(s, 9, SOOT);
    this.body(s, -2, col);
    g.save();
    g.globalCompositeOperation = 'source-atop';
    /* over all of him, to the tip of the nose, as thick everywhere */ const x0 = Math.min(...s.map((q) => q[0] - q[2])),
      x1 = Math.max(...s.map((q) => q[0] + q[2])),
      top = Math.max(...s.map((q) => q[1] + q[2]));
    for (let i = 0; i < 6.4 * (x1 - x0) * top; i++) {
      g.globalAlpha = 0.16;
      g.fillStyle = r.next() < 0.5 ? STRAW : '#6d2b1d';
      g.beginPath();
      g.arc(this.X(r.range(x0, x1)), this.Y(r.range(0, top)), r.range(8, 34), 0, 7);
      g.fill();
    }
    g.restore();
    const h = s[6]!,
      m = s[7]!,
      f = Math.sign(m[0] - h[0]) || 1;
    g.fillStyle = CHALK;
    g.beginPath();
    g.ellipse(this.X(h[0] + 0.1 * f), this.Y(h[1] + h[2] * 0.25), h[2] * PX * 0.36, h[2] * PX * 0.22, 0, 0, Math.PI);
    g.fill();
    g.strokeStyle = SOOT;
    g.lineWidth = 7;
    this.line([
      [h[0] + 0.1 * f - h[2] * 0.42, h[1] + h[2] * 0.25],
      [h[0] + 0.1 * f + h[2] * 0.42, h[1] + h[2] * 0.25],
    ]);
    this.g = keep;
    keep.drawImage(k, 0, 0);
  }
  /** four frames of six animals at full stretch */
  private herd() {
    const c = document.createElement('canvas'),
      W = 1024,
      H = 370;
    c.width = W;
    c.height = H * 4;
    const g = c.getContext('2d')!;
    g.lineCap = g.lineJoin = 'round';
    for (let f = 0; f < 4; f++) {
      const r = new Rng(77);
      for (let k = 0; k < 6; k++) {
        const x = 110 + k * 150 + r.range(-15, 15),
          y = f * H + 130 + (k % 2) * 110 + r.range(-12, 12),
          s = r.range(0.85, 1.1),
          p = ((f + k) / 4) * 6.283,
          col = [RED, SOOT, RUST][k % 3]!,
          bob = 6 * Math.sin(p);
        g.strokeStyle = SOOT;
        g.lineWidth = 9 * s;
        for (const [ox, o] of [
          [-42, 0],
          [-34, 2.2],
          [34, 3.4],
          [42, 5.2],
        ] as const) {
          const a = 0.95 * Math.sin(p + o);
          g.beginPath();
          g.moveTo(x + ox * s, y + bob + 8);
          g.quadraticCurveTo(x + (ox + 22 * a) * s, y + bob + 40, x + (ox + 52 * a) * s, y + bob + 66 - 14 * Math.abs(a));
          g.stroke();
        }
        g.fillStyle = col;
        g.beginPath();
        g.ellipse(x, y + bob, 62 * s, 27 * s, 0.05 * Math.sin(p), 0, 7);
        g.fill();
        g.beginPath();
        g.ellipse(x + 30 * s, y + bob - 13, 34 * s, 24 * s, 0.2, 0, 7);
        g.fill();
        g.lineWidth = 17 * s;
        g.strokeStyle = col;
        g.beginPath();
        g.moveTo(x + 48 * s, y + bob - 14);
        g.lineTo(x + 84 * s, y + bob - 26 + 5 * Math.sin(p + 1));
        g.stroke();
        g.lineWidth = 7;
        g.strokeStyle = SOOT;
        for (const q of [-1, 1]) {
          g.beginPath();
          g.moveTo(x + 76 * s, y + bob - 32);
          g.quadraticCurveTo(x + (74 + q * 12) * s, y + bob - 58, x + (92 + q * 14) * s, y + bob - 66);
          g.stroke();
        }
        g.beginPath();
        g.moveTo(x - 60 * s, y + bob - 6);
        g.quadraticCurveTo(x - 82 * s, y + bob - 16, x - 92 * s, y + bob + 10 * Math.sin(p));
        g.stroke();
      }
    }
    return c;
  }
}
