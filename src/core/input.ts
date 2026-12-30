import { clamp } from './rng';
/** What the player wants, independent of device. A touch adapter only has to fill this in. */
export interface Intent {
  moveX: number;
  moveY: number;
  run: boolean;
  sneak: boolean;
  neckX: number;
  neckY: number;
  camX: number;
  /** the camera turned by hand since the last step, rad */ camD: number;
  /** the mouth: held down */ act: boolean;
  /** moveY is ahead and back for him, moveX turns him; else both are directions on the screen */ own: boolean;
}
const STEER = 'sauropod.steer';
/** the key for the mouth; its picture is MOUTH_KEY in ui/icons.ts, and the tools have it in tools/lib.mjs */
export const MOUTH_CODE = 'KeyF';
/** Every key there is, by its place on the keyboard. `read` asks for them here, and the page Controls (ui/controls.ts) is made from the same table. */
export const KEYS = {
  ahead: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  run: ['ShiftLeft', 'ShiftRight'],
  sneak: ['KeyC'],
  steer: ['KeyV'],
  neckUp: ['KeyT'],
  neckDown: ['KeyG'],
  neckLeft: ['KeyZ'],
  neckRight: ['KeyX'],
  mouth: [MOUTH_CODE, 'Enter'],
  camLeft: ['KeyQ'],
  camRight: ['KeyE'],
  menu: ['Escape', 'Space'],
} as const satisfies Record<string, readonly string[]>;
export type Does = keyof typeof KEYS;
/** The buttons of a gamepad, by their places in the browser's standard layout. X on a PlayStation pad is 0. In the game everything but X lies under a finger that is free while the thumbs are on the sticks: R2 is the mouth, L1 and R1 the camera, L2 run, and a click of the left stick (10) begins and ends sneaking. */
export const PAD = {
  mouth: [0, 7],
  sneak: [10],
  run: [6],
  camLeft: [4, 14],
  camRight: [5, 15],
  menu: [9],
  pick: [0],
  back: [1],
  up: [12],
  down: [13],
  left: [14],
  right: [15],
} as const satisfies Record<string, readonly number[]>;
/** what a gamepad can want from the menu */
export type Nav = 'up' | 'down' | 'left' | 'right' | 'pick' | 'back' | 'menu';
/** s until a direction that is held goes on to the next entry, and to every one after that */ const AGAIN = [0.42, 0.16] as const;
const is = (what: Does, code: string) => (KEYS[what] as readonly string[]).includes(code);
/** a trigger counts from here on; the browser calls it pressed at a touch */ const PULLED = 0.4;
const pressed = (b?: GamepadButton) => (b?.value ?? 0) > PULLED;
/** rad per pixel that the right button drags */ const DRAG = 0.0045;
/** where the neck goes when the pointer goes from a to b: the same share of what is left to that edge */
const follow = (m: number, a: number, b: number) => {
  const edge = b > a ? 1 : -1,
    left = edge - a;
  return Math.abs(left) < 1e-6 ? m : clamp(m + (edge - m) * ((b - a) / left), -1, 1);
};
export class Input {
  /** the keys steer from his point of view; V switches to directions on the screen. ?steer=screen for the tools. */ own = true;
  private keys = new Set<string>();
  private mx = 0;
  private my = 0;
  private click = false;
  /** the right button is down: the pointer turns the camera and the neck stays where it is */ private drag = false;
  private px = 0;
  private py = 0;
  private turned = 0;
  /** last pointer was a finger */ touch = false;
  /** last used was a gamepad, and not the keys, the mouse or a finger: what the hints and the page Controls show goes by it */ onPad = false;
  /** that pad has the names of an Xbox pad on it */ xbox = false;
  onPause?: () => void;
  private keyNeck = 0;
  private keyNeckX = 0;
  constructor(el: HTMLElement) {
    const q = new URLSearchParams(location.search).get('steer');
    try {
      this.own = (q ?? localStorage.getItem(STEER)) !== 'screen';
    } catch {
      /* private window */
    }
    /* macOS swallows the letting go of a key while Cmd is down, as for a screenshot, and he would run on by himself. Every event says whether Shift is really held */ const shift =
      (e: KeyboardEvent | PointerEvent) => {
        if (!e.shiftKey) for (const c of ['ShiftLeft', 'ShiftRight']) this.keys.delete(c);
      };
    /* before the menu, which keeps what it uses to itself */ const off = () => (this.onPad = false);
    addEventListener('keydown', off, { capture: true });
    addEventListener('pointerdown', off, { capture: true });
    /* a table that shakes is not a hand on the mouse */ addEventListener('pointermove', (e) => Math.hypot(e.movementX, e.movementY) > 3 && off(), { capture: true });
    addEventListener('keydown', (e) => {
      if (is('menu', e.code) && !e.repeat) this.onPause?.();
      if (is('steer', e.code) && !e.repeat) {
        this.own = !this.own;
        try {
          localStorage.setItem(STEER, this.own ? 'own' : 'screen');
        } catch {
          /* private window */
        }
      }
      shift(e);
      this.keys.add(e.code);
      if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => {
      if (/^Meta/.test(e.code)) this.keys.clear();
      shift(e);
      this.keys.delete(e.code);
    });
    addEventListener('blur', () => {
      this.keys.clear();
      this.click = this.drag = false;
    });
    const aim = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') shift(e);
      const x = (e.clientX / innerWidth) * 2 - 1,
        y = 1 - (e.clientY / innerHeight) * 2,
        mouse = e.pointerType === 'mouse';
      this.touch = !mouse;
      /* a second button pressed while the first is held comes as a move */ if (mouse) {
        this.drag = !!(e.buttons & 2);
        this.click = !!(e.buttons & 1);
      }
      if (!mouse) {
        this.mx = x;
        this.my = y;
      } else if (this.drag) this.turned -= ((x - this.px) * innerWidth * DRAG) / 2;
      else {
        /* after the camera was turned the neck goes on from where it was, and by the edge of the page the two agree again */
        this.mx = follow(this.mx, this.px, x);
        this.my = follow(this.my, this.py, y);
      }
      this.px = x;
      this.py = y;
    };
    // a finger or a mouse steers the neck; only a mouse button is also the mouth, because a finger has to rest on the screen
    el.addEventListener('pointermove', aim);
    el.addEventListener('pointerdown', (e) => {
      aim(e);
      /* so that letting go outside the window is noticed */ if (e.pointerType === 'mouse') el.setPointerCapture(e.pointerId);
    });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => (this.click = this.drag = false));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  private get pad() {
    return navigator.getGamepads?.().find((g) => g?.connected) ?? null;
  }
  private padWas = new Set<number>();
  /** went down while the menu was open: until they are let go the game does not see them */ private padMine = new Set<number>();
  /** he sneaks since a click of the stick, until the next one or until he is to run */ private padSneak = false;
  /** sneak and run on the gamepad, as they were at the last step */ private padHeld = { sneak: false, run: false };
  private padDir: Nav | null = null;
  private padNext = 0;
  /** What the gamepad says to the menu since the last picture; open: the menu has it. Asked for every picture, because the game's own steps rest there. */
  padMenu(open: boolean, dt: number): Nav[] {
    const gp = this.pad,
      out: Nav[] = [],
      now = new Set((gp?.buttons ?? []).flatMap((b, i) => (pressed(b) ? [i] : []))),
      on = (what: keyof typeof PAD) => PAD[what].some((i) => now.has(i)),
      fresh = (what: keyof typeof PAD) => PAD[what].some((i) => now.has(i) && !this.padWas.has(i));
    if (gp && (now.size || gp.axes.slice(0, 4).some((v) => Math.abs(v) > 0.35))) {
      this.onPad = true;
      this.xbox = /xbox|xinput|045e/i.test(gp.id ?? '');
    } else if (!gp) this.onPad = false;
    if (fresh('menu')) out.push('menu');
    if (open) {
      if (fresh('pick')) out.push('pick');
      if (fresh('back')) out.push('back');
    }
    for (const i of now) if (open || (PAD.menu as readonly number[]).includes(i)) this.padMine.add(i);
    for (const i of this.padMine) if (!now.has(i)) this.padMine.delete(i);
    this.padWas = now;
    /* the stick counts from further out than it is let go of, or it would stutter at the border */ const x = gp?.axes[0] ?? 0,
      y = gp?.axes[1] ?? 0,
      far = this.padDir ? 0.35 : 0.6,
      dir: Nav | null = !open
        ? null
        : on('up')
          ? 'up'
          : on('down')
            ? 'down'
            : on('left')
              ? 'left'
              : on('right')
                ? 'right'
                : Math.max(Math.abs(x), Math.abs(y)) < far
                  ? null
                  : Math.abs(y) >= Math.abs(x)
                    ? y < 0
                      ? 'up'
                      : 'down'
                    : x < 0
                      ? 'left'
                      : 'right';
    this.padNext -= dt;
    if (dir && (dir !== this.padDir || this.padNext <= 0)) {
      this.padNext = AGAIN[dir === this.padDir ? 1 : 0];
      out.push(dir);
    }
    this.padDir = dir;
    return out;
  }
  sneaking = false;
  read(dt: number): Intent {
    const k = (what: Does) => (KEYS[what].some((x) => this.keys.has(x)) ? 1 : 0);
    let moveX = k('right') - k('left'),
      moveY = k('ahead') - k('back');
    const up = k('neckUp') - k('neckDown'),
      lr = k('neckRight') - k('neckLeft');
    this.keyNeck = up ? clamp(this.keyNeck + up * dt * 3, -1, 1) : this.keyNeck * Math.exp(-dt * 5);
    this.keyNeckX = lr ? clamp(this.keyNeckX + lr * dt * 3, -1, 1) : this.keyNeckX * Math.exp(-dt * 5);
    const dz = (v: number, d: number) => (Math.sign(v) * Math.max(0, Math.abs(v) - d)) / (1 - d);
    /* while he is played with a gamepad the mouse lies where it was left, and means nothing by it */ const mouse = this.onPad ? 0 : 1;
    let neckX = clamp(dz(this.mx, 0.12) * 1.25 * mouse + this.keyNeckX, -1, 1),
      neckY = clamp(dz(this.my, 0.15) * 1.3 * mouse + this.keyNeck, -1, 1);
    let run = !!k('run'),
      sneak = !!k('sneak'),
      camX = k('camRight') - k('camLeft'),
      act = !!k('mouth') || this.click,
      own = this.own;
    const gp = this.pad;
    if (gp) {
      const b = (what: keyof typeof PAD) => PAD[what].some((i) => !this.padMine.has(i) && pressed(gp.buttons[i])),
        a = (i: number) => dz(gp.axes[i] ?? 0, 0.15);
      if (a(0) || a(1)) {
        moveX = a(0);
        moveY = -a(1);
        own = false;
      }
      if (a(2) || a(3)) {
        neckX = a(2);
        neckY = -a(3);
      }
      const held = { sneak: b('sneak'), run: b('run') };
      /* sneaking wins over running, so without this he would creep away from whoever is after him */ if (held.run && !this.padHeld.run) this.padSneak = false;
      if (held.sneak && !this.padHeld.sneak) this.padSneak = !this.padSneak;
      this.padHeld = held;
      run ||= held.run;
      sneak ||= this.padSneak;
      act ||= b('mouth');
      camX += (b('camRight') ? 1 : 0) - (b('camLeft') ? 1 : 0);
    } else this.padSneak = false;
    this.sneaking = sneak;
    const l = Math.hypot(moveX, moveY);
    if (l > 1 && !own) {
      moveX /= l;
      moveY /= l;
    }
    const camD = this.turned;
    this.turned = 0;
    return { moveX, moveY, run, sneak, neckX, neckY, camX, camD, act, own };
  }
}
