# TASK-544 — Decolli: lo storico di un decollo senza leggere tutte le corse

**Stato**: Done · 2026-12-03 · A, B, C in `main` e A, B sul server (passo
37); restano l'OTA 32 per C (Coordinatore) e la prova sul telefono
**OTA**: C (la mappa che aspetta 300 ms) esce con l'OTA 32, dal
Coordinatore; A e B sono solo server, già fuori
**Fase**: 5 · **Branch**: `docs/TASK-544-part-0` (parte 0), poi
`feat/TASK-544-a-takeoff-point`, `feat/TASK-544-b-history-reads-point`,
`feat/TASK-544-c-map-wait`
**ADR**: ADR-0430 · **Migrazione**: `0097` · numeri dal Coordinatore
(fork 3), 2026-12-03
**Origine**: scansione delle migliorie del 2026-12-03, gruppo S2, voce O18
(`out/prova-app-2026-12-03/PROPOSTE.md` sul Mac, righe 235–244)

## Obiettivo

Lo storico di un decollo (`GET /flying-sites/{id}/history`, TASK-493 B) e
la mappa dei decolli (`GET /flying-sites`, TASK-493 A e C) devono restare
veloci quando i voli salvati crescono. Per chi usa l'app **non cambia
niente**: stessi numeri, stessa scheda, stessa mappa; la mappa chiede i
siti 300 ms dopo l'ultimo movimento invece che a ogni movimento.

## Il problema (O18)

1. **Lo storico legge tutte le corse di parapendio.**
   `flying_history.py` (`FLIGHTS_NEAR`, righe 62–84) unisce il decollo con
   ogni corsa `paragliding` la cui traccia parte entro 20 km, con
   `ST_StartPoint(r.track)` calcolato riga per riga: nessun indice lo
   aiuta. Per ognuna scarica la traccia intera **tre volte**
   (`ST_DumpPoints` per latitudini, longitudini e tempi) e trova il punto
   di decollo in Python (`_flight`, righe 132–138). Oggi i voli sono pochi
   e c'è la cache di 10 minuti; il costo cresce col database.
2. **La mappa chiede il riquadro a ogni fine movimento.**
   `TakeoffsMap.tsx` (`show`, righe 154–177) manda una richiesta per ogni
   messaggio `box` della pagina della mappa, senza attesa: un trascinamento
   a scatti ne manda molte; vale solo l'ultima.
3. **Il filtro del riquadro non usa l'indice.** `flying_sites.py`
   (`sites_in`, righe 173–177) filtra con `point::geometry && …`: l'indice
   GIST di `0086` è su `point` come `geography`, il cast lo scavalca.

## La soluzione (ADR-0430)

- **Il punto di decollo salvato**: una colonna nuova
  `runs.takeoff_point geography(Point, 4326)`, piena solo per le corse
  `paragliding` con traccia, con un **indice GIST parziale**
  (`WHERE takeoff_point IS NOT NULL`). È lo stesso punto che lo storico
  calcola oggi: il primo punto del primo tratto in volo (`air_legs` di
  `flight_legs.py`), altrimenti il primo punto della traccia.
- **Lo storico** cerca le corse con `ST_DWithin(r.takeoff_point, f.point,
  300)` sull'indice e non scarica più le tracce.
- **Il riquadro della mappa**: un indice GIST sull'espressione
  `(point::geometry)` di `flying_sites`, così la query di oggi lo usa
  **senza cambiare una riga** e senza cambiare quali siti escono (vedi
  «Scelte tecniche», 3).
- **L'app** aspetta 300 ms dall'ultimo `box` prima di chiedere.

## Le parti

### Parte 0 — documenti (questo branch)

Task file, ADR-0430, voce in `STATUS.md`. Nessun codice.

### Parte A — Il punto di decollo salvato (server)

- Migrazione `0097_takeoff_point.sql`: `ALTER TABLE runs ADD COLUMN
  takeoff_point geography(Point, 4326)` (nullable, senza default: nessuna
  riscrittura della tabella); `CREATE INDEX runs_takeoff_point ON runs
  USING gist (takeoff_point) WHERE takeoff_point IS NOT NULL`;
  `CREATE INDEX flying_sites_point_geom ON flying_sites USING gist
  ((point::geometry))`.
