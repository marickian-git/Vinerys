'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Star, X } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';
import { cx, focusRing } from '@/components/ui/cx';
import ImageUpload from '@/components/wines/ImageUpload';
import { createTasting, deleteTasting } from '@/utils/actions';
import type { getTastings } from '@/utils/actions';
import { queueTasting } from '@/utils/offline';
import { useCellar } from '@/components/nav/CellarContext';
import { getDisplayImageUrl } from '@/utils/mediaUrl';

// CELLAR-003: jurnalul de degustări al unui vin (sau al tuturor, pe /tastings) + formularul de degustare nouă
const today = () => new Date().toISOString().slice(0, 10);
const splitList = (text: string) => text.split(',').map((item) => item.trim()).filter(Boolean);

/** O degustare din listă (server/tastings listTastings), opțional cu vinul ei */
type TastingView = Awaited<ReturnType<typeof getTastings>>[number];
/** Câmpurile formularului: text, cum vin din input-uri */
type TastingFormState = { tastedAt: string; rating: string; occasion: string; people: string; food: string; location: string; notes: string; aromas: string; photo: string | null };

export function TastingForm({ wineId, onSaved, initial = {} }: { wineId: string; onSaved?: (tasting: unknown) => void; initial?: Partial<TastingFormState> }) {
  const t = useTranslations('journal');
  const to = useTranslations('offline');
  const [form, setForm] = useState<TastingFormState>({ tastedAt: today(), rating: '', occasion: '', people: '', food: '', location: '', notes: '', aromas: '', photo: null, ...initial });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const set = (key: keyof TastingFormState, value: string | null) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const tasting = {
      tastedAt: form.tastedAt,
      rating: form.rating,
      occasion: form.occasion,
      people: splitList(form.people),
      food: form.food,
      location: form.location,
      notes: form.notes,
      aromas: splitList(form.aromas),
      photoUrls: form.photo ? [form.photo] : [],
    };
    // Fără rețea, degustarea (fără poze) intră în coada offline și se trimite la revenire (6.1)
    if (navigator.onLine === false) {
      await queueTasting(wineId, tasting);
      setSaving(false);
      toast.success(to('tastingQueued'));
      return onSaved?.(null);
    }
    const result = await createTasting({ wineId, ...tasting });
    setSaving(false);
    if (result?.error) {
      if (typeof result.error === 'object') setErrors(result.error);
      return toast.error(typeof result.error === 'string' ? result.error : t('checkFields'));
    }
    toast.success(t('saved'));
    onSaved?.(result.tasting);
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <fieldset className="sm:col-span-2">
        <legend className="mb-1 text-[13px] font-semibold">{t('howWasIt')}</legend>
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value} type="button" aria-label={t('rating', { value })} aria-pressed={Number(form.rating) === value}
              onClick={() => set('rating', Number(form.rating) === value ? '' : String(value))}
              className={cx('flex size-11 items-center justify-center rounded-pill hover:bg-chip', focusRing)}
            >
              <Star size={24} aria-hidden="true" className={Number(form.rating) >= value ? 'fill-current text-accent' : 'text-muted'} />
            </button>
          ))}
        </div>
      </fieldset>
      <TextField label={t('date')} type="date" value={form.tastedAt} max={today()} onChange={(e) => set('tastedAt', e.target.value)} />
      <TextField label={t('occasion')} value={form.occasion} onChange={(e) => set('occasion', e.target.value)} placeholder={t('occasionPlaceholder')} />
      <TextField label={t('people')} value={form.people} onChange={(e) => set('people', e.target.value)} placeholder={t('peoplePlaceholder')} />
      <TextField label={t('food')} value={form.food} onChange={(e) => set('food', e.target.value)} placeholder={t('foodPlaceholder')} />
      <TextField label={t('place')} value={form.location} onChange={(e) => set('location', e.target.value)} placeholder={t('placePlaceholder')} />
      <TextField label={t('aromas')} value={form.aromas} onChange={(e) => set('aromas', e.target.value)} placeholder={t('aromasPlaceholder')} />
      <TextField
        label={t('notes')} multiline rows={3} className="sm:col-span-2" value={form.notes}
        onChange={(e) => set('notes', e.target.value)} placeholder={t('notesPlaceholder')} error={errors.notes?.[0]}
      />
      <div className="sm:col-span-2">
        <ImageUpload label={t('photo')} value={form.photo} onChange={(url) => set('photo', url)} folder="tastings" />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" loading={saving}>{saving ? t('saving') : t('save')}</Button>
      </div>
    </form>
  );
}

