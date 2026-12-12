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

## 2026-12-12 — Mobil: bara de stare, meniul de jos; service worker: clone() după citire

**Făcut:**
- Sus: cu `viewport-fit=cover` și bara de stare translucidă (aplicația instalată pe iPhone) conținutul intra sub ceas/semnal. `body` primește `padding-top: var(--safe-top)` (= `env(safe-area-inset-top)`), iar `min-h-screen` devine `min-h-app` (100dvh minus bara de stare), ca paginile să nu se mai deruleze cu acel spațiu în plus.
- Jos: meniul plutitor stătea la 16 px + zona de jos a telefonului (~50 px pe iPhone), deci prea sus. Acum stă la `--nav-bottom` = `max(12px, env(safe-area-inset-bottom))`; la fel barele de acțiuni din pagina vinului și din formular, iar spațiul lăsat jos în pagini e calculat din aceeași variabilă. Sheet-ul lasă loc pentru zona de jos.
- `public/sw.js`: `response.clone()` se făcea în `.then` după `caches.open`, când pagina citise deja răspunsul → „Response body is already used” la fiecare navigare. Copia se face acum imediat.

**Învățat:** e2e local cere `E2E_DATABASE_URL=…localhost:5434…`; fără ea config-ul folosește 5433 (alt proiect), `/crama/health` nu răspunde ok și Playwright dă doar „Timed out waiting 240000ms from config.webServer”.

**De verificat după deploy:** pe telefon (aplicația instalată și în browser) — header-ul sub ceas, meniul de jos mai jos. Erorile 502 din consolă vin de la server/proxy (POST pe pagina vinului și /api/media), nu din aplicație: dacă revin după deploy, `docker logs vinerys-app --tail 200` și memoria Pi-ului.

## 2026-12-12 — CI: typecheck-ul pica pe importurile de CSS

**Făcut:** `types/css.d.ts` declară `*.css`. În CI, `tsc --noEmit` rulează înainte de build, deci lipsește `next-env.d.ts` (generat de Next și ignorat de git), care aducea declarațiile pentru CSS; TypeScript 6 verifică și importurile fără nume (`import './globals.css'`) → TS2882 pe `app/layout.tsx` și `components/AISettingsSection.tsx`.

**Învățat:** local typecheck-ul trecea doar pentru că `next-env.d.ts` și `.next/` existau. Ca să reproduci CI-ul: mută temporar `next-env.d.ts` și `.next/` și rulează `npx tsc --noEmit`.

**Next:** push din nou.

## 2026-12-11 — Code review pe cele 108 commit-uri nepush-uite: reparații

Review la nivel `high` pe `origin/main..main` (396 de fișiere, eșantionat). 10 probleme; fiecare a fost verificată în cod înainte de reparație.

**Reparate:**
1. **Importul din bon schimba moneda vinului** (`addReceiptItems`): la o recumpărare cu preț, vinul primea moneda bonului, iar `estimatedValue` rămânea numeric la fel. Valoarea pivniței ieșea greșită (ex. 500 RON citiți ca 500 EUR).
   - Lotul păstrează prețul și moneda de pe bon. Vinul își păstrează moneda, iar prețul de pe fișă se actualizează doar convertit (`restockWinePrice` în `utils/lots.ts`, cu teste unitare); fără curs, rămâne cel vechi.
   - Producția nu e afectată: importul din bon e într-unul din commit-urile nepush-uite.
2. **Coada offline pierdea sau dubla acțiuni:**
   - `flushQueue` ștergea acțiunea la orice răspuns. Acum `outcomeFor(status)` (cu teste) decide:
     - 2xx: trimisă;
     - 400 / 403 / 404 / 409 / 410 / 422: eșec definitiv, raportat;
     - **401 / 408 / 429 / 5xx: rămâne în coadă**, iar trimiterea se oprește.
   - **Un singur tab golește coada** (Web Locks, `ifAvailable`); înainte, PWA-ul și un tab trimiteau aceeași sticlă de două ori.
   - La 401 apare un toast „Conectează-te din nou …”.
   - **Bug găsit pe drum:** `ServiceWorkerRegister` golea coada și când sesiunea expira (fără cont = „alt cont”). Acum paginile private se șterg ca înainte, dar coada doar când se conectează un **alt** cont. Deconectarea din Setări golește în continuare tot.
   - e2e nou `offline-retry.spec`: 503 la revenire → sticla rămâne → la următoarea deschidere e trimisă o singură dată.
3. **Harta putea arăta mai multe sticle decât are vinul:** `placeWine` / `setSlotBottles` limitau doar locașul curent. Acum limita e stocul minus sticlele din celelalte locașuri; dacă toate sunt pe hartă, eroarea e „Toate sticlele acestui vin sunt deja pe hartă” (`allBottlesPlaced`). e2e nou.
4. **Editarea stocului / statusului lăsa harta plină:** doar consumul ajusta locașurile. `trimRackSlots` e comun, chemat și după `updateWineForUser` (formular și API v1); un vin vândut / dăruit iese de pe hartă. e2e: stocul scăzut din formular scade locașul.
5. **Un membru VIEWER suprascria pairing-ul proprietarului** (cache pe limbă, regenerat apoi pe cota proprietarului): `cellarReader` întoarce `canWrite`, iar cache-ul se salvează doar de cine poate edita. Viewer-ul primește în continuare răspunsul.
6. **Cursă la mutarea / punerea în locaș** (doi editori, același locaș): ocupantul se citește în tranzacție, iar conflictul de cheie unică (`P2002`) devine „Harta s-a schimbat între timp” (`mapChanged`), nu o eroare 500. La fel la `placeWine`.
7. **Sesiunea și pivnița citite de două ori pe pagină:** `server/session.ts` (`currentSession`, `currentCellarScope`, React `cache`) e folosit de layout, de acțiuni (`getCurrentUser` / `getCellar`) și de paginile Setări, Liste, Invitație. O singură citire a sesiunii și o singură interogare a pivniței pe cerere.
   - Partea „paginile publice pierd randarea statică” nu se aplică: layout-ul citește oricum limba din cookie.
9. **`progressLabel`** (copia în română a lui `progressMessage`) e scos.
   - Progresul se afișa doar dacă exista eticheta românească, deci o etapă nouă ar fi dispărut în tăcere.
   - `onProgress` primește mesajul, iar apelanții îl traduc.
   - Textele românești sunt verificate în teste ca valori fixe, din traduceri.
10. **Limita de încărcări** avea mesaj fix în română; acum e `errors.tooManyRequests`, ca la scanare.

**#8 (decizie, parțial):** traducerea erorilor de server prin textul românesc (`ROMANIAN_KEYS`) e fragilă, dar trecerea întregului `server/` + `schemas/` la coduri e o refactorizare mare.
- Am măsurat: singurul mesaj cu variabile care ajunge pe ecran era „Mai ai doar N sticle” la consum; acum e cod (`onlyBottlesLeft`, cu plural), tradus de acțiune și de API v1.
- Celelalte mesaje cu variabile merg la AI (tool-urile sommelierului) sau sunt interne, iar motivele rândurilor sărite la import nu se afișează.
- Trecerea completă la coduri rămâne de făcut odată cu aplicația mobilă (care va avea nevoie de coduri în API).

**Verificare:** typecheck strict, lint, unit 480, build + e2e 75/75.

## 2026-12-11 — I18N: erorile care ajungeau pe ecran în română

**Făcut:**
- **Importul CSV:** `mapRow` / `buildPreview` întorc un cod (`missingName`, `unknownType` + `errorValue`), tradus în previzualizare ca `import.errors.*`. Înainte, rândurile greșite apăreau în română și în interfața în engleză.
- **`/api/upload`:** mesajele (niciun fișier, destinație, prea mare, nu e imagine) vin din `errors.*` / `validation.invalidData` în limba utilizatorului, cum făcea deja `/api/ai-scan` pentru cotă. Ajung în toast-ul formularului.
- **`/api/ai-scan`:** „scanarea nu a putut fi finalizată” și „eroare internă” sunt traduse.
- **`scanClient`:** erorile apărute în browser (răspuns care nu e JSON, conexiune întreruptă) au acum un `code` (`BAD_RESPONSE` / `INTERRUPTED`), fără text românesc; `clientErrorKey()` dă cheia, tradusă de apelanți (`scan.badResponse`, `scan.interrupted`).
- Testele sunt la zi: `csvImport` verifică codul și valoarea; `scanProgress` verifică conexiunea întreruptă și răspunsul ilizibil (pagina HTML de la proxy, 502).
- Unit 474, build + e2e 73/73.

**Rămân în română (intenționat):** erorile care nu apar în folosirea normală:
- ID-uri inexistente sau ale altui cont (raft, locaș, listă, membru);
- format de export inventat;
- corp JSON invalid sau cont șters în timpul scanării;
- erorile API-ului v1 pentru aplicația mobilă, care va avea propriile texte.

## 2026-12-11 — I18N: ultimele texte fixe și verificarea variabilelor

**Făcut:**
- Titlul și descrierea implicite ale site-ului (tab-ul browserului, distribuiri, paginile de autentificare) vin din `messages/*.json` (`app.title`, `app.description`), prin `generateMetadata` în `app/layout.tsx`. Înainte erau mereu în română.
- `PrintButton` și `WinePourLoader` nu mai au etichete implicite în română: eticheta e obligatorie și vine tradusă de la apelanți.
- Descrierea din manifestul PWA are acum diacritice.
- `tests/unit/messages.test.js` primește două teste noi:
  - **RO și EN folosesc aceleași variabile ICU** în fiecare text; o variabilă lipsă ar apărea ca „{name}” sau ar arunca la formatare;
  - un mic extractor de argumente ICU, cu test propriu, care înțelege ramurile `plural` / `select` (textul din ramuri nu e argument).
  - Toate cele 11 texte cu plural / select sunt corecte.
- e2e: pe pagina de autentificare în engleză, titlul tab-ului e „Vinerys — Digital wine cellar”.
- ARCH-002 e închis (toast, confirmare, skeleton, stări goale).
- Unit 473, build + e2e 73/73.

**Învățat:** am suprascris din greșeală `tests/unit/messages.test.js`, care exista deja, cu o redirecționare `cat >`. Am readus originalul din git și am adăugat doar testele noi. Înainte de a crea un fișier, verific dacă există.

## 2026-12-11 — ARCH-002: confirmare fără dialog nativ

**Făcut:**
- `components/ui/ConfirmButton`: acțiune ireversibilă confirmată la al doilea tap.
  - Prima apăsare schimbă butonul în întrebare (variantă `secondary`, cu text chiar și când butonul era doar iconiță), a doua execută, iar ieșirea din focus anulează.
  - E același tipar ca „Deschide sticla” și regenerarea linkului de partajare, acum reutilizabil.
- Ultimele două `window.confirm` au fost înlocuite: ștergerea unei degustări (butonul ✕ devine „Ștergi degustarea?”) și ștergerea unei liste („Ștergi lista „…”?”).
  - Dialogul nativ ignora tema, bloca pagina și arăta diferit pe fiecare browser.
- e2e:
  - `tastings.spec` confirmă cu al doilea tap (nu mai acceptă un dialog nativ);
  - `lists.spec` acoperă acum și ștergerea listei: întrebarea apare, ieșirea din focus o anulează, al doilea tap șterge, iar după reîncărcare lista nu mai e.
- README: stack, structura folderelor, scripturile noi, AI (cheile platformei, ordinea agenților, mod JSON) și verificarea de după deploy. `.env.example` acoperă toate variabilele folosite în producție.
- Lint fără avertismente, build + e2e 73/73.

- **Toast-urile** (react-hot-toast) folosesc tokenii temei: suprafața peste fundal (opacă), text, bordură, rază, umbră, font; iconița de succes e pe accent, cea de eroare pe urgent.
  - Până acum erau albe cu text închis, inclusiv pe tema întunecată implicită.
  - Verificat cu capturi pe temele A (întunecată) și B (hârtie).

**Decizii:** confirmarea rămâne în butonul însuși, nu într-un dialog modal, ca în restul aplicației. Un dialog modal ar fi al treilea tipar de confirmare. Skeleton-urile și empty state-urile rămân „la nevoie”: paginile se randează pe server, iar stările goale au deja texte proprii.

## 2026-12-10 — AI: mod JSON nativ la furnizori

**Făcut:**
- `utils/aiProviders.ts` cere răspuns JSON nativ:
  - **Gemini:** `generationConfig.responseMimeType: 'application/json'`;
  - **OpenAI-compatibile** (OpenAI, Groq, Mistral, DeepSeek, OpenRouter, Together, Fireworks, Cerebras, custom): `response_format: { type: 'json_object' }`;
  - **Claude:** nu are mod JSON, rămâne pe prompt.
- Se aplică la toate cererile (scanare, îmbogățire, pairing, „ce gătesc”, bon, vocal, sommelier); toate prompturile cer deja un **obiect** JSON, iar `json_object` cere unul.
- **Siguranță la furnizorii care nu acceptă parametrul:**
  - agenții cu `capabilities.structuredOutput: false` nu-l primesc;
  - un 400 la cererea cu mod JSON se repetă o dată fără el. Modelul e notat ca „fără mod JSON” doar dacă a doua cerere reușește (un 400 din altă cauză, ex. imagine prea mare, rămâne eroare și nu marchează modelul).
- Teste unitare noi (`aiJsonMode.test.js`, `fetch` simulat): parametrul pentru Gemini / OpenAI, nimic la Claude, `structuredOutput: false`, revenirea la 400 cu memorare, 400 din altă cauză.
- Unit 471, build + e2e 73/73.

**Decizii:** mod JSON, nu scheme stricte (`json_schema` / `responseSchema`). Schemele diferă între furnizori și au limitări (câmpuri opționale, uniuni), iar normalizatoarele validează oricum forma. Modul JSON elimină doar răspunsurile cu text în jurul JSON-ului.

**De verificat după deploy:** primele scanări cu agenții reali. În jurnal, `json mode rejected` arată furnizorii care nu acceptă parametrul (merg mai departe fără el).

## 2026-12-10 — 2.4 Ultimele ecrane vechi pe componentele de design

**Făcut:**
- **Adăugarea vocală** (`VoiceAdd`) folosește `Card`, `TextField`, `Select` și `Button`.
  - Butonul de dictare are iconițe `Mic` / `Square`, nu emoji.
  - Previzualizarea e o grilă de 1–3 coloane.
  - Fără stiluri inline (înainte: 13).
- **Importul CSV** (`ImportWizard`) folosește `Card`, `Select` (formatul și maparea coloanelor), `Button`, iar tabelul e pe tokeni.
  - Tipul vinului e tradus în previzualizare (înainte: `RED` / `WHITE`).
  - Eticheta „Format:” devine „Format”.
  - Fără stiluri inline (înainte: 21).
- **Butonul „Scanează eticheta cu AI”** din formularul vinului folosește `Button` cu iconița `Camera`, fără `<style>`, majuscule și emoji.
- `/wines/import` intră în testul de accesibilitate (WCAG A/AA, reflow la 320 px, focus vizibil).
- AUDIT: datoria tehnică marcată la zi (styling, fișiere mari, TS, monedă / limbă, cheile AI ale platformei).
- Verificat cu capturi (desktop + telefon); lint, unit 465, build + e2e 72/72.

- **Încărcarea pozelor** (`ImageUpload`, 409 → 156 de rânduri): fără `<style>` și fără grila decorativă, pe tokeni, cu iconița `ImagePlus`. Eticheta vizibilă e legată de input (`aria-labelledby`).
- **Bug reparat:** butonul „✕” de ștergere a pozei nu avea `type="button"`. În formularul vinului, apăsarea lui trimitea formularul și pleca de pe pagina de editare, în loc să scoată doar poza. Acum e un buton „Elimină” cu nume accesibil și zonă de 44 px.
  - Testul e2e nou `image-upload.spec.js` (vin creat prin API v1 cu imagine → editare → „Elimină”) pică pe vechea componentă și trece pe cea nouă.
- `motion` (folosit doar aici) e scos din dependențe; lock-ul e regenerat cu npm 10, iar `npm ci` trece cu npm 10 și 11.
- Build + e2e 73/73.

**Next:** `<style>` rămâne doar în paginile de tipărit (etichete, raport, export) și în animația `WinePourLoader`.

## 2026-12-10 — 1.2 Verificarea datelor; lock-ul npm reparat pentru deploy

**Făcut:**
- **Bug de deploy prins înainte de push:**
  - `package-lock.json` era generat cu npm 11 (local), iar CI-ul și imaginea Docker folosesc Node 20 / npm 10.
  - `npm ci` pica cu „Missing: @swc/helpers@0.5.24”: peer-ul opțional al lui `@swc/core`, adus de `next-intl`, e tratat altfel de npm 10.
  - Lock-ul e regenerat cu `npx npm@10 install --package-lock-only`. `npm ci --dry-run` trece cu npm 10 și 11, iar `docker build` trece local.
- **`scripts/verify-data.mjs`** (`npm run db:verify`):
  - verificare doar prin citire (tranzacție `READ ONLY`, apoi rollback);
  - **erori:** stocul față de suma loturilor, stoc sau loturi negative, legături între conturi (loturi, degustări, hartă), locașuri în afara raftului sau cu 0 sticle, proprietar ca membru în propria pivniță;
  - **atenționări:** mai multe sticle pe hartă decât în stoc, vin „în pivniță” fără sticle, pivniță activă fără apartenență;
  - ieșire 1 la erori, 2 dacă nu poate rula;
  - e copiat în imagine: `docker exec vinerys-app node scripts/verify-data.mjs`. Checklist-ul de deploy îl folosește în locul interogării SQL manuale.
  - Testat: pe baza e2e locală (4.550 de vinuri) încheie cu „Fără erori”. Un vin stricat intenționat a fost raportat ca eroare, apoi readus.
- **„Achiziții pe 12 luni”** din Statistici numără loturile de cumpărare (D14), nu vinurile după `purchaseDate`, deci recumpărările apar și ele. Testul e2e de recumpărare verifică graficul.
- ROADMAP: 4.3 (planificator + curba de maturitate) marcat terminat; ambele erau gata.
- Typecheck, lint, unit 465, build + e2e 72/72.

**Învățat:** lock-ul trebuie generat cu npm-ul din CI (Node 20), nu cu cel local (Node 24 / npm 11). Altfel `npm ci` pică doar în CI și în Docker.

**Next:** după deploy, `docker exec vinerys-app node scripts/verify-data.mjs`.

## 2026-12-10 — 1.1 Logica de statistici și AI mutată în `server/`

**Făcut:**
- `server/stats.ts` primește `userId` (proprietarul pivniței, D15) și conține:
  - `cellarOverviewFor`, `homeWinesFor`, `advancedStatsFor` (cu `priceStatsIn`), `wrappedFor`, `followUpsFor`, `badgesFor`, `consumptionPlanFor`;
  - selecțiile `STATS_WINE_SELECT` / `WRAPPED_WINE_SELECT`.
- `server/aiAgents.ts` conține:
  - `agentsFor`, `saveAgent`, `discoverModels`, `checkModelConfiguration`, `testAgent`, `deleteAgent`, `usageSummaryFor`;
  - **`agentChoiceFor`**, logica de alegere a agenților (proprii în ordinea priorității, altfel cheile platformei în limita cotei).
- `agentChoiceFor` era scrisă de două ori: în `resolveAgents` (acțiunile text) și în `api/ai-scan`. Acum e una singură.
  - Cererile text folosesc și ele ordinea priorității (înainte: ordinea din DB).
  - Cheile care nu se pot decripta se notează în jurnal.
- În `utils/actions.ts` (1.585 → 1.244 de rânduri), acțiunile de mai sus sunt wrapper-e subțiri: aleg pivnița / utilizatorul, validează cu Zod, traduc erorile și fac `revalidatePath`.
- Importurile rămase fără folosință sunt curățate, inclusiv `AI_PROVIDERS` / `AgentConfig` din `api/ai-scan`.
- Typecheck (strict), lint, unit 465, build + e2e 72/72.

**Decizii:** `server/aiAgents` întoarce `errorKey` pentru mesajele noastre (traduse în acțiuni, cu `messages/*.json` → `errors`) și `error` pentru textul furnizorului sau al verificării URL-ului (SSRF). Mesajele văzute de utilizator rămân aceleași.

