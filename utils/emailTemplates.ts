import { escapeHtml as h } from './escape';

// Emailurile tranzacționale (DESIGN-010, #118). Clienții de email nu au variabile CSS, deci tokenii temei sunt copiați aici:
// baza e „hârtia” din tema B (merge peste tot, inclusiv în Outlook), iar în dark mode (Apple Mail, iOS, Outlook.com)
// trecem pe „Cramă de noapte” (tema A). Layout pe tabele, CSS inline, fonturi web-safe.
const LIGHT = { bg: '#f3eee5', card: '#fffdf9', border: '#e2d9cc', fg: '#1c1915', muted: '#6b625a', accent: '#7b1f2e', button: '#8e1f36', onButton: '#ffffff' };
const DARK = { bg: '#140b0e', card: '#1d1015', border: '#3a2228', fg: '#f3e7e4', muted: '#b8a3a7', accent: '#e7c46a', button: '#8e1f36', onButton: '#ffffff' };
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "-apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";

interface EmailText {
  subject: string;
  title: string;
  intro: string;
  action: string;
  footer: string;
}

interface EmailCopy {
  fallback: string;
  signature: string;
  hello: (name?: string | null) => string;
  reset: EmailText;
  verify: EmailText;
}

const COPY: Record<string, EmailCopy> = {
  ro: {
    fallback: 'Dacă butonul nu funcționează, copiază linkul în browser:',
    signature: 'Vinerys · pivnița ta digitală',
    hello: (name) => `Salut${name ? `, ${name}` : ''}!`,
    reset: {
      subject: 'Resetează parola Vinerys',
      title: 'Resetează parola',
      intro: 'Am primit o cerere de resetare a parolei pentru contul tău Vinerys.',
      action: 'Alege o parolă nouă',
      footer: 'Linkul expiră într-o oră și poate fi folosit o singură dată. Dacă nu tu ai cerut resetarea, ignoră acest email: parola rămâne aceeași.',
    },
    verify: {
      subject: 'Confirmă adresa de email — Vinerys',
      title: 'Confirmă emailul',
      intro: 'Confirmă adresa de email ca să îți poți recupera contul oricând.',
      action: 'Confirmă adresa',
      footer: 'Linkul expiră în 24 de ore.',
    },
  },
  en: {
    fallback: 'If the button does not work, copy this link into your browser:',
    signature: 'Vinerys · your digital wine cellar',
    hello: (name) => `Hi${name ? ` ${name}` : ''}!`,
    reset: {
      subject: 'Reset your Vinerys password',
      title: 'Reset your password',
      intro: 'We received a request to reset the password of your Vinerys account.',
      action: 'Choose a new password',
      footer: 'The link expires in one hour and works only once. If you did not ask for a reset, ignore this email: your password stays the same.',
    },
    verify: {
      subject: 'Confirm your email — Vinerys',
      title: 'Confirm your email',
      intro: 'Confirm your email address so you can always recover your account.',
      action: 'Confirm address',
      footer: 'The link expires in 24 hours.',
    },
  },
};

export const EMAIL_LANGS = Object.keys(COPY);
const copyFor = (lang: string): EmailCopy => COPY[lang] ?? COPY.ro;

/** Șablonul comun: titlu, text, listă opțională (ex. vinurile „de băut curând”, recapitularea Wrapped), buton și notă. */
export interface EmailLayoutOptions {
  lang?: string;
  preheader?: string;
  title: string;
  intro: string;
  items?: { title: string; detail?: string }[];
  actionLabel: string;
  actionUrl: string;
  footer?: string;
}

