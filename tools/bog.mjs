// What slice and swamp both do in the water: three tadpoles to their mother, and the egg she gives up for them. Real keys and mouse, like everything that uses bot.mjs.
export const at = (x, z) => [46.5 + x, -15.4 + z],
  TOAD = at(0.6, -11.6),
  TRAPS = [at(-7.2, 10.4), at(5.4, 0.6), at(9.2, -6.0)],
  GATE = at(-17.6, 5.6),
  SHORE = at(-18.4, 4.6);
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
export async function tadpoles({ go, neck, tap, wait, until, calm, say, see, has }) {
  const sw = async () => (await see()).s.swamp;
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 6 && !(await sw()).tads[k]; i++) {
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
    await say((await sw()).tads[k] ? `tadpole ${k + 1} free` : `tadpole ${k + 1} NOT free`);
  }
  for (let i = 0; i < 4 && !(await has('egg free')); i++) {
    await go(TOAD[0], TOAD[1] + 4.6, { near: 1 });
    await neck(0, 0.2);
    await until(() => has('egg free'), 12, 'the egg');
  }
  await say((await has('egg free')) ? 'egg free' : 'NO egg');
}
/** the egg into the mouth and out to the friend; nets on the way send it back to her, so it may take more than one go */
export async function egg({ go, neck, tap, wait, until, say, see, has }) {
  const carry = async () => (await see()).s.carry;
  for (let i = 0; i < 6 && !(await has('favor')); i++) {
    for (let j = 0; j < 4 && (await carry()) !== 'stone'; j++) {
      await go(TOAD[0] - 1.2 + 0.4 * j, TOAD[1] + 4.4, { near: 0.6 });
      await neck(0, -0.4);
      await wait(900);
      await tap();
      await wait(1300);
    }
    await say((await carry()) === 'stone' ? 'has the egg' : 'could not take the egg');
    await neck(0, 0);
    await go(...SHORE, { near: 1.2, max: 40 });
    if ((await carry()) !== 'stone') {
      await say('lost the egg on the way');
      continue;
    }
    await until(
      async () => {
        const s = await see();
        return ['follow', 'wait', 'ask'].includes(s.friend.mode) && Math.hypot(s.friend.x - s.x, s.friend.z - s.z) < 4.5;
      },
      30,
      'the friend',
    );
    await tap();
    await wait(1500);
  }
  await say((await has('favor')) ? 'favor done' : 'favor NOT done');
}
