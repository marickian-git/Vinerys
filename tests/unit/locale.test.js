import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE, isLocale, localeFromAcceptLanguage, resolveLocale } from '@/utils/locale';

describe('limba aplicației', () => {
  it('română e implicită; doar ro și en sunt suportate', () => {
    expect(DEFAULT_LOCALE).toBe('ro');
    expect(isLocale('en')).toBe(true);
    expect(isLocale('fr')).toBe(false);
  });

  it('Accept-Language: prima limbă suportată, după q', () => {
    expect(localeFromAcceptLanguage('en-US,en;q=0.9,ro;q=0.8')).toBe('en');
    expect(localeFromAcceptLanguage('fr-FR,fr;q=0.9,ro;q=0.7,en;q=0.5')).toBe('ro');
    expect(localeFromAcceptLanguage('de;q=0.4,en;q=0.9')).toBe('en');
    expect(localeFromAcceptLanguage('fr,de')).toBeNull();
    expect(localeFromAcceptLanguage('en;q=0,ro')).toBe('ro');
    expect(localeFromAcceptLanguage('')).toBeNull();
  });

  it('cookie-ul câștigă, apoi browserul, apoi româna', () => {
    expect(resolveLocale({ cookie: 'en', acceptLanguage: 'ro' })).toBe('en');
    expect(resolveLocale({ cookie: 'xx', acceptLanguage: 'en-GB' })).toBe('en');
    expect(resolveLocale({ acceptLanguage: 'fr' })).toBe('ro');
    expect(resolveLocale()).toBe('ro');
  });
});
