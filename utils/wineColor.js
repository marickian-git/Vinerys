// Culoarea reală a vinului (DATA-REPORT, concluzia 4): accent pe carduri, siluete și grafice.
// E o culoare de date, nu de temă: rămâne aceeași în toate temele.
export const WINE_COLORS = {
  ruby: '#b3363c',
  garnet: '#7a2a2e',
  rose: '#ee9a86',
  straw: '#d9c27a',
  gold: '#c9a24a',
  sparkling: '#eadfa4',
  amber: '#c27a34',
  tawny: '#8a4a2c',
};

const COLOR_NAMES = {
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
export function wineColorKey(wine, year = new Date().getFullYear()) {
  const age = Number.isInteger(wine.vintage) ? year - wine.vintage : 0;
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

export function wineColor(wine, year) {
  const key = wineColorKey(wine, year);
  return { key, hex: WINE_COLORS[key], name: COLOR_NAMES[key] };
}
