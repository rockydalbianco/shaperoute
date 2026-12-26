# TASK-586 — Orologio: gli allenamenti non si perdono e non si mescolano (nativo)

**Stato**: In corso — parte 0 presa dal Coordinatore (fork 5) il
2026-12-08. Regola (Coordinatore, correzione del 2026-12-08):
`targets/watch/**` è fuori dalle impronte; una PR che tocca
`targets/watch/App/*.swift` resta **in bozza** finché non passa una prova
di compilazione del target dell'orologio sul Mac in un turno del
Coordinatore, poi entra in `main` ed esce con la prossima build nativa.
Solo WatchCore + XCTest: entra a CI verde.
**A scritta** il 2026-12-08: PR in bozza #2194 (`fix/TASK-586-a-watch-record`
72b2da38), `swift test` verde in locale (95 test, 7 nuovi); in bozza fino
al turno di compilazione, poi `main`; le prove al polso dopo la build. B
dopo A. TASK-587 (ADR-0458) tocca `WorkoutManager.swift` dopo A in `main`.
**B divisa in due** (2026-12-08, col Coordinatore): **B1** (outbox, A4 + F4)
non dipende da A → PR in bozza #2196 (`fix/TASK-586-b1-watch-outbox`
fdb62cdd, da `main`), `swift test` verde (97 test, 9 nuovi); stesso turno
di compilazione. **B2** (età dei comandi + ripiego «end» JS, A7) tocca
`WorkoutManager.swift` e usa il record di A: aspetta «#2194 in main».
**Prova di compilazione fatta** il 2026-12-08 (turno del Coordinatore):
albero c07dd86e = merge locale di #2194 72b2da38 + #2196 fdb62cdd,
`xcodebuild -target watch -sdk watchsimulator` → BUILD SUCCEEDED, i 5 file
compilati. Script in `out/TASK-586/compile-watch.sh` (copia del
Coordinatore). #2194 e #2196 fuori da bozza, armate dal Coordinatore.
B2 (anche lei con `App/*.swift`) in bozza fino alla prossima prova di
compilazione, insieme alla A2 della 587. **Pulizia per B2**: l'avviso
`WorkoutManager.swift:372` («'weak' ownership of capture 'self' differs
from implicitly-captured strong reference in outer scope»): `[weak self]`
anche sulle closure di `endCollection`/`finishWorkout` in `save`.
**In main**: #2194 c62facd5, #2196 05a2ff81 (2026-12-08).
**B2 scritta** il 2026-12-08: PR in bozza #2203 (`fix/TASK-586-b2-command-age`
2b632a17, da `main` c62facd5): `CommandAge` (WatchCore, nuovo) usato in
`WorkoutManager.receive`; pulizia dell'avviso `:372`; sul telefono il
ripiego sta in `linkOn` (`{ queueEnd }`, solo iOS da `watchLink()`), solo
per «end»: una pausa o una ripresa arrivate tardi potrebbero annullare la
successiva. `WatchLink` e `useWatch.ts` non cambiano. `swift test` 121
verdi (4 nuovi), jest `watchLink` + `useWatch` 36/36, eslint pulito.
Bozza: la parte Swift fino al prossimo giro di compilazione (insieme alla
587 A2 #2202: merge locale senza conflitti, albero 16dd6a86 con 587 A2
931f93e7); tutta la PR fino al taglio, perché la parte JS non regge col
binario vecchio. C ferma (regola della
notte: nessuna riga nuova nei permessi decisa senza l'utente).
**Seconda prova di compilazione fatta** il 2026-12-09 (turno del
Coordinatore fork 6): albero be5707f0 = `main` con 587 A2 #2202 + #2203
761f1d6c + 587 B #2206 bfe4ffa5 → BUILD SUCCEEDED, 0 errori, 0 avvisi
Swift. #2206 poi in `main` 14ed39da; #2203 ha unito `main` (testa
eb74c89e: rispetto a be5707f0 cambiano solo Info.plist e i testi dei
permessi, nessun file Swift, la prova vale). **Dove siamo**: sessione
chiusa il 2026-12-09; niente da fare fino al taglio nativo. Al taglio:
#2203 fuori da bozza (unire `main` prima), poi le prove al polso (sezione
«Prove al polso»); D dopo il taglio; C solo col sì dell'utente.
**Fase**: scan 2026-12-05 sera, gruppo W1b · **Branch**: parte 0
`docs/TASK-586-part-0`; codice A `fix/TASK-586-a-watch-record`, B
`fix/TASK-586-b-watch-outbox`, C `fix/TASK-586-c-watch-distance`, D
`fix/TASK-586-d-watch-recovery` · **ADR**: ADR-0457 (precisazione di
ADR-0314)

