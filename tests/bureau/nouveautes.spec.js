// Le coin d'aide « ? » dans l'app Windows (module « nouveautes ») : la page s'ouvre en file://, où fetch ne lit pas un
// fichier : les nouveautés viennent du fichier importé dans la page. « Signaler » passe par l'app (origine
// « app://verbe ») vers une boîte locale (--tickets-test), jamais vers le portail. Pas d'accueil à l'installation.
// L'app tourne dans un profil à part ; aucune dictée, aucun collage.
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { test, expect, _electron: electron } = require('@playwright/test');

const RACINE = path.join(__dirname, '..', '..');
const VERSION = require(path.join(RACINE, 'package.json')).version;
const FICHIER = require(path.join(RACINE, 'src', 'nouveautes', 'nouveautes.json'));

test.describe.configure({ mode: 'serial' });

let app;
let principale;
let profil;
let boite;
const recus = [];
const erreurs = [];

const pret = page => page.waitForFunction(() => window.Verbe && window.Verbe.Settings);
const aide = () => principale.locator('.nv-aide-btn[data-visite="aide"]');
/* « revenir » après une mise à jour : on règle ce qui a été vu, puis on recharge la fenêtre */
const relancer = async ancienne => {
  await principale.evaluate(v => {
    localStorage.removeItem('verbe.nv.vu');
    if (v) localStorage.setItem('verbe.nouveautes', v); else localStorage.removeItem('verbe.nouveautes');
  }, ancienne);
  await principale.reload();
  await pret(principale);
};

test.beforeAll(async () => {
  profil = fs.mkdtempSync(path.join(os.tmpdir(), 'verbe-profil-news-'));
  // La boîte des tickets simulée : elle note ce que l'app envoie et répond comme le portail.
  boite = http.createServer((req, res) => {
    let corps = '';
    req.on('data', d => { corps += d; });
    req.on('end', () => {
      recus.push({ methode: req.method, origine: req.headers.origin, type: req.headers['content-type'], autorisation: req.headers.authorization ?? null, corps });
      res.writeHead(201, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ numero: 'VRB-42' }));
    });
  });
  await new Promise(r => boite.listen(0, '127.0.0.1', r));
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  const tickets = `--tickets-test=http://127.0.0.1:${boite.address().port}/tickets`;
  app = await electron.launch({ executablePath: require('electron'), args: [RACINE, `--profil=${profil}`, tickets], env });
  await expect.poll(() => app.windows().length, { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
  principale = app.windows().find(w => !w.url().includes('bulle=1'));
  principale.on('pageerror', e => erreurs.push(e.message));
  await pret(principale);
});

test.afterAll(async () => {
  if (app) await app.close().catch(() => {});
  if (boite) boite.close();
  if (profil) fs.rmSync(profil, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 });
});

test.afterEach(() => { expect(erreurs, 'erreurs JavaScript').toEqual([]); });

test('la page annonce la même version que package.json et que le fichier des nouveautés', async () => {
  expect(await principale.evaluate(() => document.querySelector('#app-version').textContent)).toBe(VERSION);
  expect(FICHIER.versions[0].version).toBe(VERSION);
});

test('une nouvelle installation n’ouvre rien : le « ? » propose le tour', async () => {
  await principale.waitForTimeout(1500);
  await expect(principale.locator('dialog.nv[open]')).toHaveCount(0);
  expect(await principale.evaluate(() => localStorage.getItem('verbe.nv.vu'))).toBe(JSON.stringify(VERSION));
  await principale.evaluate(() => { window.Verbe.Settings.d.autoPaste = false; window.Verbe.Settings.save(); });
});

test('le « ? » est en haut à droite ; son menu a « Signaler » aussi dans l’app Windows', async () => {
  await expect(aide()).toBeVisible();
  const boite = await aide().boundingBox();
  const largeur = await principale.evaluate(() => innerWidth);
  expect(boite.x + boite.width, 'à droite').toBeGreaterThan(largeur * 0.7);
  await aide().click();
  await expect(principale.getByRole('menuitem', { name: /Nouveautés/ })).toBeVisible();
  await expect(principale.getByRole('menuitem', { name: /Visite guidée/ })).toBeVisible();
  await expect(principale.getByRole('menuitem', { name: /Signaler/ })).toBeVisible();
  await principale.keyboard.press('Escape');
});

