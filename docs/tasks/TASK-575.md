# TASK-575 — Rete di sicurezza tra app e server, e test dove mancano

**Stato**: Done · 2026-12-07 · tutte le parti in `main` (ultime C4-match
#2179 f731f9bc e C4-gym-pool #2181 e087b806); restano OTA 39 e prova sul
telefono (Coordinatore)
**Fase**: 5 · **Filone**: piccola corsia · **Branch**: `docs/TASK-575-part-0`
(parte 0, senza PR), poi un branch e una PR per parte
**Origine**: scansione 2026-12-05 pomeriggio, gruppo 5
(`out/scan-2026-12-05/PROPOSTE.md`, dettagli in `lettura/app-structure.md`
F1, F7, F9 e `lettura/engine-ci.md` F9, F10); «Sì, tutti e 7» dell'utente,
numero dal Coordinatore (fork 4) alle 12:20Z.
**ADR**: ADR-0452 (parte C1, «un array non è un oggetto»), numero dal
Coordinatore il 2026-12-05.

## Obiettivo

Un cambio di contratto del server o di un calcolo dell'app rompe un test in
CI invece del telefono dell'utente. Alla fine:

- ogni risposta d'esempio di `packages/shared-types/fixtures` che l'app legge
  passa per il controllo di risposta dell'app in un test;
- «cos'è un oggetto» e «cos'è un numero» si decidono in un posto solo;
- la logica pura degli editor senza test ha un test;
- i test del motore non possono chiamare la rete per sbaglio e un test
  controlla che il motore non importi nulla da `api/` o `ai/`.

Nessun cambio visibile all'utente. Nessuna scelta di prodotto.

## Cosa c'è oggi (letto su `origin/main` `32c2f852`)

### Punto 1 — risposte d'esempio mai lette da un test dell'app (verificato)

- `packages/shared-types/fixtures/` ha **328** file JSON (la scansione ne
  contava 325).
- **256** sono importati da almeno un test dell'app
  (`import … from "@shaperoute/shared-types/fixtures/<nome>.json"`);
  **75** no (la scansione: 78 su 325).
- Dei 75, 37 sono corpi di richiesta o dati di push (`*-request*`,
  `*-push-data*`): li controlla l'API, il test dell'app non serve.
  **38 hanno un nome da risposta**: `approve-followers`, `comment-error`, `contract`,
  `directions`, `drawing-ski`, `drawing-sleep`, `drawings-details`,
  `edit-reasons`, `feed-following`, `flight-bests`, `flight-split`,
  `group-activity`, `gym-session-heart`, `gym-session-stretch`,
  `image-limits`, `image-reasons`, `indoor-match`, `live-view`,
  `my-drawing-imported`, `new-account-error`, `planned-live`,
  `pool-swim-heart`, `recommended-route-bike`, `recommended-route-pen-up`,
  `resort-posts`, `route-alternatives`, `route-job-first`,
  `route-job-running`, `route-job-statuses`, `route-result-anchored`,
  `route-result-paddling`, `run-activities`, `run-post-flight`,
  `shape-reading-limits`, `sign-in-providers`, `strava-send-description`,
  `strava-send-post`, `yoga-session`. Di queste **21 sono risposte che
  l'app legge davvero**; le altre 17 sono costanti di contratto, corpi di
  richiesta o roba solo del server. La tabella «risposta → guard» è sotto,
  nella parte B.
- Lati scoperti (conteggio largo, nome citato in qualsiasi test): 6 solo in
  `packages/shared-types/test` (`route-alternatives`, cinque
  `route-request-<sport>`), 8 solo nei test dell'API (`activity-request-cycling`,
  `feed-following`, `recommended-route-bike`, `recommended-route-pen-up`,
  `run-post-request-climb`, `strava-send-description`, `strava-send-post`,
  `water-stats-request`).
