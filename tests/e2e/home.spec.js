import { expect, test } from '@playwright/test';
import { BASE, addWine, signUpViaApi } from './helpers';

test('Acasă: pivniță goală, apoi recomandarea serii și „Deschide sticla”', async ({ page }) => {
  await signUpViaApi(page);
  await page.goto(`${BASE}/dashboard`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/Ce bem (diseară|azi)\?/);
  await expect(page.getByRole('heading', { name: 'Adaugă prima sticlă' })).toBeVisible();

  const name = `Cannonau E2E ${Date.now()}`;
  await addWine(page, { name, quantity: 1, estimatedValue: 30 });
  await page.goto(`${BASE}/dashboard`);

  const hero = page.getByRole('region', { name: 'Recomandarea serii' });
  await expect(hero.getByRole('heading', { name })).toBeVisible();
  const kpis = page.getByRole('region', { name: 'Pivnița în cifre' });
  await expect(kpis).toContainText('1sticle · 1 vin');
  await expect(kpis).toContainText('~30 €');

  // Primul click cere confirmare, al doilea consumă; pivnița rămâne goală
  await hero.getByRole('button', { name: 'Deschide sticla' }).click();
  await hero.getByRole('button', { name: /Confirmi\? Rămân 0/ }).click();
  await expect(page.getByRole('heading', { name: 'Adaugă prima sticlă' })).toBeVisible();

  // Graficele vechi sunt acum pe /stats
  await page.getByRole('link', { name: /Statistici/ }).first().click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/stats$`));
});