- Modulo nuovo `flight_takeoffs.py`:
  - `refresh_takeoff(conn, run_id)`: legge tempi e punti della traccia
    **una volta** e le parti del volo da `run_stats`, calcola il punto con
    `air_legs` e scrive `runs.takeoff_point`; NULL se la corsa non è
    `paragliding` o non ha traccia.
  - `backfill(database)` e `main()` (`python -m
    shaperoute_api.flight_takeoffs`): ogni corsa `paragliding` con traccia
    e `takeoff_point` NULL, una alla volta in una transazione corta, come
    il backfill di `run_stats.py`. Una seconda volta non fa niente.
- Tre agganci di una riga ciascuno, dove il punto può cambiare:
  - `activities.py`, `save`: dopo l'`INSERT INTO runs` di una corsa
    `paragliding` (anche importata da un file);
  - `run_stats.py`, `save`: dopo aver scritto le parti del volo
    (`run["activity"] == FLIGHT`);
  - `drawings.py`: dopo `UPDATE runs SET activity` (una corsa che diventa
    o smette di essere parapendio).
- Lo storico **non cambia ancora** in A: legge come oggi. Così il server
  può avere colonna e backfill prima che qualcuno la legga (vedi
  «Il backfill»).

### Parte B — Lo storico legge il punto salvato (server)

- `flying_history.py`: `FLIGHTS_NEAR` diventa una ricerca
  `r.activity = 'paragliding' AND r.takeoff_point IS NOT NULL AND
  ST_DWithin(r.takeoff_point, f.point, TAKEOFF_M)`, senza `ST_DumpPoints`;
  `_flight` non misura più la distanza in Python. Cadono `CANDIDATE_M`
  (20 km) e `metres_between`/`takeoff_index` se nessun altro li usa
  (`takeoff_index` resta se lo usa `flight_takeoffs.py`).
- Risposta, cache di 10 minuti, soglia dei 3 piloti, record e «in volo
  adesso» identici.

### Parte C — La mappa aspetta 300 ms (app)

- `TakeoffsMap.tsx`: `show(box)` parte 300 ms dopo l'ultimo messaggio
  `box`; un `box` nuovo annulla l'attesa di prima; il timer si cancella
  quando la pagina si chiude. Resta il controllo «vale solo l'ultima
  risposta» (`asked`) per le richieste già partite.
- Nessun testo nuovo, nessuna dipendenza, nessun file di `src/air/`.

## Il backfill delle corse di prima

Le corse salvate prima della parte A hanno `takeoff_point` NULL: le riempie
`python -m shaperoute_api.flight_takeoffs`. **Lo lancia l'utente sul
server**, con uno script di passo che scrive il Coordinatore
(`out/coordinatore/`, una riga per comando, guardia contro il secondo
giro come gli altri passi). L'ordine:

1. **Passo con la parte A** (codice in `main`): deploy; all'avvio l'API
   applica la `0097` (una transazione; l'indice parziale nasce vuoto,
   quindi il blocco delle scritture su `runs` dura il tempo di una lettura
   della tabella). Subito dopo:
   `docker compose exec -T api python -m shaperoute_api.flight_takeoffs`.
   Stampa quante corse ha riempito. Le corse salvate da qui in poi hanno
   già il punto (gli agganci di A). Lo storico legge ancora come prima:
   nessun numero cambia mentre il backfill gira.
2. **Passo con la parte B** (anche lo stesso giorno, dopo il punto 1):
   deploy. Prima del deploy lo script rilancia il backfill (deve stampare
   «the takeoff of 0 flight(s)»; il numero «without a point» conta le sole
   tracce vuote, che restano NULL e non sono un errore) e un controllo in
   sola lettura:
   `SELECT count(*) FROM runs WHERE activity = 'paragliding' AND track IS
   NOT NULL AND NOT ST_IsEmpty(track) AND takeoff_point IS NULL` → 0.
   `runs.track` è `LineStringM`: ogni punto ha il tempo, e una linea ha
   almeno due punti; solo una traccia vuota resta senza decollo.

Com'è andata (2026-12-03): il Coordinatore fa il **passo 37 in due fasi**.
Fase 1: server a `839ce1af` (solo A), la `0097` all'avvio, il backfill due
volte, il controllo; se non dà 0 lo script si ferma lì. Fase 2, solo col
controllo a 0: server allo SHA con B. Così B non va mai sul server prima
del backfill e la cache di 10 minuti non serve buttarla. Nessun dato degli utenti si
cancella; il punto è derivato dalla traccia: se serve tornare indietro,
il deploy di prima ignora la colonna (la `0097` resta, una migrazione non
si toglie).

