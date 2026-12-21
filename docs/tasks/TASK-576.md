# TASK-576 — Logica copiata che dà numeri diversi, e codice morto

**Stato**: Done · 2026-12-05 · tutte le fette in PR (A1a–c, A2, B1–B5,
C1a–c, C2a–b, D1–D6, E1, F1, F2); restano l'OTA, la prova sul telefono ed E1
sul server col passo 46
**Fase**: 5 · **Filone**: piccola corsia
**Branch**: parte 0 `docs/TASK-576-part-0` (questo file, senza PR: va nel
lotto docs del giorno); poi una PR per fetta
(`chore/TASK-576-a1-duration`, `chore/TASK-576-c1-dead-exports`, …)
**Origine**: gruppo 6 della scansione del 2026-12-05 pomeriggio
(`out/scan-2026-12-05/PROPOSTE.md`, «Gruppo 6»; dettagli in
`out/scan-2026-12-05/lettura/app-structure.md` F3, F4, F8, F10, F11, F13,
F14, `server.md` §10–11, `engine-ci.md` F16), approvata dall'utente il
2026-12-05 («Sì, tutti e 7»).
**ADR**: nessuno previsto (pulizia; le scelte visibili sono dell'utente e
vanno nel task file). Se il Coordinatore ne vuole uno per «un formattatore
solo», il numero lo dà lui · **Migrazione**: nessuna.
**Dipende da**: niente. **Si incrocia con**: TASK-575 (gruppo 5, `isRecord`),
TASK-489, TASK-526, TASK-533, TASK-467, TASK-548 (vedi «File condivisi»).

## Obiettivo

Lo stesso tempo scritto allo stesso modo in tutta l'app, l'ora del giorno
in un modo solo, e meno codice morto da leggere e compilare. Solo app
(OTA), più un file del server da togliere. Niente motore.

## Controllo su `origin/main` 32c2f852 (2026-12-05)

Tutti i punti della scansione (fatta su 9216f809) sono stati riletti su
32c2f852. Cosa è cambiato rispetto alla scansione:

- `api/matches.ts` `fetchMatch` **non è più morto**: lo usa
  `match/useActivityMatch.ts` (TASK-552). Esce dalla lista.
- `groupRuns/dayTime.ts:140` non scrive un'ora da leggere: compone un
  timestamp ISO per il server. Esce dalla lista dell'ora del giorno.
- Tutto il resto è ancora lì, alle righe indicate sotto.

**Sovrapposizioni controllate**:
- TASK-570 (gruppo 6 della scansione del mattino) riguarda altro:
  `air/flightAnalysis.ts` (spread su lunghe tracce), il limite di latitudine
  in `models.py`, le risposte `plan_nearby` tagliate. Nessun file in comune.
- TASK-558 (pulizia, Done) ha tolto `ui/Scrim`, componenti morti di
  `DistanceStepper`/`ShapeTiles`/`StretchRoutines` e spezzato import
  pesanti. Nessuno dei nomi qui sotto era nel suo elenco; `ui/Tile.tsx` e
  `messages/dismissingModal.tsx` restano fuori come aveva deciso lei.
- TASK-560 (piani di corsa in miglia, Done) ha toccato `gym/` per le unità;
  qui non si cambiano unità.
- TASK-575 (gruppo 5): **`isRecord` e le guardie comuni sono sue** (punto 2
  del gruppo 5). Questo task non crea moduli di guardie.

## Cosa c'è oggi

### 1. Durate (F4) — ~15 formattatori

**«X min»**, due regole diverse per lo stesso testo:
- `screens/FinishScreen.tsx:28` `durationLabel(ms)`: `Math.round(ms/60000)`,
  25 s → «0 min». La importano `gym/GymTile.tsx`, `social/DrawingCard.tsx`,
  `feed/FeedPost.tsx` (che così caricano un modulo di schermata).
- `route/runTime.ts:108` `durationText(seconds)`: `Math.max(1, …)`, 25 s →
  «1 min». 18 moduli la importano (uscite, acqua, partite, sci, sonno,
  decolli).

**«m:ss» / «h:mm:ss»**, arrotondamenti diversi:

