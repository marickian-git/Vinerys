import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import ro from '@/messages/ro.json';
import { LOCALES } from '@/utils/locale';

const keys = (object, prefix = '') => Object.entries(object).flatMap(([key, value]) => (
  value && typeof value === 'object' ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`]
));

// I18N: fiecare limbă are exact aceleași chei, fără texte goale
describe('mesajele traduse', () => {
  it('există un fișier pentru fiecare limbă', () => {
    expect(LOCALES.map((l) => l.id)).toEqual(['ro', 'en']);
  });

  it('ro și en au aceleași chei', () => {
    expect(keys(en).sort()).toEqual(keys(ro).sort());
  });

  it('niciun text gol', () => {
    for (const [lang, messages] of [['ro', ro], ['en', en]]) {
      const empty = keys(messages).filter((key) => !key.split('.').reduce((node, part) => node[part], messages).trim());
      expect(empty, lang).toEqual([]);
    }
  });
});
