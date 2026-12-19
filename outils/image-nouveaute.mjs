// Image des nouveautés : une page de Verbe dans un navigateur neuf (aucune vraie donnée), clair et sombre, WebP ≤ 80 Ko.
//   npm run build && node outils/image-nouveaute.mjs file:///…/app/verbe.html public/nouveautes/0.9.0
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const [page_, sortie] = process.argv.slice(2);
const nav = await chromium.launch();
for (const theme of ['clair', 'sombre']) {
  const ctx = await nav.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, colorScheme: theme === 'sombre' ? 'dark' : 'light', locale: 'fr-CA' });
  await ctx.addInitScript(() => {
    localStorage.setItem('verbe.reglages.v1', JSON.stringify({ provider: 'groq', keys: { groq: 'gsk_demo' }, floating: false, scV: 2, fixV: 1, posV: 1, micWarm: '120' }));
    localStorage.setItem('verbe.nouveautes', '9.9.9'); localStorage.setItem('verbe.nv.vu', JSON.stringify('9.9.9'));
  });
  const p = await ctx.newPage();
  await p.goto(page_ + '#reglages/micro');
  await p.waitForSelector('[data-setting="micWarm"]', { state: 'visible' });
  await p.addStyleTag({ content: '#dock,.nv-pastille,[class*="toast"]{display:none!important} *{animation:none!important;transition:none!important}' });
  await p.waitForTimeout(800);
  const row = await p.locator('[data-setting="micWarm"]').boundingBox();
  const png = await p.screenshot();
  const res = await p.evaluate(async ({ b64, row }) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const c = new OffscreenCanvas(1280, 800); c.getContext('2d').drawImage(img, 0, 0, 1280, 800);
    for (let q = 0.9; q > 0.3; q -= 0.05) { const b = await c.convertToBlob({ type: 'image/webp', quality: q }); if (b.size <= 80000) { const u = new Uint8Array(await b.arrayBuffer()); return { data: Array.from(u), q, x: (row.x + row.width / 2) / 12.8, y: (row.y + row.height / 2) / 8 }; } }
  }, { b64: png.toString('base64'), row });
  writeFileSync(`${sortie}/micro-pret-${theme}.webp`, Buffer.from(res.data));
  console.log(theme, Math.round(res.data.length / 1024) + ' Ko', 'repère', res.x.toFixed(1), res.y.toFixed(1));
  await ctx.close();
}
await nav.close();