## Scelte tecniche (decise dall'agente su delega dell'utente)

1. **Una colonna su `runs`, non una tabella a parte.** Un punto per corsa,
   cancellato con la corsa senza altro codice; l'indice parziale tiene
   fuori tutte le corse che non sono voli.
2. **Il punto si calcola in Python, non con un trigger.** La regola è
   `air_legs` di `flight_legs.py`, la stessa dell'app
   (`src/air/flightLegs.ts`): copiarla in SQL dentro una migrazione la
   renderebbe immodificabile.
3. **Il riquadro con un indice sull'espressione, non con `&&` su
   `geography`.** La proposta O18 diceva «filtro sulla colonna
   `geography`»: `point && ST_MakeEnvelope(…)::geography` confronta però
   un altro riquadro (lati geodetici, scatole in 3D) e vicino al bordo di
   un riquadro largo qualche grado può prendere o perdere siti. L'indice
   su `(point::geometry)` dà la stessa velocità con le stesse righe di
   oggi, e `flying_sites.py` non si tocca.
4. **Cadono i 20 km dall'inizio della traccia.** Servivano solo a
   restringere i candidati prima del calcolo in Python. Ora un volo conta
   se il suo decollo è entro 300 m, come la regola promessa: un hike & fly
   partito a piedi a più di 20 km (prima escluso) adesso conta.
5. **La distanza la misura PostGIS** (`geography`, sullo sferoide) invece
   della formula sulla sfera di `metres_between`: a 300 m la differenza è
   di un paio di metri; nessun test sta sul filo.
6. **Due parti server, A prima di B**, perché lo storico non legga mai una
   colonna vuota: niente codice di ripiego per le corse senza punto.

## Scelta di prodotto

Nessuna: l'utente non vede differenze (stessi numeri, stessi testi; un
volo hike & fly partito a più di 20 km dal decollo ora conta, come diceva
già la regola dei 300 m di ADR-0400). La parte 0 non porta domande.

## Criteri di accettazione

- [x] Dopo A, ogni corsa `paragliding` con traccia salvata, modificata
      (parti del volo) o diventata parapendio ha `takeoff_point` uguale al
      punto che lo storico di oggi calcola; le altre corse NULL.
- [x] Il backfill riempie le corse di prima e, rilanciato, riempie 0.
- [x] Dopo B, le risposte di `GET /flying-sites/{id}/history` sono quelle
      di prima per gli stessi voli (i test di `test_flying_history.py`
      restano verdi senza cambiare le attese), e la query dello storico
      usa `runs_takeoff_point` senza `ST_DumpPoints`.
- [x] `GET /flying-sites` dà gli stessi siti di prima e la sua query usa
      `flying_sites_point_geom`.
- [x] Nell'app, movimenti ravvicinati della mappa portano a una sola
      richiesta, col riquadro dell'ultimo, 300 ms dopo.
- [x] Nessun testo, nessuna riga di privacy, nessuna dipendenza nuova.

## Test deterministici

Parte A, `services/api/tests/test_flight_takeoffs.py` (nuovo, database
vero come gli altri):

- volo con parti: il punto è il primo punto della prima parte in volo;
  senza parti, il primo punto della traccia; PUT delle parti dopo il
  salvataggio sposta il punto;
- corsa a piedi: NULL; un post che cambia lo sport in parapendio lo
  riempie, e tornando a corsa lo svuota;
- backfill: dopo aver svuotato la colonna a mano, la riempie con gli
  stessi punti; il secondo giro conta 0;
- piano della query: con `SET enable_seqscan = off`, `EXPLAIN` della
  ricerca entro 300 m nomina `runs_takeoff_point`, e quello di `sites_in`
  nomina `flying_sites_point_geom`.

Parte B, `services/api/tests/test_flying_history.py`: i test di oggi senza
cambiare le attese; più due: un hike & fly partito a 25 km che decolla
entro 300 m conta; una corsa col punto NULL (svuotato a mano) non conta.

Parte C, `apps/mobile/src/takeoffs/TakeoffsMap.test.tsx` (timer finti di
jest): tre `box` entro 300 ms → una sola chiamata a `flyingSitesIn` col
terzo riquadro; nessuna chiamata prima dei 300 ms; nessuna chiamata dopo
lo smontaggio. In locale: i soli test toccati, `tsc`, `ruff`, `black`; la
suite intera la fa la CI.

