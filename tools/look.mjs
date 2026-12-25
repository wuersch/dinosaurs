// Any view of the running game, staged: look <out.png> <query> <js to run> [seconds of play after it]
import { open } from './lib.mjs';
const [out, query, js, secs = '1'] = process.argv.slice(2),
  { browser, page, errors } = await open({ query });
await page.evaluate(js);
await page.waitForTimeout(+secs * 1000);
await page.screenshot({ path: out });
console.log(errors.length, errors.join('\n').slice(0, 3000));
await browser.close();
