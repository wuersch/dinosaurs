import { ICONS, Pen2 } from './icons';
import { key, keyWide, ring, spread, swipe, under, write } from './hand';
import type { KeyGroup } from './controls';
import type { Nav } from '../core/input';
import { clamp } from '../core/rng';
export interface Entry {
  id: string;
  text: string;
}
/** One setting: a word, and what it can be. */
export interface Choice extends Entry {
  options: string[];
  /** which of them holds now */ at: number;
}
export interface Credits {
  lines: { what: string; who: string[] }[];
  last: string;
  /** across the foot of the page, under the line he stands on: many names, and where all is written about them */ thanks: { head: string; names: string[]; more: { id: string; text: string; href: string } };
}
/** What stands on the paper: a line on top that cannot be chosen, what the page is about, the entries, and the secrets below. */
export interface Sheet {
  head?: string;
  /** the page Controls: to look at */ keys?: KeyGroup[];
  /** the page Settings: groups under a word each. One more setting is one more line here */ groups?: { head: string; choices: Choice[] }[];
  /** the page Credits: over the whole window, he stands in the left half */ credits?: Credits;
  entries: Entry[];
  stars?: { found: number; of: number };
}
/** An icon as the page Controls has it: in ink alone like the keys there, and in the same hand. */
class Written extends Pen2 {
  override wash() {}
  override text(s: string, x: number, y: number, size: number) {
    const k = size * 0.86;
    write(this.c, s, x - spread(s, k) / 2, y + k / 2, k, k * 0.13, INK);
  }
}
/** how much room a button of a gamepad takes on that page */ const PART = 1.75;
/** the widest line there is in the menu, for the width of the paper */ const WIDEST = 'Start all over?';
/** he on the page Credits, metres: from the ground to the top of his head, and from tail to nose with some room */ export const HIM = { tall: 3.94, long: 5.4 };
const OCHRE = '#e8b04a',
  INK = '#1b181d',
  /** what stands back: not grey, thinner ink */ FAINT = '#2b262b';
/** in capitals: from one line of the page Controls to the next, over a group's word, and how far its text stands from the keys */ const LINE = 1.66,
  OVER = 0.62,
  /** where the choices of a setting begin */ CHOICES = 7.4;
/** How many capitals high a page is with everything on it. A page that does not fit is written smaller. */
const tall = (s: Sheet) =>
  5.2 +
  (s.keys?.reduce((n, g) => n + LINE + OVER + g.rows.length * LINE, 0) ?? 0) +
  (s.groups?.reduce((n, g) => n + 2.5 + g.choices.length * 1.9 + 0.2, 0) ?? 0);
const keysWide = (g: KeyGroup[]) => Math.max(...g.flatMap((q) => q.rows.map((r) => (r.hand ? spread(r.hand, 1) : r.pad ? r.pad.length * PART : r.keys.reduce((w, k) => w + keyWide(k, 1) + 0.12, 0)))));
/** and how many wide */
const wide = (s: Sheet) =>
  s.keys
    ? Math.max(
        keysWide(s.keys) + 0.9 + Math.max(...s.keys.flatMap((g) => g.rows.map((r) => spread(r.does, 1)))),
        ...s.keys.map((g) => spread(g.head, 1.06) + 0.75 + spread(g.or ?? '', 0.84)),
      ) + 2.4
    : Math.max(...(s.groups ?? []).flatMap((g) => g.choices.map((c) => CHOICES + c.options.reduce((w, o) => w + spread(o, 1) + 1.5, 0)))) + 1.5;
interface Item {
  id: string;
  el: HTMLElement;
  /** what gets the keyboard's focus */ focus: () => HTMLElement;
  pick(): void;
  /** left or right */ turn?(d: number): void;
}
/**
 * The words in the margin, the only ones in the game. They are real buttons, so that mouse, finger, keyboard and screen readers all find them; what is seen is written by hand.
 * It knows no rules: it shows what it is given and says what was chosen.
 */
