# TASK-659 — La nota del volo

**Stato**: In corso · parte 0 chiusa il 2026-12-23; codice tutto in `main`,
spento: A (#2455), B (#2466), la riga di `phoneOwners.ts` (#2481); restano
le foto dal simulatore e C (l'accensione col sì dell'utente)
**Fase**: 5 · **Branch**: `docs/TASK-659-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-659-<parte>-…` per ogni parte
**ADR**: nessuna nuova · precisazione di ADR-0388 (vedi `DECISIONS.md`,
«ADR-0388, precisazione (TASK-659)»). Nessuna
migrazione, nessun server, nessun nativo.
**Dipende da**: TASK-617 (il libretto di volo, acceso in `main`), TASK-645
(«Before MuW», B in corso: 645 B è prima sui file del libretto).

## Da dove viene

Proposta 2 del giro di studio del 2026-12-22d («Parapendio — la nota del
volo», dalla riserva del 2026-12-21, sbloccata con 617 A2+A3 in `main`).
Controllo dei doppioni: nessuna nota del pilota in `air/`; il CSV di 617 ha
sette colonne; niente in 479, 615, 617, 628; nessuna voce in DECISIONS o
nell'archivio. L'utente: «Sì, tutte e 3»; il Coordinatore le ha dato il
numero 659 e l'ha messa **dopo 645 B** sui file del libretto.

## Obiettivo

A fine volo il pilota scrive, se vuole, una nota breve sul volo
(«Termiche forti sul Panarotta, base 2.400, atterrato a Levico»): le
condizioni, gli esercizi fatti, un incidente. Come la colonna «Note» del
libretto di carta, che le scuole chiedono. La nota si rilegge nel volo,
si corregge dopo, ed esce come ottava colonna del CSV del libretto.

## Regole (dal brief e da TASK-617)

- **Solo telefono**: la nota sta in un file del telefono **per account**
  (`ownedKept`, ADR-0446, come `logbook.json` e `logbook-before.json`);
  nessun dato nuovo al server (617, condizione c). Mai pubblica per
  default.
- I file del libretto sono di 617: il codice di 659 va **un task alla
  volta**, nell'ordine del Coordinatore: 645 B, poi 659, poi 655
  (obiettivo dell'anno), 654 (mappa dei voli). Sulla scheda di fine volo
  659 viene prima di 665 («New best»).
- i18n e foto dal simulatore solo al turno del Coordinatore.
- Tutto dietro un interruttore spento fino al sì dell'utente.

Condizioni del Coordinatore sulla parte 0 (2026-12-23, con l'ok al piano):

- **(a)** la nota è testo libero e può nominare persone o luoghi: «mai
  nel post» e «mai al server» si **provano con un test** (nessuna
  richiesta all'API e nessun campo del post contiene il testo della
  nota);
- **(b)** se la nota va nel CSV del libretto, l'utente deve sapere che
  **chi riceve il file la legge** (domanda 4);
- **(c)** se la nota diventa una riga della privacy, va in coda dopo 648
  e 656.

Condizioni del Coordinatore sul codice (2026-12-23, con l'ok alle liste
A e B; A subito, B dopo «#2419 in main»; `phoneOwners.ts` dopo #2407 di
634; i18n in coda parallela, blocco «TASK-659 B» subito dopo
`// end of TASK-622 A`):

1. la nota segue l'attività: cancellata l'attività, cancellata la nota;
   uscita dall'account, sparisce con la regola di `phoneOwners`, provata;
2. nel CSV la nota passa dallo stesso trattamento anti-formule e a capo
   delle altre celle di testo libero;
3. i 280 caratteri si contano come li vede l'utente (un'emoji = uno), non
   in unità UTF-16;
4. la nota non parte mai verso il server: provato sul corpo della
   richiesta di pubblicazione;
5. sulla scheda di fine volo la tastiera non copre «Save».

## Cosa c'è già (letto nel codice, `main` db2e7545)

- **La scheda di fine volo** (`air/FlightFinishCard.tsx`): numeri, parti
  a piedi e in aria, spazi aerei, «Send my landing spot» (615), «Flight
  analysis», «Export IGC/GPX», i bottoni; «Save» e «Discard» stanno sotto
  la scheda, fuori da essa (TASK-172). La scheda si vede **prima** del
  salvataggio.
- **La chiave del volo** (`activities/activityKey.ts`): fatta dal primo
  punto (ora e posizione), uguale prima e dopo il salvataggio, uguale in
  «My activities», nel libretto (`LogbookFlight.key`) e nei voli tenuti
  sul telefono (`air/flightArchive.ts`). La nota si aggancia a questa
  chiave: si può scrivere prima di «Save».
- **Il volo salvato** (`activities/ActivityCard.tsx`, «My activities»):
  la scheda del volo con «Flight analysis» dai voli tenuti sul telefono.
  Non toccato da 670 (#2425 tocca `ActivityRow.tsx`).
- **Il libretto** (`air/LogbookPage.tsx`): totali, anni, vele, decolli,
  «Export CSV»; **nessuna lista dei singoli voli**. I voli uno per uno
  stanno solo nel CSV.
- **Il CSV** (`air/logbookCsv.ts`, `air/logbookExport.ts`): sette colonne
  (Data, Ora di decollo, Durata, Distanza, Decollo, Luogo, Vela); campi fra
  virgolette secondo RFC 4180, protezione dalle formule (`= + - @`). 645 B
  aggiunge la riga «Before MuW» in cima.
- **Il salvataggio per account** (`storage/ownedKept.ts`) e il file che si
  dimentica con l'account (`account/phoneOwners.ts`).
- **Testi esistenti**: «Notes» («Note») delle corse di gruppo; «Edit»,
  «Save», «Remove», «Cancel».

## Come si fa (deciso dall'agente su delega dell'utente)

- **Il dato**: `{ [key]: { text: string; atMs: number } }` nel file
  `flight-notes.json` dell'account (`ownedKept`); testo senza spazi in
  testa e in coda, vuoto = nessuna nota; un file illeggibile vale «nessuna
  nota». Al più 5000 note: oltre, la più vecchia esce.
- **Prima di «Save»**: la nota si scrive subito sotto la chiave del volo.
  Una nota di un volo scartato non si vede mai (nessun volo con quella
  chiave); quando il libretto ha la lista intera (non «parziale»), le note
  senza volo più vecchie di 7 giorni si tolgono.
- **Un altro account** sullo stesso telefono non vede le note (file
  dell'account); il file si dimentica con l'account (`phoneOwners.ts`).
- **Nel CSV**: le andate a capo diventano spazi; la protezione dalle
  formule e le virgolette di 617 valgono anche qui.

## Domande all'utente (una alla volta, con la proposta)

1. **Quanto è lunga.** Proposta: un solo campo di testo libero, al più
   **280 caratteri** (un tweet: basta per condizioni, esercizi, un
   incidente), su più righe; il contatore appare solo negli ultimi 30.
2. **Dove si scrive e dove si corregge.** Proposta: nella scheda di fine
   volo, sopra «Flight analysis», una riga «Add a note» che apre un foglio
   con il campo, «Save» e «Cancel»; scritta la nota, la riga mostra il
   testo ed «Edit». Dopo, la stessa riga nella scheda del volo in «My
   activities» (anche per i voli importati da IGC), con «Remove» nel
   foglio. Il libretto non ha la lista dei voli: la nota ci arriva nel CSV.
3. **Va nel post?** Proposta: **no, mai**: la nota è solo del pilota, sul
   telefono; il post resta com'è. Sotto il campo: «Only you see this note.
   Kept on this phone only.» (un telefono nuovo non la porta con sé).
4. **La colonna del CSV.** Proposta: ottava colonna **«Note»** in fondo,
   dopo «Vela»; vuota senza nota; vuota nella riga «Before MuW» (645).
   Chi riceve il file (la scuola, il club) legge le note: lo dice una riga
   sopra «Export CSV», «Your flight notes are in the file.», solo se c'è
   almeno una nota (condizione b del Coordinatore). Nessuna riga nuova
   della privacy: il file lo manda l'utente, come oggi il CSV e l'IGC.
5. **I testi** nelle cinque lingue (tabella, dopo le risposte 1–4).

### Risposte dell'utente

1. **Quanto è lunga** (2026-12-23): «Sì, così» — un solo campo di testo
   libero su più righe, al più 280 caratteri; il contatore solo negli
   ultimi 30.
2. **Dove si scrive e dove si corregge** (2026-12-23): «Sì, così» — riga
   «Add a note» nella scheda di fine volo sopra «Flight analysis» (anche
   prima di «Save»), foglio con «Save» e «Cancel»; scritta, la riga mostra
   il testo ed «Edit». Dopo, la stessa riga nella scheda del volo in «My
   activities» (anche voli da IGC), con «Remove» nel foglio. Nel libretto
   la nota arriva solo nel CSV.
3. **Va nel post?** (2026-12-23): «Sì, mai nel post» — la nota è solo del
   pilota, sul telefono; il post non cambia; sotto il campo «Only you see
   this note. Kept on this phone only.». Nessun filtro dei testi, nessuna
   riga della privacy (condizione c del Coordinatore non scatta).
4. **La colonna del CSV** (2026-12-23): «Sì, così» — ottava colonna in
   fondo dopo «Vela» (intestazione: il testo già tradotto «Notes», in
   italiano «Note»); vuota senza nota e nella riga «Before MuW»; a capo →
   spazi; sopra «Export CSV» la riga «Your flight notes are in the file.»
   solo se c'è almeno una nota.
5. **I testi** (2026-12-23): «Sì, approvo» — i 5 testi della tabella
   sotto, nelle cinque lingue, scritti per intero nella domanda.

## Testi (approvati dall'utente il 2026-12-23, cinque lingue)

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Flight note | Nota del volo | Flugnotiz | Note de vol | Nota del vuelo |
| 2 | Add a note | Aggiungi una nota | Notiz hinzufügen | Ajouter une note | Añadir una nota |
| 3 | Conditions, exercises, anything to remember | Condizioni, esercizi, cosa ricordare | Bedingungen, Übungen, alles zum Merken | Conditions, exercices, tout ce qui compte | Condiciones, ejercicios, lo que quieras recordar |
| 4 | Only you see this note. Kept on this phone only. | Questa nota la vedi solo tu. Tenuta solo su questo telefono. | Nur du siehst diese Notiz. Nur auf diesem Telefon gespeichert. | Cette note n'est visible que par toi. Gardée uniquement sur ce téléphone. | Solo tú ves esta nota. Guardada solo en este teléfono. |
| 5 | Your flight notes are in the file. | Le note dei tuoi voli sono nel file. | Deine Flugnotizen sind in der Datei. | Les notes de tes vols sont dans le fichier. | Las notas de tus vuelos están en el archivo. |

Il testo 3 è il suggerimento grigio dentro il campo vuoto.

Già tradotti e riusati: «Notes» (intestazione del CSV: Note, Notizen,
Notes, Notas), «{count} of {max} characters» (il contatore), «Edit»,
«Save», «Cancel», «Remove».

## Le parti (PR piccole, una alla volta, ognuna «#NNNN pronta <sha>»)

- **A — il dato** (solo file nuovi in `air/`): `flightNotes.ts` (tipo,
  limiti, file dell'account, lettura e scrittura, pulizia delle note
  senza volo, il campo del CSV), `flightNotesSwitch.ts`
  (`FLIGHT_NOTE_ON = false`); test deterministici. Può partire subito
  dopo la parte 0 (file nuovi).
- **B — la riga, il foglio e il CSV**: `FlightNoteRow.tsx`,
  `FlightNoteSheet.tsx`; un blocco in `FlightFinishCard.tsx` e in
  `ActivityCard.tsx` dietro l'interruttore; l'ottava colonna in
  `logbookCsv.ts` e `logbookExport.ts` (dopo 645 B, al turno del
  Coordinatore); `phoneOwners.ts` (una riga); i18n al suo turno; foto dal
  simulatore al suo turno, poi all'utente.
- **C — l'accensione**: `FLIGHT_NOTE_ON = true` col sì dell'utente; l'OTA
  col sì dell'utente dato al Coordinatore.

## File toccati

Parte 0 (`docs/TASK-659-part-0`): `docs/tasks/TASK-659.md` (nuovo),
`docs/STATUS.md` (la voce di 659), `docs/INDEX.md` (una riga); alla
chiusura `docs/DECISIONS.md` (la precisazione di ADR-0388 e la sua riga).

Codice (lista mandata al Coordinatore prima del codice, dopo la parte 0):

- nuovi (A): `apps/mobile/src/air/flightNotes.ts`, `flightNotes.test.ts`,
  `flightNotesSwitch.ts`; (B) `FlightNoteRow.tsx`, `FlightNoteSheet.tsx`,
  `FlightNote.test.tsx`, `apps/mobile/src/account/phoneOwnersFlightNotes.test.ts`;
- modificati (B): `apps/mobile/src/air/FlightFinishCard.tsx`,
  `apps/mobile/src/activities/ActivityCard.tsx`, `air/logbookCsv.ts`,
  `air/logbookExport.ts`, `air/LogbookPage.tsx` (la riga dell'avviso) e i
  loro test; `apps/mobile/src/account/phoneOwners.ts`
  (una riga); `apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts` (un
  blocco «TASK-659» in fondo, al turno del Coordinatore);
- solo letti, **non modificati**: `activities/activityKey.ts`,
  `air/logbook.ts`, `air/logbookData.ts`, `storage/ownedKept.ts`.

## Criteri di accettazione

- [x] Con l'interruttore spento l'app è uguale a prima.
- [x] La nota scritta a fine volo, prima di «Save», si ritrova nella
      scheda del volo in «My activities» e nel CSV.
- [x] La nota sta solo sul telefono, nel file dell'account; un altro
      account non la vede; nessuna richiesta nuova al server; non va nel
      post — provato con un test (condizione a del Coordinatore).
- [x] Con almeno una nota, sopra «Export CSV» la riga dice che le note
      sono nel file.
- [x] Oltre il limite di caratteri non si scrive; vuota = nessuna nota.
- [ ] Il CSV ha l'ottava colonna; una nota con «;», virgolette, a capo o
      «=» in testa si apre giusta in un foglio di calcolo. *(Le celle sono
      verificate nei test, `FlightNote.test.tsx`; il file non è ancora
      stato aperto in Numbers, Sheets o Excel: si prova dopo C.)*
- [x] Test deterministici per il dato, il foglio e il CSV; testi
      approvati dall'utente nelle cinque lingue.

## Fuori scope

- La nota nel post, nel Feed o sul server; copia fra telefoni.
- Note per sport diversi dal parapendio.
- Una lista dei singoli voli nella pagina del libretto.
- La nota scritta dall'Apple Watch.

## Dove si riparte (2026-12-23)

- Codice in `main`, spento (`FLIGHT_NOTE_ON = false`): A = #2455
  (c7227106), B = #2466 (303ad5d2), la riga di `flight-notes.json` in
  `account/phoneOwners.ts` = #2481 (41c3bc97).
- File in più rispetto alla lista, nuovi: `air/FlightNote.test.tsx` (le
  prove di B e delle condizioni 1, 2, 4, 5 del Coordinatore). Le funzioni
  del telefono (`noteTextOf`, `saveNoteOf`, `forgetNoteOf`) stanno in
  `air/FlightNoteRow.tsx`; il blocco i18n «TASK-659 B» sta subito dopo
  `// end of TASK-622 A`, come chiesto dal Coordinatore.
- Prossimo: le foto dal simulatore in **un turno solo con 655 B** (stessa
  pagina del libretto), dopo i cinque sport e la grafica, al «simulatore
  tuo» del Coordinatore, con i due interruttori accesi solo nella copia.
  Foto di 659: la riga vuota e con la nota a fine volo, il foglio col
  contatore, la scheda in «My activities» con la nota, la pagina del
  libretto con «Your flight notes are in the file.», il CSV aperto.
- Poi le foto all'utente; C = `FLIGHT_NOTE_ON = true` col sì dell'utente;
  l'OTA col suo sì dato al Coordinatore; la prova sul telefono (aprire il
  CSV in Numbers).

## Esito

*(a fine task)*
