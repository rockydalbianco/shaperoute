# TASK-672 — Gli allenamenti senza percorso da «From Apple Health»

**Stato**: parte 0 chiusa (2026-12-22); parte A in bozza #2457 (primi pezzi, spenta); parte S = PR #2468 (2026-12-23), poi passo sul server col sì dell'utente
**ADR**: ADR-0489 (riservato dal Coordinatore; si scrive con la parte A, quando la via dell'indoor sul server è decisa)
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
4. **Chi lo vede alla partenza** (2026-12-22, «Sì»): come ogni importata
   (parte dall'ultimo post, o «Everyone», e si cambia prima di «Save»);
   «Show heart rate» parte acceso; conta per Feed, «My activities» e
   calendario con «Imported», non per gioco, concorsi, livelli, classifica
   e badge.
5. **Non due volte** (2026-12-22, «va bene»): la chiave dell'attività
   nasce dall'UUID dell'allenamento in Salute (lo stesso allenamento è
   sempre la stessa attività); la riga già aggiunta dice «Already added» e
   non si tocca; un allenamento scritto da MuW resta saltato; nessun
   confronto con le attività registrate o scritte a mano alla stessa ora.
6. **Privacy e testi** (2026-12-22, «sì vanno bene», cinque lingue lette
   in chat). La frase di oggi su «From Apple Health» (`about/content/*.ts`
   e il sito) dice solo percorsi, orari e un codice da ora e luogo: per un
   allenamento senza percorso **non regge**, quindi le si aggiunge subito
   dopo la frase qui sotto, in app e sul sito, con l'accensione (parte B).
   Il testo del permesso (`NSHealthShareUsageDescription`) regge e non si
   tocca. La riga grigia degli sport che MuW non ha resta «No route in
   Apple Health»; il resto del modulo riusa testi già approvati.

   **Testo 1 — frase di privacy da aggiungere**

   - EN — "A workout with no route can be added too. When you pick it, a
     code made from the number Apple Health gives it reaches our server, to
     tell whether it is already among your activities; when you save it,
     its sport, its times, its distance and active calories if it has them,
     and the average and maximum of the heart rate your watch recorded
     during it. The heart rate shows in its post unless you turn off «Show
     heart rate»."
   - IT — "Puoi aggiungere anche un allenamento senza percorso. Quando lo
     tocchi, arriva al nostro server un codice ricavato dal numero che
     Apple Salute gli dà, per sapere se è già tra le tue attività; quando
     lo salvi, lo sport, gli orari, la distanza e le calorie attive se ci
     sono, e la media e il massimo del battito che il tuo orologio ha
     registrato in quel tempo. Il battito si vede nel suo post, a meno che
     tu spenga «Mostra il battito»."
   - DE — "Auch ein Training ohne Route kannst du hinzufügen. Wenn du es
     antippst, kommt ein Code aus der Nummer, die Apple Health ihm gibt,
     auf unseren Server, um zu prüfen, ob es schon unter deinen Aktivitäten
     ist; wenn du es speicherst, seine Sportart, seine Uhrzeiten, seine
     Distanz und seine aktiven Kalorien, falls vorhanden, sowie
     Durchschnitt und Maximum der Herzfrequenz, die deine Uhr in dieser
     Zeit aufgezeichnet hat. Die Herzfrequenz erscheint in seinem Beitrag,
     außer du schaltest «Herzfrequenz zeigen» aus."
   - FR — "Tu peux aussi ajouter un entraînement sans parcours. Quand tu le
     touches, un code tiré du numéro qu'Apple Santé lui donne arrive sur
     notre serveur, pour savoir s'il est déjà parmi tes activités ; quand
     tu l'enregistres, son sport, ses heures, sa distance et ses calories
     actives s'il en a, ainsi que la moyenne et le maximum de la fréquence
     cardiaque que ta montre a enregistrée pendant ce temps. La fréquence
     cardiaque apparaît dans sa publication, sauf si tu désactives
     «Afficher la fréquence cardiaque»."
   - ES — "También puedes añadir un entrenamiento sin ruta. Cuando lo
     tocas, llega a nuestro servidor un código creado a partir del número
     que Apple Salud le da, para saber si ya está entre tus actividades;
     cuando lo guardas, su deporte, sus horas, su distancia y sus calorías
     activas si las tiene, y la media y el máximo de la frecuencia cardiaca
     que tu reloj registró en ese tiempo. La frecuencia cardiaca se ve en
     su publicación, salvo que desactives «Mostrar la frecuencia
     cardiaca»."

   **Testo 2 — la riga già aggiunta**

   | EN | IT | DE | FR | ES |
   |---|---|---|---|---|
   | Already added | Già aggiunto | Schon hinzugefügt | Déjà ajouté | Ya añadido |

7. **La vasca della piscina** (2026-12-23, «sì va bene così»): se Apple
   Salute ha la lunghezza della vasca si usa quella e non si chiede niente;
   se manca, il modulo chiede «Pool length» (25 m, 50 m o «Other»), come
   all'inizio di un nuoto in MuW; le vasche si calcolano dai metri
   dell'allenamento; un nuoto senza metri in Salute resta in grigio.

### 3. Scelte tecniche (dell'agente su delega, da scrivere in ADR-0489)

- **Chiave**: l'UUID di Salute senza trattini, minuscolo (32 caratteri,
  dentro `^[a-z0-9]{8,40}$`): scelta 5. Il codice «già aggiunta?» nasce
  dallo stesso UUID.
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

In più, col battito (scelta 3): `healthTrackless.ts` usa `health/heartSamples.ts`
così com'è, senza modificarlo. Per «Already added» serve sapere se la
chiave è già tra le attività: se il controllo di TASK-598 N1 non basta, è
un pezzo della parte S. I file di S e A2 a parte, con la loro lista.

## Stato delle parti (2026-12-23)

- **A** — bozza #2457: `health/tracklessWorkouts.ts` (interruttore, sport,
  chiave), `imports/TracklessFacts.tsx` (riquadro), `health/workoutRoutes.ts`
  (tipo Apple e calorie, solo a interruttore acceso), con le prove. Mancano
  `imports/healthTrackless.ts` e `imports/TracklessImportForm.tsx` (dopo il
  passo sul server di S; il modulo chiede la vasca quando Salute non l'ha,
  scelta 7) e gli agganci a turno.
