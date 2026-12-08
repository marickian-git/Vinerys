import { expect, test } from '@playwright/test';
import { BASE, signUpViaApi } from './helpers';

// I18N: limba se alege din Setări, se ține minte pe dispozitiv și pe cont
test('limba: română implicit; engleza din Setări schimbă meniul și rămâne după reîncărcare', async ({ page, browser }) => {
  const { email } = await signUpViaApi(page);
  await page.goto(`${BASE}/settings`);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('html')).toHaveAttribute('lang', 'ro');
  const nav = page.getByRole('navigation', { name: 'Navigare principală' });
  await expect(nav.getByRole('link', { name: 'Pivniță' })).toBeVisible();

  await page.getByLabel('Limba aplicației').selectOption('en');
  await expect(page.getByText('Language saved')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  const navEn = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(navEn.getByRole('link', { name: 'Cellar' })).toBeVisible();

  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByLabel('App language')).toHaveValue('en');

  // Acasă în engleză (pivniță goală)
  await page.goto(`${BASE}/dashboard`);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/What are we drinking (tonight|today)\?/);
  await expect(page.getByRole('heading', { name: 'Add your first bottle' })).toBeVisible();

  // Alt dispozitiv, fără cookie: limba vine din cont
  const origin = new URL(page.url()).origin;
  const other = await browser.newContext({ baseURL: origin });
  const otherPage = await other.newPage();
  await otherPage.request.post(`${BASE}/api/auth/sign-in/email`, { data: { email, password: 'E2e-Password-123' }, headers: { Origin: origin } });
  await otherPage.goto(`${BASE}/dashboard`);
  await expect.poll(() => otherPage.locator('html').getAttribute('lang'), { timeout: 15_000 }).toBe('en');
  await other.close();
});
