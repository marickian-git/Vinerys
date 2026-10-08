# Teme Vinerys: tokeni de pornire

`themes.tokens.json` conține seturile de variabile CSS pentru cele 5 teme (A–E), validate pe macheta desktop Acasă din [canvas](https://claude.ai/artifact/CAJw4MLMmbdk24wmFDwWJQ), rândul „Desktop: aceeași structură în temele B, C, D, E”. Toate cele 5 ecrane sunt același fișier; diferă doar blocul `:root`.

Sunt punctul de pornire pentru #122 (DESIGN-011). În cod devin `[data-theme="a"] { --bg: …; }` etc., mapate în Tailwind v4 `@theme`.

## Grupuri de tokeni
- **De bază:** `bg`, `fg`, `muted`, `surface`, `border`, `inset`, `chip`, `track`, `hairline`
- **Acțiuni:** `accent` / `on-accent` / `accent-glow`, `primary` / `on-primary` / `primary-glow`, `link`, `link-hover`, `urgent`
- **Atmosferă:** `aura`, `aura-o`, `aura-2`, `aura-2-o`, `blur`, `shadow-hero`, `shadow-panel`, `shadow-card`
- **Tipografie:** `font-display`, `font-body`, `display-weight`
- **Forme:** `r-lg`, `r-sm`, `r-pill`
- **Tokeni de componentă** (necesari ca temele să arate bine, nu doar culori globale):
  - `hero-*`: cardul principal (în E e plin bordo, în rest e o suprafață)
  - `side-*`: bara laterală (în E e închisă la culoare pe fundal deschis)
  - `nav-active-*`
  - `kpi-N-*`: plăcile cu cifre (în E au culori diferite)

## Învățat din test
- Culorile globale nu ajung: E (Bento) are nevoie de culori pe componentă (hero, plăci, bara laterală). Scopul se face prin redefinirea variabilelor pe element (`--fg: var(--hero-fg)`).
- Culorile vinurilor (roșu, rosé, spumant…) **nu** țin de temă; rămân aceleași în toate temele.
- B are colțuri de 4–6 px și fără umbre; D și A au blur. Pentru `prefers-reduced-transparency`, `--blur: none` și suprafețe opace.