test('« Signaler un problème » : l’app envoie le ticket, avec son origine, sans nom ; la capture est jointe', async () => {
  await principale.evaluate(() => new Promise(r => { addEventListener('hashchange', () => r(), { once: true }); location.hash = '#historique'; }));
  // Le module revérifie ses nouveautés après un changement de page et peut refermer un menu ouvert dans l'intervalle :
  // on rouvre au besoin (le premier clic sur « ? » est vérifié plus haut, sur une page au repos).
  // Une erreur du journal qui cite l'adresse de la page (file:///C:/Users/<session>/…) : seul le nom du fichier part
  // (avant d'ouvrir le tiroir : il montre ce qui part dès l'ouverture).
  await principale.evaluate(() => window.dispatchEvent(new ErrorEvent('error', { message: `Échec du chargement de ${location.href}` })));
  const signaler = principale.getByRole('menuitem', { name: /Signaler/ });
  await expect(async () => {
    if (!(await signaler.isVisible())) await aide().click();
    await expect(signaler).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 10_000 });
  await signaler.click();
  const tiroir = principale.locator('dialog.nv-tiroir[open]');
  await expect(tiroir).toBeVisible();
  await expect(tiroir.locator('.nv-note-flou')).toHaveText('Le texte de tes dictées et tes mots sont floutés.');
  await principale.locator('#nv-s-msg').fill('Le micro reste allumé après Échap.');
  // La capture : l'app ne laisse capturer que sa propre fenêtre, sans fenêtre de choix.
  await tiroir.getByRole('switch').click();
  await expect(tiroir.getByRole('switch')).toHaveAttribute('aria-checked', 'true', { timeout: 10_000 });
  await principale.waitForTimeout(700); // fin de l'animation d'ouverture
  await principale.screenshot({ path: path.join(os.tmpdir(), 'verbe-signaler-bureau.png') });
  await tiroir.getByRole('button', { name: 'Envoyer' }).click();
  await expect(tiroir).toContainText('VRB-42', { timeout: 15_000 });
  await principale.screenshot({ path: path.join(os.tmpdir(), 'verbe-signaler-bureau-envoye.png') });
  expect(recus).toHaveLength(1);
  const [r] = recus;
  expect(r).toMatchObject({ methode: 'POST', origine: 'app://verbe', type: 'application/json', autorisation: null });
  const corps = JSON.parse(r.corps);
  expect(corps).toMatchObject({ app: 'verbe', type: 'probleme', message: 'Le micro reste allumé après Échap.', piege: '' });
  expect(corps.contexte.version).toBe(VERSION);
  expect(corps.contexte.ecran).toBe('/historique');
  expect(corps.capture, 'la capture de la fenêtre est jointe').toMatch(/^data:image\/(webp|png|jpeg);base64,/);
  expect(corps.contexte.erreurs.some(e => /Échec du chargement de verbe\.html/.test(e)), 'l’erreur part, sans son chemin').toBe(true);
  expect(JSON.stringify(corps), 'aucun chemin du poste dans le ticket').not.toMatch(/file:|AppData|Users[\/]/i);
  expect(await principale.evaluate(() => localStorage.getItem('verbe.nv.tickets'))).toContain('VRB-42');
  await principale.keyboard.press('Escape');
  await expect(tiroir).toHaveCount(0);
});

test('seule la fenêtre principale peut envoyer un ticket (la bulle, non)', async () => {
  const bulle = app.windows().find(w => w.url().includes('bulle=1'));
  const avant = recus.length;
  const r = await bulle.evaluate(() => window.verbeDesktop.ticket('{"app":"verbe"}'));
  expect(r.statut).toBe(0);
  expect(recus).toHaveLength(avant);
});

test('après une mise à jour (0.6.7, noté par l’ancienne fenêtre) : les nouveautés une seule fois', async () => {
  await relancer('0.6.7');
  const fenetre = principale.locator('dialog.nv-fenetre[open]');
  await expect(fenetre).toBeVisible({ timeout: 10_000 });
  await expect(fenetre).toContainText(FICHIER.versions.find(v => (v.pages || []).length).pages[0].titre);
  // La capture se charge vraiment (à côté de la page, en file:// dans l’app Windows), avec son repère sur le « ? ».
  await expect.poll(() => fenetre.locator('.nv-capture img').evaluate(i => i.complete && i.naturalWidth), { timeout: 5000 }).toBeGreaterThan(0);
  await expect(fenetre.locator('.nv-repere')).toBeVisible();
  await principale.keyboard.press('Escape');
  await expect(fenetre).toHaveCount(0);
  expect(await principale.evaluate(() => localStorage.getItem('verbe.nv.vu'))).toBe(JSON.stringify(VERSION));

  await principale.reload();
  await pret(principale);
  await principale.waitForTimeout(1500);
  await expect(principale.locator('dialog.nv[open]'), 'une seule fois par version').toHaveCount(0);
});

test('Réglages › Général › « Nouveautés » rouvre la fenêtre', async () => {
  await principale.evaluate(() => { location.hash = '#reglages/general'; });
  await expect(principale.locator('#btn-news')).toBeVisible();
  await principale.click('#btn-news');
  const fenetre = principale.locator('dialog.nv-fenetre[open]');
  await expect(fenetre).toContainText(FICHIER.versions.find(v => (v.pages || []).length).pages[0].titre);
  await principale.waitForTimeout(700); // fin de l'animation d'ouverture
  await principale.screenshot({ path: path.join(os.tmpdir(), 'verbe-nouveautes.png') });
  await principale.keyboard.press('Escape');
  await expect(fenetre).toHaveCount(0);
});

test('la bulle n’a ni « ? » ni fenêtre des nouveautés', async () => {
  const bulle = app.windows().find(w => w.url().includes('bulle=1'));
  expect(bulle).toBeTruthy();
  expect(await bulle.evaluate(() => ({ aide: !!document.querySelector('.nv-aide-btn'), fenetre: !!document.querySelector('dialog.nv') })))
    .toEqual({ aide: false, fenetre: false });
});
