# TASK-585 — Orologio: gli allenamenti non si mescolano e non si perdono (lato JS, OTA)

**Stato**: Done — A #2185 (1651c8f9), B #2190 (9359f552), 2026-12-07; restano OTA 40 e prova sul telefono
**Fase**: scan 2026-12-05 sera, gruppo W1a · **Branch**: A `fix/TASK-585-watch-runs-ota`, B `fix/TASK-585-b-watch-leftovers` · **ADR**: ADR-0455

## Obiettivo

Un allenamento dell'Apple Watch senza GPS (palestra, stretching, yoga)
registrato dopo una corsa arriva al telefono **senza** la linea e le pause
della corsa, e un allenamento che il telefono non riesce a salvare **non**
viene cancellato. Solo JS, esce con un OTA; la correzione nativa
(`WorkoutManager.swift`, A1/A2/A5) è TASK-586.

## Contesto da leggere

- Scan: `out/scan-2026-12-05-sera/PROPOSTE.md` gruppo W1;
  `out/scan-2026-12-05-sera/lettura/watch-nativo.md` §A1, §A5, §G (non in git).
- `docs/tasks/TASK-370.md` parte B3c2 (la scheda «Avviso e scheda»).
- Codice: `apps/mobile/src/watch/watchRun.ts`, `watchRuns.ts`,
  `useWatchRuns.ts`, `watchLink.ts` (`WatchFiles`).

## Riletto su `origin/main` 534e4bd3 (2026-12-07)

Le righe dello scan (lette su dab1ea56) sono ancora giuste.

- **A1, telefono**: `watchRun.ts:33-55` `trackOf` mette in fila tutte le fix e
  le pause del file senza guardare `startedAtMs`. Sull'orologio
  `WorkoutManager.swift:180-184` azzera il registratore solo se `sport.gps`,
  e `apply(.pause/.resume)` (`:349-353`) scrive le pause nel log anche per gli
  sport senza GPS: il file di una palestra dopo una corsa porta la linea della
  corsa e le pause di tutti gli allenamenti al chiuso successivi.
- Tutto ciò che viene da allenamenti precedenti ha tempi **prima** dello
  `startedAtMs` del nuovo: l'orologio fissa `startedAtMs` in `start()`
  (`:176`, prima del conto alla rovescia) e registra fix solo dopo
  (`recorder.start()` in `countdownDone`, `:328`); le pause vecchie finiscono
  prima della fine dell'allenamento vecchio. Wear azzera il log a ogni start
  (`WorkoutController.kt:106`) e fissa `startedAtMs` prima di registrare
  (`:123`, fix solo in fase RUNNING, `:215`): per Wear il filtro non toglie
  niente.
- I file di prova condivisi (`targets/watch/Core/Fixtures/tracks.json`) e
  `north()` di `watchRun.test.ts` hanno tutte le fix e le pause dentro
  `[startedAtMs, endedAtMs]`: i test di oggi non cambiano.
- **G1**: `watchRuns.ts:165-169`: `doors.remove(file.url)` e
  `files.done(file.id)` girano anche quando `doors.store.save(next)` dà
  `false` → l'allenamento è perso.
- **Coda dei file, emerso rileggendo** (conta per G1):
  - Android (`WearFiles.kt`): la coda è su disco (`wear-link-files.json`); un
    file senza `done` torna alla prossima apertura dell'app → ritentativo
    gratis.
  - iOS (`react-native-watch-connectivity` 2.0.0, `WatchConnectivity.mm`):
    la coda è **solo in memoria** e `getQueuedFiles` la svuota appena letta
    (`:300-304`). Il file resta in `Documents/FilesReceived/workout-<startedAtMs>.json`
    (nome dato da `PhoneLink.swift:64`), ma nessuno lo rilegge: senza altro,
    su iOS «non cancellare» salva il file ma non l'allenamento.
  - Stesso buco, già oggi e senza errori di scrittura: un file arrivato con
    l'app in background e mai ascoltato dal JS (app chiusa dal sistema prima
    dell'apertura) resta in `FilesReceived/` e la coda in memoria va persa.
  - Il modulo iOS copia con `copyItemAtPath`, che fallisce se il file c'è già:
    un file lasciato lì blocca un secondo invio con lo stesso nome (la traccia
    doppia di A5), che arriva come evento d'errore e non viene tenuto.

