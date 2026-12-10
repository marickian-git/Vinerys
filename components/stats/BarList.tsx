// Bare orizontale (etichetă, valoare, procent) pe tokeni; culoarea fiecărei bare poate fi o culoare de date (ex. a vinului)
export default function BarList({ items, total, label }: {
  items: { key: string; label: string; value: number; color?: string }[];
  total?: number;
  label: string;
}) {
  const max = Math.max(1, ...items.map((item) => item.value));
  const sum = total ?? items.reduce((acc, item) => acc + item.value, 0);
  return (
    <ul aria-label={label} className="flex flex-col gap-3">
      {items.map((item) => (
        <li key={item.key} className="flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              {item.color && <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full" style={{ background: item.color }} />}
              <span className="truncate">{item.label}</span>
            </span>
            <span className="shrink-0 font-semibold">
              {item.value}
              {sum > 0 && <span className="ml-2 text-xs font-normal text-muted">{Math.round((item.value / sum) * 100)}%</span>}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-track">
            <div className="h-1.5 rounded-full" style={{ width: `${Math.round((item.value / max) * 100)}%`, background: item.color ?? 'var(--accent)' }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
