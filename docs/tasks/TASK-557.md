# TASK-557 — L'app più fluida e più leggera, senza cambiare cosa si vede

**Stato**: Done (2026-12-05) — A–F tutte in main: A1 #1964, A2 #1991, B
#1959, attrezzatura #1971, C #1976, D #1980, E #1993, F #2014 (2af28d83),
privacy #2015 (30419532). Esito: stesso aspetto, meno lavoro (animazioni
ferme fuori schermo, meno risvegli e render, numeri dell'acqua e dello
scialpinismo per fix da ~25–46 ms a ~0,01 ms), mappa pronta ~450 ms prima e
senza unpkg. Restano l'OTA dopo il 35 (F e privacy), la copia della privacy
sul sito (Coordinatore, col sì dell'utente) e lo sguardo sul telefono.
**Fase**: 5 · **Branch**: `docs/TASK-557-part-0`
**ADR**: ADR-0439 (parte F: MapLibre dentro l'app al posto di unpkg). A–E
nessuna: memo, accumulatori incrementali come la 534 C, un hook.
**Numero**: dal Coordinatore (fork 4), 2026-12-04

## Obiettivo

Meno lavoro JS, meno rete e meno batteria nell'app mobile, **senza cambiare
nulla di ciò che l'utente vede**: stessi testi, stessi numeri, stesse
animazioni, stesse scelte di prodotto. Solo app (OTA), nessuna build nativa,
nessuna dipendenza nuova.

## Da dove viene

Gruppo 5 («App più fluida») della lettura del 2026-12-04
(`out/prova-app-2026-12-04/PROPOSTE.md`; rapporto completo con le righe in
`out/prova-app-2026-12-04/lettura/app-mobile.md`, letto su `main` f93fb423).
L'utente ha detto «Sì, tutti e 7» il 2026-12-04. Tutti i guadagni del
rapporto sono **stime dalla lettura del codice, non misure**.

Il punto A6 (lingue caricate al primo uso) **non** è di questo task: va alla
TASK-536.

## Parti

Una PR per parte, ciascuna da `main`. L'ordine tiene conto di chi tiene i
file oggi (verificato il 2026-12-04 su `main` bec8d9aa e sulle PR aperte).

### A — Animazioni ferme fuori schermo (punto A4)

- Hook nuovo `useOnScreen()`: `OnScreenContext` (`ui/backLayers.ts`, già
  fornito da `PageSlot`) **e** `AppState` attivo.
- `TodayCard` (battito dello stretching): il loop parte solo se
  `useOnScreen()` è vero.
- Bagliore di «Disegna» (`RoutePanel.tsx`, `DrawButton`): stesso controllo,
  e il loop diventa tutto nativo (un solo `timing` nativo di 2,6 + 1,1 s con
  l'interpolazione ferma nei primi 2,6 s, al posto di `Animated.delay` che
  usa il driver JS). L'effetto visto resta identico: stessa pausa, stessa
  passata, stessa curva.
- **Attesa**: `RoutePanel.tsx` è nella PR aperta #1945 (TASK-540 E2). La
  parte A si divide se serve: **A1** hook + `TodayCard` subito, **A2**
  `RoutePanel` dopo il merge della #1945.

### B — I piccoli (punto A5, senza «Giorni»)

- **Attrezzatura dello sci** (`ski/DayChoices.tsx`): `saveGear` non a ogni
  lettera ma con un ritardo di ~400 ms e all'uscita dal campo (blur /
  smontaggio): resta «tenuta sul telefono mentre cambia».
- **Outbox dello sci** (`ski/useSkiDayOutbox.ts`): l'intervallo di 60 s si
  arma solo mentre c'è un giorno in coda e si ferma con l'app dietro. Il
  cambio è dentro l'hook: `App.tsx` non si tocca.
- **Foto del cibo** (`nutrition/photo/photoReadingStore.ts`): con l'app
  dietro niente richieste; al ritorno una richiesta subito, poi il ritmo di
  sempre (schema di `useLives.ts` / `followRequests.ts`). Rispetta meglio la
  scelta del 12-03 («mentre l'app è aperta»).
- **Non letti** (`messages/messagesDoor.ts`): se i conteggi non cambiano si
  tiene lo stesso oggetto, così i 16 lettori non si ridisegnano ogni minuto.

### C — Feed ed Esplora (punto A2)

- `useFeedAds`: senza rete pubblicitaria (`network.views === null`, cioè la
  build dello store) nessuno stato: `see` non fa nulla, nessun effetto.
- Feed: `renderItem` e `keyExtractor` stabili (`useCallback`); una riga in
  `memo` in un file nuovo (`feed/FeedRow.tsx`) che riceve il post e le
  funzioni stabili, così le closure `onOpen` per riga non rompono il memo.
  `FeedPost`, `PhotoFeedPost`, `SleepFeedPost`, `StylePost`, `MuwPost`
  esportati in `memo` (firma delle props invariata: gli altri chiamanti non
  cambiano).
- Esplora: stesso schema per le righe (`renderItem` e la funzione `card`
  stabili).
- Test nuovo che conta i render: scorrendo, un post nuovo visto non
  ridisegna le card già montate (schema della 503 D).

### D — «Giorni» dello sci (punti A1 e A5 «mappa dei Giorni»)

- `SkiDayRow`: le miniature da 44 pt con la foto piccola (`size=thumb`, lato
  corto 360 px) invece di quella da 1080 px. Serve una voce `thumbSource`
  nella porta dei disegni (`social/drawingsDoor.ts`, accanto a
  `photoSource`, con `drawingThumbSource` di `api/drawings.ts`). Il giorno
  aperto (`SkiDayPhotos.tsx`) resta con la foto intera.
- `SkiDaysPage`: `seasonResortsOf(season)` in `useMemo`, così `SeasonMap` non
  ricostruisce l'HTML della mappa a ogni render; `SkiDayRow` in `memo` con
  `onOpen(day)` stabile.
- Una `FlatList` al posto della `ScrollView` oltre ~60 giorni **non** è in
  questa parte: si decide dopo la misura, se il memo non basta.
- **Attesa**: parte solo **dopo il merge della TASK-539 B** (#1943, che tiene
  `SkiDayRow.tsx` e `SeasonMap.tsx`).

### E — Numeri dell'acqua e dello scialpinismo incrementali (punto A3)

- `water/topSpeed.ts` (velocità tenuta 10 s / 3 s) e `water/surfWaves.ts`
  (onde): accumulatori tenuti fra un fix e il successivo, come le somme del
  volo della 534 C; ricalcolo completo solo se la traccia non cresce in coda
  (pausa, fix tolto, traccia nuova). `waterNumbers.ts` / `WaterLive.tsx`
  usano l'accumulatore.
- `SkiTourLive.tsx`: `mountainTour(track, byHand)` incrementale sulla coda,
  in un file nuovo accanto a `activities/mountainPhases.ts` (che non cambia
  se non serve); ricalcolo completo quando cambiano i cambi pelli a mano.
- **Test «stessi numeri»** (come `flightSumsSame.test.ts`): su tracce vere e
  sintetiche, fix per fix, il risultato incrementale è identico a quello
  completo. **I numeri scelti dall'utente il 12-02 («10 secondi tenuti»)
  restano identici**: cambia il come, non il cosa.
- **Attesa**: parte solo **dopo la TASK-533 C2** (`feat/TASK-533-c2-water-today`;
  non tocca questi file, ma l'ordine è quello deciso dal Coordinatore).

### F — MapLibre dentro l'app (aggiunta dal Coordinatore il 2026-12-05, ADR-0439)

- La libreria della mappa (MapLibre GL JS 5.24.0: 1,06 MB di JS, 275 KB
  compressi; 70 KB di CSS) viaggia con l'app invece di arrivare da unpkg a
  ogni avvio a freddo. Copiata nel repo con la sua LICENSE BSD-3 e uno script
  che ne controlla lo SHA; **niente `maplibre-gl` in `package.json`**.
- Strada A, poi rifatta come modulo: `apps/mobile/vendor/mapLibreSource.ts` (scritto da
  `scripts/copy-maplibre.mjs`, SHA controllato) tiene la libreria come
  testo; i costruttori di pagina scrivono due segni, e `withMapLibre` ci
  mette la libreria quando la pagina va alla WebView. Nessun asset, nessuna
  modifica di Metro: solo JS, quindi **un OTA** (vedi ADR-0439).
  `vendor/` = codice di terzi generato, fuori dai test che leggono il codice
  dell'app (il primo giro in `src/map/` faceva rosso `noHandFontSize` della
  TASK-540 per un `fontSize:48` della libreria). Il bundle
  cresce di circa 1,1 MB, una volta.
- Anche la pagina del video della corsa (`share/videoPage.ts`) prende
  MapLibre da dentro l'app; solo three.js (gli animali 3D) resta su unpkg.
- Misura al simulatore (2026-12-05, Expo Go, aperture a freddo con la mappa
  per prima, mediane): dal disegno della mappa a MapLibre pronta 1519 ms su
  main, 1069 ms con la F (circa 450 ms prima); senza rete verso unpkg la
  mappa di main non arriva mai (0 su 3), con la F non dipende dalla rete.
  Costo: il blocco JS al disegno della mappa passa da circa 63 a circa
  100 ms. Dati in `out/TASK-557/runs/` e `summary.txt` del checkout
  principale.
- La riga della privacy su unpkg («serve la libreria della mappa») cambia in
  un commit a parte, al turno della privacy dato dal Coordinatore, nello
  stesso OTA della F; il testo nuovo è una scelta dell'utente (domanda fatta
  il 2026-12-05; l'utente ha scelto «unpkg serve la libreria degli animali
  3D del video, quando ne crei uno.», con le traduzioni nelle altre quattro
  lingue).

## File toccati

Percorsi sotto `apps/mobile/src/`, ciascuno coi suoi test.

| Parte | File nuovi | File da cambiare |
|---|---|---|
| A | `ui/useOnScreen.ts`, `ui/useOnScreen.test.tsx` | `stretch/TodayCard.tsx` (+ test); `route/RoutePanel.tsx` (+ test del bagliore) **dopo #1945** |
| B | — | `ski/skiDayStore.ts` (aggiunto dal Coordinatore il 2026-12-05), `ski/DayChoices.tsx`, `ski/useSkiDayOutbox.ts`, `nutrition/photo/photoReadingStore.ts`, `messages/messagesDoor.ts` (+ i loro test) |
| C | `feed/FeedRow.tsx`, `feed/FeedRenders.test.tsx` | `ads/useFeedAds.ts`, `screens/FeedScreen.tsx`, `feed/FeedPost.tsx`, `feed/PhotoFeedPost.tsx`, `feed/SleepFeedPost.tsx`, `feed/StylePost.tsx`, `feed/MuwPost.tsx`, `explore/ExploreScreen.tsx` (+ test); alla fine le card non sono state toccate |
| D | — | `skimode/SkiDayRow.tsx`, `skimode/SkiDaysPage.tsx`, `social/drawingsDoor.ts` (una voce, `thumbSource`) (+ test) **dopo #1943** |
| E | `water/waterNumbersSame.test.ts`, `activities/mountainTourKeeper.ts` (+ test «stessi numeri») | `water/topSpeed.ts`, `water/surfWaves.ts`, `water/waterNumbers.ts`, `water/WaterLive.tsx`, `screens/SkiTourLive.tsx` (+ test) **dopo 533 C2** |
| F | `vendor/mapLibreSource.ts`, `map/mapLibreSource.test.ts`, `scripts/copy-maplibre.mjs` | `map/mapPage.ts`, i costruttori di pagina (`air/analysisMapPage.ts`, `air/flightMapPage.ts`, `feed/feedMapPage.ts`, `takeoffs/takeoffsMapPage.ts`, `share/videoPage.ts`) e le WebView che li mostrano (`map/MapView.tsx`, `air/AnalysisMap.tsx`, `air/FlightMap.tsx`, `feed/FeedMaps.tsx`, `takeoffs/TakeoffsMap.tsx`, `ski/ResortPistes.tsx`, `skimode/SeasonMap.tsx`, `share/RunVideo.tsx`, `share/VideoPreview.tsx`) (+ test); `about/content/*` e `site/privacy/*` solo al turno della privacy |

Documenti: `docs/tasks/TASK-557.md`; alla chiusura una riga in
`docs/archive/COMPLETATI.md` e la voce in `STATUS.md` (nella PR docs del
giorno, non nelle PR di codice).

Non si toccano: `App.tsx`, `i18n/`, `theme/tokens.ts`, i testi, il motore,
l'API.

Sovrapposizioni note al 2026-12-04:

- `route/RoutePanel.tsx` — PR aperta #1945 (TASK-540 E2) → A2 dopo il merge;
- `skimode/SkiDayRow.tsx`, `skimode/SeasonMap.tsx` — PR aperta #1943
  (TASK-539 B) → D dopo il merge (`SeasonMap.tsx` non serve: basta il
  `useMemo` in `SkiDaysPage`);
- `social/drawingsDoor.ts` — condiviso con TASK-549 (D, F; la F3 aperta non
  lo tocca);
- `skimode/SkiDaysPage.tsx`, `ski/DayChoices.tsx` — toccati in passato da
  549 D/E e 523: nessuna PR aperta li tiene oggi;
- TASK-536 (#1939: `intro/Root.tsx`, `intro/firstPage.ts`,
  `screens/MapScreen.tsx`) — nessun file in comune.

## Piano di prova

Sul Mac solo i test jest dei file toccati più `tsc` (`CI=true`,
`</dev/null`); la suite intera la fa la CI.

- **A**: test dell'hook (fuori schermo → falso; app dietro → falso); test di
  `TodayCard` e del bagliore: con la pagina fuori schermo `Animated.loop` non
  parte; sullo schermo parte con gli stessi tempi e la stessa curva; con
  «Riduci movimento» fermo come oggi.
- **B**: attrezzatura: tre lettere di fila → una sola scrittura dopo il
  ritardo, e una al blur/smontaggio; outbox: senza giorni in coda nessun
  intervallo, con un giorno sì, con l'app dietro no; foto del cibo: app
  dietro → nessuna richiesta, ritorno → una subito; non letti: risposta
  identica → stesso oggetto (`toBe`).
- **C**: `FeedRenders.test.tsx` conta i render delle card con un post nuovo
  visto (prima: tutte; dopo: nessuna già montata); test esistenti del Feed e
  di Esplora verdi senza modifiche ai loro testi attesi.
- **D**: la miniatura chiede l'URL `size=thumb`; il giorno aperto la foto
  intera; un render di `SkiDaysPage` senza cambio di stagione non ricostruisce
  l'HTML della mappa.
- **E**: «stessi numeri» fix per fix fra completo e incrementale, su tracce
  vere (fixture già nel repo per vela/surf/scialpinismo, se ci sono) e
  sintetiche con pause, fix tolti e traccia ricominciata; tempo per fix a
  fine uscita lunga (14 400 fix) misurato in jest prima e dopo.
- **Misure prima/dopo** dove possibile: conteggi di render (C, D), tempo per
  fix (E), byte scaricati per le miniature (D, dalle dimensioni delle
  risposte). Al simulatore solo nel turno dato dal Coordinatore.

## Criteri di accettazione

- [ ] A: nessun loop di animazione gira con la pagina fuori schermo o l'app
      dietro; sullo schermo l'effetto è identico a prima.
- [ ] B: attrezzatura non scritta a ogni lettera; nessun intervallo
      dell'outbox senza giorni in coda; nessuna richiesta della foto del cibo
      con l'app dietro; non letti senza novità → nessun render.
- [ ] C: un post nuovo visto non ridisegna le card già montate.
- [ ] D: miniature di «Giorni» da `size=thumb`; mappa dei Giorni non
      ricostruita a ogni render.
- [ ] E: test «stessi numeri» verde; lavoro per fix costante, non lineare.
- [ ] Nessun testo, colore, numero o scelta di prodotto cambiato.
- [ ] CI verde su ogni PR; ogni PR tocca solo i file della sua riga.

## Cronologia

- 2026-12-04: parte 0 — piano e lista dei file al Coordinatore (fork 4)
  prima di ogni codice.
- 2026-12-05: B #1959 (unita e2d66695: outbox, foto del cibo, non letti),
  attrezzatura #1971 (unita ad371f18: scrittura dopo 400 ms di pausa, una per
  pausa invece di una per lettera), A1 #1964 (unita 83bac13e: `useOnScreen`,
  «Oggi» dello stretching fermo fuori schermo).
