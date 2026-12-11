// Le coin d'aide « ? » dans l'app Windows (module « nouveautes ») : la page s'ouvre en file://, où fetch ne lit pas un
// fichier : les nouveautés viennent du fichier importé dans la page. Pas de « Signaler » ici (la boîte des tickets
// n'accepte que la page web), ni d'accueil à l'installation. L'app tourne dans un profil à part ; aucune dictée, aucun collage.
const fs = require('fs');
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
  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;
  app = await electron.launch({ executablePath: require('electron'), args: [RACINE, `--profil=${profil}`], env });
  await expect.poll(() => app.windows().length, { timeout: 20_000 }).toBeGreaterThanOrEqual(2);
  principale = app.windows().find(w => !w.url().includes('bulle=1'));
  principale.on('pageerror', e => erreurs.push(e.message));
  await pret(principale);
});

test.afterAll(async () => {
  if (app) await app.close().catch(() => {});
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

test('le « ? » est en haut à droite ; son menu n’a pas « Signaler » dans l’app Windows', async () => {
  await expect(aide()).toBeVisible();
  const boite = await aide().boundingBox();
  const largeur = await principale.evaluate(() => innerWidth);
  expect(boite.x + boite.width, 'à droite').toBeGreaterThan(largeur * 0.7);
  await aide().click();
  await expect(principale.getByRole('menuitem', { name: /Nouveautés/ })).toBeVisible();
  await expect(principale.getByRole('menuitem', { name: /Visite guidée/ })).toBeVisible();
  await expect(principale.getByRole('menuitem', { name: /Signaler/ })).toHaveCount(0);
  await principale.keyboard.press('Escape');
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
