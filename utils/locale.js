import { configuredBasePath } from './appPath.mjs';

// Limbile aplicației (I18N, D2): RO + EN, structura e gata pentru altele. Prima e implicită.
export const LOCALES = [
  { id: 'ro', name: 'Română' },
  { id: 'en', name: 'English' },
];
export const DEFAULT_LOCALE = LOCALES[0].id;
export const LOCALE_COOKIE = 'vinerys-locale';
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isLocale(value) {
  return LOCALES.some((locale) => locale.id === value);
}

/** Prima limbă suportată din Accept-Language, în ordinea preferinței (q). */
export function localeFromAcceptLanguage(header) {
  if (!header) return null;
  const ranked = header
    .split(',')
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((p) => p.trim()).find((p) => p.startsWith('q='));
      return { lang: tag.toLowerCase().split('-')[0], q: q ? Number(q.slice(2)) || 0 : 1, index };
    })
    .filter((entry) => entry.lang && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return ranked.find((entry) => isLocale(entry.lang))?.lang ?? null;
}

/**
 * Limba unei cereri: cookie-ul dispozitivului (setat din Setări sau sincronizat din cont), apoi limba browserului,
 * apoi română. Contul ajunge în cookie prin LocaleSync, deci nu citim baza de date la fiecare cerere.
 */
export function resolveLocale({ cookie, acceptLanguage } = {}) {
  if (isLocale(cookie)) return cookie;
  return localeFromAcceptLanguage(acceptLanguage) ?? DEFAULT_LOCALE;
}

/** Limba unei cereri din headerele ei (Cookie + Accept-Language), pentru codul de server fără next/headers. */
export function localeFromRequestHeaders(headers) {
  const cookie = headers?.get?.('cookie')?.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([a-z]{2})`))?.[1];
  return resolveLocale({ cookie, acceptLanguage: headers?.get?.('accept-language') });
}

// Doar în browser: ține minte limba pe acest dispozitiv
export function writeLocaleCookie(locale) {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=${configuredBasePath() || '/'}; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
}

export function readLocaleCookie() {
  const match = document.cookie.match(new RegExp(`(?:^|; )${LOCALE_COOKIE}=([a-z]{2})`));
  return match && isLocale(match[1]) ? match[1] : null;
}
