# TASK-595 — Le forme di stagione in «Explore»

**Stato**: Done (2026-12-09: OTA 41 con la riga accesa, sguardo
dell'utente sul telefono «Va bene») · **Fase**: 5 · **Branch**: `docs/TASK-595-part-0`, poi
`feat/TASK-595-a1-season-calendar`, `feat/TASK-595-a2-season-row`,
`feat/TASK-595-a3-seasons-on`
· **ADR**: ADR-0461 (bozza, Proposta) · numero dal Coordinatore (fork 6)

## Obiettivo

In «Explore», nei giorni di una festa o di una stagione (San Valentino,
Pasqua, Halloween, Natale…), una riga in alto propone la **forma di
stagione già pronta vicino a te**, presa dal catalogo, più una carta per
farla disegnare dal punto di partenza. **Non è un concorso**: niente
vincitori, premi, classifiche né contatori (i concorsi li ha tolti l'utente,
TASK-578).

Viene dall'analisi di mercato del 2026-12-07/08
(`out/analisi-mercato-2026-12-07/ANALISI.md` §4(a) punto 1): l'utente
«Sì, i 5 rapidi» il 2026-12-08; numeri dal Coordinatore (fork 6).

## Contesto da leggere

- `catalog/README.md`: il seme, le forme di TASK-516 (inverno, feste),
  «La revisione e i 3000 disegni nuovi».
- `services/api/shaperoute_api/recommended.py` (`near`, `NOT_PROPOSED`) e
  `GET /recommended-routes` in `app.py`: **solo lettura**.
- `apps/mobile/src/explore/ExploreScreen.tsx` (l'intestazione della lista),
  `RecommendedRow.tsx`, `recommendedRoutes.ts`, `themedIdeas.ts`
  (`nearMeRequest`), `RouteCard.tsx`.
- ADR-0347, ADR-0411, ADR-0416, ADR-0434 (volpe, medaglia e campana non si
  propongono più).

## Cosa c'è già (letto il 2026-12-08 su `main` b5b1d59f)

1. **Il seme ha già le forme delle feste**, in molte città (63 file di
   città, 4782 percorsi). Conteggi (percorsi · città):

   | Forma / parola | Percorsi | Città |
   |---|---|---|
   | `heart` | 428 | 60 |
   | `sun` | 435 | 63 |
   | `moon` | 446 | 61 |
   | `butterfly` | 404 | 59 |
   | `star` | 370 | 60 |
   | `cat` | 147 | 49 |
   | `stocking` | 70 | 38 |
   | `candy_cane` | 58 | 36 |
   | `easter_egg` | 43 | 34 |
   | `santa_hat` | 46 | 32 |
   | `ghost` | 20 | 9 |
   | `rabbit_head` | 13 | 10 |
   | `christmas_tree` | 10 | 6 |
   | `snowflake` | 4 | 2 |
   | `flower` | 3 | 2 |
   | `four_leaf_clover` | 3 | 2 |
   | parole `KISS` · `LOVE` · `XOXO` · `JOY` · `NOEL` · `SNOW` | 33 · 27 · 20 · 31 · 19 · 19 | idem |

   `bell` c'è nel seme ma **non si propone** (ADR-0434): fuori dal
   calendario.
2. **L'API sa già filtrare per forma**: `GET /recommended-routes?lat&lon&
   radius_m&shape&activity` (`shape` vale anche per una parola, in
   maiuscolo), raggio fino a 50 km (`MAX_RADIUS_M`), fino a 60 percorsi.
3. **Fare una forma da un punto qualsiasi c'è già**: «Make it near me» di
   «Ask for a route» (`themedIdeas.nearMeRequest`, `onAsk` di
   `ExploreScreen`) manda le parole; l'AI le interpreta, il motore fa il
   percorso.

## Le risposte alle condizioni del Coordinatore

### Catalogo, seme, server

**Solo app.** Nessuna modifica al seme, al catalogo, a `services/api` né al
server: le forme ci sono già e l'API già filtra. Nessuna migrazione (la
0113 resta libera). Nessun passo del server.

Dove la forma non c'è vicino (fuori dalle 63 città, o `ghost` che è solo in
9), c'è la carta «Disegnala vicino a me». Un giro del catalogo per avere le
forme di stagione in più città (soprattutto `ghost`, `christmas_tree`,
`rabbit_head`) sarebbe un **task a parte**, con l'occhio dell'utente
(regole di TASK-521) e un passo del server: **non** è in questo task; si
propone solo se l'utente lo vuole dopo aver visto la riga.

### Il motore

**Non cambia.** Nessun file di `services/route-engine/` si tocca. La riga
mostra percorsi già fatti (il seme); la carta «Disegnala vicino a me» passa
dalla strada di sempre (parole → AI che interpreta → motore che decide).

### Come una stagione si sceglie, si mostra e si ritira

- **Il calendario sta nell'app**, in un file nuovo
  `apps/mobile/src/explore/seasons.ts`: una tabella di stagioni
  `{ id, from, to, shapes, words, near? }`. `from`/`to` sono giorni
  dell'anno `MM-DD` inclusi (anche a cavallo d'anno, 27/12–06/01), oppure,
  per Pasqua, giorni contati dalla domenica di Pasqua (calcolo gregoriano,
  occidentale: 2026-04-05, 2027-03-28, 2028-04-16).
- **Il giorno è quello del telefono** (data locale, fuso del telefono). Se
  in Explore si sceglie una città lontana, il giorno resta quello del
  telefono: per stagioni di una settimana non cambia niente.
- **Una stagione alla volta.** Se due si sovrappongono (Pasqua mobile sulla
  Primavera nel 2027), vince la prima della tabella: le feste prima delle
  stagioni. Un test lo controlla anno per anno.
- **Per città**: il campo facoltativo `near` (città del catalogo e raggio)
  fa vedere una festa locale solo quando il punto di Explore (la partenza o
  la città scelta) è entro quel raggio. Il primo calendario **non ha feste
  locali**: le sceglie l'utente quando vuole (es. Trento a fine giugno).
- **Si mostra**: una funzione pura `seasonOn(day, place)` dice la stagione
  del giorno (o nessuna). La riga chiede all'API, per ogni forma o parola
  della stagione (al massimo 6 richieste: Natale ne ha 6, approvato dall'utente), i percorsi entro 50 km dal punto
  di Explore; li mostra la migliore di ogni forma per prima, la più vicina a
  parità.
- **Si ritira da sola**: il giorno dopo `to` la funzione non la dà più, la
  riga sparisce. Nessuno stato sul server, nessun dato da cancellare. I post
  delle corse fatte restano come ogni post.
- **Tra una festa e l'altra**: scelta C2 dell'utente, sotto.

### Chi sceglie e approva forme e testi

**L'utente**, sempre: il calendario, le forme di ogni stagione e i testi.
Ogni cambio del calendario è una PR piccola su `seasons.ts` più un OTA,
col suo sì. Proposta del primo calendario (da approvare o cambiare, **non
deciso**):

| # | Stagione (testo in inglese · in italiano) | Giorni | Forme | Parole |
|---|---|---|---|---|
| 1 | New Year · Anno nuovo | 27/12 – 06/01 | `star` | `GO`, `YES` |
| 2 | Valentine's Day · San Valentino | 07/02 – 14/02 | `heart` | `LOVE`, `KISS`, `XOXO` |
| 3 | Spring · Primavera | 20/03 – 26/03 | `butterfly`, `flower` | — |
| 4 | Easter · Pasqua | Pasqua −6 – Pasquetta | `easter_egg`, `rabbit_head` | — |
| 5 | Summer solstice · Solstizio d'estate | 18/06 – 24/06 | `sun` | — |
| 6 | World Heart Day · Giornata mondiale del cuore | 22/09 – 29/09 | `heart` | — |
| 7 | Halloween | 24/10 – 31/10 | `ghost`, `cat`, `moon` | — |
| 8 | Christmas · Natale | 01/12 – 26/12 | `christmas_tree`, `candy_cane`, `stocking`, `santa_hat` | `NOEL`, `JOY` |

Note: Natale è in corso adesso: se la parte A entra presto, si vede già
quest'anno. «World Heart Day» si usa come nome del giorno, senza logo né
richiami alla World Heart Federation.

### Cosa vede l'utente e dove

Solo in **Explore**, quando mostra le corse (attività di default), sotto la
scelta della città e sopra «Recommended»:

- intestazione della sezione col nome della stagione in maiuscolo
  (`CHRISTMAS` · «NATALE») e a destra «until Dec 26» · «fino al 26 dic»;
- una riga: «A shape for the season, ready near you.» · «Una forma di
  stagione, già pronta vicino a te.»;
- le carte dei percorsi (le `RouteCard` di sempre, con la distanza dalla
  partenza), al massimo 8;
- in fondo una carta «Draw it near me» · «Disegnala vicino a me», che
  sceglie in «Draw» la prima forma della stagione a 5 km, come il pulsante
  con lo stesso nome sulle carte di Explore (TASK-313, `useDrawAgainOf`;
  in A2 al posto di «Ask for a route», col sì del Coordinatore). Senza
  punto di partenza, niente riga.

Niente in Home, Draw, Feed, notifiche. Niente numeri di partecipanti.

### Scelte dell'utente (una alla volta, con la proposta)

**Risposte dell'utente (2026-12-08)**: C1 «Sì, così» (15:12Z), C2 «Forma
della settimana» (15:13Z), C3 «Sì, questi» (15:13Z). Testi di C3 in
inglese e italiano come sotto, più «This week's shape, ready near you.» ·
«La forma di questa settimana, già pronta vicino a te.» per la forma della
settimana; tedesco, spagnolo e francese tradotti dall'agente
(«previsione»). Via del Coordinatore (fork 6) alla parte A lo stesso
giorno.

- **C1 — Il calendario** della tabella sopra. Proposta: **così com'è**.
- **C2 — Tra una festa e l'altra.** Proposta: **«Shape of the week» ·
  «Forma della settimana»**, a rotazione fra le otto forme che si leggono
  meglio e sono in più città (`moon`, `sun`, `circle`, `heart`,
  `butterfly`, `star`, `fish`, `donut`), una per settimana ISO. In
  alternativa: niente riga.
- **C3 — I testi** di sopra (inglese e italiano; tedesco, spagnolo e
  francese li scrive l'agente come per ogni testo).

### Test (deterministici)

- `seasons.test.ts`: primo e ultimo giorno di ogni stagione e il giorno
  dopo (nessuna); il cavallo d'anno; Pasqua 2026–2030 contro date note;
  nessuna sovrapposizione senza la regola dell'ordine, anno per anno dal
  2026 al 2035; ogni forma è una `Shape` del contratto e non è in
  `fox_head`/`medal`/`bell`; ogni parola è nel seme di almeno una città;
  al massimo 6 forme+parole per stagione; la «forma della settimana» per
  settimana ISO; `near` con una stagione finta di prova.
- Un test di guardia sui testi: nessuna parola di gara (`win`, `winner`,
  `prize`, `contest`, `ranking`, `leaderboard` e le loro traduzioni).
- `SeasonRow.test.tsx`: con `fetch` finto e la data passata come
  parametro — riga assente senza stagione, carte nell'ordine, carta
  «Draw it near me» in fondo e la sua richiesta, nessuna carta senza
  partenza, errore di rete = solo la carta di disegno.
- Nessun test usa l'ora vera: il giorno entra come argomento.

### Divisione in PR

1. **A1** — `feat/TASK-595-a1-season-calendar`: `seasons.ts` (calendario,
   Pasqua, `seasonOn`, forma della settimana) + `seasons.test.ts` + i testi
   nelle tabelle delle lingue. Niente di visibile.
2. **A2** — `feat/TASK-595-a2-season-row`: `SeasonRow.tsx`,
   `seasonRoutes.ts` (la richiesta con `shape`), i loro test, e le poche
   righe che la montano in `ExploreScreen.tsx`, dietro
   `SEASONS_ON = false`.
3. **A3** — `feat/TASK-595-a3-seasons-on`: `SEASONS_ON = true` dopo che
   l'utente l'ha vista sul telefono (sì dell'utente); esce con un OTA del
   Coordinatore.

Poi i documenti di chiusura nel batch del giorno (fork 6).

### Privacy e notifiche

- **Nessun dato nuovo**: la riga fa le stesse richieste di Explore, col
  punto arrotondato al chilometro come oggi (TASK-363). Il server già
  registra `recommended_list` con la forma: niente di nuovo.
- **Nessuna notifica** in questo task. Un avviso «è cominciata la settimana
  del cuore» sarebbe una scelta di prodotto a parte, con lato server.
- L'informativa sulla privacy non cambia.

## Cosa fare

1. Aspettare il via del Coordinatore e le scelte C1–C3 dell'utente.
2. A1, A2, A3 come sopra, una PR alla volta.

## Criteri di accettazione

- [ ] Con la data di un giorno di stagione, Explore mostra la riga con le
      forme di quella stagione vicine al punto, e la carta «Draw it near
      me».
- [ ] Il giorno dopo la fine della stagione la riga non c'è (o c'è la
      forma della settimana, se C2 la vuole).
- [ ] Nessun file di `services/route-engine/`, `services/api/` o
      `catalog/` cambia.
- [ ] Nessun testo parla di vincere, premi o classifiche (test).
- [ ] Test deterministici verdi; `tsc` pulito.

## File toccati

Parte 0 (solo documenti):

```
docs/tasks/TASK-595.md
docs/DECISIONS.md
docs/INDEX.md
```

Parte A (previsti):

```
apps/mobile/src/explore/seasons.ts            (nuovo)
apps/mobile/src/explore/seasons.test.ts       (nuovo)
apps/mobile/src/explore/seasonRoutes.ts       (nuovo)
apps/mobile/src/explore/SeasonRow.tsx         (nuovo)
apps/mobile/src/explore/SeasonRow.test.tsx    (nuovo)
apps/mobile/src/explore/ExploreScreen.tsx     (poche righe: la riga montata)
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts   (i testi; turno con TASK-590)
```

## Fuori scope

- Concorsi, premi, classifiche, contatori di chi l'ha fatta.
- Nuovi disegni nel catalogo o un giro del seme (task a parte, passo del
  server, occhio dell'utente).
- Notifiche, Home, Draw, Feed, sito (la galleria è TASK-596).
- Le altre attività di Explore (bici, acqua): solo le corse in A.
- Feste locali vere: il meccanismo c'è, le feste le sceglie l'utente dopo.
- Qualsiasi modifica al motore o all'API.

### Parte C — due difetti della scansione del 2026-12-10 (gruppo G7)

Numero dal Coordinatore (fork 6), via e lista dei file il 2026-12-10;
branch `fix/TASK-595-c-season-row`, PR #2278. File toccati:

```
apps/mobile/src/explore/SeasonRow.tsx
apps/mobile/src/explore/SeasonRow.test.tsx
apps/mobile/src/explore/seasons.ts
apps/mobile/src/explore/seasons.test.ts
```

1. Il giorno della riga si guarda di nuovo a mezzanotte e quando l'app
   torna davanti (ADR-0461, «Aggiunta»): niente più «CHRISTMAS until
   Dec 26» il 27 con Explore rimasto aperto.
2. Il nome della stagione in maiuscolo ha per VoiceOver un'etichetta in
   minuscolo dallo stesso testo tradotto, in tutte le lingue.

Prove con timer finti in ora locale (verdi anche con `TZ` Bangkok,
Kiritimati, Los Angeles); nessun timer né ascolto dopo lo smontaggio.
Resta: l'OTA dopo il 43, col sì dell'utente tramite il Coordinatore.

## Esito

- **A1** #2213 in `main` (4bae0439, 2026-12-08): `seasons.ts`, test, testi
  nelle 4 lingue (de/es/fr «previsione»).
- **A2** #2220 in `main` (2991552c, 2026-12-08): la riga in Explore;
  «Draw it near me» passa la porta di «Draw» a `ExploreScreen` come prop
  (una riga in `App.tsx`, non il Provider: meno righe mosse); la riga c'è
  solo con quella porta (in un test di una schermata no, come nel Feed).
  Settimo file, accettato dal Coordinatore: `tabs/TabSwipeOwners.test.ts`
  (la riga fra gli scorrimenti orizzontali).
- **A3** #2221 in `main` (0806f2ca, 2026-12-08): `SEASONS_ON = true`. Sì
  dell'utente alle 15:44Z, «Accendi ora»: accesa prima dello sguardo sul
  telefono (Natale dura fino al 26/12); se non piace si rispegne con un
  altro OTA.
- **Incidente** (2026-12-08): con #2220 e #2221 entrambe in `main`, il job
  mobile di `main` è diventato rosso in 8 file di test dell'app intera
  («Found multiple elements with text: Star · 5.1 km»): quei test
  disegnano Explore col calendario vero, e il loro finto server risponde a
  ogni `/recommended-routes`, `shape=` compreso, con lo stesso fixture. La
  #2221 da sola era verde perché la sua base non aveva la #2220; la prova
  in locale di A2+A3 insieme aveva guardato solo `src/explore`.
  **#2234** (d4a7984e) ha rispento la riga per riaprire `main`; **#2236**
  (2f1bd2c4) l'ha riaccesa con `explore/seasonClock.ts` (`seasonToday()`),
  `jest.setup.ts` che fissa solo quel giorno (2027-05-12, nessuna stagione,
  forma della settimana `fish`) via `jest.setupFiles` in `package.json`
  (solo la chiave `jest`, impronte uguali), il filtro dei percorsi sulla
  forma chiesta in `seasonRoutes.ts` e `AppPages.test.tsx` che non conta
  le richieste `&shape=`. Lezione: prima di accendere una cosa montata
  nell'app, provare in locale anche tutti gli `__tests__/App*`.
- **OTA 41** (2026-12-08 ~18:05Z, da `main` 2f1bd2c4, sì dell'utente al
  Coordinatore) con la riga accesa; l'utente l'ha guardata sul telefono il
  2026-12-09: «Va bene».
- `AppFavorites` («Kept 1 Oct 2026») è rosso anche su `main` pulito, senza
  la riga: non è di questo task.
- **Seguito = TASK-604** «Seasonal shapes in more catalogue cities»: il giro
  del catalogo per le forme di stagione in più città (soprattutto `ghost`,
  `christmas_tree`, `rabbit_head`), scelto dall'utente il 2026-12-09
  (18:12Z); numero dal Coordinatore (fork 6), parte dopo Natale sulla
  parola dell'utente. Le feste locali nel calendario restano possibili,
  non chieste.
