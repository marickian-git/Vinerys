import { expect, test } from '@playwright/test';
import { BASE, signUpViaApi } from './helpers';

test('„Elimină” scoate poza din formular fără să-l trimită', async ({ page }) => {
  await signUpViaApi(page);
  const created = await page.request.post(`${BASE}/api/v1/wines`, {
    data: { name: `Poză E2E ${Date.now()}`, type: 'RED', quantity: 1, labelImageUrl: 'https://example.com/eticheta.png' },
  });
  expect(created.ok(), `vinul de test: ${created.status()}`).toBeTruthy();
  const { wine } = await created.json();

  await page.goto(`${BASE}/wines/edit/${wine.id}`);
  const remove = page.getByRole('button', { name: 'Elimină' }).first();
  await expect(remove).toBeVisible();
  await remove.click();
  // Butonul e în formular: fără type="button" ar fi trimis formularul (și ar fi plecat de pe pagina de editare)
  await expect(page.getByText('Trage o imagine sau click').first()).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/wines/edit/${wine.id}$`));
});
