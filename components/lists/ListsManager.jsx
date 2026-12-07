'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, ChevronDown, X } from 'lucide-react';
import toast from 'react-hot-toast';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Select from '@/components/ui/Select';
import TextField from '@/components/ui/TextField';
import { cx, focusRing } from '@/components/ui/cx';
import { addToList, removeFromList, removeList, saveList, toggleListItemPurchased } from '@/utils/actions';

const KIND_LABELS = { WISHLIST: 'Wishlist', RECOMMENDATIONS: 'Recomandări', GIFTS: 'Listă de cadouri' };
const KIND_OPTIONS = Object.entries(KIND_LABELS).map(([value, label]) => ({ value, label }));
const EMPTY_ITEM = { wineId: '', name: '', producer: '', vintage: '', note: '', url: '' };

function NewListForm({ onDone }) {
  const [form, setForm] = useState({ name: '', kind: 'WISHLIST' });
  const submit = async (event) => {
    event.preventDefault();
    const result = await saveList(form);
    if (result.error) return toast.error(result.error);
    setForm({ name: '', kind: 'WISHLIST' });
    onDone(result.list.id);
  };
  return (
    <Card as="form" onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <TextField label="Numele listei" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="ex. De Crăciun" maxLength={80} className="min-w-48 flex-1" />
      <Select label="Tip" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} options={KIND_OPTIONS} className="min-w-44" selectClassName="min-h-12" />
      <Button type="submit">Creează lista</Button>
    </Card>
  );
}

function AddItemForm({ listId, wines, onDone }) {
  const [item, setItem] = useState(EMPTY_ITEM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key) => (e) => setItem({ ...item, [key]: e.target.value });
  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const result = await addToList(listId, { ...item, wineId: item.wineId || null }).catch(() => ({ error: 'Eroare de rețea' }));
    setSaving(false);
    if (result.error) return setError(result.error);
    setItem(EMPTY_ITEM);
    onDone();
  };
  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 border-t border-hairline pt-3 sm:grid-cols-2">
      <Select
        label="Din pivniță" value={item.wineId} onChange={set('wineId')}
        options={[{ value: '', label: '— vin nou —' }, ...wines.map((wine) => ({ value: wine.id, label: `${wine.name}${wine.vintage ? ` ${wine.vintage}` : ''}` }))]}
      />
      {!item.wineId && (
        <>
          <TextField label="Vin" value={item.name} onChange={set('name')} placeholder="ex. Barolo Monfortino" />
          <TextField label="Producător" value={item.producer} onChange={set('producer')} />
          <TextField label="An" type="number" value={item.vintage} onChange={set('vintage')} />
        </>
      )}
      <TextField label="Notă" value={item.note} onChange={set('note')} placeholder="de ce / pentru cine" />
      <TextField label="Link magazin" value={item.url} onChange={set('url')} placeholder="https://…" />
      <div className="sm:col-span-2">
        <Button type="submit" size="sm" loading={saving}>{saving ? 'Se adaugă…' : 'Adaugă'}</Button>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-urgent sm:col-span-2">{error}</p>}
    </form>
  );
}

function ListItem({ list, item, refresh }) {
  return (
    <li className={cx('flex min-h-11 items-center gap-3 text-[15px]', item.purchased && 'opacity-60')}>
      <input
        type="checkbox" checked={item.purchased} aria-label={`Cumpărat: ${item.name}`}
        onChange={async () => { await toggleListItemPurchased(item.id); refresh(); }}
        className={cx('size-5 shrink-0 accent-[var(--accent)]', focusRing)}
      />
      <span className={cx('min-w-0 flex-1', item.purchased && 'line-through')}>
        {item.name}{item.vintage ? ` ${item.vintage}` : ''}{item.producer ? ` · ${item.producer}` : ''}
        {item.note && <span className="text-muted"> — {item.note}</span>}
      </span>
      {list.kind === 'GIFTS' && item.reserved && <Badge tone="accent">rezervat 🎁</Badge>}
      {item.url && (
        <a href={item.url} target="_blank" rel="noopener noreferrer" className={cx('inline-flex min-h-11 items-center gap-1 rounded-control text-[13px] font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>
          magazin <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      )}
      <button
        type="button" aria-label={`Scoate ${item.name}`} onClick={async () => { await removeFromList(item.id); refresh(); }}
        className={cx('flex size-11 shrink-0 items-center justify-center rounded-pill text-muted hover:bg-chip hover:text-fg', focusRing)}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </li>
  );
}

// SOCIAL-003: listele utilizatorului, cu publicare prin link și urmărirea cadourilor
export default function ListsManager({ lists, wines }) {
  const router = useRouter();
  const refresh = () => router.refresh();
  const [open, setOpen] = useState(lists[0]?.id ?? null);

  const togglePublic = async (list) => {
    const result = await saveList({ name: list.name, description: list.description, kind: list.kind, isPublic: !list.isPublic }, list.id);
    if (result.error) return toast.error(result.error);
    refresh();
  };
  const copy = async (url) => {
    try { await navigator.clipboard.writeText(url); toast.success('Link copiat'); } catch { toast.error(url); }
  };

  return (
    <div className="flex flex-col gap-4 font-body">
      <NewListForm onDone={(id) => { setOpen(id); refresh(); }} />
      {lists.length === 0 && <p className="text-[15px] text-muted">Încă nu ai liste. Începe cu un wishlist sau o listă de cadouri pentru Crăciun.</p>}
      {lists.map((list) => (
        <Card as="section" key={list.id} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button" onClick={() => setOpen(open === list.id ? null : list.id)} aria-expanded={open === list.id}
              className={cx('flex min-h-11 flex-1 items-center gap-2 rounded-control text-left', focusRing)}
            >
              <ChevronDown size={18} aria-hidden="true" className={cx('shrink-0 transition', open !== list.id && '-rotate-90')} />
              <span className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{list.name}</span>
              <span className="text-[13px] text-muted">· {KIND_LABELS[list.kind]} · {list.items.length}</span>
            </button>
            <Button size="sm" variant="secondary" onClick={() => togglePublic(list)} aria-pressed={list.isPublic}>{list.isPublic ? 'Publică' : 'Privată'}</Button>
            {list.isPublic && <Button size="sm" variant="secondary" onClick={() => copy(list.shareUrl)}>Copiază linkul</Button>}
            <Button size="sm" variant="ghost" onClick={async () => { if (window.confirm(`Ștergi lista „${list.name}”?`)) { await removeList(list.id); refresh(); } }}>Șterge</Button>
          </div>
          {list.isPublic && (
            <input
              readOnly value={list.shareUrl} aria-label={`Link public pentru ${list.name}`} onFocus={(e) => e.target.select()}
              className={cx('min-h-11 w-full rounded-control border border-[var(--field-border)] bg-inset px-3 text-[13px] text-muted', focusRing)}
            />
          )}
          {open === list.id && (
            <>
              {list.items.length > 0 && (
                <ul className="flex flex-col">
                  {list.items.map((item) => <ListItem key={item.id} list={list} item={item} refresh={refresh} />)}
                </ul>
              )}
              <AddItemForm listId={list.id} wines={wines} onDone={refresh} />
            </>
          )}
        </Card>
      ))}
    </div>
  );
}
