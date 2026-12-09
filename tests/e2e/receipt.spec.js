import { expect, test } from '@playwright/test';
import { BASE, signUpViaApi } from './helpers';

// 4.7: „Bon sau mai multe sticle” din panoul de adăugare. Furnizorii AI sunt apelați de pe server (nu se pot simula
// aici), deci testul acoperă intrarea, pagina și acțiunea până la verificarea agentului; parsarea și potrivirea
// sunt în tests/unit/receipt.test.js
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');

test('bon sau raft: din „Adaugă o sticlă” la pagină; fără agent AI, un mesaj clar', async ({ page }) => {
  await signUpViaApi(page);
  await page.goto(`${BASE}/dashboard`);
  await page.waitForLoadState('networkidle');
  await page.getByRole('button', { name: 'Adaugă o sticlă' }).first().click();
  await page.getByRole('link', { name: /Bon sau mai multe sticle/ }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Bon sau mai multe sticle' })).toBeVisible();
  await page.waitForLoadState('networkidle');

  await page.getByLabel('Fotografiază bonul sau sticlele').setInputFiles({ name: 'bon.png', mimeType: 'image/png', buffer: PNG });
  await expect(page.getByText('Citirea bonului are nevoie de un agent AI (Setări → AI).')).toBeVisible();

  // Factura PDF se trimite ca atare (fără micșorare) până la aceeași verificare a agentului
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n'.repeat(8));
  await page.getByLabel('Alege o factură PDF').setInputFiles({ name: 'factura.pdf', mimeType: 'application/pdf', buffer: pdf });
  await expect(page.getByText('Citirea bonului are nevoie de un agent AI (Setări → AI).').last()).toBeVisible();
});
