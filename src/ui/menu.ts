import { ICONS, Pen2 } from './icons';
import { spread, swipe, write } from './hand';
import { clamp } from '../core/rng';
export interface Entry {
  id: string;
  text: string;
  /** there, but nothing behind it yet */ soon?: boolean;
}
/** What stands on the paper: a line on top that cannot be chosen, the entries, and the secrets below. */
export interface Sheet {
  head?: string;
  entries: Entry[];
  stars?: { found: number; of: number };
}
/** the widest line there is, for the width of the paper */ const WIDEST = 'Start all over?';
const OCHRE = '#e8b04a',
  INK = '#1b181d';
/**
 * The words in the margin, the only ones in the game. They are real buttons, so that mouse, finger, keyboard and screen readers all find them; what is seen is written by hand.
 * It knows no rules: it shows what it is given and says what was chosen.
 */
export class Menu {
  readonly el = document.createElement('nav');
  open = false;
  private sel = 0;
  private sheet: Sheet = { entries: [] };
  private buttons: HTMLButtonElement[] = [];
  /** keys that went down while the menu had them: until they are let go the game does not see them */ private mine = new Set<string>();
  onPick?: (id: string) => void;
  onSelect?: (id: string) => void;
  onBack?: () => void;
  constructor() {
    this.el.setAttribute('aria-label', 'Menu');
    this.el.style.cssText =
      'position:fixed;z-index:2;display:flex;flex-direction:column;align-items:flex-start;transform:translateY(-50%);opacity:0;visibility:hidden;transition:opacity .35s,visibility .35s;user-select:none;-webkit-user-select:none';
    const css = document.createElement('style');
    css.textContent = `nav button{all:unset;display:block;position:relative;cursor:pointer;-webkit-tap-highlight-color:transparent}nav canvas{display:block;position:relative;pointer-events:none}nav canvas.wash{position:absolute;left:0;top:0;clip-path:inset(0 100% 0 0)}nav [aria-current=true] canvas.wash{clip-path:inset(0);transition:clip-path .16s ease-out}nav .soon canvas:last-child{opacity:.68}nav .no{animation:no .28s}@keyframes no{25%{transform:translateX(-.35em)}75%{transform:translateX(.35em)}}@media(prefers-reduced-motion:reduce){nav .no{animation:none}}`;
    document.head.append(css);
    document.body.append(this.el);
    addEventListener('resize', () => this.open && this.draw());
    /* before the game's own keys, and in front of them */ addEventListener('keydown', (e) => this.key(e), { capture: true });
    addEventListener('keyup', (e) => this.mine.delete(e.code), { capture: true });
    addEventListener('blur', () => this.mine.clear());
  }
  /** How the paper is divided at this size of the window: the share of its width that belongs to the words, and how high a capital is, css px. */
  get plan() {
    const need = spread(WIDEST, 1) + 1.9,
      share = clamp((innerHeight * 0.0575 * need) / innerWidth, 0.3, 0.46);
    return { share, size: Math.min(innerHeight * 0.0575, (innerWidth * 0.46) / need) };
  }
  /** where the words stand, in parts of the window: middle and half size, and how high a capital is */ readonly box = { x: 0, y: 0, w: 0, h: 0, cap: 0 };
  show(s: Sheet, sel = 0) {
    this.sheet = s;
    this.sel = sel;
    this.open = true;
    this.draw();
    this.el.style.visibility = 'visible';
    this.el.style.opacity = '1';
  }
  hide() {
    this.open = false;
    this.el.style.opacity = '0';
    this.el.style.visibility = 'hidden';
  }
  get selected() {
    return this.sheet.entries[this.sel]?.id;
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
  private draw() {
    const { share, size } = this.plan,
      row = size * 1.72,
      base = row * 0.66,
      pad = size * 0.4;
    this.el.style.left = `${innerWidth * (1 - share) + size * (share > 0.31 ? 0.55 : 0.95)}px`;
    this.el.style.top = '50%';
    this.el.replaceChildren();
    if (this.sheet.head) {
      const h = document.createElement('p');
      h.style.cssText = `margin:0 0 ${size * 0.5}px`;
      h.setAttribute('role', 'heading');
      h.setAttribute('aria-level', '1');
      h.setAttribute('aria-label', this.sheet.head);
      h.append(this.canvas(spread(this.sheet.head, size * 0.94) + pad * 2, row, (c) => write(c, this.sheet.head!, pad, base, size * 0.94, size * 0.09, INK)));
      this.el.append(h);
    }
    this.buttons = this.sheet.entries.map((e, i) => {
      const b = document.createElement('button'),
        w = spread(e.text, size),
        /* nobody writes in a straight column */ in_ = [0, 0.14, -0.06, 0.1, 0.02][i % 5]! * size,
        W = w + pad * 2.4;
      b.type = 'button';
      b.tabIndex = -1;
      b.setAttribute('aria-label', e.text);
      if (e.soon) {
        b.setAttribute('aria-disabled', 'true');
        b.className = 'soon';
      }
      b.style.marginLeft = `${in_ + 0.06 * size}px`;
      b.append(
        this.canvas(W, row, (c) => swipe(c, pad * 0.2, base - size * 0.87, w + pad * 1.7, size * 1.06, OCHRE, 4 + i), 'wash'),
        this.canvas(W, row, (c) => write(c, e.text, pad, base, size, size * 0.105, INK)),
      );
      /* only a mouse that moves: not one that lies there while the words come to it */ b.onpointermove = (p) => p.pointerType === 'mouse' && (p.movementX || p.movementY) && this.select(i);
      b.onclick = () => {
        this.select(i);
        this.pick();
      };
      return b;
    });
    this.el.append(...this.buttons);
    if (this.sheet.stars) {
      const { found, of } = this.sheet.stars,
        t = `Secrets ${found}/${of}`,
        s = size * 0.62,
        p = document.createElement('p');
      p.style.cssText = `margin:${size * 0.5}px 0 0 ${pad * 0.8}px`;
      p.setAttribute('role', 'img');
      p.setAttribute('aria-label', `${found} of ${of} secrets found`);
      p.append(
        this.canvas(s * 1.7 + spread(t, s) + pad, s * 1.6, (c) => {
          c.save();
          c.scale((s * 1.3) / 100, (s * 1.3) / 100);
          c.translate(3, 3);
          /* the very star that rises when one is found */ ICONS.star!(new Pen2(c, 15));
          c.restore();
          write(c, t, s * 1.62, s * 1.12, s, s * 0.11, INK);
        }),
      );
      this.el.append(p);
    }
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
  private mark() {
    this.buttons.forEach((b, i) => b.setAttribute('aria-current', String(i === this.sel)));
    this.buttons[this.sel]?.focus({ preventScroll: true });
  }
  private select(i: number) {
    if (i === this.sel || !this.open) return;
    this.sel = i;
    this.mark();
    this.onSelect?.(this.selected!);
  }
  private pick() {
    const e = this.sheet.entries[this.sel];
    if (!e || !this.open) return;
    if (!e.soon) return this.onPick?.(e.id);
    const b = this.buttons[this.sel]!;
    b.classList.remove('no');
    void b.offsetWidth;
    b.classList.add('no');
  }
  private key(e: KeyboardEvent) {
    if (e.repeat && this.mine.has(e.code) && !this.open) return this.keep(e);
    if (!this.open || e.metaKey || e.ctrlKey || e.altKey) return;
    const n = this.sheet.entries.length,
      go = (d: number) => this.select((this.sel + d + n) % n);
    if (e.code === 'ArrowDown' || (e.code === 'Tab' && !e.shiftKey)) go(1);
    else if (e.code === 'ArrowUp' || e.code === 'Tab') go(-1);
    else if (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Space') {
      if (!e.repeat) this.pick();
    } else if (e.code === 'Escape') {
      if (!e.repeat) this.onBack?.();
    } else return;
    this.keep(e);
  }
  private keep(e: KeyboardEvent) {
    this.mine.add(e.code);
    e.preventDefault();
    e.stopImmediatePropagation();
  }
}
