# TASK-558 — Pulizia dell'app: import pesanti e componenti morti

**Stato**: Done · 2026-12-05 · A1 #2030, A2 #2028, A3 #2029, B8 #2031 in
`main`; A1b #2070 armata dal Coordinatore; parte B chiusa per il runtime.
**Fase**: 5 · **Branch**: `docs/TASK-558-part-0` (questo file, senza PR:
va nel lotto docs del giorno); poi uno per parte
(`chore/TASK-558-a1-ui-dead`, `chore/TASK-558-b1-write-to-muw`, …)
**Origine**: gruppo 6 della scansione del 2026-12-04 (A7 import pesanti,
A8 codice morto), approvata dall'utente il 2026-12-04.
**ADR**: nessuno previsto · **Migrazione**: nessuna.

## Obiettivo

Togliere dall'app i componenti che nessuno monta più e spezzare gli import
di una funzione piccola da una schermata grande di un'altra area, senza
cambiare niente di quello che l'utente vede.

## Contesto da leggere

- `out/prova-app-2026-12-04/PROPOSTE.md` gruppo 6 (checkout principale,
  fuori da git) e `lettura/app-mobile.md` §11–12.
- `apps/mobile/metro.config.js:17` (`inlineRequires: true`, TASK-500).
- `docs/tasks/TASK-520.md` («Dove siamo») e `docs/tasks/TASK-523.md`
  (parte A2) per i componenti dati per morti.

## Come è stata fatta la ricerca (parte 0)

Uno script (fuori dal repo) legge ogni `.ts`/`.tsx` di `apps/mobile/src`
più `App.tsx` e `index.ts`, risolve gli import relativi (`from`,
`import()`, `require`, `jest.mock`) e calcola:

1. i moduli che **nessun file di produzione** importa;
2. i moduli **non raggiungibili** da `index.ts`/`App.tsx`;
3. per ogni import fra due aree diverse di un nome che non è un componente
   da un `.tsx` di oltre 250 righe: righe del modulo importato e la sua
   chiusura (moduli raggiunti dagli import statici, righe in tutto).

Base: `origin/main` a `149b7b17` (2026-12-05). Nessun sottoalbero morto
«a catena»: i moduli non raggiungibili sono gli stessi del punto 1, più
`watch/guideScenarios.ts` (importato da `guideTrace.ts`).

## A8 — Componenti morti (con prova)

Prova comune: nessuna riga `import … from ".../<Nome>"` fuori dai test
(`grep -rn "<Nome>" apps/mobile/src apps/mobile/App.tsx`: solo il file
stesso, i suoi test e commenti).