## File toccati

Parte 0 (soli documenti, branch senza PR, nel giro di documenti del
Coordinatore):

```
docs/tasks/TASK-544.md        (nuovo)
docs/DECISIONS.md             (ADR-0430 in «Voci nuove» e la riga nell'indice)
docs/STATUS.md                (la voce di TASK-544)
```

Parte A (server):

```
services/api/migrations/0097_takeoff_point.sql        (nuovo)
services/api/shaperoute_api/flight_takeoffs.py        (nuovo)
services/api/shaperoute_api/activities.py             (una chiamata dopo l'INSERT)
services/api/shaperoute_api/run_stats.py              (una chiamata in save)
services/api/shaperoute_api/drawings.py               (una chiamata dopo UPDATE runs SET activity)
services/api/tests/test_flight_takeoffs.py            (nuovo)
```

Parte B (server):

```
services/api/shaperoute_api/flying_history.py
services/api/tests/test_flying_history.py
```

Parte C (app):

```
apps/mobile/src/takeoffs/TakeoffsMap.tsx
apps/mobile/src/takeoffs/TakeoffsMap.test.tsx
```

Documenti dopo il codice (stesso branch della parte 0): `docs/DATABASE.md`
(la `0097`), `docs/API.md` (come si trova il decollo), questo file,
`docs/STATUS.md`, `docs/DECISIONS.md`, `docs/archive/COMPLETATI.md`.

`schemas.py` non si tocca (niente `engine.zip` da rifare); nessun file di
`src/air/`.

## Fuori scope

- `LIVE_NOW` («in volo adesso»): legge già solo le live in corso.
- La cache di 10 minuti, la soglia dei piloti, i record.
- Il vento sulla scheda (ex parte D di TASK-493) e le scadenze della vela
  (TASK-494, ferma).

## Registro

- 2026-12-03 — parte 0: task, ADR-0430 (Proposta), voce in `STATUS.md`;
  branch `docs/TASK-544-part-0`, liste dei file al Coordinatore. Nessuna
  domanda all'utente.
- 2026-12-03 — via del Coordinatore per A, B, C con le liste della parte 0.
  **A** #1895 in `main` (`839ce1af`): `0097`, `flight_takeoffs.py`, tre
  agganci. **C** #1896 in `main` (`233f22d0`; il primo rosso era
  `videoPage.test.ts`, non di questo task, rilanciato). **B** #1899
  (`6ded9d81`, CI verde) al Coordinatore. Tutto nelle liste, nessun file
  fuori. Prossimo: passo sul server del Coordinatore (deploy di A,
  `python -m shaperoute_api.flight_takeoffs`, poi deploy di B dopo il
  controllo a 0), lanciato dall'utente; OTA per C dal Coordinatore; poi la
  chiusura (Done, riga in `archive/COMPLETATI.md`).
- 2026-12-03 — **B** #1899 in `main` (`4c032567`). **Passo 37** del
  Coordinatore, lanciato dall'utente, in due fasi: fase 1 server a
  `839ce1af` con la `0097`, il backfill ha riempito 1 volo, il secondo giro
  0, 0 voli senza punto, controllo con `NOT ST_IsEmpty` a 0; fase 2 server
  a `4c032567`: salute, impronte del motore, catalogo, venti e conteggi
  come prima, nessun errore.

## Esito

**Done il 2026-12-03.** Lo storico di un decollo trova i suoi voli
sull'indice parziale di `runs.takeoff_point` e non scarica più le tracce;
il riquadro della mappa usa l'indice sull'espressione; l'app chiede i siti
300 ms dopo l'ultimo movimento. Per chi usa l'app nessun numero e nessun
testo cambia, salvo un hike & fly partito a piedi a più di 20 km dal
decollo, che ora conta (la regola dei 300 m).

PR: parte 0 e documenti sul branch `docs/TASK-544-part-0` (lotto dei
documenti del Coordinatore); A #1895 (`839ce1af`), C #1896 (`233f22d0`),
B #1899 (`4c032567`).

Restano, dopo la chiusura:

- **OTA 32** con la parte C, dal Coordinatore.
- **La prova sul telefono**, dopo l'OTA: aprire «Takeoffs», trascinare la
  mappa a scatti; i siti arrivano appena la mappa si ferma, senza scatti
  né avvisi «could not be loaded».
