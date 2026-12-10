import { useTranslations } from 'next-intl';
import { formatMoney } from '@/utils/currency';
import { formatRoi, roi, sparklinePath } from '@/utils/valuation';

// CELLAR-008: valoarea vinului în timp + câștigul față de prețul de achiziție
export default function ValueHistory({ wine, valuations = [] }: {
  wine: { purchasePrice?: number | null; estimatedValue?: number | null };
  valuations?: { value: number; currency: string; recordedAt: Date | string }[];
}) {
  const t = useTranslations('valueHistory');
  const path = sparklinePath(valuations, 220, 48);
  const gain = roi(wine.purchasePrice, wine.estimatedValue);
  if (!path && gain == null) return null;
  return (
    <div className="flex flex-wrap items-center gap-5 font-body">
      {path && (
        <svg width="220" height="48" viewBox="-2 -2 224 52" role="img" aria-label={t('alt', { from: formatMoney(valuations[0].value, valuations[0].currency), to: formatMoney(valuations.at(-1).value, valuations.at(-1).currency) })}>
          <path d={path} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
      )}
      {gain != null && (
        <div className="flex flex-col">
          {/* Semnul (+/−) duce sensul; culoarea textului rămâne cea a temei, ca să treacă AA în toate temele */}
          <span className="font-display text-[26px] leading-none [font-weight:var(--display-weight)]">{formatRoi(gain)}</span>
          <span className="text-xs text-muted">{t('vsPurchase')}</span>
        </div>
      )}
    </div>
  );
}
