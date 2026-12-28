import type { Game } from '../main';
import { clamp, damp } from '../core/rng';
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
    this.menu.onBack = () => (this.asking ? this.show(1) : this.title || this.close());
  }
  private wipe = false;
  private size = '';
  /** the world stands still behind the menu and the paper has arrived: the picture that is there stays, and the machine has a rest */ still = false;
  /** the loading is over, and there is no game yet */ begin() {
    this.title = true;
    this.paper = 1;
    this.g.rig.high = 1;
    this.menu.show({ entries: [{ id: 'start', text: 'Start' }, ...LATER] });
  }
  /** over the game as it stands */ toggle() {
    /* the way down is not interrupted */ if (this.title || this.g.rig.high > 0) return;
    if (this.menu.open) this.close();
    else this.show();
  }
  show(sel = 0) {
    this.s.paused = true;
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
      this.g.rig.gliding = true;
      this.menu.hide();
    } else if (id === 'go') this.close();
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
      { margin, words } = g.pipe,
      b = menu.box;
    margin.set(this.paper ? edge : 9, this.paper);
    words.set(b.x, b.y, b.w * 1.05 + 0.02, b.h + 0.04);
    /* what people say and want ends where the paper begins */ const cut = this.paper ? clamp(1 - edge, 0, 1) : 0;
    this.s.page.el.style.clipPath = cut ? `inset(0 ${(cut * 100).toFixed(2)}% 0 0)` : '';
    /* in a narrow window the paper would lie over him: the picture moves aside */ g.rig.shift(
      this.title || g.rig.high ? 0 : Math.max(0, share - 0.31) * this.paper,
    );
  }
}
