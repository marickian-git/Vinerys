import { useTranslations } from 'next-intl';

// Inelul ferestrei de consum + silueta sticlei în culoarea vinului (machetele T-Acasa / W-Acasa)

function shade(hex: string, amount: number) {
  const n = Number.parseInt(hex.slice(1), 16);
  const mix = (c: number) => Math.round(c * (1 - amount));
  const r = mix(n >> 16), g = mix((n >> 8) & 255), b = mix(n & 255);
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
}

export function Bottle({ color, id, className }: { color: string; id: string; className?: string }) {
  const gradient = `bottle-${id}`;
  return (
    <svg viewBox="0 0 40 120" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id={gradient} x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor={shade(color, 0.72)} />
          <stop offset="0.42" stopColor={shade(color, 0.25)} />
          <stop offset="1" stopColor={shade(color, 0.78)} />
        </linearGradient>
      </defs>
      <path d="M15 2h10v28c0 4 9 8 9 18v66c0 3-2 5-5 5H11c-3 0-5-2-5-5V48c0-10 9-14 9-18Z" fill={`url(#${gradient})`} />
      <path d="M15 2h10v12H15Z" fill={shade(color, 0.85)} />
      <rect x="8" y="64" width="24" height="28" rx="2" fill="#f1ebe2" />
      <rect x="11" y="70" width="18" height="2" fill={shade(color, 0.3)} />
      <rect x="13" y="76" width="14" height="1.4" fill="#9a8f86" />
      <path d="M12 46c-2 4-2 8-2 12v50" stroke="#ffffff" strokeOpacity="0.38" strokeWidth="2" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function WindowRing({ progress, from, until, className }: { progress: number | null; from?: number | null; until?: number | null; className?: string }) {
  const t = useTranslations('windowRing');
  const r = 80;
  const c = 2 * Math.PI * r;
  const known = progress !== null && progress !== undefined;
  const frac = known ? progress : 0;
  const angle = -Math.PI / 2 + frac * 2 * Math.PI;
  const label = known ? t('progress', { from: from ?? until ?? '', until: until ?? '', percent: Math.round(frac * 100) }) : t('unknown');
  return (
    <svg viewBox="0 0 176 176" role="img" aria-label={label} className={className}>
      <circle cx="88" cy="88" r={r} fill="none" stroke="var(--track)" strokeWidth="6" />
      {known && (
        <>
          <circle
            cx="88" cy="88" r={r} fill="none" stroke="var(--accent)" strokeWidth="6" strokeLinecap="round"
            strokeDasharray={`${(c * frac).toFixed(1)} ${c.toFixed(1)}`} transform="rotate(-90 88 88)"
          />
          <circle cx={(88 + r * Math.cos(angle)).toFixed(1)} cy={(88 + r * Math.sin(angle)).toFixed(1)} r="6" fill="var(--fg)" />
        </>
      )}
    </svg>
  );
}
