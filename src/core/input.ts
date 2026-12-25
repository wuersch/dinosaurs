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
  /** the mouth: held down */ act: boolean;
  /** moveY is ahead and back for him, moveX turns him; else both are directions on the screen */ own: boolean;
}
const STEER = 'sauropod.steer';
export class Input {
  /** the keys steer from his point of view; V switches to directions on the screen. ?steer=screen for the tools. */ own = true;
  private keys = new Set<string>();
  private mx = 0;
  private my = 0;
  private click = false;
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
    addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !e.repeat) this.onPause?.();
      if (e.code === 'KeyV' && !e.repeat) {
        this.own = !this.own;
        try {
          localStorage.setItem(STEER, this.own ? 'own' : 'screen');
        } catch {
          /* private window */
        }
      }
      this.keys.add(e.code);
      if (/^(Arrow|Space|Tab)/.test(e.code)) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => {
      this.keys.clear();
      this.click = false;
    });
    const aim = (e: PointerEvent) => {
      this.touch = e.pointerType !== 'mouse';
      this.mx = (e.clientX / innerWidth) * 2 - 1;
      this.my = 1 - (e.clientY / innerHeight) * 2;
    };
    // a finger or a mouse steers the neck; only a mouse button is also the mouth, because a finger has to rest on the screen
    el.addEventListener('pointermove', aim);
    el.addEventListener('pointerdown', (e) => {
      aim(e);
      if (e.pointerType === 'mouse' && e.button === 0) this.click = true;
    });
    addEventListener('pointerup', () => (this.click = false));
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  down(code: string) {
    return this.keys.has(code);
  }
  sneaking = false;
  read(dt: number): Intent {
    const k = (...c: string[]) => (c.some((x) => this.keys.has(x)) ? 1 : 0);
    let moveX = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft'),
      moveY = k('KeyW', 'ArrowUp') - k('KeyS', 'ArrowDown');
    const up = k('KeyR') - k('KeyF'),
      lr = k('KeyX') - k('KeyZ');
    this.keyNeck = up ? clamp(this.keyNeck + up * dt * 3, -1, 1) : this.keyNeck * Math.exp(-dt * 5);
    this.keyNeckX = lr ? clamp(this.keyNeckX + lr * dt * 3, -1, 1) : this.keyNeckX * Math.exp(-dt * 5);
    const dz = (v: number, d: number) => (Math.sign(v) * Math.max(0, Math.abs(v) - d)) / (1 - d);
    let neckX = clamp(dz(this.mx, 0.12) * 1.25 + this.keyNeckX, -1, 1),
      neckY = clamp(dz(this.my, 0.15) * 1.3 + this.keyNeck, -1, 1);
    let run = !!k('ShiftLeft', 'ShiftRight'),
      sneak = !!k('ControlLeft', 'KeyC', 'Space'),
      camX = k('KeyT') - k('KeyQ'),
      act = !!k('KeyE', 'Enter') || this.click,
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
    return { moveX, moveY, run, sneak, neckX, neckY, camX, act, own };
  }
}
