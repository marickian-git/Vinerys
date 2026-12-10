import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import LegalPage from '@/components/LegalPage';

export async function generateMetadata() {
  const t = await getTranslations('legal');
  return { title: t('privacyMeta') };
}

// Textul e lung și juridic, deci e câte o versiune pe limbă (nu mesaje ICU). Ambele sunt schițe de revizuit juridic.
const CONTENT: Record<string, React.ReactNode> = {
  ro: (
    <>
      <p><strong>Operator:</strong> [NUME OPERATOR / FIRMĂ], [ADRESĂ], contact: [EMAIL DE CONTACT].</p>

      <h2>Ce date colectăm</h2>
      <ul>
        <li><strong>Cont:</strong> nume, adresă de email, parolă (stocată doar ca hash), avatar opțional.</li>
        <li><strong>Pivnița ta:</strong> vinurile pe care le adaugi (nume, producător, an, preț, locație, note, rating) și fotografiile încărcate.</li>
        <li><strong>Istoric:</strong> acțiunile asupra vinurilor (adăugare, modificare, consum) și scanările AI.</li>
        <li><strong>Tehnice:</strong> sesiunile de autentificare (dată, IP, browser), pentru securitatea contului.</li>
        <li><strong>Agenți AI:</strong> cheile API pe care le adaugi sunt criptate și nu sunt afișate niciodată în clar. Tokenii și costul estimat al fiecărui apel AI sunt păstrați pentru statistici.</li>
      </ul>

      <h2>De ce le folosim</h2>
      <p>Datele sunt folosite pentru a-ți oferi serviciul (pivnița, recomandările, scanarea etichetelor), pentru securitatea contului și pentru emailurile tranzacționale (confirmare email, resetare parolă). Temeiul legal este executarea contractului (art. 6(1)(b) GDPR) și interesul legitim pentru securitate (art. 6(1)(f)). Nu vindem date și nu facem publicitate.</p>

      <h2>Cu cine le împărtășim</h2>
      <ul>
        <li><strong>Furnizorii AI</strong> pe care îi configurezi tu (de ex. Google Gemini, Anthropic, OpenRouter): primesc fotografia etichetei pentru identificare, cu cheia ta API.</li>
        <li><strong>Email:</strong> [FURNIZOR EMAIL, de ex. Brevo] trimite emailurile tranzacționale.</li>
        <li><strong>Găzduire:</strong> [FURNIZOR GĂZDUIRE / LOCAȚIE SERVER].</li>
      </ul>
      <p>Dacă activezi <em>colecția publică</em>, oricine are linkul vede vinurile și fotografiile din colecție. O poți dezactiva oricând din Setări.</p>

      <h2>Cookie-uri</h2>
      <p>Folosim doar cookie-uri strict necesare: sesiunea de autentificare și preferințele de afișare. Nu folosim cookie-uri de analiză sau marketing, deci nu este necesar un banner de consimțământ. Dacă vom adăuga astfel de cookie-uri, îți vom cere acordul înainte.</p>

      <h2>Cât timp le păstrăm</h2>
      <p>Cât timp ai cont. La ștergerea contului, datele și fotografiile sunt șterse imediat. Copiile de siguranță se suprascriu în cel mult [NUMĂR] zile.</p>

      <h2>Drepturile tale</h2>
      <p>Ai dreptul de acces, rectificare, ștergere, portabilitate, opoziție și restricționare. Din <Link href="/settings">Setări</Link> poți descărca toate datele (JSON) și îți poți șterge contul. Pentru orice altă cerere: [EMAIL DE CONTACT]. Poți depune o plângere la ANSPDCP (dataprotection.ro).</p>
    </>
  ),
  en: (
    <>
      <p><strong>Controller:</strong> [OPERATOR / COMPANY NAME], [ADDRESS], contact: [CONTACT EMAIL].</p>

      <h2>What data we collect</h2>
      <ul>
        <li><strong>Account:</strong> name, email address, password (stored only as a hash), optional avatar.</li>
        <li><strong>Your cellar:</strong> the wines you add (name, producer, vintage, price, location, notes, rating) and the photos you upload.</li>
        <li><strong>History:</strong> actions on wines (adding, editing, drinking) and AI scans.</li>
        <li><strong>Technical:</strong> sign-in sessions (date, IP, browser), for account security.</li>
        <li><strong>AI agents:</strong> the API keys you add are encrypted and never shown in clear. The tokens and estimated cost of each AI call are kept for statistics.</li>
      </ul>

      <h2>Why we use it</h2>
      <p>The data is used to provide the service (the cellar, recommendations, label scanning), for account security and for transactional emails (email confirmation, password reset). The legal basis is the performance of the contract (Art. 6(1)(b) GDPR) and the legitimate interest in security (Art. 6(1)(f)). We don’t sell data and we don’t advertise.</p>

      <h2>Who we share it with</h2>
      <ul>
        <li><strong>The AI providers</strong> you configure (e.g. Google Gemini, Anthropic, OpenRouter): they receive the label photo for identification, with your API key.</li>
        <li><strong>Email:</strong> [EMAIL PROVIDER, e.g. Brevo] sends the transactional emails.</li>
        <li><strong>Hosting:</strong> [HOSTING PROVIDER / SERVER LOCATION].</li>
      </ul>
      <p>If you turn on the <em>public collection</em>, anyone with the link can see the wines and photos in the collection. You can turn it off at any time in Settings.</p>

      <h2>Cookies</h2>
      <p>We only use strictly necessary cookies: the sign-in session and display preferences (theme, language). We don’t use analytics or marketing cookies, so no consent banner is needed. If we add such cookies, we will ask for your consent first.</p>

      <h2>How long we keep it</h2>
      <p>For as long as you have an account. When you delete your account, the data and photos are deleted immediately. Backups are overwritten within [NUMBER] days at most.</p>

      <h2>Your rights</h2>
      <p>You have the right of access, rectification, erasure, portability, objection and restriction. In <Link href="/settings">Settings</Link> you can download all your data (JSON) and delete your account. For any other request: [CONTACT EMAIL]. You can lodge a complaint with the Romanian data protection authority, ANSPDCP (dataprotection.ro).</p>
    </>
  ),
};

export default async function PrivacyPage() {
  const t = await getTranslations('legal');
  const locale = await getLocale();
  return (
    <LegalPage title={t('privacyTitle')} updated="2026-10-11">
      {CONTENT[locale] ?? CONTENT.ro}
    </LegalPage>
  );
}
