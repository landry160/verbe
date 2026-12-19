// Micro prêt : après une dictée arrêtée à la main, le micro reste ouvert le temps choisi et la dictée
// suivante repart sur la même piste (sans rouvrir le micro) ; « Non » le ferme tout de suite.
const { test, expect, REGLAGES, ouvrir, attendreEtat } = require('./aides');

const dicter = async page => {
  await page.evaluate(() => window.Verbe.App.toggle());
  await attendreEtat(page, 'recording');
  await page.waitForFunction(() => window.Verbe.Rec.voiced >= 8, null, { timeout: 8000 });
  await page.evaluate(() => { window.__piste = window.Verbe.Rec.stream.getAudioTracks()[0]; window.Verbe.App.toggle(); });
  await attendreEtat(page, 'idle', 12000);
};

test('par défaut : le micro reste prêt 2 min et la dictée suivante reprend la même piste', async ({ page, groq }) => {
  await ouvrir(page, { reglages: { ...REGLAGES } });
  expect(await page.evaluate(() => window.Verbe.Settings.d.micWarm)).toBe('120');
  await dicter(page);
  expect(groq.transcriptions).toBe(1);
  expect(await page.evaluate(() => window.__piste.readyState)).toBe('live'); // rien n'enregistre, mais le micro est ouvert
  expect(await page.evaluate(() => window.Verbe.Rec.stream)).toBeNull();
  await page.evaluate(() => window.Verbe.App.toggle());
  await attendreEtat(page, 'recording');
  expect(await page.evaluate(() => window.Verbe.Rec.stream.getAudioTracks()[0] === window.__piste)).toBe(true);
  await page.evaluate(() => window.Verbe.App.cancel());
});

test('« Non » dans Réglages › Micro : le micro se ferme dès la fin de la dictée, et tout de suite s’il était prêt', async ({ page }) => {
  await ouvrir(page, { reglages: { ...REGLAGES } });
  await dicter(page);
  expect(await page.evaluate(() => window.__piste.readyState)).toBe('live');
  await page.evaluate(() => { location.hash = '#reglages/micro'; });
  await page.click('[data-setting="micWarm"] button[data-value="0"]');
  expect(await page.evaluate(() => window.__piste.readyState)).toBe('ended');
  await page.evaluate(() => { location.hash = ''; });
  await dicter(page);
  expect(await page.evaluate(() => window.__piste.readyState)).toBe('ended');
});

test('« Toujours » : le micro reste ouvert sans minuterie, jusqu’à ce qu’on change d’avis', async ({ page }) => {
  await ouvrir(page, { reglages: { ...REGLAGES, micWarm: 'always' } });
  await dicter(page);
  expect(await page.evaluate(() => window.__piste.readyState)).toBe('live');
  expect(await page.evaluate(() => window.Verbe.Rec.warm && window.Verbe.Rec.warm.t)).toBe(0);
  await page.evaluate(() => { location.hash = '#reglages/micro'; });
  await page.click('[data-setting="micWarm"] button[data-value="0"]');
  expect(await page.evaluate(() => window.__piste.readyState)).toBe('ended');
});

test('casque Bluetooth (« Hands-Free ») : le micro se ferme dès la fin de la dictée, pas de mode appel', async ({ page }) => {
  await ouvrir(page, { reglages: { ...REGLAGES } });
  await page.evaluate(() => {
    const md = navigator.mediaDevices, gum = md.getUserMedia.bind(md);
    md.getUserMedia = async c => {
      const s = await gum(c);
      Object.defineProperty(s.getAudioTracks()[0], 'label', { value: 'Casque (WH2037A Hands-Free)' });
      return s;
    };
  });
  await dicter(page);
  expect(await page.evaluate(() => window.__piste.readyState)).toBe('ended');
});
