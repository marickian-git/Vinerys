import { expect, test } from '@playwright/test';
import { BASE, PASSWORD, signUpViaApi } from './helpers';

const htmlTheme = (page) => page.locator('html').getAttribute('data-theme');

test('tema implicită e A; schimbarea din Setări se aplică imediat și rămâne după reîncărcare', async ({ page, browser }) => {
  const { email } = await signUpViaApi(page);

  await page.goto(`${BASE}/settings`);
  // Un click înainte de hidratare nu schimbă tema
  await page.waitForLoadState('networkidle');
  expect(await htmlTheme(page)).toBe('a');
  await expect(page.getByRole('radio', { name: /Cramă de noapte/ })).toHaveAttribute('aria-checked', 'true');

  await page.getByRole('radio', { name: /Bento/ }).click();
  expect(await htmlTheme(page)).toBe('e');
  await expect(page.getByText('e salvată')).toBeVisible();

  // După reîncărcare, tema vine din cookie înainte de afișare
  await page.reload();
  expect(await htmlTheme(page)).toBe('e');
  await expect(page.getByRole('radio', { name: /Bento/ })).toHaveAttribute('aria-checked', 'true');

  // Pe alt dispozitiv (fără cookie), tema vine din cont
  const origin = new URL(page.url()).origin;
  const other = await browser.newContext({ baseURL: origin });
  const otherPage = await other.newPage();
  await otherPage.request.post(`${BASE}/api/auth/sign-in/email`, {
    data: { email, password: PASSWORD },
    headers: { Origin: origin },
  });
  await otherPage.goto(`${BASE}/dashboard`);
  // ThemeSync aplică tema după ce sesiunea se încarcă în client (get-session nu mai e în limita globală pe IP)
  await expect.poll(() => htmlTheme(otherPage), { timeout: 15_000 }).toBe('e');
  await other.close();
});

test('un cookie de temă invalid e ignorat', async ({ page, context }) => {
  const url = new URL(page.context()._options.baseURL || 'http://localhost:3200');
  await context.addCookies([{ name: 'vinerys-theme', value: 'z', domain: url.hostname, path: '/crama' }]);
  await page.goto(`${BASE}/sign-in`);
  expect(await htmlTheme(page)).toBe('a');
});
