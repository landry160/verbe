// Conseil au micro : une voix faible (micro de webcam loin) fait deviner des mots à Whisper.
// Après 3 dictées faibles sur les 5 dernières, Verbe conseille de rapprocher le micro ou de
// prendre le casque, une seule fois par semaine ; une voix forte ne déclenche rien.
const { test, expect, REGLAGES, ouvrir, attendreEtat } = require('./aides');

/* Une dictée ; « faible » ramène les trames de voix à −38 dB, comme un micro au bout du bureau. */
const dicter = async (page, faible) => {
  await page.evaluate(() => window.Verbe.App.toggle());
  await attendreEtat(page, 'recording');
  await page.waitForFunction(() => window.Verbe.Rec.voiced >= 8, null, { timeout: 8000 });
  await page.evaluate(f => {
    const R = window.Verbe.Rec;
    if (f) R.frame = function (db) { this.frames.push(db > -46 ? -38 : db); if (db > -46) { this.voiced++; this.lastVoice = performance.now(); } };
    if (f) R.frames = R.frames.map(d => (d > -46 ? -38 : d));
    window.Verbe.App.toggle();
  }, faible);
  await attendreEtat(page, 'idle', 12000);
};
const conseil = page => page.locator('#toasts').getByText('Ton micro t’entend faiblement.');

test('3 dictées faibles : un conseil, une seule fois ; une voix forte ne déclenche rien', async ({ page }) => {
  await ouvrir(page, { reglages: { ...REGLAGES } });
  await dicter(page, false);
  await dicter(page, true);
  await dicter(page, true);
  await expect(conseil(page)).toHaveCount(0); // 2 faibles sur 4 : pas encore
  await dicter(page, true);
  await expect(conseil(page)).toBeVisible();
  await expect(page.locator('#toasts').getByRole('button', { name: 'Choisir le micro' })).toBeVisible();
  await page.locator('#toasts').getByRole('button', { name: 'Choisir le micro' }).click();
  await expect(page).toHaveURL(/#reglages\/micro$/);
  for (let i = 0; i < 3; i++) await dicter(page, true);
  await expect(conseil(page)).toHaveCount(0); // déjà dit cette semaine
});

test('une voix forte, dictée après dictée : jamais de conseil', async ({ page }) => {
  await ouvrir(page, { reglages: { ...REGLAGES } });
  for (let i = 0; i < 3; i++) await dicter(page, false);
  await expect(conseil(page)).toHaveCount(0);
  expect(await page.evaluate(() => window.Verbe.Settings.d.micTip.hist)).toEqual([0, 0, 0]);
});
