// Generează app/themes.css din styles/themes.tokens.json (sursa unică a temelor).
// Rulare: npm run themes:build. Testul tests/unit/themes.test.js verifică că fișierul e la zi.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
const TOKENS = new URL('styles/themes.tokens.json', root);
const OUTPUT = new URL('app/themes.css', root);

export function buildThemeCss(themes) {
  const blocks = Object.entries(themes).map(([id, theme]) => {
    const isDefault = id === Object.keys(themes)[0];
    const selector = isDefault ? `:root,\n[data-theme="${id}"]` : `[data-theme="${id}"]`;
    const vars = Object.entries(theme.tokens).map(([name, value]) => `  --${name}: ${value};`).join('\n');
    // --scheme devine color-scheme pe ecranele refăcute; global ar schimba controalele native ale paginilor vechi (închise)
    return `/* ${id.toUpperCase()} · ${theme.name} */\n${selector} {\n  --scheme: ${theme.scheme};\n${vars}\n}`;
  });
  return [
    '/* Generat de scripts/build-theme-css.mjs din styles/themes.tokens.json. Nu edita manual. */',
    ...blocks,
    '/* Fără transparență: suprafețe opace și fără blur (și pe telefoanele slabe) */',
    '@media (prefers-reduced-transparency: reduce) {\n  :root, [data-theme] {\n    --blur: none;\n  }\n}',
    '',
  ].join('\n\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const themes = JSON.parse(readFileSync(TOKENS, 'utf8'));
  writeFileSync(OUTPUT, buildThemeCss(themes));
  console.log(`app/themes.css: ${Object.keys(themes).length} teme`);
}
