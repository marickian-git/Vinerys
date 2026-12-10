import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import ro from '@/messages/ro.json';
import { LOCALES } from '@/utils/locale';

const keys = (object, prefix = '') => Object.entries(object).flatMap(([key, value]) => (
  value && typeof value === 'object' ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`]
));

// Argumentele ICU dintr-un text ({name}, {count, plural, one {…} other {…}}), inclusiv cele din ramurile plural / select.
// Un parser mic, nu regex: conținutul ramurilor ({bottle}, {sticlă}) e text, nu argument.
function variables(text) {
  const found = new Set();
  let i = 0;
  const readUntil = (stops) => {
    const start = i;
    while (i < text.length && !stops.includes(text[i])) i += 1;
    return text.slice(start, i).trim();
  };
  // Text de mesaj până la „}” care îl închide (sau până la capăt)
  const message = (nested) => {
    while (i < text.length) {
      if (text[i] === '{') { i += 1; argument(); } else if (text[i] === '}' && nested) { i += 1; return; } else i += 1;
    }
  };
  const argument = () => {
    found.add(readUntil([',', '}']));
    if (text[i] === '}') { i += 1; return; }
    i += 1;
    const type = readUntil([',', '}']);
    if (text[i] === '}') { i += 1; return; }
    i += 1;
    if (['plural', 'select', 'selectordinal'].includes(type)) {
      // Ramuri: selector {mesaj} … până la „}” care închide argumentul
      while (i < text.length && text[i] !== '}') {
        readUntil(['{', '}']);
        if (text[i] === '{') { i += 1; message(true); }
      }
      i += 1;
      return;
    }
    let depth = 1; // stil (number, date …): sărit până la „}” pereche
    while (i < text.length && depth) { if (text[i] === '{') depth += 1; if (text[i] === '}') depth -= 1; i += 1; }
  };
  message(false);
  return [...found].sort();
}
const get = (messages, path) => path.split('.').reduce((node, key) => node?.[key], messages);

// I18N: fiecare limbă are exact aceleași chei și aceleași variabile, fără texte goale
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

  it('extractorul ICU găsește argumentele, nu și textul din ramuri', () => {
    expect(variables('{left} of {total} {total, plural, one {bottle} other {bottles}} left')).toEqual(['left', 'total']);
    expect(variables('{level, select, 1 {Weak} other {Excellent}} {count, plural, =0 {} other {<strong>#</strong> {year}}}')).toEqual(['count', 'level', 'year']);
  });

  // O variabilă lipsă într-o limbă apare în interfață ca „{name}” sau aruncă la formatare
  it('ro și en folosesc aceleași variabile', () => {
    const different = keys(ro).filter((key) => JSON.stringify(variables(get(ro, key))) !== JSON.stringify(variables(get(en, key))));
    expect(different).toEqual([]);
  });
});
