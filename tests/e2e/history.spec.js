import { expect, test } from '@playwright/test';
import { BASE, addWine, openWine, signUpViaApi } from './helpers';

// Istoricul vinului (1.2): cronologia pe pagina vinului; în pivnița comună apare și cine a făcut acțiunea
test('istoric: adăugare și consum; în pivnița comună, autorul fiecărei acțiuni', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const baseURL = 'http://localhost:3200';
  await signUpViaApi(page, { name: 'Ana Istoric' });
  const name = `Istoric E2E ${Date.now()}`;
  await addWine(page, { name, quantity: 3 });
  await openWine(page, name);
  const wineUrl = new URL(page.url()).pathname;
  const history = page.locator('section', { has: page.getByRole('heading', { name: 'Istoric' }) });
  await expect(history.getByText('Adăugat în pivniță (3 sticle)')).toBeVisible();
  // Singur în pivniță: fără nume în dreptul acțiunilor
  await expect(history.getByText('Tu ·')).toHaveCount(0);

  // Un membru cu drept de modificare deschide o sticlă
  await page.goto(`${BASE}/settings`);
  await page.waitForLoadState('networkidle');
  const section = page.locator('section', { has: page.getByRole('heading', { name: 'Pivnița comună' }) });
  await section.getByRole('button', { name: 'Creează link de invitație' }).click();
  const inviteUrl = await section.getByLabel('Linkul de invitație').inputValue();

  const memberContext = await browser.newContext({ baseURL, locale: 'ro-RO' });
  const member = await memberContext.newPage();
  await signUpViaApi(member, { name: 'Ion Editor' });
  await member.goto(new URL(inviteUrl).pathname);
  await member.waitForLoadState('networkidle');
  await member.getByRole('button', { name: 'Intră în pivniță' }).click();
  await expect(member).toHaveURL(new RegExp(`${BASE}/dashboard$`), { timeout: 15_000 });
  await member.goto(wineUrl);
  await member.waitForLoadState('networkidle');
  await member.getByRole('button', { name: 'Deschide sticla' }).first().click();
  await member.getByRole('button', { name: /Confirmi\?/ }).first().click();
  await expect(member.getByTestId('wine-bottles')).toHaveText('2');
  await memberContext.close();

  // Proprietarul vede cine a făcut fiecare acțiune
  await page.goto(wineUrl);
  await expect(history.getByText('Ion Editor ·')).toBeVisible();
  await expect(history.getByText('Deschisă o sticlă (mai rămân 2)')).toBeVisible();
  await expect(history.getByText('Tu ·')).toBeVisible();
});
