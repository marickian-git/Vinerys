import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cx, focusRing } from '@/components/ui/cx';

// Rating 1–5; al doilea click pe aceeași stea îl șterge
// Valoarea din formular e text („” = fără rating)
export default function RatingField({ value, onChange }: { value: string | number | null | undefined; onChange: (value: string) => void }) {
  const t = useTranslations('wineForm.rating');
  const rating = Number(value) || 0;
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 font-body text-[13px] font-semibold text-fg">{t('label')}</legend>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n} type="button" aria-label={t('star', { n })} aria-pressed={rating === n}
            onClick={() => onChange(rating === n ? '' : String(n))}
            className={cx('flex size-11 items-center justify-center rounded-pill hover:bg-chip', focusRing)}
          >
            <Star size={26} aria-hidden="true" className={n <= rating ? 'fill-current text-accent' : 'text-muted'} />
          </button>
        ))}
        {rating > 0 && <span className="ml-1 text-sm text-muted">{rating}/5</span>}
      </div>
    </fieldset>
  );
}
