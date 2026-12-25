import { smooth } from './rng';
/** One day, in hours. People turn in at different times: on the water it is dark sooner than among the camp's fires. */
export const DAWN = 5.2,
  DUSK = { camp: 20.2, swamp: 19.6 };
export const isNight = (clock: number, dusk: number) => clock > dusk || clock < DAWN;
/** 0 by day .. 1 in the dead of night, with twilight between them */
export const darkness = (clock: number) => Math.max(smooth(18.6, 20.6, clock), 1 - smooth(4.8, 6.4, clock));
