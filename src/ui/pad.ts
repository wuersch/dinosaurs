import type { Icon, Pen2 } from './icons';
/** The buttons of a gamepad as pictures, in the same 100 x 100 box as every icon. */
export type PadPart = Extract<Icon, `pad${string}`>;
type Draw = (g: Pen2) => void;
const PAPER = '#efe4c6';
/** whose pad it is; only the names on the buttons differ */ export const names = { xbox: false };
const says = (ps: string, xbox: string) => (names.xbox ? xbox : ps);
const shape =
  (d: string, t: () => string, y: number, size = 38): Draw =>
  (g) => {
    g.wash(PAPER, d);
    g.ink(d, 4.2);
    g.text(t(), 50, y, size);
  };
const round = (x: number, y: number, r: number) =>
  `M${x} ${y - r}C${x + r * 0.58} ${y - r} ${x + r} ${y - r * 0.55} ${x + r} ${y}C${x + r} ${y + r * 0.57} ${x + r * 0.55} ${y + r} ${x} ${y + r}C${x - r * 0.57} ${y + r} ${x - r} ${y + r * 0.55} ${x - r} ${y}C${x - r} ${y - r * 0.56} ${x - r * 0.55} ${y - r} ${x} ${y - r}Z`;
const TRIGGER = 'M20 86L16 44Q18 12 50 10Q82 12 84 44L80 86Q50 94 20 86Z',
  BUMPER = 'M6 66Q6 38 30 33Q50 29 70 33Q94 38 94 66Q50 76 6 66Z';
const stick =
  (t: string): Draw =>
  (g) => {
    g.wash(PAPER, round(50, 50, 28));
    g.ink(round(50, 50, 43), 3.4);
    g.ink(round(50, 50, 28), 4.4);
    g.text(t, 50, 52, 34);
  };
/** seen from the side, and pushed in */ const click: Draw = (g) => {
  const cap = 'M18 48Q50 38 82 48L78 64Q50 70 22 64Z';
  g.wash(PAPER, cap);
  g.ink(cap + 'M41 67L39 82M59 67L61 82M10 86Q50 78 90 86', 4.2);
  g.ink('M50 6L50 32M39 22L50 33L61 22', 5);
};
const cross: Draw = (g) => {
  g.wash(PAPER, round(50, 50, 40));
  g.ink(round(50, 50, 40), 4.2);
  if (names.xbox) g.text('A', 50, 52, 46);
  else g.ink('M35 35L65 65M65 35L35 65', 6);
};
const options: Draw = (g) => {
  const p = 'M36 14Q50 8 64 14L64 86Q50 92 36 86Z';
  g.wash(PAPER, p);
  g.ink(p, 4.2);
  g.ink('M43 38L57 38M43 50L57 50M43 62L57 62', 4);
};
/** each button in its own shape (user, 2026-12-29) */ export const PADS: Record<PadPart, Draw> = {
  padMouth: shape(TRIGGER, () => says('R2', 'RT'), 54),
  padRun: shape(TRIGGER, () => says('L2', 'LT'), 54),
  padCamL: shape(BUMPER, () => says('L1', 'LB'), 52, 32),
  padCamR: shape(BUMPER, () => says('R1', 'RB'), 52, 32),
  padCross: cross,
  padWalk: stick('L'),
  padNeck: stick('R'),
  padSneak: click,
  /** stands next to it: its name (user, 2026-12-29) */ padL3: (g) => g.text(says('L3', 'LS'), 36, 56, 46),
  padMenu: options,
};
