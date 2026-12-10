import Card from '@/components/ui/Card';
import Page from '@/components/ui/Page';
import { EMAIL_LANGS, emailLayout, resetPasswordEmail, verifyEmailEmail } from '@/utils/emailTemplates';

export const metadata = {
  title: 'Emailuri — Vinerys',
  robots: { index: false, follow: false },
};

const URL = 'https://exemplu.ro/crama/reset-password?token=previzualizare';

// Previzualizarea șabloanelor de email (#118), ca pagina /design: HTML-ul exact care pleacă, plus versiunea text
function samples() {
  return EMAIL_LANGS.flatMap((lang) => [
    { id: `reset-${lang}`, label: `Resetare parolă · ${lang.toUpperCase()}`, email: resetPasswordEmail({ name: 'Ana', url: URL, lang }) },
    { id: `verify-${lang}`, label: `Confirmare email · ${lang.toUpperCase()}`, email: verifyEmailEmail({ name: 'Ana', url: URL, lang }) },
  ]).concat({
    id: 'list-ro',
    label: 'Layout cu listă (viitor: de băut curând) · RO',
    email: {
      subject: 'De băut curând — Vinerys',
      ...emailLayout({
        title: 'De băut curând',
        intro: 'Trei vinuri ies din fereastra de consum anul ăsta.',
        items: [
          { title: 'Cannonau di Sardegna 2016', detail: 'până în decembrie · Lada' },
          { title: 'Byzantium Rosé 2023', detail: 'până în decembrie · Frigider' },
          { title: 'Fetească Neagră Ceptura 2022', detail: 'mai are 3 ani' },
        ],
        actionLabel: 'Deschide pivnița',
        actionUrl: URL,
      }),
    },
  });
}

export default function EmailsPreviewPage() {
  return (
    <Page title="Emailuri" subtitle="Previzualizarea șabloanelor (iframe = cum le vede clientul de email). Dark mode-ul se vede cu tema sistemului pe întunecat." width="wide">
      {samples().map(({ id, label, email }) => (
        <Card as="section" key={id} aria-labelledby={`email-${id}`} className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id={`email-${id}`} className="font-display text-[22px] [font-weight:var(--display-weight)]">{label}</h2>
            <span className="text-[13px] text-muted">Subiect: {email.subject}</span>
          </div>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <iframe title={`Previzualizare: ${label}`} srcDoc={email.html} className="h-[560px] w-full rounded-control border border-border bg-white" />
            <pre className="max-h-[560px] overflow-auto rounded-control border border-border bg-inset p-3 text-xs whitespace-pre-wrap">{email.text}</pre>
          </div>
        </Card>
      ))}
    </Page>
  );
}
