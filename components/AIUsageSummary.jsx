// Consumul AI din ultimele 6 luni (AI-013). Costul e estimat din tokeni și prețurile configurate.
const number = (value) => new Intl.NumberFormat('ro-RO').format(value ?? 0);
const usd = (value) => (value == null ? '—' : `$${value.toFixed(value < 1 ? 4 : 2)}`);

function Table({ caption, head, rows }) {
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

function Quotas({ quotas }) {
  if (!quotas) return null;
  const label = { scan: 'Scanări incluse', text: 'Sugestii AI incluse' };
  return (
    <ul className="mb-3 flex flex-wrap gap-4 text-sm">
      {quotas.map((q) => (
        <li key={q.kind}>{label[q.kind]} luna asta: <strong className="font-semibold">{q.used}{q.limit == null ? '' : ` / ${q.limit}`}</strong>{q.limit == null && ' (nelimitat)'}</li>
      ))}
    </ul>
  );
}

export default function AIUsageSummary({ usage }) {
  if (!usage?.byMonth?.length) {
    return (
      <>
        <Quotas quotas={usage?.quotas} />
        <p className="text-sm text-muted">Încă nu există scanări AI înregistrate.</p>
      </>
    );
  }
  return (
    <div className="font-body">
      <Quotas quotas={usage.quotas} />
      <Table
        caption="Pe lună"
        head={['Luna', 'Apeluri', 'Tokeni (in / out)', 'Cost estimat', 'Eșuate']}
        rows={usage.byMonth.map((row) => [row.month, number(row.calls), `${number(row.inputTokens)} / ${number(row.outputTokens)}`, usd(row.costUsd), number(row.failures)])}
      />
      <Table
        caption="Pe agent"
        head={['Agent', 'Apeluri', 'Tokeni (in / out)', 'Cost estimat', 'Latență medie']}
        rows={usage.byAgent.map((row) => [row.name, number(row.calls), `${number(row.inputTokens)} / ${number(row.outputTokens)}`, usd(row.costUsd), row.avgLatencyMs == null ? '—' : `${number(row.avgLatencyMs)} ms`])}
      />
      {usage.platform && (
        <Table
          caption="Platformă (admin)"
          head={['Luna', 'Utilizatori', 'Apeluri', 'Cost estimat']}
          rows={usage.platform.map((row) => [row.month, number(row.users), number(row.calls), usd(row.costUsd)])}
        />
      )}
      <p className="mt-3 text-xs text-muted">
        Costul apare când agentul are prețuri setate sau e pe tier gratuit.
      </p>
    </div>
  );
}