| File:riga | Nome | Unità | Arrotonda | Ore |
|---|---|---|---|---|
| `messages/attachmentText.ts:55` | `duration` | ms | round | no |
| `gym/runPace.ts:69` | `clock` | s | round | no |
| `feed/postSections.ts:91` | `clockLabel` | s | round, ≥0 | sì |
| `navigation/freeRun.ts:70` | `clockLabel` | ms | floor | sì |
| `air/flightUnits.ts:161` | `durationText` | ms | floor | sì |
| `share/VideoPreview.tsx:40` | `clock` | s | floor | no |
| `gym/restTimer.ts:82` | `restClock` | ms | ceil (conto alla rovescia, voluto) | no |
| `stretch/StretchScreen.tsx:119` | `clockLabel` | s | nessuno | no |
| `gym/outingDay.ts:69` | `clock` | s | nessuno | no |
| `feed/PlanPostTile.tsx:80` | `clock` | s | floor min + round sec → **«0:60»** a 59,6 s | no |
| `gym/byHand.ts:146` | `durationText` | s | round, scrive «h:mm» | — |

Stesso nome, unità diverse: `durationText` (s in `runTime` e `byHand`, ms in
`flightUnits`), `clockLabel` (ms in `freeRun`, s in `postSections` e
`StretchScreen`).

### 2. Ora del giorno (F13)

- «HH:MM» fisso a 24 h: `air/flightUnits.ts:174` `clockText`,
  `skimode/SkiRuns.tsx:14` `clockOf`, `messages/messageTime.ts:34`,
  `gym/GymCalendar.tsx:69`, `nutrition/EnergySheet.tsx:40` `clockOf`,
  `ski/ResortWeather.tsx:205` (solo l'ora, «09»).
- `toLocaleTimeString(appLanguage(), {hour: "2-digit", …})`, quindi in
  inglese «02:05 PM»: `air/AirspaceLogCard.tsx:41`,
  `air/WaypointOptions.tsx:53`, `yoga/classes/ClassForm.tsx:156`,
  `liveShare/PlanLiveSheet.tsx:114`, `groupRuns/GroupRunForm.tsx:353`,
  `liveShare/LivesRow.tsx:56` (lingua passata come `locale`).
- `liveShare/LiveViewScreen.tsx:61`: `toLocaleTimeString([])`, la lingua del
  telefono invece di quella dell'app.
- In inglese l'area del volo mostra «14:05» (`FlightAnalysisPage` via
  `clockText`) e «02:05 PM» (`AirspaceLogCard`).

### 3. Copie minori (F3, F8, F14)

- `navigation/freeRun.ts:84` `paceLabel(metres, ms)` scrive sempre «/km»; la
  usa solo `freeRun.test.ts`. Nello stesso file `elapsedMs` :54 e `wholeKm`
  :94 sono usate solo dal test. Quella vera è `units/format.ts:60`.
- `1.609344` riscritto: `MPH_KMH` in `sports/cycling.ts:6`,
  `sports/gravel_biking.ts:6`, `sports/xc_skiing.ts:5`,
  `sports/paddling.ts:6`; `KM_PER_MI` in `gym/setKinds.ts:184`; letterale in
  `screens/SnowFinishCard.tsx:49`. C'è già `units/format.ts:12`
  `METRES_PER_MILE`. `METRES_PER_FOOT` è sia in `air/openair.ts:44` sia in
  `units/format.ts:13`; `3.28084` in `feed/MuwPost.tsx:21` e
  `share/postRun.ts:171`. Tutti d'accordo oggi.
- Due `metresBetween` esportati: `map/coordinates.ts:22` (haversine, 33
  importatori) e `location/startAddress.ts:45` (equirettangolare). Stesso
  nome, formula diversa.
- `clamp` ridefinito 14 volte, ~12 distanze con quattro costanti della Terra
  (6 371 000, 6 371 008,8, 111 320, 111 195 m/°: fino a 0,11 %), date
  «YYYY-MM-DD»/settimana copiate 6–8 volte, 8 etichette kcal: tutte danno lo
  stesso risultato oggi.

### 4. Codice morto (F10, server §10, motore F16)

**Export usati da nessuno** (14, ciascuno compare solo nel suo file):
`stretchSport/stretchChoice.ts` `useChosenRoutine`,
`water/waterTodayLayout.ts` `TILE_COUNT`, `liveShare/liveViewDoor.tsx`
`resetLiveViewDoor`, `explore/bikeIdeas.ts` `BIKE_IDEA_CITIES`,
`social/followRequests.ts` `useFollowRequests`, `groupRuns/groupRunsApi.ts`
`fetchGoing`, `feed/drawAgainDoor.ts` `useDrawAgainDoor`,
`api/photoPosts.ts` `photoPostProblem`, `api/messages.ts` `attachableFiles`,
`watch/watchRoute.ts` `WATCH_ROUTES_KEPT`, `gym/targetWeeks.ts`
`sportOfDay`, `gym/ExerciseGuide.tsx` `hasGuide`, `gym/moves.ts` `jointsOf`,
`engine/zones.ts` `ZONE_SUFFIX`. (`STRETCH_MODE_ON` è di TASK-526: fuori.)