- Tipi ridichiarati: `apps/mobile/src/api/runStats.ts:34` `FlightPartSent`,
  `:45` `FlightSideStats`, `:54` `FlightSplitStats` sono uguali a
  `FlightPartRequest`, `FlightSide`, `FlightSplit` di
  `packages/shared-types/src/flightParts.ts`, che l'app non importa.
  `Activity` (`api/activities.ts:22`), `SavedRun`, `Favorite`, `RunStats`
  (`api/runStats.ts:84`) esistono solo nell'app.

### Punto 2 — copie private di `isRecord` e `isNumber` (verificato)

- `isRecord` è definito in privato in **33** file di produzione (la
  scansione: 32). Correzione in C2a: l'`isRecord` di `api/gymHistory.ts`
  è un altro guard (un record della palestra), non una copia: le copie
  vere sono **32**, e `gymHistory.ts` esce dalla lista di C2. **19 accettano gli array**, **14 li rifiutano**:
  - accettano: `api/accounts.ts:177`, `api/activities.ts:453`,
    `api/comments.ts:205`, `api/drawings.ts:392`, `api/favorites.ts:253`,
    `api/gymHistory.ts:50`, `api/messages.ts:321`,
    `api/notificationList.ts:79`, `api/reactions.ts:96`, `api/routes.ts:269`,
    `api/strava.ts:235`, `contest/contestApi.ts:30`, `game/gameApi.ts:14`,
    `game/personalApi.ts:16`, `game/prizesApi.ts:13`, `game/teamsApi.ts:28`,
    `liveShare/liveShareApi.ts:91`, `places/photon.ts:107`,
    `runTiles/tiles.ts:205`;
  - rifiutano: `api/keptRoutes.ts:27`, `api/photoPosts.ts:36`,
    `api/planPosts.ts:36`, `api/recipePosts.ts:38`,
    `api/routinePosts.ts:32`, `api/runStats.ts:147`, `api/together.ts:36`,
    `explore/regionStore.ts:37`, `groupRuns/groupRunsApi.ts:35`,
    `groups/groupChatApi.ts:207`, `groups/groupsApi.ts:37`,
    `paddle/aheadStore.ts:21`, `social/outfit/outfitTags.ts:43`,
    `yoga/classes/classesApi.ts:33`.
  - In più `packages/shared-types/src/postFlight.ts:54` ha il suo.
- `isNumber` ha **19** copie (la scansione: 7, contava solo le
  `function`): `api/activities.ts:473` (restituisce `number | null` e
  accetta `NaN`: il nome inganna), `api/activityCalendar.ts:24` (vuole
  `>= 0`), `api/flyingSites.ts:30`, `api/matches.ts:76`,
  `api/runStats.ts:151`, `api/skiResorts.ts:30`, `api/skiSeason.ts:15`,
  `api/skiSeasonDays.ts:22`, `api/sportOutings.ts:20`,
  `api/surfaceWinds.ts:33`, `api/together.ts:40`,
  `api/waterSportSpots.ts:28`, `api/winds.ts:34`, `gym/workoutStore.ts:15`,
  `match/matchStore.ts:23`, `match/pitchCornersMapPage.ts:208`,
  `pool/poolStore.ts:14`, `spots/spotsMapPage.ts:230`,
  `takeoffs/takeoffsMapPage.ts:224`.
