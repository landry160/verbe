// Le coin d'aide « ? » (module « nouveautes » de l'atelier) dans la version web : l'accueil d'une nouvelle personne,
// les nouveautés une seule fois par version (en reprenant ce que l'ancienne fenêtre avait noté), le tour de Verbe qui
// trouve chaque cible, et « Signaler un problème » qui part à la boîte des tickets du portail.
const path = require('path');
const { test, expect, ouvrir } = require('./aides');

const RACINE = path.join(__dirname, '..', '..');
const VERSION = require(path.join(RACINE, 'package.json')).version;
const FICHIER = require(path.join(RACINE, 'src', 'nouveautes', 'nouveautes.json'));
const TICKETS = 'https://mprlnedrtwhiikedyzjm.supabase.co/functions/v1/tickets';

const aide = page => page.locator('.nv-aide-btn[data-visite="aide"]').filter({ visible: true });
const vu = page => page.evaluate(() => localStorage.getItem('verbe.nv.vu'));

/** Violations de CSP relevées par la page (le module construit tout sans innerHTML ni attribut style). */
async function surveillerCsp(page) {
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  return async () => expect(await page.evaluate(() => window.__csp), 'violations de CSP').toEqual([]);
}

test('la version de la page et celle du fichier des nouveautés suivent package.json', async ({ page }) => {
  await ouvrir(page);
  expect(await page.evaluate(() => window.Verbe.VERSION)).toBe(VERSION);
  expect(FICHIER.versions[0].version, 'la version en tête du fichier').toBe(VERSION);
});

test('une nouvelle personne : « Bienvenue dans Verbe », puis le tour qui trouve chaque cible', async ({ page }) => {
  const csp = await surveillerCsp(page);
  await ouvrir(page, { reglages: null, avant: () => localStorage.removeItem('verbe.nouveautes') });
  const accueil = page.locator('dialog.nv-accueil[open]');
  await expect(accueil).toBeVisible({ timeout: 10_000 });
  await expect(accueil).toContainText('Bienvenue dans Verbe');
  await accueil.getByRole('button', { name: 'Faire le tour' }).click();

  const etapes = FICHIER.visites[0].etapes;
  const bulle = page.locator('.nv-bulle');
  for (const [i, etape] of etapes.entries()) {
    await expect(page.locator('#nv-v-titre'), `étape « ${etape.id} »`).toHaveText(etape.titre, { timeout: 5000 });
    // Dicter est la page d’accueil : sans ancre ; les autres vues ont la leur (#historique…).
    if (etape.route) await expect(page).toHaveURL(etape.route === "/dicter" ? /verbe.html(#dicter)?$/ : new RegExp(`#${etape.route.slice(1)}`));
    if (etape.cible) await expect(page.locator(`[data-visite="${etape.cible}"]`).filter({ visible: true }), `cible de « ${etape.id} »`).toHaveCount(1);
    await bulle.getByRole('button', { name: i === etapes.length - 1 ? 'Terminé' : /Suivant/ }).click();
  }
  await expect(bulle).toHaveCount(0);
  expect(await vu(page)).toBe(JSON.stringify(VERSION));
  await csp();
});

test('de retour après la 0.6.7 : ce que l’ancienne fenêtre avait noté est repris, les nouveautés s’ouvrent une seule fois', async ({ page }) => {
  await ouvrir(page, { avant: () => localStorage.setItem('verbe.nouveautes', '0.6.7') });
  const fenetre = page.locator('dialog.nv-fenetre[open]');
  await expect(fenetre).toBeVisible({ timeout: 10_000 });
  await expect(fenetre).toContainText(FICHIER.versions.find(v => (v.pages || []).length).pages[0].titre);
  // La capture se charge vraiment (à côté de la page, sur le site), avec son repère sur le « ? ».
  await expect.poll(() => fenetre.locator('.nv-capture img').evaluate(i => i.complete && i.naturalWidth), { timeout: 5000 }).toBeGreaterThan(0);
  await expect(fenetre.locator('.nv-repere')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(fenetre).toHaveCount(0);
  expect(await vu(page)).toBe(JSON.stringify(VERSION));

  await page.reload();
  await expect(aide(page)).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(1500);
  await expect(page.locator('dialog.nv[open]')).toHaveCount(0);
});

test('le « ? » est en haut à droite ; Réglages › Général › « Nouveautés » rouvre la fenêtre', async ({ page }) => {
  await ouvrir(page, { hash: '#reglages/general' });
  await expect(aide(page)).toBeVisible({ timeout: 10_000 });
  const boite = await aide(page).boundingBox();
  expect(boite.x + boite.width, 'à droite').toBeGreaterThan(page.viewportSize().width * 0.7);
  expect(boite.y, 'en haut').toBeLessThan(80);
  await page.locator('#btn-news').click();
  await expect(page.locator('dialog.nv-fenetre[open]')).toContainText(FICHIER.versions.find(v => (v.pages || []).length).pages[0].titre);
});

test('« Signaler un problème » part à la boîte des tickets, sans nom ; le texte des dictées est marqué pour le floutage', async ({ page }) => {
  const envoyes = [];
  await page.route(TICKETS, async route => {
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST, OPTIONS' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    envoyes.push({ corps: route.request().postDataJSON(), autorisation: route.request().headers().authorization ?? null });
    return route.fulfill({ status: 201, headers: cors, contentType: 'application/json', body: JSON.stringify({ numero: 'VRB-1' }) });
  });
  await ouvrir(page, { hash: '#historique' });
  for (const zone of ['#last-body', '#h-list', '#h-search', '#words-list', '#f-key']) {
    await expect(page.locator(`${zone}[data-prive]`), zone).toBeAttached();
  }
  await aide(page).click();
  await page.getByRole('menuitem', { name: /Signaler/ }).click();
  const tiroir = page.locator('dialog.nv-tiroir[open]');
  await expect(tiroir).toBeVisible();
  await expect(tiroir.locator('.nv-note-flou')).toHaveText('Le texte de tes dictées et tes mots sont floutés.');
  await page.locator('#nv-s-msg').fill('Le micro reste allumé après Échap.');
  await tiroir.getByRole('button', { name: 'Envoyer' }).click();
  await expect(tiroir).toContainText('VRB-1', { timeout: 10_000 });
  expect(envoyes).toHaveLength(1);
  expect(envoyes[0].autorisation, 'aucun compte : le ticket arrive sans nom').toBeNull();
  expect(envoyes[0].corps).toMatchObject({ app: 'verbe', type: 'probleme', piege: '' });
  expect(envoyes[0].corps.contexte.version).toBe(VERSION);
  expect(await page.evaluate(() => localStorage.getItem('verbe.nv.tickets'))).toContain('VRB-1');
});

test('la page ne parle qu’aux services de transcription et, pour « Signaler », à la boîte des tickets', async ({ page }) => {
  await ouvrir(page);
  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  const connect = csp.split(';').map(s => s.trim()).find(s => s.startsWith('connect-src'));
  expect(connect).toContain('https://mprlnedrtwhiikedyzjm.supabase.co');
  expect(connect).not.toMatch(/\*|https:(\s|$)/);
});
