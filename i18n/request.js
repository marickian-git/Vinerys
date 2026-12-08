import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { LOCALE_COOKIE, resolveLocale } from '@/utils/locale';

// I18N fără prefix în URL (aplicația stă deja sub basePath /crama): limba vine din cookie (Setări / cont),
// apoi din limba browserului (Accept-Language), apoi română
export default getRequestConfig(async () => {
  const locale = resolveLocale({
    cookie: (await cookies()).get(LOCALE_COOKIE)?.value,
    acceptLanguage: (await headers()).get('accept-language'),
  });
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
    timeZone: 'Europe/Bucharest',
  };
});
