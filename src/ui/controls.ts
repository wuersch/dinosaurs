import { KEYS, type Does } from '../core/input';
import { unwritten } from './hand';
import type { PadPart } from './pad';
/** What is printed on the keys. The game goes by their places, and on a German keyboard the one called KeyZ says Y. Chrome tells; elsewhere every key says it when it is pressed. */
const printed = new Map<string, string>();
const learn = (code: string, says: string) => {
  const s = says.toUpperCase();
  if (/^Key/.test(code) && s.length === 1 && !unwritten(s).length) printed.set(code, s);
};
type Layout = { getLayoutMap?: () => Promise<Iterable<[string, string]>> };
(navigator as { keyboard?: Layout }).keyboard
  ?.getLayoutMap?.()
  .then((m) => [...m].forEach(([c, s]) => learn(c, s)))
  .catch(() => {});
addEventListener('keydown', (e) => e.altKey || learn(e.code, e.key), { capture: true });
const cap = (code: string) => printed.get(code) ?? { Escape: 'Esc', ShiftLeft: 'Shift' }[code] ?? code.replace(/^Key/, '');
export interface KeyRow {
  /** drawn as keys */ keys: string[];
  /** buttons of a gamepad, drawn */ pad?: PadPart[];
  /** written where a key would be: what is not on the keyboard */ hand?: string;
  does: string;
}
export interface KeyGroup {
  head: string;
  /** another way to do the same */ or?: string;
  rows: KeyRow[];
}
/** the same for a gamepad (PAD in core/input.ts) */
function onPad(xbox: boolean): KeyGroup[] {
  const row = (does: string, ...pad: PadPart[]): KeyRow => ({ keys: [], pad, does });
  return [
    { head: 'Walking', rows: [row('up, down, left, right', 'padWalk'), row('run', 'padRun'), row('sneak, click again to stop', 'padSneak', 'padL3')] },
    { head: 'Neck', rows: [row('where his head goes', 'padNeck')] },
    { head: 'Mouth', rows: [row('interact with things', 'padMouth', 'padCross')] },
    { head: 'Looking round', or: 'or the cross', rows: [row('turn the view', 'padCamL', 'padCamR')] },
    { head: 'Menu', or: xbox ? 'or B, to go back' : 'or circle, to go back', rows: [row('open the menu, go back', 'padMenu')] },
  ];
}
/** Everything the player can press, as it is right now. What gives away the story or a secret is not told here: nothing about the wig, the friend, the warm pool and the wall of hands. */
export function controls(q: { /** steered from his point of view, not by the screen */ own: boolean; touch: boolean; /** a gamepad was used last */ pad: boolean; xbox: boolean }): KeyGroup[] {
  if (q.pad) return onPad(q.xbox);
  const k = (...what: Does[]) => what.map((w) => cap(KEYS[w][0]));
  return [
    {
      head: 'Walking',
      or: 'or the arrow keys',
      rows: [
        ...(q.own
          ? [
              { keys: k('ahead', 'back'), does: 'ahead, back' },
              { keys: k('left', 'right'), does: 'turn left, right' },
            ]
          : [
              { keys: k('ahead', 'back'), does: 'up, down the screen' },
              { keys: k('left', 'right'), does: 'left, right' },
            ]),
        { keys: k('run'), does: 'run' },
        { keys: k('sneak'), does: 'sneak' },
        { keys: k('steer'), does: 'toggle control scheme' },
      ],
    },
    {
      head: 'Neck',
      rows: [
        { keys: [], hand: q.touch ? 'Finger' : 'Mouse', does: 'where his head goes' },
        { keys: k('neckUp', 'neckDown'), does: 'up, down' },
        { keys: k('neckLeft', 'neckRight'), does: 'left, right' },
      ],
    },
    {
      head: 'Mouth',
      or: q.touch ? 'or Enter' : 'or click, or Enter',
      rows: [
        /* no more than that: what it does where is for the player to find (user, 2026-12-28) */ { keys: k('mouth'), does: 'interact with things' },
      ],
    },
    {
      head: 'Looking round',
      or: q.touch ? undefined : 'or the right mouse button',
      rows: [{ keys: k('camLeft', 'camRight'), does: 'turn the view' }],
    },
    { head: 'Menu', or: 'or Space, to open it', rows: [{ keys: [cap('Escape')], does: 'open the menu, go back' }] },
  ];
}