export function emailLayout({ lang = 'ro', preheader, title, intro, items = [], actionLabel, actionUrl, footer = '' }: EmailLayoutOptions): { html: string; text: string } {
  const copy = copyFor(lang);
  const c = LIGHT;
  const list = items.length
    ? `<tr><td style="padding-top:20px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">
          ${items.map((item) => `<tr><td class="vy-rule" style="padding:10px 0;border-top:1px solid ${c.border};">
            <div class="vy-fg" style="color:${c.fg};font-family:${SERIF};font-size:18px;line-height:1.3;">${h(item.title)}</div>
            ${item.detail ? `<div class="vy-muted" style="color:${c.muted};font-family:${SANS};font-size:13px;line-height:1.5;padding-top:2px;">${h(item.detail)}</div>` : ''}
          </td></tr>`).join('')}
        </table>
      </td></tr>`
    : '';

  const html = `<!DOCTYPE html>
<html lang="${h(lang)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${h(title)}</title>
<style>
  @media (prefers-color-scheme: dark) {
    .vy-bg { background:${DARK.bg} !important; }
    .vy-card { background:${DARK.card} !important; border-color:${DARK.border} !important; }
    .vy-fg { color:${DARK.fg} !important; }
    .vy-muted { color:${DARK.muted} !important; }
    .vy-accent { color:${DARK.accent} !important; }
    .vy-rule { border-color:${DARK.border} !important; }
  }
</style>
</head>
<body class="vy-bg" style="margin:0;padding:0;background:${c.bg};">
  ${preheader ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${h(preheader)}</div>` : ''}
  <table role="presentation" class="vy-bg" width="100%" cellpadding="0" cellspacing="0" style="background:${c.bg};padding:40px 16px;">
    <tr><td align="center">
      <table role="presentation" class="vy-card" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:${c.card};border:1px solid ${c.border};border-radius:16px;">
        <tr><td style="padding:32px 32px 28px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
            <tr><td class="vy-accent" style="color:${c.accent};font-family:${SERIF};font-size:22px;">Vinerys</td></tr>
            <tr><td class="vy-fg" style="padding-top:20px;color:${c.fg};font-family:${SERIF};font-size:28px;line-height:1.2;">${h(title)}</td></tr>
            <tr><td class="vy-fg" style="padding-top:14px;color:${c.fg};font-family:${SANS};font-size:15px;line-height:1.6;">${h(intro)}</td></tr>
            ${list}
            <tr><td style="padding:28px 0 4px;">
              <a href="${h(actionUrl)}" style="display:inline-block;background:${c.button};color:${c.onButton};font-family:${SANS};font-size:15px;font-weight:600;text-decoration:none;padding:14px 26px;border-radius:999px;">${h(actionLabel)}</a>
            </td></tr>
            ${footer ? `<tr><td class="vy-muted" style="padding-top:20px;color:${c.muted};font-family:${SANS};font-size:13px;line-height:1.6;">${h(footer)}</td></tr>` : ''}
            <tr><td style="height:24px;line-height:24px;font-size:0;">&nbsp;</td></tr>
            <tr><td class="vy-muted vy-rule" style="padding-top:20px;border-top:1px solid ${c.border};color:${c.muted};font-family:${SANS};font-size:12px;line-height:1.6;">
              ${h(copy.fallback)}<br><a href="${h(actionUrl)}" class="vy-accent" style="color:${c.accent};word-break:break-all;">${h(actionUrl)}</a>
            </td></tr>
          </table>
        </td></tr>
      </table>
      <p class="vy-muted" style="margin:16px 0 0;color:${c.muted};font-family:${SANS};font-size:12px;">${h(copy.signature)}</p>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    title,
    '',
    intro,
    ...(items.length ? ['', ...items.map((item) => `• ${item.title}${item.detail ? ` — ${item.detail}` : ''}`)] : []),
    '',
    `${actionLabel}: ${actionUrl}`,
    ...(footer ? ['', footer] : []),
    '',
    copy.signature,
  ].join('\n');

  return { html, text };
}

interface TransactionalInput {
  name?: string | null;
  url: string;
  lang?: string;
}

function transactional(kind: 'reset' | 'verify', { name, url, lang = 'ro' }: TransactionalInput) {
  const copy = copyFor(lang);
  const t = copy[kind];
  return {
    subject: t.subject,
    ...emailLayout({
      lang,
      preheader: t.intro,
      title: t.title,
      intro: `${copy.hello(name)} ${t.intro}`,
      actionLabel: t.action,
      actionUrl: url,
      footer: t.footer,
    }),
  };
}

export function resetPasswordEmail({ name, url, lang = 'ro' }: TransactionalInput) {
  return transactional('reset', { name, url, lang });
}

export function verifyEmailEmail({ name, url, lang = 'ro' }: TransactionalInput) {
  return transactional('verify', { name, url, lang });
}