**Next:** acțiunile AI rămase (pairing, „ce gătesc”, bon, vocal, sommelier) au deja logica în `utils/` (pure) și `server/sommelier*`. Mai pot fi subțiate mutând orchestrarea (rate limit + agenți + usage) într-un helper comun.

## 2026-12-10 — 1.1 TypeScript: `strict: true` pe tot proiectul

**Făcut:**
- Ultimele 410 erori strict din UI sunt rezolvate.
- `tsconfig.json` are `strict: true`; `tsconfig.strict.json` (pasul intermediar) e șters, iar `npm run typecheck` e iar doar `tsc --noEmit`.
- **Componentele mari:**
  - `AISettingsSection` / `AgentCard` / `AgentFormModal` folosesc `components/settings/ai/types.ts` (`AIAgentView`, `AIProviderView` din `getAIAgents` / `getAIProviderCatalog`). `getAIAgents` întoarce `capabilities` tipat.
  - `CellarMap`: locașul deschis e citit o dată (`openCell`), iar celula hărții are `here`, ca tipul să fie restrâns.
  - `ListsManager` are tipul din `getLists`; `getLists` nu mai are cast `any`, pentru că include-ul Prisma tipează deja `items`.
  - `ReceiptScan`: `ReceiptRow` / `ReceiptState`.
  - `ScanConfirmSheet`: `LabelScan` din `useLabelScan`, plus contextul din `prepareScanAdd`.
  - `WineForm` / `VoiceAdd` / `ImportWizard`: stări explicite.
  - `TastingJournal`: `TastingView` din `getTastings`.
  - `BadgeGrid`: `EvaluatedBadge`.
  - `AppNav`: `NavItem`, `LucideIcon`.
  - `WinePairing`: `Pairing`.
- `saveList(input, listId: string | null = null)`: înainte, valoarea implicită `null` făcea parametrul de tip `null`.
- Unit 465, build + e2e 72/72.

**Decizii:** testele rămân JS (Vitest / Playwright, fără verificare de tipuri); conversia lor nu aduce siguranță în aplicație.

**Învățat:**
- În modul strict, uniunile cu `error: string` nu se restrâng la `if (result.error)`, pentru că `''` e falsy. Funcționează cu literale (`'NO_AGENTS' | 'QUOTA_EXCEEDED'`) sau cu `ok: true | false`.
- Restrângerea pe căi de proprietăți (`slot.cell.slot`) se pierde în callback-uri: le citim o dată într-o constantă.
- `{ error?: string }` e un „weak type”: un `{ success: boolean }` nu i se poate atribui. Ajută o semnătură index.

**Next:** deploy-ul tuturor commit-urilor pe `main` (checklist-ul din ROADMAP, cu migrațiile); apoi pașii rămași din plan.

## 2026-12-10 — 1.1 TypeScript: componentele și paginile spre modul strict (în lucru)

**Făcut:**
- Erorile strict din UI au scăzut de la 854 la 410.
  - **Componentele de bază:** `TextField` / `Select` declară `onChange` / `onFocus` (a rezolvat ~45 de callback-uri `(e) =>` de la apelanți). `useRef` are tip peste tot (`useRef(null)` devenea `never`).
  - **Paginile:** `params` / `searchParams` sunt tipate după directoarele dinamice (`Promise<{ id: string }>`, Next 16).
  - **Props din date de server:** se iau din funcțiile care le produc (`ReturnType<typeof buildHome>`, `Awaited<ReturnType<typeof getSharedCellarSettings>>`, `tasteProfileFor`, `getWineHistory`, `getAIUsageSummary` …), cu `import type`, deci nimic din server nu ajunge în bundle-ul clientului.
  - `CellarList` exportă `CellarRow` / `CellarAxis`; `present()` din `/wines` le întoarce explicit.
  - `switchCellar` / `setActiveCellar` acceptă `null` (înapoi în pivnița proprie), cum făcea deja codul.
  - `getWineCountries` întoarce `string[]` (flatMap în loc de `filter(Boolean)`).
- **Mici corecturi găsite de strict:**
  - `/lists` redirecționează spre autentificare când sesiunea lipsește (înainte: `session.user` pe null).
  - Copierea linkului de partajare nu mai pornește fără link.
  - Zonele goale nu mai apar ca opțiune goală în filtrul de zone.
- Unit 465, build + e2e 72/72.

**Next:** componentele mari (AISettingsSection, CellarMap, ListsManager, ReceiptScan, ScanConfirmSheet, AgentFormModal, VoiceAdd, WineForm, BadgeGrid, ImportWizard, TastingJournal, AppNav, WinePairing), apoi `strict` în `tsconfig.json`.

## 2026-12-10 — 1.1 TypeScript: tot `utils/` și `server/` în modul strict

**Făcut:**
- `tsconfig.strict.json` acoperă acum toate cele 74 de module din `utils/` și `server/`, inclusiv `actions` (înainte: 52).
- `maturity` / `urgency`: garda `isYear` (`value is number`) înlocuiește `Number.isInteger`, care nu restrânge tipul.
- `wrapped`: consumurile din an sunt filtrate cu type guard, iar `tally` e generic.
- `voiceParse`: `pick` generic.
- `aiProviders`: `withRetry` cere mereu funcția de normalizare.
- `server/`:
  - parametrii sunt tipați după nume (id-uri `string`, intrări `Record<string, any>`);
  - `createList` / `updateList` folosesc tipul schemei Zod;
  - `sommelier` are tipuri pentru mesaje, pași și răspuns;
  - `sommelierTools` are schemele de argumente extrase și un `SommelierTool` pentru căutarea după nume;
  - `cellars.acceptInvite` verifică explicit invitația lipsă;
  - `fx` are tip pentru cache;
  - `convert` acceptă moneda lipsă (null), cu același rezultat (`null`).
- `types/qrcode.d.ts` și `types/web-push.d.ts` sunt declarații minime, doar cu ce folosim, ca să nu adăugăm pachete `@types`.
- **Bug găsit de strict:** notificarea de weekend arunca `TypeError` pentru conturile fără limbă salvată. `user.locale` e null, iar `toLocaleLowerCase(null)` aruncă. `weekendNotification` folosește acum româna când limba lipsește; testul unitar acoperă cazul.
- Typecheck (ambele configurații), lint, unit 465, build + e2e 72/72 (2 minute, cu mașina liberă).

**Decizii:** fără pachete `@types` noi: declarațiile locale minime sunt suficiente și nu cer rețea sau lock nou.

**Next:** componentele și paginile (80 de fișiere, mai ales `implicit any` pe props și callback-uri); la final `strict` în `tsconfig.json` și ștergerea `tsconfig.strict.json`.

## 2026-12-10 — 1.1 TypeScript: modul strict pornit treptat

**Făcut**
- `tsconfig.strict.json`: extinde `tsconfig.json` cu `strict: true` pentru o listă de fișiere.
  - Fișierele din listă **și tot ce importă** trec de strict, deci lista trebuie să fie închisă la importuri.
  - `npm run typecheck` rulează ambele verificări (`tsc --noEmit && tsc -p tsconfig.strict.json`), deci și CI-ul din `deploy.yml`.
- 52 de module din `utils/` și `server/media` sunt strict-curate.
  - Am reparat ~45 de erori `strictNullChecks` în `cellar`, `home`, `planner`, `stats`, `valuation`, `digest`, `currency`, `tasteProfile`, `wineColor`, `foodToWine`, `csvImport`, `navigation`, `locale`, `aiPricing`.
  - Unde o verificare anterioară garantează deja valoarea (`Number.isInteger`, `??=`), am folosit aserțiuni comentate; în rest, gărzi de tip (`isLocale` e acum `value is string`, filtrele din `valuation`/`digest` sunt type guards).
  - `foldKey` din `normalize.js` are tip JSDoc.
  - `aiProviderRegistry` nu mai declară de două ori `authType`.
- Unit 465, build + e2e 72/72.

**Decizii**
- Strict treptat, pe listă de fișiere, nu pornit global: global ar fi ~1.000 de erori (484 doar din `strictNullChecks`), cele mai multe în `utils/actions.ts` (135) și în componentele mari.
- `noImplicitAny` vine odată cu restul flag-urilor `strict`, nu separat.

**Învățat**
- `tsc -p` cu `files` raportează și erorile din fișierele importate. De aceea setul strict se alege după închiderea de importuri; am calculat-o cu un script mic (importuri `@/` și relative), nu fișier cu fișier.

- `utils/actions.ts` nu mai are erori strict proprii (135 → 0). Intră în `tsconfig.strict.json` când și modulele pe care le importă din `server/` sunt curate.
  - Parametrii acțiunilor sunt tipați: identificatorii sunt `string`, `formData` e `FormData`, iar intrările de la client sunt `Record<string, any>`.
  - `resolveAgents` e o uniune discriminată (`error: 'NO_AGENTS' | 'QUOTA_EXCEEDED'`), deci `if (choice.error) return` garantează `agents`.
  - `rateLimit` întoarce `{ ok: true } | { ok: false; retryAfter: number }`.
  - `catch (error: any)` pentru erorile furnizorilor AI (au `providerStatus`, `usage`).
  - Importul CSV construiește loturile și evaluările cu `flatMap` în loc de `filter` după spread.
  - `addWineLot`, `placeWine` (rând/coloană/sticle pot veni ca text) și `normalizeWineData` (JSDoc) au tipuri explicite.
- Verificare: typecheck, lint, unit 465.
  - e2e: în timpul sesiunii mașina a avut load 17–27 de la alte procese; o rulare completă a durat 19–28 de minute în loc de 2. La fiecare rulare au picat alte 5 teste, prin expirarea timpului.
  - Fiecare test picat a trecut la rularea separată (harta, limba, listele de câte 3 ori).
  - Un build a picat o dată la descărcarea fontului Google (rețea).

**Învățat:** cu mașina încărcată, build-ul Playwright depășește 240 s. Merge build separat (`next build` cu variabilele din `playwright.config`), apoi `E2E_SKIP_BUILD=1`.

**Next:** `aiProviders`, `maturity`, `urgency`, `wrapped`, `voiceParse`, `qr`, apoi `server/` (wines, cellars, lists, cellarMap, sommelier*, push), ca `actions` să intre în setul strict; la final `strict` în `tsconfig.json`.

## 2026-12-10 — 1.1 TypeScript: primele module pure

**Făcut:**
- `utils/cellars`, `utils/lots`, `utils/cellarMap`, `utils/history`, `utils/receipt`: `.js` → `.ts`, cu tipuri explicite pentru datele cu care lucrează:
  - `CellarRole`, `CellarScope`, `CellarMembership`;
  - `Lot`, `WinePurchase`, `LotChange`;
  - `GridCell`, `SlotPosition`;
  - `WineLogEntry`, `LogMessage`;
  - `Receipt`, `ReceiptItem`, `WineType`.
- Importurile fără extensie nu s-au schimbat. `allowJs` rămâne, iar `strict` e încă oprit la nivel de proiect, deci apelanții JS nu sunt afectați.
- Răspunsul AI din `normalizeReceipt` rămâne `any` (JSON nevalidat), cu comentariu.
- Typecheck, lint, unit 465, build + e2e 72/72.

- Al doilea lot: `utils/currency` (`Currency`, `Rates`, `isCurrency` ca type guard), `utils/valuation` (`PortfolioWine`, `portfolio` generic), `utils/wineColor` (`WineColorKey`, `ColoredWine`). Build + e2e 72/72, unit 465.

**Capcană:** scripturile din `scripts/*.mjs` rulează în Node fără compilare și importă `utils/normalize.js` și `utils/aiSecrets.js` cu extensie. Acestea rămân JS până trec și scripturile pe TS (de ex. cu `tsx`).

- Al treilea lot: `utils/planner` (`DrinkWindow`, `PlannerWine`, `PlanEntry`), `utils/urgency` (`Urgency`, `UrgencyPhase`, `byUrgency` generic), `utils/foodToWine` (`CellarWine`, `FoodPick`, `rankPicks` generic), `utils/digest`, `utils/weekendPlan` (`WeekendWine`, `WeekendItem`). Unit 465, build + e2e 72/72.

- Al patrulea lot: `utils/escape`, `share`, `mediaUrl`, `reorder` (`ReorderWine`), `followUp` (generic, cu diferențe de date prin `getTime()`). Am șters `utils/helpers.js`, care era gol și neimportat. Unit 465, build + e2e 72/72.

- Al cincilea lot: `utils/maturity` (`MaturityCurve`, `MaturityPhase`), `stats` (generice pe vin), `badges` (`Badge`, `EvaluatedBadge`), `navigation` (`NavItem`), `searchQuery` (`SearchQuery`), `pairing` (`PairingWine`, `Pairing`), `wrapped`. Unit 465, build + e2e 72/72 (de două ori).

**Observat o dată, nereprodus:** în log-ul serverului e2e a apărut `TypeError: controller[kState].transformAlgorithm is not a function` (de două ori, într-o singură rulare). Vine din Next/Node, dintr-un stream de răspuns întrerupt de client (de ex. o navigare anulată). Nu a picat niciun test, iar a doua rulare a fost curată. De urmărit dacă apare în producție (logurile containerului).

- Al șaselea lot: `utils/cellar` (`WineTypeInfo`, `TimeLeft`), `home` (`HomeWine`), `tasteProfile` (`TasteWine`, `TasteProfile`, `FeatureScore`), `voiceParse` și `scanResult`. Ultimele două lucrează pe JSON nevalidat (răspunsuri AI, corpul scanării), deci intrările lor sunt `any`, iar obiectele construite pas cu pas sunt `Record<string, any>`. Funcțiile `year` / `amount` din `scanResult` întorc `undefined` (nu `null`) când lipsește valoarea, ca înainte. Unit 465, build + e2e 72/72.

- Al șaptelea lot (infrastructură): `utils/rateLimit` (`RateLimitRule`, rezultat discriminat `ok`), `errors` (`ErrorCode`, `AppError` cu câmpuri declarate, `isAppError` ca type guard), `sse` (`SendEvent`), `aiPricing` (`Price`), `platformAI` (`QuotaKind`, `chooseAgents` generic, cu rezultat discriminat). Unit 465, build + e2e 72/72.

- Al optulea lot: `utils/aiUrlSecurity`, `aiProviderRegistry` (`ProviderDefinition`), `scanCache`, `qr`, `translator`, `locale`. `translatorFor` întoarce un `Translate` simplu (cheie text → text): traducătorul tipat din next-intl nu acceptă chei compuse dinamic (`${key}One`). Unit 465, build + e2e 72/72.

- Al nouălea lot: `utils/logger` (`Logger`, `LogContext`), `email`, `minio`, `storage`, `errorReporting` (`ReportContext`), `scanClient` (`ProgressMessage`; evenimentele SSE sunt `any`), `fonts`. Unit 465, build + e2e 72/72.

- Al zecelea lot: `utils/auth-client`, `imageResize`, `offline` (`OfflineAction`, `withStore` generic pe `IDBRequest`, `consumeOrQueue` generic), `themes` (`ThemeInfo`), `aiUsage` (`UsageEntry`). Unit 465, build + e2e 72/72 (cu testul offline).

**Rămân în JS (deliberat):** `normalize` și `aiSecrets`, importate de scripturile Node (`scripts/*.mjs`). Containerul are Node 20 (fără type stripping), iar scripturile rulează local. `appPath.js` doar re-exportă `appPath.mjs`, folosit și de `next.config.mjs`.

- Al unsprezecelea lot: `utils/csvImport` (`CsvSource`; rândurile mapate sunt `Record<string, any>`, text liber din CSV) și `emailTemplates` (`EmailCopy`, `EmailLayoutOptions`). Unit 465, build + e2e 72/72.

- Al doisprezecelea lot: `utils/aiProviders`. La marginea furnizorilor (JSON eterogen, agenți din DB sau din env) tipul e `Json` / `AgentConfig` (`any` cu nume). Erorile cu câmpuri în plus sunt `ProviderError` (`status`, `providerStatus`, `providerErrors`, `usage`). `generateWithAgents` și `analyzeWineLabelEnsemble` au semnături explicite. Unit 465, build + e2e 72/72.

- Al treisprezecelea lot: `utils/actions.ts` (acțiunile de server). Redenumirea a dat 88 de erori; am reparat cauzele:
  - `serverError(key, values?)`;
  - `rateLimit` și `chooseAgents` întorc un singur tip, cu câmpuri opționale: fără `strict`, uniunile discriminate nu se îngustează la `!limited.ok`;
  - `resolveAgents` are tipul de rezultat explicit;
  - `$queryRaw<…>` tipat;
  - parametrii cu `= {}` au tipuri explicite;
  - câteva cast-uri documentate spre serviciile din `server/` (încă JS).
- Unit 465, build + e2e 72/72.

- Al paisprezecelea lot: tot `server/` (15 module) e în TS.
  - Tipuri pe bazele de date: `Prisma.WineListItemOrderByWithRelationInput`, `CellarRack`, `$queryRaw<…>`.
  - Tipuri noi: `WineFilters` (filtrele din URL / API, toate text), `RackResult`, `Send` (push).
  - `syncWineLots` primește clientul Prisma sau o tranzacție.
  - `buildWeekendPlan` are opțiunile tipate explicit (valoarea implicită `() => 0.5` dădea tipul literal `0.5`).
  - Cast-urile din `actions.ts` pentru serviciile JS au dispărut.
  - `where`-ul din `listWines` rămâne `Record<string, any>`, construit filtru cu filtru.
- Unit 465, build + e2e 72/72.

- Al cincisprezecelea lot: `components/ui` → `.tsx`, cu tipuri de props pentru fiecare componentă (`ButtonProps`, `CardProps` cu `as: ElementType`, `SelectProps`, `TextFieldProps`, `SheetProps`, `PageProps`, `TabsProps` …) și `cx` tipat. Atributele HTML transmise mai departe (`...props`) sunt o semnătură de index. În TSX, props-urile fără valoare implicită erau obligatorii (ex. `href` / `icon` la `Button`). Unit 465, build + e2e 72/72.

- Al șaisprezecelea lot: componentele din `auth`, `cellar`, `home`, `lists`, `profile`, `shared`, `stats`, `wine` → `.tsx`.
  - Rezultatele acțiunilor au tipuri cu câmpuri opționale (`consumeWineForUser`, `addToList`, `consumeOrQueue` → `Partial<R> & { queued?: true }`), ca `result.error` / `result.remaining` să se poată citi fără îngustare.
  - Tranzițiile (`startTransition`) nu mai întorc valoarea lui `toast.*`.
  - `CellarMap` are props tipate (`MapRack`, `MapSlot`, `MapWine`).
- Unit 465, build + e2e 72/72.

- Al șaptesprezecelea lot: `components/nav` și `components/settings` → `.tsx` (`useLabelScan` e `.tsx`, are JSX).
  - `types/global.d.ts` declară `window.__vinerysInstall` (evenimentul de instalare) și `navigator.standalone` (iOS).
  - Tranzițiile nu mai întorc `toast.*`.
  - `createCellarInvite` are rezultat explicit, iar rolul invitației e `CellarRole`.
- Unit 465, build + e2e 72/72.

- Al optsprezecelea lot: `components/wines` și componentele din rădăcină → `.tsx`; în `components/` nu mai e niciun fișier JS.
  - Rezultatele acțiunilor lărgite de `.catch(() => ({ error }))` sunt adnotate la locul folosirii (`{ error?: string; [field: string]: any }`).
  - Parametrii apelați fără argument sunt opționali (`ask`, `send`, `parse`).
  - `useState` are tipul formei complete (agentul AI, push, erorile degustării).
  - Stilurile inline din `VoiceAdd` sunt `CSSProperties`.
  - `SpeechRecognition` e în `types/global.d.ts`.
  - Câmpurile adiționale better-auth (`locale`, `theme`) sunt citite cu un cast documentat.
- Unit 465, build + e2e 72/72.

- Al nouăsprezecelea lot: tot `app/` (61 de fișiere) → `.ts` / `.tsx`, după cum conțin JSX. `app/api/export/route.ts` are doar HTML în șiruri de text, deci e `.ts`.
  - Componentele ajutătoare locale (`Section`, `AuthCard`, `BarList`) au props tipate, cu cele opționale marcate.
  - Valorile implicite de dinaintea `try` (Statistici, Profil) au forma rezultatelor reale (`Awaited<ReturnType<…>>`).
  - Stilurile inline sunt `CSSProperties`.
  - `reduce` pe obiecte are tipul acumulatorului.
