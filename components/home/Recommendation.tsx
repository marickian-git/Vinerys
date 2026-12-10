'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import toast from 'react-hot-toast';
import { RotateCw } from 'lucide-react';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import type { buildHome } from '@/utils/home';
import Card from '@/components/ui/Card';
import { cx, focusRing } from '@/components/ui/cx';
import { consumeWine } from '@/utils/actions';
import { consumeOrQueue } from '@/utils/offline';
import { useCellar } from '@/components/nav/CellarContext';
import { Bottle, WindowRing } from './WineVisual';

const TONE: Record<string, string> = { urgent: 'urgent', soon: 'accent', calm: 'neutral' };

// „Recomandarea serii”: cel mai urgent vin bun de băut; „Altă sugestie” trece la următorul
export default function Recommendation({ suggestions }: { suggestions: ReturnType<typeof buildHome>['suggestions'] }) {
  const router = useRouter();
  const t = useTranslations();
  const [index, setIndex] = useState(0);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const { canEdit } = useCellar();
  const wine = suggestions[Math.min(index, suggestions.length - 1)];

  const next = () => {
    setConfirming(false);
    setIndex((i) => (i + 1) % suggestions.length);
  };

  const open = () => {
    if (!confirming) {
      setConfirming(true);
      return;
    }
    startTransition(async () => {
      const result = await consumeOrQueue(wine.id, consumeWine);
      setConfirming(false);
      if (result?.queued) {
        toast.success(t('offline.queued'));
        return;
      }
      if (result?.error) {
        toast.error(result.error);
        return;
      }
      toast.success(result.remaining ? t('home.cheersLeft', { count: result.remaining, wine: wine.title }) : t('home.cheersLast', { wine: wine.title }));
      setIndex(0);
      router.refresh();
    });
  };

  return (
    <Card as="section" variant="hero" padding="none" aria-label={t('home.recoLabel')} className="overflow-hidden">
      {/* Aură în culoarea vinului, în spatele sticlei */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-16 left-1/2 size-72 -translate-x-1/2 rounded-full opacity-40 blur-[70px] sm:left-40" style={{ background: wine.color.hex }} />

      <div className="relative flex flex-col gap-4 p-[18px] sm:flex-row sm:items-center sm:gap-7 sm:p-6">
        <div className="relative mx-auto flex size-44 shrink-0 items-center justify-center sm:mx-0 lg:size-52">
          <WindowRing progress={wine.urgency.progress} from={wine.drinkFrom} until={wine.drinkUntil} className="absolute inset-0 size-full" />
          <Bottle color={wine.color.hex} id={wine.id} className="relative h-[150px] w-[50px] lg:h-[176px] lg:w-[58px]" />
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge>{t('home.recoLabel')}</Badge>
            <Badge tone={TONE[wine.urgency.tone]} dot>{t(`urgency.${wine.urgency.message.key}`, wine.urgency.message.values)}</Badge>
          </div>

          <div className="flex flex-col gap-1 text-center sm:text-left">
            <h2 className="font-display text-[28px] leading-[1.05] [font-weight:var(--display-weight)] lg:text-[34px]">
              <Link href={`/wines/${wine.id}`} className={cx('rounded-control hover:underline', focusRing)}>{wine.title}</Link>
            </h2>
            {wine.meta && <p className="text-[13px] text-muted">{wine.meta}</p>}
          </div>

          {(wine.pairings.length > 0 || wine.temperature) && (
            <ul aria-label={t('home.serving')} className="flex flex-wrap justify-center gap-1.5 sm:justify-start">
              {wine.pairings.map((dish: string) => <li key={dish}><Badge>{dish}</Badge></li>)}
              {wine.temperature && <li><Badge>{wine.temperature}</Badge></li>}
            </ul>
          )}

          <div className="mt-1 flex items-center gap-2">
            {canEdit && (
              <Button onClick={open} loading={pending} fullWidth aria-live="polite" onBlur={() => setConfirming(false)}>
                {confirming ? t('home.confirm', { count: wine.quantity - 1 }) : t('home.open')}
              </Button>
            )}
            {suggestions.length > 1 && (
              <Button variant="secondary" iconOnly icon={<RotateCw size={20} />} aria-label={t('home.another')} onClick={next} />
            )}
            {/* Pe telefon titlul duce la detalii; butonul ar înghesui „Deschide sticla” */}
            <span className="hidden sm:contents">
              <Button variant="ghost" href={`/wines/${wine.id}`}>{t('home.details')}</Button>
            </span>
          </div>
        </div>
      </div>
    </Card>
  );
}