- Nessun modulo comune esiste (`api/guards.ts` non c'è).

### Punto 3 — editor e piccoli moduli senza test (verificato)

Nessun test importa questi moduli:

| Modulo | Righe | Logica pura già esportata |
|---|---|---|
| `gym/GymPlanWizard.tsx` | 2196 | nessuna: `withAdaptOf` :221, `withoutRunnerIfNoRuns` :236, `minutesOf` :246, `nextMonday` :259, `weekCaption` :267, `weekHeight` :310 sono private |
| `nutrition/EnergySheet.tsx` | 452 | `activityName` :26, `startTime` :48, `workoutName` :54 |
| `water/WaterTodayEditor.tsx` | 351 | `cardName` :40 |
| `gym/SessionEditor.tsx` | 382 | `setsLabel` :25 |
| `gear/GearEditor.tsx` | 758 | `boughtOn` :140 |
| `activities/trackEffort.ts` | 45 | `skiedDay` :19, `trackEffort` :28 |
| `nutrition/useListKcal.ts` | 40 | `useListKcal` :26 (hook): ha già `useListKcal.test.tsx` (TASK-489 C1, attraverso `ActivityRow`), che la scansione non aveva visto. Esce dal task |

Corretto rispetto alla scansione: `nutrition/WeightGoalSheet.tsx` non ha
logica sua da testare, i calcoli sono in `body/weightGoal.ts` (`withGoal`
:191, `withMilestone` :206, `withoutMilestone` :220), che ha già
`body/weightGoal.test.ts`. Esce dal task.

### Punto 4 — test del motore (verificato)

- `services/route-engine/tests/conftest.py` non esiste: niente impedisce a
  un test di aprire una connessione.
- Il marcatore `network` esiste già (`services/route-engine/pyproject.toml:49`)
  e la CI gira `pytest -m "not network"` (`.github/workflows/ci.yml:125`);
  oggi lo usano solo `test_network.py:346` e `test_export_gpx.py:137`.
  `test_snow.py` e `test_overpass_address.py` finti già la rete con
  `monkeypatch`.
- Nessun test controlla il confine «il motore non importa nulla da
  `shaperoute_api` né da `shaperoute_ai`» (regola di `CLAUDE.md`).
- `route_engine/nearby_starts.py:610` usa il contesto `forkserver`, che
  parla per socket Unix: il blocco deve fermare solo `AF_INET`/`AF_INET6`.

## Proposta, per parti

Ordine (via del Coordinatore del 2026-12-05): A, C1, B1, D1 subito (file
nuovi o solo `export`), poi B2. **C2 e C3 fermi** fino al «taglio fatto»
del Coordinatore (build iOS 1.2.2 per lo store: niente guard più stretti
dentro il taglio); poi a fette, C2 in 3–4 PR da ~8 file, e per ogni fetta
il Coordinatore ricontrolla i file occupati (il 2026-12-05: `accounts*` =
552 B6b-2, `waterSportSpots`/`surfaceWinds` = 533 E, `matches` = 552).
C4 e D2 col suo via file per file (`GymPlanWizard.tsx` con la 540,
`workoutStore`/`poolStore` dopo la 572 B).

### A — Test del motore senza rete e confine del motore (S, solo file nuovi)

- `services/route-engine/tests/conftest.py`: un fixture `autouse` che
  sostituisce `socket.socket.connect` / `connect_ex` e
  `socket.create_connection` con un errore chiaro per `AF_INET` e
  `AF_INET6`, tranne nei test marcati `@pytest.mark.network`. I socket Unix
  (forkserver) passano.
- `services/route-engine/tests/test_module_boundary.py`: legge con `ast`
  ogni `.py` di `route_engine/` e fallisce se trova `import` o `from` di
  `shaperoute_api` o `shaperoute_ai`; un secondo caso controlla che
  `import route_engine` e `route_engine.__main__` non li carichino
  (`sys.modules`).
- Nessun cambio al codice del motore né ai percorsi: la prova «stessi
  percorsi» non serve. Proposta: la mergia il Coordinatore come le PR di
  soli test; se per lui conta come PR del motore, la mergia l'utente.

### B — Ogni risposta d'esempio passa per il guard dell'app (S, poi S)

- **B1** — nuovo `apps/mobile/src/api/fixtureContract.test.ts`: una riga
  per risposta, `expect(guard(fixture)).toBe(true)` (o il parser che
  restituisce non-`null`), con la tabella sotto. In fondo un meta-test:
  legge l'elenco di `packages/shared-types/fixtures/` e fallisce se un
  file non è né letto da un test dell'app né in una lista esplicita
  «controllato dall'API» (richieste, push, risposte che l'app non legge,
  come `strava-send-*`). Così un esempio nuovo non resta scoperto.
  Dove il guard non è esportato serve una riga `export` nel file del guard
  (elenco sotto). Se un esempio non passa il guard dell'app, il test lo
  dice e la correzione si decide caso per caso (guard troppo stretto =
  errore; esempio vecchio = si aggiorna l'esempio, con l'API).
