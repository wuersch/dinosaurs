// Puts any pictures side by side in one sheet, no game needed. usage: pics out.jpg cols width a.png[=label] b.png ...
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';
const [out, cols, width, ...list] = process.argv.slice(2),
  browser = await chromium.launch({ channel: 'chrome' }),
  p = await browser.newPage({ viewport: { width: +width, height: 400 } });
await p.setContent(
  `<body style="margin:0;background:#333;font:13px sans-serif;color:#fff"><div id=g style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;padding:4px"></div></body>`,
);
for (const f of list) {
  const [file, label = file.split('/').pop()] = f.split('='),
    data = 'data:image/png;base64,' + readFileSync(file).toString('base64');
  await p.evaluate(
    async ([data, label]) => {
      const f = document.createElement('figure'),
        i = new Image();
      f.style.margin = 0;
      i.style.cssText = 'width:100%;display:block';
      i.src = data;
      await i.decode();
      f.append(i, label);
      document.getElementById('g').append(f);
    },
    [data, label],
  );
}
await p.screenshot({ path: out, fullPage: true, type: /jpg$/.test(out) ? 'jpeg' : 'png' });
console.log('wrote', out);
await browser.close();