- **S** — PR #2468: i tre salvataggi senza traccia accettano `source:
  "file"` (ADR-0489); nessuna migrazione. Condizioni del Coordinatore
  (2026-12-23): fuori da livelli, classifiche, badge, concorso e gioco
  (provato); vasca mai inventata; palestra senza serie solo con `file`;
  battito solo media e massimo; stessa chiave una sola attività; revisione
  indipendente prima di armare. Da provare sul telefono con la 1.2.2: un
  post di palestra importato senza serie e uno di yoga con routine
  `appleHealth` in Feed, profilo e calendario.
- **S2** — bozza #2479: `PUT`/`GET /me/indoor-runs/{key}` in
  `indoor_runs.py` (sempre `source: file`), migrazione `0135_indoor_runs.sql`
  (la regola `runs_track_check` allargata a corsa, camminata, bici), tipo
  nuovo `indoor_run` in `reads.py` (le app già installate non la ricevono),
  la regola dei post in `drawings.py`, la guardia in
  `personal_bests_backfill.py`. Durata da 1 secondo a un giorno. Bozza fino a «#2421 in main», poi revisione
  indipendente e lo stesso passo 55.
- **A2** — da fare nell'app dopo il passo: dire `indoor_run` in
  `api/reads.ts`; riquadro senza linea in righe e post (come le partite
  indoor); il dettaglio che si apre senza traccia; zero metri mai scritti,
  niente passo sotto i 100 m. Righe grigie col motivo per yoga e stretching
  oltre le 4 ore e per gli inizi prima del 2020; `heart_shown` sempre
  mandato secondo la scelta; gli allenamenti scritti da MuW saltati.
  **Pause** (revisione di #2479): `paused_s` = tempo tra inizio e fine
  meno la durata che dice Salute, in secondi interi; `distance_m`
  arrotondata all'intero. **«Show heart rate» dopo un salvataggio
  riuscito e una pubblicazione fallita**: per l'indoor basta rimandare il
  modulo (il server spegne); per palestra, stretching, piscina e partite
  l'app confronta `heart_shown` della risposta con la scelta e, se è
  diverso, cancella e risalva.
  **Percorso che arriva dopo** (revisione di #2479): oggi
  `PUT /me/activities/{key}` sulla chiave di una corsa al chiuso risponde
  `200` e butta la traccia (`activities.py`, non toccato in S2). Se Salute
  riceve il percorso più tardi, lo stesso allenamento ha la stessa chiave:
  l'app non deve farlo entrare due volte né credere di averlo salvato col
  percorso. Da decidere in A2: la riga resta «Already added», oppure il
  server impara a mettere la traccia su quella corsa (parte sua, col
  Coordinatore).
- **B** — come al §4.

## Fuori scope

- Android (Health Connect): TASK-598 parte D.
- La scheda «New from your watch» del Feed: resta agli allenamenti con
  percorso.
- Gli sport che MuW non ha (ballo, pilates…) e le partite (tennis, padel…).
- Gli esercizi della palestra letti da Salute (Salute non li ha).
- Strava come fonte.
