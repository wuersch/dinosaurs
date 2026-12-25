// Side-by-side sheet. usage: compare outName tagA tagB shot,shot
import { sheet, readFileSync } from './lib.mjs';
import { chromium } from 'playwright-core';
const [out, a, b, list] = process.argv.slice(2),
  br = await chromium.launch({ channel: 'chrome' });
await sheet(
  br,
  list.split(',').flatMap((n) => [a, b].map((t) => ({ png: readFileSync(`captures/${t}/${n}.png`), label: `${t} / ${n}` }))),
  2,
  `captures/${out}.png`,
  1900,
);
await br.close();
