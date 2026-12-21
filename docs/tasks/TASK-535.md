# TASK-535 — Allenamento leggero: stretching e palestra

**Stato**: Done · 2026-12-05 · parti F, A, D, B, C, E in `main` (#1962,
#1974, #1972, #1979, #2003, #2006); restano l'OTA e la prova sul telefono ·
**Coordinatore**: fork 4 · 2026-12-04
**Branch**: `docs/TASK-535-part-0` (parte 0), `docs/TASK-535-closing`
(chiusura); il codice in un ramo per parte

**Esito**: stretching e palestra più leggeri (figura e allenamento non si
ridisegnano a ogni secondo, «Riduci movimento» e vetro chiesti una volta),
anteprima ferma con «Export video» in fondo, stretching in pausa fuori
dall'app e suoni anche in silenzioso, Coach e «Questo mese» per chi è
nuovo; nessuna ADR, nessuna migrazione.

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

**Deciso** (scelte 1 e 2 qui sotto): uscendo dall'app lo stretching va in
pausa e la pausa entra nelle `pauses` salvate; i suoni si sentono anche in
silenzioso, mescolati alla musica. `chime.ts` imposta la modalità audio
prima del primo suono (stretching o recupero in palestra, che passano tutti
di lì); la corsa all'avvio rimette la sua (`RUN_AUDIO`, `runAudio.ts:82`),
e durante una corsa lo stretching non suona. Nessun file della palestra da
toccare per la campanella del recupero.

### U9 — Stretching: l'anteprima parte da sola

- `m/stretch/ExercisePage.tsx:79`: `playing` parte `true`; anello e
  secondi corrono appena si apre l'esercizio, prima di «Try it · 1 min».
- `m/stretch/CategoryPage.tsx:157-160`: «Export video» (`video.pill`) sta
  in alto accanto alla ✕, più in vista di «Start» (`:289-298`, in fondo).
- La figura del collo vista di lato (un'asta con la testa) si capisce
  poco: fuori da questo task (pose e disegni sono di TASK-520).

**Deciso**: scelta 3 qui sotto (figura ferma finché non si tocca ▶,
«Export video» in fondo accanto a «Start»).

### U10 — Palestra di un utente nuovo

- `m/trainingmode/TrainingCoachRow.tsx:31-39`: con l'account e zero
  allenamenti `coachLine` dà comunque «Based on your last 4 weeks»; lo
  stato del Coach sa già che è vuoto (`useCoach.ts:28`, `empty: true`
  quando nelle ultime 4 settimane non c'è niente).
- `m/trainingmode/TrainingWorkoutsPage.tsx:216-236`: sotto il titolo
  «This month» la riga dice `monthLine` = «This month: 0 times»
  (`gym/GymDrawGuide.tsx:80-84`, scritta per un'altra schermata).

**Deciso**: scelte 4 e 5 qui sotto (frase da primo giorno nella riga del
Coach; «0 volte» sotto «This month»).

## Scelte dell'utente (parte 0)

Fatte il 2026-12-04, una alla volta: l'utente ha scelto la proposta in
tutte e cinque.

1. **Suoni dello stretching (O9): «Anche in silenzioso».** Tick e
   campanella si sentono col tasto silenzioso, mescolati alla musica
   dell'utente senza abbassarla (`playsInSilentMode: true`,
   `interruptionMode: "mixWithOthers"`). Vale anche per la campanella del
   recupero in palestra (`gym/restAlert.ts`). Scartate: musica abbassata a
   ogni suono; come oggi.
2. **Stretching quando si esce dall'app (O9): «Pausa, si riparte a
   mano».** Uscendo dall'app (`AppState` non `active`) lo stretching va in
   pausa e il tempo fuori non conta (entra nelle `pauses` salvate); tornando
   si vede in pausa e si tocca ▶ per riprendere. Scartate: ripartenza da
   sola con 3 s di «Get ready»; pausa solo dopo 10 s fuori.
3. **Anteprima e «Esporta video» (U9): «Ferma + video in fondo».**
   L'esercizio si apre con la figura ferma nella posa e il tempo pieno;
   parte toccando ▶ (sempre ferma con «Riduci movimento»). «Export video»
   scende in fondo, piccolo, accanto a «Start», che resta il pulsante
   principale. Scartate: figura che respira col tempo fermo; solo il video
   in fondo.
4. **Coach senza allenamenti (U10): «Riga con frase da primo giorno».** La
   riga resta e si apre, ma quando il Coach è `ready` con `empty: true`
   dice «Tips come after your next workout». Vale per chi è nuovo e per chi
   non si allena da 4 settimane. Scartate: riga nascosta; come oggi.
5. **Testi nuovi: «Sì, approvo».**

   | chiave (en) | it | fr | de | es |
   |---|---|---|---|---|
   | Tips come after your next workout | I consigli arrivano dopo il prossimo allenamento | Les conseils arrivent après ta prochaine séance | Tipps gibt es nach deinem nächsten Training | Los consejos llegan después de tu próximo entrenamiento |
   | {n} times | {n} volte | {n} fois | {n} Mal | {n} veces |
   | 1 time | 1 volta | 1 fois | 1 Mal | 1 vez |

   «{n} times» / «1 time» solo nella riga sotto il titolo «This month» di
   «Workouts» (quindi «0 volte»); `monthLine` («This month: N times»)
   resta dove il titolo sopra non c'è (`GymDrawGuide.tsx:403`).

## Scelte tecniche (deciso dall'agente su delega dell'utente)

Nessuna ADR: nessun contratto, nessun dato salvato in modo nuovo (le pause
dello stretching usano il campo `pauses` che c'è già).

- L'ora che scorre si legge solo nei componenti che la mostrano
  (`useNow()` in palestra): il resto della pagina non riceve i secondi.
  `useNow()` legge un orologio mosso dal tick di `useWorkout` stesso: due
  `setInterval` separati facevano cadere i timer finti dei test.
- Nello stretching niente figlio per il numero (deciso nella parte C, con
  l'ok di fork 4): dopo la parte A `Figure`/`FigureFront` sono `memo` e
  non ricevono i secondi, quindi il conto alla rovescia non li ridisegna;
  lo prova `StretchScreenRenders.test.tsx` (10 s di tenuta, nessun nodo
  della figura rifatto).
- La pausa fuori dall'app prende l'ora nel listener di `AppState`, non
  nell'effetto di `paused`: su iOS l'effetto può girare solo al ritorno.
- Ogni suono di `chime.ts` aspetta `stretchAudio()`, che chiede
  `STRETCH_AUDIO` una volta (di nuovo dopo una corsa) e dice `false`
  mentre una corsa tiene il suono.
- `useRoutineVideo` restituisce `{layer, pill, problem}`: l'errore del
  video va sopra la riga in fondo, a tutta larghezza.
- «Riduci movimento» e le tre impostazioni del vetro in un solo modulo
  (`ui/systemPrefs.ts`, `useSyncExternalStore`), chiesto all'import con un
  listener per impostazione; `useReduceMotion` e `useGlassMode` restano
  con la stessa firma e leggono da lì.
- `Tap` è sempre un `AnimatedPressable`; con «Riduci movimento» non
  parte nessuna animazione e il tocco si vede con l'opacità, come oggi.
- La modalità audio dello stretching sta in `runAudio.ts` accanto a
  `RUN_AUDIO` e `AFTER_RUN_AUDIO` (stesso `ask`, stesso modulo nativo
  facoltativo: una build senza expo-audio resta muta come oggi).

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
  quelle della corsa, stesso `ask`) e il suo test se c'è; nuovi
  `m/stretch/chime.test.ts`, `m/stretch/StretchScreenBackground.test.tsx`.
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

- [x] Parte 0: scelte 1–5 dell'utente scritte qui con le sue parole
      (2026-12-04).
- [x] A: durante una tenuta la figura non si ridisegna a ogni secondo
      (test che conta i disegni); respiro, cambio di lato, pausa e
      «Riduci movimento» come prima (test di `src/stretch` verdi).
- [x] B: come scelto al punto 3; test aggiornati.
- [x] C: uscire dall'app a metà mette in pausa e la pausa è nelle `pauses`
      salvate e al ritorno lo stretching è in pausa (test con `AppState`
      finto); prima del primo suono `chime.ts` chiede la modalità del
      punto 1 (test col modulo finto); la corsa resta con le sue modalità.
- [x] D: con l'allenamento in corso `WorkoutScreen` non si ridisegna a
      ogni secondo (solo orologio e recupero); la ricerca esercizi non si
      ridisegna col secondo; storico con l'ora fissa; test di `src/gym`
      toccati verdi.
- [x] E: come scelto ai punti 4 e 5; testi nelle 5 lingue.
- [x] F: un `Tap` non viene smontato quando arriva la risposta di
      «Riduci movimento»; una sola domanda al sistema per impostazione
      (test); API di `Tap`, `useReduceMotion`, `useGlassMode` invariata.
- [x] `tsc` pulito, test toccati verdi in locale, suite completa in CI.
- [ ] Prova sul telefono dopo l'OTA: stretching in silenzioso con la
      musica, telefonata a metà, ricerca esercizi fluida.

## Stato

- 2026-12-04 — parte 0 aperta (numero da fork 4). Misura sul codice di
  `main` 49129701 fatta, parti e file proposti.
- 2026-12-04 — scelte 1–5 fatte dall'utente (la proposta in tutte e
  cinque, testi approvati nelle 5 lingue). **Parte 0 chiusa.** Prossimo
  passo: la lista dei file a fork 4; il codice dopo TASK-466 EB e col suo
  via, una parte per PR, ricontrollando prima i file occupati.
- 2026-12-05 — via di fork 4, una parte per PR nell'ordine F → A → D → B
  → C → E: F #1962 (`ui/systemPrefs.ts`, `Tap` sempre animabile), A #1974
  (`memo` e interpolazioni in `useMemo`, tessere ferme), D #1972
  (`useNow`, `FlatList` nella ricerca esercizi, storico con l'ora fissa),
  B #1979 (esercizio fermo, `still`, «Export video» accanto a «Start»),
  C #2003 (pausa con `AppState`, `STRETCH_AUDIO`), E #2006 (riga del
  Coach, «{n} volte», testi in it/fr/de/es nel blocco «TASK-535 part E»).
  **Task chiuso.** Restano l'OTA e la prova sul telefono: stretching in
  silenzioso con la musica, telefonata a metà (pausa e ripresa a mano),
  ricerca esercizi fluida, riga del Coach di un account nuovo.
