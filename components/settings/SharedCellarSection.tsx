'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useFormatter, useTranslations } from 'next-intl';
import { Copy, UserMinus } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import Select from '@/components/ui/Select';
import { cx, focusRing } from '@/components/ui/cx';
import { createCellarInvite, leaveSharedCellar, removeCellarMember, switchCellar } from '@/utils/actions';
import { type CellarRole, INVITE_ROLES } from '@/utils/cellars';
import type { getSharedCellarSettings } from '@/utils/actions';

// Pivnița comună (1.2 / 4.9, D15): în ce pivniță lucrezi, membrii pivniței tale și invitațiile prin link
export default function SharedCellarSection({ activeCellarId, shared, members }: Awaited<ReturnType<typeof getSharedCellarSettings>>) {
  const t = useTranslations('sharedCellar');
  const format = useFormatter();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [role, setRole] = useState<CellarRole>('EDITOR');
  const [invite, setInvite] = useState<{ url: string; expiresAt: Date | string } | null>(null);

  const run = (action: () => Promise<{ error?: string; success?: boolean } | undefined>, message: string | null) => startTransition(async () => {
    const result = await action();
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    if (message) toast.success(message);
    router.refresh();
  });

  const createInvite = () => startTransition(async () => {
    const result = await createCellarInvite(role);
    if (result?.error) {
      toast.error(result.error);
      return;
    }
    if (result.url && result.expiresAt) setInvite({ url: result.url, expiresAt: result.expiresAt });
  });

  const copy = async () => {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.url);
      toast.success(t('copied'));
    } catch {
      toast.error(invite.url);
    }
  };

  const field = cx('min-h-11 w-full rounded-control border border-[var(--field-border)] bg-inset px-3 text-[13px] text-muted', focusRing);
  return (
    <div className="flex flex-col gap-5 font-body" aria-busy={pending || undefined}>
      <p className="text-[15px] text-muted">{t('intro')}</p>

      {shared.length > 0 && (
        <Select
          label={t('workingIn')}
          value={activeCellarId ?? ''}
          onChange={(event) => run(() => switchCellar(event.target.value || null), t('switched'))}
          options={[{ value: '', label: t('mine') }, ...shared.map((c) => ({ value: c.cellarId, label: `${t('ofOwner', { name: c.name })} · ${t(`roles.${c.role}`)}` }))]}
          className="max-w-md"
        />
      )}

      <div className="flex flex-col gap-2">
        <h3 className="text-[13px] font-semibold">{t('members')}</h3>
        {members.length === 0 ? <p className="text-sm text-muted">{t('noMembers')}</p> : (
          <ul className="flex flex-col">
            {members.map((member) => (
              <li key={member.id} className="flex min-h-11 flex-wrap items-center gap-x-3 border-b border-hairline py-1 text-sm last:border-0">
                <span className="font-semibold">{member.name}</span>
                <span className="text-muted">{member.email}</span>
                <span className="ml-auto text-muted">{t(`roles.${member.role}`)}</span>
                <Button
                  size="sm" variant="ghost" iconOnly icon={<UserMinus size={16} aria-hidden="true" />} aria-label={t('remove', { name: member.name })}
                  onClick={() => run(() => removeCellarMember(member.id), t('removed'))}
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Select
          label={t('inviteRole')} value={role} onChange={(event) => setRole(event.target.value as CellarRole)} className="min-w-48"
          options={INVITE_ROLES.map((value) => ({ value, label: t(`roles.${value}`) }))}
        />
        <Button variant="secondary" onClick={createInvite} loading={pending}>{t('createInvite')}</Button>
      </div>
      {invite && (
        <div className="flex flex-col gap-1.5">
          <div className="flex gap-2">
            <label htmlFor="cellar-invite" className="sr-only">{t('inviteLink')}</label>
            <input id="cellar-invite" readOnly value={invite.url} onFocus={(event) => event.target.select()} className={field} />
            <Button size="sm" variant="secondary" icon={<Copy size={16} aria-hidden="true" />} onClick={copy}>{t('copy')}</Button>
          </div>
          <p className="text-xs text-muted">{t('inviteHint', { date: format.dateTime(new Date(invite.expiresAt), { day: 'numeric', month: 'long' }) })}</p>
        </div>
      )}

      {shared.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-[13px] font-semibold">{t('memberOf')}</h3>
          <ul className="flex flex-col">
            {shared.map((cellar) => (
              <li key={cellar.cellarId} className="flex min-h-11 flex-wrap items-center gap-x-3 text-sm">
                <span className="font-semibold">{cellar.name}</span>
                <span className="text-muted">{t(`roles.${cellar.role}`)}</span>
                <Button size="sm" variant="ghost" className="ml-auto" onClick={() => run(() => leaveSharedCellar(cellar.cellarId), t('left'))}>{t('leave')}</Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
