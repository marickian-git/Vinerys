import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import LegalPage from '@/components/LegalPage';

export async function generateMetadata() {
  const t = await getTranslations('legal');
  return { title: t('termsMeta') };
}

// Textul e lung și juridic, deci e câte o versiune pe limbă (nu mesaje ICU). Ambele sunt schițe de revizuit juridic.
const CONTENT: Record<string, React.ReactNode> = {
  ro: (
    <>
      <p>Vinerys este un serviciu de evidență a colecției personale de vinuri, oferit de [NUME OPERATOR / FIRMĂ]. Prin crearea unui cont accepți acești termeni.</p>

      <h2>Contul tău</h2>
      <p>Ești responsabil pentru păstrarea parolei și pentru datele pe care le introduci. Trebuie să ai vârsta legală pentru consumul de alcool în țara ta.</p>

      <h2>Recomandările AI</h2>
      <p>Identificarea etichetelor, ferestrele de consum, asocierile cu mâncarea și estimările de valoare sunt generate automat și pot conține erori. Sunt informative, nu sfaturi profesionale. Verifică datele importante (de ex. valoarea pentru asigurare).</p>

      <h2>Cheile AI proprii</h2>
      <p>Dacă adaugi chei API proprii, costurile apelurilor sunt suportate de contul tău la furnizorul respectiv. Vinerys le păstrează criptat și le folosește doar pentru cererile inițiate de tine.</p>

      <h2>Conținutul tău</h2>
      <p>Datele și fotografiile rămân ale tale. Ne acorzi doar dreptul de a le stoca și afișa pentru a-ți oferi serviciul. Le poți exporta sau șterge oricând din <Link href="/settings">Setări</Link>.</p>

      <h2>Utilizare acceptabilă</h2>
      <p>Nu încărca conținut ilegal și nu folosi serviciul pentru a ocoli limitele tehnice (de ex. scanări automate în masă).</p>

      <h2>Disponibilitate și răspundere</h2>
      <p>Serviciul este oferit „ca atare”, fără garanția funcționării neîntrerupte. În limitele legii, nu răspundem pentru pierderi indirecte. [CLAUZE DE REVIZUIT JURIDIC ÎNAINTE DE LANSAREA PUBLICĂ].</p>

      <h2>Modificări</h2>
      <p>Te anunțăm prin email despre modificările importante ale termenilor. Contact: [EMAIL DE CONTACT]. Detalii despre date: <Link href="/legal/privacy">Politica de confidențialitate</Link>.</p>
    </>
  ),
  en: (
    <>
      <p>Vinerys is a service for keeping track of a personal wine collection, provided by [OPERATOR / COMPANY NAME]. By creating an account you accept these terms.</p>

      <h2>Your account</h2>
      <p>You are responsible for keeping your password safe and for the data you enter. You must be of legal drinking age in your country.</p>

      <h2>AI recommendations</h2>
      <p>Label identification, drinking windows, food pairings and value estimates are generated automatically and may contain errors. They are for information only, not professional advice. Check important data (e.g. the value for insurance).</p>

      <h2>Your own AI keys</h2>
      <p>If you add your own API keys, the cost of the calls is borne by your account with that provider. Vinerys stores them encrypted and uses them only for requests you start.</p>

      <h2>Your content</h2>
      <p>Your data and photos remain yours. You only grant us the right to store and display them to provide the service. You can export or delete them at any time in <Link href="/settings">Settings</Link>.</p>

      <h2>Acceptable use</h2>
      <p>Don’t upload illegal content and don’t use the service to get around technical limits (e.g. mass automated scans).</p>

      <h2>Availability and liability</h2>
      <p>The service is provided “as is”, without a guarantee of uninterrupted operation. To the extent permitted by law, we are not liable for indirect losses. [CLAUSES TO BE LEGALLY REVIEWED BEFORE PUBLIC LAUNCH].</p>

      <h2>Changes</h2>
      <p>We will email you about important changes to the terms. Contact: [CONTACT EMAIL]. Details about data: <Link href="/legal/privacy">Privacy policy</Link>.</p>
    </>
  ),
};

export default async function TermsPage() {
  const t = await getTranslations('legal');
  const locale = await getLocale();
  return (
    <LegalPage title={t('termsTitle')} updated="2026-10-11">
      {CONTENT[locale] ?? CONTENT.ro}
    </LegalPage>
  );
}