## Cosa fare

**Parte A — il filtro e il «non cancellare» (lo scope dato)**

1. `watchRun.ts` `trackOf`: scartare le fix con `timeMs < startedAtMs` e le
   pause con `toMs <= startedAtMs` prima di metterle in fila. Solo il limite
   basso: è quello che separa l'allenamento vecchio; un limite alto su
   `endedAtMs` (che l'orologio prende dalla fine della sessione di Salute)
   rischierebbe di togliere l'ultima fix di una corsa buona e A1 non lo
   chiede. Nessun margine: le fix vere arrivano dopo il conto alla rovescia.
   Una fix in cache di CoreLocation con tempo prima dello start non entra più:
   è giusto così (non è dell'allenamento).
2. `watchRuns.ts` `receiveWatchFile`: `remove` e `done` solo se il file non è
   una traccia, non si legge, o è stato tenuto (`kept`). Se `save` fallisce:
   file lasciato dov'è, niente `done`, niente avviso, ritorna `false`.
   Commento che dice cosa succede dopo per piattaforma (Android: torna alla
   prossima apertura; iOS: vedi parte B).

**Parte B — sì del Coordinatore (2026-12-07): seconda PR, dopo che A è in main**

3. Su iOS riprendere i file rimasti in `FilesReceived/`: a ogni `listen`
   (apertura dell'app), dopo la coda, elencare `Documents/FilesReceived/*.json`
   con `expo-file-system` (già dipendenza) e passare ognuno a
   `receiveWatchFile` con id = nome del file. File nuovi
   `apps/mobile/src/watch/watchLeftovers.ts` (+ test) e una riga in
   `useWatchRuns.ts`. Copre G1 su iOS e il buco dell'app chiusa in
   background.
4. Insieme (domanda 2): in `receiveWatchFile` un allenamento con la stessa
   coppia `activity + startedAtMs` di uno già in attesa lo **sostituisce**
   (mitigazione OTA di A5, già in §G2 dello scan). Serve anche alla parte B:
   lo stesso file ripreso con un id diverso non deve comparire due volte.

## Test da aggiungere (deterministici, `jest`, solo i file toccati + `tsc`)

`watchRun.test.ts`
- **Stessi numeri**: per ognuna delle tracce valide di `tracks.json` e per
  `north(n)` con e senza pause, `trackOf(t)` è identico (`toEqual`) a quello
  di oggi. Prova: si salva in un fixture JSON l'uscita di `trackOf` calcolata
  su `main` prima della modifica e si confronta dopo.
- Palestra dopo una corsa: `activity: "gym"`, `startedAtMs = T`, fix e
  pause tutte prima di `T` → `trackOf` dà `emptyTrack()`; `watchRunOf` dà una
  corsa libera con la traccia vuota.
- Misto: fix e una pausa prima di `T`, fix dopo `T` → restano solo quelle
  dopo, i metri sono quelli delle sole fix nuove, nessuna pausa.
- Bordo: una fix con `timeMs === startedAtMs` resta; una pausa con
  `toMs === startedAtMs` va via.

`watchRuns.test.tsx`
- Salvataggio fallito (`store.save` → `false`): `remove` e `done` non
  chiamati, niente `notify`, ritorna `false`, la lista resta com'era.
- Restano verdi i test di oggi: file non traccia o illeggibile → tolto e
  `done`; traccia tenuta → tolta, `done`, avviso.
- (Parte B) `watchLeftovers.test.ts`: con un elenco finto di file, ognuno va
  a `receiveWatchFile`; una cartella che non c'è o non si legge non lancia.
- (Domanda 2) Due file con la stessa `activity + startedAtMs` → ne resta uno,
  il più nuovo; stessa `startedAtMs` e sport diverso → restano tutti e due.

## Criteri di accettazione

- [ ] Una palestra/stretching/yoga dopo una corsa arriva senza linea né pause
      (test «palestra dopo una corsa»).
- [ ] Le tracce di oggi danno gli stessi numeri (test «stessi numeri»).
- [ ] Con `save` fallito il file non è cancellato né dato per fatto.
- [ ] (Se parte B) un file rimasto in `FilesReceived/` diventa un allenamento
      in attesa all'apertura dopo.
- [ ] `tsc` e i test toccati verdi in locale; CI verde.

## File toccati

```
apps/mobile/src/watch/watchRun.ts
apps/mobile/src/watch/watchRun.test.ts
apps/mobile/src/watch/watchRuns.ts
apps/mobile/src/watch/watchRuns.test.tsx
apps/mobile/src/watch/__fixtures__/trackOfSameNumbers.json   (nuovo)
# parte B (PR #2190):
apps/mobile/src/watch/watchLeftovers.ts                       (nuovo)
apps/mobile/src/watch/watchLeftovers.test.ts                  (nuovo)
apps/mobile/src/watch/useWatchRuns.ts
apps/mobile/src/watch/watchRuns.ts                            (dedup, elenco cartella)
apps/mobile/src/watch/watchRuns.test.tsx
apps/mobile/src/watch/watchRunsOwner.test.ts                  (sì del Coordinatore 2026-12-08)
```

`watchRunsOwner.test.ts`: solo il finto `read`, che dà a ogni file uno
`startedAtMs` suo. I file finti erano copie dello stesso allenamento e,
con la dedup, ne sarebbe rimasta una sola. Nessun codice di produzione.

Nessun file nativo, nessuna dipendenza nuova. Nessuna PR aperta tocca
`src/watch/` (controllato il 2026-12-07; #1798 Live Activity no).

## Fuori scope

- Qualsiasi file Swift/Kotlin: A1/A2/A5 nativi sono TASK-586, A4/A7/A6/A3
  dopo (W1b), al taglio nativo.
- Ritentativi lato orologio, outbox delle tracce (A4).
- Un limite alto su `endedAtMs` in `trackOf`.
- Cambiare la scheda o i testi dell'avviso.

## Parte B: come si prova senza un orologio vero

- `watchLeftovers.test.ts`: una cartella finta (porta `list` nei `doors`)
  con i file rimasti come li scrive l'orologio
  (`workout-<startedAtMs>.json`, contenuto da `tracks.json`): ognuno
  diventa un allenamento in attesa; un file non leggibile o non traccia è
  tolto; una cartella che non c'è non lancia; aprire due volte non crea
  doppioni.
- `watchRuns.test.tsx`: lo stesso allenamento arrivato due volte (coda e
  cartella, o la traccia doppia di A5) resta uno, il più nuovo.
- Nessun testo nuovo per l'utente: l'avviso e la scheda sono quelli di
  oggi.

**Da provare sul telefono dell'utente** (dopo l'OTA): una corsa con
l'orologio, poi una palestra → la palestra arriva senza linea; un
allenamento finito con l'app del telefono chiusa → all'apertura c'è la
scheda; il secondo allenamento dopo una sessione chiusa dal sistema (se
capita) compare una volta sola.

## Domande per il Coordinatore (risposte 2026-12-07)

Risposte: 1 sì, in una seconda PR dopo A; 2 sì, dentro la PR di B;
3 ADR-0455, voce breve su questo ramo.


1. **Parte B (ripresa dei file rimasti su iOS)**: rientra in 585? Senza,
   il punto 2 su iOS lascia il file su disco ma l'allenamento non torna.
   Proposta: sì, nella stessa PR (JS, OTA, file nuovi + una riga in
   `useWatchRuns.ts`).
2. **Dedup `activity + startedAtMs`** (mitigazione A5 di §G2): dentro 585?
   Proposta: sì, va con la parte B; se la parte B è no, resta fuori.
3. **ADR**: le scelte (solo limite basso, niente margine; ripresa della
   cartella) sono tecniche. Proposta: una voce breve in DECISIONS col numero
   che dai tu, oppure nessuna ADR e solo questo file.

## Esito

Fatto il 2026-12-07 (ADR-0455). A #2185: `trackOf` tiene solo ciò che
viene da `startedAtMs` in poi (stessi numeri per le tracce di oggi), un
allenamento che non si salva lascia il file. B #2190: su iPhone i file
`workout-<n>.json` rimasti in `FilesReceived/` si rileggono a ogni
apertura; stessa attività e stesso inizio entrano una volta sola, con una
sola notifica. Restano l'OTA 40 (Coordinatore) e la prova sul telefono
dell'utente: una palestra dopo una corsa arriva senza linea; un allenamento
finito con l'app chiusa compare alla riapertura. La correzione nativa di
A1/A2/A5 è TASK-586.
