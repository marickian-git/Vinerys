import { expect, test } from '@playwright/test';
import { BASE, signUpViaApi } from './helpers';

// Setări → agenți AI (AISettingsSection, #74): adăugare, persistență, oprire, editare cu Escape, ștergere.
// Salvarea nu apelează furnizorul, deci cheia și modelul pot fi inventate.
test('agenți AI: adaug, opresc, editez și șterg un agent', async ({ page }) => {
  await signUpViaApi(page);
  await page.goto(`${BASE}/settings`);
  await page.waitForLoadState('networkidle');

  await page.getByRole('button', { name: /Adaugă primul agent AI/ }).click();
  const modal = page.getByRole('dialog', { name: 'Adaugă un agent AI' });
  await expect(modal).toBeVisible();
  await modal.getByLabel('Numele agentului').fill('Agent E2E');
  await modal.getByLabel('Model ID').fill('gemini-2.0-flash');
  await modal.getByLabel('Cheie API').fill('cheie-de-test-123');
  await modal.getByRole('button', { name: /Setări avansate/ }).click();
  await expect(modal.getByLabel('Prioritate')).toBeVisible();
  await modal.getByRole('button', { name: 'Salvează agentul' }).click();
  await expect(page.getByText('Agent adăugat')).toBeVisible();
  await expect(modal).toBeHidden();

  // Agentul e salvat pe server (id real după reîncărcare)
  await page.reload();
  await page.waitForLoadState('networkidle');
  const card = page.locator('article', { has: page.getByRole('heading', { name: 'Agent E2E' }) });
  await expect(card).toBeVisible();
  await expect(card.getByText('gemini-2.0-flash')).toBeVisible();

  const toggle = card.getByRole('checkbox');
  await expect(toggle).toBeChecked();
  await toggle.click({ force: true });
  await expect(toggle).not.toBeChecked();
  await expect(card.getByText('Oprit', { exact: true })).toBeVisible();

  await card.getByRole('button', { name: 'Editează' }).click();
  await expect(page.getByRole('dialog', { name: 'Editează agentul AI' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog', { name: 'Editează agentul AI' })).toBeHidden();

  await card.getByRole('button', { name: 'Acțiuni pentru Agent E2E', exact: true }).click();
  await page.getByRole('dialog', { name: 'Ștergi „Agent E2E”?' }).getByRole('button', { name: 'Șterge' }).click();
  await expect(page.getByText('Agent șters')).toBeVisible();
  await expect(page.getByText('Niciun agent AI configurat')).toBeVisible();
});
