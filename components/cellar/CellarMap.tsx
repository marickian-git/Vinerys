'use client';

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Pencil, Plus, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Select from '@/components/ui/Select';
import Sheet from '@/components/ui/Sheet';
import TextField from '@/components/ui/TextField';
import { cx, focusRing } from '@/components/ui/cx';
import { useCellar } from '@/components/nav/CellarContext';
import { clearRackSlot, createCellarRack, deleteCellarRack, moveRackSlot, placeWineInSlot, setRackSlotBottles, updateCellarRack } from '@/utils/actions';
import { locationSummary, matchesQuery, rackGrid, slotLabel, type GridCell, type SlotPosition } from '@/utils/cellarMap';
import { wineColor } from '@/utils/wineColor';

const wineTitle = (wine: { name: string; vintage?: number | null }) => [wine.name, wine.vintage].filter(Boolean).join(' ');
const EMPTY_RACK = { name: '', rows: '4', columns: '6' };

function RackForm({ initial = EMPTY_RACK, submitLabel, onSubmit, pending, children }: {
  initial?: typeof EMPTY_RACK;
  submitLabel: string;
  onSubmit: (form: typeof EMPTY_RACK) => void;
  pending: boolean;
  children?: React.ReactNode;
}) {
  const t = useTranslations('map');
  const [form, setForm] = useState(initial);
  const set = (key: keyof typeof EMPTY_RACK) => (event: React.ChangeEvent<HTMLInputElement>) => setForm((current) => ({ ...current, [key]: event.target.value }));
  return (
    <form onSubmit={(event) => { event.preventDefault(); onSubmit(form); }} className="flex flex-col gap-3">
      <TextField label={t('rackName')} placeholder={t('rackNamePlaceholder')} value={form.name} onChange={set('name')} maxLength={50} required />
      <div className="grid grid-cols-2 gap-3">
        <TextField label={t('rows')} type="number" min="1" max="30" value={form.rows} onChange={set('rows')} required />
        <TextField label={t('columns')} type="number" min="1" max="30" value={form.columns} onChange={set('columns')} required />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>{submitLabel}</Button>
        {children}
      </div>
    </form>
  );
}

// 4.1: harta pivniței. Rafturi ca grile; fiecare locaș ține un vin, colorat cu culoarea lui. „Unde e sticla X?” evidențiază locașurile.
interface MapWine {
  id: string;
  name: string;
  producer?: string | null;
  vintage?: number | null;
  type?: string;
  color?: string | null;
  quantity: number;
}

interface MapSlot {
  id: string;
  row: number;
  col: number;
  wineId: string;
  bottles: number;
  wine: MapWine;
}

interface MapRack {
  id: string;
  name: string;
  rows: number;
  columns: number;
  slots: MapSlot[];
}

