import { expect, test } from '@playwright/test';
import { BASE, addWine, openWine, signUpViaApi } from './helpers';

test('„Cumpără din nou” după ultima sticlă dintr-un vin favorit', async ({ page }) => {
  await signUpViaApi(page);
  const name = `Reorder E2E ${Date.now()}`;
  await addWine(page, { name, quantity: 1 });
  await openWine(page, name);

  await page.getByRole('button', { name: 'Favorit' }).click();
  await expect(page.getByRole('button', { name: 'Favorit' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByText('Adăugat la favorite')).toBeVisible();
  await page.getByRole('button', { name: 'Deschide sticla' }).click();
  await page.getByRole('button', { name: /Confirmi\?/ }).click();
  // Cât rulează consumul butonul e doar dezactivat, deci așteptăm confirmarea
  await expect(page.getByText('Noroc! A fost ultima sticlă.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Deschide sticla' })).toHaveCount(0);

  await page.reload();
  await expect(page.getByText('Ți-a plăcut și s-a terminat')).toBeVisible();
  await expect(page.getByRole('link', { name: /Vivino/ })).toHaveAttribute('href', /vivino\.com/);
  await page.getByLabel('Sticle cumpărate').fill('3');
  await page.getByRole('button', { name: 'L-am cumpărat din nou' }).click();
  await expect(page.getByTestId('wine-bottles')).toHaveText('3');
  await expect(page.getByText('Ți-a plăcut și s-a terminat')).toHaveCount(0);

  // Recumpărarea e un lot nou, deci apare la „Achiziții pe 12 luni” (luna curentă e ultima din grafic)
  await page.goto(`${BASE}/stats`);
  await expect(page.getByRole('img', { name: /^Achiziții pe lună: / })).toHaveAttribute('aria-label', /: 1$/);
});
