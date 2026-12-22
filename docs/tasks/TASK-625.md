# TASK-625 — «My thermals»: le termiche dei miei voli sulla mappa (parapendio)

**Stato**: Done (2026-12-23) · A #2384, B #2391, C #2444 in `main`
(accesa, 2b73f96a); resta l'OTA 49 col sì dell'utente, poi la prova in volo
**Fase**: 5 · **Branch**: `docs/TASK-625-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-625-<parte>-…` per ogni parte
**ADR**: nessuna nuova · precisazione di ADR-0388 (vedi `DECISIONS.md`,
«ADR-0388, precisazione (TASK-625)»).
Nessuna migrazione, nessun server, nessun nativo, nessuna frase della
privacy (i voli completi sono già solo sul telefono, ADR-0388 F; i punti
non vanno al server, nel Feed né nel link dal vivo).
**Dipende da**: TASK-479 (B1 `air/thermal.ts`, F l'analisi e la copia
completa dei voli, in `main`); TASK-617 A2 (#2365) in `main` prima del
codice.

## Da dove viene

Proposta 2 dello studio di prodotto del 2026-12-18 (sola lettura, controllo
dei doppioni: nessun uso dei voli passati sulla mappa, solo
`sameTakeoff.ts` per i numeri a confronto; 479 segna le termiche del volo
stesso, A2 punto 2; l'unica PR «thermals» è #1842, le termiche del volo nel
Feed, altra cosa; nessun branch). L'utente: «Sì, tutte e 5». Numero 625 dal
registro del Coordinatore (2026-12-19).

## Obiettivo

Sulla mappa del volo un livello «My thermals», acceso o spento: i punti
dove il pilota ha girato in termica nei suoi voli passati tenuti sul
telefono, col colore della salita media; toccandone uno, salita, quota e
data. Chi vola sempre dagli stessi decolli (Panarotta, Bondone) vede dove
«parte». Sono punti passati con la data, mai «vai lì»: nessun consiglio
(ADR-0388, numeri e mai giudizi).

## Cosa c'è già (letto nel codice, `main` 201ecfbb)

- **Le termiche di un volo**: `air/flightAnalysis.analysisOf(fixes)` →
  `thermals: ThermalPart[]` (`centre` = il punto di mezzo, `startMs`,
  `endMs`, `entryAltM`, `exitAltM`, `avgClimbMps`), sopra
  `air/thermal.circlings`.
- **I voli tenuti**: `air/flightArchive.keptFlights()` (al massimo 100,
  `KeptFlightEntry` con `key`, `source` muw/igc, `startMs`, `takeoff`),
  `keptFlight(key)` → i punti; solo sul telefono.
- **Lo stesso decollo**: `air/sameTakeoff.ts` legge e analizza fino a 20
  voli a ogni apertura dell'analisi: qui no, si calcola una volta per volo.
- **La mappa del volo**: il riquadro «Map» `air/FlightMap.tsx` (WebView con
  `air/flightMapPage.ts`: `window.flight.setTrack`, `setAirspace`,
  `setWind`), i due bottoni «3D/2D» e «▲/N», la scelta tenuta in
  `air/flightMapPrefs.ts` (`flight-map.json`, `{ threeD, headingUp }`,
  `isFlightMapPrefs` rifiuta un file che non ha i due campi). La mappa c'è
  anche a terra prima di decollare (la schermata parte con la
  registrazione).
- **I colori della salita**: quelli `vario` della traccia
  (`air/flightMapData.varioPieces`, `CLIMB_STEP`).
- **Chi tocca gli stessi file**: 617 A2 (#2365) tocca `FlightPage.tsx`,
  `Logbook*`, `phoneOwners` e i18n, non la mappa; 622 B (#2370) tocca
  `flightLayout.ts`, `FlightWidget.tsx` e i18n. Questo task non tocca
  `FlightWidget.tsx` né `flightLayout.ts`: in comune c'è solo la coda
  dell'i18n, al turno del Coordinatore.

## Domande all'utente (una alla volta, con la proposta)

1. **Quali voli contano.** Proposta: tutti i voli di parapendio tenuti sul
   telefono con la copia completa (MuW e IGC, fino a 100, senza limite di
   data); sulla mappa solo le termiche entro 30 km da dove si è.
2. **Come si uniscono e filtrano.** Proposta: solo termiche con salita
   media ≥ +0,5 m/s; termiche a meno di 150 m diventano un punto solo
   (salita media di tutte, quante volte, data dell'ultima); nessuno
   «spegnimento» col tempo.
3. **Cosa mostra un punto.** Proposta: cerchio pieno col colore della
   salita, sempre uguale; al tocco «+2,1 m/s · 3 volte · ultima 14 ago»;
   nessuna quota.
4. **Dove sta l'interruttore.** Proposta: terzo bottone a spirale sulla
   mappa accanto a «3D» e «▲»; spento la prima volta, la scelta resta;
   senza voli tenuti il bottone non c'è.
5. **Dove si vede.** Proposta: solo sulla mappa del volo (in volo e a
   terra); non in «Analisi del volo», non nei decolli, non nel Feed né nel
   link dal vivo.
6. **I testi** nelle cinque lingue.

### Risposte dell'utente

1. **Quali voli** (2026-12-21): «Sì, così» — tutti i voli tenuti con la
   copia completa, MuW e IGC, fino a 100, senza limite di data; sulla
   mappa le termiche entro 30 km. I voli vecchi senza copia completa non
   ci sono (come in 617: su un telefono nuovo restano solo quelli
   copiati).
2. **Unire e filtrare** (2026-12-21): «Sì, così» — soglia +0,5 m/s; punti
   entro 150 m uniti in uno con la salita media di tutte, il numero di
   volte e la data dell'ultima; nessun punto che si spegne col tempo.
3. **Il punto** (2026-12-21): «Anche la quota» — cerchio pieno col colore
   della salita, sempre uguale di grandezza; al tocco «+2,1 m/s · fino a
   2150 m · 3 volte · ultima 14 ago»; con una sola volta «+2,1 m/s · fino
   a 2150 m · 14 ago». La quota è la media delle quote d'uscita; senza
   quote il pezzo «fino a» non c'è.
4. **Interruttore** (2026-12-21): «Sì, così» — terzo bottone a spirale
   accanto a «3D» e «▲», spento la prima volta, la scelta resta per ogni
   riquadro «Map» come 3D/2D; senza voli tenuti il bottone non c'è.
5. **Dove si vede** (2026-12-21): «Sì, solo lì» — solo la mappa del volo,
   in volo e a terra prima di decollare; niente al server, nel Feed, nel
   link dal vivo, in «Analisi del volo» o nella mappa dei decolli.
6. **I testi** (2026-12-21): «Sì, approvo» — i 5 testi della tabella
   sotto, scritti per intero nella domanda.

## Testi (approvati dall'utente il 2026-12-21, cinque lingue)

Le righe 1–2 sono le etichette del bottone (VoiceOver), il bottone mostra
solo la spirale. `{altitude}` è la quota nelle unità del telefono
(«2150 m», «7050 ft»), `{date}` la data corta nella lingua del telefono
(«14 ago», con l'anno se non è quest'anno: «14 ago 2025»). La salita
(«+2,1 m/s») usa le unità del vario già in uso, non è un testo.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Show my thermals | Mostra le mie termiche | Meine Thermik zeigen | Afficher mes thermiques | Mostrar mis térmicas |
| 2 | Hide my thermals | Nascondi le mie termiche | Meine Thermik ausblenden | Masquer mes thermiques | Ocultar mis térmicas |
| 3 | up to {altitude} | fino a {altitude} | bis {altitude} | jusqu'à {altitude} | hasta {altitude} |
| 4 | {count} times | {count} volte | {count}-mal | {count} fois | {count} veces |
| 5 | last {date} | ultima {date} | zuletzt {date} | dernière {date} | última {date} |

La riga del punto: i pezzi uniti con « · » (salita · 3 · 4 · 5); con una
sola volta, salita · 3 · la data senza «last».

## Come si calcola (deciso dall'agente su delega dell'utente)

- **Un file piccolo** `my-thermals.json` nei documenti del telefono
  (`storage/keptList`): per ogni volo tenuto la sua `key` e le sue termiche
  già filtrate (≥ +0,5 m/s): `centre`, `avgClimbMps`, durata in secondi,
  `exitAltM`, `startMs`. Si calcola **una volta per volo** con
  `analysisOf` sui punti del volo; all'apertura della mappa si confronta
  con `keptFlights()`: i voli che mancano si calcolano (uno alla volta,
  dopo il primo disegno, mai più di un volo per giro del ciclo degli
  eventi), quelli tolti dall'archivio escono dal file. Un volo che non si
  legge si segna vuoto e non si riprova.
- **Il raggio**: 30 km dal punto del pilota (l'ultimo punto della traccia
  in corso; a terra la posizione già letta dalla schermata). Senza
  posizione nessun punto.
- **L'unione**: in ordine di data (dalla più vecchia), ogni termica va nel
  gruppo il cui centro è più vicino entro 150 m, altrimenti apre un gruppo
  nuovo; il centro è la media dei centri. Salita del gruppo = media pesata
  sulla durata (come `sameTakeoff.numbersOf`), quota = media delle
  `exitAltM` note, «volte» = numero di termiche, data = la più recente.
  Deterministico: stesso elenco, stessi punti.
- **Quanti punti**: al più 300, i più vicini al pilota; si mandano alla
  pagina della mappa quando cambiano (accensione, nuovo calcolo, il pilota
  esce di 5 km dal punto dell'ultimo invio), non a ogni punto GPS.
- **Il colore**: la scala `vario` della traccia, sulla salita del gruppo.
- **Il bottone**: la scelta `myThermals` si aggiunge a `flight-map.json`;
  un file salvato prima, senza il campo, resta valido e vale «spento».
- **Dietro l'interruttore** `MY_THERMALS_ON = false` in un file nuovo; con
  l'interruttore spento niente calcolo, niente file, niente bottone.

## Le parti (PR piccole, una alla volta, ognuna «#NNNN pronta <sha>»)

- **A — l'elenco delle termiche**: `air/myThermals.ts` (il file, il
  confronto coi voli tenuti, il filtro, il raggio, l'unione, il testo
  della riga), `air/myThermalsSwitch.ts`; test deterministici. Nessuna
  schermata cambiata.
- **B — il livello sulla mappa**: il bottone a spirale e l'invio dei punti
  in `air/FlightMap.tsx`, lo strato dei punti e la riga al tocco in
  `air/flightMapPage.ts`, il campo in `air/flightMapPrefs.ts`,
  `air/useMyThermals.ts`; testi 1–5 al turno i18n del Coordinatore; foto
  dal simulatore al turno del Coordinatore, poi all'utente.
- **C — l'accensione**: `MY_THERMALS_ON = true` col sì dell'utente; l'OTA
  col sì dell'utente dato al Coordinatore.

## File toccati

Parte 0 (`docs/TASK-625-part-0`): `docs/tasks/TASK-625.md` (nuovo),
`docs/STATUS.md` (la voce di 625), `docs/INDEX.md` (una riga),
`docs/DECISIONS.md` (la precisazione di ADR-0388 e la sua riga).

Codice (lista mandata al Coordinatore prima del codice):

- nuovi: `apps/mobile/src/air/myThermals.ts`, `myThermals.test.ts`,
  `myThermalsSwitch.ts` (A); `useMyThermals.ts`,
  `FlightMapMyThermals.test.tsx` (B);
- modificati (B): `apps/mobile/src/air/FlightMap.tsx`,
  `apps/mobile/src/air/flightMapPage.ts`,
  `apps/mobile/src/air/flightMapPrefs.ts`; `apps/mobile/src/i18n/it.ts`,
  `de.ts`, `fr.ts`, `es.ts` (un blocco «TASK-625» in fondo, al turno del
  Coordinatore);
- solo letti e importati, **non modificati**: `air/flightArchive.ts`,
  `air/flightAnalysis.ts`, `air/flightMapData.ts`, `air/flightUnits.ts`,
  `storage/keptList.ts`, `air/FlightWidget.tsx`.

## Test

- `myThermals.test.ts` (A): un archivio finto di voli con termiche note
  (`FlightShelf` dei test): il file si scrive una volta, un secondo giro
  non ricalcola, un volo nuovo si aggiunge, un volo tolto esce; la soglia
  +0,5 m/s; due termiche a 120 m diventano un punto, a 200 m due; la media
  pesata, la quota media, «volte», la data più recente; il raggio di 30 km;
  al più 300 punti; la riga del punto in en e it con una e più volte, con
  e senza quota, con la data di un altro anno (fuso fissato nel test).
- B: il bottone non c'è con l'interruttore spento o senza voli; accende e
  spegne e la scelta resta; un `flight-map.json` vecchio senza il campo si
  legge «spento»; i punti vanno alla pagina una volta, non a ogni punto.

## Criteri di accettazione

- [ ] Con l'interruttore spento l'app è uguale a prima (nessun file
      nuovo, nessun bottone).
- [ ] Le termiche si calcolano una volta per volo, non a ogni apertura.
- [ ] Solo i voli tenuti sul telefono; nulla al server, nel Feed, nel link
      dal vivo.
- [ ] Punti entro 30 km, soglia +0,5 m/s, unione entro 150 m, la riga
      «+2,1 m/s · fino a 2150 m · 3 volte · ultima 14 ago».
- [ ] Il bottone a spirale accanto a «3D» e «▲», spento la prima volta,
      la scelta tenuta; un file di preferenze vecchio resta valido.
- [ ] Nessuna frase di consiglio, nessun «vai lì»; testi approvati nelle
      cinque lingue; nessuna dipendenza nuova.

## Fuori scope

- Previsioni di termiche, «giornate volabili», «vai lì», una termica
  «consigliata».
- Le termiche di altri piloti o di un club; niente al server.
- Il livello in «Analisi del volo» o nella mappa dei decolli.
- Le termiche del volo in corso sulla stessa mappa (le segna già B1).
- Apple Watch.

## Dove si riparte

- **A** (#2384, in `main` il 2026-12-21): `air/myThermals.ts`,
  `myThermalsSwitch.ts` (`MY_THERMALS_ON = false`), 10 test. La riga del
  punto, prevista in A, è passata a B insieme ai testi (deciso dall'agente:
  i testi entrano tutti insieme al turno i18n).
- **B** (#2391, «pronta» il 2026-12-22, spenta): bottone «🌀» accanto a
  «3D» e «▲», punti sotto la traccia, riga al tocco per 6 s
  (`DOT_LINE_MS`), scelta in `flight-map.json` (`myThermals`),
  `air/useMyThermals.ts`, 12 test; blocco «TASK-625 B» in it/de/fr/es
  (4 testi). «3 volte» riusa il testo già tradotto `{n} times`
  (in tedesco «3 Mal», come nel resto dell'app, invece di «3-mal»).
- **Foto**: col via del Coordinatore (2026-12-22, come per 624) B è
  entrata senza le foto, perché con l'interruttore spento non si vede.
  Le foto dal simulatore (bottone spento e acceso, punti, riga al tocco;
  interruttore acceso **solo in locale**, mai committato) si fanno al
  turno del simulatore del Coordinatore, **prima di C**, e vanno
  all'utente, che approva le schermate insieme all'accensione.
- **C**: `MY_THERMALS_ON = true` col sì dell'utente; l'OTA col sì
  dell'utente dato al Coordinatore; poi la prova in volo.

## Esito

- **Foto** (2026-12-22, simulatore iPhone 17, Expo Go, interruttore
  acceso solo in locale): tre voli finti sopra la Panarotta
  (`out/TASK-625/seed_flights.py`, scrive `flights.json` e `flights/` nei
  documenti), bottone spento e acceso, tre punti, riga «+1,1 m/s · fino a
  1435 m · 2 lug» e «+2,0 m/s · fino a 1808 m · 3 volte · ultima 14 ago».
  La mappa di volo non si allontana col pizzico: per vedere i punti si
  sposta il pilota (`simctl location set`) e la mappa inquadra la traccia.
- **C** (#2444, in `main` 2b73f96a il 2026-12-23): «Sì, accendi»
  dell'utente dopo le foto; l'interruttore e il suo test.
- **Resta**: l'OTA 49 (il Coordinatore chiede il sì all'utente); poi la
  prova in volo dell'utente: aprire la mappa del volo con almeno un volo
  tenuto con termiche, toccare la spirale, toccare un punto.

## Esito

*(a fine task)*
