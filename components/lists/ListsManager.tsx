'use client';

import { useState } from 'react';
import { ArrowUpRight, ChevronDown, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import Badge from '@/components/ui/Badge';
import Button from '@/components/ui/Button';
import ConfirmButton from '@/components/ui/ConfirmButton';
import Card from '@/components/ui/Card';
import Select from '@/components/ui/Select';
import TextField from '@/components/ui/TextField';
import { cx, focusRing } from '@/components/ui/cx';
import { addToList, removeFromList, removeList, saveList, toggleListItemPurchased } from '@/utils/actions';
import type { getLists } from '@/utils/actions';

type ListView = Awaited<ReturnType<typeof getLists>>[number];
type ListItemView = ListView['items'][number];
type WineOption = { id: string; name: string; vintage: number | null };

const KINDS = ['WISHLIST', 'RECOMMENDATIONS', 'GIFTS'];
const EMPTY_ITEM = { wineId: '', name: '', producer: '', vintage: '', note: '', url: '' };

function NewListForm({ onDone }: { onDone: (list: Omit<ListView, 'items'>) => void }) {
  const t = useTranslations('lists');
  const [form, setForm] = useState({ name: '', kind: 'WISHLIST' });
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const result = await saveList(form);
    if (result.error) return toast.error(result.error);
    setForm({ name: '', kind: 'WISHLIST' });
    if (result.list) onDone(result.list);
  };
  return (
    <Card as="form" onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <TextField label={t('name')} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('namePlaceholder')} maxLength={80} className="min-w-48 flex-1" />
      <Select label={t('kind')} value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })} options={KINDS.map((value) => ({ value, label: t(`kinds.${value}`) }))} className="min-w-44" selectClassName="min-h-12" />
      <Button type="submit">{t('create')}</Button>
    </Card>
  );
}

function AddItemForm({ listId, wines, onAdded }: { listId: string; wines: WineOption[]; onAdded: (item: ListItemView) => void }) {
  const t = useTranslations('lists');
  const [item, setItem] = useState(EMPTY_ITEM);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (key: keyof typeof EMPTY_ITEM) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setItem({ ...item, [key]: e.target.value });
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const result: { error?: string; item?: any } = await addToList(listId, { ...item, wineId: item.wineId || null }).catch(() => ({ error: t('networkError') }));
    setSaving(false);
    if (result.error) return setError(result.error);
    setItem(EMPTY_ITEM);
    onAdded(result.item);
  };
  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-3 border-t border-hairline pt-3 sm:grid-cols-2">
      <Select
        label={t('fromCellar')} value={item.wineId} onChange={set('wineId')}
        options={[{ value: '', label: t('newWine') }, ...wines.map((wine) => ({ value: wine.id, label: `${wine.name}${wine.vintage ? ` ${wine.vintage}` : ''}` }))]}
      />
      {!item.wineId && (
        <>
          <TextField label={t('wine')} value={item.name} onChange={set('name')} placeholder={t('winePlaceholder')} />
          <TextField label={t('producer')} value={item.producer} onChange={set('producer')} />
          <TextField label={t('vintage')} type="number" value={item.vintage} onChange={set('vintage')} />
        </>
      )}
      <TextField label={t('note')} value={item.note} onChange={set('note')} placeholder={t('notePlaceholder')} />
      <TextField label={t('url')} value={item.url} onChange={set('url')} placeholder="https://…" />
      <div className="sm:col-span-2">
        <Button type="submit" size="sm" loading={saving}>{saving ? t('adding') : t('add')}</Button>
      </div>
      {error && <p role="alert" className="text-sm font-semibold text-urgent sm:col-span-2">{error}</p>}
    </form>
  );
}

