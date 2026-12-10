import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { BASE, addWine, openWine, signUpViaApi } from './helpers';

// REFACTOR-007: verificare automată WCAG 2.1 A/AA (axe-core) pe ecranele principale
const PAGES = ['/dashboard', '/wines', '/wines/add', '/wines/import', '/pairing', '/sommelier', '/planner', '/lists', '/tastings', '/value', '/settings', '/profile', '/wrapped'];

async function violations(page) {
  // Fără animații: axe măsoară contrastul paginii finale, nu al unui fade-in pe jumătate
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length}× ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
}

test('paginile publice nu au încălcări WCAG A/AA', async ({ page }) => {
  const report = {};
  for (const path of ['/sign-in', '/sign-up', '/legal/privacy']) {
    await page.goto(`${BASE}${path}`);
    const found = await violations(page);
    if (found.length) report[path] = found;
  }
  expect(report).toEqual({});
});

test('ecranele principale nu au încălcări WCAG A/AA', async ({ page }) => {
  test.setTimeout(150_000);
  await signUpViaApi(page);
  await addWine(page, { name: 'Vin Accesibil', quantity: 2 });
  const report = {};
  for (const path of PAGES) {
    await page.goto(`${BASE}${path}`);
    await page.waitForLoadState('networkidle');
    const found = await violations(page);
    if (found.length) report[path] = found;
  }
  await page.goto(`${BASE}/wines`);
  await openWine(page, 'Vin Accesibil');
  await page.waitForLoadState('networkidle');
  const detail = await violations(page);
  if (detail.length) report['/wines/[id]'] = detail;
  expect(report).toEqual({});
});

test('tastatura: link „Sari la conținut”, panoul „Adaugă o sticlă” se deschide și se închide cu Escape', async ({ page }) => {
  await signUpViaApi(page);
  await page.goto(`${BASE}/dashboard`);
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Sari la conținut' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#continut')).toBeFocused();

  const add = page.getByRole('complementary').getByRole('button', { name: 'Adaugă o sticlă' });
  await add.focus();
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog', { name: 'Adaugă o sticlă' });
  await expect(sheet).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(add).toBeFocused();
});

// WCAG 1.4.10 (reflow): la 320 px (echivalentul zoom-ului 400%) conținutul nu cere derulare orizontală
test('reflow: ecranele principale încap la 320 px fără derulare orizontală', async ({ page }) => {
  test.setTimeout(120_000);
  await signUpViaApi(page);
  await addWine(page, { name: 'Vin Îngust', quantity: 2 });
  await page.setViewportSize({ width: 320, height: 720 });
  const overflowing = [];
  for (const path of [...PAGES, '/stats', '/sign-in']) {
    await page.goto(`${BASE}${path}`);
    await page.waitForLoadState('networkidle');
    const width = await page.evaluate(() => document.documentElement.scrollWidth);
    if (width > 320) overflowing.push(`${path}: ${width}px`);
  }
  expect(overflowing).toEqual([]);
});

// WCAG 2.4.7 / 1.4.11: inelul de focus e accentul temei, vizibil și pe tema deschisă (B)
test('focus vizibil din tastatură și pe tema deschisă', async ({ page, context }) => {
  await signUpViaApi(page);
  await context.addCookies([{ name: 'vinerys-theme', value: 'b', url: new URL(BASE, 'http://localhost:3200').origin }]);
  await page.goto(`${BASE}/wines`);
  await page.waitForLoadState('networkidle');
  await page.keyboard.press('Tab'); // Sari la conținut
  await page.keyboard.press('Tab');
  const outline = await page.evaluate(() => {
    const style = getComputedStyle(document.activeElement);
    return { style: style.outlineStyle, width: style.outlineWidth, color: style.outlineColor };
  });
  expect(outline.style).toBe('solid');
  expect(outline.width).toBe('2px');
  // Accentul temei B (bordo), nu rozul vechi
  expect(outline.color).toBe('rgb(123, 31, 46)');
});
