import { expect, test } from '@playwright/test';
import { BASE, addWine, signUpViaApi } from './helpers';

// DESIGN-007 (#95): poză → AI → ecran de confirmare; formularul complet doar din „Editează”.
// Pe serverul de e2e nu există agenți AI, deci răspunsul scanării e simulat.
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

function mockScan(page, data, extra = {}) {
  return page.route('**/api/ai-scan', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ success: true, cached: false, providers: ['gemini', 'claude'], providerErrors: [], data, ...extra }),
  }));
}

async function scanPhoto(page) {
  await page.goto(`${BASE}/dashboard`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('complementary').getByRole('button', { name: 'Adaugă o sticlă' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('dialog', { name: 'Adaugă o sticlă' }).getByRole('button', { name: /Alege din galerie/ }).click();
  await (await chooser).setFiles({ name: 'eticheta.png', mimeType: 'image/png', buffer: PNG });
}

const wine = (name, over = {}) => ({
  name, producer: 'Ceptura', vintage: 2022, type: 'RED', country: 'România', region: 'Dealu Mare', subregion: null,
  grapeVarieties: ['Fetească Neagră'], servingTemperature: '16–18°C', aromaProfile: ['fructe negre', 'piper'], foodPairing: ['Miel'],
  drinkFrom: 2024, drinkUntil: 2029, estimatedValue: null, confidence: { identity: 0.9 }, ...over,
});

test('vin nou: confirmare cu numărul de sticle și zona, apoi pagina vinului', async ({ page }) => {
  await signUpViaApi(page);
  const name = `Scan Nou ${Date.now()}`;
  await mockScan(page, wine(name));
  await scanPhoto(page);

  const sheet = page.getByRole('dialog', { name: `${name} · Ceptura` });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText('2 din 2 agenți AI sunt de acord')).toBeVisible();
  await expect(sheet.getByRole('definition').filter({ hasText: '2024–2029' }).first()).toBeVisible();
  await expect(sheet.getByRole('img', { name: 'Poza scanată' })).toBeVisible();

  // Toate detaliile citite de AI, înainte de adăugare
  await expect(sheet.getByText('Merge cu')).toBeHidden();
  await sheet.getByText('Vezi detaliile vinului').click();
  const details = sheet.locator('details');
  await expect(details.getByText('Merge cu')).toBeVisible();
  await expect(details.getByText('Miel', { exact: true })).toBeVisible();
  await expect(details.getByText('Fetească Neagră', { exact: true })).toBeVisible();

  await sheet.getByRole('button', { name: 'Mai multe' }).click();
  await sheet.getByRole('button', { name: 'Mai multe' }).click();
  await sheet.getByLabel('Unde o pui? (opțional)').fill('Raftul de sus');
  await sheet.getByRole('button', { name: 'Adaugă 3 sticle' }).click();

  await expect(page).toHaveURL(new RegExp(`${BASE}/wines/[^/]+$`));
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByTestId('wine-bottles')).toHaveText('3');
  await expect(page.getByTestId('wine-zone')).toHaveText('Raftul de sus');
  await expect(page.getByRole('img', { name: /^Curba de maturitate: la vârf în 2024–2029/ })).toBeVisible();
});

test('vin existent: sticlele se adaugă la el, fără duplicat', async ({ page }) => {
  await signUpViaApi(page);
  const name = `Scan Existent ${Date.now()}`;
  await addWine(page, { name, quantity: 2 });
  await mockScan(page, wine(name, { producer: null, vintage: null }));
  await scanPhoto(page);

  const sheet = page.getByRole('dialog', { name });
  await expect(sheet.getByText(/Îl ai deja în pivniță \(2 sticle\)/)).toBeVisible();
  await expect(sheet.getByLabel('Unde o pui? (opțional)')).toHaveCount(0);
  await expect(sheet.getByRole('link', { name: 'Deschide-l în pivniță' })).toHaveAttribute('href', /\/crama\/wines\/[^/]+$/);
  await sheet.getByRole('button', { name: 'Adaugă 1 sticlă la el' }).click();

  await expect(page).toHaveURL(new RegExp(`${BASE}/wines/[^/]+$`));
  await expect(page.getByTestId('wine-bottles')).toHaveText('3');
  await page.goto(`${BASE}/wines?search=${encodeURIComponent(name)}`);
  await expect(page.getByRole('region', { name: 'Lista vinurilor' }).getByRole('listitem')).toHaveCount(1);
});

test('„Editează” deschide formularul complet, precompletat', async ({ page }) => {
  await signUpViaApi(page);
  const name = `Scan Editat ${Date.now()}`;
  await mockScan(page, wine(name));
  await scanPhoto(page);

  await page.getByRole('dialog', { name: `${name} · Ceptura` }).getByRole('button', { name: 'Editează' }).click();
  await expect(page).toHaveURL(/\/wines\/add\?.*fromScan=1/);
  await expect(page.getByPlaceholder('ex. Château Margaux')).toHaveValue(name);
});

test('fără nume citit: doar formularul, cu ce s-a găsit', async ({ page }) => {
  await signUpViaApi(page);
  await mockScan(page, wine(null, { confidence: { identity: 0.3 } }), { providers: ['gemini'] });
  await scanPhoto(page);

  const sheet = page.getByRole('dialog', { name: 'Ceptura' });
  await expect(sheet.getByText(/Nu am putut citi numele vinului/)).toBeVisible();
  await expect(sheet.getByText(/Nu sunt sigur de identificare/)).toBeVisible();
  await expect(sheet.getByRole('button', { name: /^Adaugă/ })).toHaveCount(0);
  await sheet.getByRole('button', { name: 'Completează în formular' }).click();
  await expect(page).toHaveURL(/\/wines\/add\?.*producer=Ceptura/);
});

test('vin existent: „Deschide-l în pivniță” duce la pagina lui, fără să adauge sticle', async ({ page }) => {
  await signUpViaApi(page);
  const name = `Scan Deschis ${Date.now()}`;
  await addWine(page, { name, quantity: 2 });
  await mockScan(page, wine(name, { producer: null, vintage: null }));
  await scanPhoto(page);

  await page.getByRole('dialog', { name }).getByRole('link', { name: 'Deschide-l în pivniță' }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/wines/[^/]+$`));
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
  await expect(page.getByTestId('wine-bottles')).toHaveText('2');
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('panoul de confirmare în engleză (limba din cookie)', async ({ page, context }) => {
  await signUpViaApi(page);
  await context.addCookies([{ name: 'vinerys-locale', value: 'en', url: 'http://localhost:3200' }]);
  const name = `Scan EN ${Date.now()}`;
  await mockScan(page, wine(name));
  await page.goto(`${BASE}/dashboard`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('complementary').getByRole('button', { name: 'Add a bottle' }).click();
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('dialog', { name: 'Add a bottle' }).getByRole('button', { name: /Choose from gallery/ }).click();
  await (await chooser).setFiles({ name: 'label.png', mimeType: 'image/png', buffer: PNG });

  const sheet = page.getByRole('dialog', { name: `${name} · Ceptura` });
  await expect(sheet.getByText('2 of 2 AI agents agree')).toBeVisible();
  await expect(sheet.getByText('Red · 2022 · Dealu Mare, România')).toBeVisible();
  await expect(sheet.getByText('How many bottles?')).toBeVisible();
  await sheet.getByText("See the wine's details").click();
  await expect(sheet.locator('details').getByText('Pairs with')).toBeVisible();
  await expect(sheet.getByRole('button', { name: 'Add 1 bottle' })).toBeVisible();
});
