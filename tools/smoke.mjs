import { chromium } from 'playwright-core';
const b = await chromium.launch({ channel: 'chrome', headless: false });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
p.on('console', m => console.log('console', m.type(), m.text()));
await p.goto('http://localhost:5173/');
await p.waitForFunction(() => window.info, null, { timeout: 15000 });
console.log(await p.evaluate(() => window.info));
await b.close();
