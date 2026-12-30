import * as THREE from 'three';
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Game } from '../main';
import { Bus } from '../core/events';
import { Rng } from '../core/rng';
import { Hero } from '../hero/hero';
import { HIM } from '../ui/menu';
/** He on the page Credits: a second one of him with bones of his own, so that the one in the game stays exactly as he stands. Plain paper, always the same light, seen from the side and from level with him. */
const HOUR = 10,
  /** level ground in the middle of the clearing, where nothing is drawn */ AT = { x: 0, z: 0.5 },
  /** metres: how long he is from tail to nose with some room, how high, and how far off he is seen from */ LONG = HIM.long,
  HIGH = 4.1,
  FAR = 60,
  /** radians that the eye is above him: just enough to tell the near legs from the far ones */ ABOVE = 0.045;
/** where he looks, one after the other: how far to the side, how far up; and for how long, s. Mostly he just stands there */
const LOOKS: [number, number, number, number][] = [
  [0, 0, 5, 8],
  [-1, 2, 2.4, 3.6],
  [0, 0, 4, 7],
  [0.2, 8, 2.2, 3.4],
  [0, 0, 5, 9],
  [-0.45, -9, 2.4, 3.6],
  [0, 0, 4, 7],
  [-0.75, 5, 2.2, 3.4],
];
export class Portrait {
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(5, 1, 1, 200);
  readonly hero: Hero;
  private rng = new Rng(5);
  private i = 0;
  private left = 2.5;
  constructor(g: Game) {
    const body = clone(g.body) as THREE.Group;
    /* he poses as himself */ body.getObjectByName('Wig')?.removeFromParent();
    this.hero = new Hero(body, new Bus(), new Rng(9));
    g.dress(body, this.hero, this.scene);
    this.hero.teleport(AT.x, AT.z, Math.PI / 2);
    this.frame(false);
    for (let i = 0; i < 90; i++) this.step(1 / 60);
  }
  step(dt: number) {
    if ((this.left -= dt) < 0) {
      this.i = (this.i + 1) % LOOKS.length;
      const [side, up, a, b] = LOOKS[this.i]!;
      this.left = this.rng.range(a, b);
      this.hero.lookTo(side, up);
    }
    this.hero.eyeTo.copy(this.cam.position);
    this.hero.update(dt, { moveX: 0, moveY: 0, run: false, sneak: false, neckX: 0, neckY: 0, camX: 0, camD: 0, act: false, own: true }, 0);
  }
  /** upright: he stands above the words instead of beside them; else on the line that lies at `ground` from the top, and `tall`, both in parts of the window */
  private frame(upright: boolean, ground = 0.73, tall = 0.52) {
    const { cam } = this,
      aspect = innerWidth / innerHeight,
      /* metres that the window is high */ H = upright ? Math.max(HIGH / 0.33, LONG / (0.86 * aspect)) : Math.max(HIM.tall / tall, LONG / (0.42 * aspect)),
      x = AT.x + (upright ? 0 : (0.5 - 0.265) * H * aspect),
      y = this.hero.pos.y + (upright ? -0.07 : ground - 0.507) * H;
    cam.fov = (2 * Math.atan(H / 2 / FAR) * 180) / Math.PI;
    cam.aspect = aspect;
    cam.position.set(x, y + Math.sin(ABOVE) * FAR, AT.z + Math.cos(ABOVE) * FAR);
    cam.lookAt(x, y, AT.z);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }
  render(g: Game, upright: boolean, { ground, tall }: { ground: number; tall: number }) {
    this.frame(upright, ground, tall);
    g.pipe.portrait(this.scene, this.cam, HOUR);
  }
}
