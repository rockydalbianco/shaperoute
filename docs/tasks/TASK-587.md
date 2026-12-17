# TASK-587 — Apple Watch: batteria, VoiceOver e pulizia (nativo)

**Stato**: In corso — A1, A2, B, D in `main` (#2195, #2202, #2206, #2204; ultimo 14ed39da, 2026-12-08); resta solo C, al taglio nativo
**Fase**: scan 2026-12-05 sera, gruppo W2 · **Branch**: parte 0 `docs/TASK-587-part-0` (senza PR); A A1 `fix/TASK-587-a1-phone-updates`, A2 `fix/TASK-587-a2-watch-phone-wakes`, B `fix/TASK-587-b-watch-maps-voiceover`, C `chore/TASK-587-c-watch-switch-cleanup`, D `fix/TASK-587-d-watch-health-text` · **ADR**: ADR-0458 (parte A)

## Obiettivo

L'app dell'Apple Watch consuma meno batteria (sua e dell'iPhone), si usa con
VoiceOver, e perde il codice morto rimasto dall'interruttore `MUW_WATCH`. Il
foglio dei permessi di Salute sull'orologio dice tutto ciò che legge.
Tutto esce **solo con una build nativa** (taglio deciso dal Coordinatore col
sì dell'utente). Nessuna dipendenza nuova.

## Contesto da leggere

- Scan: `out/scan-2026-12-05-sera/PROPOSTE.md` gruppo W2;
  `out/scan-2026-12-05-sera/lettura/watch-nativo.md` §B, §D, §E, §F (non in git).
- `docs/tasks/TASK-370.md` (l'app dell'orologio, ADR-0314), parti A2, B3b, B5.
- Codice: `apps/mobile/targets/watch/App/{WorkoutManager,MuWWatchApp,LiveMapView,RouteMapView,GuideView,RoutesView}.swift`,
  `targets/watch/Core/Sources/WatchCore/Guide/GuideDisplay.swift`,
  `src/watch/{useWatch,watchTexts}.ts`, `app.config.ts`, `fingerprint.config.js`.

## Riletto su `origin/main` 9b7f2531 (2026-12-08)

Le righe dello scan (lette su dab1ea56) sono ancora giuste; i file Swift non
sono cambiati da allora.

- **B1** `WorkoutManager.swift:446-454`: ogni 5 s `heartRate` **e** `state`
  con `sendMessage` se l'iPhone è raggiungibile; `:385`
  `startMirroringToCompanionDevice` a ogni allenamento. Sul telefono **solo**
  `useWatch.ts` ascolta i messaggi (`:155`), ed è montato solo durante una
  corsa del telefono (`followWatch`); `useWatchRuns.ts` ascolta i file, non i
  messaggi. Nessun `workoutSessionMirroringStartHandler` sull'iPhone. Quindi
  in un allenamento partito dal polso ogni messaggio sveglia l'app iOS per
  niente.
  - Il telefono, quando segue l'orologio, usa dallo `state` solo la fase (non
    la distanza) e dal `heartRate` il battito (`useWatch.ts:155-185`).
  - Segnali che il telefono segue: un `start`/`command` dal telefono, e i
    `settings` che `followWatch` manda appena monta (`useWatch.ts:93-99`,
    unico chiamante di `watchSettings`), anche se l'orologio era già partito
    dal polso.
- **B2** `LiveMapView.swift:73-89`: camera animata a ogni fix, polilinea
  ricostruita (fino a 1500 punti), senza `isLuminanceReduced`;
  `RouteMapView.swift:16-20` sposta l'annotazione a ogni fix;
  `MuWWatchApp.swift:236` `DetailsView` con `TimelineView(.periodic(by: 5))`
  anche a schermo abbassato (`MetricsView`, `:159-162`, già passa a 60 s).
- **B3** `WorkoutManager.swift:440-445` somma `mostRecentQuantity` a ogni
  callback (media per callback, non per tempo); `:524-526`.
  `statistics(for: heartRate).averageQuantity()` è la media che Salute mostra
  (Wear la usa già).
- **VoiceOver** `MuWWatchApp.swift:390-410` `MetricRow` (due elementi);
  `:415-451` `HeartRow` (cuore senza nome, «bpm» e «Z3» a pezzi);
  `:88-89` e `RoutesView.swift:69-70` emoji letta prima del nome;
  `GuideView.swift:36,56` freccia nascosta, nessuna direzione detta.
- **Pulizia** `app.config.ts:27-50` (`withWatchTarget`), `plugins/watchConfig.js`
  e `.test.ts`, la riga `plugins/watchConfig.js` di
  `fingerprint.config.js:68`; commenti superati in
  `targets/watch/expo-target.config.js:1-6`,
  `targets/live-activity/expo-target.config.js:1-4`,
  `plugins/withWatchCore.js:8-9` (cita `src/watch/watchConfig.ts`, che non
  esiste), `useWatch.ts:32-34,198-200`, `watchLink.ts:21-24`.
- **Info.plist** `targets/watch/Info.plist:7-8`: `NSHealthShareUsageDescription`
  parla solo del battito, ma l'orologio legge anche distanze ed energia
  (`authorize()`, `:151-158`). Il testo viene da `watchTexts.ts:108-114`
  (`WATCH_HEALTH_READ`), che `scripts/watch-texts.sh` copia nelle 5
  `InfoPlist.strings`.
- **Emerso rileggendo — CI e impronte**:
  - Solo `WatchCore` (`targets/watch/Core`) ha test in CI (`watch.yml`,
    `swift test` su macOS); `targets/watch/App/*.swift` non viene compilato
    da nessun job. Per questo ogni decisione si mette in un file **nuovo** di
    `WatchCore` con i suoi test, e l'App la chiama soltanto.
  - `targets/watch/**` e `targets/live-activity/**` **non contano** in
    nessuna impronta (`fingerprint.config.js:62-71`,
    `__tests__/iosOnlyFingerprint.test.ts:122-132`). Le parti A, B e D quindi
    non spostano il runtime; la sola C tocca file che contano
    (`app.config.ts`, `fingerprint.config.js`, `plugins/`). → domanda al
    Coordinatore qui sotto.

## Come si fa (proposta)

### Parte A — l'iPhone non viene svegliato per niente (B1, B3)

1. Nuovo `WatchCore/PhoneUpdates.swift` (puro, testato): decide cosa mandare
   al telefono. `following` acceso da un `start`/`command`/`settings` del
   telefono, spento a `reset` e a ogni `start` dal polso.
   - Telefono che segue: come oggi (stato e battito ogni 5 s, stato subito
     ai cambi di fase).
   - Telefono che non segue: **niente** (né messaggi né application
     context, così `PhoneLink.swift` non si tocca); la schermata della
     corsa che si apre manda i `settings` e lo stato arriva entro 5 s.
2. `WorkoutManager.swift`: usa `PhoneUpdates` in `changed()` e `collected`;
   toglie `session.startMirroringToCompanionDevice` (`:385`) e il commento
   di testa che promette il mirroring (`:11-12`).
3. B3: nel delegate `averageQuantity()` del battito accanto a
   `mostRecentQuantity()`; `heartAvgBpm` da lì; via `heartSum`/`heartCount`.
- Unire battito e stato in un messaggio solo cambierebbe il contratto di
  `WatchMessage` col telefono (OTA prima, poi nativa): **non** qui.
- Il mirroring vero (battito al telefono senza WatchConnectivity) vuole un
  modulo nativo sull'iPhone: non è in questo task. Togliere la chiamata è
  la scelta tecnica, da registrare in ADR (deciso dall'agente su delega
  dell'utente).

### Parte B — mappe e VoiceOver (B2, accessibilità)

1. Nuovo `WatchCore/MapPace.swift` (puro, testato): la camera si sposta al
   più ogni 3 s; con lo schermo abbassato niente spostamenti.
2. `LiveMapView.swift`, `RouteMapView.swift`: `isLuminanceReduced` →
   mappa ferma; camera e punto con `MapPace`. `MuWWatchApp.swift`
   `DetailsView` a 60 s con lo schermo abbassato, come `MetricsView`.
3. VoiceOver, `MuWWatchApp.swift`: `MetricRow` combinato; `HeartRow` con
   un'etichetta sola; emoji `accessibilityHidden` in `SportListView` e in
   `RouteRow` (`RoutesView.swift`).
4. `GuideView.swift`: `accessibilityValue` con la direzione. Nuovo
   `WatchCore/WatchSpeech.swift` (puro, testato; anche i nomi delle zone): dal `turn` del motore
   (`GuideScreen.turn`) o, fuori percorso, dall'angolo → la chiave del testo.
- **Nessun testo nuovo da approvare**: si riusano frasi già approvate e già
  tradotte. Battito: «Heart rate» + numero + «bpm» + «Zone 3 Tempo» (le
  voci `Zone N …` delle zone, `it.ts:930-934`). Guida: i 7 verbi delle
  svolte della voce guida (`src/voice/<lingua>.ts`, «Turn left», «Continue
  straight», «Make a U-turn»…). `watchTexts.ts` li aggiunge a
  `WATCH_TEXTS` (le voci delle zone dalle tabelle; i verbi dalle tabelle
  della voce, un elenco nuovo nel file) e `watch-texts.sh` rigenera le 5
  `Localizable.strings`. Se il Coordinatore o l'utente preferiscono frasi
  scritte apposta, diventano testi dell'utente.

### Parte C — via l'interruttore `MUW_WATCH` (pulizia)

**Si apre solo al taglio nativo, sulla parola del Coordinatore, dal `main`
di quel momento** (una bozza «DO NOT MERGE» aperta prima invecchia). Piano
esatto, riletto su `main` 184178a1 (2026-12-08); al taglio rifare il grep
`git grep -n "MUW_WATCH\|watchConfig" -- ':!docs'` e confrontare:

1. `apps/mobile/app.config.ts`: via il paragrafo del commento di testa su
   `MUW_WATCH=1` (righe 27-31), via `withWatch` (righe 38-39: si usa
   `withFirebase` dove c'era `withWatch`, righe 41-42) e la funzione
   `withWatchTarget` col suo commento (righe 45-51). La config che esce
   senza la variabile non cambia.
2. Cancellati `apps/mobile/plugins/watchConfig.js` e
   `apps/mobile/plugins/watchConfig.test.ts`.
3. `apps/mobile/fingerprint.config.js`: via `"plugins/watchConfig.js"` da
   `WATCH_BUILD_PATHS` (riga 68). `__tests__/iosOnlyFingerprint.test.ts`
   (righe 122-132) chiede solo `targets/watch/**`, `targets/live-activity/**`
   e `plugins/withWatchCore.js`: resta verde senza toccarlo.
4. Commenti superati, nessun codice:
   - `apps/mobile/plugins/withWatchCore.js:8-11`: cita
     `src/watch/watchConfig.ts`, che non esiste, e `MUW_WATCH=1`; diventa
     «Listed in app.json's plugins (since the 1.1, part A-flip)».
   - `apps/mobile/targets/watch/expo-target.config.js:1-6`: via «with
     MUW_WATCH=1 in app.config.ts for the local tests».
   - `apps/mobile/targets/live-activity/expo-target.config.js:1-4`: «the
     watch's target joins at its own build» → app.json fa `match`
     `{live-activity,watch}` dalla 1.1.
   - `apps/mobile/src/watch/useWatch.ts:32-34`: il mirroring non c'è più
     (ADR-0458); il battito arriva coi messaggi ogni 5 s **solo mentre il
     telefono segue**. `:198-200`: via «every build until the watch's, the
     1.1».
   - `apps/mobile/src/watch/watchLink.ts:21-24`: via «which is every build
     until the watch's own, the 1.1 (A-flip)»; restano Expo Go e i test.
5. Controlli: `jest` di `__tests__/iosOnlyFingerprint.test.ts`,
   `src/watch/useWatch.test.tsx`, `src/watch/watchLink.test.ts`; `tsc`;
   Prettier ed ESLint sui file toccati. L'impronta iOS si misura su una
   copia pulita (`npm ci`, `APP_VARIANT=production`) dal Coordinatore: il
   commento di `app.config.ts` dice che conta ogni file che la config
   carica, e `fingerprint.config.js` cambia.
6. Una PR sola, branch `chore/TASK-587-c-watch-switch-cleanup`, nessun
   file Swift.

### Parte D — il testo di Salute dell'orologio (✎ testo dell'utente)

Testo proposto (inglese e italiano; le altre 3 lingue dopo il sì), con
la forma della frase del telefono (`app.json:26`, «MuW reads from Apple
Health your heart rate during each activity, …») e lo stile di TASK-591
(soggetto «MuW», scopo concreto, niente promesse in più). «La distanza»
copre anche la carrozzina di 586 C senza un testo nuovo; si promette di
nascondere solo il battito, perché la distanza non si nasconde.

- en: «MuW reads from Apple Health your heart rate, distance and calories
  during each activity, to show them on your watch, with your activities
  and in your posts: you can hide your heart rate before you publish.»
- it: «MuW legge da Apple Salute il tuo battito, la distanza e le calorie
  durante ogni attività, per mostrarli sull'orologio, con le tue attività e
  nei tuoi post: puoi nascondere il battito prima di pubblicare.»

**Approvato dall'utente il 2026-12-08** («Sì, approvato») in en e it.
Le altre tre lingue, tradotte nello stesso stile della frase del telefono
(`locales/*.json`), francese col «tu»:

- de: «MuW liest aus Apple Health deine Herzfrequenz, Distanz und Kalorien
  während jeder Aktivität, um sie auf deiner Uhr, mit deinen Aktivitäten und
  in deinen Beiträgen zu zeigen: Du kannst deine Herzfrequenz vor dem
  Veröffentlichen ausblenden.»
- es: «MuW lee de Apple Salud tu frecuencia cardíaca, la distancia y las
  calorías durante cada actividad, para mostrarlas en tu reloj, con tus
  actividades y en tus publicaciones: puedes ocultar tu frecuencia cardíaca
  antes de publicar.»
- fr: «MuW lit dans Apple Santé ta fréquence cardiaque, la distance et les
  calories pendant chaque activité, pour les afficher sur ta montre, avec
  tes activités et dans tes publications : tu peux masquer ta fréquence
  cardiaque avant de publier.»

File: `watchTexts.ts` (`WATCH_HEALTH_READ`), `targets/watch/Info.plist`, le
5 `InfoPlist.strings` rigenerate. Si fa insieme a B se il sì arriva prima.

## Test (deterministici)

- `swift test` di WatchCore (CI `watch.yml`): `PhoneUpdatesTests`,
  `MapPaceTests`, `WatchSpeechTests` (file nuovi).
- `jest` solo dei file toccati: `watchTexts.test.ts` (B, D),
  `__tests__/iosOnlyFingerprint.test.ts` (C), `useWatch.test.tsx` (C, solo
  commenti), `tsc`.
- Nessuna build locale (Mac carico). Prova al polso dopo la build:
  allenamento dal polso con l'iPhone vicino (nessun risveglio dell'app),
  corsa dal telefono (battito sul telefono come prima), VoiceOver su
  metriche, battito, lista sport, guida; schermo abbassato con la mappa.

## File toccati

Parte 0: `docs/tasks/TASK-587.md`.

```
A: apps/mobile/targets/watch/App/WorkoutManager.swift
   apps/mobile/targets/watch/Core/Sources/WatchCore/PhoneUpdates.swift     (nuovo)
   apps/mobile/targets/watch/Core/Tests/WatchCoreTests/PhoneUpdatesTests.swift (nuovo)
B: apps/mobile/targets/watch/App/{MuWWatchApp,LiveMapView,RouteMapView,GuideView,RoutesView}.swift
   apps/mobile/targets/watch/Core/Sources/WatchCore/{MapPace,WatchSpeech}.swift (nuovi)
   apps/mobile/targets/watch/Core/Tests/WatchCoreTests/{MapPace,WatchSpeech}Tests.swift (nuovi)
   apps/mobile/src/watch/watchTexts.ts, watchTexts.test.ts
   apps/mobile/targets/watch/{en,it,de,es,fr}.lproj/Localizable.strings
C: apps/mobile/app.config.ts, apps/mobile/fingerprint.config.js
   apps/mobile/plugins/watchConfig.js, watchConfig.test.ts             (cancellati)
   apps/mobile/plugins/withWatchCore.js
   apps/mobile/targets/watch/expo-target.config.js
   apps/mobile/targets/live-activity/expo-target.config.js             (solo commento)
   apps/mobile/src/watch/useWatch.ts, watchLink.ts                     (solo commenti)
D: apps/mobile/targets/watch/Info.plist
   apps/mobile/src/watch/watchTexts.ts, watchTexts.test.ts
   apps/mobile/targets/watch/{en,it,de,es,fr}.lproj/InfoPlist.strings
```

## Sovrapposizioni (per il Coordinatore)

- **TASK-586** (W1b, stesso target): `WorkoutManager.swift` è di entrambi
  (586: A1, A2, A5, forse A6/A7; 587 A: B1, B3, mirroring). Proposta:
  **586 prima**, 587 A parte dal `main` con 586 dentro (o si allinea con
  un merge di `main`). La media del battito: se 586 la mette nella
  «fotografia» di fine allenamento (A2), 587 A cambia solo da dove viene.
  `PhoneLink.swift` (586 A4) qui **non** si tocca; neanche
  `TrackRecorder.swift`, `AppDelegate.swift`. F4 (`PhoneLink.swift:93`,
  cosmetico) lo lascio a 586.
- **586 A = bozza #2194** (`fix/TASK-586-a-watch-record`), da 586 il
  2026-12-08. Per A2, su `WorkoutManager.swift` dopo #2194:
  `collected(from: HKLiveWorkoutBuilder, metres:bpm:energy:)` scarta i dati
  di un builder che non è più `self.builder` (controllo da tenere);
  `close(at:)` copia `heartAvgBpm` nel record: basta che `heartAvgBpm` venga
  da `averageQuantity()`; per la media finale esatta, leggerla anche in
  `save(_:endedAt:)` accanto a `Self.totals(of:)`. `prepareSession` e
  `changed()` non li tocca 586. F4 lo fa 586 B.
- **TASK-590 B2** (bozza, «tu» francese dell'orologio): `watchTexts.ts`,
  `fr.lproj/{Localizable,InfoPlist}.strings`. Proposta: 590 B2 prima,
  587 B/D dopo con le `.strings` rigenerate; oppure l'ordine inverso, con
  chi arriva secondo che rigenera. I verbi della voce guida in francese
  vengono da `src/voice/fr.ts`, che 590 B1 passa al «tu»: meglio 590 B1
  prima di 587 B.
- **#1798** (TASK-528 B, Live Activity): nessun file in comune; le note C1–C4
  dello scan restano per #1798. `targets/live-activity/expo-target.config.js`
  (solo il commento, parte C) non è nella lista di #1798.
- **TASK-591** (permessi iOS): `app.json`/`locales/*.json`; qui no. Ma
  `watchTexts.ts` legge `NSHealthUpdateUsageDescription` da lì: se 591 la
  cambia, si rigenerano le `InfoPlist.strings` dell'orologio.

## Regole del Coordinatore (fork 5, 2026-12-08)

- **A1** = `PhoneUpdates.swift` + test, solo WatchCore, da `main`, senza
  toccare `WorkoutManager.swift`: entra a CI verde. **A2** =
  `WorkoutManager.swift`: parte da `main` **dopo** 586 A.
- Una PR che tocca `targets/watch/App/*.swift` nasce **in bozza** e
  diventa «pronta» solo dopo una prova di compilazione del target
  dell'orologio sul Mac, nel turno che dà il Coordinatore (586 A + 587 A2
  insieme se possibile). Poi entra in `main` ed esce con la prossima build
  nativa, con la prova al polso.
- **C**: bozza «DO NOT MERGE until the native cut».
- **B**: `watchTexts.ts` è JS e uscirebbe con un OTA prima delle `.strings`
  nuove. Con il binario vecchio non cambia nulla (l'orologio legge solo le
  `.strings` del suo bundle; `watchTexts.ts` lo leggono solo il test e
  `watch-texts.sh`): va scritto nella PR, altrimenti B resta in bozza col
  resto. B e D dopo 590 B1/B2.
- **D**: il testo lo chiede questo task all'utente, allineato alle parole
  di TASK-591 (testi dei permessi del telefono, approvati il 2026-12-08) e
  alla riga in più di 586 C (distanza della carrozzina).
- Mac: `swift test` di WatchCore solo con carico a 5 minuti < 15; niente
  xcodebuild senza turno.

## Domande

- Nessuna aperta: il testo di D è approvato (2026-12-08).

## Fuori scope

- Perdita di dati dell'orologio (A1–A7): TASK-586 / TASK-585.
- Live Activity (C1–C4 dello scan): #1798.
- Testi dei permessi dell'iPhone: TASK-591.

## Avanzamento

- 2026-12-08 A1 #2195 in `main` 085cdaf5 (`PhoneUpdates`). Il primo rosso
  della CI era un runner macOS mai assegnato: `gh run rerun --failed`.
- 2026-12-08 A2 #2202 (931f93e7, bozza, CI verde) da `main` con 586 A e
  B1: un solo giro di compilazione con 586 B2 #2203 (merge-tree pulito).
- 2026-12-08 D #2204 (5e2a0504, bozza): de/es/fr da confermare con
  l'utente, poi la arma il Coordinatore. Nessun file Swift.
- 2026-12-08 B #2206 (bfe4ffa5, bozza): mappe con `MapPace`, VoiceOver con
  `WatchSpeech`, testi riusati (voce guida, zone, «Heart rate»). B, D e A2
  si uniscono fra loro senza conflitti (`git merge-tree`).
- 2026-12-08 A2 #2202 in `main` 194da2ea; D #2204 in `main` 0769946c
  (de/es/fr PREVISIONE, sulla lista del mattino dell'utente).
- 2026-12-08 B #2206 in `main` 14ed39da, dopo il giro di compilazione del
  target watch di 586 sull'albero be5707f0 (`main` + #2203 + #2206):
  «BUILD SUCCEEDED», 0 errori, 0 avvisi Swift.

## Stato di chiusura (2026-12-08)

Tutto `targets/watch/**` è fuori dalle due impronte (`WATCH_BUILD_PATHS`):
nessun OTA, nessun runtime nuovo. A1, A2, B e D arrivano al polso solo con
la **prossima build nativa**.

**Resta C** (via `MUW_WATCH`, `plugins/watchConfig.js` e il suo test):
cambia l'impronta, quindi si apre solo al taglio nativo, su parola del
Coordinatore, dal `main` di quel momento, col piano della «Parte C» qui
sopra (branch `chore/TASK-587-c-watch-switch-cleanup`). Dopo C il task
va a `Done`, con la riga in `COMPLETATI.md`.

### Cosa provare al polso sulla build nativa

- **A1 + A2, iPhone non svegliato**: allenamento avviato **dall'orologio**
  con l'app del telefono chiusa: il telefono non si accende né riceve
  aggiornamenti ogni 5 s (batteria dell'orologio nella norma). Aprendo
  l'app sul telefono durante l'allenamento (schermata della corsa) il
  telefono comincia a seguirlo: battito e stato arrivano. Allenamento
  avviato **dal telefono**: il telefono lo segue dall'inizio, come prima.
  Dopo «Fine» o «Annulla» l'orologio smette di mandare.
- **A2, battito medio**: a fine allenamento il battito medio sull'orologio,
  nell'attività salvata e nel post coincide con quello di Apple Salute
  (media di HealthKit, non più la nostra somma dei campioni).
- **B, mappe**: con il polso abbassato (always-on, schermo attenuato) la
  mappa dal vivo e quella del percorso si ridisegnano al massimo ogni 3 s
  e i dettagli ogni 60 s; a polso alzato tornano subito aggiornati.
- **B, VoiceOver** (Impostazioni dell'orologio → Accessibilità →
  VoiceOver): ogni riga di metriche si legge come un elemento unico; il
  battito si legge «Heart rate, N bpm, Zone N …»; nella lista degli sport e
  dei percorsi l'emoji non si legge prima del nome; nella guida la freccia
  dice la direzione («Turn left», «Make a U-turn»…). Da provare anche in
  italiano (lingua dell'orologio): frasi della voce guida e nomi delle zone.
- **D, testo di Salute**: alla prima richiesta di accesso a Salute
  dall'orologio (app appena installata) compare il nuovo testo, in
  **en, it, de, es, fr** secondo la lingua dell'orologio (sezione «Parte D»
  qui sopra; de/es/fr sono PREVISIONE, da confermare con l'utente).