## Obiettivo

Sull'Apple Watch ogni allenamento porta al telefono **la sua** traccia,
**una volta sola**, anche se si preme «Done» subito, se il sistema chiude
la sessione, se il telefono è lontano o se l'app si chiude a metà. Lato
orologio (Swift), esce solo con una build nativa. La parte JS che attenua
gli stessi difetti col solo OTA è TASK-585 (ADR-0455, PR #2185).

## Contesto da leggere

- Scan: `out/scan-2026-12-05-sera/PROPOSTE.md` gruppo W1;
  `out/scan-2026-12-05-sera/lettura/watch-nativo.md` §A1–A7, §F3 (non in git).
- `docs/tasks/TASK-585.md` e ADR-0455 (ramo `docs/TASK-585-part-0`):
  filtro `trackOf` da `startedAtMs`, file non cancellato se il salvataggio
  fallisce, ripresa di `FilesReceived/`, dedup `activity + startedAtMs`.
- `docs/tasks/TASK-370.md` parti A1 (WatchCore e `swift test`), B3c
  (la traccia come file), B4 (risveglio).
- Codice: `apps/mobile/targets/watch/App/{WorkoutManager,PhoneLink,TrackRecorder,AppDelegate}.swift`,
  `targets/watch/Core/Sources/WatchCore/{WatchTrack,Workout,WatchMessage}.swift`;
  per confronto Wear `targets/wear/.../WorkoutController.kt`.

## Riletto su `origin/main` 0b77e94a (2026-12-08)

Righe dello scan (lette su dab1ea56) ancora giuste; nessun cambio sotto
`targets/watch/` né `src/watch/` da allora.

- **A1** `WorkoutManager.swift:180-184`: `recorder.prepare` (che fa
  `log = TrackLog()`, `TrackRecorder.swift:38`) solo se `sport.gps`;
  `apply(.pause/.resume)` (`:349-353`) scrive le pause nel log anche al
  chiuso; `sendTrack` (`:419`) usa sempre `recorder.log`. Al chiuso sono
  `gym`, `stretching`, `yoga` (gli unici `gps: false` in `sports.json`).
- **A2** `end()` (`:264-276`) va subito a `.finished`; la traccia parte solo
  nella callback di `finishWorkout` (`:397-402`); `done()` (`:280-286`)
  azzera `workout` e `sport` → `guard let sport, let workout` (`:415`) esce
  e il telefono non riceve nulla. **Emerso rileggendo, più grave**: se un
  allenamento nuovo parte prima della callback, `start()` ha già rifatto
  `recorder.prepare` (nuovo `TrackLog`, nuovo `HKWorkoutRouteBuilder`); la
  callback vecchia allora fa `recorder.stop()` (`:413`) → **spegne il GPS
  dell'allenamento nuovo**, e `finishRoute(with: vecchio)` attacca il
  costruttore della linea nuova all'allenamento vecchio in Salute.
  Sovrascritti anche `startedAtMs`, `followed`, `arrived`, `distanceM`,
  `kcal`, `heartSum/Count`.
- **A5** `didFailWithError` vuoto (`:507`); `sessionChanged(.ended)`
  (`:465-466`) salva anche con fase `.running/.paused` (GPS spento, schermo
  «in corsa»); poi «Finish» → `apply(.end)` ok, `session == nil` → secondo
  `sendTrack` (`:275`) → **due tracce**. Inoltre se `.ended` non arriva mai
  (sessione fallita) la traccia non parte mai: oggi nessun ripiego a tempo.
- **A4** `PhoneLink.swift:56-72`: senza sessione attivata o con scrittura
  fallita la traccia sparisce (`return`); `activationDidComplete` vuoto
  (`:74-77`); nessun `session(_:didFinish:error:)`; file in **Caches**
  (`:62`), mai cancellati.
- **A7** telefono: `useWatch.ts:89` manda «end» solo con `link.send`
  (`sendMessage`, errori ingoiati, `watchLink.ts:136-139`). Orologio:
  `receive` (`WorkoutManager.swift:288-318`) ignora `at`. Anche Wear lo
  ignora (`WorkoutController.kt:165-199`): un ripiego in coda dal telefono
  oggi chiuderebbe l'allenamento **dopo** su tutti e due gli orologi.
- **A6** `distanceTypes` (`:475-486`): niente `.distanceWheelchair`. Lo
  sport `wheelchair` («Wheelchair & stroller») usa `appleWorkout` 70
  (`wheelchairRunPace`). Da provare al polso: `paragliding` 3000 (`.other`),
  `sailing` 38, `windsurfing`/`kitesurfing`/`surfing` 45, `inline_skating`
  39. Nota: lo stesso sport vale anche per chi spinge un **passeggino**
  (cammina): con 70 HealthKit potrebbe non dare distanza né a piedi né in
  carrozzina [D] → il ripiego GPS serve comunque.
- **A3** `AppDelegate.swift` ha solo `handle(_ workoutConfiguration:)`;
  niente `handleActiveWorkoutRecovery()`; `TrackLog` e stato solo in
  memoria.
- **Test**: il target dell'app (`targets/watch/App/`) non ha test (serve
  Xcode e il `prebuild`). WatchCore (`targets/watch/Core`) è un pacchetto
  Swift puro con XCTest (`swift test`), girato in CI da
  `.github/workflows/watch.yml` su macOS per ogni modifica sotto
  `targets/watch/**`. **Regola del task**: ogni decisione nuova (cosa entra
  nella traccia, quando parte, una volta sola, età dei comandi, quali file
  rimandare, distanza di ripiego, diario per il recupero) va in un tipo
  puro di WatchCore con XCTest; l'app fa solo da colla con HealthKit e
  WatchConnectivity.

