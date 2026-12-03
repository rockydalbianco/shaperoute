# TASK-511 — L'allenamento in palestra dal vivo e la sua fine

**Stato**: Done · 2026-12-04 · A #1618, B #1922; restano l'OTA e la prova
sul telefono
**Fase**: 5 · **Branch**: `feat/TASK-511-a-live`, `feat/TASK-511-b-end`
**Filone**: Allenamento (cornice del 2026-11-26) · numero dal Coordinatore
il 2026-11-23
**ADR**: nessuno nuovo; ADR-0327, aggiunta (TASK-511)
**Dipende da**: TASK-385 (la palestra, ADR-0327), TASK-483 B (l'ultima
volta nelle caselle), TASK-491 C («Next time»)

## Obiettivo

Nella prova al simulatore del 2026-11-23 (`out/prova-app-2026-11-23/
PROPOSTE.md`, U8 e U9, schermate s23–s25):

- **U8**: il cronometro parte a «Inizia l'allenamento», mentre si sceglie
  ancora il primo esercizio (0:33 prima della prima serie); ripetizioni e
  peso sono caselle vuote da scrivere; toccando «Stop» i pulsanti saltano
  per far posto a «Tieni premuto per fermare».
- **U9**: a fine allenamento arriva subito il modulo del post, senza un
  riepilogo; con zero serie il pulsante giallo resta «Salva».

## Le scelte dell'utente (2026-11-26)

1. **Cronometro**: «Al primo esercizio». Parte quando si sceglie il primo
   esercizio; prima resta 0:00 con «Starts with the first exercise». Con
   una scheda il primo esercizio c'è già: parte subito, come ora.
2. **Serie**: «− e + accanto». Ogni casella ha − e + ai lati
   (ripetizioni di 1, peso di 2,5 kg o 5 lb) e resta scrivibile. Senza
   scheda né volta prima: 10 ripetizioni, peso vuoto.
3. **Riepilogo**: «Riquadro in cima». Sopra il modulo del post, nella
   stessa pagina: l'omino coi muscoli lavorati, gli esercizi raggruppati
   («Bench press · 3 × 10 · 60 kg», si toccano per correggere), serie e
   kg totali, «Next time».
4. **Zero serie**: «Giallo su "+ Exercise"». Una riga «No sets logged»;
   il giallo passa a «+ Exercise»; «Save» resta, grigio, e salva solo tempo
   e kcal (un corso, per esempio).

Deciso dall'agente su delega: «Stop» non sposta più niente. La scritta
sotto il pulsante ha una larghezza fissa e va a capo; vale per corsa,
piscina e palestra, che usano lo stesso `HoldButton`.

## Le parti

- **A — Dal vivo** (U8): il cronometro, − e +, «Stop» fermo.
  - `workout.ts`: `chooseExercise` del primo esercizio, senza serie e prima
    della fine, rimette l'inizio (`startedMs`, `lastActiveMs`) a quel
    momento e toglie le pause di prima.
  - `WorkoutScreen.tsx`: senza esercizio 0:00 e «Starts with the first
    exercise».
  - `SetFields.tsx`: − e + per ogni campo con un passo (ripetizioni,
    peso, piani, livello; il tempo di 5 s, la distanza no); le stesse
    caselle in `GymEnd` e `SessionEditor`.
  - Le 10 ripetizioni di partenza in `startTexts`.
  - `screens/HoldButton.tsx`: la scritta a larghezza fissa.
- **B — La fine** (U9): `GymEndSummary.tsx` (nuovo) col riquadro; in
  `GymEnd.tsx` il riquadro al posto del conteggio e delle righe, e il caso
  zero serie.

## Testi nuovi (inglese; le traduzioni in it, de, fr, es)

- «Starts with the first exercise» — «Parte col primo esercizio»
- «No sets logged» — «Nessuna serie segnata»
- «{load} lifted» — «{load} sollevati»
- «Less {field}» / «More {field}» (solo per VoiceOver) — «{field}: meno» /
  «{field}: più»

## Criteri di accettazione

- [x] Il cronometro segna 0:00 finché non si sceglie il primo esercizio,
      poi parte da lì; con una scheda parte subito; un esercizio aggiunto a
      fine allenamento non lo tocca (`workout` test).
- [x] − e + cambiano il valore del passo giusto, mai sotto zero, e la
      casella resta scrivibile; la prima volta 10 ripetizioni.
- [x] Toccando «Stop» né «Pause» né «Stop» cambiano posto (corsa, piscina,
      palestra).
- [x] La fine mostra il riquadro con omino, esercizi raggruppati e totali;
      un esercizio toccato si corregge come prima.
- [x] Con zero serie: «No sets logged», giallo su «+ Exercise», «Save»
      grigio e funzionante.
- [x] Testi in cinque lingue; test toccati, `tsc` ed `eslint` verdi; la
      suite intera in CI. Niente di nativo, niente sul server.

## File toccati (confermati dal Coordinatore)

```
A (#1618)
apps/mobile/src/gym/workout.ts, workout.test.ts, gymHealth.test.ts
apps/mobile/src/gym/WorkoutScreen.tsx
apps/mobile/src/gym/SetFields.tsx
apps/mobile/src/gym/WorkoutLive.test.tsx           (nuovo)
apps/mobile/src/gym/WorkoutHistory.test.tsx        (10 ripetizioni)
apps/mobile/src/screens/HoldButton.tsx              (solo lo stile)
apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts
docs/tasks/TASK-511.md                              (nuovo)
B (#1922)
apps/mobile/src/gym/GymEnd.tsx
apps/mobile/src/gym/GymEndSummary.tsx, GymEndSummary.test.tsx (nuovi)
apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts
apps/mobile/__tests__/AppGymEndSignedOut.test.tsx  (il conteggio nel riquadro)
documenti (ramo docs/TASK-511-closing)
docs/tasks/TASK-511.md, docs/DECISIONS.md, docs/archive/COMPLETATI.md
```

## Diario

- **2026-11-26** — Task dato dal Coordinatore (fork 3). Parte 0: quattro
  domande all'utente, tutte con la proposta dell'agente.
- **2026-11-26** — Il Coordinatore divide in due PR: A subito, B dopo la
  parte I di TASK-489 (che tocca anche `GymEnd.tsx`). A scritta e provata
  al simulatore (foto a1–a4, b1–b2 in `out/TASK-511/sim/`). L'utente approva
  i testi («Sì, approvo») e, finito senza nessun esercizio, il tempo da
  «Inizia» («Sì, così»).
- **2026-11-27** — A (#1618) in main dopo l'OTA 27 (scelta dell'utente: OTA
  27 senza la palestra nuova).
- **2026-12-04** — B ripresa col via del Coordinatore: main unita senza
  conflitti (dopo 489, 466 C2, 523 G1, 549 E, 523 C2), schermata uguale a
  quella approvata, test toccati verdi; #1922 «pronta», la unisce il
  Coordinatore a CI verde.

## Esito

Fatto il 2026-12-04: cronometro al primo esercizio, − e + accanto alle
caselle, «Stop» fermo (A); riquadro di riepilogo sopra il post e il caso
zero serie (B). ADR-0327, aggiunta (TASK-511). Restano l'OTA dopo il merge
di #1922 (lo pubblica il Coordinatore) e la prova dell'utente sul telefono.