export default function CellarMap({ racks, wines, highlightWineId = null }: { racks: MapRack[]; wines: MapWine[]; highlightWineId?: string | null }) {
  const t = useTranslations('map');
  const router = useRouter();
  const { canEdit } = useCellar();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useState('');
  const [slot, setSlot] = useState<{ rack: MapRack; cell: GridCell<MapSlot> } | null>(null);
  const [choice, setChoice] = useState('');
  const [count, setCount] = useState('1');
  const [editing, setEditing] = useState<MapRack | 'new' | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  // Sticla de mutat: se alege locașul nou
  const [moving, setMoving] = useState<{ slotId: string; wine: MapWine } | null>(null);

  // Rezultatul unei acțiuni de pe hartă: { error } sau orice altceva (succes)
  const run = (action: () => Promise<{ error?: string; [field: string]: unknown } | null | undefined>, message: string, after?: () => void) => startTransition(async () => {
    const result = await action();
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    if (message) toast.success(message);
    after?.();
    router.refresh();
  });

  const highlighted = useMemo(() => {
    const ids = new Set();
    if (query.trim()) for (const rack of racks) for (const s of rack.slots) if (matchesQuery(s.wine, query)) ids.add(s.wineId);
    if (highlightWineId) ids.add(highlightWineId);
    return ids;
  }, [query, racks, highlightWineId]);

  const found = useMemo(() => {
    if (!query.trim()) return null;
    const slots = racks.flatMap((rack) => rack.slots.filter((s) => matchesQuery(s.wine, query)).map((s) => ({ ...s, rack })));
    return locationSummary(slots).map(({ rack, labels }) => `${rack} · ${labels.join(', ')}`).join('; ');
  }, [query, racks]);

  const moveTo = (slotId: string, rack: MapRack, cell: SlotPosition) => run(() => moveRackSlot(slotId, { rackId: rack.id, row: cell.row, col: cell.col }), t('moved'), () => setMoving(null));
  const openSlot = (rack: MapRack, cell: GridCell<MapSlot>) => {
    if (moving) return moveTo(moving.slotId, rack, cell);
    if (!cell.slot && !canEdit) return;
    setChoice('');
    setCount(String(cell.slot?.bottles ?? 1));
    setSlot({ rack, cell });
  };
  const closeSlot = () => setSlot(null);
  // Sticla din locașul deschis (panoul de jos)
  const openCell = slot?.cell.slot ?? null;

  return (
    <div className="flex flex-col gap-4 font-body">
      {racks.length > 0 && (
        <Card className="flex flex-col gap-2">
          <label className="relative">
            <span className="sr-only">{t('search')}</span>
            <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted" />
            <input
              type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`${t('search')} ${t('searchPlaceholder')}`}
              className={cx('min-h-11 w-full rounded-pill border border-[var(--field-border)] bg-inset pr-4 pl-11 text-[14px] text-fg placeholder:text-muted', focusRing)}
            />
          </label>
          {found !== null && <p role="status" className="text-sm">{found ? t('foundIn', { places: found }) : t('notPlaced')}</p>}
        </Card>
      )}

      {moving && (
        <Card role="status" className="flex flex-wrap items-center justify-between gap-2" style={{ borderColor: 'var(--accent)' }}>
          <span className="text-sm">{t('movePrompt', { wine: wineTitle(moving.wine) })}</span>
          <Button size="sm" variant="ghost" onClick={() => setMoving(null)}>{t('cancelMove')}</Button>
        </Card>
      )}

      {racks.length === 0 && <p className="text-[15px] text-muted">{t('empty')}</p>}

      {racks.map((rack) => {
        const grid = rackGrid(rack, rack.slots);
        return (
          <Card as="section" key={rack.id} aria-label={rack.name} className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="font-display text-[22px] leading-tight [font-weight:var(--display-weight)]">{rack.name}</h2>
              <span className="flex items-center gap-2 text-[13px] text-muted">
                {t('size', { rows: rack.rows, columns: rack.columns, used: rack.slots.length })}
                {canEdit && (
                  <Button size="sm" variant="ghost" iconOnly icon={<Pencil size={16} aria-hidden="true" />} aria-label={t('editRack', { name: rack.name })}
                    onClick={() => { setConfirmDelete(false); setEditing(rack); }} />
                )}
              </span>
            </div>
            <div className="overflow-x-auto pb-1">
              <div role="grid" aria-label={rack.name} className="inline-grid gap-1.5" style={{ gridTemplateColumns: `repeat(${rack.columns}, 2.75rem)` }}>
                {grid.flat().map((cell) => {
                  const here = cell.slot;
                  const wine = here?.wine;
                  const lit = here && (highlighted.has(here.wineId) || moving?.slotId === here.id);
                  return (
                    <button
                      key={cell.label} type="button" role="gridcell" onClick={() => openSlot(rack, cell)}
                      // Desktop: trage sticla peste alt locaș (pe telefon: „Mută” din panoul locașului)
                      draggable={canEdit && Boolean(wine)}
                      onDragStart={(event) => { if (here) event.dataTransfer.setData('text/plain', here.id); }}
                      onDragOver={canEdit ? (event) => event.preventDefault() : undefined}
                      onDrop={canEdit ? (event) => {
                        event.preventDefault();
                        const slotId = event.dataTransfer.getData('text/plain');
                        if (slotId) moveTo(slotId, rack, cell);
                      } : undefined}
                      aria-label={here
                        ? (here.bottles > 1 ? t('cellCount', { label: cell.label, wine: wineTitle(here.wine), count: here.bottles }) : t('cell', { label: cell.label, wine: wineTitle(here.wine) }))
                        : t('cellEmpty', { label: cell.label })}
                      disabled={!wine && !canEdit && !moving}
                      className={cx(
                        'relative flex size-11 items-center justify-center rounded-full border text-[10px] font-semibold transition',
                        wine ? 'border-transparent text-white' : 'border-dashed border-border text-muted hover:bg-chip',
                        lit && 'ring-4 ring-[var(--accent)] ring-offset-2 ring-offset-[var(--bg)]',
                        highlighted.size > 0 && wine && !lit && 'opacity-35',
                        focusRing,
                      )}
                      style={wine ? { background: wineColor(wine).hex } : undefined}
                    >
                      {cell.label}
                      {here && here.bottles > 1 && (
                        <span aria-hidden="true" className="absolute -top-1 -right-1 flex size-5 items-center justify-center rounded-full bg-fg text-[10px] font-bold text-bg">{here.bottles}</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </Card>
        );
      })}

      {canEdit && (
        <Button variant="secondary" className="self-start" icon={<Plus size={16} aria-hidden="true" />} onClick={() => setEditing('new')}>{t('newRack')}</Button>
      )}

      <Sheet open={Boolean(slot)} onClose={closeSlot} title={slot ? t('slotTitle', { label: slotLabel(slot.cell.row, slot.cell.col), rack: slot.rack.name }) : ''}>
        {openCell ? (
          <div className="flex flex-col gap-3">
            <p className="font-display text-xl [font-weight:var(--display-weight)]">{wineTitle(openCell.wine)}</p>
            <p className="text-sm text-muted">{t('inSlot', { count: openCell.bottles })} · {t('bottles', { count: openCell.wine.quantity })}</p>
            {canEdit && openCell.wine.quantity > 1 && (
              <form className="flex items-end gap-2" onSubmit={(event) => { event.preventDefault(); run(() => setRackSlotBottles(openCell.id, count), t('countSaved'), closeSlot); }}>
                <TextField label={t('bottlesInSlot')} type="number" min="1" max={openCell.wine.quantity} value={count} onChange={(event) => setCount(event.target.value)} className="w-32" />
                <Button type="submit" variant="secondary" loading={pending}>{t('saveCount')}</Button>
              </form>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" href={`/wines/${openCell.wineId}`}>{t('openWine')}</Button>
              {canEdit && <Button variant="secondary" onClick={() => { setMoving({ slotId: openCell.id, wine: openCell.wine }); closeSlot(); }}>{t('move')}</Button>}
              {canEdit && <Button variant="ghost" loading={pending} onClick={() => run(() => clearRackSlot(openCell.id), t('removed'), closeSlot)}>{t('remove')}</Button>}
            </div>
          </div>
        ) : slot && (
          wines.length === 0 ? <p className="text-sm text-muted">{t('noWines')}</p> : (
            <form className="flex flex-col gap-3" onSubmit={(event) => {
              event.preventDefault();
              if (choice) run(() => placeWineInSlot({ rackId: slot.rack.id, row: slot.cell.row, col: slot.cell.col, wineId: choice, bottles: count }), t('placed'), closeSlot);
            }}>
              <Select
                label={t('chooseWine')} value={choice} onChange={(event) => setChoice(event.target.value)} required
                options={[{ value: '', label: t('chooseWinePlaceholder') }, ...wines.map((wine) => ({ value: wine.id, label: `${wineTitle(wine)} · ${t('bottles', { count: wine.quantity })}` }))]}
              />
              {(wines.find((w) => w.id === choice)?.quantity ?? 1) > 1 && (
                <TextField label={t('bottlesInSlot')} type="number" min="1" max={wines.find((w) => w.id === choice)?.quantity} value={count} onChange={(event) => setCount(event.target.value)} className="w-32" />
              )}
              <Button type="submit" loading={pending} disabled={!choice} className="self-start">{t('place')}</Button>
            </form>
          )
        )}
      </Sheet>

      <Sheet open={Boolean(editing)} onClose={() => setEditing(null)} title={editing === 'new' ? t('newRack') : editing ? t('editRack', { name: editing.name }) : ''}>
        {editing === 'new' && (
          <RackForm submitLabel={t('create')} pending={pending} onSubmit={(form) => run(() => createCellarRack(form), t('created'), () => setEditing(null))} />
        )}
        {editing && editing !== 'new' && (
          <RackForm
            key={editing.id}
            initial={{ name: editing.name, rows: String(editing.rows), columns: String(editing.columns) }}
            submitLabel={t('save')} pending={pending}
            onSubmit={(form) => run(() => updateCellarRack(editing.id, form), t('saved'), () => setEditing(null))}
          >
            <Button
              type="button" variant="ghost" loading={pending}
              onClick={() => (confirmDelete ? run(() => deleteCellarRack(editing.id), t('deleted'), () => setEditing(null)) : setConfirmDelete(true))}
            >
              {confirmDelete ? t('confirmDelete') : t('deleteRack')}
            </Button>
          </RackForm>
        )}
      </Sheet>
    </div>
  );
}
