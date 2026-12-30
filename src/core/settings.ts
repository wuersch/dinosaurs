/** What the player has chosen in the menu. It belongs to the player and not to a game: it has a key of its own, and starting over leaves it alone. */
export interface Settings {
  /** anti-aliasing, so many samples a pixel */ aa: 2 | 4;
  /** the pointer at the margin, his thoughts about what to do next, and key prompts all the time */ hints: boolean;
  /** off is silent, and nothing is worked out */ sound: boolean;
  /** low, medium, high */ volume: 0 | 1 | 2;
}
const KEY = 'sauropod.settings',
  /** until 2026-12-28 the hints were called the easy game and had this key: whoever had it on keeps his hints */ EASY = 'sauropod.easy';
const read = (): Settings => {
  let s: Partial<Record<keyof Settings, unknown>> = {},
    easy = false;
  try {
    easy = localStorage.getItem(EASY) === '1';
    s = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {};
  } catch {
    /* private window, or not ours */
  }
  return { aa: s.aa === 4 ? 4 : 2, hints: typeof s.hints === 'boolean' ? s.hints : easy, sound: s.sound !== false, volume: s.volume === 0 || s.volume === 2 ? s.volume : 1 };
};
export const settings: Readonly<Settings> = read();
const heard: (() => void)[] = [];
/** for whoever has to do something when a setting changes; who only reads them needs nothing */ export const onSetting = (f: () => void) => heard.push(f);
export function change(to: Partial<Settings>) {
  Object.assign(settings, to);
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
    localStorage.removeItem(EASY);
  } catch {
    /* private window: it holds until the page is closed */
  }
  for (const f of heard) f();
}