## Coerenza con TASK-585 (JS, OTA)

- Il nome del file resta `workout-<startedAtMs>.json` e i metadati
  `{"type": "track", "v": …}`: la ripresa di `FilesReceived/` (585 B) e il
  dedup `activity + startedAtMs` (ADR-0455 punto 4) restano validi.
- `startedAtMs` resta quello fissato in `start()` (prima del conto alla
  rovescia): il filtro di `trackOf` (ADR-0455 punto 1) non toglie nulla a
  una traccia giusta.
- Un nuovo tentativo dall'outbox (parte B) può far arrivare due volte lo
  stesso file (trasferimento riuscito ma `didFinish` mai sentito, app
  chiusa): il dedup di 585 B tiene il più nuovo, quindi nessun doppione.
  Il modulo iOS copia con `copyItemAtPath`: se il primo è ancora in
  `FilesReceived/`, il secondo arriva come errore e non è tenuto — va bene,
  il primo c'è.
- Dopo questo task le mitigazioni di 585 restano (orologi con la build
  vecchia, Wear): non si tolgono.

## Cosa fare

### Parte A — A1 + A2 + A5: un allenamento, la sua traccia, una volta (prima PR)

1. **WatchCore, file nuovo `WorkoutRecord.swift`**: una struct pura con
   tutto ciò che serve alla traccia di **un** allenamento: `activity`,
   `startedAtMs`, `route`, `arrived`, `distanceM`, `kcal`, somma/conto del
   battito, `log: TrackLog` (sempre nuovo, A1), `trackTaken: Bool`.
   `mutating func takeTrack(endedAtMs:movingMs:status:) -> WatchTrack?`
   dà la traccia **una volta sola** (seconda chiamata → `nil`, A5).
2. **WorkoutManager**: a `start()` un `WorkoutRecord` nuovo per **ogni**
   sport (A1: pause e fix vecchie non entrano mai). A `end()` il record
   corrente esce dal manager insieme al `Workout` e al costruttore della
   linea (A2): `saveWorkout`/`sendTrack` lavorano su quella copia, non su
   `self.sport/self.workout`. `done()` e un nuovo `start()` non toccano più
   la traccia in volo.
3. **TrackRecorder**: `handOff() -> (TrackLog, HKWorkoutRouteBuilder?)`
   che ferma il GPS, consegna log e costruttore e si azzera; `stop()` non
   viene più chiamato dalla callback di HealthKit (così non spegne il GPS
   dell'allenamento dopo). `prepare` crea il costruttore della linea solo
   per gli sport con GPS, come oggi.
4. **A5**: `sessionChanged(.ended)` con fase `.running/.paused` → prima
   `apply(.end)` (lo schermo va al riepilogo, il telefono lo sa), poi il
   salvataggio. `didFailWithError` → `Logger` (os) e, se la fase è attiva,
   lo stesso percorso di fine. **Ripiego a tempo**: se 30 s dopo `end()` la
   callback di `finishWorkout` non è arrivata, la traccia parte senza
   l'allenamento di Salute (`takeTrack` garantisce che una callback tardiva
   non la rimandi; la linea in Salute si attacca comunque se la callback
   arriva). Il valore 30 s è una costante con commento.
