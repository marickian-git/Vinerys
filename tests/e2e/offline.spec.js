import { expect, test } from '@playwright/test';
import { addWine, openWine, signUpViaApi } from './helpers';

// PWA offline (6.1, D16): pagina vinului deschisă înainte se vede și fără rețea; sticla deschisă și degustarea notată
// offline intră în coadă și se trimit automat când revine rețeaua
test('offline: pagina vinului din cache, sticla deschisă se trimite la revenirea rețelei', async ({ page, context }) => {
  test.setTimeout(90_000);
  await signUpViaApi(page);
  const name = `Offline E2E ${Date.now()}`;
  await addWine(page, { name, quantity: 2 });
  await openWine(page, name);
  // Service worker-ul controlează pagina după prima încărcare; a doua trece prin el (asset-uri + pagina în cache)
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByText(/Ești offline/)).toBeVisible();

  await page.getByRole('button', { name: 'Deschide sticla' }).first().click();
  await page.getByRole('button', { name: /Confirmi\?/ }).first().click();
  await expect(page.getByText('Ești offline: sticla e notată și se trimite când revine rețeaua')).toBeVisible();
  await expect(page.getByText('1 acțiune în așteptare')).toBeVisible();

  // O degustare notată offline intră și ea în coadă
  await page.getByRole('button', { name: '+ Adaugă degustare' }).click();
  await page.getByRole('button', { name: '4 din 5' }).click();
  await page.getByLabel('Ocazie').fill('În pivniță, fără semnal');
  await page.getByRole('button', { name: 'Salvează degustarea' }).click();
  await expect(page.getByText('Ești offline: degustarea e notată (fără poze) și se trimite când revine rețeaua')).toBeVisible();
  await expect(page.getByText('2 acțiuni în așteptare')).toBeVisible();

  await context.setOffline(false);
  await expect(page.getByText('2 acțiuni făcute offline au fost trimise')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('wine-bottles')).toHaveText('1', { timeout: 15_000 });
  await expect(page.getByText('În pivniță, fără semnal')).toBeVisible({ timeout: 15_000 });
});
