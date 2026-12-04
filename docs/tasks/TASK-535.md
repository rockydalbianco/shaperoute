# TASK-535 — Allenamento leggero: stretching e palestra

**Stato**: In corso · parte 0 (documenti e scelte dell'utente) ·
**Coordinatore**: fork 4 · 2026-12-04
**Branch**: `docs/TASK-535-part-0` (parte 0); il codice in un ramo per parte

Gruppo B della scansione del 2026-12-03 (`out/prova-app-2026-12-03/PROPOSTE.md`
della copia principale, sezione «B. Allenamento» e U9, U10): O6, O7, O8, O9,
U9, U10. Solo app (OTA): niente server, niente migrazione, niente ADR (le
scelte stanno qui; nessun contratto cambia). Misure fatte leggendo il codice
di `origin/main` 49129701, senza build né test: i costi sono stime dal
codice, non misure sul telefono.

`m/` = `apps/mobile/src/`.

## Obiettivo

Lo stretching e la palestra fanno a ogni secondo solo il lavoro che serve
(il numero che cambia, non tutta la pagina); «Riduci movimento» vale dal
primo tocco; la durata dello stretching non conta il tempo passato fuori
dall'app e i suoni si sentono anche col telefono in silenzioso; l'anteprima
di un esercizio non parte da sola; un utente nuovo non vede un Coach vuoto
né «Questo mese» ripetuto due volte.

## I punti, misurati su `main` 49129701

### O6 — Stretching: figure ricostruite a ogni secondo

- `m/stretch/StretchScreen.tsx:283-299`: il conto alla rovescia fa
  `setStep` ogni secondo nello stato della schermata intera (510 righe):
  si ridisegnano figura, anello, testi e pulsanti.
- `m/stretch/Figure.tsx:234-345`: `Figure` non è `memo`; a ogni disegno
  rifà `keyframes(...)` e 4–5 `interpolate`/`Animated.add` per il bacino,
  più quelli di ogni segmento (`:157-231`, ~33 nodi `Animated` nuovi),
  che il driver nativo stacca e riattacca mentre gira il respiro.
  `FigureFront.tsx:231` ha lo stesso schema.
- `m/stretch/ExercisePage.tsx:76-94`: stesso orologio (`setClock` ogni
  secondo) sulla pagina intera, con `PoseFigure` dentro `DotRing`.
- La home (`StretchHome.tsx`, `CategoryTile.tsx:117-140`): ogni tessera
  monta una `PoseFigure` (`breathing` spento: la figura entra dalla
  posizione in piedi una volta sola); le tessere sono decine, in
  `ScrollView` non virtualizzate. Il costo è nelle viste native e
  nell'entrata di tutte insieme, non in un loop continuo.

**Proposta**: `memo` su `Figure`, `FigureFront`, `PoseFigure` e
`CategoryTile`; interpolazioni in `useMemo` legate a `move` e `height`;
il numero che scende in un componente figlio (la figura non riceve più
i secondi); le tessere della home con la posa già ferma, senza entrata.
Un test conta i disegni della figura in 10 secondi di tenuta (0 dopo il
primo, salvo cambio di posa o di lato).

### O7 — Palestra: allenamento ridisegnato ogni secondo, ricerca pesante

- `m/gym/useWorkout.ts:103-131`: `nowMs` cambia ogni secondo e
  `GymWorkoutHost.tsx:50,84` lo passa a `WorkoutScreen` (550 righe), che
  ridisegna tutto: serie, pulsanti, storico.
- `WorkoutScreen.tsx:221-225`: il grafico dello storico
  (`ExerciseHistoryPage.tsx:176`, `pointsIn(..., nowMs)`) riceve l'ora che
  scorre: si ricalcola ogni secondo per nulla (in
  `TrainingWorkoutsPage.tsx` invece l'ora è fissa).
- `WorkoutScreen.tsx:188-192`: anche la ricerca esercizi
  (`ExercisePicker`) è figlia della schermata che batte il secondo: con la
  ricerca aperta si ridisegna ogni secondo, non solo a ogni lettera.
- `m/gym/ExercisePicker.tsx:176-235`: i risultati (fino a 95 esercizi del
  catalogo) sono una `ScrollView` con, per riga, una `ExerciseFigure` in
  loop e una `MuscleMap`, nessuna riga `memo`.

**Proposta**: l'ora in un `useNow()` usato solo da orologio, recupero e
«Still training?» (componenti piccoli); `useWorkout` aggiorna lo store solo
quando un recupero finisce o l'allenamento si chiude; ora fissa (all'apertura)
per lo storico; risultati in `FlatList` con righe `memo` e `ExerciseFigure
still` (la prop c'è già, `ExerciseFigure.tsx:110`). `RestPanel.tsx` resta
com'è (è nella lista di TASK-541, O25): riceve l'ora da un piccolo
contenitore.

### O8 — «Riduci movimento» in ritardo, ogni pulsante rifatto

- `m/ui/useReduceMotion.ts`: ogni istanza parte da `false` e chiede al
  sistema per conto suo (39 usi fuori dai test).
- `m/ui/Tap.tsx:51-62` e `:91`: con «Riduci movimento» restituisce un
  `Pressable`, senza un `AnimatedPressable`: quando la risposta arriva, i
  `Tap` montati (439 nel codice) vengono smontati e rifatti, e il primo
  movimento è già partito, proprio per chi ha chiesto di non vederlo.
- `m/ui/useGlassMode.ts:30-51`: 3 domande e 3 listener per istanza
  (42 file la usano).

**Proposta**: un solo valore condiviso (`useSyncExternalStore`), chiesto
una volta all'avvio con un listener per impostazione; `Tap` sempre dello
stesso tipo (con «Riduci movimento» non anima scala e opacità, ma la vista
è la stessa). Nessun cambio di API per chi li usa.

### O9 — Stretching: il tempo dietro conta, suoni forse muti

- `m/stretch/StretchScreen.tsx`: nessun `AppState`. Una telefonata o un
  passaggio a un'altra app a metà resta dentro la durata salvata
  (`register`, `:203-222`, `endedAt - startedAt` meno le sole pause a mano).
  Su iOS, dietro, il timer di JS si ferma: il conto alla rovescia resta
  dov'era, ma la durata registrata cresce.
- `m/stretch/chime.ts`: nessuna modalità audio; solo la corsa la imposta
  (`m/voice/runAudio.ts:21-33`). Col tasto silenzioso, il caso normale in
  palestra, tick e campanella probabilmente non si sentono (da verificare
  sul telefono). La stessa campanella suona alla fine del recupero in
  palestra (`m/gym/restAlert.ts:8`): la scelta vale anche lì.

**Proposta**: quando l'app va dietro lo stretching si mette in pausa e la
pausa entra nelle `pauses` salvate; per i suoni, scelta 1 qui sotto.

### U9 — Stretching: l'anteprima parte da sola

- `m/stretch/ExercisePage.tsx:79`: `playing` parte `true`; anello e
  secondi corrono appena si apre l'esercizio, prima di «Try it · 1 min».
- `m/stretch/CategoryPage.tsx:157-160`: «Export video» (`video.pill`) sta
  in alto accanto alla ✕, più in vista di «Start» (`:289-298`, in fondo).
- La figura del collo vista di lato (un'asta con la testa) si capisce
  poco: fuori da questo task (pose e disegni sono di TASK-520).

**Proposta**: scelta 3 qui sotto.

### U10 — Palestra di un utente nuovo

- `m/trainingmode/TrainingCoachRow.tsx:31-39`: con l'account e zero
  allenamenti `coachLine` dà comunque «Based on your last 4 weeks»; lo
  stato del Coach sa già che è vuoto (`useCoach.ts:28`, `empty: true`
  quando nelle ultime 4 settimane non c'è niente).
- `m/trainingmode/TrainingWorkoutsPage.tsx:216-236`: sotto il titolo
  «This month» la riga dice `monthLine` = «This month: 0 times»
  (`gym/GymDrawGuide.tsx:80-84`, scritta per un'altra schermata).

**Proposta**: scelte 4 e 5 qui sotto.

## Scelte dell'utente (parte 0)

Da fare una alla volta, ognuna con la proposta pronta.

1. **Suoni dello stretching (O9)** — da chiedere.
2. **Stretching quando l'app va dietro (O9)** — da chiedere.
3. **Anteprima dell'esercizio e «Esporta video» (U9)** — da chiedere.
4. **Coach senza allenamenti (U10)** — da chiedere.
5. **Testi nuovi nelle 5 lingue** — da chiedere.

## Parti proposte

Ogni parte una PR. Lista dei file a fork 4 prima del codice; il codice
parte dopo TASK-466 EB (le routine di stretching nell'app) e col via di
fork 4.

- **A — Stretching più leggero (O6)**: memo e interpolazioni, numero in un
  figlio, tessere ferme.
- **B — Anteprima ferma, «Esporta video» in fondo (U9)**, dopo A
  (`ExercisePage.tsx` in comune).
- **C — Stretching: tempo dietro e suoni (O9)**, dopo A
  (`StretchScreen.tsx` in comune).
- **D — Palestra più leggera (O7)**.
- **E — Palestra di un utente nuovo (U10)**, con i testi approvati.
- **F — «Riduci movimento» e vetro condivisi (O8)**: indipendente, può
  andare per prima.

Ordine proposto: F → A → B → C → D → E (D ed E anche in parallelo ad A–C:
file diversi).

## File toccati

Ogni file col suo test accanto quando c'è. Controllato il 2026-12-04 su
`main` 49129701 e sulle PR aperte (#1941 di 540 B4, #1942 di 531 C2):
nessuna tocca questi file, salvo `StretchHome.tsx` (531 C2), che qui
**non** si tocca.

- **A**: `m/stretch/Figure.tsx`, `m/stretch/FigureFront.tsx`,
  `m/stretch/CategoryTile.tsx`, `m/stretch/StretchScreen.tsx`,
  `m/stretch/ExercisePage.tsx`; test `Figure.test.tsx`,
  `FigureMove.test.tsx`, `FigureFront.test.tsx`, `StretchScreen.test.tsx`,
  `ExercisePage.test.tsx`; nuovo `m/stretch/FigureRenders.test.tsx`.
- **B**: `m/stretch/ExercisePage.tsx`, `m/stretch/CategoryPage.tsx`,
  `m/stretch/RoutineVideoButton.tsx`; test `ExercisePage.test.tsx`,
  `CategoryPage.test.tsx`, `CategoryPageVideo.test.tsx`,
  `RoutineVideoButton.test.tsx`.
- **C**: `m/stretch/StretchScreen.tsx`, `m/stretch/chime.ts`,
  `m/voice/runAudio.ts` (la modalità audio dello stretching accanto a
  quelle della corsa, stesso `ask`); nuovi `m/stretch/chime.test.ts`,
  `m/stretch/StretchScreenBackground.test.tsx`.
- **D**: `m/gym/useWorkout.ts`, `m/gym/GymWorkoutHost.tsx`,
  `m/gym/WorkoutScreen.tsx`, `m/gym/ExerciseHistoryPage.tsx`,
  `m/gym/ExercisePicker.tsx`; test `WorkoutLive.test.tsx`,
  `WorkoutHistory.test.tsx`, `GymWorkoutHost.test.tsx`,
  `ExerciseHistoryPage.test.tsx`; nuovi `m/gym/useNow.ts`,
  `m/gym/useNow.test.ts`, `m/gym/ExercisePickerRenders.test.tsx`.
- **E**: `m/trainingmode/TrainingCoachRow.tsx`,
  `m/trainingmode/TrainingWorkoutsPage.tsx`, `m/i18n/{it,fr,de,es}.ts`;
  test `TrainingCoachRow` e `TrainingWorkoutsPage` (quelli che ci sono).
- **F**: `m/ui/useReduceMotion.ts`, `m/ui/Tap.tsx`, `m/ui/useGlassMode.ts`;
  test `useReduceMotion.test.tsx`, `Tap.test.tsx`, `TapStill.test.tsx`,
  `TapRef.test.tsx`, `useGlassMode.test.ts`; nuovo `m/ui/systemPrefs.ts`
  e `m/ui/systemPrefs.test.ts`.

**Da ricontrollare prima di ogni parte** (`gh pr list`, «In lavorazione»):
TASK-540 E1 ha `StretchScreen.tsx` (scorre col testo grande) e gli i18n;
TASK-466 EB avrà file in `m/stretch/`; TASK-541 (O25) ha `RestPanel.tsx` e i
radio di `gym/`; TASK-539 (U2) ha il testo di `GymDrawGuide.tsx:51` e gli
i18n.

## Criteri di accettazione

- [ ] Parte 0: scelte 1–5 dell'utente scritte qui con le sue parole.
- [ ] A: durante una tenuta la figura non si ridisegna a ogni secondo
      (test che conta i disegni); respiro, cambio di lato, pausa e
      «Riduci movimento» come prima (test di `src/stretch` verdi).
- [ ] B: come scelto al punto 3; test aggiornati.
- [ ] C: uscire dall'app a metà mette in pausa e la pausa è nelle `pauses`
      salvate (test con `AppState` finto); la modalità audio scelta al
      punto 1 si imposta all'apertura dello stretching e torna com'era
      alla chiusura; la corsa resta con le sue modalità.
- [ ] D: con l'allenamento in corso `WorkoutScreen` non si ridisegna a
      ogni secondo (solo orologio e recupero); la ricerca esercizi non si
      ridisegna col secondo; storico con l'ora fissa; test di `src/gym`
      toccati verdi.
- [ ] E: come scelto ai punti 4 e 5; testi nelle 5 lingue.
- [ ] F: un `Tap` non viene smontato quando arriva la risposta di
      «Riduci movimento»; una sola domanda al sistema per impostazione
      (test); API di `Tap`, `useReduceMotion`, `useGlassMode` invariata.
- [ ] `tsc` pulito, test toccati verdi in locale, suite completa in CI.
- [ ] Prova sul telefono dopo l'OTA: stretching in silenzioso con la
      musica, telefonata a metà, ricerca esercizi fluida.

## Stato

- 2026-12-04 — parte 0 aperta (numero da fork 4). Misura sul codice di
  `main` 49129701 fatta, parti e file proposti. Scelte 1–5 da fare
  all'utente.
