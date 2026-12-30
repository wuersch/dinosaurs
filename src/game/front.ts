import * as THREE from 'three';
import type { Game } from '../main';
import { clamp, damp, smooth } from '../core/rng';
import { U } from '../render/glsl';
import { change, onSetting, settings } from '../core/settings';
import { controls } from '../ui/controls';
import { PAPER } from '../ui/paper';
import { Menu, type Credits, type Sheet } from '../ui/menu';
import { Portrait } from './portrait';
import { tally } from './secrets';
import type { Session } from './session';
const PAGES = [
    { id: 'controls', text: 'Controls' },
    { id: 'settings', text: 'Settings' },
    { id: 'credits', text: 'Credits' },
  ],
  BACK = [{ id: 'back', text: 'Back' }],
  AA = [2, 4] as const,
  /** word for word from the user, 2026-12-28; Emily's second line 2026-12-29 */ CREDITS: Credits = {
    lines: [
      { what: 'Game Director', who: ['Michael'] },
      { what: 'Concept Art', who: ['Gemini'] },
      { what: 'Development', who: ['Claude Opus'] },
      { what: 'Planning & Review', who: ['Claude Fable, Claude Opus'] },
      { what: 'Scientific Advisor', who: ['Emily'] },
      { what: 'Testers', who: ['Claudine, Emily, Sarah', 'and many Claudes who had never seen it before'] },
      { what: 'Made with', who: ['Three.js, TypeScript, Vite'] },
    ],
    last: 'No dinosaurs and only a few cavemen were harmed during production.',
    /* chosen by the user, 2026-12-30; the names are those of the ledger in docs/SOUND.md, and the file, which cut.mjs writes, says who made what and under which licence */ thanks: {
      head: 'Sounds from freesound.org, with thanks to',
      names: ['Bird_man', 'CHallSmith', 'Christopherderp', 'craigsmith', 'Fission9', 'GaryBran', 'HECKFRICKER', 'hollandm', 'Ineedfreesoundeffectspls', 'kyles', 'Nox_Sound', 'ozymandias37', 'PanPiper5', 'ryansitz', 'SergeQuadrado', 'simonlgr', 'Vital_Sounds', 'xtrgamr'],
      more: { id: 'licences', text: 'All sounds and licences', href: '/licenses.txt' },
    },
  },
  /** ms until the bare page has come over the picture, or gone from it */ TURN = 260;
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
  /** which page of the menu is open */ private at: 'menu' | 'ask' | 'controls' | 'settings' | 'credits' = 'menu';
  /** he on the page Credits, as long as that is open: then the world waits, and nothing of it is drawn */ portrait: Portrait | null = null;
  private him: Portrait | null = null;
  /** bare paper, for the moment in which one page is turned into the other */ private leaf = document.createElement('div');
  private turning = false;
  private last = 0;
  constructor(
    private s: Session,
    private g: Game,
  ) {
    addEventListener('resize', () => (this.still = false));
    this.menu.onPick = (id) => {
      this.click();
      this.pick(id);
    };
    this.menu.onSelect = (id) => {
      void this.g.sound.move();
      this.wipe = this.at === 'ask' && id === 'over';
      this.still = false;
    };
    this.menu.onChoose = (id, n) => {
      /* the sound's own settings answer with a frog */ if (id !== 'sound' && id !== 'volume') this.click();
      change(id === 'aa' ? { aa: AA[n]! } : id === 'sound' ? { sound: n === 0 } : id === 'volume' ? { volume: n as 0 | 1 | 2 } : { hints: n === 0 });
    };
    this.menu.onBack = () => {
      if (this.at === 'menu' && this.title) return;
      this.click();
      if (this.at !== 'menu') this.back();
      else this.pick('go');
    };
    /* it is to be seen at once, also behind the menu, and what pops up on the picture takes a moment to be there */ onSetting(() => {
      this.still = false;
      this.awake = performance.now() + 700;
      if (this.at === 'settings') this.settings();
    });
    this.leaf.style.cssText = `position:fixed;inset:0;z-index:1;${PAPER};opacity:0;pointer-events:none;transition:opacity ${TURN}ms`;
    document.body.append(this.leaf);
  }
  private click() {
    /* not over the bus: that is the game's, and the menu leaves no trace in it */ void this.g.sound.click();
  }
  /** until then the picture is drawn, even if nothing moves */ private awake = 0;
  private wipe = false;
  private to4 = new THREE.Vector4();
  private fit = { to: 0, s: 1 };
  /** where that and the paper's share have got to: they differ from page to page */ private fitS = { to: 0, s: 1 };
  private share = 0;
  private fitted = '';
  /** the way down from the title, not from the end */ private first = false;
  private size = '';
  /** the world stands still behind the menu and the paper has arrived: the picture that is there stays, and the machine has a rest */ still = false;
  /** the loading is over, and there is no game yet */ begin() {
    this.title = true;
    this.paper = 1;
    this.g.rig.high = 1;
    this.share = this.menu.plan.share;
    this.show();
  }
  /** The pictures of everybody he met are over: the page Credits follows by itself and waits for the player. */
  rest() {
    this.resting = true;
    this.first = false;
    this.credits();
  }
  /** from there back up, and when the camera is there the menu comes. The world runs on, as behind the title */ private rise() {
    this.go('menu');
    this.paper = 0;
    this.g.rig.glide = 1;
  }
  /** over the game as it stands */ toggle() {
    /* the way down and up is not interrupted, nor is a page while it turns */ if (this.turning || this.title || this.resting || this.g.rig.high > 0) return;
    if (this.menu.open) this.close();
    else this.show();
  }
  /** The gamepad: its menu button opens the menu and is Esc in it. */
  pad(dt: number) {
    /* a picture that rests does not see that another device was taken up, or V pressed */ if (this.at === 'controls' && this.how !== this.used) this.still = false;
    for (const what of this.g.input.padMenu(this.menu.open, dt)) {
      if (what !== 'menu') this.menu.steer(what);
      else if (this.menu.open) this.menu.steer('back');
      else this.toggle();
    }
  }
  show(sel: number | string = 0) {
    if (!this.title) this.s.paused = !this.resting;
    this.go('menu');
    this.menu.show(
      this.title
        ? { entries: [{ id: 'start', text: 'Start' }, ...PAGES] }
        : { entries: [{ id: 'go', text: 'Continue' }, { id: 'ask', text: 'Start over' }, ...PAGES], stars: tally(this.s.S) },
      sel,
    );
  }
  private go(to: Front['at']) {
    this.at = to;
    this.wipe = false;
    this.still = false;
  }
  /** from a page to the menu, to the entry that led there */ private back() {
    const from = this.at;
    if (from === 'credits') this.turn(null, () => (this.resting && this.g.rig.high < 1 ? this.rise() : this.show(from)));
    else this.show(from);
  }
  private how = '';
  /** what the page Controls goes by */ private get used() {
    const { own, touch, onPad, xbox } = this.g.input;
    return `${own} ${touch} ${onPad} ${xbox}`;
  }
  private controls() {
    this.go('controls');
    const { own, touch, onPad: pad, xbox } = this.g.input;
    this.how = this.used;
    this.menu.show({ head: 'Controls', keys: controls({ own, touch, pad, xbox }), entries: BACK });
  }
  private settings() {
    const sel = this.at === 'settings' ? this.menu.selected : 0;
    this.go('settings');
    this.menu.show(
      {
        head: 'Settings',
        groups: [
          { head: 'Graphics', choices: [{ id: 'aa', text: 'Antialiasing', options: AA.map((n) => `${n}x`), at: AA.indexOf(settings.aa) }] },
          {
            head: 'Sound',
            choices: [
              { id: 'sound', text: 'Sound', options: ['On', 'Off'], at: settings.sound ? 0 : 1 },
              { id: 'volume', text: 'Volume', options: ['Low', 'Medium', 'High'], at: settings.volume },
            ],
          },
          { head: 'Gameplay', choices: [{ id: 'hints', text: 'Hints', options: ['Show', 'Hide'], at: settings.hints ? 0 : 1 }] },
        ],
        entries: BACK,
      },
      sel,
    );
  }
  private credits() {
    this.go('credits');
    this.turn((this.him ??= new Portrait(this.g)), () => this.menu.show({ credits: CREDITS, entries: BACK }));
  }
  /** A bare page comes over the picture, and when it goes the other one is there. */
  private turn(to: Portrait | null, then: () => void) {
    this.turning = true;
    this.menu.hide();
    this.leaf.style.opacity = '1';
    setTimeout(() => {
      this.portrait = to;
      this.s.page.el.style.visibility = to ? 'hidden' : '';
      this.turning = false;
      then();
      this.leaf.style.opacity = '0';
    }, TURN + 20);
  }
  private ask() {
    this.go('ask');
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
    this.go('menu');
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
    else if (id === 'controls') this.controls();
    else if (id === 'settings') this.settings();
    else if (id === 'credits') this.credits();
    else if (id === 'back') this.back();
    else if (id === 'over') this.s.startOver();
  }
  /** Once for every picture, whether the game runs or not. */
  draw() {
    const now = performance.now(),
      dt = clamp((now - this.last) / 1000, 0, 0.05),
      { menu, g } = this;
    this.last = now;
    if (this.resting && !menu.open && !this.turning && g.rig.high === 1) this.show();
    /* V steers the other way here too, and the page is to stay true */ if (menu.open && this.at === 'controls' && this.how !== this.used) this.controls();
    const to = menu.open || this.turning ? 1 : 0,
      ease = (from: number, to: number, by: number) => (Math.abs(from - to) < by ? to : damp(from, to, 7, dt));
    this.paper = Math.abs(this.paper - to) < 0.002 ? to : damp(this.paper, to, 6, dt);
    const gone = this.wipe ? 1 : 0,
      size = `${innerWidth} ${innerHeight} ${g.pipe.scale}`;
    this.drain = Math.abs(this.drain - gone) < 0.002 ? gone : damp(this.drain, gone, gone ? 2.6 : 5, dt);
    const aim = menu.plan.share;
    /* with no paper there it is simply where it will come */ this.share = menu.open && this.paper > 0.05 && size === this.size ? ease(this.share, aim, 0.0005) : menu.open ? aim : this.share;
    this.still = this.s.paused && menu.open && this.paper === to && this.drain === gone && size === this.size && this.share === aim && this.fitS.to === this.fit.to && this.fitS.s === this.fit.s && now > this.awake;
    this.size = size;
    const { share } = this;
    g.rig.paper = aim;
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
      soon = this.paper < 0.1 ? 1 : 1 - Math.exp(-9 * dt),
      to4 = this.to4.set(b.x, b.y, b.w, b.h);
    /* the way down begins with the paper gone, but the crown is not to flash up */ margin.set(this.paper ? edge : crown < 2 ? 1.6 : 9, this.paper);
    if (this.still && words.clone().sub(to4).length() > 0.001) this.still = false;
    words.lerp(to4, soon);
    sheet.set(b.cap, smooth(0.12, 0.45, dark), crown);
    /* what people say and want ends where the paper begins */ const cut = this.paper ? clamp(1 - edge, 0, 1) : 0;
    this.s.page.clear = 1 - cut;
    this.s.page.el.style.clipPath = cut ? `inset(0 ${(cut * 100).toFixed(2)}% 0 0)` : '';
    /* in a narrow window the paper would lie over him: the picture moves aside until he stands whole beside it */ if (this.title || g.rig.high || !this.paper) g.rig.shift(0, 1);
    else {
      const fresh = !this.fitted,
        now = `${size} ${aim}`;
      if (menu.open && this.fitted !== now) {
        this.fitted = now;
        this.fit = aim > 0.31 ? g.rig.standsBeside(g.hero) : { to: 0, s: 1 };
        this.still = false;
      }
      if (fresh) this.fitS = { ...this.fit };
      this.fitS.to = ease(this.fitS.to, this.fit.to, 0.0005);
      this.fitS.s = ease(this.fitS.s, this.fit.s, 0.0005);
      g.rig.shift(this.fitS.to * this.paper, 1 + (this.fitS.s - 1) * this.paper);
    }
    if (!menu.open) this.fitted = '';
  }
}