- **B2** — `api/runStats.ts`: `FlightPartSent`, `FlightSideStats`,
  `FlightSplitStats` diventano `import type` da `@shaperoute/shared-types`
  (alias con lo stesso nome, nessun cambio per chi li usa).
- Fuori da questo task: spostare `Activity`, `SavedRun`, `Favorite`,
  `RunStats` in `shared-types` (M, tocca `packages/shared-types/src/index.ts`
  e molti importatori). Con B1 in CI il rischio scende già; se il
  Coordinatore lo vuole, è un task a parte.

Tabella «risposta → guard» (B1), letta su `32c2f852`: 21 risposte che l'app legge davvero.

| Esempio | Guard dell'app | Esportato |
|---|---|---|
| `approve-followers` | `api/approveFollowers.ts:48` `isApproveFollowersSwitch` | sì |
| `comment-error`, `new-account-error` | `api/routes.ts:334` `isApiError` | sì |
| `drawing-ski`, `drawing-sleep` | `api/drawings.ts:541` `isDrawing` | sì |
| `drawings-details` | `api/drawings.ts:545` `isDrawingsPage` | sì |
| `my-drawing-imported` | `api/drawings.ts:503` `isMyDrawing` | sì |
| `feed-following`, `group-activity` | `api/feed.ts:84` `isFeedPage` | sì |
| `flight-bests` | `api/flightBests.ts:48` `isFlightBests` | sì |
| `flight-split` | `api/runStats.ts:68` `isFlightSplit` | sì |
| `live-view` | `liveShare/liveShareApi.ts:117` `isView` | **no** |
| `planned-live` | `liveShare/liveShareApi.ts:123` `isLiveItem` | **no** |
| `recommended-route-bike`, `recommended-route-pen-up` | `explore/recommendedRoutes.ts:256` `isRecommendedDetail` | sì |
| `resort-posts` | `api/resortFollows.ts:23` `isResortPostsPage` | sì |
| `route-job-first`, `route-job-running` | `api/routes.ts:338` `isRouteJob` (+ `isRouteResult` su `first`) | sì |
| `route-result-anchored`, `route-result-paddling` | `api/routes.ts:282` `isRouteResult` | sì |
| `run-post-flight` | `api/activities.ts:497` `isRunPost` | sì |

Le altre 17 delle 38 vanno nella lista «non è una risposta che l'app
legge» del meta-test: 9 costanti di contratto (`contract`, `directions`,
`edit-reasons`, `image-limits`, `image-reasons`, `route-alternatives`,
`route-job-statuses`, `run-activities`, `shape-reading-limits`), 5 corpi di
richiesta con un nome da risposta (`gym-session-heart`,
`gym-session-stretch`, `pool-swim-heart`, `yoga-session`, `indoor-match`),
2 che il server manda a Strava (`strava-send-description`,
`strava-send-post`), 1 senza lettore nell'app (`sign-in-providers`).
Note: `isView` e `isLiveItem` controllano pochi campi (stato e punti, id e
stato): B1 li prova così come sono, non li rinforza.

### C — Un solo modulo per i guard (S, poi M per cartelle)

- **C1** — nuovi `apps/mobile/src/api/guards.ts` e `guards.test.ts`:
  `isRecord` (rifiuta gli array e `null`), `isFiniteNumber`,
  `isNonNegativeNumber`, `isNullable(guard)`, `isArrayOf(guard)`,
  `isString`. Nessun file esistente cambia.
  Regola (decisa dall'agente su delega dell'utente, voce ADR in C1):
  **un array non è un oggetto**. Un guard che chiama `isRecord` e poi legge
  campi non accetta mai un array come risposta valida; oggi 19 copie su 33
  lo lasciano passare fino al primo campo mancante.
