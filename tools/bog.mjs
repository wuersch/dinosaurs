// What slice and swamp both do in the water: three pups to their mother, and the egg she gives up for them. Real keys and mouse, like everything that uses bot.mjs.
import { LANDING, SHORE as WAITS, SWAMP } from '../src/world/lines.ts';
export const at = (x, z) => [SWAMP.x + x, SWAMP.z + z],
  CROC = at(0.6, -11.6),
  TRAPS = [at(-7.2, 10.4), at(5.4, 0.6), at(9.2, -6.0)],
  GATE = [LANDING.x, LANDING.z],
  SHORE = [WAITS.x, WAITS.z];
/** what a person does who has understood the net: head under while it is in the air, up again to breathe */
export const dodger = (neck) => {
  let low = null;
  const f = async (s) => {
    const q = s.s.swamp,
      d = Math.hypot(q.fisher.x - s.x, q.fisher.z - s.z),
      duck = (['aim', 'throw', 'hunt', 'alarm'].includes(q.fisher.mood) && d < 11 && q.breath > 0.12) || (low && q.breath > 0.25),
      y = duck ? -1 : 0;
    if (y !== low) {
      low = y;
      await neck(0, y);
    }
  };
  f.reset = () => {
    low = null;
  };
  return f;
};
/** o: { go, neck, tap, wait, until, calm, say, see, has } of the script that calls */
export async function pups({ go, neck, tap, wait, until, calm, say, see, has }) {
  const sw = async () => (await see()).s.swamp;
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 6 && !(await sw()).pups[k]; i++) {
      const [x, z] = TRAPS[k];
      await go(x - 0.4 + ((i % 3) - 1) * 0.5, z - 1.2, { near: 0.5 });
      await calm();
      await neck(0, -1);
      if (!(await until(async () => (await sw()).under, 4, 'being under'))) continue;
      await tap();
      await wait(1500);
      await neck(0, 0.2);
      await wait(1200);
    }
    await say((await sw()).pups[k] ? `pup ${k + 1} free` : `pup ${k + 1} NOT free`);
  }
  for (let i = 0; i < 4 && !(await has('egg free')); i++) {
    await go(CROC[0], CROC[1] + 4.6, { near: 1 });
    await neck(0, 0.2);
    await until(() => has('egg free'), 12, 'the egg');
  }
  await say((await has('egg free')) ? 'egg free' : 'NO egg');
}
