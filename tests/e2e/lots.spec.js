import { expect, test } from '@playwright/test';
import { addWine, openWine, signUpViaApi } from './helpers';

// DATA-002 (#30): loturile de cumpărare. Vinul nou are un lot; „Am mai cumpărat” adaugă altul; consumul scade din cel mai vechi.
test('cumpărături: lot nou cu proveniență, iar sticla deschisă iese din lotul cel mai vechi', async ({ page }) => {
  await signUpViaApi(page);
  const name = `Loturi E2E ${Date.now()}`;
  await addWine(page, { name, quantity: 2 });
  await openWine(page, name);
  await page.waitForLoadState('networkidle');

  const purchases = page.locator('section', { has: page.getByRole('heading', { name: 'Cumpărături' }) });
  await expect(purchases.getByText('2 din 2 sticle rămase')).toBeVisible();

  await purchases.getByRole('button', { name: 'Am mai cumpărat' }).click();
  await purchases.getByLabel('Sticle').fill('3');
  await purchases.getByLabel('De unde (opțional)').fill('Crama de test');
  await purchases.getByRole('button', { name: 'Adaugă cumpărătura' }).click();
  await expect(page.getByText('Cumpărătura e adăugată')).toBeVisible();
  await expect(page.getByTestId('wine-bottles')).toHaveText('5');
  await expect(purchases.getByText('Crama de test')).toBeVisible();
  await expect(purchases.getByText('3 din 3 sticle rămase')).toBeVisible();

  await page.getByRole('button', { name: 'Deschide sticla' }).click();
  await page.getByRole('button', { name: /Confirmi\?/ }).click();
  await expect(page.getByTestId('wine-bottles')).toHaveText('4');
  await page.reload();
  // FIFO: lotul vechi (adăugat cu vinul) scade, cel nou rămâne întreg
  await expect(purchases.getByText('1 din 2 sticle rămase')).toBeVisible();
  await expect(purchases.getByText('3 din 3 sticle rămase')).toBeVisible();
});
