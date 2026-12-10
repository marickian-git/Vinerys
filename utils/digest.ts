// CELLAR-007: rezumatul lunar trimis ca notificare push. Funcție pură peste vinurile din pivniță.
//   „3 vinuri intră în fereastră anul acesta” · „Merlot 2019 iese din fereastră anul acesta” · „2 vinuri au trecut de vârf”
import { drinkWindow } from './planner';
import { translatorFor } from './translator';

export function buildDigest(
  wines: { id: string; name: string; vintage?: number | null; status?: string; quantity?: number | null; drinkFrom?: number | null; drinkUntil?: number | null; agingPotential?: string | null }[],
  now = new Date(),
  locale = 'ro',
): { key: string; title: string; body: string; url: string } | null {
  const t = translatorFor(locale, 'push');
  const year = now.getFullYear();
  const cellar = wines.filter((w) => w.status === 'IN_CELLAR' && (w.quantity ?? 0) > 0);
  const withWindow = cellar
    .map((w) => ({ wine: w, window: drinkWindow(w) }))
    .filter((x): x is { wine: (typeof cellar)[number]; window: NonNullable<ReturnType<typeof drinkWindow>> } => x.window !== null);
  const entering = withWindow.filter((x) => x.window.from === year);
  const ending = withWindow.filter((x) => x.window.until === year);
  const overdue = withWindow.filter((x) => x.window.until < year);

  const label = (x: (typeof withWindow)[number]) => [x.wine.name, x.wine.vintage].filter(Boolean).join(' ');
  const lines = [];
  const line = (group: typeof withWindow, key: string) => (group.length === 1 ? t(`${key}One`, { name: label(group[0]) }) : t(`${key}Many`, { count: group.length }));
  if (overdue.length) lines.push(line(overdue, 'overdue'));
  if (ending.length) lines.push(line(ending, 'ending'));
  if (entering.length) lines.push(line(entering, 'entering'));
  if (!lines.length) return null;

  const first = overdue[0] ?? ending[0] ?? entering[0];
  return {
    key: `digest:${year}-${String(now.getMonth() + 1).padStart(2, '0')}`,
    title: overdue.length || ending.length ? t('digestSoon') : t('digestNews'),
    body: `${lines.join(' · ')}.`,
    url: overdue.length + ending.length + entering.length === 1 ? `/wines/${first.wine.id}` : '/planner',
  };
}
