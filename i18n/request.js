import { cookies } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { LOCALE_COOKIE, resolveLocale } from '@/utils/locale';

// I18N fără prefix în URL (aplicația stă deja sub basePath /crama): limba vine din cookie (Setări / cont).
// Detecția din Accept-Language (resolveLocale o știe deja) pornește când ecranele sunt traduse: până atunci un
// vizitator cu browserul în engleză ar primi <html lang="en"> peste conținut românesc.
export default getRequestConfig(async () => {
  const locale = resolveLocale({ cookie: (await cookies()).get(LOCALE_COOKIE)?.value });
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
    timeZone: 'Europe/Bucharest',
  };
});
