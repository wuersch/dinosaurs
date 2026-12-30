/** Every sound of the game: a recording from freesound.org under CC0. Which one, by whom and what was done to it is in docs/SOUND.md. */
export interface Sound {
  /** for the listening page */ is: string;
  /** in public/sound; more than one are takes of the same thing */ files: string[];
  /** how loud its loudest 0.4 s are at `near` metres or closer, LUFS */ level: number;
  near: number;
}
/* the made-up ones are gone (Michael, 2026-12-30), the recordings are being chosen on the listening page */ export const SOUNDS: Record<string, Sound> = {};
export type Name = string;
