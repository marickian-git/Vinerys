import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { cx, focusRing } from '@/components/ui/cx';
import { wineColor } from '@/utils/wineColor';
import type { WeekendItem } from '@/utils/weekendPlan';

// HOME-006: „Planul weekendului”: zi, vin, mâncare, temperatură (macheta W-Sommelier, „Planul săptămânii”)
export default function WeekendPlan({ plan = [] }: { plan?: WeekendItem[] }) {
  const t = useTranslations('weekend');
  const locale = useLocale();
  if (!plan.length) return <p className="text-sm text-muted">{t('empty')}</p>;
  return (
    <ol className="flex flex-col gap-2">
      {plan.map((item) => {
        const date = new Date(`${item.date}T12:00:00`);
        const weekday = date.toLocaleDateString(locale, { weekday: 'long' });
        const day = weekday.charAt(0).toUpperCase() + weekday.slice(1);
        const details = [item.food, item.servingTemperature, item.wine.cellarLocation].filter(Boolean).join(' · ');
        return (
          <li key={item.date}>
            <Link href={`/wines/${item.wine.id}`} className={cx('flex items-center gap-3 rounded-control border border-hairline bg-inset p-3 hover:bg-chip', focusRing)}>
              <span className="sr-only">{day} · {date.toLocaleDateString(locale, { day: 'numeric', month: 'short' })}</span>
              <span aria-hidden="true" className="flex size-[52px] shrink-0 flex-col items-center justify-center rounded-control bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-accent">
                <span className="text-[10px] font-bold tracking-[0.06em] uppercase">{day.slice(0, 3)}</span>
                <span className="text-xl leading-none font-bold">{date.getDate()}</span>
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-semibold">{item.wine.name}{item.wine.vintage ? ` ${item.wine.vintage}` : ''}</span>
                {details && <span className="text-xs text-muted">{details}</span>}
                {item.urgent && <span className="text-xs font-semibold text-accent">{t('drinkNow')}</span>}
              </span>
              <span aria-hidden="true" className="h-8 w-2.5 shrink-0 rounded-full" style={{ background: wineColor(item.wine, date.getFullYear()).hex }} />
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
