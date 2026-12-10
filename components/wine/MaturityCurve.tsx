import { useTranslations } from 'next-intl';
import { maturityCurve } from '@/utils/maturity';

const WIDTH = 320;
const HEIGHT = 72;

const pct = (x: number) => `${((x / WIDTH) * 100).toFixed(2)}%`;

// Curba de maturitate (macheta A-Detaliu) pe tokenii temei: vârful e zona accentuată, „azi” e punctul.
// Graficul se întinde pe lățimea cardului; anii și punctul sunt HTML, ca să nu crească odată cu el.
export default function MaturityCurve({ wine, now = new Date(), className }: { wine: Parameters<typeof maturityCurve>[0]; now?: Date; className?: string }) {
  const t = useTranslations('maturity');
  const curve = maturityCurve(wine, now, { width: WIDTH, height: HEIGHT });
  if (!curve) return null;
  const label = t('label', { window: curve.message.window, phase: t(`phase.${curve.message.phase}`) });
  return (
    <figure className={className}>
      <div className="relative">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={label} className="block h-[72px] w-full">
          <rect x={curve.peak.x} y="2" width={curve.peak.w} height={HEIGHT - 8} fill="var(--accent)" fillOpacity="0.1" />
          <path d={curve.area} fill="var(--accent)" fillOpacity="0.08" />
          <path d={curve.path} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
          <line x1={curve.today.x} x2={curve.today.x} y1="0" y2={HEIGHT - 6} stroke="var(--fg)" strokeWidth="1.5" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
        </svg>
        <span
          aria-hidden="true"
          className="absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-fg"
          style={{ left: pct(curve.today.x), top: `${curve.today.y}px` }}
        />
      </div>
      <div aria-hidden="true" className="relative mt-1 h-4 text-[11px] text-muted">
        {curve.ticks.map((tick) => (
          <span key={tick.label} className="absolute -translate-x-1/2" style={{ left: pct(tick.x) }}>{tick.label}</span>
        ))}
      </div>
    </figure>
  );
}
