import { createTranslator } from 'next-intl';
import en from '../messages/en.json';
import ro from '../messages/ro.json';
import { DEFAULT_LOCALE, isLocale } from './locale';

const MESSAGES: Record<string, typeof ro> = { ro, en };

/** Cheile vin ca text (inclusiv compuse, ex. `${key}One`), deci traducătorul e tipat simplu: cheie → text */
export type Translate = (key: string, values?: Record<string, string | number>) => string;

/** Traducătorul pentru o limbă, în afara unei cereri (notificări push, joburi programate, funcții pure). */
export function translatorFor(locale: string | null | undefined, namespace?: string): Translate {
  const lang: string = isLocale(locale) ? (locale as string) : DEFAULT_LOCALE;
  return createTranslator({ locale: lang, messages: MESSAGES[lang], namespace: namespace as never }) as unknown as Translate;
}
