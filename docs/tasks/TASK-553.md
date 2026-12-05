# TASK-553 — Motore più veloce, stessi percorsi

**Stato**: Done · 2026-12-05 · M-a #1986 (`5bd9c5b3`), M-b #2013
(`8c8bbc60`), M-c #2026 (`def98dec`), unite per decisione dell'utente;
restano il passo 43 sul server (M-c), l'OTA dopo il 36 (M-c) e la lettura
di `job_times`
**Fase**: 5 · **Gruppo**: 1 della scansione «migliorie 12-04» (approvata
dall'utente il 2026-12-04, «Sì, tutti e 7»; numero dal Coordinatore, fork 4)
**Branch**: parte 0 `docs/TASK-553-part-0` (senza PR, la raccoglie il
Coordinatore); poi una PR per parte: `feat/TASK-553-a-same-routes`,
`feat/TASK-553-b-corridor`, `feat/TASK-553-c-forkserver`
**ADR**: ADR-0438 (una sola per il task, assegnata dal Coordinatore il
2026-12-05)
**Chi unisce**: **l'utente** (PR del motore, cambiano l'impronta)
**Si incrocia con**: TASK-554 (server, Explore e memoria: non tocca
`route_engine/`), TASK-558 (pulizia, import pesanti dell'app: non tocca il
motore)

## Obiettivo

Il motore trova lo stesso percorso di oggi, **bit per bit**, in meno tempo:
meno lavoro ripetuto in ogni traccia, meno lavoro a ogni avvio di processo.
Nessun percorso cambia, nessun testo o schermata cambia.

## Contesto da leggere

- `out/prova-app-2026-12-04/PROPOSTE.md` (copia principale), «Gruppo 1»;
  il rapporto intero: `out/prova-app-2026-12-04/lettura/route-engine.md`
  (proposte 1–10, numerate come qui sotto).
- ADR-0320 (la prova «stessi percorsi» e `SAME_ROUTES_AS`), ADR-0362 (lo
  stesso tipo di lavoro, bit per bit, sulle tabelle per grafo): cercarle con
  grep in `docs/DECISIONS.md`.
- `services/api/shaperoute_api/route_store.py` (`SAME_ROUTES_AS`,
  `code_fingerprint`) e `services/api/tests/test_same_routes.py`.
- TASK-248 per M-c (perché le partenze vicine non usano `Pool`).

## Misure di partenza (2026-12-05, ripetute in piccolo)

Script e risultati: `out/TASK-553/misure_parte0.py` e `misure_parte0.txt`
nella copia principale. Mac, Python 3.12 della venv dell'API, motore di
`origin/main` 32e44779, dati sintetici, un processo solo. Sono più bassi di
quelli della lettura del 12-04 (Mac meno carico), ma i rapporti tengono.

| Pezzo | Oggi | Prototipo | Note |
|---|---|---|---|
| Nodo più vicino, 60k nodi × 64 punti (prop. 2) | 10,1 ms | 1,9 ms | finestra ordinata per x, **stesse risposte** |
| `twice_drawn`, un contorno da 65 punti (prop. 6) | 0,82 ms | 0,048 ms | 66 forme, **0 lati diversi** |
| `twice_drawn` su tutte le 66 forme | 62 ms | — | |
| Corridoio, 150k punti × 64 segmenti (prop. 1) | 68 ms | — | a traccia (e a lettera a penna alzata) |
| Peso di Dijkstra, a chiamata (prop. 10) | 118 ns | 71 ns | tuple al posto di `frozenset` |
| `import osmnx` a caldo (prop. 5) | 0,2–0,4 s | — | 1,35 s visto una volta a freddo |
| `import route_engine.shapes` (prop. 8) | 0,21 s | — | numpy compreso |
| `import route_engine.nearby_starts` (prop. 4) | 0,25 s | — | lo paga ogni worker `spawn` |

Due cose viste misurando, da ricordare nel codice:

- la venv dell'API ha `route_engine` installato dalla copia principale
  (vecchio percorso con il link): ogni misura e la prova «stessi percorsi»
  vanno lanciate con il motore del worktree **per primo** su `sys.path`
  (`PYTHONPATH=…/services/route-engine`), altrimenti misurano `main`;
- ogni modifica a `route_engine/` cambia anche `engine.zip` (il motore del
  telefono lo impacchetta intero): `tools/phone_engine/test_phone_engine.py`
  diventa rosso finché non si ricostruisce, **per ultimo**, dopo l'ultimo
  merge di `main`.

