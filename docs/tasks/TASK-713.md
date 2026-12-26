# TASK-713 — L'orologio fermo sul riepilogo ascolta il telefono

**Stato**: In corso
**Fase**: 3 · **Branch**: parte A in main (PR #2580, 2026-12-26, `3b51971e`); parte B da aprire

## Obiettivo

Chi finisce un allenamento, abbassa il polso senza toccare «Done» e fa partire
il successivo dal telefono lo trova anche al polso. Prima l'orologio, fermo sul
riepilogo, lo ignorava: niente battito, niente sullo schermo, nessun avviso.
C'è già nella 1.2.2. Dalla revisione del codice del 2026-12-25 (voce 22 di
`out/scan-2026-12-25-codice/PROPOSTE.md`, rapporto `native-webview.md` W2);
Luca ha detto «Sì, passale» alle correzioni native della revisione. Entra nel
taglio 1.3.0, subito dopo #2203. Nessun ADR (Coordinatore, 2026-12-26).

## Contesto da leggere

- `apps/mobile/targets/watch/App/WorkoutManager.swift`: `receive`, `wake`,
  `done`, `close`
- `apps/mobile/targets/watch/Core/Sources/WatchCore/SummaryLeave.swift`: la
  regola, pura
- `apps/mobile/src/watch/useWatch.ts`: il telefono manda l'avvio due volte

## La regola

- Solo per gli avvii del telefono (il messaggio di avvio e il risveglio di
  Apple): con la fase `finished` l'orologio lascia il riepilogo (`done()`) e
  poi parte. Col messaggio di avvio, solo se lo sport c'è sull'orologio:
  altrimenti non partirebbe niente e il riepilogo resta. `start`, che serve anche ai tocchi al polso, non cambia.
- Un avvio mandato prima della fine dell'allenamento sul riepilogo è una copia
  vecchia arrivata in ritardo: il riepilogo resta e non parte niente. Margine
  di 5 s fra i due orologi, come `CLOCK_SLACK_MS` del telefono. Un orologio
  sfasato più del margine lascia solo il comportamento di prima, e solo per un
  avvio mandato a pochi secondi dalla fine.
- Il riepilogo si lascia **prima** di `updates.heard`: `done()` ferma gli
  aggiornamenti al telefono, e l'avvio sentito dopo li fa ripartire.
- Niente va perso: alla fine (`close`) registrazione, sessione e builder escono
  dall'allenamento sullo schermo e la traccia parte da `endings` quando Apple
  Health risponde (TASK-586 A2). `done()` azzera solo `workout` e `sport`.

## Cosa fare

1. **Parte A (PR #2580, in main; arriva con la build 1.3.0)**: Apple Watch.
2. **Parte B (con la prossima build Android)**: la stessa guardia su Wear OS,
   `WorkoutController.start` chiamato per il telefono da `PhoneLink.kt`. Lì
   `sendTrack` legge lo stato di adesso: la traccia deve essere già partita
   prima di `done()` e del nuovo avvio.

## Criteri di accettazione

- [x] Test (`SummaryLeaveTests`): avvio nuovo sul riepilogo → lo lascia; avvio
      più vecchio della fine → resta; allenamento in corso → come prima.
- [x] `swift test` verde nel workflow «Watch».
- [x] Compilazione dell'orologio sul Mac (sessione di TASK-552 F6,
      2026-12-26): con main, #2203, #2577 e #2557, BUILD SUCCEEDED, 172 test.
      Nel simulatore: l'avvio nuovo lascia il riepilogo (risveglio di Apple e
      messaggio del telefono); un avvio di 10 minuti prima e uno sport che
      l'orologio non ha no; sei allenamenti di fila, sei file salvi. I
      messaggi del telefono erano imitati.
- [ ] Al polso, con Luca: «Finish», polso giù senza «Done», avvio dal
      telefono → l'orologio parte; sul telefono due allenamenti distinti e il
      primo intero, anche con l'avvio un secondo dopo «Finish».
- [ ] Parte B su Wear OS.

## File toccati

- `apps/mobile/targets/watch/App/WorkoutManager.swift`
- `apps/mobile/targets/watch/Core/Sources/WatchCore/SummaryLeave.swift` (nuovo)
- `apps/mobile/targets/watch/Core/Tests/WatchCoreTests/SummaryLeaveTests.swift` (nuovo)
- Parte B: `apps/mobile/targets/wear/app/src/main/kotlin/app/getmuw/wear/WorkoutController.kt`,
  `PhoneLink.kt` e i loro test

`WorkoutManager.swift` lo tocca anche TASK-586 D: chi entra per secondo unisce
main.

## Seguito

- La regola sta in un file suo e non in `CommandAge.swift` (#2203), che al
  momento della scrittura non era in main: nessuna dipendenza fra le due PR.
