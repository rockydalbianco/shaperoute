# TASK-588 — Sito: difetti, accessibilità, SEO, peso, test; il merch esce

**Stato**: Done (2026-12-09) — A #2189, B #2197, C #2200, D #2219 in `main`; resta la copia F.14 del sito online (passo del Coordinatore col sì dell'utente)
**Fase**: 5 · **Branch**: `docs/TASK-588-part-0` (parte 0, senza PR); parti
A–D ognuna col suo branch `fix/TASK-588-…` / `chore/TASK-588-…`

## Obiettivo

Il sito (`site/`, `getmuw.app`) non ha più i difetti trovati dalla lettura
serale del 2026-12-05 (gruppo S1): la pagina del post che prende lo stile
delle schede, l'h1 nascosto, nessun link all'App Store senza JavaScript, i
passi senza numeri; è più facile per chi usa un lettore di schermo, si
presenta bene nei motori di ricerca e nelle chat, pesa meno; i test
impediscono che tornino «contest» e distanze diverse dall'app. Il merch
parcheggiato esce dal sito.

## Origine e scelte dell'utente

- Lettura: `out/scan-2026-12-05-sera/lettura/site.md` (non in git), sezioni
  C3, D, E, F, H, I; proposte in `out/scan-2026-12-05-sera/PROPOSTE.md`,
  gruppo S1. L'utente: «Sì, tutti e 7» (2026-12-07); numero dal
  Coordinatore (fork 5).
- **Scelta 4, 2026-12-07** — «Sì, toglilo»: il merch parcheggiato esce dal
  sito (file, token CSS, test, documenti).

