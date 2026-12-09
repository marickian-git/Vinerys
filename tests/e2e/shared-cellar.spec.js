import { expect, test } from '@playwright/test';
import { BASE, addWine, signUpViaApi } from './helpers';

// Pivnița comună (1.2 / 4.9, D15): proprietarul invită prin link, membrul vede pivnița cu rolul primit,
// poate reveni în pivnița lui, iar proprietarul îl poate scoate
test('pivniță comună: invitație doar pentru vizualizare, comutare și scoaterea membrului', async ({ page, browser }) => {
  test.setTimeout(90_000);
  const baseURL = 'http://localhost:3200';
  await signUpViaApi(page, { name: 'Ana Proprietar' });
  const wine = `Comun E2E ${Date.now()}`;
  await addWine(page, { name: wine, quantity: 2 });

  await page.goto(`${BASE}/settings`);
  await page.waitForLoadState('networkidle');
  const section = page.locator('section', { has: page.getByRole('heading', { name: 'Pivnița comună' }) });
  await section.getByLabel('Rolul celui invitat').selectOption('VIEWER');
  await section.getByRole('button', { name: 'Creează link de invitație' }).click();
  const inviteUrl = await section.getByLabel('Linkul de invitație').inputValue();
  expect(inviteUrl).toMatch(/\/crama\/invite\/[\w-]+$/);

  // Membrul: cont nou, deschide linkul, acceptă
  const memberContext = await browser.newContext({ baseURL, locale: 'ro-RO' });
  const member = await memberContext.newPage();
  await signUpViaApi(member, { name: 'Ion Membru' });
  await member.goto(new URL(inviteUrl).pathname);
  await expect(member.getByText('Doar vizualizare')).toBeVisible();
  await member.waitForLoadState('networkidle');
  await member.getByRole('button', { name: 'Intră în pivniță' }).click();
  await expect(member).toHaveURL(new RegExp(`${BASE}/dashboard$`), { timeout: 15_000 });
  await expect(member.getByText('Lucrezi în pivnița „Ana Proprietar” (doar vizualizare)')).toBeVisible();

  // Vede vinurile proprietarului, fără acțiuni de scriere
  await member.goto(`${BASE}/wines`);
  await expect(member.getByText(wine).first()).toBeVisible();
  await expect(member.getByRole('button', { name: 'Adaugă o sticlă' })).toHaveCount(0);

  // API-ul v1 urmează pivnița activă: vinurile proprietarului se văd, scrierile sunt refuzate pentru „Doar vizualizare”
  const api = member.request;
  const listed = await (await api.get(`${BASE}/api/v1/wines?search=${encodeURIComponent(wine)}`)).json();
  expect(listed.wines.map((w) => w.name)).toContain(wine);
  expect((await (await api.get(`${BASE}/api/v1/me`)).json()).cellar).toMatchObject({ shared: true, role: 'VIEWER', ownerName: 'Ana Proprietar' });
  const refused = await api.post(`${BASE}/api/v1/wines`, { data: { name: 'Interzis', type: 'RED' }, headers: { Origin: baseURL } });
  expect(refused.status()).toBe(403);

  // Linkul e de unică folosință
  const thirdContext = await browser.newContext({ baseURL, locale: 'ro-RO' });
  const third = await thirdContext.newPage();
  await signUpViaApi(third);
  await third.goto(new URL(inviteUrl).pathname);
  await expect(third.getByText('Invitația a fost deja folosită.')).toBeVisible();
  await thirdContext.close();

  // Membrul revine în pivnița lui: vinul proprietarului nu mai apare
  await member.goto(`${BASE}/settings`);
  await member.waitForLoadState('networkidle');
  await member.getByLabel('Lucrezi în').selectOption('');
  await expect(member.getByText('Ai trecut în altă pivniță')).toBeVisible();
  await member.goto(`${BASE}/wines`);
  await expect(member.getByText(wine)).toHaveCount(0);

  // Proprietarul îl vede în listă și îl scoate
  await page.reload();
  await page.waitForLoadState('networkidle');
  await expect(section.getByText('Ion Membru')).toBeVisible();
  await section.getByRole('button', { name: 'Scoate Ion Membru' }).click();
  await expect(page.getByText('Membrul a fost scos')).toBeVisible();
  await expect(section.getByText('Încă nu ai invitat pe nimeni.')).toBeVisible();
  await memberContext.close();
});