5. Nessun testo nuovo, nessun cambio a `Info.plist` o ai permessi.

### Parte B — A4 + A7: invio che non si perde, comandi vecchi ignorati

6. **WatchCore, file nuovo `TrackOutbox.swift`** (puro): dato l'elenco dei
   file dell'outbox (nome, data) e dei nomi in
   `outstandingFileTransfers`, dice quali rimandare e quali buttare (più
   vecchi di 14 giorni o oltre 50 file, i più vecchi prima).
7. **PhoneLink** (B1, scritta così): il file va in
   `Application Support/outbox/pending/` (non più Caches), scritto **anche**
   senza sessione attivata; a sessione attivata (subito e a ogni
   `activationDidComplete`) passa in `outbox/sent/` e a `transferFile`;
   `session(_:didFinish:error:)`: cancella se ok, se errore torna in
   `pending/` e riparte alla prossima apertura o al prossimo allenamento.
   **Un file in `sent/` non si rimanda mai**, e i vecchi `workout-*.json`
   in Caches si cancellano senza rimandarli: un trasferimento arrivato ma
   senza risposta riporterebbe sul telefono un allenamento già salvato (il
   dedup di ADR-0455 guarda solo quelli in attesa). Cambia il piano della
   parte 0, che li rimandava.
   Insieme, F4 della lettura (lasciato da TASK-587): togliere il valore di
   default inutile `= [:]` da `didReceiveUserInfo` (`PhoneLink.swift:93`).
8. **WatchCore, `WatchMessage` o file nuovo `CommandAge.swift`**: un
   comando con `at` prima di `startedAtMs − 5000` (lo stesso
   `CLOCK_SLACK_MS` del telefono) è ignorato. **WorkoutManager.receive**
   lo usa per `pause/resume/end` dal telefono.
9. **Telefono (JS, nella stessa build nativa, non prima)**: in
   `useWatch.ts`, se il `sendMessage` di `end` (e di `pause/resume`)
   fallisce, lo stesso comando con `link.transfer`. **Solo iOS**: Wear
   ignora ancora `at` (domanda 4). Serve che `link.send` dica se è
   riuscito (`watchLink.ts`, tipo `WatchLink`): cambio piccolo
   dell'interfaccia, i chiamanti di oggi non cambiano.

### Parte C — A6: la distanza di carrozzina e degli sport senza distanza Salute

10. `.distanceWheelchair` in lettura, scrittura e `distanceTypes` →
    **una riga in più nel foglio dei permessi di Salute**: scelta
    dell'utente, la chiede questo task (una domanda, con la proposta)
    quando arriva a C; senza sì, C fa solo il ripiego GPS. Col sì tocca
    anche **TASK-591** (testi dei permessi: `NSHealthShareUsageDescription`
    e `NSHealthUpdateUsageDescription` dell'orologio devono nominare le
    distanze) e la **scheda App Privacy** dello Store (dati di Salute
    raccolti): avvisare il Coordinatore prima della PR.
11. **WatchCore, file nuovo `TrackDistance.swift`** (puro): metri del
    `TrackLog` senza le pause (stessa formula di
    `RouteProgress.metresBetween`). **Ripiego**: per uno sport con GPS, se
    HealthKit non ha dato distanza dopo 60 s di movimento, il polso e la
    traccia usano la distanza GPS; appena HealthKit ne dà una, torna quella.
12. Prima del codice, l'elenco al polso (sotto) dice per quali sport il
    ripiego scatta davvero.

### Parte D — A3: il diario dell'allenamento (forma piccola)

Forma scelta dal Coordinatore (fork 7) il 2026-12-26: un allenamento
interrotto non va perso; **riprenderlo resta fuori**, viene dopo. Entra nella
1.3.0 solo se è compilata, riletta e provata al polso quando il Coordinatore
arriva a #2434; se no esce con la build dopo. Codice su
`fix/TASK-586-d-workout-journal`, da `main` b48eb473.

13. **WatchCore, file nuovo `WorkoutJournal.swift`** (puro, `Codable`): una
    riga di JSON per blocco. La prima dice sport, `startedAtMs` e rotta; le
    altre portano le fix e i tocchi della partita dal blocco prima, più le
    pause, il tempo, la distanza, le calorie e il battito medio fin lì. Un
    blocco a ogni cambio di fase, ogni 30 s o 100 fix (l'app lo chiede ogni
    5 s), mai a ogni fix; in pausa solo se c'è un tocco nuovo; niente nel
    conto alla rovescia. Una riga tagliata si salta: si legge fino all'ultimo
    blocco intero.
