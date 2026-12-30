// Opens the listening page: every sound with a button, and every place by day and by night. Uses the dev server that runs, or starts one. usage: npm run listen
import { spawn } from 'node:child_process';
const url = process.env.URL ?? 'http://localhost:5173/',
  up = () => fetch(url + 'listen.html').then((r) => r.ok, () => false);
if (!(await up())) {
  spawn('npx', ['vite', '--port', new URL(url).port, '--strictPort'], { stdio: 'inherit' });
  while (!(await up())) await new Promise((r) => setTimeout(r, 200));
}
spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url + 'listen.html'], { stdio: 'ignore' });
console.log(url + 'listen.html');
