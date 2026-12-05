# TASK-554 — Server: Explore più veloce e il catalogo più leggero in memoria

**Stato**: In chiusura · A (#1975) e B (#1981) armate da fork 4, si
uniscono a CI verde; sul server col prossimo passo, col sì dell'utente.
A2 e C chiuse senza codice con le letture del server (vedi «Esito»)
**Fase**: 5 · **Branch**: parte 0 `docs/TASK-554-part-0` (senza PR, la
raccoglie il lotto docs del Coordinatore); poi una PR per parte
**ADR**: nessuna per A e B (stesso risultato, nessuna scelta architetturale);
una per C (i worker fanno anche i percorsi a tema e i tratti), da chiedere
al Coordinatore quando C parte (prossimo libero oggi ADR-0438)
**Numero**: dal Coordinatore (fork 4), 2026-12-04
**Si incrocia con**: TASK-551 (ha toccato `recommended.py`, chiusa), TASK-276
(i worker di `RouteProcesses`), TASK-559 (CI: nessun file in comune)

## Obiettivo

Meno CPU e meno memoria nel processo dell'API, **senza cambiare niente di
quello che l'app riceve**: stesse risposte byte per byte di `GET /recommended`,
`GET /recommended-routes`, `GET /recommended-routes/{id}`, `GET /catalog`,
`POST /themed-route-jobs`, `POST /stroke-matches`. Il motivo è il server:
la lettura delle foto del cibo (Ollama) chiede memoria libera che oggi il
catalogo tiene occupata.

## Da dove viene

Gruppo 2 («Server: Explore e memoria») della lettura del 2026-12-04:
`out/prova-app-2026-12-04/PROPOSTE.md` nella copia principale, rapporto
completo in `out/prova-app-2026-12-04/lettura/api-ai.md` (punti 1–3).
L'utente ha detto sì a tutti e 7 i gruppi il 2026-12-04. Il rapporto aveva
solo stime: le misure qui sotto le sostituiscono.

## Misure di partenza (2026-12-05, Mac, catalogo di `main` 32e44779)

Script e risultati in `out/TASK-554/` della copia principale
(`misura_catalogo.py`, `misura_memoria.py`, `misura_catalogo.txt`), una città
alla volta, mai tutto il catalogo in memoria insieme.

| Cosa | Misura |
|---|---|
| Catalogo | 63 città, 4 782 percorsi, 4 553 138 punti, 95 MB di JSON |
| Lettura di tutti i file (`parse_city`) | 4,8 s |
| Memoria dei punti come tuple Python | 113 B a punto (Milano) → **≈ 512 MB** |
| Stessi punti in `numpy` float64 | 16 B a punto → **≈ 73 MB**; ritorno ai float identico |
| `line_key` di tutti i percorsi | 7,9 s (1,74 µs a punto) |
| `GET /recommended` a Milano Duomo, 5 km | 171 percorsi vicini: `near()` 1,9 ms, **`line_key` 256 ms** |
| idem a Roma centro | 56 percorsi: `line_key` 88 ms |
| `page()` di `/catalog` (40 percorsi) | 4–7 ms a pagina |

Sul server (ARM, CPU più lenta del Mac) i 256 ms di Milano saranno di più, col
GIL tenuto: le altre richieste aspettano. Mancano tre letture che solo il
server sa dare (quante corse ha `runs`, quanto costa la sua query, quanto
sono usati percorsi a tema e tratti, la memoria dei processi):
`out/TASK-554/letture-server.sh`, **solo letture** (`BEGIN READ ONLY`,
`docker stats`, grep nei log), da far girare al Coordinatore.

## Parti (una PR ciascuna)

### A — S1: la chiave di ogni percorso del catalogo calcolata una volta

- **Scelta: S** (chiave in memoria), deciso dall'agente su delega
  dell'utente. Il costo misurato è quasi tutto `line_key` sui percorsi del
  catalogo (256 ms a Milano), che serve anche con la variante M: S va fatto
  in ogni caso, M solo se la lettura sul server lo giustifica (parte A2).
- **Cosa**: in `best_routes.py` un dizionario id → chiave riempito al primo
  uso di ciascun percorso (thread-safe; il catalogo non cambia senza
  riavvio). Calcolarle tutte all'avvio costerebbe 7,9 s: no. `line_key`
  resta la stessa funzione (la usano anche `activities.py`, `favorites.py`,
  `route_archive.py`, invariati).
- **File toccati**: `services/api/shaperoute_api/best_routes.py`,
  `services/api/tests/test_best_routes.py`.
- **Criteri**: stesso ordine e stessa risposta di prima (i test esistenti
  passano senza modifiche); un test nuovo prova che due richieste sugli
  stessi percorsi calcolano la chiave una volta sola per percorso.

### A2 — S1 variante M: `runs.route_key` indicizzata (solo se serve)

- **Regola**: si fa solo se la lettura sul server mostra la query su `runs`
  sopra **50 ms** o più di **20 000** corse con percorso; altrimenti si
  chiude con una riga qui («M non serve: N corse, X ms»).
- **Cosa, se serve**: colonna `runs.route_key text` con indice parziale
  (`WHERE route_key IS NOT NULL`), scritta all'`INSERT` della corsa con la
  `line_key(body.points)` che `activities.py` calcola già per `count_run`;
  riempimento una tantum delle corse vecchie con uno script; `uses_of`
  legge `WHERE route_key = ANY(%s)`.
- **Serve**: numero di migrazione dal Coordinatore (prossima libera 0104);
  deploy e riempimento sul server col sì dell'utente, script del
  Coordinatore.
- **File toccati (provvisori)**: `services/api/migrations/0NNN_runs_route_key.sql`
  (nuovo), `services/api/shaperoute_api/activities.py` (una colonna
  nell'`INSERT`), `services/api/shaperoute_api/best_routes.py`,
  `services/api/shaperoute_api/route_key_backfill.py` (nuovo),
  `services/api/tests/test_best_routes.py`,
  `services/api/tests/test_route_key_backfill.py` (nuovo).
  `activities.py` è conteso: prima di partire controllare chi lo tiene.

### B — S2: i punti del catalogo in `numpy`, l'ordine di `/catalog` tenuto

- **Cosa**: `CatalogRoute` tiene i punti in un array `numpy` float64 di
  sola lettura (`numpy` c'è già: dipendenza del motore, nessuna dipendenza
  nuova). Chi legge `route.points` continua a ricevere tuple `(lat, lon)`:
  `best_routes.py` non cambia. Anteprime e partenza leggono l'array senza
  costruire tutte le tuple; `get()` le costruisce per il solo percorso
  chiesto. L'ordine di `GET /catalog` (città, simili, `varied`) tenuto in
  una piccola cache per punto arrotondato e attività, così le pagine
  successive tagliano una lista già pronta.
- **File toccati**: `services/api/shaperoute_api/recommended.py`,
  `services/api/tests/test_recommended.py`,
  `services/api/tests/test_recommended_same_answers.py` (nuovo: il JSON
  delle quattro risposte su un catalogo di prova, fissato col codice di
  `main` prima della modifica e confrontato byte per byte dopo).
- **Criteri**: test esistenti verdi senza modifiche ai loro valori; risposte
  identiche byte per byte; con `misura_memoria.py` Milano da 113 a **≤ 25 B a
  punto** (≈ 440 MB in meno nell'API); `page()` sotto 1 ms dalla seconda
  pagina.

### C — S3: percorsi a tema e tratti disegnati nei worker

- **Prima del codice (C0)**: dalla lettura sul server, quante volte al
  giorno arrivano `POST /themed-route-jobs` e `POST /stroke-matches` e quanta
  memoria tiene il processo principale rispetto ai worker. Si fa C se il
  processo principale tiene zone caricate (oltre 200 MB) o se le due
  richieste sono di uso quotidiano; altrimenti si chiude con la misura
  scritta qui.
- **Cosa**: i due lavori passano da `self.source` / `source_for(graphs, …)`
  nel processo dell'API ai worker di `RouteProcesses`, che hanno già le zone
  calde, come i percorsi normali (TASK-276). Il motore non cambia: se
  servisse toccare `route_engine`, prova «stesse rotte».
- **Serve**: un ADR (numero dal Coordinatore).
- **File toccati (provvisori)**: `services/api/shaperoute_api/route_processes.py`,
  `services/api/shaperoute_api/themed.py`,
  `services/api/shaperoute_api/stroke_matches_api.py`,
  `services/api/shaperoute_api/__main__.py`,
  `services/api/tests/test_route_processes.py`,
  `services/api/tests/test_themed.py`,
  `services/api/tests/test_stroke_matches.py`.

## Ordine

A → B (A solo `best_routes.py`, B solo `recommended.py`: possono andare
anche in parallelo) → A2 e C secondo le letture sul server.

## Criteri di accettazione del task

- [ ] Nessuna risposta dell'API cambia (test di uguaglianza in A e B).
- [ ] `GET /recommended` a Milano: `line_key` da 256 ms a ~0 dalla seconda
      richiesta (misura sul Mac con lo stesso script).
- [ ] Memoria dei punti del catalogo da ≈ 512 MB a ≤ 115 MB.
- [ ] A2 e C fatti, oppure chiusi con la misura del server che dice perché no.
- [ ] Nessuna dipendenza nuova, nessun cambio nell'app.

## File toccati (parte 0)

- `docs/tasks/TASK-554.md` (nuovo)

## Fuori scope

- PostgreSQL con la configurazione di fabbrica, JIT, indici d'altro tipo:
  gruppo 3 della stessa lettura.
- Cambiare i file del catalogo (`catalog/seed/`) o il loro formato.
- Il motore (`services/route-engine/`).

## Esito

**Letture sul server** (2026-12-05, fork 4; `out/TASK-554/letture-server.txt`
della copia principale, fatte con la copia corretta
`out/coordinatore/letture-554.sh`: lo script della parte 0 aveva due
difetti, l'apice nella stringa remota e `docker exec -T` che consumava lo
stdin):

- `runs`: 15 righe, 6 con percorso, 632 kB. La query di `GET /recommended`
  a Milano: 30 ms di esecuzione e 28 di pianificazione, scansione di 15
  righe.
- Contenitore api 4,86 GiB su 7,57; processo principale 2,74 GB di RSS,
  due worker 1,26 e 1,07 GB.
- Conteggi delle richieste: nessuno, il log dell'api non le scrive in quel
  formato.

**A** — #1975 (`b34aaadb`): `RouteKeys`, la chiave di ogni percorso del
catalogo calcolata una volta.

**B** — #1981 (`d151cbc6`): i punti in numpy (`Line`), l'ordine di
`/catalog` tenuto per gli ultimi 32 punti. Stesso script su `main` e sul
ramo (`out/TASK-554/misura_dopo_b.py`, Mac carico): 112,5 → 16,8 B a punto
(512 → 76 MB), pagine successive di `/catalog` 93 → 3 ms, `near()` a Milano
9,9 → 2,1 ms. Risposte identiche byte per byte
(`test_recommended_same_answers.py`, hash scritti col codice di `main`
32e44779).

**A2 — chiusa, non serve**, deciso dall'agente su delega dell'utente:
6 corse con percorso e 30 ms, sotto entrambe le soglie (50 ms, 20 000
corse). Nessuna migrazione. Da riaprire, come task nuovo, se le corse con
percorso superano le 20 000.

**C — chiusa senza codice**, deciso dall'agente su delega dell'utente. Il
processo principale tiene 2,74 GB, ma i numeri non dicono che a tenerli
siano i percorsi a tema e i tratti: nessun conteggio d'uso, e le zone di
`ActivityGraphs` nel processo principale servono anche ad altro (indicazioni
`directions_of`, archivio dei percorsi), quindi spostare nei worker solo
quei due lavori non garantisce memoria liberata e cambierebbe
l'orchestrazione (M–L, un ADR) su una stima. Il passo giusto viene prima:
dopo il deploy di B rimisurare l'RSS del processo principale (atteso circa
0,44 GB in meno) e capire cosa tiene il resto. È un task nuovo, se il
Coordinatore lo vuole.
