import { Star } from 'lucide-react';
import { cx, focusRing } from '@/components/ui/cx';

// Rating 1–5; al doilea click pe aceeași stea îl șterge
export default function RatingField({ value, onChange }) {
  const rating = Number(value) || 0;
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1.5 font-body text-[13px] font-semibold text-fg">Rating personal</legend>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n} type="button" aria-label={`${n} din 5`} aria-pressed={rating === n}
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
