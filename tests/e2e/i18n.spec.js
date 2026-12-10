import { expect, test } from '@playwright/test';
import { BASE, addWine, signUpViaApi } from './helpers';

// I18N: limba se alege din Setări, se ține minte pe dispozitiv și pe cont
test('limba: română implicit; engleza din Setări schimbă meniul și rămâne după reîncărcare', async ({ page, browser }) => {
  // Parcurge toate ecranele traduse, deci durează mai mult decât un test obișnuit
  test.setTimeout(120_000);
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
  // Validarea de pe server (zod, mesaj românesc în schemă) ajunge tradusă
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Create list' }).click();
  await expect(page.getByText('Give the list a name')).toBeVisible();
  await page.goto(`${BASE}/tastings`);
  await expect(page.getByRole('heading', { level: 1, name: 'Tasting journal' })).toBeVisible();
  await page.goto(`${BASE}/wrapped`);
  await expect(page.getByText('The cellar today')).toBeVisible();
  await expect(page.getByText(/You haven't opened a bottle/)).toBeVisible();
  await page.goto(wineUrl.replace('/wines/', '/q/'));
  await expect(page.getByText('Scanned bottle')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Open a bottle' })).toBeVisible();

  // Formularul vinului, adăugarea rapidă și importul în engleză
  await page.goto(`${BASE}/wines/add`);
  await expect(page.getByRole('heading', { level: 1, name: 'Add a wine' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Quick add' })).toBeVisible();
  await expect(page.getByLabel('Wine name')).toBeVisible();
  await expect(page.getByLabel('Wine type')).toContainText('Sparkling');
  await expect(page.getByRole('group', { name: 'Aroma suggestions' }).getByRole('button', { name: '+ cherry' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add to the cellar' })).toBeVisible();
  await page.goto(wineUrl.replace('/wines/', '/wines/edit/'));
  await expect(page.getByLabel('Wine name')).toHaveValue('English Cellar Wine');
  await page.goto(`${BASE}/wines/import`);
  await expect(page.getByRole('heading', { level: 1, name: 'Import from CSV' })).toBeVisible();
  await expect(page.getByLabel('CSV file')).toBeVisible();

  // Alt dispozitiv, fără cookie: limba vine din cont
  const origin = new URL(page.url()).origin;
  const other = await browser.newContext({ baseURL: origin });
  const otherPage = await other.newPage();
  const signedIn = await otherPage.request.post(`${BASE}/api/auth/sign-in/email`, { data: { email, password: 'E2e-Password-123' }, headers: { Origin: origin } });
  expect(signedIn.ok(), `autentificarea pe al doilea dispozitiv: ${signedIn.status()}`).toBeTruthy();
  await otherPage.goto(`${BASE}/dashboard`);
  await expect.poll(() => otherPage.locator('html').getAttribute('lang'), { timeout: 15_000 }).toBe('en');
  await other.close();
});

test('autentificarea în engleză (limba din cookie, fără cont)', async ({ page, context }) => {
  await context.addCookies([{ name: 'vinerys-locale', value: 'en', url: 'http://localhost:3200' }]);
  await page.goto(`${BASE}/sign-in`);
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeVisible();
  // Titlul implicit al site-ului (pagina nu are unul propriu) e și el în limba aleasă
  await expect(page).toHaveTitle('Vinerys — Digital wine cellar');
  await expect(page.getByLabel('Email address')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Enter the cellar' })).toBeVisible();
  await page.getByRole('link', { name: 'Create your cellar' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Create your cellar' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Privacy policy' })).toBeVisible();
  await page.goto(`${BASE}/forgot-password`);
  await expect(page.getByRole('button', { name: 'Send the link' })).toBeVisible();
  await page.goto(`${BASE}/reset-password`);
  await expect(page.getByText('The reset link is invalid or has expired.')).toBeVisible();

  // Paginile publice, legale și de stare, tot fără cont
  await page.goto(`${BASE}/legal/privacy`);
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
  await expect(page.getByText('Last updated: October 11, 2026')).toBeVisible();
  await page.goto(`${BASE}/legal/terms`);
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
  await page.goto(`${BASE}/crama/nu-exista`);
  await expect(page.getByRole('heading', { level: 1, name: 'Collection unavailable' })).toBeVisible();
  await page.goto(`${BASE}/offline`);
  await expect(page.getByRole('heading', { level: 1, name: 'The cellar is offline' })).toBeVisible();
  await page.goto(`${BASE}/pagina-care-nu-exista`);
  await expect(page.getByRole('heading', { level: 1, name: 'This page has been drunk' })).toBeVisible();
});

test('limba browserului fără cookie; contul nou păstrează limba în care a fost creat', async ({ browser }) => {
  const baseURL = 'http://localhost:3200';
  const english = await browser.newContext({ locale: 'en-US', baseURL });
  const page = await english.newPage();
  await page.goto(`${BASE}/sign-in`);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1, name: 'Welcome back' })).toBeVisible();

  // Cont creat dintr-un browser în engleză → user.locale = en; pe un dispozitiv în română, limba vine din cont
  // page.request nu trimite singur Accept-Language, deci îl dăm ca browserul
  const { email } = await signUpViaApi(page, { headers: { 'Accept-Language': 'en-US,en;q=0.9' } });
  await english.close();
  const romanian = await browser.newContext({ locale: 'ro-RO', baseURL });
  const other = await romanian.newPage();
  const signedIn = await other.request.post(`${BASE}/api/auth/sign-in/email`, { data: { email, password: 'E2e-Password-123' }, headers: { Origin: baseURL } });
  expect(signedIn.ok(), `autentificarea pe al doilea dispozitiv: ${signedIn.status()}`).toBeTruthy();
  await other.goto(`${BASE}/dashboard`);
  await expect.poll(() => other.locator('html').getAttribute('lang'), { timeout: 15_000 }).toBe('en');
  await romanian.close();
});
