import { expect, test } from '@playwright/test';
import { BASE, openWine, signUpViaApi } from './helpers';

// DESIGN-005 (#93): pagina vinului pe tokeni — curba de maturitate, plăcile, bara de jos pe telefon
async function importWine(page, name) {
  const csv = [
    'Winery,Wine name,Vintage,Wine type,User cellar count,Drinking Window From,Drinking Window To',
    `Medusa,${name},2016,Red Wine,2,2024,2030`,
  ].join('\n');
  await page.goto(`${BASE}/wines/import`);
  await page.getByLabel('Fișier CSV').setInputFiles({ name: 'vivino.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await page.getByRole('button', { name: 'Importă 1 vin' }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/wines$`));
}

test('desktop: curba de maturitate, plăcile și favoritul', async ({ page }) => {
  await signUpViaApi(page);
  const name = `Cannonau E2E ${Date.now()}`;
  await importWine(page, name);
  await openWine(page, name);

  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByRole('img', { name: /^Curba de maturitate: la vârf în 2024–2030/ })).toBeVisible();
  await expect(page.getByTestId('wine-bottles')).toHaveText('2');

  const favorite = page.getByRole('button', { name: 'Favorit' });
  await expect(favorite).toHaveAttribute('aria-pressed', 'false');
  await favorite.click();
  await expect(page.getByText('Adăugat la favorite')).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Favorit' })).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('link', { name: 'Înapoi la pivniță' }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/wines$`));
});

test('telefon: bara de jos înlocuiește meniul plutitor și deschide sticla', async ({ page }) => {
  await signUpViaApi(page);
  const name = `Telefon E2E ${Date.now()}`;
  await importWine(page, name);
  await page.setViewportSize({ width: 390, height: 844 });
  // Pe telefon rândul din Pivniță duce direct la pagina vinului
  await openWine(page, name);

  await expect(page.getByRole('navigation', { name: 'Navigare principală' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Deschide sticla' }).click();
  await page.getByRole('button', { name: 'Confirmi? Rămân 1' }).click();
  await expect(page.getByText('Noroc! Mai ai 1.')).toBeVisible();
  await expect(page.getByTestId('wine-bottles')).toHaveText('1');

  await page.getByRole('link', { name: 'Notează' }).click();
  await expect(page).toHaveURL(/#jurnal$/);
  // După consum, jurnalul deschide direct formularul „Cum a fost?”
  await expect(page.getByRole('heading', { name: 'Jurnal de degustare' })).toBeInViewport();
  await expect(page.getByText('Cum a fost?').first()).toBeVisible();
});

test('ștergerea cere confirmare și duce înapoi în pivniță', async ({ page }) => {
  await signUpViaApi(page);
  const name = `Șters E2E ${Date.now()}`;
  await importWine(page, name);
  await openWine(page, name);

  await page.getByRole('button', { name: 'Șterge vinul' }).click();
  await page.getByRole('button', { name: 'Ștergi vinul?' }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/wines$`));
  await expect(page.getByText(name)).toHaveCount(0);
});
