import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import tokens from '@/styles/themes.tokens.json';
import { buildThemeCss } from '@/scripts/build-theme-css.mjs';
import { DEFAULT_THEME, isTheme, resolveTheme, THEME_INIT_SCRIPT, THEMES } from '@/utils/themes';

// ── Contrast WCAG: culorile rgba se compun peste fundalul pe care stau ──
function parse(color) {
  if (color === 'transparent') return [0, 0, 0, 0];
  const hex = color.match(/^#([0-9a-f]{6})$/i);
  if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1);
  const rgba = color.match(/^rgba?\(([^)]+)\)$/);
  if (rgba) {
    const [r, g, b, a = '1'] = rgba[1].split(',').map((x) => x.trim());
    return [Number(r), Number(g), Number(b), Number(a)];
  }
  throw new Error(`Culoare necunoscută: ${color}`);
}

function over(top, base) {
  const [r, g, b, a] = parse(top);
  const [br, bg, bb] = base;
  return [r * a + br * (1 - a), g * a + bg * (1 - a), b * a + bb * (1 - a)];
}

function luminance(rgb) {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('teme (DESIGN-011)', () => {
  const ids = Object.keys(tokens);

  it('are cele 5 teme, cu A implicită', () => {
    expect(ids).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(DEFAULT_THEME).toBe('a');
    expect(THEMES.map((t) => t.id)).toEqual(ids);
  });

  it('toate temele definesc exact aceiași tokeni', () => {
    const keys = Object.keys(tokens.a.tokens).sort();
    for (const id of ids) expect(Object.keys(tokens[id].tokens).sort(), id).toEqual(keys);
  });

  it('app/themes.css e generat din tokeni (npm run themes:build)', () => {
    const css = readFileSync(new URL('../../app/themes.css', import.meta.url), 'utf8');
    expect(css).toBe(buildThemeCss(tokens));
  });

  it('validează și normalizează id-ul temei', () => {
    expect(isTheme('c')).toBe(true);
    expect(isTheme('z')).toBe(false);
    expect(resolveTheme(undefined)).toBe('a');
    expect(resolveTheme('<script>')).toBe('a');
  });

  it('scriptul de inițializare e JavaScript valid', () => {
    expect(() => new Function(THEME_INIT_SCRIPT)).not.toThrow();
  });

  describe.each(ids)('contrast AA · tema %s', (id) => {
    const t = tokens[id].tokens;
    const bg = over(t.bg, [255, 255, 255]);
    const surface = over(t.surface, bg);
    const heroBg = over(t['hero-bg'], bg);
    const sideBg = over(t['side-bg'], bg);

    const pairs = [
      ['text pe fundal', t.fg, bg, 4.5],
      ['text secundar pe fundal', t.muted, bg, 4.5],
      ['text secundar pe card', t.muted, surface, 4.5],
      ['link pe fundal', t.link, bg, 4.5],
      ['urgent pe card', t.urgent, surface, 4.5],
      // Badge-ul urgent: fundal urgent 16% (color-mix), text hero-fg
      ['badge urgent în cardul principal', t['hero-fg'], over(`rgba(${parse(t.urgent).slice(0, 3).join(',')},0.16)`, heroBg), 4.5],
      ['text pe butonul principal', t['on-primary'], over(t.primary, bg), 4.5],
      ['text pe accent', t['on-accent'], over(t.accent, bg), 4.5],
      ['accent (element grafic) pe fundal', t.accent, bg, 3],
      ['text în cardul principal', t['hero-fg'], heroBg, 4.5],
      ['text secundar în cardul principal', t['hero-muted'], heroBg, 4.5],
      ['chip în cardul principal', t['hero-fg'], over(t['hero-chip'], heroBg), 4.5],
      ['buton în cardul principal', t['hero-on-primary'], over(t['hero-primary'], heroBg), 4.5],
      ['text în bara laterală', t['side-fg'], sideBg, 4.5],
      ['text secundar în bara laterală', t['side-muted'], sideBg, 4.5],
      ['element activ în meniu', t['nav-active-fg'], over(t['nav-active-bg'], sideBg), 4.5],
      ['buton în bara laterală', t['side-on-primary'], over(t['side-primary'], sideBg), 4.5],
      ['element activ în meniul plutitor', t.accent, over(t.chip, surface), 4.5],
      ['contur câmp față de fundal', t['field-border'], bg, 1.5],
      ...[1, 2, 3, 4].map((n) => [`placa ${n}`, t[`kpi-${n}-fg`], over(t[`kpi-${n}-bg`], bg), 4.5]),
    ];

    it.each(pairs)('%s', (_, fg, base, min) => {
      const ratio = contrast(over(fg, base), base);
      expect(ratio, `${ratio.toFixed(2)} < ${min}`).toBeGreaterThanOrEqual(min);
    });
  });
});