14. **PhoneLink**: il diario sta in `Application Support/outbox/journal/`,
    con lo stesso nome della traccia (`workout-<startedAtMs>.json`). Se ne va
    quando la traccia normale è in `pending`. All'apertura, prima di ogni
    invio, un diario rimasto diventa una traccia in `pending`: `stopped`, con
    la fine all'ultimo blocco (col GPS, un secondo dopo l'ultima fix; senza,
    il tempo non va perso). Se quel nome è già in `pending` o in `sent`, si
    cancella il diario senza leggerlo: mai due volte. Un diario che non si
    legge ora (orologio ancora bloccato) o non si riesce a passare resta per
    l'apertura dopo.
15. **WorkoutManager**: all'apertura chiede ad Apple Salute la sessione
    rimasta (`recoverActiveWorkoutSession`; senza, rende `nil`) e la chiude
    salvando l'allenamento, con la stessa fine della traccia: il telefono non
    scrive mai in Salute un allenamento dell'orologio (TASK-321). Una sessione
    ferma al conto alla rovescia si scarta. watchOS 27 la tiene cinque minuti
    (Apple non lo scrive, visto nel simulatore), poi la chiude e salva
    l'allenamento da solo. La linea in Salute non c'è mai: il suo costruttore
    muore con l'app.
16. **GPS spento al chiuso** (sì del Coordinatore, 2026-12-27): il
    registratore accendeva il GPS per ogni sport; in palestra, yoga,
    stretching e pilates, col permesso già dato, consumava batteria e dava
    una linea finta. Ora `TrackRecorder` lo accende solo per gli sport che ce
    l'hanno in `sports.json`, partite comprese.
17. **Dopo, non ora**: riprendere l'allenamento
    (`handleActiveWorkoutRecovery`, la schermata della corsa che torna, la
    linea in Salute); Wear.

**Dove si riparte (D, in pausa dal 2026-12-27).** PR #2610 in bozza. Il
codice è finito e fermo a 4be8ecde, CI verde; dopo cambia solo questo file.

- **Fatto**: due revisioni indipendenti; `swift test` 194 verdi; app
  dell'orologio compilata a 4be8ecde (`BUILD SUCCEEDED`, nessun avviso nuovo;
  tipi giusti anche unita a #2203). Sul Mac, col vero `PhoneLink.swift`: disco
  pieno, diario illeggibile, 120 processi uccisi a caso, nessuna traccia persa
  o doppia; 121 scritture e 280 KB per un'ora di corsa. Le tracce lette dal
  codice del telefono dopo #2607: una scheda sola.
- **Simulatore** (Apple Watch SE 3, watchOS 27.0, senza iPhone): app uccisa a
  metà corsa, in pausa, nel conto alla rovescia, dopo dieci secondi, in una
  partita coi tocchi; orologio spento e riacceso in palestra; corsa finita
  bene. Ogni volta una traccia sola o, dove non c'era niente, nessuna; in
  Salute l'allenamento finisce dove finisce la traccia; in palestra zero
  posizioni.
- **Cosa fa watchOS**, visto lì: non riapre l'app da solo dopo una chiusura a
  forza. Tiene la sessione cinque minuti, poi salva l'allenamento in Salute
  fino all'ultimo campione; riaprendo MuW dopo, la traccia parte lo stesso e
  in Salute resta un allenamento solo (nel registro «Workout not saved»: lo
  aveva già salvato watchOS). Dopo un riavvio la sessione non si riprende, e
  l'allenamento lo salva il demone di Salute.
- **Manca**, in quest'ordine: la prova al polso con l'utente (i quattro passi
  di «Cosa va provato al polso», D), dove si vede anche l'arrivo sul telefono
  vero; poi «#2610 pronta <sha>» al Coordinatore; dopo il merge, il testo
  nuovo di ADR-0457 punto 6 su un branch docs
  (`out/TASK-586/adr-0457-punto-6.md`, non in git).
- **Strumenti** (non in git): `out/TASK-586/` nel checkout principale, coi
  passi del simulatore (`TURNO-D.md`, `sim-d.sh`), la compilazione firmata e
  le prove sul Mac (`prova-mac/`).

## Test da aggiungere (deterministici)

`swift test` in `targets/watch/Core` (CI `watch.yml`; **non** in locale:
Mac carico), file nuovi:

