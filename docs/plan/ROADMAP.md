# Vinerys — Roadmap

> Plan viu. Se actualizează după fiecare step: bifează `[x]`, schimbă statusul, notează în `JOURNAL.md`.
> Status: `⬜ neînceput` · `🟨 în lucru` · `✅ gata` · `⏸️ amânat` · `❌ renunțat`

## Viziune

Vinerys devine **pivnița digitală + sommelierul personal**: arată ce sticle trebuie băute curând și cu ce mâncare se potrivesc.
Merge pentru colecția de acasă și poate crește în produs comercial (B2C freemium → crame → restaurante),
multi-limbă și, la final, aplicație mobilă în App Store / Google Play.

## Principii de lucru

1. **Pași mici, verificabili.** Fiecare step se termină cu ceva funcțional și o intrare în `JOURNAL.md`.
2. **Fundația înaintea fațadei.** Bug-uri → arhitectură → design → feature-uri → business → mobile.
3. **Gândit de la început pentru viitor.** Multi-limbă, multi-pivniță (acasă/restaurant/cramă) și API reutilizabil de aplicația mobilă.
4. **Uzul personal e primul client.** Fluxul „Ce bem diseară?” trebuie să fie excelent pentru noi înainte să-l vindem.

---

## Faza 0 — Stabilizare și curățenie  `✅` (0.4 gata pe 12.10, PR #124)

Obiectiv: aplicația actuală funcționează corect și sigur; avem plasă de siguranță (CI, teste) pentru refactor.
Detalii probleme: vezi `AUDIT.md`.

### 0.1 Bug-uri critice `✅` (testat la rulare 2026-10-07; GitHub #1–#5)
- [x] Consum sticlă: server action cu tranzacție + `WineLog` (înlocuiește ruta Clerk stricată) — B1
- [x] Șterge `app/api/wines/*` (cod Clerk mort) — B2
- [x] Schimbare parolă prin `auth.api.changePassword` cu headers — B3
- [x] Calcul corect „Valoare colecție” (× cantitate, doar `IN_CELLAR`) — B4
- [x] Scriere `WineLog` la create/update/delete/favorite — B5

### 0.2 Securitate `✅` (GitHub #6–#14; trimiterea emailurilor așteaptă contul Brevo)
- [x] Colecție publică opt-in: toggle + regenerare link — B6
- [x] Escaping HTML în export PDF — B7
- [x] MinIO: fără credențiale default, whitelist pentru `folder`, ștergere imagini la delete — B8
- [x] Migrare `aiApiKey` plaintext → `AIAgent` criptat, apoi drop coloană — B9
- [x] Rate limiting (auth, ai-scan, upload) — B10
- [x] Procesare imagini cu sharp (WebP, fără EXIF, thumbnails) — SEC-004, tras din 1.3
- [x] Reset parolă + verificare email prin SMTP generic (Brevo) — B10
- [x] Ștergerea celor 23 imagini orfane (44 MB; copie în `../vinerys-backups/orphan-images-20261007/`)

### 0.3 Calitate și CI `✅` (GitHub #16–#21, #79–#83)
- [x] **DB locală pentru dev** (docker-compose.dev.yml + seed): acum `.env` pointează la DB-ul de producție — B15
- [x] Redenumire pachet, README real, `.env.example`
- [x] ESLint flat config (Prettier amânat)
- [x] Vitest: 58 teste (escape, rateLimit, stocare, media, aiSecrets, SSRF, consensus AI); scorul de urgență vine cu HOME-001
- [x] Playwright: 8 teste e2e pe DB dedicat
- [x] CI: lint + typecheck + unit + migrații + drift + e2e **înainte** de build Docker (tag `staging` amânat: deocamdată poarta de calitate e suficientă)
- [x] `prisma migrate deploy` automat la pornirea containerului
- [x] Health check care verifică și DB-ul (+ `version`)
- [x] Migrație baseline `wine_log` (tabela lipsea din istoricul de migrații)

### 0.4 Observabilitate `✅` (#76, #77, #75, #123)
- [x] Logging structurat (logger propriu JSON, fără pino) + raportare erori Sentry/GlitchTip opțională (`SENTRY_DSN`)
- [x] Erori standard (`AppError`, `withApiHandler`, requestId)
- [x] Test de fum în producție (`npm run smoke:prod`)

---

## Faza 1 — Fundație arhitecturală  `🟨`

Obiectiv: structura care susține design nou, multi-limbă, business și mobile fără rescrieri ulterioare.

