# TASK-589 — Sito: testi che non corrispondono più all'app

**Stato**: Done (richiuso il 2026-12-22: B4 non si fa, scelta dell'utente; vedi in fondo) · prima: Done (2026-12-08) · A #2192, C #2207, B #2209, D #2210 in `main`
(`84e9176c`). Previsioni confermate dall'utente il 2026-12-08. Restano,
fuori dal codice: la seconda copia del sito online (Coordinatore, col sì dell'utente);
l'OTA per la privacy nell'app; il «Try it» 21 km (B4), scelta dell'utente
**Fase**: 5 · **Gruppo**: S2 della scansione serale del 2026-12-05
(`out/scan-2026-12-05-sera/PROPOSTE.md`, lettura in `lettura/site.md`,
sezioni B, C e G2)
**Branch**: parte 0 `docs/TASK-589-part-0` (senza PR, la raccoglie il
Coordinatore nella PR dei documenti del giorno); poi una PR per parte
**ADR**: nessuno per ora (scelte di testo, non tecniche)
**Numero**: dal Coordinatore (fork 5) il 2026-12-07
**Dipende da**: la scelta 1 dell'utente (2026-12-07, «Sì, tutti gli sport»):
il sito presenta MuW come app di tutti gli sport, come lo Store («MuW: All
Sports Tracker»)
**Si incrocia con**: TASK-588 (S1: difetti, merch, SEO e a11y del sito,
stessa cartella `site/`: i turni li dà il Coordinatore), TASK-574 e il
Coordinatore (privacy: riga dei concorsi e copia online), TASK-578
(concorsi tolti)

## Obiettivo

Il sito (`getmuw.app`) racconta l'app com'era a ottobre: tre sport (Run,
Bike, Paddle), le pagine di allora, niente orologio, solo km/h. Lo Store la
chiama «MuW: All Sports Tracker» e l'app ha **29 sport**.

Alla fine: la pagina principale presenta MuW come app di tutti gli sport,
con il disegno delle forme come cosa che la distingue; le pagine
dell'app sono quelle di oggi; la pagina di un post nomina tutti gli sport;
supporto ed eliminazione dell'account dicono quello che l'app fa oggi;
la privacy ha una riga su chi visita il sito.

**Nessun testo va online prima del sì dell'utente.**

## Fatti presi dal codice (2026-12-08, `main` 534e4bd3)

- **Sport** (`apps/mobile/src/sports/index.ts`, nomi `tLater(...)` dei file
  di ogni sport; gruppi da `packages/shared-types/src/sports/index.ts`):
  - **disegnano una forma (11)**: Run (fino a 21 km nell'app,
    `MAX_APP_DISTANCE_KM`), Bike 10–30, Paddle 1–5, Swim 0,5–3, Hike 1–30,
    MTB 10–30, Roller 5–30, Snowshoes 0,5–3, Wheelchair & stroller 1–5
    (solo cerchio, cuore, stella, luna), Walk 1–30, Gravel 10–30 km;
  - **si registrano con la traccia, senza forma (15)**: Ski,
    Cross-country ski, Ski touring, Paragliding, Mountaineering, Sailing,
    Windsurf, Kitesurf, Surf, Football, Five-a-side, Basketball, Golf,
    Tennis, Padel;
  - **senza traccia (3)**: Gym, Stretching, Yoga.
  Nessuno sport è nascosto da un interruttore. Spenti oggi: `MATCHES_ON`
  (dati partita), `SPOTS_ON`, `FOOD_PHOTO_ON`, `USER_RECIPES_ON`,
  `HEALTH_ENERGY_ON`: **il sito non li nomina**. Accesi: `YOGA_CLASSES_ON`,
  `STRETCH_MODE_ON`.
- **Barra dell'app** (`App.tsx` ~2170–2440, `screens/pageTitles.ts`):
  **Feed, Draw, Messages, Explore** e **Profile**, la tab con la tua foto
  (TASK-278). La scansione diceva «Profile non è più una tab»: è ancora una
  tab, con la foto al posto dell'icona. Manca sul sito solo «Messages».
- **Eliminazione dall'app**: tab del profilo → ingranaggio in alto a destra
  («Settings», `profile/ProfileHome.tsx:163–171`) → in fondo «Delete account»
  (`profile/SettingsPage.tsx:277`), che chiede conferma. Il percorso del sito
  («Profile» → «Settings» → «Delete account») è giusto; manca solo come si
  arriva al profilo.
- **Disegno a mano**: `route/RoutePanel.tsx:102`, «Freehand».
- **Miglia**: `settings/UnitsSetting.tsx` («Miles»).
- **Orologio**: app MuW per Apple Watch (`apps/mobile/targets/watch`, dalla
  1.1.0). L'app Wear OS c'è nel codice ma Android non è ancora su Google
  Play: il sito non la nomina.
- **«Try it» 21 km**: `site/data/drawings.js`, `heart-21000` misura 22,0 km.

## Parti

| Parte | Cosa | File | Testo nuovo? |
|---|---|---|---|
| A | Pagina del post: i nomi dei 14 sport mancanti, nelle 5 lingue | `site/p/texts.js`, `site/tests/post.test.mjs` | no: nomi copiati dall'app |
| B | Pagina principale: tutti gli sport, pagine dell'app, disegno a mano, orologio, mph, «Try it» 21 km | `site/index.html`, `site/content.js`, `site/render.js`, `site/main.js`, `site/styles.css`, `site/tools/make_drawings.py`, `site/data/drawings.js`, `site/tests/guide.test.mjs` | sì, solo inglese (la pagina è solo in inglese) |
| C | Supporto ed eliminazione dell'account, 5 lingue | `site/tools/support_text.mjs`, `site/support/**/index.html`, `site/tools/account_deletion_text.mjs`, `site/account-deletion/**/index.html`, `site/tools/make_support.mjs`, `site/tools/make_account_deletion.mjs` (aggiunti il 2026-12-08: il link e la riga della data passano dai generatori), `site/tests/support.test.mjs`, `site/tests/account-deletion.test.mjs` | sì, inglese + 4 traduzioni |
| D | Privacy: chi visita il sito | `apps/mobile/src/about/content/{en,it,de,fr,es}.ts`, `site/privacy/**/index.html`, e (aggiunti il 2026-12-08, la data è scritta nei test) `apps/mobile/src/about/documents.test.ts`, `apps/mobile/src/about/AboutPage.test.tsx`, `site/tests/privacy.test.mjs` | sì, testo legale, 5 lingue |
| — | Documento | `docs/SITO.md` (nella PR dei documenti) | — |

Ordine proposto: **A** subito dopo il via (nessun testo nuovo) → **C** →
**B** → **D**. B e C toccano file che tocca anche TASK-588 (`index.html`,
`styles.css`; `account_deletion_text.mjs` per l'`<ol>` è solo CSS): il turno
lo dà il Coordinatore. D tocca i testi della privacy dell'app: dopo la riga
dei concorsi (TASK-574/Coordinatore) e prima della prossima copia online
della privacy, così la copia la porta con sé.

**Lingue**: la pagina principale è solo inglese (`docs/SITO.md`) e resta
così. Supporto, eliminazione dell'account, post e privacy sono in en, it,
de, fr, es: dopo il sì all'inglese, le traduzioni seguono i nomi dei tasti
dell'app in ogni lingua (lo controllano i test), col francese al «tu»
(scelta 2 del 2026-12-07) e la virgola decimale (scelta 3). Le traduzioni
si mostrano all'utente insieme alla PR, non si inventano parole che l'app
non usa.

## Testi proposti (inglese; spiegazione in italiano)

### B — Pagina principale (`index.html`, `content.js`)

**Titolo della scheda e anteprime** (`index.html:6`, `:9`, `:12`, `:15`)

- `<title>` e `og:title`: «MuW — All sports tracker that draws on the map»
- `description`: «MuW records 29 sports, from running and skiing to tennis
  and yoga. On foot, by bike or on the water, pick a shape and a distance:
  MuW finds real streets that draw it.»
- `og:description`: «Record every sport. Pick a shape and a distance, and
  MuW finds real streets that draw it.»

*Perché*: allinea il titolo al nome dello Store e dice subito le due cose.

**In cima** (`index.html:41–45`)

- eyebrow: «All sports tracker · 29 sports» (oggi «Run · Ride · Paddle»)
- h1: «Every sport, one app. *Some of them draw.*» (oggi «Draw a shape on
  the map. *Then run it.*»)
- lead: «Record your runs, rides, matches, gym sessions and yoga. On foot,
  by bike or on the water, pick a shape and a distance: MuW finds real
  streets that draw it and guides you along the line.»

*Perché*: «tutti gli sport» come lo Store, ma il disegno resta la cosa
che si prova subito accanto («Try it»).

**01 — How it works** (`index.html:77`)

- h2: «Draw a shape in four steps.» (oggi «Four steps, whatever you move
  on.», che prometteva più dei tre sport mostrati). I tre chip Run, Bike,
  Paddle restano: sono i tre sport con i disegni veri nei dati del sito.

**Passi di Run** (`content.js:16`, `:28`)

- 1: «A heart, a star, a cat, a word from A to Z, the outline of your own
  photo, or a line you draw by hand on the map.»
- 4: «Follow the voice turn by turn, on your iPhone or on MuW for Apple
  Watch, or take the GPX file to any watch. At the end, save the run and
  share the drawing.»

**Bike** (`content.js:35`, `:51`)

- fatto: «Speed in km/h or mph»
- passo 4: «Turns are called ahead of time, and the screen shows your speed
  in km/h or mph.»

**Blocco nuovo sotto i passi: «29 sports»** (`content.js` + `render.js`,
nuovo, dopo le pagine dell'app)

- h3: «29 sports, one app»
- «**Draw a shape** — Run, Walk, Hike, Bike, MTB, Gravel, Roller,
  Wheelchair & stroller, Snowshoes, Swim, Paddle.»
- «**Record your track** — Ski, Cross-country ski, Ski touring,
  Mountaineering, Paragliding, Sailing, Windsurf, Kitesurf, Surf, Football,
  Five-a-side, Basketball, Golf, Tennis, Padel.»
- «**Train** — Gym, Stretching, Yoga, with your plans, routines and live
  yoga classes.»

*Perché*: i nomi sono quelli dell'app, nell'ordine dei suoi gruppi; un
test li confronta con `SPORT_PROFILES`, così un 30° sport rompe il test
finché il sito non lo nomina.

**Le pagine dell'app** (`content.js:81–98`): cinque schede invece di quattro

- Feed: «Activities and drawings from you, from the people you follow and
  from athletes nearby.» (oggi «…by runners nearby»)
- Draw: invariata.
- Messages (nuova): «Private conversations with photos, videos and the
  routes you want to share.»
- Explore: invariata.
- Profile: «Your picture in the bar: your activities, favourite routes,
  gear and the posts you chose to publish.»

**03 — Get the app** (`index.html:99`)

- «MuW is free on the App Store, for iPhone and Apple Watch.»

**«Try it» 21 km**: nessun testo. In `make_drawings.py` si sceglie per 21 km
la rotta del catalogo di Milano più vicina a 21 km senza superarla di oltre
mezzo km; se per il cuore non c'è, il pannello mostra il cuore più vicino
sotto i 21,5 km (scelta tecnica, dell'agente).

### C — Supporto (`support_text.mjs`)

- «Do I need an account?» → «No. You can draw routes, explore and run
  without one. With an account you can save your activities, publish your
  drawings, write to other people and join groups.»
- «How do I delete my account?» → «In «Profile», tap the gear to open
  «Settings», then «Delete account» at the bottom. Everything that is yours
  is deleted at once. Without the app: [Delete your account].» (link a
  `account-deletion/` nella stessa lingua)

### C — Eliminazione dell'account (`account_deletion_text.mjs`)

- intro: «MuW: All Sports Tracker is the app by Luca Pallaoro to record
  your sports and draw routes shaped like a heart, a word or a picture.
  You can delete your account and everything that is yours at any time,
  from the app or by email.»
- riga nuova sotto il titolo: «Last updated: <giorno della PR>», come la
  privacy.
- passi:
  1. «Open MuW and tap «Profile», your picture in the bar at the bottom.»
  2. «Tap the gear at the top right to open «Settings».»
  3. invariato: «At the bottom, tap «Delete account» and confirm.»
- «What is deleted», l'elenco intero (le righe nuove seguono le frasi della
  privacy, `about/content/en.ts:365–509`):
  - your profile: username, bio, picture, email address and phone number;
  - your activities, the drawings and posts you published, your published
    recipes, your gym plans and stretching routines, and your gear;
  - your favorites, comments, reactions, who you follow and who follows
    you;
  - your private messages, with their photos and videos, and your messages
    in group chats;
  - your groups, memberships, requests and invites (a group you run passes
    to another member first), your group runs and your answers;
  - your yoga classes and bookings;
  - the messages you sent with «Send feedback»;
  - your live shares, the sleep you shared, and your weigh-ins, goal
    weight and milestones;
  - your game data and any notification waiting to be sent;
  - the push token of your phone and the sessions of your phones.
- «What stays», righe nuove in fondo:
  - «on your phone only, never on our server: your «Nutrition» diary and the
    photos of your meals, until you remove them or uninstall the app;»
  - «copies of your plans, routines and recipes that other members saved
    stay with them.»
- link alla pagina: dal supporto (sopra) e nel piede della pagina
  principale, «Delete your account», accanto a «Privacy» e «Support»
  (`index.html:104–115`, il turno del piede con TASK-588).

### D — Privacy: chi visita il sito (testo dell'app, poi `make_privacy.mjs`)

Sezione nuova in fondo a «Where your data is…» (posto esatto da decidere
nel codice, accanto a «Live sharing»):

> **This website.** getmuw.app sets no cookies and has no statistics and no
> ads. Like any website, our server sees the internet (IP) address of whoever
> opens a page, to send it, and keeps it in its log for [N] days. The pages
> of a live share and of a post load their map from OpenFreeMap, which sees
> that address too, but not who you are.

**[N]**: da leggere sul server (log di Caddy del sito) prima della PR: è un
fatto, non si inventa. Lo chiede il Coordinatore, che ha il server.

## Domande

1. **All'utente** (una, con la proposta): approva i testi inglesi qui sopra
   (B, C, D), con la frase in cima «Every sport, one app. *Some of them
   draw.*»? Se sì, le traduzioni di C e D si fanno sulle parole dell'app e
   gli si mostrano nella PR.
2. **Al Coordinatore**: il turno di `site/` con TASK-588 (`index.html`,
   `styles.css`); il turno di D sui testi della privacy dopo TASK-574; il
   numero di giorni dei log di Caddy del sito (D).

## Prova

Test del sito (`node --test site/tests`, in CI); in locale solo i test
toccati. Sul telefono: il percorso dell'eliminazione con la 1.2.2 (C),
dall'utente quando capita.

## Diario

- 2026-12-08 — parte 0: fatti presi dal codice, testi scritti, domande
  pronte. Nessun codice.
- 2026-12-08 — l'utente approva i testi inglesi di B, C e D così come
  sono qui sopra («Sì, approvati»), frase in cima compresa. Le traduzioni
  di C e D si fanno sulle parole dell'app e si mostrano nella PR. Il
  numero di giorni dei log (D) resta da leggere sul server. Si aspetta il
  via del Coordinatore e i turni su `site/` con TASK-588.
- 2026-12-08 — **parte A fatta**: PR #2192 in `main` (`9410786e`), i 14
  nomi mancanti nelle 5 lingue e un test che lega i nomi agli sport
  dell'app. Il Coordinatore: «Profile» è ancora una tab, resta com'è.
- 2026-12-08 — D, fatto letto dal Coordinatore sul server: il Caddy del sito
  non tiene un log delle visite; un indirizzo compare solo nelle righe
  d'errore del registro di sistema, che non ha un limite in giorni. Il
  testo di D diventa il fatto com'è, al posto di «[N] days»: «getmuw.app
  keeps no log of visits: our server sees the IP address of whoever opens
  a page only to send it. Only technical error lines may hold an address,
  kept in the server's system log until it is cleared.» — **previsione
  dell'agente, da confermare dall'utente** (regola della notte del
  Coordinatore, 2026-12-08). Nessun passo dei 30 giorni sul server.
- Turni: C, B, D dopo «588 C in main» (lo scrive il Coordinatore).
- 2026-12-08 — «588 C in main» (a2d8b721): **parte C** in PR #2207
  (`8a315b8b`). Testi inglesi come approvati. **Previsione dell'agente, da
  confermare dall'utente**: tutte le traduzioni it/de/fr/es di C, cioè in
  `support_text.mjs` le due risposte «Do I need an account?» e «How do I
  delete my account?» (con «Senza l'app:» e simili prima del link), e in
  `account_deletion_text.mjs` per ogni lingua `updated`, `intro`, i passi 1
  e 2, le 10 righe di «What is deleted» (5 nuove o cambiate) e le 2 righe
  nuove di «What stays». Il link del supporto usa come testo il titolo
  della pagina («Delete your MuW account», non «Delete your account»), la
  data è quella della PR (8 dicembre 2026). Le parole dei tasti sono quelle
  dell'app in ogni lingua.
- 2026-12-08 — «#2207 in main» (ad7460bd): **parte B** in PR #2209
  (`1dfd7a85`), testi inglesi come approvati, nessuna traduzione (la home è
  solo inglese). Scelta di forma dell'agente: il blocco «29 sports, one
  app» è un titolo con tre schede come quelle delle pagine (nome del gruppo
  e sport), non tre righe. File toccati: quelli della riga B tranne
  `make_drawings.py` e `data/drawings.js`.
- **«Try it» 21 km (B4) non fatto**: `site/tools/make_drawings.py` non gira
  più sui dati di oggi (`catalog/seed/milano.json` non ha la lumaca da 5
  km, `apps/mobile/src/feed/sampleFeed.json` non ha `firenze-horse-10000-0`).
  Rimetterlo in piedi ridisegna i disegni del sito (le rotte di «Try it» e
  di «Best drawings»): è un cambio visibile, da decidere fuori da questa
  parte. Proposta pronta: per il tasto 21 km la rotta della stessa forma più
  vicina a 21 km entro 21,5 km (cuore 20,7, farfalla 21,2), in un task o
  una parte a sé dopo aver scelto forme e disegni che esistono ancora.
- 2026-12-08 — «#2209 in main» (b5b1d59f): **parte D** in PR #2210
  (`948ab1c6`). Sezione nuova «This website» dopo «Sharing live», nelle 5
  lingue, e data della privacy 8 dicembre 2026. **Previsione dell'agente, da
  confermare dall'utente**: la frase del fatto letto sul server (al posto di
  «[N] days»), le traduzioni it/de/fr/es della sezione («Questo sito»,
  «Diese Website», «Ce site», «Este sitio web») e la data nuova. Un test
  nuovo in `documents.test.ts` chiede la sezione in tutte le lingue.
  Cambiando i testi dell'app, la privacy nell'app cambia con il prossimo OTA.
- 2026-12-08 ~15:05Z — l'utente approva le tre previsioni di D («Sì,
  approvo»): la frase sul registro delle visite, le traduzioni it/de/fr/es di
  «This website» e la data 8 dicembre 2026. Il Coordinatore (fork 6) arma
  #2210 (`948ab1c6`). Le previsioni di C (traduzioni, testo del link,
  data) e la forma a schede di B restano nella lista del mattino.
- 2026-12-08 — «#2210 in main» (`84e9176c`). **Esito**: il sito presenta MuW
  come app di tutti gli sport (home, 29 sport dal codice dell'app, pagine
  dell'app di oggi), la pagina del post nomina tutti gli sport, supporto ed
  eliminazione dell'account dicono quello che l'app fa oggi, la privacy ha
  «This website». Online c'è ancora la copia di `a2d8b721`: B, C e D vanno
  online con la seconda copia. Seguito da decidere: B4.
- 2026-12-08 15:38Z — l'utente conferma le previsioni di C (traduzioni
  it/de/fr/es, testo del link «Delete your MuW account», data) e la forma a
  schede del blocco dei 29 sport in B («Sì, confermo traduzioni e schede»).
  Resta la seconda copia del sito (Coordinatore, col sì dell'utente), l'OTA
  della privacy e B4.

## Riaperto il 2026-12-22

Riaperto su scelta dell'utente («riapri le task chiuse ma non finite»). Lavoro rimasto: il «Try it» 21 km (B4). `site/tools/make_drawings.py` non gira più sui dati di oggi; rimetterlo in piedi ridisegna le rotte di «Try it» e di «Best drawings», cambio visibile da far vedere all'utente prima della copia del sito. Proposta già scritta sopra: la rotta della stessa forma più vicina a 21 km entro 21,5 km. Verificato il 2026-12-22 nel repository: la seconda copia del sito è fatta (copia del 12-12 da `67c3e8ca`, che contiene `84e9176c`) e la privacy è nell'app dall'OTA 47 (`27e7a88f`). Resta solo B4.

**Richiuso il 2026-12-22** — scelta dell'utente: alla domanda «Rifaccio il
tasto "Try it" da 21 km con la farfalla da 21,2 km?» ha risposto «Lascia
perdere B4». Il tasto da 21 km non si fa e `site/tools/make_drawings.py`
resta com'è; sito e privacy sono già online. Nessun lavoro rimasto.
