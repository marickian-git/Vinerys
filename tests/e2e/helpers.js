import { expect } from '@playwright/test';

export const BASE = '/crama';
export const PASSWORD = 'E2e-Password-123';

export function uniqueEmail(prefix = 'e2e') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@vinerys.test`;
}

// Cont nou prin API: cookie-ul de sesiune ajunge în contextul browserului
export async function signUpViaApi(page, { name = 'E2E User', email = uniqueEmail(), headers = {} } = {}) {
  const response = await page.request.post(`${BASE}/api/auth/sign-up/email`, {
    data: { name, email, password: PASSWORD },
    headers: { Origin: new URL(page.context()._options.baseURL || 'http://localhost:3200').origin, ...headers },
  });
  expect(response.ok()).toBeTruthy();
  return { name, email };
}

export async function addWine(page, { name, quantity = 1, estimatedValue } = {}) {
  await page.goto(`${BASE}/wines/add`);
  // Completat înainte de hidratare, formularul controlat se golește și salvarea rămâne pe /wines/add
  await page.waitForLoadState('networkidle');
  // Câmpurile se caută în română sau engleză (i18n.spec adaugă un vin cu interfața în engleză)
  await page.getByPlaceholder(/^(ex\.|e\.g\.) Château Margaux$/).fill(name);
  await page.getByLabel(/^(Sticle|Bottles)$/).fill(String(quantity));
  if (estimatedValue !== undefined) await page.getByLabel(/^(Valoare estimată|Estimated value)$/).fill(String(estimatedValue));
  // Formularul e pe o singură pagină; „Adaugă în pivniță” apare și în previzualizarea adăugării vocale, deci ultimul
  await page.getByRole('button', { name: /^(Adaugă în pivniță|Add to the cellar)$/ }).last().click();
  // Salvarea + redirectul pot depăși 5 s la primul request pe un server proaspăt pornit
  await expect(page).toHaveURL(new RegExp(`${BASE}/wines$`), { timeout: 20_000 });
  await expect(page.getByText(name).first()).toBeVisible();
}

// Deschide pagina unui vin din listă (navigarea poate depăși 5 s pe un server încărcat)
export async function openWine(page, name) {
  const target = new RegExp(`${BASE}/wines/[^/]+$`);
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Pe desktop rândul din Pivniță deschide detaliul alături, iar „Pagina vinului” duce la pagina lui.
  // Un click înainte de hidratare se poate pierde (sau navighează direct); reîncercăm până ajungem pe pagină
  const detailLink = page.getByRole('region', { name: new RegExp(`^Detaliu: ${escaped}`) }).getByRole('link', { name: 'Pagina vinului' });
  await expect(async () => {
    if (!target.test(page.url())) {
      if (!(await detailLink.isVisible())) await page.getByRole('link', { name: new RegExp(escaped) }).first().click();
      if (!target.test(page.url()) && (await detailLink.isVisible())) await detailLink.click();
    }
    await expect(page).toHaveURL(target, { timeout: 5_000 });
  }).toPass({ timeout: 30_000 });
}
