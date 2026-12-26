# TASK-630 — «My setup»: una nota fissa per ogni esercizio della palestra

**Stato**: In corso · parte 0 chiusa il 2026-12-21; A (#2392) e B (#2596),
accese solo nell'app di prova; prossimo: la prova, poi C
**Fase**: 5 · **Branch**: `docs/TASK-630-part-0` (spinto senza PR, nel
lotto del Coordinatore); il codice in `feat/TASK-630-a-my-setup`
**ADR**: nessuna nuova (scelta 4: solo sul telefono; segue ADR-0398, la
modalità Allenamento, e i dati sul telefono per account di TASK-566)
**Dimensione**: S · **Migrazione**: nessuna · **Server, motore, nativo**:
nessuno · **Privacy**: nessuna frase se resta sul telefono · **Esce
con**: un OTA (A spenta), poi l'accensione col sì dell'utente

## Obiettivo

Su ogni esercizio della palestra una riga dell'utente, scritta una volta
(«Seat 4 · pin 6 · narrow grip»), che compare durante l'allenamento e
nello storico dell'esercizio, e si cambia con un tocco. Chi va in
palestra regola ogni volta sedile, schienale e fermi delle macchine e se
li scorda; oggi lo scrive nelle note del telefono. Con TASK-618 le
macchine sono disegnate: la regolazione è il pezzo che manca.

## Da dove viene

Studio del 2026-12-21 (Pompo, local_bc1a9101), voce 3 («Palestra — «Le
mie regolazioni»: una nota fissa per esercizio»), scelta dall'utente il
2026-12-21 («Sì, tutte»); numero dal Coordinatore (fork 7).

## Paletti (dallo studio, non si discutono)

- La nota è **dell'utente**: MuW non la propone, non la riempie e non la
  corregge (niente AI).
- **Mai nel Feed** né nel post della palestra (TASK-620), né nella foto
  da condividere: è un appunto per sé.
- Nessuna dipendenza nuova.

## Cosa c'è oggi (letto su `origin/main` 24878696, 2026-12-21)

- `gym/ExerciseHistoryPage.tsx`: «History» di un esercizio (TASK-483 B);
  titolo = nome dell'esercizio, sotto «History». La usano tre schermate:
  `gym/WorkoutScreen.tsx` (durante l'allenamento), `gym/ExerciseGuide.tsx`
  (la guida dell'esercizio) e `trainingmode/TrainingWorkoutsPage.tsx`.
  Una riga messa qui compare in tutte e tre senza toccarle.
- Un esercizio si riconosce dalla sua chiave del catalogo
  (`exercise.key`, es. `bench_press`), la stessa che lo storico manda
  all'API. (`gym/gymKey.ts`, citato nello studio, è la chiave di un
  **allenamento**, non di un esercizio: non serve.)
- Dati sul telefono per account: `storage/ownedKept.ts` (TASK-566), usato
  da `body/weighIns.ts`, `ski/dayNotesStore.ts`, `air/logbookData.ts`…;
  un altro account sullo stesso telefono non li vede. `gym/barSetup.ts`
  (TASK-623 A) tiene invece un file unico per il telefono.
- «Scarica i miei dati» legge solo il server: quello che sta solo sul
  telefono non c'è (come il diario di «Nutrition», TASK-629).
- Nessuna nota dell'utente per esercizio nel codice (i `note:` in `gym/`
  sono stili); nessuna PR, branch o sessione «exercise note» / «my setup»
  (controllo dello studio e di questa parte 0, 2026-12-21).

## File occupati da altri (2026-12-21)

- `gym/WorkoutScreen.tsx`: TASK-633 A (#2386, bozza, barra
  dell'allenamento) e TASK-613 (superserie, in coda). **La riga
  nell'allenamento in corso (parte B) parte solo dopo 613 e 633 in
  `main`**, con l'ordine dal Coordinatore.
- `gym/SetFields.tsx`: TASK-623 A, poi 613 — non serve a questo task.
- `gym/ExerciseList.tsx`, `GymFeedSummary.tsx`: TASK-620 B — non serve.
- `gym/moves.ts`, `ExerciseFigure.tsx`: TASK-618 — non serve.
- `gym/ExerciseHistoryPage.tsx`: in nessuna PR aperta né task in corso
  (controllato il 2026-12-21: 618, 619, 620, 621, 623, 633 non lo
  elencano).

## Le parti

- **0** — questo file: scelte di prodotto e testi approvati dall'utente.
- **A** — la nota sul telefono (file nuovo) e la riga in cima a
  «History», dietro un interruttore spento. Non tocca file di altri.
- **B** — la riga sotto il nome durante l'allenamento in corso
  (`WorkoutScreen.tsx`), dopo 613 e 633.
- **C** — l'accensione, col sì dell'utente, dopo la sua prova; poi OTA.

## File toccati

Parte 0: `docs/tasks/TASK-630.md` (nuovo).

Parte A (lista approvata dal Coordinatore il 2026-12-21, con `phoneOwners.ts` a turno come 624 A):

```
apps/mobile/src/gym/exerciseSetup.ts            (nuovo: le note per chiave, per account)
apps/mobile/src/gym/exerciseSetup.test.ts       (nuovo)
apps/mobile/src/gym/exerciseSetupOn.ts          (nuovo: interruttore, spento)
apps/mobile/src/gym/ExerciseSetupLine.tsx       (nuovo: la riga + il foglio per scriverla)
apps/mobile/src/gym/ExerciseSetupLine.test.tsx  (nuovo)
apps/mobile/src/gym/ExerciseHistoryPage.tsx     (la riga sotto il titolo)
apps/mobile/src/account/phoneOwners.ts          (il file nuovo si cancella con l'account; file a turno: «turno phoneOwners» al Coordinatore)
apps/mobile/src/account/phoneOwnersSetup.test.ts (nuovo, come phoneOwnersLogbook.test.ts)
apps/mobile/src/i18n/{it,de,fr,es}.ts           (testi approvati, al turno i18n)
```

Parte B: `apps/mobile/src/gym/WorkoutScreen.tsx` (+ il suo test), lista
esatta con B.

## Scelte

1. **Dove** (utente, 2026-12-21: «Sì, così»): una riga grigia sotto il
   nome dell'esercizio, in «History» (A) e durante l'allenamento in corso
   (B); vuota mostra l'invito «My setup»; un tocco apre un piccolo foglio
   con un campo solo per scriverla o cambiarla. Mai nel Feed, nel post né
   nella foto da condividere.
2. **Lunghezza** (utente, 2026-12-21: «Sì, 80»): al massimo 80
   caratteri, mostrati al più su due righe; più lunga sulla riga finisce
   con «…», intera nel foglio al tocco.
3. **Per esercizio** (utente, 2026-12-21: «Sì, una sola»): una nota per
   esercizio (chiave del catalogo), la stessa in ogni palestra; niente
   scelta della palestra nell'allenamento.
4. **Solo sul telefono** (utente, 2026-12-21: «Sì, solo telefono»): per
   account (`ownedKept`), cancellata con l'account (`phoneOwners.ts`);
   niente server, niente «Scarica i miei dati», nessuna frase di privacy,
   nessuna ADR; un telefono nuovo parte senza note.

## Testi

Approvati dall'utente il 2026-12-21 («Sì, approvo»).

| en | it | de | fr | es |
|---|---|---|---|---|
| My setup | Le mie regolazioni | Meine Einstellungen | Mes réglages | Mis ajustes |
| e.g. Seat 4 · narrow grip | es. Sedile 4 · presa stretta | z. B. Sitz 4 · enger Griff | ex. Siège 4 · prise serrée | p. ej. Asiento 4 · agarre estrecho |
| Change my setup | Cambia le mie regolazioni | Meine Einstellungen ändern | Modifier mes réglages | Cambiar mis ajustes |

Già nell'app e riusati: «Save», «Cancel», «Clear», «Only on this phone:
nobody else sees it.».

## Decise dall'agente su delega dell'utente

- La nota si lega alla chiave del catalogo dell'esercizio, non al nome
  tradotto: cambiando lingua resta la stessa.
- Il file della parte A è per account (`ownedKept`, come le pesate e le
  note dello sci), non per telefono come `barSetup.ts`: è uno scritto
  dell'utente, un altro account sullo stesso telefono non deve vederlo.
- La riga va in `ExerciseHistoryPage.tsx` e non nelle tre schermate che
  la aprono: un solo file toccato, nessun file di altri.

## Criteri di accettazione (parte A)

- Con l'interruttore spento nulla cambia (test).
- Acceso: la riga compare sotto il titolo di «History»; vuota mostra
  l'invito a scriverla; scritta e salvata resta dopo la chiusura
  dell'app e per quell'esercizio soltanto; un altro account non la vede;
  una nota vuota si cancella (test deterministici).
- La nota non compare nel Feed, nel post né nella foto da condividere.
- `ExerciseHistoryPage.test.tsx` resta verde; guardie dei testi
  (`textGuards`, `noHandFontSize`…) verdi.

## Dove si riparte (parte B)

- Condizioni: TASK-613 (parte dell'app) e TASK-633 A in `main`, turno su
  `gym/WorkoutScreen.tsx` dal Coordinatore.
- Branch `feat/TASK-630-b-workout-line` da `origin/main`.
- Sotto il nome dell'esercizio in corso (vicino a «Last time»),
  `<ExerciseSetupLine setupKey={historyKey(entry)} />`: la chiave è
  quella di `historyKey`, la stessa che A ricava dalla storia
  (`setupKeyOf`), così la nota è una sola.
- Nessun testo nuovo, nessun file a turno oltre a `WorkoutScreen.tsx` (+ il
  suo test); l'interruttore resta `exerciseSetupOn.ts`.

## Esito

- 2026-12-21: parte 0 chiusa (scelte 1–4 e testi approvati).
- 2026-12-22: parte A = #2392 in `main` (50f22f2b), interruttore spento; `phoneOwners` e i18n usati ai loro turni. Prossimo: C (accensione) col sì dell'utente dopo la sua prova, poi OTA.
- 2026-12-27: parte B = #2596, la riga sotto il nome durante l'allenamento,
  anche la prima volta e senza rete; accesa solo nell'app di prova (delega
  dell'utente). La parte app di 613 non è iniziata: chi la fa tiene la riga.