- **C2** — cartella `api/`: le copie di `api/` (18 `isRecord`, 13
  `isNumber`, in 28 file, elenco sotto) importano da `./guards`.
  `api/activities.ts:473` diventa `isNullable(isFiniteNumber)` (il nome
  `isNumber` che accettava `NaN` sparisce); `api/activityCalendar.ts:24`
  usa `isNonNegativeNumber`. Prima di ogni sostituzione di un `isRecord`
  che accettava gli array si controlla che il chiamante non passi un array
  di proposito (se sì, resta `Array.isArray` esplicito lì).
- **C3** — cartelle libere fuori da `api/`: `contest/`, `game/`,
  `liveShare/`, `places/`, `runTiles/`, `explore/`, `paddle/`, `spots/`,
  `takeoffs/`.
- **C4** — cartelle occupate, ognuna nel turno di chi la tiene e col via
  del Coordinatore: `groups/`, `groupRuns/` (TASK-495), `social/`,
  `yoga/` (TASK-531/548), `match/` (TASK-552), `gym/`, `pool/` (TASK-572).
  Se il proprietario tocca già quel file, la riga la cambia lui.
- `packages/shared-types/src/postFlight.ts:54` resta: `shared-types` non
  importa dall'app.

### D — Test della logica degli editor (S, poi M)

- **D1** — solo file di test nuovi, nessun file esistente cambia:
  `activities/trackEffort.test.ts` (`trackEffort`, `skiedDay`, anche il
  ramo dello sci), `nutrition/EnergySheet.test.ts` (`activityName`,
  `startTime`, `workoutName`), `water/WaterTodayEditor.test.ts`
  (`cardName`), `gym/SessionEditor.test.ts` (`setsLabel`).
- **D2** — `gym/GymPlanWizard.tsx`: le sei funzioni pure (`withAdaptOf`,
  `withoutRunnerIfNoRuns`, `minutesOf`, `nextMonday`, `weekCaption`,
  `weekHeight`) vanno in un nuovo `gym/planWizardWeeks.ts` con
  `gym/planWizardWeeks.test.ts` (kg/lb, settimana «Lighter», ciclo delle
  ripetizioni, lunedì successivo, corridore tolto senza corse). Il wizard
  le importa; nessun cambio di comportamento. Tocca un file di `gym/`:
  solo col via del Coordinatore, quando nessuno lo tiene.
- `gear/GearEditor.tsx` resta fuori: `boughtOn` ha un errore di data
  (giorno UTC contro mese locale, `GearEditor.tsx:155`) e il salvataggio
  con foto fallita è nel gruppo 1 = **TASK-571**, che lo corregge con il
  suo test. Se la 571 non porta un test di `boughtOn`, lo aggiunge D1 dopo
  di lei in `gear/GearEditor.test.ts` (file nuovo).

## File per parte

### A
```
services/route-engine/tests/conftest.py            (nuovo)
services/route-engine/tests/test_module_boundary.py (nuovo)
```

### B1
```
apps/mobile/src/api/fixtureContract.test.ts        (nuovo)
apps/mobile/src/liveShare/liveShareApi.ts           (solo `export` di isView, isLiveItem)
```

### B2
```
apps/mobile/src/api/runStats.ts
```

### C1
```
apps/mobile/src/api/guards.ts                      (nuovo)
apps/mobile/src/api/guards.test.ts                 (nuovo)
```

