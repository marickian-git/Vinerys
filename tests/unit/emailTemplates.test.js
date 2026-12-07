import { describe, expect, it } from 'vitest';
import { emailLayout, EMAIL_LANGS, resetPasswordEmail, verifyEmailEmail } from '@/utils/emailTemplates';

const url = 'https://casa.example/crama/reset-password?token=abc&x=1';

describe('emailurile tranzacționale (#118)', () => {
  it('resetarea parolei: subiect, buton, link și versiune text, în română implicit', () => {
    const email = resetPasswordEmail({ name: 'Ana', url });
    expect(email.subject).toBe('Resetează parola Vinerys');
    expect(email.html).toContain('<html lang="ro">');
    expect(email.html).toContain('Alege o parolă nouă');
    expect(email.html).toContain('token=abc&amp;x=1');
    expect(email.text).toContain(`Alege o parolă nouă: ${url}`);
    expect(email.text).toContain('Salut, Ana!');
    expect(email.text).not.toContain('<');
  });

  it('confirmarea emailului în engleză', () => {
    const email = verifyEmailEmail({ name: 'Ana', url, lang: 'en' });
    expect(email.subject).toBe('Confirm your email — Vinerys');
    expect(email.html).toContain('<html lang="en">');
    expect(email.text).toContain('Hi Ana!');
    expect(email.text).toContain('Confirm address: ');
  });

  it('o limbă necunoscută cade pe română', () => {
    expect(verifyEmailEmail({ url, lang: 'xx' }).subject).toBe('Confirmă adresa de email — Vinerys');
    expect(EMAIL_LANGS).toEqual(['ro', 'en']);
  });

  it('escapează datele utilizatorului', () => {
    const email = resetPasswordEmail({ name: '<script>alert(1)</script>', url });
    expect(email.html).not.toContain('<script>alert(1)</script>');
    expect(email.html).toContain('&lt;script&gt;');
  });

  it('dark mode prin prefers-color-scheme și culori inline pentru clienții fără <style>', () => {
    const { html } = verifyEmailEmail({ url });
    expect(html).toContain('name="color-scheme" content="light dark"');
    expect(html).toContain('@media (prefers-color-scheme: dark)');
    expect(html).toMatch(/<body class="vy-bg" style="[^"]*background:#f3eee5/);
  });

  it('layout-ul comun acceptă o listă (pentru „de băut curând” și Wrapped)', () => {
    const { html, text } = emailLayout({
      title: 'De băut curând', intro: 'Trei vinuri ies din fereastră anul ăsta.', actionLabel: 'Deschide pivnița', actionUrl: url,
      items: [{ title: 'Cannonau di Sardegna 2016', detail: 'până în decembrie' }, { title: 'Byzantium Rosé 2023' }],
    });
    expect(html).toContain('Cannonau di Sardegna 2016');
    expect(text).toContain('• Cannonau di Sardegna 2016 — până în decembrie');
    expect(text).toContain('• Byzantium Rosé 2023');
  });
});