## Parti

Ogni parte è una PR, con la sua prova «stessi percorsi»: `python
tests/test_same_routes.py` da `services/api` sul Mac (darwin-arm64), con il
motore del worktree per primo; confronto degli hash con la prova precedente;
righe «nuova → precedente» in `SAME_ROUTES_AS` per «tutti tranne il nuoto» e
per il nuoto (la pagaia solo se si sposta); file nuovi in
`tests/fixtures/same_routes/`. Se un hash cambia, la parte **si ferma**: è un
percorso diverso, non si aggiunge la riga.

### M-a — un PR «bit per bit», una prova

Stessa aritmetica per elemento, cambia solo quante volte o su quali coppie
si calcola.

1. **Nodi vicini con finestra ordinata** (prop. 2): ordine dei nodi per x
   tenuto per grafo (cache come `_node_table`); `nearest_nodes` cerca in una
   finestra che raddoppia finché il migliore non è dentro il raggio, con
   l'`argmin` sui candidati in ordine di indice (stesso pareggio); in
   `_route_through_zones` la zona di ogni ancora viene dalla finestra,
   rimessa in ordine di indice (stesso ordine di `add_edge` del pozzo); la
   proiezione dei nodi con la stessa origine si fa una volta.
2. **Memo condiviso nella seconda ricerca dei baffi** (prop. 3): `search`
   tiene, per contorno (la chiave di `_remembered`), percorso, similarità e
   quota di baffi; `road_fit` memorizzato per (posizione, scala); la
   `RoadMask` costruita una volta e passata alla seconda `_search`.
3. **`import osmnx` solo quando serve** (prop. 5): in `read_graph` e in
   `OsmnxSource.load` l'import scende nei rami che lo usano (graphml,
   download), non prima di leggere il pickle.
4. **`twice_drawn` vettoriale** (prop. 6): matrice lati × lati con la stessa
   formula per coppia, a blocchi per i contorni lunghi; `shape_similarity`
   calcola la tolleranza una volta e la passa a `fit_similarity`.
5. **Cache nella classifica delle parole** (prop. 7): `shift_grid()`
   costante; `word.line(start)` e `word.strokes(start)` tenuti per (parola,
   start) in un dict locale della ricerca (non sull'oggetto `Word`, per non
   toccare `words.py`).
6. **Outline al primo uso** (prop. 8): `SHAPES` resta un dizionario di
   sola lettura con le stesse chiavi, ma il file JSON si legge e si valida
   alla prima richiesta di quella forma; `SUPPORTED_SHAPES`, `get_shape`,
   `in_pieces` e i test che fanno `SHAPES.items()` restano come sono.
7. **Peso di Dijkstra senza `frozenset`** (prop. 10, prima metà): `used`
   tiene le due tuple (u, v) e (v, u); `costs[u, v]` letto una volta.

Test nuovi: per 1, 4 e 6 il confronto con la versione di oggi, tenuta nel
file di test come riferimento (stesse risposte su grafi e forme sintetiche,
pareggi compresi; tutte le forme del catalogo per `twice_drawn`). Più un
confronto punto per punto fuori dal repository su 3–4 zone vere della cache
locale (`data/cache/` della copia principale: Milano, Barcellona, Bologna,
Levico), script e risultati in `out/TASK-553/`.

**Stato M-a (2026-12-05)**: unita, PR #1986 (merge `5bd9c5b3`, CI verde).
Prova `21d14546fe6c`: 9 hash su 9 uguali a `a50f813f6892` (main); righe
`SAME_ROUTES_AS` engine `21d14546fe6c`, nuoto `ae9c68f0fa65`, pagaia
`8a4ff90956e1`. Zone vere: 32 piani su 32 identici, 41,4 → 32,8 s
(`out/TASK-553/confronto-main-ma.txt`). Misure in `out/TASK-553/misure_ma.txt`:
nodi vicini 23 → 2,6 ms, `twice_drawn` 1,86 → 0,12 ms, import di
`nearby_starts` 0,53 → 0,20 s. `test_first_placement[levico heart 1000]`
fallisce uguale anche su main sul Mac (librerie), non per la M-a.

### M-b — il corridoio (da solo)

Prop. 1, versione A (bit per bit): griglia sui punti distinti del grafo;
per ogni cella un limite superiore (distanza dal centro cella più mezza
diagonale, più 1 m di margine) e per ogni segmento un limite inferiore
(rettangolo cella contro rettangolo segmento); la formula **di oggi**
(`distance_to_segments`, stessi `ax`, `abx`, `ab2`) solo sulle coppie che
possono vincere. Il minimo su un sottoinsieme che contiene il segmento più
vicino è lo stesso float. Non la versione con `shapely.distance` (cambia le
ultime cifre).