- **Bug găsit de typecheck:** în Statistici, un vin trecut de vârf cu fereastra doar în „potențial de maturare” (fără `drinkUntil`) apărea ca „trecut din undefined”. `overdueWines` întoarce acum `pastYear` (anul închiderii ferestrei), testat unitar.
- În tot codul aplicației au rămas JS doar `utils/normalize.js`, `utils/aiSecrets.js` (importate de scripturile Node) și `utils/appPath.js` (re-export).
- Unit 465, build + e2e 72/72.

**Next:** testele (`tests/**/*.js`), apoi `strict` (pornit treptat: `strictNullChecks` întâi).

---

## 2026-12-09 — 4.1 Harta: locașuri cu mai multe sticle

**Făcut:**
- `rack_slot.bottles` (implicit 1), migrația `20261209223202_rack_slot_bottles`, doar adăugare.
- `trimSlots(slots, remaining)` (pur, testat): sticlele de pe hartă nu pot depăși sticlele vinului. După un consum, surplusul iese din locașurile puse cel mai recent, iar un locaș ajuns la 0 se golește. Aplicat în tranzacția consumului (înlocuiește golirea doar la ultima sticlă).
- `placeWine` primește `bottles` (1…câte are vinul); `setSlotBottles` / `setRackSlotBottles` le modifică; mutarea păstrează numărul.
- UI: „Sticle în locaș” la plasare (dacă vinul are mai multe) și în panoul locașului; un cerc cu numărul pe celulă și „(3 sticle)” în eticheta accesibilă.
- e2e: 3 sticle într-un locaș, apoi 2 deschise, iar locașul arată 2. Unit 465, e2e 72/72.

---

## 2026-12-09 — 4.7 Facturi PDF

**Făcut:**
- Pe pagina „Bon sau mai multe sticle”, al doilea buton, „Alege o factură PDF” (fără `capture`, ca pe telefon să se deschidă fișierele). PDF-ul se trimite ca atare (base64), maximum 3 MB, verificat în browser și pe server (`RECEIPT_PDF_MAX`).
- `generateWithAgents`: pentru PDF rămân doar agenții Gemini și Claude (`PDF_PROVIDERS`), cu timeout de minimum 45 s. Fără ei → `PDF_UNSUPPORTED`, cu un mesaj care sugerează poza facturii. Claude primește PDF-ul ca `document`, iar Gemini ca `inline_data`.
- `next.config.mjs`: `experimental.serverActions.bodySizeLimit: '5mb'` (implicit era 1 MB). Se aplică tuturor acțiunilor, care cer oricum autentificare. În producție, reverse proxy-ul trebuie să permită aceeași dimensiune (checklist).
- Teste: unit, filtrarea agenților pentru PDF (fără apel în rețea); e2e, încărcarea unui PDF până la verificarea agentului. Unit 464, e2e 71/71.

---

## 2026-12-09 — 6.1 Degustări offline

**Făcut:**
- `queueTasting` (`utils/offline.js`): o degustare notată fără rețea intră în coadă fără poze (ele cer încărcare). `flushQueue` trimite fiecare tip la ruta lui din API-ul v1 (`/consume` sau `/tastings`).
- `TastingForm`: offline, pune degustarea în coadă și anunță asta. Lista nu se mai reîmprospătează după o degustare din coadă: `router.refresh()` offline face o reîncărcare completă, care pierdea mesajul.
- Bara offline amintește și de degustări.
- e2e `offline.spec`: sticlă + degustare offline → „2 acțiuni în așteptare” → la revenire „2 acțiuni … trimise”, sticlele scad, iar degustarea apare în jurnal. Unit 463, e2e 71/71.

---

## 2026-12-09 — 4.1 Harta: mutarea sticlelor

**Făcut:**
- `moveSlot` (`server/cellarMap.js`): mută locașul pe alt loc, în același raft sau în altul. Dacă ținta e ocupată, cele două vinuri își schimbă locurile. Ordinea din tranzacție respectă unicitatea (raft, rând, coloană): eliberează ținta, mută, apoi pune ocupantul în locul vechi. Zona vinurilor urmează raftul, iar ambele mutări intră în istoric (`MOVED`).
- Acțiunea `moveRackSlot` (scriitor).
- UI: pe telefon, „Mută” în panoul locașului, apoi o bară „Atinge locașul nou…” (cu Anulează), iar locașul mutat rămâne evidențiat; pe desktop, drag & drop (HTML5) peste orice locaș.
- e2e: schimb de locuri prin „Mută” și drag & drop pe un locaș liber. Unit 463, e2e 71/71.

---

## 2026-12-09 — 6.1 PWA: Share Target și instalarea aplicației

**Făcut:**
- **Share Target:**
  - manifestul are `share_target` (POST multipart, câmpul `image`, `/share-target`);
  - `sw.js` primește poza, o pune în cache-ul `vinerys-share` și redirecționează spre `/share`;
  - pagina `/share` (protejată) o preia o singură dată (o șterge din cache), o arată și oferă „Scanează eticheta” (`useLabelScan().scanFile`) sau „Bon sau mai multe sticle” (`ReceiptScan` cu `initialFile`);
  - ruta de rezervă `app/share-target/route.js` (fără SW) duce la `/share?missing=1`;
  - `clear-private` șterge și cache-ul de partajare.
- **Instalarea:** `ServiceWorkerRegister` păstrează `beforeinstallprompt`. În Setări, secțiunea „Aplicația pe telefon” (`InstallApp`) arată unul din patru texte: instalată, buton de instalare, instrucțiuni pentru iPhone (Safari → Partajează → Adaugă pe ecranul principal) sau instrucțiuni generale.
- **Fix navigație:** `/wines/map` și `/wines/receipt` erau tratate ca pagina unui vin, deci pe telefon ascundeau meniul plutitor fără să aibă bara proprie. Le-am adăugat în `WINE_SUBPAGES`, iar `/share` în rutele aplicației. Testat unitar.
- Teste: e2e `share-target.spec` (POST multipart prin SW → `/share` → bon fără agent → poza nu rămâne în cache; ruta fără SW → 303 spre `/share?missing=1`). Unit 463, e2e 70/70.

**Rămas / next:** degustările offline (acum doar deschiderea sticlelor intră în coadă).

---

## 2026-12-09 — 6.1 PWA offline (D16)

**Făcut:**
- `public/sw.js` e acum singurul service worker și face și push, și offline:
  - `/api` nu se cachează niciodată;
  - `/_next/static` și iconițele se iau din cache;
  - paginile aplicației: întâi rețeaua (se păstrează doar răspunsuri reale, nu redirecturi spre autentificare); fără rețea, ultima versiune văzută, apoi `/offline`;
  - mesaje de la client: `cache-static` / `cache-page` (ce s-a încărcat înainte ca SW-ul să controleze pagina) și `clear-private`.
  - `push-sw.js` e șters. Abonamentele push trec pe `sw.js`: același scope, aceeași înregistrare.
- `ServiceWorkerRegister` înregistrează `sw.js` doar în producție. Paginile păstrate și coada se șterg când se schimbă contul sau nu mai e niciun cont (comparat cu `localStorage`), iar `SettingsClient` le șterge și la deconectare.
- `utils/offline.js`: coadă în IndexedDB.
  - `consumeOrQueue`: online, acțiunea de server; offline, coada.
  - `flushQueue` trimite coada prin `POST /api/v1/wines/:id/consume`. O eroare de rețea oprește trimiterea; un răspuns al serverului, chiar și o eroare, scoate acțiunea din coadă.
  - Folosită de `OpenBottle`, `CellarList`, `Recommendation`, `QuickConsume` (QR).
- `OfflineStatus` (în `AppShell`): „Ești offline · N acțiuni în așteptare”; la revenire trimite coada, anunță câte s-au trimis și reîmprospătează pagina. RO + EN.
- e2e `offline.spec`: pagina vinului din cache, sticla deschisă offline intră în coadă, la revenire se trimite și sticlele scad. Unit 463, e2e 68/68.

**Decizii:** D16. Regula veche („nu cachăm pagini private”) se relaxează pentru paginile aplicației, cu ștergere la deconectare și la schimbarea contului. `/api` rămâne exclus.

**Rămas / next:** Share Target (poze trimise din galerie direct în aplicație), un îndemn de instalare, mai multe acțiuni offline (degustări).

---

## 2026-12-09 — 1.2 Istoricul vinului, cu autorul acțiunilor

**Făcut:**
- `wine_log.actorId` (relație cu utilizatorul, `SetNull` la ștergerea contului) și `MOVED` în `LogAction`. Migrația `20261209213748_wine_log_actor` e aditivă. Înregistrările vechi au autorul gol, adică proprietarul: atunci nu exista pivnița comună, deci nu e nevoie de backfill.
- Autorul ajunge explicit în toate scrierile:
  - serviciile `createWineForUser` / `updateWineForUser` / `deleteWineForUser` / `toggleFavoriteForUser` / `consumeWineForUser` / `createTastingForUser` / `placeWine` primesc `{ actorId }` (implicit proprietarul);
  - acțiunile și API-ul v1 trimit `user.actorId`;
  - jurnalele scrise direct (import, recumpărare, bon) îl au și ele.
- Harta: plasarea unei sticle scrie `MOVED` (raft, locaș).
- `utils/history.js` (pur, testat):
  - `describeLog` → mesaj traductibil: adăugare, recumpărare cu proveniență, import, favorit, modificări (fără câmpurile tehnice), consum, degustare, mutare, vânzare / cadou / ștergere / scanare;
  - `showActors`: numele apare doar dacă în istoric sunt mai mulți oameni sau altcineva decât cine se uită.
- UI: secțiunea „Istoric” pe pagina vinului (ultimele 8, apoi „Arată tot istoricul”), cu „Tu ·” / „Ion ·” în pivnița comună. RO + EN, cu numele câmpurilor la „Modificat: …”.
- Pe drum: intrarea „Adăugat la favorite” coincidea cu toast-ul și strica testele vechi. A devenit „Marcat ca favorit”.
- Teste: unit `history.test.js` (4); e2e `history.spec`: solo fără nume, iar membrul editor care deschide o sticlă apare cu numele lui la proprietar. Unit 463, e2e 67/67, `migrate diff` gol.

**Rămas / next:** statisticile (Wrapped, plan) citesc încă din `Wine`. Istoricul ca singură sursă de adevăr pentru statistici ar cere migrarea lor; acum nu e necesar.

---

## 2026-12-09 — 4.1 Harta pivniței

**Făcut:**
- Model `CellarRack` (`cellar_rack`: nume unic pe proprietar, rânduri, coloane, ordine) și `RackSlot` (`rack_slot`: rând, coloană, vin; unic pe locaș). Migrația `20261209213026_cellar_map` e pur aditivă. Rafturile sunt ale proprietarului pivniței, ca vinurile, deci merg și în pivnița comună.
- `utils/cellarMap.js` (pur, testat): `slotLabel` (A1, B3, AA5), `validateRack` (1…30 × 1…30), `rackGrid`, `canResize` (nu tai locașuri ocupate), `matchesQuery` („Unde e sticla X?”, fără diacritice), `locationSummary`.
- `server/cellarMap.js`:
  - CRUD pe rafturi; redenumirea mută și `Wine.cellarLocation`, ca filtrele pe zone să rămână corecte;
  - `placeWine`: înlocuiește ce era în locaș, iar zona vinului devine numele raftului;
  - `clearSlot`, `slotsForWine`.
  - La ultima sticlă consumată, locașurile vinului se eliberează (în tranzacția consumului).
- Acțiuni: `getCellarMap` (cititor), creare / editare / ștergere raft, `placeWineInSlot`, `clearRackSlot` (scriitor), `getWineSlots`. Erorile sunt în `errors.*`.
- UI:
  - pagina `/wines/map`: rafturile ca grile de locașuri rotunde, colorate cu culoarea vinului; căutarea evidențiază locașurile și spune „Găsită în: Raft A · B2”; panou pe locaș (pune un vin / deschide fișa / scoate) și panou pe raft (nume, dimensiuni, ștergere cu confirmare);
  - butonul hărții în bara Pivniței;
  - pe pagina vinului, „Zonă” devine „Raft A · B2” cu link spre `/wines/map?wine=…` (locașurile evidențiate);
  - cine are doar vizualizare vede harta fără acțiuni.
- Exportul GDPR include rafturile cu locașurile.
- Teste: unit `cellarMap.test.js` (6); e2e `cellar-map.spec` (raft, locaș, căutare, pagina vinului, eliberarea la ultima sticlă). Unit 459, e2e 66/66, `migrate diff` gol.

**Rămas / next:** mutarea prin drag & drop între locașuri (acum: scoți și pui din nou); un locaș cu mai multe sticle (bin) și numărul lor.

---

## 2026-12-09 — 4.7 Scanare bon / raft

**Făcut:**
- `utils/receipt.js` (pur, testat):
  - `receiptPrompt(language)`: doar vinurile, prețul pe sticlă, magazinul, data, moneda; bon sau raft;
  - `normalizeReceipt`: validează numele, anul (1900–anul curent), tipul, cantitatea (1–120), prețul, data `YYYY-MM-DD` și moneda; maximum 40 de vinuri; `NO_WINES` dacă nu e niciunul;
  - `matchCellarWine`: nume fără diacritice conținut într-o parte sau alta și același an, dacă există.
- Acțiuni:
  - `scanReceipt`: rol de scriere în pivnița activă; agenții AI, cota și limita sunt ale celui logat; fiecare vin e potrivit cu pivnița.
  - `addReceiptItems`: vinul existent primește un lot nou (preț, dată, magazin ca `source`, moneda bonului sau moneda preferată) și revine în pivniță; vinul nou se creează prin `createWineForUser`, iar lotul lui primește magazinul.
- UI: opțiunea „Bon sau mai multe sticle” în panoul „Adaugă o sticlă” și pagina `/wines/receipt`. Lista e editabilă (bifă, nume, an, tip, sticle, preț), cu magazinul, data și moneda deasupra și „Există în pivniță: … → lot nou” pe fiecare vin. RO + EN.
- Cele trei mesaje de eroare rămase în română la poza de mâncare au trecut în `errors.*`.
- Teste: unit `receipt.test.js` (4). e2e `receipt.spec`: din panou la pagină; fără agent AI → mesajul tradus. Furnizorii AI sunt apelați de pe server și nu se pot simula din Playwright; nu am adăugat o excepție la protecția URL-urilor. Unit 453, e2e 65/65.

**Rămas / next:** factura PDF (text, fără poză); citirea bonului se testează manual, cu un agent real (checklist).

---

## 2026-12-09 — Pivnița comună în API-ul v1 + confirmarea limbii fără cursă

**Făcut:**
- `apiRoute` (`server/api.js`) primește pivnița activă:
  - `user.id` = proprietarul pivniței, `user.actorId` / `me` = cine e logat;
  - cu `{ write: true }`, scrierile (POST / PATCH / DELETE pe vinuri, degustări, consum) sunt refuzate cu 403 pentru „Doar vizualizare”;
  - `/api/v1/me` întoarce și `cellar` (`shared`, `role`, `ownerName`).
- e2e `shared-cellar.spec`: membrul VIEWER vede prin API vinul proprietarului, iar `/me` arată pivnița comună; `POST /api/v1/wines` → 403.
- `updateLocale` întoarce confirmarea deja în limba nouă (`getTranslations({ locale })`), iar `LanguagePicker` o arată imediat. Înainte, confirmarea aștepta o re-randare: dacă refresh-ul remonta componenta, toast-ul se pierdea (testul i18n pica uneori).
- Testele i18n verifică explicit că autentificarea pe al doilea dispozitiv a reușit (cu `--repeat-each`, limita de login pe IP dădea eșecuri neclare).
- Unit 449, e2e 64/64 de două ori la rând, lint și typecheck curate.

---

## 2026-12-09 — Lucrul direct pe `main` local

**Făcut:** `feat/shared-cellar` adus pe `main` (fast-forward până la `6cca618`, 56 de commit-uri peste `origin/main`). La cererea utilizatorului, de acum lucrez direct pe `main` local, fără branch-uri separate. Push-ul (= deploy) îl face tot utilizatorul. Checklist-ul de deploy are și testul pentru pivnița comună.

---

## 2026-12-09 — 1.2 / 4.9 Pivnița comună (D15) — branch `feat/shared-cellar`

**Făcut:**
- Model: `Cellar` (un proprietar, `ownerId` unic, tip HOME / VENUE / WINERY), `CellarMember` (rol OWNER / EDITOR / VIEWER), `CellarInvite` (token, rol, expiră în 7 zile, o singură folosire), `user.activeCellarId`. Migrația `20261209210216_shared_cellar` e pur aditivă: rândul `Cellar` se creează la prima invitație, deci conturile existente nu cer migrare de date.
- `utils/cellars.js` (pur, testat): `resolveCellarScope` (pivnița activă dacă ești încă membru, altfel a ta), `canEdit` / `canManage`, `inviteStatus`.
- `server/cellars.js`: `cellarScopeFor`, `createInvite`, `inviteInfo`, `acceptInvite` (folosire condiționată, ca două acceptări simultane să nu treacă amândouă), `membersOf`, `removeMember`, `leaveCellar`, `setActiveCellar`.
- Acțiunile din `utils/actions.js`, împărțite în trei:
  - 23 citesc pivnița (`cellarReader`);
  - 12 scriu în ea (`cellarWriter`, refuzat pentru VIEWER);
  - restul rămân personale.
  - La Sommelier, pairing și „Ce gătesc azi?”, vinurile vin din pivniță, iar agenții AI, cotele și limitele de cereri sunt ale celui logat (`actorId`).
  - Exportul CSV/PDF urmează pivnița activă.
- UI:
  - secțiunea „Pivnița comună” din Setări: comutarea, membrii, invitația cu rol, ieșirea din pivniță;
  - pagina publică `/invite/[token]` (fără cont → autentificare cu întoarcere);
  - bara „Lucrezi în pivnița X” în aplicație;
  - pentru VIEWER sunt ascunse butoanele de scriere (adăugare, deschidere sticlă, editare, ștergere, favorit, degustări, cumpărături), prin `CellarProvider` / `useCellar` din layout-ul rădăcină.
- Autentificarea respectă `?callbackUrl=` prin `safeCallbackPath`: doar căi relative, fără basePath, fără redirect deschis. Testat.
- Teste: unit `cellars.test.js`; e2e `shared-cellar.spec`: invitație VIEWER, acceptare, bara, vinul proprietarului vizibil fără „Adaugă o sticlă”, link de unică folosință, revenirea în pivnița proprie, scoaterea membrului. Unit 449, e2e 64/64, `migrate diff` gol.

**Decizii:** D15 (tabelul de decizii). Istoricul (`wine_log`) unei acțiuni făcute de un membru e scris pe proprietar, fără autor. Autorul se poate adăuga mai târziu în `details`.

**Rămas / next:** API-ul v1 lucrează încă doar în pivnița proprie; autorul acțiunilor membrilor în istoric; notificări pentru membri (digestul e pe pivnița proprie).

---

## 2026-12-09 — Tot pe `main` (local)

**Făcut:** fast-forward al `main` local până la `223e13b` (i18n + loturile de cumpărare). `main` e cu 54 de commit-uri peste `origin/main` (`e3aed55`), iar toate branch-urile locale sunt incluse. Checklist-ul de deploy e actualizat: migrațiile `user_locale` și `wine_lots`, interogarea de verificare a loturilor și testele de după deploy.

**Next:** push-ul îl face utilizatorul (`git push origin main` = deploy), apoi checklist-ul.

---

## 2026-12-09 — 1.2 Loturi: costul pe loturi și exportul GDPR — branch `feat/wine-lots`