function TastingItem({ tasting, showWine, onDelete }: { tasting: TastingView; showWine: boolean; onDelete?: (id: string) => void }) {
  const t = useTranslations('journal');
  const locale = useLocale();
  const meta = [
    new Date(tasting.tastedAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }),
    tasting.occasion, tasting.location, tasting.people?.length ? t('with', { people: tasting.people.join(', ') }) : null,
  ].filter(Boolean);
  return (
    <li className="flex gap-3 border-t border-hairline py-3 first:border-t-0">
      {tasting.photoUrls?.[0] && (
        <img src={getDisplayImageUrl(tasting.photoUrls[0], { width: 480 })} alt={t('photoAlt')} className="size-20 shrink-0 rounded-control object-cover" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {showWine && (tasting.wine
          ? <Link href={`/wines/${tasting.wine.id}`} className={cx('self-start rounded-control font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>{tasting.wine.name}</Link>
          : <span className="font-semibold">{tasting.wineName}</span>)}
        <span className="text-[13px] text-muted">
          {tasting.rating ? <span aria-label={t('rating', { value: tasting.rating })} className="mr-2 text-accent">{'★'.repeat(tasting.rating)}</span> : null}
          {meta.join(' · ')}
        </span>
        {tasting.food && <span className="text-sm">{t('withFood', { food: tasting.food })}</span>}
        {tasting.notes && <p className="whitespace-pre-line text-[15px]">{tasting.notes}</p>}
        {tasting.aromas?.length > 0 && <span className="text-[13px] text-muted">{tasting.aromas.join(' · ')}</span>}
      </div>
      {onDelete && (
        <button
          type="button" aria-label={t('delete')} onClick={() => onDelete(tasting.id)}
          className={cx('flex size-11 shrink-0 items-center justify-center self-start rounded-pill text-muted hover:bg-chip hover:text-fg', focusRing)}
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

export default function TastingJournal({ wineId = null, tastings = [], showWine = false, followUpAt = null }: { wineId?: string | null; tastings?: TastingView[]; showWine?: boolean; followUpAt?: Date | string | null }) {
  const t = useTranslations('journal');
  const locale = useLocale();
  const router = useRouter();
  const { canEdit } = useCellar();
  const [adding, setAdding] = useState(Boolean(followUpAt));
  // Degustarea ștearsă dispare imediat; refresh-ul doar sincronizează restul paginii (cifrele de pe /tastings)
  const [removed, setRemoved] = useState<string[]>([]);
  const visible = tastings.filter((tasting) => !removed.includes(tasting.id));

  const remove = async (id: string) => {
    if (!window.confirm(t('confirmDelete'))) return;
    const result = await deleteTasting(id);
    if (result?.error) return toast.error(result.error);
    setRemoved((current) => [...current, id]);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-3 font-body text-fg">
      {followUpAt && adding && (
        <p className="text-[15px]">
          {t.rich('followUp', {
            day: new Date(followUpAt).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' }),
            strong: (chunks) => <strong className="font-semibold">{chunks}</strong>,
          })}
        </p>
      )}
      {/* Offline (tasting null) nu reîmprospătăm: Next ar reîncărca toată pagina */}
      {wineId && canEdit && (adding ? (
        <TastingForm wineId={wineId} onSaved={(tasting) => { setAdding(false); if (tasting) router.refresh(); }} />
      ) : (
        <Button variant="secondary" size="sm" className="self-start" onClick={() => setAdding(true)}>{t('add')}</Button>
      ))}
      {visible.length === 0 ? (
        <p className="text-sm text-muted">{t('empty')}</p>
      ) : (
        <ul>
          {visible.map((tasting) => <TastingItem key={tasting.id} tasting={tasting} showWine={showWine} onDelete={canEdit ? remove : undefined} />)}
        </ul>
      )}
    </div>
  );
}
