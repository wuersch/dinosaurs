// The caves, step by step, for any script that plays them: what a player would do, with a player's hands.
export const STEPS = [16, -75],
  GATE = [18.4, -81.4];
/** Everything from the steps to the mountain. k: go, neck, tap, wait, until, say, see, has, take, loot */
export async function caves(k, { secrets = true } = {}) {
  const den = async () => (await k.see()).s.caves,
    /** bring him where his shadow fits, look at the wall, correct like a person: by what is wrong */ pose = async (
      n,
      x,
      z,
      yaw,
      ny,
    ) => {
      for (let i = 0; i < 5; i++) {
        /* come from the side he should look away from */ await k.go(x - 2.6 * yaw, z, { near: 0.5 });
        await k.go(x, z, { near: 0.35 });
        await k.neck(0, ny + [0, 0.1, -0.1, 0.2, -0.2][i]);
        if (await k.until(async () => (await den()).poses >= n, 4, null)) return k.say(`picture ${n}`);
        await k.neck(0, 0);
      }
      await k.say(`NO picture ${n}, fit ${(await den()).fit}`);
    };
  // the hungry one, and what he has been waiting for
  if (!(await den()).fed) {
    await k.go(...GATE, { near: 0.9, max: 60 });
    await k.neck(0, 0);
    await k.wait(700);
    await k.tap();
    await k.until(() => k.has('bread'), 6, 'him to take the bread');
    await k.say('bread given');
    await k.wait(4200);
  }
  await k.go(20, -91, { max: 30 });
  await k.go(16.6, -98.6, { max: 30 });
  await k.say('in the hall');
  // three pictures
  await pose(1, 13.2, -101.7, -1, 0);
  await pose(2, 19.7, -103.0, 1, 0.6);
  await pose(3, 23.4, -103.3, 1, -0.85);
  await k.wait(1500);
  await k.say('the wall is alive');
  if (secrets) {
    // his nose among the hands
    await k.neck(0, 0);
    await k.go(12.4, -103.8, { near: 0.7 });
    await k.wait(300);
    await k.tap();
    await k.until(async () => (await den()).found.includes('prints'), 4, 'the print of his nose');
    // under the bats, slowly, head up, and still
    await k.go(4.3, -98.6, { sneak: true, near: 0.35 });
    await k.neck(0, 0.75);
    await k.until(async () => (await den()).found.includes('bats'), 14, 'a bat');
    await k.say('bat');
    await k.neck(0, 0);
  }
  // play: walk up and down before the fire until the kitten has forgotten its toy
  for (let i = 0; i < 8 && !(await den()).cat; i++) {
    await k.go(i % 2 ? 17.5 : 23.5, -99.6, { near: 0.8 });
    await k.wait(900);
  }
  await k.say((await den()).cat ? 'kitten' : 'NO kitten');
  for (let i = 0; i < 4 && (await k.see()).s.carry !== 'glow'; i++) {
    const g = await k.thing('glow');
    await k.go(g.x + (i % 2 ? 1.7 : -1.7), g.z + 1.3, { near: 0.5 });
    await k.neck(0, -0.7);
    await k.wait(900);
    await k.tap();
    await k.wait(1200);
  }
  await k.neck(0, 0);
  await k.say((await k.see()).s.carry === 'glow' ? 'has the light' : 'NO light');
  if (secrets) {
    await k.go(32.6, -101.6, {});
    await k.until(async () => (await den()).found.includes('herd'), 8, 'the herd to run');
  }
  await k.go(41.6, -97.0, { near: 0.8 });
  await k.neck(0, -0.2);
  await k.wait(600);
  await k.tap();
  await k.until(() => k.has('way on'), 12, 'him to turn over');
  await k.say('asleep');
  await k.go(61, -100.6, { max: 40 });
  await k.until(() => k.has('volcano'), 14, 'the mountain');
  await k.say('volcano');
}
/** The bath: stand still in the first spring until it is just right. */
export async function bath(k) {
  await k.go(11.6, -72.2, { max: 60, near: 0.8 });
  await k.neck(0, 0);
  await k.until(async () => (await k.see()).s.caves.found.includes('bath'), 10, 'the bath');
  await k.say('bath');
}
