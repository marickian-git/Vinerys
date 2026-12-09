import { expect, test } from '@playwright/test';
import { BASE, signUpViaApi } from './helpers';

const PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

// Share Target (6.1): sistemul trimite poza prin POST multipart la /share-target; service worker-ul o păstrează,
// iar /share o preia și oferă eticheta sau bonul. Fără service worker, ruta duce la /share cu un mesaj
test('share target: poza trimisă din galerie ajunge în aplicație', async ({ page }) => {
  await signUpViaApi(page);
  await page.goto(`${BASE}/dashboard`);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  // Ca sistemul de operare: formular multipart cu câmpul „image”
  await page.evaluate(async ({ base, png }) => {
    const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0));
    const form = new FormData();
    form.append('image', new Blob([bytes], { type: 'image/png' }), 'eticheta.png');
    await fetch(`${base}/share-target`, { method: 'POST', body: form });
  }, { base: BASE, png: PNG_BASE64 });

  await page.goto(`${BASE}/share`);
  await expect(page.getByRole('heading', { level: 1, name: 'Poză primită' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Poza primită' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Scanează eticheta/ })).toBeVisible();
  await page.getByRole('button', { name: /Bon sau mai multe sticle/ }).click();
  await expect(page.getByText('Citirea bonului are nevoie de un agent AI (Setări → AI).')).toBeVisible();

  // Poza se preia o singură dată (nu rămâne în cache)
  await page.reload();
  await expect(page.getByText(/Poza nu a ajuns în aplicație/)).toBeVisible();
});

test('share target fără service worker: redirect spre /share', async ({ page }) => {
  await signUpViaApi(page);
  const response = await page.request.post(`${BASE}/share-target`, {
    multipart: { image: { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from(PNG_BASE64, 'base64') } },
    maxRedirects: 0,
  });
  expect(response.status()).toBe(303);
  expect(response.headers().location).toContain(`${BASE}/share?missing=1`);
});