### C2
```
apps/mobile/src/api/accounts.ts
apps/mobile/src/api/activities.ts
apps/mobile/src/api/activityCalendar.ts
apps/mobile/src/api/comments.ts
apps/mobile/src/api/drawings.ts
apps/mobile/src/api/favorites.ts
apps/mobile/src/api/flyingSites.ts
apps/mobile/src/api/keptRoutes.ts
apps/mobile/src/api/matches.ts
apps/mobile/src/api/messages.ts
apps/mobile/src/api/notificationList.ts
apps/mobile/src/api/photoPosts.ts
apps/mobile/src/api/planPosts.ts
apps/mobile/src/api/reactions.ts
apps/mobile/src/api/recipePosts.ts
apps/mobile/src/api/routes.ts
apps/mobile/src/api/routinePosts.ts
apps/mobile/src/api/runStats.ts
apps/mobile/src/api/skiResorts.ts
apps/mobile/src/api/skiSeason.ts
apps/mobile/src/api/skiSeasonDays.ts
apps/mobile/src/api/sportOutings.ts
apps/mobile/src/api/strava.ts
apps/mobile/src/api/surfaceWinds.ts
apps/mobile/src/api/together.ts
apps/mobile/src/api/waterSportSpots.ts
apps/mobile/src/api/winds.ts
```
(27 file, in quattro PR: C2a #2144, C2b #2145, C2c #2147, C2d #2152.)

### C3
```
apps/mobile/src/contest/contestApi.ts
apps/mobile/src/game/gameApi.ts
apps/mobile/src/game/personalApi.ts
apps/mobile/src/game/prizesApi.ts
apps/mobile/src/game/teamsApi.ts
apps/mobile/src/liveShare/liveShareApi.ts
apps/mobile/src/places/photon.ts
apps/mobile/src/runTiles/tiles.ts
apps/mobile/src/explore/regionStore.ts
apps/mobile/src/paddle/aheadStore.ts
apps/mobile/src/spots/spotsMapPage.ts
apps/mobile/src/takeoffs/takeoffsMapPage.ts
```

### C4 (cartelle occupate, una PR per proprietario)
```
apps/mobile/src/groups/groupChatApi.ts
apps/mobile/src/groups/groupsApi.ts
apps/mobile/src/groupRuns/groupRunsApi.ts
apps/mobile/src/social/outfit/outfitTags.ts
apps/mobile/src/yoga/classes/classesApi.ts
apps/mobile/src/match/matchStore.ts
apps/mobile/src/match/pitchCornersMapPage.ts
apps/mobile/src/gym/workoutStore.ts
apps/mobile/src/pool/poolStore.ts
```

### D1
```
apps/mobile/src/activities/trackEffort.test.ts     (nuovo)
apps/mobile/src/nutrition/EnergySheet.test.ts      (nuovo)
apps/mobile/src/water/WaterTodayEditor.test.ts     (nuovo)
apps/mobile/src/gym/SessionEditor.test.ts          (nuovo)
```

### D2
```
apps/mobile/src/gym/planWizardWeeks.ts             (nuovo)
apps/mobile/src/gym/planWizardWeeks.test.ts        (nuovo)
apps/mobile/src/gym/GymPlanWizard.tsx
```

## File condivisi con altri task (controllato il 2026-12-05 su `32c2f852`)

- PR aperte (14): nessuna tocca i file di A, B, C, D. Le più vicine:
  #2120 e il branch `feat/TASK-552-b6b2-indoor-match-app` toccano
  `api/indoorMatches.ts` (non è nella lista: non ha copie), #2125 tocca
  `api/pushToken.ts` (idem), #2122 (TASK-572) tocca `gym/gymOutbox.ts`.
- **TASK-576** (logica copiata, parte 0 in parallelo): il modulo
  `api/guards.ts` e le copie di `isRecord`/`isNumber` sono **della 575**
  (gruppo 5 punto 2); la 576 tiene durate, ore, date, distanze, `clamp`,
  kcal e codice morto. Avvisata la sua sessione il 2026-12-05. Se un file
  di C2/C3 entra anche nella 576, chi arriva secondo fa merge di `main`.
  La 576 (fetta C1a, via di fork 4) passa **prima** su `api/photoPosts.ts`,
  `api/messages.ts` (C2) e `groupRuns/groupRunsApi.ts` (C4), solo per
  togliere export morti: la fetta di C2/C4 che li tocca parte dopo che la
  sua PR è in `main` (la 576 lo scrive). Tocca anche
  `liveShare/liveViewDoor.tsx`, che non è nella lista della 575.
- **TASK-571** (gruppo 1): `gear/GearEditor.tsx` (`boughtOn`, salvataggio).
  La 575 non lo tocca.
- **TASK-572**: `gym/`, `pool/` (code d'invio). C4 per `gym/workoutStore.ts`
  e `pool/poolStore.ts` dopo la 572 o nel suo turno.
- **TASK-540** (coerenza UI, file in attesa del via): elenca
  `gym/GymPlanWizard.tsx` per le misure dei titoli. D2 tocca altre righe
  (funzioni pure in testa al file): va prima o dopo, non insieme.
- **TASK-511** (palestra dal vivo): cita `gym/SessionEditor.tsx`; D1 crea
  solo il test, non lo modifica.
- **TASK-489** (`nutrition/*`): D1 crea solo file di test nuovi in
  `nutrition/`, nessun file esistente.
- **TASK-552** (`match/`), **TASK-495** (`groups/`, `groupRuns/`),
  **TASK-531/548** (`yoga/`): solo C4, nel loro turno.
- **TASK-577**: tocca `services/route-engine/pyproject.toml` e crea
  `tests/test_package_data.py`; A crea altri due file nuovi e non tocca
  `pyproject.toml` (il marcatore `network` c'è già).
- Nessun worktree aperto tocca questi file (controllato `git worktree list`
  contro `origin/main`).

## Fuori dallo scope (da segnalare, non da fare qui)

- `Activity`, `SavedRun`, `Favorite`, `RunStats` in `shared-types` (vedi B).
- Gli 8 esempi letti solo dall'API e i 6 solo da `shared-types`: il
  meta-test di B1 li elenca; un test API che li `model_validate` tutti è
  della 577 o di un task a parte, se il Coordinatore lo vuole.
- I 589 guard scritti a mano: C sostituisce solo le copie di `isRecord` e
  `isNumber`, non riscrive i guard.
- `GearEditor.boughtOn` (TASK-571).

## Domande per l'utente

Nessuna: è tutto tecnico, senza effetti visibili.

## ADR

**ADR-0452** per C1 («un array non è un oggetto; i guard comuni stanno in
`api/guards.ts`»), decisa dall'agente su delega dell'utente; voce intera in
`docs/DECISIONS.md` su questo ramo docs.

## Criteri di accettazione

- [x] A: un test del motore che apre una connessione TCP senza
      `@pytest.mark.network` fallisce con un messaggio chiaro; i test
      esistenti restano verdi in CI; un `import shaperoute_api` messo in
      `route_engine/` fa fallire `test_module_boundary.py`.
- [x] B1: le 21 risposte della tabella passano il guard dell'app in
      `fixtureContract.test.ts` (o la correzione decisa è nel diff); il meta-test fallisce
      se si aggiunge un esempio che nessun test legge e che non è nella
      lista «controllato dall'API».
- [x] B2: `api/runStats.ts` non ridichiara più i tre tipi del volo; `tsc`
      verde.
- [x] C1: `guards.test.ts` copre array, `null`, `NaN`, `Infinity`,
      negativi, nullable.
- [x] C2–C4: `grep -rn "function isRecord\|const isRecord\|function isNumber\|const isNumber" apps/mobile/src`
      non trova più nulla fuori da `api/guards.ts` (C4 nel turno di chi
      tiene le cartelle); test toccati verdi.
- [x] D1: i quattro test nuovi verdi, nessun file esistente cambiato.
- [x] D2: il wizard importa le sei funzioni da `planWizardWeeks.ts`;
      test verdi; nessun cambio visibile.
- [x] Per ogni PR il diff tocca solo i file della sua parte.

## Registro

- 2026-12-05 — parte 0 scritta su `origin/main` `32c2f852` (conteggi
  rifatti: 328 esempi, 75 mai importati da un test dell'app, 21 risposte vere;
  33 `isRecord`, 19 `isNumber`).
- 2026-12-05 — fork 4: la parte C resta alla 575 (la 576 avvisata da lui);
  ADR-0452; via ad A, C1, B1, D1, poi B2; C2/C3 fermi fino al «taglio
  fatto» (1.2.2), poi a fette; C4 e D2 col suo via file per file. A la
  unisce lui se il diff è solo i due file nuovi e same-routes è verde.
- 2026-12-05 — PR aperte: A #2127 (382d502d), C1 #2128 (076dc907), B1
  #2132 (f98ec9ba), D1 #2135 (bdabc13c, quattro test: `useListKcal` ha già
  il suo test, lasciato com'è), B2 #2139 (a4c2915b). C2, C3, C4, D2
  aspettano il via del Coordinatore.
- 2026-12-05 — la 576 conferma: guard della 575; lei passa prima su
  `api/photoPosts.ts`, `api/messages.ts`, `groupRuns/groupRunsApi.ts`.
- 2026-12-05 — in `main`: A #2127 50b5caed, C1 #2128 455870a0, D1 #2135
  1e888b52, B2 #2139 e083bb39, B1 #2132 962975e2 (prima rossa: la #2120
  della 552 aveva fatto leggere `indoor-match` a un test dell'app; tolto
  dalla lista dei «non risposte» dopo un merge di `main`).
- 2026-12-05 — «taglio fatto» del Coordinatore (1.2.2 da ab213d42): C2 in
  quattro fette, C2a #2144 (in `main` df5bbccf), C2b #2145, C2c #2147 (in
  `main` d0210989), C2d #2152 (`matches`, `surfaceWinds`,
  `waterSportSpots`); C3a #2148 (in `main` d45bd87c), C3b #2149; C4-groups
  #2153, C4-social-yoga #2154; D2 #2157 (8 funzioni pure del wizard in
  `gym/planWizardWeeks.ts`, 21 test). `api/reads.ts` (552) non ha copie:
  nessuna parte lo tocca.
