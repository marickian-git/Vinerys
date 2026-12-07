import { expect, test } from '@playwright/test';
import { BASE, addWine, signUpViaApi } from './helpers';

test('Sommelier fără agenți AI: mesaj clar, conversația rămâne utilizabilă', async ({ page }) => {
  await signUpViaApi(page);
  await page.goto(`${BASE}/sommelier`);
  await page.getByRole('button', { name: 'Ce vinuri trebuie să beau curând?' }).click();
  const log = page.getByRole('log', { name: 'Conversația cu Sommelierul' });
  await expect(log.getByText('Ce vinuri trebuie să beau curând?')).toBeVisible();
  await expect(log.getByText(/Configurează cel puțin un agent AI/)).toBeVisible();
  await expect(page.getByLabel('Întrebarea ta')).toBeEnabled();

  // „Conversație nouă” golește conversația și readuce sugestiile de început
  await page.getByRole('button', { name: 'Conversație nouă' }).click();
  await expect(log.getByText('Ce vinuri trebuie să beau curând?')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Ce vinuri trebuie să beau curând?' })).toBeVisible();
});

test('Sommelier: subtitlul numără sticlele, iar planul weekendului e alături', async ({ page }) => {
  await signUpViaApi(page);
  await page.goto(`${BASE}/sommelier`);
  await expect(page.getByText('Adaugă sticle în pivniță și îți recomand doar din ele')).toBeVisible();
  await addWine(page, { name: `Sommelier E2E ${Date.now()}`, quantity: 3 });
  await page.goto(`${BASE}/sommelier`);
  await expect(page.getByText('Alege doar din cele 3 de sticle ale tale')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Planul weekendului' })).toBeVisible();
  await page.getByRole('link', { name: /Ce gătesc azi\?/ }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/pairing$`));
});
