'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import Button from '@/components/ui/Button';
import { describeLog, showActors, type LogMessage } from '@/utils/history';
import type { getWineHistory } from '@/utils/actions';

const VISIBLE = 8;

// Istoricul vinului (1.2): cronologia acțiunilor; în pivnița comună arată și cine a făcut fiecare acțiune
export default function WineHistory({ logs, viewerId }: Awaited<ReturnType<typeof getWineHistory>>) {
  const t = useTranslations('history');
  const format = useFormatter();
  const [all, setAll] = useState(false);
  const entries = logs.flatMap((log) => {
    const message = describeLog(log);
    return message ? [{ log, message }] : [];
  });
  if (!entries.length) return null;
  const withActors = showActors(logs, viewerId);
  const actorName = (log: (typeof logs)[number]) => {
    const id = log.actorId ?? log.userId;
    if (id === viewerId) return t('you');
    return (log.actorId ? log.actor?.name : log.user?.name) || t('someone');
  };
  const text = ({ key, values, fields }: LogMessage) => (fields
    ? t('updated', { fields: fields.map((field) => (t.has(`fields.${field}`) ? t(`fields.${field}`) : field)).join(', ') })
    : t(key, values));

  return (
    <div className="flex flex-col gap-2 font-body">
      <ol className="flex flex-col">
        {(all ? entries : entries.slice(0, VISIBLE)).map(({ log, message }) => (
          <li key={log.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-hairline py-2 text-sm last:border-0">
            <time dateTime={new Date(log.createdAt).toISOString()} className="w-24 shrink-0 text-xs text-muted">
              {format.dateTime(new Date(log.createdAt), { day: 'numeric', month: 'short', year: 'numeric' })}
            </time>
            <span className="min-w-0 flex-1">
              {withActors && <strong className="font-semibold">{actorName(log)} · </strong>}
              {text(message)}
            </span>
          </li>
        ))}
      </ol>
      {!all && entries.length > VISIBLE && (
        <Button size="sm" variant="ghost" className="self-start" onClick={() => setAll(true)}>{t('more', { count: entries.length })}</Button>
      )}
    </div>
  );
}