function ListItem({ list, item, onToggle, onRemove }: { list: ListView; item: ListItemView; onToggle: () => void; onRemove: () => void }) {
  const t = useTranslations('lists');
  return (
    <li className={cx('flex min-h-11 items-center gap-3 text-[15px]', item.purchased && 'opacity-60')}>
      <input
        type="checkbox" checked={item.purchased} aria-label={t('purchased', { name: item.name })}
        onChange={() => { onToggle(); toggleListItemPurchased(item.id); }}
        className={cx('size-5 shrink-0 accent-[var(--accent)]', focusRing)}
      />
      <span className={cx('min-w-0 flex-1', item.purchased && 'line-through')}>
        {item.name}{item.vintage ? ` ${item.vintage}` : ''}{item.producer ? ` · ${item.producer}` : ''}
        {item.note && <span className="text-muted"> — {item.note}</span>}
      </span>
      {list.kind === 'GIFTS' && item.reserved && <Badge tone="accent">{t('reserved')}</Badge>}
      {item.url && (
        <a href={item.url} target="_blank" rel="noopener noreferrer" className={cx('inline-flex min-h-11 items-center gap-1 rounded-control text-[13px] font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>
          {t('shop')} <ArrowUpRight size={14} aria-hidden="true" />
        </a>
      )}
      <button
        type="button" aria-label={t('remove', { name: item.name })} onClick={() => { onRemove(); removeFromList(item.id); }}
        className={cx('flex size-11 shrink-0 items-center justify-center rounded-pill text-muted hover:bg-chip hover:text-fg', focusRing)}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </li>
  );
}

// SOCIAL-003: listele utilizatorului, cu publicare prin link și urmărirea cadourilor.
// Rezultatul fiecărei acțiuni se aplică imediat în starea locală. Datele noi de la server (revalidatePath('/lists'))
// o înlocuiesc când sosesc, pentru că reîmprospătarea după revalidare nu ajungea mereu în client (lista rămânea veche).
export default function ListsManager({ lists: serverLists, wines }: { lists: ListView[]; wines: WineOption[] }) {
  const t = useTranslations('lists');
  const [state, setState] = useState<{ source: ListView[]; lists: ListView[] }>({ source: serverLists, lists: serverLists });
  if (state.source !== serverLists) setState({ source: serverLists, lists: serverLists });
  const lists = state.lists;
  const patch = (update: (lists: ListView[]) => ListView[]) => setState((current) => ({ ...current, lists: update(current.lists) }));
  const patchList = (id: string, update: (list: ListView) => Partial<ListView>) => patch((all) => all.map((list) => (list.id === id ? { ...list, ...update(list) } : list)));
  const [open, setOpen] = useState<string | null>(serverLists[0]?.id ?? null);

  const togglePublic = async (list: ListView) => {
    const result = await saveList({ name: list.name, description: list.description, kind: list.kind, isPublic: !list.isPublic }, list.id);
    if (result.error) return toast.error(result.error);
    const saved = result.list;
    if (saved) patchList(list.id, () => ({ isPublic: saved.isPublic, shareUrl: saved.shareUrl }));
  };
  const copy = async (url: string) => {
    try { await navigator.clipboard.writeText(url); toast.success(t('copied')); } catch { toast.error(url); }
  };

  return (
    <div className="flex flex-col gap-4 font-body">
      <NewListForm onDone={(list) => { patch((all) => [...all, { ...list, items: [] }]); setOpen(list.id); }} />
      {lists.length === 0 && <p className="text-[15px] text-muted">{t('empty')}</p>}
      {lists.map((list) => (
        <Card as="section" key={list.id} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button" onClick={() => setOpen(open === list.id ? null : list.id)} aria-expanded={open === list.id}
              className={cx('flex min-h-11 flex-1 items-center gap-2 rounded-control text-left', focusRing)}
            >
              <ChevronDown size={18} aria-hidden="true" className={cx('shrink-0 transition', open !== list.id && '-rotate-90')} />
              <span className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{list.name}</span>
              <span className="text-[13px] text-muted">· {t(`kinds.${list.kind}`)} · {list.items.length}</span>
            </button>
            <Button size="sm" variant="secondary" onClick={() => togglePublic(list)} aria-pressed={list.isPublic}>{list.isPublic ? t('public') : t('private')}</Button>
            {list.isPublic && <Button size="sm" variant="secondary" onClick={() => copy(list.shareUrl ?? '')}>{t('copyLink')}</Button>}
            <ConfirmButton
              size="sm" confirmLabel={t('confirmDelete', { name: list.name })}
              onConfirm={async () => { patch((all) => all.filter((item) => item.id !== list.id)); await removeList(list.id); }}
            >
              {t('delete')}
            </ConfirmButton>
          </div>
          {list.isPublic && (
            <input
              readOnly value={list.shareUrl ?? ''} aria-label={t('publicLink', { name: list.name })} onFocus={(e) => e.target.select()}
              className={cx('min-h-11 w-full rounded-control border border-[var(--field-border)] bg-inset px-3 text-[13px] text-muted', focusRing)}
            />
          )}
          {open === list.id && (
            <>
              {list.items.length > 0 && (
                <ul className="flex flex-col">
                  {list.items.map((item) => (
                    <ListItem
                      key={item.id} list={list} item={item}
                      onToggle={() => patchList(list.id, (l) => ({ items: l.items.map((i) => (i.id === item.id ? { ...i, purchased: !i.purchased } : i)) }))}
                      onRemove={() => patchList(list.id, (l) => ({ items: l.items.filter((i) => i.id !== item.id) }))}
                    />
                  ))}
                </ul>
              )}
              <AddItemForm listId={list.id} wines={wines} onAdded={(added) => patchList(list.id, (l) => ({ items: [...l.items, added] }))} />
            </>
          )}
        </Card>
      ))}
    </div>
  );
}