### 1.1 Strat de servicii + API `🟨` (scheme Zod comune gata, #28)
- [x] `server/` cu servicii pe domenii: wines, tastings, media, fx, api (12.10); cellars, cellarMap, lots, lists, taste, sommelier, valuation (09.12); **stats** (Acasă, Pivniță, statistici avansate, Wrapped, badge-uri, follow-up, planificator) și **aiAgents** (agenții AI, consumul, alegerea agenților cu cotă) (10.12)
- [x] Server actions devin wrapper-e subțiri peste servicii: vinuri, degustări, loturi, liste, pivnița comună, harta, statistici și agenții AI (10.12). Acțiunile AI (pairing, „ce gătesc”, bon, vocal, sommelier) păstrează orchestrarea (limită, agenți, consum), cu logica în `utils/` și `server/sommelier*`
- [x] API REST `/api/v1/*` peste aceleași servicii, auth prin bearer token, OpenAPI (#84)
- [x] Migrare JS → TypeScript, **cu `strict: true`** (10.12): tot codul aplicației (`app/`, `components/`, `server/`, `utils/`) e TS/TSX, iar `tsconfig.json` are `strict: true` (verificat de `npm run typecheck`, deci și în CI). Props-urile vin din funcțiile care produc datele (`import type`), declarații locale minime pentru `qrcode` / `web-push` în `types/`. Rămân JS doar `utils/normalize.js` și `utils/aiSecrets.js` (cu JSDoc, importate de scripturile Node din `scripts/`) și re-exportul `utils/appPath.js`; testele (`tests/**/*.js`) rămân JS.

### 1.2 Model de date nou `🟨`
- [x] `Cellar` (tip: `HOME` / `VENUE` / `WINERY`) + `CellarMember` (roluri: owner/editor/viewer) + `CellarInvite`: pivnița comună (D15, branch `feat/shared-cellar`)
- [~] Separare `Wine` / loturi / `Tasting`: `Tasting` gata (#31, aditiv); **loturi de cumpărare** gata (#30, D14, branch `feat/wine-lots`): model `WineLot` + backfill, sincronizare la orice scriere, „Cumpărături” pe pagina vinului, costul și ROI-ul din Valoare pe loturi, loturile în exportul GDPR și în API-ul v1
- [~] Istoric: `wine_log` primește autorul (`actorId`) și `MOVED`; „Istoric” pe pagina vinului, cu autorul în pivnița comună (09.12). „Achiziții pe 12 luni” vine din loturi (recumpărările se văd, 10.12); Wrapped și badge-urile citesc consumul din istoric
- [x] Migrare date existente fără pierderi + script de verificare: backfill-ul loturilor e în migrație; `scripts/verify-data.mjs` (`npm run db:verify`, în imagine: `docker exec vinerys-app node scripts/verify-data.mjs`) verifică doar prin citire stocul față de loturi, legăturile între conturi (loturi, degustări, hartă), locașurile din raft și pivnița comună; ieșire 1 la erori (10.12)
- [x] Normalizare și vocabulare canonice: țări, locații, arome, culoare derivată — DATA-010 (#120)

### 1.3 Pipeline imagini `✅` (făcut în Faza 0, 0.2)
- [x] `sharp`: resize + WebP + thumbnail la upload (SEC-004)
- [x] Imaginile se servesc doar prin proxy-ul Next (`/api/media`); policy-ul public de pe bucket se scoate după deploy
- [x] Curățare imagini orfane (scriptul `images:orphans`, plus ștergerea la delete)

### 1.4 Multi-limbă (i18n) `✅` (RO + EN complet pe 08.12, branch `feat/i18n`; API-ul v1 rămâne în română)
- [x] `next-intl` 4.16 fără prefix în URL (aplicația stă sub `/crama`), limbi **RO + EN** (`utils/locale.js`, `messages/*.json`, test de paritate a cheilor)
- [x] Extragere texte hardcodate în fișiere de mesaje: toate ecranele (în afară de `/design`, pagină internă). Paginile legale au câte o versiune pe limbă. Textele românești au rămas identice (teste de echivalență pentru urgență, maturitate, scanare)
- [x] Formatare locală: monedă per utilizator (#35, `formatMoney` cu Intl); datele, lunile și numerele în limba curentă (`Intl` / `getFormatter`)
- [x] Enum-uri traduse (tip, status, culoare, teme, badge-uri); **AI răspunde în limba utilizatorului** ✅ (Sommelier, pairing, scanare, „Ce gătesc azi?”); erorile din acțiuni și validările zod ✅ (traduse la ieșirea din acțiuni; API-ul v1 rămâne în română)
- [x] Selector limbă în Setări (pe cont + cookie, `LocaleSync` pe dispozitive noi, emailurile urmează limba contului); **detecția din browser pornită**: cookie → Accept-Language → română; contul nou salvează limba în care a fost creat (`databaseHooks.user.create`)
- [x] Notificările programate (rezumat lunar, planul de weekend) în limba contului; emailurile tranzacționale o foloseau deja

### 1.5 AI găzduit `⬜`
- [x] Chei de platformă + cote per utilizator (#87)
- [x] BYO keys rămâne opțiune avansată (agenții AI din Setări)
- [ ] Decupare automată sticlă/etichetă din fotografie + paletă pe vin — AI-014 (#121)
- [x] Cache după hash imagine (#43); baza canonică de vinuri rămâne la modelul de date nou
- [x] Structured outputs native unde providerul suportă (10.12): mod JSON nativ — Gemini `responseMimeType: application/json`, OpenAI-compatibile `response_format: json_object`; Claude rămâne pe prompt. Doar pentru agenții fără `structuredOutput: false`; un 400 la parametru se reîncearcă fără el, iar modelul e ținut minte. Fără scheme stricte: forma rămâne în prompt și în normalizatoare
- [x] Tracking cost per agent / per utilizator (#88)

---

## Faza 2 — Design system și restilizare  `✅` (toate ecranele pe tokeni și fișierele mari sparte, 07–08.12)

Obiectiv: aplicația arată **deosebit** și e ușor de folosit, în special pe telefon.

> **Cerință cheie (utilizator):** designul trebuie să fie *deosebit* și **construit pe baza datelor** pe care le avem.
> Nu facem doar un UI frumos. Fiecare vin, sticlă și pivniță își generează propria identitate vizuală din datele ei.
> Machetele se fac cu date reale din pivniță, nu cu lorem ipsum.

### 2.0 Inventar date → vizual `🟨` (raport de date gata: `DATA-REPORT.md`)
Pentru fiecare câmp din model decidem cum devine vizual:

| Date | Idee vizuală |
|---|---|
| `type` / `color` | Culoarea reală a vinului (rubiniu, pai, somon, chihlimbar) ca accent pe card, nu o culoare generică de categorie |
| Imagine etichetă | Paletă extrasă automat din etichetă → fundalul și gradientul fiecărui card sau pagină de vin |
| `drinkFrom` / `drinkUntil` / `vintage` | Curbă de maturitate (tânăr → vârf → declin) cu marcaj „azi”, plus un inel de urgență pe card |
| `quantity` / `bottleSize` | Siluete de sticle (0.375 → 6L) desenate la scară. Stocul se vede ca un „raft” |
| `aromaProfile` | Roată de arome generată (fructe, flori, condimente, lemn, pământ) cu intensități |
| `country` / `region` | Hartă cu regiunile din colecție și o „amprentă geografică” a pivniței |
| `grapeVarieties` | Constelație sau bule cu soiurile, dimensionate după numărul de sticle |
| `rating` + `Tasting` | Timeline de degustări cu poze de la masă, sub forma unui jurnal vizual |
| `purchasePrice` / `estimatedValue` | Sparkline cu valoarea în timp și un indicator de câștig |
| `cellarLocation` | Harta fizică a pivniței (rafturi), cu sticlele colorate după urgență |
| Pivnița întreagă | „Portretul pivniței”: o compoziție generativă unică per utilizator (tipuri, țări, vârste), folosită și pe pagina publică și în Wrapped |
| Ora / sezonul | Ecranul Acasă se adaptează: seara „Ce bem diseară?”, vara rosé/alb în față, iarna roșii structurate |

### 2.1 Direcție vizuală `✅` (D1: teme de ales pe structura D, implicit A)
- [x] Machete construite pe datele reale din pivniță (vezi 2.0) pentru 2–3 direcții — [canvas privat](https://claude.ai/artifact/CAJw4MLMmbdk24wmFDwWJQ); Sommelier și Scanare se fac în direcția aleasă — (A „Cramă de noapte”, B „Etichetă editorială”, C „Modern minimal”) pe 5 ecrane: Acasă, Pivniță, Detaliu vin, Sommelier, Scanare
- [x] Încă două direcții, mai moderne (08.10): D „Sticlă lichidă” (sticlă translucidă, aură în culoarea vinului, meniu plutitor) și E „Bento” (plăci colorate, cifre mari)
- [x] Alegere direcție → D1 (08.10): toate direcțiile devin **teme de ales**, structura ecranelor vine din **D**, tema implicită e **A**
- [x] Sommelier și Scanare pe structura D, în tema A (plus Acasă în tema A); ecranele sunt legate între ele pe canvas
- [x] Desktop (08.10): Acasă, Pivniță cu detaliul alături, Sommelier cu planul săptămânii. Meniul de jos devine bară laterală din sticlă; paginile sunt fluide și se așază pe o coloană la lățime mică

### 2.2 Design system și teme `✅` (DESIGN-011, #122; fundația și componentele de bază sunt gata pe 08.10)
> O singură structură (din D), 5 teme ca seturi de tokeni. O temă schimbă culorile, fonturile, razele, umbrele și textura, nu layout-ul.

- [x] Validare pe desktop (08.10): ecranul Acasă generat în B, C, D, E din același fișier, schimbând doar variabilele. Seturile de tokeni sunt în `docs/design/themes.tokens.json`
- [x] Tokeni semantici (fundal, suprafață, text, accent, culorile vinurilor, raze, umbre, blur) în CSS vars (punct de pornire: `docs/design/themes.tokens.json`, 59 de tokeni pe temă, inclusiv tokeni de componentă `hero-*`, `side-*`, `kpi-*`), mapați în Tailwind v4 `@theme`
- [x] Componente de bază doar pe tokeni, proprii, fără biblioteci noi (`components/ui/`): Button, Card (surface/hero/inset), Chip, Badge, TextField, Sheet (pe `<dialog>` nativ), Tabs (WAI-ARIA, săgeți). Pagina de referință e `/design`, cu toate temele
- [x] De adăugat la nevoie, pe măsură ce refacem ecranele: Toast pe tokeni, Dialog de confirmare, Skeleton (`app/loading.tsx`), Empty state (texte proprii pe fiecare ecran) (ARCH-002 #23). `Select` (nativ, pe tokeni) e gata din 08.10; **confirmarea** e `ConfirmButton` (al doilea tap, 11.12), nu dialog: niciun `window.confirm` nu mai rămâne în aplicație; **toast-urile** (react-hot-toast) sunt pe tokenii temei (11.12)
- [x] Cele 5 teme pe `[data-theme]` (`app/themes.css`, generat din `styles/themes.tokens.json` cu `npm run themes:build`):
  - [x] A „Cramă de noapte” (**implicită**): întunecat, bordo și auriu, Cormorant + Manrope
  - [x] B „Etichetă editorială”: hârtie, Instrument Serif + Plex Mono
  - [x] C „Modern minimal”: Geist, culoarea vine doar din vinuri
  - [x] D „Sticlă lichidă”: sticlă translucidă, aură în culoarea vinului, Onest
  - [x] E „Bento”: plăci colorate, cifre mari, Bricolage Grotesque + DM Sans
- [x] Fonturi prin `next/font` (`utils/fonts.js`); doar A se preîncarcă, celelalte se descarcă doar când tema le folosește. Paginile vechi mai au `@import` de fonturi, care dispar la restilizare
- [x] D: `--blur: none` la `prefers-reduced-transparency` (telefoanele slabe: de evaluat la restilizare)
- [x] Selector de temă în Setări, cu previzualizare reală. Tema se salvează pe cont (`user.theme`, migrarea `20261008121224_user_theme`) și în cookie, iar un script din `<head>` o aplică înainte de afișare. Pe un dispozitiv nou se preia din sesiune (`ThemeSync`)
- [x] Contrast AA pe toate temele: test automat pe 19 perechi × 5 teme (`tests/unit/themes.test.js`)
- [x] Accesibilitate pe ecranele refăcute (07.12, branch `feat/a11y`): zoom permis (fără `maximumScale`), focus vizibil pe accentul temei (≥ 3:1 în toate temele), reflow la 320 px verificat automat, navigare cu tastatura (Sari la conținut, panouri cu Escape)

### 2.3 Navigație și layout `✅` (DESIGN-003, #91 închis pe 08.10)
- [x] Mobil: meniu plutitor jos (structura D): Acasă · Pivniță · [＋] · Sommelier · Profil. Butonul din mijloc deschide panoul „Adaugă o sticlă” (cameră / galerie / manual) și înlocuiește vechiul FAB. Meniul se ascunde în formularul de vin, care are bara lui
- [x] Desktop (≥ 1024 px): bară laterală fixă din sticlă, cu „Adaugă o sticlă”, Setări și profilul jos. Bara de sus veche (`Navbar`) a fost ștearsă
- [x] `/sommelier`: pagină „Vine în curând” (prima pagină pe tokeni), ca locul din navigație să nu ducă nicăieri; e protejată în `proxy.ts`. Înlocuită pe 07.12 de Sommelierul real de pe `main` (#36, #37)

### 2.4 Restilizare ecrane `✅` (la fiecare ecran: fără `<style>` inline #25, fără culori fixe #26, fără `@import` de fonturi #24, accesibilitate #78)
- [x] Acasă (08.10): „Ce bem diseară?” cu recomandarea serii (inel + siluetă în culoarea vinului, „Deschide sticla”, „Altă sugestie”), 4 cifre, „De băut curând”, portretul pivniței, zone. Graficele vechi s-au mutat pe `/stats` (Statistici, încă nerestilizată) — HOME-002 #103; titlul se schimbă după oră (parțial DESIGN-009 #97)
- [x] Pivniță (08.10): listă cu culoarea vinului și timpul rămas, sortată implicit după urgență; inel pe tipuri (telefon), chip-uri de tip, căutare, ordine; filtrele avansate (status, zonă, țară, an, rating, favorite) și exportul în panouri. Pe desktop, listă + detaliu alături (fereastra pe axă comună, arome, „merge cu”, „Deschide sticla”). Implicit doar ce e în pivniță; istoricul din filtrul de status — card de vin DESIGN-004 #92 (parțial)
- [x] Detaliu vin (07.12, branch `feat/wine-detail`): eticheta sau silueta în culoarea vinului cu aură, plăci (sticle, servire, zonă, valoare), curba de maturitate cu „azi”, arome și potriviri, jurnal de degustare, „Ce gătesc cu el?”, valoare, asemănătoare, „Cumpără din nou”; pe telefon bara de jos „Deschide sticla” / „Notează” — DESIGN-005 #93
- [x] Adăugare camera-first (07.12, branch `feat/camera-add`): poză → AI → panou de confirmare (acordul agenților, plăci, câte sticle, unde o pui); vinul existent primește sticlele în loc de duplicat (cu link spre pagina lui); „Vezi detaliile vinului” arată tot ce a citit AI-ul; formularul complet doar din „Editează” sau când AI-ul nu citește numele — #95. Rămân modurile „Raft” și „Bon” din machetă (4.7)
- [x] Statistici (07.12, branch `feat/stats`): pe tokeni și spartă (903 → ~200 linii + `components/stats/BarList`, `MonthlyChart`); KPI, tip (culorile vinurilor), status, achiziții, țări, top rating, prețuri, maturitate, adăugate recent. Numele pivniței se editează acum din Setări — REFACTOR-002 #73
- [x] Setări / Profil / Agenți AI — DESIGN-008 #96 (07.12, branch `feat/profile-settings`): Profil cu grila „Uneltele tale”; Setări pe `Page` + carduri, temă, monedă, notificări, partajare, consum AI, parolă, sesiune, date, zona periculoasă; `AISettingsSection` pe tokeni și în română (spargerea fișierului rămâne la #74)
- [x] Auth (sign-in/up, forgot/reset password), pagina publică, lista publică, paginile legale, 404/eroare/offline, încărcarea (07.12, branch `feat/auth-pages`; `AuthCard`, `StatusScreen`) — DESIGN-008 #96
- [x] Șabloane email pe noul design (07.12, branch `feat/emails`): hârtie (tema B) + dark mode cramă de noapte (tema A) prin `prefers-color-scheme`, layout pe tabele, CSS inline, text simplu, RO + EN, layout cu listă pentru „de băut curând”/Wrapped, previzualizare la `/design/emails` — DESIGN-010 #118
- [x] Paginile noi de pe `main` (lotul 1–3) pe tokeni (07.12): Sommelier (`feat/sommelier`), Ce gătesc azi (`feat/pairing`), Plan, Valoare, Liste, Degustări, Wrapped, consum QR (`feat/collector-pages`, cu `components/ui/Page`). Raportul pentru asigurare rămâne printabil (alb)
- [x] Formularul de vin (07.12, branch `feat/wine-form`): `WineForm` 1253 → ~230 linii, o singură pagină cu secțiuni (Vinul, Origine, Fereastră și servire, Gust, Stoc și preț, Imagini) + `form/AromaField`, `form/RatingField`; adăugare, editare și import pe tokeni — #72
- [x] Spargere `AISettingsSection` (08.12, branch `feat/ai-settings-split`): 946 → 384 linii + `components/settings/ai/` (`AgentCard`, `AgentFormModal`, `DeleteAgentDialog`, `aiCopy`, `ai-settings.css`) — #74

---

## Faza 3 — „Ce bem diseară?” (uz personal)  `✅` (toate pe `main` din 12–13.10; rămâne unificarea scorului de urgență)

Obiectiv: în 10 secunde știi ce sticlă să deschizi și cu ce mâncare.

- [x] 3.1 **Scor de urgență** (trecut de vârf > iese anul ăsta > la vârf > intră curând) + secțiunea „De băut curând”. Două variante: `utils/urgency.js` (fazele + timpul rămas; Acasă și Pivniță) și `urgencyScore` din `utils/foodToWine.js` (0…1, pentru „Ce gătesc azi?”). De unificat; ponderarea cu valoarea rămâne de decis
- [x] 3.2 **Vin → mâncare**: „Ce gătesc cu el?” — 3 preparate, temperatură servire, decantare (#104)
- [x] 3.3 **Mâncare → vin**: „Ce gătesc azi?” cu text (#105), voce (#42, `c97dc8b`) și poză (#38, `decb2c2`)
- [x] 3.4 **Deschide sticla** → consum cu un tap (QR) → follow-up „Cum a fost?” (#106, #48)
- [x] 3.5 **Notificări push**: rezumat lunar al ferestrelor (#53) și plan de weekend cu notificare vinerea (#107, `d466a41`)
- [x] 3.6 **Profil de gust** din ratinguri → recomandări personalizate (#46)
- [x] 3.7 **Sommelier conversațional** (chat cu tool-uri peste pivnița reală) (#36, #37)

---

## Faza 4 — Colecționar avansat  `⬜`

- [x] 4.1 Harta pivniței: rafturi ca grile (rânduri × coloane), un vin pe locaș, colorat cu culoarea lui; „Unde e sticla X?”; locația pe pagina vinului, cu link spre hartă; locașurile se eliberează la ultima sticlă; mutare între locașuri și rafturi („Mută” pe telefon, drag & drop pe desktop, cu schimb de locuri dacă ținta e ocupată); locașuri cu mai multe sticle (raft cub), care scad singure când deschizi sticle (09.12)
- [x] 4.2 Etichete QR per sticlă → scan = consum / detalii (#48; QR-ul e per vin, cum a decis D14)
- [x] 4.3 Planificator de consum pe ani (#52, pagina `/planner` pe tokeni, cu planul de weekend); curba de maturitate pe pagina vinului (#93, 07.12)
- [x] 4.4 Valoare în timp, ROI, multi-monedă, raport pentru asigurare (#54, #35)
- [x] 4.5 Căutare fuzzy (`pg_trgm`) + limbaj natural + filtre salvate (#55)
- [x] 4.6 Import Vivino / CellarTracker / CSV generic (#64, #65)
- [x] 4.7 Scanare bon / raft (mai multe sticle): poză → listă editabilă → vinuri noi sau loturi noi la cele existente, cu prețul pe sticlă și magazinul ca proveniență; facturi PDF (citite de agenții Gemini / Claude, max. 3 MB) (09.12)
- [x] 4.8 „Vinerys Wrapped” — recap anual partajabil (#57; imaginea story vine cu designul nou)
- [x] 4.9 Pivniță comună familie: invitație prin link, roluri, comutarea pivniței, bara „Lucrezi în pivnița X” (D15)

---

## Faza 5 — Business  `⬜`

Obiectiv: validăm înainte să construim; construim doar ce are cerere confirmată.

### 5.0 Validare și pregătire `⬜`
- [ ] 5 interviuri crame + 5 restaurante/wine baruri + 10 colecționari
- [ ] Nume/brand, domeniu propriu, landing page cu waitlist
- [ ] Hosting de producție (nu doar serverul de acasă): Postgres gestionat, S3/R2, backup, monitorizare → decizie D5
- [~] Legal: export GDPR + schițe Termeni / Confidențialitate (#111); textele cer revizuire juridică, cookie consent nu e necesar (doar cookie-uri esențiale)

### 5.1 B2C Freemium `⬜`
- [ ] Planuri Free / Pro, plăți (Stripe), cote AI, pagină de pricing

### 5.2 „Pașaport digital” pentru crame `⬜`
- [ ] Portal cramă: fișe vinuri oficiale, QR pe sticlă
- [ ] Scan QR → vinul intră în pivniță cu date perfecte
- [ ] Analytics pentru cramă (agregat, anonim)

### 5.3 Restaurante / wine baruri `⬜`
- [ ] Pivniță `VENUE` cu inventar multi-utilizator
- [ ] Listă de vinuri digitală pe QR, generată din stoc
- [ ] Pairing cu meniul, analiză adaos

### 5.4 Venituri adiționale `⬜`
- [ ] Afiliere „Cumpără din nou”
- [ ] Integrare cluburi de vin / cutii lunare
- [ ] Degustări / blind tasting cu vot prin QR

---

## Faza 6 — Aplicație mobilă  `⬜`

- [x] 6.1 PWA: un singur service worker (push + offline, D16): paginile vizitate se văd offline, sticlele deschise și degustările (fără poze) notate offline intră într-o coadă (IndexedDB) și se trimit la revenire, bara „Ești offline”; Share Target (poze trimise din galerie → etichetă sau bon); „Aplicația pe telefon” în Setări (buton de instalare / instrucțiuni pentru iPhone) (09.12)
- [ ] 6.2 Decizie tehnologie (D3): Expo/React Native (recomandat) vs Capacitor
- [ ] 6.3 App nativă peste `/api/v1` + better-auth (plugin Expo), camera nativă, push nativ
- [ ] 6.4 Publicare App Store + Google Play

---

## ⚠️ Checklist la următorul deploy (push pe `main`)

> **Status 2026-12-08:** pe `main` local sunt Faza 2, loturile 1–3, reparațiile, **i18n RO + EN (1.4)**, **loturile de cumpărare (#30)** și **pivnița comună (D15)**. De acum se lucrează direct pe `main` local; push-ul îl face utilizatorul. **Push-ul îl face utilizatorul**; push pe `main` = deploy automat (GitHub Actions → Docker Hub → Watchtower pe Pi).
>
> Istoric: deploy-ul fazei 0 (PR #119) a fost verificat în producție pe 08.10. Lotul 2 rulează în producție (`7e6e08c`); lotul 3 n-a ajuns, pentru că CI-ul de pe `main` pica (testele instabile și `e3aed55`, reparate acum).

**Înainte de push:**
- [x] Local: lint, typecheck, unit 421/421, migrații pe DB gol + `migrate diff` fără drift, build + e2e 57/57 (07.12)
- [x] După i18n: lint, typecheck, unit 435/435, build + e2e 62/62 (08.12)
- [x] După loturi: lint, typecheck, unit 443/443, build + e2e 63/63, `migrate diff` fără drift (09.12)
- [x] După pivnița comună (+ API v1): unit 449/449, build + e2e 64/64 de două ori, `migrate diff` fără drift (09.12)
- [ ] Variabile de mediu noi: **niciuna**
- [ ] Migrație nouă: `20261208120000_user_locale` (`ADD COLUMN "locale" TEXT`, aditivă), aplicată automat la pornire
- [ ] Migrație nouă: `20261209223202_rack_slot_bottles` (`rack_slot.bottles`, implicit 1; doar adăugare)
- [ ] Migrație nouă: `20261209213748_wine_log_actor` (`wine_log.actorId` + valoarea `MOVED` în `LogAction`; doar adăugări; înregistrările vechi rămân fără autor = proprietarul)
- [ ] Migrație nouă: `20261209213026_cellar_map` (tabelele `cellar_rack` și `rack_slot`; doar adăugări)
- [ ] Migrație nouă: `20261209210216_shared_cellar` (tabelele `cellar`, `cellar_member`, `cellar_invite` și coloana `user.activeCellarId`; doar adăugări, fără date de mutat)
- [ ] Migrație nouă: `20261209204148_wine_lots`. Creează tabelul `wine_lot` și îl completează din `Wine` (un lot pe vin); `Wine` nu se modifică. Verificare după deploy: `docker exec vinerys-app node scripts/verify-data.mjs` trebuie să încheie cu „Fără erori” (verifică și stocul față de loturi; doar citire)
- [ ] Migrație nouă: `20261008121224_user_theme` (`ALTER TABLE "user" ADD COLUMN "theme" TEXT`, aditivă, fără risc pentru date). Se aplică singură la pornirea containerului (`prisma migrate deploy`). E mai veche ca dată decât migrațiile din 12.10, deja aplicate; `deploy` o aplică oricum, ca pe orice migrație lipsă.
- [ ] Reverse proxy: `proxy_set_header X-Real-IP $remote_addr;` pe locația `/crama` (rămâne valabil: altfel toți utilizatorii par să vină de la același IP și împart limitele de login)

**Teste după deploy:**
- [ ] `/crama/health` → `db: ok`, `version` = SHA-ul noului `main`
- [ ] Login; Acasă („Ce bem diseară?”), Pivnița, pagina unui vin (curba de maturitate)
- [ ] Setări → Aspect: schimbă tema (ex. B), reîncarcă, apoi revino pe A
- [ ] „Adaugă o sticlă” → poză de etichetă → panoul de confirmare → „Vezi detaliile vinului” → Adaugă (agenții AI existenți)
- [ ] Deschide sticla pe un vin cu stoc > 1 (ca să nu se piardă nimic)
- [ ] Sommelier, Ce gătesc azi, Plan, Valoare, Statistici se deschid fără erori
- [ ] Limba: dacă browserul e în engleză și n-ai ales nimic, aplicația apare în engleză (contul existent nu are limbă salvată). Setări → Limbă → Română o fixează pe cont și pe dispozitiv; Engleză, apoi înapoi Română, verifică ambele
- [ ] Un cont nou creat dintr-un browser în engleză primește emailul de confirmare în engleză
- [ ] Pagina unui vin → „Cumpărături”: lotul existent apare cu sticlele lui; „Am mai cumpărat” adaugă un lot (apoi deschide o sticlă și verifică că iese din lotul cel mai vechi)
- [ ] Setări → Pivnița comună: creează un link „Doar vizualizare”, deschide-l cu un cont de test (fereastră privată), verifică bara „Lucrezi în pivnița …” și că lipsește „Adaugă o sticlă”, apoi scoate membrul
- [ ] „Adaugă o sticlă” → „Bon sau mai multe sticle”: poză cu un bon (cu agenții AI existenți), verifică lista, adaugă; vinurile existente primesc un lot nou în „Cumpărături”
- [ ] Pivniță → „Harta pivniței”: un raft nou, o sticlă pusă într-un locaș, căutarea „Unde e sticla…”, apoi locația pe pagina vinului
- [ ] Pagina unui vin → „Istoric”: adăugarea, deschiderile de sticle, mutările pe hartă
- [ ] Offline: deschide pagina unui vin, pune telefonul în modul avion, reîncarcă (pagina apare, cu bara „Ești offline”), deschide o sticlă, apoi revino online (se trimite singură)
- [ ] Notificările push merg în continuare (abonamentul trece pe noul `sw.js`, același scope); dacă nu, Setări → Notificări → dezactivează și reactivează
- [ ] Pe telefon, după instalare: din galerie, Partajează → Vinerys → „Scanează eticheta”
- [ ] Bon → „Alege o factură PDF” cu o factură reală (are nevoie de un agent Gemini sau Claude). Dacă reverse proxy-ul limitează corpul cererilor (nginx `client_max_body_size`, implicit 1 MB), trebuie ridicat la cel puțin 5 MB pe `/crama`
- [ ] Pe telefon: meniul plutitor, bara de jos pe pagina vinului (și pe Harta pivniței / Bon, unde meniul trebuie să rămână)

**După deploy (rămase din faza 0):**
- [ ] Scoatem policy-ul public de pe bucket-ul MinIO (imaginile se servesc doar prin proxy)
- [ ] Migrația care șterge coloana `user.aiApiKey`

## Corespondență GitHub Project

Proiectul GitHub **Vinerys** (project #5) are acum **117 issues în repo-ul `marickian-git/Vinerys`**, grupate pe milestone-uri M0–M14.
Issue-urile originale erau create greșit în repo-ul `fotbal-genius`. Le-am recreat în Vinerys și le-am închis pe cele vechi, cu link către cele noi.
Convenție: commit-urile menționează ID-ul issue-ului (ex. `fixes #6`). ID-urile se mapează astfel:

| Roadmap | GitHub Project |
|---|---|
| 0.1 | BUG-001…005 |
| 0.2 | SEC-001…009 |
| 0.3 / 0.4 | CI-001…007, REFACTOR-005/006/008, DOC-001 |
| 1.1 | ARCH-006, ARCH-007 |
| 1.2 | DATA-001…007 |
| 2.2 / 2.4 | ARCH-001…005, REFACTOR-001…004, REFACTOR-007 |
| 3.x | AI-001…003, AI-011, CELLAR-006/007 |
| 4.x | CELLAR-*, AI-004…010, SOCIAL-*, RO-*, INT-* |
| 6.x | PWA-001…004 |

Adăugate pe 2026-10-07 (#81–#117): SEC-010/011, BUG-006, ARCH-008, DATA-008/009, AI-012/013, DESIGN-001…009 (M10), I18N-001…004 (M11), HOME-001…006 (M12), BIZ-001…007 (M13), MOB-001…003 (M14).
Mapare suplimentară: 1.4 → M11 · 2.0–2.4 → M10 · 3.x → M12 · 5.x → M13 · 6.2–6.4 → M14.

## Decizii

| ID | Decizie | Status | Rezultat |
|---|---|---|---|
| D1 | Direcție vizuală | ✅ (08.10) | Teme de ales: A Cramă de noapte (**implicită**) · B Etichetă editorială · C Modern minimal · D Sticlă lichidă · E Bento. Structura ecranelor (layout, componente, navigație) vine din **D**; temele schimbă doar tokenii |
| D2 | Limbi inițiale | ✅ | RO + EN, structură extensibilă |
| D3 | Tehnologie mobile | ⬜ deschisă | Recomandare: Expo + API v1 |
| D4 | Provider email (reset parolă, notificări) | ✅ | SMTP generic, Brevo (07.10) |
| D5 | Hosting producție pentru business | ⬜ deschisă | — |
| D6 | Modele business prioritare | 🟨 propus | B2C freemium → Pașaport crame → Restaurante |
| D7 | Ordinea fazelor | ✅ | 0 → 1 → 2 → 3 → 4/5 → 6 (2 și 3 pot avansa în paralel după 1) |
| D8 | Logging | ✅ 11.10 | Logger propriu JSON fără dependențe (merge și în edge), nu pino |
| D9 | Raportare erori | ✅ 11.10 | Client minimal compatibil Sentry/GlitchTip, activ doar cu `SENTRY_DSN`; fără SDK (greutate pe Pi). Recomandat: GlitchTip în CasaOS |
| D10 | Prețuri AI | ✅ 11.10 | Nu se hardcodează: `agent.metadata.pricing` sau `AI_PRICING_JSON`; fără preț → cost `null` |
| D11 | Ritm de deploy | ✅ 11.10 | Merge rar în `main`, cu multe issue-uri pe PR (cerut de utilizator) |
| D12 | Navigație | ✅ (08.10) | Meniul apare doar pe rutele aplicației (după cale, nu după sesiune, ca să nu mute conținutul). Urmează tema aleasă, chiar dacă paginile vechi sunt încă închise. Deconectarea e în Setări |
| D16 | Offline și date private | ✅ 09.12 | Service worker-ul păstrează paginile vizitate ale aplicației (nu `/api`), ca să se vadă fără rețea. Ele și coada offline se șterg la deconectare și când se schimbă contul. Un singur SW (`sw.js`) face push + offline; `push-sw.js` dispare |
| D15 | Pivnița comună | ✅ 09.12 | O pivniță pe proprietar (`Cellar`, tip HOME); vinurile, loturile, istoricul și degustările rămân pe proprietar (`Wine.userId`), iar membrii lucrează în pivnița activă (`user.activeCellarId`) cu rol OWNER / EDITOR / VIEWER. Invitație prin link de unică folosință (7 zile). Agenții AI, cotele, listele, filtrele și setările rămân personale. Mai multe pivnițe pe utilizator (VENUE / WINERY) vin cu partea de business |
| D14 | Sticlele unui vin (#30) | ✅ 09.12 | **Loturi de cumpărare** (`WineLot`: sticle rămase/cumpărate, dată, preț, monedă, de unde, zonă), nu sticle individuale. `Wine.quantity` rămâne totalul, sincronizat; consumul scade din cel mai vechi lot (FIFO). QR-ul rămâne per vin |
| D13 | Acasă și scorul de urgență | ✅ (08.10) | Acasă urmează macheta („Ce bem diseară?”). O primă versiune a scorului de urgență (HOME-001) e adusă din Faza 3. Graficele vechi trec pe `/stats`, în meniu doar pe desktop |
