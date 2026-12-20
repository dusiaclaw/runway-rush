// Renders tools/icon.html into the PNG icons in icons/. Needs Playwright and Python Pillow.
// Usage: node tools/make_icons.js
const {chromium} = require('playwright');
const path = require('path'), fs = require('fs'), {execFileSync} = require('child_process');
(async () => {
  const root = path.join(__dirname, '..'), out = path.join(root, 'icons');
  fs.mkdirSync(out, {recursive: true});
  const b = await chromium.launch();
  const p = await b.newPage({viewport: {width: 1024, height: 1024}});
  for (const [q, name] of [['', 'icon-1024.png'], ['?mask=1', 'maskable-1024.png']]) {
    await p.goto('file://' + path.join(__dirname, 'icon.html') + q);
    await (await p.$('#icon')).screenshot({path: path.join(out, name), omitBackground: true});
  }
  await b.close();
  execFileSync('python3', ['-c', `
from PIL import Image
d='${out}'
a=Image.open(d+'/icon-1024.png'); m=Image.open(d+'/maskable-1024.png')
for s in (512,192,32): a.resize((s,s),Image.LANCZOS).save(f'{d}/icon-{s}.png',optimize=True)
for s in (512,192): m.resize((s,s),Image.LANCZOS).save(f'{d}/maskable-{s}.png',optimize=True)
m.convert('RGB').resize((180,180),Image.LANCZOS).save(d+'/apple-touch-icon.png',optimize=True)
`]);
})();