**Funzioni usate solo dai test**: `body/energy.ts` `metAt`,
`water/waterUnits.ts` `knotsOfPace`, `stretch/exercises.ts`
`routineSeconds`, `navigation/runMetrics.ts` `kmTimesMs`,
`navigation/phrases.ts` `thenText`, `ui/motion.ts` `springResponse` e
`springOvershoot`, `ui/backLayers.ts` `openLayers`,
`screens/ProfileLayer.tsx` `ProfileButton`, `share/postLook.ts`
`POST_LOOKS`/`lookColours`/`lookName`, `share/videoActor.ts` `actorName`,
`share/postStyle.ts` `linesOn`, `air/xctskQr.ts` `decodeNumbers`,
`air/airspaceProfile.ts` `hasBands`, `tour/tourParts.ts` `partNames`,
`route/samplePictures.ts` `sampleOf`, `route/figureLines.ts`
`requestLines`; in cartelle occupate: `social/commentThreads.ts`
`findComment`, `gym/setKinds.ts` `catalogEntry`, `nutrition/diary.ts`
`mealAsPlanned`, `nutrition/dayBalance.ts` `activitiesOn`,
`nutrition/photo/matchFoods.ts` `rowsKcal`.

**Chiamate API che nessuno fa** (forse passi non ancora collegati):
`api/sleep.ts` `removeActivitySleep` e `fetchDrawingSleep` (TASK-467),
`api/planPosts.ts` `fetchMyPlanPost` (TASK-485).

**Server**: `services/api/shaperoute_api/accepted_after_0091.py` (125 righe,
comando una tantum del deploy della 0091, già fatto; nessun import, nessun
test; citato in `docs/DATABASE.md:1608` e nel task file di TASK-459).
`GET /users/{public_id}/lives` (`planned_lives.py:764`) non è chiamato
dall'app, ma TASK-468 (scelta 7) dice che le live «si aprono dal profilo»:
è la metà server di una fila del profilo promessa e non ancora fatta.

**Motore**: `route_engine/network.py:143` `class GraphSource(Protocol)`, 0
riferimenti. `network.py` è dentro `apps/mobile/assets/engine/engine.zip`.

### 5. Interruttori sempre accesi (F11)

| Costante | File | Riferimenti fuori dai test | Acceso dal |
|---|---|---|---|
| `GEAR_ON` | `gear/gearOn.ts:6` | 28 in 9 file (tutti in `gear/`) | 11-24 |
| `TAKEOFFS_ON` | `takeoffs/takeoffsOn.ts:6` | 7: `TakeoffsButton.tsx`, `air/FlightPage.tsx` | 11-27 |
| `SLEEP_POSTS_ON` | `health/sleepModules.ts:26` | 3; `SLEEP_POSTS_ON \|\| isPreview()` :32 morto dopo il primo termine | 11-23 |
| `NUTRITION_ON` | `nutrition/nutritionOn.ts:10` | 14: `settings/SportMenu.tsx`, `trainingmode/trainingMode.ts`, `nutrition/*` | 12-02 |
| `YOGA_ON` | `yoga/yogaOn.ts:7` | 9: `stretch/goodFor.ts`, `trainingmode/trainingMode.ts` | 12-03 |
| `OUTINGS_ON` | `sportmode/outingsOn.ts:7` | 7: `trainingmode/trainingMode.ts` | 12-02 |
| `FLIGHT_MODE_ON` | `sportmode/flightModeOn.ts:7` | 7: `trainingmode/trainingMode.ts` | — |

Fuori: `STRETCH_MODE_ON` (TASK-526), `YOGA_CLASSES_ON` (cartella
`yoga/classes/`, TASK-548 aperta), e gli interruttori spenti che aspettano
davvero (`MATCHES_ON`, `USER_RECIPES_ON`, `FOOD_PHOTO_ON`,
`HEALTH_ENERGY_ON`).

## Cosa non si fa (e perché)

