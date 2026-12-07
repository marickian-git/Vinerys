import { expect, test } from '@playwright/test';
import { BASE, signUpViaApi } from './helpers';

// REFACTOR-002 (#73): Statisticile pe tokeni; numele pivniței se setează din Setări
test('statistici: cifre, tipuri, țări, iar numele pivniței vine din Setări', async ({ page }) => {
  await signUpViaApi(page);
  await page.goto(`${BASE}/wines/import`);
  await page.getByLabel('Fișier CSV').setInputFiles('tests/fixtures/vivino.csv');
  await page.getByRole('button', { name: 'Importă 3 vinuri' }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/wines$`));

  await page.goto(`${BASE}/stats`);
  await expect(page.getByRole('heading', { level: 1, name: 'Statistici' })).toBeVisible();
  await expect(page.getByTestId('stats-wines')).toHaveText('3');
  await expect(page.getByTestId('stats-countries')).toHaveText('2');
  await expect(page.getByRole('list', { name: 'Vinuri după țară' }).getByRole('listitem')).toHaveCount(2);
  await expect(page.getByRole('heading', { name: 'Adăugate recent' })).toBeVisible();

  await page.goto(`${BASE}/settings`);
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Numele pivniței').fill('Crama de test');
  await page.getByRole('button', { name: 'Salvează', exact: true }).click();
  await expect(page.getByText('Numele pivniței e salvat')).toBeVisible();

  await page.goto(`${BASE}/stats`);
  await expect(page.getByText('Crama de test: colecția în cifre')).toBeVisible();
});
