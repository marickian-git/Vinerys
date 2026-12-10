import { getLocale, getTranslations } from 'next-intl/server';
import { getValueReport } from '@/utils/actions';
import { formatMoney } from '@/utils/currency';
import PrintButton from '@/components/PrintButton';

export async function generateMetadata() {
  const t = await getTranslations('valueReport');
  return { title: t('metaTitle') };
}

const COLUMNS = ['wine', 'vintage', 'producer', 'bottles', 'size', 'location', 'purchase', 'perBottle', 'total'];

// CELLAR-008: raport printabil (Salvează ca PDF din browser) pentru asigurare
export default async function ValueReportPage() {
  const report = await getValueReport();
  const { currency } = report;
  const t = await getTranslations('valueReport');
  const locale = await getLocale();
  const cell: React.CSSProperties = { padding: '4px 6px', borderBottom: '1px solid #ddd', textAlign: 'left', fontSize: '9.5pt' };
  return (
    <div style={{ background: '#fff', color: '#111', minHeight: '100vh', padding: '1.5rem', fontFamily: 'Georgia, serif' }}>
      <style>{'@media print { .no-print { display: none !important; } main { padding: 0 !important; } @page { margin: 14mm; } }'}</style>
      <div className="no-print" style={{ marginBottom: '1rem', fontFamily: 'system-ui, sans-serif' }}><PrintButton label={t('print')} /></div>
      <h1 style={{ margin: 0, fontSize: '18pt' }}>{t('title', { owner: report.owner })}</h1>
      <p style={{ margin: '4px 0 16px', fontSize: '10pt', color: '#444' }}>
        {t.rich('generated', {
          date: new Date(report.generatedAt).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }),
          count: report.bottles,
          total: formatMoney(report.totalValue, currency, { decimals: 0 }),
          strong: (chunks) => <strong>{chunks}</strong>,
        })}
      </p>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>{COLUMNS.map((h) => <th key={h} scope="col" style={{ ...cell, borderBottom: '2px solid #111' }}>{t(`columns.${h}`)}</th>)}</tr>
        </thead>
        <tbody>
          {report.rows.map((r) => (
            <tr key={r.id}>
              <td style={cell}>{r.name}</td>
              <td style={cell}>{r.vintage ?? '—'}</td>
              <td style={cell}>{r.producer ?? '—'}</td>
              <td style={cell}>{r.quantity}</td>
              <td style={cell}>{r.bottleSize ?? '—'}</td>
              <td style={cell}>{r.cellarLocation ?? '—'}</td>
              <td style={cell}>{formatMoney(r.purchasePrice, currency)}</td>
              <td style={cell}>{formatMoney(r.estimatedValue, currency)}</td>
              <td style={cell}>{formatMoney(r.value, currency)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ marginTop: 16, fontSize: '8.5pt', color: '#555' }}>
        {t('disclaimer')}
        {report.rows.some((r) => r.originalCurrency !== currency) && t('converted', { currency })}
      </p>
    </div>
  );
}