- **`clamp` ×14, date/settimane ×6–8, distanze con quattro costanti,
  etichette kcal**: danno lo stesso numero oggi (al massimo 0,11 % sulle
  distanze, mai visibile), hanno firme diverse e stanno in 14+ cartelle,
  molte occupate. Toccarle costa più di quanto rende.
- **Aiuto del cursore copiato in 13 moduli del server, `_uuid` ×6, orologi
  ×4** (`server.md` §11): la scansione stessa lo dà «M, valore basso, può
  aspettare»; non era nell'elenco approvato del gruppo 6.
- **Raggio della Terra dell'API** (`recommended.py:65`,
  `personal_bests.py:60`: 6 371 008,8 contro 6 371 000 del motore): 1,4 ppm,
  6 cm su una maratona. Nessun effetto.
- **`GraphSource` nel motore**: togliere una classe mai usata cambia
  `network.py`, quindi `engine.zip`, l'impronta, la prova «stessi percorsi»,
  il merge dell'utente e un passo del server. Lo toglie **la prossima PR del
  motore che tocca `network.py`** (nota per chi la fa).
- **`GET /users/{public_id}/lives`**: resta, è la metà server della fila
  «live» del profilo promessa da TASK-468 (scelta 7). Se il Coordinatore
  vuole, è un compito a parte (costruire la fila o togliere la rotta).
- **Chiamate API non collegate** (`removeActivitySleep`, `fetchDrawingSleep`,
  `fetchMyPlanPost`): restano finché i loro task (467, 485) non dicono che
  non servono. Il Coordinatore lo chiede ai proprietari.

## Scelte dell'utente (una alla volta, con proposta)

1. **Durate sotto il minuto**: oggi la stessa sessione corta si legge
   «0 min» sulla scheda del Feed e della palestra e «1 min» nelle pagine di
   uscite e partite. Proposta: **«1 min» ovunque** (la regola che usano già
   18 moduli). → **risposta dell'utente (2026-12-05): «1 min» ovunque.**
2. **Ora del giorno in inglese**: oggi metà dell'app scrive «14:05» e metà
   «02:05 PM». Proposta: **seguire la lingua dell'app** (inglese «2:05 PM»,
   italiano e le altre «14:05»), come fanno già 6 punti. → **risposta
   dell'utente (2026-12-05): secondo la lingua dell'app.**
3. **Interruttori sempre accesi**: tolti, la funzione resta uguale; sparisce
   solo la possibilità di spegnerla con un OTA cambiando una riga. Proposta:
   **togliere subito quelli accesi da almeno una settimana** (GEAR_ON,
   TAKEOFFS_ON, SLEEP_POSTS_ON); **gli altri (NUTRITION_ON, YOGA_ON,
   OUTINGS_ON, FLIGHT_MODE_ON) dopo due OTA di produzione** in cui sono
   usciti accesi. → **risposta dell'utente (2026-12-05): «Tutti subito»** —
   via tutti e sette adesso, ciascuno nel turno di chi tiene la cartella
   (D3 con 467, D5 con 489, D6 con 526).

Le risposte si scrivono qui con la data; se cambiano una fetta, la fetta si
riscrive prima del codice.

## Piano a fette (una PR per fetta, nel turno di chi tiene la cartella)

Ogni fetta: test deterministici del file toccato, `tsc`; niente suite intera
in locale (la fa la CI). Nessun testo nuovo da tradurre: «{minutes} min» e
«{hours} h {minutes} min» esistono già; l'ora la scrive `Intl`.

### A — Durate

**A1 · il modulo e le copie «m:ss» senza cambi visibili** (tranne «0:60» →
«1:00»). Nuovo `units/duration.ts` con `clockText(seconds, { round })`
(`round` | `floor` | `ceil`, ore sopra i 60 minuti) e `minutesText(seconds)`
(la regola della scelta 1). Ogni copia passa al modulo **con il suo
arrotondamento di oggi** (floor per gli orologi che corrono, ceil per il
riposo, round per i tempi finiti), così cambia solo «0:60».
- A1a (cartelle libere): `apps/mobile/src/units/duration.ts` (nuovo),
  `units/duration.test.ts` (nuovo), `feed/PlanPostTile.tsx`,
  `feed/PlanPostTile.test.tsx` (nuovo, il caso 59,6 s),
  `feed/postSections.ts`, `feed/postSections.test.ts`,
  `navigation/freeRun.ts`, `navigation/freeRun.test.ts` (anche via
  `paceLabel`, `elapsedMs`, `wholeKm` usate solo dal test),
  `share/VideoPreview.tsx`, `share/VideoPreview.test.tsx`,
  `stretch/StretchScreen.tsx`, `stretch/StretchScreen.test.tsx`.
