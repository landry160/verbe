// Écrans d'ouverture de Verbe installé sur iPhone et iPad (même recette que Cap, Cursus et Lucide) : sans une image à la
// taille exacte de l'écran, iOS montre une page blanche au lancement de l'app installée. Android fabrique le sien
// (icône + nom + background_color du manifeste).
//
// Ce script fait les deux moitiés, pour qu'une seule liste existe :
//   1. public/ecrans/verbe-<largeur>x<hauteur>-<clair|sombre>.png : le logo, « Verbe » et la devise, sur le fond de l'app ;
//   2. les liens apple-touch-startup-image dans src/verbe.html, entre les deux repères ci-dessous.
// À relancer si le logo, les couleurs ou la liste changent, puis « npm run build » (la page app/verbe.html).
// Ces images ne servent qu'au web : l'installateur Windows les laisse de côté (package.json, build.files).
//
//   node outils/ecrans-ouverture.mjs
import { readFileSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const racine = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** [largeur, hauteur] en points CSS, densité de pixels (portrait). */
export const ECRANS = [
  // iPhone
  [440, 956, 3], [420, 912, 3], [402, 874, 3], [430, 932, 3], [393, 852, 3], [428, 926, 3], [390, 844, 3],
  [375, 812, 3], [414, 896, 3], [414, 896, 2], [414, 736, 3], [375, 667, 2], [320, 568, 2],
  // iPad
  [1032, 1376, 2], [1024, 1366, 2], [834, 1210, 2], [834, 1194, 2], [820, 1180, 2], [834, 1112, 2], [810, 1080, 2],
  [768, 1024, 2], [744, 1133, 2],
];
export const fichierEcran = (w, h, r, t) => `ecrans/verbe-${w * r}x${h * r}-${t}.png`;

// Mêmes fonds que l'app (background_color du manifeste, thème clair et sombre).
const THEMES = {
  clair: { fond: '#FAF7F3', encre: '#1C1714', discret: '#74685F', media: 'light' },
  sombre: { fond: '#100C0A', encre: '#F4EEE9', discret: '#A59589', media: 'dark' },
};
// Le logo de Verbe (les cinq barres en V de icons/icon-512.png), en vectoriel.
const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#AF6318"/><stop offset="1" stop-color="#8A4418"/></linearGradient></defs><rect width="64" height="64" rx="14" fill="url(#g)"/><g fill="#fff"><rect x="14.5" y="15.5" width="5" height="33" rx="2.5"/><rect x="22" y="22.5" width="5" height="26" rx="2.5"/><rect x="29.5" y="29.5" width="5" height="19" rx="2.5"/><rect x="37" y="22.5" width="5" height="26" rx="2.5"/><rect x="44.5" y="15.5" width="5" height="33" rx="2.5"/></g></svg>';

const REPERE_DEBUT = "<!-- écrans d'ouverture iPhone / iPad (outils/ecrans-ouverture.mjs) -->";
const REPERE_FIN = "<!-- /écrans d'ouverture -->";

const liens = () => ECRANS.flatMap(([w, h, r]) => Object.entries(THEMES).map(([t, th]) =>
  `<link rel="apple-touch-startup-image" href="${fichierEcran(w, h, r, t)}" media="(prefers-color-scheme: ${th.media}) and (device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)">`));

// Exécuté directement (pas importé par un test) : fabrique les images et met les liens dans la page.
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const inter = readFileSync(join(racine, 'public', 'fonts', 'inter-latin.woff2')).toString('base64');
  const page = (t) => `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;src:url(data:font/woff2;base64,${inter}) format("woff2");font-weight:100 900;font-display:block}
html,body{margin:0;height:100%;background:${t.fond}}
body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(14px,3.2vmin,26px);
  font-family:Inter,system-ui,sans-serif;-webkit-font-smoothing:antialiased;padding-bottom:6vh;box-sizing:border-box}
.ico{width:clamp(96px,25vmin,176px);filter:drop-shadow(0 14px 26px rgba(182,95,39,.30))}
.ico svg{width:100%;height:auto;display:block}
h1{margin:0;color:${t.encre};font-weight:900;letter-spacing:-.035em;font-size:clamp(34px,9vmin,60px);line-height:1}
p{margin:0;color:${t.discret};font-weight:800;letter-spacing:.2em;text-transform:uppercase;font-size:clamp(11px,2.6vmin,16px)}
</style></head><body><div class="ico">${LOGO}</div><h1>Verbe</h1><p>Parle. C’est écrit.</p></body></html>`;

  const navigateur = await chromium.launch({ executablePath: process.env.CHROME || undefined, headless: true });
  mkdirSync(join(racine, 'public', 'ecrans'), { recursive: true });
  let total = 0;
  for (const [w, h, r] of ECRANS) {
    const ctx = await navigateur.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: r });
    const p = await ctx.newPage();
    for (const [nom, t] of Object.entries(THEMES)) {
      await p.setContent(page(t), { waitUntil: 'load' });
      await p.evaluate(() => document.fonts.ready);
      const sortie = join(racine, 'public', fichierEcran(w, h, r, nom));
      await p.screenshot({ path: sortie });
      total += statSync(sortie).size;
    }
    await ctx.close();
  }
  await navigateur.close();

  const fichierPage = join(racine, 'src', 'verbe.html');
  const html = readFileSync(fichierPage, 'utf8');
  const bloc = `${REPERE_DEBUT}\n${liens().join('\n')}\n${REPERE_FIN}`;
  const i = html.indexOf(REPERE_DEBUT), j = html.indexOf(REPERE_FIN);
  let neuf;
  if (i >= 0 && j > i) neuf = html.slice(0, i) + bloc + html.slice(j + REPERE_FIN.length);
  else {
    const ancre = '<meta name="apple-mobile-web-app-title" content="Verbe">';
    if (!html.includes(ancre)) throw new Error(`ecrans-ouverture : « ${ancre} » introuvable dans src/verbe.html`);
    neuf = html.replace(ancre, `${ancre}\n${bloc}`);
  }
  writeFileSync(fichierPage, neuf);
  console.log(`${ECRANS.length * 2} écrans d'ouverture dans public/ecrans (${Math.round(total / 1024)} Ko) ; liens à jour dans src/verbe.html`);
}
