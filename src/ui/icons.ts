import { PADS } from './pad';
/** Everything the page can say without words. Each icon is a wash that misses its line a little, in a 100 x 100 box. */
type Draw = (g: Pen2) => void;
export class Pen2 {
  constructor(
    readonly c: CanvasRenderingContext2D,
    private seed: number,
  ) {}
  private r() {
    const s = Math.sin(this.seed++ * 91.7) * 43758.5;
    return s - Math.floor(s);
  }
  wash(col: string, d: string) {
    const c = this.c;
    c.save();
    c.translate(2.5 + this.r() * 2, 2.5 + this.r() * 2);
    c.globalAlpha = 0.5;
    c.fillStyle = col;
    const p = new Path2D(d);
    c.fill(p);
    c.translate(-3, -2);
    c.globalAlpha = 0.55;
    c.fill(p);
    c.restore();
  }
  ink(d: string, w = 4.6, col = '#1b181d') {
    const c = this.c,
      p = new Path2D(d);
    c.save();
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = col;
    for (const [o, k] of [
      [0, 1],
      [1, 0.62],
      [1, 0.62],
    ] as const) {
      c.save();
      c.translate(o * (this.r() - 0.5) * 2.4, o * (this.r() - 0.5) * 2.4);
      c.lineWidth = w * k;
      c.stroke(p);
      c.restore();
    }
    c.restore();
  }
  fill(d: string, col: string) {
    this.c.fillStyle = col;
    this.c.fill(new Path2D(d));
  }
  /** an edge of bare paper round it, for what may lie on something of its own colour */ edge(d: string) {
    const c = this.c,
      p = new Path2D(d);
    c.save();
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = c.fillStyle = '#fbf6e8';
    c.lineWidth = 15;
    c.stroke(p);
    c.fill(p);
    c.restore();
  }
  dot(x: number, y: number, r: number, col = '#1b181d') {
    this.c.fillStyle = col;
    this.c.beginPath();
    this.c.arc(x, y, r, 0, 7);
    this.c.fill();
  }
  text(s: string, x: number, y: number, size: number) {
    const c = this.c;
    c.font = `italic 800 ${size}px "Bradley Hand", "Segoe Print", "Marker Felt", cursive`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#1b181d';
    c.fillText(s, x, y);
  }
}
const cap =
  (t: string, wide = 0): Draw =>
  (g) => {
    const l = 14 - wide,
      r = 86 + wide;
    g.wash('#efe4c6', `M${l} 18Q50 12 ${r} 18L${r + 2} 74Q50 82 ${l - 2} 74Z`);
    g.ink(`M${l} 18Q50 12 ${r} 18L${r + 2} 74Q50 82 ${l - 2} 74Z`, 4);
    g.ink(`M${l - 1} 76L${l + 1} 88Q50 95 ${r - 1} 88L${r + 1} 76`, 3.4);
    g.text(t, 50, 47, t.length > 2 ? 27 : 44);
  };
const EGG = 'M50 10Q80 18 80 56Q78 90 50 90Q22 90 20 56Q20 18 50 10Z';
const DRUM = 'M24 30Q50 18 76 30L70 80Q50 90 30 80Z',
  HERO =
    'M8 70Q18 66 26 58Q34 46 50 46Q56 42 58 30Q60 14 74 14Q82 14 84 22L92 26Q92 33 82 33Q74 34 72 48Q72 62 68 66L68 84L58 84L57 70L42 70L41 84L31 84L30 68Q18 74 8 70Z',
  /* knees bent, the neck no higher than his back */ LOW =
    'M2 64Q13 64 21 53Q32 39 48 43Q60 48 72 46Q78 37 89 40Q93 41 93 45L98 49Q96 56 85 55Q76 57 70 60Q67 64 62 66L76 70L77 80L64 80L62 76L52 71L41 70L32 75L36 86L23 86L18 74L24 65Q12 70 2 64Z';
