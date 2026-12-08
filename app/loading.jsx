import { useTranslations } from 'next-intl';

// Schelet de încărcare pe tokeni: titlu, plăci și rânduri, pulsând încet (oprit la prefers-reduced-motion)
export default function Loading() {
  const t = useTranslations('status');
  return (
    <div role="status" aria-label={t('loading')} className="min-h-screen bg-bg px-4 pt-6 pb-10 sm:px-6 lg:px-8 lg:pt-9">
      <div className="mx-auto flex max-w-[1200px] animate-pulse flex-col gap-5 motion-reduce:animate-none">
        <div className="flex flex-col gap-2">
          <div className="h-10 w-56 rounded-control bg-chip" />
          <div className="h-4 w-80 max-w-full rounded-control bg-chip" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => <div key={i} className="h-[104px] rounded-card bg-surface" />)}
        </div>
        <div className="flex flex-col gap-2">
          {[...Array(6)].map((_, i) => <div key={i} className="h-[60px] rounded-[18px] bg-surface" />)}
        </div>
      </div>
    </div>
  );
}
