# Jurnal de lucru

> După fiecare step se adaugă o intrare **deasupra** celor vechi (cea mai nouă prima).
> Șablon:
>
> ```
> ## AAAA-LL-ZZ — <Faza.Step> <titlu>
> **Făcut:** ce s-a schimbat (fișiere/commit-uri)
> **Decizii:** ce am ales și de ce
> **Învățat / capcane:** lucruri utile pentru pașii următori
> **Rămas / next:** ce urmează, ce s-a amânat
> ```

---

## 2026-10-08 — 2.4 Pivnița pe tokeni, cu detaliul alături pe desktop

**Făcut:**
- `utils/cellar.js` (funcții pure, `tests/unit/cellar.test.js`):
  - tipurile, cu culoarea vinului;
  - sticle pe tip;
  - sortarea după urgență;
  - eticheta scurtă „Rămas” („3 luni”, „1 an”, „Trecut”, „din 2028”);
  - axa comună a ferestrelor de consum, cu marcajul „azi”.
- `getWines`:
  - `sort=urgency`, sortat în memorie;
  - filtru `zone`;
  - `status=all` pentru istoric.
- `getCellarOverview()`: sumarul din antet și lista de zone.
- `components/cellar/CellarToolbar`:
  - căutare cu pauză de 300 ms, prin URL;
  - chip-uri de tip, cu numărul de sticle;
  - `Select` pentru ordine;
  - panoul „Filtre” (status, zonă, țară, an, rating, favorite);
  - panoul „Exportă” (CSV / PDF).
- `components/cellar/CellarList`: rândurile au culoarea vinului, steluța pentru favorite și timpul rămas.
  - Pe desktop, rândul deschide detaliul alături: fereastra pe axă, arome, „Merge cu”, „Deschide sticla”, Editează, „Pagina vinului”.
  - Pe telefon, rândul duce la pagina vinului.
- `components/ui/Select.jsx`: `<select>` nativ pe tokeni, cu `color-scheme` din temă.
- Șterse: `WineFilters.jsx` (312 linii) și `ExportButton.jsx` (185 de linii).
- Teste:
  - `tests/e2e/cellar.spec.js`: căutare, filtru pe tip, detaliu, consum, istoric;
  - `wines.spec.js` trece acum prin detaliul alături.
  - Rezultat: unit 199/199, e2e 16/16.

**Decizii:**
- Pivnița arată implicit doar sticlele din pivniță, ordonate după urgență. Consumatele, vândutele și dăruitele apar din filtrul de status („Toate, cu istoric”).
- Gruparea pe zone / urgență / tip din macheta de mobil e înlocuită, deocamdată, de filtrul de zonă și de ordinea după urgență.
- O pagină are 48 de vinuri.
- Coloanele Zonă și Fereastră apar doar pe ecrane foarte late (≥ 1536 px); sub această lățime, rândul arată numele, numărul de sticle și timpul rămas.

**Învățat:** `Button` cu `href` folosește `Link`, care adaugă basePath. Pentru URL-uri de API construite cu `appPath()` trebuie un `<a>` simplu, altfel basePath apare de două ori.

