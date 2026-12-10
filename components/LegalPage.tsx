import Link from 'next/link';
import { getFormatter, getTranslations } from 'next-intl/server';
import Card from '@/components/ui/Card';
import Page from '@/components/ui/Page';
import { cx, focusRing } from '@/components/ui/cx';

// Layout comun pentru paginile legale (BIZ-004). Textul e o schiță: se revizuiește juridic înainte de lansarea publică.
const PROSE = cx(
  'flex flex-col gap-3 text-[15px] leading-relaxed',
  '[&_h2]:mt-4 [&_h2]:font-display [&_h2]:text-[24px] [&_h2]:leading-tight [&_h2]:[font-weight:var(--display-weight)]',
  '[&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-1.5 [&_ul]:pl-5 [&_strong]:font-semibold',
  '[&_a]:font-semibold [&_a]:text-link hover:[&_a]:text-[var(--link-hover)]',
);

// updated: data ultimei actualizări (YYYY-MM-DD), formatată în limba curentă
export default async function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  const t = await getTranslations('legal');
  const format = await getFormatter();
  return (
    <Page title={title} subtitle={t('updated', { date: format.dateTime(new Date(`${updated}T12:00:00`), { day: 'numeric', month: 'long', year: 'numeric' }) })}>
      <Card as="article" padding="lg" className={PROSE}>{children}</Card>
      <Link href="/" className={cx('self-start rounded-control text-sm font-semibold text-link hover:text-[var(--link-hover)]', focusRing)}>← Vinerys</Link>
    </Page>
  );
}