| Componente | Righe (+ test) | Importato solo da | Senza importatori da |
|---|---|---|---|
| `ui/Scrim.tsx` | 41 (+23) | `ui/Scrim.test.tsx` | `e5c3551b` TASK-469 (#1344, 2026-11-21): tolto da `feed/` |
| `route/DistanceStepper.tsx` | 149 | `route/DrawItalian.test.tsx:5,168` | `571c1b75` TASK-361 B (#688, 2026-10-31): `DistanceDial` al suo posto |
| `route/ShapeTiles.tsx` | 117 (+57) | `ShapeTiles.test.tsx`, `ShapeTileNames.test.tsx:5,19,45`, `ShapeNamesLanguages.test.tsx:8,67`; nome in `tabs/TabSwipeOwners.test.ts:46` | `571c1b75` (#688) il componente, `f04091ca` TASK-444 (#1176, 2026-11-11) l'ultimo import (`SHAPE_SIGNS`) |
| `stretchSport/StretchRoutines.tsx` | 99 (+36) | `StretchRoutines.test.tsx` | `18ddd704` TASK-520 (#1710, 2026-11-27) |
| `ui/Tile.tsx` | 96 (+104) | `ui/Tile.test.tsx` | mai importato: nato in `a163bfee` TASK-523 A2 (#1707, 2026-11-27) |

Conferme con i task file:

- **`StretchRoutines`**: `TASK-520.md` («Dove siamo») dice
  «`stretchSport/StretchRoutines.tsx` resta nel codice, non più montato»;
  520 è Done (2026-11-28). Nessun task lo riprende (grep in `docs/tasks/`).
  Effetto a catena: `chooseRoutine` e `useChosenRoutine` di
  `stretchSport/stretchChoice.ts` restano usati solo dai test; si lasciano
  (decide chi tiene `stretchSport/`, TASK-466).
- **`DistanceStepper`, `ShapeTiles`**: `TASK-361.md:151` li sostituisce con
  `DistanceDial` e `ShapeGrid`; nessun task aperto li nomina.
  Nessun effetto a catena: `stepDistance`, `writeDistance`, `shownNumber`,
  `proposedWith`, `ShapeGlyph`, `shapeName` hanno altri importatori.
- **`Scrim`**: nato in TASK-339 A (`16099529`); nessun task aperto lo
  nomina. Con lui muore `apps/mobile/assets/ui/scrim.png` (287 byte, solo
  `Scrim.tsx:7` lo richiede).
- **`Tile`**: è del kit di TASK-523, che è **ancora in lavorazione**
  (parti C2, D2, F, G). Il task file non dice se una parte lo userà
  (il `Tile` di `screens/RunPanel.tsx` è un altro, locale). **Si toglie
  solo col sì di chi tiene 523** (via Coordinatore); altrimenti resta.

Non morti anche se nessuno li importa in produzione (si tengono):

- aiuti dei test: `*/testing.ts(x)`, `*.testing.ts`, `engine/memoryFiles.ts`,
  `nutrition/photo/memoryDisk.ts`, `air/syntheticFlight.ts`,
  `water/fakeTrack.ts`, `route/exploreCatalogEditCases.ts`,
  `messages/dismissingModal.tsx` (il Modal «come iOS» per i test, TASK-358;
  usato con `jest.requireActual` da 8 test);
- sorgenti di script: `watch/watchTexts.ts` (`scripts/watch-texts.sh`),
  `watch/guideTrace.ts` e `guideScenarios.ts` (`scripts/watch-guide.sh`).

### Spenti da un interruttore: non morti, si tengono

Sono importati (quindi fuori dalla lista sopra) ma oggi non si vedono:
`MATCHES_ON = false` (`match/matchesOn.ts`), `FOOD_PHOTO_ON = false`
(`nutrition/photo/foodPhotoOn.ts`), `HEALTH_ENERGY_ON = false`
(`health/energyModules.ts`). Accesi ma con interruttore (da non toccare):
`GEAR_ON`, `YOGA_CLASSES_ON`, `YOGA_ON`, `NUTRITION_ON`, `OUTINGS_ON`,
`FLIGHT_MODE_ON`, `TAKEOFFS_ON`, `SLEEP_POSTS_ON`; AdMob e Health Connect
tenuti fuori dalla build da `react-native.config.js`.

## A7 — Import pesanti (con prova)

**Come leggere il costo.** Con `inlineRequires` (`metro.config.js:17`) un
modulo si valuta al primo uso del nome importato, e anche i suoi import
sono rimandati: il costo vero è la valutazione del corpo del modulo
(`StyleSheet.create`, costanti) al primo uso, di solito pochi ms. La
«chiusura» qui sotto è il **tetto**: quanti moduli quell'import lega al
chiamante. Nessuna misura sul telefono (servirebbe il simulatore, non
dato): il guadagno atteso è **piccolo a runtime**, chiaro sul grafo delle
dipendenze (yoga non tira più l'alimentazione, il volo non tira la neve…).

Nella tabella: importatore → modulo (righe) {nomi} · chiusura del modulo.

### Da fare (nessun file occupato)

| Parte | Importatori | Modulo e nomi | Chiusura |
|---|---|---|---|
| B1 | `yoga/YogaPractice.tsx:5` | `nutrition/RecipesView.tsx` (284) {`writeToMuwUrl`} | 156 moduli / 38 849 righe |
| B2 | `activities/ActivityCalendar.tsx`, `air/FlightsMonth.tsx`, `skimode/SkiDaysMonth.tsx`, `sportmode/OutingsPage.tsx` (+ `groupRuns/DayCalendar.tsx`, occupato) | `gym/GymCalendar.tsx` (449) {`monthGrid`}, `gym/Leaderboard.tsx` (389) {`monthLabel`} | 368 / 96 943 e 334 / 95 988 |
| B3 | `air/FlightBests.tsx`, `air/FlightFinishCard.tsx`, `skimode/SkiDayPage.tsx`, `skimode/SkiDayRow.tsx`, `skimode/SkiSeason.tsx` | `screens/SnowFinishCard.tsx` (300) {`speedOf`, `percentOf`, `shareOf`} | 617 / 156 674 |
| B4 | `contest/ContestPage.tsx` {`drawingHeight`}, `explore/RouteCard.tsx` {`MAP_CREDIT`}, `paddle/PaddleExplore.tsx` {`shapeLabel`}, `route/WhileRouting.tsx` {`postFacts`} | `feed/FeedPost.tsx` (911) | 716 / 180 432 (`drawingHeight` e `MAP_CREDIT` sono già riesportati da `feed/RouteMap.tsx`, chiusura 67) |
| B5 | `feed/postSections.ts`, `takeoffs/TakeoffSheet.tsx` | `ski/ResortWeather.tsx` (326) {`temperatureLabel`, `altitudeLabel`} | 130 / 29 130 |
| B5 | `air/liveAtStart.ts` | `liveShare/LiveShareButton.tsx` (495) {`liveShareMessage`} | 298 / 87 321 |
| B6 | `gym/useSignUpAside.ts` | `screens/ProfileLayer.tsx` (868) {`useOwnPage`} | **1 094 / 249 454** |
| B7 | `feed/PlanPostFlow.tsx` | `gym/GymPlans.tsx` (724) {`planLine`} — **in #2021 (541 A)** | 413 / 108 977 |
| B7 | `trainingmode/TrainingWorkoutsPage.tsx` | `gym/GymDrawGuide.tsx` (690) {`GUIDE_STEPS`, `lastLine`, `whenLabel`} | 426 / 110 955 |
| B7 | `feed/PlanPostTile.tsx` | `gym/SportsDoor.tsx` (340) {`sportsOf`, `sportOfSession`} | 89 / 27 700 |
| B7 | `feed/RoutinePostDetail.tsx` | `stretch/MyRoutines.tsx` (262) {`MY_ROUTINE_KEY`} | 308 / 88 429 |

### Codice doppio (A7, seconda metà)

- **`toScript`**: 8 copie identiche (`JSON.stringify(v).replace(/</g,
  "\\u003c")`) in `takeoffs/takeoffsMapPage.ts:33`, `air/groundPage.ts:44`,
  `air/analysisMapPage.ts:200`, `air/flightMapPage.ts:59`,
  `ski/ResortPistes.tsx:24`, `skimode/SeasonMap.tsx:38`,
  `feed/feedMapPage.ts:141` e `map/mapPage.ts:362` (occupato) → parte B8.
- **`clamp`**: 14 definizioni con firme diverse (intervallo fisso 0–1,
  `{min,max}`, tupla, tre argomenti). Un'unica funzione non le copre senza
  cambiare i chiamanti: **non si fa**.
- **Intestazione MapLibre**: dopo la 557 F (#2014) il contenuto è già in un
  posto solo (`map/mapPage.ts:53-64`, i segnaposto
  `MAPLIBRE_STYLE_SLOT`/`MAPLIBRE_SCRIPT_SLOT`); restano i segnaposto ripetuti
  nelle pagine. `map/` è occupato: **aspetta il titolare** (557/347 E4).
- **Ciclo di lettura della chat** due volte (`groups/GroupChat.tsx` e
  `messages/ConversationScreen.tsx`): **aspetta il titolare** (556 D1b,
  561).

### Aspettano il titolare (file occupati oggi)

| Importatori | Modulo e nomi | Chiusura | Occupato da |
|---|---|---|---|
| `groups/GroupChat.tsx:33` | `messages/ConversationScreen.tsx` (1 343) {`fileProblem`} | 636 / 161 506 | `groups/`, `messages/` (556 D1b #2020, 561) |
| `activities/ActivitiesList.tsx`, `feed/PostPage.tsx`, `liveShare/LivesRow.tsx`, `messages/LiveMessageCard.tsx`, `share/SharePost.tsx`, `share/postToFeed.ts` | `social/PublicParts.tsx` (649) {`waitingText`, `activityName`, `nextPlace`} | 595 / 153 261 | `social/` (556, 561) |
| `search/ResultsGrid.tsx`, `search/StartState.tsx`, `ski/ResortPosts.tsx` | `social/DrawingsGrid.tsx` (384) {`drawingName`} | 725 / 182 002 | `social/` (466 EC #2019) |
| `groups/GroupMessageSheet.tsx`, `groups/GroupReport.tsx`, `messages/MessageSheet.tsx` | `social/ReportMenu.tsx` (294) {`moderationProblem`, `REASON_TEXTS`, `REPORTED`, …} | 102 / 29 997 | `social/`, `groups/`, `messages/` |
| `liveShare/SendLiveSheet.tsx` | `messages/SendToFriend.tsx` (325) {`peopleOf`} | 284 / 84 719 | `messages/` |
| `groupRuns/GroupRunForm.tsx` | `groups/GroupForm.tsx` (607) {`missingFields`} | 317 / 86 038 | `groups/`, `groupRuns/` |
| `yoga/classes/ClassPage.tsx`, `ClassesList.tsx`, `YourClass.tsx` | `groupRuns/GroupRunsRow.tsx` (306) {`whenLabel`} | 411 / 108 646 | `yoga/classes/`, `groupRuns/` (#2020) |

### Non vale la pena (nessuna parte)

- `tabs/TabBar.tsx` {`TAB_ICON_SIZE`, `useTabIconBright`, `TAB_ICONS`},
  importato da 11 icone di scheda e pulsanti: la barra è montata
  all'avvio, il modulo è già valutato. Guadagno zero.
- `screens/Segmented.tsx` (chiusura 7), `gym/MuscleMap.tsx` (5): leggeri.
- `screens/RunPanel.tsx` {`useRunNumbers`, `unitOf`} (chiusura 87): le
  schermate di corsa lo caricano comunque.
- `feed/FeedMaps.tsx` {`useFeedMap`} (31), `feed/RouteMap.tsx` (67),
  `skimode/SeasonMap.tsx` {`ATTRIBUTION`} (33), `air/FlightCharts.tsx`
  {`varioColour`} (44): chiusure piccole.
- `screens/FeedScreen.tsx` da `feed/FeedPost.tsx`, `PlanPostFlow.tsx`,
  `RoutinePostFlow.tsx`: il Feed le monta comunque.

## Parte B chiusa per il runtime (2026-12-05)

Deciso dal Coordinatore (fork 4) dopo la prova B6: **B1–B7 non si fanno**.
Si riaprono solo con una misura sul telefono che mostri un guadagno.

- Prova B6, misurata prima del codice: senza gli import di solo tipo, la
  chiusura di `gym/useSignUpAside.ts` scenderebbe da **1 075** a **~169**
  moduli (`screens/ownPage.ts` + `activities/activitiesDoor.ts`, 167).
- Guadagno a runtime **zero**: `ProfileLayer` avvolge tutta l'app
  (`App.tsx:430`, `<ProfileLayer apiUrl={API_URL}>`) e `App.tsx` importa
  `useOwnPage` da lì, quindi il modulo è già valutato all'avvio, prima di
  ogni fine allenamento.
- Per le altre parti B il modulo di partenza è lazy o si carica al primo
  uso: con `inlineRequires` il costo resta il corpo del modulo al primo
  tocco, mai misurato. Muovere ~40 file in zone occupate per un guadagno
  non provato non vale.
- Fatta solo la **B8** (`toScript`, codice doppio), che non dipende dal
  guadagno a runtime.

## Parti (una PR per gruppo di file)

Regola comune per la parte B: la funzione si sposta in un modulo piccolo
**nuovo** col suo test; il modulo di partenza la **riesporta** (così i
test e gli importatori occupati restano com'erano); cambiano solo gli
import dei chiamanti non occupati. Nessun testo, nessun colore, nessun
comportamento cambia. Nessun file condiviso (`STATUS.md`, `DECISIONS.md`,
`INDEX.md`) nelle PR di codice.

- **A1 — `ui/` morti** (`chore/TASK-558-a1-ui-dead`):
  ```
  apps/mobile/src/ui/Scrim.tsx            (via)
  apps/mobile/src/ui/Scrim.test.tsx       (via)
  apps/mobile/assets/ui/scrim.png         (via)
  apps/mobile/src/ui/Tile.tsx             (via, solo col sì di 523)
  apps/mobile/src/ui/Tile.test.tsx        (via, solo col sì di 523)
  ```
- **A2 — `route/` morti** (`chore/TASK-558-a2-route-dead`):
  ```
  apps/mobile/src/route/DistanceStepper.tsx         (via)
  apps/mobile/src/route/ShapeTiles.tsx              (via)
  apps/mobile/src/route/ShapeTiles.test.tsx         (via)
  apps/mobile/src/route/DrawItalian.test.tsx        (tolto il caso DistanceStepper)
  apps/mobile/src/route/ShapeTileNames.test.tsx     (tolta la riga «the row»)
  apps/mobile/src/route/ShapeNamesLanguages.test.tsx (tolto il caso ShapeTiles)
  apps/mobile/src/tabs/TabSwipeOwners.test.ts       (tolta la riga 46)
  ```
  Le chiavi di traduzione usate solo da questi due restano: le tabelle i18n
  si toccano solo nel loro turno (eventuale pulizia annotata a parte).
- **A3 — `stretchSport/` morto** (`chore/TASK-558-a3-stretch-dead`):
  ```
  apps/mobile/src/stretchSport/StretchRoutines.tsx       (via)
  apps/mobile/src/stretchSport/StretchRoutines.test.tsx  (via)
  ```
  Dopo la #2019 (466 EC) se quella tocca `stretchSport/`.
- **B1 — «Write to MuW»** (`chore/TASK-558-b1-write-to-muw`):
  ```
  apps/mobile/src/links/writeToMuw.ts        (nuovo)
  apps/mobile/src/links/writeToMuw.test.ts   (nuovo)
  apps/mobile/src/nutrition/RecipesView.tsx  (importa e riesporta)
  apps/mobile/src/yoga/YogaPractice.tsx      (import)
  ```
- **B2 — calendario del mese** (`chore/TASK-558-b2-month-grid`):
  ```
  apps/mobile/src/gym/monthGrid.ts           (nuovo: monthGrid, monthLabel)
  apps/mobile/src/gym/monthGrid.test.ts      (nuovo)
  apps/mobile/src/gym/GymCalendar.tsx        (riesporta)
  apps/mobile/src/gym/Leaderboard.tsx        (riesporta)
  apps/mobile/src/activities/ActivityCalendar.tsx
  apps/mobile/src/air/FlightsMonth.tsx
  apps/mobile/src/skimode/SkiDaysMonth.tsx
  apps/mobile/src/sportmode/OutingsPage.tsx
  ```
  `groupRuns/DayCalendar.tsx` resta sulla riesportazione (occupato).
- **B3 — numeri della neve** (`chore/TASK-558-b3-snow-numbers`):
  ```
  apps/mobile/src/screens/snowNumbers.ts       (nuovo: speedOf, shareOf, percentOf)
  apps/mobile/src/screens/snowNumbers.test.ts  (nuovo)
  apps/mobile/src/screens/SnowFinishCard.tsx   (riesporta)
  apps/mobile/src/air/FlightBests.tsx
  apps/mobile/src/air/FlightFinishCard.tsx
  apps/mobile/src/skimode/SkiDayPage.tsx
  apps/mobile/src/skimode/SkiDayRow.tsx
  apps/mobile/src/skimode/SkiSeason.tsx
  ```
- **B4 — parole dei post** (`chore/TASK-558-b4-post-words`):
  ```
  apps/mobile/src/feed/postWords.ts        (nuovo: shapeLabel, postFacts)
  apps/mobile/src/feed/postWords.test.ts   (nuovo)
  apps/mobile/src/feed/FeedPost.tsx        (riesporta)
  apps/mobile/src/contest/ContestPage.tsx  (drawingHeight da feed/RouteMap)
  apps/mobile/src/explore/RouteCard.tsx    (MAP_CREDIT da feed/RouteMap)
  apps/mobile/src/paddle/PaddleExplore.tsx
  apps/mobile/src/route/WhileRouting.tsx
  ```
  Da verificare nella parte: che `postFacts` non dipenda da altro di
  `FeedPost.tsx`; se sì, B4 si limita a `shapeLabel` e ai due import da
  `RouteMap`.
- **B5 — etichette meteo e messaggio del live**
  (`chore/TASK-558-b5-small-helpers`):
  ```
  apps/mobile/src/ski/weatherLabels.ts               (nuovo)
  apps/mobile/src/ski/weatherLabels.test.ts          (nuovo)
  apps/mobile/src/ski/ResortWeather.tsx              (riesporta)
  apps/mobile/src/feed/postSections.ts
  apps/mobile/src/takeoffs/TakeoffSheet.tsx
  apps/mobile/src/liveShare/liveShareMessage.ts      (nuovo)
  apps/mobile/src/liveShare/liveShareMessage.test.ts (nuovo)
  apps/mobile/src/liveShare/LiveShareButton.tsx      (riesporta)
  apps/mobile/src/air/liveAtStart.ts
  ```
- **B6 — la porta del profilo** (`chore/TASK-558-b6-own-page`):
  ```
  apps/mobile/src/screens/ownPage.ts         (nuovo: OwnContext, useOwnPage)
  apps/mobile/src/screens/ownPage.test.ts    (nuovo)
  apps/mobile/src/screens/ProfileLayer.tsx   (importa e riesporta)
  apps/mobile/src/gym/useSignUpAside.ts
  ```
- **B7 — parole della palestra** (`chore/TASK-558-b7-gym-words`), **dopo
  la #2021** (541 A tocca `gym/GymPlans.tsx`):
  ```
  apps/mobile/src/gym/planLine.ts               (nuovo)
  apps/mobile/src/gym/workoutWhen.ts            (nuovo: GUIDE_STEPS, whenLabel, lastLine)
  apps/mobile/src/gym/planSports.ts             (nuovo: sportsOf, sportOfSession)
  apps/mobile/src/stretch/routineKeys.ts        (nuovo: MY_ROUTINE_KEY)
  + i quattro test nuovi
  apps/mobile/src/gym/GymPlans.tsx              (riesporta)
  apps/mobile/src/gym/GymDrawGuide.tsx          (riesporta)
  apps/mobile/src/gym/SportsDoor.tsx            (riesporta)
  apps/mobile/src/stretch/MyRoutines.tsx        (riesporta)
  apps/mobile/src/feed/PlanPostFlow.tsx
  apps/mobile/src/feed/PlanPostTile.tsx
  apps/mobile/src/feed/RoutinePostDetail.tsx
  apps/mobile/src/trainingmode/TrainingWorkoutsPage.tsx
  ```
  Da chiedere al Coordinatore: se la 562 (invio dei post piano/routine)
  toccherà `feed/PlanPost*`/`RoutinePost*`.
- **B8 — `toScript` una volta** (`chore/TASK-558-b8-to-script`):
  ```
  apps/mobile/src/ui/toScript.ts               (nuovo)
  apps/mobile/src/ui/toScript.test.ts          (nuovo)
  apps/mobile/src/takeoffs/takeoffsMapPage.ts
  apps/mobile/src/air/groundPage.ts
  apps/mobile/src/air/analysisMapPage.ts
  apps/mobile/src/air/flightMapPage.ts
  apps/mobile/src/ski/ResortPistes.tsx
  apps/mobile/src/skimode/SeasonMap.tsx
  apps/mobile/src/feed/feedMapPage.ts
  ```
  `map/mapPage.ts` resta con la sua copia finché `map/` è occupato.

Ordine proposto: A2, A3, A1 (dopo il sì di 523 su `Tile`), poi B1–B6, B8;
B7 dopo la #2021. Ogni parte: test toccati + `tsc` in locale, la suite
intera la fa la CI. Nessuna build nativa, nessun OTA obbligato (nessun
cambiamento visibile), nessun simulatore.

## Criteri di accettazione

- [ ] I cinque componenti morti (o quattro, se 523 tiene `Tile`) non sono
      più nel repo; i test rimasti passano.
- [ ] Nessun file fuori da `*.test.*` importa più `nutrition/RecipesView`,
      `gym/GymCalendar`, `gym/Leaderboard`, `screens/SnowFinishCard`,
      `feed/FeedPost`, `ski/ResortWeather`, `liveShare/LiveShareButton`,
      `screens/ProfileLayer`, `gym/GymPlans`, `gym/GymDrawGuide`,
      `gym/SportsDoor`, `stretch/MyRoutines` solo per una funzione, fuori
      dai file occupati.
- [ ] `toScript` definito una volta fuori da `map/`.
- [ ] Nessun testo, colore o comportamento cambiato; `tsc` ed ESLint
      verdi.

## File toccati

Quelli elencati per parte qui sopra, e nessun altro.

## Fuori scope

- I file occupati (tabella «Aspettano il titolare», `map/`, chat): si
  riprendono quando il titolare li libera, su richiesta del Coordinatore.
- Le 14 `clamp`; le chiavi i18n rimaste orfane; `stretchChoice.ts`.
- Misure di avvio sul telefono (TASK-536).

## Dove siamo

- 2026-12-05: parte 0 chiusa (sola lettura). Nessuno aveva il task
  (`gh pr list --search TASK-558`, worktree, branch remoti). Liste e file
  per parte al Coordinatore (fork 4).
- 2026-12-05, risposte del Coordinatore: `ui/Tile.tsx` **resta** (kit 523,
  serve a 540/561); A1 solo `Scrim.tsx` + test (png, `tools/ui_scrim.py` e
  righe di `tools/ci_changes.py`/`test_ci_changes.py` = **A1b**, da chiedere
  dopo «559 C5b in main»); B1–B5 e B7 ferme (file occupati, guadagno non
  provato).
- In `main` il 2026-12-05 (armate dal Coordinatore a CI verde): A1 #2030
  merge `95059555`, A3 #2029 `9692f472`, A2 #2028 `dd3747f4`, B8 #2031
  `78d73812`. Nessun cambiamento visibile: niente OTA obbligato, niente
  prova sul telefono.
- Scelte dell'agente su delega dell'utente, troppo piccole per un ADR:
  nella A2 i controlli dei nomi delle forme di `ShapeTiles` sono stati
  spostati su `ShapeGrid` (aperta con `shape-grid-more`) invece di
  cancellarli; nella B8 `toScript` sta in `ui/toScript.ts` perché `map/` era
  occupato (`map/mapPage.ts` tiene la sua copia).
- A1b, via del Coordinatore dopo «559 C5b in main» (#2052): #2070
  (`391efc30`) toglie `assets/ui/scrim.png` e `tools/ui_scrim.py`, la riga
  di `scrim.png` in `tools/ci_changes.py` (CROSS_READS) e in
  `tools/test_ci_changes.py`, e riscrive il commento di
  `share/videoPage.ts:107` con la curva (t² (3 − 2t)). pytest di `tools/`
  verdi (105).
- Prova B6 (sola lettura, nessuna PR): la chiusura di `gym/useSignUpAside.ts`
  scenderebbe da 1 075 a ~169 moduli, ma `ProfileLayer` avvolge tutta l'app
  (`App.tsx:430`) ed è già valutato all'avvio: guadagno a runtime **zero**.
  Il Coordinatore ha chiuso la parte B (vedi «Parte B chiusa» sotto).

## Esito

Tolti dall'app quattro componenti che nessuno montava più (`DistanceStepper`,
`ShapeTiles`, `StretchRoutines`, `Scrim` con la sua immagine e il suo
generatore) e scritto `toScript` una volta sola per sette pagine di mappa;
niente di visibile cambia, niente OTA obbligato. `ui/Tile.tsx` resta (kit
523). La parte B (import pesanti) è chiusa per il runtime: la prova B6 ha
mostrato guadagno zero; si riapre solo con una misura sul telefono.
Rimandato ai titolari dei file occupati: il ciclo di lettura della chat
doppio, `toScript` di `map/mapPage.ts`, gli import da `social/` e
`messages/` (tabella «Aspettano il titolare»).