**Făcut:**
- `averageLotPrice(lots, convert)` (`utils/lots.js`): prețul mediu al sticlelor rămase, ponderat pe loturi, convertit în moneda utilizatorului. Loturile terminate sau fără preț nu intră în calcul.
- Valoarea pivniței și raportul pentru asigurare (`server/valuation.js`) folosesc acest preț ca cost. Dacă niciun lot n-are preț, rămâne prețul de pe fișă. Cursul BCE se cere și când doar un lot e în altă monedă.
- Exportul GDPR (`/api/account/export`) include `wineLots`.
- Unit 443, e2e 63/63.

- API v1: `GET /api/v1/wines/{id}` întoarce și `lots` (aditiv). Schema `WineLot` e în OpenAPI. e2e verifică lotul după consum și după editarea zonei.

**Rămas / next:** statisticile de preț (medie, minim, maxim) rămân pe prețul de pe fișă.

---

## 2026-12-09 — 1.2 Loturi de cumpărare (#30, D14) — branch `feat/wine-lots`

**Făcut:**
- Decizia D14 (aleasă de utilizator): loturi de cumpărare, nu sticle individuale.
- Model `WineLot` (`wine_lot`): `quantity` (rămase), `initialQuantity` (cumpărate), `purchaseDate`, `purchasePrice` (pe sticlă), `currency`, `source` (de unde), `cellarLocation`. Cascade la ștergerea vinului și a contului.
- Migrația `20261209204148_wine_lots`: creează tabelul și face backfill, câte un lot pe vin (`id = 'lot_' || wineId`). Sar peste vinurile fără sticle, preț sau dată. Pe baza e2e: 1.876 de vinuri → 1.748 de loturi, 0 vinuri la care suma loturilor diferă de `quantity`. `migrate diff` față de schemă e gol.
- `utils/lots.js` (pur, testat): `reconcileLots(lots, wine)` aduce loturile la `Wine.quantity`:
  - sticlele în plus intră în cel mai nou lot sau într-un lot nou;
  - cele în minus ies din cele mai vechi (FIFO);
  - un lot unic urmează prețul, data și zona editate pe fișă.
- `server/lots.js`: `syncWineLots` e apelat la creare, editare și consum (în tranzacție). Importul CSV creează loturile direct. `restockWine` creează un lot nou, cu proveniență (`source`).
- UI: secțiunea „Cumpărături” pe pagina vinului (loturile, cel mai nou primul, plus „Am mai cumpărat”) și câmpul „De unde” în „Cumpără din nou”. RO + EN.
- Teste: `tests/unit/lots.test.js` (7); e2e `lots.spec` (lot nou cu proveniență, iar sticla deschisă iese din lotul cel mai vechi). Unit 442, e2e 63/63.

**Decizii:** `Wine.quantity`, `purchasePrice`, `purchaseDate` și `cellarLocation` rămân pe fișă, ca rezumat (ultima cumpărătură), ca să nu schimbăm ecranele, API-ul v1 și exportul. Loturile sunt sursa pentru istoric.

**Rămas / next:** costul și ROI-ul pe loturi (Valoare, raportul de asigurare, statistici: prețul mediu ponderat); loturile în exportul GDPR și în API-ul v1; zona per lot în Pivniță.

---

## 2026-12-08 — `feat/i18n` adus pe `main` (local)

**Făcut:** fast-forward al `main` local până la `d4ba071` (i18n complet). `main` local e cu 50 de commit-uri peste `origin/main` (`e3aed55`, neschimbat). Checklist-ul de deploy din ROADMAP e actualizat cu testele pentru limbă.