Test nuovo: confronto esatto con la funzione di oggi su punti e contorni
sintetici (anche celle vuote, segmenti lunghi, punti sul contorno). Più il
confronto su zone vere come in M-a: le fixture della prova sono piccole e
non toccano la potatura.

**Stato M-b (2026-12-05)**: unita, PR #2013 (merge `8c8bbc60`, CI verde).
Prova `03eab452d46d`: 9 hash su 9 uguali a `21d14546fe6c` (M-a); righe
`SAME_ROUTES_AS` motore `03eab452d46d`, nuoto `95e194a82958`, pagaia
`34ef85dd255b`. Zone vere: 32 piani su 32 identici alla M-a
(`out/TASK-553/confronto-ma-mb.txt`; i tempi totali non confrontabili, Mac
carico). Corridoio 150k punti × 64 lati circa 73 → 27 ms; su Milano e
Bologna 2,5–3,3 volte più veloce (`out/TASK-553/misure_mb.txt`). Celle da
100 m, scelte sulle zone vere.

### M-c — forkserver per le partenze vicine (da solo)

Prop. 4: `_Workers` usa il contesto `forkserver` con
`set_forkserver_preload(["route_engine.nearby_starts"])` dove c'è (Linux,
macOS), `spawn` altrove come oggi. Restano `Process` + `Pipe`, niente `Pool`
(TASK-248). I percorsi calcolati non cambiano; **può cambiare quali partenze
vicine arrivano entro la scadenza** (più spesso tutte), quindi la scelta
finale tra le partenze può essere diversa, mai peggiore per il punteggio.
Da guardare sul server nei log dei tempi (`job_times`) dopo il rilascio.

**Domanda per l'utente prima del codice di M-c** (proposta pronta: sì, con
il controllo dei log): va bene che, a parità di richiesta, a volte esca un
percorso diverso perché arrivano in tempo più partenze vicine? Oggi succede
già, secondo il carico del server.

**Stato M-c (2026-12-05)**: unita, PR #2026 (merge `def98dec`, CI verde).
Risposta dell'utente alla domanda: «Sì, va bene» (più partenze in tempo
possono cambiare la scelta finale, mai peggiore; controllo di `job_times`
dopo il rilascio). `forkserver` solo su Linux (il server): su macOS una
fork dopo le librerie di NumPy non è sicura, su Windows e sul telefono resta
`spawn`. Sesto file approvato dal Coordinatore:
`services/route-engine/tests/test_nearby_workers.py` (il test fissava la
classe `Process` di `spawn`). Prova `17ef3bbcf27e`: 9 hash su 9 uguali a
`03eab452d46d`; righe `SAME_ROUTES_AS` motore `17ef3bbcf27e`, nuoto
`e7605969c56c`; pagaia invariata (`34ef85dd255b`). Riga tenuta d'accordo col
Coordinatore: ogni percorso da una partenza resta bit per bit. Confronto su
zone vere saltato d'accordo col Coordinatore (`plan_route` non importa
`nearby_starts`); test delle partenze vicine con `forkserver` forzato sul
Mac 54/54 verdi. Misura: 4 worker 0,18 s → 0,01 s dal secondo giro
(`out/TASK-553/misure_mc.txt`). `job_times` sul server: la base di prima
della M-a è andata persa al passo 41; il passo 42 salva le righe prima del
deploy; script `out/TASK-553/lettura_job_times.py`.

## Criteri di accettazione

- [x] M-a, M-b, M-c: ognuna con la prova «stessi percorsi» verde (stessi 9
      hash della prova precedente) e le sue righe in `SAME_ROUTES_AS`.
- [x] M-a: i test di confronto con le versioni di oggi passano; il
      confronto su 3–4 zone vere dà 0 differenze, scritto in `out/TASK-553/`.
- [x] M-a: misurato di nuovo con `misure_parte0.py` (e un piano intero su
      una zona vera): nodi vicini e `twice_drawn` almeno 3 volte più veloci;
      una zona letta dal pickle non importa più osmnx; importare
      `route_engine.shapes` non legge nessun outline.
- [x] M-b: test di confronto esatto verde; 0 differenze su zone vere;
      corridoio almeno 2 volte più veloce su 150k punti × 64 segmenti.
