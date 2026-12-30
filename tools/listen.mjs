// Opens the listening page: the candidates side by side, every sound with a button, and every place by day and by night. Uses the dev server that runs, or starts one. usage: npm run listen
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { preview } from './freesound.mjs';
/* the candidates' previews are not in git: fetched when one is missing */ for (const e of JSON.parse(readFileSync(new URL('../src/dev/candidates.json', import.meta.url), 'utf8')).entries) for (const s of e.sounds) await preview(s);
const url = process.env.URL ?? 'http://localhost:5173/',
  up = () => fetch(url + 'listen.html').then((r) => r.ok, () => false);
if (!(await up())) {
  spawn('npx', ['vite', '--port', new URL(url).port, '--strictPort'], { stdio: 'inherit' });
  while (!(await up())) await new Promise((r) => setTimeout(r, 200));
}
spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url + 'listen.html'], { stdio: 'ignore' });
console.log(url + 'listen.html');
