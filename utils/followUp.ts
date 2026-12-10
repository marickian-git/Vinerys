// HOME-005: după „Deschide sticla”, a doua zi întrebăm „Cum a fost?” (rating, notă, poză).
// O consumare are nevoie de follow-up dacă e din ultimele `maxAgeDays` zile, a trecut `minAgeHours`
// și nu există o degustare pentru același vin după momentul consumului.
export function pendingFollowUps<C extends { wineId?: string | null; at: Date | string }>(
  consumptions: C[],
  tastings: { wineId?: string | null; tastedAt: Date | string }[],
  { now = new Date(), minAgeHours = 12, maxAgeDays = 7 } = {},
): (C & { at: Date })[] {
  const newest = new Map<string, C & { at: Date }>();
  for (const item of consumptions) {
    if (!item.wineId) continue;
    const at = new Date(item.at);
    const age = now.getTime() - at.getTime();
    if (age < minAgeHours * 3600_000 || age > maxAgeDays * 86_400_000) continue;
    const current = newest.get(item.wineId);
    if (!current || at > new Date(current.at)) newest.set(item.wineId, { ...item, at });
  }
  return [...newest.values()]
    .filter((item) => !tastings.some((t) => t.wineId === item.wineId && new Date(t.tastedAt) >= startOfDay(item.at)))
    .sort((a, b) => b.at.getTime() - a.at.getTime());
}

// O degustare din aceeași zi cu consumul (chiar notată înainte de click) acoperă follow-up-ul
function startOfDay(date: Date | string): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}
