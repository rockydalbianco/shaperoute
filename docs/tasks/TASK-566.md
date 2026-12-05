# TASK-566 — I dati che stanno solo sul telefono: salvataggi che non perdono la storia

**Stato**: Done · 2026-12-05 · **Esito**: parti A–F, C2 ed E2 in `main`
(#2032, #2037, #2040, #2048, #2050, #2054, #2063, #2068); restano l'OTA
(F nell'OTA 37) e la prova sul telefono
**Fase**: 5 · **Filone**: corsia piccola (scansione dei difetti del 2026-12-05)
**Branch**: parte 0 `docs/TASK-566-part-0` (senza PR, la raccoglie il
Coordinatore nel lotto docs); codice `fix/TASK-566-<parte>`, una PR a parte
**ADR**: nessuna voce nuova per ora: estende il rimedio di TASK-252
(`storage/keptList.ts`). Il nuovo `storage/keptValue.ts` è «deciso
dall'agente su delega dell'utente»; se il Coordinatore vuole una voce in
`DECISIONS.md`, il numero lo dà lui
**Numero**: dal Coordinatore (fork 4) il 2026-12-05
**Fonte**: `out/prova-app-2026-12-05/PROPOSTE.md`, gruppo 4 (G4-1, G4-2),
nel checkout principale; l'utente: «Sì, tutti e 6»
**Si incrocia con**: TASK-507 / ADR-0406 (i dati di ogni account),
TASK-489 (`nutrition/`, occupata), TASK-563 e TASK-564 (ricette),
TASK-541 B (`WeightPage`, `WeightGoalSheet`), TASK-549 (sci), TASK-531 e
TASK-548 (yoga)

## Obiettivo

Nessun salvataggio interrotto (app chiusa da iOS a metà, telefono pieno)
deve poter cancellare la storia di un utente. Oggi molti file del telefono
si scrivono con `file.create({ overwrite: true })` + `file.write(...)`: il
`create` svuota il file **prima** di riscriverlo; se il `write` non arriva,
il file resta vuoto, al caricamento il `catch` lo legge come «niente» e il
salvataggio dopo scrive sopra il vuoto. Niente è sul server: la storia è
persa per sempre.

In più (G4-2): un caricamento che scarta ciò che non riconosce fa perdere
dati al salvataggio dopo, e due file dello sci/yoga non sono per account.

## Cosa c'è nel codice (verificato il 2026-12-05 su `main` 9455b443)

Percorsi sotto `apps/mobile/src/`.

| Store | File su disco | Scrittura | Per account | A rischio |
|---|---|---|---|---|
| Pesate (+ obiettivo, traguardi) | `weigh-ins.json` | `body/weighIns.ts` `saveWeighIns` | sì (`ownedFile`) | **alto**: tutta la storia del peso |
| Profilo del corpo | `body.json` | `body/bodyProfile.ts` `saveBody` | sì | medio: 4 campi, si riscrivono a mano |
| Zone cardiache | `heart.json` | `body/heartZones.ts` `saveHeart` | sì | basso-medio: limiti fatti a mano |
| Diario del cibo | `nutrition-diary-AAAA-MM.json` (uno al mese) | `nutrition/nutritionStore.ts` `write` (via `saveDiaryMonth`) | **no** | **alto**: un mese di pasti a ogni scrittura |
| Cibi propri, piano, impostazioni, ricette cambiate | `nutrition-foods.json`, `nutrition-plan.json`, `nutrition-settings.json`, `nutrition-recipes.json` | stesso `write` di `nutritionStore.ts` | no | **alto** per i cibi propri (anche il contatore delle chiavi), medio gli altri |
| Elenco delle foto dei pasti | `nutrition-meal-photos.json` | `nutrition/photo/mealPhotoStore.ts` `put` | no | medio: perso l'elenco, le foto restano sul disco ma non si vedono più |
| Le foto dei pasti | `nutrition-photo-<giorno>-<pasto>-<ms>.jpg` | `nutrition/photo/mealPhotos.ts` `keepMealPhoto` | no | **no**: ogni foto è un file nuovo col suo nome; interrotta, manca solo quella foto |
| Lettura della foto in corso | `nutrition-photo-reading.json` | `nutrition/photo/photoReadings.ts` `savePhotoReading` | no | basso: una sola lettura in attesa |
| Sci: giornata in corso e giorni da mandare | `ski-day.json` | `ski/skiDayStore.ts` `save` | **no** | medio: i giorni salvati in attesa dell'API (`pending`) |
| Sci: voto e après-ski | `ski-notes.json` | `ski/dayNotesStore.ts` `write` | **no** | **alto**: le note di tutta la stagione, solo sul telefono (scelta dell'utente) |
| Progressi dei corsi yoga | `yoga-courses.json` | `yoga/courseProgress.ts` `keep` | **no** | medio: i giorni fatti di ogni corso |

Già al sicuro, fuori da questo task: le corse (`navigation/trackStore.ts`
scrive accanto e poi sposta sopra) e i ~70 file che usano già `keptList`.

**Il rimedio esistente non basta così com'è.** `keptList` (TASK-252) tiene
una **lista** in un file di `Paths.document` col suo nome. I file sopra sono
quasi tutti **oggetti**, e quelli del corpo stanno nel file **dell'account**
(`ownedFile`), non in uno col nome fisso. Serve lo stesso meccanismo per un
valore JSON qualsiasi in un `File` qualsiasi: prima la copia accanto
(`<file>.copy`), poi il file; leggendo, un file vuoto o rotto cede alla
copia; un valore «vuoto» cancella prima la copia, poi il file. Lo metto in
un **file nuovo**, `storage/keptValue.ts`, senza toccare `keptList.ts` (che
usano in 70).

```ts
export type KeptValue = {
  load(): unknown | null;          // null: né file né copia si leggono
  save(value: unknown | null): boolean; // null cancella; false: il telefono rifiuta
};
export function keptValue(fileOf: () => File, copyOf: () => File): KeptValue;
```

Per i file dell'account: `keptValue(() => ownedFile(N), () => ownedFile(N + COPY_SUFFIX))`.

### G4-2, i filtri al caricamento (riletti)

- `yoga/courseProgress.ts:39` (`progressFrom`): butta un corso che l'app non
  ha più e un `done` più grande dei giorni del corso. Un aggiornamento che
  accorcia o rinomina un corso cancella i progressi al primo salvataggio di
  un altro corso. Rimedio: al salvataggio si rimettono le voci non
  riconosciute così come erano; un `done` oltre i giorni si legge come
  «finito» invece di sparire.
- `body/*`, `ski/*`: i filtri tolgono solo valori impossibili (peso fuori
  30–300 kg, voto fuori 1–5): nessuna perdita realistica, si lasciano.
- `nutrition/*` (`diaryFrom`, `ownFoodsFrom`, `settingsFrom`…): il riesame si
  fa nella parte che tocca quei file (D), quando `nutrition/` è libera.

### G4-2, per account — scelta dell'utente

`yoga/courseProgress.ts` e `ski/dayNotesStore.ts` scrivono in un file solo
per il telefono. Lo stesso vale per `ski/skiDayStore.ts` (trovato rileggendo:
i giorni `pending` di A partono col token di B, come le condivisioni di
`dayNotesStore`). Renderli per account cambia cosa vede chi cambia account:
**lo decide l'utente**: il 2026-12-05 ha risposto «Sì, per account».
Proposta pronta: come il corpo e le pesate (ADR-0406), ogni account i suoi;
il file di oggi va al primo account che entra (`ownedFile` lo sposta da sé).

Nota per il Coordinatore, **fuori da questo task**: anche i file di
`nutrition/` non sono per account (il commento di `mealPhotos.ts` dice che
«restano dopo il logout»). È una scelta di prodotto di ADR-0397, non un
difetto di scrittura: se serve, un task a parte.

## Le parti (una famiglia per PR, ognuna col test che interrompe la scrittura)

Ogni test usa il finto `expo-file-system` di `keptList.test.ts` (un
insieme `failing`: il `write` lancia dopo che il `create` ha svuotato il
file) e prova: (1) scrittura interrotta → al caricamento la storia di prima;
(2) file vuoto o rotto con la copia buona → si legge la copia; (3) il file
di un'app vecchia senza copia si legge come prima.

| Parte | Cosa | File nuovi | File da cambiare | Quando |
|---|---|---|---|---|
| A | Il salvataggio sicuro per un valore | `storage/keptValue.ts`, `storage/keptValue.test.ts` | — | subito dopo il via |
| B | Corpo: pesate, profilo, zone | — | `body/weighIns.ts`, `body/bodyProfile.ts`, `body/heartZones.ts`, `body/weighIns.test.ts`, `body/bodyProfile.test.ts`, `body/heartZones.test.ts`, `account/phoneOwners.ts` (le copie dimenticate), `body/weighInsOwner.test.ts` | dopo A |
| C | Sci: note e giornata, scrittura sicura (il per account è C2) | — | `ski/dayNotesStore.ts`, `ski/skiDayStore.ts`, `ski/dayNotesStore.test.ts`, `ski/skiDayStore.test.ts`, e il solo `beforeEach` di `ski/DayChoices.test.tsx`, `ski/DayResort.test.tsx`, `ski/skiDayFlow.test.tsx`, `ski/useSkiDayOutbox.test.tsx` | dopo A; libero da TASK-549 (nessuna PR aperta su questi file) |
| D | Alimentazione: diario, cibi propri, piano, impostazioni, ricette, elenco delle foto, lettura in corso | — | `nutrition/nutritionStore.ts`, `nutrition/nutritionStore.test.ts`, `nutrition/photo/mealPhotoStore.ts`, `nutrition/photo/mealPhotoStore.test.ts`, `nutrition/photo/photoReadings.ts`, `nutrition/photo/photoReadings.test.ts` | dopo A, **quando il Coordinatore libera `nutrition/`** (TASK-563, TASK-564) |
| E | Yoga: progressi (+ voci sconosciute tenute, + per account se sì) | — | `yoga/courseProgress.ts`, `yoga/courseProgress.test.ts` | dopo A; `YogaPractice.tsx` non si tocca |
| F | (piccola, facoltativa) lo spostamento del file al primo account | — | `account/currentOwner.ts` (`ownedFile`), `account/accountData.test.ts` | dopo B; vedi sotto |

**F, nota della C2** (Coordinatore, 2026-12-05): quando F si apre, anche
`body/bodyProfile.ts`, `body/heartZones.ts` e `body/weighIns.ts` passano a
`storage/ownedKept.ts` (tre righe) invece di `keptValue` con due
`ownedFile`: oggi un file comune del corpo va al primo account che lo legge
ma la sua copia comune resta, e l'account dopo la leggerebbe. Succede solo
con dati scritti senza nessuno dentro; in alternativa lo fa `ownedFile`.

**F, perché**: `ownedFile` sposta il file comune in quello dell'account con
`create` + `write` e poi cancella il comune. Interrotto in mezzo, il file
dell'account esiste vuoto, il comune resta ma non viene più letto. Succede
una volta per telefono, ma tocca il corpo e le pesate. Rimedio: spostare
solo se il file dell'account manca **o non si legge**, e scrivere via
`keptValue`. `currentOwner.ts` lo usano molti: per questo è una PR sua.

**Regola della copia da dimenticare** (Coordinatore, 2026-12-05): ogni
store che passa alla copia accanto e che `forgetPhoneDataOf`
(`account/phoneOwners.ts`) cancella quando un account viene tolto aggiunge,
nella stessa PR, la riga che dimentica anche la sua copia
(`${NAME}${COPY_SUFFIX}`), accanto a quelle del corpo; prima del «pronta»
si unisce `main` (altri task aggiungono righe a quel file). Oggi vale per
il corpo (B); per C ed E vale solo se diventano per account; D non è per
account. `currentOwner.ts` resta fermo.

Per account (C ed E, solo col sì dell'utente): `ownedFile` al posto di
`new File(Paths.document, …)`, la cache azzerata in `onOwnerChange` come in
`body/weighIns.ts`, e un test con due account (A scrive, entra B, B non
vede niente; rientra A, ritrova tutto).

Nessuna parte tocca i18n, schermate, server o il motore. Nessuna parte
cambia ciò che l'utente vede, tranne C/E per account (la sua scelta).

## Criteri di accettazione

- [x] Ogni store della tabella marcato «a rischio» scrive con la copia
      accanto (`keptValue` o `keptList`).
- [x] Per ogni famiglia, un test deterministico che interrompe la scrittura
      e ritrova la storia di prima.
- [x] Un file scritto da una versione vecchia dell'app (senza copia) si
      legge come prima: nessuna migrazione.
- [x] `courseProgress`: un corso sconosciuto o accorciato non perde i suoi
      progressi a un salvataggio.
- [x] Per account (C, E): come ha scelto l'utente, col test a due account.
- [x] Test toccati + `tsc` verdi in locale; la suite intera è della CI.

## Registro

- 2026-12-05: parte 0 (sola lettura). Verificati gli 11 store di G4: 9 a
  rischio, le foto dei pasti no (file nuovi), le corse già al sicuro.
  Trovato in più: `ski/skiDayStore.ts` non è per account, e lo spostamento
  di `ownedFile` non è atomico (parte F). Domanda all'utente sul «per
  account». Nessun codice.
- 2026-12-05: via del Coordinatore (fork 4): A subito; B dopo «A in main»
  (nel test, un file scritto col formato di oggi si legge ancora); C ed E,
  la scrittura sicura dopo B, il «per account» solo dopo la risposta
  dell'utente e in una PR separata (o detto nella PR); D ferma fino a
  «541 B in main», poi «566 D: parto?»; F ferma finché A–C non sono in
  `main`, poi richiesta col rischio scritto. Nessuna ADR per `keptValue`:
  basta questa nota.
- 2026-12-05: **A** — `storage/keptValue.ts` (`keptValue(fileOf, copyOf)`,
  `keptDocument(name)`; `COPY_SUFFIX` preso da `keptList.ts`, che non
  cambia) + `keptValue.test.ts` (10 casi), PR #2032.
- 2026-12-05: **B** — via del Coordinatore con un file in più:
  `account/phoneOwners.ts`, perché un account tolto lascerebbe sul telefono
  le copie dei suoi dati del corpo (privacy). Pesate, corpo e zone scrivono
  con `keptValue` su `ownedFile`; test della scrittura interrotta, della
  copia che non si scrive, del file di oggi senza copia e delle copie
  dimenticate. PR #2037.
- 2026-12-05: **scelta dell'utente** sul per account: «Sì, per account».
  Progressi dei corsi yoga (`yoga/courseProgress.ts`), voti e après-ski
  (`ski/dayNotesStore.ts`) e giornata di sci con i giorni in attesa
  (`ski/skiDayStore.ts`) diventano di ogni account, come corpo e pesate
  (ADR-0406): il file comune di oggi va al primo account che entra
  (`ownedFile`), un account tolto se li porta via con le copie (regola della
  copia da dimenticare, `phoneOwners.ts`). Come chiesto dal Coordinatore, il
  cambio per account va in PR separate dalla scrittura sicura di C ed E
  (C2 sci, E2 yoga), dopo di loro.
- 2026-12-05: **C** — via del Coordinatore con 4 test in più: il loro
  `beforeEach` cancellava solo `ski-day.json` e la copia di un test restava
  nel successivo (2 file fallivano). Note e giornata dello sci scrivono con
  `keptDocument`; test della scrittura interrotta, della copia che non si
  scrive e del file di oggi senza copia. PR #2040. C2 (sci per account, con
  `phoneOwners.ts`) dopo che B e C sono in `main`.
- 2026-12-05: **C in `main`** (#2040, merge dc3922a4).
- 2026-12-05: **D** — via del Coordinatore dopo «541 B in main», lista
  della parte 0 (sei file, `memoryDisk.ts` intatto: la scrittura interrotta
  nei test di `photo/` con `jest.spyOn`). Diario, cibi propri, piano,
  impostazioni, ricette cambiate, elenco delle foto e lettura in corso
  scrivono con `keptDocument`. Due vecchi conteggi dei file contano anche
  le copie. `diaryDays.ts` elenca i mesi con `/\.json$/`: le copie non
  diventano mesi. PR #2048.
- 2026-12-05: **E** — via del Coordinatore, due file. Progressi dello yoga
  con `keptDocument`; al salvataggio le voci di corsi che l'app non ha più
  tornano nel file così com'erano (`othersFrom`), un `done` oltre i giorni
  di un corso accorciato si legge come finito («Start again»). PR #2050.
  E2 (yoga per account) dopo C2.
- 2026-12-05: **B in `main`** (#2037, merge 254bec54).
- 2026-12-05: **C2** — via del Coordinatore. Sci per account: nuovo
  `storage/ownedKept.ts` (file e copia passano insieme allo stesso
  account: `ownedFile` da solo sposta solo il file letto, e la copia
  comune resterebbe all'account dopo); note e giornata dello sci con
  `ownedKept`, cache e outbox avvisati al cambio di account,
  l'attrezzatura che si sta scrivendo non passa all'account nuovo;
  `phoneOwners.ts` dimentica `ski-day.json` e `ski-notes.json` con le
  copie. Test nuovi `ownedKept.test.ts`, `ski/skiOwner.test.ts`. PR #2054.
- 2026-12-05: **D in `main`** (#2048, 3f73dedc), **E in `main`** (#2050,
  ac131729), **C2 in `main`** (#2054, bce3e4a4).
- 2026-12-05: **E2** — via del Coordinatore dopo «C2 in main». Progressi
  dello yoga per account con `ownedKept`; al cambio di account si rilegge e
  le pagine sono avvisate; `phoneOwners.ts` dimentica `yoga-courses.json`
  con la copia. Test nuovo `yoga/courseOwner.test.ts`. PR #2063. Con la E2
  in `main` restano solo F (ferma, da chiedere col rischio scritto) e la
  chiusura del task.
- 2026-12-05: **F** chiesta al Coordinatore col rischio scritto: `ownedFile`
  sposta con `moveSync` (o copia, rilegge e solo poi cancella), prende il
  comune se quello dell'account è vuoto o rotto; corpo, zone e pesate a
  `ownedKept`. Rischio: `currentOwner.ts` decide di chi sono i dati; la
  modifica resta dentro `ownedFile`. La porta lui all'utente come domanda.
- 2026-12-05: **F** — sì dell'utente («Sì, fallo», tramite il Coordinatore)
  e «F VIA». PR #2068 (5556fb6e). `ownedFile` sposta con `moveSync`, oppure
  scrive, rilegge intero e solo allora cancella il comune. Alla lettura
  dopo:
  - file dell'account mancante: il comune si sposta;
  - file dell'account intero con lo stesso testo: il comune si cancella;
  - file dell'account intero con un altro testo: il comune aspetta;
  - file dell'account vuoto o rotto, comune intero: il comune prende il
    suo posto, salvo che la copia dell'account (`<nome>.<id>.copy`) tenga
    un altro testo intero, cioè l'ultimo salvataggio dell'account.

  Corpo, zone e pesate passano a `ownedKept`. Test nuovo
  `account/ownedFileMove.test.ts`, con e senza `moveSync`. Dopo F ed E2 in
  `main` resta solo la chiusura.
- 2026-12-05: **F** unita (#2068, 0b5b74af), nell'OTA 37. Task chiuso:
  riga in `archive/COMPLETATI.md`, voce tolta da `STATUS.md`. Resta da
  fare: la prova sul telefono, cioè salvare corpo, pesate, sci e yoga,
  chiudere l'app a metà e ritrovare i dati; poi un secondo account che non
  li vede.
