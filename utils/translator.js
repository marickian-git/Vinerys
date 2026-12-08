import { createTranslator } from 'next-intl';
import en from '../messages/en.json';
import ro from '../messages/ro.json';
import { DEFAULT_LOCALE, isLocale } from './locale';

const MESSAGES = { ro, en };

/** Traducătorul pentru o limbă, în afara unei cereri (notificări push, joburi programate, funcții pure). */
export function translatorFor(locale, namespace) {
  const lang = isLocale(locale) ? locale : DEFAULT_LOCALE;
  return createTranslator({ locale: lang, messages: MESSAGES[lang], namespace });
}