- A1b (`gym/`): `gym/runPace.ts`, `gym/runPace.test.ts`, `gym/restTimer.ts`,
  `gym/restTimer.test.ts`, `gym/outingDay.ts`, `gym/outingDay.test.ts`,
  `gym/byHand.ts`, `gym/byHand.test.ts` (`durationText` → `hoursMinutesText`,
  il nome dice cosa scrive), `gym/GymByHand.tsx` (il suo unico importatore).
- A1c (`messages/`): `messages/attachmentText.ts`,
  `messages/attachmentText.test.ts` (nuovo).

**A2 · «X min» uguale ovunque** (dopo la scelta 1): `durationLabel` e
`runTime.durationText` diventano una riga su `minutesText`; Feed, palestra e
disegni importano da `units/` e non più da una schermata.
- `screens/FinishScreen.tsx`, `screens/FinishScreen.test.tsx` (:68),
  `route/runTime.ts`, `route/runTime.test.ts`, `gym/GymTile.tsx`,
  `gym/GymTile.test.tsx`, `social/DrawingCard.tsx`,
  `social/DrawingCard.test.tsx`, `feed/FeedPost.tsx`, `feed/FeedPost.test.tsx`.

### B — Ora del giorno (dopo la scelta 2)

Nuovo `units/timeOfDay.ts`: `timeOfDay(ms)` e `hourOfDay(ms)` con
`Intl.DateTimeFormat(appLanguage(), …)`, la regola della scelta 2.
- B1 (`units/`, `air/`): `units/timeOfDay.ts` (nuovo),
  `units/timeOfDay.test.ts` (nuovo), `air/flightUnits.ts`
  (`clockText` → `timeOfDay`; `durationText` su `units/duration` con floor),
  `air/flightUnits.test.ts`, `air/AirspaceLogCard.tsx`,
  `air/AirspaceLogCard.test.tsx`, `air/WaypointOptions.tsx`,
  `air/WaypointOptions.test.tsx`.
- B2 (`liveShare/`, `groupRuns/`): `liveShare/PlanLiveSheet.tsx`,
  `liveShare/PlanLiveSheet.test.tsx`, `liveShare/LiveViewScreen.tsx`,
  `liveShare/LivesRow.tsx`, `liveShare/LivesRow.test.tsx`,
  `groupRuns/GroupRunForm.tsx`, `groupRuns/GroupRunForm.test.tsx`.
- B3 (`skimode/`, `ski/`): `skimode/SkiRuns.tsx`,
  `skimode/SkiRuns.test.tsx`, `ski/ResortWeather.tsx`,
  `ski/ResortWeather.test.tsx`.
- B4 (`messages/`, `gym/`): `messages/messageTime.ts`,
  `messages/messageTime.test.ts`, `gym/GymCalendar.tsx`,
  `gym/GymCalendar.test.tsx`.
- B5 (turno di TASK-548 e TASK-489): `yoga/classes/ClassForm.tsx`,
  `yoga/classes/ClassForm.test.tsx`, `nutrition/EnergySheet.tsx`.

### C — Codice morto dell'app (nessun cambio visibile)

