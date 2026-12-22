# TASK-645 — Il libretto di volo: i voli di prima di MuW

**Stato**: In corso · parte 0 chiusa il 2026-12-22 (tre risposte, testi
approvati); A e B in `main`, spente (2026-12-23); prossima C: foto dal
simulatore al turno del Coordinatore, poi il sì dell'utente
**Fase**: 5 · **Branch**: `docs/TASK-645-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-645-<parte>-…` per ogni parte
**ADR**: nessuna nuova · precisazione di ADR-0388 (vedi `DECISIONS.md`,
«ADR-0388, precisazione (TASK-645)»). Nessuna migrazione, nessun server, nessun nativo.
**Dipende da**: TASK-617 (il libretto di volo, acceso in `main` da
0366105f, #2404).

## Da dove viene

Proposta 4 del sesto giro di studio del 2026-12-22 («Parapendio — i voli
di prima nel libretto»; sola lettura, controllo dei doppioni: nessun
totale iniziale in `air/logbook*`, nessun campo di ore iniziali
nell'attrezzatura, 617 «Fuori scope» non esclude i voli di prima; nessuna
voce in DECISIONS o nell'archivio). L'utente: «Sì, tutte e 5»; il
Coordinatore le ha dato il numero 645.

## Obiettivo

Il pilota scrive **una volta** quanti voli e quante ore aveva già prima di
MuW (dal libretto di carta, da un'altra app, i biposto da allievo senza
IGC). Il totale «di sempre» del libretto li comprende e lo dice sempre:
«incl. 340 flights · 212 h before MuW». Il numero è dell'utente: il
libretto lo mostra come scritto da lui, mai come volato con MuW e mai
«certificato».

## Regole (dal brief e da TASK-617)

- Solo telefono: il numero sta in un file del telefono **per account**
  (`ownedKept`, ADR-0446, come `logbook.json`); nessun dato nuovo mandato
  al server (617, condizione c).
- Solo ore e voli: niente scadenze, promemoria, revisioni (TASK-494,
  fermo).
- I file del libretto sono di 617 (chiuso il codice, B acceso): il codice
  di 645 va **un task alla volta** sui file del libretto, nell'ordine che
  dà il Coordinatore: 645 B è **primo** sui file di 617 (Coordinatore,
  2026-12-22), poi 659 (nota del volo), 655 (obiettivo dell'anno), 654
  (mappa dei voli). A (solo file nuovi) parte appena chiusa la parte 0 e
  mandata la lista.
- i18n e foto dal simulatore solo al turno del Coordinatore.
- Tutto dietro un interruttore spento fino al sì dell'utente.

## Cosa c'è già (letto nel codice, `main` 56c0855e)

- **I totali** (`air/logbook.ts`): `Sums = { flights, durationS,
  distanceM }`; `sumsOf`, `byYear`, `yearSums`; vele (`wingsOf`, dai
  `totals` dell'attrezzatura, di sempre) e decolli (`takeoffsOf`).
- **La vista** (`air/useLogbook.ts`): `LogbookView` con `thisYear`,
  `total`, `years`, `takeoffs`, `wings`, `partialOf`.
- **Le parole** (`air/LogbookSums.tsx`): `flightsText`, `hoursText`,
  `sumsLine`, `SumsColumn` (titolo, voli, ore, distanza).
- **La scheda e la pagina** (`air/LogbookCard.tsx`,
  `air/LogbookPage.tsx`): «This year» e «In total»; nella pagina «By
  year», «Wings», «Takeoffs», «Export CSV».
- **Il CSV** (`air/logbookCsv.ts`, `air/logbookExport.ts`): un volo per
  riga, sette colonne (Data, Ora di decollo, Durata `h:mm`, Distanza,
  Decollo, Luogo, Vela).
- **Il salvataggio per account** (`storage/ownedKept.ts`): un valore in un
  file dell'account entrato, scritto attraverso una copia.
- **Nessun numero iniziale**: né nel libretto né nell'attrezzatura (le ore
  della vela sono i `totals` del server).

## Come si fa (deciso dall'agente su delega dell'utente)

- **Il dato**: `{ flights: number; durationS: number }`, interi ≥ 0
  (voli al più 99 999, ore al più 99 999, minuti 0–59); voli e ore a zero
  = nessun «Before MuW». Nel file `logbook-before.json` dell'account
  (`ownedKept`); un file illeggibile vale «nessuno».
- **La somma**: solo `total` (voli e durata); la distanza resta quella dei
  voli di MuW (i voli di prima non ne hanno). `thisYear`, gli anni, le
  vele, i decolli non cambiano: i voli di prima non hanno data, vela né
  decollo.
- **Un altro account** sullo stesso telefono non vede il numero (file
  dell'account).

## Domande all'utente (una alla volta, con la proposta)

1. **Cosa si scrive.** Proposta: solo **voli e ore** (ore e minuti), un
   solo totale per il pilota; niente distanza; niente ore per vela (le ore
   della vela vengono dal server: aggiungerne a mano chiederebbe un dato
   in più per ogni vela).
2. **Dove conta.** Proposta: solo in «In totale» (scheda e pagina), con
   sotto la riga «incl. 340 flights · 212 h before MuW»; «Quest'anno»,
   «Per anno», vele e decolli restano i soli voli di MuW. Nel CSV una riga
   in cima, prima dei voli: Data «Before MuW», Durata le ore, Decollo
   «340 flights», il resto vuoto (sommando la colonna Durata esce il
   totale vero).
3. **Dove si scrive.** Proposta: una sezione «Before MuW» in fondo alla
   pagina del libretto, sopra «Export CSV»: senza numero un bottone «Add
   flights before MuW», col numero la riga «340 flights · 212 h 00 min» e
   «Edit». Il foglio: Voli, Ore, Minuti, «Save»; «Remove» per toglierlo.
   Sotto, la frase «Written by you. Kept on this phone only.».
4. **I testi** nelle cinque lingue (tabella sotto, dopo le risposte 1–3).

### Risposte dell'utente

1. **Cosa si scrive** (2026-12-22): «Sì, così» — solo voli e ore (ore e
   minuti), un totale unico del pilota; niente distanza, niente ore per
   vela.
2. **Dove contano** (2026-12-22): «Sì, così» — solo in «In totale»
   (scheda e pagina) con la riga «incl. … before MuW»; «Quest'anno»,
   «Per anno», vele e decolli solo i voli di MuW; nel CSV una riga in
   cima: Data «Before MuW», Durata le ore, Decollo «{count} flights», il
   resto vuoto.
3. **Dove si scrivono** (2026-12-22): «Sì, così» — sezione «Before MuW»
   in fondo alla pagina del libretto, sopra «Export CSV»: «Add flights
   before MuW» senza numero, «340 flights · 212 h 00 min» ed «Edit» col
   numero; foglio con Voli, Ore, Minuti, «Save», «Remove» (solo se c'è
   già); sotto, «Written by you. Kept on this phone only.».
4. **I testi** (2026-12-22): «Sì, approvo» — i 7 testi della tabella
   sotto, nelle cinque lingue, scritti per intero nella domanda.

## Testi (approvati dall'utente il 2026-12-22, cinque lingue)

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Before MuW | Prima di MuW | Vor MuW | Avant MuW | Antes de MuW |
| 2 | Add flights before MuW | Aggiungi i voli prima di MuW | Flüge vor MuW hinzufügen | Ajouter les vols avant MuW | Añadir vuelos antes de MuW |
| 3 | Flights | Voli | Flüge | Vols | Vuelos |
| 4 | Hours | Ore | Stunden | Heures | Horas |
| 5 | incl. {count} flight · {hours} before MuW | di cui {count} volo · {hours} prima di MuW | davon {count} Flug · {hours} vor MuW | dont {count} vol · {hours} avant MuW | incl. {count} vuelo · {hours} antes de MuW |
| 6 | incl. {count} flights · {hours} before MuW | di cui {count} voli · {hours} prima di MuW | davon {count} Flüge · {hours} vor MuW | dont {count} vols · {hours} avant MuW | incl. {count} vuelos · {hours} antes de MuW |
| 7 | Written by you. Kept on this phone only. | Scritto da te. Tenuto solo su questo telefono. | Von dir eingetragen. Nur auf diesem Telefon gespeichert. | Saisi par toi. Gardé uniquement sur ce téléphone. | Escrito por ti. Guardado solo en este teléfono. |

Già tradotti e riusati: «Minutes», «Edit», «Save», «Remove», «Cancel»,
«{count} flight(s)», «{hours} h {minutes} min».

## Le parti (PR piccole, una alla volta, ognuna «#NNNN pronta <sha>»)

- **A — il dato e la somma** (solo file nuovi in `air/`):
  `logbookBefore.ts` (tipo, controllo dei numeri, file dell'account,
  somma nel totale, la riga del CSV come dati), `logbookBeforeSwitch.ts`
  (`BEFORE_MUW_ON = false`); test deterministici.
- **B — il modulo, la riga e il CSV**: la sezione e il foglio nella
  pagina, la riga «incl. …» in scheda e pagina, la riga del CSV; i file
  del libretto di 617 modificati al turno del Coordinatore; i18n al suo
  turno; foto dal simulatore al suo turno, poi all'utente.
- **C — l'accensione**: `BEFORE_MUW_ON = true` col sì dell'utente; l'OTA
  col sì dell'utente dato al Coordinatore.

### Dove siamo (2026-12-23)

- **A** in `main`: PR #2416, merge fb6b331f (2026-12-22).
- **B** in `main`: PR #2419, merge 1a63e22b (2026-12-23), interruttore
  spento. Il blocco i18n sta subito dopo `// end of TASK-628` (posto fisso
  dato dal Coordinatore il 2026-12-23); la riga di `phoneOwners.ts` subito
  dopo `LOGBOOK_FILE`.
- **Foto per C** (in coda al simulatore dopo 637, 624, 675, 634, 636,
  638): la scena di prova è pronta in `out/TASK-645/shots/` del checkout
  principale (`Harness645.tsx`, mai committato; `PIANO.md` con le foto e
  i passi). Foto: la scheda con «incl. …», la pagina con «Before MuW»
  vuota e piena, il foglio nuovo e in modifica, il caso dei soli voli di
  prima, il CSV con la riga in cima. Poi all'utente, poi la PR di C.

## File toccati

Parte 0 (`docs/TASK-645-part-0`): `docs/tasks/TASK-645.md` (nuovo),
`docs/STATUS.md` (la voce di 645), `docs/INDEX.md` (una riga); alla
chiusura `docs/DECISIONS.md` (la precisazione di ADR-0388 e la sua riga).

Codice (lista mandata al Coordinatore prima del codice, dopo la parte 0):

- nuovi (A): `apps/mobile/src/air/logbookBefore.ts`,
  `logbookBefore.test.ts`, `logbookBeforeSwitch.ts`; (B)
  `LogbookBeforeSheet.tsx`, `LogbookBefore.test.tsx`,
  `account/phoneOwnersLogbookBefore.test.ts`;
- modificati (B): `apps/mobile/src/air/useLogbook.ts`,
  `LogbookSums.tsx`, `LogbookCard.tsx`, `LogbookPage.tsx`,
  `logbookCsv.ts`, `logbookExport.ts` e i loro test
  (`Logbook.test.tsx`, `logbookCsv.test.ts`, `logbookExport.test.ts`:
  passati senza modifiche, i casi nuovi stanno in `LogbookBefore.test.tsx`);
  `apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts` (un blocco
  «TASK-645» dopo quello di TASK-628, al turno del Coordinatore);
  `apps/mobile/src/account/phoneOwners.ts` (una riga: il file
  `logbook-before.json` è dell'account, come `logbook.json`; al turno del
  Coordinatore);
- solo letti, **non modificati**: `air/logbook.ts`, `air/logbookData.ts`,
  `storage/ownedKept.ts`, `units/duration.ts`.

## Criteri di accettazione

- [x] Con l'interruttore spento l'app è uguale a prima.
- [ ] «In totale» comprende i voli e le ore scritti, e lo dice con la riga
      «incl. …»; «Quest'anno», gli anni, le vele e i decolli no.
- [ ] Il numero sta solo sul telefono, nel file dell'account; un altro
      account non lo vede; nessuna richiesta nuova al server.
- [x] Numeri fuori dai limiti non si salvano; tutto a zero toglie la riga.
- [x] Il CSV ha la riga «Before MuW» in cima solo quando c'è un numero.
- [x] Test deterministici per il dato, la somma, il CSV e il foglio; testi
      approvati dall'utente nelle cinque lingue.

## Fuori scope

- Ore di prima per vela; distanza di prima; voli di prima uno per uno
  (data, decollo): per quelli c'è l'import degli IGC.
- Copia sul server o fra telefoni.
- Firme, timbri, «certificato», scadenze (TASK-494).

## Esito

*(a fine task)*
