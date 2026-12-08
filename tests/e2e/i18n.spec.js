import { expect, test } from '@playwright/test';
import { BASE, addWine, signUpViaApi } from './helpers';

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

  // Pivnița în engleză
  await addWine(page, { name: 'English Cellar Wine', quantity: 2 });
  await expect(page.getByRole('heading', { level: 1, name: 'Cellar' })).toBeVisible();
  await expect(page.getByText('1 wine, most urgent first')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Details: English Cellar Wine' }).getByRole('button', { name: 'Open the bottle' })).toBeVisible();
  await expect(page.getByLabel('Sort')).toBeVisible();

  // Pagina vinului în engleză
  await page.getByRole('region', { name: 'Details: English Cellar Wine' }).getByRole('link', { name: 'Wine page' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'English Cellar Wine' })).toBeVisible();
  const wineUrl = page.url();
  await expect(page.getByRole('heading', { name: 'Tasting journal' })).toBeVisible();
  await expect(page.getByRole('button', { name: '+ Add tasting' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Favourite' })).toBeVisible();
  await expect(page.getByText("We don't know the drinking window yet.")).toBeVisible();

  // Sommelier și „Ce gătesc azi?” în engleză
  await page.goto(`${BASE}/sommelier`);
  await expect(page.getByText('Picks only from your 2 bottles')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Weekend plan' })).toBeVisible();
  await expect(page.getByLabel('Your question')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Which wines should I drink soon?' })).toBeVisible();
  await page.goto(`${BASE}/pairing`);
  await expect(page.getByRole('heading', { level: 1, name: 'What am I cooking today?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Which wine do I open?' })).toBeVisible();

  // Setări și Profil în engleză
  await page.goto(`${BASE}/settings`);
  await expect(page.getByRole('heading', { level: 1, name: 'Settings' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Change password' })).toBeVisible();
  await expect(page.getByLabel('Statistics currency')).toBeVisible();
  await expect(page.getByText('The collection is private')).toBeVisible();
  await expect(page.getByRole('radio', { name: /Night cellar · default/ })).toBeVisible();
  await page.getByRole('button', { name: /Add your first AI agent/ }).click();
  const agentModal = page.getByRole('dialog', { name: 'Add an AI agent' });
  await expect(agentModal.getByLabel('Agent name')).toBeVisible();
  await agentModal.getByRole('button', { name: 'Close' }).click();
  await page.goto(`${BASE}/profile`);
  await expect(page.getByText(/member since/)).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Your tools' }).getByRole('link', { name: /Drinking plan/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Badges' })).toBeVisible();
  await expect(page.getByText('Wines from different countries')).toBeVisible();

  // Statistici, plan de consum și valoare în engleză
  await page.goto(`${BASE}/stats`);
  await expect(page.getByRole('heading', { level: 1, name: 'Statistics' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Recently added' })).toBeVisible();
  await page.goto(`${BASE}/planner`);
  await expect(page.getByRole('heading', { level: 1, name: 'Drinking plan' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'This weekend' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'No drinking window' })).toBeVisible();
  await page.goto(`${BASE}/value`);
  await expect(page.getByRole('heading', { level: 1, name: 'Cellar value' })).toBeVisible();
  await page.goto(`${BASE}/value/report`);
  await expect(page.getByRole('columnheader', { name: 'Purchase price' })).toBeVisible();

  // Liste, degustări, Wrapped și pagina sticlei (QR) în engleză
  await page.goto(`${BASE}/lists`);
  await expect(page.getByRole('heading', { level: 1, name: 'Lists' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Create list' })).toBeVisible();
  await page.goto(`${BASE}/tastings`);
  await expect(page.getByRole('heading', { level: 1, name: 'Tasting journal' })).toBeVisible();
  await page.goto(`${BASE}/wrapped`);
  await expect(page.getByText('The cellar today')).toBeVisible();
  await expect(page.getByText(/You haven't opened a bottle/)).toBeVisible();
  await page.goto(wineUrl.replace('/wines/', '/q/'));
  await expect(page.getByText('Scanned bottle')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open a bottle' })).toBeVisible();

  // Alt dispozitiv, fără cookie: limba vine din cont
  const origin = new URL(page.url()).origin;
  const other = await browser.newContext({ baseURL: origin });
  const otherPage = await other.newPage();
  await otherPage.request.post(`${BASE}/api/auth/sign-in/email`, { data: { email, password: 'E2e-Password-123' }, headers: { Origin: origin } });
  await otherPage.goto(`${BASE}/dashboard`);
  await expect.poll(() => otherPage.locator('html').getAttribute('lang'), { timeout: 15_000 }).toBe('en');
  await other.close();
});