- `WorkoutRecordTests.swift`: **palestra dopo una corsa** → traccia senza
  fix né pause della corsa; pause di due allenamenti al chiuso di fila non
  si sommano; `takeTrack` la seconda volta → `nil`; un record nuovo creato
  mentre il vecchio non ha ancora dato la traccia non cambia la traccia del
  vecchio (A2); **stessi numeri**: per ogni traccia valida di
  `Fixtures/tracks.json`, `WorkoutRecord` → `takeTrack` dà la stessa
  `WatchTrack` di `TrackLog.track` di oggi.
- `TrackOutboxTests.swift`: file in attesa non in `outstanding` →
  rimandati; in `outstanding` → no; oltre 14 giorni o oltre 50 → buttati,
  i più vecchi prima; cartella vuota → niente.
- `CommandAgeTests.swift`: `at` = `startedAtMs − 5001` ignorato,
  `− 5000` accettato; senza allenamento in corso nessun comando passa.
- `TrackDistanceTests.swift`: metri di `north(n)`; le fix dentro una pausa
  non contano; ripiego attivo solo dopo 60 s senza distanza Salute.
- `WorkoutJournalTests.swift`: il diario dà la stessa traccia che avrebbe
  dato «Finish» all'ultimo blocco; un blocco ogni 30 s o 100 fix; file
  tagliato a **ogni** byte → l'ultimo blocco intero; un blocco rotto in mezzo
  costa solo le sue fix; pause; senza GPS; conto alla rovescia annullato;
  traccia già in `pending` o in `sent` → niente; tocchi con «Undo».

Jest (parte B, telefono), solo i file toccati + `tsc`:
`useWatch.test.tsx`: `send` di `end` che fallisce → `transfer` dello
stesso comando su iOS, niente su Android; `send` riuscito → nessun
`transfer`. `watchLink.test.ts`: `send` rende `true/false`.

## Cosa va provato al polso (dopo la build, con l'utente o al simulatore)

