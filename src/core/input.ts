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
const is = (what: Does, code: string) => (KEYS[what] as readonly string[]).includes(code);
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
  down(code: string) {
    return this.keys.has(code);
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
    let neckX = clamp(dz(this.mx, 0.12) * 1.25 + this.keyNeckX, -1, 1),
      neckY = clamp(dz(this.my, 0.15) * 1.3 + this.keyNeck, -1, 1);
    let run = !!k('run'),
      sneak = !!k('sneak'),
      camX = k('camRight') - k('camLeft'),
      act = !!k('mouth') || this.click,
      own = this.own;
    const gp = navigator.getGamepads?.().find((g) => g?.connected);
    if (gp) {
      const a = (i: number) => dz(gp.axes[i] ?? 0, 0.15);
      if (a(0) || a(1)) {
        moveX = a(0);
        moveY = -a(1);
        own = false;
      }
      if (a(2) || a(3)) {
        neckX = a(2);
        neckY = -a(3);
      }
      run ||= (gp.buttons[7]?.value ?? 0) > 0.4;
      sneak ||= (gp.buttons[6]?.value ?? 0) > 0.4;
      act ||= !!gp.buttons[0]?.pressed;
      camX += (gp.buttons[5]?.pressed ? 1 : 0) - (gp.buttons[4]?.pressed ? 1 : 0);
    }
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