**Rămas / next:** detaliul vinului (`/wines/[id]`): foto-erou, curba de maturitate (#93), istoricul degustărilor.

---

## 2026-10-08 — 2.4 Acasă: „Ce bem diseară?” (+ HOME-001/002, prima versiune)

**Făcut:**
- `utils/urgency.js`, scorul de urgență (HOME-001):
  - fazele, în ordine: trecut > iese anul ăsta > la vârf > intră curând > tânăr;
  - la vârf, ordonează după timpul rămas; mai multe sticle cresc urgența;
  - dă și eticheta („Trecut din 2021”, „Până în decembrie”, „~15 luni rămase”) și progresul în fereastră.
- `utils/wineColor.js`: culoarea reală a vinului, derivată din tip și vârstă (rubiniu / granat, pai / auriu, somon, chihlimbar…). Culoarea lipsește la 86% din vinuri.
- `utils/home.js`, o funcție pură care calculează:
  - recomandările (top 5 bune de băut);
  - „De băut curând” (până la finalul anului viitor);
  - cele 4 cifre;
  - portretul pivniței (o bară pe sticlă);
  - zonele (unește „Frigider ” și „frigider”);
  - salutul, în ora României.
- `getHomeWines()`, o acțiune nouă care citește doar sticlele din pivniță.
- `app/(dashboard)/dashboard/page.js`, ecranul nou, cu `components/home/Recommendation` (client: „Deschide sticla” cu confirmare prin `consumeWine`, „Altă sugestie”) și `WineVisual` (inelul ferestrei, silueta sticlei).
- Graficele vechi s-au mutat pe `/stats`, neschimbate. Ruta e protejată și e în bara laterală; pe telefon se ajunge din cardul „Statistici” de pe Acasă.
- `AppShell`: fundalul de sub ecranele refăcute vine din temă (`isRestyled`). Paginile vechi rămân pe `#0d0608`.
- Teste:
  - `tests/unit/home.test.js` (13);
  - perechea de contrast „badge urgent în cardul principal”;
  - `tests/e2e/home.spec.js`: pivniță goală, recomandare, cifre, „Deschide sticla”, Statistici.
  - Rezultat: unit 195/195, e2e 15/15.

**Decizii (D9):** Acasă urmează macheta. Scorul de urgență intră acum, într-o primă versiune, nu în Faza 3. Graficele vechi trec pe o pagină separată.

**Găsit cu capturile de ecran (și reparat):**
- Badge-ul urgent (portocaliu) pe cardul principal avea contrast 2.2:1 în E și 4.1:1 în B. Acum textul e în culoarea textului; urgența o dau punctul și fundalul nuanțat.
- `Intl` cu `style: 'currency'` scria „30 EUR” pe server. Acum formatăm numărul și adăugăm „€” (moneda per utilizator vine cu I18N-003).
- Pe telefon, „Vezi detalii” înghesuia „Deschide sticla”: `hidden` pierdea în fața `inline-flex` din Button. Acum e într-un wrapper `hidden sm:contents`, iar pe telefon titlul duce la detalii.
- Sub ecranul nou rămânea fâșia închisă a `<main>`.

**Învățat / capcane:**
- O clasă de afișare (`hidden`) pusă pe o componentă care are deja `inline-flex` nu e sigură: contează ordinea din CSS-ul generat. Folosește un wrapper.
- Testul instabil de adăugare a vinului: salvarea și redirect-ul pot depăși 5 s pe primul request după build. `addWine` așteaptă acum 15 s.

**Rămas / next:** restilizarea Pivniței (listă / grilă, filtre în panou, listă + detaliu alături pe desktop; card de vin #92), cu badge-ul de urgență pe carduri.

---

## 2026-10-08 — Sincronizare cu GitHub (issue-uri și proiectul Vinerys)

**Făcut:**
- #91 DESIGN-003: bifat, comentat cu commit-ul `fa66bfd`, închis, Done în proiect.
- #122 DESIGN-011: bifați tokenii de componentă și componentele de bază; adăugată secțiunea „Rămas”.
- #22 ARCH-001 (design system): închis, acoperit de #122.
- Trecute „In Progress”, cu comentariu despre ce e gata și ce rămâne:
  - #23 ARCH-002 (componente UI);
  - #24 ARCH-003 (`next/font`);
  - #26 ARCH-005 (tokeni);
  - #78 REFACTOR-007 (accesibilitate);
  - #89 DESIGN-001 (inventar date → vizual).
- #25 ARCH-004 (`<style>` inline): comentariu că se face odată cu 2.4.
- ROADMAP: 2.3 ✅. Pașii din 2.4 au acum issue-urile lor (#103, #97, #92, #93, #95, #96, #118, #72–74). Antetul 2.4 amintește regulile pe care le respectă fiecare ecran refăcut (#24, #25, #26, #78).

**Decizii:** issue-urile vechi din M2 (ARCH-00x) rămân deschise până când ultima pagină veche e restilizată; atunci se închid toate odată.

**Rămas / next:** 2.4, ecranul Acasă.

---

## 2026-10-08 — 2.3 / #91 Navigația nouă

**Făcut:**
- `components/nav/`:
  - `AppShell`: decide după cale dacă apare navigația și lasă loc pentru ea (`lg:pl-[264px]` sau spațiu jos pentru meniul plutitor).
  - `AppNav`: pe telefon și tabletă, meniul plutitor (Acasă · Pivniță · ＋ · Sommelier · Profil); pe desktop, bara laterală fixă (logo, „Adaugă o sticlă”, Acasă / Pivniță / Sommelier, Setări și profilul jos).
  - `AddWineSheet`: panoul cu cameră / galerie / manual, construit pe `Sheet`.
  - `useLabelScan`: logica de scanare a etichetei, mutată din `AddWineFAB`.
- Șterse: `components/Navbar.jsx` (bara de sus) și `components/AddWineFAB.jsx`.
- `utils/navigation.js`: destinațiile, starea activă și rutele pe care apare meniul (sursă unică, testată).
- `/sommelier`: pagină „Vine în curând” pe tokeni; adăugată în `PROTECTED_ROUTES`.
- `viewportFit: "cover"`, ca meniul să stea deasupra zonei de jos a iPhone-ului (`env(safe-area-inset-bottom)`).
- Doi tokeni noi, `side-primary` și `side-on-primary` (59 pe temă).
- Teste:
  - `tests/unit/navigation.test.js`;
  - 2 perechi noi de contrast (butonul din bara laterală, elementul activ din meniul plutitor);
  - `tests/e2e/nav.spec.js`: telefon, desktop, auth fără meniu.
  - Rezultat: unit 176/176, e2e 14/14.

**Decizii (D8):**
- Meniul apare după cale (rutele aplicației sunt toate protejate), nu după sesiune: nu „sare” conținutul cât se încarcă sesiunea. Numele și avatarul se completează din `useSession`.
- Navigația urmează tema aleasă, deși paginile vechi rămân închise până la 2.4. În temele deschise (B, C, E) bara laterală diferă vizibil de pagină; e temporar.
- Deconectarea nu mai e în meniu, ci în Setări (unde exista deja). Profilul are deja linkul spre Setări.
- În meniul plutitor, elementul activ e `chip` + `accent`. `nav-active-*` e gândit pentru bara laterală și în E dispare pe fundalul deschis.

**Găsit cu capturile de ecran (și reparat):**
- În E, bara laterală e o placă închisă, dar butonul, logo-ul și avatarul foloseau tokenii paginii: `primary` din E e chiar culoarea plăcii, deci nu se vedeau. Acum bara are `SIDE_SCOPE`, care redefinește `fg`, `muted`, `chip`, `hairline` și `primary`, ca `HERO_SCOPE` din `Card`. Aceeași problemă era și în macheta WE-Acasa.

**Învățat:** fiecare placă cu fundal propriu (hero, bara laterală, plăcile KPI) are nevoie de un scope care redefinește tokenii de bază. Altfel componentele din ea iau culorile paginii.

**Rămas / next:** 2.4, restilizarea ecranelor, începând cu Acasă („Ce bem diseară?”). Odată cu ea, paginile își pierd `padding-top: 6rem`, gândit pentru bara de sus.

---

## 2026-10-08 — 2.2 Componentele de bază pe tokeni + pagina /design

**Făcut:**
- `components/ui/`: componente care folosesc doar tokenii de temă, fără biblioteci noi.
  - `Button`: variantele primary / accent / secondary / ghost, mărimi cu minimum 44 px, iconOnly, loading, link.
  - `Card`: variantele surface / hero / inset. „hero” redefinește tokenii de bază cu `hero-*`.
  - `Chip` (comutabil, `aria-pressed`) și `Badge`.
  - `TextField`: etichetă, indiciu, eroare, `aria-describedby`.
  - `Sheet`: `<dialog>` nativ, cu focusul ținut în panou, Escape, revenirea focusului; urcă de jos pe telefon și apare în dreapta pe desktop.
  - `Tabs`: săgeți, Home/End.
- `/design` (public, noindex): pagina de referință cu toate componentele și comutator între cele 5 teme.
- `tests/e2e/design.spec.js`: tab-uri cu tastatura prin toate temele, chip-uri, câmp cu eroare, panou (Escape, focus, închidere). Rezultat: e2e 11/11, unit 163/163.

**Găsit cu capturile de ecran (și reparat):**
- În E, cardul principal (bordo) avea chip-urile și butonul secundar alb pe alb: suprafața nu era redefinită în scop. Acum `--surface: var(--hero-chip)` e în `HERO_SCOPE`, iar testul de contrast verifică și „chip în cardul principal”.
- În E, câmpurile erau invizibile (inset = bg, fără margine). Acum `inset` e alb în E și există un token nou, `field-border` (57 de tokeni pe temă), pentru conturul câmpurilor în toate temele, verificat ≥ 1.5:1 față de fundal.
- Pe telefon, butonul `fullWidth` din subsolul panoului ieșea din ecran (`shrink-0`). Acum folosește `flex-1 min-w-0`.

**Învățat:** capturile pe toate temele prind ce nu prind testele de contrast pe perechi fixe. La fiecare componentă nouă: captură pe A, B, E (închis, hârtie, plin) și pe telefon.

**Test instabil de urmărit:** `wines.spec.js` („adăugare vin…”) a picat o dată, la prima rulare după un build nou. Repetat de 5×, a trecut de fiecare dată.

**Rămas / next:** #91, navigația nouă (meniu plutitor pe mobil, bară laterală pe desktop), construită din aceste componente.

---

## 2026-10-08 — 2.2 / #122 Fundația temelor în cod

**Făcut:**
- `styles/themes.tokens.json`: sursa unică (5 teme × 56 tokeni; id-uri `a`–`e`, nume, descriere, schemă). `scripts/build-theme-css.mjs` (`npm run themes:build`) generează `app/themes.css`: `:root`/`[data-theme="x"]` și `--blur: none` la `prefers-reduced-transparency`.
- `globals.css`: `@theme inline` leagă tokenii de Tailwind: `bg-surface`, `text-muted`, `bg-primary`, `rounded-card`, `rounded-control`, `rounded-pill`, `font-display`, `font-body`…
- `utils/fonts.js`: 8 familii prin `next/font` (latin + latin-ext). Doar A se preîncarcă.
- `app/layout.js`: `data-theme="a"`, variabilele de font și `THEME_INIT_SCRIPT` în `<head>` (citește cookie-ul `vinerys-theme`, fără clipire).
- Tema pe cont:
  - câmpul `user.theme` (migrarea `20261008121224_user_theme`, doar `ADD COLUMN`);
  - câmpul expus în sesiunea better-auth;
  - acțiunea `updateTheme`, care validează și setează cookie-ul;
  - `ThemeSync`, care aplică tema din cont pe un dispozitiv fără cookie.
- Setări → „🎨 Aspect”: `ThemePicker`, cu previzualizări randate chiar cu tokenii fiecărei teme (radiogroup accesibil).
- Teste:
  - `tests/unit/themes.test.js`: chei identice, CSS sincronizat, validare id, script valid și contrast AA pe 19 perechi × 5 teme (95 OK);
  - `tests/e2e/theme.spec.js`: schimbarea temei, persistența după reîncărcare, alt dispozitiv, cookie invalid.
  - Rezultat: unit 153/153, e2e 10/10, lint și typecheck curate.

**Decizii:**
- Paginile vechi nu se schimbă încă: culorile lor sunt scrise direct în cod. Tema aleasă se vede deocamdată doar în previzualizări și se va aplica pe ecranele refăcute. Asta e spus explicit în Setări.
- `color-scheme` e expus ca `--scheme`, nu aplicat global, ca o temă deschisă să nu facă albe controalele native ale paginilor încă închise.
- Pe un dispozitiv care are deja cookie, câștigă cookie-ul: sesiunea din cache (5 min) poate avea o valoare veche.
- `rounded-card` / `rounded-control` în loc să suprascriem `rounded-lg` / `rounded-sm` din Tailwind.

**Învățat / capcane:**
- Tokenii nu se pot numi `--font-*`: e namespace-ul Tailwind și ar deveni o referință circulară. De aceea `display-font` și `body-font`.
- `next/font` cere opțiuni literale în fiecare apel; o variabilă comună (`subsets`) strică build-ul.
- Prisma 7 nu mai rulează `generate` la `migrate dev`. Local trebuie `npx prisma generate`; CI și Docker îl rulează deja.
- Suita e2e creează mai multe conturi decât limita de înregistrare (5/oră). `AUTH_SIGNUP_LIMIT` o mărește doar pe serverul de e2e; în producție rămâne 5.

**Rămas / next:** componentele de bază pe tokeni (2.2), apoi navigația (#91) și restilizarea ecranelor.

---

## 2026-10-08 — Faza 0 verificată în producție, issue-uri închise

**Făcut:**
- Deploy confirmat: `/crama/health` → version `1e76595`, db ok.
- Verificare în producție cu un cont de test dedicat (`prodcheck.mjs`, rulat de utilizator cu `!`, pentru că permisiunile mele blochează scrierile în producție). Rezultat: 14/16 OK.
  - OK: upload + WebP în MinIO, afișarea pozei, valoarea colecției (2 × 50 € = 100 €, după consum 50 €), „Consumă o sticlă” + `wine_log`, schimbare parolă, ștergere vin + poză din MinIO, ștergere cont.
  - Cele 2 FAIL (link public) erau o cursă în script, nu un bug: comutatorul e blocat cât timp serverul procesează, iar scriptul nu aștepta confirmarea. Am verificat separat că ruta publică răspunde corect (`/crama/crama/<id>`, cu „Această colecție nu există” pentru un id necunoscut). Scriptul e corectat; rularea finală rămâne de confirmat.
- Cele 25 de issue-uri din Faza 0 sunt închise, cu comentariu, și trecute pe Done (proiect: 27 Done, 95 Todo).

**Învățat / capcane:**
- `/crama/crama/<shareId>` e intenționat: ruta publică `app/crama/[shareId]` stă sub basePath `/crama`.
- Închiderea în bloc a issue-urilor și scripturile care scriu în DB/MinIO de producție cer acordul explicit al utilizatorului (permisiuni). Scripturile care ating producția le rulează utilizatorul cu `!`.

**Rămas / next:** 0.4 (logging, Sentry, #123 test de fum în repo); #122 temele în cod.

---

## 2026-10-08 — Taskuri actualizate pe GitHub

**Făcut:**
- **#122** (teme): corpul issue-ului actualizat cu validarea pe desktop, `docs/design/themes.tokens.json` și tokenii de componentă (`hero-*`, `side-*`, `nav-active-*`, `kpi-N-*`). Absoarbe #26.
- Machete și decizii legate prin comentarii de issue-urile existente:
  - #91: navigație (meniu plutitor pe mobil, bară laterală pe desktop, Pivniță master-detail).
  - #95: scanare (moduri Sticlă/Raft/Bon, detectarea vinului existent).
  - #36: Sommelier.
  - #107: Planul săptămânii.
  - #22 și #26: tokenii se fac în #122.
- Nou: **#123 CI-008**, test de fum în producție după deploy (M1, Todo). Pus în ROADMAP la 0.4.

---

## 2026-10-08 — 2.2 Temele pe desktop: test cu variabile CSS

**Făcut:**
- Ecranul desktop Acasă (tema A) a devenit un șablon în care toate culorile, fonturile, colțurile, umbrele și blur-ul sunt `var(--…)`. Din el am generat 4 ecrane (temele B, C, D, E), puse pe canvas în rândul „Desktop: aceeași structură în temele B, C, D, E”.
- Seturile de tokeni (A–E, câte 56) sunt în `docs/design/themes.tokens.json` (mutat apoi în `styles/themes.tokens.json`), cu explicații în `docs/design/README.md`.

**Decizii / învățat:**
- Ideea de teme ca variabile funcționează și pe desktop, fără alt layout. Variabilele globale nu ajung însă: E (Bento) are nevoie de **tokeni de componentă** (`hero-*`, `side-*`, `kpi-N-*`), aplicați prin redefinirea variabilelor pe element (`--fg: var(--hero-fg)`).
- Culorile vinurilor nu țin de temă.
- Un `font-weight` pus după `var(--display-weight)` în același style îl anulează. Greutatea titlurilor trebuie să vină doar din token.

**Rămas / next:**
- Verificarea de producție (`prodcheck.mjs`) se reia după corectura câmpului de poză. Utilizatorul o rulează cu `!`, pentru că permisiunile mele o blochează.
- Închiderea celor 25 de issue-uri din Faza 0, după verificare.
- #122 în cod.

---

## 2026-10-08 — 2.1 Machete desktop (structura D, tema A)

**Făcut:** pe canvas, rândul „Desktop: structura D, tema A” are 3 pagini fluide (1440 px, `expand: fill`), legate între ele prin bara laterală:
- **Acasă:** recomandarea serii cu inel de maturitate, „Ce gătești?”, patru cifre (29 sticle, 14 de băut până în 2027, ~284 €, 9 țări), „De băut curând”, portretul pivniței (29 de bare) și zonele.
- **Pivniță:** tabel cu filtre pe tip, zonă și ordine; fiecare rând are o mini-fereastră de consum cu marcaj „azi”. Vinul selectat (Cannonau) apare alături, cu arome, potriviri și acțiuni.
- **Sommelier:** conversația în centru (sarmale duminică, păstrăv vineri). În dreapta, „Planul săptămânii” (vineri 9 și duminică 11) și „Ce folosește sommelierul”.

**Decizii:** pe desktop, meniul plutitor de jos devine o bară laterală din sticlă. Pivnița e master-detail: lista și detaliul stau alături, fără să navighezi la altă pagină.

**Rămas / next:** închiderea celor 25 de issue-uri din Faza 0, după confirmarea utilizatorului; apoi #122 (temele în cod).

---

## 2026-10-08 — 2.1 Sommelier și Scanare pe structura D, tema A (DESIGN-002 gata)

**Făcut:** pe canvas, un rând nou, „Decis: structura D, tema A”, cu 3 ecrane legate între ele: + deschide Scanarea, iar Sommelier se deschide din meniu.
- **Acasă:** ecranul D cu tokenii temei A: bordo #8e1f36, auriu #e7c46a, Cormorant + Manrope, aura #6b2433. Arată concret „structură D + temă A”.
- **Sommelier:** chat peste pivnița reală. La întrebarea „sarmale duminică” propune Fetească Neagră Ceptura (cea mai bună potrivire) și Byzantium (cea mai urgentă), cu explicație. Răspunsul poartă eticheta „Sugestie AI”, separat vizual de notele personale. Are sugestii rapide și intrare prin text, poză sau voce.
- **Scanare:** vizor cu ramă pe etichetă, moduri Sticlă / Raft / Bon și un panou de sticlă cu rezultatul: consensul agenților (3 din 3), detectarea unui vin deja existent în pivniță, numărul de sticle și locul (interactive), plus butonul „Adaugă”.

**Rămas / next:**
- 25 de issue-uri din Faza 0 sunt încă „In Progress”. Închiderea în masă a fost blocată de permisiuni și aștept confirmarea utilizatorului.
- 2.2 / #122: tokeni și teme în cod.

---

## 2026-10-08 — 2.1 Decizia D1: teme de ales, structura D, implicit A

**Făcut:**
- `ROADMAP.md`: D1 ✅. Secțiunea 2.2 a devenit „Design system și teme”, cu taskuri pentru tokeni, cele 5 teme, fonturi, fallback-ul pentru D, selectorul din Setări și contrast AA. Navigația mobilă vine din D (meniu plutitor).
- GitHub: [#122](https://github.com/marickian-git/Vinerys/issues/122) DESIGN-011 „Sistem de teme (A–E) pe structura D”, în M10 și în proiect (Todo). Comentariu pe #90.

**Decizii:**
- Utilizatorul a ales: **toate direcțiile devin teme**, **structura e D**, **tema implicită e A**.
- Tema se salvează pe utilizator (câmp `theme`) și se aplică pe server prin cookie și atribut pe `<html>`, ca să nu apară un flash la încărcare.

**Rămas / next:**
- #90: Sommelier și Scanare pe structura D, în tema A, apoi #90 se închide.
- 2.2 / #122: tokeni și teme în cod.

---

## 2026-10-08 — DESIGN-002: direcțiile D și E, propunerea de teme

**Făcut:**
- Pe [canvas](https://claude.ai/artifact/CAJw4MLMmbdk24wmFDwWJQ) am adăugat două direcții noi, fiecare cu 3 ecrane (Acasă, Pivniță, Detaliu vin), pe aceleași date reale:
  - **D · Sticlă lichidă:** panouri translucide (`backdrop-filter`), o aură în culoarea vinului recomandat, un inel de maturitate în jurul sticlei, meniu plutitor.
  - **E · Bento:** plăci de mărimi diferite, cifre mari (Bricolage Grotesque), culori pline luate din vinuri. Zonele pivniței sunt plăci dimensionate după numărul de sticle.
- Nota „teme” pe canvas explică propunerea.

**Decizii:**
- Utilizatorului îi plac toate direcțiile și le vrea ca teme de ales. Propunerea mea: **o singură structură, 5 teme ca tokeni** (culori, fonturi, raze, umbre, textură). Fără layout-uri diferite pe temă, altfel fiecare ecran trebuie întreținut de 5 ori. D1 e „propus” până confirmă utilizatorul.

**Învățat / capcane:**
- Editorul canvas-ului rescrie `canvas.json` (adaugă `attachments` și `w` la titluri). Indexul se recitește înainte de fiecare publicare și modificările se îmbină cu ce e acolo.
- Culorile permise pentru notițe nu includ `yellow`: gray, red, orange, green, teal, blue, purple, pink.

**Rămas / next:**
- Utilizatorul confirmă abordarea cu teme și alege structura de bază și tema implicită.
- Apoi 2.2: tokeni pe teme (CSS vars + `data-theme`), selectorul de temă în Setări, Sommelier și Scanare.

---

## 2026-10-08 — Verificare GitHub: migrarea din fotbal-genius, statusuri

**Făcut:**
- Am verificat migrarea issue-urilor Vinerys create inițial în `fotbal-genius` (#45–#130, mutate pe 07.10).
  - Toate au comentariul „Mutat în …”, sunt închise acolo și au ieșit din proiectul FotbalGenius.
  - 6 n-au fost mutate intenționat: 4 descrieri de milestone, devenite M0–M14, și 2 duplicate.
  - Vinerys are 120 de issue-uri, toate în proiectul #5 și cu milestone. În fotbal-genius nu a rămas nimic de-al Vinerys.
- Proiect: #86 DATA-009 → Done (era deja închis), #90 DESIGN-002 → In Progress.
- Push pe `feat/phase-2-design` (branch non-main, fără deploy).

**Rămas / next:** alegerea direcției vizuale (D1). Apoi confirmarea deploy-ului pe Pi, iar cele 25 de issue-uri din Faza 0 trec pe Done și se închid.

---

## 2026-10-07 — Merge Faza 0 + machete de design (DESIGN-002)

**Făcut:**
- **Merge PR #119** în `main` (`1e76595`), după erori interne GitHub (push/merge reîncercate automat, au trecut la a 4-a încercare). Primul run de pe `main` a fost anulat în timpul instalării Chromium (probabil instabilitatea GitHub de atunci). L-am repornit: **verde**, iar imaginea e publicată pe Docker Hub. La ~16:02 Pi-ul rula încă imaginea veche: `/crama/health` fără `db`/`version`, deci Watchtower nu o preluase.
- **Machete:** [canvas privat](https://claude.ai/artifact/CAJw4MLMmbdk24wmFDwWJQ) cu 3 direcții × 3 ecrane, toate pe datele reale din Crama Spiridus:
  - **A · Cramă de noapte:** dark bordo/auriu, Cormorant + Manrope. Sugestia serii cu curba de maturitate, „De băut curând” cu inele de urgență, zone cu sticle colorate, roată de arome.
  - **B · Etichetă editorială:** hârtie, Instrument Serif + Plex Mono. Titlu de „ziar” pentru sugestia serii, calendarul de consum (sticle pe anul de final al ferestrei: 14 până la finalul lui 2027), lista vinurilor ca o carte de vinuri, detaliu ca o etichetă.
  - **C · Modern minimal:** Geist, culoarea vine doar din vinuri. „Portretul pivniței” (29 de bare colorate, înălțimea = timpul rămas), treemap al zonelor (suprafața = sticle), fereastra ca celule pe ani, arome ca bare.
- GitHub: #120 DATA-010 (normalizare), #121 AI-014 (decupare automată sticlă/etichetă), comentarii pe #86 și #90.
- Branch nou de lucru: `feat/phase-2-design` (din `main`).

**Decizii:**
- Machetele **nu folosesc fotografiile reale**: sunt scene din casă (TV, interior, curte). Sticlele sunt desenate, colorate după tip și vârstă.
- Sommelier și Scanare se desenează după ce se alege direcția (D1).

**Învățat / capcane:**
- Pozele de etichetă sunt fotografii întregi, deci paleta extrasă e a fundalului. Ideea „culoare din etichetă” depinde de decupare (AI-014). Același lucru contează și pentru confidențialitatea paginii publice.
- În zsh, un `$3` necitat nu se desparte în mai multe argumente (`--label data` devine un singur flag). Flag-urile se scriu explicit.

**Rămas / next:**
- Utilizatorul alege direcția (sau o combinație) → D1.
- Update pe Pi (Watchtower / manual în CasaOS) → teste după deploy → issue-uri pe „Done”.

 + merge blocat de GitHub

**Făcut:**
- `docs/plan/DATA-REPORT.md`: interogări read-only pe datele reale.
  - Datele sunt bogate datorită scanării AI: fereastră de consum 97%, poză etichetă 97%, arome 86%.
  - Lipsesc: rating (25%), culoare (14%), favorite (11%).
  - 22 din 24 de vinuri din pivniță sunt „la vârf acum”, mediana anilor e 2023.
  - Locațiile sunt zone ale casei (Lada, Frigider, Bucătărie), nu rafturi.
  - Duplicate din diacritice/spații („România”/„Romania”, „Frigider ”).
- Merge-ul PR-ului #119 a pornit cu variabilele setate de utilizator în CasaOS (fără `X-Real-IP`, amânat). GitHub a răspuns însă cu Internal Server Error la push, la merge (GraphQL și REST) și la crearea de issue-uri. githubstatus.com arăta „All Systems Operational”. Reîncercare automată în fundal.

**Decizii (pentru design):**
- Scorul de urgență trebuie să ordoneze *în interiorul* ferestrei (timp rămas până la `drinkUntil`, cantitate), nu doar „în / în afara ferestrei”.
- Harta pivniței pornește de la zone ale casei, nu de la o grilă de rafturi.
- Paleta din etichetă și curba de maturitate sunt viabile ca elemente vizuale principale.
- Rating-urile se colectează activ după degustare.
- Notele AI se separă vizual de notele personale.

**Rămas / next:**
- Merge + deploy + teste după deploy, când GitHub acceptă din nou scrieri.
- Issue-ul DATA-010 (normalizare) pe GitHub, plus comentariul pe DATA-009 (#86).
- DESIGN-002: machete pe datele reale.



**Făcut:** am acordat scope-ul `workflow`, am făcut push pe `fix/phase-0-stabilization` și am deschis PR-ul [#119](https://github.com/marickian-git/Vinerys/pull/119). Primul run CI (37640810282) e verde pe toți pașii: lint, typecheck, unit, migrații pe DB curat, drift, e2e. Build-ul Docker a fost sărit pe PR, cum e corect.

**Învățat / capcane:**
- `gh auth refresh` trebuie finalizat în browser (device code), pe contul `marickian-git`. Pe mașină e logat și `MarianSpiridon`, așa că trebuie verificat cu `gh auth status`.
- Push-ul pe branch-uri non-main declanșează doar job-ul `quality`, nu deploy-ul.

**Rămas:** merge-ul (= deploy) așteaptă variabilele din `.env.production` și headerul `X-Real-IP` pe server.



**Decizie:** utilizatorul nu poate face acum `gh auth refresh -s workflow`, variabilele din `.env.production` și headerul `X-Real-IP` din nginx. Deploy-ul se amână, iar lucrul continuă local, cu commit-uri pe același branch.

**Verificat:** codul nou se degradează controlat dacă lipsesc variabilele MinIO. Proxy-ul media prinde eroarea (404), upload-ul răspunde cu eroare, ștergerile de imagini sunt best-effort, deci paginile nu cad. Fără `X-Real-IP`, better-auth folosește `x-forwarded-for`. Fără SMTP, emailurile nu pleacă, dar nimic nu se strică.



**Făcut:** `.env` local cu `SMTP_HOST/PORT/USER/PASS` (Brevo) și `EMAIL_FROM="Vinerys <marickian21@gmail.com>"`. Autentificarea SMTP merge. Test real prin aplicație: sign-up pe `marickian21+vinerys-test@gmail.com` a trimis emailul de confirmare, iar cererea de resetare pe aceeași adresă emailul de resetare. Contul de test a fost șters.

**Învățat / capcane:**
- Conturile Brevo noi au „Authorised IPs” activ: `525 5.7.1 Unauthorized IP address`. Am dezactivat blocarea, fiindcă serverul de pe `go.ro` are probabil IP dinamic.
- Cheia corectă e cea SMTP (`xsmtpsib-…`), nu cheia API (`xkeysib-…`). Login-ul SMTP e `…@smtp-brevo.com`, nu emailul contului.
- Expeditor `@gmail.com`: nu se poate autentifica (DKIM/DMARC). Brevo poate rescrie „From”, iar emailurile pot ajunge în Spam. Se rezolvă cu domeniu propriu (BIZ-002).
- Aceleași 5 variabile trebuie puse și în `.env.production` pe server.



**Făcut:**
- **Imagini orfane:** am descărcat local cele 23 (`../vinerys-backups/orphan-images-20261007/`), apoi le-am șters. Bucket-ul are 67 de obiecte, toate referite.
- **Email** `1b15cfe`:
  - SMTP generic (`utils/email.js`, nodemailer) + șabloane HTML în română.
  - better-auth: resetare parolă (1h, folosire unică, revocă sesiunile) și verificare email la sign-up.
  - Pagini `/forgot-password` și `/reset-password`, link „Ai uitat parola?”, banner de verificare în Setări.
  - Testat end-to-end; fără SMTP, în dev linkurile apar în consolă.
- **Lint/typecheck/unit** `38e3070`: `eslint.config.mjs`, `tsc --noEmit`, 58 teste Vitest. Testele au găsit un bypass SSRF pe IPv6 (B18), reparat.
- **Fixuri** `88086b7`: zoom permis (B12), cache-urile vechi ale SW șterse (B13), export cu basePath (B16, era stricat în producție), manifest duplicat (B14).
- **DB/Docker** `84f66c3`:
  - Migrație baseline idempotentă pentru `wine_log` (B17). Aplicată pe producție ca no-op, cu backup înainte.
  - `/health` verifică DB-ul și raportează `version`.
  - Containerul rulează `prisma migrate deploy` la pornire. Testat cu imaginea Docker locală pe o bază goală: 9 migrații aplicate, healthy.
- **E2E + CI** `ab2ab9f`:
  - 8 teste Playwright pe Postgres local (`npm run db:dev`); config-ul refuză DB-ul de producție.
  - Workflow: job `quality` (lint → typecheck → unit → migrații pe DB curat → drift → e2e), iar build-ul Docker rulează doar după el, pe `main`.
  - README rescris, `.env.example` complet.
- GitHub: #12, #13, #16–#21, #79–#83 pe „In Progress”, cu comentarii.

**Decizii:**
- **Email: Brevo** (gratuit, 300/zi, fără domeniu propriu; se verifică doar adresa expeditorului). Resend cere domeniu verificat, iar pe `go.ro` nu putem adăuga DNS. Codul e pe SMTP generic, deci la domeniul propriu (BIZ-002) schimbăm doar env-ul.
- Conturile neverificate nu sunt blocate la login (cele existente nu au email confirmat).
- Tag-ul `staging` e amânat: poarta de calitate din CI acoperă deocamdată riscul.

**Învățat / capcane:**
- `git push` pe HTTPS folosește alt cont (MarianSpiridon). Push-ul merge cu `git -c credential.helper= -c credential.helper='!gh auth git-credential' push`, dar fișierele din `.github/workflows` cer scope-ul `workflow` (`gh auth refresh -s workflow`).
- Linkurile din emailuri se construiesc din `NEXT_PUBLIC_APP_URL` (include `/crama`). `url`-ul primit de la better-auth pornește de la baseURL fără basePath.
- În e2e, butonul de consum devine „⏳” cât rulează acțiunea; testul trebuie să aștepte rezultatul (contorul de sticle), nu dispariția butonului.
- `prisma migrate diff --from-config-datasource --to-schema prisma/schema.prisma --script` arată drift-ul unei baze față de schemă; producția era deja identică.
- Next 16 nu mai are `next lint`; folosim `eslint .`.

**Rămas / next:**
- Scope `workflow` → push branch → PR → CI verde → checklist deploy → merge → teste după deploy → issue-urile trec pe „Done”.
- Cont Brevo + variabilele SMTP pe server.
- 0.4 Observabilitate, apoi Faza 1.

---

## 2026-10-07 — 0.2 Securitate (fără email)

**Făcut** (branch `fix/phase-0-stabilization`, toate testate la rulare cu useri de test, care au fost apoi șterși):
- **SEC-001** `6cd3b4e`: `user.shareEnabled` (default false), toggle și regenerare link în Setări (`ShareLinkSection`). Pagina publică cere `shareEnabled`, iar footer-ul folosește `Link` (basePath). Migrație aplicată pe DB: cele 2 colecții existente au devenit private, cu `shareId` păstrat.
- **SEC-002** `957c46e`: `utils/escape.js` (`escapeHtml`, `escapeCsv` cu protecție la formula injection), aplicate în export, plus CSP pe răspunsul HTML. Valoarea totală din export se înmulțește acum cu cantitatea.
- **SEC-003/004/005** `a03c663`:
  - `utils/minio.js` citește config doar din env, `ensureBucket` nu mai face bucket-ul public.
  - Upload: whitelist de foldere, sharp → WebP max 2000px, fără EXIF/GPS, respinge non-imagini.
  - Proxy `/api/media/[...key]`: acces pentru proprietar sau colecție publică activă; thumbnail-uri `?w=`.
  - Imaginile nefolosite se șterg la update/delete vin, la schimbarea avatarului și la ștergerea contului.
  - `scripts/cleanup-orphan-images.mjs` (dry-run) a găsit **23 orfane, 44 MB**, neșterse.
- **SEC-006** `c997aed`: `scripts/migrate-legacy-ai-keys.mjs --apply` a creat agentul „Cheie veche (migrată)” (openai, dezactivat, criptat) și a golit `user.aiApiKey`. Codul legacy a fost eliminat. Cheia Gemini merge acum în header, nu în URL. ai-scan sare agenții care nu se pot decripta.
- **SEC-009** `d8da57e`: rateLimit better-auth (sign-in 5/min/IP, sign-up 5/h etc.) plus `utils/rateLimit.js` pentru ai-scan, upload și parolă.
- Backup-uri înainte de fiecare modificare pe DB: `../vinerys-backups/*-pre-share-optin.dump`, `*-pre-ai-key-migration.dump`.

**Decizii:**
- **Expand/contract** pentru DB-ul partajat cu producția: aplicăm doar migrații compatibile cu codul vechi care încă rulează. Ștergerile de coloane (`aiApiKey`) și închiderea bucket-ului vin după deploy. Vezi „Checklist la următorul deploy” din ROADMAP.
- Imaginile rămân stocate în DB ca URL MinIO (compatibil cu codul vechi), iar afișarea trece prin proxy. Migrarea la chei pure de obiect rămâne pentru 1.3.
- Cheile obiectelor conțin `userId` ca prefix (`folder/<userId>_<ts>_<rand>.webp`): proxy-ul autorizează fără query în DB pentru proprietar.
- Rate limiting în memorie (o singură instanță). La scalare: Redis sau DB.

**Învățat / capcane:**
- `AI_CREDENTIALS_SECRET` local = cel din producție (cheile agenților se decriptează local). Nu se schimbă.
- Scripturile Node standalone nu pot importa `utils/*.js` care importă fără extensie (ESM strict). Scripturile din `scripts/` folosesc direct `minio`, `@prisma/client` și `utils/aiSecrets.js`.
- Codul vechi de upload genera chei `folder/<userId>_<ts>_<nume>`, iar URL-urile salvate au `/` codat ca `%2F`.
- better-auth limitează doar requesturile HTTP; apelurile `auth.api.*` din server actions trebuie limitate separat.

**Rămas / next:**
- SEC-007/008 (reset parolă, verificare email): aștept decizia D4 pentru provider-ul de email.
- Confirmare pentru ștergerea celor 23 imagini orfane.
- 0.3 Calitate și CI (Vitest pe escape, rateLimit, storage, consensus AI; lint; pipeline).

---

## 2026-10-07 — GitHub Project reorganizat + test la rulare 0.1

**Făcut:**
- Backup complet al DB-ului de producție: `../vinerys-backups/vinerys-20261007-145846.dump` (2 useri, 36 vinuri, 28 loguri, 4 agenți).
- GitHub: issue-urile Vinerys erau create în repo-ul `fotbal-genius` (#45–#130). Transferul privat → public nu e permis, așa că le-am recreat în `marickian-git/Vinerys` (#1–#80) cu labels și milestones M0–M9. Titlurile greșite („Milestone N”) au primit titlul corect, iar duplicatele (CELLAR-003/005, ARCH-001) au fost sărite. Originalele sunt închise cu link spre noul issue și scoase din proiect.
- Am adăugat 37 de issues noi (#81–#117) și milestone-urile M10–M14 (design bazat pe date, i18n, „Ce bem diseară?”, business, mobile).
- BUG-001…005 (#1–#5) sunt „In Progress”, cu comentariu despre branch.
- Test la rulare 0.1 cu un user de test pe DB-ul real:
  - consum 2 → 1 → 0 cu status `CONSUMED` și `consumptionDate`; al 3-lea consum e refuzat corect;
  - favorit logat; statisticile exclud vinul `CONSUMED`;
  - parola greșită dă mesaj corect, iar cea corectă se schimbă și login-ul cu parola nouă merge.
  - Userul de test a fost șters; numărătorile din DB sunt identice cu cele de dinainte.

**Decizii:**
- Commit-uri libere, push rar (push pe `main` = deploy automat). Pot lucra pe DB-ul de producție, dar fără pierderi de date: backup înainte de operații riscante, teste doar cu useri de test.
- Issue-urile rămân „In Progress” până ajung pe `main`, apoi trec pe „Done”.

**Învățat / capcane:**
- Backup și interogări fără pg_dump local: `docker run --rm postgres:17-alpine pg_dump -Fc "$DATABASE_URL"` (serverul e PostgreSQL 17.4).
- Test local: `NEXT_PUBLIC_APP_URL=http://localhost:3100/crama BETTER_AUTH_URL=http://localhost:3100 BASE_URL=/crama npx next dev -p 3100`. Sign-up: `POST /crama/api/auth/sign-up/email` cu header `Origin`.
- Server actions din curl: header `Next-Action: <id>`, cu id-ul luat din `.next/dev/server/**/server-reference-manifest.json`. Argumentele merg ca JSON. Pentru FormData: câmpuri `1_<nume>`, iar câmpul rădăcină `0=["$K1"]` trebuie trimis **ultimul** (busboy rezolvă referința la momentul parsării).
- Share URL-ul `…/crama/crama/<id>` e corect: basePath `/crama` + ruta `/crama/[shareId]`. Merită totuși redenumită ruta publică (ex. `/c/<id>`) la restilizare.

**Rămas / next:**
- 0.2 Securitate (SEC-001…009).

---

## 2026-10-07 — 0.1 Bug-uri critice

**Făcut** (branch `fix/phase-0-stabilization`, fără commit):
- `utils/actions.js`:
  - `consumeWine(id, quantity)`: server action nou. Rulează în tranzacție, cu decrement condiționat (`quantity >= amount`) ca să nu ajungem la stoc negativ. Când stocul ajunge la 0, setează `CONSUMED` + `consumptionDate` și scrie `WineLog` `CONSUMED`.
  - `WineLog` se scrie acum la create (`ADDED`), update (`UPDATED` cu diff from/to), delete (`DELETE`, înainte de ștergere) și favorite.
  - `updatePassword` folosește `auth.api.changePassword` cu headers și revocă celelalte sesiuni.
  - `getDashboardStats`: sticlele și valoarea numără doar `IN_CELLAR`, iar valoarea = `estimatedValue × quantity`.
- `components/wines/ConsumeButton.jsx` folosește `consumeWine`, deci nu mai face fetch și nu mai depinde de basePath.
- Am șters `app/api/wines/*` (Clerk mort) și `app/api/logs/route.js` (fișier gol).
- Dashboard: KPI-ul se numește acum „Sticle în pivniță”, cu subtitlul „N vinuri în pivniță”.
- `next build` trece.

**Decizii:**
- Consumul trece prin server action, nu prin API route: auth comun și fără probleme de basePath. Când facem `/api/v1` (Faza 1.1), ambele vor apela același serviciu.
- În tranzacție, log-ul se scrie direct (nu prin helper-ul care înghite erori). O eroare înghițită ar lăsa tranzacția Postgres abortată.
- Log-ul de istoric e best-effort în afara tranzacțiilor: nu blochează acțiunea principală.

**Învățat / capcane:**
- ⚠️ **B15:** `.env` și `.env.local` pointează la DB-ul de producție. Nu am testat la rulare. E nevoie de o DB locală (0.3) înainte de orice test manual sau e2e.
- `better-auth` aruncă `APIError` cu `body.code` (ex. `INVALID_PASSWORD`).
- `WineLog.wineId` are `onDelete: SetNull`, deci log-ul `DELETE` trebuie scris înainte de ștergere și supraviețuiește.

**Rămas / next:**
- Test manual al consumului, parolei și dashboard-ului pe o DB locală.
- 0.2 Securitate. Alternativ: întâi DB locală (B15), ca să putem testa tot ce urmează.
- Sincronizarea GitHub Project: lipsurile și duplicatele sunt listate în `ROADMAP.md` → „Corespondență GitHub Project”.

---

## 2026-10-07 — Cerință: redesign deosebit, bazat pe date

**Făcut:** am adăugat step-ul 2.0 „Inventar date → vizual” în `ROADMAP.md` (Faza 2), cu 12 idei de vizualizare.

**Decizii:**
- Redesign-ul nu e doar o temă nouă. Fiecare vin și fiecare pivniță primește o identitate vizuală generată din datele proprii (culoarea vinului, paleta etichetei, curba de maturitate, roata de arome, harta regiunilor, „portretul pivniței”).
- Machetele se fac cu date reale, nu cu placeholder.

**Învățat / capcane:**
- Unele vizualuri au nevoie de date pe care nu le avem încă sau care sunt incomplete: paleta etichetei (procesare imagini în 1.3), degustări multiple (`Tasting` în 1.2), locații structurate pe rafturi (4.1).
- Trebuie verificat cât de complete sunt datele reale înainte de design, ca să existe fallback-uri elegante pentru câmpurile lipsă.

**Rămas / next:**
- Înainte de 2.1: un raport de completitudine a datelor (ce procent din vinuri are fereastră, arome, imagine, regiune…).

---

## 2026-10-07 — Setup: audit + plan

**Făcut:**
- Am analizat complet proiectul (schema, actions, AI, API, UI, PWA, Docker, CI) → `docs/plan/AUDIT.md`.
- Am creat roadmap-ul în 7 faze → `docs/plan/ROADMAP.md`.
- Am creat `CLAUDE.md` în root, care cere citirea acestor fișiere la începutul fiecărei sesiuni.

**Decizii:**
- Prioritate: restilizare + ușurință în folosire, uz personal („Ce bem diseară?”), apoi explorare business.
- Ordinea: stabilizare → fundație (servicii, model de date, i18n, AI găzduit) → design → feature-uri → business → mobile.
- Multi-limbă de la fundație (RO + EN), ca designul să fie construit direct cu traduceri.
- Mobile la final, dar API-ul `/api/v1` se construiește din Faza 1, ca să nu rescriem logica.
- Business propus: B2C freemium → „Pașaport digital” pentru crame → restaurante (de validat cu interviuri).

**Învățat / capcane:**
- App-ul rulează sub basePath `/crama`. Orice `fetch` sau link absolut trebuie să treacă prin `appPath()` (`utils/appPath.js`). Vezi B1.
- `BASE_URL` se aplică la build-time: o schimbare cere rebuild.
- Deploy-ul pe `main` ajunge automat în producție (Watchtower), deci lucrăm pe branch-uri.
- Token-ul `gh` nu are scope pentru GitHub Projects. Trebuie rulat `gh auth refresh -s read:project,project`.

**Rămas / next:**
- Sincronizare roadmap ↔ GitHub Project (după acordarea scope-ului).
- Start Faza 0.1 (bug-uri critice) pe branch dedicat.