export class Menu {
  readonly el = document.createElement('nav');
  open = false;
  private sel = 0;
  private sheet: Sheet = { entries: [] };
  private items: Item[] = [];
  /** keys that went down while the menu had them: until they are let go the game does not see them */ private mine = new Set<string>();
  onPick?: (id: string) => void;
  onSelect?: (id: string) => void;
  /** a setting is to be this one of its options */ onChoose?: (id: string, at: number) => void;
  onBack?: () => void;
  constructor() {
    this.el.setAttribute('aria-label', 'Menu');
    this.el.style.cssText =
      'position:fixed;z-index:2;display:flex;flex-direction:column;align-items:flex-start;opacity:0;visibility:hidden;transition:opacity .35s,visibility .35s;user-select:none;-webkit-user-select:none';
    const css = document.createElement('style');
    css.textContent = `nav button,nav a{all:unset;display:block;position:relative;cursor:pointer;-webkit-tap-highlight-color:transparent}nav canvas{display:block;position:relative;pointer-events:none}nav canvas.wash{position:absolute;left:0;top:0;clip-path:inset(0 100% 0 0)}nav [aria-current=true]>canvas.wash{clip-path:inset(0);transition:clip-path .16s ease-out}nav .row{position:relative;cursor:pointer}nav .row button{position:absolute;top:0}`;
    document.head.append(css);
    document.body.append(this.el);
    addEventListener('resize', () => this.open && this.draw());
    /* before the game's own keys, and in front of them */ addEventListener('keydown', (e) => this.key(e), { capture: true });
    addEventListener('keyup', (e) => this.mine.delete(e.code), { capture: true });
    addEventListener('blur', () => this.mine.clear());
  }
  /** How the paper is divided at this size of the window: the share of its width that belongs to the words, and how high a capital is, css px. */
  get plan() {
    const s = this.sheet;
    if (s.credits) return { share: 0.5, size: this.creditPlan(s.credits).size };
    if (s.keys || s.groups) {
      const need = wide(s),
        size = Math.min(innerHeight * (s.keys ? 0.036 : 0.042), (innerHeight * 0.95) / tall(s), (innerWidth * 0.5) / need);
      return { share: clamp((size * need) / innerWidth, 0.3, 0.5), size };
    }
    const need = spread(WIDEST, 1) + 1.9,
      share = clamp((innerHeight * 0.0575 * need) / innerWidth, 0.3, 0.46);
    return { share, size: Math.min(innerHeight * 0.0575, (innerWidth * 0.46) / need) };
  }
  /** where the words stand, in parts of the window: middle and half size, and how high a capital is */ readonly box = { x: 0, y: 0, w: 0, h: 0, cap: 0 };
  show(s: Sheet, sel: number | string = 0) {
    this.sheet = s;
    this.open = true;
    this.draw();
    this.sel = typeof sel === 'number' ? sel : Math.max(0, this.items.findIndex((i) => i.id === sel));
    this.mark();
    this.el.style.visibility = 'visible';
    this.el.style.opacity = '1';
  }
  hide() {
    this.open = false;
    this.el.style.opacity = '0';
    this.el.style.visibility = 'hidden';
  }
  get selected() {
    return this.items[this.sel]?.id;
  }
  private canvas(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void, cls = '') {
    const c = document.createElement('canvas'),
      d = Math.min(devicePixelRatio, 3);
    c.width = Math.ceil(w * d);
    c.height = Math.ceil(h * d);
    c.style.cssText = `width:${w}px;height:${h}px`;
    c.className = cls;
    const g = c.getContext('2d')!;
    g.scale(d, d);
    paint(g);
    return c;
  }
  /** a picture of words, with the words for whoever has them read out */
  private said(tag: string, text: string, css: string, c: HTMLCanvasElement) {
    const p = document.createElement(tag);
    p.style.cssText = 'margin:0;' + css;
    p.setAttribute('role', 'img');
    p.setAttribute('aria-label', text);
    p.append(c);
    return p;
  }
  private title(text: string, size: number, below: number, pad = size * 0.4) {
    const row = size * 1.72,
      h = this.said(
        'p',
        text,
        `margin:0 0 ${below}px`,
        this.canvas(spread(text, size) + pad * 2, row, (c) => write(c, text, pad, row * 0.66, size, size * 0.095, INK)),
      );
    h.setAttribute('role', 'heading');
    h.setAttribute('aria-level', '1');
    return h;
  }
  /** only a mouse that moves: not one that lies there while the words come to it */ private hover(el: HTMLElement, i: number) {
    el.addEventListener('pointermove', (p) => p.pointerType === 'mouse' && (p.movementX || p.movementY) && this.select(i));
  }
  /** href: a line that leads out of the game, to a page of its own. A pen has gone under it */ private entry(e: Entry, size: number, k = 0, href = '') {
    const i = this.items.length,
      b = document.createElement(href ? 'a' : 'button'),
      row = size * 1.72,
      base = row * 0.66,
      pad = size * 0.4,
      w = spread(e.text, size),
      /* nobody writes in a straight column */ in_ = [0, 0.14, -0.06, 0.1, 0.02][k % 5]! * size,
      W = w + pad * 2.4;
    if (b instanceof HTMLAnchorElement) Object.assign(b, { href, target: '_blank', rel: 'noopener' });
    else b.type = 'button';
    b.tabIndex = -1;
    b.setAttribute('aria-label', e.text);
    b.style.marginLeft = `${in_ + 0.06 * size}px`;
    b.append(
      this.canvas(W, row, (c) => swipe(c, pad * 0.2, base - size * 0.87, w + pad * 1.7, size * 1.06, OCHRE, 4 + k), 'wash'),
      this.canvas(W, row, (c) => {
        write(c, e.text, pad, base, size, size * 0.105, INK);
        if (href) under(c, pad - size * 0.1, base + size * 0.36, w + size * 0.2, size * 0.07, 7, OCHRE);
      }),
    );
    this.hover(b, i);
    const pick = () => this.onPick?.(e.id);
    b.onclick = () => {
      this.select(i);
      if (this.open) pick();
    };
    /* a link is followed by the browser itself, so the keys press it like a finger */ this.items.push({ id: e.id, el: b, focus: () => b, pick: href ? () => b.click() : pick });
    return b;
  }
  /** One setting: its word, and beside it what it can be. A pen has gone round what holds now. */
  private choice(q: Choice, size: number) {
    const i = this.items.length,
      el = document.createElement('div'),
      row = size * 1.9,
      base = row * 0.66,
      pad = size * 0.4,
      w = spread(q.text, size);
    let x = CHOICES * size;
    el.className = 'row';
    el.setAttribute('role', 'radiogroup');
    el.setAttribute('aria-label', q.text);
    el.append(
      this.canvas(w + pad * 2.4, row, (c) => swipe(c, pad * 0.2, base - size * 0.87, w + pad * 1.7, size * 1.06, OCHRE, 5 + i), 'wash'),
      this.canvas(w + pad * 2.4, row, (c) => write(c, q.text, pad, base, size, size * 0.1, INK)),
    );
    const all = q.options.map((o, n) => {
      const b = document.createElement('button'),
        ow = spread(o, size),
        W = ow + size * 1.5,
        on = n === q.at;
      b.type = 'button';
      b.tabIndex = -1;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(on));
      b.setAttribute('aria-label', o);
      b.style.left = `${x}px`;
      x += W;
      b.append(
        this.canvas(W, row, (c) => {
          write(c, o, size * 0.62, base, size, size * (on ? 0.11 : 0.09), on ? INK : FAINT);
          if (on) ring(c, size * 0.16, base - size * 1.12, ow + size * 0.92, size * 1.42, size * 0.075, 3 + o.length);
        }),
      );
      b.onclick = (e) => {
        e.stopPropagation();
        this.select(i);
        this.choose(q, n);
      };
      return b;
    });
    el.style.cssText = `width:${x}px;height:${row}px`;
    el.append(...all);
    el.onclick = () => {
      this.select(i);
      this.pick();
    };
    this.hover(el, i);
    this.items.push({
      id: q.id,
      el,
      focus: () => all[q.at]!,
      pick: () => this.choose(q, (q.at + 1) % all.length),
      turn: (d) => this.choose(q, clamp(q.at + d, 0, all.length - 1)),
    });
    return el;
  }
  private choose(q: Choice, n: number) {
    if (n !== q.at) this.onChoose?.(q.id, n);
  }
  /** The word over a group, with a line of the pen under it: ochre is for what is chosen, and for nothing else. */
  private group(head: string, or: string | undefined, size: number) {
    const s = size * 1.06,
      w = spread(head, s),
      pad = size * 0.4,
      row = size * LINE,
      base = row * 0.64;
    return this.said(
      'p',
      head + (or ? `, ${or}` : ''),
      `margin-top:${OVER * size}px`,
      this.canvas(w + spread(or ?? '', size * 0.84) + size * 2, row, (c) => {
        write(c, head, pad, base, s, size * 0.115, INK);
        under(c, pad - size * 0.08, base + size * 0.3, w + size * 0.2, size * 0.07, head.length, INK);
        if (or) write(c, or, pad + w + size * 0.75, base, size * 0.84, size * 0.095, FAINT);
      }),
    );
  }
  /** keys drawn as keys, and next to them what they do */
  private table(groups: KeyGroup[], size: number) {
    const col = keysWide(groups) * size,
      pad = size * 0.4,
      row = size * LINE,
      base = row * 0.68;
    return groups.flatMap((g) => [
      this.group(g.head, g.or, size),
      ...g.rows.map((r) =>
        this.said(
          'p',
          `${r.hand ?? (r.pad ?? r.keys).join(' ')}: ${r.does}`,
          '',
          this.canvas(col + spread(r.does, size) + size * 1.7, row, (c) => {
            let x = pad;
            if (r.hand) write(c, r.hand, x + size * 0.1, base, size, size * 0.1, INK);
            for (const n of r.pad ?? []) {
              c.save();
              c.translate(x, base - size * 1.13);
              c.scale((size * 1.56) / 100, (size * 1.56) / 100);
              ICONS[n]!(new Written(c, 7 + n.length));
              c.restore();
              x += PART * size;
            }
            for (const k of r.keys) {
              key(c, k, x, base, size, INK);
              x += keyWide(k, size) + size * 0.12;
            }
            write(c, r.does, pad + col + size * 0.8, base, size, size * 0.095, INK);
          }),
        ),
      ),
    ]);
  }
  private draw() {
    const { sheet } = this,
      { share, size } = this.plan,
      page = !!(sheet.keys || sheet.groups);
    this.items = [];
    this.el.replaceChildren();
    Object.assign(this.el.style, {
      left: `${innerWidth * (1 - share) + size * (page ? Math.max(0.8, (innerHeight * 0.03) / size) : share > 0.31 ? 0.55 : 0.95)}px`,
      right: '',
      top: '50%',
      bottom: '',
      transform: 'translateY(-50%)',
    });
    if (sheet.credits) this.credits(sheet.credits, size);
    else if (page) {
      this.el.append(this.title(sheet.head!, Math.min(innerHeight * 0.048, size * 1.95), 0, size * 0.4));
      if (sheet.keys) this.el.append(...this.table(sheet.keys, size));
      for (const g of sheet.groups ?? []) {
        const h = this.group(g.head, undefined, size * 0.94);
        h.style.marginTop = `${size * 0.95}px`;
        h.style.marginBottom = `${size * 0.25}px`;
        this.el.append(h, ...g.choices.map((c) => this.choice(c, size)));
      }
      const back = document.createElement('div');
      back.style.marginTop = `${size * 0.8}px`;
      back.append(...sheet.entries.map((e, i) => this.entry(e, size * 1.2, i)));
      this.el.append(back);
    } else {
      if (sheet.head) this.el.append(this.title(sheet.head, size * 0.94, size * 0.5));
      this.el.append(...sheet.entries.map((e, i) => this.entry(e, size, i)));
    }
    if (sheet.stars) {
      const { found, of } = sheet.stars,
        t = `Secrets ${found}/${of}`,
        s = size * 0.62,
        pad = size * 0.4;
      this.el.append(
        this.said(
          'p',
          `${found} of ${of} secrets found`,
          `margin:${size * 0.5}px 0 0 ${pad * 0.8}px`,
          this.canvas(s * 1.7 + spread(t, s) + pad, s * 1.6, (c) => {
            c.save();
            c.scale((s * 1.3) / 100, (s * 1.3) / 100);
            c.translate(3, 3);
            /* the very star that rises when one is found */ ICONS.star!(new Pen2(c, 15));
            c.restore();
            write(c, t, s * 1.62, s * 1.12, s, s * 0.11, INK);
          }),
        ),
      );
    }
    this.sel = Math.min(this.sel, this.items.length - 1);
    this.mark();
    const r = this.el.getBoundingClientRect();
    Object.assign(this.box, {
      x: (r.left + r.right) / 2 / innerWidth,
      y: 1 - (r.top + r.bottom) / 2 / innerHeight,
      w: r.width / 2 / innerWidth,
      h: r.height / 2 / innerHeight,
      cap: size / innerHeight,
    });
  }
  // ---------------------------------------------------------------- the credits
  /** upright windows have no right half to speak of: there he stands above the words */ get upright() {
    return innerWidth < innerHeight;
  }
  private columns(q: Credits) {
    return [Math.max(...q.lines.map((l) => spread(l.what, 1))), Math.max(...q.lines.flatMap((l) => l.who.map((w) => spread(w, 1))))] as const;
  }
  private planned = { of: '', size: 0, small: 0, rows: [] as string[][], pitch: 0, pad: 0, top: 0, line: 0, head: 0, names: 0, more: 0, line2: 0, last: 0, tall: 0 };
  /**
   * The page Credits as one composition, in css px. Three groups: he and who made the game; the sounds, between two lines; the last word. The paper is as wide above the first as below the last.
   * One measure, `pad`, lies between every line and what is next to it, and it is larger than any gap within a group. The list is as high as he is: it begins level with his head and ends over the ground, its rows evenly apart. Nothing reaches beyond the ends of the two lines.
   */
  private creditPlan(q: Credits) {
    const { upright, planned } = this,
      of = `${innerWidth} ${innerHeight} ${q.thanks.names.length}`;
    if (planned.of === of) return planned;
    const [a, b] = this.columns(q),
      W = innerWidth,
      H = innerHeight,
      all = q.thanks.names,
      more = q.lines.reduce((n, l) => n + l.who.length - 1, 0) * 1.6 + 1,
      gaps = q.lines.length - 1,
      /* as high as he may be, for the window's height and for its width */ most = Math.min(0.53 * H, (HIM.tall / HIM.long) * 0.42 * W);
    for (let size = Math.min(H * 0.03, (W * (0.93 - (upright ? 0.07 : 0.485))) / (a + b + 1.4)); ; size *= 0.97) {
      const small = size * (upright ? 0.86 : 0.75),
        wide = (r: string[]) => (r.reduce((n, s) => n + spread(s, 1) + 2, -2) * small) / (W * 0.86);
      /* as few lines as it takes, and those about equally long */ let rows: string[][] = [];
      for (let n = 1; n <= all.length; n++) {
        const each = wide(all) / n;
        rows = [[]];
        for (const s of all) {
          const last = rows.at(-1)!;
          if (last.length && rows.length < n && wide([...last, s]) > each + wide([s]) / 2) rows.push([s]);
          else last.push(s);
        }
        if (rows.every((r) => wide(r) <= 1)) break;
      }
      const band = size * 2.45 + small * (2 * (rows.length - 1) + 2.65),
        foot = (pad: number) => band + 3 * pad + size * 0.8,
        /* the list with its rows as close as they may be */ least = (more + gaps * 2.3) * size;
      let pad = size * 1.5,
        tall = most,
        top: number,
        line: number;
      if (upright) {
        const edge = H * 0.045;
        top = H * 0.46;
        line = H - edge - foot(pad);
        if (size > 4 && line - top < least + pad * 1.3) continue;
      } else {
        const least2 = H * 0.085,
          spare = (H - tall - foot(pad)) / 2;
        if (spare < least2) tall -= 2 * (least2 - spare);
        /* in a high window the paper goes between the groups too, not only to its edges */ else pad = Math.min(size * 2.4, pad + Math.max(0, spare - H * 0.115) / 2.5);
        if (size > 4 && tall < Math.max(least + pad * 1.3, 0.36 * most)) continue;
        top = (H - tall - foot(pad)) / 2;
        line = top + tall;
      }
      const pitch = clamp(((line - top - pad * 1.3) / size - more) / gaps, 2.3, 3),
        head = line + pad + size * 0.8,
        names = head + size * 1.65,
        link = names + small * (2 * (rows.length - 1) + 2.25),
        line2 = link + small * 0.4 + pad;
      return (this.planned = { of, size, small, rows, pitch, pad, top, line, head, names, more: link, line2, last: line2 + pad + size * 0.8, tall });
    }
  }
  /** for the picture of him: where the ground is, and how high he is, in parts of the window */ get stand() {
    const { line, tall } = this.creditPlan(this.sheet.credits!);
    return { ground: line / innerHeight, tall: tall / innerHeight };
  }
  private credits(q: Credits, size: number) {
    const [a] = this.columns(q),
      p = this.creditPlan(q),
      { small, rows } = p,
      { upright } = this,
      row = size * 1.9,
      base = row * 0.66,
      block = document.createElement('div'),
      place = (el: HTMLElement, css: string) => {
        el.style.cssText += `;position:absolute;${css}`;
        this.el.append(el);
      };
    Object.assign(this.el.style, { left: '0', right: '0', top: '0', bottom: '0', transform: 'none' });
    for (const l of q.lines)
      block.append(
        this.said(
          'p',
          `${l.what}: ${l.who.join(' ')}`,
          `margin-bottom:${(p.pitch - 1.9) * size}px`,
          this.canvas((a + 1.4 + Math.max(...l.who.map((w) => spread(w, 1)))) * size + size, row + (l.who.length - 1) * size * 1.6, (c) => {
            write(c, l.what, size * 0.2, base, size, size * 0.085, FAINT);
            l.who.forEach((w, i) => write(c, w, (a + 1.4) * size, base + i * size * 1.6, size, size * 0.105, INK));
          }),
        ),
      );
    /* its edges are those of the lines */ place(block, `left:${innerWidth * (upright ? 0.07 : 0.485) - size * 0.2}px;top:${p.top - base + size}px`);
    /* everybody whose sounds are heard, between the line he stands on and a second one */ const W = innerWidth,
      s = size * 0.8,
      over = size * 0.2,
      mid = (c: CanvasRenderingContext2D, text: string, y: number, pen: number, ink: string) => write(c, text, (W - spread(text, s)) / 2, y, s, s * pen, ink);
    place(
      this.said(
        'p',
        `${q.thanks.head} ${q.thanks.names.join(', ')}`,
        '',
        this.canvas(W, p.line2 - p.line + over * 2, (c) => {
          c.translate(0, over - p.line);
          under(c, W * 0.07, p.line, W * 0.86, size * 0.075, 4, FAINT);
          under(c, W * 0.07, p.line2, W * 0.86, size * 0.075, 9, FAINT);
          mid(c, q.thanks.head, p.head, 0.09, FAINT);
          rows.forEach((r, i) => {
            let x = (W - r.reduce((n, t) => n + spread(t, small) + small * 2, -small * 2)) / 2;
            for (const t of r) {
              write(c, t, x, p.names + i * small * 2, small, small * 0.105, INK);
              x += spread(t, small) + small * 2;
            }
          });
        }),
      ),
      `left:0;top:${p.line - over}px`,
    );
    place(this.said('p', q.last, '', this.canvas(W, s * 2, (c) => mid(c, q.last, s * 1.3, 0.1, INK))), `left:0;top:${p.last - s * 1.3}px`);
    const back = this.entry(this.sheet.entries[0]!, innerHeight * 0.04);
    place(back, upright ? `right:5%;top:3%` : `right:4%;top:5%`);
    const more = this.entry(q.thanks.more, small, 0, q.thanks.more.href);
    place(more, `left:50%;transform:translateX(-50%);margin:0;top:${p.more - small * 1.72 * 0.66}px`);
  }
  // ---------------------------------------------------------------- choosing
  private mark() {
    this.items.forEach((b, i) => b.el.setAttribute('aria-current', String(i === this.sel)));
    this.items[this.sel]?.focus().focus({ preventScroll: true });
  }
  private select(i: number) {
    if (i === this.sel || !this.open) return;
    this.sel = i;
    this.mark();
    this.onSelect?.(this.selected!);
  }
  private pick() {
    if (this.open) this.items[this.sel]?.pick();
  }
  /** what the keys and a gamepad have in common */
  steer(what: Exclude<Nav, 'menu'>) {
    if (!this.open) return;
    const n = this.items.length,
      go = (d: number) => this.select((this.sel + d + n) % n);
    if (what === 'down') go(1);
    else if (what === 'up') go(-1);
    else if (what === 'left') this.items[this.sel]?.turn?.(-1);
    else if (what === 'right') this.items[this.sel]?.turn?.(1);
    else if (what === 'pick') this.pick();
    else this.onBack?.();
  }
  private key(e: KeyboardEvent) {
    if (e.repeat && this.mine.has(e.code) && !this.open) return this.keep(e);
    if (!this.open || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === 'ArrowDown' || (e.code === 'Tab' && !e.shiftKey)) this.steer('down');
    else if (e.code === 'ArrowUp' || e.code === 'Tab') this.steer('up');
    else if (e.code === 'ArrowLeft') this.steer('left');
    else if (e.code === 'ArrowRight') this.steer('right');
    else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
      if (!e.repeat) this.steer('pick');
    } else if (e.code === 'Escape') {
      if (!e.repeat) this.steer('back');
    } else return;
    this.keep(e);
  }
  private keep(e: KeyboardEvent) {
    this.mine.add(e.code);
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}
