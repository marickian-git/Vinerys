import { expect, test } from '@playwright/test';
import { BASE, signUpViaApi } from './helpers';

test('telefon: meniul plutitor duce peste tot, iar butonul din mijloc deschide adăugarea', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUpViaApi(page);
  await page.goto(`${BASE}/dashboard`);

  const nav = page.getByRole('navigation', { name: 'Navigare principală' });
  await expect(nav).toHaveCount(1);
  await expect(nav.getByRole('link', { name: 'Acasă' })).toHaveAttribute('aria-current', 'page');
  await expect(page.locator('aside')).toBeHidden();

  await nav.getByRole('link', { name: 'Pivniță' }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/wines$`));
  await expect(nav.getByRole('link', { name: 'Pivniță' })).toHaveAttribute('aria-current', 'page');

  await nav.getByRole('link', { name: 'Sommelier' }).click();
  await expect(page.getByRole('heading', { name: 'Sommelier', level: 1 })).toBeVisible();

  await nav.getByRole('link', { name: 'Profil' }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/profile$`));

  // Butonul din mijloc: panoul cu cele 3 variante, Escape îl închide
  await nav.getByRole('button', { name: 'Adaugă o sticlă' }).click();
  const sheet = page.getByRole('dialog', { name: 'Adaugă o sticlă' });
  await expect(sheet.getByRole('button', { name: /Fotografiază eticheta/ })).toBeVisible();
  await expect(sheet.getByRole('button', { name: /Alege din galerie/ })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  // Formularul are bara lui jos, deci meniul plutitor dispare
  await nav.getByRole('button', { name: 'Adaugă o sticlă' }).click();
  await sheet.getByRole('link', { name: /Completează manual/ }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/wines/add$`));
  await expect(page.getByRole('navigation', { name: 'Navigare principală' })).toHaveCount(0);
});

test('desktop: bara laterală înlocuiește meniul plutitor', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const { name } = await signUpViaApi(page);
  await page.goto(`${BASE}/wines`);

  const sidebar = page.locator('aside');
  await expect(sidebar).toBeVisible();
  const nav = sidebar.getByRole('navigation', { name: 'Navigare principală' });
  await expect(nav.getByRole('link', { name: 'Pivniță' })).toHaveAttribute('aria-current', 'page');
  // Meniul plutitor e în pagină, dar ascuns pe desktop
  await expect(page.getByRole('navigation', { name: 'Navigare principală' })).toHaveCount(1);

  await sidebar.getByRole('link', { name: 'Setări' }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/settings$`));
  await sidebar.getByRole('link', { name: new RegExp(name) }).click();
  await expect(page).toHaveURL(new RegExp(`${BASE}/profile$`));

  await sidebar.getByRole('button', { name: 'Adaugă o sticlă' }).click();
  await expect(page.getByRole('dialog', { name: 'Adaugă o sticlă' })).toBeVisible();
});

test('navigația nu apare pe paginile de autentificare', async ({ page }) => {
  await page.goto(`${BASE}/sign-in`);
  await expect(page.getByRole('navigation', { name: 'Navigare principală' })).toHaveCount(0);
});
