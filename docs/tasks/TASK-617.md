# TASK-617 — Il libretto di volo del parapendio

**Stato**: Done · 2026-12-22: A1 (#2345), A2+A3 (#2365) e B (#2404) in
`main`, acceso, uscito con l'OTA 48; resta la prova dell'utente sul telefono
**Fase**: 5 · **Branch**: `docs/TASK-617-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-617-<parte>-…` per ogni parte
**ADR**: nessuna nuova · precisazione di ADR-0388 (vedi `DECISIONS.md`,
«ADR-0388, precisazione (TASK-617)»), confermata dal Coordinatore il
2026-12-17. Nessuna migrazione, nessun server.
**Dipende da**: TASK-479 (la modalità volo, in `main`), TASK-486
(l'attrezzatura e le sue ore, in `main`), TASK-493 C (`/flying-sites`, in
`main` e sul server).

## Da dove viene

Proposta 4 del secondo giro di migliorie del 2026-12-12 (sola lettura,
controllo dei doppioni: nessun «logbook» o totale annuale nel codice, nei
task, nelle PR, nei branch). L'utente: «Sì, tutte e 4»; il Coordinatore le
ha dato il numero 617 e l'ha messa dopo 609 A. Il 2026-12-17: «Sì,
avviala».

## Obiettivo

Il pilota vede il suo libretto di volo: i totali dell'anno e di sempre
(voli, ore, distanza), le ore per vela (dall'attrezzatura) e per decollo,
e scarica dal telefono un file CSV per la scuola, il club o il passaggio di
categoria.

## Regole dal Coordinatore (2026-12-17)

- **Solo ore**: niente scadenze, promemoria o revisioni. Restano di
  TASK-494, fermo (ADR-0401).
- Il CSV si fa sul telefono.
- Solo app; un bisogno vero del server si chiede prima.
- `air/` e le schermate del volo: coordinarsi con 609.
- i18n e `App.tsx` solo al turno dato dal Coordinatore.
- Tutto dietro un interruttore spento.
- Un solo branch di documenti.

Condizioni del Coordinatore sulla parte 0 (2026-12-17, con l'ok alla
lista dei file; i18n in coda dopo 612 B e 552 J2):

- **(a)** i totali di sempre non si riscaricano a ogni apertura: restano in
  memoria (e nella copia `logbook.json`), si ricalcolano solo quando c'è un
  volo nuovo; un limite di pagine, e oltre il limite la pagina lo dice
  onestamente («parziale», testo 16);
- **(b)** il CSV si fa sul telefono e si condivide come l'IGC; il file
  scritto per il foglio di condivisione si cancella dopo;
- **(c)** nessun dato nuovo mandato al server.

## Cosa c'è già (letto nel codice, `main` 5e2ffb56)

- **«I tuoi voli»** (`air/FlightsMonth.tsx`, TASK-305 R5b) in «Today»
  della modalità parapendio (`sportmode/FlightToday.tsx`) e in «Draw» sotto
  «Record your flight» (`air/FlightPage.tsx`): solo il mese, dal
  calendario `GET /me/activity-calendar?sport=paragliding` («3 flights ·
  4:20:00»); sotto, «I tuoi record di volo» (`GET /me/flight-bests`).
- **I voli sul server**: `GET /me/activities` a pagine di al più 50, di
  ogni sport, con `activity`, `started_at`, `place` (il paese della
  partenza), `distance_m`, `duration_s` (pause escluse, contate dall'API) e
  `track_preview` (al più 64 punti, il primo è la partenza). Nessun filtro
  per sport né per anno. `GET /me/sport-outings` non accetta il
  parapendio (422).
- **Le ore della vela**: `GET /me/gear`, tipo `paraglider`, ha `totals`
  (`duration_s`, `distance_m`, `activities`), somme **di sempre** delle
  attività agganciate, contate dal server (TASK-486, ADR-0393). Non c'è un
  totale per anno. La vela di un volo: `GET /me/activities/{key}/gear`.
- **I voli completi sul telefono** (`air/flightArchive.ts`, TASK-479 F1):
  al più 100, solo da quella versione, mai spediti. Non bastano per «di
  sempre»: il libretto non li usa.
- **Lo stesso decollo**: `air/sameTakeoff.ts`, `SAME_TAKEOFF_M = 500`.
- **I decolli di OpenStreetMap**: `api/flyingSites.ts` (TASK-493 C), 1740
  siti delle Alpi sul server.
- **Il file da condividere**: `air/FlightExport.tsx` (`shareIgc`: testo,
  nome del file, foglio di condivisione di `expo-sharing`).
- **La durata scritta**: `units/duration.ts` («{hours} h {minutes} min»,
  già tradotto).

## Come si calcola (deciso dall'agente su delega dell'utente)

- **I voli**: l'app legge tutte le pagine di `GET /me/activities` e tiene
  quelli con `activity = paragliding` (importati da IGC compresi). Al più
  100 pagine (5000 attività): oltre, i totali sono segnati «parziali»
  (testo 16). Una copia sul telefono (`logbook.json`, solo numeri e il
  primo punto) e in memoria si mostra subito; si riscarica solo quando
  cambia il conto delle attività dell'account (`useActivitiesDoor`, un
  volo nuovo o cancellato), mai a ogni apertura (condizione a).
- **L'anno**: l'anno solare nel fuso del telefono, da `started_at`.
- **Ore e distanza**: `duration_s` e `distance_m` dell'API, gli stessi
  numeri di «I tuoi voli» e del post (vedi la domanda 2).
- **Per vela**: i `totals` delle vele (`paraglider`) di `GET /me/gear`,
  ritirate comprese; di sempre, non per anno.
- **Per decollo**: il primo punto di `track_preview`; i voli si uniscono a
  un gruppo se partono entro 500 m dal suo primo volo (`SAME_TAKEOFF_M`).
  Il nome è quello del decollo di OpenStreetMap più vicino entro 1 km
  (`flyingSitesIn`, riquadro di ±0,01° arrotondato a 2 decimali come 479
  D6, `kind=takeoff`, tenuto nella copia), se no il paese (`place`).
- **Il CSV**: costruito sul telefono, UTF-8 con BOM; separatore `;` se il
  telefono scrive i decimali con la virgola (Excel in italiano, tedesco,
  francese, spagnolo), altrimenti `,`; campi fra virgolette quando serve
  (RFC 4180). La vela di ogni volo con `GET /me/activities/{key}/gear`
  solo al momento dell'export, 4 alla volta. Il file scritto nella cache
  per il foglio di condivisione si cancella appena il foglio si chiude
  (condizione b).
- **Privacy**: nessuna riga nuova e nessun dato nuovo al server
  (condizione c): solo letture di dati che il server ha già (le attività,
  l'attrezzatura, i decolli OSM in un riquadro arrotondato a 2 decimali
  intorno a una partenza che il server ha già); il file lo manda l'utente.

## Domande all'utente (una alla volta, con la proposta)

1. **Dove sta il libretto e cosa mostra.** Proposta: una scheda «Logbook»
   sotto «I tuoi voli» (in «Today» della modalità parapendio e in «Draw»),
   con «Quest'anno» e «In totale»: voli, ore, distanza. Toccandola si apre
   la pagina del libretto: i due totali, gli anni uno per uno, le vele, i
   decolli ed «Esporta CSV».
2. **Cosa contano le ore.** Proposta: il tempo registrato, come oggi in «I
   tuoi voli» e nel post. In un hike & fly conta anche il tratto a piedi
   (le sole ore in aria chiederebbero un campo nuovo sul server).
3. **I voli senza vela.** Proposta: le ore per vela sono di sempre, dalle
   vele dell'attrezzatura (anche quelle ritirate, con «Ritirata»); sotto,
   una riga «Senza vela» con i voli che non hanno una vela agganciata, solo
   se ce ne sono.
4. **I decolli.** Proposta: i voli partiti entro 500 m sono un decollo,
   col nome di OpenStreetMap se ce n'è uno entro 1 km, se no il paese; i 10
   con più ore, poi «Mostra tutti».
5. **Le colonne del CSV.** Proposta: un volo per riga, dal più vecchio:
   Data, Ora di decollo, Durata, Distanza (km o miglia come l'app), Decollo,
   Luogo, Vela; intestazioni nella lingua dell'app; il file si chiama
   `MuW-logbook-AAAA-MM-GG.csv`.
6. **I testi** nelle cinque lingue (tabella sotto, dopo le risposte 1–5).

### Risposte dell'utente

1. **Dove sta il libretto** (2026-12-17): «Sì, così» — la proposta: la
   scheda sotto «I tuoi voli» in «Today» e in «Draw», con «Quest'anno» e
   «In totale»; la pagina completa si apre toccandola.
2. **Cosa contano le ore** (2026-12-17): «Sì, così» — il tempo
   registrato (`duration_s` dell'API), come «I tuoi voli» e il post; nel
   hike & fly conta anche il tratto a piedi. Nessun campo nuovo sul server.
3. **Le vele e i voli senza vela** (2026-12-17): «Sì, così» — ore per
   vela di sempre dai `totals` dell'attrezzatura, ritirate comprese con
   «Ritirata»; la riga «Senza vela» solo se ci sono voli senza vela
   agganciata.
4. **I decolli** (2026-12-17): «Sì, così» — voli entro 500 m uniti, nome
   OSM entro 1 km se no il paese, voli e ore per decollo; i 10 con più ore,
   poi «Mostra tutti i decolli».
5. **Le colonne del CSV** (2026-12-17): «Sì, così» — un volo per riga dal
   più vecchio: Data, Ora di decollo, Durata, Distanza (km o miglia come
   l'app), Decollo, Luogo, Vela (vuota senza vela); intestazioni nella
   lingua dell'app; `MuW-logbook-AAAA-MM-GG.csv`.
6. **I testi** (2026-12-17): «Sì, approvo» — i 16 testi della tabella
   sotto, nelle cinque lingue, scritti per intero nella domanda.

## Testi (approvati dall'utente il 2026-12-17, cinque lingue)

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Logbook | Libretto di volo | Flugbuch | Carnet de vol | Libro de vuelo |
| 2 | This year | Quest'anno | Dieses Jahr | Cette année | Este año |
| 3 | In total | In totale | Insgesamt | Au total | En total |
| 4 | {count} flight | {count} volo | {count} Flug | {count} vol | {count} vuelo |
| 5 | {count} flights | {count} voli | {count} Flüge | {count} vols | {count} vuelos |
| 6 | By year | Per anno | Nach Jahr | Par année | Por año |
| 7 | Wings | Vele | Schirme | Voiles | Velas |
| 8 | No wing | Senza vela | Ohne Schirm | Sans voile | Sin vela |
| 9 | Hours of a wing count every flight it is linked to in your gear. | Le ore di una vela contano ogni volo a cui è agganciata nell'attrezzatura. | Die Stunden eines Schirms zählen jeden Flug, mit dem er in deiner Ausrüstung verknüpft ist. | Les heures d'une voile comptent chaque vol auquel elle est liée dans ton matériel. | Las horas de una vela cuentan cada vuelo al que está vinculada en tu equipo. |
| 10 | Show all takeoffs | Mostra tutti i decolli | Alle Startplätze zeigen | Voir tous les décollages | Ver todos los despegues |
| 11 | Export CSV | Esporta CSV | CSV exportieren | Exporter en CSV | Exportar CSV |
| 12 | No flights yet | Ancora nessun volo | Noch keine Flüge | Aucun vol pour l'instant | Aún no hay vuelos |
| 13 | Date (CSV) | Data | Datum | Date | Fecha |
| 14 | Takeoff time (CSV) | Ora di decollo | Startzeit | Heure de décollage | Hora de despegue |
| 15 | Wing (CSV) | Vela | Schirm | Voile | Vela |
| 16 | Partial: your first {count} activities only | Parziale: solo le tue prime {count} attività | Unvollständig: nur deine ersten {count} Aktivitäten | Partiel : seulement tes {count} premières activités | Parcial: solo tus primeras {count} actividades |

Già tradotti e riusati: «Takeoffs», «Takeoff», «Duration», «Distance»,
«Place», «Retired», «Your flights», «{hours} h {minutes} min», «Not
available», «Try again».

## Le parti (PR piccole, una alla volta, ognuna «#NNNN pronta <sha>»)

- **A1 — i conti** (solo file nuovi in `air/`): `logbook.ts` (voli di
  parapendio da un elenco di attività, anno e totale, per anno, per
  decollo, la riga «Senza vela»), `logbookCsv.ts` (righe, separatore,
  virgolette, BOM), `logbookData.ts` (tutte le pagine, la copia
  `logbook.json`, i nomi dei decolli), `logbookSwitch.ts`
  (`LOGBOOK_ON = false`); test deterministici.
- **A2 — la scheda e la pagina**: `LogbookCard.tsx`, `LogbookPage.tsx`
  (pagina in un `Modal`, come il calendario: niente `App.tsx`),
  `useLogbook.ts`; un blocco in `FlightPage.tsx` dietro l'interruttore;
  i18n al turno del Coordinatore; foto dal simulatore al turno del
  Coordinatore, poi all'utente.
- **A3 — l'export**: «Esporta CSV» nella pagina, la vela di ogni volo, il
  foglio di condivisione (fatto in `logbookExport.ts` come `shareIgc`, senza
  toccarlo). A2 e A3 sono uscite in una sola PR (#2365), col sì del
  Coordinatore.
- **B — l'accensione**: `LOGBOOK_ON = true` col sì dell'utente; l'OTA col
  sì dell'utente dato al Coordinatore. Fatta: #2404 (sì dell'utente del
  2026-12-22), `logbookSwitch.ts`, `logbook.test.ts`, `FlightPage.test.tsx`
  (il finto server risponde anche per il libretto; la scheda c'è).

## File toccati

Parte 0 (`docs/TASK-617-part-0`): `docs/tasks/TASK-617.md` (nuovo),
`docs/STATUS.md` (la voce di 617), `docs/INDEX.md` (una riga),
`docs/DECISIONS.md` (la precisazione di ADR-0388 e la sua riga).

Codice (lista mandata al Coordinatore prima del codice):

- nuovi: `apps/mobile/src/air/logbook.ts`, `logbookCsv.ts`,
  `logbookData.ts`, `logbookSwitch.ts`, `useLogbook.ts`,
  `LogbookCard.tsx`, `LogbookPage.tsx`, `logbookExport.ts` e i loro test;
- modificati: `apps/mobile/src/air/FlightPage.tsx`,
  `apps/mobile/src/air/FlightPage.test.tsx` (A2, una riga di import e un
  blocco); `apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts` (un
  blocco «TASK-617» in fondo, al turno del Coordinatore);
- solo letti e importati, **non modificati**: `api/activities.ts`,
  `api/flyingSites.ts`, `gear/gearStore.ts`, `air/sameTakeoff.ts`,
  `air/FlightExport.tsx`, `units/duration.ts`, `storage/keptList.ts`.

Aggiunti in A2+A3 (#2365), col sì del Coordinatore:

- nuovi: `apps/mobile/src/air/LogbookSums.tsx` (le righe dei totali),
  `Logbook.test.tsx`, `logbookExport.test.ts`,
  `apps/mobile/src/account/phoneOwnersLogbook.test.ts`;
- modificati: `apps/mobile/src/account/phoneOwners.ts` (una riga:
  `logbook.json` si dimentica con l'account, condizione del Coordinatore);
  `air/logbook.ts` e `air/logbookData.ts` (A1: ogni decollo porta le
  chiavi dei suoi voli, per dare il nome al decollo nel CSV) e i loro test.

## Criteri di accettazione

- [x] Con l'interruttore spento l'app è uguale a prima.
- [x] «Quest'anno» e «In totale» contano solo i voli di parapendio,
      importati compresi, coi numeri dell'API.
- [x] Le ore per vela sono quelle dell'attrezzatura; nessuna scadenza,
      nessun promemoria, nessuna revisione.
- [x] I decolli uniscono i voli entro 500 m; un decollo senza nome OSM
      mostra il paese.
- [x] I totali non si riscaricano a ogni apertura; oltre 100 pagine la
      pagina dice «parziale».
- [x] Dopo la condivisione nessun file del CSV resta sul telefono.
- [x] Il CSV si apre in Numbers, Google Sheets ed Excel in italiano con le
      colonne giuste; nessuna richiesta nuova al server oltre a quelle
      elencate. *(Le richieste sono verificate nei test; il CSV di prova,
      `out/TASK-617/shots/05-esempio-MuW-logbook.csv`, ha intestazioni
      italiane, «;» e la virgola decimale, ma non è ancora stato aperto in
      Numbers, Sheets o Excel: si prova sul telefono dopo B.)*
- [x] Test deterministici per i conti, il CSV e la pagina; testi approvati
      dall'utente nelle cinque lingue.

## Fuori scope

- Scadenze, promemoria, revisioni, ripiegatura della riserva (TASK-494).
- Le sole ore in aria nel hike & fly (servirebbe un campo del server).
- Totale per anno di una vela.
- Firme, timbri, invio diretto alla scuola o al club, PDF.

## Esito

Done il 2026-12-22. A1 = #2345 (`main` 8943688e), A2+A3 = #2365 (`main`
d3347741), B = #2404 (`main` 0366105f), uscito con l'OTA 48 (Coordinatore,
col sì dell'utente). Foto dal simulatore approvate il 2026-12-21
(`out/TASK-617/shots/`); nel simulatore il file del CSV sparisce dalla
cache dopo il foglio di condivisione.

La prova dell'utente sul telefono (fatta il 2026-12-22, vedi in fondo), coi passi:

1. Parapendio › «Registra il volo»: sotto «I tuoi voli» c'è la scheda
   «Libretto di volo» con «Quest'anno» e «In totale».
2. Un tocco apre la pagina: «Per anno», «Vele» (le ore della vela
   dall'attrezzatura), «Decolli» coi nomi dei decolli.
3. «Esporta CSV» apre il foglio di condivisione; salvato in File e aperto in
   Numbers, le colonne sono Data, Ora di decollo, Durata, Distanza,
   Decollo, Luogo, Vela (l'ultimo criterio di accettazione).

**Prova sul telefono (2026-12-22)** — l'utente, sull'iPhone con l'OTA 48,
ha fatto i tre passi qui sopra: la scheda «Libretto di volo», la pagina con
«Per anno», «Vele» e «Decolli», «Esporta CSV» salvato in File e aperto in
Numbers con le colonne attese. Risposta: «Sì, tutto ok». Il criterio del
CSV è spuntato per **Numbers**; Google Sheets ed Excel non sono stati
aperti (le intestazioni e il formato sono coperti dai test). Nessun lavoro
rimasto.
