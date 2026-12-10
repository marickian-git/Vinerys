import { useLocale, useTranslations } from 'next-intl';
import type { getAIUsageSummary } from '@/utils/actions';

type Usage = Awaited<ReturnType<typeof getAIUsageSummary>>;

// Consumul AI din ultimele 6 luni (AI-013). Costul e estimat din tokeni și prețurile configurate.
const usd = (value: number | null | undefined) => (value == null ? '—' : `$${value.toFixed(value < 1 ? 4 : 2)}`);

function Table({ caption, head, rows }: { caption: string; head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full border-collapse text-[13px]">
        <caption className="mb-1.5 text-left text-xs font-semibold text-muted">{caption}</caption>
        <thead>
          <tr>{head.map((label) => <th key={label} scope="col" className="px-2 py-1.5 text-left font-semibold text-muted">{label}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((cells, index) => (
            <tr key={index} className="border-t border-hairline">
              {cells.map((cell, cellIndex) => <td key={cellIndex} className="px-2 py-1.5">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Quotas({ quotas }: { quotas: Usage['quotas'] | undefined }) {
  const t = useTranslations('settings.usage');
  if (!quotas) return null;
  return (
    <ul className="mb-3 flex flex-wrap gap-4 text-sm">
      {quotas.map((q) => (
        <li key={q.kind}>{t(q.kind)}<strong className="font-semibold">{q.used}{q.limit == null ? '' : ` / ${q.limit}`}</strong>{q.limit == null && t('unlimited')}</li>
      ))}
    </ul>
  );
}

export default function AIUsageSummary({ usage }: { usage: Usage | null }) {
  const t = useTranslations('settings.usage');
  const locale = useLocale();
  const number = (value: number | null | undefined) => new Intl.NumberFormat(locale).format(value ?? 0);
  if (!usage?.byMonth?.length) {
    return (
      <>
        <Quotas quotas={usage?.quotas} />
        <p className="text-sm text-muted">{t('empty')}</p>
      </>
    );
  }
  return (
    <div className="font-body">
      <Quotas quotas={usage.quotas} />
      <Table
        caption={t('byMonth')}
        head={[t('month'), t('calls'), t('tokens'), t('cost'), t('failures')]}
        rows={usage.byMonth.map((row) => [row.month, number(row.calls), `${number(row.inputTokens)} / ${number(row.outputTokens)}`, usd(row.costUsd), number(row.failures)])}
      />
      <Table
        caption={t('byAgent')}
        head={[t('agent'), t('calls'), t('tokens'), t('cost'), t('latency')]}
        rows={usage.byAgent.map((row) => [row.name, number(row.calls), `${number(row.inputTokens)} / ${number(row.outputTokens)}`, usd(row.costUsd), row.avgLatencyMs == null ? '—' : `${number(row.avgLatencyMs)} ms`])}
      />
      {usage.platform && (
        <Table
          caption={t('platform')}
          head={[t('month'), t('users'), t('calls'), t('cost')]}
          rows={usage.platform.map((row) => [row.month, number(row.users), number(row.calls), usd(row.costUsd)])}
        />
      )}
      <p className="mt-3 text-xs text-muted">
        {t('note')}
      </p>
    </div>
  );
}
