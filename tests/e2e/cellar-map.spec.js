import { expect, test } from '@playwright/test';
import { BASE, addWine, signUpViaApi } from './helpers';

// 4.1: harta pivniței. Raft nou, sticla pusă într-un locaș, „Unde e sticla?”, legătura din pagina vinului,
// iar după ultima sticlă locașul se eliberează
test('harta pivniței: raft, locaș, căutare și eliberarea la ultima sticlă', async ({ page }) => {
  test.setTimeout(90_000);
  await signUpViaApi(page);
  const name = `Harta E2E ${Date.now()}`;
  await addWine(page, { name, quantity: 1 });

  await page.getByRole('link', { name: 'Harta pivniței' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Harta pivniței' })).toBeVisible();
  await page.waitForLoadState('networkidle');

  await page.getByRole('button', { name: 'Raft nou' }).click();
  const sheet = page.getByRole('dialog', { name: 'Raft nou' });
  await sheet.getByLabel('Numele raftului').fill('Raft A');
  await sheet.getByLabel('Rânduri').fill('2');
  await sheet.getByLabel('Coloane').fill('3');
  await sheet.getByRole('button', { name: 'Adaugă raftul' }).click();
  await expect(page.getByText('Raftul e adăugat')).toBeVisible();

  await page.getByRole('gridcell', { name: 'B2: liber' }).click();
  const slot = page.getByRole('dialog', { name: 'Locașul B2 · Raft A' });
  await slot.getByLabel('Vinul pus aici').selectOption({ label: `${name} · 1 sticlă în pivniță` });
  await slot.getByRole('button', { name: 'Pune aici' }).click();
  await expect(page.getByText('Sticla e pe hartă')).toBeVisible();
  await expect(page.getByRole('gridcell', { name: `B2: ${name}` })).toBeVisible();

  await page.getByPlaceholder(/Unde e sticla/).fill('harta e2e');
  await expect(page.getByRole('status').filter({ hasText: 'Găsită în' })).toHaveText('Găsită în: Raft A · B2');

  // Pagina vinului arată locașul și duce la hartă
  await page.getByRole('gridcell', { name: `B2: ${name}` }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Deschide fișa vinului' }).click();
  await expect(page.getByTestId('wine-zone')).toHaveText('Raft A · B2');
  await page.waitForLoadState('networkidle');

  // Ultima sticlă: locașul se eliberează
  await page.getByRole('button', { name: 'Deschide sticla' }).first().click();
  await page.getByRole('button', { name: /Confirmi\?/ }).first().click();
  await expect(page.getByText(/Noroc/).first()).toBeVisible();
  await page.goto(`${BASE}/wines/map`);
  await expect(page.getByRole('gridcell', { name: 'B2: liber' })).toBeVisible();
});

test('harta pivniței: mutare cu schimb de locuri și drag & drop', async ({ page }) => {
  test.setTimeout(90_000);
  await signUpViaApi(page);
  const stamp = Date.now();
  const first = `Mutare A ${stamp}`;
  const second = `Mutare B ${stamp}`;
  await addWine(page, { name: first, quantity: 1 });
  await addWine(page, { name: second, quantity: 1 });
  await page.goto(`${BASE}/wines/map`);
  await page.waitForLoadState('networkidle');

  await page.getByRole('button', { name: 'Raft nou' }).click();
  const sheet = page.getByRole('dialog', { name: 'Raft nou' });
  await sheet.getByLabel('Numele raftului').fill('Raft M');
  await sheet.getByLabel('Rânduri').fill('2');
  await sheet.getByLabel('Coloane').fill('3');
  await sheet.getByRole('button', { name: 'Adaugă raftul' }).click();
  await expect(page.getByText('Raftul e adăugat')).toBeVisible();

  const place = async (label, name) => {
    await page.getByRole('gridcell', { name: `${label}: liber` }).click();
    const slot = page.getByRole('dialog', { name: `Locașul ${label} · Raft M` });
    await slot.getByLabel('Vinul pus aici').selectOption({ label: `${name} · 1 sticlă în pivniță` });
    await slot.getByRole('button', { name: 'Pune aici' }).click();
    await expect(page.getByRole('gridcell', { name: `${label}: ${name}` })).toBeVisible();
  };
  await place('A1', first);
  await place('B2', second);

  // „Mută” pe un locaș ocupat: cele două sticle își schimbă locurile
  await page.getByRole('gridcell', { name: `A1: ${first}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Mută' }).click();
  await expect(page.getByText(/Atinge locașul nou/)).toBeVisible();
  await page.getByRole('gridcell', { name: `B2: ${second}` }).click();
  await expect(page.getByText('Sticla e mutată')).toBeVisible();
  await expect(page.getByRole('gridcell', { name: `B2: ${first}` })).toBeVisible();
  await expect(page.getByRole('gridcell', { name: `A1: ${second}` })).toBeVisible();

  // Drag & drop (desktop) pe un locaș liber
  await page.getByRole('gridcell', { name: `A1: ${second}` }).dragTo(page.getByRole('gridcell', { name: 'A3: liber' }));
  await expect(page.getByRole('gridcell', { name: `A3: ${second}` })).toBeVisible();
  await expect(page.getByRole('gridcell', { name: 'A1: liber' })).toBeVisible();
});

test('harta pivniței: mai multe sticle într-un locaș, scad când deschizi sticle', async ({ page }) => {
  test.setTimeout(90_000);
  await signUpViaApi(page);
  const name = `Bin E2E ${Date.now()}`;
  await addWine(page, { name, quantity: 4 });
  await page.goto(`${BASE}/wines/map`);
  await page.waitForLoadState('networkidle');

  await page.getByRole('button', { name: 'Raft nou' }).click();
  const sheet = page.getByRole('dialog', { name: 'Raft nou' });
  await sheet.getByLabel('Numele raftului').fill('Cub');
  await sheet.getByLabel('Rânduri').fill('1');
  await sheet.getByLabel('Coloane').fill('2');
  await sheet.getByRole('button', { name: 'Adaugă raftul' }).click();
  await expect(page.getByText('Raftul e adăugat')).toBeVisible();

  await page.getByRole('gridcell', { name: 'A1: liber' }).click();
  const slot = page.getByRole('dialog', { name: 'Locașul A1 · Cub' });
  await slot.getByLabel('Vinul pus aici').selectOption({ label: `${name} · 4 sticle în pivniță` });
  await slot.getByLabel('Sticle în locaș').fill('3');
  await slot.getByRole('button', { name: 'Pune aici' }).click();
  await expect(page.getByRole('gridcell', { name: `A1: ${name} (3 sticle)` })).toBeVisible();

  // Două sticle deschise: rămân 2, deci locașul scade la 2
  await page.getByRole('gridcell', { name: `A1: ${name} (3 sticle)` }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Deschide fișa vinului' }).click();
  await page.waitForLoadState('networkidle');
  for (const left of ['3', '2']) {
    await page.getByRole('button', { name: 'Deschide sticla' }).first().click();
    await page.getByRole('button', { name: /Confirmi\?/ }).first().click();
    await expect(page.getByTestId('wine-bottles')).toHaveText(left);
  }
  await page.goto(`${BASE}/wines/map`);
  await expect(page.getByRole('gridcell', { name: `A1: ${name} (2 sticle)` })).toBeVisible();
});

test('harta pivniței: o sticlă stă într-un singur loc (nu apar mai multe sticle decât are vinul)', async ({ page }) => {
  await signUpViaApi(page);
  const name = `Toate E2E ${Date.now()}`;
  await addWine(page, { name, quantity: 2 });
  await page.goto(`${BASE}/wines/map`);
  await page.waitForLoadState('networkidle');

  await page.getByRole('button', { name: 'Raft nou' }).click();
  const sheet = page.getByRole('dialog', { name: 'Raft nou' });
  await sheet.getByLabel('Numele raftului').fill('Lada');
  await sheet.getByLabel('Rânduri').fill('1');
  await sheet.getByLabel('Coloane').fill('3');
  await sheet.getByRole('button', { name: 'Adaugă raftul' }).click();
  await expect(page.getByText('Raftul e adăugat')).toBeVisible();

  await page.getByRole('gridcell', { name: 'A1: liber' }).click();
  const first = page.getByRole('dialog', { name: 'Locașul A1 · Lada' });
  await first.getByLabel('Vinul pus aici').selectOption({ label: `${name} · 2 sticle în pivniță` });
  await first.getByLabel('Sticle în locaș').fill('2');
  await first.getByRole('button', { name: 'Pune aici' }).click();
  await expect(page.getByRole('gridcell', { name: `A1: ${name} (2 sticle)` })).toBeVisible();

  // Ambele sticle sunt deja în A1: același vin nu mai poate apărea și în A2
  await page.getByRole('gridcell', { name: 'A2: liber' }).click();
  const second = page.getByRole('dialog', { name: 'Locașul A2 · Lada' });
  await second.getByLabel('Vinul pus aici').selectOption({ label: `${name} · 2 sticle în pivniță` });
  await second.getByRole('button', { name: 'Pune aici' }).click();
  await expect(page.getByText('Toate sticlele acestui vin sunt deja pe hartă. Scoate una dintr-un locaș sau mut-o.')).toBeVisible();
  await page.goto(`${BASE}/wines/map`);
  await expect(page.getByRole('gridcell', { name: 'A2: liber' })).toBeVisible();

  // Stocul scăzut din formular (o sticlă dată cuiva) scade și locașul: harta nu arată sticle care nu mai există
  await page.getByRole('gridcell', { name: `A1: ${name} (2 sticle)` }).click();
  await page.getByRole('dialog').getByRole('link', { name: 'Deschide fișa vinului' }).click();
  await page.getByRole('link', { name: 'Editează' }).click();
  await page.waitForLoadState('networkidle');
  await page.getByLabel('Sticle', { exact: true }).fill('1');
  await page.getByRole('button', { name: 'Salvează' }).last().click();
  await expect(page.getByTestId('wine-bottles')).toHaveText('1');
  await page.goto(`${BASE}/wines/map`);
  await expect(page.getByRole('gridcell', { name: `A1: ${name}`, exact: true })).toBeVisible();
});