**Per la prossima build nativa (A #2194 + B1 #2196)**, in quest'ordine,
con l'iPhone vicino e l'app MuW del telefono chiusa salvo dove detto:

1. **Palestra dopo una corsa** (A1): corsa all'aperto di 2–3 minuti,
   «Finish», «Done»; poi una palestra (o yoga/stretching) di 1 minuto con
   una pausa, «Finish», «Done». Sul telefono: la palestra arriva **senza
   linea** e con la sua sola pausa; la corsa con la sua linea.
2. **«Done» subito** (A2): corsa di 1 minuto, «Finish» e «Done» appena si
   può. Sul telefono arriva la corsa.
3. **Nuova corsa subito dopo** (A2): corsa di 1 minuto, «Finish», «Done»,
   nuova corsa **entro 5 secondi**, 2 minuti camminando. La seconda ha la
   linea per tutti i 2 minuti (il GPS non si spegne); in Salute ognuna
   delle due ha la sua linea, non scambiate.
4. **Sessione chiusa dal sistema** (A5): corsa MuW in corso, poi
   Allenamento di Apple → avvia un allenamento. MuW va al riepilogo; sul
   telefono arriva **una** corsa (non due); premere «Done» in MuW.
5. **Telefono lontano** (B1): iPhone in modalità aereo (o spento),
   allenamento di 1 minuto sull'orologio, «Finish», «Done»; riaccendere
   l'iPhone, aprire MuW sull'orologio e poi sul telefono → l'allenamento
   arriva una volta sola.
6. **Niente vecchi file** (B1): dopo i punti sopra, nessun
   `workout-*.json` nella cache dell'app dell'orologio (Xcode → Devices →
   contenitore dell'app, se l'utente vuole guardare; facoltativo).

Esito atteso in una riga per punto («ok» / «no» + cosa si vede) da
scrivere in «Esito». Le prove di B2, C, D sotto valgono per le build
successive.

- **A**: corsa all'aperto, «Finish», «Done» subito → la corsa arriva al
  telefono; poi subito una palestra → arriva senza linea; corsa, «Finish»,
  «Done», **nuova corsa entro pochi secondi** → il GPS della seconda resta
  acceso e le due linee in Salute sono giuste. Allenamento di Apple avviato
  durante una corsa MuW → MuW va al riepilogo e arriva **una** traccia.
- **B**: iPhone spento o in modalità aereo, fine allenamento, poi iPhone
  acceso → la traccia arriva; «end» dal telefono con l'orologio non
  raggiungibile → l'orologio chiude appena lo riceve; un «end» arrivato
  dopo l'inizio dell'allenamento seguente non lo chiude.
- **C**: 5 minuti per ciascuno: carrozzina (e passeggino a piedi),
  parapendio (anche solo a terra), vela, windsurf/kite/surf, pattini in
  linea → distanza e velocità sul polso non a zero; allenamento in Salute
  con distanza.
- **D** (forma piccola), con l'utente:
  1. Corsa all'aperto di due minuti, poi l'app chiusa a forza: tasto
     laterale tenuto finché compaiono i cursori, poi la corona tenuta finché
     torna il quadrante. watchOS può riaprirla da solo; se no, riaprirla. MuW
     torna all'elenco degli sport e il simbolo dell'allenamento sparisce dal
     quadrante. Sul telefono arriva **una** corsa, con la sua linea fino a
     mezzo minuto dalla chiusura; in Salute un allenamento, senza linea.
     Riaprire ancora MuW sull'orologio: non ne arriva un'altra. Poi lo
     stesso riaprendo MuW **dopo tre minuti**: in Salute l'allenamento dura
     due minuti, non cinque.
  2. Corsa di due minuti finita con «Finish» e «Done»: arriva una volta sola.
  3. Allenamento avviato e fermato nel conto alla rovescia: non arriva niente,
     nemmeno riaprendo l'app.
  4. Palestra di due minuti, dopo una corsa: arriva senza linea.

## Criteri di accettazione

- [ ] `WorkoutRecordTests`: palestra dopo corsa senza linea né pause; una
      sola traccia per allenamento; «stessi numeri» sulle fixture.
- [ ] Nessuna chiamata a `recorder.stop()` o a `self.sport/self.workout`
      nel percorso della callback di HealthKit (lettura del diff).
- [ ] `TrackOutboxTests`, `CommandAgeTests` verdi; nessun file traccia in
      Caches dopo la parte B.
- [ ] `TrackDistanceTests` verdi; carrozzina nei `distanceTypes`.
- [ ] `WorkoutJournalTests` verdi; una corsa chiusa a forza arriva al
      telefono una volta sola, e nessuna sessione resta aperta.
- [ ] `watch.yml` e `ci.yml` verdi; le prove al polso dell'elenco sopra
      fatte o scritte come residuo nell'«Esito».

## File toccati

```
# Parte A
apps/mobile/targets/watch/App/WorkoutManager.swift
apps/mobile/targets/watch/App/TrackRecorder.swift
apps/mobile/targets/watch/Core/Sources/WatchCore/WorkoutRecord.swift        (nuovo)
apps/mobile/targets/watch/Core/Tests/WatchCoreTests/WorkoutRecordTests.swift (nuovo)
# Parte B1 (#2196)
apps/mobile/targets/watch/App/PhoneLink.swift
apps/mobile/targets/watch/Core/Sources/WatchCore/TrackOutbox.swift          (nuovo)
apps/mobile/targets/watch/Core/Tests/WatchCoreTests/TrackOutboxTests.swift   (nuovo)
# Parte B2 (#2203; useWatch.ts e il suo test alla fine non cambiano)
apps/mobile/targets/watch/App/WorkoutManager.swift
apps/mobile/targets/watch/Core/Sources/WatchCore/CommandAge.swift           (nuovo)
apps/mobile/targets/watch/Core/Tests/WatchCoreTests/CommandAgeTests.swift    (nuovo)
apps/mobile/src/watch/watchLink.ts
apps/mobile/src/watch/watchLink.test.ts
# Parte C
apps/mobile/targets/watch/App/WorkoutManager.swift
apps/mobile/targets/watch/Core/Sources/WatchCore/TrackDistance.swift        (nuovo)
apps/mobile/targets/watch/Core/Tests/WatchCoreTests/TrackDistanceTests.swift (nuovo)
# Parte D (forma piccola)
apps/mobile/targets/watch/App/PhoneLink.swift
apps/mobile/targets/watch/App/WorkoutManager.swift
apps/mobile/targets/watch/App/TrackRecorder.swift
apps/mobile/targets/watch/Core/Sources/WatchCore/WorkoutJournal.swift       (nuovo)
apps/mobile/targets/watch/Core/Tests/WatchCoreTests/WorkoutJournalTests.swift (nuovo)
apps/mobile/targets/watch/Core/Tests/WatchCoreTests/WatchSportsTests.swift
```

Nessuna dipendenza nuova. Nessun file di #1798 (Live Activity:
`modules/live-activity/**`, `targets/live-activity/**`, `liveActivity.ts`,
`useFreeRun.ts`, `RunDashboard.tsx`, `runTiles/liveTiles.ts`). Nessun file
di TASK-585 (`watchRun.ts`, `watchRuns.ts`, `useWatchRuns.ts`,
`watchLeftovers.ts`). **Conflitto con TASK-587** (W2: B1 messaggi ogni 5 s,
B3 media del battito, D VoiceOver): tocca anch'esso
`WorkoutManager.swift` e `PhoneLink.swift` → domanda 2.
`targets/watch/**` non sposta l'impronta: le PR con `App/*.swift` in
bozza fino al turno di compilazione del Coordinatore; la parte JS di B
(`useWatch.ts`, `watchLink.ts`) va con la build in cui esce B.