Se un nome è usato dentro il suo file, cade solo `export` e il test passa
dalla funzione pubblica; se non è usato nemmeno lì, si cancella con i suoi
casi di test.
- C1a export morti, cartelle libere — **PR #2131**: tolti 8 nomi in
  `stretchSport/stretchChoice.ts`, `water/waterTodayLayout.ts`,
  `liveShare/liveViewDoor.tsx`, `groupRuns/groupRunsApi.ts`,
  `feed/drawAgainDoor.ts`, `api/photoPosts.ts`, `api/messages.ts`,
  `engine/zones.ts`. **Restano**: `explore/bikeIdeas.ts` `BIKE_IDEA_CITIES`
  (i suoi `tLater` registrano i nomi delle città per la tabella delle
  traduzioni, che `i18n/tables.test.ts` controlla) e `watch/watchRoute.ts`
  `WATCH_ROUTES_KEPT` (lo copia `RouteShelf.swift` dell'orologio).
- C1b: `social/followRequests.ts` (+ test).
- C1c: `gym/targetWeeks.ts`, `gym/ExerciseGuide.tsx`, `gym/moves.ts` (+ test).
- C2a funzioni solo-test, cartelle libere — **PR #2137**: tolte 6, coi
  loro casi di test: `water/waterUnits.ts` `knotsOfPace`,
  `stretch/exercises.ts` `routineSeconds`, `navigation/phrases.ts`
  `thenText`, `air/airspaceProfile.ts` `hasBands`,
  `route/samplePictures.ts` `sampleOf`, `share/videoActor.ts` `actorName`
  (test: `waterUnits`, `poses`, `phrases`, `airspaceProfile`,
  `samplePictures`, `videoActor`). **Restano**, perché i test di *altro*
  codice li usano come riferimento o aggancio: `metAt` (`sportProfiles`),
  `kmTimesMs` (`mileSplits`), `springResponse`/`springOvershoot` (le molle
  di SwiftUI), `openLayers` e `partNames` (agganci «per i test»),
  `ProfileButton` (tre test di flusso), `POST_LOOKS`/`lookColours`/`lookName`
  (`PostImageLook`), `linesOn` (`shareContrast`), `decodeNumbers` (andata e
  ritorno del QR), `requestLines` (`mapdraw/edit`).
- C2b (cartelle occupate, nel loro turno): `social/commentThreads.ts`,
  `gym/setKinds.ts` (`catalogEntry`), `nutrition/diary.ts`,
  `nutrition/dayBalance.ts`, `nutrition/photo/matchFoods.ts`, e i loro test.

### D — Interruttori (dopo la scelta 3)

Si cancellano la costante, i rami «spento» e i test del caso spento.
- D1 `TAKEOFFS_ON`: `takeoffs/takeoffsOn.ts` (via), `takeoffs/TakeoffsButton.tsx`,
  `air/FlightPage.tsx`, `air/FlightPage.test.tsx`.
- D2 `GEAR_ON`: `gear/gearOn.ts` (via), `gear/GearFromBell.tsx`,
  `gear/PostGear.tsx`, `gear/TagGear.tsx`, `gear/GearPicker.tsx`,
  `gear/GearSetting.tsx`, `gear/ProfileGear.tsx`, `gear/GearTagChoice.tsx`,
  `gear/ActivityGear.tsx`, e i test che lo nominano:
  `gear/GearSetting.test.tsx`, `about/documents.test.ts`,
  `screens/PeopleScreen.test.tsx`, `social/outfit/OutfitTagGear.test.tsx`,
  `profile/UserProfileFollow.test.tsx`, `profile/UserProfileReport.test.tsx`,
  `feed/PostPage.test.tsx`, `activities/RunEndGear.test.tsx`.
- D3 `SLEEP_POSTS_ON` (turno di TASK-467): `health/sleepModules.ts`,
  `health/sleepModules.test.ts` (`sleepPostsOn()` resta e dice `true`, o
  cade con i suoi chiamanti: si decide leggendo i chiamanti al turno).
- D4 `YOGA_ON`: `yoga/yogaOn.ts` (via), `stretch/goodFor.ts`,
  `stretch/goodFor.test.ts`, `trainingmode/trainingMode.ts`,
  `yoga/yogaModeShell.test.tsx`.
- D5 `NUTRITION_ON` (turno di TASK-489): `nutrition/nutritionOn.ts` (via),
  `nutrition/NutritionTile.tsx`, `nutrition/NutritionInvite.tsx`,
  `nutrition/OwnBalance.tsx`, `nutrition/useListKcal.ts`,
  `settings/SportMenu.tsx`, `trainingmode/trainingMode.ts`, e i test:
  `nutrition/nutritionStore.test.ts`, `nutrition/useListKcal.test.tsx`,
  `nutrition/NutritionInvite.test.tsx`, `nutrition/NutritionTile.test.tsx`,
  `nutrition/OwnBalance.test.tsx`, `trainingmode/trainingModeFoodShell.test.tsx`,
  `trainingmode/trainingMode.test.ts`.
- D6 `OUTINGS_ON`, `FLIGHT_MODE_ON` (cartella di TASK-526: nel suo turno o
  passate a lei): `sportmode/outingsOn.ts`, `sportmode/flightModeOn.ts`
  (via), `trainingmode/trainingMode.ts`, `settings/SportMenuOutings.test.tsx`,
  `settings/SportMenuFlight.test.tsx`, `sportmode/outingsModeShell.test.tsx`,
  `sportmode/flightModeShell.test.tsx`.

### E — Server

- E1 — **PR #2138**: `services/api/shaperoute_api/accepted_after_0091.py`
  (via) e i suoi due test in fondo a `services/api/tests/test_approve_followers.py`
  (la scansione diceva «nessun test»: sbagliato). La riga di
  `docs/DATABASE.md` è riscritta su questo ramo docs. Il commento nella
  migrazione 0091 già applicata resta. Arriva al server col passo dopo,
  senza fretta (non cambia nessuna risposta).

### F — Copie minori

- F1 costanti delle unità da `units/format.ts`: `sports/cycling.ts`,
  `sports/gravel_biking.ts`, `sports/xc_skiing.ts`, `sports/paddling.ts`,
  `gym/setKinds.ts`, `screens/SnowFinishCard.tsx`, `feed/MuwPost.tsx`,
  `share/postRun.ts`, `air/openair.ts`, `units/format.ts` (se serve un
  `FEET_PER_METRE`). Stessi numeri: nessun test cambia.
- F2 un solo `metresBetween`: `location/startAddress.ts` usa quello di
  `map/coordinates.ts` (lo importa, non lo modifica) e toglie il suo;
  `location/startAddress.test.ts`.

## File condivisi con altri task (al 2026-12-05, `origin/main` 32c2f852)

Nessuna PR aperta tocca i file delle fette (controllate le 14 aperte, da
#1798 a #2125). Unico vicino: #2111 (TASK-533 F2) tocca
`sports/waterSportProfiles.test.ts`, non i file di F1. Nessun branch remoto
non unito tocca questi file negli ultimi 4 giorni.

| Cartella / file | Di chi | Fette |
|---|---|---|
| `nutrition/*` | TASK-489 (STATUS: `nutrition/*`) | B5, C2b, D5 |
| `sportmode/` | TASK-526 (B in corso; `STRETCH_MODE_ON` suo) | D6 |
| `health/sleepModules.ts` | TASK-467 (aperta) | D3 |
| `yoga/classes/` | TASK-548 (aperta) | B5 |
| `sports/paddling.ts` | TASK-533 (sport d'acqua, aperta) | F1 |
| `trainingmode/trainingMode.ts` | TASK-490 / TASK-542 | D4, D5, D6 (una PR alla volta) |
| `gym/`, `messages/`, `social/` | «occupate» per la scansione; oggi nessuna PR aperta | A1b, A1c, A2, B4, C1b, C1c, C2b |
| `map/coordinates.ts` | solo letto da F2 | — |
| `isRecord`, guardie | TASK-575 | nessuna |

Ordine proposto: A1a, C1a, C2a, F1, E1 (cartelle libere, niente di
visibile), poi A2, B1–B4, D1, D2, D4; le fette nelle cartelle degli altri
(B5, C2b, D3, D5, D6) al loro turno, chiesto al Coordinatore.

## Criteri di accettazione

- [ ] Un solo `units/duration.ts`: nessun altro file scrive «m:ss» o
      «X min» a mano (grep di `padStart(2, "0")` con `/ 60` fuori da
      `units/` vuoto, tranne le date); «0:60» impossibile (test).
- [ ] Una sessione di 25 s si legge allo stesso modo sulla scheda del Feed,
      della palestra e nelle pagine di uscite e partite (scelta 1).
- [ ] Un solo `units/timeOfDay.ts`: nessun `getHours()` per scrivere un'ora
      fuori di lì, nessun `toLocaleTimeString` (scelta 2); test in inglese e
      in italiano.
- [ ] I 14 export morti e le funzioni solo-test delle fette C non ci sono
      più; `tsc` e i test toccati verdi.
- [ ] Gli interruttori scelti dall'utente (scelta 3) non esistono più; il
      comportamento dell'app non cambia (test dei moduli toccati verdi).
- [ ] `accepted_after_0091.py` tolto e `DATABASE.md` aggiornato.
- [ ] Un solo `metresBetween` esportato; `1.609344`, `0.3048`, `3.28084`
      solo in `units/format.ts`.
- [ ] Ogni PR tocca solo i file della sua fetta.

## Dove siamo

- 2026-12-05: parte 0 chiusa su `origin/main` 32c2f852. Lista dei file
  mandata al Coordinatore (b7d12bb4). Le tre scelte dell'utente, lo stesso
  giorno: «1 min» ovunque; ora secondo la lingua dell'app; interruttori
  tutti subito.
- 2026-12-05: via del Coordinatore a C1a, C2a, E1 (una PR per fetta):
  #2131, #2137, #2138 aperte. Dopo il suo «taglio fatto» (build iOS 1.2.2):
  A1a, A1b, A1c, F1, F2, C1b, C1c, C2b. A2 tocca `feed/FeedPost.tsx` (ora
  turno della 567 F2) e `social/DrawingCard.tsx`: turno da chiedere. D5 e
  D6 toccano `trainingmode/trainingMode.ts`: una PR alla volta.
  `removeActivitySleep`, `fetchDrawingSleep`, `fetchMyPlanPost` restano
  (proprietari chiusi).
- 2026-12-05: C1a #2131, C2a #2137, E1 #2138 in `main`. Dopo il «taglio
  fatto», una PR per fetta: in `main` A1a #2146, F1 #2150, F2 #2151, B1
  #2155, D1 #2158, D2 #2159, C1b #2160; aperte C1c #2161, A1b #2162, A1c
  #2163, B2 #2164. Differenze dalla lista: A1a tiene `wholeKm` (lo usano
  `mileVoice.test` e `ride.test`); F1 non tocca `sports/*.ts` (la regola
  degli import di `sportProfiles.test`); D2 tocca anche gli altri test dei
  componenti di `gear/` e, invece del finto `GEAR_ON: false`, quattro test
  di schermate fingono `ProfileGear` / `PostGear`; C1b toglie anche
  `FollowRequestsContext`, che nessuno forniva; A1b rinomina `durationText`
  in `hoursMinutesText` e ne tiene il corpo (formato del campo «Length»).
- 2026-12-05, sera: in `main` anche C1c #2161, A1b #2162, A1c #2163, B2
  #2164. Il Coordinatore ha aggiunto i file fuori lista: D4 #2167 con
  `trainingmode/trainingMode.test.ts` (`YOGA_ON` era `true`; `App.tsx`
  non cambia, l'unico chiamante è `modeOf(barSport)`; il suo commento che
  nomina `YOGA_ON` resta), B3 #2165 con `screens/SkiTourFinishCard.test.tsx`
  (anche la scheda dello scialpinismo segue la lingua), B4 #2166 con
  `messages/Attachments.test.tsx`, `Drawings.test.tsx`, `ChatLook.test.tsx`.
  A2 #2169 al turno dato dal Coordinatore su `feed/FeedPost.tsx` e
  `social/DrawingCard.tsx`: `minutesText` sta in `units/duration.ts`
  (chiesto al Coordinatore, non era nella lista scritta). Restano B5, C2b,
  D3, D5, D6 al turno dei proprietari, chiesti uno alla volta.
- 2026-12-05, notte: in `main` B3 #2165, B4 #2166, D4 #2167, A2 #2169.
  Ordine del Coordinatore D3 → D5 → B5 → C2b → D6. D3 #2170
  (`SLEEP_POSTS_ON` era `true`): `sleepPostsOn()` resta e risponde sempre
  `true`, per non toccare 15 chiamanti e una ventina di test. D5 #2171
  (`NUTRITION_ON` era `true`): `TRAINING_PAGES` diventa una costante a cinque
  pagine, `trainingPagesOf` sparisce. B5 #2172 con
  `nutrition/EnergySheet.test.ts` (sì del Coordinatore). C2b #2173 toglie
  `findComment`, `catalogEntry`, `mealAsPlanned`, `activitiesOn`, `rowsKcal`
  e i loro casi di test (grep intero, anche sul codice del cibo da foto).
  D6 (`OUTINGS_ON` e `FLIGHT_MODE_ON` erano `true`) aspetta che #2171 sia in
  `main`, perché tocca lo stesso `trainingMode.ts`; chiesto al Coordinatore
  `trainingmode/trainingMode.test.ts`. `STRETCH_MODE_ON` e `App.tsx` non si
  toccano.
- 2026-12-05, chiusura: in `main` D3 #2170, D5 #2171, C2b #2173. B5 #2172
  con in più `nutrition/DiaryView.test.tsx` e `HealthEnergy.test.tsx` (solo
  le attese dell'ora, sì del Coordinatore dopo il rosso in CI), riarmata.
  D6 #2174 con `trainingmode/trainingMode.test.ts` (sì del Coordinatore):
  `OUTINGS_ON` e `FLIGHT_MODE_ON` erano `true`, file tolti, `App.tsx` non
  cambia. Esito: task chiuso; restano l'OTA, la prova sul telefono ed E1
  sul server col passo 46.