- 2026-12-05: C #1976 (render delle card con un post nuovo visto: 2→8 su
  main, 2→2 con la PR), D #1980 (miniature `size=thumb`; mappa dei Giorni
  ricostruita 2 volte in più su main, 0 con la PR), A2 #1991 (bagliore di
  «Disegna» in un solo timing nativo, fermo fuori schermo), E #1993 (stessi
  numeri fix per fix; tempo per fix a fine uscita da 14 400 fix: acqua
  46,4 → 0,004 ms, scialpinismo 24,6 → 0,011 ms). Tutte armate dal
  Coordinatore.
- 2026-12-05: F aggiunta; parte 0 (peso, OTA, strada A) mandata al
  Coordinatore; impronta invariata; ADR-0439. Poi la strada A rifatta come
  modulo JS: niente asset né Metro, test dei componenti invariati.
- 2026-12-05: A2 #1991 (3acbf12e) ed E #1993 (b6d776b5) unite: A–E tutte
  in main.
- 2026-12-05: misura della F al simulatore (turno dal Coordinatore,
  14:07–14:23); F come PR #2014 (e15be024, su main db355053). Privacy in un
  commit locale (370f2e4c) sopra la F.
- 2026-12-05: privacy come PR #2015 (a9973330, su main, in catena dopo la
  #2014). Due rossi della #2014 sistemati: Prettier sul file generato (lo
  script ora lo scrive già formattato, 6d91c317) e il file spostato in
  `vendor/` fuori da `src/` (b230b82a, percorso confermato dal
  Coordinatore).
- 2026-12-05: #2014 in main 2af28d83, #2015 in main 30419532; turno della
  privacy restituito; task Done.

## Cosa resta

- OTA dopo il 35 con la F (#2014) e la privacy (#2015), dal Coordinatore
  col sì dell'utente; la copia della privacy sul sito è un passo del
  Coordinatore col sì dell'utente.
- Dopo il merge: OTA dal Coordinatore (la B è nell'OTA 35) e uno sguardo sul
  telefono (Feed che scorre, «Giorni» con foto, uscita in acqua, mappa senza
  rete verso unpkg).
