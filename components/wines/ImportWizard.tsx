'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Select from '@/components/ui/Select';
import { cx, focusRing } from '@/components/ui/cx';
import { getImportDuplicateKeys, importWines } from '@/utils/actions';
import { SOURCES, TARGET_FIELDS, autoMapColumns, buildPreview, detectSource, parseCsv } from '@/utils/csvImport';

const STATUS_CLASS: Record<string, string> = { ok: 'text-fg', duplicate: 'text-accent', error: 'text-urgent' };
const PREVIEW_COLUMNS = ['name', 'producer', 'vintage', 'type', 'bottles', 'country'];
const cell = 'px-2 py-1.5';

export default function ImportWizard() {
  const router = useRouter();
  const t = useTranslations('import');
  const tr = useTranslations();
  const [csv, setCsv] = useState<(ReturnType<typeof parseCsv> & { fileName: string }) | null>(null);
  const [source, setSource] = useState('generic');
  // câmp țintă → coloana din CSV (lipsă = câmp neimportat)
  const [mapping, setMapping] = useState<Record<string, string | undefined>>({});
  const [existingKeys, setExistingKeys] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) return toast.error(t('tooLarge'));
    const parsed = parseCsv(await file.text());
    if (!parsed.headers.length || !parsed.rows.length) return toast.error(t('noRows'));
    const detected = detectSource(parsed.headers);
    setCsv({ ...parsed, fileName: file.name });
    setSource(detected);
    setMapping(autoMapColumns(parsed.headers, detected));
    getImportDuplicateKeys().then(setExistingKeys).catch(() => setExistingKeys([]));
  };

  const changeSource = (id: string) => {
    setSource(id);
    if (csv) setMapping(autoMapColumns(csv.headers, id));
  };

  const preview = useMemo(() => (csv ? buildPreview(csv.rows, mapping, existingKeys) : []), [csv, mapping, existingKeys]);
  const counts = preview.reduce<Record<string, number>>((acc, row) => ({ ...acc, [row.status]: (acc[row.status] ?? 0) + 1 }), {});

  const runImport = async () => {
    const wines = preview.filter((row) => row.status === 'ok').map((row) => row.wine);
    if (!wines.length) return toast.error(t('nothingNew'));
    setImporting(true);
    try {
      const result = await importWines(wines, { source });
      if (result?.error) throw new Error(result.error);
      toast.success(t('imported', { count: result.imported ?? 0, skipped: result.skipped?.length ?? 0 }));
      router.push('/wines');
    } catch (error: any) {
      toast.error(error.message || t('failed'));
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="flex flex-col gap-4 font-body text-fg">
      <Card className="flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="csv-file" className="text-[13px] font-semibold">{t('file')}</label>
          <input
            id="csv-file" type="file" accept=".csv,text/csv" onChange={handleFile}
            className={cx('w-full rounded-control border border-[var(--field-border)] bg-inset px-3 py-2.5 text-sm file:mr-3 file:rounded-pill file:border-0 file:bg-chip file:px-3 file:py-1.5 file:font-semibold file:text-fg', focusRing)}
          />
        </div>
        {csv && (
          <div className="flex flex-wrap items-end gap-3">
            <p className="flex-1 text-[13px] text-muted">{t('summary', { file: csv.fileName, rows: csv.rows.length, columns: csv.headers.length })}</p>
            <Select
              id="csv-source" label={t('format')} value={source} onChange={(e) => changeSource(e.target.value)} className="min-w-48"
              options={Object.entries(SOURCES).map(([id, item]) => ({ value: id, label: t.has(`sources.${id}`) ? t(`sources.${id}`) : item.label }))}
            />
          </div>
        )}
      </Card>

      {csv && (
        <Card as="section" aria-labelledby="csv-columns" className="flex flex-col gap-3">
          <h2 id="csv-columns" className="font-display text-xl leading-tight [font-weight:var(--display-weight)]">{t('columns')}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TARGET_FIELDS.map((field) => (
              <Select
                key={field} label={t(`fields.${field}`)} value={mapping[field] ?? ''}
                onChange={(e) => setMapping((current) => ({ ...current, [field]: e.target.value || undefined }))}
                options={[{ value: '', label: '—' }, ...csv.headers.map((header) => ({ value: header, label: header }))]}
              />
            ))}
          </div>
        </Card>
      )}

      {csv && (
        <Card className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">{t('counts', { ok: counts.ok ?? 0, duplicate: counts.duplicate ?? 0, error: counts.error ?? 0 })}</p>
            <Button type="button" onClick={runImport} disabled={importing || !counts.ok} loading={importing}>
              {importing ? t('importing') : t('run', { count: counts.ok ?? 0 })}
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[13px]">
              <thead>
                <tr>{['', ...PREVIEW_COLUMNS].map((h) => <th key={h} scope="col" className={cx(cell, 'text-left font-semibold text-muted')}>{h && (h === 'bottles' ? t('bottles') : t(`fields.${h}`))}</th>)}</tr>
              </thead>
              <tbody>
                {preview.slice(0, 200).map((row) => (
                  <tr key={row.index} className="border-t border-hairline">
                    <td className={cx(cell, 'whitespace-nowrap font-semibold', STATUS_CLASS[row.status])}>{t(`status.${row.status}`)}</td>
                    {row.wine ? (
                      <>
                        <td className={cell}>{row.wine.name}</td>
                        <td className={cell}>{row.wine.producer ?? '—'}</td>
                        <td className={cell}>{row.wine.vintage ?? '—'}</td>
                        <td className={cell}>{tr.has(`wineType.${row.wine.type}`) ? tr(`wineType.${row.wine.type}`) : row.wine.type}</td>
                        <td className={cell}>{row.wine.quantity}</td>
                        <td className={cell}>{row.wine.country ?? '—'}</td>
                      </>
                    ) : (
                      <td colSpan={6} className={cx(cell, 'text-muted')}>{t('row', { n: row.index + 2, error: row.error ? t(`errors.${row.error}`, { value: row.errorValue ?? '—' }) : '' })}</td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            {preview.length > 200 && <p className="mt-2 text-xs text-muted">{t('truncated', { total: preview.length })}</p>}
          </div>
        </Card>
      )}
    </div>
  );
}
