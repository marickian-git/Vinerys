import { expect, test } from '@playwright/test';
import { BASE, addWine, openWine, signUpViaApi } from './helpers';

// 6.1: o eroare trecătoare a serverului (503) la trimiterea cozii nu pierde sticla deschisă offline:
// rămâne în coadă, iar la următoarea deschidere a aplicației se trimite o singură dată
test('offline: sticla din coadă rămâne la o eroare de server și se trimite o dată, după', async ({ page, context }) => {
  await signUpViaApi(page);
  const name = `Offline Retry ${Date.now()}`;
  await addWine(page, { name, quantity: 3 });
  await openWine(page, name);
  const wineUrl = page.url();
  await page.waitForLoadState('networkidle');

  await context.setOffline(true);
  await page.getByRole('button', { name: 'Deschide sticla' }).first().click();
  await page.getByRole('button', { name: /Confirmi\?/ }).first().click();
  await expect(page.getByText('Ești offline: sticla e notată și se trimite când revine rețeaua')).toBeVisible();
  await expect(page.getByText('1 acțiune în așteptare')).toBeVisible();

  // Serverul răspunde 503 la revenire: acțiunea nu e trimisă și nici ștearsă
  let consumeCalls = 0;
  await page.route('**/api/v1/wines/*/consume', (route) => {
    consumeCalls += 1;
    return route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ error: 'indisponibil' }) });
  });
  await context.setOffline(false);
  await expect.poll(() => consumeCalls, { timeout: 15_000 }).toBeGreaterThan(0);
  await expect(page.getByText('O acțiune făcută offline n-a putut fi aplicată')).toHaveCount(0);
  await expect(page.getByText(/Se trimit 1 acțiune/)).toBeVisible();

  // Serverul și-a revenit: la următoarea deschidere, sticla se trimite exact o dată
  await page.unroute('**/api/v1/wines/*/consume');
  await page.goto(wineUrl);
  await expect(page.getByText('O acțiune făcută offline a fost trimisă')).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await expect(page.getByTestId('wine-bottles')).toHaveText('2');
});