- [x] M-c: un worker nasce col motore già importato (misurato); i test delle
      partenze vicine e dell'API restano verdi, nessun `Pool`; risposta
      dell'utente alla domanda sopra.
- [x] `engine.zip` ricostruito per ultimo in ogni PR,
      `tools/phone_engine/test_phone_engine.py` verde.
- [x] Nessun import da `services/api/` o `services/ai/` dentro il motore.

## File toccati

Parte 0:

```
docs/tasks/TASK-553.md
```

M-a:

```
services/route-engine/route_engine/network.py
services/route-engine/route_engine/optimizer.py
services/route-engine/route_engine/metrics.py
services/route-engine/route_engine/shapes/__init__.py
services/route-engine/tests/test_task553_same_answers.py      (nuovo)
services/api/shaperoute_api/route_store.py                    (solo righe SAME_ROUTES_AS)
services/api/tests/fixtures/same_routes/<impronta>.json       (nuovi)
apps/mobile/assets/engine/engine.zip                          (ricostruito)
docs/tasks/TASK-553.md
```

M-b:

```
services/route-engine/route_engine/network.py
services/route-engine/tests/test_task553_corridor.py          (nuovo)
services/api/shaperoute_api/route_store.py                    (solo righe SAME_ROUTES_AS)
services/api/tests/fixtures/same_routes/<impronta>.json       (nuovi)
apps/mobile/assets/engine/engine.zip                          (ricostruito)
docs/tasks/TASK-553.md
```

M-c:

```
services/route-engine/route_engine/nearby_starts.py
services/route-engine/tests/test_task553_forkserver.py        (nuovo)
services/route-engine/tests/test_nearby_workers.py            (una riga, approvato il 2026-12-05)
services/api/shaperoute_api/route_store.py                    (solo righe SAME_ROUTES_AS)
services/api/tests/fixtures/same_routes/<impronta>.json       (nuovi)
apps/mobile/assets/engine/engine.zip                          (ricostruito)
docs/tasks/TASK-553.md
```

Fuori dal repository: `out/TASK-553/` nella copia principale (misure,
confronti su zone vere).

## Fuori scope

- Prop. 9 (`_road_points` per grafo, `StreetDirections` da lì) e la seconda
  metà della 10 (dict dei costi pigro): bit per bit anche loro, ma non nella
  lista approvata; da proporre dopo M-a se le misure lo giustificano.
- Prop. 11 (ritaglio bici) e 12 (copie dei dict nel ritaglio): solo dopo un
  profilo vero che ne confermi il peso.
- Il corridoio con `shapely.distance` (cambia le ultime cifre).
- Una Dijkstra scritta in proprio (deve rifare i pareggi di networkx).
- `words.py`, `street_grid.py`, `zone_crop.py`, `prune_parallel_spurs`,
  `validation.retraced`: non si toccano qui.
- Qualsiasi cambio di percorso: se un hash della prova cambia, la parte si
  ferma e si chiede.

## Esito

Done il 2026-12-05: le tre parti in `main`, ognuna con la prova «stessi
percorsi» uguale 9 su 9 alla precedente e le sue righe `SAME_ROUTES_AS`
(impronte del codice: M-a `21d14546fe6c`, M-b `03eab452d46d`, M-c
`17ef3bbcf27e`; le risolte restano quelle di prima, sul server non si
ridisegna niente). Nodi vicini da 23 a 2,6 ms, `twice_drawn` da 1,86 a
0,12 ms, import di `nearby_starts` da 0,53 a 0,20 s, corridoio 2,5–3,3
volte più veloce su zone vere; con `forkserver` (solo Linux) un gruppo di
worker risponde in 0,01 s invece di 0,18 s dal secondo in poi (Mac).
Zone vere: 32 su 32 identiche per M-a e M-b.

Cosa resta, fuori dal codice (li tiene il Coordinatore, ognuno col sì
dell'utente):

- server: M-a col passo 41 (fatto), M-b col passo 42, M-c col passo 43
  (impronta del codice attesa `17ef3bbcf27e`);
- telefono: M-a e M-b nell'OTA 36 (uscito), M-c nell'OTA successivo;
- `job_times`: dopo il passo 42 confrontare il periodo M-a (righe salvate
  prima del deploy) col periodo M-b, e dopo il passo 43 il periodo M-c
  (quota di partenze vicine senza risposta e `chosen` ≠ 0), con
  `out/TASK-553/lettura_job_times.py`.