**Next:** push-ul îl face utilizatorul (`git push origin main` = deploy). Apoi checklist-ul de după deploy. Pasul următor din plan: 1.2, modelul de date (#30), care așteaptă decizia utilizatorului.

---

## 2026-12-08 — 1.4 i18n: validările în limba utilizatorului — branch `feat/i18n`

**Făcut:**
- `validation.*`: textele românești din `schemas/*.js` (21 de mesaje) cu traducerea lor. Schemele rămân neschimbate, fiindcă API-ul v1 (mobil) le folosește tot în română.
- În `utils/actions.js`, `localized(message)` găsește textul românesc în `messages/ro.json` (`validation`, `errors`) și întoarce varianta din limba cererii. Un mesaj necunoscut rămâne neschimbat.
  - Se aplică la `firstIssueMessage` (profil, parolă, nume pivniță, agenți, liste, rezervări, Sommelier) și la erorile pe câmpuri (formularul vinului, degustări, profil).
- e2e: o listă fără nume, în engleză → „Give the list a name”. 62/62.

**Decizii:** traducerea se face la ieșirea din acțiuni, nu în scheme, ca API-ul public să rămână stabil. Erorile aruncate din `server/` (`notFound`) ajung la ecranul de eroare, deja tradus, nu ca text în formular; nu le traduc separat.

**Stare 1.4:** interfața, AI-ul, notificările și erorile sunt în RO + EN. Rămâne în română doar API-ul v1 (mobil).

---

## 2026-12-08 — 1.4 i18n: notificările push în limba contului — branch `feat/i18n`

**Făcut:**
- `utils/translator.js`: `translatorFor(locale, namespace)`, construit pe `createTranslator` din next-intl peste `messages/*.json`. Servește codului care rulează în afara unei cereri (joburi programate, funcții pure).
- `buildDigest(wines, now, locale)` (rezumatul lunar) și `weekendNotification(plan, now, locale)` folosesc mesajele `push.*`. `sendMonthlyDigests` și `sendWeekendPlans` citesc `user.locale`.
- Româna a rămas identică (testele existente trec neschimbate); teste noi pentru engleză. e2e 62/62.

**De știut:** nu există emailuri programate, doar push. Emailurile tranzacționale (confirmare, resetare) urmau deja `user.locale`.

---

## 2026-12-08 — 1.4 i18n: erorile din acțiuni în limba utilizatorului — branch `feat/i18n`

**Făcut:**
- Namespace `errors.*`: toate cele 36 de mesaje `{ error: '…' }` din `utils/actions.js`, plus mesajele de limită de cereri și de cotă AI. Helper `serverError(key, values)` (`getTranslations('errors')` în limba cererii).
- `resolveAgents` și `/api/ai-scan` traduc mesajele de cotă (`quotaExceeded` / `noAgents`) și de limită (`tooManyRequests`, cu plural ICU). `tooManyRequestsMessage` / `quotaMessage` din utils rămân doar pentru API-ul v1 (mobil).
- Rezervarea unui cadou: clientul nu mai caută textul „deja rezervat” în mesaj, ci primește `code: 'ALREADY_RESERVED'`.
- e2e 62/62.

**Rămas / next:**
- mesajele de validare din `schemas/*.js` (zod, ~35), folosite și de API-ul v1;
- erorile aruncate din `server/*.js` (`notFound('…')`);
- emailurile programate (digest, Wrapped) în limba contului.

---

## 2026-12-08 — 1.4 i18n: AI-ul răspunde în limba utilizatorului — branch `feat/i18n`

**Făcut:**
- Prompturile știau deja limba (`language`), dar niciun apel nu o transmitea. Acum `aiLanguage()` din `utils/actions.js` (cookie → Accept-Language) ajunge la Sommelier, la pairing-ul de pe pagina vinului, la „Ce gătesc azi?” și la recunoașterea felului de mâncare din poză.
- Scanarea: `ENRICHMENT_PROMPT` cere notele, asocierile, servirea și potențialul de maturare în limba utilizatorului. Limba vine din headerele cererii `/api/ai-scan`.
- Cache-uri pe limbă, iar româna păstrează cheile vechi, deci intrările existente rămân valide și nu costă apeluri AI noi:
  - `pairingKey(wine, language)` → `<hash>` pentru română, `<hash>:en` pentru engleză;
  - cache-ul scanării → `imageHash` sau `imageHash:en`.
- Potrivirea fără AI („Se potrivește cu …” / „Pairs with …”) primește limba. Am adăugat și cuvinte de legătură englezești ignorate la potrivire.
- Teste unitare: cheia de pairing pe limbă și motivul potrivirii în engleză. e2e 62/62.

**Decizii:** pe pagina vinului, pairing-ul păstrează un singur răspuns în cache. Dacă schimbi limba, se regenerează o dată. Aromele rămân în forma canonică românească (normalizarea le unifică).

---

## 2026-12-08 — 1.4 i18n: limba browserului și limba contului la înregistrare — branch `feat/i18n`

**Făcut:**
- `i18n/request.js`: limba = cookie → `Accept-Language` → română (detecția era pregătită și testată, acum e pornită, pentru că toate ecranele sunt traduse).
- `utils/auth.ts`: `databaseHooks.user.create.before` salvează `user.locale` din cererea de înregistrare (`localeFromRequestHeaders` din `utils/locale.js`: cookie-ul dispozitivului, apoi limba browserului). Emailul de confirmare pleacă astfel în limba în care s-a creat contul.
- Teste: unitar pentru `localeFromRequestHeaders`; e2e: browser `en-US` fără cookie → pagina în engleză, iar contul creat de acolo apare în engleză și pe un dispozitiv `ro-RO` (prin `LocaleSync`). Playwright rulează cu `locale: 'ro-RO'`, deci celelalte teste rămân în română.
- ROADMAP 1.4 actualizat.

**Învățat / capcane:** `page.request` din Playwright nu trimite singur `Accept-Language`, spre deosebire de `fetch`-ul din browser. Testul îl dă explicit (`signUpViaApi(page, { headers })`).

**Atenție la deploy:** utilizatorii existenți au `locale = null` și nu au cookie de limbă. Dacă browserul lor e în engleză, vor vedea aplicația în engleză până aleg limba din Setări. Conturile noi primesc limba automat.

**Rămas / next:** AI în limba utilizatorului (Sommelier, scanare, pairing), erorile de pe server, emailurile programate în limba contului.

---

## 2026-12-08 — 1.4 i18n: pagini publice, legale și ecrane de stare în RO + EN — branch `feat/i18n`

**Făcut:**
- `publicCollection.*` (`/crama/[shareId]`), `publicList.*` (`/l/[shareId]`). Vizitatorul vede pagina în limba lui (cookie; după activarea Accept-Language, și limba browserului).
- `status.*`: `error.jsx`, `not-found.jsx`, `loading.jsx`, `/offline`.
- Paginile legale au câte o versiune completă pe limbă, în același fișier (`CONTENT.ro` / `CONTENT.en`), nu mesaje ICU. Varianta în engleză păstrează aceleași câmpuri de completat ([OPERATOR], [EMAIL] …) și e tot o schiță de revizuit juridic. `LegalPage` primește data ca `YYYY-MM-DD` și o formatează în limba curentă (în engleză „October 11, 2026”).
- e2e: paginile legale, colecția indisponibilă, offline și 404 în engleză, fără cont. 61/61.

**Rămas / next:** toate ecranele sunt traduse. Urmează:
- limba contului la înregistrare (emailul de confirmare să plece în limba aleasă);
- detecția Accept-Language (pornită acum, când ecranele sunt traduse);
- AI în limba utilizatorului;
- erorile întoarse de server (`result.error`);
- emailurile programate (digest, Wrapped) în limba contului;
- `/design` rămâne în română: e o pagină internă.

---

## 2026-12-08 — 1.4 i18n: autentificare, formularul vinului, adăugare rapidă și import în RO + EN — branch `feat/i18n`

**Făcut:**
- `auth.*`: cadrul `AuthCard`, autentificare, înregistrare, parolă uitată, resetare. Textele cu linkuri folosesc `t.rich`.
- `wineForm.*`: `WineForm` (secțiuni, câmpuri, culori, statusuri, raportul AI), `AromaField` (sugestiile în limba utilizatorului, prin `t.raw('list')`; serverul le normalizează, iar `utils/normalize.js` știe și sinonimele englezești), `RatingField`, `ScanLabelButton` (refolosește `scan.progress.*` pentru etapele live), `ImageUpload`. Paginile Adaugă și Editează vin.
- `voiceAdd.*`: adăugarea rapidă; recunoașterea vocală folosește `ro-RO` sau `en-GB` după limbă. `import.*`: asistentul de import CSV.
- e2e: test separat pentru autentificarea în engleză (fără cont, limba din cookie). Testul i18n parcurge și formularul, adăugarea rapidă și importul (timeout 120 s, fiindcă trece prin toate ecranele).
- Helper-ul `addWine` din e2e caută câmpurile în română sau engleză.
- **Liste, fix definitiv:** `ListsManager` aplică local rezultatul acțiunilor (listă nouă, publică/privată, vin adăugat, bifat, scos, listă ștearsă). Când sosesc date noi de la server, ele înlocuiesc starea locală. `saveList` întoarce și `shareUrl`, iar `addToList` întoarce elementul cu `reserved`. Repetat 8/8; suita completă 61/61.

**Decizii:** erorile venite de la better-auth (`error.message`) rămân cum le trimite biblioteca, în engleză.

**Rămas / next:** paginile publice (colecție `/crama/[shareId]`, listă `/l/[shareId]`), paginile legale, ecranele de status (`error`, `not-found`, `offline`, `loading`), landing-ul `/`. Apoi: limba contului la înregistrare (ca emailul de confirmare să plece în limba aleasă), detecția Accept-Language, AI în limba utilizatorului, erorile de pe server.

---

## 2026-12-08 — 1.4 i18n: Liste, Degustări, Wrapped și QR în RO + EN — branch `feat/i18n`

**Făcut:**
- Mesaje `lists.*` (inclusiv `lists.gift` pentru rezervarea cadourilor pe pagina publică), `tastings.*`, `wrapped.*`, `bottle.*` (pagina deschisă de QR și `QuickConsume`), `qrLabels.*`.
- Wrapped: lunile vin din `Intl`, în limba curentă. Textul de distribuit se compune din mesaje (`wrappedShareText` rămâne în `utils/wrapped.js`, acoperit de teste).
- Degustări: ratingul mediu se formatează după limbă (în română „4,0”, nu „4.0”). Testul e actualizat.
- **Fix flakiness Liste:** `ListsManager` nu mai apelează `router.refresh()` după acțiuni. Acțiunile fac deja `revalidatePath('/lists')`, iar refresh-ul intra în cursă cu revalidarea și lăsa lista veche pe ecran. Testul pica și pe codul de dinainte, în 5 din 5 rulări repetate. Acum: 5/5 trec.
- e2e: Liste, Degustări, Wrapped și pagina sticlei în engleză. 60/60.

**Învățat / capcane:** după o acțiune de server care face `revalidatePath`, nu mai chema `router.refresh()`: UI-ul se actualizează din răspunsul acțiunii, iar refresh-ul poate aduce date vechi.

**Rămas / next:** autentificare, formularul vinului, import, adăugarea vocală, paginile publice (colecție, listă), paginile legale, ecranele de status.

---

## 2026-12-08 — 1.4 i18n: Statistici, Plan de consum și Valoare în RO + EN — branch `feat/i18n`

**Făcut:**
- Mesaje `stats.*`, `planner.*`, `value.*`, `valueReport.*`. Tipurile și statusurile vin din `wineType` / `wineTypePlural` / `wineStatus`, existente deja.
- `monthlySeries` întoarce și `date`, iar pagina formatează lunile graficului în limba curentă. `label` (ro-RO) rămâne pentru compatibilitate.
- Raportul pentru asigurare (`/value/report`): coloane, antet, dată și disclaimer în limba utilizatorului.
- e2e: Statistici, Plan de consum, Valoare și raportul în engleză. 60/60.

**Rămas / next:** Liste, Degustări, Wrapped, QR, autentificare, formularul vinului, import, paginile publice și legale.

---

## 2026-12-08 — 1.4 i18n: agenții AI din Setări în RO + EN — branch `feat/i18n`

**Făcut:**
- `aiAgents.*` (status, facturare, „testat acum…”, toast-uri, card, formular, confirmarea ștergerii).
- `aiCopy.js` întoarce chei în loc de texte: `statusFor` → `{ id, icon, tone }`, `billingFor` → cheia de facturare, `checkedMessage` (fostul `formatChecked`) → `{ key, values }`.
- Traduse: `AISettingsSection`, `AgentCard`, `AgentFormModal`, `DeleteAgentDialog`. Toast-ul de test arată statusul tradus.
- e2e: formularul de agent în engleză. 60/60.

---

## 2026-12-08 — 1.4 i18n: Setări și Profil în RO + EN — branch `feat/i18n`

**Făcut:**
- `settings.*` (secțiuni, parolă, sesiune, date, zona periculoasă, numele pivniței, teme, push, monedă, consum AI, partajare, confirmarea emailului), `profile.*`, `badges.*`, `taste.*`.
- Componente traduse: `SettingsClient`, `ThemePicker` (numele și descrierea temelor ca chei pe id), `CellarNameEditor`, `PushSetting`, `CurrencySetting`, `AIUsageSummary` (numere în limba curentă), `ShareLinkSection`, `EmailVerificationBanner`, pagina Profil, `ProfileEditForm`, `BadgeGrid`, `TasteProfile`.
- Fraza de confirmare la ștergerea contului e și ea tradusă („DELETE ACCOUNT” în engleză). Verificarea e doar în client.
- e2e: Setări și Profil în engleză (`i18n.spec`). 60/60.

**Decizii:** badge-urile și temele se traduc după `id` (cu fallback pe numele din `utils`), ca datele din server să rămână neschimbate.

**Rămas / next:** agenții AI din Setări, Statistici, Planner, Valoare, Liste, Degustări, Wrapped, QR, autentificare, formularul vinului, import, paginile publice. Erorile întoarse de server (`result.error`) sunt încă în română.

---

## 2026-12-08 — 1.4 i18n: Sommelier, „Ce gătesc azi?” și Planul weekendului în RO + EN — branch `feat/i18n`

**Făcut:**
- Mesaje `sommelier.*`, `dish.*`, `weekend.*`. Pagina Sommelier, `SommelierChat`, pagina de pairing, `DishPairing` și `WeekendPlan` folosesc `getTranslations` / `useTranslations`. Titlurile paginilor vin din `generateMetadata`.
- Întrebările de pornire și exemplele de mâncare sunt chei, iar textul trimis serverului e în limba utilizatorului.
- `WeekendPlan`: ziua și data se formatează cu `Intl` în limba curentă (înainte: `item.day` românesc și `ro-RO` fix).
- e2e: Sommelier și „Ce gătesc azi?” în engleză (`i18n.spec`).

**Decizii:** răspunsurile AI și motivele potrivirilor salvate rămân în română până la pasul „AI în limba utilizatorului”.

**Rămas / next:** Setări și Profil, Statistici, Planner, Valoare, Liste, Degustări, Wrapped, QR, autentificare, formularul vinului, import, paginile publice.

---

## 2026-12-08 — 1.4 i18n: scanarea în RO + EN — branch `feat/i18n`

**Făcut:**
- `progressMessage()` în `utils/scanClient.js` (etapele scanării ca chei). `scanLabel` îl trimite ca al treilea argument al `onProgress`, iar `useLabelScan` îl arată în toast-ul de progres.
- `scanSummary` / `scanDetails` primesc `id`, `valueMessage`, `agreementMessage` și `subtitleParts`, alături de textele românești de până acum.
- Mesaje `scan.*`: progres, acord, plăci, detalii, avertismente, vin existent (cu `select` ICU pentru zonă și plural pentru sticle), butoane, toast-uri.
- `tests/unit/scanMessages.test.js`: în română, textele traduse sunt identice cu cele de până acum (toate etapele progresului, acordul, plăcile, detaliile).
- e2e: panoul de confirmare în engleză (`scan-confirm.spec`, limba din cookie).

---

## 2026-12-08 — 1.4 i18n: pagina vinului în RO + EN — branch `feat/i18n`

**Făcut:**
- `maturityCurve` întoarce și `message` (`window`, `phase` ca cheie). Testul confirmă că româna tradusă e identică cu vechiul `label`.
- Mesaje noi: `wine.*`, `maturity.*`, `journal.*`, `pairing.*`, `valueHistory.*`, `reorder.*`.
- Traduse:
  - pagina vinului (plăci, detalii, secțiuni, textul despre fereastra lipsă cu link prin `t.rich`), `WineToolbar`, `OpenBottle`, `MaturityCurve`;
  - `TastingJournal` (formularul, lista, follow-up-ul; datele în limba utilizatorului, nu fixate pe `ro-RO`; se vede și pe `/tastings`), `WinePairing`, `ValueHistory`, `ReorderCard`.
- `i18n.spec`: pagina vinului în engleză.

---

## 2026-12-08 — 1.4 i18n: Pivnița în RO + EN — branch `feat/i18n`

**Făcut:**
- Mesaje noi `cellar.*` și `sort.*` (RO identic cu textele de până acum).
- `app/(dashboard)/wines/page.js`: `present()` primește `t` și trimite clientului rândurile deja traduse (tip, status, „Rămas”, urgența). Antetul, inelul pe tipuri, starea goală și paginarea sunt traduse.
- `CellarToolbar` (căutare, tipuri, ordine, panourile de filtre și export), `CellarList` (rânduri, detaliul alături, toast-urile „Noroc!”), `SavedFilters`, `FollowUpBanner` (text bogat cu `t.rich`; ziua în limba utilizatorului, nu fixată pe `ro-RO`).
- **Reparat pe drum:** în detaliul de alături, „Valoare” arăta mereu „€ / sticlă”. Acum folosește `formatMoney` în moneda vinului.
- `i18n.spec`: Pivnița în engleză (titlu, număr, detaliu, ordine).

---

## 2026-12-08 — 1.4 i18n: Acasă și etichetele de urgență în RO + EN — branch `feat/i18n`

**Făcut:**
- `urgencyOf` și `timeLeft` întorc, pe lângă `label` (textul românesc, folosit încă de teste și de codul vechi), un `message` de forma `{ key, values }` pentru `urgency.*` / `timeLeft.*`, cu plural ICU.
- `tests/unit/urgencyMessages.test.js`: pentru fiecare fază, româna tradusă e **identică** cu vechiul `label` (traducerea nu schimbă nimic în română), iar engleza are toate cheile.
- `greeting()` întoarce și `weekday` (în limba cerută), `moment` și `evening`; salutul se compune din `home.kicker` / `home.moment.*`.
- Acasă tradusă: salutul, titlul, KPI, „De băut curând”, portretul pivniței, zonele, starea goală, „Recomandarea serii” (inclusiv toast-urile „Noroc!”), numele culorilor vinului (`wineColor.*`) și textul alternativ al inelului ferestrei (`windowRing.*`).
- `i18n.spec`: Acasă în engleză după schimbarea limbii.

**Decizii:** textele românești rămân identice la traducere, inclusiv formulări de îmbunătățit („3 de vinuri”); corecturile de limbă se fac separat.

**Next:** Pivnița, pagina vinului, Setările, apoi restul ecranelor.

---

## 2026-12-08 — 1.4 i18n: fundația RO + EN — branch `feat/i18n`

**Făcut:**
- `next-intl` 4.16.0 (publicat pe 23.11; ultima versiune apăruse chiar azi). Fără prefix de limbă în URL, pentru că aplicația stă deja sub `basePath` `/crama`: `i18n/request.js` alege limba din cookie, iar `next.config.mjs` folosește `createNextIntlPlugin`. `app/layout.js` are `<html lang={locale}>` și `NextIntlClientProvider`.
- `utils/locale.js`: `LOCALES`, cookie-ul `vinerys-locale`, `resolveLocale`, `localeFromAcceptLanguage` (+3 teste).
- `messages/ro.json` + `messages/en.json`: common, nav, addSheet, wineType(Plural), wineStatus, settings.language. `tests/unit/messages.test.js` cere aceleași chei în ambele limbi și niciun text gol.
- Traduse deja: meniul (telefon + bara laterală), panoul „Adaugă o sticlă”, „Sari la conținut”, „Închide” din `Sheet`.
- Limba pe cont: coloana `user.locale` (migrația `20261208120000_user_locale`, doar `ADD COLUMN`), expusă în sesiune.
  - `updateLocale` salvează pe cont și în cookie;
  - în Setări, secțiunea „Limbă” (`LanguagePicker`; confirmarea apare după re-randare, în limba nouă);
  - `LocaleSync` aplică limba contului pe un dispozitiv fără cookie;
  - emailurile de resetare și confirmare folosesc limba contului.
- `<body>` nu mai are `background: #0d0608` inline (anula fundalul temei din `globals.css`).
- e2e `i18n.spec.js`: română implicit, engleza din Setări schimbă meniul și `lang`, rămâne după reîncărcare și vine din cont pe alt dispozitiv.

**Decizii:**
- Fără detecție din `Accept-Language` deocamdată: cât timp ecranele sunt doar în română, un browser în engleză ar primi `lang="en"` peste conținut românesc. Funcția e gata și testată; se pornește când ecranele sunt traduse.
- Cookie-ul e sursa limbii la fiecare cerere (fără citire din DB); contul o duce pe alte dispozitive și în emailuri.

**Rămas / next:** traducerea ecranelor pe rând (Acasă, Pivniță, pagina vinului, Setări…), enum-urile din `utils/cellar.js` prin `wineType` / `wineStatus`, datele și numerele cu locale, AI-ul răspunzând în limba utilizatorului.

---

## 2026-12-08 — Agenții AI: bug „enabled” + spargerea `AISettingsSection` (#74) — branch `feat/ai-settings-split`

**Făcut:**
- Mai întâi, un test e2e de caracterizare (`tests/e2e/ai-agents.spec.js`): adaug un agent (model scris manual, setări avansate), verific că rămâne după reîncărcare, îl opresc, deschid editarea și o închid cu Escape, îl duplic, îl șterg. Salvarea nu apelează furnizorul, deci cheia și modelul pot fi inventate.
- **Bug găsit de test (venit de pe `main`):** `getAIAgents` nu selecta `enabled`. Efectele:
  - comutatorul arăta mereu „Activ”;
  - „oprește” trimitea `enabled: true`, deci agentul nu se putea opri;
  - salvarea din „Editează” a unui agent oprit îl repornea pe tăcute.
  - Reparat în commit separat.
- **Spargerea #74:** `AISettingsSection` de la 946 la 384 de linii (starea și acțiunile). Componente noi în `components/settings/ai/`:
  - `aiCopy.js` (statusuri, facturare, simboluri, `formatChecked`, `billingFor`, `statusFor`, `glyphFor`);
  - `AgentCard.jsx`;
  - `AgentFormModal.jsx`, care ține starea pur de interfață (căutări, filtre, „arată cheia”, setări avansate). Se montează la fiecare deschidere, deci starea pornește curată fără resetările manuale de dinainte;
  - `DeleteAgentDialog.jsx`;
  - `ai-settings.css`, în loc de `<style>` inline.
- Pe drum:
  - cele două butoane ambigue din card („Mai multe acțiuni pentru…” deschidea editarea, „Acțiuni pentru…” ștergerea) au acum nume clare: „Editează {nume}” și „Șterge {nume}”;
  - „Arată toți furnizorii” punea un spațiu în căutare și filtra doar furnizorii cu spațiu în nume; căutarea se face acum după `trim()`;
  - ultimele texte în engleză sunt traduse („models available”, „copy”, „Text only”, „Current model”, „Configured · enter a new key…”).
- Verificat: unit 421/421, e2e 58/58, captură a formularului în tema B (identic vizual).

**Faza 2 e gata.**

---

## 2026-12-07 — Tot lucrul adus pe `main` (local), gata de push

**Făcut:**
- La cererea utilizatorului („pune pe main ce avem făcut și nu e acolo”): fast-forward din `feat/a11y` (care conține toate branch-urile: phase-2-design → wine-detail → camera-add → sommelier → pairing → collector-pages → profile-settings → stats → auth-pages → wine-form → scan-details → emails → a11y) peste `origin/main` (`e3aed55`), fără conflicte.
- Verificare completă înainte: lint, typecheck, unit 421/421, migrațiile pe un DB gol + `migrate diff` fără drift, build + e2e 57/57.
- Reparat pe drum: `/api/auth/get-session` intra în limita globală better-auth (100/min pe IP) și răspundea 429. Fiecare pagină citește sesiunea în client, deci utilizatorii de pe același IP (proxy fără `X-Real-IP`) sau un tab activ mult păreau delogați; `theme.spec` pica doar în suita completă. Acum `"/get-session": false` în `customRules`; login-ul, parola și înregistrarea își păstrează limitele stricte.
- Checklist-ul de deploy din ROADMAP e rescris: fără variabile noi, migrația `user_theme` (aditivă), testele de după deploy.

**Învățat:** un 429 pe `get-session` se vede ca „tema / sesiunea nu se încarcă”, nu ca eroare. În trace-ul Playwright (`*.network`) apare direct.

**Rămas / next:** push pe `main` (utilizatorul) → teste după deploy; apoi #74 (spargerea `AISettingsSection`) și Faza 1 (servicii, model de date, i18n).

---

## 2026-12-07 — Accesibilitate pe ecranele refăcute — branch `feat/a11y`

**Făcut:**
- Inelul de focus (regula globală `:focus-visible`) folosea roz fix (`#f0b4c4`): pe tema deschisă B avea ~1,5:1, sub minimul de 3:1 (WCAG 1.4.11). Acum e `var(--accent)`, care are ≥ 3:1 față de fundal în toate temele (testat deja în `themes.test.js`) și urmează accentul redefinit local (cardul principal).
- `body` folosește `--fg` / `--bg` ale temei, nu culorile vechi fixe. Link-ul „Sari la conținut” e pe `--primary` / `--on-primary`.
- Zoom: `viewport` nu are `maximumScale` / `userScalable`, deci e permis.
- e2e nou în `a11y.spec`:
  - reflow la 320 px (echivalentul zoom-ului 400%, WCAG 1.4.10) pe toate ecranele principale, plus `/stats` și `/sign-in`: fără derulare orizontală;
  - focus vizibil din tastatură pe tema B (contur 2 px, culoarea accentului).
- `theme.spec`: așteaptă hidratarea înainte de click (aceeași cursă ca la celelalte teste).
- Verificat: unit 421/421, e2e 56/57 la prima rulare (`theme.spec`, reparat), apoi specificațiile de Setări × 2 = 10/10.

**Rămas:** cu asta, Faza 2 e gata, cu excepția spargerii `AISettingsSection` (#74, pur refactor; e deja pe tokeni și în română).

---

## 2026-12-07 — Emailuri pe noul design (DESIGN-010, #118) — branch `feat/emails`

**Făcut:**
- `utils/emailTemplates.js` rescris pe criteriile din #118:
  - baza e „hârtia” temei B (merge în orice client, inclusiv Outlook);
  - în dark mode (Apple Mail, iOS, Outlook.com) trece pe „Cramă de noapte” (tema A, auriu), prin `prefers-color-scheme` și clase `vy-*`, cu `color-scheme: light dark`;
  - layout pe tabele, CSS inline, fonturi web-safe (Georgia + system sans), preheader;
  - versiune text simplu pentru fiecare email;
  - texte RO + EN (`lang`, implicit `ro`; limba utilizatorului vine cu I18N-002).
- `emailLayout()` acceptă și o listă de elemente (titlu + detaliu), pregătit pentru „De băut curând” (HOME-006) și Wrapped (SOCIAL-001).
- Previzualizare: `/design/emails` (noindex, ca `/design`), cu iframe-uri cu HTML-ul exact și versiunea text, pentru RO și EN.
- `tests/unit/emailTemplates.test.js` (6 teste): subiect, link, escaping, versiunea text, EN, fallback pe română, dark mode, lista.

**Învățat:** în clienții de email `margin` pe `<td>` nu funcționează; spațiile se fac cu un rând gol (`height` + `font-size:0`).

---

## 2026-12-07 — Scanare: „Vezi detaliile vinului” (cerut de utilizator) — branch `feat/scan-details`

**Făcut:**
- Panoul de confirmare de după scanare are acum „Vezi detaliile vinului” (`<details>` pe tokeni). Desfășoară tot ce a citit AI-ul: producător, tip, an, regiune, țară, soiuri, alcool, fereastra de consum, servire, potențial de maturare, toate aromele, asocierile, valoarea estimată și notele de degustare (fără prefixul SPECIFIC/INFERRED).
- Vin deja existent: link „Deschide-l în pivniță” spre pagina lui, fără să adauge sticle.
- `scanDetails()` în `utils/scanResult.js` (+2 teste unitare). `scan-confirm.spec` acoperă detaliile și linkul (5 scenarii).

---

## 2026-12-07 — 2.4 Formularul de vin pe tokeni (REFACTOR-001, #72) — branch `feat/wine-form`

**Făcut:**
- `WineForm` rescris: de la 1253 la ~230 de linii, fără `<style>`.
  - În loc de 5 tab-uri/pași care ascundeau câmpuri: o singură pagină cu secțiuni pe `Card` (Vinul, Origine, Fereastra de consum și servire, Gust, Stoc și preț, Imagini), pe `TextField` / `Select`.
  - Componente noi: `form/AromaField` (etichete + sugestii) și `form/RatingField` (stele).
  - Pe telefon, bara fixă de jos („Anulează” / „Adaugă în pivniță”); pe desktop, butoanele sunt la finalul formularului.
  - Logica a rămas: precompletarea din scanare, scanarea din formular, `FormData`, erorile. Textele AI sunt traduse.
- `/wines/add` (cu adăugarea vocală și „Importă din CSV”), `/wines/edit/[id]` și `/wines/import` pe `Page`.
- `ImageUpload`, `ScanLabelButton`, `VoiceAdd`, `ImportWizard`, `WinePourLoader` pe tokeni, cu un script de mapare a culorilor (aceeași mapare ca la `AISettingsSection`); butoanele pe `--primary` primesc textul `--on-primary`.
- `utils/navigation.js`: toată aplicația e pe tokeni. `isRestyled()` exclude doar foile de printat (etichete QR, raportul pentru asigurare), care au fundal alb.
- `TastingJournal`: degustarea ștearsă dispare imediat (refresh-ul doar sincronizează). Testul pica intermitent când refresh-ul se pierdea.
- `addWine` (helper e2e): fără tab-uri; „Sticle”, „Valoare estimată”, „Adaugă în pivniță”.
- Verificat: unit 413/413, e2e 54/54, `tastings` + `wines` × 3 = 9/9; capturi pe desktop și pe telefon.

---

## 2026-12-07 — 2.4 Autentificare, pagini publice și ecrane de stare pe tokeni — branch `feat/auth-pages`

**Făcut:**
- `components/auth/AuthCard`: pe desktop, panoul de marcă (sticle în culorile vinurilor, tagline, 3 beneficii) și cardul cu formularul; pe telefon, marca deasupra.
  - Sign-in, sign-up (indicator de putere pe tokeni, eroare la parole diferite), forgot și reset folosesc `AuthCard` + `TextField` / `Button`.
  - Placeholder-ele au rămas aceleași, deci `auth.spec` trece neschimbat.
  - Fără al doilea `<main>`: `AppShell` are deja `#continut`.
- Colecția publică `/crama/[shareId]` pe `Page`: cifre, tipuri și carduri cu sticla în culoarea vinului (sau eticheta). Fără prețuri, valori sau zone, ca până acum.
- Lista publică `/l/[shareId]` și `ReserveGiftButton` pe tokeni. `LegalPage` pe `Page` + `Card`, cu stilurile textului prin selectori Tailwind.
- `components/ui/StatusScreen` pentru 404 („Această pagină a fost consumată”), eroare și offline. `loading.jsx` e un schelet pe tokeni (`animate-pulse`, oprit la reduced-motion).
- Șterse, rămase fără utilizări: `WineCard` (292 de linii), `DrinkWindowBadge`, `AromaProfile`.
- `utils/navigation.js`: în loc de lista tot mai lungă a ecranelor refăcute, `isRestyled()` ține evidența celor încă vechi (`LEGACY_ROUTES`: adăugarea, editarea, importul vinului și etichetele QR).
- Verificat: unit 413/413, e2e 54/54; capturi pentru sign-in (desktop), sign-up (telefon), 404 și colecția publică.

**Rămas din Faza 2:** formularul de vin (adăugare / editare, `WineForm` cu 1253 de linii, #72), importul, etichetele QR, `AISettingsSection` spart (#74), email-urile (#118), accesibilitate (zoom, focus, tastatură) pe ecranele refăcute.

---

## 2026-12-07 — 2.4 Statistici pe tokeni (REFACTOR-002, #73) — branch `feat/stats`

**Făcut:**
- `/stats` rescrisă pe `Page` (lățime `wide`): de la 903 la ~200 de linii, fără `<style>`.
- Componente noi:
  - `components/stats/BarList` (bare orizontale cu procent; culoarea poate fi o culoare de date);
  - `components/stats/MonthlyChart` (12 coloane pe accent, cifrele în textul alternativ).
- Secțiuni:
  - 4 plăci KPI (`--kpi-N-*`, `data-testid="stats-*"`);
  - după tip (culorile vinurilor din `TYPES`), status, achiziții pe 12 luni, țări;
  - top 5 după rating, prețuri;
  - maturitate (trecute / la vârf / din anul X, cu link spre Plan);
  - adăugate recent (listă compactă, în loc de grila veche de `WineCard`).
- Numele pivniței nu mai e un titlu editabil ascuns pe Statistici. E un câmp în Setări (secțiunea „Pivnița”, `CellarNameEditor` pe `TextField`).
- e2e nou `stats.spec.js`; `wines.spec` / `currency.spec` folosesc `data-testid` în locul claselor `.db-kpi`.
- Verificat: unit 413/413, e2e 54/54, captură în tema A.

**Decizii:** „Vinuri depășite” nu mai are un card roșu separat. Intră în „Maturitate”, pentru că Acasă și Pivnița arată deja urgența.

---

## 2026-12-07 — 2.4 Setările pe tokeni (#96) — branch `feat/profile-settings`

**Făcut:**
- `/settings` pe `Page`. `SettingsClient` are secțiuni pe `Card`: Aspect, AI, Notificări, Monedă, Consum AI, Partajare, Parolă (cu `TextField` și indicatorul de putere pe tokeni), Sesiune, Datele tale, Zona periculoasă (bordură `--urgent`).
- Pe tokeni: `ShareLinkSection` (switch pe `primary`/`track`; câmpul cu linkul are eticheta „Linkul public”, iar `share.spec` o folosește), `CurrencySetting` (`Select`), `PushSetting`, `EmailVerificationBanner`, `AIUsageSummary`, `ThemePicker` (fără culorile fixe pentru fundal închis).
- `AISettingsSection` (946 de linii, de pe `main`):
  - culorile fixe din stilul lui sunt mapate pe tokeni (textul pe `--fg`/`--muted`, rozul pe `--accent`, bordo-ul pe `--primary`, translucidele cu `color-mix`, eroarea pe `--urgent`), iar fonturile pe cele ale temei;
  - toate textele în engleză sunt traduse („AI Scan Agents” → „Agenți AI pentru scanare” etc.).
  - În tema B (hârtie), textul secțiunii era aproape invizibil.
- `/settings` e marcat ca restilizat.
- Verificat: unit 413/413, e2e 53/53, capturi în temele A și B (inclusiv formularul de agent nou).

**Rămas:** spargerea `AISettingsSection` (#74) și `WineForm` (#72); statisticile (`/stats`, #73), auth, pagina publică, 404/offline, email-urile.

---

## 2026-12-07 — 2.4 Profilul pe tokeni — branch `feat/profile-settings`

**Făcut:**
- `/profile` pe `Page`, cu:
  - avatarul și rolul;
  - plăcile KPI (vinuri, sticle, valoare);
  - grila „Uneltele tale”, cu 8 carduri-link: Ce gătesc azi, Plan, Valoare, Liste, Degustări, Wrapped, Statistici, Setări. Statisticile se ajung acum și de pe telefon;
  - profilul de gust, badge-urile și editarea profilului.
- `TasteProfile` (chip-uri `Badge`), `BadgeGrid` și `ProfileEditForm` (`TextField`, `Button`) pe tokeni. Culorile de nivel ale badge-urilor sunt culori de date (bordură + punct), nu de temă.
- `/profile` e marcat ca restilizat. `badges.spec` verifică și grila de unelte.

---

## 2026-12-07 — 2.4 Paginile de colecționar pe tokeni — branch `feat/collector-pages`

**Făcut:**
- `components/ui/Page.jsx`: cadrul comun al ecranelor pe tokeni (aura temei, titlu + subtitlu, lățime `narrow`/`wide`). Îl folosesc și „Ce gătesc azi?” și paginile de mai jos.
- **`/planner`:** Weekendul ăsta, graficul pe ani (accent, iar anii cu vinuri trecute de vârf în `urgent`) și anii cu vinurile lor (culoarea vinului + badge de status). Fără ferestre cunoscute, graficul nu mai apare, iar subtitlul nu mai spune „cele 0 sticle”.
- **`/value`:** cifrele ca plăcile KPI ale temei (`--kpi-N-*`), câștiguri și pierderi, raportul. ROI-ul e în culoarea textului (semnul duce sensul).
- **`/lists` + `ListsManager`:** `TextField`, `Select`, `Button`, `Badge` pe tokeni; aceleași etichete accesibile.
- **`/tastings`:** jurnalul într-un card.
- **`/q/[id]` + `QuickConsume`:** sticla în culoarea vinului, cu aura ei, și butonul mare „Deschid o sticlă”.
- **`/wrapped`:** pagina, navigarea între ani și „Distribuie anul tău” sunt pe tokeni. Cardurile-poveste își păstrează culorile (identitatea Wrapped, text deschis pe fundal închis în orice temă), iar cifrele mari folosesc fontul temei. „Consumă o sticlă” → „Deschide sticla” în textul pentru anul gol.
- `utils/navigation.js`: toate aceste rute sunt restilizate.
- Verificat: unit 413/413, e2e complet 53/53. Capturi Plan, Valoare, Liste, QR (tema A).

---

## 2026-12-07 — 2.4 „Ce gătesc azi?” pe tokeni — branch `feat/pairing`

**Făcut:**
- `/pairing` și `DishPairing` pe tokeni:
  - căutarea, fotografia farfuriei și exemplele, într-un card;
  - rezultatele sunt carduri cu bara în culoarea vinului: „Recomandarea” / „Varianta N”, potrivirea în %, numele (link spre pagina vinului), motivul, un badge pentru moment (de băut acum / spre finalul ferestrei / în fereastră) și zona.
- `/pairing` e ecran restilizat în `utils/navigation.js`. Etichetele accesibile au rămas aceleași, deci `dish.spec` trece fără modificări.

---

## 2026-12-07 — 2.4 Sommelier pe tokeni + redirect-uri din acțiuni — branch `feat/sommelier`

**Făcut:**
- `/sommelier` pe tokeni, după macheta W-Sommelier / T-Sommelier:
  - antetul cu „Alege doar din cele N sticle ale tale”;
  - conversația într-un card: întrebările utilizatorului pe `primary`, răspunsurile marcate „Sugestie AI”, vinurile recomandate ca carduri în culoarea vinului;
  - sugestiile de început și câmpul de întrebare la baza cardului, deasupra meniului plutitor pe telefon;
  - „Conversație nouă”.
  - Pe desktop, în dreapta: Planul weekendului, „Ce gătesc azi?” și „Ce folosește sommelierul”. Pe telefon, conversația e prima.
- `WeekendPlan` pe tokeni (zi + dată, culoarea vinului; data completă e `sr-only`). Se folosește și pe `/planner`.
- `utils/navigation.js`: `/sommelier` e din nou ecran restilizat.
- **Cauza testelor instabile cu `addWine`:** `createWine` / `updateWine` / `deleteWine` făceau `redirect()` din acțiune. Acțiunea, apelată dintr-un handler, răspundea cu 303, dar navigarea se pierdea uneori în cursa cu reîmprospătarea după `revalidatePath`, iar formularul rămânea pe „Se adaugă...”. Acum întorc `{ success, id }`, iar `WineForm` / `WineToolbar` navighează cu `router.push`.
- Teste:
  - `tastings.spec` aștepta prea puțin: click înainte de hidratare, deci fără confirmare;
  - e2e nou pentru ștergerea din pagina vinului;
  - `sommelier.spec`: „Conversație nouă”, subtitlul cu sticlele, linkul spre „Ce gătesc azi?”.
- Verificat: unit 413/413; e2e complet 52/53, apoi cele 3 specificații instabile × 3 → 15/15; după ultimele ajustări de layout, specificațiile afectate 11/11.

**Învățat:** în trace-ul Playwright (`*.network`) se vede dacă acțiunea a răspuns (303 în 15 ms) și ce a urmat. Așa am separat „serverul e lent” de „clientul n-a navigat”.

---

## 2026-12-07 — 2.4 Adăugare camera-first (DESIGN-007, #95) — branch `feat/camera-add`

**Făcut:**
- După scanare nu se mai deschide formularul. Apare `components/nav/ScanConfirmSheet.jsx` (macheta T-Scanare), cu:
  - miniatura pozei;
  - „N din M agenți AI sunt de acord”;
  - avertisment când încrederea e sub 0,6;
  - plăcile Fereastră / Servire / Arome;
  - „Câte sticle?” (1–24);
  - „Unde o pui?”: zonele existente ca chip-uri, plus o zonă nouă;
  - butoanele „Adaugă N sticle” și „Editează”.
- **Vin deja existent** (același nume + producător + an, `duplicateKey`): panoul spune „Îl ai deja în pivniță, în X”, iar butonul devine „Adaugă N sticle la el” (`restockWine`, fără duplicat).
- **Fără nume citit:** doar „Completează în formular”, cu ce s-a găsit.
- `utils/scanResult.js` (+ 6 teste):
  - `scanToWine`: rezultatul AI devine date valide pentru `WineInputSchema`; `null`-urile dispar, iar anii și fereastra imposibile sunt ignorate;
  - `scanToFormParams`: parametrii pentru formularul complet;
  - `scanSummary`: ce arată panoul.
- `prepareScanAdd(data)` (server): vinul existent și zonele utilizatorului.
- Poza etichetei se urcă la confirmare (`/api/upload`) și rămâne pe vin. Fără stocare, vinul se adaugă oricum, fără poză.
- e2e `tests/e2e/scan-confirm.spec.js` (4 scenarii, cu `/api/ai-scan` simulat prin `page.route`): vin nou, vin existent, „Editează”, fără nume.

**Decizii:** confirmarea e un panou (`Sheet`) peste pagina curentă, nu o pagină nouă. Alegerea pozei trebuie să pornească dintr-un gest al utilizatorului, iar rezultatul (cu fișierul) rămâne în memorie, fără `sessionStorage`. Modurile „Raft” și „Bon” din machetă rămân pentru 4.7.

**Rămas / next:** issue-ul #95 se poate închide după merge (contul `gh` actual nu are drept de scriere).

---

## 2026-12-07 — 2.4 Pagina vinului pe tokeni (DESIGN-005, #93) — branch `feat/wine-detail`

**Făcut:**
- `app/(dashboard)/wines/[id]/page.js` rescrisă pe tokeni, pe structura machetei D-Detaliu:
  - aura în culoarea vinului;
  - eticheta (dacă are poză) sau silueta sticlei în culoarea vinului;
  - tip · an · alcool, numele și producătorul;
  - badge cu urgența (`urgencyOf`) și rating-ul;
  - plăcile Sticle / Servire / Zonă / Valoare.
  - Pe desktop, două coloane: antetul fix la stânga, secțiunile la dreapta.
- Secțiuni:
  - **Fereastra de consum** cu curba de maturitate (macheta A);
  - Arome și potriviri;
  - Jurnal de degustare;
  - Ce gătesc cu el?;
  - Notițe;
  - Cumpără din nou;
  - Valoare în timp;
  - Asemănătoare;
  - Detalii.
- `utils/maturity.js` (+ `tests/unit/maturity.test.js`, 7 teste): curba tânăr → crește → vârf → declin, calculată din `drinkFrom`/`drinkUntil`/`vintage`, cu „azi” pe curbă și un `aria-label` care o descrie. `components/wine/MaturityCurve.jsx` o desenează pe tokeni.
- `components/wine/WineToolbar.jsx`: înapoi, favorit (`aria-pressed`, optimist), etichete QR, editare, ștergere cu confirmare.
- `components/wine/OpenBottle.jsx`: „Deschide sticla”, cu confirmarea ca pe Acasă și în Pivniță.
- Pe telefon, bara de jos („Deschide sticla” + „Notează” → `#jurnal`) înlocuiește meniul plutitor (`hidesMobileNav`). `isWineDetail()` în `utils/navigation.js`.
- Pe tokeni (folosite și pe `/tastings`): `TastingJournal` (`TextField`, stele `Star`), `WinePairing`, `ValueHistory`, `ReorderCard`.
- Șterse: `ConsumeButton`, `WineActions`, `WineDetails` (rămase fără utilizări).
- Reparat „Importă 1 vinuri” → „Importă 1 vin”.
- Teste:
  - e2e nou `tests/e2e/wine-detail.spec.js` (desktop: curbă, plăci, favorit; telefon: bara de jos, consum, „Notează”);
  - testele vechi trec de la „Consumă o sticlă” / `.wd-qs-*` la „Deschide sticla” / `data-testid="wine-bottles"`.

**Decizii:**
- Curba e orientativă și pagina o spune: știm doar fereastra, nu o curbă reală. După vârf coboară spre un sfert din înălțime, nu la zero.
- Roata de arome din macheta A rămâne pentru când avem intensități. `aromaProfile` e acum doar o listă, deci aromele apar ca chip-uri.
- ROI-ul din „Valoare în timp” e în culoarea textului (semnul +/− duce sensul): verdele și roșul fix nu treceau AA în toate temele.

---

## 2026-12-07 — Integrare `main` (lotul 1–3) în `feat/phase-2-design`

**Făcut:**
- Merge `origin/main` (58 de commit-uri: PR #124, #126, #127 și `e3aed55`) în branch-ul de design. Copie de siguranță: `backup/phase-2-design-pre-merge`.
- Conflicte rezolvate (20 de fișiere):
  - `getWines` s-a mutat pe `main` în `server/wines.js` (`listWines`). Acolo au intrat statusul `all`, filtrul `zone` și `sort=urgency` (cu căutarea fuzzy păstrată).
  - Pivnița (`wines/page.js`) a rămas pe tokeni și a primit `FollowUpBanner` („Cum a fost?”) și `SavedFilters`, ambele rescrise pe tokeni.
  - Fișierele șterse la noi (`Navbar`, `AddWineFAB`, `WineFilters`, `ExportButton`) rămân șterse. Scanarea cu progres live (`scanLabel`, SSE) s-a mutat în `components/nav/useLabelScan.js`, iar ținta „Sari la conținut” (`#continut`) în `AppShell`.
  - Pagina noastră „Vine în curând” de la `app/sommelier` a fost ștearsă: se bătea cu Sommelierul real din `app/(dashboard)/sommelier`.
  - `/stats` a primit formatarea multi-monedă (`formatMoney`), ca fostul dashboard de pe `main`.
  - Setările: `theme` + `currency` + `aiUsage`.
  - `utils/navigation.js`: rutele noi (`/pairing`, `/planner`, `/value`, `/lists`, `/tastings`, `/wrapped`, `/q`) au meniul nou. Sommelierul nu mai e marcat ca restilizat.
  - `AUTH_SIGNUP_LIMIT` → `AUTH_SIGNUP_MAX` (numele de pe `main`).
  - Helper-ul e2e `openWine` trece prin detaliul alături de pe desktop („Pagina vinului”).
- Anulat `e3aed55` (push direct pe `main`, CI roșu la unit tests):
  - folosea câmpul inexistent `drinkLimit`;
  - înmulțea urgența cu cantitatea și valoarea (o sticlă de 50 € ajungea la ~0);
  - adăuga `dummy.test.js` și `foodToWine.test.js.backup`.
  - `utils/foodToWine.js` și testul lui au revenit la versiunea din `6558f71`, iar `utils/urgency.js` e al nostru.
- Decizii renumerotate: D8/D9 de pe branch devin **D12/D13** (D8–D11 erau deja ocupate pe `main`).
- Reparat titlul stricat al intrării „DATA-009” din jurnal.

- După prima rulare e2e (9 eșecuri din 45), au mai fost reparate:
  - **Moneda:** Acasă și Pivnița afișau mereu „€” și adunau valori în monede diferite. Calculul din `dashboardStats` e acum `cellarValueFor()` în `server/wines.js` (conversie BCE în moneda utilizatorului), folosit de Acasă, Pivniță și `/stats`.
  - **„Ce gătesc azi?”:** butonul a revenit în antetul Pivniței (pe `main` era un link deasupra listei).
  - **Filtrele salvate** acceptă și `zone`.
  - **Contrast AA:** nota de sub selectorul de temă din Setări și termenii din `/sign-up` (aveau `opacity: 0.7` peste text deja estompat; axe pica intermitent, după poziția sferelor animate).
  - **Teste adaptate la UI-ul nou:** `followup`, `wrapped` (vinul se deschide cu `openWine`), `currency` (valoarea pe Acasă și pe `/stats`), `a11y` (panoul „Adaugă o sticlă” cu Escape, în locul meniului vechi al contului).
  - **Curse în teste** (probabil și cauza CI-ului roșu de pe `main` la PR #127):
    - `addWine` completa formularul înainte de hidratare, așa că acum așteaptă `networkidle`;
    - `reorder` reîncărca pagina cât butonul arăta „⏳”;
    - `search` naviga înainte să se salveze filtrul.
    - Acum testele așteaptă confirmarea din toast.

**Verificat local:** lint (0 erori), typecheck, vitest 398/398, migrațiile pe un DB gol + `migrate diff` fără drift.

**Învățat / capcane:**
- Portul 5433 e ocupat pe Mac de DB-ul altui proiect. Pentru e2e rulez un Postgres temporar pe 5434 (`docker run --rm … -p 5434:5432`) cu `E2E_DATABASE_URL`.
- `gh` e logat ca `MarianSpiridon`, care nu vede proiectul #5. Board-ul se citește doar după `gh auth switch -u marickian-git`.

**Rămas / next:** push pe branch și PR spre `main`, când decide utilizatorul. Apoi detaliul vinului (`/wines/[id]`, #93) și restilizarea paginilor noi de pe `main` (Sommelier, Ce gătesc azi, Plan, Valoare, Liste, Degustări, Wrapped).

---

## 2026-10-11 — Sesiune autonomă (WORKPLAN.md)

> O intrare pentru toată sesiunea; fiecare issue are un paragraf (Făcut / Decizii / Învățat). Ordinea și statusul sunt în `WORKPLAN.md`.

**Constatare:** commit-urile de design (`f19c454`…`d354b61`: teme A–E, `components/ui/`, navigație, `utils/urgency.js`, Acasă nou) nu sunt pe GitHub. Le am doar pe mașina utilizatorului, așa că lucrez pe issue-uri server-side ca să nu intru în conflict.

### #76 REFACTOR-005 Logging structurat
**Făcut:** `utils/logger.js` (`createLogger(scope).child({...})`, `redact`, `serializeError`, `requestIdFrom`). Toate `console.*` din API, `utils/actions.js`, `aiProviders`, `storage`, `email` trec prin el. Scanarea AI loghează `requestId` (= `operationId`), `userId`, latența per agent și per scanare. Teste: `tests/unit/logger.test.js`.
**Decizii:** fără pino. Un logger de ~90 de linii fără dependențe merge și în `proxy.ts` (edge) și nu cere `serverExternalPackages`. Formatul e JSON pe stdout în producție, ușor de citit cu `docker logs` sau de trimis mai departe (Loki).
**Învățat:** regex-ul de redactare e ancorat la final de cheie (`apiKey`, `accessToken`), ca `inputTokens`/`outputTokens` (#88) să nu fie ascunse.

### #75 REFACTOR-004 Error handling standard
**Făcut:** `utils/errors.js` cu `AppError` (cod → status + mesaj pentru utilizator), fabricile `unauthenticated/forbidden/notFound/validationError/rateLimited`, `toPublicError`, `actionError` (pentru actions care întorc `{ error }`) și `withApiHandler(scope, handler)`. Rutele `upload`, `export` și `ai-scan` sunt înfășurate: aruncă erori tipizate, primesc `log` + `requestId` în context și pun `x-request-id` pe răspuns. Server actions aruncă `AppError`. Teste: `tests/unit/errors.test.js`.
**Decizii:** corpul răspunsului păstrează câmpul `error` (string), deci clienții existenți nu se schimbă. Se adaugă `code` (pentru UI/i18n) și `requestId` (pentru suport). Erorile neprevăzute nu-și expun niciodată mesajul tehnic.
**Rămas:** formularele (`WineForm` etc.) pot folosi `code` pentru mesaje traduse când vine I18N-002.

### #28 ARCH-007 Scheme Zod comune
**Făcut:** `schemas/wine.js` (`WineInputSchema`, enum-uri, `parseWineForm`), `schemas/account.js` (profil, parolă, nume pivniță), `schemas/ai.js` (`AIAgentInputSchema`, `ScanRequestSchema`). `utils/actions.js` și `/api/ai-scan` le folosesc în loc de validări scrise de mână. Teste: `tests/unit/schemas.test.js`. E2E 8/8 local.
**Decizii:** schemele nu importă nimic de pe server, deci pot fi folosite și în componente client. Mesajele și limitele (timeout, retries, weight) sunt păstrate exact. Am adăugat o limită de mărime pentru `imageBase64` (15 MB) și validarea tipului MIME. Schemele de răspuns vin cu `/api/v1` (#84).
**Învățat:** testul e2e de consum pica și pe `main`: după un consum, butonul rămânea pe „Confirmi?”, deci al doilea click consuma fără confirmare. Reparat separat în `fix(consume)`. Pentru e2e local în containerul cloud: Postgres 16 pe 5432 (`E2E_DATABASE_URL`) și Chromium din `/opt/pw-browsers` (config local, neversionat).

### #120 DATA-010 Normalizare și vocabulare canonice
**Făcut:** `utils/normalize.js`:
- `cleanText`/`foldKey`;
- 40 de țări canonice în română, cu aliasuri EN/fără diacritice;
- locații deduplicate după forma existentă;
- vocabular de ~100 de arome în 13 categorii (`AROMA_CATEGORIES`, `classifyAroma`), pentru roata de arome (#51) și AI;
- `deriveColor`, `normalizeWineData`.

`createWine`/`updateWine` normalizează la salvare. `WineForm` are autocomplete (`datalist`) pentru țări și locații (`getCellarLocations`). Scriptul `scripts/normalize-wines.mjs` rulează implicit în dry-run, iar cu `--apply` face întâi backup JSON (`backups/`, ignorat de git) și apoi tranzacția. Teste: `tests/unit/normalize.test.js` (18).

**Decizii:**
- Forma canonică a țărilor e în română („Republica Moldova”, „Statele Unite”). Aromele canonice sunt în română, cu litere mici.
- Culoarea se derivă doar când e sigură: RED/WHITE/ROSE din tip, spumant/desert/fortifiat din soiuri. La soiuri mixte rămâne `null`.
- Locația nouă preia scrierea deja existentă la utilizator. Între două variante, câștigă cea cu diacritice.

**Next:** pe producție, `docker exec vinerys-app node scripts/normalize-wines.mjs` (dry-run), verificare, apoi `--apply`.

### #34 DATA-006 Statistici prin agregări DB
**Făcut:**
- `getDashboardStats`: 2× `groupBy`, `aggregate` și un `SUM(estimatedValue × quantity)` în SQL.
- `getAdvancedStats`: top 5 după rating cu `take`, țări prin `groupBy`, lunile prin `date_trunc`, prețuri prin `aggregate`. Doar fereastra de consum mai citește rânduri, și numai pe cele `IN_CELLAR`.
- Logica pură e în `utils/stats.js` (`overdueWines`, `nearMaturityWines`, `monthlySeries`, `countsBy`), cu teste.
- `getCurrentUser` e înfășurat în `cache()` din React, deci dashboard-ul citește sesiunea o singură dată, nu de 4 ori.

**Învățat:** tabela `Wine` n-are `@@map`, deci în SQL brut se scrie `"Wine"` cu coloane camelCase. `wine_log` e mapată.

### #125 DESIGN-012 Teme noi F · G · H (cerut de utilizator)
**Făcut:** am propus 3 teme pe structura D, ca [canvas](https://claude.ai/artifact/1boBd3tvqZ8k9eXU1BLoMv) cu ecranul Acasă pe mobil:
- **F** Piatră și mușchi (Fraunces + Public Sans);
- **G** Amurg în vie (DM Serif Display + Figtree);
- **H** Ie, cu motiv popular (Alegreya).

Tokenii sunt în `docs/design/proposed-themes.tokens.json`, iar `tests/unit/proposedThemes.test.js` verifică contrastul AA pe toate perechile text/fundal.
**Învățat:** testul a prins teracota din F (`#B5543A`, 4.45:1 pe suprafață). Am închis-o la `#A4482F`.
**Decizii:** canvas-ul cu temele A–E nu poate fi citit din sesiune (nu e partajat), deci temele sunt construite de la zero, cu tokeni semantici ușor de mapat. Integrarea în aplicație așteaptă alegerea utilizatorului.

### #43 AI-008 Cache pentru scanări
**Făcut:** model `ScanCache` (`scan_cache`) + migrația `20261011235305_scan_cache`. `utils/scanCache.js` (`hashImage`, `isCacheable`, `findCachedScan`, `storeScan`). În `/api/ai-scan` cache-ul se verifică înaintea agenților, deci un hit merge și fără agenți configurați. Răspunsul are `cached: true/false`, iar `force: true` rescanează. Scanarea din cache se scrie tot în `wine_log` (`cached: true`).
**Decizii:**
- Cache global, nu per utilizator: rezultatul e generic (eticheta), nu se salvează imaginea.
- Hash exact, nu perceptual: două poze ale aceluiași producător cu ani diferiți ar da potriviri greșite.
- Se cache-uiesc doar identificările cu încredere ≥ 0.6. TTL 180 de zile.

**Rămas:** buton „Rescanează” în UI (trimite `force: true`) la restilizarea scanării (DESIGN-007). Baza canonică de vinuri ține de modelul de date nou.

### #88 AI-013 Tracking cost AI
**Făcut:**
- `readUsage` citește tokenii din răspunsurile Gemini, Anthropic și OpenAI-compatibil. `withRetry` întoarce `usage` + `model`, iar ensemble-ul întoarce `usage[]` per apel de agent (și la eșec, pe `error.usage`).
- Model `AIUsage` (`ai_usage`, migrația `20261011235442_ai_usage`, cascade la ștergerea contului).
- `utils/aiPricing.js` (`priceFor`, `estimateCostUsd`).
- `getAIUsageSummary()`: pe lună, pe agent, plus platforma pentru ADMIN.
- Card „Consum AI” în Setări (`components/AIUsageSummary.jsx`).
- Teste: `tests/unit/aiUsage.test.js`.

**Decizii:** prețurile nu sunt hardcodate, fiindcă se schimbă des și nu le pot verifica. Sursele sunt `agent.metadata.pricing` și `AI_PRICING_JSON` (model exact sau cel mai lung prefix), iar tier-ul gratuit înseamnă 0. Fără preț, costul rămâne `null`, dar tokenii se salvează oricum.

**Next:** UI pentru prețuri per agent în formularul de agent (split AISettingsSection, #74). Cotele per utilizator (AI-012) se pot construi direct peste `ai_usage`.

### #111 BIZ-004 GDPR: export date + pagini legale
**Făcut:**
- `GET /api/account/export`: JSON descărcabil cu profil, vinuri, `wine_log`, agenți AI (fără chei), `ai_usage` și sesiuni (dată/IP/browser). Rate limit 5/oră.
- În Setări, cardul „Datele tale” are buton de descărcare.
- `/legal/privacy` și `/legal/terms` (`components/LegalPage.jsx`), plus link pe sign-up.
- E2E: `tests/e2e/gdpr.spec.js` (export, 401 fără sesiune, pagini publice).

**Decizii:**
- Fără banner de cookie-uri: folosim doar cookie-uri strict necesare (sesiune, preferințe). Textul o spune explicit și promite consimțământ dacă apar altele.
- Textele legale sunt schițe: operatorul, contactul, găzduirea și retenția backup-urilor sunt `[PLACEHOLDER]`. Trebuie revizuite înainte de lansarea publică (BIZ-002/BIZ-003).

**Învățat / capcane:**
- **Prisma 7: `migrate dev` nu mai rulează `generate`.** După o migrație nouă trebuie rulat `npx prisma generate`, altfel `prisma.<model>` e `undefined` la rulare (build-ul din CI îl rulează, deci acolo nu se vede).
- Limita de sign-up (5/oră/IP) bloca suita e2e la al 6-lea cont. Acum e configurabilă prin `AUTH_SIGNUP_MAX`, setat la 100 doar în `playwright.config.mjs`. În producție rămâne 5.

### #64 INT-001 Import CSV Vivino
**Făcut:**
- `utils/csvImport.js`: parser RFC 4180 (ghilimele, newline în câmp, BOM, `,`/`;`/tab), presetări de coloane per sursă cu `detectSource`/`autoMapColumns`, conversii (tip, numere RO/US, rating 1–5 sau 50–100, mărime sticlă, date) și `buildPreview` cu duplicate față de colecție și în fișier.
- `importWines` / `getImportDuplicateKeys` în actions revalidează cu `WineInputSchema`, normalizează (#120), fac `createManyAndReturn` + `wine_log` într-o tranzacție și acceptă maximum 1000 de rânduri.
- UI: `/wines/import` (`ImportWizard`), cu link din „Adaugă vin”.
- Teste: `tests/unit/csvImport.test.js` + `tests/fixtures/vivino.csv`, e2e `tests/e2e/import.spec.js`.

**Decizii:**
- Maparea rulează în browser, pentru un preview instant fără upload. Serverul revalidează tot, deci clientul nu e de încredere.
- Duplicat = nume + producător + an, comparate fără diacritice. Duplicatele sunt sărite, nu actualizate.
- Formatul exact al exportului Vivino nu e documentat public. Aliasurile acoperă variantele cunoscute, iar maparea se poate corecta manual.

### #65 INT-002 Import CSV CellarTracker
**Făcut:** am adăugat presetul `cellartracker` în `SOURCES`, detectat după coloana `iWine`, cu mapare pentru `Producer`, `SubRegion`/`Appellation`, `Varietal`, `Size`, `Valuation`, `Location`/`Bin`, `BeginConsume`/`EndConsume` și `PScore`. Teste: fixture `tests/fixtures/cellartracker.csv` (tipuri compuse, 375 ml, NV).
**Învățat:** CellarTracker marchează non-vintage cu anul `1001`. `parseYear` acceptă doar anii 1800–2100, deci NV rămâne fără an. Tipurile vin compuse („Rosé - Sparkling”), așa că ordinea regulilor contează: spumant/fortifiat/desert înaintea culorii.

### #123 CI-008 Test de fum în producție
**Făcut:** `scripts/smoke-prod.mjs` (`npm run smoke:prod`, Playwright), cu 10 pași:
1. health + versiunea așteptată (`SMOKE_EXPECT_VERSION`, polling până la 15 min);
2. cont de test `smoke+<ts>@vinerys.test`;
3. vin cu poză (PNG generat cu sharp, verificat că ajunge WebP), 2 × 50 €;
4. dashboard 2 sticle / 100 €;
5. poza se încarcă prin `/api/media`;
6. consum → 1 sticlă / 50 €;
7. link public privat → activ → dezactivat;
8. schimbare parolă;
9. ștergere vin + poza dă 404;
10. ștergere cont, verificat că login-ul nu mai merge.

Curățenia contului rulează în `finally`. Raportul OK/FAIL iese cu cod 0/1, iar la eșec se trimite un POST opțional la `SMOKE_WEBHOOK_URL`. Rulat local pe build-ul de e2e: 10/10 (`SMOKE_SKIP_UPLOAD=1`, fără MinIO).
**Decizii:** fără job programat în Actions. Un workflow nou cere push cu scope-ul `workflow`, iar rularea din GitHub spre serverul de acasă depinde de rețea. Pentru început: manual, după ce Watchtower preia imaginea.
**Next:** după merge, `SMOKE_URL=https://casa-spiridus.go.ro/crama SMOKE_EXPECT_VERSION=<sha> npm run smoke:prod`.

### #104 HOME-003 Vin → mâncare: „Ce gătesc cu el?”
**Făcut:**
- `utils/pairing.js`: `pairingKey`, `pairingPrompt` (răspuns în română, cel puțin un preparat românesc când se potrivește), `normalizePairing` (3 preparate, temperatură 4–22 °C, decantare 0–240 min).
- `generateWithAgents` în `aiProviders`: încearcă agenții pe rând, după prioritate, și întoarce consumul fiecărei încercări.
- `getWinePairing(wineId, { refresh })` cu cache pe `Wine.pairing` + `pairingKey` (migrația `20261012000623_wine_pairing`) și rate limit 20 / 10 min.
- `components/wines/WinePairing.jsx` pe pagina vinului („Ce gătesc cu el?” / „Alte sugestii”, marcat „Generat de AI”).
- `utils/aiUsage.js` (`recordAIUsage`) e comun pentru scanare și pairing.
- Teste: `tests/unit/pairing.test.js`, inclusiv fallback-ul între agenți cu `fetch` simulat.

**Decizii:** cache-ul ține cât timp nu se schimbă identitatea (nume, producător, an, tip, soiuri, regiune). Cantitatea sau ratingul nu îl invalidează. Un agent care eșuează nu blochează: se trece la următorul.
**Învățat:** primul test e2e după `next start` poate depăși timeout-ul de 5 s al `toHaveURL` (server rece). În CI e acoperit de `retries: 1`.

### #55 CELLAR-009 Căutare inteligentă
**Făcut:**
- Migrația `wine_search_trgm`: `CREATE EXTENSION pg_trgm` + indecși GIN trigram pe `name` și `producer`, declarați în schema (`ops: raw("gin_trgm_ops")`), deci CI-ul nu raportează drift.
- `utils/searchQuery.js` (`parseSearchQuery`) traduce „roșii gata de băut sub 150 lei” în filtre (tip, fereastră de consum, preț min/max, an, favorite, trecute de vârf). Restul textului devine căutare fuzzy (`fuzzyWineMatches`): `word_similarity` pe nume/producător plus `LIKE` în regiune, țară, soiuri, arome, asocieri și note. Rezultatele sunt ordonate după relevanță când nu e aleasă altă sortare.
- Model `SavedFilter` (migrația `saved_filters`), acțiunile `getSavedFilters/saveFilter/deleteSavedFilter`, componenta `SavedFilters` în Pivniță, cu placeholder nou în căutare.
- Teste: `tests/unit/searchQuery.test.js`, e2e `tests/e2e/search.spec.js` (greșeală de tastare, limbaj natural, regiune, filtru salvat).

**Decizii:** fără extensia `unaccent`. `translate()` scoate diacriticele românești direct în SQL, iar textul căutat trece prin `foldKey`. „lei”/„€” sunt ignorate, deci prețul se compară cu valoarea salvată (multi-currency = #35).
**Învățat:** în regex-uri cu alternative, variantele lungi trebuie puse primele („trecute de vârf” înaintea lui „trecute”). `pg_trgm` e o extensie „trusted” (PG13+), deci proprietarul DB-ului o poate crea fără superuser.

### #57 SOCIAL-001 Vinerys Wrapped
**Făcut:**
- `utils/wrapped.js` (`buildWrapped`, `wrappedShareText`, funcții pure + teste) și `getWrapped(year)`. Datele vin din `wine_log` CONSUMED (cu `quantityConsumed`) plus vinurile CONSUMED fără log (istoricul vechi, după `consumptionDate`).
- Pagina `/wrapped` (protejată în `proxy.ts`), cu navigare între ani și buton „Distribuie anul tău” (`navigator.share` sau clipboard). Link din Profil.
- E2E `tests/e2e/wrapped.spec.js`.

**Decizii:**
- Topurile sunt ponderate cu numărul de sticle, nu de vinuri.
- „Preferatele” = favorite sau rating ≥ 4.
- Prețul folosit e cel de achiziție, cu fallback pe valoarea estimată.
- Linkul e pus în Profil, nu în navigație, ca să nu intre în conflict cu navigația nouă de pe branch-ul local.

**Rămas:** imaginea „story” generată (OG image) și varianta publică, odată cu „Portretul pivniței” (#94) și designul nou.

### #77 REFACTOR-006 Sentry (opțional)
**Făcut:**
- `utils/errorReporting.js` (`parseDsn`, `buildEvent`, `reportError`) trimite evenimente în format envelope Sentry, compatibil și cu GlitchTip self-hosted. Datele trec prin `redact`, are timeout de 3 s și nu aruncă niciodată.
- `instrumentation.js` (`onRequestError`) loghează structurat și raportează erorile din server components, route handlers și server actions.
- `app/error.jsx` trimite erorile din browser la `/api/client-errors` (validat cu Zod, rate limit 20 / 10 min).
- Variabile noi în `.env.example`: `SENTRY_DSN`, `SENTRY_ENVIRONMENT`.
- Teste: `tests/unit/errorReporting.test.js`. Verificat local cap-coadă: endpoint fals pe portul 9999, envelope-ul ajunge cu `X-Sentry-Auth` corect.

**Decizii:** fără `@sentry/nextjs`. SDK-ul cere `withSentryConfig`, fișiere de config, upload de source maps și adaugă greutate pe Raspberry Pi. Clientul minimal acoperă server + browser + mediu + release. Recomandare: GlitchTip în CasaOS, ca să rămână totul local.
**Rămas:** source maps (numai cu SDK) și erorile din `global-error` (layout-ul rădăcină).

### Lot 2 (12.10) — de ce am continuat
Primul lot a fost planul inițial (15 issue-uri, pentru bugetul „câteva credite”). După merge, utilizatorul a întrebat de ce m-am oprit. Continui cu lotul 2 din `WORKPLAN.md`, pe același branch repornit din `main`.

### #66 INT-003 „Cumpără din nou”
**Făcut:** `utils/reorder.js` (`shouldSuggestReorder`, `reorderLinks`), acțiunea `restockWine(id, { quantity, purchasePrice })`, `components/wines/ReorderCard.jsx` pe pagina vinului. Teste unit + e2e `tests/e2e/reorder.spec.js`.
**Decizii:**
- Pragul e rating ≥ 4 sau favorit: issue-ul spune ≥ 5, dar pe scara 1–5 asta ar exclude aproape tot.
- Recumpărarea reactivează aceeași fișă (sticle noi, status IN_CELLAR), nu creează un vin nou. Rămâne așa până la modelul `Bottle` (#30).

**Învățat — bug găsit de e2e (`de51761`):** `z.coerce.boolean("false")` dă `true`. Formularul trimite `isFavorite` ca text, deci orice vin salvat din formular devenea favorit și nu mai putea fi scos de la favorite prin editare. Bug-ul exista și înainte de #28 (schema era la fel în `actions.js`). De verificat în producție câte vinuri sunt marcate favorite fără să fi fost alese.

### #31 DATA-003 Modelul Tasting
**Făcut:**
- Model `Tasting` (`tasting`): `wineId` cu `SetNull` + `wineName` ca instantaneu, `tastedAt`, `rating`, `occasion`, `people[]`, `food`, `location`, `notes`, `photoUrls[]`, `aromas[]`. `LogAction.TASTED` nou. Migrația `20261012063610_tasting`.
- Acțiuni `getTastings`/`createTasting`/`updateTasting`/`deleteTasting`; aromele și persoanele trec prin normalizatori (#120).
- Pozele merg în folderul `tastings` (whitelist-ul de upload). `releaseImages` numără și referințele din degustări.
- `Wine.rating` se sincronizează cu media degustărilor.
- Exportul GDPR include degustările și filtrele salvate.

**Decizii:**
- Model aditiv: nu schimbă `Wine`, deci decizia mare Wine/Bottle (#30) rămâne deschisă.
- O degustare supraviețuiește ștergerii vinului (jurnalul e al utilizatorului).
- Ratingul vinului e media rotunjită, ca listele, filtrele și Wrapped să meargă fără modificări.

### #49 CELLAR-003 Jurnal de degustare
**Făcut:** `components/wines/TastingJournal.jsx`:
- `TastingForm`: rating cu stele (butoane cu `aria-pressed`), dată, ocazie, cu cine, mâncare, unde, arome, note și o poză din folderul `tastings`;
- lista de degustări, cu ștergere.

Pe pagina vinului apare secțiunea „Jurnal de degustare”. Pagina `/tastings` (protejată) arată toate degustările, cu numărul lor și ratingul mediu; are link din Profil. E2E `tests/e2e/tastings.spec.js` verifică adăugarea, aromele canonice („vanilla” → „vanilie”), pagina `/tastings` și ștergerea.
**Decizii:** în UI e o singură poză per degustare, pentru simplitate pe mobil; modelul acceptă 6. Nota de degustare AI (`Wine.tastingNotes`) rămâne separată de notele personale din jurnal, cum cerea DATA-REPORT.

### #106 HOME-005 „Deschide sticla” + follow-up
**Făcut:**
- `utils/followUp.js` (`pendingFollowUps`): o consumare din ultimele 7 zile, mai veche de N ore, fără degustare pentru același vin din ziua consumului.
- `getFollowUps({ wineId, minAgeHours })`.
- Pe pagina vinului, după „Consumă o sticlă”, jurnalul se deschide cu „Ai deschis o sticlă … Cum a fost?”.
- În Pivniță, `FollowUpBanner` arată sticlele deschise cu cel puțin 12 h în urmă. „Nu acum” se ține minte în `localStorage`, citit cu `useSyncExternalStore`, fără setState în efect.
- Teste unit + e2e `tests/e2e/followup.spec.js`.

**Decizii:** fără tabel de „dismiss” în DB. Banner-ul dispare singur când notezi degustarea sau după 7 zile. „Consum cu un tap din recomandare” ține de ecranul Acasă de pe `feat/phase-2-design`; aici e acoperit pe pagina vinului.
**Învățat:** rulat complet, e2e-ul local are uneori eșecuri de timing când mașina e încărcată (o rulare de 1,5 min a picat 3 teste). Rerulate de două ori, trec 17/17. În CI e `retries: 1`.

### #61 SOCIAL-005 Badge-uri și provocări
**Făcut:** `utils/badges.js` (`BADGES`, `evaluateBadges`, `nextChallenge`) și `getBadges()`: două interogări SQL agregate, cu sticlele consumate luate din `wine_log` plus istoricul vechi. `components/profile/BadgeGrid.jsx` pe Profil, cu `progressbar` accesibil. Teste unit + e2e `tests/e2e/badges.spec.js`.
**Decizii:**
- Badge-urile se calculează mereu din date, nu se salvează. Nu trebuie migrare, iar progresul nu se poate desincroniza. Data obținerii lipsește; se poate adăuga cu un `BadgeAward` când vin notificările (#53).
- „Toate DOC-urile din România” e aproximat prin regiunile românești până la RO-002 (#63).

### #52 CELLAR-006 Planificator de consum
**Făcut:** `utils/planner.js`:
- `drinkWindow`, cu fallback pe anii din `agingPotential`, pe care HOME-001 îl cerea și el;
- `spreadBottles`: distribuție uniformă, sau ciclică dacă sunt mai multe sticle decât ani;
- `buildPlan`: orizont de 10 ani; depășitele intră în anul curent; „mai târziu” pentru ce trece de orizont; „fără fereastră” separat.

`getConsumptionPlan()` și pagina `/planner` (protejată, link din Profil): grafic pe ani, apoi secțiuni pe ani cu statusul fiecărui vin (trecut de vârf / ultimul an / în fereastră). Teste unit + e2e `tests/e2e/planner.spec.js`.
**Decizii:** planul e calculat la fiecare afișare, nu salvat. Alocarea manuală a sticlelor pe ani („assign bottles to years”) cere sticle individuale, deci vine cu modelul `Bottle` (#30).

### #48 CELLAR-002 QR pentru fiecare sticlă
**Făcut:**
- `utils/qr.js` (`bottleUrl`, `qrSvg` cu pachetul `qrcode` 1.5.4, corecție M).
- Pagina de printat `/wines/[id]/labels` (`?count=N`, CSS `@media print`, `PrintButton`), link „Etichete QR” pe pagina vinului.
- Pagina de scanare `/q/[id]` (protejată), cu `QuickConsume`: un tap = o sticlă consumată, apoi „Notează cum a fost” spre jurnal (#106).
- Teste unit + e2e `tests/e2e/qr.spec.js`.

**Decizii:**
- QR-ul e per vin până la modelul `Bottle` (#30). Atunci URL-ul devine `/q/<bottleId>`, iar `/q/<wineId>` rămâne compatibil.
- Pe `/q`, scanarea ține loc de confirmare, deci consumul e fără al doilea click (spre deosebire de butonul din pagina vinului).

**Învățat:** cu `loading.jsx`, `notFound()` dintr-o pagină trimisă în flux întoarce status 200 cu conținutul 404. Testele verifică conținutul, nu statusul.

### #87 AI-012 AI găzduit: chei de platformă + cote
**Făcut:**
- `utils/platformAI.js` (`platformAgents` din `PLATFORM_AI_AGENTS`, `quotaFor`, `chooseAgents`, `quotaMessage`, `monthStart`).
- `ai_usage.source` (`byo`/`platform`), cu migrația `ai_usage_source` și un index nou. `platformRequestsThisMonth` numără requestId-uri distincte.
- `/api/ai-scan` și `getWinePairing` aleg agenții: întâi cei proprii, apoi platforma cât mai e cotă. Peste cotă dau 429 (scan) sau mesaj de eroare (pairing), cu sugestia de a adăuga o cheie proprie.
- Cardul „Consum AI” arată „Scanări incluse luna asta: X / 20”.
- `.env.example` documentat. Teste: `tests/unit/platformAI.test.js`.

**Decizii:**
- Cheile platformei stau în env, nu în DB: nu sunt ale unui utilizator, iar rotația se face din CasaOS.
- Cotele sunt pe rol (ADMIN nelimitat) până la planurile Free/Pro (#112).
- Hit-urile din cache-ul de scanări (#43) nu consumă cotă, pentru că verificarea cache-ului e înaintea alegerii agenților.

### #84 ARCH-008 API REST /api/v1 (+ parte din #27)
**Făcut:**
- Refactor `1a7d535`: `server/wines.js` (listă/căutare, CRUD, consum, statistici, cu `userId` explicit) și `server/media.js`. Actions devin wrapper-e subțiri. Aici apoi `server/tastings.js`.
- `bearer()` în better-auth: tokenul vine în headerul `set-auth-token` la sign-in/sign-up.
- `server/api.js` (`apiRoute`: autentificare cookie sau bearer, rate limit 120/min, `readJson` cu Zod).
- Rute: `GET /me`, `GET|POST /wines`, `GET|PATCH|DELETE /wines/:id`, `POST /wines/:id/consume`, `GET|POST /wines/:id/tastings`, `GET /wines/:id/pairing`, `GET /stats`, `GET /openapi.json` (OpenAPI 3.1, `server/openapi.js`).
- E2E `tests/e2e/api-v1.spec.js`, într-un context fără cookie-uri, doar cu `Authorization: Bearer`: CRUD, normalizare, căutare, consum peste stoc (400 VALIDATION), degustare care propagă ratingul, pairing fără agenți (400 clar), statistici, 401 fără token. Unit: `tests/unit/openapi.test.js` (toate `$ref`-urile există).

**Decizii:**
- PATCH schimbă doar câmpurile trimise efectiv; valorile implicite din schemă nu suprascriu datele.
- Erorile au același format ca restul API-ului (`error`, `code`, `requestId`).
- `bottles` vine cu modelul `Bottle` (#30).

**Învățat:** `headers()` din `next/headers` include și `Authorization`, deci acțiunile existente care citesc sesiunea (ex. `getWinePairing`) merg și cu bearer token.

### #35 DATA-007 Multi-currency
**Făcut:**
- Migrația `currency`: `Wine.currency` și `User.currency`, implicit EUR, deci datele existente rămân corecte.
- `utils/currency.js` (`CURRENCIES`, `convert`, `formatMoney` cu `Intl` + `narrowSymbol`, `parseEcbXml`, `sumInCurrency`) și `server/fx.js` (`getRates`: BCE zilnic, cache 12 h, cache de eșec 30 min, fallback `FX_RATES_JSON`).
- `dashboardStats` însumează pe monede și convertește în moneda utilizatorului; ce nu se poate converti apare în `unconvertedValue`, nu e ignorat în tăcere. `getAdvancedStats` (prețuri) și Wrapped convertesc la fel.
- UI: select de monedă în formularul de vin (implicit moneda din Setări), cardul „Monedă” în Setări, toate `€` hardcodate înlocuite cu `formatMoney`.
- Exportul CSV are coloana „Monedă”, iar copertei PDF îi arată totalul pe monede.
- Teste: `tests/unit/currency.test.js` și e2e `tests/e2e/currency.spec.js` (RON → „150 lei” pe dashboard).

**Decizii:**
- Prețul se păstrează în moneda originală și se convertește doar la afișarea agregatelor (issue: „păstrarea monedei originale”).
- Cursurile vin de la BCE, care include RON, fără cheie API.

**Învățat:**
- CLDR `ro` afișează codul („100 EUR”). Cu `currencyDisplay: 'narrowSymbol'` iese „100 €” / „1.235 lei”.
- În containerul cloud, serverul nu ajunge la BCE, deci e2e-ul acoperă degradarea fără cursuri.

### #46 AI-011 Profil de gust
**Făcut:**
- `utils/tasteProfile.js`: `likeSignal` (rating și degustări pe scara -1…+1, favorit 0.8, ≥ 2 sticle consumate 0.3), `featuresOf` (tip, soiuri, țară, regiune, categorii de arome din vocabularul #120), `buildTasteProfile` (top + „de evitat”, `confident` de la 5 vinuri), `predictPreference` (sigmoid, plus motive în care soiul/regiunea au prioritate față de tip), `similarWines` (Jaccard ponderat).
- `server/taste.js` (`winesWithSignals`, `tasteProfileFor`, `similarInCellar`).
- Card „Profilul tău de gust” pe Profil și secțiunea „Asemănătoare din pivniță” pe pagina vinului.
- Teste unit + e2e `tests/e2e/taste.spec.js`.

**Decizii:** fără model ML. Cu zeci de vinuri, un scor pe trăsături e explicabil („pentru că îți place Fetească Neagră”) și nu are nevoie de antrenare. Același profil îl folosesc și „Mâncare → vin” (#105) și Sommelierul (#36).

### #105 HOME-004 Mâncare → vin: „Ce gătesc azi?”
**Făcut:**
- `utils/foodToWine.js`:
  - `urgencyScore`: trecut 1 > ultimul an 0.9 > spre final > abia intrat > tânăr 0.15;
  - `heuristicMatch`: cuvintele preparatului în `foodPairing`, cu rădăcini comune;
  - `pairingCandidates`, `foodToWinePrompt`;
  - `normalizeFoodPicks`: elimină id-urile inventate, deci AI-ul nu poate recomanda vinuri care nu sunt în pivniță;
  - `rankPicks`: potrivire × (0.6 + 0.4 urgență) × (0.9 + 0.2 gust).
- Acțiunea `suggestWinesForDish`: AI dacă există agenți sau cotă (`resolveTextAgents`, comun cu pairing-ul), altfel asocierile salvate. Dacă AI-ul eșuează, cade tot pe asocieri.
- UI: pagina `/pairing` (protejată), cu exemple; link din Pivniță și din Profil.
- Importul CSV mapează și „Asocieri gastronomice” (exportul Vinerys), deci exportul și importul sunt simetrice pentru acest câmp.
- Teste unit + e2e `tests/e2e/dish.spec.js`.

**Decizii:** varianta fără AI contează: `foodPairing` e completat la 100% de scanare (DATA-REPORT), deci funcționează și pentru cine nu are chei. Urgența ordonează și în interiorul ferestrei, cum cerea raportul de date.

### #37 AI-002 Tool-uri AI pentru interogarea colecției
**Făcut:** `server/sommelierTools.js` cu `SOMMELIER_TOOLS`:
- `searchWines(query?, type?, maxPrice?, inCellarOnly?, limit?)`, peste `listWines` (fuzzy + limbaj natural din #55);
- `getWine(id)`;
- `getAvailableBottles(type?, limit?)`, ordonate după `urgencyScore`;
- `getUserPreferences()`, din profilul de gust #46.

Plus `describeTools()` (textul pentru prompt) și `runTool(userId, name, args)` (validare Zod; erorile devin mesaje, nu excepții). Teste unit pentru validare. Verificat ad-hoc pe DB-ul local: căutare, detalii, izolare (alt utilizator primește „Acces interzis”), preferințe.
**Decizii:** protocol JSON propriu în loc de tool calling nativ. Agenții pot fi Gemini, Claude sau OpenAI-compatibil, fiecare cu alt format; un singur protocol text merge cu toți și cu ensemble-ul existent. Rezultatele sunt compacte (fără URL-uri de imagini sau ID-uri interne inutile), ca promptul să rămână mic.

### #36 AI-001 Sommelier conversațional
**Făcut:**
- `server/sommelier.js`:
  - `sommelierPrompt`: reguli „nu inventa vinuri”, prioritate pentru cele urgente, limita de preț și tipul cerut, plus tool-urile și conversația;
  - `parseSommelierReply`;
  - `seenWines`;
  - `runSommelier` (maximum 4 apeluri de tool, apoi răspuns forțat; erorile tool-urilor ajung la model ca rezultat).
- Acțiunea `askSommelier` (validare Zod a istoricului, rate limit, agenți proprii sau platforma cu cotă, `ai_usage` cu `operation: 'sommelier'`).
- UI `/sommelier` (`SommelierChat`, `role="log"`, întrebări de pornire, chip-uri cu vinurile recomandate). Linkuri din Pivniță și Profil. `POST /api/v1/sommelier` + OpenAPI.
- Teste unit (bucla cu generator și tool-uri simulate) + e2e (fără agenți: mesaj clar).
- **Verificat cap-coadă:** server local cu `PLATFORM_AI_AGENTS` spre un LLM fals OpenAI-compatibil. Modelul cere `getAvailableBottles`, tool-ul citește DB-ul real, iar răspunsul conține doar vinul real (id-ul inventat e eliminat). `ai_usage` are 2 linii `sommelier/platform`.

**Bug reparat pe drum:** `callProviderWithModel` respingea modelele marcate fără suport de imagini și pentru cererile doar text. Acum verificarea se face doar când se trimite o imagine.
**Decizii:** istoricul conversației stă în browser și se trimite la fiecare întrebare (maximum 20 de mesaje). Nu e nevoie de tabel până nu se cere continuarea pe alt dispozitiv.

### #54 CELLAR-008 Istoric de preț și ROI
**Făcut:**
- Model `WineValuation` (`wine_valuation`, migrația `wine_valuation`, cu backfill SQL: 52/52 de vinuri cu valoare primesc punctul inițial, la data adăugării vinului). `recordValuation` rulează în `createWineForUser` / `updateWineForUser` (doar la schimbarea valorii sau monedei), iar importul CSV scrie valorile în aceeași tranzacție.
- `utils/valuation.js` (`roi`, `formatRoi`, `portfolio`, `sparklinePath`) și `server/valuation.js` (`valueReportFor`, convertit în moneda utilizatorului, #35).
- UI: secțiunea „Valoare în timp” pe pagina vinului (SVG cu `aria-label`), pagina `/value` și `/value/report` (printabil / „Salvează ca PDF”, cu notă că valorile sunt estimări).
- Teste unit + e2e `tests/e2e/value.spec.js`.

**Decizii:**
- Nu există o sursă publică gratuită de prețuri de piață, deci istoricul se construiește din valorile introduse sau sugerate de AI.
- ROI-ul folosește doar vinurile care au și preț, și valoare; celelalte sunt numărate separat.

**Învățat:** primul test e2e avea aritmetica greșită (+52% în loc de +31%), nu codul. Verifică valorile așteptate de mână înainte să ajustezi codul.

### #59 SOCIAL-003 Wishlist și liste publice
**Făcut:**
- Modelele `WineList` (`kind`: WISHLIST / RECOMMENDATIONS / GIFTS, `isPublic`, `shareId` aleator) și `WineListItem` (vin din pivniță sau text liber, notă, link, `reservedBy` / `reservedAt`, `purchased`). Migrația `wine_lists`.
- `server/lists.js` și `schemas/list.js`. Acțiunile `getLists/saveList/removeList/addToList/removeFromList/toggleListItemPurchased`, plus `reserveGift`: publică, cu rate limit pe IP, unde prima rezervare câștigă (`updateMany` condiționat de `reservedAt: null`).
- UI: `/lists` (`ListsManager`: creare, publicare, link copiabil, elemente, bifă „cumpărat”) și pagina publică `/l/[shareId]` (noindex, buton „Îl dăruiesc eu”). Link din Profil. Exportul GDPR include listele.
- E2E `tests/e2e/lists.spec.js`: listă de cadouri publică, rezervare din alt browser, numele nu apare nici la vizitator, nici la proprietar.

**Decizii:** numele celui care rezervă se păstrează, dar nu e afișat nimănui, inclusiv proprietarului, pentru surpriză. Poate fi arătat după o dată aleasă, într-o versiune viitoare.

### #53 CELLAR-007 Notificări push
**Făcut:**
- Modelele `PushSubscription` și `NotificationLog` (unic pe `userId + key`, ca rezumatul să plece o singură dată pe lună). Migrația `push_notifications`.
- `utils/digest.js` (`buildDigest`: mesaje românești, link spre vin când e unul singur, altfel spre `/planner`) și `server/push.js` (`sendToUser`: șterge abonamentele 404/410; `sendMonthlyDigests`).
- Rute: `/api/push/subscribe` (GET cheia publică, POST, DELETE) și `/api/cron/digest` (Bearer `CRON_SECRET`, comparat în timp constant).
- `public/push-sw.js` (doar `push` + `notificationclick`). `ServiceWorkerRegister` îl păstrează și curăță în continuare restul.
- Cardul „Notificări” din Setări (`PushSetting`), cu stări pentru browser fără suport, server neconfigurat, activ și inactiv.
- Teste: unit pentru digest, e2e pentru dezactivarea fără VAPID și autorizarea cron-ului. Ad-hoc pe DB: trimitere, ștergerea abonamentului expirat, fără dublură în aceeași lună.

**Decizii:**
- Service worker separat pentru push, fiindcă `sw.js` e dezînregistrat intenționat (cache-uri private, B13) până la PWA-001.
- Cron extern în loc de un scheduler în aplicație: containerul rulează o singură instanță, iar CasaOS/crontab e mai simplu și vizibil.

**De făcut de utilizator:** `npx web-push generate-vapid-keys`, apoi `VAPID_*` + `CRON_SECRET` în CasaOS și un cron lunar cu `curl` (comanda e în `.env.example`).

### #107 HOME-006 Plan de weekend
**Făcut:**
- `utils/weekendPlan.js`:
  - `weekendStart`: vinerea curentă sau cea trecută, în weekend;
  - `weekKey`;
  - `buildWeekendPlan`: scor 0.7 urgență + 0.3 gust, cel mult două vinuri de același tip, mâncare din `foodPairing[0]`, temperatură;
  - `weekendNotification`.
- `server/push.js` (`weekendPlanFor`, `sendWeekendPlans`); cron-ul acceptă `?kind=weekend`.
- `WeekendPlan` pe `/sommelier` („Planul weekendului”, după machetă) și pe `/planner`.
- Teste unit + e2e (planner, cron weekend).

**Decizii:**
- Fără AI: planul trebuie să apară instant și gratuit la fiecare deschidere.
- „Planul construit din conversație” (comentariul din issue) poate veni ca tool al Sommelierului (`setWeekendPlan`) când se salvează planul.

**Învățat:** pentru date în fusul orar local se folosește formatul local, nu `toISOString()`, care mută ziua în fusurile din fața UTC.

### #42 AI-007 Adăugare vocală

- **Făcut:** `utils/voiceParse.js` (parser euristic + prompt + `mergeVoiceResult`), acțiunile `parseWineText` / `quickAddWine`, componenta `VoiceAdd` pe `/wines/add`. Teste: 7 unit, 1 e2e (`voice.spec.js`).
- **Decizii:** recunoașterea vocală rulează în browser (Web Speech API, gratuit, fără upload audio). Pe server ajunge doar textul. Cu AI, câmpurile invalide sau lipsă din răspuns se completează din euristică. Fără AI, se folosește doar euristica. Salvarea cere confirmare.
- **Învățat:** `getByLabel('An')` prinde și eticheta „Tip”, fiindcă textul ei include opțiunile („Spumant”), deci testul folosește `exact: true`. Prefixele „Crama/Cramele/Domeniul” trebuie potrivite indiferent de majusculă.
- **Next:** #38 (poză cu mâncarea → vin).

### #38 AI-003 Pairing invers din fotografie

- **Făcut:** `generateWithAgents` acceptă `image` și păstrează doar agenții cu imagini. Am adăugat `dishFromPhotoPrompt` / `normalizeDish`, acțiunea `identifyDishFromPhoto`, `utils/imageResize.js` și butonul din `DishPairing`. Teste: 4 unit (`dishPhoto.test.js`), 1 e2e.
- **Decizii:** poza nu se salvează. Se recunoaște doar felul de mâncare, iar recomandarea refolosește fluxul text (o singură logică de potrivire). Consumul intră în cota de scanări, fiindcă e un apel cu imagine. `resolveTextAgents` a devenit `resolveAgents(userId, kind)`.
- **Învățat:** micșorarea în browser ține poza sub limita implicită de 1 MB a server actions. Next are propriul `role=alert` (route announcer), deci testele caută după text.
- **Next:** #44 (progres SSE la scanare).

### #44 AI-009 Progres scanare prin SSE

- **Făcut:** `utils/sse.js` (răspuns stream + parser incremental), `onProgress` în `analyzeWineLabelEnsemble`, rută `/api/ai-scan` cu `runScan(onProgress)` + variantă SSE, `utils/scanClient.js` (`scanLabel`, `progressLabel`), integrat în `ScanLabelButton` și `AddWineFAB`. Teste: 7 unit (`scanProgress.test.js`), 2 e2e (`scan.spec.js`).
- **Decizii:** SSE doar la cerere (`Accept`), deci contractul JSON rămâne neschimbat. Header-ul `X-Accel-Buffering: no` oprește nginx să țină evenimentele în buffer. Dacă clientul închide conexiunea, scanarea continuă pe server, ca să se salveze cache-ul și consumul.
- **Învățat:** un `const body` din handler intra în conflict cu destructurarea rezultatului, așa că variabila a devenit `scan`. Un stream fără eveniment `result` înseamnă conexiune întreruptă și primește un mesaj explicit.
- **Next:** #78 (accesibilitate).

### #78 REFACTOR-007 Accesibilitate

- **Făcut:** `tests/e2e/a11y.spec.js` (axe-core, 15 ecrane + test de tastatură). Am corectat 150+ noduri cu probleme: contrast (un script schimbă doar proprietatea `color`, sare peste `::placeholder`/`disabled` și peste PDF-ul alb din export), etichete asociate (22 de câmpuri în `WineForm`), `select`-uri fără nume, link în text fără subliniere. Am adăugat `globals.css` (body deschis, `:focus-visible`, skip link, reduced motion), Navbar (`aria-current`, `aria-expanded`, Escape, `inert`), `<main>` imbricate devenite `<div>` și elemente clickabile devenite butoane.
- **Decizii:** pragul α = 0,6 pentru text secundar (minimul calculat e 0,51, rămâne marjă pentru fundaluri semi-transparente). Badge-urile blocate au chenar punctat în loc de opacitate (opacitatea strica contrastul). Testul axe rulează în CI, deci orice regresie de contrast pică build-ul.
- **Învățat:** body-ul moștenea `color: rgb(0,0,0)` din template-ul Next, de aceea componentele noi fără culoare explicită aveau text negru invizibil (setări monedă, push). `openWine` cere să fii pe `/wines`.
- **Next:** checkpoint 8, PR + merge lot 3+4.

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

**Decizii (D13):** Acasă urmează macheta. Scorul de urgență intră acum, într-o primă versiune, nu în Faza 3. Graficele vechi trec pe o pagină separată.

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

**Decizii (D12):**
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
- Suita e2e creează mai multe conturi decât limita de înregistrare (5/oră). `AUTH_SIGNUP_MAX` o mărește doar pe serverul de e2e; în producție rămâne 5.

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

---

## 2026-10-07 — DATA-009 raport de completitudine + merge blocat de GitHub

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
