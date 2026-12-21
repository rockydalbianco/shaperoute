# TASK-672 — Gli allenamenti senza percorso da «From Apple Health»

**Stato**: parte 0 in corso (domande di prodotto all'utente, una per volta)
**ADR**: ADR-0489 (riservato dal Coordinatore; si scrive a scelte chiuse)
**Branch**: `docs/TASK-672-part-0` (solo documenti, nessuna PR: la raccoglie
il lotto documenti del giorno)

## Obiettivo

Dall'elenco «From Apple Health» si aggiungono anche gli allenamenti che in
Apple Salute non hanno un percorso GPS (palestra, yoga, corsa indoor,
piscina): oggi restano in grigio con «No route in Apple Health» e non si
possono toccare.

## Da dove viene

Il 2026-12-22 l'utente ha provato ad aggiungere un'attività dell'Apple
Watch: riga grigia, il tocco non faceva nulla. Non è un guasto: è la scelta
del 2026-11-23 (TASK-598 parte A, ADR-0464, «scelta 2 di 312 D»), che
TASK-598 lasciava come «un'idea per dopo» (Fuori scope). Alla proposta
«farli aggiungere senza mappa» l'utente ha risposto «Sì, prepara». Numero e
ADR dal Coordinatore (fork 7, 2026-12-22).

## Parte 0 — lo studio (2026-12-22)

### 1. Cosa c'è già

| Cosa | Dove | Nota |
| --- | --- | --- |
| L'elenco «From Apple Health» | `apps/mobile/src/imports/HealthWorkoutList.tsx` | una riga senza percorso è `disabled`, con `styles.grey` |
| Il lettore degli allenamenti | `apps/mobile/src/health/workoutRoutes.ts` (`appleHealthRoutes`), su `energyReader.ts` (`workoutFrom`) | di ogni allenamento ha già: UUID, `workoutActivityType`, inizio, fine, kcal attive, metri, nome e bundle dell'app che l'ha scritto. `SPORTS` mappa solo gli sport con traccia |
| Il battito di un intervallo da Salute | `apps/mobile/src/health/heartSamples.ts` | già usato a fine palestra, piscina e partita al chiuso |
| Palestra senza traccia | `PUT /me/gym-sessions/{key}`, `source` `muw` o `manual` (TASK-484, ADR-0395); chiave `gymKey` (inizio + 8 caratteri a caso) | «a mano» chiede gli esercizi |
| Yoga e stretching senza traccia | `PUT /me/stretch-sessions/{key}` (TASK-531 B, ADR-0426) | |
| Nuoto in piscina | `apps/mobile/src/pool/` (`poolOutbox.ts`, `PoolSwimRequest`; TASK-400) | |
| Corsa, camminata, bici senza linea | **non c'è**: `PUT /me/activities/{key}` vuole la traccia, la chiave nasce dal primo punto (`activityKey`) | serve il server |
| Il codice «già aggiunta?» | TASK-598 N1: un codice da ora e luogo di partenza, chiesto al tocco | senza luogo va rifatto |

Il testo del permesso (`NSHealthShareUsageDescription`, `app.json` e
`locales/*.json`) nomina già «your heart rate during each activity… and
your workouts from other apps with their routes»: leggere allenamento,
kcal e battito non chiede una build nuova.

### 2. Le scelte di prodotto dell'utente

1. **Quali sport** (2026-12-22, «Anche indoor subito»): si possono toccare
   gli allenamenti Apple di
   - forza tradizionale, forza funzionale, core, HIIT → **Gym**;
   - yoga → **Yoga**;
   - flessibilità, defaticamento → **Stretching**;
   - nuoto senza percorso → **nuoto in piscina**;
   - corsa, camminata e bici **indoor** (senza percorso) → Run, Walk, Ride,
     già nella prima versione, col passo sul server che serve.
   Tutto il resto (ballo, tennis, pilates…) resta in grigio come oggi.
2. **Il modulo** (2026-12-22, «sì»): lo stesso di «Add past activity»,
   senza mappa. Al posto del disegno un riquadro con segno e nome dello
   sport con l'app che l'ha scritto («Gym · Apple Watch»), giorno e ora
   d'inizio, durata, distanza solo se Salute ce l'ha, calorie solo se ci
   sono. Sotto, come oggi: titolo, descrizione, foto, chi lo vede,
   «Imported», «Save». Giorno, ora e durata non si modificano; lo sport sì.
   Il post della palestra esce senza esercizi: durata e calorie.
3. **I dati** (2026-12-22, «con il battito»): sport, inizio, fine, durata,
   distanza se c'è, calorie attive scritte dall'orologio (senza, la stima di
   MuW dalla durata), nome dell'app o dell'orologio, e **il battito medio e
   massimo** dell'allenamento, con «Show heart rate». Al server va solo
   l'allenamento scelto e salvato.
4. **Chi lo vede alla partenza** — *domanda aperta*. Proposta: come ogni
   importata (parte dall'ultimo post, o «Everyone»); «Show heart rate»
   acceso; conta per Feed, «My activities» e calendario con «Imported», non
   per gioco, concorsi, livelli, classifica e badge.
5. **Non due volte** — *domanda aperta*. Proposta: la chiave dell'attività
   nasce dall'UUID dell'allenamento in Salute (lo stesso allenamento è
   sempre la stessa attività); la riga già aggiunta dice «Already added»; un
   allenamento scritto da MuW resta saltato; nessun confronto con le
   attività registrate a mano alla stessa ora.
6. **Privacy e testi** — *domanda aperta*. La frase di oggi («…reads… the
   workouts other apps saved there, with their routes… when you pick it, a
   code made from its start time and place… when you save it, its route and
   times…», `about/content/en.ts`, e il sito) **non regge** per un
   allenamento senza percorso: non dice sport, distanza, calorie e battito,
   e il codice non ha un luogo. Il testo del permesso regge. Testi nuovi
   (frase di privacy, riga dell'elenco, riquadro) da approvare in chiaro
   nelle cinque lingue.

### 3. Scelte tecniche (dell'agente su delega, da scrivere in ADR-0489)

- **Chiave**: l'UUID di Salute senza trattini, minuscolo (32 caratteri,
  dentro `^[a-z0-9]{8,40}$`). Da confermare con la domanda 5.
- **Palestra**: da verificare nella parte A se `source: manual` senza serie
  passa; se no, un `source` nuovo (`health`) è un pezzo della parte server.
- **Indoor**: come si salva una corsa senza linea è la scelta tecnica della
  parte server (un'attività senza traccia per sport che ne hanno una: tocca
  `activities.py`, i tipi condivisi e chi disegna il post).
- **File nuovi dove si può**: il Coordinatore ha deciso l'ordine sui due
  file occupati (sotto), quindi mappa degli sport, lettura, chiave e
  riquadro nascono in file nuovi; gli agganci in un commit finale.

### 4. Le parti (proposta)

- **A — app, spenta** dietro un interruttore (`HEALTH_TRACKLESS_ON`):
  Gym, Yoga, Stretching, piscina. Solo app se la palestra passa col server
  di oggi.
- **S — server per l'indoor** (e, se serve, il `source` della palestra):
  PR sua, passo sul server col sì dell'utente.
- **A2 — app, indoor**, spenta, dopo S.
- **B — accensione**: frase di privacy in app e sul sito, foto al
  simulatore, sì dell'utente, interruttore, OTA.

### 5. File toccati previsti — parte A (da approvare dal Coordinatore)

```
apps/mobile/src/health/tracklessWorkouts.ts        (nuovo: interruttore, mappa workoutActivityType → sport, chiave dall'UUID)
apps/mobile/src/health/tracklessWorkouts.test.ts   (nuovo)
apps/mobile/src/imports/healthTrackless.ts         (nuovo: dall'allenamento alla richiesta di gym / stretch / pool, col battito)
apps/mobile/src/imports/healthTrackless.test.ts    (nuovo)
apps/mobile/src/imports/TracklessImportForm.tsx    (nuovo: il modulo senza mappa)
apps/mobile/src/imports/TracklessImportForm.test.tsx (nuovo)
apps/mobile/src/imports/TracklessFacts.tsx         (nuovo: il riquadro al posto del disegno)
apps/mobile/src/imports/TracklessFacts.test.tsx    (nuovo)
apps/mobile/src/health/workoutRoutes.ts            (RouteWorkout porta activityType e kcal)
apps/mobile/src/health/workoutRoutes.test.ts
— commit finale, a turno —
apps/mobile/src/imports/HealthWorkoutList.tsx      (dopo #2341 in main: la riga senza percorso si tocca)
apps/mobile/src/imports/HealthWorkoutList.test.tsx
apps/mobile/src/imports/AddPastActivity.tsx        (terzo, dopo #2426 e #2422: apre il modulo senza mappa)
apps/mobile/src/imports/AddPastActivity.test.tsx
apps/mobile/src/feed/AddToFeed.tsx                 (se la voce del «+» passa di lì)
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts    (al turno i18n)
```

La lista si chiude dopo le domande 4–6; i file di S e A2 a parte.

## Fuori scope

- Android (Health Connect): TASK-598 parte D.
- La scheda «New from your watch» del Feed: resta agli allenamenti con
  percorso.
- Gli sport che MuW non ha (ballo, pilates…) e le partite (tennis, padel…).
- Gli esercizi della palestra letti da Salute (Salute non li ha).
- Strava come fonte.
