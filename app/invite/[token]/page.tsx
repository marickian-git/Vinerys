import { headers } from 'next/headers';
import { getTranslations } from 'next-intl/server';
import AuthCard from '@/components/auth/AuthCard';
import Button from '@/components/ui/Button';
import AcceptInviteButton from '@/components/settings/AcceptInviteButton';
import { inviteInfo } from '@/server/cellars';
import { auth } from '@/utils/auth';

export async function generateMetadata() {
  const t = await getTranslations('invite');
  return { title: t('metaTitle'), robots: { index: false } };
}

// Invitația într-o pivniță comună (D15): publică; fără cont, duce la autentificare și se întoarce aici
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const [info, session, t, tc, te] = await Promise.all([
    inviteInfo(token),
    auth.api.getSession({ headers: await headers() }),
    getTranslations('invite'),
    getTranslations('sharedCellar'),
    getTranslations('errors.invite'),
  ]);
  const own = session?.user && info.ownerId === session.user.id;
  const back = `/invite/${token}`;

  if (info.status !== 'valid' || own) {
    return (
      <AuthCard title={t('invalid')}>
        <p role="alert" className="text-[15px]">{te(own ? 'own' : info.status)}</p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title={t('title')}>
      <p className="text-[15px]">
        {t.rich('text', { name: info.cellarName, role: tc(`roles.${info.role}`), strong: (chunks) => <strong className="font-semibold">{chunks}</strong> })}
      </p>
      {session?.user ? <AcceptInviteButton token={token} /> : (
        <div className="flex flex-col gap-2">
          <Button href={`/sign-in?callbackUrl=${encodeURIComponent(back)}`}>{t('signIn')}</Button>
          <Button variant="secondary" href={`/sign-up?callbackUrl=${encodeURIComponent(back)}`}>{t('signUp')}</Button>
        </div>
      )}
    </AuthCard>
  );
}
