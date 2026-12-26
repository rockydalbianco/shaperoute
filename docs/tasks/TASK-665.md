# TASK-665 — «Your highest flight» a fine volo

**Stato**: codice pronto in #2533, acceso solo nell'app di prova; restano
la prova dell'utente e l'accensione per tutti
**Fase**: A i record e le righe · B accensione
**Branch**: `feat/TASK-665-flight-records` · questo file su
`docs/delega-2026-12-25`, senza PR (lotto del Coordinatore)
**ADR**: precisazione di ADR-0375 · **Dimensione**: S · **Migrazione,
server, motore, nativo, privacy**: niente

## Da dove viene

Studio del 2026-12-22, giro 12-22f voce 2. Avviato il 2026-12-25 su delega
dell'utente: le scelte aperte della parte 0 le ha prese l'agente, l'utente le
giudica nell'app di prova.

## Che cosa vede l'utente

Nella scheda di fine volo, tra la distanza e i numeri, una riga per ogni
record di sempre che il volo ha battuto, coi quadratini di «Your best
flights»: «Your highest flight 2840 m», «Your longest flight 2:14:05», «Your
farthest flight 38.20 km», «Your fastest flight 71.0 km/h». Niente se non ne
batte nessuno.

## Scelte (decise dall'agente su delega dell'utente)

| # | Domanda | Scelta |
|---|---|---|
| D1 | Quali record | Solo quelli di sempre («I tuoi record di volo»), non per decollo |
| D2 | Il primo volo | Nessuna riga: non c'è niente da battere |
| D3 | Dove stanno i record letti | Solo **in memoria**, letti prima del decollo sulla pagina «Record your flight»: nessun file, e a terra il confronto funziona anche senza rete. Se l'app è ripartita in volo, nessuna riga |
| D4 | Che cosa si confronta | Gli stessi valori che l'app manda all'API: la riga non contraddice mai «Your best flights» |
| D5 | Suono, vibrazione, post | No |
| D6 | Un valore che si legge uguale | Nessuna riga: 1800,3 m contro 1800,1 m non è un record da scrivere |
| D7 | Due voli senza rete nello stesso giorno | Il secondo si misura anche sul primo, partito o no dal telefono, scartato compreso |
| D8 | Quando si decide | Una volta sola, appena il volo finisce: dopo il salvataggio i record sono i suoi, e non si confronta mai con sé stesso |

## Testi (dell'agente su delega dell'utente: da confermare nella prova)

| en | it | de | fr | es |
|---|---|---|---|---|
| Your highest flight | Il tuo volo più alto | Dein höchster Flug | Ton vol le plus haut | Tu vuelo más alto |
| Your longest flight | Il tuo volo più lungo | Dein längster Flug | Ton vol le plus long | Tu vuelo más largo |
| Your farthest flight | Il tuo volo più lontano | Dein weitester Flug | Ton vol le plus lointain | Tu vuelo más lejano |
| Your fastest flight | Il tuo volo più veloce | Dein schnellster Flug | Ton vol le plus rapide | Tu vuelo más rápido |

## File toccati

`air/flightRecords.ts`, `air/flightBestsSeen.ts`, `air/FlightRecordLines.tsx`,
`air/flightRecordsOn.ts` (nuovi), `air/FlightFinishCard.tsx`,
`air/useFlightData.ts`, i18n.

## Prove

`air/flightRecords.test.ts` (i numeri come li tiene l'API, la pausa, le
miglia), `air/FlightRecordLines.test.tsx` (quali righe e dove, senza account,
altro account, mai contro sé stesso, due voli senza rete, spento),
`air/flightRecordsOn.test.ts`. Non girate su questo Mac (memoria finita quel giorno): le fa la CI.

## Seconda lettura

Il 2026-12-25, col codice già in `main` e la CI verde, un lettore indipendente
ha riletto la funzione. Corretto in #2573, in `main` dal 2026-12-26:

- l'API toglie dalla traccia i tratti sopra i 12 m/s (43 km/h), quindi col
  vento «Your farthest flight» poteva essere falso: tempo e distanza ora si
  contano come li conta l'API, e la riga manca dove la scheda dice un altro
  numero;
- quota e velocità massima partivano prima dello sport, e l'API può buttarle
  per sempre: ora partono dopo (**per tutti**, non dietro un interruttore);
- la scheda diceva due tempi dello stesso volo, se «Pause» arrivava dopo
  l'atterraggio: ora uno;
- dove la scheda separa «On foot» da «In the air», niente riga per tempo e
  distanza: i record contano tutto insieme (deciso dall'agente);
- il primo volo del giorno conta anche se è già partito dal telefono; uno
  scartato conta anche lui: meglio una riga in meno che una falsa.

Resta, sul server: un volo salvato è più corto del vero dove supera i 43 km/h
(`MAX_SPEED_MPS` in `track_score.py`), e così una discesa veloce in bici.

## Da provare nell'app di prova

Aprire «Registra il volo» con la rete prima del decollo (è lì che si leggono i
record), poi un volo che ne batte uno: la riga è sotto la distanza. Serve
almeno un volo già salvato.
