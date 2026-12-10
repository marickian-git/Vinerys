import tokens from '@/styles/themes.tokens.json';
import { configuredBasePath } from './appPath.mjs';

// Temele de ales în Setări (DESIGN-011). Prima e implicită.
export interface ThemeInfo {
  id: string;
  name: string;
  description: string;
  scheme: string;
}

export const THEMES: ThemeInfo[] = Object.entries(tokens as Record<string, { name: string; description: string; scheme: string }>).map(([id, theme]) => ({
  id,
  name: theme.name,
  description: theme.description,
  scheme: theme.scheme,
}));

export const DEFAULT_THEME = THEMES[0].id;
export const THEME_COOKIE = 'vinerys-theme';
export const THEME_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

export function isTheme(value: unknown): boolean {
  return THEMES.some((theme) => theme.id === value);
}

export function resolveTheme(value: unknown): string {
  return isTheme(value) ? (value as string) : DEFAULT_THEME;
}

// Rulează în <head> înainte de prima afișare, ca tema să nu „clipească”
export const THEME_INIT_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=([a-z])/);var t=m&&m[1];if(t&&${JSON.stringify(THEMES.map((theme) => theme.id))}.indexOf(t)>-1)document.documentElement.dataset.theme=t;}catch(e){}})();`;

// Doar în browser: aplică tema imediat și o ține minte pe acest dispozitiv
export function applyThemeLocally(theme: unknown): void {
  const id = resolveTheme(theme);
  document.documentElement.dataset.theme = id;
  document.cookie = `${THEME_COOKIE}=${id}; path=${configuredBasePath() || '/'}; max-age=${THEME_COOKIE_MAX_AGE}; samesite=lax`;
}

export function readThemeCookie(): string | null {
  const match = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=([a-z])`));
  return match && isTheme(match[1]) ? match[1] : null;
}
