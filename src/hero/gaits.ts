/** Locomotion is data. Offsets are footfall phases for FL FR HL HR; duty = share of the cycle a foot stays down. */
export interface Gait {
  speed: number;
  stride: number;
  duty: number;
  lift: number;
  bob: number;
  sway: number;
  pitch: number;
  crouch: number;
  off: [number, number, number, number];
  neck: number;
  lid: number;
  turn: number;
}
export const GAITS = {
  idle: {
    speed: 0,
    stride: 0.9,
    duty: 0.75,
    lift: 0.16,
    bob: 0.0,
    sway: 0.0,
    pitch: 0,
    crouch: 0.02,
    off: [0.25, 0.75, 0, 0.5],
    neck: 0,
    lid: 0,
    turn: 2.0,
  },
  sneak: {
    speed: 1.15,
    stride: 1.02,
    duty: 0.68,
    lift: 0.25,
    bob: 0.06,
    sway: 0.07,
    pitch: 0.05,
    crouch: 0.11,
    off: [0.5, 0.0, 0, 0.5],
    neck: -0.42,
    lid: -0.03,
    turn: 2.0,
  },
  walk: {
    speed: 2.3,
    stride: 1.22,
    duty: 0.62,
    lift: 0.18,
    bob: 0.065,
    sway: 0.115,
    pitch: 0.0,
    crouch: 0.0,
    off: [0.25, 0.75, 0, 0.5],
    neck: 0,
    lid: 0,
    turn: 2.5,
  },
  // body, neck and foot arcs of the run are hand-posed in run.ts; only timing lives here
  run: {
    speed: 5.0,
    stride: 2.85,
    duty: 0.34,
    lift: 0.3,
    bob: 0,
    sway: 0.05,
    pitch: 0.0,
    crouch: 0.03,
    off: [0.24, 0.14, 0.66, 0.57],
    neck: -0.3,
    lid: 0,
    turn: 2.9,
  },
} satisfies Record<string, Gait>;
export type GaitName = keyof typeof GAITS;
