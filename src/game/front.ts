import * as THREE from 'three';
import type { Game } from '../main';
import { clamp, damp, smooth } from '../core/rng';
import { U } from '../render/glsl';
import { Menu, type Sheet } from '../ui/menu';
import { tally } from './secrets';
import type { Session } from './session';
/** what is not built yet */ const LATER = [
  { id: 'controls', text: 'Controls', soon: true },
  { id: 'settings', text: 'Settings', soon: true },
  { id: 'credits', text: 'Credits', soon: true },
];
/**
 * The way into the game: the title scene, the menu over it and over the game, starting over.
 * The world runs on behind the title and stands still behind the menu; the paper in the margin is the page's own (`Pipeline.margin`), its edge moves in real time.
 */
export class Front {
  /** he sleeps and waits for the player */ title = false;
  /** after the credits he sleeps, the friend beside him, and the camera has gone up again */ resting = false;
  readonly menu = new Menu();
  /** 0 no paper in the margin .. 1 all of it */ private paper = 0;
  /** 0 the world as it is .. 1 only he has colour left */ private drain = 0;
  private asking = false;
  private last = 0;
  constructor(
    private s: Session,
    private g: Game,
  ) {
    addEventListener('resize', () => (this.still = false));
    this.menu.onPick = (id) => this.pick(id);
    this.menu.onSelect = (id) => {
      this.wipe = this.asking && id === 'over';
      this.still = false;
    };
    this.menu.onBack = () => (this.asking ? this.show(1) : this.title || this.pick('go'));
  }
  private wipe = false;
  private to4 = new THREE.Vector4();
  private fit = { to: 0, s: 1 };
  private fitted = '';
  /** the way down from the title, not from the end */ private first = false;
  private size = '';
  /** the world stands still behind the menu and the paper has arrived: the picture that is there stays, and the machine has a rest */ still = false;
  /** the loading is over, and there is no game yet */ begin() {
    this.title = true;
    this.paper = 1;
    this.g.rig.high = 1;
    this.menu.show({ entries: [{ id: 'start', text: 'Start' }, ...LATER] });
  }
  /** the credits are over: back up, and when the camera is there the menu comes. The world runs on, as behind the title */ rest() {
    this.resting = true;
    this.first = false;
    this.g.rig.glide = 1;
  }
  /** over the game as it stands */ toggle() {
    /* the way down and up is not interrupted */ if (this.title || this.resting || this.g.rig.high > 0) return;
    if (this.menu.open) this.close();
    else this.show();
  }
  show(sel = 0) {
    this.s.paused = !this.resting;
    this.still = false;
    this.asking = this.wipe = false;
    this.menu.show(
      {
        entries: [{ id: 'go', text: 'Continue' }, { id: 'ask', text: 'Start over' }, ...LATER],
        stars: tally(this.s.S),
      },
      sel,
    );
  }
  private ask() {
    this.asking = true;
    this.still = false;
    const sheet: Sheet = {
      head: 'Start all over?',
      entries: [
        { id: 'back', text: 'Keep playing' },
        { id: 'over', text: 'Start over' },
      ],
    };
    this.menu.show(sheet);
  }
  private close() {
    this.still = false;
    this.asking = this.wipe = false;
    this.menu.hide();
    this.s.paused = false;
  }
  private pick(id: string) {
    if (id === 'start') {
      this.title = false;
      this.first = true;
      this.g.rig.glide = -1;
      this.menu.hide();
    } else if (id === 'go') {
      if (this.resting) this.g.rig.glide = -1;
      this.resting = false;
      this.close();
    }
    else if (id === 'ask') this.ask();
    else if (id === 'back') this.show(1);
    else if (id === 'over') this.s.startOver();
  }
  /** Once for every picture, whether the game runs or not. */
  draw() {
    const now = performance.now(),
      dt = clamp((now - this.last) / 1000, 0, 0.05),
      { menu, g } = this;
    this.last = now;
    if (this.resting && !menu.open && g.rig.high === 1) this.show();
    const to = menu.open ? 1 : 0;
    this.paper = Math.abs(this.paper - to) < 0.002 ? to : damp(this.paper, to, 6, dt);
    const gone = this.wipe ? 1 : 0,
      size = `${innerWidth} ${innerHeight} ${g.pipe.scale}`;
    this.drain = Math.abs(this.drain - gone) < 0.002 ? gone : damp(this.drain, gone, gone ? 2.6 : 5, dt);
    this.still = this.s.paused && menu.open && this.paper === to && this.drain === gone && size === this.size;
    this.size = size;
    const { share } = menu.plan;
    g.rig.paper = share;
    const edge = 1 - share * this.paper - (1 - share + 0.45) * this.drain + 0.3 * (1 - this.paper),
      { margin, words, sheet, lamps } = g.pipe,
      b = menu.box,
      /* the paper is as dark as what lies beside it: in the hall it depends on the fires */ dark =
        U.uCave.value &&
        [0.15, 0.4, 0.65, 0.9].reduce((sum, y) => {
          const { x: W, y: H } = U.uRes.value;
          let lit = 0;
          for (const l of lamps) if (l.w > 0) lit = Math.max(lit, l.w * (1 - smooth(0.65, 1.3, Math.hypot((1 - share - 0.06) * W - l.x, 1.5 * (y * H - l.y)) / l.z)));
          return sum + (1 - lit) / 4;
        }, 0) * U.uCave.value,
      crown = this.title || (this.first && g.rig.high > 0) ? g.rig.crown : 9,
      ease = this.paper < 0.1 ? 1 : 1 - Math.exp(-9 * dt),
      to4 = this.to4.set(b.x, b.y, b.w, b.h);
    /* the way down begins with the paper gone, but the crown is not to flash up */ margin.set(this.paper ? edge : crown < 2 ? 1.6 : 9, this.paper);
    if (this.still && words.clone().sub(to4).length() > 0.001) this.still = false;
    words.lerp(to4, ease);
    sheet.set(b.cap, smooth(0.12, 0.45, dark), crown);
    /* what people say and want ends where the paper begins */ const cut = this.paper ? clamp(1 - edge, 0, 1) : 0;
    this.s.page.el.style.clipPath = cut ? `inset(0 ${(cut * 100).toFixed(2)}% 0 0)` : '';
    /* in a narrow window the paper would lie over him: the picture moves aside until he stands whole beside it */ if (this.title || g.rig.high || !this.paper) g.rig.shift(0, 1);
    else {
      if (menu.open && this.fitted !== size) {
        this.fitted = size;
        this.fit = share > 0.31 ? g.rig.standsBeside(g.hero) : { to: 0, s: 1 };
      }
      g.rig.shift(this.fit.to * this.paper, 1 + (this.fit.s - 1) * this.paper);
    }
    if (!menu.open) this.fitted = '';
  }
}
