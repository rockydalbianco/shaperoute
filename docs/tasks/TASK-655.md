# TASK-655 — Il libretto di volo: il mio obiettivo dell'anno

**Stato**: In corso · parte 0 chiusa il 2026-12-23; A (#2459) e B
(#2484) in `main`, spente; restano le foto dal simulatore (turno unico con
659), poi C (l'accensione) col sì dell'utente e l'OTA
**Fase**: 5 · **Branch**: `docs/TASK-655-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-655-<parte>-…` per ogni parte
**ADR**: nessuna nuova · precisazione di ADR-0388 (vedi `DECISIONS.md`,
«ADR-0388, precisazione (TASK-655)»). Nessuna
migrazione, nessun server, nessun nativo.
**Dipende da**: TASK-617 (il libretto di volo, acceso in `main`), TASK-645
(«Before MuW», B in corso), TASK-659 (la nota del volo): sui file del
libretto 655 viene **dopo** di loro.

## Da dove viene

Proposta 4 del giro di studio del 2026-12-22c («Parapendio — il mio
obiettivo dell'anno nel libretto»; sola lettura). Controllo dei doppioni:
nessun «goal» del pilota in `air/` (le sole «goal» sono il goal di una
gara: `FlightWidget.tsx`, «Goal taken», «glide to goal»); 617 «Fuori
scope» esclude scadenze, promemoria e revisioni (494), non un numero
scritto dal pilota; la regola «nessun obiettivo proposto da MuW» di 489 è
rispettata (lo scrive l'utente); nessuna PR «logbook goal», nessuna voce
in DECISIONS o nell'archivio. L'utente: «Sì, tutte e 5» (giro 8,
2026-12-22c); il Coordinatore le ha dato il numero 655; «Sì, avvia la
655».

## Obiettivo

Il pilota scrive **lui** il suo obiettivo dell'anno nel libretto — un
numero di ore e/o di voli, per il passaggio di categoria, la qualifica di
biposto o per tenersi in forma — e una barra gli mostra a che punto è
(«32 h of 50 h»). Il numero è solo del pilota: MuW non propone obiettivi,
non manda promemoria, non dice mai «sei indietro».

## Regole (dal brief e da TASK-617)

- **Scritto dall'utente**: nessun obiettivo proposto o suggerito da MuW,
  nessun promemoria, nessuna notifica, nessun «indietro» o «in ritardo»,
  nessuna data di scadenza. È una barra, basta.
- **Solo telefono**: il numero sta in un file del telefono **per account**
  (`ownedKept`, ADR-0446, come `logbook.json`, `logbook-before.json`,
  `flight-notes.json`); nessun dato nuovo al server (617, condizione c).
- I file del libretto sono di 617: il codice di 655 va **un task alla
  volta**, nell'ordine del Coordinatore: 645 B, 659, poi 655, poi 654
  (mappa dei voli). A (solo file nuovi) può partire dopo la parte 0, con
  la lista dei file mandata al Coordinatore.
- i18n e foto dal simulatore solo al turno del Coordinatore.
- Tutto dietro un interruttore spento fino al sì dell'utente.

## Cosa c'è già (letto nel codice, `main` 2b73f96a)

- **I totali dell'anno** (`air/logbook.ts`): `Sums = { flights,
  durationS, distanceM }`; `byYear`, `yearSums`; l'anno è quello solare
  nel fuso del telefono, da `started_at` (617).
- **La vista** (`air/useLogbook.ts`): `LogbookView.thisYear` (l'anno del
  momento in cui la pagina è arrivata: il render non legge l'orologio),
  `years`, `total`.
- **Le parole** (`air/LogbookSums.tsx`): `flightsText`, `hoursText`
  («18 h 40 min»), `sumsLine`, `SumsColumn` («This year», «In total»).
- **La scheda** (`air/LogbookCard.tsx`): in «Today» della modalità
  parapendio e in «Draw» sotto «Your flights»; due colonne «This year» e
  «In total»; un tocco apre la pagina.
- **La pagina** (`air/LogbookPage.tsx`): le due colonne, «By year»,
  «Wings», «Takeoffs», «Export CSV», «Close»; le sezioni con `Section`.
- **«Before MuW»** (`air/logbookBefore.ts`, 645 A in `main`, spento): i
  voli di prima, senza data; contano solo in «In total».
- **Il salvataggio per account** (`storage/ownedKept.ts`) e il file che si
  dimentica con l'account (`account/phoneOwners.ts`).
- **Nessuna barra di avanzamento** comune in `ui/` da riusare
  (`route/LoadingBar.tsx` è il caricamento): la barra è una `View` piena
  dentro una `View`, coi colori di `theme/tokens.ts`.
- **Testi esistenti**: «Edit», «Save», «Remove», «Cancel», «{hours} h
  {minutes} min», «{count} flight(s)»; 645 porta «Hours» e «Flights».

## Come si fa (deciso dall'agente su delega dell'utente)

- **Il dato**: `{ [year: string]: { hours?: number; flights?: number } }`
  nel file `logbook-goal.json` dell'account (`ownedKept`); interi da 1 a
  9999 (il foglio ha il tastierino numerico, al più 4 cifre: nessun
  messaggio d'errore; «Save» spento con i due campi vuoti o a zero);
  almeno uno dei due; un file illeggibile vale «nessun obiettivo».
  L'obiettivo è **di un anno**: la chiave è l'anno solare in cui il pilota
  l'ha scritto (lo stesso anno di «This year»).
- **L'avanzamento**: ore = `thisYear.durationS` / (ore × 3600); voli =
  `thisYear.flights` / voli; la barra si ferma al pieno, i numeri no
  («54 h of 50 h»). Le ore fatte si scrivono intere, per difetto («32 h»).
- **Un altro account** sullo stesso telefono non vede l'obiettivo (file
  dell'account); il file si dimentica con l'account (`phoneOwners.ts`).
- **Nel CSV**: niente (il CSV è l'elenco dei voli).

## Domande all'utente (una alla volta, con la proposta)

1. **Ore, voli o entrambi.** Proposta: il pilota scrive **ore, voli o
   tutti e due** (almeno uno); una barra per ogni numero scritto. Solo
   numeri interi (ore intere, niente minuti).
2. **Contano i voli «Before MuW»?** Proposta: **no**: i voli di prima non
   hanno data, contano solo in «In total» (645); l'obiettivo è dell'anno e
   conta solo i voli di quest'anno registrati o importati in MuW.
3. **Cosa succede il 1° gennaio.** Proposta: l'obiettivo è **di
   quell'anno**: il nuovo anno parte senza, e nella pagina torna «Set my
   goal for 2027» (nessun avviso, nessuna domanda). L'obiettivo dell'anno
   passato resta scritto nella riga del suo anno in «By year» («48 h of
   50 h»), mai «mancato» o «non raggiunto».
4. **Dove sta la barra e dove si scrive.** Proposta: nella **pagina** del
   libretto, una sezione «My goal for 2026» sotto le due colonne: senza
   obiettivo il bottone «Set my goal for 2026»; con l'obiettivo le barre
   («32 h of 50 h», «41 of 60 flights») ed «Edit». Il foglio: Ore, Voli,
   «Save», «Remove» (solo se c'è già). Sulla **scheda** in «Today» e in
   «Draw» una barra sottile sotto «This year», solo se l'obiettivo c'è
   (niente bottone sulla scheda). Raggiunto l'obiettivo, la barra resta
   piena e i numeri crescono: nessuna festa, nessun messaggio.
5. **Solo sul telefono.** Proposta: **sì**: l'obiettivo è del pilota, sul
   telefono, per account; mai al server, mai nel post, nel profilo o nel
   CSV. Sotto il foglio: «Written by you. Kept on this phone only.» (il
   testo di 645, già approvato).
6. **I testi** nelle cinque lingue (tabella, dopo le risposte 1–5).

### Risposte dell'utente

1. **Ore, voli o entrambi** (2026-12-23): «Sì, entrambi» — il pilota
   scrive ore, voli o tutti e due (almeno uno); una barra per ogni numero
   scritto; solo numeri interi, ore senza minuti.
2. **I voli «Before MuW»** (2026-12-23): «Sì, fuori» — non contano
   per l'obiettivo: la barra conta solo i voli di quest'anno registrati o
   importati in MuW, gli stessi numeri di «This year».
3. **Il 1° gennaio** (2026-12-23): «Sì, così» — l'obiettivo è di
   quell'anno: il nuovo anno parte senza, nella pagina torna «Set my goal
   for {year}», nessun avviso né domanda; l'obiettivo dell'anno passato
   resta nella riga del suo anno in «By year» («48 h of 50 h»), mai
   «mancato» o «non raggiunto».
4. **Dove sta la barra e dove si scrive** (2026-12-23, risposta data
   nella chat di Pompo e girata qui con le sue parole): «si così» — nella
   pagina del libretto la sezione «My goal for {year}» sotto le due
   colonne: senza obiettivo «Set my goal for {year}», con l'obiettivo le
   barre ed «Edit»; il foglio con Ore, Voli, «Save», «Remove» (solo se
   c'è già); sulla scheda in «Today» e in «Draw» una barra sottile sotto
   «This year», solo se l'obiettivo c'è, nessun bottone; raggiunto
   l'obiettivo la barra resta piena e i numeri crescono, nessuna festa né
   messaggio.
5. **Solo sul telefono** (2026-12-23): «Sì, solo telefono» — per
   account, mai al server, nel post, nel profilo o nel CSV; sotto il
   foglio «Written by you. Kept on this phone only.» (testo di 645); un
   telefono nuovo non lo porta con sé.
6. **I testi** (2026-12-23): «Sì, approvo» — i 5 testi della tabella
   sotto, nelle cinque lingue, scritti per intero nella domanda (col
   tedesco «Mein Ziel für {year}», non «Jahresziel»).

## Testi (approvati dall'utente il 2026-12-23, cinque lingue)

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | My goal for {year} | Il mio obiettivo per il {year} | Mein Ziel für {year} | Mon objectif pour {year} | Mi objetivo para {year} |
| 2 | Set my goal for {year} | Imposta il mio obiettivo per il {year} | Mein Ziel für {year} festlegen | Fixer mon objectif pour {year} | Fijar mi objetivo para {year} |
| 3 | {done} h of {goal} h | {done} h di {goal} h | {done} h von {goal} h | {done} h sur {goal} h | {done} h de {goal} h |
| 4 | {done} of {count} flight | {done} di {count} volo | {done} von {count} Flug | {done} sur {count} vol | {done} de {count} vuelo |
| 5 | {done} of {count} flights | {done} di {count} voli | {done} von {count} Flügen | {done} sur {count} vols | {done} de {count} vuelos |

Il 4 e il 5 sono le due forme di `tPlural` sul numero dell'obiettivo
(`{count}`). Già tradotti e riusati: «Hours», «Flights» e «Written by
you. Kept on this phone only.» (645), «Edit», «Save», «Remove»,
«Cancel». Il «goal» di gara in volo («Goal taken») resta un testo
diverso.

## Le parti (PR piccole, una alla volta, ognuna «#NNNN pronta <sha>»)

- **A — il dato** (solo file nuovi in `air/`): `logbookGoal.ts` (tipo,
  limiti, file dell'account, lettura e scrittura, l'avanzamento, l'anno),
  `logbookGoalSwitch.ts` (`LOGBOOK_GOAL_ON = false`); test deterministici.
  Può partire dopo la parte 0 (file nuovi).
- **B — la sezione, il foglio e la barra**: `LogbookGoalSection.tsx`
  (sezione, barra; non `LogbookGoal.tsx`, vedi «File toccati»), `LogbookGoalSheet.tsx`; un blocco in `LogbookPage.tsx` e in
  `LogbookCard.tsx` dietro l'interruttore, dopo 645 B e 659 B;
  `phoneOwners.ts` (una riga); i18n al turno del Coordinatore; foto dal
  simulatore al suo turno, poi all'utente.
- **C — l'accensione**: `LOGBOOK_GOAL_ON = true` col sì dell'utente;
  l'OTA col sì dell'utente dato al Coordinatore.

## File toccati

Parte 0 (`docs/TASK-655-part-0`): `docs/tasks/TASK-655.md` (nuovo),
`docs/STATUS.md` (la voce di 655), `docs/INDEX.md` (una riga); alla
chiusura `docs/DECISIONS.md` (la precisazione di ADR-0388 e la sua riga).

Codice (lista mandata al Coordinatore prima del codice, dopo la parte 0):

- nuovi (A): `apps/mobile/src/air/logbookGoal.ts`, `logbookGoal.test.ts`,
  `logbookGoalSwitch.ts`; (B) `LogbookGoalSection.tsx`,
  `LogbookGoalSheet.tsx`, `LogbookGoal.test.tsx`,
  `apps/mobile/src/account/phoneOwnersLogbookGoal.test.ts`;
- modificati (B): `apps/mobile/src/air/LogbookPage.tsx`,
  `apps/mobile/src/air/LogbookCard.tsx`;
  `apps/mobile/src/account/phoneOwners.ts` (una riga);
  `apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts` (un blocco
  «TASK-655» in fondo, al turno del Coordinatore);
- solo letti, **non modificati**: `air/logbook.ts`, `air/useLogbook.ts`,
  `air/LogbookSums.tsx`, `storage/ownedKept.ts`.

Due cambi in B, approvati dal Coordinatore il 2026-12-23: il componente
si chiama `LogbookGoalSection.tsx` (il disco del Mac non distingue le
maiuscole e `./LogbookGoal` si risolveva in `logbookGoal.ts`);
`Logbook.test.tsx` non è toccato, le prove stanno in
`LogbookGoal.test.tsx`.

## Criteri di accettazione

- [x] Con l'interruttore spento l'app è uguale a prima. *(Ultimo test di
      `LogbookGoal.test.tsx`: scheda e pagina renderizzate identiche con e
      senza `logbook-goal.json`, il file mai letto; i test del libretto,
      di «Before MuW» e della nota passano invariati.)*
- [x] L'obiettivo lo scrive solo il pilota: nessun numero proposto,
      nessun promemoria, nessuna notifica, nessun «indietro».
- [x] La barra conta i voli di quest'anno coi numeri di «This year»
      (`yearSums` su `byYear` con lo stesso `YearOf`; un volo a cavallo
      del 31 dicembre conta nell'anno in cui parte).
- [x] Il 1° gennaio il nuovo anno parte senza obiettivo, senza avvisi.
- [x] L'obiettivo resta sul telefono, nel file dell'account; nessuna
      richiesta nuova al server; un altro account non lo vede; si
      dimentica con l'account (`phoneOwners.ts`).
- [x] Test deterministici per il dato, l'avanzamento, la sezione e la
      barra; testi approvati dall'utente nelle cinque lingue.
- [ ] Foto dal simulatore viste dall'utente (turno unico con 659).

## Fuori scope

- Obiettivi proposti da MuW, promemoria, notifiche, scadenze (TASK-494).
- Obiettivi per mese, per vela, per decollo o di distanza.
- L'obiettivo nel post, nel profilo, nel Feed o nel CSV.

## Dove si riparte (2026-12-23)

- A = #2459 (`main` 69629cb7), B = #2484 (`main` 46099e44), spente.
- Foto: le fa la sessione di 659 nel suo turno del simulatore, coi due
  interruttori accesi solo in una copia locale; 7 schermate (lista in
  `TASK-659-655-FOTO.md` nelle note condivise), in `out/TASK-655/shots/`;
  poi all'utente.
- Poi C: `LOGBOOK_GOAL_ON = true` solo col sì dell'utente; l'OTA col sì
  dell'utente dato al Coordinatore.

## Esito

*(a fine task)*