- Restano: C4-match (`match/matchStore.ts`, `match/pitchCornersMapPage.ts`)
  dopo #2142 della 552; C4-gym-pool (`gym/workoutStore.ts`,
  `pool/poolStore.ts`) dopo #2129 della 572. Fuori dal task, da proporre se
  serve: gli `isObject` privati di `api/surfaceWinds.ts`,
  `api/waterSportSpots.ts`, `api/winds.ts` (stessa regola di `isRecord`).
- 2026-12-05 — in `main` anche C2b #2145 0affb830, C2d #2152 48cf419b, C3b
  #2149 1e413f39, C4-groups #2153 088898e3, C4-social-yoga #2154 8c83765d,
  D2 #2157 1e93bcc8.
- 2026-12-07 — C4-match #2179 in `main` f731f9bc (sessione della 552);
  C4-gym-pool #2181 in `main` e087b806: `isNumber` locale di
  `gym/workoutStore.ts` e `pool/poolStore.ts` → `isFiniteNumber`; i
  controlli d'oggetto locali restano (accettano gli array, `isRecord` no).
  Il grep di C2–C4 su e087b806 trova solo guard composti
  (`isNumberOrNull`, `isNumbers`, …) e l'`isRecord` di `api/gymHistory.ts`,
  che è il guard di `GymHistoryRecord`, non una copia.

## Esito

Done il 2026-12-07: tutte le parti (A, B1, B2, C1, C2a–d, C3a–b, C4 ×4, D1,
D2) sono in `main`. «Oggetto» e «numero» si decidono in `api/guards.ts`
(ADR-0452), ogni risposta d'esempio letta dall'app passa per il suo guard
in un test, i test del motore non vanno in rete. Nessun cambio visibile.
Restano OTA 39 e prova sul telefono (Coordinatore); fuori dal task gli
`isObject` privati di `api/surfaceWinds.ts`, `api/waterSportSpots.ts`,
`api/winds.ts`.