## Fuori scope

- B1–B3, D, F1 della lettura (TASK-587), C1–C4 (#1798), permessi iOS del
  telefono (TASK-591).
- **Per TASK-527 (Wear), la passa il Coordinatore**: Wear ignora `at` nei
  comandi del telefono (`WorkoutController.kt:165-199`); serve lo stesso
  controllo d'età (`at` prima di `startedAtMs − 5000` → ignorato) prima
  che il telefono possa rimandare in coda «end» anche su Android. Qui il
  ripiego resta solo iOS. L'outbox su Wear non serve: Wear manda la
  traccia in modo sincrono a END.
- Il mirroring della sessione verso il telefono
  (`startMirroringToCompanionDevice`): è B1, TASK-587.
- Togliere le mitigazioni JS di TASK-585.
- Testi nuovi o schermate nuove sull'orologio.

## La parte JS di B regge col binario vecchio?

**No: resta in bozza con B, nello stesso taglio.** Il ripiego del
telefono rimanda «end» con `transferUserInfo`, che può arrivare in
ritardo; un orologio con la build di oggi ignora `at`
(`WorkoutManager.swift:288-318`) e un «end» arrivato tardi chiuderebbe
l'allenamento **successivo**. Il telefono non sa quale build ha
l'orologio (nessun campo di versione nei messaggi), e un OTA sul runtime
di oggi girerebbe con l'app dell'orologio di oggi. Il solo cambio di
`watchLink.ts` (`send` che dice se è riuscito) è innocuo ma senza effetto
da solo: va con B.

## Domande per il Coordinatore (risposte 2026-12-08)

Risposte: 1 ADR-0457, voce intera sul ramo docs; 2 sì, 586 A prima, 587
dopo su `WorkoutManager.swift` e `PhoneLink.swift` (lo dice il
Coordinatore alla 587); 3 scelta dell'utente, la chiede questo task
arrivato a C, senza sì solo ripiego GPS, avvisare 591 e App Privacy;
4 `TASK-527.md` non si tocca: riga in «Fuori scope», la passa il
Coordinatore; 5 ordine ok, taglio non in calendario. Via al codice di A in
bozza; in locale solo `swift test` di WatchCore con carico a 5 minuti
< 15; niente xcodebuild né simulatore.

1. **ADR**: le scelte (record per allenamento, una traccia sola, ripiego a
   30 s, outbox in Application Support con 14 giorni/50 file, età dei
   comandi a 5 s, ripiego GPS a 60 s, diario per il recupero) sono
   tecniche. Proposta: **una** voce in DECISIONS col numero che dai tu
   (precisazione di ADR-0314), scritta con la parte A.
2. **Conflitto con TASK-587** su `WorkoutManager.swift` e `PhoneLink.swift`.
   Proposta: 586 A prima (dati persi > batteria), 587 dopo, unendo `main`;
   oppure 587 prende solo `MuWWatchApp.swift`/`LiveMapView.swift`
   (VoiceOver, mappe) finché 586 A–B non sono in `main`.
3. **Parte C, permesso nuovo**: aggiungere `distanceWheelchair` fa
   comparire una riga in più («Distanza in carrozzina») nel foglio di
   Salute a chi apre l'orologio dopo la build. È visibile all'utente.
   Proposta: chiederlo all'utente insieme alla build; senza sì, C fa solo
   il ripiego GPS (copre anche la carrozzina, senza distanza in Salute).
4. **A7 su Wear**: il ripiego «end» del telefono solo per iOS, e un task
   (o una riga in TASK-527) per l'età dei comandi su Wear? Proposta: sì,
   solo iOS qui; riga a TASK-527.
5. **Ordine e taglio**: A da sola basta per il prossimo taglio (S, un file
   più uno nuovo); B, C, D anche nello stesso taglio se c'è tempo, ognuna
   in una PR. Proposta: A e B nel prossimo taglio, C dopo la prova al
   polso, D nel taglio dopo.

## Esito

*(a fine task)*
