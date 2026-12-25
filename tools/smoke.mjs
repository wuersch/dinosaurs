// Quick start check: opens the game, prints every console message and one state report.
import { chromium } from 'playwright-core';
import { URL_ } from './lib.mjs';
const b = await chromium.launch({ channel: 'chrome', headless: false });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('console', (m) => console.log('console', m.type(), m.text()));
await p.goto(URL_);
await p.waitForFunction(() => window.dbg?.game.frames > 2, null, { timeout: 15000 });
console.log(await p.evaluate(() => window.dbg.report()));
await b.close();
