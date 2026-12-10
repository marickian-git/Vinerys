import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { cx, focusRing } from '@/components/ui/cx';
import { getWrapped } from '@/utils/actions';
import WrappedShare from '@/components/WrappedShare';
import { formatMoney } from '@/utils/currency';

export async function generateMetadata() {
  const t = await getTranslations('wrapped');
  return { title: t('metaTitle') };
}

// Fiecare „slide” e un card mare, ca într-o poveste; pe telefon se derulează vertical
const card = (accent: string): React.CSSProperties => ({
  minHeight: 320, borderRadius: 24, padding: '2rem 1.75rem', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: '1rem',
  background: accent, color: '#fff8f0',
});
// Cardurile au culorile lor (identitatea Wrapped, text deschis pe fundal închis în orice temă); titlurile urmează fontul temei
const big: React.CSSProperties = { fontFamily: 'var(--display-font)', fontSize: 'clamp(3.5rem, 12vw, 5.5rem)', lineHeight: 1, margin: 0, fontWeight: 600 };
const label: React.CSSProperties = { fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.18em', opacity: 0.85, margin: 0 };

const yearLink = cx('inline-flex min-h-11 items-center rounded-control font-semibold text-link hover:text-[var(--link-hover)]', focusRing);

export default async function WrappedPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const year = Number.parseInt(sp.year ?? '', 10) || new Date().getFullYear();
  const w = await getWrapped(year);
  const maxMonth = Math.max(1, ...w.months);
  const t = await getTranslations('wrapped');
  const locale = await getLocale();
  const monthName = (index: number) => new Date(2000, index, 1).toLocaleDateString(locale, { month: 'long' });
  const shareText = `${[
    t('share', { year: w.year, bottles: w.bottles, countries: w.countries.count }),
    w.varieties.top[0] && t('shareGrape', { name: w.varieties.top[0].name }),
    w.topProducer && t('shareProducer', { name: w.topProducer.name }),
  ].filter(Boolean).join(' · ')}.`;

  return (
    <div className="min-h-screen bg-bg px-4 pt-6 pb-10 font-body text-fg lg:pt-9">
      <div className="mx-auto flex max-w-[560px] flex-col gap-4">
        <nav aria-label={t('yearNav')} className="flex items-center justify-between text-sm">
          <Link href={`/wrapped?year=${year - 1}`} className={yearLink}>← {year - 1}</Link>
          <span className="text-xs font-semibold tracking-[0.2em] uppercase">Vinerys Wrapped</span>
          {year < new Date().getFullYear() ? <Link href={`/wrapped?year=${year + 1}`} className={yearLink}>{year + 1} →</Link> : <span />}
        </nav>

        <section style={card('#6d1530')}>
          <p style={label}>{t('yourYear', { year })}</p>
          <p style={big}>{w.bottles}</p>
          <p style={{ margin: 0, fontSize: '1.1rem' }}>
            {t('opened', { count: w.bottles })}
            {w.wines > 0 && t('fromWines', { count: w.wines })}
          </p>
        </section>

        {w.bottles === 0 ? (
          <section style={card('#2a1b22')}>
            <p style={{ margin: 0, fontSize: '1.05rem' }}>{t('empty', { year })}</p>
            <Link href="/wines" style={{ color: '#ffd7b0' }}>{t('toCellar')}</Link>
          </section>
        ) : (
          <>
            <section style={card('#1f4d4a')}>
              <p style={label}>{t('travelled')}</p>
              <p style={big}>{t('countries', { count: w.countries.count })}</p>
              <ol style={{ margin: 0, paddingLeft: '1.2rem', fontSize: '1rem' }}>
                {w.countries.top.map((c) => <li key={c.name}>{c.name} · {t('bottles', { count: c.count })}</li>)}
              </ol>
            </section>

            {w.varieties.top[0] && (
              <section style={card('#7a4a12')}>
                <p style={label}>{t('grape')}</p>
                <p style={{ ...big, fontSize: 'clamp(2.4rem, 9vw, 3.6rem)' }}>{w.varieties.top[0].name}</p>
                <p style={{ margin: 0 }}>{t('grapes', { count: w.varieties.count })}{w.varieties.top.length > 1 && t('followedBy', { list: w.varieties.top.slice(1).map((v) => v.name).join(t('and')) })}.</p>
              </section>
            )}

            <section style={card('#33244d')}>
              <p style={label}>{t('rhythm')}</p>
              <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 6, alignItems: 'end', height: 120 }}>
                {w.months.map((count, month) => (
                  <div key={month} title={`${monthName(month)}: ${count}`} style={{ height: `${Math.max(4, (count / maxMonth) * 100)}%`, background: month === w.busiestMonth ? '#ffb27a' : 'rgba(255,248,240,0.35)', borderRadius: 4 }} />
                ))}
              </div>
              <p style={{ margin: 0 }}>{t.rich('busiest', { month: monthName(w.busiestMonth ?? 0), count: w.months[w.busiestMonth ?? 0], strong: (chunks) => <strong>{chunks}</strong> })}</p>
            </section>

            {(w.topProducer || w.mostExpensive) && (
              <section style={card('#4a1f14')}>
                {w.topProducer && (<div><p style={label}>{t('producer')}</p><p style={{ fontSize: '1.6rem', margin: '0.3rem 0 0' }}>{w.topProducer.name}</p></div>)}
                {w.mostExpensive && (<div><p style={label}>{t('mostExpensive')}</p><p style={{ fontSize: '1.3rem', margin: '0.3rem 0 0' }}>{w.mostExpensive.name} · {formatMoney(w.mostExpensive.price, w.currency, { decimals: 0 })}</p></div>)}
                {w.favorites.length > 0 && (<div><p style={label}>{t('favorites')}</p><p style={{ margin: '0.3rem 0 0' }}>{w.favorites.map((f) => f.name).join(' · ')}</p></div>)}
              </section>
            )}
          </>
        )}

        <section style={card('#14262e')}>
          <p style={label}>{t('cellarToday')}</p>
          <p style={{ ...big, fontSize: 'clamp(2.6rem, 10vw, 4rem)' }}>{t('cellarBottles', { count: w.collection.bottles })}</p>
          <p style={{ margin: 0 }}>{t('estimated', { amount: formatMoney(w.collection.value, w.currency, { decimals: 0 }) })}</p>
        </section>

        {w.bottles > 0 && <WrappedShare text={shareText} />}
      </div>
    </div>
  );
}
