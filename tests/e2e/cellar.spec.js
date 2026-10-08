import { expect, test } from '@playwright/test';
import { BASE, addWine, signUpViaApi } from './helpers';

test('Pivnița: căutare, filtru pe tip, detaliu alături, consum și istoric', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signUpViaApi(page);
  const stamp = Date.now();
  const first = `Babească E2E ${stamp}`;
  const second = `Merlot E2E ${stamp}`;
  await addWine(page, { name: first, quantity: 1 });
  await addWine(page, { name: second, quantity: 2 });

  await page.goto(`${BASE}/wines`);
  await expect(page.getByRole('heading', { name: 'Pivnița', level: 1 })).toBeVisible();
  await expect(page.getByText('2 de vinuri · 3 de sticle')).toBeVisible();
  const list = page.getByRole('region', { name: 'Lista vinurilor' });
  await expect(list.getByRole('link')).toHaveCount(2);

  // Căutarea filtrează prin URL
  await page.getByRole('searchbox', { name: 'Caută în pivniță' }).fill('Babească');
  await expect(page).toHaveURL(/search=Babeasc/);
  await expect(list.getByRole('link')).toHaveCount(1);
  await page.getByRole('searchbox', { name: 'Caută în pivniță' }).fill('');
  await expect(list.getByRole('link')).toHaveCount(2);

  // Filtrul pe tip (vinurile din helper sunt roșii, tipul implicit)
  await page.getByRole('group', { name: 'Tip' }).getByRole('button', { name: /Roșii/ }).click();
  await expect(page).toHaveURL(/type=RED/);
  await expect(page.getByRole('group', { name: 'Tip' }).getByRole('button', { name: /Roșii/ })).toHaveAttribute('aria-pressed', 'true');

  // Detaliul alături și consumul din panou
  await list.getByRole('link', { name: new RegExp(first) }).click();
  const detail = page.getByRole('region', { name: `Detaliu: ${first}` });
  await expect(detail).toBeVisible();
  await detail.getByRole('button', { name: 'Deschide sticla' }).click();
  await detail.getByRole('button', { name: /Confirmi\? Rămân 0/ }).click();
  await expect(list.getByRole('link')).toHaveCount(1);

  // Vinul consumat apare în istoric (filtrul de status din panou)
  await page.getByRole('button', { name: /Filtre/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Filtre' });
  await sheet.getByLabel('Status').selectOption('all');
  await sheet.getByRole('button', { name: 'Aplică' }).click();
  await expect(page).toHaveURL(/status=all/);
  await expect(list.getByRole('link', { name: new RegExp(first) })).toContainText('Consumate');
});
