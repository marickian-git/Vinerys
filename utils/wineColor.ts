// Culoarea reală a vinului (DATA-REPORT, concluzia 4): accent pe carduri, siluete și grafice.
// E o culoare de date, nu de temă: rămâne aceeași în toate temele.
export type WineColorKey = 'ruby' | 'garnet' | 'rose' | 'straw' | 'gold' | 'sparkling' | 'amber' | 'tawny';

export const WINE_COLORS: Record<WineColorKey, string> = {
  ruby: '#b3363c',
  garnet: '#7a2a2e',
  rose: '#ee9a86',
  straw: '#d9c27a',
  gold: '#c9a24a',
  sparkling: '#eadfa4',
  amber: '#c27a34',
  tawny: '#8a4a2c',
};

const COLOR_NAMES: Record<WineColorKey, string> = {
  ruby: 'rubiniu',
  garnet: 'granat',
  rose: 'somon',
  straw: 'pai',
  gold: 'auriu',
  sparkling: 'pai deschis',
  amber: 'chihlimbar',
  tawny: 'cărămiziu',
};

// Culoarea lipsește la 86% din vinuri, deci se derivă din tip și vârstă
export interface ColoredWine {
  type?: string | null;
  color?: string | null;
  vintage?: number | null;
}

export function wineColorKey(wine: ColoredWine, year = new Date().getFullYear()): WineColorKey {
  const age = Number.isInteger(wine.vintage) ? year - (wine.vintage as number) : 0;
  if (wine.color === 'ORANGE') return 'amber';
  if (wine.color === 'ROSE' || wine.type === 'ROSE') return 'rose';
  switch (wine.type) {
    case 'SPARKLING':
      return 'sparkling';
    case 'DESSERT':
      return 'amber';
    case 'FORTIFIED':
      return 'tawny';
    case 'WHITE':
      return age >= 6 ? 'gold' : 'straw';
    default:
      return age >= 8 ? 'garnet' : 'ruby';
  }
}

export function wineColor(wine: ColoredWine, year?: number): { key: WineColorKey; hex: string; name: string } {
  const key = wineColorKey(wine, year);
  return { key, hex: WINE_COLORS[key], name: COLOR_NAMES[key] };
}
