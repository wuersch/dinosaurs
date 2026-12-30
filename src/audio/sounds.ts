import takes from './takes.json';
/** Every sound of the game: a recording from freesound.org, CC0 but for two. Which one, by whom and what was done to it is in docs/SOUND.md. */
export interface Sound {
  /** for the listening page */ is: string;
  /** in public/sound */ file: string;
  /** where in the file each take of it begins, and how long it is, seconds */ takes: readonly (readonly number[])[];
  /** how loud its loudest 0.4 s are at `near` metres or closer, LUFS */ level: number;
  near: number;
  /** how loud the file itself is, as tools/cut.mjs made it, LUFS */ cut: number;
}
const of = (file: keyof typeof takes, is: string, level: number, near: number, a = 0, b = 99): Sound => ({ is, level, near, cut: takes[file].level, file: takes[file].file, takes: takes[file].takes.slice(a, b) });
export const SOUNDS = {
  'step.grass': of('step-grass', 'his foot on grass, earth and mud', -28, 6),
  'step.forest': of('step-forest', 'his foot in the undergrowth', -29, 6),
  'step.stone': of('step-stone', 'his foot on rock and in the hall', -31, 6),
  'step.shallow': of('step-shallow', 'his foot in shallow water', -30, 6),
  'step.wade': of('step-wade', 'wading, up to the belly', -29, 6),
  rustle: of('rustle', 'pushing through plants', -33, 6),
  'jungle.day': of('jungle-day', 'the jungle by day', -41, 1, 0, 1),
  bird: of('jungle-day', 'one bird, now and then', -36, 14, 1),
  'jungle.night': of('jungle-night', 'the jungle by night', -42, 1),
  frog: of('frog', 'a frog in the swamp', -31, 5),
  rumble: of('rumble', 'the volcano', -27, 45),
  fire: of('fire', 'a camp fire', -35, 2.5),
  meow: of('meow', 'the kitten has caught his shadow', -27, 7),
  laugh: of('laugh', 'the children in the hall', -30, 6),
  fall: of('crack', 'the burnt trunk breaks and falls', -26, 9, 0, 1),
  crack: of('crack', 'the totem cracks and leans', -26, 9, 1),
  /* click and plop are nearly all top: the files stay 3 to 4 dB below what cut.mjs aims at, and that is added here */ click: of('click', 'something is chosen in the menu', -32, 6),
  tick: of('click', 'from one line of the menu to the next', -42, 6),
  grab: of('click', 'his mouth takes something', -28, 6),
  place: of('plop', 'his mouth lets go of it', -29, 6),
  snore: of('snore', 'he sleeps at last', -30, 6),
  splash: of('splash', 'the fisherman goes into the water', -24, 8),
  chase: of('chase', 'a caveman who starts after him', -24, 7),
  drum: of('drum', 'the drum of the camp', -24, 25.5),
} satisfies Record<string, Sound>;
export type Name = keyof typeof SOUNDS;
