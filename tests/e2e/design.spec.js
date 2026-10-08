import { expect, test } from '@playwright/test';
import { BASE } from './helpers';

test('componentele de bază: tab-uri cu tastatura, chip-uri, panou accesibil, toate temele', async ({ page }) => {
  await page.goto(`${BASE}/design`);
  const showcase = page.locator('div[data-theme]').first();

  // Tab-urile de temă: săgețile mută selecția și schimbă tokenii
  const themeTabs = page.getByRole('tablist', { name: 'Tema afișată' });
  await expect(showcase).toHaveAttribute('data-theme', 'a');
  await themeTabs.getByRole('tab', { selected: true }).focus();
  for (const id of ['b', 'c', 'd', 'e']) {
    await page.keyboard.press('ArrowRight');
    await expect(showcase).toHaveAttribute('data-theme', id);
    await expect(themeTabs.getByRole('tab', { selected: true })).toBeFocused();
  }
  await page.keyboard.press('ArrowRight');
  await expect(showcase).toHaveAttribute('data-theme', 'a');

  // Chip-urile de filtru sunt butoane comutabile
  const filters = page.getByRole('group', { name: 'Filtrează după tip' });
  await filters.getByRole('button', { name: /Roșu/ }).click();
  await expect(filters.getByRole('button', { name: /Roșu/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(filters.getByRole('button', { name: /Toate/ })).toHaveAttribute('aria-pressed', 'false');

  // Câmpul cu eroare e marcat și descris
  const year = page.getByLabel('Anul recoltei');
  await expect(year).toHaveAttribute('aria-invalid', 'true');
  await expect(year).toHaveAccessibleDescription('Anul nu poate fi în viitor');

  // Panoul: se deschide ca dialog, Escape îl închide și focusul revine pe buton
  const open = page.getByRole('button', { name: 'Filtre' });
  await open.click();
  const dialog = page.getByRole('dialog', { name: 'Filtre' });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(open).toBeFocused();

  // Butonul de închidere din panou
  await open.click();
  await dialog.getByRole('button', { name: 'Închide' }).click();
  await expect(dialog).toBeHidden();
});
