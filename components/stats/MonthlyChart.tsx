import { useTranslations } from 'next-intl';

// Achizițiile pe ultimele 12 luni: coloane pe accentul temei; cifrele sunt și în textul alternativ
export default function MonthlyChart({ months }: { months: { label: string; count: number }[] }) {
  const t = useTranslations('stats');
  const max = Math.max(1, ...months.map((month) => month.count));
  const summary = months.map((month) => `${month.label}: ${month.count}`).join(', ');
  return (
    <figure className="flex flex-col gap-1.5">
      <div role="img" aria-label={t('purchasesChart', { summary })} className="grid h-32 grid-cols-12 items-end gap-1.5">
        {months.map((month, i) => (
          <div
            key={i} title={`${month.label}: ${month.count}`}
            className={month.count ? 'rounded-t-[6px] bg-accent' : 'rounded-t-[6px] bg-track'}
            style={{ height: `${Math.max(4, Math.round((month.count / max) * 100))}%` }}
          />
        ))}
      </div>
      <div aria-hidden="true" className="grid grid-cols-12 gap-1.5 text-center text-[11px] text-muted">
        {months.map((month, i) => <span key={i} className="truncate">{month.label}</span>)}
      </div>
    </figure>
  );
}