**Non di questo task** (scritto nel brief): la copia della privacy online
(domanda del Coordinatore all'utente, `DEPLOY.md` F.14); la riga «contest»
della campanella nella privacy (TASK-574, PR #2184); header Caddy, zstd e
cache (passo del Coordinatore: sotto, «Per il passo sul server»); i testi
del sito rispetto all'app (TASK-589: B1–B7, C1, C2, C4–C6, F5, G2).

## Ricontrollo su `origin/main` 534e4bd3 (2026-12-07)

La lettura aveva letto dab1ea56. Tutti i punti di questo task ci sono
ancora, alle stesse righe:

- `site/p/index.html:46` `<main id="main" class="live post">`;
  `site/styles.css:588–601` `.post { … }` e `.post:hover { transform }`.
- `site/p/post.js:152` `title.hidden = named === null`.
- `site/index.html:49`, `:100` `<span data-download></span>` vuoti;
  `main.js:110–112` li riempie.
- `site/styles.css:89–93` `list-style: none` su `ul, ol`; `.legal ul`
  (`:787–790`) rimette i pallini, `.legal ol` non c'è.
- `index.html:79` e `:93` `aria-live="polite"` sulle liste;
  `render.js:109` SVG con `role="img"` e `aria-label` uguale a h3 + riga.
- `.post__sport` 0,62 rem, `.post__facts` 0,68 rem.
- Skip link solo in `index.html:24`; `make_privacy.mjs`,
  `make_support.mjs`, `make_account_deletion.mjs`, `live/index.html`,
  `p/index.html` non l'hanno. Non c'è una classe `sr-only`.
- `index.html:19` `apple-touch-icon` → `assets/muw-mark.svg`.
- `robots.txt`, `sitemap.xml`, `favicon.ico` non ci sono in `site/`.
- `p/link-card.png` 210 362 B.
- Merch: `site/merch.css`, `merch.js`, `products.js`, `prints/` (4 SVG),
  `tests/merch.test.mjs`; token `--tee-white`, `--tee-edge`
  (`styles.css:19–20`); `tools/make_prints.py` scrive ancora
  `site/prints/*.svg` (e anche il cuore di `index.html` e i file del
  marchio, che restano); `tests/guide.test.mjs:215–218` («the shop is
  parked») e `:225` (legge `products.js`); `docs/DEPLOY.md:1513–1514` e
  `docs/SITO.md` «Il merch, messo da parte» e «Non ancora deciso».
- «contest» in `site/`: solo nelle 5 privacy (lo toglie la #2184).

## Parti (poche PR, piccole)

### A — Il merch esce; `SITO.md` completo (S) · `chore/TASK-588-a-merch-out`

1. Cancellati: `site/merch.css`, `site/merch.js`, `site/products.js`,
   `site/prints/` (4 SVG), `site/tests/merch.test.mjs`.
2. `site/styles.css`: via `--tee-white` e `--tee-edge`.
3. `site/tools/make_prints.py`: non scrive più `site/prints/`; tiene
   `HERO`, il cuore di `index.html` e `site/assets/`. **Il nome del file
   resta** (lo importa `make_drawings.py`, lo citano `index.html:61` e
   `SITO.md`): cambia solo la docstring. Rilanciato: `index.html` e
   `assets/` devono uscire uguali (nessun diff).
4. `site/tests/guide.test.mjs`: «the shop is parked» diventa «no shop»
   (nessun file `merch.*`, `products.js`, `prints/`; la pagina non li
   cita); `products.js` esce dall'elenco di `:225`.
5. `docs/SITO.md`: via «Il merch, messo da parte» e la riga del merch in
   «Non ancora deciso»; «Online» senza «il merch spento»; tabella
   «I file» completa (I4): `privacy/`, `support/`, `account-deletion/`,
   `p/`, `tools/make_privacy.mjs`, `make_support.mjs`,
   `make_account_deletion.mjs`, e «Profile» tolto da «Cos'è» solo se
   TASK-589 non l'ha già cambiato (lo dice il Coordinatore).
6. `docs/DEPLOY.md:1513–1514`: «Restano fuori `tests/`, `tools/` e
   `package.json`» (senza il merch) — **non nella PR di codice**: sul branch
   `docs/TASK-588-part-0`, entra col lotto documenti (Coordinatore,
   2026-12-07).

### B — Difetti e accessibilità della home e della pagina del post (S) · `fix/TASK-588-b-site-defects`

1. **D1**: `p/index.html:46` `class="live postpage"` (il blocco `.post`
   resta alle schede); `p/post.css` se gli serve un selettore suo.
2. **D2**: `p/post.js` — senza titolo, l'h1 dice «X drew this on MuW» e
   non è nascosto; il `<p data-by>` allora si nasconde (stesso aspetto di
   oggi, `.post__by--title` passa all'h1).
3. **D3**: `index.html` — i due `data-download` hanno già nell'HTML
   `<a class="button button--primary" href="https://apps.apple.com/app/id6820961883" rel="noopener noreferrer">Download the app</a>`;
   `main.js` li riscrive solo se `downloadUrl` dice altro (resta il caso
   «coming soon» per Google Play, I5).
4. **C3**: `styles.css` — `.legal ol { padding-left: 1.4em; list-style: decimal; }`
   e `.legal ol` con `.legal p, .legal ul` nei margini.
5. **E1**: via `aria-live` da `data-facts` e `data-posts`; un
   `<p class="sr-only" aria-live="polite" data-posts-count>` dice quante
   schede si vedono dopo un filtro (✎ testo, domanda 1); classe `sr-only`
   nuova in `styles.css`.
6. **E2**: `render.js` `drawingHtml` con un parametro: nelle schede l'SVG è
   `aria-hidden="true"` senza `role`/`aria-label`; «Try it» lo tiene
   (lì non c'è un h3 che dica le stesse parole).
7. **E3**: `.post__sport` e `.post__facts` almeno 0,75 rem.
8. **E4 (parte)**: skip link «Skip to the content» in `live/index.html` e
   `p/index.html` (inglese come il resto di quelle pagine prima di JS;
   `live/texts.js` e `p/texts.js` lo traducono se la domanda 1 dice sì).
9. **H4**: `index.html` — `<link rel="modulepreload">` per `content.js`,
   `config.js`, `render.js`, `data/drawings.js`.
10. Test: `guide.test.mjs` (link nell'HTML = `config.js`; niente
    `aria-live` sulle liste; SVG delle schede nascosto; nessuna regola che
    rimetta `list-style: none` a `.legal ol`; modulepreload = import di
    `main.js`), `post.test.mjs` (`main` senza classe `post`; h1 mai
    `hidden` nel codice; skip link).

### C — Pagine in 5 lingue, SEO e peso (S) · `fix/TASK-588-c-site-seo` · **dopo #2184**

Dopo la #2184 perché rigenera le 5 privacy, che la #2184 tocca.

1. **E4**: skip link nei tre generatori (`make_privacy.mjs`,
   `make_support.mjs`, `make_account_deletion.mjs`), nelle 5 lingue
   (✎ domanda 1).
2. **F3**: `<link rel="alternate" hreflang="…">` (5 lingue + `x-default`
   = inglese) nei tre generatori. `meta description`: solo se la domanda 1
   dice sì (proposta: la prima frase già scritta della pagina, nessun testo
   nuovo).
3. **F6**: privacy con `id` per ogni sezione (dal titolo, in ASCII) e un
   indice in cima (✎ «Contents» × 5, domanda 1), in `make_privacy.mjs`;
   `privacy.test.mjs` controlla che il testo resti uguale a quello
   dell'app.
4. Le 15 pagine rigenerate (`privacy/`, `support/`, `account-deletion/`,
   5 lingue ciascuna).
5. **F1**: `index.html` — `og:image` (`p/link-card.png`), `og:image:alt`
   (✎ domanda 1), `og:url` e `<link rel="canonical">` `https://getmuw.app/`,
   `twitter:card` `summary_large_image`.
6. **E6**: `site/assets/apple-touch-icon.png` 180×180 dal segno
   (`docs/brand/muw-mark.svg`), `index.html:19` lo usa; **F2**:
   `site/favicon.ico` (32×32, un PNG dentro un ICO), `site/robots.txt`,
   `site/sitemap.xml` (home, privacy × 5, support × 5,
   account-deletion × 5; niente `live/` né `p/`). `robots.txt` **non**
   esclude `/live/` e `/p/`: hanno già `noindex`, e un `Disallow`
   impedirebbe ai motori di leggerlo e ad alcuni lettori di anteprime
   (Twitterbot ne tiene conto) di fare la scheda del link del post.
   Solo `User-agent: *`, `Allow: /`, `Sitemap: https://getmuw.app/sitemap.xml`.
7. **H2**: `p/link-card.png` sotto 80 KB, **stesso nome e stessa
   immagine** (PNG a tavolozza), così `og:image` e il test non cambiano.
   Come si fa senza dipendenze nuove: domanda tecnica sotto.
8. `docs/DEPLOY.md` F.14 punto 1: `site/robots.txt site/sitemap.xml
   site/favicon.ico` nell'elenco di `git archive` (`assets/` c'è già).
9. Test: `seo.test.mjs` nuovo (robots, sitemap = pagine che esistono,
   favicon/apple-touch-icon PNG delle misure giuste, hreflang reciproci,
   canonical, F.14 copia i tre file nuovi); `post.test.mjs` peso della
   link-card < 80 KB.

### D — Test che legano il sito all'app (S) · `test/TASK-588-d-site-guards` · **dopo #2184 e dopo i testi di TASK-589**

1. **I3**: nessuna pagina né testo di `site/` (fuori da `tests/`; dentro
   `tools/` solo le fonti dei testi, `*_text.mjs`) dice «contest», «concorso», «Wettbewerb»,
   «concours», «concurso». Dopo la #2184, altrimenti fallisce sulla
   privacy.
2. **I2**: le distanze di `content.js` («Up to 21 km», «10 to 30 km»,
   «1 to 5 km») lette da `apps/mobile/src/sports/running.ts`
   (`MAX_APP_DISTANCE_KM`) e da `packages/shared-types/src/sports/*.ts`
   (lette come testo, Node solo). Dopo TASK-589, che riscrive
   `content.js` per tutti gli sport: il test copre le distanze che
   ci saranno allora.
3. `.github/workflows/site.yml`: tra i `paths` anche
   `packages/shared-types/src/sports/**` e `apps/mobile/src/sports/**`,
   così il test gira quando l'app cambia una distanza.

## File toccati

- A: `site/merch.css` (−), `site/merch.js` (−), `site/products.js` (−),
  `site/prints/*` (−), `site/tests/merch.test.mjs` (−), `site/styles.css`,
  `site/tools/make_prints.py`, `site/tests/guide.test.mjs`, `docs/SITO.md`,
  `docs/DEPLOY.md`.
- B: `site/index.html`, `site/main.js`, `site/render.js`, `site/styles.css`,
  `site/p/index.html`, `site/p/post.js`, `site/p/post.css`,
  `site/p/texts.js` (solo se domanda 1), `site/live/index.html`,
  `site/live/texts.js` (solo se domanda 1), `site/tests/guide.test.mjs`,
  `site/tests/post.test.mjs`, `site/tests/live.test.mjs` (skip link).
- C: `site/tools/make_privacy.mjs`, `site/tools/make_support.mjs`,
  `site/tools/make_account_deletion.mjs`, `site/privacy/**/index.html`,
  `site/support/**/index.html`, `site/account-deletion/**/index.html`,
  `site/index.html`, `site/assets/apple-touch-icon.png` (+),
  `site/favicon.ico` (+), `site/robots.txt` (+), `site/sitemap.xml` (+),
  `site/p/link-card.png`, `site/tests/seo.test.mjs` (+),
  `site/tests/privacy.test.mjs`, `site/tests/support.test.mjs`,
  `site/tests/account-deletion.test.mjs`, `site/tests/post.test.mjs`,
  `docs/DEPLOY.md`.
- D: `site/tests/guide.test.mjs` o `site/tests/guards.test.mjs` (+),
  `.github/workflows/site.yml`.
- Chiusura (branch docs, senza PR, al fork 5): `docs/tasks/TASK-588.md`,
  riga in `docs/archive/COMPLETATI.md`, eventuali voci in `DECISIONS.md`.

**Incroci con TASK-589** (stessa cartella `site/`, sessione
`local_e14b0ccf`, parte 0 non ancora pubblicata al 2026-12-07): quasi
certamente `site/index.html`, `site/content.js`, `site/styles.css`,
`site/tools/support_text.mjs`, `site/tools/account_deletion_text.mjs` e
le pagine rigenerate di support e account-deletion; forse `site/p/texts.js`
(B6). **L'ordine lo decide il Coordinatore.** Proposta: A subito (non
tocca testi); B prima dei testi di 589 (cambia solo la testa e gli attributi
di `index.html`, nessuna parola visibile); C e D dopo #2184 e dopo i testi
di 589 che rigenerano le pagine legali, ognuna con `main` unito prima del
push.

## Test

- Solo `node --test` del sito (`cd site && npm test`, nessuna dipendenza);
  in locale solo i file di test toccati, la suite intera la fa la CI
  (`site.yml`). Nessuna build, nessun npm install.
- Ogni rigenerazione (`make_privacy.mjs`, `make_support.mjs`,
  `make_account_deletion.mjs`, `make_prints.py`) è deterministica: rilanciata
  due volte, nessun diff.
- A vista (D1, D2, E3, C3): una pagina in locale con
  `python3 -m http.server 8237 --bind 127.0.0.1 --directory site`, solo se
  il Mac non è carico; altrimenti i test bastano e lo sguardo resta da
  fare dopo la copia sul server.

## Domande

1. **✎ Testi nuovi da approvare (per l'utente, una domanda sola con la
   proposta pronta)**:
   - `og:image:alt` della home: «The heart of the MuW logo drawn as a route
     on streets.» (la stessa idea dell'anteprima del post);
   - riga per il lettore di schermo dopo un filtro di «Best drawings»:
     «{n} drawings» / «1 drawing» (solo inglese, come la home);
   - skip link nelle pagine in 5 lingue: «Skip to the content» / «Vai al
     contenuto» / «Zum Inhalt springen» / «Aller au contenu» / «Ir al
     contenido»;
   - indice della privacy: «Contents» / «Indice» / «Inhalt» / «Sommaire»
     / «Índice»;
   - `meta description` delle pagine legali: nessun testo nuovo, la prima
     frase già scritta di ogni pagina.
   Proposta: sì a tutti. Senza sì, B e C escono senza questi pezzi.
2. **Tecnica, decido io salvo parere contrario del Coordinatore**: la
   `link-card.png` a tavolozza, l'`apple-touch-icon.png` e il
   `favicon.ico` si fanno con uno script Python della sola libreria
   standard in `out/TASK-588/` (zlib per il PNG, l'ICO è un'intestazione
   più il PNG); il disegno del segno a 180×180 con Chrome headless come già
   per `tools/link-card.html`. Nessuna dipendenza nuova. Da fare a Mac
   scarico (Chrome headless è un processo breve).
3. **Coordinatore**: ordine delle PR rispetto a TASK-589 e alla #2184
   (proposta sopra); se `docs/DEPLOY.md` è occupato da un altro task in
   questi giorni.
4. **Coordinatore**: serve un ADR per la scelta 4 (merch fuori)? Proposta:
   no, basta la riga qui e in `SITO.md` (è una scelta dell'utente, non
   tecnica); ADR-0201 resta com'è.

## Per il passo sul server (Coordinatore, col sì dell'utente)

Non file di questo task; quello che servirebbe al sito:

- **G1** header di sicurezza nel blocco `getmuw.app` del Caddyfile:
  `X-Content-Type-Options nosniff`, `Referrer-Policy
  strict-origin-when-cross-origin`, `Permissions-Policy "geolocation=(),
  camera=(), microphone=()"`, una `Content-Security-Policy` (bozza in
  `out/scan-2026-12-05-sera/lettura/site.md`, G1: `default-src 'self'`,
  `connect-src` con `api.getmuw.app` e `tiles.openfreemap.org`,
  `worker-src blob:`, `frame-ancestors 'none'`…), prima in
  `Content-Security-Policy-Report-Only`.
- **H3** `encode zstd gzip` al posto di `encode gzip`.
- **H1** `Cache-Control: public, max-age=31536000, immutable` su
  `live/maplibre-gl.js` e `.css` **solo se** il file prende un nome con la
  versione (oggi non lo ha: senza, la cache lunga terrebbe una versione
  vecchia dopo un cambio); per il resto `max-age=300`. Il cambio di nome è
  un task piccolo a parte (`live/`, `p/`, test SRI, F.14).
- Dopo C: la copia F.14 con i tre file nuovi (robots, sitemap, favicon) e
  l'`apple-touch-icon.png`.

## Fuori, da proporre all'utente se vuole

- **F4** il banner di Safari (`apple-itunes-app`) anche sulla home: cambia
  quello che chi visita vede (scelta di prodotto).
- **D4** `www.openmaptiles.org` → `openmaptiles.org` e `rel="noopener"` in
  `live/view.js`: il testo è copiato parola per parola dall'app.

## Stato

- 2026-12-07: parte 0 scritta su `docs/TASK-588-part-0` (senza PR),
  mandata al Coordinatore (fork 5). Nessun codice prima del suo via.
- 2026-12-07, risposte del Coordinatore (fork 5): **A via** (lista
  approvata, `DEPLOY.md` solo sul branch documenti). Ordine su `site/`:
  588 A → 588 B → 588 C → 589 (testi) → 588 D, una PR alla volta, ognuna da
  `main` dopo il merge della precedente. #2184 è già in `main` (0b77e94a):
  C non la aspetta più. Domanda 1 (testi ✎) la faccio io all'utente, una
  sola, prima di «pronta» di B. Domanda 2: sì, script stdlib in
  `out/TASK-588/` e Chrome headless solo a Mac scarico (carico < 15).
  Domanda 4: niente ADR. F4 e D4 li porta il Coordinatore all'utente.
  Server (header, encode, copia F.14 una volta dopo C): passi suoi.
- 2026-12-07: **A** = PR #2189 (`chore/TASK-588-a-merch-out`, 525b1efe),
  93/93 test del sito in locale; `INDEX.md` senza «il merch» su questo
  branch.
- 2026-12-08, domanda 1: l'utente «Sì, tutti» → approvati i testi di B e C
  così come scritti in «Domande», 1 (`og:image:alt`, «{n} drawings» /
  «1 drawing», skip link nelle 5 lingue, «Contents» nelle 5 lingue,
  `meta description` = prima frase già scritta).
- 2026-12-08: A **in `main`** (#2189, cfc96cb5). **B** = PR #2197
  (`fix/TASK-588-b-site-defects`, 19af7e96, da `main` 9410786e con #2192),
  100/100 test del sito; D3 tenuto semplice: `main.js` riscrive lo stesso
  link, un test tiene HTML e `config.js` uguali. **C** pronta in locale su
  `fix/TASK-588-c-site-seo` (6c034c62, sopra B), 108/108: push dopo il
  merge di B. `link-card.png` 210 → 78 KB (64 colori, errore massimo 24
  su un canale, a vista uguale); icone e card fatte a Mac scarico
  (carico ≈ 5). Su questo branch: F.14 con `robots.txt`, `sitemap.xml`,
  `favicon.ico`; `SITO.md` «Motori di ricerca, chat e telefoni».
- 2026-12-08: B **in `main`** (#2197, 0138f03d; `site/live/texts.js`
  approvato dal Coordinatore). **C** = PR #2200 (`fix/TASK-588-c-site-seo`,
  027d3354, 29 file di `site/`), armata dal Coordinatore, unisce a CI
  verde. Ordine da qui: 589 C, B, D → poi **588 D** per ultima.

### Per chi fa D (passaggio)

- Parte da `main` dopo i testi di TASK-589, col via del Coordinatore.
- File: `site/tests/guards.test.mjs` (nuovo) e `.github/workflows/site.yml`
  (`paths`: `packages/shared-types/src/sports/**`,
  `apps/mobile/src/sports/**`).
- I3: nessuna pagina né testo di `site/` (fuori da `tests/`; in `tools/`
  solo `*_text.mjs`) dice «contest», «concorso», «Wettbewerb», «concours»,
  «concurso». Al 2026-12-08 «contest» non c'è più nella privacy (#2184).
- I2: le distanze promesse da `site/content.js` lette da
  `apps/mobile/src/sports/running.ts` (`MAX_APP_DISTANCE_KM = 21`,
  `drawKm`) e da `packages/shared-types/src/sports/*.ts` come testo; i
  numeri da legare sono quelli che TASK-589 avrà scritto in `content.js`.
- Test in locale solo `node --test` dei file toccati; niente npm.
- Poi la chiusura: riga in `docs/archive/COMPLETATI.md`, task a `Done`,
  voce di `STATUS.md` (sul branch docs, al Coordinatore).
- 2026-12-08: C **in `main`** (#2200, a2d8b721). A, B, C tutte in `main`;
  il sito online è ancora la copia 934b4764 (la copia F.14 è un passo del
  Coordinatore col sì dell'utente). `site/` passa a TASK-589 (C, B, D).
  **Dove sono**: resta solo D, che parte al messaggio del Coordinatore
  «589 done on site/»; file già approvati: `site/tests/guards.test.mjs`
  (nuovo) e `.github/workflows/site.yml` (solo `paths`). Si riparte da
  «Per chi fa D (passaggio)» qui sopra. Script delle immagini (fuori da
  git): `out/TASK-588/` della copia principale.
- 2026-12-08: 589 C (#2207) e B (#2209) in `main`; 589 D (privacy,
  `feat/TASK-589-d-privacy-site`) ancora aperta. **D pronta in locale**
  su `test/TASK-588-d-site-guards` (446e5335, da `main` b5b1d59f), worktree
  `.claude/worktrees/task-588-d-site-guards`, **senza push**: 4/4 test di
  `guards.test.mjs` (distanze run/bike/paddle dall'app, nessun «contest»
  nelle 5 lingue; uno sport nuovo in `content.js` senza fonte fa fallire
  il test). Al «589 done on site/»: merge di `main`, `node --test` di nuovo
  (la privacy di 589 D è dentro il controllo), push, PR, «pronta».
- 2026-12-09: D **in `main`** (#2219, 0f24cbe5): `site/tests/guards.test.mjs`
  e i `paths` di `site.yml`. **Task Done.** Resta fuori dal task: la copia
  F.14 del sito online (oggi 934b4764) e gli header di Caddy, passi del
  Coordinatore col sì dell'utente; F4 e D4 li porta il Coordinatore.
  `site/` passa alla 596 e alla frase privacy della 598.