export const ICONS = {
  fruit: (g) => {
    g.wash('#e07a35', 'M50 34Q82 26 82 58Q80 88 50 88Q20 88 18 58Q18 26 50 34Z');
    g.wash('#7fae55', 'M52 28Q66 8 84 18Q74 34 52 28Z');
    g.ink('M50 34Q82 26 82 58Q80 88 50 88Q20 88 18 58Q18 26 50 34ZM50 34Q48 22 54 14M52 28Q66 8 84 18Q74 34 52 28');
  },
  melon: (g) => {
    g.wash('#79aa58', 'M50 24Q90 24 90 54Q90 84 50 84Q10 84 10 54Q10 24 50 24Z');
    g.ink('M50 24Q90 24 90 54Q90 84 50 84Q10 84 10 54Q10 24 50 24Z');
    g.ink('M50 24Q36 54 50 84M32 28Q16 54 32 80M68 28Q84 54 68 80', 3);
  },
  corn: (g) => {
    g.wash('#eebf4c', 'M50 8Q70 24 66 62L34 62Q30 24 50 8Z');
    g.wash('#88ad58', 'M50 92Q18 72 22 40Q42 60 50 92Q58 60 78 40Q82 72 50 92Z');
    g.ink('M50 8Q70 24 66 58M50 8Q30 24 34 58M50 92Q18 72 22 40Q42 60 50 92Q58 60 78 40Q82 72 50 92');
    g.ink('M42 24L58 34M40 36L60 46M58 24L42 34M60 36L42 46', 2.4);
  },
  bread: (g) => {
    g.wash('#cf9b60', 'M12 66Q8 34 50 32Q92 34 88 66Q86 80 50 80Q14 80 12 66Z');
    g.ink('M12 66Q8 34 50 32Q92 34 88 66Q86 80 50 80Q14 80 12 66ZM32 40L38 54M50 36L54 52M66 40L70 54');
  },
  berries: (g) => {
    g.wash('#c2543c', 'M22 44Q50 10 78 44Z');
    g.wash('#a87b4e', 'M14 46L86 46L74 86Q50 92 26 86Z');
    g.ink('M14 46L86 46L74 86Q50 92 26 86Z');
    g.ink('M30 45Q28 32 40 32Q50 32 48 45M46 32Q50 18 60 24Q68 30 62 45M62 34Q76 30 74 45M20 60L80 60M24 73L76 73', 3);
  },
  gourd: (g) => {
    g.wash('#efb343', 'M50 32Q94 22 90 62Q86 88 50 86Q14 88 10 62Q6 22 50 32Z');
    g.ink('M50 32Q94 22 90 62Q86 88 50 86Q14 88 10 62Q6 22 50 32ZM50 32Q46 16 58 10');
    g.ink('M50 34Q34 60 50 86M50 34Q66 60 50 86', 3);
  },
  stone: (g) => {
    g.wash('#dd9a3c', EGG);
    for (const d of ['M27 29Q50 38 73 29L77 39Q50 49 23 39Z', 'M20 55Q50 66 80 55L79 67Q50 78 21 67Z', 'M30 82Q50 88 70 82L62 88Q50 91 38 88Z'])
      g.fill(d, '#5b3021');
    g.ink(EGG);
  },
  drum: (g) => {
    g.wash('#b9583f', DRUM);
    g.wash('#f6ecd8', 'M24 30Q50 18 76 30Q50 44 24 30Z');
    g.ink(DRUM);
    g.ink('M24 30Q50 44 76 30M28 44L40 82L50 42L60 82L72 44', 3);
  },
  boom: (g) => {
    g.wash('#f0c251', 'M50 6L60 32L88 18L74 44L98 54L72 62L82 90L54 74L38 96L34 68L6 72L26 52L6 30L36 34Z');
    g.ink('M50 6L60 32L88 18L74 44L98 54L72 62L82 90L54 74L38 96L34 68L6 72L26 52L6 30L36 34Z');
  },
  hat: (g) => {
    g.wash('#6b4c3c', 'M16 44Q22 14 50 14Q78 14 84 44Q50 54 16 44Z');
    g.wash('#6b4c3c', 'M32 66Q50 58 68 66L60 94L50 82L42 94Z');
    g.ink('M16 44Q22 14 50 14Q78 14 84 44L76 50L68 44L58 52L50 45L40 52L32 44L24 50ZM32 66Q50 58 68 66L60 94L52 82L42 94Z');
    g.ink('M6 28Q4 20 11 22L88 20Q96 16 95 25Q98 33 89 30L12 32Q5 36 6 28Z', 3.2);
  },
  sleep: (g) => {
    g.ink('M2 72L27 72L2 97L29 97M42 38L61 38L42 57L63 57M80 6L94 6L80 19L96 19', 5);
  },
  nosleep: (g) => {
    ICONS.sleep(g);
    g.ink('M10 12L92 92', 7, '#b8452f');
  },
  cave: (g) => {
    g.wash('#a9a294', 'M4 88Q6 48 24 36Q34 12 54 14Q80 16 86 44Q98 60 96 88Z');
    g.wash('#3a3634', 'M32 88Q30 50 52 50Q74 50 72 88Z');
    g.ink('M4 88Q6 48 24 36Q34 12 54 14Q80 16 86 44Q98 60 96 88ZM32 88Q30 50 52 50Q74 50 72 88');
    g.ink('M24 36L32 46M86 44L78 52M12 70L22 66', 3);
  },
  /* one of the stones with a red hand that mark the way to the caves */ print: (g) => {
    const p = 'M14 92Q8 40 26 18Q48 0 72 14Q92 34 88 92Z';
    g.wash('#d9d0c0', p);
    g.ink(p);
    g.ink('M36 58L25 45M42 50L37 28M51 48L51 24M60 50L66 29M66 62L77 53', 8, '#c0341c');
    for (let i = 0; i < 4; i++) g.wash('#c0341c', 'M36 54Q50 42 66 54Q70 76 52 80Q36 78 36 54Z');
  },
  sign: (g) => {
    g.wash('#d9ae6c', 'M50 6Q94 8 94 44Q92 78 50 78Q8 78 6 44Q8 8 50 6Z');
    g.ink('M50 6Q94 8 94 44Q92 78 50 78Q8 78 6 44Q8 8 50 6ZM46 78L45 98M55 78L56 98');
    g.wash(
      '#a8566f',
      'M24 58Q26 44 44 44Q54 44 57 30Q58 20 68 20Q78 22 74 28L66 30Q66 48 62 58L56 58L55 52L42 52L41 58L34 58L33 53Z',
    );
    g.ink('M24 58Q26 44 44 44Q54 44 57 30Q58 20 68 20Q78 22 74 28L66 30Q66 48 62 58', 3);
    g.ink('M20 20L80 66', 7);
  },
  bonk: (g) => {
    g.wash('#dfae48', 'M14 88Q14 56 36 50L70 54Q88 58 90 70Q80 78 60 76L56 90Z');
    g.wash('#67879c', 'M34 52Q34 22 58 22Q80 24 78 54Q56 46 34 52Z');
    g.ink('M34 52Q34 22 58 22Q80 24 78 54Q56 46 34 52ZM78 54Q92 60 90 70Q80 78 60 76M34 52Q14 58 14 88');
    g.dot(64, 62, 4.5);
    g.ink('M88 30L98 20M84 16L86 4M92 44L99 42', 4);
  },
  pal: (g) => {
    ICONS.bonk(g);
  },
  me: (g) => {
    g.wash('#b0677c', HERO);
    g.ink(HERO, 4);
    g.dot(77, 22, 2.6);
  },
  /* starting over: he and all his things struck out, and an empty sheet */ nome: (g) => {
    ICONS.me!(g);
    g.ink('M8 12L92 92M92 12L8 92', 8, '#c0402c');
  },
  sheet: (g) => {
    const p = 'M18 8Q44 5 66 8L84 26Q86 60 83 92Q50 95 17 92Q15 50 18 8Z';
    g.wash('#ffffff', p);
    g.ink(p + 'M66 8Q64 20 68 27Q76 28 84 26', 4.4);
  },
  heart: (g) => {
    g.wash('#d4573a', 'M50 88Q8 58 14 32Q30 8 50 34Q70 8 86 32Q92 58 50 88Z');
    g.ink('M50 88Q8 58 14 32Q30 8 50 34Q70 8 86 32Q92 58 50 88Z');
  },
  post: (g) => {
    /* the totem: broken off at the top, a face, and the loop round its foot */ const p =
      'M34 24L40 5L46 19L52 12L57 21L65 16L66 92L34 92Z';
    g.wash('#a97b4f', p);
    g.wash('#c8553a', 'M34 24L66 24L66 31L34 31ZM34 60L66 60L66 67L34 67Z');
    g.ink(p);
    g.dot(43, 41, 4);
    g.dot(57, 41, 4);
    g.ink('M36 33L47 38M64 33L53 38M41 53Q50 48 59 53', 3.6);
    g.ink('M30 76Q50 86 70 76M30 82Q50 92 70 82M70 79Q86 80 96 90', 4.4, '#7b5a2c');
  },
  nest: (g) => {
    g.wash('#c8ac5d', 'M6 58Q50 40 94 58Q90 88 50 88Q10 88 6 58Z');
    g.ink('M6 58Q50 40 94 58Q90 88 50 88Q10 88 6 58ZM6 58Q50 76 94 58');
    g.ink('M18 74L40 84M36 70L62 86M58 72L82 78M4 50L20 60M80 58L97 48', 3);
  },
  slot: (g) => {
    g.c.setLineDash([9, 8]);
    g.ink('M50 14Q86 14 86 50Q86 86 50 86Q14 86 14 50Q14 14 50 14Z', 3);
    g.c.setLineDash([]);
  },
  croc: (g) => {
    const p = 'M2 76Q2 44 24 40Q34 26 48 34L54 46Q70 48 80 44Q96 42 97 56Q98 64 90 65L40 68Q38 86 20 86Q4 86 2 76Z';
    g.wash('#5f7a48', p);
    g.wash('#ead9a4', 'M36 67L91 65Q88 82 62 84Q40 84 34 76Z');
    g.ink(p);
    g.ink('M91 65Q88 82 62 84Q40 84 32 78M34 60Q36 68 46 67');
    g.wash('#ffffff', 'M50 66L54 77L58 66ZM68 65L72 78L77 65ZM84 65L86 74L89 64Z');
    g.ink('M50 66L54 77L58 66M68 65L72 78L77 65M84 65L86 74L89 64', 3);
    g.ink('M28 40Q38 28 52 40', 7);
    g.dot(43, 47, 4.5);
    g.dot(88, 51, 3);
    g.ink('M4 56L6 42L14 48M14 45L18 32L26 39', 3.6);
  },
  pup: (g) => {
    const p = 'M4 90Q0 62 20 56Q20 32 42 33Q54 34 58 50L76 52Q82 46 90 52Q96 62 84 67L56 70Q48 84 28 80Q12 78 4 90Z';
    g.wash('#8fb45e', p);
    g.ink(p);
    g.ink('M34 42Q42 34 53 44', 6);
    g.dot(45, 50, 4.5);
    g.dot(86, 56, 2.6);
    g.ink('M58 64Q70 68 84 64M66 65L68 73L72 66M30 80L28 90M46 79L47 90M12 62L14 52L20 56', 3.4);
  },
  trap: (g) => {
    g.wash('#c39a5d', 'M14 88Q8 52 40 24L60 24Q92 52 86 88Z');
    g.ink('M14 88Q8 52 40 24L60 24Q92 52 86 88ZM38 24Q50 12 62 24M12 64Q50 74 88 64M22 42Q50 50 78 42');
    g.ink('M42 26Q24 56 32 88M58 26Q76 56 68 88M50 26L50 88', 3);
  },
  /* his head with ear defenders on */ wool: (g) => {
    const head = 'M26 96Q30 66 20 52Q14 18 46 16Q66 16 70 34Q96 36 94 52Q92 62 66 60Q50 64 50 96',
      band = 'M36 34Q34 18 44 9',
      cup = 'M35 26Q50 25 50 43Q50 61 35 61Q20 61 20 43Q20 25 35 26Z';
    g.wash('#b5677f', head + 'Z');
    g.ink(head + 'M56 34L70 38');
    g.dot(64, 42, 4);
    g.ink(band, 9);
    g.wash('#ffffff', cup);
    g.wash('#7d8a4e', cup);
    g.wash('#7d8a4e', cup);
    g.ink(cup, 5);
    g.ink('M35 36Q42 36 42 44Q42 52 35 52', 3);
  },
  fish: (g) => {
    g.wash('#7f9fae', 'M6 50Q30 18 66 44L92 24L88 50L92 76L66 56Q30 82 6 50Z');
    g.ink('M6 50Q30 18 66 44L92 24L88 50L92 76L66 56Q30 82 6 50ZM34 36Q42 50 34 64');
    g.dot(22, 46, 4.5);
  },
  nofish: (g) => {
    ICONS.fish!(g);
    g.ink('M14 14L86 88', 8, '#c0402c');
  },
  frog: (g) => {
    g.wash('#b0b44a', 'M12 74Q14 44 32 38Q30 22 42 22Q50 24 50 34Q52 22 62 22Q74 24 70 38Q88 46 88 74Q50 86 12 74Z');
    g.ink('M12 74Q14 44 32 38Q30 22 42 22Q50 24 50 34Q52 22 62 22Q74 24 70 38Q88 46 88 74Q50 86 12 74ZM28 56Q50 70 74 56');
    g.dot(42, 31, 4);
    g.dot(61, 31, 4);
    g.ink('M4 40Q-2 50 4 60M96 40Q102 50 96 60', 3.4);
  },
  left: (g) => g.ink('M88 50L14 50M36 28L12 50L36 72', 7),
  /* what he throws on a wall */ shadow: (g) => {
    const d =
      'M8 74Q22 74 30 58Q42 46 56 48Q64 44 62 26Q62 10 76 10Q92 12 92 22Q90 30 76 28Q76 50 72 60L72 86L62 86L62 72L44 74L42 88L32 88L32 74Q20 82 8 74Z';
    g.wash('#e8c48a', 'M4 4L96 6L95 96L5 94Z');
    g.c.fillStyle = '#2b2630';
    g.c.fill(new Path2D(d));
    g.ink('M4 4L96 6L95 96L5 94Z', 3.4);
  },
  glowcap: (g) => {
    g.wash('#6fd6bd', 'M10 50Q16 14 50 12Q84 14 90 50Q50 62 10 50Z');
    g.wash('#fbf6e6', 'M40 54L60 54L62 88L38 88Z');
    g.ink('M10 50Q16 14 50 12Q86 14 90 50Q50 62 10 50ZM40 56L38 88L62 88L60 56');
    for (const [x, y, r] of [
      [34, 32, 5],
      [54, 26, 6],
      [70, 40, 4],
    ] as const)
      g.dot(x, y, r, '#fbf6e6');
    g.ink('M8 26L2 20M50 6L50 0M92 26L98 20', 3.4, '#3f9c88');
  },
  cat: (g) => {
    const d = 'M18 46L14 10L36 24Q50 18 64 24L86 10L82 46Q86 74 50 76Q14 74 18 46Z';
    g.wash('#e0a04e', d);
    g.ink(d);
    g.ink('M50 26L50 36M40 27L42 35M60 27L58 35', 3.4, '#8a5530');
    g.dot(36, 46, 6);
    g.dot(64, 46, 6);
    g.wash('#ffffff', 'M38 66L46 66L43 94ZM54 66L62 66L57 94Z');
    g.ink('M38 66L43 94L46 66M54 66L57 94L62 66M44 58Q50 64 56 58', 3.4);
  },
  anky: (g) => {
    const d = 'M22 76Q14 26 54 22Q92 24 94 66L94 80Z';
    g.wash('#b7ad92', d + 'M4 64Q8 50 24 54L30 78L8 78Z');
    g.ink(d);
    g.ink('M24 56Q8 48 4 64Q2 78 14 78L26 78M30 78L30 92L46 92L46 79M70 80L70 92L86 92L86 79');
    for (const [x, y] of [
      [36, 32],
      [54, 24],
      [72, 28],
      [44, 52],
      [64, 48],
      [82, 56],
    ] as const) {
      g.wash('#8b9a9b', `M${x - 8} ${y + 4}L${x + 2} ${y - 14}L${x + 8} ${y + 4}Z`);
      g.ink(`M${x - 8} ${y + 4}L${x + 2} ${y - 14}L${x + 8} ${y + 4}Z`, 3);
    }
    g.dot(14, 65, 3.6);
    g.ink('M7 58L20 60', 4);
  },
  brush: (g) => {
    g.wash('#a2452c', 'M12 88Q10 64 32 58L44 70Q38 90 12 88Z');
    g.wash('#c39a5d', 'M34 58L82 10L92 20L44 68Z');
    g.ink('M12 88Q10 64 32 58L44 70Q38 90 12 88ZM34 58L82 10Q92 8 92 20L44 68');
  },
  geyser: (g) => {
    const d = 'M40 84Q46 50 32 40Q14 38 22 22Q30 8 46 16Q58 4 70 16Q88 20 80 36Q72 44 62 42Q56 54 60 84Z';
    g.wash('#8fc3cf', d);
    g.ink(d);
    g.ink('M12 88Q30 76 50 88Q70 76 88 88M48 74L46 50M54 70L54 44', 3.6);
  },
  falls: (g) => {
    g.wash('#b9b3a6', 'M8 16L40 12L40 60L24 88L8 88ZM92 16L62 12L62 60L78 88L92 88Z');
    g.wash('#8fc3cf', 'M38 12L64 12L64 62Q78 74 76 90L24 90Q24 74 38 62Z');
    g.ink('M8 16L40 12L38 62Q24 74 22 90M92 16L62 12L64 62Q78 74 78 90');
    g.ink('M47 18L47 52M56 26L56 60M44 66Q50 60 58 66M12 92Q26 82 38 92Q50 82 62 92Q76 82 90 92', 3.6);
  },
  volcano: (g) => {
    g.wash('#8f8a8c', 'M4 88L36 38L62 38L96 88Z');
    g.wash('#e0622c', 'M40 38L60 38L56 56L62 78L50 72L46 54Z');
    g.ink('M4 88L36 38L62 38L96 88M36 38Q50 46 62 38M42 42L46 56L50 72L62 78L56 56L58 42');
    g.ink('M46 30Q36 22 46 14Q44 4 58 8Q72 4 68 18Q74 28 58 28', 3.6);
  },
  flame: (g) => {
    g.wash('#e0622c', 'M50 6Q74 34 74 58Q74 80 50 80Q26 80 26 58Q26 42 38 34Q42 24 50 6Z');
    g.wash('#f3c24f', 'M50 44Q62 58 60 68Q56 78 48 76Q38 72 42 60Z');
    g.ink('M50 6Q74 34 74 58Q74 80 50 80Q26 80 26 58Q26 42 38 34Q42 24 50 6ZM18 90L82 84M18 84L82 90');
  },
  heron: (g) => {
    g.wash('#8fb0bd', 'M8 60Q28 40 50 52Q58 48 54 34Q50 18 64 16Q74 16 74 24L96 32L72 32Q68 40 70 52Q66 70 40 70Z');
    g.ink(
      'M8 60Q28 40 50 52Q58 48 54 34Q50 18 64 16Q74 16 74 24L96 32L72 32Q68 40 70 52Q66 70 40 70ZM44 70L44 94M54 68L56 94M58 18Q46 14 38 22',
    );
    g.dot(66, 23, 3);
  },
  /* what the fisherman takes him for: a post in the water with a heron on it */ perched: (g) => {
    const bird = 'M20 40Q34 26 50 34Q57 31 55 20Q53 6 65 5Q74 5 74 12L94 18L73 20Q69 26 70 34Q66 48 46 48Z',
      post = 'M42 60Q50 55 60 60L61 90L41 90Z';
    g.wash('#a97b4f', post);
    g.wash('#8fb0bd', bird);
    g.ink(post + 'M46 48L47 58M55 47L55 57M49 68L50 80');
    g.ink(bird, 4);
    g.dot(65, 12, 2.8);
    g.ink('M14 90Q26 83 38 90M64 90Q76 83 88 90', 3.6, '#5f8b98');
  },
  net: (g) => {
    g.wash('#d8bd7a', 'M10 64Q14 14 50 12Q86 14 90 64Q50 84 10 64Z');
    g.ink('M10 64Q14 14 50 12Q86 14 90 64Q50 84 10 64Z');
    g.ink('M50 12Q26 34 30 72M50 12Q74 34 70 72M16 40Q50 56 84 40M26 24Q50 34 74 24', 3);
    for (const x of [12, 30, 50, 70, 88]) g.dot(x, 68 + 6 * Math.sin(x / 32), 5);
  },
  bubble: (g) => {
    g.wash('#bfe0e2', 'M50 12Q88 14 88 50Q86 88 50 88Q12 86 12 50Q14 12 50 12Z');
    g.ink('M50 12Q88 14 88 50Q86 88 50 88Q12 86 12 50Q14 12 50 12Z', 5);
    g.ink('M28 42Q32 28 46 26', 4);
  },
  note: (g) => {
    g.ink('M38 78L38 20L80 12L80 68M38 32L80 24', 6);
    g.dot(28, 80, 12);
    g.dot(70, 70, 12);
  },
  tick: (g) => {
    g.ink('M18 54L42 80L86 18', 9, '#4f8a4c');
  },
  arrow: (g) => {
    g.ink('M10 52Q46 46 84 50M62 28L87 50L64 74', 6);
  },
  plus: (g) => {
    g.ink('M50 22L50 78M22 50L78 50', 6);
  },
  /* his head, and round it goes */ turn: (g) => {
    g.wash('#b5677f', 'M30 60Q30 40 52 40Q74 40 74 58Q72 74 50 74Q30 74 30 60Z');
    g.ink('M30 60Q30 40 52 40Q74 40 74 58Q72 74 50 74Q30 74 30 60Z');
    g.dot(42, 54, 4);
    g.dot(62, 54, 4);
    g.ink('M12 58Q8 18 50 14Q92 18 88 56M74 46L89 60L98 42', 7);
  },
  up: (g) => {
    g.ink('M50 88Q46 50 50 14M26 40L50 12L74 40', 6);
  },
  down: (g) => {
    g.ink('M50 12Q54 50 50 86M26 60L50 88L74 60', 6);
  },
  ask: (g) => {
    g.ink('M30 32Q32 10 54 12Q76 16 70 36Q66 48 52 54L51 66', 9);
    g.dot(51, 84, 6.5);
  },
  bang: (g) => {
    g.wash('#d9482b', 'M40 8L64 8L56 64L46 64Z');
    g.ink('M40 8L64 8L56 64L46 64Z', 5);
    g.wash('#d9482b', 'M50 74Q60 74 60 84Q60 93 50 93Q41 93 41 84Q41 74 50 74Z');
    g.ink('M50 74Q60 74 60 84Q60 93 50 93Q41 93 41 84Q41 74 50 74Z', 4);
  },
  /* he as he stands, and as he sneaks: the key C turns one into the other (user, 2026-12-30) */ upright: (g) => {
    g.edge(HERO);
    g.wash('#b0677c', HERO);
    g.ink(HERO, 4);
  },
  sneak: (g) => {
    g.edge(LOW);
    g.wash('#b0677c', LOW);
    g.ink(LOW, 4);
    g.dot(86, 46, 2.6);
    g.ink('M18 94L40 94M60 89L80 89', 3);
  },
  eyeOpen: (g) => {
    g.wash('#f3e9cf', 'M6 52Q50 8 94 52Q50 92 6 52Z');
    g.ink('M6 52Q50 8 94 52Q50 92 6 52Z');
    g.dot(50, 51, 15);
    g.dot(55, 46, 4, '#fff');
  },
  eyeShut: (g) => {
    g.ink('M8 46Q50 84 92 46M22 62L14 74M42 72L38 87M62 72L66 86M80 61L89 72');
  },
  eyeHalf: (g) => {
    g.wash('#f3e9cf', 'M6 52L94 50Q50 92 6 52Z');
    g.ink('M6 52Q50 44 94 50Q50 92 6 52Z');
    g.dot(50, 60, 11);
  },
  hand: (g) => {
    g.wash('#efd2b2', 'M38 92L22 62Q18 54 28 54L38 62L38 18Q44 8 50 18L52 46L66 48Q82 50 82 62L76 92Z');
    g.ink('M38 92L22 62Q18 54 28 54L38 62L38 18Q44 8 50 18L52 46L66 48Q82 50 82 62L76 92');
  },
  mouse: (g) => {
    g.wash('#efe4c6', 'M50 12Q78 12 78 44L78 64Q76 92 50 92Q24 92 22 64L22 44Q22 12 50 12Z');
    g.ink('M50 12Q78 12 78 44L78 64Q76 92 50 92Q24 92 22 64L22 44Q22 12 50 12ZM22 44Q50 50 78 44M50 12L50 46');
  },
  chew: (g) => {
    g.wash('#b0677c', 'M10 34Q50 14 86 40Q94 52 80 58L30 58Z');
    g.ink('M10 34Q50 14 86 40Q94 52 80 58L26 56M26 66Q52 86 78 68');
    g.ink('M88 74L97 82M84 84L88 95', 3.4);
  },
  sweat: (g) => {
    g.wash('#86b4c4', 'M50 10Q78 52 70 72Q50 96 30 72Q22 52 50 10Z');
    g.ink('M50 10Q78 52 70 72Q50 96 30 72Q22 52 50 10Z');
  },
  star: (g) => {
    g.wash('#f0c251', 'M50 8L61 38L94 40L68 60L78 92L50 72L22 92L32 60L6 40L39 38Z');
    g.ink('M50 8L61 38L94 40L68 60L78 92L50 72L22 92L32 60L6 40L39 38Z', 4);
  },
  moon: (g) => {
    g.wash('#8ba6bd', 'M62 10Q30 14 30 50Q32 86 68 88Q14 100 12 50Q14 4 62 10Z');
    g.ink('M62 10Q30 14 30 50Q32 86 68 88Q14 100 12 50Q14 4 62 10Z');
  },
  dots: (g) => {
    g.dot(24, 54, 7);
    g.dot(50, 54, 7);
    g.dot(76, 54, 7);
  },
  gallop: (g) => {
    const p =
      'M22 46Q10 42 8 30Q18 40 34 36Q50 30 62 38Q70 32 74 18Q78 8 90 11Q99 15 95 24L85 26Q82 46 70 56L90 64L85 74L60 64L42 64L30 82L19 77L30 58Q24 54 22 46Z';
    g.wash('#b0677c', p);
    g.ink(p, 4);
    g.dot(86, 17, 2.6);
    g.ink('M1 52L15 52M4 64L18 64M0 90L16 90M50 82L66 82M74 88L92 88', 3.6);
  },
  camera: (g) => {
    g.wash('#c9b48a', 'M22 22Q44 18 64 22L64 56Q42 60 22 56Z');
    g.ink('M22 22Q44 18 64 22L64 56Q42 60 22 56ZM64 34L82 24L82 54L64 44');
    g.dot(42, 39, 7);
    g.ink('M12 72Q50 98 88 72M12 72L14 86M12 72L25 74M88 72L86 86M88 72L75 74', 4.4);
  },
  clock: (g) => {
    g.wash('#f0e2bd', 'M50 8Q92 10 92 50Q90 92 50 92Q8 90 8 50Q10 10 50 8Z');
    g.ink('M50 8Q92 10 92 50Q90 92 50 92Q8 90 8 50Q10 10 50 8ZM50 15L50 22M50 78L50 85M15 50L22 50M78 50L85 50');
    g.ink('M50 28L50 51L68 62', 6);
    g.dot(50, 51, 4.5);
  },
  dial: (g) => {
    g.wash('#f0e2bd', 'M50 8Q92 10 92 50Q90 92 50 92Q8 90 8 50Q10 10 50 8Z');
    g.ink('M50 8Q92 10 92 50Q90 92 50 92Q8 90 8 50Q10 10 50 8ZM50 15L50 22M50 78L50 85M15 50L22 50M78 50L85 50');
  },
  awake: (g) => {
    g.wash('#fff8e6', 'M50 10Q92 12 92 50Q90 90 50 90Q8 90 8 50Q10 10 50 10Z');
    g.ink('M50 10Q92 12 92 50Q90 90 50 90Q8 90 8 50Q10 10 50 10Z', 5.5);
    g.dot(50, 50, 11);
    g.dot(54, 46, 3, '#fff');
    g.ink('M13 44L26 48L31 44M14 62L27 58M87 42L74 46L69 42M86 62L74 58M36 82L40 72M64 82L61 73', 2.6, '#c0402c');
  },
  man: (g) => {
    g.wash('#efc6a0', 'M26 42Q24 88 50 90Q76 88 74 42Z');
    g.wash('#6b4a38', 'M20 48Q14 10 50 10Q86 10 80 48L68 34L56 42L46 32L34 42Z');
    g.ink('M20 48Q14 10 50 10Q86 10 80 48L68 34L56 42L46 32L34 42ZM25 48Q22 90 50 91Q78 90 75 48');
    g.dot(40, 54, 4);
    g.dot(61, 54, 4);
    g.ink('M50 55Q60 66 49 67M37 76Q50 86 63 75', 4);
  },
  /** his own feet, wherever they go */ roam: (g) => {
    for (const [x, y, r] of [
      [18, 82, 9],
      [40, 66, 9],
      [32, 38, 9],
      [58, 26, 9],
      [82, 36, 9],
    ] as const) {
      const p = `M${x - r} ${y}Q${x - r} ${y - r} ${x} ${y - r}Q${x + r} ${y - r} ${x + r} ${y}Q${x + r} ${y + r * 0.9} ${x} ${y + r * 0.9}Q${x - r} ${y + r * 0.9} ${x - r} ${y}Z`;
      g.wash('#c98e9b', p);
      g.ink(p, 3.4);
    }
  },
  /** a post that points */ guide: (g) => {
    g.wash('#b98d5c', 'M44 12L54 12L54 94L44 94Z');
    g.wash('#ecd9a6', 'M20 20L76 20L92 34L76 48L20 48Z');
    g.ink('M20 20L76 20L92 34L76 48L20 48ZM44 48L44 94M54 48L54 94M46 20L46 11L53 11L53 20M32 34L68 34M58 26L68 34L58 42', 4);
  },
  keyE: cap('E'),
  keyF: cap('F'),
  keyC: cap('C'),
  keyW: cap('W'),
  keyA: cap('A'),
  keyS: cap('S'),
  keyD: cap('D'),
  keyShift: cap('shift', 8),
  keySpace: cap('space', 8),
  keyEsc: cap('esc'),
  keyN: cap('N'),
  keyR: cap('R'),
  keyV: cap('V'),
  keyQ: cap('Q'),
  keyT: cap('T'),
  ...PADS,
} satisfies Record<string, Draw> as Record<string, Draw>;
export type Icon =
  | 'padMouth'
  | 'padCross'
  | 'padRun'
  | 'padSneak'
  | 'padL3'
  | 'padWalk'
  | 'padNeck'
  | 'padCamL'
  | 'padCamR'
  | 'padMenu'
  | 'croc'
  | 'pup'
  | 'trap'
  | 'wool'
  | 'fish'
  | 'nofish'
  | 'frog'
  | 'heron'
  | 'perched'
  | 'shadow'
  | 'left'
  | 'glowcap'
  | 'cat'
  | 'anky'
  | 'brush'
  | 'geyser'
  | 'falls'
  | 'volcano'
  | 'flame'
  | 'net'
  | 'bubble'
  | 'note'
  | 'gallop'
  | 'camera'
  | 'keyQ'
  | 'keyT'
  | 'man'
  | 'clock'
  | 'dial'
  | 'awake'
  | 'fruit'
  | 'melon'
  | 'corn'
  | 'bread'
  | 'berries'
  | 'gourd'
  | 'stone'
  | 'drum'
  | 'boom'
  | 'hat'
  | 'sleep'
  | 'nosleep'
  | 'cave'
  | 'print'
  | 'turn'
  | 'sign'
  | 'bonk'
  | 'pal'
  | 'me'
  | 'nome'
  | 'sheet'
  | 'heart'
  | 'post'
  | 'nest'
  | 'slot'
  | 'tick'
  | 'arrow'
  | 'plus'
  | 'up'
  | 'down'
  | 'ask'
  | 'bang'
  | 'upright'
  | 'sneak'
  | 'eyeOpen'
  | 'eyeShut'
  | 'eyeHalf'
  | 'hand'
  | 'mouse'
  | 'chew'
  | 'sweat'
  | 'star'
  | 'moon'
  | 'dots'
  | 'roam'
  | 'guide'
  | 'keyE'
  | 'keyC'
  | 'keyW'
  | 'keyA'
  | 'keyS'
  | 'keyD'
  | 'keyShift'
  | 'keySpace'
  | 'keyEsc'
  | 'keyN'
  | 'keyR'
  | 'keyF'
  | 'keyV';

/** the cap of the key for the mouth (MOUTH_CODE in core/input.ts) */
export const MOUTH_KEY: Icon = 'keyF';
/** what stands on a gamepad for the keys and the mouse */
export const ON_PAD: Partial<Record<Icon, Icon[]>> = { keyF: ['padMouth'], keyC: ['padSneak', 'padL3'], keyShift: ['padRun'], mouse: ['padNeck'], hand: ['padNeck'] };
