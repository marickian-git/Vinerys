'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Star, X } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import TextField from '@/components/ui/TextField';
import { cx, focusRing } from '@/components/ui/cx';
import ImageUpload from '@/components/wines/ImageUpload';
import { createTasting, deleteTasting } from '@/utils/actions';
import { getDisplayImageUrl } from '@/utils/mediaUrl';

// CELLAR-003: jurnalul de degustări al unui vin (sau al tuturor, pe /tastings) + formularul de degustare nouă
const today = () => new Date().toISOString().slice(0, 10);
const splitList = (text) => text.split(',').map((item) => item.trim()).filter(Boolean);

export function TastingForm({ wineId, onSaved, initial = {} }) {
  const [form, setForm] = useState({ tastedAt: today(), rating: '', occasion: '', people: '', food: '', location: '', notes: '', aromas: '', photo: null, ...initial });
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const set = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    const result = await createTasting({
      wineId,
      tastedAt: form.tastedAt,
      rating: form.rating,
      occasion: form.occasion,
      people: splitList(form.people),
      food: form.food,
      location: form.location,
      notes: form.notes,
      aromas: splitList(form.aromas),
      photoUrls: form.photo ? [form.photo] : [],
    });
    setSaving(false);
    if (result?.error) {
      if (typeof result.error === 'object') setErrors(result.error);
      return toast.error(typeof result.error === 'string' ? result.error : 'Verifică câmpurile');
    }
    toast.success('Degustare salvată');
    onSaved?.(result.tasting);
  };

  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <fieldset className="sm:col-span-2">
        <legend className="mb-1 text-[13px] font-semibold">Cum a fost?</legend>
        <div className="flex gap-0.5">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value} type="button" aria-label={`${value} din 5`} aria-pressed={Number(form.rating) === value}
              onClick={() => set('rating', Number(form.rating) === value ? '' : String(value))}
              className={cx('flex size-11 items-center justify-center rounded-pill hover:bg-chip', focusRing)}
            >
              <Star size={24} aria-hidden="true" className={Number(form.rating) >= value ? 'fill-current text-accent' : 'text-muted'} />
            </button>
          ))}
        </div>
      </fieldset>
      <TextField label="Data" type="date" value={form.tastedAt} max={today()} onChange={(e) => set('tastedAt', e.target.value)} />
      <TextField label="Ocazie" value={form.occasion} onChange={(e) => set('occasion', e.target.value)} placeholder="ex. Cină cu prietenii" />
      <TextField label="Cu cine" value={form.people} onChange={(e) => set('people', e.target.value)} placeholder="Ana, Mihai" />
      <TextField label="Mâncare" value={form.food} onChange={(e) => set('food', e.target.value)} placeholder="ex. Miel la cuptor" />
      <TextField label="Unde" value={form.location} onChange={(e) => set('location', e.target.value)} placeholder="ex. Acasă" />
      <TextField label="Arome" value={form.aromas} onChange={(e) => set('aromas', e.target.value)} placeholder="mure, vanilie, piper" />
      <TextField
        label="Note" multiline rows={3} className="sm:col-span-2" value={form.notes}
        onChange={(e) => set('notes', e.target.value)} placeholder="Ce ți-a plăcut, ce nu…" error={errors.notes?.[0]}
      />
      <div className="sm:col-span-2">
        <ImageUpload label="Poză de la masă (opțional)" value={form.photo} onChange={(url) => set('photo', url)} folder="tastings" />
      </div>
      <div className="sm:col-span-2">
        <Button type="submit" loading={saving}>{saving ? 'Se salvează…' : 'Salvează degustarea'}</Button>
      </div>
    </form>
  );
}

function TastingItem({ tasting, showWine, onDelete }) {
  const meta = [
    new Date(tasting.tastedAt).toLocaleDateString('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' }),
    tasting.occasion, tasting.location, tasting.people?.length ? `cu ${tasting.people.join(', ')}` : null,
  ].filter(Boolean);
  return (
    <li className="flex gap-3 border-t border-hairline py-3 first:border-t-0">
      {tasting.photoUrls?.[0] && (
        <img src={getDisplayImageUrl(tasting.photoUrls[0], { width: 480 })} alt="Poză de la degustare" className="size-20 shrink-0 rounded-control object-cover" />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {showWine && (tasting.wine
          ? <Link href={`/wines/${tasting.wine.id}`} className={cx('self-start rounded-control font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>{tasting.wine.name}</Link>
          : <span className="font-semibold">{tasting.wineName}</span>)}
        <span className="text-[13px] text-muted">
          {tasting.rating ? <span aria-label={`${tasting.rating} din 5`} className="mr-2 text-accent">{'★'.repeat(tasting.rating)}</span> : null}
          {meta.join(' · ')}
        </span>
        {tasting.food && <span className="text-sm">Cu {tasting.food}</span>}
        {tasting.notes && <p className="whitespace-pre-line text-[15px]">{tasting.notes}</p>}
        {tasting.aromas?.length > 0 && <span className="text-[13px] text-muted">{tasting.aromas.join(' · ')}</span>}
      </div>
      {onDelete && (
        <button
          type="button" aria-label="Șterge degustarea" onClick={() => onDelete(tasting.id)}
          className={cx('flex size-11 shrink-0 items-center justify-center self-start rounded-pill text-muted hover:bg-chip hover:text-fg', focusRing)}
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </li>
  );
}

export default function TastingJournal({ wineId = null, tastings = [], showWine = false, followUpAt = null }) {
  const router = useRouter();
  const [adding, setAdding] = useState(Boolean(followUpAt));
  // Degustarea ștearsă dispare imediat; refresh-ul doar sincronizează restul paginii (cifrele de pe /tastings)
  const [removed, setRemoved] = useState([]);
  const visible = tastings.filter((tasting) => !removed.includes(tasting.id));

  const remove = async (id) => {
    if (!window.confirm('Ștergi degustarea?')) return;
    const result = await deleteTasting(id);
    if (result?.error) return toast.error(result.error);
    setRemoved((current) => [...current, id]);
    router.refresh();
  };

  return (
    <div className="flex flex-col gap-3 font-body text-fg">
      {followUpAt && adding && (
        <p className="text-[15px]">
          Ai deschis o sticlă {new Date(followUpAt).toLocaleDateString('ro-RO', { weekday: 'long', day: 'numeric', month: 'long' })}. <strong className="font-semibold">Cum a fost?</strong>
        </p>
      )}
      {wineId && (adding ? (
        <TastingForm wineId={wineId} onSaved={() => { setAdding(false); router.refresh(); }} />
      ) : (
        <Button variant="secondary" size="sm" className="self-start" onClick={() => setAdding(true)}>+ Adaugă degustare</Button>
      ))}
      {visible.length === 0 ? (
        <p className="text-sm text-muted">Încă nicio degustare. Notează cum a fost, cu cine și la ce mâncare.</p>
      ) : (
        <ul>
          {visible.map((tasting) => <TastingItem key={tasting.id} tasting={tasting} showWine={showWine} onDelete={remove} />)}
        </ul>
      )}
    </div>
  );
}
