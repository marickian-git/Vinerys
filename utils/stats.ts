// Calcule pure pentru statistici (DATA-006). Agregările grele se fac în DB (utils/actions.js);
// aici rămâne doar logica de fereastră de consum, care depinde de textul liber din agingPotential.

interface StatsWine {
  status?: string;
  drinkFrom?: number | null;
  drinkUntil?: number | null;
  agingPotential?: string | null;
}

const yearsIn = (text: string | null | undefined): number[] => (text?.match(/(\d{4})/g) ?? []).map(Number);

// Vinuri din pivniță trecute de fereastră, cele mai vechi primele
export function overdueWines<W extends StatsWine>(wines: W[], currentYear: number) {
  return wines
    .filter((w) => {
      if (w.status !== 'IN_CELLAR') return false;
      if (w.drinkUntil != null) return w.drinkUntil < currentYear;
      const years = yearsIn(w.agingPotential);
      return years.length > 0 && Math.max(...years) < currentYear;
    })
    // pastYear: anul în care s-a închis fereastra (drinkUntil sau ultimul an din agingPotential), pentru „trecut din …”
    .map((w) => ({ ...w, drinkFrom: w.drinkFrom ?? null, drinkUntil: w.drinkUntil ?? null, pastYear: w.drinkUntil ?? Math.max(...yearsIn(w.agingPotential)) }))
    .sort((a, b) => a.pastYear - b.pastYear);
}

// Vinuri în fereastră sau care intră în următorii 3 ani (primele 5, după anul în care sunt gata)
export function nearMaturityWines<W extends StatsWine>(wines: W[], currentYear: number, limit = 5): (W & { readyYear: number })[] {
  return wines
    .flatMap((w): (W & { readyYear: number })[] => {
      if (w.status !== 'IN_CELLAR') return [];
      if (w.drinkFrom != null || w.drinkUntil != null) {
        // Cel puțin una există (condiția de mai sus)
        const until = (w.drinkUntil ?? w.drinkFrom) as number;
        const from = (w.drinkFrom ?? w.drinkUntil) as number;
        return until >= currentYear && from <= currentYear + 3 ? [{ ...w, readyYear: from }] : [];
      }
      const years = yearsIn(w.agingPotential);
      if (!years.length) return [];
      const readyYear = Math.min(...years);
      return readyYear >= currentYear && readyYear <= currentYear + 3 ? [{ ...w, readyYear }] : [];
    })
    .sort((a, b) => a.readyYear - b.readyYear)
    .slice(0, limit);
}

// Ultimele 12 luni (inclusiv cea curentă), completate cu 0 unde DB-ul nu are rânduri.
// rows: [{ month: Date (prima zi a lunii, UTC), count }]
export function monthlySeries(rows: { month: Date | string; count: number | bigint }[], now = new Date()): { date: Date; label: string; count: number }[] {
  const counts = new Map(rows.map((row) => {
    const date = new Date(row.month);
    return [`${date.getUTCFullYear()}-${date.getUTCMonth()}`, Number(row.count)];
  }));
  const series: { date: Date; label: string; count: number }[] = [];
  for (let i = 11; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    series.push({
      date: d,
      label: d.toLocaleDateString('ro-RO', { month: 'short', year: '2-digit' }),
      count: counts.get(`${d.getFullYear()}-${d.getMonth()}`) ?? 0,
    });
  }
  return series;
}

// groupBy Prisma → { cheie: număr }
export function countsBy(groups: Record<string, any>[], field: string): Record<string, number> {
  return Object.fromEntries(groups.filter((g) => g[field] != null).map((g) => [g[field], g._count._all]));
}
