# API — Contratti REST

> Scritto con TASK-022, richieste in due tempi con TASK-025, lettura delle
> parole della forma con TASK-030. Le scelte e i loro motivi stanno in
> ADR-0030, ADR-0032 e ADR-0012.

## Cosa è deciso

- FastAPI + Pydantic, in `services/api/` (pacchetto `shaperoute_api`).
- L'API orchestra, non calcola: il percorso viene da `plan_route` del
  route-engine, che l'API importa (ARCHITECTURE §4).
- `RouteRequest` e `RouteResult` come in `ARCHITECTURE.md` §3, con gli
  stessi campi di `packages/shared-types`: il contratto non cambia.
- Nessun prefisso di versione, nessun CORS (l'app è nativa). Fuori casa
  l'API può chiedere una chiave (`X-API-Key`, TASK-081); gli account, da
  TASK-114, hanno un token di sessione a parte (`Authorization: Bearer`).
  I percorsi restano aperti a tutti: si disegna anche senza account.
- Da TASK-288 (ADR-0249) le risposte da 1 KB in su arrivano con gzip a
  chi manda `Accept-Encoding: gzip` (il `fetch` di React Native lo fa da
  sé); JPEG e file `application/gzip` restano come sono.

## Avvio

Dalla radice del repository, con il venv dell'API (`SETUP.md`, passo 10):

```
python -m shaperoute_api            # solo da questo PC, porta 8000
python -m shaperoute_api --lan      # anche dal telefono, sulla stessa Wi-Fi
```

Con `--lan` stampa l'indirizzo da scrivere sul telefono. `--port` cambia
la porta, `--cache-dir` la cartella dei grafi (default `data/cache`, come
la CLI). `--ai-model` e `--ai-url` scelgono il modello di Ollama che legge
le parole della forma e dove risponde (`AI.md`); senza, valgono quelli del
codice. La documentazione interattiva è su `/docs`.

Da fuori casa (TASK-081, ADR-0076, `DEPLOY.md`): se la variabile
d'ambiente `SHAPEROUTE_API_KEY` è impostata (almeno 16 caratteri), ogni
richiesta tranne `GET /health` deve avere l'intestazione `X-API-Key` con
quel valore; senza, l'API è aperta come prima. Passa senza chiave anche
`GET /strava/callback`, la pagina a cui Strava rimanda il browser («Send
to Strava», più sotto): un browser non ha la chiave. Così anche `GET
/live`, la pagina di un link dal vivo («Live shares»). I POST sono limitati a
`SHAPEROUTE_RATE_LIMIT` al minuto per client (default 30, 0 = nessun
limite); il polling dei job è GET e non conta. La chiave non si passa mai
da riga di comando.

Per l'app nel browser (TASK-594, ADR-0460) c'è una seconda chiave,
`SHAPEROUTE_WEB_API_KEY`: almeno 16 caratteri e **diversa** da
`SHAPEROUTE_API_KEY`, altrimenti l'API non parte. Senza, non esiste niente
di quanto segue (nessun CORS, nessun cookie), come prima. Con, l'API
stampa «Web app on: https://app.getmuw.app, with its own key» e vale
«L'app nel browser», più sotto.

Con `SHAPEROUTE_DATABASE_URL` (un indirizzo `postgresql://…`) l'API usa il
database degli account (TASK-114, `DATABASE.md`): all'avvio applica le
migrazioni che mancano e lo scrive; se il database non risponde, non
parte. Senza, gli account rispondono `503 accounts_unavailable` e il resto
funziona come prima. Con tutte le connessioni del database occupate per
10 s (TASK-288 B), `503 accounts_unavailable` con `Retry-After`. Come
accenderne uno sul PC: `SETUP.md`, 10.4.

Con `STRAVA_CLIENT_ID` e `STRAVA_CLIENT_SECRET` (l'app Strava di questo
server, `DEPLOY.md`, «Strava») le corse salvate si possono mandare a Strava
(TASK-187): «Send to Strava», più sotto. Senza anche una sola delle due,
Strava è spento e il resto funziona come prima. Il secret non si passa mai
da riga di comando.

Con `--request-log`, o con `SHAPEROUTE_REQUEST_LOG=1`, l'API scrive ogni
richiesta di percorso in un file, per poterla rifare: «Registro delle
richieste», più sotto. Senza, non scrive niente (è il default).

Gli esempi di una città restano sul disco una volta disegnati, in
`routes/` dentro la cartella dei grafi: «Gli esempi di una città, tenuti»,
più sotto. `--no-route-store` li fa disegnare ogni volta.

## Endpoint

### `GET /health`

`200 {"status": "ok"}`. Serve a controllare che l'API risponda.

### Richieste in due tempi: `/route-jobs`

È la strada dell'app (ADR-0032). Un percorso da 15 km o una zona da
scaricare durano più di quanto il telefono aspetta una risposta, quindi la
richiesta risponde subito e il percorso si chiede dopo.

- `POST /route-jobs` con un `RouteRequest` (come sotto) risponde subito
  `202` con un `RouteJob`: `{"job_id", "status", "result": null, "error": null}`.
  Una richiesta non valida risponde `422 invalid_request` senza diventare
  un job.
- `GET /route-jobs/{job_id}` restituisce il `RouteJob` di adesso. `status`
  è uno di:

  | `status` | Vuol dire |
  |---|---|
  | `queued` | in coda: i due lavoratori (processi, ADR-0242) sono occupati |
  | `downloading_map` | la zona non è in cache e si scarica da Overpass |
  | `computing` | grafo pronto (o in lettura dal disco), il motore calcola |
  | `done` | `result` è il `RouteResult` |
  | `failed` | `error` è `{code, message}`, come negli errori sotto |

- `DELETE /route-jobs/{job_id}` annulla: `204`. Una richiesta in coda non
  parte; una che sta caricando il grafo si ferma prima di calcolare; una
  che sta già calcolando finisce nel suo processo e il risultato si butta.
  Un percorso ha al massimo 600 s: oltre, finisce `failed` con
  `engine_error` (ADR-0242).
  L'annullamento è un evento delle ricerche (`cancelled`, TASK-142).
- Un `job_id` sconosciuto (annullato, finito da più di 10 minuti, o API
  riavviata) risponde `404 http_error`.

**Il primo percorso, mentre il job calcola** (TASK-435, ADR-0361):
`GET /route-jobs/{job_id}?first=1` risponde il `RouteJob` con un campo in
più, `first`.

- Mentre lo stato è `computing`, appena il piano dalla partenza
  dell'utente è pronto e le partenze vicine stanno ancora calcolando,
  `first` è quel percorso: un `RouteResult` intero, con le sue `directions`
  e il suo `placed_outline`, e `alternatives` vuoto. Prima, e quando non
  c'è niente da aspettare (nessuna partenza vicina, acqua, disegno
  ancorato, percorso già tenuto), è `null`.
- A `done` il `result` è **quello di sempre**, scelto dal motore con le
  sue alternative, e `first` torna `null`. Il primo percorso può essere il
  `result`, una delle sue `alternatives`, o nessuno dei due (il motore
  tiene al più due alternative, entro 10 punti dal migliore): si riconosce
  dai `points` uguali.
- **Solo a chi lo chiede.** Senza `?first=1` (e nella risposta al `POST`)
  il `RouteJob` è quello di prima, senza il campo: un'app che non lo
  conosce non riceve un percorso in più a ogni lettura. Un'API precedente
  ignora il parametro: il campo manca, e l'app aspetta `done` come prima.
- L'app lo chiede finché non l'ha avuto, poi legge senza. `false`, `0` o
  niente: come prima.

Il `RouteResult` di una richiesta in due tempi porta anche le
**indicazioni di svolta** (`directions`, TASK-048, ADR-0045 e ADR-0047): la
prima è la partenza (`"turn": "depart"`, la via da cui si parte), poi una
per ogni incrocio dove si gira, si cambia strada o si sceglie a un bivio.

```json
{"node": 2, "point": [46.0671, 11.1344], "distance_m": 1003.6, "turn": "left",
 "angle_deg": -90.0, "street": "Via Manci", "road_type": "residential",
 "branches": 4, "joined": false}
```

`turn` è uno di `depart`, `left`, `right`, `sharp-left`, `sharp-right`,
`straight`, `u-turn`. `street` è il nome della via in cui si entra, o il
suo `ref`, o `null` se OSM non ha né l'uno né l'altro: allora dice
qualcosa solo `road_type`. `joined` è vero quando l'indicazione arriva
meno di 15 m dopo la precedente, da leggere insieme («sinistra, poi
destra»): nessuna si toglie. Le calcola il motore sul grafo su cui ha
tracciato il percorso, in circa 0,1 s.

`along` (TASK-060, ADR-0057) è la via lungo cui corre una strada senza
nome, di solito un marciapiede disegnato a parte: una **deduzione** del
motore (ADR-0054), mai un nome della strada stessa. C'è solo quando
`street` è `null`, altrimenti è `null`; resta `null` anche quando non c'è
una via con nome entro 15 m e parallela (piazze, parchi, viali larghi).

```json
{"node": 3, "point": [46.0761, 11.1344], "distance_m": 2004.4, "turn": "left",
 "angle_deg": -88.5, "street": null, "road_type": "footway",
 "branches": 3, "joined": false, "along": "Via Rosmini"}
```

Le vie accanto vengono dal grafo e dal file dei nomi della zona in cache
(`MAPS.md`, «Cache»); l'API non lo scarica mai durante una richiesta: una
zona senza il file dà solo le vie del grafo. Il campo è opzionale nei tipi
condivisi: un'API precedente non lo manda, e un `GpxRequest` può ometterlo.
Sul cuore da 15 km di Trento le indicazioni senza nome né via passano da
118 a 57, e `along` costa circa 0,3 s.

Le richieste vivono nella memoria dell'API: un riavvio le perde. Lavorano
due alla volta, così un 15 km annullato non ferma la richiesta dopo; le due
però si dividono il processore, quindi la seconda va più piano finché la
prima non finisce.

### Gli esempi di una città, tenuti (TASK-168, ADR-0136)

In «Explore» ogni telefono chiede a una città le stesse tre cose: un
cuore, un cerchio e una stella da 5 km dal suo centro. Il motore le
disegna uguali ogni volta, una dopo l'altra. Dal TASK-168 un percorso
disegnato **dal centro di una città** resta in un file
(`shaperoute_api/route_store.py`), e la stessa richiesta riceve il job già
`done`, con il `result`, **nella risposta al `POST /route-jobs`**: nessun
thread di lavoro, nessun calcolo, niente da chiedere dopo. Il contratto non
cambia: `202` e un `RouteJob`, che si legge e si annulla come gli altri.
Aspetta solo il primo telefono in una città.

Dal TASK-176 (ADR-0144) l'app chiede il **cerchio per primo**, poi
cuore e stella, e dopo altre cinque forme da 5 km dallo stesso centro:
luna, cavallo, lumaca, testa di cane, testa di coniglio. Sono richieste
come le altre, una alla volta, e restano allo stesso modo. Il cerchio va
per primo perché la sua zona contiene quella di tutte le altre forme: una
città senza zona ne scarica una sola. `draw_examples` chiede le prime tre
nello stesso ordine (`EXAMPLE_SHAPES` in `prefetch_zones.py`); le altre
cinque non le disegna, e restano dal primo telefono che le chiede.

- **Solo dal centro di una città.** Una richiesta porta la posizione di
  chi la fa, e l'API non tiene la posizione di nessuno (ADR-0085,
  ADR-0092): salvare tutti i percorsi è ADR-0086, nel database, con
  TASK-092. I centri sono quelli che l'API stessa ha dato con `GET
  /cities` e, per le sole città, con `GET /city-suggestions`; una partenza
  è un centro quando cade nello stesso quadrato di circa 10 m (4 decimali,
  come `cityKey` dell'app). Un percorso da qualsiasi altra partenza non
  viene mai scritto, e il contorno di un'immagine nemmeno. Dal TASK-246
  parte B anche i punti dei laghi e delle spiagge dell'app (sotto).
- **La stessa richiesta**: stessa forma o parola, stile, distanza,
  attività, la penna alzata o no (TASK-197), stesso centro, **stesso
  motore**. Il nome del file viene da
  un'impronta del codice del motore (`engine_fingerprint`: i `.py` e i
  `.json` di `route_engine`): un motore cambiato ridisegna, senza
  cancellare niente a mano.
- **Dove**: `routes/` nella cartella dei grafi (`data/cache/routes/`), che
  sul server è già una cartella tenuta fuori dal contenitore. Un file JSON
  per percorso, circa 90 kB con le alternative e le indicazioni, e
  `city-centres.txt` con i centri imparati. Al massimo 3000 percorsi (i
  più vecchi escono) e 30 giorni: poi si ridisegna, perché la zona può
  essere più nuova.
- **Errori**: un percorso non riuscito non si tiene. Un file che non si
  legge vale come non tenuto e si ridisegna; una cartella che non si può
  scrivere lascia l'API com'era prima.
- **Nel registro delle richieste e negli eventi** una risposta tenuta
  compare come le altre, con 0 secondi.

Per non far aspettare nemmeno il primo telefono, gli esempi si disegnano
prima, chiedendo a un'API accesa quello che chiede l'app:

```
python -m shaperoute_api.draw_examples --api http://127.0.0.1:8000 Rovereto
python -m shaperoute_api.draw_examples --api https://… --preset italy --preset featured
```

Una riga per città (`circle drawn, heart drawn, star kept`), una forma
alla volta; la chiave dell'API, se serve, da `SHAPEROUTE_API_KEY`. Rifatto,
passa in un attimo sulle città già tenute. Una città senza la zona sul
disco dell'API la fa scaricare, come un telefono: per le zone di molte
città c'è `prefetch_zones` (ADR-0119).

#### Le figure «Paddle» dei laghi e delle spiagge (TASK-246 parte B)

Ogni telefono, dopo le mappe della zona, chiede le otto forme «Paddle» dei
tre posti più vicini (ADR-0211): dal **punto stesso** delle liste
dell'app, `lakes.json` e `beaches.json` (`apps/mobile/src/paddle/`), alla
distanza del punto (2 km, meno su un lago piccolo), le forme a pezzi con
la penna alzata. Dalla parte B l'API tiene anche questi percorsi, come
quelli dal centro di una città: il secondo telefono che chiede la stessa
forma dallo stesso punto riceve il job già `done`. L'app non cambia.

- **I punti** li legge l'API all'avvio (`water_spots.py`) dai due file
  dell'app, che il `Dockerfile` copia nell'immagine allo stesso posto. Non
  si imparano e non si scrivono in `city-centres.txt`: valgono finché
  sono nelle liste. Un punto delle liste non è la posizione di nessuno,
  come il centro di una città. Una partenza a 10 m dal punto, o la forma
  spostata dall'utente (`near`, TASK-238), non si tiene mai.
- **Dove**: `routes/water/`, a parte, con un limite suo di 10 000
  percorsi (circa 8 kB l'uno, senza alternative né indicazioni: 80 MB al
  massimo). Le otto forme di circa 800 punti sono 6 400 percorsi:
  insieme a quelli delle città, con un limite solo, spingerebbero fuori
  gli esempi delle città.
- La stessa richiesta, i 30 giorni e l'impronta del motore come sopra:
  ogni cambio di `route_engine` le fa ridisegnare.
- All'avvio una riga dice quanti punti e quanti percorsi tenuti:
  `Paddle shapes kept from 787 points on the water: 24`.

Per disegnarle prima di ogni telefono, `draw_examples --water` (tutti i
punti, uno per quadrato di 10 m) o `--water-name` (solo i punti di un lago
o di una spiaggia, ripetibile):

```
python -m shaperoute_api.draw_examples --api http://127.0.0.1:8000 --water
python -m shaperoute_api.draw_examples --api … --water-name "Lago di Levico"
```

Le forme nell'ordine dell'app (cerchio, cuore, stella, poi le altre);
un punto senza acqua sul disco dell'API si salta alla prima forma
(`map_data_unavailable`), come fa il telefono. Una forma che non ci sta
(`shape_not_drawable`) resta scritta nella riga e non ferma il punto.

**A nuoto** (TASK-323 C4): `--swim` chiede gli stessi punti come li chiede
«Explore» con «Open water swim», le otto forme a 1 km da ogni punto,
`"activity": "swimming"`, i giri scelti dal motore; con `--water-name`
solo i punti nominati, e senza `--water` non si pagaia. Entro 150 m dalla
riva una forma può non starci: `shape_not_drawable` lì è una risposta, e
il punto conta come fatto. I nuoti si tengono con la loro impronta
(`route_store`, TASK-323 B).

```
python -m shaperoute_api.draw_examples --api http://127.0.0.1:8000 --swim
python -m shaperoute_api.draw_examples --api … --swim --water-name Riccione
```

**Tempi** (2026-10-09, Mac scarico, motore di `main` a `89287a0a`, acqua
dei laghi d'Italia in cache): le 24 forme di un telefono nuovo a Levico
Terme (Lago di Levico, Lago di Caldonazzo, Lago della Serraia) costano
**11 s di motore** la prima volta e **0 s** la seconda, tutte tenute. Su
15 punti a caso (12 laghi, 3 spiagge) 5 s di motore a punto, 16 s di
`draw_examples` con le attese fra una domanda e l'altra. Il giro di tutti
i punti sul server: `tasks/TASK-246.md`, «Esito parte B».

Misurato sul Mac il 2026-10-02 (Trento, zona in cache, il Mac occupato da
altri lavori): i tre esempi 10–14 s la prima volta, **0,0 s** la seconda,
tutti e tre nella risposta al `POST`.

### L'archivio dei percorsi (TASK-297 parte A, ADR-0256)

Tenere **tutti** i percorsi è la scelta dell'utente di ADR-0086. Dal
TASK-297 ogni percorso finito, e ogni sua alternativa, resta in una riga
della tabella `drawn_routes` del database (`shaperoute_api/route_archive.py`,
`DATABASE.md`), **senza chi l'ha chiesto**: un percorso disegnato è di
tutti. L'archivio sta davanti ai file degli esempi: `RouteJobs` chiede
prima a lui, poi ai file; scrive a tutti e due (i file tengono da soli ciò
che parte da un centro o da un punto dell'acqua).

La stessa richiesta (forma o parola, stile, distanza, attività, la penna
alzata o no), lo stesso motore (l'impronta di `route_store`), meno di 30
giorni:

- **dallo stesso punto** (entro 10 m): la riga risponde subito, job `done`
  nella risposta al `POST /route-jobs`, come un esempio tenuto;
- **entro 100 m** (`NEARBY_MAX_M`, la distanza delle partenze vicine di
  ADR-0071): il percorso tenuto si raggiunge **lungo le strade** dalla
  partenza dell'utente e si lascia allo stesso modo, come `with_approach`
  fa per un'alternativa, se la via è entro 150 m (`APPROACH_MAX_M`). La
  zona si carica (0,3–2 s), il motore non parte: succede nel thread del
  job (`RouteJobs._nearby`, `FindsNearby`), non nel `POST`, e il job passa
  da `queued` a `done` come gli altri. Le indicazioni sono quelle della
  linea intera; i `walks` si spostano con i punti. Non sull'acqua: non ci
  sono strade;
- più righe che vanno bene: per prima quella con più **corse salvate e
  preferiti** lungo la sua linea (`runs`, `favorites`, contati per
  `line_key` da `PUT /me/activities/{key}` e dai preferiti, mai per chi),
  poi la più somigliante, poi la più vicina; le altre, fino a tre, sono le
  alternative;
- **dopo un cambio del motore, o dopo 30 giorni** (TASK-297 parte A2):
  nessuna riga di questo motore entro 100 m, ma una di prima, buona
  (somiglianza ≥ 0,90) e con il suo piazzamento. Si ridisegna **dalla sua
  partenza**, come il pianificatore dell'API (partenze vicine e
  alternative comprese), con la ricerca che prova per primo quel
  piazzamento (`first` di `optimizer.search`, `ROUTE_ENGINE.md` §5): lo
  stesso piazzamento dalla stessa partenza rifà lo stesso percorso in un
  tracciamento o due (ADR-0257). Se non è più buono, la ricerca continua
  come senza. Il percorso entra nell'archivio e si raggiunge dalla
  partenza dell'utente come al punto sopra; nel log `kept route drawn
  again from 0 m away`, nella riga dei tempi (TASK-289) i tracciamenti
  della partenza. Se il motore nuovo lì non lo disegna, calcola il
  pianificatore dalla partenza dell'utente;
- niente che vada bene: il motore calcola come oggi, e il risultato entra
  nell'archivio con il piazzamento della ricerca vicino alla partenza
  (`jobs.KeepsPlacements`, `put_plan`; `DATABASE.md`, la 0035).

Il contratto non cambia. Nel log: `job …: kept route reached along the
roads` e `kept route reached from 62 m away`; negli eventi la risposta
compare come le altre, con i secondi della zona. Mai in archivio: il
contorno di un'immagine (è dell'utente), una forma spostata a mano
sull'acqua (`near`). Tetto di 50 000 righe (circa 50 kB l'una con le
indicazioni): oltre, a ogni scrittura vanno via le più vecchie mai corse né
preferite. Un archivio che non risponde (database fermo) lascia il motore
fare come prima: avviso nel log, nessun errore all'app.

### Registro delle richieste (TASK-090, ADR-0085)

Serve a rifare uguale un percorso visto nell'app, per capire un difetto:
in TASK-075 non si è potuto, perché la partenza era il GPS del telefono e
25–100 m cambiano il cuore. **Spento per default**; si accende all'avvio:

```
python -m shaperoute_api --lan --request-log
```

oppure con la variabile d'ambiente `SHAPEROUTE_REQUEST_LOG=1`. All'avvio
l'API dice se registra e dove. Il file è `data/requests/requests.jsonl`
(`--request-log-dir` cambia la cartella), fuori dal repository
(`.gitignore`) e leggibile solo da chi ha avviato l'API. Una riga JSON per
ogni richiesta di percorso finita (`/route-jobs`, `/image-route-jobs`,
`/routes`), scritta dopo che il job ha la sua risposta:

```json
{"time": "2026-09-30T13:18:08+00:00", "kind": "shape", "job_id": "d44ecaff13cc",
 "request": {"start": [45.9934, 11.258], "shape": "heart", "word": null,
             "distance_m": 10000, "activity": "running", "style": "round"},
 "outcome": {"status": "done", "distance_m": 11841.8, "similarity": 0.8568,
             "points": 467, "route": "19a2ca915124baf7", "elapsed_s": 7.3}}
```

- `kind`: `shape`, `word` o `image`. `request` è il corpo com'è arrivato,
  con i default scritti; per un'immagine, `outline` e `strokes`.
- `outcome`: `done` con distanza, somiglianza, numero di punti, secondi e
  `route`, un'impronta dei punti (uguale solo se il percorso è lo stesso
  punto per punto); `failed` con il solo `code` dell'errore; `cancelled`
  per un job annullato prima del calcolo. `job_id` è `null` per `/routes`.
- **Mai nel file**: la chiave dell'API, le intestazioni, l'indirizzo del
  telefono, la foto (`/image-outlines` e `/image-outline-edits` non sono
  registrati), i punti del percorso, le parole di `/shape-readings`. Una
  richiesta non valida (422 prima del job) non è registrata.
- **Grandezza**: a 5 MB il file diventa `requests.old.jsonl` (quello di
  prima è sostituito) e ne comincia uno nuovo: mai più di 10 MB sul disco,
  alcune migliaia di richieste.
- Se il file non si può scrivere, la richiesta va avanti lo stesso e nel
  log dell'API c'è un avviso, senza il corpo della richiesta.

**Rifare una richiesta**, senza server e senza telefono, dalla radice del
repository:

```
python -m shaperoute_api.replay --list          # le righe, numerate
python -m shaperoute_api.replay                 # rifà l'ultima
python -m shaperoute_api.replay --job d44ecaff13cc --gpx out/again.gpx
python -m shaperoute_api.replay --line 3
```

Ricostruisce la richiesta dal corpo, con gli stessi controlli di quando è
arrivata, e la dà allo stesso motore sui grafi in cache (`--cache-dir`,
`--file` per un altro registro). Stampa distanza e somiglianza di adesso e
dice se il percorso è quello registrato, punto per punto; se non lo è
(motore cambiato, o altri dati della mappa) esce con codice 1. Provato con
un cuore da 10 km a Caldonazzo e «CIAO» squadrato a Levico: 467 e 626
punti, identici. Il registro contiene le partenze degli utenti: vedi
`UI.md`, «Cosa esce dal telefono», e `DEPLOY.md`.

### `POST /gpx`

Riceve un `GpxRequest`, cioè `{"request": RouteRequest, "result":
RouteResult}`, e risponde `200` con il percorso in GPX 1.1
(`application/gpx+xml`), scritto da `export_gpx.py` del motore come fa la
CLI (`GPX.md`). Il nome del file è nell'intestazione:
`Content-Disposition: attachment; filename="muw-heart-5km-2026-09-23.gpx"`
(`muw-` da TASK-547; prima `sgrava-`).
L'API non ricorda niente, quindi l'export funziona anche dopo i 10 minuti
di vita di una richiesta in due tempi. Un corpo non valido risponde
`422 invalid_request` (ADR-0033). Con i `walks` di una parola con la penna
alzata (TASK-197) il GPX ha un waypoint «Pause» e uno «Resume» per ogni
tratto a piedi (`GPX.md`); dei `walks` che non stanno nei `points` sono
`422 invalid_request`. Un'app che non li manda riceve il GPX di prima.

### `GET /places`

I luoghi della partenza, suggeriti mentre si scrive (TASK-123, ADR-0095).
`?q=via bel&lat=46.07&lon=11.12`: `q` da 1 a 200 caratteri, `lat` e `lon`
facoltativi, insieme, per mettere prima i luoghi attorno. Risponde `200`
con al più 5 luoghi (`packages/shared-types/fixtures/places.json`):

```json
{ "places": [{ "label": "Via Rodolfo Belenzani, Trento", "point": [46.0692621, 11.1211947] }] }
```

I luoghi vengono dall'autocompletamento di Geoapify (dati OpenStreetMap),
con la chiave `GEOAPIFY_API_KEY` dell'API: l'app non la vede. Le risposte
restano in memoria un'ora (500 ricerche): le stesse lettere non si chiedono
due volte. Senza chiave, o se Geoapify non risponde, `503 http_error`;
l'app allora chiede a Photon, come prima. È un `GET`: non conta nel limite
dei POST al minuto.

### `GET /recommended-routes` (TASK-126, ADR-0098)

I percorsi migliori già pianificati vicino a un punto, per «Explore»:
`?lat=…&lon=…`, facoltativi `radius_m` (100–50 000, default 5000),
`shape` (una forma, o una parola in maiuscolo) e `distance_m`. Prima la
somiglianza più alta; a parità, il più vicino. Tutti, anche se equivalenti
(TASK-092, punto 3). Ogni percorso ha `id`, `city`, `shape` o `word` (con
`style`), `distance_m`, `route_m`, `similarity`, `start`, `away_m` e
`preview`, al più 64 punti della linea per la miniatura. Corpo in
`packages/shared-types/fixtures/recommended-routes.json`. Il punto sta
nella query: il log di accesso non la scrive (ADR-0096).

`GET /recommended-routes/{id}` dà il percorso intero (`points`, `license`;
`recommended-route.json`), 404 per un id che non c'è.

**`rotation_deg`** (TASK-232, parte C, ADR-0195), nell'elenco e nel
percorso intero: di quanti gradi il motore ha girato la forma, come
`RouteResult.rotation_deg`; l'app gira la scheda e la mappa dall'altra
parte. `0` per un percorso dritto e per ogni percorso di un file di città
che non lo dice (il catalogo di oggi è di prima della parte A: tutti `0`);
lo scrive `seed_catalog` del motore quando il motore inclina, e un valore
che non è un numero fra −180 e 180 si legge `0`.

**`activity`** (TASK-441 B2, ADR-0366 precisazione): facoltativo nella
query di `/recommended-routes` e di `/catalog`. **Senza, le corse**, come
prima che il catalogo avesse altro: un'app che non lo chiede riceve le
stesse risposte di prima, byte per byte. Con `activity=cycling` le uscite
disegnate per la bici e solo quelle (da 20 a 30 km; da TASK-441 B3 anche da
40 e 50 km, che stanno solo nel catalogo: «Draw» in bici resta a 10–30 km,
e l'API non controlla la distanza di un disegno del catalogo); un'attività che il catalogo
non ha dà una lista vuota (`total` e `cities` a 0 in `/catalog`), mai un
errore. Nella risposta, nell'elenco e nel percorso intero, il campo
`activity` **c'è solo quando non è una corsa** (`"cycling"`): manca, non è
`null`, in ogni corsa. `GET /recommended-routes/{id}` dà un'uscita per id
senza parametro. `GET /recommended` e ogni altra lista restano sulle corse.
Corpi in `recommended-routes-bike.json` e `recommended-route-bike.json`.
L'app chiede `activity=cycling` solo con lo sport «Bike»; ogni altro sport
chiede senza.

I percorsi vengono da `catalog/seed/` (ADR-0097), letti all'avvio:
`--catalog-dir` per un'altra cartella; senza file la lista è vuota. Un file
nuovo vuole un riavvio dell'API.

### `GET /catalog` (TASK-420 parte E, ADR-0347 precisazione B)

Tutto il catalogo, una pagina alla volta, per il fondo di «Explore»
(«Farther away»): `?lat=…&lon=…`, facoltativi `offset` (da 0, default 0)
e `limit` (1–200, default 40) e `activity` (sopra: senza, le corse; `total`
e `cities` contano quell'attività soltanto). Risponde `{total, cities,
routes}`: quanti percorsi ha il catalogo in tutto, in quante città, e i
percorsi della
pagina nello stesso corpo di `/recommended-routes` (con `away_m` dal
punto). L'ordine è **città per città dalla più vicina** al punto (una
città sta dove sta la sua partenza più vicina), e dentro la città prima
la somiglianza più alta, a parità il più vicino: lo stesso ordine su ogni
pagina, così le pagine si attaccano. Corpo in
`packages/shared-types/fixtures/catalog.json`. Senza catalogo
`{total: 0, cities: 0, routes: []}`. L'app mostra le prime 40 voci e
chiede le altre mentre si scorre; un'API senza questa strada (404) la
lascia com'era.

### `GET /recommended` (TASK-092, ADR-0229)

La riga «Recommended» di «Explore»: gli stessi percorsi del catalogo di
`/recommended-routes`, nello stesso corpo (`recommended-routes.json`), ma
in un altro ordine e al più `limit` (1–20, default 10). `?lat=…&lon=…`,
facoltativo `radius_m` (100–50 000, default 5000). **Vuole il token**
(`Authorization: Bearer …`), come `/feed`: senza, `401 not_signed_in`;
senza database `503`.

L'ordine: prima la somiglianza **come la scheda la scrive** (il percento
intero); a pari percento le **reazioni** sui disegni pubblicati delle
corse fatte su quel percorso; poi le **corse salvate** più i **preferiti**
di quel percorso; a parità di tutto il più vicino, poi l'`id`. Nessuno è
tolto perché passa dalle stesse strade di un altro (ADR-0086). Una corsa o
un preferito è di un percorso quando la sua linea è quella del percorso:
la stessa chiave di `favoriteKey` nell'app (`best_routes.line_key`). I
conteggi non sono nella risposta. Dieci percorsi con l'anteprima pesano
circa 15 kB (il test vuole meno di 100 kB).

### `GET /cities` (TASK-129, ADR-0099)

Le città di tutto il mondo per nome, `?q=…`, al più 5, ognuna col suo
centro: la geocodifica di Geoapify per sole città (`type=city`), con la
chiave di `/places`. Non l'autocompletamento, che per una città dà il
centro dell'area del comune (Milano: Baggio, 6 km dal Duomo). Corpo come
`/places` (`places.json`); 503 senza chiave. Cache di un giorno. Parole
imparate dal vocabolario (`city_names`, TASK-142) cercano il nome imparato:
«levic» cerca «Levico Terme», non Levič.

**Il punto è quello del luogo** (TASK-249, ADR-0213): per certi comuni la
geocodifica dà il confine (`category: administrative`) col punto al centro
dell'area, a 650 m dal paese per Tenna. Per ogni risultato così l'API
chiede al Places i luoghi con quel nome dentro il `bbox` e prende il punto
di quello con la stessa etichetta: lo stesso punto di `/city-suggestions` e
di `/nearby-cities`. Senza un luogo con quell'etichetta resta il punto
della geocodifica. Se il Places non risponde la ricerca risponde lo
stesso, coi punti della geocodifica, e quella risposta non è tenuta: la
ricerca dopo richiede. Una ricerca nuova costa così una richiesta in più
per ogni area fra i risultati (meno di 2 s in tutto, misurato).

### `GET /nearby-cities` (TASK-236, ADR-0200)

I posti intorno a un punto, `?lat=…&lon=…`, al più 6, dal più vicino, da
OpenStreetMap col Places di Geoapify e la chiave di `/places`. Quattro sono
città e paesi (`place=city`, `place=town`): quelli entro 20 km, i più
grandi per abitanti; se sono meno di quattro, i più vicini oltre i 20, fino
a 50 km. Due sono i più vicini di tutti entro 20 km, anche villaggi
(`place=village`), che non siano già fra i quattro. Mai il posto in cui si
è: il più vicino, se ha il centro entro 1,5 km dal punto. Etichetta e punto come `/cities`, anche per i villaggi (TASK-249). Al servizio va il centro
di un quadrato di circa 1 km, e la risposta è tenuta un giorno. I centri
sono centri di città per gli esempi tenuti (ADR-0136). 503 senza chiave o
se il servizio non risponde; 422 per un punto fuori dalla Terra.

```json
{"places": [
  {"label": "Levico Terme, Trentino – Alto Adige/Südtirol, Italy",
   "point": [46.0091259, 11.3017774], "away_m": 2929, "photo": null},
  {"label": "Moreda de Álava / Moreda Araba, Autonomous Community of the Basque Country, Spain",
   "point": [42.5246992, -2.4085108], "away_m": 1886,
   "photo": {"url": "/city-photos/Q1442886.jpg", "credit": "© LBM1948 · CC BY-SA 4.0"}}
]}
```

**`photo`** (TASK-283, ADR-0243): la foto del posto, quando il suo
elemento Wikidata (che Geoapify dà da OpenStreetMap) ha un'immagine (P18)
su Wikimedia Commons con una licenza che ne permette l'uso a chiunque (CC
BY, CC BY-SA, CC0, pubblico dominio); altrimenti `null`. `url` è un
percorso su questa API; `credit` è ciò che la licenza chiede di scrivere
accanto alla foto, «© autore · licenza» o «Wikimedia Commons · licenza»
senza autore, sempre con la licenza in fondo; `null` quando la licenza
non chiede niente. A Wikidata e Commons vanno solo l'elemento e il nome
del file, mai il punto. La risposta aspetta al più 2 s le foto di un posto
nuovo per l'API: quelle che arrivano dopo sono tenute per la richiesta
successiva. Un'API prima di TASK-283 non ha il campo: l'app mostra le
schede di prima.

### `GET /city-photos/{item}.jpg` (TASK-283, ADR-0243)

La foto di un posto di `/nearby-cities`, di un percorso a tema o di
`/place-photos`, `item` il suo elemento Wikidata (`Q1442886`): JPEG larga
al più 500 pixel, presa da Commons la prima volta e tenuta nella cartella
`city_photos/` della cache, senza i metadati del file. Cosa si sa di ogni
elemento (la foto, o nessuna) è tenuto lì e richiesto di nuovo dopo 30
giorni. 404 per un elemento senza foto o mai nominato da una di quelle tre
(non è un proxy di Commons); 503 se Commons non dà la foto.
`Cache-Control: private, max-age=86400`.

### `GET /place-photos` (TASK-329, ADR-0287)

Le foto dei posti delle idee di «Ask for a route», che lo strumento
`tools/themed_ideas.py` ha calcolato una volta e l'app tiene in un file:
`?items=Q34921,Q152341`, al più 15 elementi Wikidata separati da virgole.
Risponde solo per gli elementi della lista che lo strumento scrive accanto
all'API (`shaperoute_api/data/idea_items.json`, letta all'avvio): un altro
non ha foto qui e non è chiesto a Wikimedia. Le foto sono quelle di
`/nearby-cities`, con le stesse regole (licenze libere, credito, attesa al
più 2 s, solo l'elemento e il nome del file a Wikimedia); un elemento
senza foto manca dalla risposta (`place-photos.json`). 422 per una lista
vuota, più lunga di 15 o con qualcosa che non è un elemento. Un'API prima
di TASK-329 risponde 404: l'app mostra i posti col solo nome.

```json
{"photos": {
  "Q1442886": {"url": "/city-photos/Q1442886.jpg", "credit": "© LBM1948 · CC BY-SA 4.0"},
  "Q581589": {"url": "/city-photos/Q581589.jpg", "credit": null}
}}
```

### `GET /city-suggestions` (TASK-134, TASK-138, ADR-0110)

Città e luoghi mentre si scrive, `?q=Par` → Paris, Parma; `?q=arena di
ver` → Verona Arena: l'autocompletamento di Geoapify senza `type`, nel suo
ordine. Si tengono le città (`result_type` `city`, col punto della città
come `/cities`) e i luoghi (`amenity`, `building`, `street`, `suburb`,
`district`, solo con un nome); contee, regioni, stati e CAP no (la contea
di Milano ha il punto a Baggio). Due luoghi a meno di 150 m sono lo stesso:
resta il primo. Da 2 lettere (prima: lista vuota), al più 6, un'etichetta
una volta sola; cache di un giorno. 503 senza chiave.

```json
{"places": [
  {"label": "Verona, Veneto, Italy", "point": [45.4385, 10.9924], "kind": "city"},
  {"label": "Verona Arena, Verona, Italy", "point": [45.439, 10.9949], "kind": "place"}
]}
```

`kind` dice all'app se nominare il posto nelle parole di una richiesta
(una città) o mandarne solo il punto (un luogo). Prima di TASK-138 il campo
non c'era: l'app tratta come città una voce senza `kind`.

### `POST /themed-route-jobs` (TASK-129, ADR-0099)

Una forma che passa dai luoghi veri di un tema: `{"text": "voglio un
percorso romantico a Parigi", "centre": [lat, lon] | null, "city": … |
null}`. Risponde 202 con un job, letto con `GET /themed-route-jobs/{id}`
(`queued`, `running`, `done`, `failed`; i corpi in
`themed-route-job-done.json` e `-failed.json`).

- **Le parole**: tema, forma, km e città da tabelle in italiano, inglese
  e francese (`themes.py`); l'AI solo per un tema che le tabelle non
  trovano, e solo fra i temi elencati (`theme_reading.py`). Temi:
  `romantic`, `food`, `famous`, `tourist`, `panoramic`, `nature`,
  `culture`, e da TASK-134 le categorie dell'app: `shopping`, `nightlife`,
  `hidden`, `photography`, `family`, `running`, `walking`, `local`; la forma, se non è detta, quella del tema (cuore per
  `romantic`, stella per i luoghi famosi, cerchio per gli altri); 10 km se
  i km non sono detti, da 3 a 21.
- **La città**: quella nominata nelle parole, cercata come `/cities`;
  altrimenti `centre` dell'app (la città scelta o la partenza).
- **I luoghi**: Geoapify Places, dati OpenStreetMap, con un nome; prima
  quelli con una voce Wikidata, e per i temi «notevoli» solo quelli se
  sono almeno 3. Al più 15, entro un quarto della distanza (0,8–5 km).
  Cache di un giorno per città e tema.
- **Il percorso**: il motore (`route_engine/stops.py`) pianifica la forma
  dal centro e da 3 luoghi dove ce ne sono di più attorno; tiene, fra
  quelle da 0,85 di somiglianza in su, quella che passa a 80 m dal maggior
  numero di luoghi.
- **Il risultato**: `points`, `distance_m`, `similarity`, `shape`,
  `theme`, `city`, `centre` e **tutti** i luoghi trovati con `passed`.
- **Le foto dei luoghi** (TASK-329, ADR-0287): ogni luogo ha `wikidata`,
  il suo elemento quando OpenStreetMap ne nomina uno, altrimenti `null`; un
  luogo toccato ha `photo` come i posti di `/nearby-cities` (stesse regole,
  attesa al più 2 s, solo gli elementi a Wikimedia), `null` senza una foto
  libera e per i luoghi non toccati. Un'API prima di TASK-329 non ha i due
  campi: l'app mostra i posti col solo nome.
- **Errori del job** (`error.code`): `theme_unknown`, `city_unknown`,
  `no_places` (meno di 2 luoghi verificati: lo dice, non inventa),
  `places_unavailable`, e quelli dei percorsi (`shape_not_drawable`,
  `map_data_unavailable`). 503 se l'API non ha i percorsi a tema.

### `POST /track-scores`

Il punteggio di una corsa (TASK-113, ADR-0093). Riceve un
`TrackScoreRequest`:

```json
{
  "points": [[46.0671, 11.1214], [46.0671, 11.1344]],
  "similarity": 0.91,
  "track": [
    { "point": [46.0671, 11.1214], "time_ms": 1790000000000, "accuracy_m": 6.0 }
  ]
}
```

`points` e `similarity` sono quelli del `RouteResult` del percorso seguito
(e i suoi `walks`, sotto);
`track` sono le posizioni registrate dall'app, in ordine (`accuracy_m` può
mancare o essere `null`). Risponde `200` con un `TrackScoreResult`:
`score` da 0 a 100, `fidelity`, `covered` (quota del percorso corsa),
`on_route` (quota della corsa sul percorso) e `distance_m`, calcolati da
`track_score.py` del motore (`ROUTE_ENGINE.md` §5, ADR-0090). Niente grafo,
niente rete, e l'API non ricorda niente. Una corsa con meno di 2 posizioni
buone o più corta del 10% del percorso risponde `422 invalid_request`, con
il motivo del motore nel messaggio («This run cannot be scored: …»). Al più
20 000 posizioni e 50 000 punti di percorso.

**`walks`** (TASK-197, facoltativo): quelli del `RouteResult` di una parola
con la penna alzata. La corsa si confronta allora con le sole lettere: le
posizioni su un tratto a piedi, o sulla linea dritta che una registrazione
in pausa traccia fra il suo inizio e la sua fine, non contano
(`ROUTE_ENGINE.md` §5, «Il punteggio di una traccia corsa»). Senza, o
vuoto, il punteggio di prima; dei `walks` che non stanno nei `points` sono
`422 invalid_request`.

### `POST /signals` (TASK-142, ADR-0112)

Cosa ha fatto l'app con una ricerca, per gli eventi delle ricerche
(`docs/INSIGHTS.md`). Tre corpi, distinti da `kind` (in
`packages/shared-types/fixtures/signals.json`, tipi in
`packages/shared-types/src/signals.ts`):

| `kind` | Campi | Quando |
|---|---|---|
| `city_chosen` | `label`, `point`, `place` (facoltativo), `via`: `suggestion`, `recent`, `featured`, `typed` | una città o un luogo scelto in «Explore» |
| `route_chosen` | `shape` (o `"image"`) o `word`; `index` (0 è A), `of` (1–3), `via`: `start`, `gpx` | il primo uso di un percorso fra quelli offerti |
| `hint_taken` | `shape` o `word`; `hint`: `try_distance` (con `to_m`), `catalog_shape` o `better_distance` (con `to_m`, TASK-234 C); `distance_m` | «Try N km», o una forma del catalogo dopo un percorso fallito; `better_distance`: «Try N km» della riga sotto un percorso riuscito |

Risponde sempre `204` a un corpo valido, anche con gli eventi spenti; un
campo in più, una forma fuori catalogo, un indice fuori dai percorsi offerti
o una posizione fuori dalla Terra: `422 invalid_request` (un'app più nuova
dell'API riceve 422 per un `hint` che l'API non conosce ancora, e lo
ignora). Oltre 60 segnali
al minuto, tutti i client insieme, il segnale non si registra (avviso nel
log). Il `point` si registra come cella di ~1 km; la partenza non c'è mai.

### `POST /route-directions` (TASK-145, ADR-0117)

Le indicazioni di svolta di un percorso che l'app ha solo come punti: uno
di «Explore» (consigliato, esempio di una città o a tema), prima di
«Start». Riceve `{"points": [[lat, lon], …]}`, da 2 a 50 000 punti, la
linea come l'ha disegnata il motore
(`packages/shared-types/fixtures/route-directions-request.json`). Risponde
`200` con `{"directions": [...]}`, le stesse `Direction` di
`RouteResult.directions`, partenza compresa, con gli `along` (ADR-0057)
(`route-directions.json`).

Il grafo è quello della zona, come per i percorsi: in memoria, dalla
cache, o scaricato; si ritaglia 250 m attorno alla linea. I nodi della
linea li ritrova `route_nodes.py` del motore (`ROUTE_ENGINE.md` §4). Una
linea che non segue le strade della mappa risponde `422 invalid_request`
(«The route does not follow the roads of this map.»: anche una sull'acqua,
TASK-191), una zona che non si scarica `503 map_data_unavailable`. Niente si salva. Misurato il
2026-10-01 sul Mac, zone in cache: 0,1–0,5 s per percorsi di 5–23 km.

### `POST /way-back` (TASK-314, ADR-0274)

La strada per tornare sul percorso, sulle vie, per chi ne è uscito.
Riceve `{"activity", "here", "ahead"}`
(`packages/shared-types/fixtures/way-back-request.json`): l'attività della
corsa (`running` o `cycling`), dove si trova il runner e il tratto del
percorso dove può rientrare, da 2 a 10 000 punti nell'ordine del percorso.
Il tratto lo taglia l'app (ADR-0263, punto 2). Risponde `200` con
`{"points", "distance_m", "rejoin", "rejoin_m", "directions"}`
(`way-back.json`):

- `points`: la strada dal runner lungo le vie fino al percorso;
- `rejoin`: il nodo del percorso dove arriva; `rejoin_m`: dove cade lungo
  `ahead`, dal suo primo punto;
- `directions`: le stesse `Direction` dei percorsi, con gli `along`, con
  `distance_m` lungo `points`. La prima è la via da cui si parte, l'ultima
  la svolta sul percorso.

Coordinate a 7 decimali e metri al decimetro: la stessa risposta su ogni
macchina. La calcola `route_engine/way_back.py`. Parte dal punto della via
più vicina al runner e arriva al nodo del tratto più vicino per strada
(ADR-0274). Se quella via è già un pezzo del tratto, la strada va solo
fino a lei: due punti, nessuna indicazione. Il grafo è la zona già in
cache, ritagliata 500 m attorno al runner e al tratto: questa richiesta
non scarica mai una zona.

Risposte d'errore:

- nessuna zona in cache per l'area: `503 map_data_unavailable`;
- nessuna strada entro 3 km, il runner a più di 200 m da ogni strada, o un
  tratto che non segue le strade della mappa: `422 invalid_request`;
- sull'acqua: `422 invalid_request`;
- oltre 6 richieste al minuto dallo stesso telefono (`X-Phone-Id`,
  altrimenti l'indirizzo) o 60 dallo stesso indirizzo:
  `429 too_many_requests` con `Retry-After`.

Niente si salva, e il log non tiene posizioni. Il telefono calcola la
stessa risposta col suo motore (`on_phone.way_back_json`) e chiede al
server solo quando non ha la zona. Un'API più vecchia di TASK-314 risponde
`404`, e l'app tiene la linea dritta di ADR-0263.

### `POST /shape-readings`

Le parole del riquadro della forma che la tabella dell'app non conosce
(ADR-0012, `AI.md`). Riceve uno `ShapeReadingRequest`:

```json
{ "text": "stemma della Ferrari" }
```

e risponde `200` con uno `ShapeReading`: le parole come lette (spazi
singoli, nessuno ai lati) e una forma del catalogo, o `null` se nessuna va
bene.

```json
{ "text": "stemma della Ferrari", "shape": "horse" }
```

Il testo va da 1 a 60 caratteri: fuori da lì, `422 invalid_request`. Se
Ollama è spento, non ha il modello o non risponde entro 90 s, `503
ai_unavailable`, con il motivo nel messaggio. Le stesse parole, a meno di
maiuscole e spazi, si chiedono al modello una volta sola: l'API le ricorda
finché non si riavvia.

### `POST /routes`

Riceve un `RouteRequest`:

```json
{ "start": [46.0671, 11.1214], "shape": "heart", "distance_m": 5000, "activity": "running" }
```

`start` è `[lat, lon]`; `activity` si può omettere (`running`), oppure è
`cycling`, un percorso in bici, o `paddling`, in canoa sull'acqua (sotto).
Un campo in più o scritto male è un errore, non si ignora.

Risponde `200` con un `RouteResult`:

```json
{
  "points": [[46.0671, 11.1214], "…", [46.0671, 11.1214]],
  "distance_m": 5230.4,
  "similarity": 0.91,
  "shape": "heart",
  "warnings": ["start moved 250 m south of the requested point, …"],
  "directions": []
}
```

Qui `directions` resta vuoto: le indicazioni arrivano solo con le
richieste in due tempi (sopra). Nel `GpxRequest` si può omettere.

**`alternatives`** (TASK-093, ADR-0087): altri percorsi per la stessa
richiesta, dal migliore, al più 2 (`MAX_ALTERNATIVES`). Ognuno è un
`RouteResult` intero, con i suoi `points`, `distance_m`, `similarity`,
avvisi e, nei job, le sue `directions`; il suo `alternatives` è vuoto. Si
sceglie nell'app: il `GpxRequest` manda poi il risultato scelto, con o
senza il campo. Un'API precedente non lo manda, e l'app mostra il percorso
da solo. Quali entrano: `ROUTE_ENGINE.md`, «Altri percorsi fra cui
scegliere». Il registro delle richieste scrive anche le loro impronte
(`outcome.alternatives`), e il replay le confronta.

**`better_distance_m`** (TASK-234, ADR-0197): una distanza, in metri al
km intero, dove la ricerca ha visto la forma venire chiaramente meglio,
per «This heart comes out better at about 12 km» con «Try 12 km»
nell'app. Viene dai tentativi che la ricerca ha già tracciato (nessun
calcolo in più, `ROUTE_ENGINE.md`, «Dove la forma viene meglio»); il
percorso scelto è quello di sempre. È `null` senza un consiglio, nelle
alternative e sull'acqua; mai la distanza chiesta, né una fuori dai limiti
dell'attività (bici 10–30 km) o sotto i 3 km a lettera di una parola. Come
`suggested_distance_m` di un errore, non è garantita: un nuovo disegno
rifà la ricerca. Un'API precedente non lo manda (in `shared-types` è
facoltativo), le app installate lo ignorano, e il `GpxRequest` lo accetta
con o senza. Esempio: `fixtures/route-result-better-distance.json`.

**`rotation_deg`** (TASK-232, ADR-0195): di quanti gradi è girata la
forma, in senso antiorario come nel motore (ADR-0018), fra −180 e 180. Il
motore inclina una forma fino a 45° quando così segue meglio le strade
(`ROUTE_ENGINE.md` §5, «Forme inclinate»), e l'app gira la mappa di
`−rotation_deg` (il `bearing` di MapLibre è in senso orario) perché il
disegno si veda dritto. Vale 0 per una forma dritta e per quelle che
girano libere, come il cerchio: lì la mappa resta col nord in alto. Ogni
alternativa ha il suo. Il GPX non cambia: ha le coordinate vere. Un'API
precedente non lo manda (in `shared-types` è facoltativo: senza, nord in
alto), le app installate lo ignorano, e il `GpxRequest` lo accetta con o
senza; fuori da [−180, 180] è un `422`. Esempio:
`fixtures/route-result-tilted.json`.

**`placement` e `fit`** nella richiesta, **`placed_outline`** nella
risposta (TASK-347 parte A, ADR-0300): `placement` è `free` (il motore
cerca dove le strade disegnano meglio la forma, come sempre; è il valore
senza il campo) o `anchored` (la forma resta dove e come è stata disegnata:
primo punto su `start`, dritta, alla scala di `distance_m`, tracciata una
volta e mai riscalata; se la distanza sulle strade sbaglia di più del 10 %
lo dice un avviso, non un rifiuto). `fit`, da 0 a 1, è il magnete di un
disegno ancorato (`ROUTE_ENGINE.md` §4, «Il disegno ancorato e i tratti»):
0 fedele al disegno, 1 i valori di oggi; senza, il default del motore.
`fit` con `placement: "free"` è `422 invalid_request` («fit is the magnet
of an anchored placement»), `anchored` in canoa pure («a shape is anchored
to the roads only»). Un disegno ancorato non ha partenze vicine né
alternative, e l'archivio dei percorsi non lo tiene né lo risponde: è
dell'utente, come il contorno di una foto. `placed_outline` è la forma come
il motore l'ha piazzata, in linee `[lat, lon]`: dove la ricerca l'ha messa
in `free`, dove era disegnata in `anchored`; una linea chiusa per una forma,
una per lettera o pezzo a penna alzata; vuota sull'acqua e per un percorso
risposto dall'archivio. L'app la disegna come fantasma sotto il percorso.
Un'API precedente non sa i due campi (li rifiuta: l'app li manda solo dopo
la sonda `GET /stroke-matches`, sotto) e non manda `placed_outline`; i tre
sono facoltativi in `shared-types`. Esempi: `fixtures/route-request-anchored.json`,
`fixtures/image-route-request-anchored.json`, `fixtures/route-result-anchored.json`.

**`prefer`** nella richiesta (TASK-601 parte B1, ADR-0467 punto 9): una
lista di `quiet` (via dalle strade trafficate senza marciapiede, sulle vie
senza auto o col marciapiede) e `lit` (sulle vie illuminate). Il motore
pesa le strade nel corridoio della forma, fra 0,8 e 1,5 volte la loro
lunghezza: la forma resta prima. Vuota o assente, il default, è la
richiesta di prima: stesso percorso, stesso file tenuto, stessa impronta.
Un altro valore, una stringa o più di due voci sono `422 invalid_request`,
col messaggio «prefer takes only: lit, quiet», mai il valore mandato.
Sull'acqua e sulla neve è accettata e non pesa nulla; un disegno ancorato
e una foto non la usano ancora (parte B). Un percorso con `prefer` è tenuto
a parte da quello senza (`route_store`), e l'archivio dei percorsi non lo
tiene né lo risponde (`drawn_routes` non sa cosa ha preferito). Pesa solo
sulle zone scaricate coi tag `lit` e `sidewalk*` (TASK-601 A1); sulle altre
il percorso è lo stesso. L'app non la manda ancora; un'API precedente la
rifiuta (campo sconosciuto).

La richiesta è sincrona: la risposta arriva quando il percorso è pronto
(tempi sotto). Resta per `/docs`, `curl` e le misure; l'app usa
`/route-jobs`.

### In bici: `"activity": "cycling"` (TASK-190, ADR-0153)

```json
{ "start": [46.0671, 11.1214], "shape": "circle", "distance_m": 20000, "activity": "cycling" }
```

- **La rete della bici**: ciclabili e strade fino alle `primary`, i sensi
  unici rispettati, mai scale, `trunk`, autostrade o vie vietate alle bici
  (`ROUTE_ENGINE.md`, `MAPS.md`). Vale per `/routes`, `/route-jobs` e
  `/image-route-jobs`: forma, parola o foto. Il `RouteResult` è lo stesso
  di una corsa; fra gli avvisi c'è in più lo sterrato («… m of the route on
  unpaved roads»).
- **La bici a mano** (TASK-206, ADR-0167): dove la bici non si guida il
  percorso la porta a mano per brevi tratti (`ROUTE_ENGINE.md`, «La bici a
  mano»), e il `RouteResult` dice dove con **`on_foot`**: una coppia `[da,
  a]` di indici in `points` per ogni tratto, compresi tutti e due, in
  ordine, come i `walks` della penna alzata (ma non si mette in pausa
  niente: la corsa continua a registrare). Un tratto è una fila di archi a
  piedi; dove ricomincia la sella finisce. Ogni alternativa ha i suoi, e
  da una partenza vicina contano anche l'avvicinamento e il ritorno.
  L'avviso dice i metri («… m of the route with the bike on foot»).
  Esempio: `fixtures/route-result-cycling.json`.

```json
{
  "points": [[46.0671, 11.1214], "…", [46.0671, 11.1214]],
  "distance_m": 10068.1,
  "shape": "circle",
  "warnings": ["923 m of the route with the bike on foot"],
  "walks": [],
  "on_foot": [[2, 3]],
  "…": "…"
}
```

- **`on_foot` c'è sempre nelle risposte**, vuoto per la corsa, la canoa e
  una zona della bici fatta prima di TASK-206 (senza archi a piedi). Un'API
  precedente non lo manda: in `shared-types` è facoltativo, e le app
  installate ignorano il campo. Nel `GpxRequest` si può rimandare com'è
  arrivato o lasciare fuori; se c'è si controlla come i `walks` (fuori dai
  punti, all'indietro o sovrapposti: `422 invalid_request`). Il GPX non
  cambia: i tratti a mano sono pezzi della traccia come gli altri.
- **Da 10 a 30 km** (`DISTANCE_LIMITS_M` in `shared-types`): fuori è `422
  invalid_request`, `distance must be between 10000 and 30000 metres for
  cycling, got 5000`. La corsa resta 1–50 km, con il messaggio di prima.
  La distanza suggerita di `shape_not_drawable` resta in quei limiti.
- **Solo le attività del contratto**, `running`, `cycling` e, dalla parte
  B di TASK-191, `paddling`, dalla parte B di TASK-323 `swimming`, dalla
  parte A di TASK-371 `walking` (`walking.API_ACTIVITIES`): un'altra è `422
  invalid_request`, `unsupported activity 'hiking'; choose one of: running,
  cycling, paddling, swimming, walking`.
- **Le zone**: l'API ha le zone della bici accanto a quelle a piedi,
  `bike_*` in `data/cache/` (`MAPS.md`, «Cache»), e ne tiene in memoria una
  sola (sotto, «Grafi»). Le città con la zona della bici già fatta
  (`prefetch_zones --activity cycling`, 26 × 26 km attorno al centro)
  rispondono senza scaricare; altrove la prima richiesta scarica la zona da
  Overpass (`downloading_map`), due richieste grandi che Overpass può
  rifiutare (`503 map_data_unavailable`).
- **Gli esempi tenuti** distinguono l'attività: la stessa forma dallo
  stesso centro in bici è un altro percorso. `draw_examples` disegna solo
  quelli a piedi: cosa mostra «Explore» con la bici lo decide l'utente
  (TASK-190, parte C).
- Le indicazioni di un percorso di «Explore» (`/route-directions`) e i
  percorsi a tema restano a piedi. Un preferito in bici ricorda la sua
  attività (TASK-200, «Favorites»): la sua esportazione GPX la manda; le
  sue indicazioni, chieste a `/route-directions` con i soli punti, restano
  a piedi.
- **Tempi**: non ancora misurati su una zona vera della bici (task file
  di TASK-190).

### Sull'acqua: `"activity": "paddling"` (TASK-191, ADR-0161, ADR-0164)

```json
{ "start": [44.0007, 12.6513], "shape": "heart", "distance_m": 2000, "activity": "paddling" }
```

(`fixtures/route-request-paddling.json`, sulla costa delle fixture del
motore.)

- **La forma è il percorso**: il motore la mette su un lago o sul mare,
  entro 1 km dalla riva, al mare oltre 200 m dalla riva e sui laghi oltre
  50 m, e la unisce a una partenza sulla riva dove si arriva a piedi, con
  un tratto dritto all'andata e lo stesso al ritorno (`ROUTE_ENGINE.md`
  §8, ADR-0154). Vale per `/routes` e `/route-jobs`.
- **Il `RouteResult`** è quello di sempre: `points` chiuso, che parte e
  arriva sulla riva (il primo punto **non** è `start`), tratti compresi
  in `distance_m`; `similarity` 1 (la forma è sé stessa: quanto si è
  rimpicciolita lo dice la distanza); `warnings`, `directions`,
  `alternatives` e `walks` vuoti. **Niente indicazioni di svolta**: si
  leggono sul grafo delle strade, e sull'acqua non c'è. **Niente
  alternative A · B · C**: il motore piazza la forma una volta. Il GPX
  (`POST /gpx`) è quello di ogni percorso, tratti dalla riva compresi.
- **Da 1 a 5 km** (`DISTANCE_LIMITS_M.paddling`, scelta dell'utente):
  fuori è `422 invalid_request`, `distance must be between 1000 and 5000
  metres for paddling, got 5001`.
- **Una forma del catalogo o un disegno**: una parola è `422
  invalid_request`, `on the water only a shape of the catalogue is drawn,
  not a word` (dal motore). Un'immagine (`/image-route-jobs`, anche dentro
  `/gpx`) dal TASK-369 (ADR-0313) **si pagaia**: «Edit the drawing» fa un
  disegno di ogni percorso, e la canoa lo piazza dove ci sta vicino alla
  partenza, come una forma (`drawn_water.plan_drawn_water`), con gli stessi
  controlli, gli stessi limiti di 1–5 km, niente indicazioni né
  alternative; il `RouteResult` ha `shape` `null`. Solo con `placement`
  `free`: ancorata è `422 invalid_request` (nessun percorso sull'acqua è
  ancorato). Prima del TASK-369 era `… not an image`.
- **Lontano dall'acqua**: `422 shape_not_drawable`, `there is no lake or
  sea to paddle on within 2 km of here`, `suggested_distance_m` `null`.
- **La forma non ci sta** (al mare oltre circa 3 km): `422
  shape_not_drawable`, `the heart does not fit at 5 km on the water within
  1 km of the shore here: it fits at 3.1 km`, e `suggested_distance_m` è
  quella distanza **per difetto al mezzo km** (3000), mai sotto 1 km
  (allora `null`) né sopra 5: chiesta, il percorso c'è (ADR-0164; corsa e
  bici restano al km più vicino). Se la forma ci sta ma nessuna riva a
  300 m si raggiunge a piedi, lo dice il messaggio, senza distanza.
- **L'acqua** sta in `data/cache/water/` (`--cache-dir`, accanto alle
  zone; `MAPS.md`, «Cache»): un file che contiene l'area della richiesta
  (la partenza ± 4–5 km) la serve; altrimenti **una** richiesta Overpass,
  che il job mostra come `downloading_map` e che si salva per la prossima.
  Un download alla volta; uno che non riesce è `503
  map_data_unavailable`. Un job annullato durante il download non piazza
  la forma. Nessuna zona da scaricare prima: `prefetch_zones --activity`
  è solo per `running` e `cycling`.
- **`/route-directions`** con i punti di un percorso sull'acqua: la
  richiesta non dice l'attività, quindi l'API carica la zona a piedi
  attorno alla linea (la scarica, se manca) e risponde `422
  invalid_request`, `The route does not follow the roads of this map.`.
  L'app non le deve chiedere: il percorso sull'acqua ha già `directions`
  vuoto.
- **I preferiti** tengono `paddling` (migrazione `0010`, «Favorites»); gli
  **esempi tenuti** distinguono l'attività, come la bici. Dalla parte B di
  TASK-246 l'API tiene anche le figure dai punti dei laghi e delle
  spiagge dell'app, e `draw_examples --water` le disegna prima (sopra,
  «Le figure «Paddle» dei laghi e delle spiagge»).
- **Tempi** sulle fixture del motore: 0,1–1 s un piano, l'acqua letta
  dalla cache in un attimo; un download Overpass non è mai stato misurato
  (task file).
- **La forma spostata dall'utente** (TASK-238, ADR-0202): il risultato di
  un percorso sull'acqua ha `centre`, `[lat, lon]`, il centro della forma
  come è stata messa (su strada `null`). La richiesta può avere `near`,
  `[lat, lon]`: dove l'utente vuole quel centro, cioè il `centre` di prima
  spostato. Il motore mette la forma **nel posto più vicino a `near` in cui
  ci sta**: nella fascia, con una riva raggiungibile a piedi entro 300 m,
  entro 2 km dalla `start`, che resta quella della prima richiesta. Può
  quindi rispondere con un `centre` diverso da `near`, e con una forma un
  po' più piccola o inclinata. `near` uguale al `centre` ricevuto dà lo
  stesso percorso.

  ```json
  { "start": [44.0007, 12.6513], "shape": "heart", "distance_m": 2000,
    "activity": "paddling", "near": [44.0041, 12.6569] }
  ```

  (`fixtures/route-request-paddling-near.json`,
  `fixtures/route-result-paddling.json`.) Con un'altra attività `near` è
  `422 invalid_request`, `a shape is placed near a point only on the
  water`; così una latitudine o una longitudine impossibili. Gli errori
  sono quelli di ogni richiesta sull'acqua. Un percorso spostato **non si
  tiene** fra gli esempi (`route_store`): è di chi l'ha spostato. I due
  campi sono facoltativi: un'app di prima non manda `near` e ignora
  `centre`; un'API di prima rifiuta `near` (`extra="forbid"`), quindi l'app
  offre lo spostamento solo quando il risultato ha `centre`. Tempi
  sull'acqua vera (Garda, Como, Jesolo, Riccione, 2 km): 1–6 s.

### A nuoto: `"activity": "swimming"` (TASK-323, ADR-0283)

```json
{ "start": [44.0007, 12.6513], "shape": "heart", "distance_m": 1000,
  "activity": "swimming", "laps": 3 }
```

(`fixtures/route-request-swimming.json` e
`fixtures/route-result-swimming.json`, sulla costa delle fixture del
motore.)

- **Come la canoa, nella fascia dei bagnanti**: l'acqua è quella di
  `data/cache/water/`, ma la forma sta **fra 20 e 150 m dalla riva**, 200 m
  lontano da porti, marine e foci, e si entra da una spiaggia o da una
  via, mai da uno scivolo o da un molo (`ROUTE_ENGINE.md` §8, «Il nuoto in
  acque libere»). `/routes` e `/route-jobs`, come la canoa: niente
  indicazioni, niente alternative.
- **Da 0,5 a 3 km**, giri e tratti dalla riva compresi
  (`DISTANCE_LIMITS_M.swimming`): fuori è `422 invalid_request`,
  `distance must be between 500 and 3000 metres for swimming, got 400`.
- **I giri**: 130 m di fascia tengono una forma di circa mezzo
  chilometro, e un nuoto più lungo la ripassa, fino a 5 volte. La
  richiesta può dire `laps` (1–5): meno giri, forma più grande, la
  distanza resta quella; senza, il motore prende i meno giri in cui ci
  sta. Con troppo pochi giri è `422 shape_not_drawable`, `… does not fit
  in 2 laps … it fits in 3 laps`; troppo lungo anche in 5 giri, `… even in
  5 laps: it fits at 1.7 km`, con `suggested_distance_m` al mezzo km
  (1500), come la canoa. `laps` con un'altra attività è `422
  invalid_request`, `laps are for a swim`.
- **Il `RouteResult`** ha tre campi in più: `laps`, quanti giri (1 per ogni
  altro percorso), `lap_m`, quanto è lungo un giro, la forma senza i tratti
  dalla riva e ritorno (`null` per ogni altro percorso: l'app scrive «3 laps
  of 320 m»), e `turns`, le curve in ordine, di tutti i giri: `point`,
  `at_m` dalla partenza, `side` (`left`, `right`), `angle_deg`, `lap`, e
  `landmark`, il posto con un nome più vicino entro 300 m (`name`, `kind`,
  `point`, `distance_m`, `bearing_deg` da nord), o `null`. I posti sono
  quelli di `data/cache/shore_names/`, tagliati dall'estratto di
  OpenStreetMap (`python -m shaperoute_api.shore_extract`): senza file, le
  curve non hanno nome. `points` è il nuoto intero, giri uno dopo l'altro.
- **Un disegno a nuoto** (richiesta dell'utente): `/image-route-jobs` con
  `"activity": "swimming"` prende il contorno di «Freehand» o di
  un'immagine, anche con `laps`; la canoa continua a rifiutarlo (`… not an
  image`).
- **Il GPX** (`POST /gpx`) di un nuoto ha un waypoint per ogni curva del
  primo giro, «Turn left · Bagno 54», tipo `turn`, prima della traccia.
- **Salvati e tenuti**: preferiti, corse e corse di gruppo prendono
  `swimming` (migrazione `0040`, `DATABASE.md`); Strava lo riceve come
  `Swim`. Un nuoto dai punti dei laghi e delle spiagge si tiene come la
  canoa, con un'impronta sua (`route_store`).
- **Campi facoltativi**: un'app di prima non manda `laps` e ignora `laps`,
  `lap_m` e `turns` della risposta; un'API di prima rifiuta `swimming` e `laps`.
  L'app mostra il nuoto con la parte C di TASK-323 (`ready: false` fino
  ad allora): in `shared-types` `Activity` resta quella dell'app, e
  `API_ACTIVITIES` ha anche `swimming`.

### A vela: `"activity": "sailing"` (TASK-533 parte G2b, ADR-0448)

Dalla parte G2b l'API disegna anche la vela, una forma del catalogo
sull'acqua con il motore della canoa e la fascia della vela
(`route_engine/sailing.py`). **L'app la pianifica solo dalla parte G3**:
fino ad allora il contratto dell'app (`contract.json`,
`run-activities.json`) la tiene fra gli sport registrati senza forma, e
l'eccezione `APP_LATER` delle prove lo dice.

- **Distanza**: 3704–18520 m (2–10 miglia nautiche); fuori è `422
  invalid_request`. Solo una forma del catalogo: una parola e un'immagine
  sono `422 invalid_request`, come sulla neve.
- **Dove**: al mare fra 300 m e 1 NM dalla riva, sul lago tutto il lago
  oltre 150 m dalla riva; partenza dalla riva, tratto fino a 1,5 km.
- **Al mare oltre 5 NM**: `422 shape_not_drawable` con `reason`
  **`sea_distance`** e `suggested_distance_m` 9260
  (`packages/shared-types/fixtures/api-error-sea-distance.json`). Per la
  vela la distanza suggerita è sempre **a miglia intere** (per difetto),
  mai sotto 2 né sopra 10.
- **L'acqua solo dai file**: la vela legge l'acqua di `data/cache/water/`
  soltanto dove un file la copre (`shaperoute_api/sailing.py`,
  `FilesOnlyWater`): **mai Overpass**, mai `downloading_map`. Senza file è
  `503 map_data_unavailable`, `No water for sailing is kept for this area:
  sailing routes are drawn only where the server has its water`. I file li
  prepara la parte G2c (le località di «Explore» della canoa e i laghi del
  catalogo sopra ~10 km²).
- Niente indicazioni, alternative, ritorno (`/way-back` è `422`), gioco
  delle forme ed esempi in «Explore».
- **Preferiti, uscite di gruppo e post**: un percorso a vela si tiene nei
  preferiti (migrazione `0119`) e si propone come uscita di gruppo, ma
  arriva solo a un'app che dice `sail_routes` in `X-MuW-Reads` (sotto).

### Sulla neve: `"activity": "snowshoeing"` (TASK-413 parte A2, ADR-0342)

```json
{ "start": [45.8757, 11.5097], "shape": "heart", "distance_m": 1000, "activity": "snowshoeing" }
```

(`fixtures/route-request-snowshoeing.json`, ad Asiago.)

- **La forma è il percorso**, come sull'acqua: il motore
  (`snowshoeing.plan_snowshoeing`, parte A1) la mette sulla neve dove si
  può camminare, lontano dai pendii oltre 25° (e 30 m attorno a quelli
  oltre 30°), da boschi, piste, impianti, rocce, ghiacciai, paesi,
  ruscelli, riserve e biotopi, e la unisce a una strada minore, una
  carrareccia o un sentiero con un tratto dritto. Vale per `/routes` e
  `/route-jobs`.
- **Da 0,5 a 3 km** (`DISTANCE_LIMITS_M.snowshoeing`, scelta 2): fuori è
  `422 invalid_request`. Solo una forma del catalogo: una parola,
  un'immagine o un disegno a mano sono `422` (`on the snow only a shape of
  the catalogue is drawn`); `"placement": "anchored"` anche (`a shape is
  anchored to the roads only, not on the water or the snow`).
- **Il `RouteResult`** è quello della canoa: `points` chiuso dal punto
  d'ingresso, `similarity` 1, niente indicazioni né alternative.
- **Gli errori**: niente neve attorno alla partenza o una forma che non
  entra sono `422 shape_not_drawable`. `suggested_distance_m` è la
  distanza a cui la forma entra, arrotondata in giù al mezzo km come
  sull'acqua, e manca quando sarebbe sotto 0,5 km (il motore può dire
  «0.2 km»).
- **La neve e le quote** stanno nella cache del server, `<cache>/snow/`
  accanto a `water/` e `<cache>/heights/` (tegole Terrarium):
  `ServerSnow` (`snowshoeing.py`) le scarica alla prima richiesta di un
  posto (Overpass, 23–38 s per riquadro), e il job dice
  `downloading_map` intanto. Un download che non riesce è `503
  map_data_unavailable`. Nessuna zona in memoria.
- **Niente percorsi tenuti**: né `route_store` né l'archivio (TASK-297)
  tengono un percorso sulla neve, perché i file della neve stanno fuori
  dall'impronta del motore (`SNOW_ONLY`). Niente via del ritorno
  (`POST /way-back`: `No way back on the snow`).
- **Salvata**: Strava `Snowshoe`, GPX `<type>snowshoeing</type>`; nel
  gioco delle forme conta come Hike (scelta 5), senza tempi migliori né
  record personali. Preferiti e corse di gruppo sì (migrazione `0068`).
  La legge solo un'app che dice `snowshoeing` in `X-MuW-Reads`.

### Carrozzina e passeggino: `"activity": "wheelchair"` (TASK-414 parte A, ADR-0343)

```json
{ "start": [46.0671, 11.1214], "shape": "heart", "distance_m": 3000, "activity": "wheelchair" }
```

(`fixtures/route-request-wheelchair.json`, a Trento.)

- **La rete `wheel`** (`networks/wheel.py`): le vie della rete foot che si
  spingono con le ruote, la rete `wheelcalm` del banco
  (`sports/wheelchair.md`). Fuori scale, cordoli alti (il nodo taglia la
  via), `incline` scritto oltre l'8%, superfici ruvide, `smoothness` da
  `bad` in giù, `wheelchair=no`, sentieri con `sac_scale`, tornelli,
  scalette e cancelli a bussola, e le strade principali e secondarie (anche
  `trunk`) che non scrivono un marciapiede. `path` e `track` solo con una
  superficie scritta (o `tracktype=grade1`). `wheelchair=yes` o
  `designated` tiene la via o il nodo. Ogni via nei due sensi.
- **Da 1 a 5 km** (`DISTANCE_LIMITS_M.wheelchair`, scelta 4): fuori è
  `422 invalid_request`.
- **Solo cerchio, cuore, stella e luna** (scelta 5, `Activity.shapes`):
  ogni altra forma del catalogo, una parola, un'immagine, un disegno a
  mano o un tratto sono `422 invalid_request` (`wheelchair draws only these
  shapes: circle, heart, star, moon, not …`), prima di toccare la rete.
- **Le zone** sono sue, nella cache come `wheel_<area>.graphml`, grandi
  quanto il suo percorso più lungo (`longest`, 5 km), coi nomi delle strade
  come a piedi; il server ne tiene una in memoria.
- **Salvata**: Strava `Wheelchair` e GPX `<type>wheelchair</type>`, anche
  per un passeggino (scelta 8); nel gioco delle forme conta come una
  camminata, coi controlli «veicolo» della corsa e senza tempi migliori
  (scelta 7); record personali suoi su 1 e 5 km. Preferiti e corse di
  gruppo sì (migrazione `0071`, numero in bozza). La legge solo un'app che
  dice `wheelchair` in `X-MuW-Reads`.

### A piedi, camminando: `"activity": "walking"` (TASK-371, ADR-0315)

```json
{ "start": [46.0671, 11.1214], "shape": "heart", "word": null,
  "distance_m": 5000, "activity": "walking", "style": "round" }
```

(`fixtures/route-request-walking.json`.)

- **Come una corsa**: gli stessi campi, una forma, una parola, un disegno, e
  la stessa risposta. L'API chiede al motore una corsa
  (`route_engine/walking.py`, `engine_activity`): la **rete foot**, le zone
  a piedi già in memoria, nessuna rete né zona in più; i percorsi tenuti
  sono quelli della corsa, e l'impronta del motore non cambia
  (`route_store.WALK_ONLY`). `/routes`, `/route-jobs`, `/gpx`,
  `/stroke-matches` e `/way-back` la prendono; il telefono la disegna come
  il server (`on_phone`).
- **Da 1 a 30 km** (`DISTANCE_LIMITS_M.walking`, scelta dell'utente): fuori
  è `422 invalid_request`, `distance must be between 1000 and 30000 metres
  for walking, got 31000`. La distanza suggerita di `shape_not_drawable`
  resta in quei limiti, anche per un job.
- **Il GPX** di una camminata dice `<type>walking</type>`, quelli degli
  altri sport restano com'erano (`GPX.md`, «La camminata dice che è una
  camminata»); una camminata salvata va su Strava come `Walk`.

### Senza forma: `skiing` e `xc_skiing` (TASK-375, ADR-0319)

Una giornata di sci alpino (`skiing`) o di sci di fondo (`xc_skiing`) si
registra e si salva, ma nessun percorso la disegna:

- **Solo nelle corse**: `PUT /me/activities/{key}` prende `"activity":
  "skiing"` o `"xc_skiing"`, la lista e la corsa aperta lo dicono, il
  disegno nel Feed lo porta; Strava lo riceve come `AlpineSki` o
  `NordicSki`. `POST /routes` e gli altri percorsi lo rifiutano come
  un'attività sconosciuta (`unsupported activity 'skiing'`): il motore non
  li conosce. Preferiti e corse di gruppo no (migrazione `0044`,
  `DATABASE.md`).
- **Nessun record personale**: la velocità di una discesa non è quella di
  chi corre o pedala, quindi una giornata sulla neve non conta per i
  record del profilo (TASK-368).
- **In `shared-types`**: `RECORD_ACTIVITIES` e `RecordActivity` a parte;
  `RunActivity` = `ApiActivity | RecordActivity` per ciò che si salva
  (`fixtures/run-activities.json`). `Activity` e `ApiActivity` non
  cambiano. Un'API di prima rifiuta le due attività con `422`.

**Lo scialpinismo** (`ski_touring`, TASK-415 parte A, ADR-0344) è un terzo
sport senza forma, dopo `xc_skiing` in `RECORD_ACTIVITIES`: si salva, si
elenca e si apre come una giornata di sci; Strava lo riceve come
`BackcountrySki`, il GPX dice `<type>ski_touring</type>`. Niente percorsi,
niente gioco delle forme, niente record personali; preferiti e corse di
gruppo no (migrazione `0057`). Lo legge solo un'app che dice
`ski_touring` in `X-MuW-Reads`.

**Il parapendio** (`paragliding`, TASK-305 parte R1, ADR-0375) è un quarto
sport senza forma, dopo `ski_touring` in `RECORD_ACTIVITIES`: un volo si
salva, si elenca e si apre come una giornata di sci; Strava non ha il
parapendio e lo riceve come `Workout`, il GPX dice
`<type>paragliding</type>`. Niente percorsi (il pianificatore di ADR-0265
è un'altra cosa), niente gioco delle forme, niente record personali;
preferiti e corse di gruppo no (migrazione `0069`). Lo legge solo un'app
che dice `paragliding` in `X-MuW-Reads`.

**L'alpinismo** (`alpinism`, TASK-463, ADR-0373) è un quinto sport senza
forma, dopo `paragliding`: Strava lo riceve come `Hike`, il GPX dice
`<type>alpinism</type>`. Per il resto vale quello che vale per il
parapendio: niente percorsi, gioco o record, e la migrazione `0076` allarga
solo `runs`. Lo legge solo un'app che dice `alpinism` in `X-MuW-Reads`.

### Quello che un'app sa leggere: `X-MuW-Reads` (TASK-387, ADR-0328)

Ogni richiesta dell'app dice nell'header `X-MuW-Reads` i tipi in più che sa
mostrare, separati da virgole: `swimming`, `walking`, `skiing`,
`xc_skiing`, `trackless` (una corsa o un post senza traccia). Nome e valori
senza maiuscole/minuscole; spazi e valori sconosciuti ignorati
(`fixtures/reads.json`). **Senza l'header** la richiesta è di una build
vecchia: riceve solo `running`, `cycling` e `paddling`, con la traccia.

Il server toglie ciò che l'header non dichiara da `GET /feed`,
`GET /search/drawings`, `GET /users/{id}/drawings`, `GET /me/drawings`,
`GET /contests/current`, `GET /contests`, `GET /contests/{id}/entries`
(i posti restano quelli veri; un vincitore illeggibile ha `drawing: null`),
`GET /group-runs`, `GET /users/{id}/group-runs`, `GET /me/favorites`,
`GET /me/activities`, `GET /users/{id}/photos` e `GET /notifications`. In
`GET /conversations/{id}/messages` un disegno illeggibile diventa
«[Drawing]» davanti al testo e `attachment` è `null`. `GET /drawings/{id}`,
`GET /group-runs/{id}` e `GET /messages/{id}/drawing` rispondono `404`.
L'app di oggi manda `swimming,walking,skiing,xc_skiing`. Un allenamento in
palestra (`gym`, TASK-385) non ha traccia: passa solo a chi dice **sia**
`gym` **sia** `trackless`; l'app lo dirà con la parte B0, insieme alle
schermate che mostrano un post senza linea.

Un'app dice **`photos`** quando sa mostrare un post di sole foto, un
disegno senza corsa (TASK-312 parte C, «Photo posts», sotto): senza, ogni
elenco lo lascia fuori e `GET /drawings/{id}` è `404`.

Un'app dice **`sleep`** quando sa mostrare il post di una notte di sonno,
un disegno senza corsa che porta la sua notte (TASK-467 parte E, «Sleep»,
sotto): senza, ogni elenco lo lascia fuori e `GET /drawings/{id}` è `404`.
È un tipo a sé e non `photos`: l'app delle sole foto lo mostrerebbe come un
post senza foto.

Un'app dice **`plans`** quando sa mostrare una scheda della palestra
pubblicata, un disegno senza corsa che porta la scheda (TASK-485, «Plan
posts», sotto): senza, ogni elenco la lascia fuori e `GET /drawings/{id}` è
`404`. Anche questo è un tipo a sé, per la stessa ragione.

Un'app dice **`recipes`** quando sa mostrare la ricetta di un utente
pubblicata, un disegno senza corsa che porta la ricetta e le sue foto
(TASK-564 parte A, ADR-0442, «Recipe posts», sotto): senza, ogni elenco la
lascia fuori e `GET /drawings/{id}` è `404`. È un tipo a sé e non `photos`:
ha delle foto, e l'app delle sole foto la mostrerebbe come un post di sole
foto, senza la ricetta. L'app lo dirà a interruttore acceso (parte E); il
server esce prima.

Un'app dice **`prevention`** quando sa mostrare una routine di
«Prevenzione» finita e pubblicata, un disegno senza corsa che porta la zona
e gli esercizi (TASK-634 parte C, ADR-0481, «Prevention posts», sotto):
senza, ogni elenco la lascia fuori e `GET /drawings/{id}` è `404`. È un
tipo a sé e non `photos`: l'app delle sole foto la mostrerebbe come un post
senza foto. L'app lo dice dalla parte D, che la sezione sia accesa o no.

Un'app dice **`sail_routes`** quando sa aprire un percorso a vela
(TASK-533 parte G2b, sopra «A vela»): senza, nessun elenco le manda un
preferito a vela, un'uscita di gruppo a vela con la sua linea (un'uscita
senza percorso resta, se dice `sailing`) né il post di un'uscita a vela
fatta su un percorso; `GET /group-runs/{id}` di una di quelle è `404`.
Serve anche `sailing`: un'app che dice `sailing` e non `sail_routes`
conosce la vela solo registrata, e aprirebbe il percorso come uno che non
sa pianificare. L'app lo dirà dalla parte G3; il server esce prima.

Nello stesso header un'app dice **`post`** quando sa mostrare un post
allegato a un messaggio (TASK-455, ADR-0382, «Un post in un messaggio»,
sotto). Non è un tipo di corsa: lo legge `messages.py`, non `reads.py`.
Senza, il messaggio arriva con «[Post]» davanti al testo e `attachment`
`null`.

Un'app dice **`photo_urls`** quando mostra le foto delle persone dal loro
indirizzo (TASK-543, ADR-0429, per la chat di un gruppo; TASK-556,
ADR-0440, per tutte le altre). Anche questo non lo legge `reads.py`: lo
leggono `follows.reads_photo_urls` e la chat. Ogni persona (`PersonBody` e
i corpi che lo estendono) porta sempre **`photo_url`**,
`/users/{public_id}/photo?v=<µs>`, o `null` senza foto: campanella
(`actor`), posta (la persona di una conversazione, l'autore di un post
allegato), ricerca, follower, seguiti, richieste, bloccati, contatti,
squadra del gioco, membri e richieste di un gruppo, organizzatore, facce e
partecipanti delle uscite, proprietario di una live, insegnante e
prenotati dello yoga. Il profilo (`GET /users/{public_id}`) porta la foto
grande, `…/photo?v=<µs>&side=256`. Con `photo_urls` `photo` è `null` e il
server non legge il JPEG; senza, `photo` arriva in base64 come prima.
L'app lo dice dalla TASK-556 parte D2, dopo il valore dei tipi.

### Una parola invece di una forma (TASK-056)

Un `RouteRequest` ha `shape` **oppure** `word`: l'altro manca o è `null`.
Con `word` il motore scrive la parola una lettera alla volta, come la CLI
con `--word` (ADR-0044):

```json
{ "start": [46.0671, 11.1214], "word": "ciao", "distance_m": 15000, "activity": "running" }
```

- Maiuscole o minuscole, solo le lettere dell'alfabeto del motore
  (`route_engine/letters.json`, dalla A alla Z dal TASK-059: niente
  accenti, cifre o spazi), al più 8, e almeno 3 km di percorso per
  lettera: «CIAO» vuole almeno 12 km. Sono `LETTERS`, `MAX_WORD_LETTERS` e
  `LETTER_DISTANCE_M` in `shared-types`, così l'app può controllare prima
  di chiedere. Per «città» il messaggio è `no letter À: a word can use
  only the letters A to Z`.
- Il `RouteResult` ha `"shape": null` e `"word": "CIAO"`, la parola in
  maiuscole; per una forma è il contrario, con `"word": null`.
- Il nome del file GPX usa la parola: `sgrava-CIAO-15km-2026-09-24.gpx`.
- `style` sceglie le lettere (TASK-080, ADR-0075): `"round"`, il
  predefinito, oppure `"block"`, le lettere squadrate girate sulla griglia
  delle vie (ADR-0072). Solo con una parola: `"block"` con una forma, o uno
  stile che non c'è, è `invalid_request` (`a style is for the letters of a
  word`, `unknown style 'italic'`). Gli stili sono `LETTER_STYLES` in
  `shared-types`; una richiesta d'immagine non ha `style`.
- Una parola chiede più tempo di una forma: 40–140 s per «CIAO» a 15 km,
  quasi sempre con la ricerca fino a 2 km (ADR-0044); con le lettere di
  più tratti di più, fino a 258 s per «BELLO» (ADR-0056).

### La penna alzata (TASK-197, ADR-0157)

Una parola si può chiedere con **`"pen_up": true`**: ogni lettera si
disegna da sola, e fra una e l'altra si cammina senza disegnare
(`ROUTE_ENGINE.md` §2 e §5, «La penna alzata»):

```json
{ "start": [46.0671, 11.1214], "word": "ciao", "distance_m": 15000, "activity": "running", "pen_up": true }
```

- **Facoltativo**, `false` se manca: le app già installate non lo mandano
  e ricevono il percorso di sempre. Con `word`, o con una **forma a pezzi**
  (TASK-223, sotto). Con un'altra forma è `invalid_request` (`pen_up is for
  the letters of a word, or the pieces of a shape; heart has none`), in una
  richiesta d'immagine anche (`pen_up is for the letters of a word`).
- La distanza chiesta vale per le **lettere**, la parte che la corsa
  registra; `distance_m` del risultato resta la lunghezza di tutti i
  `points`, tratti a piedi compresi (a Trento, «CIAO» da 15 km: 15,4 km di
  lettere, 19,6 in tutto).
- Il `RouteResult` ha **`walks`**: una coppia `[da, a]` di indici in
  `points` per ogni tratto a piedi, compresi tutti e due, in ordine; dove
  finisce un tratto comincia la lettera successiva. Con n lettere n − 1
  coppie. I `points` restano una linea sola, da seguire (navigazione,
  indicazioni, GPX), ma **non è chiusa**: va dalla prima lettera all'ultima.
  `similarity` è delle sole lettere. Ogni alternativa ha i suoi `walks`.

```json
{
  "points": [[46.0671, 11.1214], "…", [46.0671, 11.1253], "…", [46.0671, 11.1253]],
  "distance_m": 5506.5,
  "similarity": 0.9,
  "shape": null,
  "word": "IO",
  "walks": [[2, 5]],
  "…": "…"
}
```

  Qui i punti da 2 a 5 si camminano: la I finisce al punto 2, la O
  comincia al 5.
- **Una forma a pezzi** (TASK-223, ADR-0185, `ROUTE_ENGINE.md` §2, «Pezzi
  staccati dal contorno»): con `"shape": "smiley", "pen_up": true` si
  disegna prima il contorno, poi ogni pezzo da solo, a piedi fra l'uno e
  l'altro come fra le lettere. Le forme che lo accettano sono
  `PEN_UP_SHAPES` in `shared-types`: `smiley`, `ghost`, `donut`, `sun`, e
  `cat`, `fish`, `dog_head`, `rabbit_head`, `pumpkin`, che staccano gli
  occhi. Il risultato ha `shape` e `word: null`, con i `walks` (su strada
  fino a 8, i raggi del sole).
- **Una forma a pezzi sull'acqua** (TASK-226, ADR-0188): `pen_up` vale
  anche con `"activity": "paddling"`. Il percorso lascia il contorno
  vicino ai pezzi, li disegna uno per volta e torna: i `walks` sono i
  tratti pagaiati senza disegnare, uno per pezzo più il ritorno al
  contorno (fino a 9, per il sole). La distanza chiesta è quella di tutto
  il percorso, tratti a penna alzata compresi. Una forma senza pezzi resta
  `invalid_request`. Senza `pen_up` la risposta è quella di prima.
- **`walks` c'è sempre nelle risposte**, vuoto per una forma senza
  `pen_up`, un'immagine e una parola senza. Un'API precedente non lo manda: in
  `shared-types` è facoltativo, e un'app nuova legge anche un'API vecchia
  come una linea sola. Le app installate ignorano il campo.
- Nel `GpxRequest` e nel `TrackScoreRequest` i `walks` si rimandano come
  sono arrivati (`POST /gpx`, `POST /track-scores`); da TASK-199 anche con
  una corsa salvata e con un preferito («My activities», «Favorites»).

### Un'immagine invece di una forma (TASK-073)

Due richieste, e il contorno si vede prima del percorso (ADR-0069).

**`POST /image-outlines`** — il motore ricava il contorno dell'immagine
(`route_engine/image_outline.py`, ADR-0068):

```json
{ "image": "/9j/4AAQSkZJRgABAQ…" }
```

`image` è il file PNG o JPEG in base64, dentro il JSON: al più 10 MB prima
della codifica (`MAX_IMAGE_BYTES`), cioè 13 333 336 caratteri. Nessun upload
multipart, che vorrebbe `python-multipart`. La risposta, in meno di 2 s:

```json
{ "points": [[-1.0, -0.8], [1.0, -0.8], [0.0, 0.9], [-1.0, -0.8]],
  "image_points": [[0.1, 0.9], [0.9, 0.9], [0.5, 0.05], [0.1, 0.9]],
  "aspect": 1.0 }
```

- `points`: il contorno chiuso, centrato e scalato in [-1, 1], y in alto,
  al più 100 angoli (`MAX_OUTLINE_POINTS`): è quello che torna indietro
  con la richiesta del percorso.
- `image_points`: gli stessi angoli sopra l'immagine, come frazioni di
  larghezza e altezza dall'angolo in alto a sinistra: l'app ci disegna la
  linea sopra la foto.
- `aspect`: larghezza su altezza dell'immagine, dritta (EXIF).
- `strokes` e `image_strokes` (dal TASK-084 anche per una foto appena
  letta): con più soggetti, fino a 4, ogni soggetto dopo il più grande è
  un tratto, nei due sistemi di `points` e `image_points`. Il primo lato è
  il collegamento, dalla linea già disegnata al soggetto; il resto è il
  contorno del soggetto, che si chiude sul secondo punto. Vuoti con un
  soggetto solo. L'app li disegna e li rimanda senza cambiarli.
- `pieces` e `image_pieces` (dal TASK-297 C2, ADR-0258): per la penna
  alzata, gli altri soggetti e i fori che valgono almeno il 3 % del loro
  soggetto, come linee staccate dal contorno, nei due sistemi di `points`
  e `image_points`, dal più grande al più piccolo; una chiusa ripete il
  primo punto. Sono gli stessi soggetti dei `strokes` senza i gambi, più i
  fori, che con la penna giù non ci sono. L'API ricalca l'immagine con
  `outline_data(…, pen_up=True)` (il doppio del tempo, sotto 1 s sulle
  prove) e li dà solo se il contorno con la penna alzata è lo stesso di
  `points` nella stessa cornice (così è sulle 16 foto di «Draw» e sugli 8
  loghi di `tools/sample_logos.py`) e se sono al più 8 (`MAX_WALKS`: un
  percorso ha al più 8 camminate, e una corsa salvata le tiene); altrimenti
  vuoti, e la foto si disegna come prima. Vuoti anche dopo una modifica
  (`/image-outline-edits`): le modifiche sono della linea con la penna giù.

Un'immagine che non dà un contorno è rifiutata con `422`
`image_not_usable` e il motivo del motore in `reason`: `format`,
`unreadable`, `background`, `no_subject`, `scattered`, `edge`, `small`,
`jagged` (`IMAGE_REASONS` in `shared-types`). Dal TASK-084 `scattered`
vuol dire più di 4 soggetti: fino a 4 si disegnano. Base64 non valido o
un'immagine oltre il limite sono `invalid_request`.

**`POST /image-route-jobs`** — il percorso del contorno, come `/route-jobs`:

```json
{ "start": [46.0671, 11.1214], "outline": [[-1.0, -0.8], [1.0, -0.8], [0.0, 0.9], [-1.0, -0.8]], "distance_m": 15000, "activity": "running" }
```

- `outline` sono i `points` di `/image-outlines`, senza cambiarli.
  L'immagine non viaggia una seconda volta.
- Il contorno arriva dal telefono e si controlla come ogni input: da 4 a
  101 punti, numeri finiti, dentro [-1, 1], e poi il controllo del motore
  (`parse_outline`: chiuso, almeno 3 punti distinti, senza incroci).
  Altrimenti `422` `invalid_request` con quello che non va
  (`outline: the outline crosses itself: …`).
- Partenza, distanza e attività si controllano come per una forma.
- La risposta è un `RouteJob`: si legge e si annulla su
  `/route-jobs/{job_id}`, come gli altri. Il motore lo disegna come
  `--image` dalla CLI, dritto (ADR-0038); il `RouteResult` ha `"shape":
  null` e `"word": null`. Con la mela di TASK-072 a Trento, 10 km:
  9,2 km, somiglianza 0,94, in 27 s.
- Il GPX si chiede a `POST /gpx` con questa richiesta al posto del
  `RouteRequest`; il file si chiama `sgrava-image-15km-2026-09-26.gpx`.
- `placement` e `fit` (dal TASK-347, facoltativi): come in `POST /routes`.
  Un disegno fatto a mano sulla mappa (TASK-331) arriva così, `anchored`:
  il contorno normalizzato con `start` sul suo primo punto e `distance_m`
  la sua lunghezza, e il motore lo traccia dov'è, senza cercare.
- `strokes` (dal TASK-079, facoltativo): gli altri soggetti della foto
  (TASK-084) e i dettagli disegnati a mano, gli `strokes` di un
  `ImageOutline`, senza cambiarli. Si controllano come il contorno: numeri
  finiti, dentro [-1, 1], al più 200 punti **percorsi** in tutto
  (`MAX_DETAIL_POINTS`): un anello conta una volta, un tratto andata e
  ritorno due, quindi circa 100 punti di dettagli senza anello; poi `parse_outline` con i
  dettagli (ognuno parte dalla linea o da un dettaglio prima; possono
  incrociarsi e incrociare il contorno). Il percorso segue ogni dettaglio e torna indietro.
- `pen_up: true` con `pieces` (dal TASK-297 C2, ADR-0258): i `pieces` di
  un `ImageOutline`, senza cambiarli, al posto degli `strokes`; il motore
  disegna il contorno, poi ogni pezzo per conto suo, e cammina dall'uno
  all'altro senza disegnare, come una parola con la penna alzata: la
  distanza chiesta è quella del disegno, le camminate in più, `walks` nel
  `RouteResult` (con `"word": null`). Si controllano come il contorno
  (numeri finiti, dentro [-1, 1]), al più 8 pezzi e 150 punti in tutto
  (`MAX_SUBJECT_POINTS`), poi `parse_outline` **senza incroci**: un pezzo
  non tocca il contorno, i tratti né un altro pezzo. `pen_up` senza
  `pieces` è `422` `invalid_request` («pen_up is for the letters of a
  word, or the pieces of an image: …»); `pieces` senza `pen_up` anche
  («pieces: only with pen_up true; …»). In `shared-types` è
  `ImagePenUpRouteRequest`; vale anche dentro `/gpx`.

### Modificare il contorno (TASK-079)

**`POST /image-outline-edits`** — una parte o un dettaglio disegnati col
dito sull'anteprima (ADR-0074). L'API non tiene niente fra due modifiche:
l'app manda il contorno che mostra e la linea disegnata.

```json
{ "image_points": [[0.1, 0.9], [0.9, 0.9], [0.5, 0.05], [0.1, 0.9]],
  "image_strokes": [],
  "aspect": 1.0,
  "kind": "detail",
  "line": [[0.5, 0.88], [0.5, 0.7], [0.5, 0.5]] }
```

- `image_points`, `image_strokes`, `aspect`: quelli dell'`ImageOutline`
  mostrato; `line`: la linea disegnata, come frazioni della foto
  dall'angolo in alto a sinistra, da 2 a 2000 punti.
- `kind`: `part`, una linea chiusa: a cavallo del contorno si unisce alla
  sagoma, altrove (dentro o fuori) resta un anello appeso alla linea più
  vicina; `detail`, una linea che il percorso fa andata e ritorno: parte
  dal contorno (o da un dettaglio) se comincia lì vicino, altrimenti il
  motore la collega alla linea più vicina. Dove si incrocia da sola chiude
  un anello, come un occhio.
- La risposta è un `ImageOutline`, con in più `strokes` (nella cornice di
  `points`) e `image_strokes` (sopra la foto). `/image-outlines` li dà
  vuoti.
- Un disegno che non dà una linea sola è `422` `outline_edit_rejected`, con
  il motivo del motore in `reason`: `short`, `covers_detail`, `too_many_corners`
  (`EDIT_REASONS` in `shared-types`). Punti fuori da [0, 1], un contorno
  non valido o `aspect` fuori da 1/20–20 sono `invalid_request`.
- «Undo» è dell'app: torna al contorno di prima, senza chiamare l'API.

### Account (TASK-114, ADR-0120)

Email e password (ADR-0114), nel database di `DATABASE.md` (ADR-0115).
Tipi e esempi in `shared-types` (`SignUpRequest`, `SignInRequest`,
`Session`, `User`; `fixtures/sign-up-request.json`, `fixtures/session.json`).

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /accounts` | iscriversi: `email`, `password`, `username`, `at_least_16`; facoltativi `away_email` e `language` (TASK-284) | `201` `Session`: iscriversi fa anche entrare |
| `POST /session` | entrare: `email`, `password` | `200` `Session` |
| `DELETE /session` | uscire, solo da questo telefono | `204` |
| `GET /me` | chi sono | `200` `User` |
| `DELETE /me` | cancellare l'account e tutto ciò che è suo, subito | `204` |
| `POST /me/data-copy` | chiedere la copia dei propri dati (TASK-574) | `202` `DataCopy` `preparing`; `429 too_many_requests` se già chiesta nelle ultime 24 ore |
| `GET /me/data-copy` | dov'è la copia | `200` `DataCopy` |
| `GET /me/data-copy/file` | lo ZIP della copia pronta, solo al proprietario | `200` `application/zip`; `404` senza una copia pronta |

- `Session` è `{ "token": "…", "user": User }`; `User` è `id`, `email`,
  `username`, `role` (`user` o `admin`) e `created_at`, più `bio` e
  `public_id` da TASK-116 («Profile», sotto), `phone` da TASK-183
  («Email and phone number», sotto), `notifications` da TASK-185
  («Notifications», sotto) ed `email_confirmed` e `pending_email` da
  TASK-300 («Confirmed email and forgotten password», sotto). Il token è
  l'unica
  cosa segreta che l'API dà, e solo qui: l'app lo tiene in
  `expo-secure-store` e lo rimanda come `Authorization: Bearer <token>` a
  `GET /me`, `DELETE /session`, `DELETE /me`, ai preferiti e alle corse
  (sotto) e agli endpoint che verranno (la dipendenza `current_user` di
  `accounts.py`).
- L'email si salva in minuscolo; la password da 8 a 128 caratteri; il nome
  da 3 a 20 fra lettere, cifre, `_` e `.`, unico senza badare alle
  maiuscole. `at_least_16` falso è `422 invalid_request` (ADR-0114, punto
  6). Campi in più, come `role`, sono `invalid_request`.
- `away_email` (TASK-284) è la casella «Don't send me these emails»:
  `false` quando è spuntata spegne «Email when I'm away»; senza, resta
  acceso. Solo `true` o `false`. `language` (`en`, `de`, `it`, `es`, `fr`,
  o `null`) è la lingua dell'app, per i testi delle email; un'altra è
  `422 invalid_request`. L'app di prima non li manda: vale com'è senza.
- La password resta solo come hash Argon2id; del token il database tiene
  solo lo SHA-256. Né l'una né l'altro finiscono nei log.
- Una sessione finisce 90 giorni dopo l'ultimo uso (`session_expired`, una
  volta, poi `not_signed_in`) o con `DELETE /session`. Ogni telefono ha la
  sua: uscire da uno non fa uscire gli altri.
- Password sbagliata ed email sconosciuta danno lo stesso
  `401 wrong_credentials`, nello stesso tempo. Dopo 5 password sbagliate in
- **La copia dei propri dati** (TASK-574, ADR-0447): `DataCopy` è
  `{ "state": "none" | "preparing" | "ready", "bytes": int | null,
  "expires_at": datetime | null }`. Una copia al giorno per account; la
  prepara un lavoratore del server, una alla volta, e la notifica
  `data_copy_ready` dice che è pronta (mai nella campanella). Resta 7 giorni.
  Lo ZIP ha un JSON per tabella (`data/<tabella>.json`), un GPX per corsa
  (`runs/<id>.gpx`), le foto (`photos/…`), foto e video mandati nei
  messaggi (`messages/…`) e `manifest.json` (conteggi, `left_out`). Degli
  altri solo testo, data e nome utente dei messaggi delle proprie
  conversazioni e chat; mai password, sessioni, token o chiavi. Oltre
  `SHAPEROUTE_DATA_COPY_MAX_GB` le foto e i video rimasti restano fuori,
  nominati in `left_out`. Senza la cartella dei media (`--media-dir`) le tre
  rotte danno `404`.
  15 minuti per la stessa email **dallo stesso indirizzo IP**,
  `429 too_many_requests` con `Retry-After`, anche con quella giusta, solo
  per quell'IP: da un altro la password giusta entra. Per l'email intera il
  tetto è **50** sbagliate in 15 minuti, da qualsiasi IP (TASK-567 C2). Una
  password giusta azzera il conto di quel client e dell'email; il reset
  della password azzera ogni conto dell'email. Gli sbagli da una sessione
  già aperta («Change email») hanno un conto loro, che ferma il login da
  ogni IP. I conti stanno in memoria: valgono perché l'API è un solo
  processo HTTP. Il limite dei POST di `SHAPEROUTE_RATE_LIMIT` vale in più.

### L'app nel browser (TASK-594 parti S e S2, ADR-0460)

Solo con `SHAPEROUTE_WEB_API_KEY` impostata (`web_session.py`,
`web_limits.py`). I telefoni non cambiano in niente: una loro richiesta
non è mai «del web», e un cookie che mandassero non viene letto.

**Quando una richiesta è del web.** Porta la chiave del web in `X-API-Key`
**e** `Origin: https://app.getmuw.app`, scritto esattamente così
(l'origine è una costante del codice, nessuna variabile la allarga). La
chiave del web sta nel JavaScript della pagina, quindi non è un segreto:
da sola, senza quell'origine, risponde `401 unauthorized`; e la chiave dei
telefoni mandata da quell'origine risponde `401 unauthorized` lo stesso.

**La sessione è un cookie**, non un token che la pagina possa leggere:

```
__Host-muw-session=<token>; Max-Age=7776000; Path=/; Secure; HttpOnly; SameSite=Strict
```

È la stessa sessione di «Account» (stessa riga, stessi 90 giorni
dall'ultimo uso), tenuta altrove.

| Richiesta dal web | Cosa cambia rispetto al telefono |
|---|---|
| `POST /accounts`, `POST /session` | la risposta è `{ "user": User }`, **senza `token`**, e porta `Set-Cookie`; se la richiesta arrivava con un cookie valido, quella sessione viene chiusa |
| qualsiasi richiesta | l'`Authorization` che portasse viene buttato: conta solo il cookie, che l'API trasforma da sé in `Bearer` per il resto del codice |
| `GET /me` con `200` | il cookie viene riscritto (altri 90 giorni nel browser) |
| `DELETE /session` | il cookie viene tolto con **qualsiasi** risposta dell'API (anche `401`, `429`, `500`); non con il `401 unauthorized` di una chiave sbagliata |
| `DELETE /me` con `2xx` | il cookie viene tolto |
| `POST /session/{provider}` | `503 provider_unavailable`: nel browser si entra con email e password, per ora |

**CORS**, solo verso quell'origine: `Access-Control-Allow-Origin:
https://app.getmuw.app`, `Access-Control-Allow-Credentials: true`, `Vary:
Origin`; esposti `Retry-After`, `Content-Disposition`, `ETag`. Il
preflight (`OPTIONS`) risponde `204` e ammette `GET, POST, PUT, PATCH,
DELETE` con le intestazioni `X-API-Key`, `Content-Type`, `If-None-Match`,
`X-MuW-Reads`, `X-Phone-Id` (non `Authorization`), valido 10 minuti. Le
risposte al web senza un loro `Cache-Control` sono `no-store`.

**Cosa non risponde al web** (`404 http_error`): `/docs`, `/redoc`,
`/openapi.json` e quello che fa solo un telefono — `/me/live-shares…`,
`/way-back` (il ritorno al percorso mentre si corre), `/me/push-token…`,
`/people/from-contacts`, `/phone-zones/…` (una voce per ogni parte di
`PHONE_ONLY` in `apps/mobile/src/web/hiddenOnWeb.ts`).

**I limiti del web** (in più del limite dei POST), contati in memoria e
azzerati a ogni riavvio. Un client è l'indirizzo che arriva da Caddy; un
IPv6 conta per il suo `/64`.

| Cosa | Per client | Per tutto il web |
|---|---|---|
| ogni richiesta, GET compresi | 300 al minuto | — |
| il preflight | 600 al minuto | — |
| ricerche: `GET /places`, `/cities`, `/city-suggestions`, `/nearby-cities` | 40 al minuto | — |
| lavori del motore e del modello: `POST /route-jobs`, `/image-route-jobs`, `/themed-route-jobs`, `/routes`, `/image-outlines`, `/image-outline-edits`, `/shape-readings`, `/route-directions` | 10 al minuto | 30 al minuto |
| tratti disegnati a mano: `POST /stroke-matches` (uno a ogni dito alzato) | 40 al minuto | 300 al minuto |
| ricerche del giorno (le quattro sopra, più `POST /themed-route-jobs`, che cerca i suoi posti) | 200 in 24 ore | 750 in 24 ore |

- Oltre un limite al minuto: `429 too_many_requests` con `Retry-After`.
- Oltre un tetto del giorno: il `503 http_error` di un'API senza la chiave
  della ricerca («Place search is off on this API.», «City search is off
  on this API.», «Nearby towns are off on this API.», «Themed routes are
  off on this API.»). Per i luoghi l'app chiede allora a Photon da sé
  (ADR-0029); per le città lo fa l'app web (`cityFallback.ts`).
- Il tetto dei lavori di tutto il web è chiesto prima di quello del giorno:
  un percorso a tema fermato lì non spende ricerche.
- I due tetti «per tutto il web» (lavori e tratti) sono contati
  all'ingresso, quindi valgono anche per quello che sta girando, e il
  colpo viene **restituito** quando l'API rifiuta la richiesta (ogni
  `4xx`) o la manda altrove (ogni `3xx`, per esempio un percorso scritto
  con la barra finale). Restano contati i `2xx`, i `5xx` e una richiesta
  che non riceve risposta. Un corpo che l'API non accetta tiene il posto
  per il momento che serve a dirlo.
- **Il corpo prima del conto** (R1): per i lavori e i tratti il web è
  contato «per tutto il web» solo dopo che il corpo della richiesta è
  arrivato tutto. Lo legge l'API stessa, prima di ogni altra cosa.
  - *Tempo:* 5 secondi dall'inizio, più il tempo che i byte **arrivati**
    hanno richiesto a 50.000 byte al secondo, mai oltre 90 secondi in
    tutto. Una foto che arriva a 1 Mbit/s ha sempre più tempo di quello
    che ha usato; una richiesta che dichiara 16 MB e non manda niente è
    chiusa dopo 5 secondi, come ogni silenzio. In ritardo: `408
    http_error`.
  - *Dimensione, per percorso:* 16 MB solo per `/image-outlines` (la
    foto; è quanto Caddy dà ai percorsi che non sono media), 4 MB per
    `/route-directions`, 250 KB per `/image-outline-edits`, 100 KB per gli
    altri lavori e per un tratto. Un corpo è letto fino a quanto dichiara
    nel `Content-Length`; uno che non dichiara niente (mandato a pezzi) è
    letto fino al tetto del suo percorso. Oltre, anche solo dichiarato:
    `413 http_error`, senza leggere.
  - *Corpi in lettura insieme:* 60 per tutto il web e 4 per client. Chi
    dichiara più di 1 MB, o non dichiara niente su un percorso che può
    portarne tanti, è letto in una sala a parte, 10 per tutto il web e
    **uno** per client (una persona manda una foto alla volta). Oltre:
    `429 too_many_requests` con `Retry-After: 2`; se è piena la sala di
    tutti, al client viene ridato il suo minuto.
  - Né il `408`, né il `413`, né il `429` della sala contano per il web.
    Così una richiesta tenuta aperta senza mandare niente non occupa un
    posto di tutti.
- I tratti hanno tetti loro, più larghi, e non spendono quelli dei lavori
  (né il contrario): chi disegna una parola a mano manda dieci o quindici
  tratti, e non deve consumare i percorsi degli altri. La sonda
  `GET /stroke-matches` non è un tratto.
- Le rotte che rispondono **senza account** sono nominate una per una in
  `services/api/tests/test_web_limits.py` (`OPEN_WITHOUT_AN_ACCOUNT`): una
  rotta nuova senza account fa fallire quella prova finché non si decide
  se una pagina può chiamarla, e con quale limite.
- Le tabelle non crescono oltre 20.000 client: un'ondata di indirizzi
  diversi le riempie e viene rifiutata, senza rallentare i telefoni.

Il lato dell'app (da TASK-594 parte A2a, non ancora montato): `webFetch.ts`
manda le richieste all'API con `credentials: "include"` e mai con
`Authorization`; `owedSignOut.ts` ripete `DELETE /session` finché l'API non
ha risposto.

### Sign in with Apple and Google (TASK-322, ADR-0282)

«Continue with Apple» (solo iPhone) e «Continue with Google» in «Sign up» e
in «Log in»: lo stesso tasto iscrive o fa entrare. Codice in
`sign_in_providers.py`, tabella `user_identities` in `DATABASE.md`. Tipi e
esempi in `shared-types` (`SignInProviders`, `ProviderSignInRequest`,
`NewAccountError`; `fixtures/sign-in-providers.json`,
`fixtures/provider-sign-in-request.json`, `fixtures/new-account-error.json`).

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /session/providers` | quali provider sono accesi su questo server | `200` `{ "providers": ["apple", "google"] }` |
| `POST /session/{provider}` | entrare o iscriversi con `apple` o `google`: `id_token`; per Apple anche `authorization_code` e `nonce`; la seconda volta `username`, `at_least_16`, facoltativi `away_email` e `language` | `200` `Session` (account già suo), `201` `Session` (account nuovo), `404 new_account` |

- **`GET /session/providers`**: un provider è acceso quando l'API ha le sue
  chiavi in `.env` (`SHAPEROUTE_APPLE_TEAM_ID`, `SHAPEROUTE_APPLE_KEY_ID`,
  `SHAPEROUTE_APPLE_KEY_P8` per Apple; `SHAPEROUTE_GOOGLE_CLIENT_IDS` per
  Google); vuoto senza database. L'app mostra solo quei tasti. Un provider
  spento risponde `503 provider_unavailable`.
- **Il token si legge sul server**, con le chiavi pubbliche del provider
  (`appleid.apple.com/auth/keys`, `www.googleapis.com/oauth2/v3/certs`)
  tenute in memoria quanto dice il loro `Cache-Control` (da 1 minuto a un
  giorno; una chiave nuova si richiede al massimo una volta al minuto).
  Valgono: firma `RS256`, `iss` del provider, `aud` dell'app (Apple: il
  bundle `com.lppl1316.sgrava`; Google: uno dei client ID), scadenza e
  `iat` con un minuto di tolleranza, `email` con `email_verified` vero, e
  per Apple il `nonce`: l'app ne fa uno, lo manda qui com'è e ad Apple il
  suo SHA-256 in esadecimale. Altrimenti `401 wrong_credentials`, e non si
  scrive niente. Chiavi del provider irraggiungibili e nessuna in memoria:
  `503 provider_unavailable`.
- **Chi è già noto** (stesso provider, stesso `sub`) entra nel suo account,
  `200`, anche se l'email del provider è cambiata (per esempio «Hide My
  Email» acceso dopo): conta l'identità, e l'account tiene la sua email.
- **Un'email già iscritta** (scelta 4 dell'utente): l'identità si lega a
  quell'account, `200`, e da allora lo aprono tutti e due i modi. Se
  l'account non aveva confermato l'email (TASK-300), la password di prima
  diventa una a caso e le sue sessioni finiscono; l'email diventa
  confermata. Con l'email confermata, password e sessioni restano.
- **Né l'una né l'altra**: senza `username` la risposta è
  `404 new_account`, con l'email da mostrare:
  `{ "error": { "code": "new_account", "message": "…", "email": "…",
  "suggested_distance_m": null, "reason": null } }`; non si scrive niente.
  L'app chiede il nome e rimanda la stessa richiesta con `username`,
  `at_least_16`, `away_email` e `language`, come in `POST /accounts`
  (stesse regole e stessi errori: `422`, `409 username_taken`): `201`
  `Session`. L'account nuovo ha l'email del provider già confermata, quindi
  nessuna email di conferma, e una password a caso che nessuno conosce:
  «Forgot password» resta un modo di averne una. Il nome e la foto di
  Google non si tengono.
- I token durano poco (Apple 10 minuti, Google un'ora): scaduto fra il
  `404` e il nome, è `401`, e l'app ne chiede un altro.
- **Apple**: alla prima entrata `authorization_code` diventa un refresh
  token (`appleid.apple.com/auth/token`, con un client secret `ES256`
  firmato con il `.p8`), tenuto solo per la revoca. Se Apple non lo dà,
  l'entrata va avanti lo stesso e ci riprova la volta dopo.
- **`DELETE /me`** di un account con Apple revoca l'accesso
  (`appleid.apple.com/auth/revoke`), come chiede Apple (App Review
  5.1.1(v)); una revoca che non riesce finisce nel log e non ferma la
  cancellazione. Per Google non si tiene nessun token: niente da revocare.
- Nei log non finiscono token, codici, nonce né il `.p8`. Il limite dei
  POST di `SHAPEROUTE_RATE_LIMIT` vale anche qui.

### Favorites (TASK-171, ADR-0139)

I percorsi che un account tiene. Tutti gli endpoint vogliono il token
(`Authorization: Bearer <token>`): senza, `401 not_signed_in`; senza
database, `503 accounts_unavailable`. Esempi in `shared-types`
(`fixtures/favorites.json`, `favorite.json`, `favorite-request.json`); i
tipi dell'app in `apps/mobile/src/api/favorites.ts`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/favorites` | l'elenco, dal più recente | `200` `{ "favorites": [...] }` |
| `GET /me/favorites/{key}` | un preferito intero, con la linea | `200`, o `404 http_error` |
| `PUT /me/favorites/{key}` | tenere un percorso | `201` la prima volta, poi `200` |
| `DELETE /me/favorites/{key}` | toglierlo | `204`, anche se non c'era |

- **`key`** la fa l'app dalla linea del percorso (`favoriteKey`: 16 cifre
  esadecimali; l'API accetta da 8 a 40 fra minuscole e cifre): lo stesso
  percorso ha la stessa chiave su ogni telefono, e tenerlo due volte lo
  tiene una volta, com'era la prima (il secondo `PUT` non cambia niente).
- **Il corpo del `PUT`**: `city` (una città del catalogo, il luogo cercato,
  o vuota; al più 80 caratteri), `shape`, `word`, `style` (`round` o
  `block`), `title` (il tema di un percorso a tema, «Image» per una foto; al
  più 60), `distance_m` (chiesta), `route_m` (sulle strade), `similarity`
  (0–1), `points` come `[lat, lon]`, da 2 a 20 000. Campi in più, punti
  fuori dalla Terra o misure fuori scala: `422 invalid_request`.
- **Un preferito dell'elenco** ha `id` (la chiave), gli stessi campi senza
  `points`, `start`, `preview` (al più 64 punti, come i percorsi
  consigliati) e `created_at`. Quello intero ha `points`, cifra per cifra
  come sono stati mandati.
- **Al massimo 200 per account**: oltre, `422 invalid_request` con un
  messaggio che l'app mostra così com'è.
- Ognuno vede solo i suoi: la chiave di un altro dà `404`. `DELETE /me`
  cancella anche i preferiti.
- **Una parola con la penna alzata** (TASK-199, ADR-0158), o una forma a
  pezzi (TASK-223; al più 9 tratti da TASK-226, per l'acqua): il corpo del `PUT` può avere `walks`, quelli del `RouteResult` (coppie `[da, a]` di
  indici in `points`, «La penna alzata»), facoltativo. Si controllano come
  in `POST /track-scores`: fuori dai punti, all'indietro o sovrapposti,
  `422 invalid_request`. Il preferito intero ha **sempre** `walks`, vuoto
  per ogni altro percorso e per quelli tenuti prima; l'elenco non cambia.
  Esempi: `favorite-request-walks.json`, `favorite-walks.json`. Un'API
  precedente rifiuta il campo: l'app lo manda solo per una parola con la
  penna alzata, e se il `PUT` torna `422 invalid_request` lo rimanda una
  volta senza `walks`.
- **L'attività** (TASK-200, ADR-0160): il corpo del `PUT` può avere
  `activity`, quella di `RouteRequest` (`running`, `cycling`, «In bici», o
  `paddling`, «Sull'acqua», dalla migrazione `0010`), facoltativa: senza,
  `running`. Un'attività che l'API non offre è `422 invalid_request`, con
  le parole di `POST /routes` (`unsupported activity 'swimming'; choose
  one of: running, cycling, paddling`). L'elenco e il preferito
  intero hanno **sempre** `activity`: `running` per quelli tenuti prima. La
  chiave resta quella della linea: la stessa linea tenuta come corsa e poi
  in bici è un preferito solo, com'era la prima volta. Esempi:
  `favorite-request-cycling.json`, `favorites-cycling.json`,
  `favorite-cycling.json`. Un'API precedente rifiuta il campo: l'app lo
  manda solo quando non è `running` (la richiesta di una corsa resta byte
  per byte quella di prima), e se il `PUT` torna `422 invalid_request` lo
  rimanda una volta come un'app precedente a TASK-199, senza `activity` né
  `walks`: il preferito si tiene come una corsa.
- **La bici a mano** (TASK-206, ADR-0167, migrazione `0012`): il corpo del
  `PUT` può avere `on_foot`, quello del `RouteResult` (coppie `[da, a]` di
  indici in `points`, «In bici»), facoltativo, al più 1000 coppie; si
  controlla come `walks`. Il preferito intero ha **sempre** `on_foot`,
  vuoto per ogni altro percorso e per quelli tenuti prima; l'elenco non
  cambia. Esempi: `favorite-request-on-foot.json`, `favorite-on-foot.json`.
  Un'API precedente rifiuta il campo: l'app lo manda solo quando non è
  vuoto, e se il `PUT` torna `422 invalid_request` lo rimanda senza (parte
  C).
- **L'inclinazione della forma** (TASK-232, parte C, ADR-0195, migrazione
  `0018`): il corpo del `PUT` può avere `rotation_deg`, quello del
  `RouteResult` (gradi, antiorario, fra −180 e 180), facoltativo; l'app lo
  manda solo quando la forma è girata. Il preferito dell'elenco e quello
  intero hanno **sempre** `rotation_deg`: `null` per un percorso dritto e
  per quelli tenuti prima; la scheda e la mappa li girano dall'altra parte.
  Esempi: `favorite-request-turned.json`, `favorite-turned.json`. Un'API
  precedente rifiuta il campo: se il `PUT` torna `422 invalid_request`
  l'app lo rimanda senza, prima di provare come un'app precedente.

### My activities (TASK-172, ADR-0140)

Le corse che un account ha registrato, con un percorso o senza. Tutti gli
endpoint vogliono il token: senza, `401 not_signed_in`; senza database,
`503 accounts_unavailable`. Esempi in `shared-types`
(`fixtures/activities.json`, `activity.json`, `activity-request.json`); i
tipi dell'app in `apps/mobile/src/api/activities.ts`; il codice in
`activities.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/activities` | una pagina dell'elenco, dalla corsa più recente | `200` `{ "activities": [...], "next": …, "total": … }` |
| `GET /me/activities/{key}` | una corsa intera, con le due linee | `200`, o `404 http_error` |
| `PUT /me/activities/{key}` | salvare una corsa | `201` la prima volta, poi `200` |
| `PUT /me/activities/{key}/post` | il post della corsa, come condiviso (TASK-258) | `200` con `shared_at`, o `404 http_error` |
| `DELETE /me/activities/{key}` | cancellarla | `204`, anche se non c'era |

- **`climb_m`** (TASK-461 D1, ADR-0371), in ogni corsa dell'elenco e nella
  risposta del `PUT`: i metri di salita contati dall'API (TASK-324), `null`
  per una corsa senza quote e per quelle salvate prima. L'app lo legge per
  «Quanta salita fai oggi?» dei piani verso una gita; un'app di prima lo
  ignora. La corsa intera (`GET /me/activities/{key}`) non lo cambia.

- **`key`** la fa l'app dall'inizio della traccia (`activityKey`: 16 cifre
  esadecimali dall'orario e dal punto della prima posizione; l'API accetta
  da 8 a 40 fra minuscole e cifre): la stessa corsa mandata due volte è
  salvata una volta, com'era la prima (il secondo `PUT` risponde `200` e
  non cambia niente, nemmeno se il corpo è diverso). Il primo `PUT` di una
  corsa che ha un punteggio registra l'evento `run_scored` degli
  `insights`, con la sola `quality` (TASK-247, `INSIGHTS.md`).
- **Il corpo del `PUT`** è la corsa come il telefono l'ha registrata:
  `track`, le posizioni in ordine come per `POST /track-scores` (`point`,
  `time_ms` sull'orologio del telefono, `accuracy_m`), da 2 a 20 000;
  `pauses`, i tratti che non sono della corsa (`from_ms`, `to_ms`, `auto`:
  vero se l'app si è fermata da sola perché il corridore era fermo, falso
  se l'ha chiesto lui), al più 1 000, anche nessuna; `points` e
  `similarity`, il percorso seguito e la sua somiglianza (`RouteResult`),
  tutti e due o tutti e due `null` per una corsa senza percorso; `shape`,
  `word`, `style`, `title`: cosa disegna il percorso, come nei preferiti;
  `activity` (TASK-208), `running`, `cycling` o `paddling`, cosa era la
  corsa, per difetto `running` (un'app di prima non lo manda: ogni sua
  corsa era a piedi). Esempio: `activity-request-cycling.json`. Come il
  resto, conta solo al primo `PUT`; dopo si cambia dal disegno
  («Drawings», sotto), e lì si legge (`MyDrawing.activity`): l'elenco e la
  corsa intera di questa sezione non lo hanno.
- **L'altezza** (TASK-324, ADR-0284): ogni posizione può avere
  `altitude_m` (metri sul mare, fra −1000 e 10 000, altrimenti `422`;
  `POST /track-scores` non la prende). Assente da un'app di prima: la
  corsa non ha dislivello. Rifiutata, l'app rimanda la corsa senza.
- **Km, tempo, dislivello e punteggio li conta l'API**, e l'app non li
  può mandare (`distance_m`, `duration_s`, `score` nel corpo sono `422`):
  - la traccia tenuta è quella **pulita dal motore** (`clean_track`,
    ADR-0090): senza le posizioni troppo incerte, ripetute o che nessun
    corridore raggiunge. Con meno di 2 posizioni buone la corsa non si
    salva: `422 invalid_request`, «This run cannot be saved: …»;
  - `distance_m` è la lunghezza di quella traccia, in metri interi, senza
    il passo a cavallo di una pausa chiesta dal corridore (dove sia stato
    nella pausa non è corsa); una pausa `auto` non toglie metri;
  - `duration_s` è il tempo dalla prima all'ultima posizione tenuta, meno
    le pause (una volta sola dove due si sovrappongono), in secondi interi;
  - `score` e `fidelity` sono quelli di `track_score.py` contro `points`,
    come `POST /track-scores`; `null` senza percorso, e `null` anche quando
    la corsa è troppo corta per essere giudicata (si salva lo stesso);
  - `started_at` è l'orario della prima posizione tenuta. Un orario prima
    del 2020 o oltre domani non è un orologio: `422 invalid_request`;
  - il dislivello (`runs.climb_m`, per i totali del profilo; l'elenco non
    lo manda) è la somma delle salite di almeno 3 m dall'ultima altezza
    contata, sulle posizioni tenute, niente a cavallo di una pausa chiesta
    dal corridore (`run_climb.py`, la regola di `runMetrics.climbM`);
    `null` senza altezze.
- **`place`** è il nome del paese da cui la corsa parte («Trento»), o
  `null`. L'API lo chiede al geocoding inverso di Geoapify, con la chiave
  della ricerca dei luoghi (`GEOAPIFY_API_KEY`), per la partenza
  **arrotondata a due decimali** (circa un chilometre): il servizio non
  riceve mai il punto vero. Senza chiave, se il servizio non risponde o se
  lì non c'è un paese, `null`, e la corsa si salva lo stesso. Le risposte
  restano in memoria: due corse dallo stesso chilometro chiedono una volta.
- **Il post della corsa** (TASK-258, ADR-0222): `PUT
  /me/activities/{key}/post` riceve il post come l'app l'ha condiviso,
  `shared-types/fixtures/run-post-request.json`: `title` (quello scritto
  sul disegno, o `null`, al più 120 caratteri), `results` (fra
  `distance`, `time`, `pace`, ognuno al più una volta, nell'ordine del
  post) ed `emoji` (al più 5, ognuno con `emoji` e il centro `x`, `y` come
  frazioni della larghezza e dell'altezza dell'immagine, fra 0 e 1). Un
  campo in più, un'immagine per esempio, è `422 invalid_request`. Risponde
  il post con `shared_at` (`run-post.json`); scritto intero a ogni
  condivisione, l'ultimo vince. `404` per una corsa che l'account non ha.
  **Mai l'immagine**: si rifà dal post e dalla corsa. La corsa intera ha
  `post` (`null` per una corsa mai condivisa, e per ogni corsa salvata
  prima); l'elenco no.
- **I numeri del volo nel post** (TASK-479 parte F4, aggiunta F di
  ADR-0388): il post di un volo di parapendio può avere in più
  `flight_numbers` (`run-post-request-flight.json`), calcolati sul telefono
  del pilota dalla copia del volo che resta lì: `xc` (`points` fino a
  10 000, `kind` fra `free`, `flat`, `fai`, `closed`; `free` mai chiuso; o
  `null`), `max_alt_m`, `best_climb_mps` (fino a 20) e `vario`, al più 120
  valori in m/s fra −20 e 20, a passi uguali di distanza dal primo
  all'ultimo punto della linea. Le quattro chiavi ci sono sempre, anche
  `null`; un valore fuori misura o una chiave in più è `422
  invalid_request`. Il server arrotonda (punti a 0,01, quota al metro,
  salita e vario a 0,1) e li tiene **solo per un volo** (`activity =
  paragliding`): su un altro sport il campo si scarta, non si rifiuta.
  Senza il campo la chiave non si scrive né torna, e il post è quello di
  prima (`run-post.json`; con: `run-post-flight.json`). Il Feed, i
  disegni di un profilo e `/drawings/{id}` rispondono `flight_numbers`
  (`null` se manca, `drawing-flight.json`): l'app di chi guarda colora la
  linea col vario (l'i-esimo valore alla frazione i/(n−1) della
  lunghezza), segna un punto per ogni termica e mette i tre numeri in
  riquadri sotto la card, il punteggio XC sempre con «Calcolato sul
  telefono · non è un punteggio ufficiale». Un'app di prima non li legge.
- **Una corsa dell'elenco** ha `id` (la chiave), `started_at`, `place`,
  `shape`, `word`, `style`, `title`, `distance_m`, `duration_s`, `score`,
  `fidelity`, `activity` (`running`, `cycling` o `paddling`, com'è stata
  salvata; dal TASK-251: sull'acqua l'app scrive il passo ogni 500 m) e
  due anteprime leggere, al più 64 punti l'una:
  `route_preview` (`null` senza percorso) e `track_preview`. Quella intera
  ha al loro posto `points` (o `null`), `track` (la traccia pulita, come
  `[lat, lon]`) e `similarity`, e in più `walks` (sotto) e `pauses`.
- **Le pause della corsa intera** (TASK-200, ADR-0160): `pauses` c'è
  **sempre**, `[]` per una corsa senza. Ognuna è `{"from_s", "to_s",
  "auto"}`, più `"pen": true` solo per una pausa della penna, come le
  tiene la riga (`DATABASE.md`): in secondi dal primo punto di `track`,
  lo stesso orologio della traccia, e solo quello che di ogni pausa sta
  dentro la corsa; nell'ordine in cui l'app le ha mandate, due che si
  sovrappongono restano due. Una pausa tutta fuori dalla corsa non c'è.
  L'elenco non le ha. Esempio: `activity-pauses.json`, la corsa di
  `activity-walks.json` con la sua pausa della penna. Un'API precedente non
  le manda: l'app legge il dettaglio anche senza, e oggi non le mostra.
- **L'inclinazione del percorso** (TASK-232, parte C, ADR-0195, migrazione
  `0018`): il corpo del `PUT` può avere `rotation_deg`, quello del
  `RouteResult` del percorso seguito (gradi, antiorario, fra −180 e 180),
  facoltativo e solo con `points` (senza percorso: `422`); l'app lo manda
  solo quando la forma è girata. La corsa dell'elenco e quella intera hanno
  **sempre** `rotation_deg`: `null` senza percorso, per un percorso dritto
  e per le corse salvate prima; «My activities» e il post le disegnano
  girate dall'altra parte, così la forma si legge dritta. Esempi:
  `activity-request-turned.json`, `activity-turned.json`. Un'API precedente
  rifiuta il campo: se il `PUT` torna `422 invalid_request` l'app lo rimanda
  senza, prima di provare come un'app precedente a TASK-199.
- **Le pagine**: `GET /me/activities?limit=20&cursor=…`, `limit` da 1 a
  50. `next` è il `cursor` della pagina dopo, `null` all'ultima; `total` è
  il numero di tutte le corse dell'account, su ogni pagina. L'ordine è
  l'inizio della corsa, dalla più recente, non il momento in cui è stata
  mandata: una corsa rimasta sul telefono senza rete va al suo posto. Il
  cursore è un punto in quell'ordine, non una riga: due pagine di seguito
  non ripetono e non saltano corse nemmeno se nel frattempo una è stata
  cancellata o salvata. Un cursore o un `limit` che non lo sono: `422`.
- **Al massimo 2 000 per account**: oltre, `422 invalid_request` con un
  messaggio che dice di cancellarne una.
- Ognuno vede, apre e cancella solo le sue: la chiave di un altro dà `404`.
  `DELETE /me` cancella anche le corse. Una corsa è privata finché il suo
  iscritto non la pubblica come disegno («Drawings», sotto; TASK-117).
- **Una corsa su una parola con la penna alzata** (TASK-199, ADR-0158), o
  su una forma a pezzi (TASK-223):
  - il corpo del `PUT` può avere `walks`, quelli del percorso seguito
    (`RouteResult.walks`), facoltativo e solo con `points`: `walks` senza
    `points`, o che non stanno nei `points` (fuori, all'indietro,
    sovrapposti, controllati come in `POST /track-scores`), sono `422
    invalid_request`;
  - con i `walks` **il punteggio è delle sole lettere**: `score` e
    `fidelity` sono quelli di `POST /track-scores` con gli stessi `points`,
    `similarity`, `track` e `walks`, cioè quelli visti a fine corsa. Senza,
    come prima;
  - una pausa può avere **`pen`**, vero se l'app l'ha messa da sola fra due
    lettere, falso se manca. Per km e tempo conta come una pausa chiesta dal
    corridore (`auto` falso): il tratto a piedi non è corsa. Si tiene nella
    riga (`DATABASE.md`), e da TASK-200 torna nelle `pauses` del dettaglio;
  - la corsa intera ha **sempre** `walks`, vuoto per ogni altra corsa e per
    quelle salvate prima; l'elenco non cambia.

  Esempi: `activity-request-walks.json` (la corsa su «II», con la pausa
  della penna fra le due lettere) e `activity-walks.json`. Un'API
  precedente rifiuta `walks` e `pen`: l'app li manda solo per una parola
  con la penna alzata, e se il `PUT` torna `422 invalid_request` lo
  rimanda una volta senza, come prima di TASK-199 (la corsa si salva con
  il punteggio su tutto il percorso, invece di perdersi).
- **Una corsa da un file** (TASK-312, parte A, ADR-0272, migrazione
  `0034`; le regole in `IMPORTAZIONI.md`): il corpo del `PUT` può avere
  `source`, da dove viene la corsa: `muw`, registrata dall'app (per
  difetto: un'app di prima non lo manda), o `file`, un'attività di
  un'altra app che il telefono ha letto da un file GPX, TCX o FIT. Come il
  resto del corpo, conta solo al primo `PUT`. Una corsa `file` non ha un
  percorso di MuW: con `points` è `422 invalid_request`. I suoi orari sono
  quelli del file (`started_at` dal 2020, come per ogni corsa), e un buco
  del file arriva come pausa `auto`: il suo tempo non conta, i metri sì.
  `clean_track` la pulisce come ogni corsa. La corsa dell'elenco e quella
  intera hanno **sempre** `source`; gli esempi scritti prima non lo hanno
  (sono corse `muw`). Una corsa `file` **non conta per il gioco** né per le
  sfide delle squadre (`GIOCO.md`: `GET /game/runs/{key}` risponde `404`),
  **né per il concorso** (`CONCORSI.md`), e **non va su Strava** (`409
  imported_run`, «Send to Strava», sotto). Esempi:
  `activity-request-imported.json`, `activities-imported.json`,
  `activity-imported.json`. Un'API di prima rifiuta il campo: `422
  invalid_request`.

### Il calendario delle attività (TASK-462 parte A, ADR-0372)

Il calendario di tutte le attività del proprietario, di ogni sport, per la
striscia della settimana nel profilo e per il calendario del profilo e di «My
activities». Vuole il token (`401 not_signed_in`; senza database `503
accounts_unavailable`). Esempio `fixtures/activity-calendar.json`; tipi in
`shared-types` `src/activityCalendar.ts`; codice `activity_calendar.py`.
Solo lettura da `runs` e `run_stats`, nessuna migrazione.

- **`GET /me/activity-calendar?tz=&month=&sport=`**: `tz` è il fuso del
  telefono (nome IANA, `422` se no), `month` un mese `YYYY-MM` su quel fuso
  (questo se manca), `sport` un'attività di una corsa (`running`, `gym`,
  `swimming`…; tutte se manca, `422` se non è una di loro).
- Risponde `month`, `tz`, `sport` (`null` per tutti), `count`,
  `distance_m`, `duration_s` del mese e `days`: solo i giorni con
  un'attività, ognuna con `id` (la chiave di «My activities»), `activity`,
  `started_at`, `distance_m` (0 per la palestra), `duration_s`, `kcal`
  (quelle che il telefono ha mandato con `PUT /me/activities/{key}/stats`,
  `null` se nessuna), `tracked` (`false` senza traccia: la palestra e la
  piscina, che non aprono una mappa), `shape`, `word`, `title`, `place`; la
  prima prima.
- `trend`: i 12 mesi fino a `month`, il più vecchio prima, ognuno anche
  vuoto, con `count`, `distance_m`, `duration_s`; dello `sport` chiesto.
  Sono le barre dello «storico tempi».
- `sports`: gli sport di cui il proprietario ha attività, di ogni mese e
  qualunque sia `sport`, il più frequente prima: i filtri del calendario.
- Come «My activities», solo ciò che l'app legge (`X-MuW-Reads`, `reads.py`):
  un'app di prima vede solo corsa, bici e pagaia; la palestra vuole
  `gym` e `trackless`, la piscina anche `pool`.

### Profile picture (TASK-178, ADR-0146)

La foto del profilo di un account. Tutti gli endpoint vogliono il token:
senza, `401 not_signed_in`; senza database, `503 accounts_unavailable`.
Esempio in `shared-types` (`fixtures/profile-photo.json`); il tipo dell'app
in `apps/mobile/src/api/profilePhoto.ts`; il codice in `profile_photos.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/photo` | la foto | `200` `{ "image": "…", "updated_at": "…" }`, o `404 http_error` senza foto |
| `PUT /me/photo` | mettere la foto, al posto di quella di prima | `200`, la foto come l'API l'ha tenuta |
| `DELETE /me/photo` | toglierla | `204`, anche se non c'era |

- **Il corpo del `PUT`** è `{ "image": "…" }`: un file JPEG o PNG in
  base64, al più 10 MB prima della codifica, come per `POST
  /image-outlines`. Campi in più, base64 rotto, un file che non è
  un'immagine, un altro formato (GIF, HEIC…) o più di 50 megapixel:
  `422 invalid_request`, con il motivo nel messaggio; la foto di prima
  resta.
- **Cosa si tiene** (ADR-0115): l'API raddrizza la foto con il suo EXIF,
  ne prende il quadrato in mezzo, lo riduce a **256 × 256 px** e lo salva
  come JPEG nuovo (qualità 85, pochi KB). Il file del telefono non si
  tiene, quindi nemmeno il suo EXIF (dove e quando è stata scattata). Una
  foto trasparente ha il fondo bianco.
- **`image`** nelle risposte è quel JPEG in base64: l'app lo mostra così
  com'è (`data:image/jpeg;base64,…`), senza un'altra richiesta.
- Al più **10 `PUT` al minuto per account** (`429 too_many_requests` con
  `Retry-After`): ridurre una foto costa un momento di CPU. Il limite dei
  POST di `SHAPEROUTE_RATE_LIMIT` non conta i `PUT`. Leggere non ha limiti.
- Ognuno legge, cambia e toglie solo la sua; gli altri iscritti la vedono
  nel profilo (`GET /users/{public_id}`, «Profile», sotto; TASK-116).
  `DELETE /me` cancella anche la foto.

### Profile (TASK-116, ADR-0128)

Nome utente e bio di un account, e il suo profilo come lo vedono gli altri
iscritti. Tutti e due gli endpoint vogliono il token: senza, `401
not_signed_in`; senza database, `503 accounts_unavailable`. Tipi in
`shared-types` (`User`, `EditProfileRequest`, `PublicProfile`,
`BIO_MAX_LENGTH`), esempi in `fixtures/edit-profile-request.json` e
`fixtures/public-profile.json`; il codice in `profiles.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PATCH /me` | cambiare nome utente e bio | `200` `User`, com'è adesso |
| `GET /users/{public_id}` | il profilo di un iscritto | `200` `PublicProfile`, o `404 http_error` |
| `GET /users/{public_id}/photos` | le foto dei suoi disegni (TASK-324) | `200` `UserPhotosPage`, o `404 http_error` |

- **`User`** (anche in `Session` e `GET /me`) ha in più `bio` (`""` senza)
  e `public_id`, un UUID casuale dato a ogni account dalla migrazione
  `0007`: è il `{public_id}` del profilo. L'`id` numerico resta dell'API:
  in sequenza, direbbe quanti account ci sono e farebbe aprire tutti i
  profili uno dopo l'altro. Un `public_id` non cambia con il nome.
- **Il corpo del `PATCH`** ha solo quello che cambia: `username`, `bio`, o
  tutti e due; un campo assente o `null` resta com'è, `{}` non cambia
  niente. Il nome segue la regola dell'iscrizione (da 3 a 20 fra lettere,
  cifre, `_` e `.`), unico senza badare alle maiuscole: il proprio con altre
  maiuscole si può. La bio perde gli spazi in testa e in coda, gli a capo
  diventano `\n`; `""` la toglie.
- **Errori del `PATCH`**, con un messaggio in parole che l'app mostra così
  com'è: nome fuori regola, `422 invalid_request` «A username is 3 to 20
  letters, digits, _ or . (no spaces).»; bio oltre 160 caratteri (contati
  come caratteri: un'emoji è uno), «A bio is at most 160 characters.»; bio
  con caratteri di controllo (tranne l'a capo), «A bio is words and new
  lines: it cannot hold control characters.»; nome di un altro account,
  `409 username_taken`. Campi in più (`email`, `role`, `public_id`…) o di
  un altro tipo: `422 invalid_request`. Con un errore non cambia niente.
- **`PublicProfile`** è `public_id`, `username`, `bio`, `photo` (il JPEG
  della foto in base64, come `GET /me/photo`, o `null`) e `drawings`, il
  numero dei disegni **pubblicati** (le corse private non contano,
  ADR-0114 punto 4; i disegni sono in «Drawings», sotto); da TASK-208
  quelli che chi guarda può vedere, così il numero è quello della griglia
  (un disegno «followers» conta per chi segue e per il proprietario). Da TASK-211
  anche `followers` e `following`, contate solo le richieste accettate, e
  `follow`, dove sta chi guarda verso quel profilo: `none`, `requested` o
  `following` (il proprio profilo: `none`; «Follow», sotto). **Mai
  l'email**, né `role`, `id` o la data d'iscrizione (un test lo prova).
- **I totali** (TASK-324, ADR-0284): `distance_m`, i metri di **tutte** le
  corse dell'account, private comprese (scelta dell'utente); `climb_m`, i
  metri saliti delle corse che lo sanno (salvate da un'app con le altezze,
  «My activities»); `reactions`, le reazioni lasciate dagli altri sui
  disegni che chi guarda vede: mai quelle del proprietario, mai di chi un
  blocco tiene lontano da chi guarda. Solo le somme, mai una corsa.
  `profile_totals.py`; un'API precedente non li ha.
- **I badge** (TASK-341, ADR-0294): `badges`, le chiavi dei badge presi
  in ordine fisso: `first_drawing` (almeno un disegno), `ten_drawings`
  (almeno dieci), `long_drawing` (un disegno di almeno 30 000 m). Contano
  i disegni che chi guarda vede (la regola di `drawings`), mai quelli
  nascosti dalla moderazione, solo di corse registrate dall'app
  (`source = 'muw'`). «Winner» resta `contest_wins`. `badges.py`; un'API
  precedente non li ha.
- **I record personali** (TASK-368, ADR-0312): `personal_bests`, il tempo
  più veloce su ogni distanza, preso dal tratto migliore dentro **tutte** le
  corse dell'account, private, di gruppo e importate comprese (scelta
  dell'utente). A piedi `5k`, `10k`, `15k`, `half` (21 097,5 m), `30k`,
  `marathon` (42 195 m), `60k`; in bici `10k`, `20k`, `40k`, `50k`, `100k`,
  `160k`; la canoa e il nuoto no. In ordine: a piedi, poi in bici, per
  distanza; solo le distanze che hanno un record, `[]` senza. Ogni
  `PersonalBest` ha `sport`, `distance`, `distance_m`, `seconds` (in
  movimento, le pause tolte), `started_at` (l'inizio della corsa: il suo
  giorno), `drawing` (l'id del disegno di quella corsa solo se chi guarda
  può vederlo, con la regola della griglia; altrimenti `null`: la corsa
  resta chiusa) e `key` (la chiave della corsa, solo al proprietario, per
  «My activities»). Conta lo sport che la corsa ha adesso; fra due tempi
  uguali, il primo fatto. Come si misura: il tratto parte da un punto della
  traccia e finisce al metro esatto della distanza; i metri sono quelli di
  `distance_m`, nessuno dentro una pausa del corridore; un tratto con un
  salto del GPS (più di 25 km/h a piedi, più di 90 km/h in bici fra due
  punti) non conta; un tempo sotto il record del mondo della distanza si
  scarta (in bici il limite è 90 km/h di media). I record di ogni corsa si
  contano al salvataggio (`run_bests`, migrazione `0042`), mai a ogni
  richiesta; cancellata una corsa, i suoi record vanno con lei e resta il
  migliore dopo. Esempi `fixtures/personal-bests.json`;
  `personal_bests.py`, `profile_bests.py`; un'API precedente non li ha. Le
  corse salvate prima: `python -m shaperoute_api.personal_bests_backfill`,
  una volta, sul server, col sì dell'utente.
- **Il VO₂ max** (TASK-397, ADR-0332): `vo2max`, `null` finché il titolare
  non dice sì (`PUT /me/vo2max`, sotto) e quando non c'è niente da
  mostrare; altrimenti un `Vo2Max`: `value` (ml/kg/min, intero), `source`
  (`apple_health`, `health_connect` o `estimate`), `measured_on` (il
  giorno: della misura, o della corsa da cui viene la stima) e
  `from_distance` (il record della stima, da `5k` a `marathon`; `null` per
  Salute). Prima il valore di Salute se misurato negli ultimi 365 giorni,
  poi la stima, poi niente. La stima è il VDOT di Daniels e Gilbert, il più
  alto fra i record di corsa (`personal_bests`, a piedi, il `60k` escluso)
  delle corse cominciate negli ultimi 365 giorni, arrotondato, tenuto fra
  20 e 90; si calcola a ogni lettura. `vo2max.py`, `vo2max_estimate.py`;
  un'API precedente non ha il campo.
- **I livelli della palestra** (TASK-385 E, ADR-0327): `gym_levels`, per
  ogni esercizio del catalogo la serie migliore sotto il tetto della sua
  scala, presa da **tutti** gli allenamenti dell'account, privati compresi
  (scelta dell'utente del 2026-11-06, come i record personali). Ogni
  `GymLevel` ha `exercise`, `level` (1–7, la figura: 🐭 → 🦍), `value` e
  `measure` (`load_kg`, `reps`, `duration_s` o `distance_m`): mai
  l'allenamento. Solo gli esercizi dal livello 1, prima il livello più
  alto, poi nell'ordine del catalogo; `[]` senza. Si contano a ogni
  lettura da `gym_sets`; un esercizio scritto da chi si allena non ha
  scala. Esempio `fixtures/gym-levels.json`; `gym_levels.py`; un'API
  precedente non ha il campo.
- **I premi del gioco** (TASK-423 E, ADR-0351): `game_prizes`, solo quello
  che il proprietario ha scelto di mostrare con `PUT /game/prizes/shown`
  e ha ancora: `{frame, title, badges}` (una cornice, un titolo, fino a 3
  badge); `null` quando non ha scelto niente, il default. `game_prizes_api.py`;
  un'API precedente non ha il campo.
- **«Winner» anche dalla palestra** (TASK-385 F): nel profilo pubblico
  `contest_wins` somma ai concorsi vinti le classifiche mensili della
  palestra vinte: primo di un esercizio in un mese finito, con almeno 3
  persone (scelta dell'utente del 2026-11-06). `GET /me` resta coi soli
  concorsi: l'app legge «Winner» dal proprio profilo.
- **`GET /users/{public_id}/photos`** (TASK-324): le foto dei disegni che
  chi guarda vede sul profilo, dalla corsa più recente e nello stesso
  disegno per posto; `limit` da 1 a 60 (30), `cursor` dalla pagina prima
  (`next`, `null` sull'ultima). Ogni `UserPhoto` è una `DrawingPhoto`
  (`n`, `url`, `width`, `height`, letta da `url` con il token come le
  altre) con `drawing_id`, `title` e `started_at` del suo disegno, che
  l'app apre. Esempio `fixtures/user-photos.json`; `404` come i disegni
  del profilo (che non c'è, non un UUID, bloccato); `cursor` fuori forma
  `422`. `user_photos.py`.
- Un `public_id` che non c'è, di un account cancellato, o che non è un
  UUID (un `id` numerico, un nome): `404 http_error` «No profile with this
  id.». Il proprio profilo si legge come gli altri.
- **Un'API precedente** non ha `PATCH /me` (`405 http_error`) né `GET
  /users/…` (`404 http_error`), e il suo `User` non ha `bio` né
  `public_id`: l'app nuova lo legge lo stesso e dice «Editing the profile
  is not available on this API yet.». L'app pubblicata ignora i campi in
  più.

### VO₂ max (TASK-397, ADR-0332)

Il sì del titolare e il valore di Apple Salute o Health Connect che il
telefono manda dopo il sì. Vogliono il token (`401 not_signed_in`); senza
database `503 accounts_unavailable`. Tipi in `shared-types`
(`Vo2MaxSettings`, `Vo2MaxSettingsRequest`, `Vo2MaxReadingRequest`,
`Vo2Max`), esempi in `fixtures/vo2max-settings.json` e
`fixtures/vo2max-reading-request.json`; il codice in `vo2max.py`,
la tabella `vo2max` (`DATABASE.md`, migrazione `0049`).

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/vo2max` | il sì e cosa vedono gli altri | `200` `Vo2MaxSettings` |
| `PUT /me/vo2max` | `{"show": true}` o `false` | `200` `Vo2MaxSettings` |
| `PUT /me/vo2max/reading` | l'ultimo valore di Salute | `200` `Vo2MaxSettings`, `409`, `422` |
| `DELETE /me/vo2max/reading` | togliere il valore di Salute | `204` |

- **`Vo2MaxSettings`** è `show` e `vo2max`: il `Vo2Max` che il profilo
  mostra col sì, con la stessa regola di «Profile», anche a sì spento (per
  far vedere al titolare cosa vedrebbero gli altri); `null` senza niente.
- **Spegnere** (`{"show": false}`) cancella nella stessa scrittura il valore
  di Salute; riacceso, il profilo mostra la stima finché il telefono non
  manda un valore nuovo.
- **Il valore di Salute**: `value` fra 10 e 90, `measured_on` come
  `YYYY-MM-DD` (mai l'ora), `source` `apple_health` o `health_connect`;
  campi in più o fuori forma `422 invalid_request`. Un giorno dopo domani
  (un giorno di margine per i fusi) `422` «A VO₂ max cannot be measured
  after today.». Senza il sì `409 http_error` «Turn on «Show VO₂ max on my
  profile» first.». Uno solo per account: il nuovo prende il posto del
  vecchio.
- Mai negli annunci, negli elenchi o nelle ricerche: solo nel profilo.

### Email and phone number (TASK-183, ADR-0150)

L'email e il numero di telefono di un account, cambiati dal proprietario.
Tutti e due vogliono il token: senza, `401 not_signed_in`; senza database,
`503 accounts_unavailable`. Tipi in `shared-types` (`ChangeEmailRequest`,
`ChangePhoneRequest`, `User.phone`), esempi in
`fixtures/change-email-request.json` e `fixtures/change-phone-request.json`;
il codice in `contact.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PUT /me/email` | cambiare email: `email`, `password` | `200` `User`, com'è adesso |
| `PUT /me/phone` | tenere un numero di telefono, o toglierlo: `phone` | `200` `User`, com'è adesso |

- **`User`** (anche in `Session` e `GET /me`) ha in più `phone`: il numero
  in E.164 (`"+393331234567"`) o `null`. Solo il proprietario lo legge:
  non è in `PublicProfile`, nella ricerca né negli elenchi (un test lo
  prova).
- **`PUT /me/email`**: il nuovo indirizzo (stessa regola dell'iscrizione,
  salvato in minuscolo) e la **password dell'account**. Su un server che
  manda le email (TASK-300, sotto) **aspetta il suo link** in
  `pending_email`: `email` resta quello di adesso, con cui si entra, finché
  il link non è aperto; al vecchio indirizzo arriva un avviso. Senza email
  vale subito, come con ADR-0150, e il nuovo indirizzo non è confermato. Il
  telefono resta dentro, le altre sessioni anche. La propria email di
  adesso è accettata e non cambia niente (toglie quella in attesa).
- **Errori di `PUT /me/email`**: password sbagliata, `403
  wrong_credentials` «Wrong password.» (non `401`: la sessione vale
  ancora); le password sbagliate contano con quelle di `POST /session`
  per l'email di adesso, e dopo 5 in 15 minuti è `429 too_many_requests`
  con `Retry-After`, qui e all'accesso; l'email di un altro account, `409
  email_taken` «Another account has this email.»; con le email accese,
  dopo 3 email chieste in un'ora dall'account, `429 too_many_requests`
  «Too many emails asked: wait a few minutes and try again.» con
  `Retry-After`; un indirizzo fuori regola, un campo mancante o in più,
  `422 invalid_request`. Con un errore non cambia niente. La password non torna mai in una risposta né nei log.
- **`PUT /me/phone`**: `phone` è il numero **con il prefisso del paese**,
  comunque sia spaziato (`"+39 333 123 4567"`, `"0039 333-123-4567"`,
  `"+39 (333) 123.4567"`): spazi, trattini, punti, barre e parentesi si
  tolgono, «00» davanti vale «+», e resta «+» con 8–15 cifre, la prima non
  zero. `null`, o un testo vuoto, toglie il numero. `phone` è
  obbligatorio: `{}` è `422`.
- **Errori di `PUT /me/phone`**: un numero fuori regola (senza prefisso,
  con lettere, troppo corto o lungo), `422 invalid_request` «Write the
  number with its country code, like +39 333 123 4567.», che l'app mostra
  così com'è; un testo oltre 40 caratteri, un tipo diverso o campi in più,
  `422 invalid_request`.
- Il numero **non è provato** (nessun SMS) e quindi **non è unico**: due
  account possono avere lo stesso, e l'API non dice se un numero è già di
  qualcuno.
- **Un'API precedente** non ha i due `PUT` (`404 http_error`) e il suo
  `User` non ha `phone`: l'app nuova lo legge lo stesso e dice «Changing
  the email is not available on this API yet.» / «The phone number is not
  available on this API yet.». L'app pubblicata ignora il campo in più.

### Notifications (TASK-185, ADR-0206)

I due interruttori delle notifiche di un account, «Email notifications» e
«Push notifications», cambiati dal proprietario. Con «Push notifications»
acceso l'API manda le push ai telefoni dell'account (TASK-262, sotto,
«Push notifications»); con «Email notifications» acceso, **una email al
giorno al massimo** con le stesse notizie (TASK-262 parte B, sotto,
«Notice emails»), spenta finché il server non ha Resend.
Vuole il token: senza, `401 not_signed_in`; senza database, `503
accounts_unavailable`. Tipi in `shared-types` (`Notifications`,
`NotificationsRequest`, `User.notifications`), esempio in
`fixtures/notifications-request.json`; il codice in `notifications.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PUT /me/notifications` | accendere o spegnere uno o più interruttori: `email`, `push`, `away` | `200` `User`, com'è adesso |

- **`User`** (anche in `Session` e `GET /me`) ha in più `notifications`:
  `{ "email": false, "push": false, "away": true }`. **`email` e `push`
  spenti** finché il proprietario non li accende, anche per gli account di
  prima (scelta dell'utente). **`away`**, «Email when I'm away» (TASK-284,
  sotto), è **acceso** finché il proprietario non lo spegne, anche per gli
  account di prima (scelta dell'utente del 2026-10-11); un'API più vecchia
  non lo manda, e l'app lo legge acceso. Solo il proprietario li legge: non sono in
  `PublicProfile`, nella ricerca né negli elenchi (un test lo prova).
  `DELETE /me` li cancella con l'account.
- **`PUT /me/notifications`** porta **solo quello che cambia**: `{ "push":
  true }` accende le push e lascia l'email com'è. Un campo non mandato, o
  mandato `null`, resta com'è; `{}` non cambia niente e risponde l'account
  com'è. Lo stesso valore di prima è accettato.
- **Errori**: un valore che non è `true` o `false` (`"true"`, `"yes"`,
  `1`, una lista) o un campo in più, `422 invalid_request`; non cambia
  niente.
- **Un'API precedente** non ha il `PUT` (`404 http_error`) e il suo `User`
  non ha `notifications`: l'app nuova lo legge come «tutti e due spenti» e
  al tocco dice «Notifications are not available on this API yet.». L'app
  pubblicata ignora il campo in più.

### Push notifications (TASK-262, ADR-0226)

I telefoni di un account e le notifiche push che ricevono, attraverso il
servizio push di Expo. Tutti e due gli endpoint vogliono il token: senza,
`401 not_signed_in`; senza database, `503 accounts_unavailable`. Tipi in
`shared-types` (`PushTokenRequest`, `PushData`, `PushKind`), esempi in
`fixtures/push-token-request.json` e `push-data.json`; il codice in
`push.py` (cosa e a chi) ed `expo_push.py` (il filo verso Expo).

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PUT /me/push-token` | il token Expo di questo telefono: `token`, `platform` (`ios`, `android`), `language` (`en`, `de`, `it`, `es`, `fr`, facoltativa) | `204` |
| `POST /me/push-token/forget` | questo telefono non riceve più: `{token}`, stesso controllo di forma del `PUT` (TASK-567 C1) | `204` |
| `DELETE /me/push-token/{token}` | lo stesso, col token nel percorso: resta per le build di prima | `204` |

- **Togliere il token**: l'app di TASK-567 D usa il `POST`, così il token
  non finisce nei log degli accessi; da un'API senza la rotta (`404`/`405`)
  riprova il `DELETE`. Il `POST` toglie solo il token dell'account che
  chiede; tipo `PushTokenForgetRequest` in `shared-types`.
- **Il token** è `ExponentPushToken[…]` (o `ExpoPushToken[…]`), al più 200
  caratteri; un altro testo, una piattaforma o una lingua fuori elenco o
  un campo in più: `422 invalid_request`. **Un token è di un account alla
  volta**: mandato da un altro account (il telefono ha cambiato mano)
  passa a lui. Rimandato, la riga resta una, con piattaforma, lingua e
  data di adesso. Il `DELETE` toglie solo un token dell'account che lo
  chiede, ed è `204` anche quando non c'era. `DELETE /me` cancella i
  token con l'account.
- **Cosa si notifica** (scelta dell'utente, la stessa lista per ogni
  canale), una notifica per ogni telefono del destinatario:

  | `kind` | Quando | A chi | Apre |
  |---|---|---|---|
  | `follow_request` | qualcuno chiede di seguire | chi è chiesto | il profilo di chi chiede |
  | `follow_accepted` | una richiesta è accettata | chi aveva chiesto | il profilo di chi accetta |
  | `new_follower` | qualcuno segue subito (TASK-459) | chi è seguito | il profilo di chi segue |
  | `reaction` | una reazione a un disegno (il super like con l'inizio del suo commento) | il proprietario | il disegno |
  | `comment` | un commento a un disegno, con il suo inizio | il proprietario | il disegno |
  | `tag` | un tag in un disegno | chi è taggato | il disegno |
  | `shape_unlocked` | una corsa salvata sblocca una forma del gioco (TASK-296) | chi ha corso | il proprio profilo; l'app di TASK-296 B apre «Play» |
  | `piece_done` | un compagno ha finito un pezzo della sfida (TASK-296 C) | gli altri iscritti | la sfida |
  | `challenge_done` | la squadra ha completato la forma (TASK-296 C) | tutti gli iscritti, anche chi ha corso | la sfida |
  | `challenge_ending` | manca un giorno alla scadenza e manca almeno un pezzo (TASK-296 C) | tutti gli iscritti | la sfida |
  | `contest_won` | il comando `close` ha proclamato il suo post vincitore del concorso (TASK-299) | chi ha vinto | il disegno |
  | `contest_open` | il comando `open --theme` ha aperto una sfida del mese (TASK-343) | ogni account con le push accese, un telefono, non nascosto | la pagina della sfida |
  | `contest_last_days` | mancano 3 giorni alla fine di una sfida del mese, una volta sola (TASK-343, `contest_clock.py`) | chi ha pubblicato almeno un disegno per tutti e non ne ha iscritto nessuno | la pagina della sfida |
  | `contest_results` | il comando `close` ha chiuso una sfida del mese (TASK-343) | chi ha partecipato, tranne il vincitore (che ha `contest_won`) | la pagina della sfida |
  | `group_run_soon`, `group_run_changed`, `group_run_cancelled` | una corsa di gruppo comincia entro un'ora, cambia ora o luogo, è annullata (TASK-309, «Group runs») | chi va; il promemoria anche all'organizzatore | la corsa di gruppo |
  | `message` | un messaggio privato, fuori da una richiesta (TASK-319): «{name}: {text}», con l'inizio | chi lo riceve | la conversazione, dal profilo di chi scrive |
  | `message_request` | una richiesta di messaggio, al più una al giorno per chi scrive (TASK-319), senza il testo | chi la riceve | la conversazione, dal profilo di chi scrive |

  «Un nuovo follower» è `follow_accepted`: ogni follow passa da una
  richiesta (TASK-211), e chi accetta lo sa già.
- **Si manda solo se** il destinatario ha «Push notifications» acceso,
  non è chi ha agito (tranne `shape_unlocked`, che è per chi ha corso:
  `OWN_KINDS`), nessuno dei due ha bloccato l'altro (TASK-121) e,
  per un disegno, il destinatario lo vede (`drawing_seen_sql`). **Lo
  stesso evento** (stesso tipo, stesse due persone, stesso disegno; un
  commento è sempre nuovo) **al più una volta al giorno**: una richiesta
  rifatta o una reazione cambiata non notificano di nuovo. Tenuto in
  memoria: un riavvio lo dimentica.
- **I testi** sono nella lingua mandata con il token, in inglese senza:
  «ada asked to follow you.», «ada accepted your follow request.», «ada
  reacted 🔥 to your post.», «ada gave your post a MuW heart: …», «ada
  commented on your post: …», «ada tagged you in a post.», «You unlocked a
  new shape! Find it in your collection, in Play.», «You won the MuW
  contest! Your post got the most reactions.» (`contest_won`, TASK-299, in
  `OWN_KINDS`, mandata dal comando `close` di `contests.py`). Un commento
  entra su una riga, al più 100 caratteri. Nessun titolo (iOS mostra il
  nome dell'app), suono quello del telefono.
- **`data`** (`PushData`) dice all'app cosa aprire: `{ kind, drawing_id }`
  per un disegno, `{ kind, public_id, username }` per un profilo, `{ kind,
  contest_id }` per una sfida del mese (`ContestPushData`, TASK-343). I
  testi delle tre push delle sfide hanno il titolo del tema nella lingua
  del telefono (`CONCORSI.md` §15).
- **Fuori dalla richiesta**: la richiesta che scrive l'evento legge con
  una query a chi mandare cosa; la rete la fa un thread, e la risposta non
  aspetta Expo. Qualunque errore delle notifiche va nel log e non cambia
  la risposta. **I token morti** (`DeviceNotRegistered`, nel biglietto
  subito o nella ricevuta letta 15 minuti dopo) si cancellano. Un invio
  che Expo non prende (rete, `5xx`) non si ritenta.
- **Un'API precedente** non ha questi endpoint (`404 http_error`): l'app
  non manda il token e non dice niente.
- **I ganci** sono in fondo ai moduli che scrivono gli eventi e
  partono dopo la scrittura: `POST /users/{public_id}/follow` (solo quando
  la risposta è `requested`), `POST /me/follow-requests/{public_id}/accept`,
  `PUT /drawings/{id}/reaction`, `POST /drawings/{id}/comments`, `PUT
  /me/activities/{key}/drawing` (solo i taggati nuovi rispetto a prima del
  salvataggio), `PUT /me/activities/{key}` (`shape_unlocked`, una per forma,
  solo la prima volta che la corsa si salva: `game.notify_unlocked`). Un
  blocco (TASK-121, `follows.apart_sql`) in uno dei due versi ferma ogni
  notifica fra i due.
- **Le push delle sfide** (TASK-296 C) portano in `data` `{ kind,
  challenge_id }`; il testo comincia con il nome della forma nella lingua
  del telefono («Heart: ada finished piece 2.», «Heart: the shape is
  complete! Your team drew it together.», «Heart: 1 day left. Pieces
  missing: 3.»). `challenge_done` e `challenge_ending` sono in `OWN_KINDS`.
  `piece_done` e `challenge_done` partono dopo il salvataggio della corsa
  (`game_challenges.notify_pieces`); `challenge_ending` la trova
  `ChallengeClock` ogni 15 minuti, una volta per sfida, solo per le sfide
  più lunghe di un giorno.

### Email when I'm away (TASK-284, ADR-0244)

Una email a chi non apre l'app da 14 giorni, con quello che c'è di nuovo,
attraverso Resend. Scelte dell'utente del 2026-10-11: **a tutti gli
iscritti**, con un interruttore suo acceso di default (`notifications.away`,
sopra), una casella non spuntata all'iscrizione (`away_email` di `POST
/accounts`) e il link per disiscriversi in ogni email. Il codice in
`away_email.py` (chi, quando, la pagina), `away_texts.py` (le parole) e
`resend_email.py` (il filo verso Resend).

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /away-email/stop?t=…` | la pagina del link «Don't send me these emails»: la domanda e il pulsante | `200` HTML; `404` HTML con un link che non è nostro |
| `POST /away-email/stop?t=…` | il pulsante della pagina, e il «disiscriviti» del programma di posta (RFC 8058): spegne `away` | `200` HTML; `404` HTML come sopra |

- **Chi la riceve**, in un giro al giorno alle `AWAY_EMAIL_AT` UTC (17:00
  di default): `away` acceso; l'ultimo uso dell'app (il `last_used_at`
  più recente delle sue sessioni) più vecchio di 14 giorni; nessuna email
  di ritorno dopo quell'ultimo uso. **Una email per assenza**: la
  seguente solo se torna e poi sta via altri 14 giorni. Uscito da ogni
  telefono (`DELETE /session` dappertutto), un account non ha un ultimo
  uso e non la riceve.
- **Solo se c'è qualcosa di nuovo**: i disegni pubblicati dopo l'ultimo
  uso che il Feed gli mostrerebbe (`shown_sql`: mai «only me», «followers»
  solo se segue, mai attraverso un blocco), i suoi esclusi. Senza niente
  di nuovo, niente email: il giro del giorno dopo richiede.
- **Cosa dice**: con disegni nuovi di chi segue, quanti e fino a tre nomi
  («ada, bea, cleo +2»): «2 new drawings from people you follow»; senza,
  quanti nel Feed: «3 new drawings on MuW». Il pulsante «Open MuW» porta
  alla pagina App Store dell'app (su un iPhone che l'ha, dice «Apri»). In
  fondo perché la riceve, il link e dove spegnerla in «Settings». Testo e
  HTML; nella lingua dell'iscrizione, poi in quella del telefono con le
  push, poi in inglese.
- **Il link** porta un token: l'HMAC del `public_id` con
  `SHAPEROUTE_EMAIL_SECRET`, niente nel database. Il `GET` non spegne
  niente (i filtri antispam aprono i link): solo il `POST`. La pagina non
  vuole `X-API-Key` (`access.py`), è `no-store` e senza referrer; il
  token non va nel log degli accessi. Le email portano anche
  `List-Unsubscribe` e `List-Unsubscribe-Post`.
- **L'invio**: ogni account è preso (`away_emailed_at`) prima di mandare,
  solo se niente è cambiato da quando è stato letto, e restituito se
  Resend rifiuta: due giri insieme non mandano mai due email, e una
  rifiutata si riprova il giorno dopo. Al più 500 per giro, mezzo secondo
  fra due; dopo 3 rifiuti di fila il giro si ferma. Resend riceve una
  `Idempotency-Key` per assenza. La chiave e l'indirizzo non vanno mai nel
  log.
- **Spenta** senza `RESEND_API_KEY`, `SHAPEROUTE_EMAIL_SECRET` (almeno 32
  caratteri) e `SHAPEROUTE_DOMAIN`, **e finché `SHAPEROUTE_EMAIL_ROUNDS`
  non nomina `away`** (ADR-0410): niente giro e niente pagina, e l'API
  lo dice all'avvio (`docs/DEPLOY.md`, «Email di ritorno»). A mano:
  `python -m shaperoute_api.away_email` conta chi la riceverebbe adesso,
  `--send` fa un giro.

### Notice emails (TASK-262 parte B, ADR-0226)

Con «Email notifications» acceso (`notifications.email`, sopra), **una
email al giorno al massimo**, solo nei giorni con qualcosa: le cinque
notizie delle push (una richiesta di follow, una richiesta accettata, una
reazione, un commento, un tag). Scelte dell'utente del 2026-10-25: un
riassunto al giorno, non un'email per evento (le push restano l'avviso
subito); la lingua come l'email di ritorno. Il codice in
`notice_email.py` (cosa si tiene, il giro, la pagina) e `notice_texts.py`
(le parole); invia con `resend_email.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /notice-email/stop?t=…` | la pagina del link «Don't send me these emails»: la domanda e il pulsante | `200` HTML; `404` HTML con un link che non è nostro |
| `POST /notice-email/stop?t=…` | il pulsante, e il «disiscriviti» del programma di posta (RFC 8058): spegne `email` e toglie le notizie tenute | `200` HTML; `404` HTML come sopra |

- **Cosa si tiene**: ogni evento che `push.py` lascia passare (non il
  proprio, una volta al giorno) arriva a `notice_email.py` (i
  «listener» del `Pusher`), che lo scrive in `email_notices` solo se il
  destinatario ha `email` acceso. Per gli altri non si tiene niente.
- **Il giro**, ogni giorno alle `NOTICE_EMAIL_AT` UTC (18:00 di default,
  un'ora dopo quello dell'email di ritorno): a ogni account con notizie
  tenute e `email` acceso, una email con quelle **ancora vere** quando si
  scrive (la richiesta ancora in attesa, il follow ancora lì, la reazione,
  il commento o il tag ancora lì), mai attraverso un blocco, un disegno
  solo se lo vede ancora. Senza niente di vero, nessuna email.
- **Cosa dice**: le righe sono le push, nella lingua dell'iscrizione, poi
  del telefono, poi in inglese; le più recenti prima, al più 10, poi
  «…and 3 more in the app.». Oggetto: la riga, se è una; se no «5 new
  notifications on MuW». Poi «Open MuW» (la pagina App Store), perché la
  riceve, il link e dove spegnerla («Settings › Email notifications»).
- **Una al giorno**: l'account è preso (`notices_emailed_at`) prima di
  mandare, solo se niente è cambiato da quando è stato letto e non è già
  stato preso oggi (UTC): due giri insieme o un giro dopo un riavvio non
  mandano mai la seconda. Resend che rifiuta restituisce il giorno e le
  notizie: si riprova al giro dopo. Mandata, le sue notizie si cancellano;
  le altre dopo 7 giorni, o quando `email` si spegne. `Idempotency-Key`
  per account e giorno; al più 500 per giro, mezzo secondo fra due, il
  giro si ferma dopo 3 rifiuti di fila.
- **Il link** ha un token come quello dell'email di ritorno, con uno scopo
  suo nell'HMAC: il link di un'email non spegne l'altra. Stesse regole
  della pagina (`no-store`, senza `X-API-Key`).
- **Il thread** del giro parte con l'app e si ferma, anche a metà giro fra
  due email, prima che la fine dell'app chiuda il pool del database
  (TASK-288 B).
- **Spenta** senza le tre variabili dell'email di ritorno
  (`RESEND_API_KEY`, `SHAPEROUTE_EMAIL_SECRET`, `SHAPEROUTE_DOMAIN`), **e
  finché `SHAPEROUTE_EMAIL_ROUNDS` non nomina `notices`** (ADR-0410): i due
  giri si accendono ciascuno per conto suo. A mano: `python -m
  shaperoute_api.notice_email` conta chi la riceverebbe adesso, `--send`
  fa un giro.

### The bell (TASK-367 parte C, ADR-0311)

La lista della campanella: quello che le push hanno detto all'account,
tenuto per leggerlo nell'app (`notification_list.py`, tabella
`notifications`, `DATABASE.md`). La campanella nell'app è la parte C2.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /notifications?before=` | le righe dell'account, le più recenti prima, 30 alla volta; `before` è l'`id` dato dalla pagina prima | `200` `NotificationsPage` (`fixtures/notifications.json`); `401` senza token; `422` con `before` < 1 |
| `GET /notifications/unread` | solo il numero delle non lette, lo stesso `unread` della lista: quello che chiede il bollino dell'header (TASK-499) | `200` `NotificationsUnread` (`fixtures/notifications-unread.json`); `401` senza token; `404` da un server di prima |
| `POST /notifications/read` | `{"up_to": id}`: segna lette le righe fino a quella, la più recente che l'app ha mostrato; una arrivata dopo resta non letta | `204`; `422` senza `up_to` o con altri campi |

- **Cosa si tiene**: ogni evento che `push.py` lascia passare (non il
  proprio, salvo i suoi tipi del gioco, dei concorsi e delle corse di
  gruppo, una volta al giorno) arriva a `notification_list.py` (un
  «listener» del `Pusher`, come l'email delle notizie). Per tutti, push
  accese o spente. **Non i messaggi privati**: hanno la loro scheda. Lo
  stesso evento di nuovo prende il posto di quello prima, non letto e in
  cima.
- **Ogni riga**: `id` (crescente), `kind` (quello della push), `text` (il
  testo della push nella lingua dell'account: dell'iscrizione, poi del
  telefono, poi inglese), `at`, `read`, `actor` (`Person`: chi ha agito;
  l'account stesso per i suoi tipi) e `opens` (il `data` della push: il
  concorso, la corsa di gruppo, la sfida, il disegno o il profilo). Con
  `unread`, quante non lette in tutto, e `before`, per la pagina dopo
  (`null` alla fine).
- **Quello che non è più vero resta fuori**, come nell'email delle
  notizie: una richiesta ritirata, un follow finito, una reazione tolta,
  un commento cancellato o nascosto, un tag tolto, un disegno che non si
  vede più, un attrezzo cancellato (`gear_limit`, TASK-486 parte G, solo
  nella campanella come `comment_reaction`); niente attraverso un blocco o da un account nascosto per una
  segnalazione. Il commento e la reazione si leggono come sono adesso.
- **Il numero da solo** (TASK-499, aggiunta ad ADR-0311): la campanella
  dell'header chiede `GET /notifications/unread` all'avvio, ogni 5 minuti
  con l'app in primo piano, al ritorno e alla chiusura della lista. È
  **una query sola**, con le stesse regole della lista (un pezzo solo di
  SQL, `rules_sql`: blocchi, 90 giorni, quello che non è più vero, i
  disegni che l'app legge), senza la lingua, i testi e le foto. La lista
  intera si chiede solo aprendo la campanella. Con un `404` (un server di
  prima) l'app legge `unread` dalla prima pagina, come prima.
- **Per quanto**: `KEPT_DAYS`, 90 giorni dall'evento (durata e frase della
  privacy approvate dall'utente il 2026-11-04: «Sì, approvo»); le righe più vecchie non si mostrano e vanno via
  alla prima riga scritta dopo.

### Confirmed email and forgotten password (TASK-300, ADR-0261)

La email che conferma l'indirizzo, all'iscrizione e al cambio in
«Settings», l'avviso al vecchio indirizzo, e la email con il link per
scegliere una nuova password. Scelte dell'utente del 2026-10-25: un
indirizzo non confermato **non blocca niente**; gli account di prima
restano non confermati e non ricevono niente da soli. Il codice in
`account_email.py`, le parole in `account_email_texts.py`; Resend con
`resend_email.py`. Tipi in `shared-types` (`AccountEmailService`,
`PasswordResetRequest`, `User.email_confirmed`, `User.pending_email`),
esempio in `fixtures/password-reset-request.json`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /account-email` | il server manda queste email? | `200` `{"on": true}`; `404` da un server senza email o di prima |
| `POST /password-reset` | una nuova password, senza account: `email`, facoltativo `language` | `202`, vuota, chiunque abbia l'indirizzo |
| `POST /me/email/confirmation` | il link di conferma, di nuovo | `202`; `204` con niente da confermare |
| `DELETE /me/email/pending` | annullare il cambio d'indirizzo in attesa | `200` `User` |
| `GET /email/confirm?t=…` | la pagina del link di conferma: la domanda e il pulsante | `200` HTML; `404` HTML con un link che non vale |
| `POST /email/confirm?t=…` | il pulsante: l'indirizzo è dell'account, confermato | `200` HTML; `409` HTML se un altro account l'ha preso nel frattempo; `404` |
| `GET /password/reset?t=…` | la pagina del link di reset: due campi per la password | `200` HTML; `404` |
| `POST /password/reset?t=…` | il modulo (`password`, `repeat`, form-urlencoded) | `200` HTML; `422` HTML con il problema; `404` |

- **`User`** ha in più `email_confirmed` (vero quando il proprietario ha
  aperto il link mandato a `email`) e `pending_email` (l'indirizzo chiesto
  in «Settings» che aspetta il suo link, o `null`). Solo al proprietario.
- **Iscriversi** (`POST /accounts`) manda il link a `email` nella lingua
  dell'app (`language`, se no inglese); l'account è subito usabile.
- **Il cambio** (`PUT /me/email`, sopra) mette il nuovo indirizzo in
  `pending_email`, manda il link al nuovo e al vecchio l'avviso con il
  nuovo coperto (`r•••@example.com`), senza link: «se non sei stato tu»
  rimanda a «Forgot password?». Aperto il link, `email` è il nuovo,
  confermato, e `pending_email` torna `null`; si entra con il nuovo. Un
  altro cambio sostituisce quello in attesa e spegne il suo link.
- **Il reset**: `POST /password-reset` risponde `202` vuoto sia che
  l'indirizzo sia di un account sia di no; l'account si cerca e l'email
  parte dopo la risposta, così neppure il tempo dice chi è iscritto. La
  email va solo a un account con quell'`email` (non a un indirizzo in
  attesa), nella lingua `language`, poi in quella dell'account. La pagina
  chiede la password due volte, con le regole dell'iscrizione (8–128
  caratteri; «A password is at least 8 characters.», «The two passwords
  are not the same.»; niente torna nei campi). Salvata: hash nuovo, **tutte
  le sessioni chiuse** (`401` su ogni telefono), il cambio in attesa
  annullato, il conto delle password sbagliate azzerato, l'indirizzo
  confermato.
- **Il token** dei link è `public_id.scadenza.tag`: il tag è un HMAC con
  `SHAPEROUTE_EMAIL_SECRET` dell'uso (conferma o reset), dell'account,
  della scadenza e dello stato che il link cambia: l'indirizzo per la
  conferma, indirizzo e hash della password per il reset. Così un link
  **vale una volta** (dopo l'indirizzo è confermato, o la password è
  un'altra) e muore se l'indirizzo cambia; niente nel database. Conferma:
  7 giorni; reset: 1 ora. Una conferma già usata mostra «Done» senza
  pulsante.
- **Le pagine** non vogliono `X-API-Key` (`access.py`), sono `no-store`,
  senza referrer, fuori dai frame (`X-Frame-Options: DENY`, CSP), nella
  lingua dell'account; un link che non è nostro, in inglese. Il `GET` non
  cambia niente (i filtri antispam aprono i link): solo il `POST`.
- **Limiti** (in memoria): 3 `POST /password-reset` all'ora per indirizzo,
  di un account o no, poi `429 too_many_requests` «Too many emails asked:
  wait a few minutes and try again.»; 3 email all'ora per account fra
  `POST /me/email/confirmation` e `PUT /me/email`, poi `429` con
  `Retry-After`; 300 email all'ora in tutto, oltre le quali non parte
  niente (nel log). Il limite dei `POST` di `SHAPEROUTE_RATE_LIMIT` vale
  in più.
- **Spente** senza le tre variabili dell'email di ritorno (sopra): nessuna
  di queste strade c'è (`404 http_error`), l'iscrizione non manda niente e
  il cambio vale subito. Indirizzi, token e chiave mai nei log.
- **L'app** mostra «Forgot password?» e «Email not confirmed» solo se
  `GET /account-email` risponde `200` (parte B). L'app di prima ignora i
  campi nuovi; a un cambio in attesa chiude il modulo e mostra ancora
  l'indirizzo di adesso.

### Drawings (TASK-117, ADR-0159; TASK-208, ADR-0170)

Una corsa salvata in «My activities» è privata. Chi l'ha corsa le può dare
un titolo, una descrizione, gli iscritti taggati, fino a tre foto e dire
chi la vede: allora diventa un **disegno**, nel suo profilo e dal suo id.
Tutti gli endpoint vogliono il token: senza, `401 not_signed_in`; senza
database, `503 accounts_unavailable` (il feed non si legge senza account,
ADR-0114). Tipi in `shared-types` (`DrawingRequest`, `DrawingPhotoRequest`,
`MyDrawing`, `MyDrawings`, `Drawing`, `DrawingsPage`, `DrawingDetail`,
`DrawingTag`, `DrawingPhoto`, `Visibility`/`VISIBILITIES`,
`DRAWING_TITLE_MAX_LENGTH`, `DRAWING_DESCRIPTION_MAX_LENGTH`,
`DRAWING_MAX_TAGS`, `DRAWING_MAX_PHOTOS`, `DRAWING_CUT_M`), esempi in
`fixtures/drawing-request-details.json`, `my-drawing-details.json`,
`drawings-details.json`, `drawing-details.json`, `drawing-photo-request.json`;
quelli di prima di TASK-208 (`drawing-request.json`, `my-drawing.json`,
`drawings.json`, `drawing.json`) sono ancora corpi buoni, senza i campi
nuovi. Il codice in `drawings.py` e `drawing_photos.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/activities/{key}/drawing` | cosa ha scelto il proprietario per una sua corsa | `200` `MyDrawing`, o `404 http_error` |
| `PUT /me/activities/{key}/drawing` | titolo, chi lo vede, descrizione, attività, tag | `200` `MyDrawing`, o `404 http_error` |
| `PUT /me/activities/{key}/drawing/photos/{n}` | la foto nel posto `n` (1–10) | `200` `MyDrawing`, o `404 http_error` |
| `DELETE /me/activities/{key}/drawing/photos/{n}` | svuotare il posto `n` | `204`, anche se era vuoto; `404` senza la corsa |
| `PUT /me/activities/{key}/drawing/order` | l'ordine del post (TASK-348) | `200` `MyDrawing`, `404 http_error`, `409 http_error` finché lo vede solo il proprietario, o `422 invalid_request` |
| `GET /me/drawings` | le proprie corse con un disegno, dalla più recente | `200` `{ "drawings": [MyDrawing, …] }` |
| `GET /users/{public_id}/drawings` | una pagina dei disegni di un profilo che chi chiede può vedere | `200` `DrawingsPage`, o `404 http_error` |
| `GET /drawings/{id}` | un disegno intero | `200` `DrawingDetail`, o `404 http_error` |
| `GET /drawings/{id}/photos/{n}` | una foto del disegno; `?size=thumb` la sua miniatura (TASK-503) | `200` `image/jpeg`, o `404 http_error` |

- **Chi lo vede** (`visibility`, ADR-0170, scelta dell'utente):
  - `everyone`: ogni iscritto;
  - `followers`: chi segue il proprietario **con la richiesta accettata**
    («Follow», sotto); una richiesta in attesa non basta;
  - `only_me`: nessun altro.

  Il proprietario lo vede sempre. A chi non lo può vedere, `404
  http_error` «No drawing with this id.», identico a un id che non c'è o
  che non è un UUID. Smettere di seguire, o essere tolti dai follower,
  toglie subito i disegni `followers`. Chi è taggato non ha diritti in
  più: vede il disegno se la visibilità glielo dà. Nel codice la domanda
  è una sola, `drawings.drawing_seen_sql(viewer)` (`DATABASE.md`,
  migrazione `0014`): foto e commenti (TASK-120) la seguono.
- **Il corpo del `PUT`** è `{ "title", "visibility", "description",
  "activity", "tags" }`:
  - `title` perde gli spazi in testa e in coda; `null`, `""` o assente lo
    tolgono; al più 60 caratteri, «A title is at most 60 characters.»;
    una riga sola, senza caratteri di controllo, «A title is one line of
    words: it cannot hold control characters.»;
  - `visibility` è obbligatoria, oppure **`public`** di un'app prima di
    TASK-208 (`true` è `everyone`, `false` `only_me`): mai tutti e due,
    «Say who can see it once: visibility, or public, not both.»; nessuno
    dei due, «Say who can see it: visibility.»;
  - `description` («How did it go?»): gli a capo restano (`\r\n` diventa
    `\n`), gli spazi in testa e in coda no; al più 500 caratteri, «A
    description is at most 500 characters.»; nessun altro carattere di
    controllo, «A description is lines of words: it cannot hold other
    control characters.»; `null` o `""` la tolgono. **Non passa dal filtro
    dei commenti negativi** (ADR-0176): è il racconto della propria corsa
    (scelta dell'utente, 2026-10-03);
  - `activity`: `running`, `cycling` o `paddling`, l'attività della corsa
    (`runs.activity`); cambia anche il tipo su Strava, non il punteggio;
  - `tags`: i `public_id` degli iscritti taggati, in ordine, al più 10
    (un undicesimo è `422`); `[]` li toglie. Un id che non è un iscritto,
    «Only Sgrava members can be tagged: one of these is not.»; sé stessi,
    «You cannot tag yourself.»; due volte lo stesso, «Each person is
    tagged once.». Un iscritto tenuto lontano dall'autore da un blocco, in
    uno dei due versi, **si toglie in silenzio** e gli altri restano
    nell'ordine (TASK-567 A): niente `422`, così un post in coda nell'app
    si salva lo stesso e non si scopre chi ha bloccato chi.

  Tutti gli errori sono `422 invalid_request`, e non cambiano niente.
  Campi in più (`score`, `track`, `photos`…): `422 invalid_request`.
  **`description`, `activity` e `tags` assenti restano come sono**: un'app
  prima di TASK-208 manda solo `title` e `public`, e non cancella quello
  che un'app nuova ha scelto. L'app nuova manda tutto ogni volta, così il
  `PUT` rimandato dopo un telefono senza rete non cambia niente la seconda
  volta.
- **`MyDrawing`** è `key` (la chiave della corsa), `id` (con cui gli altri
  la aprono: un UUID casuale, come `public_id`; `null` per una corsa senza
  disegno: mai titolata, pubblicata o con una foto), `title`,
  `visibility`, `public` (`visibility` è `everyone`: per l'app di prima),
  `published_at` (da quando gli altri lo vedono, cioè dall'ultima volta
  che era `only_me`; `null` se lo è), `description`, `activity`, `tags` e
  `photos`. Passare da `everyone` a `followers` o indietro, o cambiare il
  titolo, non lo ripubblica; tornato `only_me` e riaperto, `published_at`
  è il momento nuovo. L'`id` non cambia mai. Una corsa senza disegno ha
  `visibility` `only_me`, `tags` e `photos` vuoti, e l'`activity` della
  corsa.
- **L'ordine del post** (TASK-348, ADR-0301): `MyDrawing`, il disegno
  dell'elenco, quello intero e il post del Feed hanno **sempre** `order`,
  la mappa tra le foto: `["photo:3", "drawing", "photo:1"]`. `null`: mai
  ordinato, la mappa prima e le foto per posto. `photos` arriva già in
  quest'ordine, per l'app di prima, che continua a mostrare la mappa per
  prima. Il posto `n` dice quale foto, non dove sta: cambiare l'ordine non
  cambia gli indirizzi. Il `PUT` vuole `drawing` una volta e ogni foto al più
  una volta, anche una non ancora mandata, che nella risposta manca finché
  non arriva; un posto svuotato esce dall'ordine e una foto che l'ordine non
  nomina viene per ultima. Tornato `only_me`, l'ordine si cancella con le
  foto. `fixtures/drawing-order-request.json`.
- **L'inclinazione** (TASK-232, parte C): il disegno dell'elenco e quello
  intero hanno **sempre** `rotation_deg`, quello della corsa in «My
  activities» (`runs.route_rotation_deg`): `null` senza percorso, per un
  percorso dritto e per le corse salvate prima. Chi lo vede lo disegna
  girato dall'altra parte. `MyDrawing` non ce l'ha: è della corsa, non del
  disegno.
- **Da dove viene la corsa** (TASK-312, parte A, ADR-0272): `MyDrawing`, il
  disegno dell'elenco, quello intero, il post del Feed e la griglia del
  profilo hanno **sempre** `source`, quello della corsa (`runs.source`):
  `muw`, o `file` per un'attività di un'altra app, che l'app mostra con
  «Imported». Nel Feed un post da file sta al posto della sua
  pubblicazione, come ogni post; nella griglia del profilo e in «My
  activities» al posto del suo inizio, anche un anno prima. Esempi:
  `my-drawing-imported.json`, `drawing-details-imported.json`,
  `feed-imported.json`; quelli scritti prima non hanno `source` (corse
  `muw`).
- **Le foto**, fino a tre oltre alla mappa, ognuna nel suo **posto** `n`
  (da 1 a 3; `0` o `4` sono `422`): il `PUT` mette la foto nel posto (`{
  "image": … }`, un JPEG o PNG in base64 fino a 10 MB, come la foto del
  profilo) e prende il posto di quella che c'era; il `DELETE` svuota il
  posto, e le altre restano dove sono. Così rifatti non cambiano niente.
  L'API **raddrizza** la foto con l'EXIF, la riduce a **1080 px sul lato
  lungo** (mai ingrandita) e la salva come JPEG nuovo: il file del
  telefono non si tiene, e con lui l'EXIF (dove è stata scattata). Un file
  che non è una foto, o un GIF: `422 invalid_request` con il motivo, e la
  foto di prima resta. Al più 20 `PUT` di foto al minuto per account
  (`429 too_many_requests` con `Retry-After`).
- **Le foto stanno sul server solo mentre altri vedono il disegno**
  (`everyone` o `followers`; scelta dell'utente, 2026-10-03): mentre lo
  vede solo il proprietario restano sul telefono. Su una corsa senza
  disegno, o `only_me`, il `PUT` di una foto è `409 http_error`, «Photos
  stay on the phone while only you see this run: choose Everyone or
  Followers first.»; il `PUT` del disegno con `only_me` cancella le sue
  foto dal server (`photos` vuoto nella risposta). L'app manda prima il
  disegno, poi le foto, e le rimanda quando lo riapre agli altri.
- **Ogni foto del disegno** è `{ "n", "url", "width", "height" }`, in
  ordine di posto; `url` è `/drawings/{id}/photos/{n}?v=…`, sull'API, da
  leggere con il token come ogni altra chiamata: risponde il JPEG
  (`image/jpeg`, `Cache-Control: private, max-age=86400`). Il `v` cambia
  con la foto, così un telefono non mostra quella di prima dalla sua
  cache. A chi non vede il disegno, `404` «No drawing with this id.»; a
  chi lo vede, un posto vuoto è `404` «This drawing has no photo here.».
  Da TASK-394 ogni foto ha anche `outfit_tags`, i capi segnati sopra
  («Outfit tags»): `[]` se non ce ne sono.
- **La miniatura** (TASK-503): aggiungendo `&size=thumb` all'`url` la
  risposta è la stessa foto col **lato corto di 360 px** (quanto serve a
  una cella di una griglia da tre su un telefono a 3×), mai ingrandita: una
  foto già così piccola è la sua miniatura. `size=full`, o niente, è la
  foto intera; un altro valore è `422`. Stessa regola di chi la vede, stesso
  `Cache-Control`. La miniatura si fa con la foto; per le foto tenute prima
  di TASK-503 si fa la prima volta che è chiesta, una per richiesta e al
  più due insieme sul server: chi chiede mentre altre due si fanno riceve
  la foto intera, e la miniatura si fa a una richiesta dopo. Un'API di
  prima ignora `size` e risponde la foto intera: l'app la mostra lo stesso.
- **Cosa vedono gli altri** (ADR-0330, al posto del taglio dei 200 m di
  ADR-0114): la traccia pulita della corsa **intera, partenza e arrivo
  compresi**, tenuta così nel database; senza orari, senza pause, senza
  `walks` e **senza il percorso pianificato**. Sotto un metro la corsa
  non si mostra agli altri (`everyone` o `followers`): `422
  invalid_request`, «This run is too short to publish.»; `only_me` si
  tiene lo stesso. I disegni tenuti tagliati prima si ridisegnano con
  `python -m shaperoute_api.drawing_retrack --apply` (TASK-390).
- **Un disegno** ha `id`, `title`, `started_at`, `published_at`, `place`,
  `shape`, `word`, `style`, `route_title` (cosa disegna il percorso quando
  forma e parola non lo dicono: il `title` della corsa in «My
  activities»), `distance_m`, `duration_s`, `score`, `fidelity`: i numeri
  sono quelli della corsa, contati dall'API al salvataggio e mai presi
  dall'app. **Il punteggio lo vedono tutti** (scelta dell'utente); una
  corsa senza percorso si pubblica anche lei, con `score` e `fidelity`
  `null` (scelta dell'utente). Da TASK-208 anche `visibility`,
  `description`, `activity`, `tags` (`public_id` e `username` di ognuno,
  mai l'email; cancellato l'account taggato, il suo nome sparisce; un
  taggato tenuto lontano da un blocco dall'autore o da chi legge non
  compare, TASK-567 A) e
  `photos` (gli indirizzi, mai i byte). Nell'elenco c'è `track_preview`,
  al più 64 punti della traccia tagliata; intero (`GET /drawings/{id}`) ha
  `track`, tutta la traccia tagliata, `author` (`public_id` e `username`,
  mai l'email) e `public`.
- **Le pagine di un profilo**: `GET /users/{public_id}/drawings?limit=20&cursor=…`,
  `limit` da 1 a 50, dalla corsa più recente (l'inizio della corsa, non
  la pubblicazione); `next`, `total` e il cursore come in «My activities»,
  ma il cursore porta l'id casuale del disegno, non quello della riga. Un
  profilo che non c'è: `404 http_error` «No profile with this id.». Solo
  quelli pubblicati che chi chiede può vedere: `everyone`, e `followers`
  per chi segue; il proprietario vede i suoi `everyone` e `followers`, mai
  gli `only_me` (ADR-0159, punto 8). `total` e `PublicProfile.drawings`
  contano gli stessi.
- **Togliersi da un post**: `DELETE /drawings/{id}/tags/me` (TASK-567 F1)
  toglie il tag di chi chiede e ricompatta l'ordine degli altri. `204`
  anche se il tag non c'era; `404 http_error` se chi chiede non vede il
  post, come per un id che non c'è. L'autore non è avvisato; la notifica
  `tag` già arrivata esce dalla lista; se l'autore lo tagga di nuovo, il
  taggato è avvisato di nuovo. Nell'app è «Remove my tag» nel foglio «…».
- **Cancellare** la corsa (`DELETE /me/activities/{key}`) o l'account
  (`DELETE /me`) cancella il disegno, le sue foto e i suoi tag: non
  compare più in nessun elenco né dal suo id. Per toglierlo agli altri
  tenendo la corsa basta `only_me`.
- **Un'API precedente** non ha questi endpoint (`404 http_error`) e il suo
  `PublicProfile.drawings` è sempre 0. Un'API prima di TASK-208 rifiuta
  `visibility`, `description`, `activity` e `tags` (`422`, campi in più)
  e non ha le foto (`404`): l'app di prima continua con `public`.

#### «Together» (TASK-417 D1, ADR-0345)

`GET /drawings/{id}/together`: le tracce **con i tempi** della corsa di un
post e delle persone taggate che l'hanno corsa insieme, per il video
«Together» dell'app. È l'unico posto da cui escono i tempi di una traccia
(M di `runs.track`): i disegni, il Feed e «My activities» le danno senza.
Codice in `together.py`, esempio in `fixtures/together.json`.

- **Solo all'autore** del post, del suo disegno: a chiunque altro, e per un
  id che non c'è, `404 http_error` «No drawing with this id.», come
  `GET /drawings/{id}`. Senza token `401`.
- **Chi entra**: l'autore per primo, poi le persone taggate nell'ordine dei
  tag, al più 3 (scelta 4 dell'utente), la cui corsa è **la stessa**:
  almeno metà del tempo trascorso della più corta in comune, e partenze a
  meno di 2 km. Solo se il disegno di quella corsa è visibile all'autore
  (`drawing_seen_sql`: `everyone`, o `followers` con il follow accettato;
  mai `only_me`, nascosto o oltre un blocco). Una corsa senza disegno non
  entra. Nessuna richiesta di consenso: bastano tag e visibilità (scelta
  3). Fra più corse della stessa persona, quella con più tempo in comune.
- **Il corpo**: `{ "people": [{ "public_id", "username", "points":
  [[lat, lon], …], "seconds": [s, …], "pauses": [{ "from_s", "to_s" }] }] }`.
  `seconds` è lungo come `points`: i **secondi dalla prima partenza del
  gruppo**, al decimo; mai l'ora del giorno né la data. Le pause sullo
  stesso orologio. Senza nessuno taggato che abbia corso, solo l'autore.
- **Al più 600 punti** a traccia, scelti fra quelli registrati, nessuno
  spostato: il primo, l'ultimo, l'ultimo prima e il primo dopo ogni pausa,
  e gli altri più vicini a secondi equidistanti, così la linea tiene il
  passo vero.
- Se una persona rende la sua corsa `only_me` o toglie il disegno, non
  entra più; un video già fatto resta sul telefono com'è. Un'API
  precedente risponde `404`: l'app tiene spenta la riga «Together».

### Photo posts (TASK-312 parte C, ADR-0272)

Un **post di sole foto** è un disegno senza corsa: foto fatte altrove,
anche da Instagram, con titolo, descrizione e iscritti taggati
(`IMPORTAZIONI.md` §4). Vogliono il token. Codice in `photo_posts.py`;
tipi in `shared-types` (`PhotoPostRequest`, `PhotoPostOrderRequest`,
`MyPhotoPost`, `PhotoDrawing`, `PhotoFeedPost`, `PhotoDrawingDetail`,
`PHOTOS_SOURCE`, `PHOTO_POST_VISIBILITIES`, `PHOTO_POST_MAX_PHOTOS`,
`isPhotoPost`); esempi in `fixtures/photo-post-request.json`,
`photo-post-order-request.json`, `my-photo-post.json`,
`drawing-details-photos.json`, `feed-photos.json`.

- `PUT /me/photo-posts/{key}` → `200` `MyPhotoPost`: il post com'è adesso,
  fatto la prima volta. `key` come quella di una corsa (`[a-z0-9]{8,40}`),
  scelta dal telefono: rimandato senza rete resta uno. `visibility` solo
  `everyone` o `followers` (`only_me` è `422`), titolo, descrizione e tag
  con le regole di un disegno. Passare fra `everyone` e `followers` non lo
  ripubblica.
- `GET /me/photo-posts/{key}` → `200` `MyPhotoPost`; `404` «No post of
  photos with this key.».
- `GET /me/photo-posts` → `200` `MyPhotoPosts` (`{ "photo_posts": [...] }`,
  `fixtures/my-photo-posts.json`): tutti i post di sole foto dell'account,
  l'ultimo pubblicato prima, quelli senza foto per quando sono stati tenuti
  l'ultima volta. L'app ci trova la `key` di un post aperto dal suo id, per
  modificarlo o cancellarlo anche da un altro telefono (parte C1b).
- `DELETE /me/photo-posts/{key}` → `204` sempre: con le sue foto, i tag,
  le reazioni, i commenti e le segnalazioni.
- `PUT /me/photo-posts/{key}/photos/{n}` (`n` da 1 a 10, nessuna mappa
  fra le foto; corpo `DrawingPhotoRequest`) → `200` `MyPhotoPost`;
  `DELETE` → `204`; `PUT /me/photo-posts/{key}/order` (`photo:N`, mai
  `drawing`) → `200`. Senza il post, `404`.
- **Si pubblica con la prima foto**: prima `published_at` è `null` e
  nessuno tranne il proprietario lo trova (`GET /drawings/{id}` `404` per
  gli altri). Cancellata l'ultima foto torna così; la foto dopo lo
  ripubblica. I taggati ricevono la push quando è pubblicato, non prima.
- **Si legge come ogni disegno**, con `source: "photos"`: in
  `GET /feed`, `GET /users/{id}/drawings`, `GET /users/{id}/photos`,
  `GET /drawings/{id}` e `GET /notifications`, **solo** a un'app che dice
  `photos` in `X-MuW-Reads`; per le altre non c'è (`404` dal suo id).
  `activity`, `place`, `shape`, `word`, `style`, `route_title`, `score`,
  `fidelity`, `rotation_deg` sono `null`, `distance_m` e `duration_s` `0`,
  `started_at` è la pubblicazione, `track_preview` e `track` vuoti,
  `stats` `null`, `linkable` falso. Senza linea non è mai «vicino» a un
  punto: nel Feed lo vedono l'autore, chi lo segue e la scheda `all`.
- Reazioni, commenti, tag, segnalazioni (`kind: "drawing"`), blocchi e
  nascosti come ogni disegno. Fuori da concorso, gioco, badge, totali del
  profilo, ricerca dei disegni, link pubblico e post mandato in chat
  (tutti partono da una corsa); non è in «My activities» né in
  `GET /me/drawings`. Conta solo in `PublicProfile.drawings`.

### Plan posts (TASK-485, ADR-0394)

Una **scheda della palestra pubblicata** («Workout plan» nel «+» del Feed)
è un disegno senza corsa che porta una copia della scheda
(`drawings.plan`, migrazione `0084`). Vogliono il token. Codice in
`plan_posts.py`, il modello della copia in `gym_plans.GymPlanPostedBody`;
tipi in `shared-types` (`PlanPostRequest`, `MyPlanPost`, `GymPlanPosted`,
`GymPlanPostedProgram`, `GymPlanPostedTarget`, `PLAN_SOURCE`, `PLANS_READ`,
`PLAN_POST_VISIBILITIES`, `planPosts.ts`); esempi in
`fixtures/plan-post-request.json` e `my-plan-post.json`.

- `PUT /me/plan-posts/{key}` → `200` `MyPlanPost`: `plan`, `description`
  (la riga dell'autore, regole di un disegno) e `visibility` (`everyone` o
  `followers`; `only_me` è `422`). Fatto e pubblicato la prima volta;
  rimandato cambiano solo la riga e chi lo vede, **la scheda resta quella
  della prima volta**. `key` scelta dal telefono (`[a-z0-9]{8,40}`); `409`
  se la chiave è di un altro post dell'account (di sole foto o di una
  notte).
- **La copia non porta niente di suo dell'autore**: `program.starts_on`,
  `program.runner` (i ritmi) e `program.target.on` (la data della meta)
  sono `422` se mandati. I kg ci sono. Esercizi, giorni, settimane e
  limiti come in `PUT /me/gym-plans/{key}`.
- `GET /me/plan-posts/{key}` → `200` `MyPlanPost`; `404` «No post of a
  plan with this key.». `DELETE /me/plan-posts/{key}` → `204` sempre, con
  reazioni, commenti e segnalazioni; le copie già fatte restano a chi le
  ha fatte.
- **Si legge come ogni disegno**, con `source: "plan"` e la scheda nel
  campo `plan` (`null` per ogni altro post): in `GET /feed`,
  `GET /users/{id}/drawings` e `GET /drawings/{id}`, **solo** a un'app che
  dice `plans` in `X-MuW-Reads` (a quelle delle sole foto o del sonno non
  arriva). Niente attività, linea, foto né titolo; `distance_m` e
  `duration_s` `0`, `started_at` la pubblicazione, `linkable` falso.
- **«Use this plan»** non ha una rotta sua: il telefono fa una scheda nuova
  dalla copia (chiave nuova, il primo giorno di chi copia, i ritmi chiesti
  di nuovo) con `PUT /me/gym-plans/{key}`, che tiene il limite di 20.
- Reazioni, commenti, segnalazioni (`kind: "drawing"`), blocchi e nascosti
  come ogni disegno. Fuori da concorso, gioco, badge, totali, ricerca,
  link pubblico e chat; non è in «My activities». Le rotte
  `/me/photo-posts` non la vedono.

### Recipe posts (TASK-564 parte A, ADR-0442)

La **ricetta di un utente pubblicata** è un disegno senza corsa che porta
la ricetta (`drawings.recipe`, migrazione `0106`) e le sue foto
(`drawing_photos`). È **sempre per tutti**: non c'è una `visibility` da
mandare. Vogliono il token. Codice in `recipe_posts.py` (gli schemi sono lì,
non in `schemas.py`); tipi in `shared-types` (`RecipePostRequest`,
`MyRecipePost`, `RecipePosted`, `RecipePostedIngredient`,
`CommunityRecipes`, `CommunityRecipe`, `RecipeRules`, `RECIPE_SOURCE`,
`RECIPES_READ`, `RECIPE_POST_GROUPS`, `RECIPE_PHOTO_PLACES`,
`RECIPE_POST_LIMITS`, `recipePosts.ts`); esempi in
`fixtures/recipe-post-request.json`, `my-recipe-post.json` e
`community-recipes.json`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/recipe-rules` | quando l'account ha accettato le regole | `200` `{ "accepted_at": … \| null }` |
| `PUT /me/recipe-rules` | «Accetto», senza corpo | `200` `RecipeRules`; rimandato, resta la prima data |
| `GET /me/recipe-posts/{key}` | la mia ricetta pubblicata | `200` `MyRecipePost`, `404` |
| `PUT /me/recipe-posts/{key}` | farla o cambiarla | `200` `MyRecipePost`; `403`, `409`, `422` |
| `DELETE /me/recipe-posts/{key}` | toglierla | `204` sempre |
| `PUT /me/recipe-posts/{key}/photos/{n}` | la foto al posto `n`, 1–4 | `200` `MyRecipePost`; `404`, `422`, `429` |
| `DELETE /me/recipe-posts/{key}/photos/{n}` | togliere quella foto | `204`; `404` senza il post |
| `GET /recipes` | «Community recipes», a pagine | `200` `CommunityRecipes` |

- **`recipe`** (`RecipePosted`): `name` (una riga, 1–60), `group` (uno di
  `breakfast`, `first`, `second`, `desserts`, `snacks`: i gruppi di
  TASK-563), `servings` (1–24), `prep_min` e `cook_min` (facoltativi,
  0–1440; non detti tornano `null`), `language` (due lettere minuscole, la
  lingua dell'app quando è stata scritta), `ingredients` (1–40, in ordine)
  e `steps` (1–30, ognuno 1–500 caratteri, anche su più righe).
- **Gli ingredienti sono di due specie**: `{ "key", "grams" }`, un cibo
  della tabella dell'app coi grammi interi (1–5000) per tutte le porzioni;
  oppure `{ "text" }`, una riga scritta a mano (1–80). Il server non conosce
  la tabella: una chiave nuova passa. Una chiave `own-…` (un cibo aggiunto
  dall'utente sul suo telefono) è `422`: l'app la manda come riga a mano.
- **Nessun numero di calorie**, né mandato né risposto: ogni campo non
  elencato è `422` (`kcal`, `calories`, `protein_g`…), sulla ricetta e su
  ogni ingrediente. Le calorie le conta ogni telefono dalla sua tabella,
  solo sugli ingredienti dell'elenco (ADR-0397).
- **Il filtro delle parole** (`comment_filter.py`) legge il nome, le righe
  a mano e i passi: `422 comment_rejected`, e non si salva niente.
- **Le regole**: finché l'account non le ha accettate (`PUT
  /me/recipe-rules`, data in `users.recipe_rules_at`) il `PUT` della
  ricetta è `403 http_error` e non nasce nessuna riga. L'app mostra il
  foglio una volta: vale anche dopo una reinstallazione.
- **`PUT /me/recipe-posts/{key}`** fa il post la prima volta, **in attesa
  della prima foto** (`published_at` `null`: lo trova solo l'autore, come un
  post di sole foto); rimandato, **il post mostra la ricetta mandata per
  ultima** (l'autore la può correggere; id, data di pubblicazione e foto
  restano). `key` scelta dal telefono (`[a-z0-9]{8,40}`); `409` se la
  chiave è di un altro post dell'account.
- **Le foto**: da 1 a 4, il corpo è quello della foto di un disegno
  (`DrawingPhotoRequest`), rifatte dal server senza EXIF e lette da chi
  vede il post a `GET /drawings/{id}/photos/{n}`. La prima caricata
  pubblica la ricetta; la copertina è quella col posto più basso. Tolta
  l'ultima, la ricetta torna in attesa. `n` fuori da 1–4 è `422`; al più
  20 foto al minuto per account (`429`).
- **Si legge come ogni disegno**, con `source: "recipe"`, la ricetta nel
  campo `recipe` (`null` per ogni altro post) e le foto in `photos`: in
  `GET /feed`, `GET /users/{id}/drawings` e `GET /drawings/{id}`, **solo** a
  un'app che dice `recipes` in `X-MuW-Reads`. Niente attività, linea,
  titolo né descrizione; `distance_m` e `duration_s` `0`, `started_at` la
  pubblicazione, `linkable` falso.
- **`GET /recipes?language=&group=&limit=&cursor=`**: le ricette
  pubblicate come le vede chi chiede (mai una nascosta, mai di una persona
  bloccata, nei due versi: la regola del Feed, `drawings.shown_sql`).
  **Prima quelle scritte in `language`, poi le altre; dentro ogni gruppo le
  più recenti in cima.** `group` filtra una delle cinque categorie. `limit`
  1–50 (20), `next` è il `cursor` della pagina dopo, da mandare con gli
  stessi `language` e `group`; `null` all'ultima. Ogni voce porta `id` del
  post, `published_at`, `author` (`public_id`, `username`), la ricetta
  intera e le foto: la scheda conta le calorie sul telefono. Non serve
  nessuna parola nell'header: la chiede solo un'app nuova.
- Reazioni, commenti, segnalazioni (`kind: "drawing"`), blocchi e nascosti
  come ogni disegno. Fuori da concorso, gioco, badge, totali, ricerca e
  link pubblico; non è in «My activities». **In chat non si manda ancora**
  (`messages.SENDABLE_SQL` non la comprende: è la parte D). Le rotte
  `/me/photo-posts`, `/me/plan-posts` e `/me/routine-posts` non la vedono.
- Cancellare la ricetta o l'account toglie la riga e le foto (`ON DELETE
  CASCADE`).

### Prevention posts (TASK-634 parte C, ADR-0481)

Una **routine di «Prevenzione» finita e pubblicata** è un disegno senza
corsa che porta che cosa è stato fatto (`drawings.prevention`, migrazione
`0131`). Vogliono il token. Codice in `prevention_posts.py` (gli schemi
sono lì, non in `schemas.py`); tipi in `shared-types`
(`PreventionPostRequest`, `MyPreventionPost`, `PreventionDone`,
`PREVENTION_SOURCE`, `PREVENTION_READ`, `PREVENTION_ZONES`,
`preventionPosts.ts`); esempi in `fixtures/prevention-post-request.json` e
`my-prevention-post.json`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/prevention-posts/{key}` | la mia routine pubblicata | `200` `MyPreventionPost`, `404` |
| `PUT /me/prevention-posts/{key}` | farla, o cambiarne riga e visibilità | `200` `MyPreventionPost`; `409`, `422` |
| `DELETE /me/prevention-posts/{key}` | toglierla | `204` sempre |

- **`prevention`** (`PreventionDone`): `zone` (`shoulder`, `knee`,
  `lowerBack`, `ankle`, `hip`), `minutes` (intero, 1–60) ed `exercises`
  (1–12 chiavi `[A-Za-z0-9_]{1,40}`, in ordine). Le routine sono dati
  dell'app: il server controlla la forma delle chiavi, non che esistano.
  Ogni campo in più è `422`. Niente sul dolore o sulla salute.
- **`visibility`** `everyone` o `followers`, mai «Only me»; `description`
  facoltativa, al più 500 caratteri.
- **`PUT`** fa il post e lo pubblica subito; `key` scelta dal telefono.
  Rimandato, cambiano solo riga e visibilità: **che cosa è stato fatto
  resta quello della prima volta**. `409 http_error` se la chiave è di un
  altro post dell'account.
- **Si legge come ogni disegno**, con `source: "prevention"` e il contenuto
  nel campo `prevention` (`null` per ogni altro post): in `GET /feed`, `GET
  /users/{id}/drawings` e `GET /drawings/{id}`, **solo** a un'app che dice
  `prevention` in `X-MuW-Reads`. Niente attività, linea né titolo.
- Reazioni, commenti, segnalazioni, blocchi e nascosti come ogni disegno.
  Fuori da concorso, gioco, badge e totali, e senza link pubblico. Il
  numero dei disegni sul profilo la conta sempre, come schede, routine e
  ricette: a un'app che non la legge il numero è più alto dell'elenco.
- **In chat non si manda** (`messages.SENDABLE_SQL` non la comprende:
  mandarla è `404`), e l'app non offre «Condividi» su questo post.
- **Un'app più nuova del server** riceve il `404` di una rotta che non c'è
  (`http_error`, «Not Found»): il post resta in attesa sul telefono e parte
  quando la rotta c'è (`api/preventionPosts.ts`).

### Stretching routines (TASK-466 parte EA, ADR-0378)

Le **routine di stretching fatte dall'utente** («My routines» nella home
dello stretching): un nome e fino a 20 esercizi nell'ordine scelto, ognuno
tenuto 20, 30, 45 o 60 secondi (per lato se ne ha due). Come le schede
della palestra: vogliono il token, solo il proprietario (`/me`), vanno via
con l'account. Codice in `stretch_routines.py` (tabella
`stretch_routines`, migrazione `0100`); tipi in `shared-types`
(`StretchRoutine`, `StretchRoutineRequest`, `StretchRoutines`,
`StretchRoutineItem`, `STRETCH_ROUTINES_MAX`, `STRETCH_ROUTINE_SECONDS`,
`stretchRoutines.ts`); esempio in `fixtures/stretch-routines.json`.

- `GET /me/stretch-routines` → `200` `{ "routines": [StretchRoutine, …] }`,
  per `position` (0–100) e poi per chiave.
- `PUT /me/stretch-routines/{key}` → `201` la prima volta, poi `200`:
  `name` (1–40), `items` (1–20 `{ exercise, seconds }`), `position`,
  `updated_at` (con fuso). `key` scelta dal telefono (`[a-z0-9]{8,40}`):
  una routine fatta senza rete sale dopo, mandata due volte è una riga
  sola. **Una più vecchia di quella tenuta non la sostituisce** (risponde
  quella tenuta). **Al più 20 per account**: la 21ª è `422
  invalid_request` «An account keeps at most 20 stretching routines.».
- **Gli esercizi sono le chiavi del telefono** (`quad`, `catCow`…,
  `^[A-Za-z0-9_]{1,40}$`): l'API non conosce l'elenco, quindi passa anche
  un esercizio di un'app più nuova; l'app che non lo conosce lo salta e
  dice di aggiornare.
- `DELETE /me/stretch-routines/{key}` → `204` sempre.
- Una routine pubblicata è una **copia** («Routine posts»): cambiarla o
  cancellarla qui lascia il post com'era.

### Routine posts (TASK-466 parte EA, ADR-0378)

Una **routine di stretching pubblicata** («Stretching routine» nel «+» del
Feed, o «Post» in «My routines») è un disegno senza corsa che porta una
copia della routine (`drawings.stretch_routine`, migrazione `0100`), come
una scheda pubblicata. Vogliono il token. Codice in `routine_posts.py`;
tipi in `shared-types` (`RoutinePostRequest`, `MyRoutinePost`,
`StretchRoutinePosted`, `ROUTINE_SOURCE`, `ROUTINES_READ`,
`ROUTINE_POST_VISIBILITIES`); esempi in `fixtures/routine-post-request.json`
e `my-routine-post.json`.

- `PUT /me/routine-posts/{key}` → `200` `MyRoutinePost`: `routine` (nome
  ed esercizi, regole di «Stretching routines»; nient'altro, `422` se
  mandato), `description` (la riga dell'autore, regole di un disegno) e
  `visibility` (`everyone` o `followers`; `only_me` è `422`). Fatto e
  pubblicato la prima volta; rimandato cambiano solo la riga e chi lo
  vede, **la routine resta quella della prima volta**. `409` se la chiave
  è di un altro post dell'account.
- `GET /me/routine-posts/{key}` → `200` `MyRoutinePost`; `404` «No post of
  a stretching routine with this key.». `DELETE /me/routine-posts/{key}`
  → `204` sempre, con reazioni, commenti e segnalazioni; le copie già
  fatte restano a chi le ha fatte.
- **Si legge come ogni disegno**, con `source: "routine"` e la routine nel
  campo `routine` (`null` per ogni altro post): in `GET /feed`,
  `GET /users/{id}/drawings` e `GET /drawings/{id}`, **solo** a un'app che
  dice `routines` in `X-MuW-Reads` (l'app lo dice da EB2). Niente
  attività (`null`), linea, foto né titolo; `distance_m` e `duration_s`
  `0`, `started_at` la pubblicazione, `linkable` falso.
- **«Do this routine»** e **«Save to my routines»** non hanno rotte loro:
  la prima salva una sessione di stretching (`stretch_sessions`), la
  seconda una routine nuova con `PUT /me/stretch-routines/{key}`, che
  tiene il limite di 20.
- Reazioni, commenti, segnalazioni (`kind: "drawing"`), blocchi e nascosti
  come ogni disegno. Fuori da concorso, gioco, badge, totali, ricerca,
  link pubblico e chat; non è in «My activities». Le rotte
  `/me/photo-posts` non la vedono.

### Follow (TASK-211, ADR-0173; TASK-459, ADR-0370)

Un iscritto ne cerca un altro per nome e gli chiede di seguirlo. Se
l'altro tiene spento «Approve followers» (TASK-459) lo **segue subito**;
acceso, l'altro accetta o rifiuta. **Conta solo una richiesta accettata**
(o un follow subito): nei numeri del
profilo, negli elenchi e per chi vedrà i disegni «Followers» (TASK-208).
Tutti gli endpoint vogliono il token: senza, `401 not_signed_in`; senza
database, `503 accounts_unavailable`. Tipi in `shared-types` (`Person`,
`PeopleFound`, `PeoplePage`, `Follow`, `FollowState`,
`PEOPLE_QUERY_MIN_LENGTH`, `PEOPLE_FOUND_MAX`, `PERSON_PHOTO_SIDE`), esempi
in `fixtures/people.json`, `people-page.json`, `follow.json`; il codice in
`follows.py`. L'interruttore: `ApproveFollowersSwitch`,
`fixtures/approve-followers.json`, `approve_followers.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /users?q=…` | gli iscritti con quel pezzo nel nome | `200` `{ "people": [Person, …] }` |
| `POST /users/{public_id}/follow` | chiedere di seguire | `200` `{ "follow": "requested" \| "following" }` |
| `DELETE /users/{public_id}/follow` | ritirare la richiesta, o smettere di seguire | `204` |
| `GET /me/follow-requests` | chi chiede di seguirmi | `200` `PeoplePage` |
| `POST /me/follow-requests/{public_id}/accept` | accettare | `204`, o `404 http_error` senza richiesta |
| `POST /me/follow-requests/{public_id}/decline` | rifiutare | `204` |
| `GET /me/followers` | chi mi segue | `200` `PeoplePage` |
| `DELETE /me/followers/{public_id}` | togliere qualcuno da chi mi segue | `204` |
| `GET /me/following` | chi seguo | `200` `PeoplePage` |
| `GET /me/approve-followers` | «Approve followers» | `200` `{ "approve_followers": bool }` |
| `PUT /me/approve-followers` | accenderlo o spegnerlo | `200` `{ "approve_followers": bool }` |

- **`Person`** è solo `public_id`, `username` e `photo`: la foto del
  profilo a **128 px** di lato (`PERSON_PHOTO_SIDE`, metà di quella di
  `PublicProfile`), JPEG in base64, rifatta dall'API, o `null`. **Mai
  l'email**, la bio o altro (un test lo prova). Il profilo intero si apre
  con `GET /users/{public_id}`.
- **La ricerca**: `q` senza gli spazi in testa e in coda, **almeno 2
  caratteri** (meno, o senza `q`: `422 invalid_request` «Type at least 2
  characters of a name.»), cercato **dentro** il nome senza badare alle
  maiuscole; `_` e `%` sono caratteri come gli altri. **Al più 20**
  risultati, **mai chi cerca**: prima i nomi che cominciano con `q`, poi i
  più corti, poi in ordine alfabetico, sempre uguale. Un `q` più lungo di
  un nome (20) non trova nessuno. Cerca solo il nome, mai l'email.
- **Ogni azione porta a uno stato, e rifatta non cambia niente**: chiedere
  di nuovo lascia una richiesta sola, con la sua data (la risposta dice
  `requested`, o `following` se è già accettata); ritirare, smettere,
  rifiutare e togliere rispondono `204` anche quando non c'era niente.
  Accettare di nuovo è `204`; accettare senza nessuna richiesta di
  quell'account è `404 http_error` «No follow request from this account.».
- **Rifiutare cancella la richiesta**: chi aveva chiesto vede il profilo
  come prima di chiedere (`follow` `none`), e può chiedere di nuovo.
  Nessuna risposta dice che è stata rifiutata. Rifiutare chi segue già non
  lo toglie: per quello c'è `DELETE /me/followers/{public_id}`, che toglie
  anche una richiesta in attesa.
- **Sé stessi** non si seguono: `422 invalid_request` «You cannot follow
  yourself.». Un `public_id` che non c'è, di un account cancellato o che
  non è un UUID: `404 http_error` «No profile with this id.», in tutti gli
  endpoint con `{public_id}`.
- **Gli elenchi sono solo propri** (degli altri si vedono i due numeri del
  profilo): `?limit=20&cursor=…`, `limit` da 1 a 50, dal più recente
  (l'accettazione per `followers` e `following`, la richiesta per
  `follow-requests`); `next` è il `cursor` della pagina dopo, `null`
  all'ultima; `total` quanti sono in tutto. Il cursore porta il momento e
  il `public_id` dell'ultimo della pagina.
- **Cancellare un account** (`DELETE /me`) lo toglie da ogni elenco e da
  ogni numero, nei due versi.
- **«Approve followers»** (`users.approve_followers`, TASK-459, ADR-0370):
  **spento all'inizio**; la migrazione 0091 lo accende per gli account
  che avevano già un disegno «Followers». Spento, `POST
  /users/{public_id}/follow` scrive subito il follow e risponde
  `following`, e chi è seguito riceve `new_follower` (push, campanella,
  email delle novità: «ada started following you.»); acceso, `requested`
  e `follow_request`, come prima. Una richiesta rimasta in attesa verso
  un account ora aperto diventa un follow quando chi l'aveva fatta chiede
  di nuovo. Il corpo del `PUT` è solo `{ "approve_followers": bool }`
  (altro: `422`). **Spegnerlo accetta le richieste in attesa**, e
  ciascuno che aveva chiesto riceve `follow_accepted` come dopo un sì a
  mano; le rifiutate prima non tornano. Accenderlo non toglie nessun
  follow. Un'API precedente risponde `404` a `/me/approve-followers`.
- **Un'API precedente** non ha questi endpoint (`404 http_error`; `GET
  /users` senza id è `404` anche lui) e il suo `PublicProfile` non ha
  `followers`, `following` né `follow`.

### People from the contacts (TASK-262 C, ADR-0226)

Gli iscritti il cui numero di telefono (`users.phone`, TASK-183, sempre in
E.164) è nella rubrica di chi chiede. Vuole il token: senza, `401
not_signed_in`. Tipi in `shared-types` (`ContactsPeopleRequest`,
`ContactsPeople`, `ContactPerson`, `CONTACT_HASHES_MAX`), esempi in
`fixtures/contacts-people-request.json` e `contacts-people.json`; il codice
in `contact_people.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /people/from-contacts` | gli iscritti con uno di quei numeri | `200` `{ "people": [ContactPerson, …] }` |

- **La richiesta** è `{ "hashes": [...] }`: da 1 a **500** hash
  (`CONTACT_HASHES_MAX`), ognuno lo **SHA-256 del numero in E.164**
  (`+393331234567`) in UTF-8, in esadecimale minuscolo (64 cifre). Il
  numero lo normalizza **il telefono**, con il prefisso del paese della
  regione del telefono per chi è scritto senza; l'API non riceve mai un
  numero in chiaro, né un nome. Altro, di più, di meno o un hash scritto
  male: `422 invalid_request`, e il messaggio non ripete ciò che è
  arrivato.
- **Il confronto**: con `encode(sha256(convert_to(phone, 'UTF8')), 'hex')`
  di ogni account che ha salvato un numero, in una query sola. **Mai chi
  chiede**; **mai chi ha bloccato chi chiede né chi è bloccato da lui**
  (TASK-121, nei due versi); un account senza numero non si trova mai. Un
  numero non è unico (TASK-183): si trovano tutti gli account che l'hanno
  salvato. In ordine di nome, senza limite oltre a quello degli hash.
- **`ContactPerson`** è `Person` (`public_id`, `username`, `photo`) più
  `follow`, dove sta chi chiede verso di lui (`none`, `requested`,
  `following`): l'app ci mette il tasto «Follow». Mai il numero, mai
  l'email.
- **Niente di ciò che arriva si tiene**: gli hash sono solo un parametro
  della query, non si scrivono in nessuna tabella, in nessuna riga di log,
  nel registro delle richieste (che tiene solo le richieste di percorso) né
  in un messaggio di errore. Un test lo prova sul database vero e sui log.
  **L'hash non protegge da solo**: un numero ha al più 15 cifre, quindi lo
  SHA-256 di un numero si inverte provando tutti i numeri. La protezione
  vera è che il server non tiene nulla, e che gli hash viaggiano solo in
  HTTPS.
- **Limiti**: **30 richieste all'ora per account** (`429
  too_many_requests` «Too many looks in the contacts. Try again later.»,
  con `Retry-After`), contate solo in memoria, oltre al limite di tutti i
  `POST` (`SHAPEROUTE_RATE_LIMIT`). L'app ne fa al più 10 per volta
  (5000 numeri). Rallentano chi provasse i numeri uno a uno per sapere chi
  ha un account, non lo impediscono: la risposta è un nome, già visibile
  nella ricerca per nome.
- **Un'API precedente** non ha l'endpoint: `404 http_error`, e l'app dice
  «This server cannot look in your contacts yet.».

### Comments (TASK-120, ADR-0175)

Sotto un disegno gli iscritti scrivono commenti. Li legge e li scrive **chi
vede il disegno** («Drawings», sopra, «Chi lo vede»): il suo proprietario
sempre, gli altri come dice `visibility`, `everyone` o `followers` per chi
segue (TASK-208, `drawing_seen_sql`). Tutti gli endpoint vogliono il token:
senza, `401 not_signed_in`; senza database, `503 accounts_unavailable`.
Tipi in `shared-types` (`CommentRequest`, `Comment`, `CommentsPage`,
`COMMENT_MAX_LENGTH`), esempi in `fixtures/comment-request.json`,
`comment.json`, `comments.json`; il codice in `comments.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /drawings/{id}/comments` | una pagina dei commenti, dal più vecchio | `200` `CommentsPage`, o `404 http_error` |
| `POST /drawings/{id}/comments` | un commento nuovo | `201` `Comment`, o `404 http_error` |
| `DELETE /comments/{id}` | cancella un commento | `204`, o `403` / `404 http_error` |

- **Il corpo del `POST`** è `{ "text": "…" }`: testo semplice, che perde
  gli spazi in testa e in coda; da 1 a 500 caratteri (`COMMENT_MAX_LENGTH`),
  a capo compresi. Vuoto o solo spazi, «A comment needs some words.»;
  oltre 500, «A comment is at most 500 characters.»; con caratteri di
  controllo diversi dall'a capo, «A comment is words and new lines: it
  cannot hold control characters.» (`422 invalid_request`, e non si tiene
  niente). Campi in più: `422 invalid_request`. L'API tiene il testo com'è
  scritto: niente HTML, niente link; l'app lo mostra come testo.
- **Al più 10 commenti al minuto per account**: oltre, `429
  too_many_requests` «Too many comments in a minute: wait a moment and try
  again.» con `Retry-After` in secondi. Il limite è dell'account, non
  dell'indirizzo, e vale per processo come quello delle foto.
- **Un commento** ha `id` (UUID casuale), `author` (`public_id` e
  `username`, come l'autore di un disegno: mai l'email), `text`,
  `created_at` e `deletable`: vero quando chi chiede lo può cancellare.
- **La foto di chi ha scritto** (TASK-497, in più): `author.photo` è
  l'indirizzo della foto piccola, `/users/{public_id}/photo?v=…`, lo stesso
  dell'autore di un post del feed («Feed», `avatars.py`: JPEG di 128 px, col
  token, `Cache-Control: private, max-age=86400`; una foto nuova ha un
  indirizzo nuovo); `null` senza foto. Vale per commenti e risposte, nelle
  pagine, nella risposta del `POST` e nel commento tenuto con un super like
  (`PUT /drawings/{id}/reaction`); `mention` resta `public_id` e
  `username`. Costa una `LEFT JOIN` su `profile_photos.updated_at` nella
  query che c'era: nessuna query in più, e la foto non viene letta. Un'app
  di prima non legge il campo e chiede la foto a `GET /users/{public_id}`,
  come fa l'app di adesso con un'API che non lo manda. Tipo `CommentAuthor`
  in `shared-types`; test in `test_comment_author_photos.py`.
- **Le pagine**: `GET /drawings/{id}/comments?limit=20&cursor=…`, `limit`
  da 1 a 50, **dal più vecchio**; `next` (il cursore della pagina dopo,
  `null` sull'ultima) e `total` (quanti ne ha il disegno) come nelle
  pagine di un profilo. Un commento scritto fra due pagine arriva in fondo,
  mai due volte.
- **Chi cancella**: chi l'ha scritto, o il proprietario del disegno, anche
  i commenti degli altri sotto il suo. Chi vede il commento ma non è né
  l'uno né l'altro: `403 http_error` «Only who wrote a comment, or the
  owner of the drawing, deletes it.». Un commento che non c'è, o sotto un
  disegno che chi chiede non vede: `404 http_error` «No comment with this
  id.». Chi l'ha scritto lo cancella anche sotto un disegno tornato privato.
- **Un disegno che non si vede** (non proprio e non per chi chiede, o un
  id che non c'è o che non è un UUID): `404 http_error` «No drawing with
  this id.», sia per leggere sia per scrivere. **Visto da meno persone**
  (`only_me`, o `followers` per chi non segue più), i commenti restano e
  li vede solo chi vede ancora il disegno; riaperto, tornano.
- **Cancellare** la corsa (e quindi il disegno) o l'account del
  proprietario cancella tutti i commenti del disegno; cancellare l'account
  di chi ha scritto cancella i suoi commenti, ovunque.
- **Un'API precedente** non ha questi endpoint: `404 http_error`, e l'app
  non mostra i commenti.

#### Risposte e reazioni ai commenti (TASK-454 parte C1, ADR-0377)

A un commento si risponde e si reagisce. Tutto quello che segue è **in
più**: un'app di prima chiede e legge come sopra e non si rompe (test
«an app from before» in `test_comment_threads.py`). Tipi in `shared-types`
(`CommentReactionKind`, `COMMENT_REACTION_KINDS`, `CommentReactions`,
`CommentReactionRequest`, i campi nuovi di `Comment` e `CommentRequest`),
esempi in `fixtures/comment-reply-request.json`, `comment-reply.json`,
`comment-threads.json`, `comment-reactions.json`,
`comment-reaction-request.json`; il codice in `comments.py` e
`comment_reactions.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /drawings/{id}/comments` con `reply_to` | una risposta | `201` `Comment`, o `404 http_error` |
| `GET /drawings/{id}/comments?threads=true` | i commenti, ognuno con le prime risposte | `200` `CommentsPage`, o `404 http_error` |
| `GET /comments/{id}/replies` | una pagina delle risposte di un commento, dalla più vecchia | `200` `CommentsPage`, o `404 http_error` |
| `PUT /comments/{id}/reaction` | lascia o cambia la propria reazione | `200` `CommentReactions`, o `404 http_error` |
| `DELETE /comments/{id}/reaction` | la toglie | `200` `CommentReactions`, o `404 http_error` |

- **Una risposta** è un commento con `reply_to`, l'`id` del commento (o
  della risposta) a cui si risponde, dello stesso disegno: stessi
  controlli, stesso filtro delle parole, stesso limite al minuto. **Un
  livello solo**: `parent_id` è sempre il commento in cima; rispondere a
  una risposta la mette sotto lo stesso commento, con `mention` (`public_id`
  e `username` di chi ha scritto la risposta a cui si risponde), che l'app
  mostra come «@nome» davanti al testo. `mention` è `null` rispondendo al
  commento, a sé stessi, e per chi non vede quell'iscritto. Un `reply_to`
  che non è un commento di quel disegno, o che chi scrive non legge (un
  blocco, nascosto): `404 http_error` «No comment with this id.».
- **I campi in più di un commento**: `parent_id` (`null` per un commento),
  `mention`, `reply_count` (quante risposte legge chi chiede; 0 per una
  risposta), `replies` e `reactions`. L'`author` di una risposta porta
  `photo` come quello di un commento (sopra, «La foto di chi ha scritto»).
- **Con `threads=true`** la pagina ha solo i commenti, dal più vecchio, e
  ognuno porta in `replies` le sue **due risposte più vecchie**
  (`REPLIES_SHOWN`); le altre si chiedono a `GET /comments/{id}/replies`
  (`limit`, `cursor`, `next` e `total` come le altre pagine; `404` per una
  risposta, che non ne ha di sue). **Senza `threads`** la lista è quella
  di prima: commenti e risposte insieme, per data, con `replies` `null`.
  `total` conta commenti e risposte in tutti e due i casi.
- **Una risposta si legge col suo commento**: se chi chiede non legge il
  commento (un blocco con chi l'ha scritto, nascosto da una segnalazione),
  non legge nemmeno le sue risposte, in nessuna delle due liste, e non
  contano. **Cancellare un commento cancella le sue risposte.** Chi
  cancella una risposta: chi l'ha scritta o il proprietario del disegno,
  come ogni commento. Si segnala con `POST /reports` (`kind: "comment"`).
- **Le reazioni a un commento** sono cinque, **una a testa**: 🔥 👏 💪 😂
  😮 (`fire`, `clap`, `strong`, `laugh`, `wow`). Il cuore MuW no: il super
  like è solo del disegno (scelta dell'utente, 2026-11-11), `super_like`
  qui è `422 invalid_request`. Il corpo del `PUT` è `{ "kind": "fire" }`;
  un altro tipo prende il posto del primo, lo stesso non cambia niente.
  Reagisce chi legge il commento, anche a una risposta. `reactions` di un
  commento, e la risposta di `PUT` e `DELETE`, è `{ counts, total, mine }`
  come per un disegno, coi cinque tipi: quanti, **mai chi**, e mai quelle
  di chi un blocco tiene lontano. Al più 30 al minuto per account, a parte
  da quelle dei disegni.
- **Chi viene avvisato**: di una risposta, chi ha scritto il commento (o
  la risposta) a cui si risponde: «ada replied to your comment: …»
  (`comment_reply`), con le regole di «Push notifications». Il
  proprietario del disegno riceve il solito «commented on your post», ma
  non se è lui quello a cui si risponde: una notizia, una volta. Di una
  reazione a un commento, chi l'ha scritto lo legge **solo nella
  campanella** («ada reacted to your comment.», `comment_reaction`):
  nessuna notifica sul telefono, qualunque sia l'interruttore
  (`push.BELL_ONLY`), e non entra nell'email delle notizie. Tutti e due
  aprono il disegno (`drawing_id`).

### Reactions (TASK-119, ADR-0193)

Sotto un disegno gli iscritti lasciano una reazione fra sei, **una a
testa**: il cuore di Sgrava, che è il **super like**, e 🔥 👏 💪 😂 😮.
Reagisce, e legge quante ce ne sono, **chi vede il disegno**, come per i
commenti («Comments», sopra; `drawing_seen_sql`): mai chi le ha lasciate.
Tutti gli endpoint vogliono il token: senza, `401 not_signed_in`; senza
database, `503 accounts_unavailable`. Tipi in `shared-types`
(`REACTION_KINDS`, `ReactionKind`, `SUPER_LIKE_MIN_COMMENT`,
`ReactionRequest`, `ReactionsSummary`, `ReactionResult`), esempi in
`fixtures/reaction-request.json`, `super-like-request.json`,
`reactions.json`, `reaction-result.json`; il codice in `reactions.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /drawings/{id}/reactions` | quante di ogni tipo, e la propria | `200` `ReactionsSummary`, o `404 http_error` |
| `PUT /drawings/{id}/reaction` | lascia o cambia la propria | `200` `ReactionResult`, o `404 http_error` |
| `DELETE /drawings/{id}/reaction` | toglie la propria | `200` `ReactionsSummary`, o `404 http_error` |

- **I tipi** sono codici, nell'ordine in cui l'app li mostra:
  `super_like` (il cuore di Sgrava), `fire`, `clap`, `strong`, `laugh`,
  `wow`. Un altro valore: `422 invalid_request`.
- **`ReactionsSummary`**: `counts` con tutti e sei i tipi, anche a zero;
  `total`; `mine`, il tipo di chi chiede o `null`.
- **Il corpo del `PUT`** è `{ "kind": "fire" }`. Lo stesso tipo di nuovo
  non cambia niente (idempotente); un altro prende il posto del proprio.
  Campi in più: `422 invalid_request`.
- **Il super like** vuole anche il commento: `{ "kind": "super_like",
  "comment": "…" }`, da **2** (`SUPER_LIKE_MIN_COMMENT`) a 500 caratteri
  senza gli spazi in testa e in coda. Senza, o più corto: `422
  invalid_request` «A super like needs a comment of at least 2
  characters.»; il resto come un commento (troppo lungo, caratteri di
  controllo: gli stessi messaggi), e uno negativo `422 comment_rejected`
  con `reason`, l'avviso di ADR-0176. Un commento con un altro tipo: `422
  invalid_request` «Only a super like comes with a comment.». In ogni
  rifiuto non si tiene niente, e la reazione di prima resta.
- **Super like e commento si tengono insieme**, nella stessa transazione:
  la risposta porta in `comment` il `Comment` nuovo, che compare anche in
  `GET /drawings/{id}/comments`. Un super like chiesto quando c'è già (un
  nuovo tentativo dopo una risposta persa) non cambia niente: `comment`
  è `null`, e il commento resta uno. **Dopo sono separati**: cambiare o
  togliere il super like lascia il commento; cancellare il commento
  (`DELETE /comments/{id}`) lascia il super like.
- **Il `DELETE`** toglie la propria reazione; senza, non cambia niente.
- **Limiti per account**: al più 30 cambi al minuto (`PUT` e `DELETE`),
  oltre `429 too_many_requests` «Too many reactions in a minute: wait a
  moment and try again.»; un super like conta anche nei 10 commenti al
  minuto («Too many comments in a minute: …»). Con `Retry-After` in
  secondi, per processo come gli altri limiti.
- **Un disegno che non si vede** (non proprio e non per chi chiede, o un
  id che non c'è o che non è un UUID): `404 http_error` «No drawing with
  this id.», per leggere, lasciare e togliere. Visto da meno persone, le
  reazioni restano e le vede solo chi vede ancora il disegno.
- **Cancellare** la corsa (e quindi il disegno) cancella le sue reazioni;
  cancellare un account cancella quelle che ha lasciato, ovunque.
- **Un'API precedente** non ha questi endpoint: `404 http_error`, e l'app
  non mostra le reazioni.

### Feed (TASK-118, ADR-0227)

Il feed dei disegni pubblicati, letto da chi ha un account: una pagina
alla volta, dei disegni che chi chiede **può vedere** (la stessa domanda
del profilo, `drawings.shown_sql`). Vuole il token: senza, `401
not_signed_in`; senza database, `503 accounts_unavailable`. Tipi in
`shared-types` (`FeedPost`, `FeedPage`, `FEED_PAGE_SIZE`, `FEED_NEAR_M`),
esempio in `fixtures/feed.json`; il codice in `feed.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /feed?limit=20&cursor=…&lat=…&lon=…` | una pagina dei disegni che chi chiede può vedere | `200` `FeedPage` |
| `GET /feed?filter=all&limit=20&cursor=…` | la scheda «All» (TASK-362, ADR-0308) | `200` `FeedPage` |
| `GET /feed?filter=following&limit=20&cursor=…` | la scheda «Following» | `200` `FollowingFeedPage` |

- **Le schede** (TASK-362, ADR-0308): con `filter` l'ordine è solo
  `published_at`, dal più recente, senza gruppi; `lat` e `lon` non contano.
  `all` sono i disegni per `everyone`, anche i propri. `following` sono i
  propri e quelli di chi si segue con la richiesta accettata, `everyone` e
  `followers`; il corpo ha in più `follows_anyone`, vero se chi chiede segue
  almeno una persona (`fixtures/feed-following.json`). Con `filter` la pagina
  ripete la sua scheda in `filter`: un'API di prima ignora il parametro e non
  lo manda, e l'app mostra allora il feed senza schede. Blocchi e disegni
  nascosti restano fuori come sempre. Un altro valore: `422`. **Senza `filter`
  tutto resta come sotto**, per le app già installate: per loro valgono i tre
  gruppi e i vicini.
- **L'ordine** (scelta dell'utente del 2026-10-07: «ok va bene questo
  semplice»): tre gruppi, uno dopo l'altro: **i propri**, poi quelli di
  **chi si segue** con la richiesta accettata («Follow», sopra), poi
  **gli altri**; dentro ogni gruppo dal più recente per `published_at`
  (l'ultima pubblicazione, non l'inizio della corsa), a parità l'id.
  Nessun filtro e nessun'altra classifica.
- **Chi vede cosa**: `everyone` lo vedono tutti; `followers` chi segue il
  proprietario con la richiesta accettata, e il proprietario; `only_me`
  **nessuno, nemmeno il proprietario**: il feed è ciò che è pubblicato.
  Una corsa senza disegno non c'è. Tornato `only_me`, o cancellata la
  corsa, il disegno sparisce subito; smettere di seguire toglie subito i
  `followers`.
- **Un post** è il `Drawing` dell'elenco del profilo («Drawings», sopra:
  `track_preview` di al più 64 punti della traccia tagliata, mai la
  traccia intera, mai il percorso pianificato) più **`author`**
  (`public_id` e `username`, mai l'email). Per aprirlo intero, con le sue
  reazioni e i suoi commenti, `GET /drawings/{id}`.
- **Cosa conta la scheda** (TASK-355 parte B), in ogni post di `GET /feed`,
  con e senza `filter` (`fixtures/feed-counts.json`, tipi `FeedAuthor` e
  `FeedReactions`):
  - `author.photo`: dove si legge la foto dell'autore,
    `/users/{public_id}/photo?v=…`, o `null` senza foto. L'indirizzo cambia
    quando cambia la foto, così il telefono la legge una volta e la tiene;
    nella pagina non viaggia l'immagine (sarebbero fino a 20 JPEG in
    base64);
  - `reactions`: `{ "total", "mine" }`, quante reazioni ha il post e quella
    di chi chiede (`null` se non ne ha lasciata), contate come
    `GET /drawings/{id}/reactions`;
  - `comments`: quanti commenti e risposte legge chi chiede, come `total` di
    `GET /drawings/{id}/comments`.

  Un blocco toglie dai conteggi, nei due sensi; un commento nascosto conta
  solo per chi l'ha scritto, come negli elenchi. Due query per pagina,
  non due per post. La ricerca, le gare e le stazioni danno i post senza
  questi campi, come un'API di prima: l'app chiede allora i conteggi a ogni
  scheda, come prima.
- **`GET /users/{public_id}/photo`** (TASK-355 parte B, `avatars.py`): la foto
  di un iscritto, un JPEG quadrato da 128 px, `Cache-Control: private,
  max-age=86400`. Vuole il token (`401`); a chi è separato da un blocco o per
  un account nascosto, a un iscritto senza foto e a un id che non c'è,
  `404 http_error` «This member has no picture here.». Il parametro `v` è
  solo la versione per la cache. Con **`side=256`** (TASK-556, ADR-0440) dà
  la foto salvata così com'è, 256 px, con gli stessi controlli, lo stesso
  `404` e lo stesso `Cache-Control`: è l'indirizzo di `photo_url` del
  profilo. Senza `side`, o con un altro valore, la foto da 128 px.
- **I vicini**: con `lat` e `lon`, dove sta il telefono (l'app li manda con
  due decimali, circa 1 km: TASK-356), il terzo gruppo
  tiene solo i disegni la cui traccia tagliata passa entro **50 km**
  (`FEED_NEAR_M`; `ST_DWithin` in geografia) dal punto; i propri e quelli
  di chi si segue ci sono ovunque siano. **Senza il punto, niente è
  lontano**: il terzo gruppo è di tutti. Uno solo dei due: `422
  invalid_request` «Say where the phone is with both lat and lon, or
  with neither.»; fuori dalla terra, `422`.
- **Le pagine**: `limit` da 1 a 50, 20 se non detto; `next` è il
  `cursor` della pagina dopo, `null` all'ultima. Il cursore è
  `gruppo-microsecondi-id` (`^[0-2]-\d{1,17}-[0-9a-f]{32}$`; un altro,
  `422`): la pagina dopo riparte da lì, nel gruppo e sotto il momento. Un
  disegno pubblicato **fra due pagine** va in cima al suo gruppo, sopra il
  cursore: la pagina dopo **non ripete e non salta** nessuno; il nuovo si
  vede alla lettura dopo, dall'alto. L'app manda lo stesso punto a ogni
  pagina di una lettura. Chi comincia a seguire qualcuno fra due pagine
  sposta i suoi disegni di gruppo, e può rivederli o perderli fino alla
  lettura dopo: accettato, è il prezzo del cursore semplice.
- **Il peso**: una pagina di 20 disegni da 21 km, ognuno con una
  descrizione di 500 caratteri e due tag, sta sotto i 200 kB
  (`tests/test_feed.py`): nell'elenco viaggia l'anteprima, non la traccia.
- **Un'API precedente** non ha l'endpoint (`404 http_error`): l'app
  mostra i disegni d'esempio.

### MuW routes (TASK-365, ADR-0310)

I percorsi disegnati da MuW per il Feed: percorsi, non corse. Nessun token: non
dicono nulla di chi chiede. Tipi in `shared-types` (`MuwRoute`, `MuwRoutesPage`,
`MuwRouteDetail`), esempi in `fixtures/muw-routes.json` e `muw-route.json`; il
codice in `muw_routes.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /muw-routes` | tutti, per `id`, ognuno con un'anteprima di al più 64 punti | `200` `MuwRoutesPage` |
| `GET /muw-routes/{id}` | uno intero (`points`, `on_foot`, `license`) | `200` `MuwRouteDetail`, o `404 http_error` |

- **Fuori da `GET /feed`**, che non cambia: un'app già pubblicata non li chiede.
  Un'API precedente non ha l'endpoint (`404`): la nuova app non mostra nulla di
  più.
- **Da file**: `catalog/muw_routes/<id>.json`, nella forma di `muw-route.json`,
  letti all'avvio; un file nuovo vuole un riavvio dell'API. Senza cartella
  l'elenco è vuoto. **Ci entrano solo le bozze che l'utente ha approvato**, ed è
  contenuto pubblicato: sul server solo col suo sì.
- **Un file con un campo in più o in meno è lasciato fuori**, e detto nel log:
  così un tempo, un passo o una persona non entrano. Lasciato fuori anche senza
  attribuzione a OpenStreetMap, con un titolo mancante in una delle cinque lingue
  o con un nome che non è il suo `id`.
- **Cosa disegna** (per aprirlo e partire): `shape`, oppure `word` con `style`,
  e nel percorso intero `outline` quando la figura non è nel catalogo, come i
  file dei contorni del motore. Un file senza questi campi si legge lo stesso,
  con `null`, ma l'app non lo apre. La linea che si apre e si corre è sempre
  quella del file: la figura non la fa ripianificare.
- **`climb_m` è una stima** da tessere di elevazione, non una misura: nessuno ha
  pedalato questi percorsi. La somiglianza non si manda.

### Style (TASK-384, ADR-0326)

I post di MuW Style: una foto generata con l'AI e i puntini dei capi, ognuno
con il suo prodotto e «Shop» (`STYLE.md`). Nessun token: non dicono nulla di
chi chiede. Tipi in `shared-types` (`StylePost`, `StylePage`, `StyleTag`,
`StyleShop`), esempi in `fixtures/style-post.json` e `style-page.json`; il
codice in `style_posts.py`, `style_links.py` e `style_import.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /style?theme=&gender=&before=&limit=` | i post usciti, dal più recente; `limit` 1–50, 20 di base | `200` `StylePage` |
| `GET /style/{id}` | uno | `200` `StylePost`, o `404 http_error` |
| `GET /style/{id}/image` | la sua foto | `200` `image/jpeg`, o `404` |
| `POST /style/tags/{id}/open` | un prodotto aperto | `204`, o `404` |
| `POST /style/tags/{id}/shop` | «Shop» toccato: cosa aprire nel browser | `200` `StyleShop`, o `404` |

- **Fuori da `GET /feed`**, che non cambia: un'app già pubblicata non li
  chiede. Un'API precedente risponde `404`: l'app non mostra nulla di più.
  Senza il database, `503`.
- **Si vede un post** da `publish_at`, finché non è nascosto, e solo con
  almeno un puntino di un prodotto ancora venduto (`active`). Le pagine
  vanno avanti con `before`, l'`id` dell'ultimo; `null` alla fine.
- **Un prezzo letto più di 7 giorni prima non si dice**: `price_eur` e
  `price_seen_on` sono `null`, e l'app scrive «Vedi il prezzo».
- **«Shop»** risponde la pagina del negozio, o il deep link di Awin quando il
  server ha `SHAPEROUTE_AWIN_PUBLISHER_ID` e l'id del negozio in
  `SHAPEROUTE_AWIN_ADVERTISERS`. La pagina è sempre di un sito del negozio
  (`style_links.RETAILER_HOSTS`): una riga con un altro indirizzo è `404`.
- **I conteggi** (`open`, `shop`) sono un numero in più per puntino e per
  giorno, e nient'altro: nessun account, indirizzo o telefono. Oltre 120
  tocchi in un'ora da uno stesso indirizzo, contati solo in memoria, un
  tocco ha la sua risposta ma non si conta.
- **I post si caricano** con `python -m shaperoute_api.style_import
  MS-001.json MS-001.jpg`, solo dopo il sì dell'utente: il file ha la forma
  di `tests/fixtures/style/MS-001.json`, un campo in più o in meno è un
  errore, e un post già caricato non si sovrascrive. `--hide MS-001` lo
  nasconde.

### Outfit tags (TASK-394, ADR-0333)

I capi che un iscritto segna sulle foto dei suoi post: tipo, marca, e se
vuole modello e link al negozio; chi vede la foto tocca un capo e apre il
negozio nel browser. Token richiesto: senza, `401 not_signed_in`; senza
database, `503`. Tipi in `shared-types` (`OutfitTag`, `OutfitTagRequest`,
`OutfitTagsRequest`, `OutfitTags`, `OutfitShop`, `OUTFIT_ITEMS`,
`OUTFIT_TAG_REASONS` e i limiti), esempio in
`fixtures/outfit-tags-request.json`; il codice in `outfit_tags.py`,
`outfit_links.py` e `web_risk.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PUT /me/activities/{key}/drawing/photos/{n}/tags` | tutti i capi della foto `n`, in ordine | `200` `OutfitTags`, come li vede il proprietario |
| `POST /outfit-tags/{id}/open` | un capo aperto | `204`, o `404` |
| `POST /outfit-tags/{id}/shop` | «Shop» toccato: il link da aprire, controllato di nuovo | `200` `OutfitShop` |

- **La lista intera**: un capo mandato con il suo `id` resta, cambiato, con
  i suoi conteggi (e nascosto, se lo era); uno che manca si toglie con i
  suoi; uno senza `id` è nuovo. `[]` li toglie tutti. Un `id` che non è di
  questa foto, o due volte: `422 invalid_request`. Al più **5 per foto e
  10 per post**.
- **Da un attrezzo** (TASK-486 parte F, ADR-0393): un capo può portare
  `gear_id`, un attrezzo di chi tagga (se no `422 invalid_request`);
  l'app ne prende tipo, marca e modello, e il pallino apre l'attrezzo. Un
  capo mandato col suo `id` e senza il campo (un'app di prima) tiene il
  `gear_id` che aveva; `null` lo toglie. Nelle foto `gear_id` arriva a chi
  vedrebbe l'attrezzo (`gear.py`): agli altri mai uno «Hide from profile»
  o nascosto dopo una segnalazione, e allora è `null`. Cancellato
  l'attrezzo, il capo resta senza legame. Test in `test_outfit_gear.py`.
- **Solo dove stanno le foto**: la corsa del proprietario, con il disegno
  visto da altri (`409` mentre è `only_me`, come per le foto), e una foto
  già mandata in quel posto (`404` «No photo in this place: send the photo
  first.»: l'app manda prima la foto, poi i suoi capi). Una corsa che non
  c'è o di un altro: `404`.
- **I campi**: `x` e `y` fra 0 e 1 dall'angolo in alto a sinistra; `item`
  da `OUTFIT_ITEMS` (`shoes`, `top`, `jacket`, `shorts`, `tights`, `socks`,
  `cap`, `glasses`, `watch`, `backpack`, `other`); `brand` obbligatoria, al
  più 40 caratteri; `product_name` (il modello) e `url` facoltativi, 80 e
  1000 caratteri. Spazi intorno tolti; vuoti valgono `null`; un carattere
  di controllo o una marca vuota: `422 invalid_request`.
- **Rifiutati con `422 outfit_tag_rejected`** e un `reason`, che l'app dice
  con le sue parole: `not_https` (non `https`, con utente, password o
  porta, un indirizzo IP, un nome senza dominio), `shortened` (un
  accorciatore o un rimando: bit.ly, t.co, amzn.to, linktr.ee, i rimandi di
  Instagram, Facebook e delle reti affiliate…, `outfit_links.SHORTENERS`),
  `blocked` (un dominio dell'elenco dei bloccati, o un link che Web Risk
  dà per pericoloso, o non controllabile), `link_in_text` (un indirizzo
  scritto nella marca o nel modello: il link ha il suo campo), `words` (il
  filtro dei commenti), `too_many_on_photo`, `too_many_in_post`.
- **Il link si pulisce**: via il frammento e i parametri noti di
  tracciamento e di affiliazione (`utm_*`, `fbclid`, `gclid`, quelli di
  Awin, Impact, CJ, `ref`…; su Amazon anche `tag`, `linkCode`, `ascsubtag`
  e simili, `outfit_links.TRACKING`); il resto della query resta com'è
  scritto. L'host si tiene in ASCII (punycode). **Il server non visita mai
  il link.**
- **`store`** è ciò che «Shop on {store}» nomina: il negozio per i siti di
  Style (`Zalando`), altrimenti l'host senza `www.` (`nike.com`). Un'etichetta
  con lettere non latine resta in punycode (`xn--…`): un sito che ne imita
  un altro non si traveste.
- **Chi li vede**: i capi arrivano dentro ogni foto, in `outfit_tags`, a
  chi vede la foto (`GET /drawings/{id}`, il Feed, i profili, la ricerca, i
  concorsi, «My activities»). **Solo il proprietario** ha `url`, `hidden`
  vero e i totali `opens` e `shops` (la somma dei giorni, scelta 5); agli
  altri `url`, `opens` e `shops` sono `null`, e il link lo chiedono a
  `/shop`. Un'app vecchia ignora il campo; `X-MuW-Reads` non cambia: i capi
  stanno nelle foto di disegni già filtrati.
- **Il capo segue la foto**: un nuovo ordine delle foto non lo tocca; una
  foto **sostituita** (un JPEG diverso nello stesso posto) o tolta perde i
  suoi capi, e così un disegno tornato `only_me`. La stessa foto rimandata
  dall'app li tiene.
- **«Shop»** controlla il link di nuovo: un dominio bloccato dopo, o un
  link che Web Risk ha messo in lista dopo, risponde `{"url": null}` e non
  si conta («This link isn't available.»); senza link, lo stesso.
  `open` e `shop` di chi non vede il capo: `404`, come per un id che non
  c'è.
- **I conteggi** come in Style: uno in più per capo e per giorno
  (`outfit_tag_clicks`), nient'altro, nessun account, indirizzo o
  telefono; oltre 120 tocchi in un'ora da uno stesso indirizzo, un tocco ha
  la sua risposta ma non si conta. **I tocchi del proprietario non si
  contano**, anche se un'app li mandasse.
- **Web Risk** (`web_risk.py`), nella forma «Update API»: il server tiene in
  memoria i prefissi delle impronte SHA-256 di tre liste di Google
  (`MALWARE`, `SOCIAL_ENGINEERING`, `UNWANTED_SOFTWARE`) e chiede a Google
  solo quando l'impronta di un link comincia con uno di loro, mandando il
  prefisso: **mai il link**, né chi lo mette o lo apre. Le liste si
  aggiornano in un thread quando Google dice; la chiave è
  `SHAPEROUTE_WEB_RISK_KEY` nel `.env` del server e va in un'intestazione,
  mai in un indirizzo né in un log. **Senza la chiave**, con liste non
  aggiornate da 24 ore o con Google che non risponde, si aprono solo i
  negozi di Style (`style_links.RETAILER_HOSTS`): un link non passa mai
  senza controllo.
- **L'elenco dei bloccati** è `outfit_blocked_domains`: un dominio blocca
  anche tutti gli host sotto di lui. Si aggiunge a mano, dopo una
  segnalazione, sul server:
  `INSERT INTO outfit_blocked_domains (domain, note) VALUES ('example.com',
  'spam, report of 2026-11-05');` (minuscolo, ASCII, senza `www.` se vale
  per tutto il sito). Vale dal salvataggio e dal «Shop» successivi.
- **Segnalare un capo**: `POST /reports` con `kind` `outfit_tag` e l'`id`
  del capo («Block and report»); «Hide» nell'email nasconde **solo quel
  capo** (`drawing_outfit_tags.hidden_at`): il proprietario lo vede ancora,
  con `hidden` vero, e cambiarlo non lo rimostra.

### Gym (TASK-385, ADR-0327)

Un allenamento in palestra: una corsa dell'attività `gym` **senza traccia**,
con le sue serie. Token richiesto; tipi in `shared-types/src/gym.ts`
(`GymSessionRequest`, `GymSession`, `GymSet`, `GymExercises`, `GymLevel`), esempio in
`fixtures/gym-session.json`, catalogo degli esercizi in
`fixtures/gym-exercises.json` (lo stesso di `gym_catalog.py` e di
`docs/sports/gym.md`); il codice in `gym_sessions.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PUT /me/gym-sessions/{key}` | salva l'allenamento: inizio, fine, pause, recuperi sommati, serie | `201` `GymSession` la prima volta, poi `200` com'era; `409` se la chiave è di una corsa |
| `GET /me/gym-sessions/{key}` | l'allenamento del suo proprietario | `200` `GymSession`, o `404` |
| `PUT /me/gym-sessions/{key}/show-exercises` | `{"show": false}`: il post non mostra gli esercizi | `204`, o `404` |
| `GET /drawings/{id}/exercises` | gli esercizi del post, per chi vede il disegno | `200` `GymExercises`, o `404` |

- **Il tempo lo conta il server**: da `started_at` a `ended_at` meno le
  pause (sovrapposte contate una volta); i recuperi restano dentro. Un
  allenamento dura al più 24 ore; serie e pause stanno dentro di lui
  (`at_s`, `from_s`, `to_s` in secondi dall'inizio). Fino a 500 serie.
- **Una serie ha solo i campi del suo tipo**: `load` `reps` e `load_kg`
  (per mano col manubrio), `bodyweight` `reps` e, se c'è, `load_kg` della
  zavorra, `timed` `duration_s`, `cardio` `duration_s` e quello che la sua
  macchina mostra (`distance_m`, `speed_kmh`, `incline_pct`, `level`,
  `floors`, come dice il catalogo). Un esercizio del catalogo ha
  `exercise`, uno scritto da chi si allena ha `name` (1–40 caratteri): mai
  tutti e due. Un campo in più, un tipo diverso da quello del catalogo o
  una chiave che il catalogo non ha sono `422`. Le risposte lasciano fuori
  i campi vuoti.
- **Pubblicato come ogni corsa**, con `PUT /me/activities/{key}/drawing`:
  senza linea (`track: []`, `track_preview: []`). Il disegno non cambia
  una corsa in un allenamento in palestra né il contrario (`422`).
- **Solo a chi lo sa leggere**: `GET /me/activities`, il Feed, la ricerca,
  i profili, `GET /drawings/{id}` e `GET /drawings/{id}/exercises` lo
  mostrano solo con `X-MuW-Reads` che dice `gym` e `trackless`; senza,
  come se non ci fosse (`404` sul dettaglio).
- **Gli esercizi del post** si vedono finché il proprietario non li
  nasconde («Show exercises»); il proprietario li vede sempre. Un disegno
  che l'altro non vede è `404`, come uno che non c'è.
- **I livelli raggiunti per primi** (parte E): `GymExercises.new_levels`,
  i `GymLevel` che questo allenamento supera rispetto agli allenamenti dello
  stesso account cominciati prima (anche quelli salvati dopo); prima il
  livello più alto; `[]` senza. Con gli esercizi: nascosti loro, nascosti
  anche i livelli.
- **Da Apple Salute, senza esercizi** (TASK-672 parte S, ADR-0489):
  `"source": "file"` nella richiesta, per un allenamento che un'altra app o
  un orologio ha scritto in Apple Salute (esempio
  `fixtures/gym-session-health.json`). Nessuna serie, nessuna pausa, `rests`
  e `rest_s` a zero, niente `plan` né `stretch` (altrimenti `422`); il
  battito sì; la fine non oltre adesso più 5 minuti (`422` «A workout of
  another app ends before now.»): è già finito quando si aggiunge. Resta
  fuori da livelli e classifica come ogni importata, e l'app scrive
  «Imported».
- **Scritto a mano** (TASK-484, ADR-0395): `"source": "manual"` nella
  richiesta, per un allenamento già fatto scritto dal «+» del Feed
  (esempio `fixtures/gym-session-manual.json`). Vuole almeno una serie,
  tutte `live: false`, nessuna pausa, `rests` e `rest_s` a zero, niente
  `plan` (altrimenti `422`), e una fine non oltre adesso più il margine
  dell'orologio di ogni corsa (un giorno): oltre, `422` «A workout written
  by hand ends before now.». Senza `source` è `muw`, come prima. `GymSession`
  risponde sempre con `source`; le risposte di «My activities», del Feed e
  dei disegni lo dicono come per un file (le app mostrano «Imported» per
  ogni valore diverso da `muw`). Non raggiunge livelli (`new_levels` `[]`,
  profilo invariato) e resta fuori da classifica, badge, concorso e gioco,
  che leggono solo `muw`. `PUT /me/activities/{key}` rifiuta `manual`
  (`422`).
- **Il battito** (parte G, ADR-0327 punto 7): la richiesta può portare
  `heart_avg_bpm` e `heart_max_bpm`, quello che un orologio ha scritto in
  Apple Salute durante l'allenamento (tutti e due o nessuno, da 30 a 230, la
  media non sopra il massimo, mai su uno scritto a mano: altrimenti `422`), e
  `heart_shown` («Show heart rate», vero se manca). Vanno nelle colonne di
  `runs` della migrazione 0061, come per il nuoto; esempio
  `fixtures/gym-session-heart.json`. `GymSession` li risponde tutti e tre
  solo con il battito. `GymExercises` porta media e massimo quando il
  proprietario lo mostra, e sempre al proprietario; altrimenti li lascia
  fuori. Arriva con gli esercizi: nascosti loro, l'endpoint è `404` e il
  battito non si vede (deciso dall'agente su delega dell'utente, come le kcal
  della scelta 17). Un'app di prima non li manda; un server di prima risponde
  `422` a un'app che li manda (`extra="forbid"`): prima il server.
- **Lo stretching dopo l'allenamento** (TASK-466 C1, «ADR-0378, aggiunta C
  ed E»; migrazione 0089): la richiesta può portare `stretch`, la routine
  fatta alla fine («Remember to stretch», poi «After gym»): `routine` (la
  chiave sul telefono, `^[A-Za-z0-9_]{1,40}$`), `minutes` 1–60,
  `duration_s` (i secondi senza le pause, al più quattro ore) ed
  `exercises` 0–100, i limiti di una sessione di stretching (TASK-475).
  Mai su uno scritto a mano; un campo in più o fuori dai limiti è `422`.
  Mandato di nuovo, l'allenamento resta com'era, stretching compreso.
  `GymSession` e `GymExercises` lo rispondono solo se c'è: nel post si
  vede con gli esercizi (nascosti loro, lo vede solo il proprietario).
  Senza, la risposta è identica byte per byte a quella di prima. Si
  cancella con l'allenamento. Tipo `GymStretch` in `shared-types/src/gym.ts`,
  esempio `fixtures/gym-session-stretch.json`, test in `test_gym_stretch.py`.
  Un server di prima risponde `422` a un'app che lo manda: prima il server.
- **Le serie di riscaldamento** (TASK-623 B1, ADR-0484; migrazione 0132,
  colonna `gym_sets.warmup`): una serie può portare `"warmup": true`, segnata
  con «Warm-up» prima delle serie di un esercizio col bilanciere. Solo su una
  serie `load` (altrimenti `422`); `false` vale come assente. Si salva e si
  vede con l'allenamento (`GymSession`, `GymExercises`, le serie della
  cronologia), ma non conta per record e punti della cronologia
  (`gym_history.py`), livelli e `new_levels` (`gym_levels.py`) né per la
  classifica (`gym_leaderboard.py`). Le risposte la portano solo quando è
  vera: senza, sono identiche a quelle di prima. Esempio
  `fixtures/gym-session-warmup.json`, test in `test_gym_warmup.py`. Un
  server di prima risponde `422` a un'app che la manda: prima il server.
- **`GET /gym/leaderboard?exercise=&month=`** (parte F, ADR-0327
  precisazione F): la classifica mensile di un esercizio del catalogo con
  una scala (`404` `unknown_exercise` per gli altri), in un mese di
  calendario di Roma (`YYYY-MM`, questo se manca; `422` se non è un mese).
  Una riga per persona, la sua serie migliore: solo serie `live`, sotto il
  tetto, di allenamenti cominciati e pubblicati nel mese, per tutti, con
  gli esercizi mostrati, non nascosti dalla moderazione né di un account
  nascosto. Il valore come i livelli (`measure`); a pari valore la serie
  segnata prima. `rows` i primi 50, `mine` chi chiede ovunque sia (`null`
  se non c'è), `people` quanti sono in tutto. Una riga tenuta lontana da
  un blocco manca, le altre tengono il loro `rank`. Si segnala il post
  (`drawing_id`, segnalazione `drawing`). Vuole il token. Esempio
  `fixtures/gym-leaderboard.json`; `gym_leaderboard.py`.
- **`GET /me/gym-calendar?tz=&month=`** (TASK-411 B, ADR-0341): gli
  allenamenti del proprietario in un mese di calendario sul fuso `tz` del
  telefono (nome IANA, `422` se no; `YYYY-MM`, questo se manca). Solo i
  giorni con un allenamento: inizio, tempo, post se c'è, nome della scheda
  (parte C); `count`, `duration_s`, `last` (l'ultimo di sempre) e
  `skipped` (i giorni di una scheda passati senza di lei, parte C). Vuole il
  token. Esempio `fixtures/gym-calendar.json`; `gym_calendar.py`.
- **`GET /me/gym-history?exercise=` o `?name=`** (TASK-483 A, ADR-0392):
  lo storico di un esercizio, **solo le serie di chi chiede**, anche quelle
  segnate dopo «Stop» e quelle di un allenamento scritto a mano. Un
  esercizio del catalogo per `exercise` (`404` `unknown_exercise` se il
  catalogo non lo ha), uno col nome libero per `name`, uguale senza badare a
  maiuscole, spazi in testa e in coda e spazi doppi; tutti e due o nessuno
  sono `422`. `kind` e `measure` dicono cosa legge un punto: per un carico
  `estimated_1rm_kg` (Epley, kg × (1 + ripetizioni / 30), il peso stesso
  per una ripetizione, solo da serie di al più 12 ripetizioni; senza
  serie così il peso più alto, con `estimated: false`), a corpo libero
  `reps`, a tempo `duration_s`, il cardio `distance_m` se la macchina la
  mostra, altrimenti `duration_s`. `points` un punto per allenamento, il
  più vecchio prima, su tutto lo storico, con `record` quando supera ogni
  punto prima; `records` i record del tipo (`best_estimate_kg`,
  `heaviest_kg`, `most_reps`, `best_volume_kg`, `longest_s`,
  `farthest_m`), il primo a raggiungerli li tiene; `workouts` gli
  allenamenti con le serie di quell'esercizio, il più recente prima, a
  pagine di `limit` (20, al più 100) e `before` (la chiave di `next`;
  `404` `unknown_workout` se non è nello storico). I campi vuoti mancano,
  come nelle serie. Vuole il token. Esempio `fixtures/gym-history.json`;
  `gym_history.py`, tipi in `shared-types/src/gymHistory.ts`.
- **`GET /me/gym-plans`, `PUT /me/gym-plans/{key}`, `DELETE
  /me/gym-plans/{key}`** (TASK-411 C, ADR-0341): le schede del
  proprietario, nel loro ordine; la chiave la sceglie il telefono (`201`
  la prima volta, poi `200`); una mandata più vecchia (`updated_at`) di
  quella tenuta non la sostituisce; eliminare è `204` anche se non c'è; al
  massimo 20 (`422`). Un esercizio: `exercise` o `name`, `kind`, `sets`
  1–20 e i valori obiettivo del suo tipo, facoltativi. Un esercizio può
  avere `group` (TASK-613, ADR-0483), la superserie o il circuito di cui fa
  parte: `n` (1–15, quale gruppo della lista), `kind` (`superset` di 2–3
  esercizi, `circuit` di 3–10), `change_s` facoltativo 0–120 (il cambio fra
  le stazioni, solo del circuito) e `rest_s` facoltativo 10–600 (il
  recupero a fine giro); uguale su ogni esercizio del gruppo, che sono
  consecutivi nella loro lista (la scheda, un giorno di `program`, un piano
  pubblicato) e hanno lo stesso `sets`, i giri; altrimenti `422`. Senza
  gruppo il campo manca. Un'app di prima legge la scheda e fa gli esercizi
  in ordine. `PUT
  /me/gym-sessions/{key}` accetta `plan`, la chiave della scheda seguita.
  Esempio `fixtures/gym-plans.json`; `gym_plans.py`. Una scheda fatta con
  la guida (TASK-433, migrazione 0066) ha `program`: `goal` facoltativo
  (`muscle`, `strength`, `tone`, `fit`), `starts_on` (`YYYY-MM-DD`, le
  settimane contano dal suo lunedì), `weeks` 1–24, `mode` (`load`, `reps`,
  `alternate`, `same`), `step_kg` 0–20, `rest_s` facoltativo 10–600,
  `sessions` (la prima settimana: 1–7 allenamenti `{day, name, items}`, un
  giorno una volta) e `custom` (le settimane scritte a mano, `{week,
  sessions}`, dalla 2 a `weeks`, ognuna una volta); al massimo 300 esercizi
  in tutto. Con `program` i `days` tenuti sono quelli dei suoi allenamenti;
  `program: null` la riporta a una scheda di un allenamento; un `PUT` senza
  `program` (un'app di prima) lo lascia com'era. I valori di ogni settimana
  li calcola il telefono; l'API sa solo quali giorni sono in programma (il
  calendario). Un giorno di corsa (TASK-433 C, ADR-0363) ha `run` e nessun esercizio:
  `kind` (`easy`, `intervals`, `long`), per `easy` e `long` `distance_m`
  (100–100 000) o `duration_s` (60 s–6 h), per `intervals` `reps` (1–50) e
  `rep_m` (50–5000) o `rep_s` (10–1800); nel calendario è fatto se quel
  giorno c'è una corsa (`running`). Il programma può avere `runner`
  (TASK-452, ADR-0369): `pace_10k_s` 180–900 (il ritmo sui 10 km, in
  secondi al km) e il lungo, `long_m` (1–60 km) o `long_s` (10 min–6 h); i
  ritmi li calcola il telefono. Il programma può avere `adapt` (TASK-488,
  ADR-0396), la scheda che si adatta a com'è andata: `off` (spenta dal suo
  proprietario) e `days`, al più uno per giorno della settimana: `day`
  (1–7), `steps` (−24…24, i passi in più o in meno di quelli del modo,
  che il telefono somma a ogni settimana di quel giorno), `hard` (0–2, i
  «Duro» di fila) e `last` (`easy`, `right`, `hard`, l'ultima risposta);
  un giorno senza allenamento nel programma perde le sue risposte invece di
  far rifiutare la scheda. Un giorno fuori di un altro sport
  (TASK-461 B e C, ADR-0371) ha `outing` e né esercizi né `run`: `sport`
  (`walk`, `hike`, `bike`, `gravel`, `mtb`, `swim`, `paddle`; la corsa resta
  `run`), `kind` (`easy`, `intervals`, `long`; `brisk`, il passo svelto, solo
  a piedi; `climb`, la salita di un hike), i campi di una corsa
  (`distance_m` fino a 300 km in bici, 100 km a piedi o in canoa, 10 km a
  nuoto; `duration_s` 60 s–12 h; `reps`, `rep_m` 25–5000, `rep_s`), a piedi
  `climb_m` (50–5000, obbligatorio per `climb`), un nuoto `pool` (vasca
  `true`, acque libere `false`); nel calendario è fatto se quel giorno c'è
  un'attività del suo sport (`walking`, `hiking`, `cycling`, `gravel_biking`,
  `mountain_biking`, `swimming`, `paddling`). Il programma può avere
  `target`: `sport` (anche `run`), `distance_m` (500 m–300 km) o, per
  `hike`, `climb_m` (100–5000), `on` facoltativo (`YYYY-MM-DD`); con un
  obiettivo `weeks` arriva a 24. Un'app di prima non mostra «Today» in un
  giorno fuori (non ha né corsa né esercizi), ne mostra il nome nella lista
  e, salvando di nuovo la scheda, tiene `outing` e `target`. Il programma
  può avere `shapes` (TASK-600, ADR-0466), una forma per ogni corsa: il
  nome della tabella da cui il telefono ricava la forma di ogni giorno
  (oggi solo `"v1"`; un altro valore è `422`). Resta solo con un `target`
  di corsa da 5000, 10 000 o 21 097 m; con un altro obiettivo, o senza, il
  campo cade e la scheda si tiene. Un'app di prima non lo manda: salvando
  di nuovo la scheda la lascia senza forme, con le stesse distanze. Una
  scheda pubblicata nel Feed tiene `shapes`.
- **Fuori per costruzione**: niente record personali, gioco delle forme,
  GPX, Strava (`POST /me/activities/{key}/strava` è `422`, non ha una
  traccia da caricare). `PUT /me/activities/{key}` con `activity: "gym"`
  è `422`: un allenamento in palestra si salva solo qui.
- Cancellare la corsa (`DELETE /me/activities/{key}`) o l'account cancella
  le serie. Senza il database, `503`.

### Pool swim (TASK-400, ADR-0334)

Un nuoto in piscina: una corsa dell'attività `swimming` **senza traccia**,
con la vasca e le vasche. Token richiesto; tipi in
`shared-types/src/poolSwim.ts` (`PoolSwimRequest`, `PoolSwim`,
`PoolSwimFigures`), esempio in `fixtures/pool-swim.json`; il codice in
`pool_swims.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PUT /me/pool-swims/{key}` | salva il nuoto: inizio, fine, pause, vasca, vasche | `201` `PoolSwim` la prima volta, poi `200` com'era; `409` se la chiave è di una corsa |
| `GET /me/pool-swims/{key}` | il nuoto del suo proprietario | `200` `PoolSwim`, o `404` |
| `GET /drawings/{id}/pool-swim` | vasca e vasche del post, per chi vede il disegno; il battito se si vede | `200` `PoolSwimFigures`, o `404` |

- **Tempo e metri li conta il server**: il tempo da `started_at` a
  `ended_at` meno le pause (sovrapposte contate una volta), al più 24 ore;
  i metri sono `lengths` × `pool_length_m`, al metro. La vasca va da 10 a
  100 m e si tiene al centimetro (33,33 m); le vasche da 1 a 1000. Più
  veloce di 2,5 m/s è `422` (vasche o vasca scritte male).
- **Pubblicato come ogni corsa**, con `PUT /me/activities/{key}/drawing`:
  senza linea (`track: []`). Il disegno non gli cambia attività:
  `activity` diversa da `swimming` è `422`. Solo la piscina va come
  `swimming` senza traccia; ogni altra corsa senza traccia resta fra le
  attività senza traccia (`422` come prima).
- **Solo a chi lo sa leggere**: `X-MuW-Reads` deve dire `swimming`,
  `trackless` **e** `pool` (ADR-0334, punto 5). L'app di oggi, che dice
  `trackless` per la palestra ma non `pool`, non riceve un nuoto senza
  traccia: niente nel Feed, `404` sul dettaglio e su `/pool-swim`.
- Nessun punteggio di forma, nessun record di corsa, nessun luogo, niente
  Strava (una corsa senza traccia non si manda). Test in
  `test_pool_swims.py`.
- **Da Apple Salute** (TASK-672 parte S, ADR-0489): `"source": "file"`
  nella richiesta (esempio `fixtures/pool-swim-health.json`) per un nuoto
  che un'altra app o un orologio ha scritto in Apple Salute; senza `source`
  è `muw`. Nessuna pausa, fine non oltre adesso più 5 minuti (`422`).
  Vasca e vasche restano obbligatorie: la vasca è
  quella di Salute o quella scritta nel modulo, le vasche i metri diviso la
  vasca. Si salva come importata: `source` `file` sulla corsa.
- **Il battito** (TASK-409 parte B1, ADR-0334 precisazione D): il `PUT` può
  portare `heart_avg_bpm` e `heart_max_bpm` (tutti e due o nessuno, da 30 a
  230, il medio non sopra il massimo, se no `422`) e `heart_shown` («Show
  heart rate», `true` se manca), esempio in `fixtures/pool-swim-heart.json`.
  Si tengono sulla corsa (`runs.heart_*`), solo col primo `PUT`: un nuoto già
  salvato resta com'era. Il proprietario li riceve sempre; `GET
  /drawings/{id}/pool-swim` dà medio e massimo agli altri solo se
  `heart_shown`. Senza battito le risposte non hanno i campi, come prima.

### Match (TASK-552 parte B2, ADR-0436)

Una partita di calcio o calcetto, oltre alla sua corsa: la corsa si salva
prima, come ogni corsa con la sua traccia (`PUT /me/activities/{key}`,
attività `football` o `futsal`); la partita si tiene accanto. Token
richiesto; tipi in `shared-types/src/match.ts` (`MatchRequest`, `Match`),
esempio in `fixtures/match.json`; il codice in `matches.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PUT /me/matches/{key}` | salva la partita della corsa: formato, squadre, ruolo, risultato, tempi, tocchi | `201` `Match` la prima volta, poi `200` col nuovo al posto di quello di prima; `404` |
| `GET /me/matches/{key}` | la partita del suo proprietario | `200` `Match`, o `404` |

- **`404`** per una corsa che non c'è, non è del proprietario o non è di
  calcio o calcetto; anche per una corsa senza partita.
- **Rimandata la sostituisce**: il riepilogo di fine partita, o una
  correzione dopo.
- **`422`**:
  - il formato (`eleven`, `seven`) fuori dal calcio;
  - un ruolo dell'altro sport (calcio `goalkeeper`, `defender`,
    `midfielder`, `forward`; calcetto `goalkeeper`, `winger`, `pivot`,
    `universal`);
  - squadre vuote o oltre 60 caratteri (gli spazi intorno si tolgono);
  - risultato fuori da 0–99;
  - più di due tempi, un tempo all'indietro o oltre un'ora, il secondo
    prima della fine del primo, un tempo che finisce più di 120 s dopo
    l'ultimo punto della traccia;
  - un tocco fuori dal suo tempo, o con solo uno fra `half` e `second`;
  - gol più assist oltre i gol della squadra;
  - più di 2 gialli o di 1 rosso.
- **Tempi e tocchi**: `halves` in secondi dall'inizio della corsa
  (l'intervallo non è in nessuno dei due); un tocco `{kind, half, second}`
  ha i secondi dal fischio del suo tempo, oppure `half` e `second` nulli se
  aggiunto nel riepilogo con + / −. Il minuto («gol al 23'») lo fa l'app.
- Gli altri non la vedono ancora (il post della partita è nelle parti
  dopo); basket, tennis e padel allargano la tabella nelle parti D e H.
  Test in `test_matches.py`.

#### Il campo della partita (TASK-552 parte B5a)

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /pitches?lat=&lon=` | i campi da calcio di OpenStreetMap entro 400 m dal punto, dal più vicino | `200` `Pitches`; `503` `map_data_unavailable` se Overpass non risponde |

- Token richiesto. Un campo è `leisure=pitch` con `sport=soccer` o
  `futsal`, reso come il rettangolo più piccolo che contiene il suo
  contorno: quattro angoli `(lat, lon)` col lato lungo per primo,
  `length_m`, `width_m`, `distance_m` (0 dentro il campo). Lati fuori da
  15–130 m: lasciato fuori (un impianto intero disegnato come un campo).
  Tipi `Pitch`, `Pitches` in `match.ts`, esempio `fixtures/pitches.json`;
  il codice in `pitches.py`, la rotta nel router delle partite.
- **Overpass una volta per cella, mai una per persona**: celle di 0,01° ×
  0,01° (circa 1,1 × 0,8 km in Italia), chieste col margine di 400 m; la
  query contiene la cella e nient'altro. Una richiesta alla volta,
  `[timeout:10]`, 15 s di attesa al più. La risposta resta in
  `data/cache/pitches/{i}_{j}.json` per 30 giorni, anche vuota; con
  Overpass che sbaglia non si tiene niente e l'app passa ai due tocchi
  (parte B5c).
- La partita tiene il suo campo: `pitch` `{corners: [[lat, lon] ×4],
  source: "osm" | "taps"}` in `PUT` e `GET /me/matches/{key}` (esempio
  `fixtures/match-pitch.json`). **`422`** per angoli che non sono quattro,
  un lato fuori da 15–130 m o un angolo lontano più di 10° da quello
  retto. Rimandata senza `pitch`, la partita non ha più il campo.
  Test in `test_pitches.py` e `test_matches.py`.
- Con il campo, la mappa di calore (parte B5d): `heat`, 96 interi
  (`MATCH_HEAT_COLUMNS` 12 × `MATCH_HEAT_ROWS` 8), i secondi in ogni zona,
  riga per riga dall'alto come l'app disegna il campo, ogni riga lungo il
  lato lungo (esempio `fixtures/match-heat.json`). La calcola l'app a fine
  partita dai punti e dai loro orari; la pagina dell'attività, che riceve
  la traccia senza orari, la ridisegna. **`422`** senza `pitch`, con zone
  che non sono 96, con un valore negativo, oltre 10 800 s o non intero.
  Rimandata senza `heat`, la partita non ha più la mappa.

#### Il disegno sul campo (TASK-552 parte I2)

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /pitch-shape` | una forma, un numero o una parola da correre sull'erba di un campo | `200` `PitchShape`; `422` `shape_not_drawable` se il campo non lo tiene; `429`; `503` `engine_error` |

- Token richiesto, 10 richieste al minuto per account (`429` poi). Niente
  si tiene: la corsa si salva come ogni corsa.
- Il corpo (esempio `fixtures/pitch-shape-request.json`): `pitch` come
  quello della partita (quattro angoli, `source`, gli stessi controlli di
  `PUT /me/matches`), e **una** fra `shape` (`heart`, `star`, `ball`,
  `trophy`, `medal`), `number` (intero 1–99) e `word` (lettere A–Z,
  maiuscole o minuscole, al più 8); `near` `[lat, lon]` facoltativo, dove
  sta chi chiede: numeri e parole sono diritti per lui (senza, per chi sta
  sul lato lungo a sud).
  **`422`** per niente o più di una cosa, valori fuori da questi.
- Il motore (`route_engine.pitch_shape`) mette il disegno il più grande
  possibile 2 m dentro le righe, girato col campo; il percorso è il
  disegno. **`422` `shape_not_drawable`** con il motivo del motore per
  quello che il campo non tiene (scelte I-1…I-3): una forma su un campo col
  lato corto sotto 40 m, una parola oltre 4 lettere su un campo piccolo,
  lettere o cifre sotto 8 m.
- La risposta (esempio `fixtures/pitch-shape.json`): `points` chiusi
  `[lat, lon]`, `distance_m`, `centre`, `rotation_deg` (antiorario dal
  diritto, in (-180, 180]), e `shape`, `number`, `word` (in maiuscolo) di
  quello che è disegnato.
- Il motore risponde in pochi millisecondi (sotto 30 ms col Mac carico);
  oltre 2 s, o per un guasto del motore, **`503` `engine_error`** con un
  messaggio fisso (I2b). Contratto `pitchShape.ts`, il codice
  in `pitch_shapes.py`, la rotta nel router delle partite. Test in
  `test_pitch_shapes_api.py`.

#### La partita del post (TASK-552 parte G1)

Il post di una partita nel Feed mostra il risultato, le squadre, i gol col
minuto e, all'aperto, il campo con la mappa di calore (scelta 11). La regola
è quella di `/drawings/{id}/pool-swim`: chi vede il disegno, da un'app che
legge la sua corsa (una partita al chiuso solo con `indoor` in
`X-MuW-Reads`). Mai il ruolo, i cartellini, gli assist o il battito. Il
minuto è quello dell'app (`minuteOf`): i gol con il tempo in ordine, poi
`null` per quelli aggiunti alla fine. Contratto `MatchPost`
(`packages/shared-types/src/matchPost.ts`), esempio in
`fixtures/match-post.json`; il codice in `match_posts.py`.

| Endpoint | Cosa | Risposta |
| --- | --- | --- |
| `GET /drawings/{id}/match` | la partita di un post, per chi lo vede | `200` `MatchPost`; `404` per un disegno che non vede, una corsa senza partita o un'app che non la legge |

### Court match (TASK-552 parti D1 e H1, ADR-0436)

La partita di **basket, tennis e padel**: sta nella stessa tabella di
quella del calcio (`run_matches`), ma ha endpoint e corpi suoi, così
`/me/matches` resta di calcio e calcetto e un'app di prima, che conosce
solo quei due, non riceve mai una partita che non sa leggere. La corsa si
salva prima, come ogni corsa (`PUT /me/activities/{key}`).

| Endpoint | Cosa fa | Risposta |
|---|---|---|
| `PUT /me/court-matches/{key}` | salva la partita della corsa | `201` `CourtMatch` la prima volta, poi `200` col nuovo al posto di quello di prima; `404`; `422` |
| `GET /me/court-matches/{key}` | la partita del suo proprietario | `200` `CourtMatch`, o `404` |
| `GET /me/court-matches?sport=&from=&to=` | la stagione di uno sport, come `GET /me/matches` | `200` `CourtMatchList`; `422` |

Il corpo (`CourtMatchRequest`, esempi
`court-match-request-basketball.json` e `court-match-request-tennis.json`):
`team`, `opponent`, `score_us`, `score_them` (0–250; per tennis e padel i
set vinti), `periods` (i quarti o i set, in secondi dall'inizio della
corsa), `events` (i tocchi: `kind`, `period`, `second`; `period` e
`second` nulli per un tocco aggiunto a fine partita), e per sport:

| Sport | `format` | `position` | tocchi | periodi | `sets` |
|---|---|---|---|---|---|
| `basketball` | — | `point_guard`, `shooting_guard`, `small_forward`, `power_forward`, `center` | `two`, `three`, `free_throw`, `rebound`, `assist`, `foul` | 6 al massimo (4 quarti e 2 supplementari), un'ora l'uno | — |
| `tennis` | `singles`, `doubles` | — | `ace`, `double_fault`, `winner`, `error` | 5, tre ore l'uno | 5 al massimo |
| `padel` | — (sempre doppio) | `left_side`, `right_side` | come il tennis | 3, tre ore l'uno | 3 al massimo |

`422` per ciò che lo sport non ha, per un tocco fuori dal suo periodo, per
un periodo oltre la fine della corsa, per `sets` che non danno il
risultato (con i set, `score_us` e `score_them` sono i set vinti e persi),
e nel basket per più punti propri (2, 3, 1) di quelli della squadra o più
di 6 falli. `404` per una corsa che non c'è, di un altro, o di un altro
sport (anche calcio e calcetto: quelli stanno in `/me/matches`).

La stagione (`CourtMatchList`, esempio `court-match-list.json`): le corse
dello sport nei giorni, la più recente prima, ognuna con la sua partita
quando c'è e i tocchi contati (`taps`, tutti i tipi dello sport, 0 senza);
`points` i punti propri nel basket, `null` negli altri; `totals` e
`records` (più punti propri in una partita, più metri).

La partita al chiuso dei tre sport (TASK-552 parte D1b): la corsa senza
traccia con `PUT`/`GET /me/indoor-court-matches/{key}`, lo stesso corpo di
`/me/indoor-matches` (inizio, fine, metri stimati dai passi, battito) con lo
sport `basketball`, `tennis` o `padel`; tipi `IndoorCourtMatchRequest` e
`IndoorCourtMatch` in `shared-types/src/indoorMatch.ts`, esempio
`indoor-court-match-request.json`. La partita su di essa con `PUT
/me/court-matches/{key}`: i periodi entro i suoi secondi, senza campo. Due
volte la stessa chiave: salvata una volta (201, poi 200); la chiave di
un'altra corsa: 409. `/me/indoor-matches` resta di calcio e calcetto, e le
due rotte non si vedono (404). La corsa è nelle liste solo per un'app che
dice in X-MuW-Reads il suo sport, `trackless`, `indoor` **e**
`indoor_court`.

Non c'è ancora: il campo e la mappa di calore.

### Golf round (TASK-552 parte C1, ADR-0436)

Il **giro di golf** di una corsa di golf: tabella sua
(`run_golf_rounds`) ed endpoint suoi (`golf_rounds.py`), così le partite
restano come sono e un'app di prima, che non chiede mai
`/me/golf-rounds`, non riceve mai un giro. La corsa si salva prima, come
ogni corsa (`PUT /me/activities/{key}`). Solo con l'account: `401` senza.

| Endpoint | Cosa fa | Risposta |
|---|---|---|
| `PUT /me/golf-rounds/{key}` | salva il giro della corsa | `201` `GolfRound` la prima volta, poi `200` col nuovo al posto di quello di prima; `404`; `422` |
| `GET /me/golf-rounds/{key}` | il giro del suo proprietario | `200` `GolfRound`, o `404` |
| `GET /me/golf-rounds?from=&to=` | i giri nei giorni, dal più recente | `200` `GolfRoundList`; `422` per giorni che non fanno una stagione |

Il corpo (`GolfRoundRequest`, esempio `golf-round-request.json`):
`holes_count` (9 o 18), `course_name` (1–80 caratteri) e `course_osm`
(`way/…` o `relation/…`) facoltativi, `holes` (al più `holes_count`, ogni
numero una volta, 1–18): `number`, `par` (3–6), `strokes` (1–20), `putts`
(0 fino ai colpi), `fairway_hit` (sì, no o nullo; sempre nullo su un par
3). Contratto in `packages/shared-types/src/golf.ts`, importato col suo
percorso.

La risposta ridà le buche in ordine, ognuna col suo
`green_in_regulation` (colpi − putt ≤ par − 2, calcolato, mai inviato), e
`score`: buche giocate, `finished`, colpi, par, `to_par`, putt, fairway
presi su quelli segnati, green in regolamento, buche birdie o meglio, par,
bogey, doppio bogey o peggio. La lista (`golf-round-list.json`) ha ogni
corsa di golf (col giro o `null`), i totali e `bests`: miglior giro e
media sul par dei soli giri finiti, da 18 buche se ce n'è uno, altrimenti
da 9. `404` per una corsa che non c'è, di un altro o di un altro sport.

### Indoor run (TASK-672 parte S2, ADR-0489)

Una corsa, una camminata o un giro in bici **al chiuso** (tapis roulant,
rulli) che un'altra app o un orologio ha scritto in Apple Salute senza
percorso: una corsa del suo sport **senza traccia**, sempre importata
(`source` `file`). `PUT /me/activities/{key}` non cambia: fa una corsa dalla
sua traccia, e questa non ne ha.

| Rotta | Cosa fa | Risposte |
|---|---|---|
| `PUT /me/indoor-runs/{key}` | salva l'allenamento: sport, inizio, fine, metri, battito | `201` `IndoorRun` la prima volta, poi `200` com'era; `409` se la chiave è di un'altra corsa |
| `GET /me/indoor-runs/{key}` | l'allenamento del suo proprietario | `200` `IndoorRun`, o `404` |

- **Il corpo** (`fixtures/indoor-run.json`): `activity` (`running`,
  `walking`, `cycling`), `started_at`, `ended_at`, `distance_m` facoltativa
  (0 se Salute non ha metri: l'app mostra solo il tempo), `heart_avg_bpm` e
  `heart_max_bpm` (tutti e due o nessuno, da 30 a 230, il medio non sopra
  il massimo), `heart_shown` (`true` se manca). Nessun `source`: è sempre
  `file`.
- **Limiti** (`422`): da un secondo a un giorno, al più 1000 km; velocità media al più 8
  m/s la corsa, 5 la camminata, 22 la bici («Faster than anyone indoors:
  check the distance.»); inizio dal 2020; fine non oltre adesso più 5
  minuti («A workout of another app ends before now.»).
- **La chiave** è l'UUID dell'allenamento in Salute, senza trattini: lo
  stesso allenamento è una sola attività. La chiave di una corsa già
  tenuta (registrata con MuW o importata da file) risponde `409` e quella
  corsa resta com'era.
- **Solo a chi la sa leggere**: `X-MuW-Reads` deve dire lo sport,
  `trackless` **e** `indoor_run`. Le app di prima, che dicono `trackless`,
  non la ricevono: niente in «My activities», nel Feed, nei profili, `404`
  sul disegno.
- **Pubblicata come ogni corsa**, senza linea, e resta del suo sport:
  un'altra `activity` nel disegno è `422`.
- Fuori da gioco, record, badge, concorsi e forme di gruppo come ogni
  importata; nessun meteo, nessun luogo, niente Strava. Conta in
  calendario, totali del profilo, attrezzatura e giorni del piano.

### Stretching (TASK-475, ADR-0386)

Una sessione di stretching: una corsa dell'attività `stretching` **senza
traccia**, come la palestra, con la routine fatta. Token richiesto; tipi in
`shared-types/src/stretchSession.ts` (`StretchSessionRequest`,
`StretchSession`, `StretchFigures`), esempio in
`fixtures/stretch-session.json`; il codice in `stretch_sessions.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PUT /me/stretch-sessions/{key}` | salva la sessione: inizio, fine, pause, routine, minuti, esercizi fatti | `201` `StretchSession` la prima volta, poi `200` com'era; `409` se la chiave è di una corsa |
| `GET /me/stretch-sessions/{key}` | la sessione del suo proprietario | `200` `StretchSession`, o `404` |
| `GET /drawings/{id}/stretch` | routine, minuti ed esercizi del post, per chi vede il disegno | `200` `StretchFigures`, o `404` |

- **Il tempo lo conta il server**: da `started_at` a `ended_at` meno le
  pause (sovrapposte contate una volta), al più 4 ore. `routine` è la chiave
  della routine sul telefono (`morning`, `afterRun`, `afterGym`, TASK-466
  B: lettere, cifre e `_`, al più 40); `minutes` da 1 a 60 (oggi 3, 5 o
  10); `exercises` da 0 a 100, quelli fatti, «Skip» esclusi. Distanza 0.
- **Da Apple Salute** (TASK-672 parte S, ADR-0489): `"source": "file"`
  nella richiesta (esempio `fixtures/stretch-session-health.json`) per una
  sessione di yoga o stretching che un'altra app o un orologio ha scritto in
  Apple Salute; senza `source` è `muw`. Allora `routine` è `appleHealth`,
  `exercises` 0, nessuna pausa, `minutes` la durata al minuto (al più 60),
  fine non oltre adesso più 5 minuti; il resto è `422`.
  Solo con `file` il `PUT` può portare `heart_avg_bpm` e `heart_max_bpm`
  (tutti e due o nessuno, da 30 a 230, il medio non sopra il massimo) e
  `heart_shown` (`true` se manca): si tengono sulla corsa (`runs.heart_*`),
  il proprietario li riceve sempre in `StretchSession`, gli altri in `GET
  /drawings/{id}/stretch` solo con «Show heart rate» acceso. Una sessione
  guidata da MuW non porta battito né la routine `appleHealth` (`422`).
- **Pubblicata come ogni corsa**, con `PUT /me/activities/{key}/drawing`:
  senza linea (`track: []`). Un'attività con traccia è `422`, come per la
  palestra.
- **Solo a chi la sa leggere**: `X-MuW-Reads` deve dire `stretching` **e**
  `trackless`. Un'app di prima non la riceve: niente in «My activities» né
  nel Feed, `404` sul dettaglio e su `/stretch`.
- Nessun punteggio di forma, nessun record, nessun luogo, niente Strava
  (una corsa senza traccia non si manda). Test in `test_stretching_api.py`.
- **Una sessione di yoga** (TASK-531 parte B1, ADR-0426, migrazione
  `0096`) si salva con lo stesso `PUT`: la richiesta porta `activity`
  `"yoga"` e la corsa è dell'attività `yoga`, senza traccia, con la pratica
  fatta in `routine`. Senza `activity` è una sessione di stretching, come la
  mandano le app di prima; ogni altro valore è `422`. La risposta
  (`StretchSession`) porta sempre `activity`: `stretching` o `yoga`. Mandata
  di nuovo, anche con un'altra `activity`, resta com'era. La legge solo
  un'app che dice `yoga` **e** `trackless` in `X-MuW-Reads`: quelle di oggi
  no. Nessuna uscita di gruppo, nessun record, niente Strava. Dalla parte B2
  il contratto (`shared-types`) la ha: `sports/yoga.ts`, `activity?` in
  `StretchSessionRequest` e `StretchSession` (`STRETCH_SESSION_ACTIVITIES`),
  l'esempio in `fixtures/yoga-session.json`; l'app dice `yoga` in
  `X-MuW-Reads` e mostra una sessione altrui come ogni attività senza
  traccia, ma non ne salva finché Yoga non è acceso (parte B4). Test in
  `test_yoga_api.py`.
- **Una sessione di pilates** (TASK-676 parte A, ADR-0492, migrazione
  `0137`) si salva allo stesso modo, con `activity` `"pilates"`: corsa
  dell'attività `pilates`, senza traccia, con la sessione fatta in
  `routine`. La legge solo un'app che dice `pilates` **e** `trackless` in
  `X-MuW-Reads`: nessuna di oggi. Nessuna uscita di gruppo, nessun record,
  niente Strava. Il server la ha prima del contratto (`shared-types`), che
  arriva con la parte B. Test in `test_pilates_api.py`.

### Sleep (TASK-467 parti B1, B1b ed E, ADR-0380)

Le notti di sonno che una persona pubblica. Il punteggio lo calcola il
telefono dai dati di Apple Salute (ADR-0379); al server arriva **solo il
riassunto di una notte pubblicata**: il giorno del risveglio, il punteggio,
i minuti dormiti e svegli e, se un orologio li ha detti, i minuti per fase.
Mai i campioni, mai l'ora in cui si è andati a letto o ci si è svegliati.
Token richiesto; tipi in `shared-types/src/sleep.ts` (`SleepNightRequest`,
`SleepNight`, `ActivitySleepRequest`, `ActivitySleep`, `SleepSummary`),
esempi in `fixtures/sleep-*.json`; il codice in `sleep.py`.

Una notte si pubblica in due modi, ognuno col suo interruttore:

- **nel profilo**, `shared`: spento finché il proprietario non lo accende;
- **nel post di un'attività**, `shown` («Sleep last night»): acceso se il
  proprietario non lo spegne (scelta dell'utente del 2026-11-12).

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PUT /me/sleep/{night}` | la notte del giorno `night` (`YYYY-MM-DD`) coi suoi numeri e `shared`; senza `shared` resta com'era | `200` `SleepNight`; `204` se niente la pubblica: non si tiene |
| `PATCH /me/sleep/{night}` | solo `shared`, senza i numeri | `200` `SleepNight`; `204` come sopra; `404` se non c'è |
| `GET /me/sleep/{night}` | la notte del suo proprietario | `200` `SleepNight`, o `404` |
| `DELETE /me/sleep/{night}` | via dal server: dal profilo e dai post che la portavano | `204`, anche la seconda volta |
| `DELETE /me/sleep/shared` | «smetti di condividere»: nessuna notte nel profilo | `204` |
| `GET /users/{id}/sleep` | l'ultima notte condivisa di un profilo, per chi può aprirlo | `200` `SleepSummary`, o `404` |
| `PUT /me/activities/{key}/sleep` | la notte prima dell'attività: numeri, `night` e `shown` | `200` `ActivitySleep`; `404` senza l'attività; `422` se non è la notte prima |
| `PATCH /me/activities/{key}/sleep` | solo `shown` | `200` `ActivitySleep`; `404` senza notte |
| `GET /me/activities/{key}/sleep` | la notte dell'attività, per il suo proprietario | `200` `ActivitySleep`, o `404` |
| `DELETE /me/activities/{key}/sleep` | l'attività senza notte | `204`, anche la seconda volta |
| `GET /drawings/{id}/sleep` | la notte nel post, per chi vede il disegno e finché è mostrata | `200` `SleepSummary`, o `404` |
| `PUT /me/sleep-posts/{night}` | la notte come **post a sé** nel Feed (parte E): i numeri e `visibility` (`everyone` o `followers`); fatto e pubblicato la prima volta, poi cambia numeri e chi lo vede | `200` `MySleepPost`; `422` per un giorno che non è una notte; `409` se un altro post ha la chiave di quella notte |
| `GET /me/sleep-posts/{night}` | il post di quella notte, per il suo proprietario | `200` `MySleepPost`, o `404` |
| `DELETE /me/sleep-posts/{night}` | il post via dal Feed | `204`, anche la seconda volta |

- **Il post di una notte** (parte E, `sleep_posts.py`, tipi
  `SleepPostRequest` e `MySleepPost`, esempi `fixtures/sleep-post*.json`):
  pubblicato dal «+» del Feed senza un'attività. È **un disegno senza
  corsa** che porta la sua notte (`drawings.sleep_night_id`, migrazione
  `0082`), come il post di sole foto: reazioni, commenti, segnalazioni,
  blocchi e «Followers» valgono come per ogni disegno. Uno per notte
  (la chiave è `sleep` più il giorno, `sleep20260921`), pubblicato appena
  nasce; mai «Only me». Negli elenchi e in `GET /drawings/{id}` ha
  `source` **`sleep`**, la notte nel campo `sleep`, nessuna attività,
  nessuna linea, nessuna foto (la riga di `GET /feed` in
  `fixtures/feed-sleep.json`). **Lo riceve solo un'app che dice `sleep`
  in `X-MuW-Reads`** (a quella delle sole foto non arriva). Non conta per
  concorso, badge, gioco e totali, non entra nella ricerca, nel link
  pubblico né nei messaggi. È separato dal profilo: non tocca `shared`, e
  «smetti di condividere» non lo toglie. Cancellato il post, la notte va
  via dal server se né il profilo né un'attività la pubblicano;
  `DELETE /me/sleep/{night}` porta via anche il post.
- **I numeri**: `score` intero da 0 a 100; `asleep_min` da 1 a 1440;
  `awake_min` da 0 a 1440 (sveglio fra l'addormentarsi e l'ultimo
  risveglio); `stages` (`rem_min`, `light_min`, `deep_min`: «Light» è il
  «Core» di Apple) tutti e tre o niente, e insieme non più di `asleep_min`
  (il sonno senza fase detta sta solo lì). Ogni altro campo è `422`. La
  parola accanto al punteggio («Poor» … «Excellent») la ricava l'app.
- **`night`** è il giorno del risveglio, com'è sul calendario del telefono:
  dal 2020-01-01 a domani (un telefono a est dell'API è avanti di un
  giorno al più), se no `422`. Una notte per account e per giorno:
  rimandata, prende i numeri nuovi (l'orologio ha sincronizzato dopo).
- **Si tiene solo quello che è pubblicato**: una notte che non è nel
  profilo e che nessuna attività porta non resta sul server. Per questo
  `PUT` e `PATCH /me/sleep/{night}` rispondono `204` quando, spento
  `shared`, non la porta nessun post; e togliere la notte all'ultima
  attività che la portava, o cancellare quell'attività, cancella la notte
  (lo fa il database, migrazione `0072`).
- **Chi non è l'autore** legge una notte solo da `GET /users/{id}/sleep`
  (l'ultima con `shared` acceso, per chi può aprire il profilo: mai
  attraverso un blocco) e da `GET /drawings/{id}/sleep` (se vede il
  disegno, come `drawing_seen_sql`, e `shown` è acceso). Una notte non
  condivisa, o il sonno di un post nascosto, rispondono lo **stesso `404`**
  di un profilo o di un post che una notte non ce l'ha: nessuna risposta
  li conta, e il profilo, il Feed e il dettaglio del post non li
  distinguono da un post senza notte (`sleep` è `null`, vedi sotto). Il
  proprietario dal suo profilo vede quello che vedono gli altri.
- **La notte dentro il post, senza chiederla** (parte B1b): ogni disegno
  visto porta `sleep`, lo stesso `SleepSummary` di `GET
  /drawings/{id}/sleep`, **solo mentre `shown` è acceso**; `null` per un
  post senza notte e per uno col sonno nascosto, anche al suo autore (che
  l'interruttore lo legge da `GET /me/activities/{key}/sleep`). Vale per
  `GET /drawings/{id}` e per ogni lista di post: `GET /feed`, il profilo
  (`GET /users/{id}/drawings`), la ricerca, la stazione, le gare. Chi non
  vede il post non lo trova in nessuna lista, quindi non ne legge la notte;
  attraverso un blocco nemmeno. `stages` manca per una notte senza fasi,
  come nell'endpoint, mai `null`. Così il Feed non fa una richiesta in più
  per riga; le app di prima ignorano il campo. Il codice in
  `sleep_seen.py` (la sotto-select, una riga per chiave primaria) e in
  `drawings.py` (`SeenFields`); esempio in `fixtures/drawing-sleep.json`.
- **Nel post**: `PUT /me/activities/{key}/sleep` salva la notte (senza
  toccare `shared`) e la dà all'attività, al posto di quella che aveva.
  «La notte prima» vuol dire `night` entro 2 giorni dal giorno d'inizio
  dell'attività (in UTC: il giorno stesso o quello prima, più un giorno di
  fuso), se no `422`. Più attività dello stesso giorno portano la stessa
  notte. I due interruttori sono separati: `shown` non la mette nel
  profilo, `shared` non la mostra in un post nascosto.
- Cancellare l'account cancella tutte le sue notti. Nessun punteggio lo
  calcola il server, nessuna classifica, nessuna ricerca, niente Strava.
  Test in `test_sleep.py`.

### Gear (TASK-486 parte A, ADR-0393)

L'attrezzatura di un iscritto: scarpe, bici, sci, caschi, imbraghi, vele,
tutto, ognuno con marca, modello, un nome suo, la data d'acquisto, una nota
e una foto; agganciato alle attività, conta da solo metri, secondi e
attività. Token richiesto: senza, `401 not_signed_in`; senza database,
`503`. Il codice in `gear.py`; i tipi in `shared-types` arrivano con la
parte B (l'app), finché nessuna app lo chiama.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/gear` | la mia attrezzatura, in uso prima, poi ritirata | `200` `{gear: [...]}` |
| `POST /me/gear` | un attrezzo nuovo, intero | `201` l'attrezzo |
| `PUT /me/gear/{id}` | l'attrezzo intero, cambiato | `200`, `404` se non è mio |
| `DELETE /me/gear/{id}` | via, con foto e agganci | `204`, `404` |
| `PUT /me/gear/{id}/photo` | la foto, `{image}` in base64 (JPEG o PNG) | `200` l'attrezzo con `photo_url` |
| `DELETE /me/gear/{id}/photo` | via la foto | `204`, `404` se non è mio |
| `GET /me/activities/{key}/gear` | gli attrezzi di un'attività mia | `200` `{gear}`, `404` |
| `PUT /me/activities/{key}/gear` | tutta la lista, `{gear_ids}` | `200` `{gear}` |
| `GET /users/{public_id}/gear` | l'attrezzatura di un profilo | `200` `{gear}`, `404` |
| `GET /drawings/{id}/gear` | gli attrezzi dell'attività di un post, per chi vede il post | `200` `{gear}`, `404` |
| `GET /gear/{id}` | un attrezzo | `200`, `404` |
| `GET /gear/{id}/photo?v=` | la sua foto | `200` `image/jpeg`, `404` |

- **I campi**: `kind` da `gear.GearKind` (`shoes`, `bike`, `skis`,
  `ski_boots`, `snowboard`, `poles`, `boots`, `climbing_shoes`, `harness`,
  `helmet`, `rope`, `crampons`, `ice_axe`, `snowshoes`, `inline_skates`,
  `sail`, `board`, `paddle`, `boat`, `wetsuit`, `paraglider`,
  `wheelchair`, `clothing`, `backpack`, `watch`, `other`: la lista cresce
  con una migrazione, non si accorcia); `brand` obbligatoria (40
  caratteri), `model` (80), `name` (40), `bought_on` (dal 1950, non dopo
  oggi), `note` (500, a capo ammessi), `limit_m` (da 1 km a 100 000 km),
  `off_profile` («Hide from profile»), `retired` («Retire»), `defaults`
  (gli sport, i nomi di `runs.activity`, che partono con l'attrezzo già
  scelto, anche più attrezzi per sport). Spazi intorno tolti, vuoti
  `null`.
- **Le parole le leggono gli altri**: un carattere di controllo (nella
  nota tranne l'a capo) o un indirizzo: `422 invalid_request`; il filtro
  dei commenti: `422 comment_rejected` con `reason`. Al più **200
  attrezzi** per account (`409`).
- **La risposta**: `id`, i campi, `retired`, `photo_url` (con la versione:
  l'indirizzo cambia quando cambia la foto, che si tiene in cache),
  `totals` (`distance_m`, `duration_s`, `activities`: le somme delle
  attività agganciate, contate dal server, mai i numeri del telefono),
  `created_at`. Solo al proprietario `off_profile`, `limit_m`, `defaults`
  e `hidden` (nascosto dopo una segnalazione); agli altri mancano.
- **Ritirato**: fuori dai predefiniti (i suoi `defaults` si svuotano), con
  i suoi totali; ritirato di nuovo tiene il primo giorno. Nella lista dopo
  quelli in uso, i più vecchi prima.
- **Su un'attività**: la lista intera, al più **10**, solo attrezzi miei
  (anche ritirati: un'attività di prima), se no `422`; un id due volte
  conta una. L'app manda i predefiniti dello sport a fine attività (parte
  C). Cancellare l'attività toglie i suoi agganci e i suoi metri.
- **Il limite** (parte G, la scelta 5 dell'utente): quando la lista di
  un'attività porta un attrezzo da sotto il suo `limit_m` a pari o sopra,
  il proprietario ha una riga nella campanella, `gear_limit` («The red
  ones reached the limit you set.», senza numero: il limite è nelle sue
  unità), che apre l'attrezzo (`opens`: `{kind, gear_id}`). Solo nella
  campanella, nessun telefono suona (`push.BELL_ONLY`). Una riga per
  limite: la stessa lista di nuovo, o un'altra attività con l'attrezzo
  già oltre, non ne aggiunge; un limite nuovo si dice di nuovo. Cancellato
  l'attrezzo, la riga sparisce. Test in `test_gear_limit.py`.
- **Chi lo vede**: chi vede il profilo, cioè ogni iscritto tranne uno che
  un blocco tiene lontano (`follows.apart_sql`, `404` come per nessuno),
  senza gli attrezzi `off_profile` e quelli nascosti dopo una
  segnalazione. Il proprietario sul suo profilo lo vede come gli altri
  (più i suoi nascosti dopo una segnalazione).
- **Nel post** (parte E): `GET /drawings/{id}/gear` dà gli attrezzi
  agganciati all'attività del post a chi vede il post
  (`drawings.drawing_seen_sql`, se no `404`), con le stesse regole del
  profilo; un post di sole foto ha la lista vuota. Una rotta a parte, come
  `/stretch` e `/pool-swim`: il dettaglio del disegno non cambia. Test in
  `test_gear_post.py`.
- **La foto**: diritta, al più **1024 px** sul lato lungo, un JPEG nuovo
  senza l'EXIF del telefono; al più 10 al minuto per account (`429`).
- **Segnalazioni**: `POST /reports` con `kind: "gear"`; dall'email
  «Hide» nasconde l'attrezzo intero, foto compresa, a tutti tranne al
  proprietario. Cancellare l'account cancella attrezzi, foto e agganci.
  Test in `test_gear.py`.

### Live shares (TASK-424, ADR-0352)

«Share live activity»: un link che mostra una registrazione dal vivo, su
una pagina del sito (`https://getmuw.app/live/#<token>`), a chi lo ha,
senza app né account. Tipi in `shared-types/src/liveShare.ts`
(`LiveShareRequest`, `LiveShareCreated`, `LiveUpdate`, `LiveShare`,
`LiveView`), esempi in `fixtures/live-share-request.json`,
`live-share-update.json`, `live-view.json`; il codice in `live_shares.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /me/live-shares` | fa il link: attività, e la vasca per la piscina | `201` `LiveShareCreated` (`url` col token, dato una volta sola); `429` oltre 20 al giorno |
| `POST /me/live-shares/{id}/updates` | i punti nuovi (al più 200), i numeri del momento, `live`/`paused`/`finished` | `200` `LiveShare`; `404` se non è suo; `410` se il link è finito; `422` per punti fuori tempo |
| `DELETE /me/live-shares/{id}` | ferma il link: punti e numeri cancellati subito | `204`, anche la seconda volta; `404` se non è suo |
| `GET /live?t=<token>&after=<seq>` | quello che vede la pagina, **senza chiave dell'API** né token d'account | `200` `LiveView`; `429` oltre 120 al minuto per link |

- **Il token**: 128 bit casuali (`secrets.token_urlsafe(16)`, 22
  caratteri), salvati solo come SHA-256. Sta dopo il `#` della pagina, che
  lo manda all'API in query: il log d'accesso non scrive la query
  (ADR-0096). Un token sconosciuto e uno scaduto rispondono uguale
  (`status: "expired"`).
- **Quanto dura** (scelte dell'utente del 2026-11-09): 24 ore al massimo;
  il primo `finished` lo lascia un'ora ancora, col riepilogo; lo stop lo
  chiude subito. Un link nuovo ferma quelli non finiti dello stesso
  account. Da `stopped` o `expired` la pagina riceve solo lo `status`.
- **I punti**: esatti, `[lat, lon, secondi epoch]` nella risposta, in
  ordine di arrivo; `after` è il `last_seq` della risposta prima, e `more`
  dice di chiedere subito ancora (2000 per risposta, 20 000 per link). Un
  punto più vecchio di 5 minuti prima del link, o più di un giorno nel
  futuro, è `422`; uno più di 2 minuti nel futuro (`LIVE_CLOCK_AHEAD`) si
  tiene con l'ora del server, perché la mappa Live cerca i punti a ritroso
  dal più nuovo (rifiutarlo farebbe perdere tutta la live a un telefono
  con l'orologio avanti di qualche minuto).
- **I numeri** (`LiveStats`): distanza, tempo senza pause, dislivello,
  calorie, battito (quando l'orologio lo manda), vasche stimate, esercizio
  della palestra. La pagina calcola passo o velocità medi.
  Per un volo di parapendio (TASK-305 parte R1, ADR-0375) quattro numeri
  in più, tutti facoltativi: `alt_m` (quota adesso, metri sul mare,
  −500…9000), `max_alt_m` (la più alta finora, stessi limiti),
  `vario_mps` (sale o scende, m/s, −30…30) e `speed_mps` (velocità al
  suolo adesso, 0…100). Fuori dai limiti è `422`. Un'app che non li manda
  e una pagina che non li legge funzionano come prima; nella `LiveView`
  sono `null` quando mancano. Con `extra="forbid"` un server di prima li
  rifiuta: il server esce prima dell'app.
- **Solo il sito legge `/live`**: `Access-Control-Allow-Origin:
  https://getmuw.app`, `Cache-Control: no-store`, `Referrer-Policy:
  no-referrer`, anche sul `429`.
- **La pulizia**: ogni 5 minuti un giro (`LiveShareSweep`, acceso e
  spento col lifespan dell'app, prima che il database si chiuda) cancella punti e numeri dei link finiti; la riga vuota resta
  un giorno, perché la pagina possa dire «stopped». Le copie notturne del
  database non tengono le righe dei link (`deploy/backup.sh`). Cancellare
  l'account cancella i link. Test in `test_live_shares.py`.

#### In chat e nel Feed (TASK-468 parte A1a, ADR-0381)

Una sola condivisione per registrazione, vista in più modi: il link è uno
di questi, ora facoltativo; gli altri sono le persone scelte in chat e il
Feed (follower o tutti). Tipi nuovi in `liveShare.ts` (`LiveAudience`,
`LiveShareMade`, `LiveAudienceChange`, `LiveShareSend`, `LiveShareSent`),
esempio in `fixtures/live-share-send-request.json`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /me/live-shares` | in più, facoltativi: `link` (default `true`), `audience_feed` (`none`/`followers`/`everyone`, default `none`), `heart_visible` (default `false`) | `201`; con `link: false` `url` è `null` (`LiveShareMade`) |
| `POST /me/live-shares/{id}/link` | fa il link adesso: un token nuovo, il link dato prima smette di funzionare | `201` `LiveShareCreated`; `404` se non è sua; `410` se è finita |
| `PATCH /me/live-shares/{id}` | `audience_feed` e/o `heart_visible`; il resto resta | `200` `LiveShare`; `404`; `410` se è finita |
| `POST /me/live-shares/{id}/send` | `to`: da 1 a 20 `public_id` | `200` `LiveShareSent` (`sent`, `skipped`); `404`; `410`; `429` oltre 20 invii al minuto per account |
| `GET /live-shares/{id}?after=<seq>` | quello che vede nell'app chi ha un account e il diritto | `200` `LiveView`; `404` a chi non può; `429` oltre 120 al minuto per persona e live |

- **Chi vede nell'app**: il proprietario; e, se non è lontano da lui per
  un blocco (dei due versi) o un account nascosto (`follows.apart_sql`),
  chi ha ricevuto la live in chat, chi lo segue (follow accettato) se
  `audience_feed` è `followers`, chiunque abbia un account se è
  `everyone`. **Chi lo segue** vuol dire da prima che la live cominciasse
  (scelta 16 dell'utente, 2026-12-12; `follows.followed_by_sql` con
  `accepted_at`): chi lo segue dopo, o smette e torna a seguirlo, vede
  quella live come chiunque altro, e la prossima come follower. Vale per
  la fila «Live» del Feed, il profilo, la live programmata aperta (e il
  suo «Ricordamelo», finché non parte), `GET /live-shares/{id}` e la mappa
  Live. Si controlla a ogni richiesta: un follow tolto o un blocco
  fatto durante l'attività tolgono la vista subito. A chi non può, `404`
  come per una live che non c'è, **mai `403`**.
- **Il battito** (scelta 4 dell'utente): a chi guarda dall'app
  `stats.heart_bpm` è `null` finché il proprietario non accende
  `heart_visible`; il proprietario lo vede sempre, il link come prima.
- **`send`** («Send in MuW»): dalla parte A1b manda a ciascuno **un
  messaggio con la live allegata**, come il `POST` dei messaggi (sotto,
  «Una live in un messaggio»), con la sua push. Chi non ha un account, se
  stessi, chi è lontano per un blocco o un nascosto e chi non ha la
  conversazione `open` con chi manda (una richiesta non porta allegati)
  finiscono in `skipped`, tutti uguali. Lo stesso `public_id` due volte
  nella stessa richiesta conta una volta; mandata di nuovo, è un messaggio
  in più.
- **Fine e stop** come per il link: una live finita si vede col riepilogo
  per un'ora, poi `expired`; fermata, `stopped`, solo lo `status`. Su una
  live finita `link`, `PATCH` e `send` rispondono `410`.
- **`LiveShare`** ha in più `link` (c'è il token), `audience_feed`,
  `heart_visible`; un'app di prima non li legge. Il log non scrive
  posizioni (test in `test_live_shares.py`).

#### La mappa Live (TASK-592 parte A, ADR-0456)

Chi sta facendo sport adesso, come punti su una mappa, **solo per chi l'ha
acceso**. Il server c'è; l'app lo usa dietro l'interruttore `LIVE_MAP_ON`,
spento finché l'utente non dice di accenderlo. Modulo `live_map.py`, tipi
in `liveMap.ts`, esempi in `fixtures/live-map.json`,
`live-map-pref.json`, `live-map-pref-request.json`,
`live-map-share-request.json`. Tutti gli endpoint vogliono l'account.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/live-map` | chi può vedermi sulla mappa | `200` `LiveMapPref` (`audience`, `adult_confirmed`); senza una scelta: `nobody`, `false` |
| `PUT /me/live-map` | `audience` (`nobody`/`followers`/`everyone`) e, facoltativo, `adult` («ho almeno 18 anni», detto adesso) | `200` `LiveMapPref`; `422` per `everyone` senza conferma, data adesso o prima. `nobody` riprende quello che la mappa ha dato (sotto) |
| `PUT /me/live-shares/{id}/map` | mette sulla mappa una propria live in corso; facoltativo, `made_for_map` (`true`: l'app l'ha appena fatta da sola, per la mappa; senza corpo vale `false`) | `204`; `404` se non è sua; `410` se è finita, fermata o scaduta; `422` con la mappa su `nobody` |
| `DELETE /me/live-shares/{id}/map` | la toglie dalla mappa; la live continua | `204`; `404` se non è sua |
| `GET /live-map?south=&west=&north=&east=` | chi c'è nel riquadro, come lo può vedere chi chiede | `200` `LiveMapView` (`dots`, `more`); `422` se `south` non è sotto `north` o i gradi sono fuori dal mondo; `429` oltre 30 richieste al minuto per persona |

- **La mappa non tiene posizioni sue**: legge i punti che la live manda già
  (`live_share_points`), che vanno via come oggi. L'app apre la live della
  mappa senza link e con `audience_feed: followers`, così chi segue apre la
  schermata dal vivo con la regola di sempre (`GET /live-shares/{id}`).
- **Chi vede cosa**, deciso a ogni richiesta: il proprietario e **chi lo
  segue** (follow accettato prima che la live cominciasse, scelta 16) hanno
  l'ultimo punto com'è (`exact: true`) e
  `share_id`. **Gli altri**, solo se il proprietario ha scelto `everyone`,
  hanno il **centro di una cella di 500 m** (`exact: false`, `share_id:
  null`), com'era **5 minuti prima** dell'inizio del minuto (scelta 15
  dell'utente, 2026-12-10; `STRANGER_DELAY`), e mai più tardi di 5 minuti
  prima dell'ultima volta che il server ha sentito il telefono: gli ultimi
  5 minuti di un'attività non si mostrano mai, nemmeno dopo, né quando
  finisce con «finito» (il punto sparisce subito) né quando il telefono
  ammutolisce (batteria, niente rete, app chiusa: il punto resta fermo a
  5 minuti prima dell'ultimo punto finché la live scade, 10 minuti); e
  un'attività più corta non compare affatto. E **niente** finché quel
  posto, o il centro della sua cella (il punto che si mostra, fino a
  354 m più in là), è a meno di 500 m da dove la persona è adesso
  (`HIDDEN_NOW_M`, scelta 17 dell'utente, 2026-12-12): chi cammina, nuota,
  arrampica o resta fermo in 5 minuti si è mosso meno di una cella, e la
  cella mostrata sarebbe quella in cui è — quella dell'arrivo, quando è
  arrivato e lascia la registrazione accesa. Chi sta fermo non compare
  comunque il telefono lo dica: **niente in pausa**, e niente quando
  l'ultimo punto è più vecchio di 2 minuti rispetto all'ultimo
  aggiornamento (`STILL_AFTER`) — un telefono fermo manda aggiornamenti
  senza punti (in pausa nessuno, e nessuno sotto i 5 m di spostamento), e
  senza questa regola il posto di 5 minuti prima dell'ultimo punto
  resterebbe sulla mappa per tutta la sosta. Quanto è vecchio l'ultimo
  punto si legge dall'ora del telefono contro quella del server: un
  telefono indietro di 2 minuti o più agli sconosciuti non compare (mai
  prima del dovuto). Il prezzo, accettato: chi va piano o sta fermo non
  compare agli sconosciuti; chi segue vede sempre, pausa compresa.
  E una sosta non si mostra nemmeno dopo che la persona l'ha lasciata
  (scelta 19 dell'utente, 2026-12-12): **niente** finché quel posto è a
  meno di 500 m da dove la persona era altri 5 minuti prima (senza un
  punto così vecchio, da dove la live è cominciata). Un posto si mostra
  solo se la persona ci stava passando, in arrivo e in uscita; il prezzo:
  dopo una sosta il punto ricompare circa 5 minuti più tardi. E le soste
  brevi (scelta 20 dell'utente, 2026-12-12): **niente** finché il posto di
  un minuto prima, o di un minuto dopo, è a meno di 100 m da quel posto
  (`STILL_M`, 6 km/h su un minuto). In movimento il telefono manda un
  punto ogni pochi secondi; fermo non ne manda (sotto i 5 m, o sotto
  l'errore del fix quando è più grande: un telefono fermo al chiuso che si
  ritrova a qualche decina di metri non si è mosso; `liveSharer.ts`),
  quindi il posto di un minuto dopo è lo stesso punto. Ogni sosta di 2 minuti o più
  è nascosta. Resta aperta una sosta di D minuti con
  D < 2 − 100/v_arrivo − 100/v_partenza (v in m/min): meno di ~0,7 minuti
  di corsa, ~1,7 in bici e via in macchina, ~1,8 in macchina; quando si
  vede, si vede per un minuto intero (il posto di uno sconosciuto avanza
  di minuto in minuto). Per le soste di 2–5 minuti lasciate in fretta la
  sosta non si mostra, ma il punto prima o dopo il buco può essere nella
  sua cella (scelta 21 dell'utente, 2026-12-16: va bene così). Il prezzo, accettato: chi va sotto i 6 km/h
  per un minuto (tornanti in salita, un incrocio) sparisce agli
  sconosciuti per un minuto o due, cinque minuti dopo. Fissato da
  `test_a_short_stop_left_fast_never_shows`.
  E **niente** finché quel posto, o il centro della sua cella, è a
  meno di 500 m da dove la live è cominciata: il posto da cui si parte, e
  dove spesso si torna, non si mostra. I 5 minuti si contano sull'orologio del server: i
  punti hanno l'ora del telefono, e di quanto l'ultimo punto era indietro
  rispetto al server quando è arrivato il suo aggiornamento (orologio del
  telefono indietro, punti rimasti in attesa della rete, una pausa che non
  manda punti), di tanto uno sconosciuto vede più indietro; mai più
  avanti. E uno sconosciuto riceve solo punti **arrivati al server** da
  almeno 5 minuti (`received_at`, migrazione 0121): un punto arrivato
  allora è stato preso allora, qualunque cosa dica l'orologio del
  telefono (indietro e poi rimesso a posto a metà attività, punti mandati
  tutti insieme dopo un buco di rete). Il riquadro si confronta col posto che chi chiede
  riceve (l'ultimo per chi segue, quello di 5 minuti prima per gli
  altri): spostare il riquadro non dice a uno sconosciuto dove la persona
  è adesso. A chi segue `distance_m`, `duration_s` e `state` sono quelli
  di adesso; a uno sconosciuto **niente numeri** (`distance_m` e
  `duration_s` `null`) e `state` sempre `live` (scelta 18 dell'utente,
  2026-12-12: accanto a un posto di 5 minuti fa direbbero quanta strada
  ha fatto da lì; in pausa non compare affatto).
  La posizione esatta di uno sconosciuto non lascia il server. Mai attraverso un blocco (dei
  due versi) o un account nascosto. Con `nobody` non compare a nessuno,
  nemmeno a se stesso.
- **`everyone` e i 18 anni**: è un'autodichiarazione, come quella dei 16
  anni all'iscrizione. Il server tiene quando è stata data
  (`adult_confirmed_at`) e non verifica l'età; data una volta, resta.
- **Un punto** (`LiveMapDot`): `person` (come nelle liste, con
  `photo_url`; `photo` è sempre `null`), `activity`, `state` (`live` o
  `paused`), `lat`, `lon`, `exact`, `mine`, `share_id`, `distance_m`,
  `duration_s` (questi due solo a chi segue). Mai il percorso, il passo o
  il battito.
- **Chi esce dalla mappa**: una live finita, fermata o scaduta; una che
  tace da 10 minuti (il telefono se n'è andato); tutte quelle di chi passa
  a `nobody` (riaccendendo, non tornano da sole).
- **`nobody` durante un'attività** (scelta 28 dell'utente, 2026-12-25): la
  live **nata per la mappa** esce anche dal Feed di chi segue e si ferma, coi
  suoi punti cancellati; il telefono che registra riceve `410` al prossimo
  aggiornamento e smette di mandare. Vale anche per quella finita da meno di
  un'ora, che nel Feed si vede ancora. Nata per la mappa è quella che l'app
  dice di aver fatto da sola quando ce la mette (`made_for_map: true` nel
  suo primo `PUT …/map`; `live_map_shares.made_for_map`, migrazione 0138).
  Il server non lo indovina da com'è la live: mentre il `PUT` è in viaggio
  la persona può averne già preso il link, e una avviata da lei può essere
  uguale.
  **Continua**, ma fuori dal Feed di chi segue, se intanto qualcosa conta su
  di lei: un link, qualcuno a cui è stata mandata in chat, un controllo di
  sicurezza ancora aperto (`armed`, `asking`, `alerted`: fermandola finirebbe
  anche quello, senza dirlo a nessuno), o uno finito dopo aver avvisato i
  contatti, senza «Sto bene» (per un'ora il link della loro lettera dice
  `finished`; fermandola non direbbe più niente). I contatti avvisati la
  vedono come sempre, nell'app o dal link della loro lettera
  (`GET /live/checkin`), col posto di adesso; chi non è stato avvisato no.
  Chiuso il controllo non la apre più nessuno, quel link compreso, anche se
  il telefono la manda fino alla fine dell'attività. Continua com'è se la
  persona l'ha aperta a tutti nel Feed. Una live che la persona ha avviato
  da sé, o che ha tolto dalla mappa con `DELETE`, esce dalla mappa e basta.
  Test in `test_live_map_nobody.py`.
- **Il riquadro**: `west` maggiore di `east` è un riquadro a cavallo del
  180° meridiano. Al più 200 punti per risposta, prima chi si segue; oltre,
  `more: true`. Il punto di uno sconosciuto è nel riquadro quando lo è il
  centro della sua cella, non la posizione vera.
- Il log non scrive posizioni. Test in `test_live_map.py`.

#### Il controllo di sicurezza (TASK-597 parte A1, ADR-0463)

Chi esce da solo con una live sceglie un'ora di rientro e fino a 3
contatti; se l'attività non è chiusa in tempo, o il telefono non si muove
per 20 minuti, il server chiede «Tutto ok?» e, senza risposta in 5
minuti, avvisa i contatti. Il server c'è, **spento**
(`safety_checkins.SWITCHED_ON = False`): senza le route (`404`), senza
giro, e la pagina dei contatti risponde come a un link ignoto. Si accende
con il sì dell'utente, dopo le domande della parte C in `TASK-597.md` (il
contatto accetta una volta?). L'app lo userà dietro l'interruttore
`SAFETY_CHECKIN_ON`, spento anch'esso. Le email ai contatti senza l'app
(parte A2, `safety_email.py`) sono spente finché `SHAPEROUTE_EMAIL_ROUNDS`
non nomina `safety` (`DEPLOY.md`, «Email di ritorno», punto 6). Modulo
`safety_checkins.py`, tipi in `safetyCheckin.ts`, esempi in
`fixtures/safety-*.json`. Tutti gli endpoint vogliono l'account, tranne
la pagina dei contatti.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/safety-contacts` | i contatti salvati, senza chi ha un blocco di mezzo o è nascosto | `200` `SafetyContacts` |
| `POST /me/safety-contacts` | `public_id` di una persona **o** `email` | `201` `SafetyContact` nuovo, `200` se c'era già; `404` per chi non si segue e con cui non si scrive, o con un blocco di mezzo; `422` oltre 10, o per un indirizzo che ha chiesto di non ricevere queste email |
| `DELETE /me/safety-contacts/{id}` | toglie un contatto; un controllo in corso tiene la sua copia, ma chi era già stato avvisato perde subito la live | `204`; `404` |
| `POST /me/safety-contacts/{id}/invite` | rimanda l'email «ti ha aggiunto», con un link nuovo, a un indirizzo ancora in attesa | `204` partita; `404`; `422` per una persona, chi ha già accettato o un indirizzo fermato; `429` oltre 5 email al giorno per account o 2 per indirizzo; `502` se non è partita: allora non conta né per l'account né per l'indirizzo |
| `PUT /me/live-shares/{id}/checkin` | `back_by`, `utc_offset_min`, `language`, `contacts` (1–3 id) | `200` `SafetyCheckin` armato (o riarmato); `404` live non sua o contatto ignoto; `429` oltre 10 al minuto per account; `409` dopo un avviso; `410` live finita; `422` per una live senza mappa (piscina, palestra, stretching, yoga) un'ora non dopo adesso e non entro la fine della live, o un indirizzo scelto mentre le email di sicurezza sono spente |
| `GET /me/live-shares/{id}/checkin` | il controllo | `200` `SafetyCheckin`; `404` |
| `POST /me/live-shares/{id}/checkin/ok` | «Sto bene»; `extend_min` è «+30 min», anche con la domanda già arrivata | `200` `SafetyCheckin` |
| `DELETE /me/live-shares/{id}/checkin` | «Sono arrivato» | `204` |
| `GET /live/checkin?t=&after=` | la pagina dei contatti, **senza chiave** (`access.OPEN_PATHS`) | `200` `SafetyLiveView` (`live` come `GET /live`, `alert`); dopo «Sto bene» `live.status: stopped` senza punti e `alert` con `ok_at`; a live finita `live.status: finished` senza punti; token ignoto o scaduto, live fermata o scaduta: `live.status: expired`, `alert: null`; `429` oltre 120 richieste al minuto per token |

- **Il giro**, ogni 60 s in un thread suo, un passo alla volta con
  `UPDATE … WHERE state = …` (mai due domande né due avvisi):
  `armed` → `asking` quando passa `back_by` (`late`) o quando nessun punto
  è oltre 50 m dall'ultimo da 20 minuti, contati dall'inizio o dall'ultimo
  «Sto bene» (`still`; un telefono che tace è fermo anche lui); push
  `safety_check` al proprietario. `asking` → `alerted` 5 minuti dopo: un
  token nuovo di 128 bit, tenuto solo come SHA-256, per il link dei
  contatti `https://getmuw.app/live/#c.<token>`; i contatti avvisati la
  vedono 24 ore dopo l'avviso (solo loro, vedi sotto); i contatti di MuW la possono aprire nell'app
  (`live_share_recipients`), la ricevono in chat dove la conversazione è
  aperta (non se la live è già scaduta: la chat si salta e si segna fatta)
  e hanno la push `safety_alert`; agli indirizzi email scrive la
  parte A2. Ogni pezzo dell'avviso si segna quando è partito davvero: la
  chat (`alert_chat_at`, solo se scritta), la push di ciascuno
  (`told_at`, solo se Expo l'ha presa: `Pusher.deliver`), la lettera
  (`alert_mailed_at`); l'avviso intero alla fine (`alert_sent_at`). Un
  giro fermato a metà, o un pezzo non partito, si rimanda 2 minuti dopo
  con un token nuovo, solo per quello che manca, al più 10 volte
  (`alert_tries`; al decimo fallito, una riga d'errore nel log). Se non
  resta nessuno da avvisare (l'unico contatto ha smesso, ha bloccato o ha
  fermato le email, o le email di sicurezza sono state spente) l'avviso
  non è partito: i tentativi vanno avanti allo stesso modo. Chi torna
  contatto fra due tentativi riceve la live insieme alla push. La riga
  nel campanello è una sola (`bell_at`), non una per tentativo: si scrive
  prima della chat e delle push, con la live bloccata, così «Sto bene» o
  arriva prima e ferma tutto, o trova a chi dirlo. Una riga non scritta
  si riprova al giro dopo e non ferma l'avviso. Dopo la
  chat, e di nuovo prima della push di ciascuno e prima della lettera, il
  check-in si rilegge con la live bloccata: se nel frattempo è arrivato
  «Sto bene» o «Sono arrivato», la live si toglie di nuovo a chi l'aveva
  avuta per l'avviso e non parte più niente; a live fermata o finita dal
  proprietario non parte più niente e il giro dopo chiude il link. Il token del link viaggia solo
  nella lettera: finché la lettera non è partita ogni tentativo ne fa uno
  nuovo (nessuno ha il vecchio), dopo resta lo stesso e il link della
  lettera continua a valere. Prima dell'avviso la live si rilegge bloccata: a
  live finita nel frattempo, nessun avviso (una live scaduta con l'ora
  passata avvisa comunque). Prima dell'avviso, una live finita, fermata o
  scaduta chiude il controllo. Un controllo avvisato non si riarma mai
  sulla stessa live (`409`).
- **Le 24 ore sono solo dei contatti** (parte A3b, risposta 6 del
  2026-12-12): l'avviso non sposta la fine della live (`expires_at`). Per
  il link pubblico, i follower, la mappa Live e chi l'ha avuta in chat la
  live finisce quando sarebbe finita. Il link dei contatti e i contatti
  MuW del controllo (ancora contatti che hanno accettato) la vedono
  fino a 24 ore dall'avviso, anche oltre `expires_at`, finché il link è
  aperto; anche chi non ha un telefono con le push, che lo sa dalla chat
  o dal campanello. Il telefono continua a mandare punti fino ad allora (scelta
  dell'utente del 2026-12-22): `POST …/updates` risponde `live` invece di
  `410` e i punti nuovi li vedono solo loro; oltre il massimo dei punti
  vanno via i più vecchi (prima della fine, come sempre, quelli nuovi: il
  primo nasconde la partenza nella mappa Live). La scheda in chat non ha più distanza, durata
  né `updated_at` a live fermata o scaduta. La pulizia tiene i punti
  fino ad allora e li toglie alla fine della finestra o alla chiusura del
  link. A live finita o fermata la finestra non vale più, anche prima del
  giro. Il giro chiude un controllo avvisato quando la live è fermata o
  finita dal proprietario o dopo le 24 ore, non alla sola scadenza.
- **Una nuova live non chiude mai un controllo aperto** (parte A5, scelta
  dell'utente del 2026-12-23): `POST /me/live-shares` e `POST
  /me/planned-lives/{id}/start` rispondono `409` con
  `fixtures/safety-checkin-open.json` (`error.code: "checkin_open"`,
  `error.share_id`: la live del controllo, anche di un altro telefono
  dello stesso account) finché ce n'è uno `armed`, `asking` o `alerted`.
  L'app chiede «Stai bene?»; con il sì manda `DELETE
  /me/live-shares/{share_id}/checkin` (chi era stato avvisato lo sa) e
  chiede di nuovo la live. Senza risposta il controllo resta e l'avviso
  parte come sempre. Il codice è solo di questa risposta, non sta in
  `ErrorCode`. Una live già scaduta resta «scaduta», mai «fermata»: da
  fuori non si capisce che c'era un controllo.
- **Server giù a cavallo della fine della live** (parte A5, accettato): i
  15 minuti qui sotto contano dalla fine, non dal ritorno del server. Se
  torna dopo, l'avviso parte lo stesso ma senza posizione: serve un
  server fermo oltre 15 minuti proprio alla fine delle 24 ore.
- **15 minuti per l'avviso** (seconda rilettura di #2398, scelta
  dell'utente del 2026-12-23): con il controllo ancora in attesa
  (`armed`, `asking`) la live resta viva 15 minuti dopo `expires_at` solo
  per il telefono (`POST …/updates` risponde `live`) e per la pulizia, che
  tiene i punti: l'avviso che parte subito dopo la scadenza ha una
  posizione da mostrare. Nessuno la vede, per tutti è scaduta; senza
  avviso i punti vanno via dopo i 15 minuti. La frase della privacy si
  aggiunge alla parte D. «Sto bene» prima dell'avviso con la live già
  scaduta chiude il controllo (`ended`): niente nuova domanda né avviso, e
  i punti tenuti si cancellano subito. Un'attività finita nei 15 minuti
  chiude il controllo senza domanda. «… sta bene» va solo a chi l'avviso
  ha raggiunto (la push o la riga nel campanello).
- **Il link dei contatti si chiude** con «Sto bene», con «Sono arrivato»
  dopo un avviso, con la live fermata o finita, o 24 ore dopo l'avviso: la
  finestra dei contatti finisce, e chi aveva avuto la live solo per
  l'avviso (`recipient_added`) la perde. Una persona tolta dai contatti, o
  che smette di esserlo, la perde subito (non se gliel'aveva mandata chi è
  uscito). Il link nell'email è uno per tutti gli indirizzi: per un
  indirizzo tolto vale fino alla chiusura qui sopra, al più 24 ore.
- **«Sto bene»**: prima dell'avviso, con la domanda arrivata o no,
  `extend_min` sposta l'ora e la quiete riparte a contare da adesso; se
  l'ora così ottenuta è già passata diventa 30 minuti da adesso (mai
  oltre la fine della live): chi ha appena risposto non riceve subito
  un'altra domanda. Dopo l'avviso, `ok` e ai contatti la push
  `safety_ok`. «Sono arrivato» dopo un avviso dice prima ai contatti che
  va tutto bene. La riga nel campanello si scrive insieme alla risposta,
  mai in memoria: un riavvio non la perde, e la legge anche chi non ha le
  push. La push parte subito; se non parte per chi aveva
  ricevuto quella dell'avviso, la riprova il giro, come la lettera
  (`ok_told_at` per ciascuno: riparte solo per chi manca).
- **Partito vuol dire arrivato a un telefono** (parte A5):
  `Pusher.deliver` risponde sì solo se Expo ha preso la push per almeno un
  telefono. Un contatto con le notifiche spente o senza telefono resta da
  avvisare: si riprova come ogni pezzo non partito, e il proprietario lo
  legge in `contacts[].told` del controllo (`false` finché non è partita
  la sua push o la sua lettera). Un contatto che non lo è più ha lì
  `state: "left"`. Se la ricevuta di Expo (dopo 15 minuti) dà un
  errore, qualunque sia, per tutti i telefoni a cui era partita, `told`
  torna `false` e i tentativi rimasti vanno avanti (il telefono si
  cancella solo con `DeviceNotRegistered`). Le ricevute si aspettano in memoria: un riavvio del
  server in quei minuti le perde.
- **Le push** (`safety_check`, `safety_alert`, `safety_ok`) aprono la live
  (`data.share_id`). `safety_check` porta anche `categoryId:
  "safety_check"`: i pulsanti che l'app dichiara al telefono.
  `safety_check` e `safety_alert`, e solo loro, hanno `priority: "high"`:
  senza, su Android una push può aspettare che il telefono si svegli da
  solo. Le ore dei testi sono
  quelle del telefono di chi è uscito (`utc_offset_min`).
- **La pagina dei contatti** mostra quello che mostra `GET /live` e il
  perché (`username` di chi è uscito, `reason`, `back_by`, `still_since`,
  `alerted_at`, `ok_at`, `ok_by`: `ok` o `arrived`): mai un contatto, un indirizzo o una posizione
  in più; dopo «Sto bene» o a live finita, nessuna posizione. Stesse intestazioni di `GET /live` (solo `getmuw.app` la legge).
- **Le email** (parte A2, `safety_email.py`), ai contatti scritti a
  mano, nella lingua dell'app di chi è uscito:
  - «… ti ha aggiunto come contatto di sicurezza»: una volta, quando
    l'indirizzo è salvato; al più 2 al giorno per indirizzo, chiunque lo
    aggiunga (in memoria: il link «non mandarmi più» della prima è il
    blocco che resta). Parte in un thread suo: la richiesta non aspetta
    Resend.
  - **Gli indirizzi nuovi**: al più 5 al giorno per account
    (`safety_notices`, una riga per indirizzo provato, anche fermato:
    `429`); prima si guarda il posto (10 contatti, `422` «At most 10»),
    poi si prende lo slot, poi si guarda se l'indirizzo è fermato. Così
    ogni domanda «questo indirizzo ha fermato le email?» costa uno slot.
  - «Controlla come sta …» (il motivo, lo sport, il link all'ultima
    posizione con la sua ora, «prova a chiamare»; il 112 in italiano):
    dal giro, nel suo thread, con 8 s di tempo per Resend, indirizzo per
    indirizzo. Se Resend non ne prende una, il giro la rimanda **uguale**
    (l'ora dell'ultima posizione è quella dell'avviso, il link è lo stesso)
    con la stessa `Idempotency-Key`, così Resend non la manda due volte.
    Gli indirizzi fermati si rileggono subito prima dell'invio.
  - «… sta bene»: nel thread delle email, così «Sto bene» risponde
    subito; 3 tentativi, a 30 s l'uno dall'altro.
  - **Il link dei contatti** è un HMAC della live e dell'ora dell'avviso
    con `SHAPEROUTE_EMAIL_SECRET` (scopo `safety-alert-link`): lo stesso a
    ogni tentativo, e sul database resta solo il suo SHA-256.
  - Un indirizzo che ha chiesto di non ricevere queste email non si può
    aggiungere (`422`, scelta dell'utente del 2026-12-10: l'app lo dice
    chiaro).
- **`GET`/`POST /safety-email/stop?t=&l=`**, **senza chiave**
  (`access.OPEN_PATHS`): il link «Non mandarmi più queste email». `t`
  porta lo SHA-256 dell'indirizzo nascosto (xor con un HMAC di un nonce,
  il nonce stesso un HMAC dell'hash) e un'etichetta HMAC con lo stesso
  segreto e un altro scopo (`safety-email-stop`): chi vede il link non può
  verificarci un indirizzo indovinato, e un link d'avviso non vale mai
  qui, né il contrario. La `GET` mostra la domanda e un pulsante e non cambia niente
  (i filtri della posta aprono i link); la `POST` (il pulsante, o
  l'«unsubscribe» dell'app di posta, RFC 8058) scrive l'hash in
  `email_stops`. Stessa pagina per un indirizzo appena fermato, già
  fermato o mai scritto; solo un token falso dà `404` («This link does not
  work.»), controllato con `hmac.compare_digest`. La pagina non mostra
  l'indirizzo, non carica niente da fuori, ha `Cache-Control: no-store`,
  `Referrer-Policy: no-referrer`, `noindex`, `X-Content-Type-Options:
  nosniff` e una `Content-Security-Policy` che permette solo i suoi stili
  e il suo modulo; al più 30 richieste al minuto per indirizzo IP, poi
  `429` («Too many requests», `Retry-After`): i percorsi aperti escono
  prima del limite delle `POST` di `access.py`, questo è il loro.
  `l` sceglie solo la lingua della pagina.
- **Prima dell'accensione (parte A3, migrazione `0122`)**:
  - armare vuole le notifiche di chi esce accese e un telefono con le push
    (`422`, scelta dell'utente del 2026-12-12); «Tutto ok?» parte con
    `Pusher.deliver`: se non parte, il controllo torna `armed` e il giro lo
    richiede (`ask_tries`), e dopo 3 tentativi lo chiede comunque;
  - `back_by` almeno 10 minuti prima della fine della live; una live
    scaduta (non fermata né finita) con l'ora passata conta come «in
    ritardo», non come fine;
  - il «fermo» vale solo per gli sport di percorso: campi e campi da
    gioco (tennis, padel, basket, calcetto, calcio, golf) contano solo
    l'ora; gli sport senza mappa vengono dal registro (`trackless`);
  - gli indirizzi dei contatti sono solo ASCII semplici; stop e tetti
    valgono sulla casella (minuscolo, senza `+tag`); con le email spente
    un indirizzo nuovo dà `422`; un contatto fermato dopo compare con
    `state: "stopped"` e non si può scegliere (`422`);
  - la lettera d'avviso tiene l'ora dell'ultimo punto del primo tentativo
    (`alert_last_at`), e un tentativo si prende con l'`updated_at` letto
    (due processi non lo mandano due volte);
  - «… sta bene» per email lo manda il giro (`ok_mailed_at`), solo dove
    la lettera d'avviso era partita, entro 24 ore; «Sto bene» o «Sono
    arrivato» dopo che il giro aveva chiuso un controllo avvisato li
    informano lo stesso;
  - il link di stop ha una sola grafia (ricodificato dall'hash dev'essere
    lo stesso); un invio di «ti ha aggiunto» a un pool chiuso va nel log.
- **Il contatto accetta una volta (parte A4, migrazione `0123`)**, scelta
  dell'utente del 2026-12-12:
  - un contatto nuovo è `state: "pending"`: non si sceglie (`422`) e non
    è mai avvisato, nemmeno da una copia di un controllo;
  - una persona di MuW riceve la push `safety_request` («{name} ti chiede
    di fare da contatto di sicurezza», anche nel campanello) e risponde
    con `GET /me/safety-requests` (`SafetyRequests`) e `POST
    /me/safety-requests/{id}/accept` o `…/decline` (`204`; la stessa
    risposta due volte è la stessa; accettare dopo un no `404`). Chi
    rifiuta resta «in attesa» per chi l'ha chiesto, che non ne riceve
    notizia (nemmeno nella copia dei dati, neanche dall'ordine delle
    righe: `data_copy.ORDERED`); tolta e aggiunta di nuovo,
    non le si chiede più niente;
  - chi ha accettato può smettere (parte A5, scelta dell'utente del
    2026-12-25): `accepted` di `GET /me/safety-requests` dice di chi è
    contatto, `…/decline` lo toglie. Nessuna push: chi è uscito lo vede
    nella lista con `state: "left"` e non può sceglierlo (`422`); può
    chiederglielo di nuovo una volta, aggiungendolo (la richiesta suona
    anche lo stesso giorno);
  - un indirizzo accetta dal link «Accetto» dell'email «ti ha aggiunto»:
    `GET`/`POST /safety-email/accept?t=&l=`, **senza chiave**
    (`access.OPEN_PATHS`). `t` è l'id del contatto e l'ora del link con un
    HMAC del segreto a scopo `safety-email-accept`; vale 14 giorni, ha una
    sola grafia, non contiene l'indirizzo. La `GET` mostra «Fare da
    contatto di sicurezza per {name}?» e non cambia niente; la `POST`
    accetta una volta. Un contatto fermato, rifiutato o tolto non torna:
    `404` «This link does not work.». Stesse intestazioni e limite della
    pagina di stop;
  - al più 3 avvisi al giorno per casella, chiunque avvisi (gli indirizzi
    oltre restano fuori, il log ne dice il numero, mai quali); «… sta
    bene» dopo un avviso partito non è mai trattenuto;
  - «Sono arrivato» dopo un avviso manda il suo testo («{name} è al
    sicuro: ha chiuso l'attività alle {time}.», `safety_ok` con `reason:
    "arrived"`, e la lettera con l'oggetto «{name} è al sicuro»);
  - avviso, «sta bene» e richiesta stanno nel campanello (`«Tutto ok?»` no);
  - «sta bene» per email si riprova ogni 6 minuti (10 volte, un'ora);
    ogni indirizzo è segnato appena Resend prende la lettera.
- Il log non scrive posizioni, né indirizzi o loro hash. Test in
  `test_safety_checkins.py` e `test_safety_email.py`.

#### Il tifo dal vivo (TASK-592 parte B, ADR-0456)

Un tocco di chi vede una persona che sta facendo sport, e il «grazie» a
fine attività. Come la mappa: il server c'è, l'app lo usa dietro
`LIVE_MAP_ON`. Modulo `live_cheers.py`, tipi in `liveCheer.ts`, esempi in
`fixtures/live-cheer-request.json`, `live-cheer-sent.json`,
`live-cheers.json`, `live-cheer-pref.json`. Tutti gli endpoint vogliono
l'account.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /users/{public_id}/live-cheers` | `cheer`: uno dei quattro tifi pronti (`bravo`, `go`, `clap`, `fire`), mai un testo | `201` `LiveCheerSent` (`cheer`, `again_at`); `404` se chi chiede non vede quella persona in attività; `422` a se stessi o con un tifo che non c'è; `429` con `Retry-After` entro 5 minuti sulla stessa attività, e oltre 20 tifi al minuto |
| `GET /me/live-shares/{id}/cheers?after=` | chi fa l'attività legge i tifi arrivati dopo quello con id `after` | `200` `LiveCheers` (`cheers`, `people`, `muted`, `thanked`); `404` se la live non è sua |
| `PUT` / `DELETE /me/live-shares/{id}/cheers/mute` | «Mute cheers» per quell'attività, acceso o spento | `204`; `404` se la live non è sua o non c'è più |
| `POST /me/live-shares/{id}/cheers/thanks` | «Say thanks»: una notifica a ognuno di chi ha tifato e non è ancora stato ringraziato | `204`, anche senza nessuno da ringraziare; `404` se la live non è sua |
| `GET` / `PUT /me/live-cheers` | l'interruttore di «Settings»: `muted`, il tifo muto per ogni attività | `200` `LiveCheerPref`; senza una scelta `false` |

- **Si tifa una persona, non una live**: a chi non segue la mappa non dà
  l'id della live, e resta così. Il server trova l'attività che chi chiede
  **vede adesso**, con le regole che ci sono già: quella della schermata
  dal vivo (`MAY_SEE_SQL`: chi segue, chi l'ha ricevuta, tutti per una live
  di tutti) oppure quella della mappa (`live_map.shown_share`: anche uno
  sconosciuto, se la persona ha scelto `everyone`, ma **non** mentre la
  mappa la nasconde: nei primi 5 minuti, vicino alla partenza, vicino a
  dov'è adesso, in pausa o ferma. Un `201` direbbe che è uscita, o dov'è).
  Nessuno fuori, un blocco in uno dei due versi, un account nascosto e un
  id che non c'è sono lo stesso `404`.
- **Quanto spesso**: un tifo per persona ogni 5 minuti sulla stessa
  attività. Al telefono di chi fa sport arriva **al più un avviso ogni 30
  secondi** per attività: il primo tifo subito («{name} cheers you on:
  {cheer}»), quelli dei 30 secondi dopo sommati in uno solo alla fine
  («{name} and {n} others cheer you on», col nome dell'ultimo). L'attesa è
  in memoria: un riavvio perde l'avviso sommato, non i tifi.
- **Solo notifiche push**: i tre tipi `live_cheer`, `live_cheer_many`,
  `live_cheer_thanks` non entrano nella campanella né nell'email del
  giorno, che terrebbero chi ha tifato più a lungo del tifo. I dati della
  notifica di un tifo: `kind` e `share_id`, l'attività a cui è arrivato;
  quelli del «grazie»: il profilo di chi ringrazia. Mai una posizione.
  Valgono le regole di ogni push (`notify_push`, i blocchi).
- **Muto**, per un'attività o per tutte: niente notifica e niente righe in
  `cheers` per chi fa sport; i tifi **si contano lo stesso** (`people`),
  così a fine attività si può dire quanti hanno tifato e ringraziarli. Chi
  tifa non lo viene a sapere.
- **Il «grazie»** segna i tifi come ringraziati (`thanked`): due volte è
  una volta. Vale anche quando la riga della live non c'è più (va via un
  giorno dopo la fine), finché i tifi ci sono.
- **Sette giorni**: chi ha tifato si tiene 7 giorni, come dice la pagina
  della privacy, poi si cancella. Ogni lettura lascia già fuori i più
  vecchi; la cancellazione la fa la prima richiesta che arriva al modulo,
  al più ogni 10 minuti. Chi ha tifato ed è poi tenuto a parte (blocco,
  account nascosto) non si legge e non si conta più.
- Test in `test_live_cheers.py`.

#### La campanella «è partito» (TASK-592 parte C, ADR-0456)

Chi segue una persona può chiedere di essere avvisato quando parte dal
vivo. Spenta di partenza, persona per persona. Come la mappa: il server
c'è, l'app la usa dietro `LIVE_MAP_ON`. Modulo `live_bells.py`, tipi in
`liveBell.ts`, esempio in `fixtures/live-bell.json`. Tutti gli endpoint
vogliono l'account.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /users/{public_id}/live-bell` | la campanella di chi chiede su quella persona | `200` `LiveBell` (`on`); `404` per un id che non c'è o una persona tenuta a parte |
| `PUT /users/{public_id}/live-bell` | la accende; due volte è una volta | `204`; `422` se non la si segue (richiesta non ancora accettata compresa) o è se stessi; `404` come sopra |
| `DELETE /users/{public_id}/live-bell` | la spegne | `204`, anche se era spenta; `404` come sopra |

- **Chi è seguito non sa** chi ha acceso la campanella: nessun endpoint lo
  dice.
- **Chi fa partire l'avviso**: non la partenza della live
  (`live_shares.py` non si tocca), ma un giro ogni 30 secondi
  (`LiveBellRound`, avviato e fermato attorno al ciclo di vita dell'app).
  Cerca le live cominciate negli ultimi 10 minuti, ancora in corso e che
  chi segue può aprire (`audience_feed` `followers` o `everyone`), e avvisa
  le campanelle di chi le ha cominciate. L'avviso arriva quindi entro
  mezzo minuto dalla partenza. Una campanella accesa quando la persona è
  fuori da più di 10 minuti non dice nulla di quell'uscita.
- **Chi può essere avvisato si richiede in quel momento**, non
  all'accensione: il follow ancora accettato, nessun blocco in uno dei due
  versi, nessun account nascosto. Una campanella rimasta dopo la fine del
  follow non manda nulla, risponde `on: false` e il giro la cancella (al
  più ogni 10 minuti).
- **Al più una al giorno per persona** (`told_at`): la riga si prende in
  una sola istruzione (`UPDATE … RETURNING` su righe prese con `FOR UPDATE
  SKIP LOCKED`), così due processi non avvisano due volte. Il giorno è
  speso prima che la notifica parta: se in quel momento il server si
  riavvia, o Expo non risponde, quella si perde. Al più 50 campanelle per
  giro, perché tutte le notifiche dell'API partono da un solo thread, una
  dopo l'altra, e un messaggio o un follow aspetterebbe dietro a queste;
  le altre passano al giro dopo, circa 1000 nei 10 minuti. Oltre, si
  perdono. Un giro pieno scrive nel log quante ne ha lasciate indietro;
  uno che non è pieno non scrive niente.
- **Chi ha chiesto «Remind me»** di una live programmata è avvisato da
  quella (`planned_live_started`), non una seconda volta da qui, e il suo
  giorno è speso: un'altra live della stessa persona nelle 24 ore dopo non
  fa suonare la sua campanella.
- **Solo notifica push**: `live_started` non entra nella campanella
  dell'app né nell'email del giorno, dove «è partito» si leggerebbe quando
  non è più vero. Testo «{name} started: {sport}», con lo sport come lo
  chiama l'app nelle cinque lingue (`sport_words.py`, copiato dalle tabelle
  dell'app); per uno sport senza nome «{name} started an activity». I
  dati: `kind` e `share_id`. **Mai una posizione né un luogo.** L'app apre
  la live con `GET /live-shares/{id}`, che richiede di nuovo se chi legge
  può vederla. Valgono le regole di ogni push (`notify_push`, i blocchi).
- Test in `test_live_bells.py`.

#### Le live programmate e la fila «Live» del Feed (TASK-468 parte A2a, ADR-0381)

Una live fatta in anticipo, una gara per esempio: sport, titolo, giorno e
ora, chi la segue (`followers` o `everyone`) e se vede il battito. Il codice
in `planned_lives.py`, montato da `install_live_shares`; tipi in
`plannedLive.ts` (`PlannedLiveRequest`, `PlannedLiveChange`,
`PlannedLiveStart`, `PlannedLivePost`, `LiveItem`, `LivesPage`), esempi in
`fixtures/planned-live-request.json`, `planned-live.json`,
`lives-page.json`. Tutti vogliono il token d'account.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /me/planned-lives` | `activity`, `title` (1–60, una riga, filtro dei commenti), `starts_at` (da adesso a 60 giorni), `audience_feed` (default `followers`), `heart_visible` (default `false`) | `201` `LiveItem`; `422` oltre 10 non finite |
| `GET /me/planned-lives` | le mie non finite e non pubblicate, la più vicina prima, con `can_start` | `200` `LiveItem[]` |
| `PUT /me/planned-lives/{id}` | cambia quello che si dà, solo prima della partenza | `200` `LiveItem`; `404`; `422` se è partita |
| `DELETE /me/planned-lives/{id}` | la toglie coi promemoria; una live partita va avanti per conto suo | `204`; `404` |
| `POST /me/planned-lives/{id}/start` | la sua live: da un'ora prima a tre ore dopo, col suo pubblico e il suo battito; senza link se non lo si chiede (`link`) | `201` `LiveShareCreated`; `404`; `422` fuori dalle ore o se è già in corso |
| `PUT /me/planned-lives/{id}/post` | `drawing_id`: il post che è diventata (scelta 5) | `204`; `404` per un post non suo |
| `GET /planned-lives/{id}` | una live programmata, anche finita (`ended`) | `200` `LiveItem`; `404` a chi non può |
| `PUT` / `DELETE /planned-lives/{id}/reminder` | «Remind me» o no: due volte è una | `204`; `404`; `422` se è già partita (solo `PUT`) |
| `GET /lives?limit=&cursor=` | la fila del Feed | `200` `LivesPage` |
| `GET /users/{public_id}/lives` | le live non finite di un profilo che chi chiede può vedere | `200` `LiveItem[]`; `404` come il profilo |

- **Chi vede**: il proprietario; gli altri se non sono lontani per un
  blocco (dei due versi) o un nascosto, e se la live è `everyone` o lo
  seguono. A chi non può, `404`, mai `403`.
- **La fila** (scelta 7 dell'utente): solo le proprie e quelle di chi si
  segue, **mai quelle di uno sconosciuto**, anche `everyone` (quelle si
  aprono dal profilo o da un link). Ci sono le programmate e le live messe
  nel Feed senza programmarle (`audience_feed` di `POST /me/live-shares`,
  scelta 6). Prima quelle in corso (anche `finished` per l'ora del
  riepilogo), l'ultima partita prima; poi le programmate, la più vicina
  prima. A pagine: `limit` 1–50, `next` è il `cursor` della pagina dopo.
  Escono: una programmata mai partita tre ore dopo la sua ora, una live
  fermata o scaduta, una programmata diventata post.
- **`LiveItem`**: `id` è quello della programmata, o della live per una
  messa nel Feed senza programmarla (`planned_live_id` `null`); `share_id`
  c'è solo mentre è in corso o finita da meno di un'ora, e apre `GET
  /live-shares/{id}`; `state` è `planned`, `live`, `paused`, `finished`
  o `ended`; `distance_m` e `duration_s` sono gli ultimi numeri, per la
  scheda; `reminded` è il «Remind me» di chi chiede; `can_start` vale
  solo per il proprietario.
- **«Remind me»** (parte A2b): alla **prima** partenza riuscita (`POST
  /me/planned-lives/{id}/start`), dopo la scrittura, una push
  `planned_live_started` a chi l'ha chiesto e la vede ancora: mai al
  proprietario, a chi è lontano per un blocco, a chi non lo segue più per
  una live «followers». Testo «{name} is live: {title}» (it «{name} è live:
  {title}», più de, es, fr); dati `{kind, planned_live_id, share_id}`
  (`fixtures/planned-live-push-data.json`, `PlannedLivePushData`) per
  aprire la schermata dal vivo. Una ripartenza dopo uno stop non la manda
  di nuovo; nessun giro periodico, nessuna migrazione. Le regole di
  `push.py` valgono come per le altre (push accese, token). Test in
  `test_planned_lives.py`.

#### Il video di una live (TASK-667 parte B1, ADR-0486)

Chi fa una live può aggiungerle un video dal vivo che sta **su YouTube o
su Twitch**: MuW non riceve, non distribuisce e non conserva video, tiene
solo dove si trova. Tipi in `shared-types/src/liveShare.ts`
(`LiveShareVideo`, `LiveVideoRequest`, `LiveVideoState`, e `video` in
`LiveView`), esempi in `fixtures/live-video-request.json`,
`live-video-state.json`, `live-view-video.json` e i casi dei link in
`live-video-links.json`; il codice in `live_videos.py` e
`live_video_link.py`; la tabella `live_share_videos` (migrazione 0139).
Nell'app tutto è dietro `LIVE_VIDEO_ON`, spento.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/live-shares/{id}/video` | il video che la propria live porta adesso, e se l'account ha già detto di avere 18 anni | `200` `LiveVideoState` (`video` o `null`, `adult_confirmed`); `404` se non è sua |
| `PUT /me/live-shares/{id}/video` | `url` (il link incollato) e, facoltativo, `adult` («ho almeno 18 anni», detto adesso); un secondo `PUT` cambia il video | `200` `LiveVideoState`; `404` se non è sua; `410` se è finita, fermata o scaduta; `422` per un link non ammesso o senza la conferma; `429` oltre 20 al minuto per account |
| `DELETE /me/live-shares/{id}/video` | toglie il video; la live continua | `204`, anche la seconda volta e a live finita; `404` se non è sua |

- **Il link non si tiene.** Il server lo legge con le stesse regole
  dell'app (`live_video_link.py` come `liveVideoLink.ts`: solo gli host di
  YouTube e di Twitch, niente porta né credenziali, al più 500 caratteri)
  e tiene **piattaforma e id**: l'id di 11 caratteri del video di YouTube,
  il nome del canale di Twitch in minuscolo. L'indirizzo da aprire si
  ricostruisce sempre dall'id, così nessuno viene mai mandato a un
  indirizzo scelto da un altro. Tutto il resto è `422` «Use a YouTube or
  Twitch link.», compresi `/embed/live_stream` (la diretta di un canale) e
  `/embed/videoseries` (una playlist) di YouTube, che hanno la lunghezza di
  un id ma non sono un video. I casi di `live-video-links.json` li leggono le prove
  del server e quelle dell'app: i due lettori danno la stessa risposta su
  ognuno.
- **«I am 18 or older»** (scelta 10 dell'utente): senza, `422` «To add a
  video, confirm that you are 18 or older.». È **la stessa conferma della
  mappa Live** (`live_map_prefs.adult_confirmed_at`): detta una volta vale
  per tutte e due, e resta la data della prima volta. Dirla qui **non
  cambia chi vede l'account sulla mappa**: chi non ha mai scelto resta
  `nobody` (la riga nuova nasce così), chi ha scelto resta com'è, e
  nessuna live finisce sulla mappa. Un link rifiutato non registra la
  conferma.
- **Chi lo riceve** (scelta 2): chi può già aprire la live nell'app. `GET
  /live-shares/{id}` porta `video`: `{platform, id, mine}` o `null`;
  `platform` è `youtube` o `twitch`, `mine` vale per chi ha la live.
  **`GET /live?t=`** (la pagina del sito) e la vista dei contatti di
  sicurezza hanno il campo sempre `null`: il video sulla pagina è la parte
  D. **`GET /live-map` non lo porta mai**: a uno sconosciuto della mappa
  non arriva nemmeno l'id della live. Da `stopped` o `expired` non c'è
  più; nell'ora dopo `finished` sì, e non se ne aggiunge uno nuovo.
- **Segnalato** (`POST /reports` con `kind: "live_video"` e l'id della
  live, sotto in «Block and report»): solo da chi può aprire la live.
  «Hide» dell'email lo nasconde a tutti tranne a chi ha la live
  (`live_share_videos.hidden_at`); la live resta. Quello che è nascosto
  resta nascosto se chi ha la live cambia il video, e anche se lo toglie e
  ne aggiunge un altro: togliere il video svuota la riga e la lascia lì,
  così vale anche un «Hide» premuto dopo che il video è stato tolto. Lo
  rimostra solo «Undo». Il video cambia sotto lo stesso id: chi aveva
  segnalato quello di prima e segnala di nuovo fa una segnalazione
  **nuova**, con la sua email (la riga in `reports` resta una).
- **Quanto resta**: la riga va via con la live (un giorno dopo la fine) e
  con l'account. Nella copia dei propri dati c'è il video delle proprie
  live, non quello delle live degli altri. Il log non scrive il link né
  l'id del video.
- **Un'app o una pagina di prima** ignorano il campo `video`; un server di
  prima non ha i tre endpoint (`404`). Il server esce prima dell'app.
- Test in `test_live_videos.py` e `test_live_video_link.py`.

### Run stats (TASK-410 parte C, ADR-0340)

I dati della pagina del post oltre a metri e tempo: passi, profilo del
dislivello, cadenza, calorie, battito. Token richiesto; il codice in
`run_stats.py`, la tabella `run_stats` (`DATABASE.md`); esempi in
`fixtures/run-stats-request.json` e `fixtures/run-stats.json`; tipi
dell'app in `apps/mobile/src/api/runStats.ts`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PUT /me/activities/{key}/stats` | quello che sa il telefono a fine attività: `elevation` (2–120 punti `{distance_m, altitude_m}`, lungo la corsa), `cadence_spm`, `kcal` | `200` `RunStats` come lo vede l'autore; `404` per una chiave non sua |
| `GET /drawings/{id}` | il campo nuovo `stats`, `RunStats` o `null` | come prima |

- **I passi li conta il server** dalla traccia (`runs.track`, M in
  secondi) e dalle pause, a ogni `PUT …/stats`: per ogni km (`splits_km`) e
  ogni miglio (`splits_mile`) `{n, seconds, partial_m}`, il tempo in
  movimento al decimo di secondo. Le pause chieste dal corridore non
  contano né metri né secondi, come in `activities.py`. Quello che resta
  dopo l'ultimo intero è un passo marcato con `partial_m` (i suoi metri),
  solo da 100 m in su. Una corsa senza traccia (piscina, palestra) non ne
  ha.
- **Tutto ogni volta**: un campo non mandato o `null` è un dato che non
  c'è. Le calorie le conta il telefono col corpo dell'autore e manda solo
  il numero; la cadenza oggi non la manda nessuno (`null`).
- **Già filtrato**: in `GET /drawings/{id}` battito (`heart`, da
  `runs.heart_*` di TASK-409 B) e `kcal` arrivano a chi guarda solo se
  l'autore mostra il battito (`runs.heart_shown`; la scelta 2,
  «Visibili, nascondibili»); all'autore sempre. Un dato spento non esce
  dal server. Senza nessun dato, o per una corsa di prima, `stats` è
  `null`. **`GET /feed` non lo manda.**
- Backfill dei passi per le corse vecchie: `python -m
  shaperoute_api.run_stats`, solo col sì dell'utente. Test in
  `test_run_stats.py`.
- **Il meteo** (TASK-410 parte E; `run_weather.py`, esempio in
  `fixtures/run-stats-weather.json`, test in `test_run_weather.py`):
  `weather` `{temperature_c, symbol, wind_ms}`, temperatura e vento (m/s)
  al decimo, `symbol` il `symbol_code` di MET Norway. Il server lo chiede a
  MET Norway (Locationforecast, lo stesso trasporto di `resort_weather.py`)
  **dopo la risposta** a `PUT …/stats`, fuori dalla sua transazione, solo
  per una corsa `source = muw` con una traccia, non sulla neve (`skiing`,
  `xc_skiing`, `ski_touring`, `snowshoeing`), quando il `PUT` arriva entro
  3 ore dalla fine (l'ultimo punto della traccia). Va a MET il primo punto
  arrotondato a 2 decimali (~1 km), senza altitudine. L'ora tenuta è quella
  che contiene la fine o, MET non dando le ore passate, la più vicina entro
  3 ore. Si chiede **una volta**: senza risposta resta `weather: null` e non
  si riprova; un altro `PUT …/stats` lo conserva. Lo vede chi vede il post
  (non dice niente del corpo). Solo il server avviato da `__main__`
  (`install_run_weather`) chiede: un'app di `create_app`, come nei test,
  non va mai in rete.
- **I tratti di una giornata di sci** (TASK-424 parte C2b, con TASK-429;
  tipi in `packages/shared-types/src/skiParts.ts`, esempi in
  `fixtures/ski-parts-request.json` e `fixtures/drawing-ski.json`, test in
  `test_ski_parts.py`). Il telefono può mandare in più `ski_parts`, al più
  500, nell'ordine della giornata:
  `{kind: "lift"|"descent", n, start_ms, end_ms, moving_s, metres,
  height_m, top_mps}`. `start_ms` ed `end_ms` sono sull'orologio dei
  `time_ms` della traccia; `moving_s` non supera la durata del tratto;
  `top_mps` è `null` per una risalita. L'API li tiene in `stats` con
  `start_s`/`end_s` al posto dei millisecondi (secondi dal primo punto
  tenuto della traccia, come la M di `runs.track`), e calcola
  `ski_descents` `{metres, moving_s}`, la somma delle sole discese. Una
  lista vuota o assente è nessuno. `GET /drawings/{id}` dà `ski_parts` e
  `ski_descents` dentro `stats`, a chi vede il post; ogni lista di post
  (`GET /feed`, il profilo, la stazione, la ricerca, le gare) dà
  `ski_descents` sul post, `null` senza tratti: il Feed ci conta le
  calorie dello sci come la fine della giornata.
  **Prima il server, poi l'app**: un server senza C2b rifiuta un
  `PUT …/stats` con `ski_parts` (422, `extra="forbid"`) e la giornata
  perde tutti i suoi dati. Nessuna app manda i tratti prima che il server
  con C2b sia acceso.

- **I numeri di un volo** (TASK-305 parte R5a, ADR-0375; tipi in
  `packages/shared-types/src/flightBests.ts`, esempi in
  `fixtures/flight-stats-request.json` e `fixtures/flight-bests.json`, test
  in `test_flight_bests.py`).
  - Il telefono può mandare in più `max_alt_m` (−1000…10000 m, il punto
    più alto dal GPS, tenuto al metro) e `top_speed_mps` (0…100 m/s, la
    velocità massima sul suolo, tenuta al centesimo). Il profilo ridotto a
    120 punti e i metri della traccia non li danno.
  - Il server li tiene in `stats` **solo per un volo** (`paragliding`): per
    gli altri sport sono ignorati, non rifiutati. Non escono in
    `GET /drawings/{id}`.
  - **`GET /me/flight-bests`**, solo del proprietario (401 senza token):
    `{highest, longest, farthest, fastest}`, cioè metri, secondi in
    movimento, metri, m/s. Ognuno è `{id, started_at, value}` (`id` è la
    chiave dell'app, come in `/me/activities`) o `null` senza un volo che
    lo abbia; un valore zero non è un record. A parità vince il primo
    volato, e un volo cancellato porta via i suoi record. Voli privati
    compresi.
  - **Prima il server, poi l'app**: un server senza R5a rifiuta i due campi
    (422, `extra="forbid"`).
- **I numeri di un'uscita in acqua** (TASK-533 parte C1, ADR-0428
  «precisazione C»; esempio in `fixtures/water-stats-request.json`, test in
  `test_water_outings.py`).
  - Vela, windsurf, kitesurf e surf mandano `top_speed_mps` come un volo:
    la velocità massima tenuta 10 secondi (3 nel surf), contata dalla
    traccia a fine uscita (`water/topSpeed.ts`). Il server la tiene in
    `stats` per i quattro sport.
  - Il surf manda in più `waves` (0…1000, le onde contate dalla traccia,
    una stima) e `longest_wave_m` (0…5000 m, l'onda più lunga, al decimo).
    Tenuti **solo per `surfing`**; per gli altri sport ignorati, non
    rifiutati. Non escono in `GET /drawings/{id}`: li dà
    `GET /me/sport-outings`.
  - **Prima il server, poi l'app**: un server senza C1 rifiuta `waves`
    (422); l'app rimanda i numeri senza (`sendRunStats`).
- **A piedi e in volo, hike & fly** (TASK-305 parte R6a, ADR-0375
  «precisazione R6»; tipi in `packages/shared-types/src/flightParts.ts`,
  esempi in `fixtures/flight-parts-request.json` e
  `fixtures/flight-split.json`, test in `test_flight_parts.py`).
  - Il telefono può mandare in più `flight_parts`, al più 200,
    nell'ordine del volo.
  - Ogni tratto è `{kind: "foot"|"air", start_ms, end_ms, moving_s,
    metres, climb_m, max_alt_m}`: i tempi sono sull'orologio dei `time_ms`
    della traccia, `moving_s` non supera la durata del tratto, e
    `max_alt_m` è `null` senza quote.
  - Il server li tiene in `stats` **solo per un volo**, come i tratti dello
    sci: `start_s`/`end_s` in secondi dal primo punto tenuto. Calcola anche
    `flight_split` `{foot, air}`, ognuno `{seconds, metres, climb_m,
    max_alt_m}`, ma solo se il volo ha tratti di tutti e due i tipi. Per gli
    altri sport li ignora.
  - `GET /drawings/{id}` dà `flight_parts` e `flight_split` dentro
    `stats`. Ogni lista di post (Feed, profilo, ricerca, gare, stazione) dà
    `flight_split` sul post, `null` senza tratti a piedi: il Feed ci scrive
    «On foot {time} · In the air {time}».
  - **I tratti in aria sulla linea** (parti R6d e R6e, `flight_legs.py`,
    esempio in `fixtures/activity-flight.json`): `GET /me/activities/{key}`
    e `GET /drawings/{id}` di una gara danno `flight` `{air, split}`.
    `air` è una lista di coppie `[from, to]`, indici dei punti di `track`;
    `split` è lo stesso `flight_split`. Manca per ogni altra attività, per
    un volo senza tratti a piedi e, nel post, se la sua linea non ha i
    punti della corsa.
  - **Prima il server, poi l'app**: un server senza R6a rifiuta
    `flight_parts` (422).

### Ski names (TASK-375 parte D2, ADR-0319)

`GET /drawings/{id}/ski-names`, con il token: gli impianti presi e le piste
fatte nella giornata di sci del post.

**Il formato**
- La risposta ha la forma di `packages/shared-types/fixtures/ski-names.json`,
  cioè `{"lifts": [...], "pistes": [...]}`.
- Ogni voce è `{"name", "type", "times"}`, una volta sola e nell'ordine
  della giornata.
- `type` è l'`aerialway` dell'impianto o la `piste:difficulty` della pista,
  vuoto se OSM non la dà.
- Gli impianti senza nome non ci sono.

**Da dove vengono**
- I nomi si trovano una volta, quando la giornata si salva (`PUT
  /me/activities/{key}` con `activity` `skiing`), dai riquadri dello sci
  della cache (`MAPS.md`, «Impianti e piste da sci da un estratto»).
- Si confronta la traccia sul server, e la posizione non va ad altri
  servizi.
- Un server avviato senza `install_ski_names`, come i test, salva la
  giornata senza nomi.

**Le risposte**
- **`404`:** per chi non può vedere il post, come per il dettaglio. Anche
  per un'app che in `X-MuW-Reads` non dice `skiing` (TASK-387).
- **Due elenchi vuoti:** per un'altra attività e per una giornata senza
  nomi trovati. L'app allora non mostra niente.

### Ski resorts (TASK-406 parte A, ADR-0338)

Le stazioni sciistiche del mondo, per la ricerca «Ski» e per la giornata di
sci. Sono uguali per tutti e non contengono dati degli utenti, quindi non
serve il token. La chiave dell'API serve come su ogni percorso.

**Le rotte**
- **`GET /ski-resorts?q=…`**: le stazioni il cui nome contiene `q`, senza
  badare a maiuscole e minuscole.
  - Prima i nomi che cominciano con `q`, poi per numero di impianti, poi
    per nome.
  - `q` è lungo al massimo 60 caratteri; `%` e `_` si leggono come testo.
  - Da TASK-549 parte C (ADR-0433) si trova anche senza accenti e parola
    per parola, in qualunque ordine: ogni parola di `q`, senza accenti,
    deve cominciare una parola del nome («solden» trova «Sölden»,
    «campiglio brenta» trova «Campiglio Dolomiti di Brenta»). Lo legge
    `name_folded` (migrazione `0099`): una stazione non ancora importata di
    nuovo si trova solo come prima.
- **`GET /ski-resorts?lat=…&lon=…`**: le più vicine, dalla più vicina, con
  `away_m`, i metri fino al centro della stazione. La posizione resta fuori
  dal registro degli accessi, come ogni query string.
- **`limit`**: da 1 a 50, 20 se manca. Vale per le due ricerche.
- **`GET /ski-resorts/{id}`**: una stazione, oppure `404`.

**La forma**
- Ogni stazione è: `id`, `name`, `country` (ISO 3166-1 alpha-2 o `null`),
  `region`, `lat`, `lon`, `bbox` (`[south, west, north, east]`), `lifts`,
  `piste_km`, `piste_km_by_difficulty` (per esempio `{"easy": 35.9}`),
  `min_elevation_m`, `max_elevation_m`, `website`, `away_m`.
- `away_m` è `null` tranne nella ricerca per posizione.
- Le ricerche rispondono `{"resorts": [...]}`.
- Una stazione data come punto ha come `bbox` il suo centro.
- `icon_url` (TASK-549 parte C): il percorso dell'icona della stazione,
  `/ski-resorts/{id}/icon?v=…` (`v` cambia con l'icona). C'è solo quando
  la stazione ne ha una non tolta **e** `SHAPEROUTE_RESORT_ICONS` è acceso;
  altrimenti la chiave manca. Un'app di prima legge oltre. «Your resorts»
  (`GET /me/ski-resorts`) non la dà.

**L'icona (TASK-549 parte C, ADR-0433)**
- **`GET /ski-resorts/{id}/icon`**: l'immagine, `image/png`, `image/jpeg`
  o `image/x-icon`, con `X-Content-Type-Options: nosniff` e `Cache-Control:
  private, max-age=604800`. Serve la chiave dell'API come ogni percorso.
- **`404`** «This ski resort has no icon.» quando l'interruttore è spento
  (sempre, anche per una stazione che non c'è), per una stazione senza
  icona o con l'icona tolta; «No ski resort with this id.» per una che non
  c'è, a interruttore acceso.
- **Da dove viene:** l'icona che il sito ufficiale della stazione dichiara
  per sé (`apple-touch-icon`, poi la `icon` più grande, poi
  `/apple-touch-icon.png` e `/favicon.ico`), dal `website` di
  OpenSkiData. La prende solo il comando a mano `python -m
  shaperoute_api.resort_icons`, mai l'API, mai all'avvio né a orario: una
  GET della pagina e una dell'icona, User-Agent `MuW/1.0
  (https://getmuw.app)`, 4 secondi ciascuna, solo verso indirizzi
  pubblici (mai privati o locali, nemmeno dopo un redirect). Tenuta: PNG,
  JPEG o ICO riconosciuti dai primi byte (mai SVG), al più 64 KB, almeno
  64 px sul lato corto. `--off ID` la toglie a una stazione che lo chiede,
  `--on ID` la ridà.
- **È un marchio della stazione**, senza licenza: scelta dell'utente
  (TASK-549, domanda 2). L'app la mostra piccola accanto al nome, mai negli
  store né nei post; senza icona, il suo segno.

**Gli errori**
- **`422`:** né `q` né `lat` e `lon`, oppure tutti e due, oppure un valore
  fuori dai limiti.
- **`404`:** un id che non c'è.

**Da dove vengono**
- Le stazioni vengono da OpenSkiData (`MAPS.md`, «Le stazioni sciistiche da
  OpenSkiData»), con `resort_import.py`.
- Da TASK-549 parte C l'import tiene anche le aree senza stato con impianti
  e piste da discesa, e quelle senza nome con almeno 3 impianti, col nome
  del loro paese: quello della fonte, altrimenti Geoapify (la chiave
  `GEOAPIFY_API_KEY` dei luoghi delle corse), a cui va solo il centro
  dell'area arrotondato a circa un chilometro. Senza chiave o senza paese
  restano fuori.
- I tipi sono in `packages/shared-types/src/skiResorts.ts` (parte C), con
  gli esempi `fixtures/ski-resorts.json` e `ski-resort-weather.json`.

**Il meteo (TASK-406 parte B)**
- **`GET /ski-resorts/{id}/weather`**: il meteo della stazione da MET
  Norway (Locationforecast 2.0 compact), in basso e in cima.
- **La risposta:** `resort_id`, `attribution` (`"MET Norway"`, da mostrare
  accanto), `stale`, `base` e `top`.
- **`base` e `top`:** ognuno ha `altitude_m`, `updated_at` (quando l'ha
  fatto MET Norway), `hours`, `fresh_snow_cm` e `snow_estimate`.
  - `hours` sono le prossime 24 ore, dall'ora in corso: `time` (UTC),
    `temperature_c`, `wind_ms`, `symbol` (il `symbol_code` di MET Norway) e
    `precipitation_mm`.
  - `fresh_snow_cm` è la neve fresca attesa in quelle ore. È una
    **stima**, non un bollettino, e per questo `snow_estimate` è sempre
    `true`: la precipitazione delle ore a 0,5 °C o meno, 1 mm d'acqua per
    1 cm di neve.
  - `days` (TASK-549 parte B, ADR-0433) sono i prossimi 7 giorni, da oggi,
    sull'ora della stazione (UTC più la longitudine divisa per 15,
    arrotondata): `day`, `low_c`, `high_c`, `symbol` (il più frequente,
    prima fra le 8 e le 18), `precipitation_mm` e `fresh_snow_cm`, stimata
    come sopra. Dalle ore di MET Norway finché ci sono, poi dai suoi passi
    di 6 ore. Un'app di prima legge oltre.
- **Le quote:** `base` è `min_elevation_m` e `top` è `max_elevation_m`.
  Con una quota sola, o due uguali, `top` è `null`. Senza quote c'è solo
  `base`, con `altitude_m` `null`: la quota allora la sceglie MET Norway
  dal suo terreno.
- **A MET Norway** va solo il centro della stazione, con 4 decimali, e la
  quota. Mai la posizione di chi chiede. Lo chiama il server, mai il
  telefono, con un User-Agent `MuW/1.0 (https://getmuw.app)`, più il
  contatto di `SHAPEROUTE_MET_CONTACT` se c'è. Aspetta al massimo 4
  secondi.
- **La cache:** ogni risposta resta in memoria fino al suo `Expires`, al
  massimo 6 ore, oppure 30 minuti se l'`Expires` manca. Poi si richiede
  con `If-Modified-Since`. La chiave è il centro arrotondato più la quota.
- **`stale: true`:** MET Norway non ha risposto, e si dà l'ultima
  previsione tenuta. Le ore partono comunque da quella in corso.
- **Gli errori:** `404` per una stazione che non c'è, senza chiedere
  niente a MET Norway. `503` «The weather is not available now; try again
  later.» quando MET Norway non risponde e non c'è niente in cache.
- **Il codice:** `resort_weather.py`.

**La giornata di sci: stazione, modello e neve (TASK-406 parte D1)**

Queste tre rotte chiedono il token: toccano le giornate dei membri.
- **`PUT /me/activities/{key}/ski`**: chi scia scrive della sua giornata,
  dopo averla salvata, come il post (`/post`). La giornata si manda come
  prima.
  - **Il corpo:** `{"resort_id", "gear", "snow"}`, ognuno `null` se non
    c'è (`ski-day-request.json`).
    - `resort_id` è una stazione di `GET /ski-resorts`.
    - `gear` è testo libero, al più 60 caratteri, «sci» o «snowboard» più
      marca e modello. Gli spazi in più si tolgono, e vuoto vale `null`.
    - `snow` è uno di `powder`, `groomed`, `icy`, `spring`, `heavy`.
  - **Come si scrive:** sempre intero, e vince l'ultimo. Quello che manca
    diventa `null`.
  - **La risposta:** `{"resort", "gear", "snow"}` (`ski-day.json`), con
    `resort` come `{"id", "name"}` oppure `null`.
  - **Gli errori:**
    - `404` per una corsa che l'account non ha;
    - `422` per un'attività diversa da `skiing` («Only a day of skiing has
      a resort, gear and snow.»);
    - `422` per una stazione che non c'è, una neve fuori dai cinque o un
      campo in più.
- **`GET /drawings/{id}/ski-day`**: la stessa forma, sul post. La vede
  chi vede il disegno, come i nomi di impianti e piste.
  - Chi non può aprirlo, o un'app che non legge `skiing` (`X-MuW-Reads`),
    riceve `404`.
  - Per un'altra attività, o una giornata senza queste cose, risponde
    tutto `null`.
  - Una stazione tolta da un import (`--clean`) lascia la giornata senza
    stazione: `resort` diventa `null`.
- **`GET /ski-resorts/{id}/snow`**: la neve segnata dai membri nella
  stazione nelle ultime 24 ore (`resort-snow.json`).
  - **La risposta:** `resort_id`, `since` (l'inizio delle 24 ore) e
    `snow`, una lista di `{"snow", "days"}`. Prima la neve segnata più
    volte, poi nell'ordine dei cinque. Vuota se nessuno ne ha segnata.
  - **Cosa conta:** una giornata `skiing` finita dopo `since`, con quella
    stazione e una neve, il cui post chi chiede vede su un profilo
    (`shown_sql`: per tutti, o per i follower se li segue, mai attraverso
    un blocco).
  - Solo numeri, mai chi.
  - `404` per una stazione che non c'è.
- **Il codice:** `ski_days.py`. Migrazione `0056`, tipi in
  `packages/shared-types/src/skiDays.ts`.

**Seguire una stazione e i suoi post (TASK-406 parte D3a)**

Chiedono tutte il token.
- **`PUT /me/ski-resorts/{id}/follow`**: segue la stazione, `204`. Due
  volte vale una. `404` per una stazione che non c'è.
- **`DELETE /me/ski-resorts/{id}/follow`**: non la segue più, `204`, anche
  se non la seguiva.
- **`GET /me/ski-resorts`**: «Your resorts», le stazioni seguite, l'ultima
  seguita prima, al più 200. La forma è quella di `GET /ski-resorts`, con
  `away_m` `null` (`followed-resorts.json`). Nessuna notifica (la scelta
  dell'utente).
- **`GET /ski-resorts/{id}/drawings?cursor=…&limit=…`**: i post delle
  giornate di sci con quella stazione (`ski_resort_id` della D1).
  - Solo quelli che chi chiede vede su un profilo (`shown_sql`), e solo se
    l'app legge `skiing` (`X-MuW-Reads`).
  - Dalla giornata più recente, a pagine: `posts`, `next`, `total`
    (`resort-posts.json`). Ogni post ha il suo `author`, come nel Feed.
  - `404` per una stazione che non c'è.
- **Il codice:** `resort_follows.py`. Migrazione `0062`, tipi in
  `packages/shared-types/src/resortFollows.ts`.

**I tratti della giornata e la stagione (TASK-429 parte C1, ADR-0357)**

Il telefono manda risalite e discese della giornata a «Salva», come
`ski_parts` dei run-stats (`PUT /me/activities/{key}/stats`, TASK-424 parte
C2b). Il server tiene la traccia con le ore ma senza le quote, quindi non
le trova da sé: le giornate salvate prima non ne hanno (scelta dell'utente
del 2026-11-10).
- **`GET /drawings/{id}/ski-day`** dà in più `parts`, solo quando la
  giornata li ha (`ski-day-parts.json`); senza, la risposta è quella di
  prima, senza la chiave. Il `PUT` della giornata non la dà mai.
  - Ogni tratto, nell'ordine della giornata: `kind` (`lift`|`descent`),
    `n` (contati a parte: «L2», «3»), `start_s` ed `end_s` sui secondi
    della traccia del server, `moving_s`, `metres`, `height_m` (salito o
    sceso), `top_mps` (null per le risalite);
  - `from_fix` e `to_fix`: il primo e l'ultimo punto della traccia del post
    nel tratto (il post la mostra intera, ADR-0330), null se nessuno;
  - `name`: l'impianto o la pista, trovato come per la giornata intera
    (`ski_names.py`) sul pezzo di traccia del tratto; null se nessuno.
  - I nomi si cercano alla lettura e restano in una cache di ogni processo:
    al più 256 giornate, per 10 minuti, per corsa e per l'ultimo invio dei
    run-stats. L'API gira in più processi (ADR-0242), quindi ognuno ha la
    sua.
- **`GET /me/ski-season?from=YYYY-MM-DD&to=YYYY-MM-DD`**, con il token: le
  proprie giornate di sci iniziate fra i due giorni (UTC, compresi) e le
  somme dei loro tratti (`ski-season.json`): `days`, `days_with_parts`,
  `skied_m` e `vertical_m` delle discese, `descents`, `lifts`, `top_mps`,
  `moving_s`. Una giornata senza tratti conta solo in `days`. `422` se `to`
  viene prima di `from`, o per più di 400 giorni. Da TASK-549 parte A
  (ADR-0433) anche `resorts`, le stazioni delle giornate per la mappa «dove
  hai sciato»: `id`, `name`, `lat`, `lon` del centro, `days` e `vertical_m`
  (dalle giornate coi tratti), prima quella con più giornate, poi con più
  metri in discesa, poi per nome. Una giornata senza stazione conta nelle
  somme e in nessuna stazione. Un'app di prima legge oltre.
- **`GET /me/ski-days?from=YYYY-MM-DD&to=YYYY-MM-DD`**, con il token
  (TASK-549 parte A): le proprie giornate di sci iniziate fra i due giorni,
  la più recente prima, pubblicate o no, al più 400
  (`ski-season-days.json`). Ognuna con `key`, `started_at`, `distance_m`,
  `duration_s`, `place`, `resort` (`id`, `name`) e `snow` (null quando non
  scelti), `has_parts` e le somme dei suoi tratti (`vertical_m`, `skied_m`,
  `descents`, `lifts`, `top_mps`, `moving_s`: 0 e null senza tratti), e
  `post`: null senza post, altrimenti `id`, `visibility` (`only_me`: non
  pubblicata), le prime 3 foto nell'ordine del post (`photos`, come quelle
  di un disegno) e `photo_count`. Le foto il server le tiene solo mentre
  altri vedono il post: una giornata che vede solo chi l'ha fatta non ne
  ha. Stessi `401` e `422` della stagione.
- **Il codice:** `ski_day_parts.py`, `ski_days.py`, `ski_season.py`,
  `ski_season_days.py`; tipi in `packages/shared-types/src/skiDays.ts`
  (`SkiDayPart`, `SkiDayWithParts`) e `skiSeason.ts` (`SkiSeason`,
  `SkiSeasonResort`, `SkiSeasonDays`).

**La scheda della stazione (TASK-549 parte B, ADR-0433)**

Chiedono tutte il token; `404` per una stazione che non c'è. Nessuna
tabella nuova: si conta a ogni lettura.
- **`GET /ski-resorts/{id}/mine?from=YYYY-MM-DD&to=YYYY-MM-DD`**: «quanto
  ci hai sciato», solo le proprie giornate in quella stazione
  (`ski-resort-mine.json`). Senza `from` e `to`, tutte; con uno solo,
  `422`. `days`, `days_with_parts`, `vertical_m`, `descents`, `lifts`,
  `covered` e, per `pistes` e `lift_names`, `done` (i nomi usati in una
  giornata lì, `runs.ski_names`), `total` (i nomi delle piste o degli
  impianti della stazione) e `missing` (quelli mai fatti, per nome, al più
  50).
- **`GET /ski-resorts/{id}/lines`**: le piste e gli impianti della mappa
  della stazione (`ski-resort-lines.json`), dalle tile di sci del server
  (`ski_extract.py`) col punto di mezzo dentro il riquadro della stazione
  allargato di 0,002°. Ognuna con `id` (la way di OpenStreetMap), `kind`
  (`lift`|`piste`), `type`, `name`, `area`, `points` (lat, lon; al più 200,
  5 decimali) e `done` se una delle proprie giornate lì ha usato quel nome.
  Al più 1500 linee, prima quelle con un nome. Senza tile, `covered: false`
  e nessuna linea.
- **`GET /ski-resorts/{id}/board?from=YYYY-MM-DD&to=YYYY-MM-DD`**: la
  classifica della stagione fra chi si segue (`ski-resort-board.json`).
  `from` e `to` servono, con gli stessi `422` della stagione.
  - **Chi c'è:** chi chiede e i membri che segue (richiesta accettata).
  - **Cosa conta:** una giornata di sci nella stazione fra i due giorni, il
    cui post è pubblicato, non nascosto, e che chi chiede può aprire
    (`drawing_seen_sql`: per tutti, o per i follower se li segue); mai
    attraverso un blocco o di un account nascosto (`apart_sql`). Anche le
    proprie giornate contano solo pubblicate, così la propria riga è quella
    che vedono gli altri.
  - **Cosa esce di un altro:** `public_id`, `username`, quante giornate e i
    metri scesi. Mai l'email, mai le singole giornate.
  - Una riga a persona, al più 50: prima più metri, poi più giornate, poi
    per nome. Stessi metri e giornate, stesso `rank`; `me` segna la propria.
- **Il codice:** `ski_resort_mine.py`, `ski_resort_lines.py`,
  `ski_resort_board.py`, il meteo in `resort_weather.py`; tipi in
  `packages/shared-types/src/skiResorts.ts`.

#### Voto e après-ski condivisi, la classifica delle serate (TASK-549 parte G)

Il telefono tiene per sé voto (da 1 a 5 stelle) e après-ski (sì/no) di ogni
giornata (parte E). Il server li ha solo per una giornata su cui chi scia
sceglie di condividerli (scelta dell'utente del 2026-12-04: spento di
default, mai le bevande). Migrazione `0103_ski_day_notes.sql`.

- **`PUT /me/activities/{key}/ski-notes`**, con il token
  (`ski-day-notes.json`): `{"rating": 1–5 | null, "apres": true | false |
  null}`, non tutti e due `null` (`422`); scritto intero, vince l'ultimo.
  Solo su una propria giornata di sci: `404` per una chiave che non è
  propria, `422` per un altro sport o un campo in più (anche `drinks`).
  Risponde con le note salvate.
- **`DELETE /me/activities/{key}/ski-notes`**: non le condivide più e il
  server le dimentica; `204`, anche la seconda volta. Stessi `404` e `422`.
- **`GET /me/ski-evenings-board?from=YYYY-MM-DD&to=YYYY-MM-DD`**
  (`ski-evenings-board.json`): la classifica delle serate. `from` e `to`
  servono, con gli stessi `422` della stagione.
  - **Chi c'è e cosa conta:** come in `/ski-resorts/{id}/board`: chi
    chiede e chi segue, solo le giornate col post pubblicato, non nascosto
    e che chi chiede può aprire, mai attraverso un blocco; in più, solo le
    giornate con le note condivise. Chi non ne ha non c'è.
  - **Cosa esce:** `public_id`, `username`, `evenings` (le giornate con
    après-ski), `average_rating` (la media dei voti a un decimale, `null`
    senza voti) e `rated_days`. Mai il voto o l'après-ski di una singola
    giornata.
  - Una riga a persona, al più 50: prima più serate, poi la media più alta,
    poi per nome. Stesse serate e media, stesso `rank`; `me` segna la
    propria.
- **Il codice:** `ski_day_notes.py`; tipi in
  `packages/shared-types/src/skiDays.ts`.

### Le uscite degli sport senza «Disegna» (TASK-526 parte A, ADR-0421)

La pagina «Uscite» della modalità di Sci di fondo, Scialpinismo e Alpinismo,
e «Today» dei quattro sport d'acqua (TASK-533 parte C1, ADR-0428): solo le
proprie attività, solo numeri che l'API tiene già. Nessuna tabella nuova,
nessuna migrazione.

- **`GET /me/sport-outings?activity=…&from=YYYY-MM-DD&to=YYYY-MM-DD`**, con
  il token: le proprie attività di `activity` (`xc_skiing`, `ski_touring`,
  `alpinism`, `sailing`, `windsurfing`, `kitesurfing`, `surfing`) iniziate
  fra i due giorni (UTC, compresi), la più recente per
  prima (`sport-outings.json`). Di ognuna: `id` (la chiave, come `id` del
  calendario), `started_at`, `distance_m`, `duration_s` (pause escluse),
  `climb_m` (il dislivello contato dall'API, TASK-324; null senza quote),
  `top_m` (il punto più alto del profilo mandato dal telefono in
  `run_stats`; null senza), `top_speed_mps`, `waves`, `longest_wave_m`
  (i numeri di un'uscita in acqua mandati a fine uscita, sopra; null per gli
  altri sport e per le uscite salvate prima di C1; esempio
  `water-outings.json`), `title`, `place`. `422` per un altro sport, se
  `to` viene prima di `from`, o per più di 400 giorni.
- **Il codice:** `sport_outings.py`; tipi in
  `packages/shared-types/src/sportOutings.ts`. Le somme della stagione e i
  record li fa l'app (`sportmode/outingStats.ts`).

### Le foto del cibo (TASK-489 parte M, ADR-0397 precisazioni 10 e 11)

«Add from a photo» del diario dell'alimentazione: l'app manda la foto di
un piatto, un modello aperto che vede (in Ollama, sul server di MuW)
propone **cibi e grammi**. Mai calorie: quelle le calcola l'app dalla sua
tabella, e niente entra nel diario senza la conferma dell'utente. In due
richieste come `/route-jobs`, perché una lettura dura minuti.

**Spento finché non c'è un modello**: senza `SHAPEROUTE_FOOD_PHOTO_MODEL`
(`DEPLOY.md`, F.6) i due indirizzi rispondono `503 ai_unavailable`, con o
senza token. Oggi in produzione è così.

- **`POST /me/food-photo-readings`**, con il token:
  `{"image": "<JPEG in base64>"}`. La foto è quella che l'app ha già
  ridotto e riscritto: **solo JPEG, al massimo 1024 px sul lato lungo e
  1 MB** prima del base64 (altro: `422 invalid_request`, e non conta nel
  giorno). Risponde subito `202` con
  `{"id", "status": "queued", "items": null}`.
- **`GET /me/food-photo-readings/{id}`**, con il token di chi l'ha mandata:
  la lettura di adesso (`food-photo-reading.json`). `status` è uno di:

  | `status` | Vuol dire |
  |---|---|
  | `queued` | in fila: un'altra foto è in lettura, o il server sta disegnando un percorso |
  | `reading` | il modello sta guardando la foto |
  | `done` | `items` è la lista: `[{"name", "grams"}]`, vuota se nella foto non c'è cibo |
  | `failed` | nessuna lista: modello spento o troppo lento, risposta rotta, percorsi senza pausa, memoria che non basta |

  `items` è `null` in ogni stato tranne `done`. Un `id` sconosciuto, di un
  altro account, già ritirato da più di un minuto, finito da più di 30
  minuti, o dopo un riavvio dell'API: `404 http_error`.
- **Cosa c'è in `items`**: al massimo 8 righe. `name` sono poche parole
  inglesi semplici, in minuscolo, al massimo 40 caratteri («cooked pasta»):
  l'app le abbina alla sua tabella. `grams` è un intero fra 1 e 1500: una
  **stima da correggere**, spesso sbagliata (`AI.md`, «Le foto del cibo»).
  Tutto il resto della risposta del modello si scarta sul server; un cibo
  detto due volte è una riga sola.

**I freni.** Il modello legge sulle stesse 4 vCPU che disegnano i percorsi,
e in una memoria senza swap. I numeri vengono dalla **misura sul server**
del 2026-12-03 (`AI.md`, «Le foto del cibo: il provider»); stanno tutti in
cima a `services/api/shaperoute_api/food_photos.py`, e in nessun altro
posto del codice.

| Freno | Oggi | Costante | Cosa risponde |
|---|---|---|---|
| Una lettura alla volta, e in attesa al massimo | 2 | `MAX_WAITING` | alla quarta `503 ai_unavailable`, `Retry-After: 180` (`BUSY_RETRY_S`) |
| Una foto per account finché la sua non è finita | 1 | — | `429 too_many_requests`, `Retry-After: 30` |
| Foto al giorno per account (giorno UTC) | 10 | `PHOTOS_PER_ACCOUNT_PER_DAY` | `429 too_many_requests`, `Retry-After` fino a mezzanotte UTC |
| Foto al giorno per tutto il server | 60 | `PHOTOS_PER_DAY` | `503 ai_unavailable`, `Retry-After` fino a mezzanotte UTC |
| Tempo massimo di una lettura | 300 s | `READING_TIMEOUT_S` | la lettura finisce `failed` |
| Attesa massima dietro i percorsi | 300 s | `ROUTE_WAIT_S` | la lettura finisce `failed` e **non conta** nel giorno |
| Memoria libera per caricare il modello | 3,8 GB, attesi al massimo 60 s | `MIN_AVAILABLE_BYTES`, `MEMORY_WAIT_S` | la lettura finisce `failed` e **non conta** nel giorno |
| Thread del modello | 2 | `MODEL_THREADS` | — |
| Lettura finita tenuta per | 1800 s, 60 s dopo il primo ritiro | `KEEP_S`, `KEEP_AFTER_READ_S` | poi `404` |

- Per l'app: `429` vuol dire «hai finito le tue foto di oggi» (o «aspetta
  la tua foto»); `503` vuol dire «adesso il server non può», da riprovare
  dopo `Retry-After`.
- **Una lettura non parte mentre il server disegna un percorso**: resta
  `queued`, guarda di nuovo ogni 2 s, e se dopo 300 s i percorsi non hanno
  mai fatto pausa finisce `failed`. Il contrario non si può impedire: un
  percorso chiesto mentre il modello legge parte subito, e rallenta. Si
  contano i percorsi di `/route-jobs`, `/image-route-jobs` e `/routes`;
  **non** quelli a tema (`/themed-route-jobs`), che hanno un calcolo loro.
- **Una lettura non parte se la memoria non basta a caricare il modello**:
  prima di interrogarlo l'API legge `MemAvailable` in `/proc/meminfo`
  (dentro il container è quella del server intero). Sotto 3,8 GB la
  lettura resta `queued`, guarda di nuovo ogni 5 s, e dopo 60 s finisce
  `failed`. Entro 25 s dalla lettura precedente non si guarda: il modello
  è ancora caricato (Ollama lo tiene 30 s) e la memoria «libera» è bassa
  proprio per quello. Dove `/proc/meminfo` non c'è (il Mac) il freno non
  c'è.
- **2 thread, non 4**: una lettura dura il doppio (119 s contro 63 s) ma
  lascia due vCPU ai percorsi, che così rallentano di un secondo su venti.
- Una lettura in cui il modello è stato interrogato conta nel giorno anche
  se fallisce: i minuti di processore li ha presi.
- I conti del giorno e la fila sono in memoria: un riavvio dell'API li
  azzera e perde le letture in corso. È un argine per i percorsi, non una
  contabilità. Nessuna tabella, nessuna migrazione.

**La foto non si conserva.** Sta in memoria dall'arrivo alla risposta del
modello, poi si butta, anche quando la lettura fallisce; non va mai su
disco né nelle copie di sicurezza. Il registro delle richieste
(`request_log.py`) registra solo i percorsi; il registro degli accessi e
Caddy non scrivono i corpi. Nel log dell'API una riga per lettura:
identificativo della lettura, esito, **numero** di cibi, secondi di lettura
e di fila. Mai la foto, i nomi dei cibi o l'account; di un errore
imprevisto solo il tipo.

**La notifica «Your food list is ready.»** (parte M3c, scelte dell'utente
del 2026-12-03). Una lettura dura minuti: quando finisce `done` **con
almeno un cibo**, l'API manda una push ai telefoni dell'account che ha
mandato la foto, tipo `food_list_ready`.

- **Solo push, mai nella campanella** (`notification_list.BELL_KINDS` non
  la contiene) e mai nell'email delle notizie: la lista vive mezz'ora, una
  riga che resta porterebbe a un `404`.
- **Niente notifica** per una lista vuota (nella foto non c'è cibo) né per
  una lettura `failed`: l'app lo dice quando si riapre il diario.
- Il testo è fisso nelle cinque lingue («Your food list is ready.», «La
  lista dei cibi è pronta.») e **non nomina mai i cibi**; `data` è solo
  `{"kind": "food_list_ready"}`, senza l'`id` della lettura: quello che va
  al telefono passa dai server di Expo, Apple e Google.
- Segue l'interruttore «Push notifications» come ogni altra push; è in
  `OWN_KINDS` (chi riceve è anche chi «ha agito»). La chiave dell'evento è
  l'`id` della lettura: una lista, una push, anche con più foto nello
  stesso giorno.
- Se la push non parte (nessun telefono, Expo giù, un errore qualsiasi) la
  lettura resta `done`; nel log solo il tipo dell'errore.
- Nell'app la push toccata chiede «Nutrition» (`nutritionDoor.ts`): la
  lista è nel diario del giorno, accanto alla sua foto.

**Il codice:** `food_photos.py` (indirizzi, fila, freni, tipi: non in
`schemas.py`; `list_ready_push` per la notifica), `push.py` (il tipo e i
testi), `shaperoute_ai/food_photo.py` (la domanda al modello e il
controllo della risposta). Fuori da qui: privacy e termini (M4),
l'accensione (M5).

### Winds (TASK-479 parte H, ADR-0388; TASK-533 parte D, ADR-0428)

Il vento previsto dal nostro server, scaricato da DWD ICON-D2 e da ECMWF
open data per zone intere (`shaperoute_api/winds/`, il lavoro `winds.job`
ogni 6 ore). Solo numeri: velocità in m/s, la direzione da cui viene
(gradi), mai un giudizio. La chiave dell'API serve come su ogni percorso;
il posto arriva arrotondato a 2 decimali (~1 km) e non si tiene.

**Le rotte**
- **`GET /winds?lat=…&lon=…`**: il vento in quota a 850, 700, 600 e
  500 hPa, ora per ora da adesso: `{source, run, attribution, lat, lon,
  levels, hours: [{time, winds: [{hpa, speed_ms, from_deg}]}]}`. Un
  livello sotto il suolo ha `speed_ms` e `from_deg` `null`.
- **`GET /winds/surface?lat=…&lon=…`** (TASK-533 D1b): il vento a 10 m e
  le raffiche, per gli sport d'acqua: `{source, run, attribution, lat, lon,
  hours: [{time, speed_ms, from_deg, gust_ms}]}`. `gust_ms` è la raffica
  più forte dell'ora prima (ICON-D2, ICON-EU) o delle 3 ore prima (ECMWF), `null`
  all'inizio della corsa del modello.

**Da dove**: ICON-D2 (~2 km) sul riquadro delle Alpi (43,5–48,5 N,
4,5–17,5 E: anche Garda, alto Adriatico, Liguria), dove ha un valore; fuori
o sulla sua cornice vuota ECMWF a 0,25° (Europa 35–72 N, 12 W–35 E; USA).
Per `GET /winds/surface`, fra i due, ICON-EU (~5 km, Europa 35–72 N,
12 W–35 E; TASK-533 D1c). Una corsa più vecchia di 12 h (ICON-D2), 18 h
(ICON-EU) o 36 h (ECMWF) non si dà.

**Gli errori**
- **`503`:** nessun modello fresco arriva al posto, o il server non ha
  ancora una corsa.
- **`422`:** `lat` o `lon` mancanti o fuori dai limiti.

### Flying sites (TASK-493 parte A, ADR-0400)

I decolli e gli atterraggi del volo libero, per la mappa dei decolli. Sono
dati di OpenStreetMap (ODbL), uguali per tutti e senza dati degli utenti,
quindi non serve il token; la chiave dell'API serve come su ogni percorso.

**Le rotte**
- **`GET /flying-sites?south=…&west=…&north=…&east=…`**: i siti di un
  riquadro della mappa, per `id`.
  - Il riquadro è al massimo 5° per lato.
  - `kind` (`takeoff` o `landing`) li filtra.
  - `limit` va da 1 a 1000, 1000 se manca; `more` è `true` quando il
    riquadro ne ha altri, e l'app chiede un riquadro più piccolo.
  - Il riquadro resta fuori dal registro degli accessi, come ogni query
    string.
- **`GET /flying-sites/{id}`**: un sito, con `near`: i siti dell'altro tipo
  entro 15 km (gli atterraggi di un decollo, i decolli sopra un
  atterraggio), dal più vicino, al massimo 5.

**La forma**
- Ogni sito è: `id`, `kind`, `lat`, `lon`, `name`, `ele_m` (il tag `ele`
  in metri, o `null`), `orientation` (i punti cardinali verso cui guarda,
  da `N` a `NNW`, vuoto se OSM non lo dice), `official` (`true`, `false` o
  `null`), `osm_url` (l'oggetto su openstreetmap.org) e `away_m`.
- `away_m` è `null` tranne nei siti di `near`.
- Il riquadro risponde `{"sites": [...], "more": false, "attribution": "©
  OpenStreetMap contributors"}`; un sito risponde `{"site": {...},
  "near": [...], "attribution": "…"}`. L'app mostra sempre
  l'attribuzione.

**Gli errori**
- **`422`:** un riquadro più largo di 5° («zoom in»), con il sud sopra il
  nord o l'ovest a destra dell'est, un valore mancante o fuori dai limiti,
  un `kind` che non c'è.
- **`404`:** un id che non c'è.

**Da dove vengono**
- Da un estratto OSM, con `flying_sites_extract.py` (`MAPS.md`, «Decolli e
  atterraggi da un estratto»). Lo storico dei voli di un decollo è la
  parte B; i tipi dell'app la parte C.

**Lo storico di un decollo (parte B)**
- **`GET /flying-sites/{id}/history?utc_offset_min=…`**: i voli di MuW che
  partono da un decollo. Un atterraggio, o un id che non c'è: `404`.
- **Il volo di un decollo**: un volo in parapendio salvato il cui punto di
  decollo è entro 300 m dal sito. Il punto è quello dove comincia il primo
  tratto in aria (le parti di `run_stats`), altrimenti il primo punto della
  traccia, salvato in `runs.takeoff_point` (TASK-544, `DATABASE.md`,
  `0097`): conta il decollo, non dove è partita la camminata. La traccia
  non ha la quota: quella del sito non si confronta.
- **I numeri** contano tutti i voli salvati, anche privati, senza nomi:
  `flights` e `pilots` di sempre, `today` (dalla mezzanotte di chi chiede:
  `utc_offset_min` da −840 a 840, 0 se manca) e `months`, gli ultimi 12
  mesi in UTC dal più vecchio (`month` `YYYY-MM`, `flights`, `pilots`).
  Con meno di 3 piloti diversi `few` è `true` e i numeri sono `null`
  (scelta dell'utente).
- **`in_air_now`**: `count`, le condivisioni dal vivo di un volo in corso
  il cui primo punto è entro 300 m dal sito, e `shares`, gli id di quelle
  condivise con tutti nel Feed, da aprire come nel Feed. Mai un nome.
- **`records`**: `longest_s` (più secondi in aria), `highest_m` (la quota
  più alta raggiunta, sul mare) e `farthest_m` (più metri in aria), solo
  dai voli con un post per tutti, pubblicato, non nascosto, di un account
  visibile: `value`, `drawing_id`, `username`, `started_at`, o `null`.
- **Il calcolo** si fa alla lettura, dai punti di decollo salvati: i voli
  di un sito restano in memoria 10 minuti; i voli in aria e «oggi» si leggono a ogni
  richiesta. Come i siti, non serve l'account.

**Un formato stabile**: lo legge anche TASK-479 D6 (l'atterraggio più
vicino, con `kind=landing`). I campi si possono solo aggiungere, mai
togliere o cambiare di senso.

### Water sport spots (TASK-533 parte E1, ADR-0428 precisazione E)

Gli spot di vela, windsurf, kitesurf e surf, per la mappa «Spots». Sono
dati di OpenStreetMap (ODbL), uguali per tutti; il token serve solo per
«Your outings here». La chiave dell'API serve come su ogni percorso. Non
sono i punti di «Paddle».

**Le rotte**
- **`GET /water-sport-spots?south=…&west=…&north=…&east=…`**: gli spot di
  un riquadro della mappa, per `id`.
  - Il riquadro è al massimo 5° per lato.
  - `sport` (`sailing`, `windsurfing`, `kitesurfing`, `surfing`) li
    filtra; circoli e porti escono sotto `sailing`.
  - `limit` va da 1 a 1000, 1000 se manca; `more` è `true` quando il
    riquadro ne ha altri.
  - Il riquadro resta fuori dal registro degli accessi.
- **`GET /water-sport-spots/{id}`**: uno spot e `outings_here`: le uscite
  dei quattro sport di chi chiede partite entro 1500 m dallo spot, `null`
  senza token. Si contano a ogni richiesta, solo le proprie.

**La forma**
- Ogni spot è: `id`, `kind` (`spot`, `club`, `marina`), `sports` (almeno
  uno, nell'ordine vela, windsurf, kitesurf, surf), `lat`, `lon`, `name`,
  `place` (da `addr:city` o `is_in`, o `null`), `osm_url`.
- Il riquadro risponde `{"spots": [...], "more": false, "attribution": "©
  OpenStreetMap contributors"}`; uno spot `{"spot": {...},
  "outings_here": 4, "attribution": "…"}`. L'app mostra sempre
  l'attribuzione.
- Tipi in `packages/shared-types/src/waterSportSpots.ts`, fixture
  `water-sport-spots.json` e `water-sport-spot.json`.

**Gli errori**
- **`422`:** un riquadro più largo di 5°, rovesciato, un valore mancante o
  fuori dai limiti, uno `sport` che non c'è.
- **`401`:** un token che non è una sessione.
- **`404`:** un id che non c'è.

**Da dove vengono**
- Da estratti Geofabrik filtrati con osmium, con
  `water_sport_spots_extract.py`; il giro sul server è un passo del
  Coordinatore col sì dell'utente.

### Drawing search (TASK-344, ADR-0297)

La ricerca dei disegni dalla lente del Feed: le stesse regole del feed su
chi vede cosa, la stessa pagina. Vuole il token: senza, `401
not_signed_in`; senza database, `503 accounts_unavailable`. Tipi in
`shared-types` (`DrawingSearchPage`, `DRAWING_SORTS`,
`DRAWING_COMPLEXITIES`, `DRAWING_SIMPLE_BELOW`, `DRAWING_MEDIUM_BELOW`,
`DRAWING_SEARCH_PAGE_SIZE`); il codice in `drawing_search.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /search/drawings?q=…&named=…&shape=…&activity=…&min_m=…&max_m=…&place=…&complexity=…&sort=…&limit=20&cursor=…` | i disegni che chi chiede può vedere, trovati dalle parole e passati dai filtri | `200` `DrawingSearchPage` |

- **Le parole** (`q`, al più 80 caratteri; oltre, nessun risultato): ogni
  parola deve stare nel titolo, nella descrizione, nella forma (`dog_head`
  si legge «dog head»), nella parola disegnata, nel titolo del percorso,
  nel posto o nel nome dell'autore. **Maiuscole e accenti non contano**
  («citta» trova «Città»). `%` e `_` sono solo sé stessi. Senza parole,
  ogni disegno che passa i filtri.
- **`named`**: le forme (id del catalogo, `^[a-z0-9_]{1,40}$`) che le
  parole nominano nella lingua dell'app; un disegno di una di esse è
  trovato anche senza le parole. Senza `q` non chiede niente.
- **I filtri**, ognuno ripetuto per ogni valore (`shape=heart&shape=star`),
  al più 50 valori: `shape` (le forme; `word` per le parole disegnate,
  cioè una corsa con una parola e senza forma, da TASK-344 parte B),
  `activity` (`running`, `cycling`, `paddling`), `min_m` e `max_m` (la distanza della corsa, inclusi),
  `place` (una parte del nome del posto, senza accenti), `complexity`
  (`simple`, `medium`, `complex`: lunghezza dell'anteprima diviso la
  diagonale del suo rettangolo, sotto 3,6 e sotto 4,5). Più valori di un
  filtro si sommano; filtri diversi valgono tutti. `min_m` sopra `max_m`,
  o una forma scritta male: `422 invalid_request`.
- **Chi vede cosa**: come il feed. Mai `only_me`, **nemmeno al
  proprietario**; `followers` a chi segue con la richiesta accettata; mai
  un disegno di chi si è bloccato o ha bloccato; mai uno nascosto.
- **L'ordine** (`sort`): `recent` (default, l'ultima pubblicazione per
  prima), `longest` (la distanza), `popular` (il numero di reazioni); a
  parità l'id.
- **Le pagine**: `limit` da 1 a 50, 20 se non detto; il cursore è
  `ordine-valore-id` (`^(recent|longest|popular)-\d{1,17}-[0-9a-f]{32}$`).
  Un cursore di un altro ordine: `422` «This cursor is of another order:
  start again without it.». In `popular` una reazione lasciata fra due
  pagine può spostare un disegno.
- **`words: true`** nella risposta (TASK-344 parte B): `shape=word`
  trova le parole disegnate. Un'API di prima lo lascia fuori e per
  `shape=word` non trova niente: l'app allora non offre «Words».
- **Un'API precedente** non ha l'endpoint (`404 http_error`): l'app cerca
  solo negli esempi.

### Block and report (TASK-121, ADR-0228)

Bloccare tiene **due iscritti lontani, nei due sensi**; segnalare lascia
una riga per chi gestisce l'app. Tutti gli endpoint vogliono il token:
senza, `401 not_signed_in`; senza database, `503 accounts_unavailable`.
Tipi in `shared-types` (`ReportRequest`, `ReportKind`, `REPORT_KINDS`,
`ReportReason`, `REPORT_REASONS`; l'elenco dei bloccati è un
`PeoplePage`), esempio in `fixtures/report-request.json`; il codice in
`moderation.py`, la condizione SQL in `follows.apart_sql`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `PUT /users/{public_id}/block` | blocca l'iscritto, chiude ogni follow e toglie i tag fra i due | `204` |
| `DELETE /users/{public_id}/block` | lo sblocca | `204` |
| `GET /me/blocked?limit=20&cursor=…` | gli iscritti bloccati, l'ultimo per primo | `200` `PeoplePage` |
| `POST /reports` | segnala un disegno, un commento, un iscritto, una corsa di gruppo, un messaggio o un capo segnato | `204` |

- **Cosa nasconde un blocco**, fatto da uno dei due, a tutti e due: il
  feed (`feed.py`), i commenti di uno sotto qualsiasi disegno (né letti,
  né contati in `total`), le reazioni (non contate), la ricerca per nome
  (`GET /users?q=`), il profilo e i suoi disegni (`GET /users/{id}` e
  `GET /users/{id}/drawings`: `404` come per nessuno). Il disegno
  dell'altro non si apre più in nessun modo: `GET /drawings/{id}`, le sue
  foto, `GET`/`POST /drawings/{id}/comments`, `GET`/`PUT`/`DELETE
  /drawings/{id}/reaction(s)` rispondono `404`, come per un id che non
  c'è (`drawings.drawing_seen_sql` e `shown_sql`). Nessuno dei due viene
  avvisato.
- **I follow**: bloccare cancella ogni riga di `follows` fra i due, nei
  due sensi, richieste in attesa comprese; chiedere di seguire attraverso
  un blocco è `404` «No profile with this id.». Sbloccare non rimette
  niente.
- **I tag** (TASK-567 A): bloccare cancella, nella stessa transazione, i
  tag fra i due nei due versi (i post dell'uno che taggano l'altro); quelli
  con terzi restano e sbloccare non li rimette. Chi ha bloccato non vede
  l'altro fra i taggati dei post di un terzo. Il foglio «Block» dell'app lo
  dice.
- **Fatto due volte non cambia niente**: un secondo blocco tiene la riga
  com'è; sbloccare chi non è bloccato è `204`. Sbloccare toglie solo il
  proprio blocco: se anche l'altro ha bloccato, restano lontani.
  Bloccare se stessi: `422 invalid_request`; un id che non c'è, o non è
  un id: `404 http_error`.
- **`GET /me/blocked`**: pagine come gli elenchi di «Follow» (`limit` da 1
  a 50, cursore `microsecondi-public_id`), con `total`; ogni iscritto con
  nome e foto piccola, mai l'email.
- **`POST /reports`**: `{"kind", "id", "reason"}`. `kind` è `drawing`
  (un post del feed), `comment`, `user`, `group_run` (TASK-309),
  `message` (un messaggio privato, TASK-319, «Messages» sotto) o
  `outfit_tag` (un capo segnato su una foto, TASK-394, «Outfit tags»);
  `id` è l'id del disegno, del commento, il `public_id` dell'iscritto,
  l'id della corsa di gruppo, del messaggio o del capo; `reason` è uno di `spam`,
  `offensive`, `harassment`, `sexual`, `other`, in quest'ordine (l'app
  li mostra così). **Una riga per chi segnala e per cosa**: segnalato di
  nuovo, la riga prende il motivo e l'ora nuovi. Niente con quell'id:
  `404` «Nothing to report with this id.»; se stessi, il proprio disegno o
  il proprio commento: `422` «You cannot report yourself or what you
  wrote.»; un `kind` o un `reason` fuori elenco: `422`. Si può segnalare
  anche chi si è già bloccato. `live_video` (TASK-667 parte B1, «Il video
  di una live» sopra) è il video che una live porta: `id` è l'id della
  live, e lo segnala solo chi può aprirla (`404` agli altri, e per una
  live senza video).
- **Nessun endpoint legge le segnalazioni**: restano nella tabella
  `reports` per chi gestisce l'app (ADR-0228: niente pannello e niente
  endpoint `/admin` per ora). Una segnalazione **nuova** arriva anche per
  email a chi gestisce MuW, con un link che nasconde (TASK-291, sotto);
  la stessa persona che cambia il motivo non manda un'altra email.
- **`DELETE /me`** cancella i blocchi dell'account, fatti e ricevuti, e le
  sue segnalazioni (`ON DELETE CASCADE`); le segnalazioni degli altri su
  di lui restano.
- **Un'API precedente** non ha questi endpoint (`404 http_error`): l'app
  dice «This is not available any more.».

#### Report emails (TASK-291, ADR-0251)

A ogni segnalazione nuova l'API manda, fuori dalla richiesta e con
Resend, un'email in inglese a `SHAPEROUTE_REPORTS_TO`: cosa (disegno,
commento, profilo), il motivo, chi segnala, chi l'ha scritto, il testo
(titolo e descrizione, commento, nome e bio), quante segnalazioni ha
quella cosa, se è già nascosta, gli id, e il link «Hide it from everyone
else». Il codice in `report_email.py`, l'invio in `send_email.py`. Spenta
senza le quattro variabili di `DEPLOY.md`, «Email delle segnalazioni»:
allora la segnalazione si salva come prima e non parte niente. Un errore
di Resend non cambia mai la risposta di `POST /reports`.

Di una **ricetta pubblicata** (TASK-564, «Recipe posts»), che non ha né
titolo né descrizione, l'email porta quello che l'autore ha scritto
(`recipe_lines`): `Recipe:` il nome, gruppo, porzioni e lingua, una riga
`Ingredient N:` per ingrediente (il testo scritto a mano, oppure grammi e
chiave per un alimento dell'elenco) e una riga `Step N:` per passo. Le
foto non sono nell'email: restano sul post.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /report-link?t=…` | cosa farà il link, con un pulsante; **non cambia niente** | `200` una pagina HTML |
| `POST /report-link?t=…` | il pulsante: nasconde o rimostra, una volta sola | `200` una pagina con «Undo» |

- **Senza chiave né token**: come `/strava/callback`, il link si apre da
  un browser (`access.OPEN_PATHS`). Lo protegge la firma.
- **Il link** è firmato con `SHAPEROUTE_EMAIL_SECRET` e dice un'azione
  (`hide` o `show`), una cosa (`drawing`, `comment`, `user`, `group_run`,
  `message`, `outfit_tag`), il suo id,
  la scadenza (**7 giorni**) e un numero a caso. Fa solo quella cosa, e
  **una volta**: il numero va in `report_links_used`. Un link alterato o
  di un altro segreto: `404` «This link does nothing»; scaduto: `404`;
  già usato: `410`; la cosa non c'è più: `404`. Tutte le pagine hanno
  `Cache-Control: no-store` e `Referrer-Policy: no-referrer`; il token
  non va nei log (la query string non entra nel log, ADR-0096).
- **Dopo «Hide»** la pagina ha «Undo», un link nuovo dello stesso tipo
  (`show`, 7 giorni, una volta); dopo «Show again», «Hide again».
- **Nascosto agli altri, non all'autore**, e niente si cancella:
  - un **disegno** nascosto (`drawings.hidden_at`) non lo vede più
    nessuno tranne chi l'ha fatto: feed, profilo e il suo conteggio,
    `GET /drawings/{id}`, foto, commenti e reazioni rispondono come per
    un id che non c'è (`drawing_seen_sql`, `shown_sql`);
  - un **commento** nascosto (`comments.hidden_at`) lo legge solo chi
    l'ha scritto, e non entra in `total` per gli altri
    (`comments.NOT_APART`);
  - un **iscritto** nascosto (`users.hidden_at`) è lontano da tutti come
    dietro un blocco (`follows.apart_sql`): profilo, ricerca, disegni,
    commenti, reazioni, follow, e niente notifiche push agli altri per
    quello che fa. Lui vede tutto come prima;
  - un **capo segnato** nascosto (`drawing_outfit_tags.hidden_at`,
    TASK-394) sparisce dalla sua foto per gli altri, e `open` e `shop`
    rispondono `404`; il post resta. L'email ha tipo, marca, modello, il
    link intero e il suo dominio, da mettere in `outfit_blocked_domains`
    se va fermato per tutti;
  - un **video di una live** nascosto (`live_share_videos.hidden_at`,
    TASK-667 parte B1) sparisce dalla live per gli altri: `GET
    /live-shares/{id}` ha `video: null`; la live resta, e chi l'ha vede
    ancora il suo video. L'email ha l'indirizzo del video sulla sua
    piattaforma, ricostruito dall'id, la piattaforma e l'attività della
    live; il video non è di MuW, quindi «Hide» lo toglie solo dalla live.
  Nessuno viene avvisato.

### Messages (TASK-319, ADR-0279)

Due iscritti si scrivono **messaggi privati**, con le **richieste** come
su Instagram (scelte dell'utente del 2026-10-26). Si scrive a chiunque non
sia lontano per un blocco o nascosto (`follows.apart_sql`); una
conversazione per coppia, chiesta con il `public_id` dell'altro. Tutti gli
endpoint vogliono il token: senza, `401 not_signed_in`; senza database,
`503 accounts_unavailable`. Tipi in `shared-types` (`MessageRequest`,
`Message`, `MessagesPage`, `Conversation`, `ConversationsPage`,
`ConversationsUnread`, `ConversationState`, `MESSAGE_MAX_LENGTH`,
`MessagePushKind`), esempi in `fixtures/message-request.json`,
`message.json`, `messages.json`, `conversations.json`,
`conversations-unread.json`; il codice in `messages.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/conversations?box=inbox\|requests` | le conversazioni di «Messages» o le richieste, l'ultimo messaggio per primo | `200` `ConversationsPage` |
| `GET /me/conversations/unread` | quante conversazioni hanno novità, quante richieste aspettano | `200` `ConversationsUnread` |
| `GET /conversations/{public_id}/messages` | una pagina dei messaggi, l'ultimo per primo, e `state` | `200` `MessagesPage`, o `404` / `422` |
| `GET /conversations/{public_id}/messages?after=<latest>` | solo i messaggi arrivati dopo un posto (TASK-498) | `200` `MessageNews`, o `404` / `422` |
| `POST /conversations/{public_id}/messages` | un messaggio nuovo | `201` `Message`, o `404` / `409` / `422` / `429` |
| `PUT /conversations/{public_id}/accept` | accetta la richiesta | `204`, o `404 http_error` |
| `PUT /conversations/{public_id}/read` | la conversazione letta fino ad ora | `204` |
| `DELETE /conversations/{public_id}` | toglie la conversazione (o la richiesta) dalla propria vista | `204` |
| `DELETE /messages/{id}` | cancella un proprio messaggio, per tutti e due | `204`, o `403` / `404 http_error` |

- **Dove arriva un messaggio**: dritto in «Messages» (`box=inbox`) se chi
  lo riceve **segue chi scrive**, o se ha già accettato, risposto o
  scritto per primo; altrimenti è una **richiesta** (`box=requests`). Per
  chi scrive la conversazione è sempre in «Messages».
- **`state`**, da chi chiede: `open` scrive liberamente; `first` scrive un
  messaggio, che all'altro arriva come richiesta; `waiting` ha scritto
  quello e aspetta (`POST` risponde `409 http_error` «Your message request
  is waiting: write again once it is accepted.»); `request` l'altro gli ha
  scritto una richiesta: «Accept», «Delete», «Block». **Rispondere accetta**,
  come «Accept». Seguire l'altro non basta per scrivergli liberamente:
  conta che sia l'altro a seguire chi scrive.
- **Il messaggio di una richiesta passa dal filtro dei commenti**
  (`comment_filter.py`, ADR-0176): negativo, `422 comment_rejected` con
  `reason` `negative` e «You can't send negative messages in this app.»;
  non si tiene niente, nemmeno la conversazione. Fra due che si scrivono
  liberamente il filtro non c'è.
- **Il corpo del `POST`** è `{ "text": "…" }`: testo semplice, che perde
  gli spazi in testa e in coda; da 1 a 1000 caratteri
  (`MESSAGE_MAX_LENGTH`), a capo compresi. Vuoto, troppo lungo o con
  caratteri di controllo: `422 invalid_request` con il motivo in parole,
  come per i commenti. **Al più 20 messaggi al minuto per account**: oltre,
  `429 too_many_requests` con `Retry-After`. Scrivere a se stessi: `422`
  «You cannot write to yourself.»; a nessuno, o attraverso un blocco:
  `404` «No profile with this id.», anche per leggere.
- **Un messaggio** ha `id`, `text`, `created_at` e `mine` (l'ha scritto
  chi chiede, che lo può cancellare). **Nessuna conferma di lettura**:
  `read_at` serve solo al pallino di chi riceve (`unread` nella lista,
  `GET /me/conversations/unread`); scrivere segna letto. Nella lista
  `unread_count` dice quanti messaggi nuovi ha la conversazione, fino a 10
  (`CONVERSATION_UNREAD_COUNT_MAX`; TASK-353, ADR-0305): `unread` è
  `unread_count > 0`. Un server di prima non lo manda, e l'app mostra il
  pallino.
- **Le pagine**: i messaggi **dall'ultimo**, `limit` da 1 a 50, `next`
  porta ai più vecchi; le conversazioni dall'ultimo messaggio, con `next` e
  `total`. Cursore `microsecondi-uuid`, come gli elenchi di «Follow». Prima
  del primo messaggio la pagina ha `messages: []` e `state`, così l'app
  apre una conversazione vuota dal profilo.
- **Solo i messaggi nuovi** (TASK-498, aggiunta ad ADR-0279): la prima
  pagina porta **`latest`**, il posto del suo messaggio più nuovo (stessa
  forma di `next`; `0-000…0`, zero e trentadue zeri, in una conversazione
  senza messaggi; `null` nelle pagine dei più vecchi). Con
  **`?after=<latest>`** la stessa rotta risponde `MessageNews`
  (`fixtures/message-news.json`): `state`, i `messages` dopo quel posto (il
  più nuovo per primo, al più `limit`, con gli stessi allegati e le stesse
  regole della pagina: `?with=attachments`, `X-MuW-Reads`), `more` (ne sono
  arrivati più di `limit`: l'app rilegge la prima pagina) e il `latest` da
  usare dopo, che resta quello chiesto se non è arrivato niente. **Niente
  `person` e niente `attachments`**: la foto dell'altro non viaggia. È il
  controllo che una conversazione aperta fa ogni pochi secondi: con niente
  di nuovo sono un centinaio di byte e due query oltre a quella del token.
  `state` è quello della pagina, sempre. `404` e `422` come la pagina
  (nessuno, un blocco, se stessi); `after` scritto male, o insieme a
  `cursor`, `422`. **Quello che questa risposta non dice** lo dice ancora
  la pagina, che l'app rilegge ogni tanto: un messaggio cancellato da chi
  l'ha scritto o nascosto da una segnalazione, il nome e la foto dell'altro,
  la scheda di un post o di una live che cambia, un video scaduto, cosa si
  può allegare; e un messaggio salvato un attimo dopo ma scritto un attimo
  prima di quello a cui punta `latest`. **Un'API di prima** non manda
  `latest` e ignora `after` (risponde la pagina): l'app senza `latest` non
  chiede `?after=`, e una pagina in risposta la legge come pagina.
- **«Delete»** (`DELETE /conversations/{public_id}`) toglie i messaggi
  fino ad ora dalla propria vista, e la conversazione dalla lista finché
  non ne arriva un altro; chi può scrivere liberamente non cambia. Per una
  richiesta: niente lo dice a chi ha scritto, che la vede ancora, e può
  scrivere **di nuovo un messaggio**, che è una richiesta nuova (come un
  follow rifiutato, ADR-0173). Un messaggio che nessuno dei due vede più si
  cancella. Fatto due volte, `204`.
- **Un blocco** cancella la conversazione dei due (`messages.on_block`,
  nella transazione del blocco), come chiude i follow; sbloccare non rimette
  niente, e il primo messaggio dopo è di nuovo una richiesta.
- **Segnalare un messaggio**: `POST /reports` con `kind` `message` e l'id
  del messaggio, **solo da chi l'ha ricevuto**: chi l'ha scritto `422`,
  chi non è nella conversazione `404` «Nothing to report with this id.».
  L'email della segnalazione porta **quel messaggio soltanto**, mai il
  resto della conversazione; «Hide» lo nasconde a chi l'ha ricevuto
  (`messages.hidden_at`), chi l'ha scritto lo vede ancora. Un iscritto
  nascosto scrive a tutti come prima, ma nessuno vede i suoi messaggi.
- **Le push**: `message` per ogni messaggio, con l'inizio del testo;
  `message_request` per una richiesta, senza il testo, al più una al
  giorno per chi scrive («Push notifications», sopra). Nessuna email.
- **`DELETE /me`** cancella ogni conversazione dell'account, con i
  messaggi di tutti e due (`ON DELETE CASCADE`).
- **Un'API precedente** non ha questi endpoint (`404 http_error`), e
  l'app non mostra «Messages».

#### Gli allegati: una foto, un video, un disegno (TASK-333, ADR-0289)

Un messaggio porta **un allegato**, con un testo facoltativo (vuoto
ammesso solo con l'allegato), **solo in una conversazione `open`** per chi
scrive: in una richiesta è `409 http_error` «Photos, videos and drawings
can be sent once they accept your message.» (scelta dell'utente del
2026-10-29). Foto e video si caricano prima, poi si mandano col loro id;
il disegno viaggia nel messaggio, copia del percorso. Codice in
`message_media.py` (i file) e `media_files.py` (comune con i video dei
post, ADR-0292); tipi `MessageAttachmentRequest`, `MessageDrawing`,
`MessageMedia`, `MessageAttachment`, `MessageDrawingCard`,
`AttachmentsAllowed`, `MESSAGE_VIDEO_MAX_S`, `MESSAGE_VIDEO_MAX_BYTES`,
`MESSAGE_VIDEO_DAYS`; esempi `message-media.json`,
`message-attachment-request.json`, `message-attachments.json`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /me/message-media` | il file nudo come corpo, `Content-Type` `image/jpeg`, `image/png`, `video/mp4` o `video/quicktime` | `201` `MessageMedia`, o `422` / `429` / `507` |
| `PUT /me/message-media/{id}/poster` | il primo fotogramma di un proprio video, JPEG o PNG nudo | `204`, o `404` / `422` |
| `GET /message-media/{id}` | il file; risponde anche a `Range` | `200`/`206`, o `404` / `410` |
| `GET /message-media/{id}/poster` | il primo fotogramma | `200 image/jpeg`, o `404` / `410` |
| `GET /messages/{id}/drawing` | il disegno di un messaggio intero, come `PUT /me/favorites/{key}` lo prende | `200 MessageDrawing`, o `404` |

- **Mandare**: `POST /conversations/{public_id}/messages?with=attachments`
  con `{"text": "…", "attachment": {"media_id": "…"}}` o
  `{"attachment": {"drawing": {…}}}`, uno dei due (`422` per tutti e due
  o nessuno). Un `media_id` non caricato da chi scrive, o già mandato, o
  di più di un'ora fa, è `404` «No photo or video with this id to send:
  upload it again.».
- **Cosa resta di una foto**: rifatta come le foto dei disegni
  (`fitted_jpeg`: dritta, al più 1080 px, JPEG, **senza EXIF**), al più
  10 MB prima. **Di un video**: com'è, se le scatole MP4 dicono `ftyp`,
  `moov` con `mvhd` e `mdat`, al più **60 s** (letti da `mvhd`) e **40 MB**;
  le scatole `udta`, `meta` e `uuid` (il luogo `©xyz` e gli altri
  metadati) diventano `free` piene di zeri, della stessa lunghezza. Il
  video lo riduce il telefono (`videoExportPreset` 960 × 540
  sull'iPhone); il server non lo ricomprime. Le misure di un video sono
  quelle mostrate: la matrice della traccia che lo gira le scambia.
- **I limiti**: 10 video e 100 foto al giorno per account, poi `429
  too_many_requests` «Too many videos today: try again tomorrow.» con
  `Retry-After`; il server tiene al più `SHAPEROUTE_MESSAGE_MEDIA_MAX_GB`
  (10) di foto e video. **Pieno**, un caricamento nuovo fa posto togliendo
  i video dei messaggi più vecchi (`free_videos`, scelta dell'utente del
  2026-10-29, ADR-0289 aggiunta della parte D), che da lì sono `expired`
  (`410`); le foto vanno fino a un decimo in più. `507 http_error`
  «Videos can't be sent right now: try again later.» solo quando non resta
  un video di un messaggio da togliere. Mai una foto, un caricamento non
  mandato o un video di un post.
- **Chi legge un file**: chi l'ha caricato, e l'altro della conversazione
  del suo messaggio finché vede quel messaggio (non tolto dalla sua vista,
  non nascosto da una segnalazione) e nessun blocco li separa; per tutti
  gli altri `404`, come per un id che non c'è. Con la chiave e il token di
  sempre: nessun indirizzo firmato. Un video **30 giorni** dopo il suo
  messaggio è `410` «This video has expired.».
- **Nelle pagine** (`GET …/messages`, `GET /me/conversations`, la risposta
  del `POST`) ogni messaggio ha `attachment` (`null` se è solo testo): il
  tipo, il `media_id`, le misure, la durata, `poster`, `expired`, o la
  scheda del disegno (`drawing`: nomi, metri, sport, rotazione e al più 64
  punti). `MessagesPage.attachments` dice cosa si può allegare adesso:
  `null` fuori da `open`; i `kinds` (`video` sparisce col server pieno, e
  senza la cartella dei file resta solo `drawing`) e i limiti.
- **L'app di prima** non chiede `?with=attachments`: il testo di un
  messaggio con un allegato le arriva con davanti «[Photo]», «[Video]» o
  «[Drawing]», mai vuoto.
- **Cancellare**: il messaggio (chi l'ha scritto), la conversazione con un
  blocco, l'account con `DELETE /me` tolgono la riga del file subito; il
  giro di ogni ora (`MessageMedia.sweep`) toglie dal disco i file senza
  riga, i caricamenti mai mandati dopo un'ora e i video scaduti.
- **Segnalare** un messaggio con un allegato: l'email lo dice («With a
  photo…», «With a video of 24 s…», «With a drawing: star, 5.0 km…») e la
  pagina del link lo mostra (la foto, il video, la linea del disegno); il
  file viene dallo stesso indirizzo, `/report-link?t=…&part=media`, senza
  account. «Hide» nasconde messaggio e allegato a chi l'ha ricevuto.
- **Le push**: «{name}: 📷 Photo», «{name}: 🎬 Video», «{name}: 🗺️
  Drawing», nelle cinque lingue; con un testo, «{name}: 📷 {text}». Il file
  non va mai a Expo, Apple o Google.
- **Un'API senza gli allegati** non ha `attachments` né `attachment`:
  l'app non mostra il «+». Un server senza la cartella (`--media-dir`, di
  solito `data/media`) risponde `404` agli endpoint dei file e offre solo
  i disegni.

#### Un post in un messaggio (TASK-455, ADR-0382)

Un quarto allegato, `post`: **un rimando a un disegno pubblicato, mai una
copia** (scelte dell'utente del 2026-11-12). Il messaggio tiene l'id del
disegno e nient'altro: né linea, né titolo, né autore. Nessun endpoint
nuovo: sono quelli dei messaggi. Tipi in `shared-types`
(`MessagePostRequest`, `MessagePostCard`, `MESSAGE_POST_KIND`,
`READS_MESSAGE_POST`), esempio in `fixtures/message-post.json`; il codice
nel blocco «A post attached» di `messages.py`, la migrazione
`0074_message_post.sql` (`DATABASE.md`).

- **Mandare**: `POST /conversations/{public_id}/messages` con
  `attachment: { "post_id": "<id del disegno>" }`, da solo: con `media_id`
  o `drawing` è `422`. Come ogni allegato solo in una conversazione `open`
  (`409` in una richiesta), col testo facoltativo. **Chi manda deve vedere
  il disegno** (`drawings.drawing_seen_sql`): altrimenti `404 http_error`
  «No drawing with this id.», uguale a un id che non c'è. Un proprio
  disegno `only_me` è `422 invalid_request` «Only you can see this post:
  choose who can see it, then send it.». Un post «Followers» si manda: lo
  apre solo chi segue l'autore.
- **Leggere: i permessi sono di chi legge, a ogni lettura.** In `GET
  …/messages`, in `GET /me/conversations` e nella risposta del `POST`
  l'allegato ha `kind: "post"` e `post`: la scheda (`MessagePostCard`:
  `id` del disegno, `author` come `Person`, `title`, `shape`, `word`,
  `style`, `route_title`, `distance_m`, `activity`, `rotation_deg`,
  `preview` di al più 64 punti) **solo se chi chiede può aprire il post in
  quel momento**, con la stessa domanda di `GET /drawings/{id}`:
  visibilità, follow accettato, nessun blocco nei due versi, niente di
  nascosto, e uno sport che la sua app legge. Altrimenti `post` è `null`:
  l'app dice «This post is no longer available.». Vale anche per chi l'ha
  mandato. Niente è tenuto nel messaggio, quindi cambiare «Who can see
  it», smettere di seguire, bloccare o cancellare agiscono dalla lettura
  dopo. Un post cancellato lascia il messaggio, con `post` `null` per
  sempre. Il post intero si apre con `GET /drawings/{id}`.
- **Chi lo riceve**: solo un'app che dice `post` in `X-MuW-Reads` (sopra,
  «Quello che un'app sa leggere»). Le app di prima chiedono già
  `?with=attachments` e non conoscono questo tipo: a loro, e a chi non
  chiede gli allegati, il testo arriva con davanti «[Post]» e `attachment`
  è `null`. `MessagesPage.attachments.kinds` ha `post` solo per chi lo
  legge: l'app sa così che il server lo accetta.
- **La push**: «{name}: 🗺️ Post» nelle cinque lingue, o «{name}: 🗺️
  {text}» con un testo. Mai il titolo o l'autore del post: chi la riceve
  può non essere tra quelli che lo vedono.
- **Un'API di prima** ignora `post` nell'header e rifiuta `post_id` con
  `422` (campo in più).
- **Una ricetta pubblicata (TASK-564 parte D1, ADR-0442)** si manda come
  ogni altro post, con lo stesso `post_id`: il messaggio tiene solo l'id.
  Si manda solo se è pubblicata (ha la prima foto): quella che aspetta
  ancora la foto è `404` «No drawing with this id.» anche per chi l'ha
  scritta, perché nessun altro la aprirebbe. La scheda ha `source:
  "recipe"`, `name` (il nome della ricetta) e il campo nuovo `cover`
  (`MessagePostCover`: `url`, `width`, `height`): la prima foto per posto,
  all'indirizzo con versione di `GET /drawings/{id}/photos/{n}?v=…`, che
  cambia quando cambia la foto. `activity` dice `recipe` (non è uno
  sport: l'app guarda `source`), `distance_m` è `0`, `preview` è vuota,
  `title` è `null`. `cover` è `null` nella scheda di ogni altro post.
  **La riceve solo un'app che dice `recipes`** in `X-MuW-Reads`, oltre a
  `post`: a ogni altra `post` è `null`, come per un post che non può
  aprire, e legge «This post is no longer available.». Una ricetta
  cancellata, nascosta, di un autore bloccato (nei due versi) o rimasta
  senza foto dà `post` `null` dalla lettura dopo, anche a chi l'ha
  mandata. I post di sole foto e della notte di sonno restano non
  mandabili. Esempio in `fixtures/message-post-recipe.json`.

#### Una live in un messaggio (TASK-468 parte A1b, ADR-0381)

Un quinto allegato, `live`: **un rimando a una propria live in corso, mai
una copia**, come il post. Si manda da «Send in MuW» (`POST
/me/live-shares/{id}/send`, sopra in «Live shares») o come allegato. Tipi
in `messageLive.ts` (`MessageLiveRequest`, `MessageLiveCard`,
`MessageAttachmentWithLive`, `MESSAGE_LIVE_KIND`, `READS_MESSAGE_LIVE`),
esempio in `fixtures/message-live.json`; il codice nel blocco «A live
share attached» di `messages.py`, la migrazione `0077_message_live.sql`.

- **Mandare**: `attachment: { "live_share_id": "<id>" }`, da solo, in una
  conversazione `open` (`409` in una richiesta). Solo **la propria** live:
  un'altra o nessuna è `404` «No live share of yours with this id.»; una
  finita, fermata o scaduta è `422` «This live share has ended: make a new
  one.». Mandarla dà all'altro il diritto di vederla nell'app (`GET
  /live-shares/{id}`, riga in `live_share_recipients`).
- **Leggere, a ogni lettura**: `attachment.live` è la scheda
  (`MessageLiveCard`: `share_id`, `activity`, `status`, `distance_m`,
  `duration_s`, `updated_at`) finché chi chiede può vedere la live
  (`live_shares.MAY_SEE_SQL`: il proprietario, o chi l'ha ricevuta, senza
  blocchi); `null` quando la riga della live non c'è più (un giorno dopo
  la fine) o chi chiede non può: l'app dice «Live ended».
- **Chi la riceve**: solo un'app che dice `live` in `X-MuW-Reads`; alle
  altre il testo arriva con davanti «[Live]» e `attachment` `null`. Il
  compositore della chat non la offre (`attachments.kinds` non cambia):
  si manda dallo schermo della registrazione.
- **La push**: «{name} is sharing a live activity with you» (it «{name} ti
  condivide un'attività dal vivo», più de, es, fr), o «{name}: 🔴 {text}»
  con un testo. Mai la posizione.
- **Un'API di prima** ignora `live` nell'header e rifiuta `live_share_id`
  con `422` (campo in più). Test in `test_message_lives.py`.

### Post links (TASK-455 parte C, ADR-0382)

Il link di un post: una pagina del sito (`https://getmuw.app/p/#<id del
disegno>`, `SITO.md`) che chiede all'API quello che il link mostra, **senza
account e senza la chiave dell'app** (scelte dell'utente del 2026-11-12).
Tipi in `shared-types` (`PostLink`, `PostLinksSwitch`, `POST_LINK_PAGE`, e
`linkable` nei disegni), esempio in `fixtures/post-link.json`; il codice in
`post_links.py`, la condizione in `drawings.LINKABLE_SQL`, la migrazione
`0078_post_links.sql` (`DATABASE.md`).

| Endpoint | Account | Cosa | Risposta |
|---|---|---|---|
| `GET /post?id=<id del disegno>` | no, e senza `X-API-Key` | quello che il link mostra | `200` `PostLink`, `404 http_error`, `429` |
| `GET /me/post-links` | sì | «Links to my posts» | `200` `{ "post_links": true }` |
| `PUT /me/post-links` | sì | lo accende o lo spegne, corpo `{ "post_links": false }` | `200` lo stesso corpo, `422` |

- **Chi ha un link**: solo un disegno `everyone`, con una linea, non
  nascosto, di un autore non nascosto e che lascia **«Links to my posts»**
  acceso. È una condizione sola (`LINKABLE_SQL`), chiesta a ogni richiesta.
- **Cosa mostra, e non di più**: `id`, `username` dell'autore, `title`,
  `shape`, `word`, `route_title`, `distance_m`, `activity`,
  `rotation_deg` e `track`, **la linea intera come la vede già un
  iscritto** (ADR-0330). Mai foto, commenti, reazioni, descrizione, persone
  taggate, luogo, giorno, tempi, né altro dell'account.
- **Un solo `404`**: un disegno «Followers», uno privato, uno nascosto, uno
  di un autore nascosto, uno con l'interruttore spento, uno cancellato, un
  id che non c'è o che non è un UUID rispondono tutti `404 http_error` «No
  drawing with this id.», identici: un link non dice niente di ciò che non
  apre. Niente è tenuto: il link smette di funzionare alla richiesta dopo.
- **`/post` è in `access.OPEN_PATHS`**, come `/live`: la pagina del sito
  non ha la chiave. La risposta (anche il `404` e il `429`) ha
  `Access-Control-Allow-Origin: https://getmuw.app`, `Cache-Control:
  no-store`, `Referrer-Policy: no-referrer` e `X-Robots-Tag: noindex,
  nofollow, noarchive`. Limite: 60 richieste al minuto per indirizzo
  (`429 too_many_requests`, `Retry-After`); conta anche un id che non c'è.
- **«Links to my posts»** (`users.post_links`) è **acceso all'inizio**, anche
  per gli account di prima. Spento, nessun link ai disegni dell'account
  funziona, **nemmeno quelli presi dall'autore**, e nessuno dei suoi
  disegni è `linkable`, nemmeno per lui.
- **`linkable`** è in tutto quello che un iscritto vede di un disegno (`GET
  /feed`, `GET /users/{id}/drawings`, `GET /drawings/{id}`, la ricerca, i
  concorsi): vero quando il disegno ha un link. L'app mostra «Share link»
  solo allora. Un'app di prima ignora il campo; un'API di prima non lo ha
  (nessun link).
- **`post_links_on`** (TASK-482 parte E, ADR-0391) è accanto a `linkable`
  in tutto quello che un iscritto vede di un disegno: vero quando l'autore
  lascia «Links to my posts» acceso e il disegno non è nascosto, **per
  qualsiasi visibilità e anche senza linea**. L'app offre allora «Share
  link» a chi vede il post, e il link apre il post nell'app per chi può
  vederlo lì. **Non allarga la pagina del link**: `GET /post` e la sua
  condizione (`LINKABLE_SQL`) restano quelle di sopra, e un post
  «Followers» dà lo stesso `404` di un id che non c'è. `GET /post` non dice
  mai `post_links_on`. La condizione è `drawings.POST_LINKS_ON_SQL`;
  un'API di prima non lo ha (vale solo `linkable`).

### Track photos (TASK-525 parte A, ADR-0422)

La foto con la linea gialla sopra, da condividere fuori dall'app: la fa il
telefono di chi la condivide, con la linea, lo `username` dell'autore, la
distanza e il tempo che il disegno già mostra. **Il server non riceve
niente della foto**: tiene solo il consenso dell'autore. Tipi in
`shared-types` (`TrackPhotosSwitch` e `track_photo` nei disegni); il codice
in `track_photos.py`, la condizione in `drawings.TRACK_PHOTO_SQL`, la
migrazione `0092_track_photos.sql` (`DATABASE.md`).

| Endpoint | Account | Cosa | Risposta |
|---|---|---|---|
| `GET /me/track-photos` | sì | «Photos of my activities» | `200` `{ "track_photos": true }` |
| `PUT /me/track-photos` | sì | lo accende o lo spegne, corpo `{ "track_photos": false }` | `200` lo stesso corpo, `422` |

- **«Photos of my activities»** (`users.track_photos`) è **acceso
  all'inizio**, anche per gli account di prima (scelta dell'utente del
  2026-11-29). È un interruttore a sé: «Links to my posts» non lo tocca.
- **`track_photo`** è in tutto quello che un iscritto vede di un disegno
  (`GET /feed`, `GET /users/{id}/drawings`, `GET /drawings/{id}`, la
  ricerca, i concorsi, i gruppi): vero quando il disegno ha una linea, non
  è nascosto e il suo autore, non nascosto, lascia l'interruttore acceso.
  Vale per **«Everyone» e per «Followers»**: chi vede il disegno lo decide
  la regola di ogni elenco, non questo campo. L'app offre la foto sul
  disegno di un altro solo allora; sul proprio, sempre.
- **Compatibilità**: un campo in più, `false` di default. Un'app di prima
  lo ignora; un'API di prima non lo ha (l'app non offre la foto sui
  disegni degli altri).

### Gallery (TASK-596 parte A, ADR-0462)

La galleria pubblica di GPS art su `getmuw.app/gallery/`, solo coi
disegni di chi l'ha chiesto. La parte A tiene **soltanto i consensi**:
nessuna pagina, nessun endpoint aperto senza account; le pagine le scrive
la parte B. Tipi in `shared-types` (`gallery.ts`), esempi in
`fixtures/gallery-switch.json` e `fixtures/drawing-gallery.json`; il
codice e le condizioni (`GALLERY_SQL`, `GALLERY_STATE_SQL`) in
`gallery.py`, la migrazione `0114_gallery.sql` (`DATABASE.md`).

| Endpoint | Account | Cosa | Risposta |
|---|---|---|---|
| `GET /me/gallery` | sì | «Public gallery» | `200` `{ "gallery": false }` |
| `PUT /me/gallery` | sì | lo accende o lo spegne, corpo `{ "gallery": true, "adult": true }` | `200` `{ "gallery": true }`, `422` |
| `GET /drawings/{id}/gallery` | sì, il proprietario | come sta il disegno nella galleria | `200` `{ "gallery": "in" }`, `404` |
| `PUT /drawings/{id}/gallery` | sì, il proprietario | «Remove from gallery» / «Show in gallery», corpo `{ "in_gallery": false }` | `200` `{ "gallery": "out" }`, `404`, `422` |

- **Spento all'inizio** per tutti, anche gli account di prima. Acceso
  **solo con `adult: true`** («I'm 18 or older», che l'app chiede ogni
  volta): senza, `422 invalid_request` «To show your drawings in the
  gallery, confirm that you are 18 or older.». Riacceso tiene la data della
  prima volta; spegnerlo non chiede niente.
- **Chi entra** (`GALLERY_SQL`): un disegno `everyone`, non nascosto, con
  una linea, che ha seguito un percorso disegnato (`runs.route`: una forma,
  una parola, una foto o un disegno a mano; mai una corsa senza percorso né
  un post di sole foto), di un autore non nascosto con l'interruttore
  acceso, non tolto dal proprietario; e una **forma del catalogo**
  (`runs.shape`) che chi gestisce MuW non ha tolto dopo un «Report»
  (`gallery_review = 'kept_out'`, `gallery_build --hide`), oppure una
  parola, una foto o un disegno a mano che ha lasciato entrare
  (`gallery_review = 'shown'`).
- **24 ore dopo l'attività** (`SETTLED_SQL`, scelta dell'utente del
  2026-12-10, parte F): chi guarda la galleria non sa chi ha appena finito.
  La fine è il primo punto (`runs.started_at`) più tutto il tempo, pause
  comprese (la M dell'ultimo punto della traccia), mai meno di
  `duration_s`. Un'attività senza tempo (`duration_s = 0`) o che finisce
  dopo l'ora di chi chiede non entra. E devono essere passate 24 ore
  anche da quando il server ha salvato l'attività (`runs.created_at`,
  scelta dell'utente del 2026-12-11): l'orologio del telefono non è il
  nostro, e un'attività mandata in ritardo aspetta 24 ore dal suo arrivo.
  L'ora è quella di chi chiede
  (`%(now)s`: l'orologio dell'API, o della build). La traccia si apre solo
  per i disegni lasciati entrare, e i secondi hanno un tetto di dieci anni
  (`MAX_SECONDS`): una corsa assurda non fa fallire le letture.
- **`gallery`**, la risposta dei due endpoint del disegno: `in`, `soon`
  (lasciato entrare, ma non ancora 24 ore dopo l'attività; un'attività
  senza tempo, che non entra mai, è `null`), `out` (tolto
  dal proprietario), `waiting` (da guardare), `kept_out` (guardato e
  lasciato fuori, anche una forma tolta dopo un «Report»: il proprietario
  non la rimette); `null` per un disegno che non è candidato (interruttore
  spento, non «Everyone», senza percorso, nascosto). **Solo al
  proprietario**: il disegno di un altro, un id che non c'è o che non è un
  UUID rispondono `404` «No drawing with this id.», uguali.
- **I disegni non cambiano**: `GET /drawings/{id}`, il feed e gli elenchi
  non dicono niente della galleria, a nessuno. Un'app di prima non vede
  niente di nuovo; l'app chiede lo stato quando apre il «…» del proprio
  post (parte C).
- Tolto resta tolto anche se l'interruttore si spegne e si riaccende.

**Le pagine (parte B).** Non le scrive l'API a ogni visita: le scrive
`python -m shaperoute_api.gallery_build --out DIR` (`gallery_build.py`),
pagine statiche che Caddy serve da `/srv/getmuw-gallery/current`
(`deploy/gallery.sh`, ogni 5 minuti dal timer della parte E, col sì
dell'utente; fino ad allora solo a mano con `--dry-run`, che legge e conta
e non scrive, non segna e non manda niente).

- **Una lettura** (`BUILD_SQL`, dentro `GALLERY_SQL`), dal più recente,
  **al più `MAX_READ`** (3000: quello che le pagine possono mostrare, con
  margine): con tanti disegni una build dura come con questi;
  ogni disegno diventa una scheda (`gallery_page.py`, funzioni pure): la
  linea **senza i primi e gli ultimi 300 m** misurati lungo la linea,
  ridotta a 2000 punti, girata dritta come la mostra l'app, sfoltita (al
  più 300 punti) e messa
  in un quadrato 100 × 100 con un decimale: **nessuna coordinata**. Una
  linea che, tagliata, resta sotto 1 km non entra. Poi cosa disegna (la
  forma, la parola, o «Drawing»), lo sport, i km, «by {username}». Mai
  titolo, città, giorno, orari, foto, né l'id del disegno: «Report» è un
  `mailto:` con un riferimento (`ref_of`, 12 cifre esadecimali) che non
  riporta all'id; chi gestisce MuW lo ritrova con `gallery_build --find REF`
  e lo toglie per sempre con `gallery_build --hide REF` (scrive `kept_out`,
  anche per una forma del catalogo; esce alla build dopo). Tutti e due
  cercano fra tutti i disegni e accettano solo 12 cifre esadecimali; mai
  insieme. Solo dal server: nessuna strada HTTP. Un disegno cancellato con
  la sua attività e salvato di nuovo è un disegno nuovo (`docs/DEPLOY.md`
  F.16). Le pagine: l'svg è `aria-hidden` (il testo sotto
  dice la stessa cosa), ogni «Report» ha l'`aria-label` «Report the drawing
  by {username}», in alto il link «MuW» alla home.
- **Pagine**: `gallery/index.html` (gli ultimi 60 e l'elenco delle
  sezioni), una per forma, `words/`, `drawings/`, ognuna a pagine di 60
  fino a 10; `gallery/sitemap.xml`. `robots` `index, follow, noarchive`,
  `referrer` `no-referrer`, niente JavaScript, lo stile `/styles.css` del
  sito. **Sotto 12 disegni nessuna pagina**: la build è vuota.
- **Scrittura**: ogni build in `DIR/build-<ora>/` (prima con un nome
  nascosto), poi `DIR/current` spostato sopra con un rename; se le pagine
  sono identiche a quelle di prima (`DIR/fingerprint`) non scrive niente;
  tiene **solo quella di `current`** (parte F): un disegno uscito o un
  account cancellato non resta in un'altra copia sul disco.
- **Parole, foto e disegni a mano**: **dopo le pagine** (parte F: un
  servizio email lento non tiene online un disegno tolto; sul server sono
  due comandi, `--no-ask` e poi `--ask-only`, con la copia delle pagine in
  mezzo) la build segna
  `waiting` quelli non ancora chiesti (al più 20 per giro, per al più
  `ASK_SECONDS` = 60 s; il resto al giro dopo) e manda **una**
  email a `SHAPEROUTE_REPORTS_TO`: la linea come la mostrerebbe la
  galleria, cosa disegna, sport e km (niente nome, niente titolo), e due
  link, «Show in the gallery» e «Keep it out». Il segno `waiting` si scrive
  **dopo** l'invio riuscito: un'email che non parte, o una build fermata a
  metà, e la build dopo richiede. Ogni email ha l'`Idempotency-Key`
  `gallery-review:<id>:<giorno UTC>` e, quel giorno, sempre gli stessi
  byte (la scadenza dei link è la stessa per tutto il giorno): un'email
  partita ma non segnata, mandata di nuovo, riceve da Resend la prima
  risposta e si segna; non arriva due volte. Senza le quattro variabili delle
  segnalazioni non manda e non segna niente. Della parola l'email e le
  pagine mostrano solo lettere e cifre (`clean_word`, al più 40).
- **Forma del catalogo** vuol dire un nome di `route_engine.shapes`
  (`CATALOG_SQL`): `runs.shape` è quello che manda l'app, testo libero per
  chi scrive la richiesta a mano. Qualunque altro valore, anche `""`, passa
  dalla revisione come una parola; l'etichetta di una forma viene dal
  catalogo, mai dalla riga.

| Endpoint | Account | Cosa | Risposta |
|---|---|---|---|
| `GET /gallery-review?t=…` | no, né la chiave dell'app | la pagina del link: la linea e un bottone | `200` HTML, `404` HTML |
| `POST /gallery-review?t=…` | no, né la chiave dell'app | il bottone: scrive `shown` o `kept_out` | `200` HTML, `404` HTML |

- Il link è firmato con `SHAPEROUTE_EMAIL_SECRET` sotto un **prefisso
  suo** (`gallery-review:`): non si legge mai come il link di una
  segnalazione, né il contrario. Dice una decisione, un disegno e la
  scadenza: **la mezzanotte UTC 8 giorni dopo l'inizio del giorno
  dell'email** (`expiry_of`), cioè almeno 7 giorni.
- **GET non cambia niente** (un lettore di posta o un antivirus che apre il
  link non decide). **POST due volte scrive la stessa cosa**: non c'è un
  uso da spendere. **«Keep it out» vince sempre** (parte F): un link
  «Show» non fa niente su un disegno `kept_out` (dall'altro link della
  stessa email o da `--hide`), così una vecchia email non lo rimette. La
  pagina dopo «Show» ha il bottone «Keep it out»; quella dopo «Keep it
  out» non ha bottoni.
- Un token non nostro, scaduto, di un disegno cancellato o non più in
  attesa, o senza le variabili delle email: **la stessa pagina `404`**, che
  non dice niente del disegno (anche un «Show» su un disegno `kept_out`).
  `Cache-Control: no-store`, `noindex`. Il «Keep it out» della pagina dopo
  «Show» ha **la stessa scadenza** del link aperto: un link avuto una volta
  non diventa eterno.
- È in `OPEN_PATHS` (`access.py`) come `/report-link`: il token è la sua
  chiave. Come `/report-link`, **non passa dal limite delle richieste**
  (per gli `OPEN_PATHS` il controllo esce prima): ogni richiesta costa una
  firma da controllare e, se buona, una lettura per id.

### Shape game (TASK-296, ADR-0255)

Il gioco delle forme, parte A: che cosa vale una corsa salvata e le forme
della collezione. Le regole sono in `GIOCO.md`; il codice in
`game_rules.py` (puro), `game_catalog.py`, `game.py` e `game_backfill.py`.

| Endpoint | Account | Cosa | Risposta |
|---|---|---|---|
| `GET /game/catalog` | no | le forme del gioco: `rules_version`, `shapes`, ognuna con `id`, `names` (`en`, `de`, `it`, `es`, `fr`), `goal`, `outline` e `collection`, e `collections` (TASK-423) in ordine, ognuna con `id` e `names` | `200` |
| `GET /game/me` | sì | `counted_m`, `longest_m`, `best_s` (`{"1000": 287.4}`; dalle regole 3, TASK-423, su 400, 1000, 1609, 3000, 5000, 10000, 15000, 21097, 30000, 42195 e 50000 m), ogni forma del catalogo con `unlocked_at` e `progress`, e `collections` (TASK-423): per ognuna `id`, `unlocked`, `total` | `200` |
| `GET /game/runs/{key}` | sì | che cosa ha valso la corsa `key`: `counted`, `reason`, `counted_m`, `best_s`, `unlocked` (gli id sbloccati da lei) | `200`, `404` |

- **`goal`**: `{kind: "distance", total_m}` oppure `{kind: "pace",
  distance_m, pace_s}` (secondi al km); i campi dell'altro tipo sono
  `null`. Da TASK-423 ha anche `single_run`: `true` per un traguardo di una
  corsa (la prima 5K, la prima maratona), servito come `pace` a 1200 s/km
  perché le app installate rifiutano un `kind` che non conoscono. Il
  catalogo ha 94 forme in 10 collezioni (`GIOCO.md` §5.3). **`outline`**: chiuso (l'ultimo punto è il primo), da 0 a 1, y
  verso il basso come sullo schermo.
- **`GET /game/catalog` accende «Play»** (ADR-0255): l'app mostra la
  pagina solo se risponde `200`; un'API precedente risponde `404`. Non
  vuole l'account ma, come ogni percorso, la chiave dell'app.
- **Il gioco si calcola al salvataggio**: `PUT /me/activities/{key}`,
  la prima volta, scrive la riga di `game_runs` nella stessa transazione
  della corsa e sblocca le forme raggiunte; la sua risposta non cambia.
  L'app chiede `GET /game/runs/{key}` dopo «Save»: risponde anche alle
  volte dopo, con le stesse `unlocked`. Una corsa che sblocca forme manda
  **una** push `shape_unlocked`, quante che siano (TASK-423).
- **`reason`**: `not_running` (bici, pagaia), `vehicle` (velocità da
  veicolo), `overlap` (un'altra corsa salvata prima copre lo stesso
  tempo), `daily_cap` (la corsa conta solo fino a 120 km nel giorno UTC;
  `counted` resta `true`). Le soglie sono in `GIOCO.md` §4.
- **`progress`**: `1` per una forma sbloccata, prima al più `0.99`.
  `unlocked_at` resta anche se la corsa che l'ha sbloccata si cancella.
- **`404`** su `GET /game/runs/{key}` per una corsa che l'account non ha,
  o non ancora calcolata (salvata prima del gioco, prima del backfill).
- Senza token, `401 not_signed_in`; senza database, `503
  accounts_unavailable` (il catalogo risponde lo stesso).
- **Le corse salvate prima**: `python -m shaperoute_api.game_backfill`,
  una volta dopo il deploy e a ogni `RULES_VERSION` nuova; non manda push.

**Sfide personali e streak** (TASK-423 parte C, ADR-0351;
`game_personal.py` puro, `game_personal_api.py`; regole in `GIOCO.md`
§6.6–6.7). Con l'account.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /game/personal?utc_offset_min=60` | le sfide di questa settimana e di questo mese con il punto e il gradino, la streak, le medaglie delle ultime 8 settimane; `utc_offset_min` (da −840 a 840) è l'orologio del telefono, senza vale quello della corsa più recente, poi UTC | `200` `GamePersonal`; `422` offset fuori dai fusi |

- **`GamePersonal`**: `week` e `month` (`start`, `end` = il giorno dopo,
  `challenges`), `streaks` (tre righe: `runs` 1, 2, 3 uscite a settimana,
  `current`, `best`), `finished` (le medaglie dei periodi passati: `id`,
  `unit`, `tiers`, `period`, `start`, `tier`, `done_at`). Ogni sfida ha
  `id`, `unit` (`m`, `count`, `days`, `pace_s` dove più basso è meglio),
  `tiers` (bronzo, argento, oro), `value` (`null` per un passo senza una
  corsa di quella distanza) e `tier` (0–3).
- **L'ora del telefono**: `PUT /me/activities/{key}` accetta
  `utc_offset_min` facoltativo (da −840 a 840, i minuti dell'orologio
  avanti rispetto a UTC all'inizio della corsa); si salva in `game_runs`,
  mai un luogo; il backfill lo tiene. Un'app più vecchia non lo manda: UTC.
- **Le medaglie** si scrivono nella transazione del salvataggio, per la
  settimana e il mese locali della corsa, solo quando il gradino sale; il
  backfill non le scrive. Restano se la corsa si cancella; si cancellano
  con l'account.

**Premi** (TASK-423 parte E, ADR-0351; `game_prizes.py` puro,
`game_prizes_api.py`; regole in `GIOCO.md` §5.4). Con l'account.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /game/prizes` | cornici, titoli e badge, presi e no, con quanto manca; le edizioni; che cosa mostra il profilo | `200` `GamePrizes` |
| `PUT /game/prizes/shown` | che cosa mostra il profilo pubblico: `{frame, title, badges}` (`null` e `[]` = niente), solo fra i premi presi | `200` `GamePrizes`; `422 invalid_request` per un premio non preso o sconosciuto, o più di 3 badge |

- **`GamePrizes`**: `frames` (una per collezione, in ordine: `id` della
  collezione, `got`, `unlocked`, `total`), `titles` e `badges` (`id`,
  `got`, `value`, `target`, nell'unità del premio: metri, settimane,
  medaglie, edizioni, sfide), `editions` (`{silver, gold}`: quante),
  `shown` (`{frame, title, badges}`). Esempio `fixtures/game-prizes.json`.
- **Le edizioni**: una forma di passo o di traguardo è bronzo quando si
  sblocca, **argento** quando il requisito è fatto in 3 corse contate,
  **oro** in 10; righe `silver` e `gold` di `game_unlocks` scritte nella
  transazione del salvataggio con la corsa che le dà. **`GET /game/me`**
  ha in più, per ogni forma, `edition` (`bronze`, `silver`, `gold`; `null`
  prima e per le forme dei km totali) e `edition_runs` (le corse che fanno
  il requisito; `null` per le forme dei km totali). **`GET
  /game/runs/{key}`** ha in più `editions` (`[{shape_id, edition}]`) e
  `collections_done` (le collezioni che la corsa ha completato). Campi
  solo aggiunti: l'app di prima non li legge.
- **Push**: `edition_up` («Lightning: silver edition! …», `number` 3 o 10)
  e `collection_done` («Animals collection complete! A new frame …»), una per corsa
  ciascuna, dopo `shape_unlocked`, come lei a chi corre. Il backfill
  scrive le edizioni delle corse vecchie con la corsa che le ha date,
  senza push; rilanciato non aggiunge niente.

**Parte C — squadre e sfide** (`game_teams.py`, `game_challenges.py`;
regole in `GIOCO.md` §6). Tutti con l'account; i compagni vedono di un
iscritto solo nome, foto, pezzi e metri: mai tracce, orari o luoghi.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /game/teams` | una squadra: `{name}`, da 1 a 40 caratteri su una riga, dal filtro delle parole di TASK-213 | `201` `Team`; `422 invalid_request` (vuoto, lungo, caratteri di controllo, già in 10 squadre), `422 comment_rejected` (negativo) |
| `POST /game/teams/join` | entrare: `{code}`, 6 caratteri in qualunque maiuscola | `200` `Team` (anche se già dentro); `404` codice sconosciuto; `403 http_error` «You can't join this team.» con un blocco in mezzo, 20 iscritti o 10 squadre; dopo 10 codici sbagliati in un'ora per account, `429 too_many_requests` con `Retry-After`, anche per un codice giusto (TASK-567 C3) |
| `GET /game/teams` | le mie squadre, nell'ordine in cui sono entrato, ognuna con la sfida più recente | `200` `{teams: [Team]}` |
| `DELETE /game/teams/{id}/members/{public_id}` | esco (il mio `public_id`), o chi ha creato la squadra toglie un iscritto | `204`; `404` squadra o iscritto che non c'è; `422` se non sono il proprietario |
| `POST /game/teams/{id}/challenges` | una sfida: `{shape_id, pieces (2–20; 2–12 prima di TASK-423 C), piece, days (1–30; 1–14 prima), default 7}`; `piece` è `{kind: "distance", total_m}` (1 000–50 000) o `{kind: "pace", distance_m (1000 o 5000), pace_s (150–900)}` | `201` `Challenge`; `409` se ce n'è una in corso; `422` fuori dai limiti o forma non in catalogo |
| `GET /game/challenges/{id}` | la sfida: pezzi, titolari, metri, contributi, tempo che resta | `200` `Challenge`; `404` se non sono della squadra |
| `POST /game/challenges/{id}/pieces/{idx}/hold` | prendo il pezzo `idx` | `200` `Challenge`; `409` pezzo preso, fatto, un altro già in mano, o sfida finita |
| `DELETE /game/challenges/{id}/pieces/{idx}/hold` | lascio il pezzo, che resta libero con i suoi metri | `200` `Challenge`; `409` se non è mio o è fatto |

- **`Team`**: `id`, `name`, `code` (lo vedono tutti gli iscritti, per
  condividerlo), `owner` (il `public_id` di chi toglie gli iscritti),
  `members` (`public_id`, `username`, `photo`, nell'ordine d'ingresso),
  `challenge` (la più recente, in qualunque stato, o `null`).
- **`Challenge`**: `id`, `team_id`, `shape_id`, `status` (`active`,
  `completed`, `expired`: finita quando sono passate 3 ore dalla
  scadenza), `starts_at`, `ends_at`, `completed_at`, `seconds_left` (alla
  scadenza; `0` dopo), `pieces` e `contributions`. Ogni pezzo ha `idx`,
  `goal` (con le parole dei requisiti del catalogo), `holder`
  (`public_id`, `username`, o `null`), `done_m`, `done` e `outline`, il
  suo tratto del contorno da 0 a 1 (`game_rules.pieces_of`: N tratti di
  lunghezza uguale, gli stessi che può calcolare il telefono). Le
  `contributions` sommano i metri di ogni persona su ogni pezzo:
  `public_id`, `username`, `idx`, `metres`.
- **Le corse riempiono i pezzi**: `PUT /me/activities/{key}`, nella stessa
  transazione del gioco, mette la corsa che conta nel pezzo che il
  corridore tiene in ogni sfida in corso, se è iniziata dopo la presa e
  prima della scadenza ed è salvata entro 3 ore dalla scadenza. I km in
  avanzo passano al prossimo pezzo libero di distanza, che diventa suo;
  senza, si perdono. Un pezzo veloce è fatto da una corsa con il miglior
  tempo richiesto. L'ultimo pezzo completa la sfida e dà la forma in
  **edizione squadra** a chi ha contribuito.
- **`GET /game/runs/{key}`** ha in più `pieces_done`: i pezzi che la corsa
  ha finito (`challenge_id`, `team_id`, `team_name`, `shape_id`, `idx`,
  `pieces`, `challenge_completed`). **`GET /game/me`** ha in più, per ogni
  forma, `team_unlocked_at` (`null` senza l'edizione squadra).
- **Chi esce o viene tolto** lascia liberi i pezzi che teneva, con i
  metri; la squadra passa all'iscritto più vecchio se se ne va il
  proprietario, e sparisce senza iscritti. Con `DELETE /me` succede lo
  stesso; sfide e pezzi restano alla squadra, i contributi dell'account
  spariscono.
- Chi ha bloccato un iscritto, o ne è bloccato, non entra. Un blocco nato
  fra due iscritti della stessa squadra ne fa uscire uno, nella
  transazione del blocco (`moderation.py`, `app.state.on_block`): la
  regola è nel task file, parte C.

### Contest (TASK-299, ADR-0260)

Il primo concorso: per un periodo i post pubblicati per tutti gareggiano,
e vince quello con più reazioni. Il premio non ha valore in denaro: il
badge «Winner» sul profilo, il post in cima al Feed per una settimana, una
push a chi ha vinto. Le regole sono in `CONCORSI.md`; il codice in
`contests.py`, con i comandi `open`, `standings` e `close` (`CONCORSI.md`
§11). Tipi in `shared-types` (`Contest`, `ContestEntry`, `ContestMine`,
`ContestWinner`), esempi in `fixtures/contest.json` e `contest-closed.json`.

| Endpoint | Account | Cosa | Risposta |
|---|---|---|---|
| `GET /contests/current` | no (il token aggiunge `mine`) | il concorso aperto, o chiuso da meno di 7 giorni | `200` `Contest`, o `404 no_contest` |

- **Senza token** risponde a chiunque abbia la chiave dell'API: `id`,
  `starts_at`, `ends_at`, `closed_at` (`null` finché aperto), `top` e
  `winner`; `mine` **non c'è**. Un token di una sessione che non esiste:
  `401 not_signed_in`, come ovunque. Senza database, `503
  accounts_unavailable`.
- **`top`**: al più **tre** post, ognuno con `rank`, `reactions` e
  `drawing` (un `FeedPost`: il disegno come lo elenca il Feed, con
  `author` e `track_preview`, mai la traccia intera). L'ordine è quello
  di `CONCORSI.md` §4: più reazioni, poi più cuori MuW, poi il post
  pubblicato prima. Con un token, un post attraverso un blocco con chi
  chiede **non c'è**, e gli altri tengono il loro `rank`: la lista può
  avere due voci.
- **`mine`**, solo con un token: `{ drawing_id, rank, reactions }` del
  miglior post di chi chiede fra quelli che partecipano, o `null` se non
  ne ha.
- **`winner`**: `null` finché aperto; dopo la chiusura `{ reactions,
  drawing }`, con `drawing` `null` se la corsa è stata cancellata o nessuno
  ha partecipato.
- **Che cosa partecipa e che cosa conta** (`CONCORSI.md` §3): un disegno
  `everyone` con `published_at` nel periodo, non nascosto e di un account
  non nascosto (TASK-291); una reazione per account, di qualunque tipo,
  mai la propria, non attraverso un blocco con l'autore (né di un account
  nascosto), lasciata entro `ends_at`. Il Feed, le reazioni e i profili
  non cambiano.
- **`404 no_contest`** «There is no contest right now.» senza un concorso
  aperto né uno chiuso da meno di 7 giorni (`SHOWN_AFTER_CLOSE`): l'app
  non mostra la scheda.
- **I profili**: `contest_wins` in `GET /users/{public_id}` e in `User`
  (`GET /me`, `Session`, ogni risposta che riporta l'account): quanti
  concorsi ha vinto; il badge «Winner» da 1 in su. Resta anche se la
  corsa vincitrice è cancellata; un account cancellato lascia il concorso
  senza vincitore.
- **La push** `contest_won` al solo vincitore, mandata dal comando `close`
  dopo il commit, con gli interruttori di «Push notifications»; `data` è
  `{ kind, drawing_id }`.
- **I comandi**, sul server (`python -m shaperoute_api.contests …`):
  `open --from … --to …` (momenti ISO 8601 con l'offset; rifiuta un
  secondo concorso aperto e `to ≤ from`), `standings` (i primi dieci con
  posto, autore, titolo, reazioni, di cui da account nati dopo l'inizio,
  cuori MuW, id del disegno), `close [--exclude <drawing_id> …]
  [--dry-run]` (proclama una volta sola; rifiuta prima di `ends_at`;
  `--dry-run` dice chi vincerebbe e non scrive). Escono con 0 (fatto), 1
  (niente da fare) o 2 (rifiuto).
- **Un'API precedente** non ha l'endpoint (`404 http_error`): l'app non
  mostra la scheda, come con `no_contest`.

#### Le sfide del mese (TASK-343, ADR-0296)

Un concorso aperto con `open --theme FILE.json` è una **sfida del mese**:
ha un tema, e partecipano **solo i disegni iscritti** dai loro
proprietari, quanti ne vogliono, con tutte le regole di sopra. Un concorso
senza tema risponde esattamente come prima. Le regole sono in
`CONCORSI.md` §15; il codice in `contests.py`, `contest_entries.py` e
`contest_clock.py`. Tipi in `shared-types` (`ThemedContest`,
`ContestTheme`, `ContestEntriesPage`, `PastContestsPage`,
`ContestPushKind`), esempi in `fixtures/contest-themed.json` e
`contest-entries.json` (`gallery` e `archive`).

| Endpoint | Account | Cosa | Risposta |
|---|---|---|---|
| `GET /contests/current` | no (il token aggiunge `mine`, `entered`) | per una sfida, anche `theme`, `entrants`, `entered` | `200` `ThemedContest` |
| `PUT /contests/{id}/entries/{drawing_id}` | sì | iscrive il proprio disegno; di nuovo, niente cambia | `204`, `404 no_contest`, `409 contest_closed`, `409 not_entrant` |
| `DELETE /contests/{id}/entries/{drawing_id}` | sì | ritira il disegno; uno non iscritto, o di un altro, resta com'è | `204`, `404 no_contest`, `409 contest_closed` |
| `GET /contests/{id}/entries?order=top\|new&cursor=` | no | la galleria: la classifica intera, 30 per pagina | `200` `ContestEntriesPage`, `404 no_contest` |
| `GET /contests?state=closed&cursor=` | no | l'archivio: i concorsi chiusi, dal più recente, 10 per pagina | `200` `PastContestsPage` |

- **`theme`**: titolo (1–60 caratteri) e descrizione (1–500) per lingua,
  `{ "en": { "title", "description" }, "de": …, "it": …, "es": …, "fr": …
  }`, tutte e cinque dal comando; l'app mostra la sua, `en` se manca.
  **`entrants`**: gli account con almeno un disegno in gara. **`entered`**,
  solo con un token: gli id dei propri disegni iscritti, dal primo
  iscritto, che partecipino ancora o no (per l'interruttore dell'app).
  Senza tema i tre campi **non ci sono**.
- **Iscriversi**: solo il proprietario, solo a sfida aperta (`closed_at`
  nullo) e prima di `ends_at`, solo un disegno che partecipa
  (`PARTICIPATES_SQL`: per tutti, nel periodo, corsa registrata
  dall'app, non nascosto). `409 contest_closed` «This contest takes no
  entries now.» a sfida finita o chiusa, o per un concorso senza tema (il
  ritiro anche); `409 not_entrant` «This drawing cannot take part: it
  must be yours, for everyone, recorded with MuW and published during the
  challenge.» per un disegno di un altro, che non c'è, per i follower o
  privato, importato, pubblicato fuori dal periodo, nascosto. Un disegno
  iscritto che smette di partecipare (reso privato, nascosto) esce dalla
  classifica da solo; la sua iscrizione resta.
- **La galleria** vale per ogni concorso, aperto o chiuso, con tema o
  senza: ogni voce è `{ rank, reactions, drawing }` come in `top`.
  `order=top` (il default) per posto, `order=new` dal pubblicato più
  recente; il `cursor` è `next` della pagina prima, dello stesso ordine
  (uno dell'altro ordine: `422 invalid_request` «This cursor is of the
  other order.»). Con un token i post attraverso un blocco con chi chiede
  non ci sono, e gli altri tengono il loro `rank`.
- **L'archivio**: ogni concorso chiuso con `id`, le date, `closed_at`,
  `theme` (`null` senza), `entrants`, `top` (i primi tre, come in
  `Contest`) e `winner`. `state` è obbligatorio e vale solo `closed`.
- **Le push** `contest_open`, `contest_last_days`, `contest_results`
  (sopra, «Push notifications»); il vincitore ha ancora `contest_won`.
  Un concorso senza tema non ne manda nessuna delle tre.
- **I comandi**: `open … --theme FILE.json` controlla il file prima di
  aprire (le cinque lingue, le lunghezze, nessun campo in più; altrimenti
  esce con 2) e dice quanti account ha avvisato; `standings` scrive prima
  il tema e le iscrizioni.

### Group runs (TASK-309, ADR-0269)

Le corse di gruppo: un iscritto pubblica un percorso con giorno, ora e
«Where exactly» alla partenza; gli altri dicono «I'm going» e la corrono
insieme. Le regole sono in `EVENTI.md`; il codice in `group_runs.py`
(regole, endpoint, `GroupRunClock`, push). Tutti gli endpoint vogliono il
token: senza, `401 not_signed_in`; senza database, `503
accounts_unavailable`. Tipi in `shared-types` (`GroupRunRequest`,
`GroupRunChange`, `GroupRun`, `GroupRunDetail`, `GroupRunsPage`,
`ProfileGroupRuns`, `GroupRunPushKind`, `GroupRunPushData` e i limiti
`GROUP_RUN_*`), esempi in `fixtures/group-run-request.json`,
`group-run-change.json`, `group-run.json`, `group-runs.json`,
`group-runs-of-profile.json`, `group-run-push-data.json`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /group-runs` | crea una corsa di gruppo da un percorso | `201` `GroupRunDetail` |
| `GET /group-runs?lat=…&lon=…` | la fila del Feed | `200` `GroupRunsPage` |
| `GET /group-runs/{id}` | la corsa di gruppo intera, anche annullata o finita | `200` `GroupRunDetail` |
| `PUT /group-runs/{id}` | l'organizzatore cambia titolo, ora, «Where exactly», note | `200` `GroupRunDetail` |
| `DELETE /group-runs/{id}` | l'organizzatore la annulla | `204` |
| `PUT /group-runs/{id}/going` | «I'm going» | `204` |
| `DELETE /group-runs/{id}/going` | «Not going» | `204` |
| `GET /group-runs/{id}/going?limit=20&cursor=…` | chi va, l'organizzatore per primo | `200` `PeoplePage` |
| `GET /group-runs/{id}/weather` | la previsione di MET Norway all'ora e al punto di ritrovo, nelle 48 ore prima (TASK-616, ADR-0477): `weather` (`at`, `temperature_c`, `symbol`, `wind_ms`, `precipitation_mm`, `updated_at`, `stale`) o `null` fuori finestra, iniziata, annullata, senza ora di MET o con MET muto; `source` «MET Norway». La stessa 404 di `GET /group-runs/{id}` per chi non la vede; il punto va a MET arrotondato a 2 decimali | `200` `OutingWeatherAnswer` |
| `GET /users/{public_id}/group-runs` | quelle di un profilo: in arrivo e le ultime 20 finite | `200` `ProfileGroupRuns` |

- **Il corpo di `POST`** è quello di `PUT /me/favorites/{key}` (il
  percorso intero: `points`, `walks`, `on_foot`, `activity`,
  `rotation_deg`…, `FavoriteRequestBody`), con `title` obbligatorio e in
  più `starts_at` (ISO 8601 con l'offset), `meeting_note`, `description` e
  `visibility` (`everyone` o `followers`; non cambia più). Il ritrovo
  (`start`) è il primo punto. Il percorso non cambia dopo la creazione.
- **I limiti** (`EVENTI.md` §3), `422 invalid_request` con un messaggio da
  mostrare: titolo 1–60 caratteri su una riga («A title is 1 to 60
  characters, on one line.»), «Where exactly» una riga di al più 80
  (««Where exactly» is one line of 80 characters at most.»), note al più
  500 con gli a capo («The notes are 500 characters at most.»); spazi in
  testa e in coda tolti, un testo vuoto è `null`. `starts_at` da **30
  minuti** a **60 giorni** da adesso, sull'orologio del server («A group
  run starts from 30 minutes to 60 days from now.»): l'app ricontrolla
  prima di mandare. Un'ora senza offset o un `visibility` fuori elenco:
  `422` di Pydantic. **Al più 10 in arrivo** (non finite, non annullate)
  per account: «You can have 10 upcoming group runs at most.».
- **Il filtro dei commenti negativi** (TASK-213) su titolo, «Where
  exactly» e note: `422 comment_rejected` con `reason`, come un commento.
- **Chi la vede**: l'organizzatore sempre; gli altri se non è nascosta
  (TASK-291), se nessun blocco sta fra loro e l'organizzatore
  (`follows.apart_sql`, nei due sensi, un iscritto nascosto compreso) e
  se è `everyone` o seguono l'organizzatore con la richiesta accettata.
  **Chi non la vede** riceve `404` «No group run with this id.» su ogni
  endpoint con l'id, come per un id che non c'è.
- **`status`**: `upcoming` fino all'inizio, `started` per le 3 ore dopo,
  poi `over`; `cancelled` quando l'organizzatore l'ha annullata.
  L'organizzatore cambia e annulla solo da `upcoming` (dopo: `422` «The
  group run has started: it cannot change any more.»); «I'm going» e «Not
  going» valgono da `upcoming` e `started` (dopo: `422` «The group run is
  over.» o «The group run was cancelled.»). Un altro iscritto che prova a
  cambiare o annullare: `404`.
- **`may_cancel`** (TASK-543, ADR-0429), solo nel dettaglio: `true`
  quando l'annullamento di chi chiede riuscirebbe adesso, cioè è
  l'organizzatore o, per un'uscita di un gruppo, l'admin o un co-admin, e
  lo `status` è `upcoming`. Un'API di prima non lo manda: l'app chiede il
  gruppo come prima.
- **Chi va**: `going` è il numero (organizzatore compreso), `faces` i
  primi tre (i primi di `people`, nello stesso ordine), `people` nella pagina i primi 20, `i_am_going` se chi chiede
  va. **L'ordine**: l'organizzatore, poi gli altri nell'ordine in cui
  hanno detto «I'm going»; il cursore è `rango-microsecondi-public_id`.
  Conta solo chi vede ancora la corsa di gruppo e non è lontano da chi
  chiede (blocco o nascosto, `counted_sql`): chi è bloccato
  dall'organizzatore, o lo blocca, non è contato per nessuno. Nome e foto
  piccola, mai l'email.
- **«I'm going»** due volte lascia una riga; «Not going» di chi non va è
  `204`. **L'organizzatore va sempre**: il suo `PUT` non cambia niente,
  il suo `DELETE` è `422` «The organiser always goes.». **Nessuna
  notifica** quando qualcuno si aggiunge (`EVENTI.md` §6.4).
- **`PUT /group-runs/{id}`** (`GroupRunChange`) manda i quattro campi; una
  nota o una descrizione lasciata fuori si toglie. Un `starts_at` nuovo
  ha i limiti della creazione; uno uguale, no. **Ora o «Where exactly»
  cambiati**: `reminded_at` torna vuoto e chi va (non l'organizzatore)
  riceve `group_run_changed`.
- **`DELETE /group-runs/{id}`** mette `cancelled_at`; chi va riceve
  `group_run_cancelled`. Già annullata: `204` e nessuna push. Annullata,
  esce dalla fila e dal profilo, e `GET /group-runs/{id}` la mostra con
  `cancelled`.
- **La fila del Feed** (`EVENTI.md` §5): al più 20, dalla più vicina nel
  tempo (a parità, l'id), non finite, non annullate, viste: le proprie e
  quelle di chi si segue ovunque, quelle a cui si va ovunque, le altre con
  il ritrovo entro 50 km dal telefono (`feed.NEAR_M`); senza `lat` e
  `lon`, tutte. Mezzo punto: `422` come il Feed.
- **Il profilo**: `upcoming` (non finite, la più vicina prima) e `past`
  (le ultime 20 finite, l'ultima prima), mai le annullate, solo quelle
  che chi chiede vede; un profilo lontano (blocco, nascosto) o che non
  c'è: `404` «No profile with this id.».
- **Le push** (`push.py`), con gli interruttori e i blocchi di sempre,
  `data` `{ kind, group_run_id }`, senza orari (il server non sa il fuso
  del telefono):

  | `kind` | Quando | A chi | Testo |
  |---|---|---|---|
  | `group_run_soon` | un'ora prima, una volta | chi va, organizzatore compreso (`OWN_KINDS`) | «{title} starts soon: see you at the start!» |
  | `group_run_changed` | ora o luogo cambiati | chi va | «{name} changed the time or place of {title}.» |
  | `group_run_cancelled` | annullata, o account dell'organizzatore cancellato prima dell'inizio | chi va | «{name} cancelled {title}.» |

  Non entrano nell'email del giorno (`notice_email.EMAIL_KINDS`).
- **`GroupRunClock`**, ogni 5 minuti mentre l'app gira, cerca le corse di
  gruppo che cominciano entro un'ora, non annullate e non avvisate, e le
  segna con `UPDATE … WHERE reminded_at IS NULL … RETURNING` prima di
  avvisare: due giri insieme, o due processi, la avvisano una volta. Una
  creata meno di un'ora prima avvisa al primo giro; una già cominciata,
  mai. Si ferma prima che si chiuda il database.
- **Segnalare**: `POST /reports` con `kind` `group_run` e l'id della corsa
  di gruppo («Block and report»). L'email lo chiama «group run», con
  titolo, «Where exactly», note e ora; il link nasconde
  (`group_runs.hidden_at`): la vede solo l'organizzatore, e chi andava non
  conta più né riceve il promemoria.
- **`DELETE /me`**: prima della cancellazione chi va alle sue corse di
  gruppo non ancora cominciate riceve `group_run_cancelled`
  (`app.state.before_account_delete`); poi le corse di gruppo e le
  risposte se ne vanno con l'account (`ON DELETE CASCADE`).
- **Un'API precedente** non ha questi endpoint (`404 http_error`): l'app
  non mostra la fila né il bottone.

#### Le uscite di un gruppo (TASK-495 parte C1, ADR-0402 precisazione C)

Un'uscita è una corsa di gruppo con il gruppo accanto (`GRUPPI.md` §6).
Tipi in `shared-types` (`GroupOutingRequest`, `GroupOuting`,
`GroupOutingDetail`, `GroupOutingsPage`, `GroupOutings`,
`GroupOutingVisibility`, `GROUP_OUTING_DESTINATION_MAX`), esempi in
`fixtures/group-outing-request.json`, `group-outing.json`,
`group-outings.json`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /group-runs` con `group_id` | un'uscita con un percorso: il corpo di sempre più `group_id` | `201` `GroupOutingDetail` |
| `POST /group-runs` (`GroupOutingRequest`) | un'uscita senza percorso | `201` `GroupOutingDetail` |
| `GET /groups/{id}/outings` | «Next outings» e «Past outings» della pagina del gruppo | `200` `GroupOutings` |
| `GET /group-runs?outings=true`, `GET /users/{public_id}/group-runs?outings=true` | la fila e il profilo con le uscite | `200` |

- **Le crea un membro**: chi non è nel gruppo, o è lontano dal suo admin
  (blocco, nascosto), riceve `404` «No group with this id.», come per un
  gruppo che non c'è.
- **Per chi**: `visibility` `group` (solo i membri) o, in un gruppo
  Public, `everyone`. `group` senza gruppo: `422` «Only an outing of a
  group is for its members.»; `followers` con un gruppo, o `everyone` in
  un gruppo che non è Public: `422` «An outing of a group is for its
  members, or for everyone in a public group.».
- **Senza percorso** (`GroupOutingRequest`): `group_id`, `activity` (uno
  sport registrato all'aperto, non `gym` né `stretching`: altrimenti `422`
  «An outing without a route is of one of the app's sports, done
  outdoors.»), `meeting_point` `(lat, lon)` scelto sulla mappa,
  `destination` (una riga di al più 80, filtrata come i testi: `422` ««Destination»
  is one line of 80 characters at most.» o `comment_rejected`), e i campi
  di sempre (`title`, `starts_at`, `meeting_note`, `description`). La
  città è quella del gruppo; nella risposta `points` e `preview` sono
  vuoti, `distance_m`, `route_m` e `similarity` `null`, `start` il ritrovo.
- **Nella risposta**, per ogni corsa di gruppo: `group_id`, `group_name`
  e `destination` (`null` senza gruppo, o con un percorso).
- **Chi la vede**: l'organizzatore; gli altri se non è nascosta, nessun
  blocco sta fra loro e l'organizzatore né l'admin del gruppo, e sono nel
  gruppo, o è `everyone` e il gruppo è Public e non nascosto. Un gruppo
  che smette di essere Public riporta le sue uscite `everyone` ai soli
  membri. Chi non la vede: `404` come sempre, anche per «I'm going».
- **La push `group_outing_new`** ai membri, non a chi la crea né a chi ha
  messo «Mute» sul gruppo; `data` `{ kind, group_run_id }`, testo
  «{name} planned a new outing in {group}: {title}» (da approvare
  dall'utente). Non entra nell'email del giorno.
- **Annullare**: l'organizzatore, oppure l'admin o un co-admin del gruppo;
  chi va riceve `group_run_cancelled`, e anche l'organizzatore quando
  l'ha annullata un altro. Cambiare resta dell'organizzatore.
  `destination` in `PUT /group-runs/{id}` serve per un'uscita senza
  percorso e non è ammessa per le altre (`422`); senza gruppo («Invite to
  an outing», sotto) può mancare.
- **Chi esce dal gruppo o è rimosso**: le sue uscite in arrivo lì si
  annullano, con `group_run_cancelled` a chi va. Un gruppo cancellato
  porta via le sue uscite.
- **La fila del Feed** prende anche le uscite in arrivo dei miei gruppi,
  ovunque siano.
- **Un'app di prima** (senza `outings=true`) non legge un'uscita senza
  percorso né una dei soli membri: la fila e il profilo le lasciano fuori.
  `GET /group-runs/{id}` le risponde comunque.

#### Invite to an outing (TASK-592 parte E4, ADR-0456)

«Invite» dalla mappa Live: un iscritto propone a un altro di uscire
insieme, con sport, giorno, ora e ritrovo (scelte dell'utente 5 e 23–26,
`TASK-592.md`). È una corsa di gruppo **senza percorso e senza gruppo**, e
arriva all'altro come messaggio. Il codice in `outing_invites.py`, tipi in
`outingInvite.ts` (`OutingInviteRequest`, `MessageOutingCard`,
`MessageAttachmentWithOuting`, `MESSAGE_OUTING_KIND`,
`READS_MESSAGE_OUTING`), esempi in `fixtures/outing-invite-request.json` e
`message-outing.json`, la migrazione `0134_group_run_invites.sql`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /users/{public_id}/outing-invites` (`OutingInviteRequest`) | propone un'uscita a un iscritto | `201` `GroupOutingDetail`, o `404` / `409` / `422` / `429` |

- **Tutto o niente**: l'uscita, l'invito e il messaggio si scrivono in una
  transazione sola. Se una parte non riesce non resta niente.
- **Solo in una conversazione `open`** per chi invita («Messages», `state`):
  altrimenti `409 http_error`, con i testi degli allegati in una richiesta.
  Una richiesta non porta mai un ritrovo. `404` per nessuno o attraverso un
  blocco, `422` per se stessi.
- **Il corpo**: `activity`, `meeting_point`, `title`, `starts_at`, e
  facoltativi `destination`, `meeting_note`, `description`, con i limiti
  delle uscite. Niente `visibility`: è sempre `followers`.
- **Chi la vede** (`group_runs.seen_sql`, uguale per dettaglio, chi va,
  meteo, fila e profilo): i follower accettati di chi invita e **la persona
  invitata**, anche se non segue o smette di seguire, e anche se la
  conversazione non è più `open`. La fila del Feed gliela mostra ovunque
  sia. Un blocco la nasconde e **cancella l'invito**: sbloccare non lo
  rimette, nemmeno uno scritto mentre il blocco partiva. I passaggi in auto restano dei membri di un gruppo (`403`).
- **«Not going»** (`DELETE /group-runs/{id}/going`) di chi è invitato
  toglie l'uscita **dalla sua fila del Feed** (scelta 27), anche se segue
  chi invita. Continua a vederla: scheda in chat, dettaglio e profilo non
  cambiano, e «I'm going» (`PUT`) la rimette. Il dettaglio dice a lui solo
  `my_invite`: `waiting` finché non risponde, `not_going` dopo il no,
  `null` se va e per chiunque altro (tipo `GroupOutingDetailWithInvite`).
  Chi organizza non è avvisato, e la stessa richiesta di chi non è
  invitato fa quello che faceva. Lo stesso invito rimandato resta
  declinato; un'uscita nuova si vede. Test in
  `test_group_run_invite_declined.py`.
- **Lo stesso invito mandato due volte** (stessa persona, sport, ora,
  ritrovo e testi, non annullato) risponde l'uscita che c'è: nessuna
  seconda uscita, nessun secondo messaggio, nessuna seconda push.
- **Al più** `MAX_UPCOMING` uscite in arrivo come per tutte (`422`), 20
  inviti al giorno per account e 5 alla stessa persona: oltre, `429
  too_many_requests` con `Retry-After`, che può essere di quasi un giorno. Annullare un'uscita non ne
  restituisce uno.
- **Senza meta** `destination` è `""`, mai `null`: le app già installate
  (1.2.2, OTA 48) accettano `null` nelle liste (`isGroupRun`), ma non
  aprirebbero il dettaglio (`isGroupRunDetail` vuole un testo).
- **Il messaggio** ha l'allegato `outing`: `attachment.outing` è la scheda
  (`MessageOutingCard`: `id`, `title`, `activity`, `starts_at`,
  `i_am_going`), chiesta a ogni lettura; `null` quando l'uscita è
  annullata, non c'è più o chi chiede non può vederla: «This outing is no
  longer available.». Lo riceve solo un'app che dice `outing` in
  `X-MuW-Reads`; alle altre il testo è «[Outing]» e `attachment` `null`.
  Non si allega da `POST /conversations/{public_id}/messages`.
- **La push** (`message`): «{name} invites you on an outing» (it «{name} ti
  invita a un'uscita», più de, es, fr). **Mai il titolo, il luogo o l'ora**,
  che si leggerebbero sul telefono bloccato. I follower non ricevono push.
- **Un invito segnalato** (`POST /reports`, `message`): l'email porta id,
  titolo, meta, «Where exactly» e note dell'uscita, e la pagina del link li
  mostra. «Hide» nasconde **messaggio e uscita insieme**, «Undo» rimette
  tutti e due; un'uscita nascosta da una segnalazione sua resta nascosta.
- **Un'API di prima** risponde `404`. Test in `test_group_run_invites.py`.

### Groups (TASK-495, ADR-0402)

I gruppi per uscire insieme: un nome, una foto, una descrizione, da 1 a 3
sport, una città e un modo d'ingresso; un admin, fino a 3 co-admin, i
membri. Le regole sono in `GRUPPI.md`; il codice in `groups.py`. Tutti gli
endpoint vogliono il token: senza, `401 not_signed_in`; senza database,
`503 accounts_unavailable`. Tipi in `shared-types` (`src/groups.ts`:
`GroupRequest`, `Group`, `GroupDetail`, `GroupsFound`, `MyGroups`,
`GroupMember`, `GroupMembersPage`, `GroupRoleRequest`, `GroupJoin`,
`GroupPushKind`, `GroupPushData` e i limiti `GROUP_*`), esempi in
`fixtures/group-request.json`, `group.json`, `groups.json`,
`my-groups.json`, `group-members.json`, `group-push-data.json`. Le uscite
del gruppo arrivano con la parte C.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /groups` | crea un gruppo; chi lo crea è l'admin | `201` `GroupDetail` |
| `GET /groups?lat=…&lon=…&sport=…` | Explore: quelli entro 50 km, i più vicini prima | `200` `GroupsFound` |
| `GET /groups?q=…&sport=…` | Explore: quelli il cui nome contiene `q`, ovunque, per nome | `200` `GroupsFound` |
| `GET /me/groups` | i propri gruppi, per nome, e gli inviti | `200` `MyGroups` |
| `GET /groups/{id}` | la pagina del gruppo | `200` `GroupDetail` |
| `PUT /groups/{id}` | l'admin cambia il gruppo, tutto | `200` `GroupDetail` |
| `DELETE /groups/{id}` | l'admin cancella il gruppo, con chi c'è dentro (parte A3) | `204` |
| `PUT /groups/{id}/photo` | l'admin mette la foto (`{ "image": "…" }`, come `PUT /me/photo`) | `200` `GroupDetail` |
| `DELETE /groups/{id}/photo` | l'admin la toglie | `204` |
| `GET /groups/{id}/photo?v=…` | la foto quadrata piccola in JPEG, a chi vede il gruppo (TASK-543) | `200` `image/jpeg`, `404` |
| `PUT /groups/{id}/membership` | «Join»; il corpo facoltativo `GroupJoinRequest` porta la risposta alla domanda (TASK-656) | `200` `GroupJoin` |
| `GET /groups/{id}/join-question` | la domanda per chi chiede di entrare (TASK-656) | `200` `GroupJoinQuestion` |
| `PUT /groups/{id}/join-question` | l'admin la scrive o la toglie (`{ "question": null }`) | `200` `GroupJoinQuestion` |
| `DELETE /groups/{id}/membership` | esce; ritira la richiesta; rifiuta l'invito | `204` |
| `PUT /groups/{id}/mute`, `DELETE …/mute` | «Mute» del membro, e il contrario | `204` |
| `GET /groups/{id}/members?limit=20&cursor=…` | i membri, solo per i membri | `200` `GroupMembersPage` |
| `GET /groups/{id}/activity?limit=20&cursor=…` | «Recent activity», solo per i membri | `200` `FeedPage` |
| `DELETE /groups/{id}/members/{public_id}` | admin o co-admin tolgono un membro | `204` |
| `PUT /groups/{id}/members/{public_id}/role` | l'admin dà o toglie il co-admin, o passa il suo ruolo | `204` |
| `GET /groups/{id}/requests?limit=20&cursor=…` | chi ha chiesto di entrare, il primo per primo, con la risposta | `200` `GroupAskersPage` |
| `PUT /groups/{id}/requests/{public_id}` | accetta la richiesta | `204` |
| `DELETE /groups/{id}/requests/{public_id}` | la rifiuta, senza avvisare | `204` |
| `PUT /groups/{id}/invites/{public_id}` | invita | `204` |
| `DELETE /groups/{id}/invites/{public_id}` | ritira l'invito | `204` |

- **Il corpo di `POST` e `PUT`** è `GroupRequest`: `name` 1–40 caratteri su
  una riga («A group's name is 1 to 40 characters, on one line.»),
  `description` al più 500 con gli a capo, `sports` da 1 a 3 nomi diversi
  di `runs.activity` («A group has 1 to 3 different sports.»), `city` 1–80
  su una riga, `area` un punto della città `[lat, lon]`, tenuto
  **arrotondato a due decimali** (circa un chilometro: mai un indirizzo),
  `access` `public`, `request` o `invite`. Un gruppo con `alpinism` non è
  mai `public` («A group with alpinism asks to join, or is by invite
  only.»). Spazi in testa e in coda tolti, una descrizione vuota è `null`.
  Nome, descrizione e città passano dal **filtro dei commenti negativi**
  (`422 comment_rejected`). **Al più 5 gruppi di cui si è admin** («You can
  be the admin of 5 groups at most.»).
- **Chi vede un gruppo**: nessuno tenuto lontano dal suo admin
  (`apart_sql`, un blocco nei due sensi, un admin nascosto), per cui
  risponde `404 http_error` «No group with this id.» come un id che non
  c'è; gli altri se ne sono membri, o se non è nascosto e non è `invite`, o
  se sono stati invitati. **Nascosto** dal link di una segnalazione: lo
  vedono solo i membri, non compare in Explore e non entra nessuno.
- **`members`** conta chi è nel gruppo meno chi è lontano da chi chiede;
  **`me`** dice dove sta chi chiede: `admin`, `coadmin`, `member`,
  `requested`, `invited`, `none`. **L'elenco dei membri** lo leggono solo i
  membri (`403 http_error` «Only the group's members can do this.»): prima
  l'admin, poi i co-admin, poi i membri, ognuno da quando è entrato, mai
  chi è lontano da chi chiede.
- **«Recent activity»** (`GET …/activity`, parte A2), solo per i membri
  (`403` per gli altri): i post dei membri pubblicati negli ultimi **14
  giorni**, di una corsa di uno degli sport del gruppo (niente post di sole
  foto, del sonno o di una scheda), il più recente prima; solo quelli che
  chi chiede vede già nel Feed (`drawings.shown_sql`: mai attraverso un
  blocco, mai nascosti, «Followers» solo a chi segue) e che l'app sa
  leggere (`X-MuW-Reads`). Le schede del Feed (`FeedPage`), a pagine con
  `cursor`. Chi esce dal gruppo porta via i suoi post.
- **«Join»** (`PUT …/membership`): in un gruppo `public`, o con un invito,
  si entra subito (`me: member`); in un gruppo `request` si lascia una
  richiesta (`me: requested`) e admin e co-admin ricevono
  `group_join_request`, una volta. Due volte è una. **Al più 300 membri**
  («A group has 300 members at most.»).
- **La domanda per entrare** (TASK-656, ADR-0490, `group_join_question.py`):
  l'admin la scrive con `PUT …/join-question` (`403` per gli altri), 1–120
  caratteri su una riga («A join question is 1 to 120 characters, on one
  line.»), dal filtro dei commenti negativi e da un controllo fisso senza
  AI: niente numeri di telefono, email, link né parole che chiedono
  contatti o dati personali nelle cinque lingue (`422` «Questions can't ask
  for contact or personal details.»); `null` o vuota la toglie, e le
  risposte già date restano. `GET …/join-question` la dà a chi può
  chiedere di entrare (gruppo `request`, non membro) e ad admin e co-admin;
  agli altri `null`. **La risposta** viaggia con «Join» in
  `{ "answer": "…" }`: 1–200 caratteri su una riga, dal filtro; con una
  domanda sul gruppo un corpo senza risposta è `422` «This group asks a
  question: answer it to ask to join.». **Senza corpo** (le app di prima)
  la richiesta parte senza risposta, anche con la domanda; senza domanda
  la risposta non si tiene. Sta sulla riga di `group_requests` e se ne va
  con lei: accettata, rifiutata, ritirata, invito, gruppo reso `public`,
  gruppo o account cancellato. In `GET …/requests` ogni persona porta
  `answer` (o `null`), solo per admin e co-admin; mai nella push
  `group_join_request`, che resta com'è.
  Nessuna richiesta resta senza chi la decide: un gruppo che passa a
  `invite`, o a `public` quando è pieno, cancella quelle rimaste; il ritiro
  (`DELETE …/membership`) cancella la propria richiesta anche da un gruppo
  che non si vede più (un blocco, un gruppo nascosto), con `204`. La mail
  di una segnalazione di gruppo riporta la domanda («Join question: …»).
- **Uscire** (`DELETE …/membership`): un membro o un co-admin esce; una
  richiesta si ritira; un invito si rifiuta. L'admin esce solo da ultimo
  membro, e il gruppo se ne va; altrimenti `422` «Pass the admin role to
  another member before you leave.».
- **Richieste e inviti** sono di admin e co-admin (`403` «Only the group's
  admin and co-admins can do this.»). Accettata una richiesta, chi l'ha
  fatta riceve `group_join_accepted`; invitato, `group_invite`. Invitare
  chi ha già chiesto lo fa entrare, come accettato; chi è lontano da chi
  invita o dall'admin risponde `404 http_error` «No profile with this id.».
  Rifiutare o ritirare non avvisa nessuno.
- **Ruoli**: solo l'admin cambia il gruppo, la foto e i ruoli (`403` «Only
  the group's admin can do this.»). `coadmin` fino a 3 («A group has 3
  co-admins at most.»); `member` toglie il co-admin; `admin` passa il ruolo
  (l'admin di prima diventa membro), a chi non è già admin di 5 gruppi
  («They are the admin of 5 groups already.»). Un co-admin toglie i
  membri, non i co-admin né l'admin. Chi è tolto può chiedere di nuovo.
- **Explore** (`GET /groups`): mai un gruppo `invite` o nascosto; `sport`
  filtra; con `q` (almeno 2 caratteri) cerca nel nome ovunque, per nome,
  senza `q` vuole il punto (`lat` e `lon` insieme), altrimenti `422` «Give
  a place, or part of a name.». Al più 20.
- **Le push** portano `{ kind, group_id }` (`GroupPushData`) e aprono la
  pagina del gruppo; finiscono anche nella campanella, non nell'email del
  giorno. Valgono «Push notifications» e i blocchi.
- **Segnalare**: `POST /reports` con `kind` `group` e l'id del gruppo; è
  segnalato il suo admin. L'email lo chiama «group», con nome,
  descrizione, città, ingresso e se ha la foto; il link nasconde
  (`groups.hidden_at`).
- **«Delete group»** (`DELETE /groups/{id}`, parte A3, scelta dell'utente
  del 2026-11-24): solo l'admin (`403` «Only the group's admin can do
  this.»); i membri ricevono `group_deleted` («{name} deleted the group
  {title}.»), i cui dati sono solo `{ kind }`: il gruppo non c'è più e la
  push non apre niente. Poi il gruppo se ne va con membri, richieste, inviti
  e foto (`ON DELETE CASCADE`). Un'API di prima risponde `405`: l'app lo
  dice e il gruppo resta.
- **`DELETE /me`**: prima della cancellazione il ruolo di admin passa al
  co-admin più vecchio nel ruolo, poi al membro più vecchio nel gruppo; un
  gruppo senza nessun altro si cancella (`app.state.before_account_delete`).
  Poi appartenenze, richieste e inviti se ne vanno con l'account.
- **Un'API precedente** non ha questi endpoint (`404 http_error`): l'app
  non mostra i gruppi.


#### Le foto della chat del gruppo (TASK-543 parte A, ADR-0429)

`GET /groups/{id}/messages` (pagina e `?after=`), `POST
/groups/{id}/messages` e `GET /me/group-chats` portano due campi nuovi,
sempre: `sender.photo_url` (l'indirizzo della foto piccola di chi scrive,
`/users/{public_id}/photo?v=…`, come nel Feed) e `group.photo_url`
(`/groups/{id}/photo?v=…`); `null` senza foto. Una foto nuova ha un
indirizzo nuovo; le due rotte rispondono con `Cache-Control: private,
max-age=86400`, solo a chi vede la persona o il gruppo, `404` altrimenti.

Con **`photo_urls`** in `X-MuW-Reads` `sender.photo` e `group.photo` sono
`null` e il server non legge i JPEG. Senza (le app di prima) restano in
base64 come prima. Il controllo «sono membro?» della chat non legge mai la
foto del gruppo.

#### La chiave del telefono (TASK-569 parte D, ADR-0445)

`POST /groups/{id}/messages` e `POST /yoga-classes` prendono un campo
facoltativo **`client_key`**: 8–64 caratteri `[A-Za-z0-9_-]`
(`CLIENT_KEY_PATTERN` in `shared-types`); un'altra forma è `422`. L'app lo
crea quando si preme «Send» (o quando si apre il modulo di una lezione
nuova) e lo rimanda uguale quando ritenta dopo un tempo scaduto.

- **Chat del gruppo**: una chiave già mandata dalla stessa persona allo
  stesso gruppo restituisce il messaggio fatto allora, uguale, `201`,
  **senza un secondo push** e senza ricollegare la foto (prima il
  secondo invio con la stessa foto dava `404` «sent already»). Il
  controllo «sei membro?» viene prima. La stessa chiave in un altro
  gruppo è un messaggio nuovo.
- **Lezioni di yoga**: una chiave già mandata dallo stesso insegnante
  restituisce la lezione fatta allora, com'è adesso, `201`; anche quando
  l'inizio è ormai più vicino dei 30 minuti richiesti per una lezione
  nuova. Due richieste insieme fanno una lezione sola (la riga
  dell'insegnante è bloccata).
- **Senza chiave** tutto come prima: ogni invio è un messaggio o una
  lezione nuova. Le app di prima non la mandano.
- **Un'API precedente** rifiuta il campo (`422`, i corpi sono
  `extra="forbid"`): l'app lo manda solo dopo il passo sul server con la
  migrazione `0107` (parte E del task).

#### I push dei gruppi (TASK-543 parte B, ADR-0429)

I push di un messaggio della chat, di un'uscita nuova o annullata e di un
gruppo cancellato partono dopo la risposta, in un solo compito per
richiesta: «Send» e «Publish» non aspettano i destinatari. Le righe della
campanella arrivano con loro. Le righe più vecchie di 90 giorni si tolgono
al più ogni 10 minuti; nessuna lettura le mostra intanto.

#### Group shapes — le forme di gruppo (TASK-602 parte A, ADR-0468)

Un gruppo disegna insieme una forma grande: il percorso è uno solo, già
fatto dal motore (Disegna o un Preferito), tagliato in pezzi uguali; ogni
membro ne prende uno e lo corre o pedala. È una cosa fatta insieme, non una
gara: niente classifiche, e una forma che finisce i giorni resta com'è
arrivata, mai «fallita». Nessuna AI e nessun calcolo di percorso: il server
taglia e confronta, non disegna. Codice in `group_shapes.py` (rotte, push,
orologio) e `group_shape_rules.py` (taglio e controllo, puri); tipi e taglio
uguale nell'app in `shared-types` `groupShapes.ts`; esempi in
`fixtures/group-shape*.json`. Non c'è un interruttore sul server: le rotte
rispondono dal passo che le porta, e l'app le usa solo con la parte B.

**Le rotte** (sessione obbligatoria, `401` senza; chi non è membro del
gruppo riceve `404`, come se la forma non ci fosse):

- **`POST /groups/{group_id}/shapes`** → `201` con la forma. Il corpo è
  quello di un Preferito (`FavoriteRequestBody`: `activity`, `city`,
  `shape`/`word`/`style`, `distance_m`, `route_m`, `similarity`, `points`,
  `on_foot`, `rotation_deg`) più `title` (1–60 caratteri su una riga,
  passato dal filtro dei commenti), `pieces` (2–20) e `days` (1–30, 7 se
  manca). Errori: `422` con un percorso che ha tratti a penna alzata
  (`on_foot` non vuoto: non si può ancora tagliare), con più pezzi che
  membri del gruppo o con un titolo sbagliato; `409` se il gruppo ha già
  una forma in corso (una per volta, controllato con la riga del gruppo
  bloccata). Qualsiasi membro la può iniziare.
- **`GET /groups/{group_id}/shapes`** → `{shapes}`: le ultime 20 forme del
  gruppo, la più recente prima, come schede (`id`, `title`, `activity`,
  `shape`, `word`, `distance_m`, `pieces`, `pieces_done`, `starts_at`,
  `ends_at`, `status`).
- **`GET /group-shapes/{shape_id}`** → la forma intera: i campi del
  percorso, `points`, `starts_at`, `ends_at`, `status`, `done_at`,
  `pieces_done`, `started_by` (persona o `null`), `can_cancel` e `pieces`.
  Ogni pezzo ha `n` (1…N), `points` (il suo tratto della linea),
  `length_m`, `state` (`free`/`held`/`done`), `person` (chi lo tiene o
  l'ha fatto, con nome e foto; `null` se libero, se l'account non c'è più
  o è nascosto per un blocco) e `mine`.
- **`DELETE /group-shapes/{shape_id}`** → `204`: annulla. Solo chi l'ha
  iniziata, l'admin o i co-admin (`403` per gli altri); `409` se non è più
  in corso.
- **`PUT /group-shapes/{shape_id}/pieces/{n}`** → prende il pezzo `n`,
  risponde con la forma. Un pezzo per persona alla volta (`409` se ne tiene
  già uno: prima lo lascia); `409` se il pezzo è già preso o fatto, o se la
  forma non è più in corso. Dalla fine dei giorni non si prende più niente.
- **`DELETE /group-shapes/{shape_id}/pieces/{n}`** → lascia il pezzo,
  risponde con la forma; `409` se non è suo o è già fatto.
- **`POST /group-shapes/{shape_id}/pieces/{n}/run`** con `{key}` (la
  chiave dell'attività già salvata, `^[a-z0-9]{8,40}$`) → `{done,
  covered, shape}`. Il server confronta la traccia salvata con il tratto
  del pezzo (`route_engine.track_score.score_track`, la stessa misura di
  «quanto hai seguito il percorso»): il pezzo è fatto con `covered ≥ 0,8`.
  Altrimenti non si scrive niente e l'app mostra quanto mancava. Errori:
  `404` se l'attività non è dell'account; `422` se non è registrata con MuW
  (`source` diverso da `muw`), se è di un altro sport (a piedi: corsa,
  camminata, escursione; in bici: bici, gravel, mountain bike) o se è
  partita fuori dai giorni della forma; `409` se la stessa attività ha già
  fatto un altro pezzo, se il pezzo non è di chi chiama o se la forma è
  finita. Il salvataggio delle attività (`PUT /me/activities/{key}`) non sa
  niente delle forme: il legame lo fa l'app, dopo.

**Lo stato** (`status`): `going` fino a 3 ore dopo `ends_at` (il tempo per
salvare e collegare una corsa finita all'ultimo momento), poi `over`;
`done` quando l'ultimo pezzo è fatto; `cancelled` se annullata.

**I pezzi** non si salvano: sono il taglio della linea in N tratti di
uguale lunghezza, misurata in metri sul piano tangente al primo punto. Il
taglio è uguale sul server e nel telefono (`groupShapePiecesOf`), provato
con `group-shape-pieces.json`. Un membro che esce dal gruppo non tiene più
niente: il suo pezzo torna libero (letto così, nessuna riga cambia); un
pezzo già fatto resta fatto.

**Cosa non esce mai**: la traccia di chi corre, i tempi, il passo, il
punto di partenza. Gli altri membri vedono solo il tratto pianificato del
pezzo e chi lo tiene o l'ha fatto.

**I push** (`push.py`, dopo la risposta), con il nome del gruppo come
titolo e il titolo della forma nel testo, nelle 5 lingue:

- `group_shape_new`: ai membri, tranne chi l'ha iniziata e chi ha
  silenziato il gruppo;
- `group_shape_piece_done`: agli altri che tengono o hanno fatto un pezzo;
- `group_shape_done`: a ogni membro che non ha silenziato il gruppo e a
  chiunque abbia partecipato;
- `group_shape_ending`: agli stessi, un giorno prima della fine, una volta
  sola (`ending_told_at`), da `ShapeClock`, un orologio del processo
  dell'API che guarda ogni 15 minuti. Con un solo pezzo mancante il testo è
  al singolare (`group_shape_ending_one`).

I `data` del push sono `{kind, group_shape_id, group_id}`; la campanella
tiene `group_shape_id`.

### Yoga classes (TASK-548 parte A, ADR-0432)

Le lezioni di yoga dal vivo tenute da insegnanti approvati, per ora solo
**lezioni di prova gratuite**: niente prezzo, niente pagamento, niente
push, nessuna registrazione, nessuna lezione che si ripete. Il codice è in
`yoga_classes.py`, il comando a mano in `yoga_teachers.py`, le tabelle
nella migrazione `0098` (`DATABASE.md`). Tutti gli endpoint vogliono il
token: senza, `401 not_signed_in`; senza database, `503
accounts_unavailable`. Tipi in `shared-types` dalla parte B
(`src/yogaClasses.ts`: `YogaClass`, `YogaClasses`, `MyYogaClasses`,
`YogaTeacherMe`, `YogaClassBookings`, `YogaClassRequest`,
`YogaClassChange`, e i limiti `YOGA_CLASS_*`), con le fixture
`yoga-class.json`, `yoga-classes.json`, `my-yoga-classes.json`,
`yoga-teacher-me.json`, ricontrollate da `test_yoga_classes.py`. L'app
(`apps/mobile/src/yoga/classes/`) li chiama solo con `YOGA_CLASSES_ON`
acceso, spento fino alla parte D: `GET /yoga-classes` per «Classes»,
`GET /yoga-classes/{id}` all'apertura della lezione e dopo ogni «Book» o
«Cancel booking» (i `204` non hanno corpo), `GET /me/yoga-classes` per
«Your class» in «Today». Apre solo un `link` che comincia con
`https://`; una lezione con un altro link è una risposta che non legge.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /yoga-classes` | le lezioni non finite e non annullate, la più vicina prima, al più 100 | `200` `{ classes }` |
| `GET /yoga-classes/{id}` | una lezione | `200` lezione |
| `POST /yoga-classes` | un insegnante crea una lezione | `201` lezione |
| `PUT /yoga-classes/{id}` | l'insegnante la cambia, tutta, prima dell'inizio | `200` lezione |
| `DELETE /yoga-classes/{id}` | l'insegnante la annulla, prima dell'inizio; due volte è una | `204` |
| `PUT /yoga-classes/{id}/booking` | «Book»: prenota un posto; due volte è una | `204` |
| `DELETE /yoga-classes/{id}/booking` | «Cancel booking»: libera il posto | `204` |
| `GET /yoga-classes/{id}/bookings` | l'insegnante legge chi ha prenotato | `200` `{ people, total }` |
| `GET /me/yoga-classes` | le prenotate non finite (anche annullate) e quelle che tengo | `200` `{ booked, teaching }` |
| `GET /me/yoga-teacher` | se chi chiede può pubblicare | `200` `{ teacher, about }` |

- **Spento senza interruttore**: può pubblicare solo un account con una
  riga in `yoga_teachers`, scritta solo a mano col comando (sotto). Finché
  la tabella è vuota nessuno pubblica, l'elenco è vuoto, e l'app non
  chiama questi endpoint prima della parte D. Nessuna variabile
  d'ambiente.
- **Solo l'insegnante, solo le sue**: chi non è in `yoga_teachers` riceve
  `403 http_error` «Only a yoga teacher approved by MuW publishes
  classes.» su `POST`, `PUT` e `DELETE`; un insegnante su una lezione di
  un altro riceve `404 http_error` «No yoga class with this id.», come per
  un id che non c'è. Un insegnante spento non cambia né annulla più
  nemmeno le sue.
- **Il corpo di `POST`**: `title` 1–80 caratteri su una riga, `about` al
  più 300 con gli a capo (vuoto è `null`), `starts_at` con il suo fuso, da
  30 minuti a 60 giorni da adesso, `minutes` 15–180, `level` `gentle`,
  `moderate` o `intense`, `language` una delle cinque lingue dell'app
  (`en`, `de`, `it`, `es`, `fr`), `seats` 1–50 (1 per una lezione a uno),
  `link` il link della videochiamata dell'insegnante. Un campo in più
  (`price`, …) è `422`. Titolo e descrizione passano dal filtro dei
  commenti negativi (`422 comment_rejected`). **Al più 20 lezioni non
  finite e non annullate per insegnante.**
- **Il link**: solo `https://` in minuscolo, con un host, senza spazi né
  caratteri di controllo, al più 500 caratteri; altrimenti `422` «The link
  to the video call starts with https:// and is 500 characters at most,
  without spaces.». Anche il database rifiuta un link che non comincia
  con `https://`.
- **Quando esce il link**: il campo `link` della lezione è pieno solo per
  chi ha prenotato e per l'insegnante, e solo da 15 minuti prima
  dell'inizio (`link_opens_at`) alla fine (`starts_at` + `minutes`), e mai
  per una lezione annullata. In ogni altro caso è `null`, in ogni risposta
  (elenco, lezione, `/me/yoga-classes`), anche quella di chi l'ha appena
  scritto. Chi disdice il posto lo perde subito.
- **Il `PUT`** riscrive tutta la lezione prima dell'inizio (dopo, `422`
  «The class has started: it cannot change any more.»); il `link` lasciato
  fuori resta quello salvato, `about` lasciato fuori si toglie; i posti mai
  meno di chi ha già prenotato (`422` «The seats cannot be fewer than who
  booked already.»); un orario nuovo da 30 minuti a 60 giorni da adesso,
  lo stesso orario non si ricontrolla. Una lezione annullata non cambia
  più (`422` «The class was cancelled.»).
- **I posti**: prenotare una lezione piena dà `409 http_error` «The class
  is full.», anche con due richieste insieme per l'ultimo posto (la riga
  della lezione è bloccata mentre si contano le prenotazioni). Chi ha già
  il posto lo tiene (`204`). Non si prenota una lezione annullata (`422`)
  né una cominciata (`422` «The class has started: it cannot be booked any
  more.»); l'insegnante non prenota la sua (`422` «The teacher holds the
  class and books no seat.»). Nelle lezioni di prova la disdetta libera
  solo il posto: nessun credito.
- **La lezione** (risposta): `id`, `title`, `about`, `starts_at` (in UTC,
  il fuso lo mette l'app), `minutes`, `level`, `language`, `seats`,
  `booked`, `seats_left`, `status` (`upcoming` fino all'inizio, `live` fino
  alla fine, poi `over`; `cancelled` sempre, se annullata), `teacher`
  (`public_id`, `username`, `photo`, `about`: le due righe
  dell'insegnante), `i_booked`, `mine` (chi chiede è l'insegnante),
  `link_opens_at` (in UTC), `link`.
- **Chi vede una lezione**: l'insegnante sempre; gli altri se nessun
  blocco sta fra loro e l'insegnante, nei due sensi, e l'insegnante non è
  nascosto (`follows.apart_sql`); altrimenti `404` come per un id che non
  c'è, anche per prenotare.
- **Chi ha prenotato** (`…/bookings`, solo l'insegnante): **solo nome e
  foto del profilo** (`public_id`, `username`, `photo`), nell'ordine in cui
  hanno prenotato, mai e-mail o telefono; chi è lontano dall'insegnante
  per un blocco è lasciato fuori.
- **«Adults only»** è una riga dell'app: un account non ha la data di
  nascita, quindi il server non controlla niente.
- **`DELETE /me`**: la riga di insegnante, le sue lezioni e le loro
  prenotazioni, e le prenotazioni dell'account, se ne vanno con lui
  (`ON DELETE CASCADE`). Nessun avviso.
- **Il comando a mano** (sul server, nel passo del Coordinatore, col sì
  dell'utente per ogni insegnante):
  `python -m shaperoute_api.yoga_teachers list` (solo lettura: nome, giorno
  della verifica, lezioni da tenere; mai l'e-mail);
  `… on USERNAME [--about TESTO] [--verified-on AAAA-MM-GG]` accende
  l'account (il giorno di default è oggi, mai dopo oggi; ripetuto lascia il
  giorno com'era e cambia solo quello che gli si dà; `--about ""` toglie le
  due righe); `… off USERNAME` lo spegne e annulla le sue lezioni non
  ancora cominciate (quelle tenute restano). Ogni comando si può lanciare
  due volte. Esce con `1` per un account che non c'è o un dato sbagliato,
  senza scrivere niente; con `2` senza `SHAPEROUTE_DATABASE_URL`.
  Documento, attestato e assicurazione dell'insegnante non si salvano mai:
  resta solo il giorno della verifica.
- **Un'API precedente** non ha questi endpoint (`404 http_error`).

### Feedback (TASK-308, ADR-0268)

«Send feedback» in «Settings»: un iscritto scrive a chi gestisce MuW
(idee, problemi, qualunque cosa). `POST` vuole il token: senza, `401
not_signed_in`; senza database, `503 accounts_unavailable` (anche `GET`). Tipi in
`shared-types` (`FeedbackRequest`, `MAX_FEEDBACK_LENGTH`), esempio in
`fixtures/feedback-request.json`; il codice in `feedback.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /feedback` | la sonda dell'app: questo server prende il feedback | `204` |
| `POST /feedback` | tiene il messaggio e lo manda per email a chi gestisce MuW | `204` |

- **Il corpo**: `{"text", "app_version", "platform"}`. `text` da 1 a
  2000 caratteri tolti gli spazi ai due capi (gli a capo restano; niente
  caratteri di controllo): vuoto, troppo lungo o con un carattere di
  controllo è `422 invalid_request`. `app_version` (facoltativo, al più
  40 caratteri fra lettere, cifre, `.`, `(`, `)`, `+`, `-` e spazi) è
  come l'app scrive versione e build, «1.0.0 (7)»; `platform`
  (facoltativo) è `ios` o `android`. Un campo in più: `422`.
- **Al più 5 in 24 ore per account**, contati nel database: il sesto è
  `429 too_many_requests` con `Retry-After`, i secondi finché il più
  vecchio dei cinque compie un giorno. Gli altri account non contano.
  **E al più 20 in 24 ore da un indirizzo di rete** (un club sullo
  stesso Wi-Fi), contati in memoria: si azzerano a un riavvio.
- **`GET /feedback`**, senza token, risponde `204`: l'app mostra «Send
  feedback» solo dopo questa risposta, così un'app più nuova del suo
  server non fa mai scrivere un messaggio che nessuno prende (un'API
  precedente risponde `404`).
- **Nessun endpoint li legge**: restano nella tabella `feedback`, e ogni
  messaggio parte, fuori dalla richiesta e con Resend, per email in
  inglese a `SHAPEROUTE_FEEDBACK_TO`, o a `SHAPEROUTE_REPORTS_TO` senza
  quella (`DEPLOY.md`, «Email del feedback»). Oggetto «MuW feedback from
  {username}»; il testo, poi nome utente ed email, versione dell'app e
  sistema, l'ora (UTC), gli id. **Reply-To è l'email dell'iscritto**:
  rispondere all'email risponde a lui. Senza `RESEND_API_KEY` o senza
  indirizzo il messaggio si tiene e non parte niente; un errore di Resend
  non cambia mai la risposta. La chiave, l'indirizzo e il testo non sono
  mai nei log.
- **`DELETE /me`** cancella i messaggi dell'account (`ON DELETE CASCADE`).
- **Un'API precedente** non ha l'endpoint (`404 http_error`): l'app non
  mostra la sezione «FEEDBACK». Se il server torna indietro dopo che la
  sezione si è vista, «Send» dice «This is not available any more.».

### Send to Strava (TASK-187, ADR-0156)

Una corsa salvata va sul profilo Strava di chi ha collegato il suo atleta,
come attività, con la traccia e i tempi veri. Gli endpoint `/me/…` vogliono
il token dell'account: senza, `401 not_signed_in`; senza database, `503
accounts_unavailable`. Esempi in `shared-types` (`fixtures/strava-status.json`,
`strava-connect.json`, `strava-activity.json`); il codice in `strava.py`
(gli atleti e le corse) e `strava_client.py` (le chiamate a Strava, l'unico
posto con i suoi indirizzi).

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /me/strava` | Strava c'è su questo server? L'account è collegato? | `200` `{ "available", "connected", "athlete" }` |
| `POST /me/strava/connect` | cominciare il collegamento | `200` `{ "url": … }`: la pagina di Strava da aprire nel browser |
| `GET /strava/callback` | dove Strava rimanda il browser; senza chiave e senza token | una pagina HTML |
| `DELETE /me/strava` | scollegare | `204`, anche se non era collegato |
| `GET /me/activities/{key}/strava` | cosa ha Strava di una corsa | `200` `{ "status", "url" }`, o `404 http_error` |
| `POST /me/activities/{key}/strava` | mandare la corsa; corpo facoltativo `{ "name": …, "description": …, "post": … }`; con `post`, su una corsa già mandata, cambiare il testo su Strava | `200` è un'attività; `202` Strava la sta ancora leggendo |

- **Spento o acceso**: senza `STRAVA_CLIENT_ID` e `STRAVA_CLIENT_SECRET`
  nell'ambiente dell'API, `GET /me/strava` risponde `available: false`
  (l'app non mostra niente di Strava) e gli altri `503 http_error`;
  `DELETE /me/strava` funziona lo stesso. `athlete` è il nome dell'atleta
  su Strava («Ada Lovelace»), per «Connected as …», o `null`.
- **Il collegamento** passa dal browser e dal server: l'app non vede mai
  il secret né un token di Strava. `POST /me/strava/connect` crea uno
  `state` casuale e risponde con l'indirizzo di Strava
  (`/oauth/mobile/authorize`: sul telefono apre l'app Strava, se c'è) con
  `scope=activity:write`, il solo permesso chiesto: aggiungere attività,
  niente in lettura. Strava rimanda il browser a
  `https://<dominio dell'API>/strava/callback` (`SHAPEROUTE_DOMAIN`; se è
  vuota, l'indirizzo a cui è arrivata la richiesta dell'app).
- **Lo `state`** dice alla callback di quale account è il collegamento:
  vale una volta, per 10 minuti, e un account ne ha uno solo (chiedere di
  nuovo il collegamento spegne quello di prima). Il database ne tiene solo
  lo SHA-256. Uno `state` sconosciuto, usato o scaduto non collega niente:
  pagina «This link has expired.», `400`.
- **La callback risponde sempre una pagina**, perché la legge una persona:
  «Strava is connected. Go back to Sgrava.» (`200`); «Strava is not
  connected.» (`200`) se l'atleta ha detto di no o ha tolto la spunta al
  permesso di caricare (allora non si chiede nemmeno il token); «Strava
  did not answer.» (`502`); «Strava is not set up here.» (`503`); «Sgrava's
  Strava app takes only its owner for now.» (`403`) quando un atleta
  diverso da chi ha creato l'app Strava prova a collegarsi prima che
  Strava l'abbia rivista. La pagina
  non si tiene in cache e non passa il suo indirizzo ad altri.
- **Un atleta è di un account solo**, l'ultimo che l'ha collegato: Strava
  ha un'autorizzazione sola per atleta, quindi una sola serie di token.
  Collegare un altro atleta allo stesso account revoca quello di prima.
- **I token** stanno nel database, mai in una risposta né nei log. Quello
  d'accesso dura sei ore: l'API lo rinnova da sola quando mancano meno di
  cinque minuti alla scadenza, e tiene il refresh token nuovo che Strava
  può dare a ogni rinnovo. Se Strava rifiuta il refresh token (l'atleta ha
  tolto Sgrava dalle impostazioni di Strava) l'atleta si dimentica e
  l'invio risponde `409 http_error`, «Strava is not connected: connect it
  first.»: l'app torna a «Connect with Strava».
- **L'invio** (`POST /me/activities/{key}/strava`): l'API scrive il GPX
  della corsa salvata, con l'orario di ogni punto (`GPX.md`, «La corsa
  fatta»), e lo dà a `POST /uploads` di Strava con `sport_type` dalla sua
  attività (TASK-208: `Run` a piedi, `Ride` in bici, `StandUpPaddling`
  in canoa, scelta dell'utente),
  `external_id` = la chiave della corsa, il nome e la descrizione. Poi
  guarda l'upload ogni secondo, al più 5 volte: `200` con `status: "sent"`
  e `url` (la pagina dell'attività) appena Strava l'ha letto; se ci mette
  di più, `202` con `status: "processing"`, e la stessa chiamata rifatta
  riprende a guardare senza caricare un'altra volta.
- **Il nome** dell'attività è quello scritto nell'app prima di «Save»
  (scelta dell'utente, 2026-10-02): il corpo facoltativo `{ "name": "Sunday
  heart" }` (`fixtures/strava-send.json`), messo su una riga e tagliato a
  100 caratteri, non rifiutato. Vuoto, `null` o senza corpo (come prima
  della parte app), il nome di Sgrava: cosa è stato disegnato e dove,
  «Heart in Trento», «CIAO in Trento», il tema di un percorso a tema; senza
  il luogo solo cosa. Una corsa senza percorso e senza nome scritto non
  manda un nome e Strava le dà il suo («Morning Run»). Il nome conta solo
  per il primo invio: una corsa già mandata, o che Strava sta leggendo,
  resta com'è. Lo stesso nome va nel `<name>` del GPX.
- **La descrizione** è «Drawn with MuW · https://getmuw.app» per una corsa
  che ha seguito un percorso, «Recorded with MuW · https://getmuw.app» per
  una corsa libera (scelta dell'utente: su ogni corsa). L'indirizzo c'è da
  TASK-547, scritto intero perché Strava ne faccia un link: Strava non
  prende immagini né loghi da un'altra app, e quella riga è l'unica strada
  da un'attività a MuW. Da TASK-208 sopra quella riga, dopo una riga
  vuota, va «How did it go?»: il `description` del corpo, scritto prima di
  «Save» (`fixtures/strava-send-description.json`), con gli a capo,
  tagliato a 500 caratteri e non rifiutato; vuoto o assente, la
  descrizione del disegno, se la corsa ne ha uno. Come il nome, conta solo
  per il primo invio. Le foto non vanno a Strava.
- **Il testo del post** (TASK-231, ADR-0194): `post` nel corpo
  (`fixtures/strava-send-post.json`), le emoji e i risultati scelti sul
  post, tagliato a 500 caratteri come la descrizione. Va **in cima**,
  sopra le parole di chi corre e la riga di MuW, separato da una riga
  vuota: «🔥❤️ 5.20 km · Score 87», «Legs heavy.», «Drawn with MuW ·
  https://getmuw.app».
  Su una corsa **già mandata** l'API rifà quel testo e lo mette
  sull'attività con `PUT /api/v3/activities/{id}` di Strava (il permesso
  `activity:write` basta); il nome non cambia, e risponde `200` com'era.
  Se Strava non lo lascia fare (l'attività è stata cancellata là, o la
  vede solo l'atleta, che vorrebbe anche `activity:read_all`): `422
  invalid_request`, «Strava did not let Sgrava change this activity:
  change its text on Strava.», e la corsa resta mandata. Senza `post`,
  una corsa già mandata risponde com'era, senza chiedere a Strava.
- **Una corsa mandata due volte è un'attività sola**: la corsa tiene cosa
  ne è stato (`status`: `not_sent`, `processing`, `sent`), e una già
  mandata risponde `200` com'era, senza chiedere a Strava. Due invii
  insieme aspettano uno l'altro. Se il server l'ha dimenticato e Strava
  no, Strava rifiuta il doppione dicendo quale attività è: l'API risponde
  `sent` con quella. `url` è `null` solo se Strava ha la corsa e non dice
  dove.
- **Gli errori di Strava**: non risponde, `502 http_error` (riprovare); ha
  raggiunto il suo limite di richieste, `429 too_many_requests` con
  `Retry-After` (i secondi al prossimo quarto d'ora, o a mezzanotte UTC
  se è finito il limite del giorno); non riesce a leggere la corsa, `422
  invalid_request`, «Strava could not read this run.», e la corsa torna
  `not_sent`. Se Strava rifiuta il Client Secret del server, `502`, e
  nessuno viene scollegato.
- **Una corsa da un file non si manda** (TASK-312, parte A, ADR-0272):
  viene da un'altra app, spesso da Strava stessa. `POST
  /me/activities/{key}/strava` di una corsa con `source` `file` risponde
  `409 imported_run`, «This activity was added from another app: it is
  not sent to Strava.», prima di guardare il collegamento: anche senza
  atleta collegato. Strava non riceve niente, e `GET` dice `not_sent`.
- **Scollegare** (`DELETE /me/strava`) cancella i token dal database
  comunque, poi revoca l'accesso su Strava (`POST /oauth/revoke`). Se
  Strava non risponde i token sono già cancellati, e Sgrava resta
  nell'elenco delle app dell'atleta su Strava finché non la toglie lui.
  `DELETE /me` fa lo stesso prima di cancellare l'account. Le corse già
  mandate restano su Strava.
- Ognuno manda solo le sue corse: la chiave di un altro dà `404`.

### Stroke matches (TASK-347 parte A, ADR-0300)

Chi disegna a mano sulla mappa vede ogni tratto seguire le strade appena
alza il dito: l'app lo manda qui (o prima al motore sul telefono, parte B)
e riceve il tratto agganciato. Sincrono e piccolo: un tratto è pochi km,
tracciato una volta, senza ricerca (`ROUTE_ENGINE.md` §4, «Il disegno
ancorato e i tratti»). Tipi in `shared-types` (`StrokeMatchRequest`,
`StrokeMatchResult`, `MAX_STROKE_POINTS`, `MAX_STROKE_M`), esempi in
`fixtures/stroke-match-request.json` e `fixtures/stroke-match.json`; il
codice in `stroke_matches.py` (i corpi e l'aggancio, senza FastAPI: gira
anche in Pyodide, `on_phone.match_json`) e `stroke_matches_api.py` (la rotta).

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /stroke-matches` | la **sonda** dell'app: questo server aggancia i tratti e sa `placement`, `fit` e `placed_outline` | `204` |
| `POST /stroke-matches` | un tratto disegnato, agganciato alle strade | `200`, uno `StrokeMatchResult` |

```json
{ "activity": "running", "fit": 0.5,
  "line": [[46.0702, 11.1265], [46.0706, 11.1278], [46.0712, 11.1291]],
  "from": [46.0699, 11.1259] }
```

- **Il corpo**: `line`, il tratto come disegnato, da 2 a **500** punti
  `[lat, lon]` (`MAX_STROKE_POINTS`) e lungo al più **10 km** lungo i suoi
  punti (`MAX_STROKE_M`): l'app semplifica la linea del dito prima e spezza
  un tratto più lungo (ADR-0300). `activity` (`running` o `cycling`: in
  canoa non ci sono strade, `422`), `fit` (il magnete, 0–1, facoltativo) e
  `from` (facoltativo): dov'è finito il tratto prima; il percorso parte dal
  nodo stradale più vicino a quel punto, così i tratti si collegano lungo
  le strade da soli. Un campo in più, un punto fuori dal mondo, un `fit`
  fuori da [0, 1], un tratto troppo lungo o con troppi punti: `422
  invalid_request`, col messaggio del motore.
- **La risposta**: `points`, il percorso lungo le strade dal nodo di `from`
  (o dal più vicino al primo punto) fin presso l'ultimo punto, arrotondati a
  6 decimali; `away_m`, per ogni punto di `line` nell'ordine, quanto il
  percorso ne passa lontano, in metri a un decimale (l'app colora quelli
  oltre una soglia); `off_roads`, vero quando i punti disegnati sono in
  media a più di 150 m da un nodo stradale: il tratto è in campagna,
  l'aggancio è un'ipotesi che l'app può lasciare come fantasma.
- **Il grafo** è il ritaglio della zona attorno al tratto e a `from`, con il
  margine di 500 m di ogni percorso: zona non in cache e Overpass che non
  risponde, `503 map_data_unavailable`. Tutti i punti con lo stesso nodo
  più vicino e nessun `from`: `422 shape_not_drawable` («the stroke
  collapses onto a single road node»).
- **La sonda**: `GET /stroke-matches` risponde `204` qui e `404
  http_error` su un'API precedente. L'app chiede l'aggancio dei tratti, e
  manda `placement`, `fit` e si aspetta `placed_outline`, solo dopo questa
  risposta: un'API precedente rifiuta i campi che non conosce
  (`extra="forbid"`). Senza la sonda il tratto resta geometria libera e
  «Draw route» chiede la ricerca di sempre.
- **Tempi** (Mac, zona di Trento in cache, un tratto per richiesta, misure
  in `tasks/TASK-347.md`): il ritaglio e l'aggancio di un tratto di 1–4 km
  stanno sotto il mezzo secondo sul server; in Pyodide sul Mac l'aggancio a
  freddo sta fra 0,2 e 0,45 s. Il telefono è più lento del Mac: la parte B
  misura dove conviene agganciare prima.
- **Nessuna migrazione**, niente nel database, niente nei log oltre alla
  riga con punti, metri e secondi.

### Zone per il telefono (TASK-214, ADR-0177)

La zona in cache intorno a un punto, perché il telefono disegni da sé. Il
codice è in `phone_zone_api.py` e `phone_zones.py`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `GET /phone-zones/{network}?lat=&lon=` | la zona della rete `foot` o `bike` che contiene 3 km intorno al punto; con `&margin_m=` (3000–10 000) la più piccola che ne contiene tanti, se il suo file pesa al massimo 12 MB, se no quella di 3 km (parte E); con `&prefetch=1` è una zona scaricata in anticipo, contata nel tetto del giorno | `200` `application/gzip`, il file della zona; `304` quando l'`ETag` della zona scelta è in `If-None-Match` (anche fra altri, separati da virgole) o in `X-Zone-ETags`; `404 http_error` senza zona o con un'altra rete: senza zona, e senza `prefetch=1`, il server mette in coda la zona con 6 km intorno al punto come per `POST …/places` (stessi tetti del giorno, solo senza percorsi in corso) e il telefono la trova alla richiesta dopo (TASK-214 parte G); `422 invalid_request` con `lat`, `lon` o `margin_m` fuori dai limiti; `429 too_many_requests` con `Retry-After`, solo con `prefetch=1`, oltre il tetto |

- **Il file** si chiama come la zona, `foot_<s>_<w>_<n>_<e>.zone.json.gz`
  (`Content-Disposition`). È JSON con gzip: `format` `"sgrava-zone"`,
  `version` `1`, `network`, `bbox`, gli attributi del grafo, i nodi, gli
  archi e i nomi delle strade (`names`). Il telefono lo tiene così com'è
  arriva.
- **L'`ETag`** cambia quando la zona sul server cambia; il telefono lo
  rimanda in `If-None-Match` e, se ce l'ha già, riceve `304` senza corpo.
  L'app della parte E chiede `margin_m=6000` per la zona intorno a sé e
  manda l'`ETag` della sua zona più piccola lì in `If-None-Match`, come
  prima, e quelli delle altre in `X-Zone-ETags`: il `304` porta l'`ETag`
  della zona che il server ha scelto. Un server di prima ignora i due
  campi nuovi e risponde come prima.
- **Nessun download**: senza una zona in cache intorno al punto la
  risposta è `404`, e il percorso lo disegna il server, che scarica la
  zona alla prima richiesta lì.
- Come per gli altri endpoint vale la chiave `X-API-Key`, se il server ne
  ha una (ADR-0076).
- **Il tetto del traffico** (parte A2, `phone_zone_cap.py`): la zona
  intorno al telefono si dà sempre. Le zone in più, cioè città vicine e
  più cercate, arrivano con `prefetch=1` e con l'id anonimo del telefono
  in `X-Phone-Id` (32 cifre esadecimali; senza un id valido conta
  l'indirizzo). Ne vanno al massimo 300 MB al giorno per telefono e 300
  GB al giorno in tutto il server (scelta dell'utente). Una zona che
  passerebbe uno dei due tetti dà `429 too_many_requests`, «Enough maps
  downloaded ahead today: try again tomorrow.», con `Retry-After` in
  secondi fino alla mezzanotte UTC. Un `304` non si conta. Il conteggio
  sta in memoria: un riavvio dell'API lo rimette a zero.
- **Prima dei telefoni**: `python -m shaperoute_api.phone_zone_api` scrive
  il file di ogni zona in cache, così nessun telefono aspetta che si scriva
  (stime di spazio e tempo in `tasks/TASK-214.md`).

#### I posti tenuti sul telefono (TASK-334, ADR-0290)

Un posto scelto dall'utente in «Settings» → «Offline maps» → «Add a
place». Il codice è in `phone_zone_places.py`, installato con
`install_phone_zones`.

| Endpoint | Cosa | Risposta |
|---|---|---|
| `POST /phone-zones/{network}/places` | corpo `{"lat": …, "lon": …}`; la zona della rete `foot` o `bike` con 6 km intorno al posto: se il server ce l'ha è pronta, se no la prepara | `200 {"state": "ready"}`: il telefono la scarica da `GET /phone-zones/{network}?lat=&lon=&margin_m=6000`; `202 {"state": "preparing"}`: in coda o in download, da richiedere; `404 http_error` con un'altra rete; `422 invalid_request` con `lat` o `lon` fuori dai limiti; `429 too_many_requests` con `Retry-After` oltre i posti nuovi del giorno; `503 map_data_unavailable` con `Retry-After` dopo un download fallito |

- **La preparazione**: un posto alla volta, il più vecchio prima, in un
  thread dell'API. La zona si scarica da Overpass come per un percorso
  (`OsmnxSource.load`), a piedi anche con i nomi delle strade; poi si
  scrive il file del telefono. Una zona che contiene già il posto (portata
  intanto da un percorso) non si scarica di nuovo.
- **I tetti**: 3 posti nuovi al giorno per telefono (scelta dell'utente;
  l'id in `X-Phone-Id`, come per il tetto del traffico) e 20 in tutto il
  server; oltre, `429` con `Retry-After` fino alla mezzanotte UTC. Un posto
  già pronto o già in coda non si conta.
- **Un download fallito** (Overpass che rifiuta, nessuna strada lì) dà
  `503` con `Retry-After: 3600`; dopo, il posto si può chiedere di nuovo.
- **Mai mentre si disegnano percorsi**: un middleware dell'API annota ogni
  richiesta a `/route-jobs` (`RouteWork`); un posto parte solo dopo 120 s
  senza nessuna. Il giro di notte di `draw_examples` chiede e segue i suoi
  lavori uno dopo l'altro, quindi finché gira nessun posto parte; lo
  stesso mentre un telefono aspetta il suo percorso. Il file
  `places.pause` nella cartella della cache (`data/cache/places.pause`)
  ferma tutti i posti finché c'è, per un lavoro pesante fuori dall'API
  (`prefetch_zones`, `phone_zone_api`). Nel frattempo la risposta è
  `202 preparing`.
- **In memoria**: coda, tetti e fallimenti. Un riavvio li dimentica, e il
  telefono, chiedendo di nuovo, rimette in coda il suo posto.

## Eventi delle ricerche (TASK-130, ADR-0101)

Ogni ricerca e ogni segnale d'uso lascia un evento in `data/insights/`
(spento con `--no-insights`); `--insights-dir` e `--vocabulary` cambiano
cartella e vocabolario. Il funzionamento, i comandi e la privacy sono in
`docs/INSIGHTS.md`. Le risposte degli endpoint non cambiano, tranne
`/cities` corretto dal vocabolario; i segnali dell'app arrivano da
`POST /signals` (TASK-142).

## Errori

Ogni errore ha la stessa forma, con un messaggio in inglese come quelli
del motore:

```json
{ "error": { "code": "shape_not_drawable", "message": "a 7 km heart cannot be drawn here: …", "suggested_distance_m": 4000, "reason": null } }
```

`suggested_distance_m` c'è in ogni errore ed è `null` tranne con
`shape_not_drawable`, quando il percorso migliore seguiva la forma ma
mancava la distanza: è la sua lunghezza, al km intero, fra 1 e 50 km
(ADR-0041); in bici fra 10 e 30 km (TASK-190); sull'acqua per difetto al
mezzo km, fra 1 e 5 km, o `null` se ci sta solo sotto 1 km (TASK-191,
ADR-0164). Se il motivo è la somiglianza bassa resta `null`.
`reason` c'è in ogni errore dal TASK-073 ed è `null` tranne con
`image_not_usable` e `outline_edit_rejected` (TASK-079): il motivo del
motore, in una parola.

| Caso | HTTP | `code` |
|---|---|---|
| JSON malformato, campo mancante, in più o fuori limite | 422 | `invalid_request` |
| `activity` che il contratto non offre (`running`, `cycling`, `paddling`); in bici una distanza fuori da 10–30 km (TASK-190); in canoa fuori da 1–5 km, una parola o un'immagine (TASK-191) | 422 | `invalid_request` |
| `shape` e `word` insieme o nessuno; una lettera che l'alfabeto non ha; più di 8 lettere; meno di 3 km a lettera; `style` sconosciuto o `"block"` con una forma | 422 | `invalid_request` |
| `/track-scores`: corsa troppo corta per un punteggio, `similarity` fuori da 0–1, troppe posizioni | 422 | `invalid_request` |
| Forma non disponibile in quella zona (ADR-0025); nessuna strada attorno alla partenza (ADR-0148: prima era `engine_error`); in canoa, nessun'acqua vicino o la forma che non ci sta (TASK-191) | 422 | `shape_not_drawable` |
| Zona, o acqua della canoa, non in cache e dati OSM non scaricabili | 503 | `map_data_unavailable` |
| Il modello che legge le parole della forma non risponde (`AI.md`) | 503 | `ai_unavailable` |
| «Fotografa il cibo» senza modello configurato, con la fila piena o col tetto del giorno del server raggiunto (TASK-489 M; con `Retry-After` negli ultimi due casi) | 503 | `ai_unavailable` |
| Un'immagine senza un contorno chiaro (TASK-073) | 422 | `image_not_usable` |
| Una linea disegnata che non dà un contorno solo (TASK-079) | 422 | `outline_edit_rejected` |
| Immagine non in base64 o oltre 10 MB; contorno di `/image-route-jobs` non valido | 422 | `invalid_request` |
| `placement` sconosciuto; `fit` con `placement: "free"` o fuori da [0, 1]; `anchored` in canoa (TASK-347) | 422 | `invalid_request` |
| `/stroke-matches`: meno di 2 o più di 500 punti, oltre 10 km, `fit` fuori da [0, 1], in canoa (TASK-347) | 422 | `invalid_request` |
| `/stroke-matches`: ogni punto del tratto sullo stesso nodo stradale (TASK-347) | 422 | `shape_not_drawable` |
| Il motore viola le sue regole (ADR-0026) o altro imprevisto | 500 | `engine_error` |
| Indirizzo o metodo sbagliato | 404, 405 | `http_error` |
| Con `SHAPEROUTE_API_KEY` impostata: `X-API-Key` mancante o sbagliata (TASK-081) | 401 | `unauthorized` |
| Dal web (TASK-594): un percorso che non risponde al web | 404 | `http_error` |
| Dal web (TASK-594): oltre un limite al minuto del web | 429 | `too_many_requests` |
| Dal web (TASK-594): oltre un tetto del giorno delle ricerche | 503 | `http_error` |
| Più di `SHAPEROUTE_RATE_LIMIT` POST in un minuto dallo stesso client (default 30; `Retry-After` in secondi) | 429 | `too_many_requests` |
| Account: 5 password sbagliate in 15 minuti per la stessa email (`Retry-After` in secondi) | 429 | `too_many_requests` |
| Account: iscrizione con un'email già usata | 409 | `email_taken` |
| Account: iscrizione con un nome già usato, anche con altre maiuscole | 409 | `username_taken` |
| Profilo: `PATCH /me` con il nome di un altro account, anche con altre maiuscole (TASK-116) | 409 | `username_taken` |
| Profilo: `PATCH /me` con un nome fuori regola o una bio troppo lunga, in parole (TASK-116) | 422 | `invalid_request` |
| Profilo: `GET /users/{public_id}` di un profilo che non c'è (TASK-116) | 404 | `http_error` |
| Account: email o password sbagliate | 401 | `wrong_credentials` |
| Account: nessun token, o uno di una sessione chiusa | 401 | `not_signed_in` |
| Account: sessione non usata da 90 giorni | 401 | `session_expired` |
| Account: l'API non ha un database (`SHAPEROUTE_DATABASE_URL`) | 503 | `accounts_unavailable` |
| Concorso: nessun concorso aperto né chiuso da meno di 7 giorni (TASK-299); un id che non c'è, «There is no such contest.» (TASK-343) | 404 | `no_contest` |
| Sfida del mese: iscrizione o ritiro a sfida finita o chiusa, o per un concorso senza tema (TASK-343) | 409 | `contest_closed` |
| Sfida del mese: un disegno che non può partecipare, o di un altro (TASK-343) | 409 | `not_entrant` |
| Strava: il server non ha la sua app Strava (`STRAVA_CLIENT_ID`, `STRAVA_CLIENT_SECRET`) | 503 | `http_error` |
| Strava: l'account non ha un atleta collegato, o l'atleta ha tolto l'accesso | 409 | `http_error` |
| Strava: la corsa viene da un file di un'altra app (`source` `file`, TASK-312) | 409 | `imported_run` |
| Strava: non risponde | 502 | `http_error` |
| Strava: il suo limite di richieste è raggiunto (`Retry-After` in secondi) | 429 | `too_many_requests` |
| Strava: non riesce a leggere la corsa | 422 | `invalid_request` |

Forma e codici sono anche nel contratto condiviso con l'app: `ApiError` e
`API_ERROR_CODES` in `shared-types` (ADR-0031). Un codice nuovo va aggiunto
in tutti e due i posti, e i test lo controllano.

I limiti di distanza, forme, parole e attività stanno solo in
`models.py` del route-engine: Pydantic controlla i tipi, il `RouteRequest` del motore i
valori. L'API accetta solo le attività del contratto
(`SUPPORTED_ACTIVITIES`), anche se il motore ne disegna altre. Per `engine_error` il messaggio è generico e il dettaglio va nel
log dell'API, non al telefono.

## Grafi

L'API non salva i ritagli dei grafi, come invece fa la CLI (ADR-0023): da
3 a 110 MB per ogni partenza nuova avrebbero riempito il disco. Tiene in
memoria gli ultimi 2 grafi di zona e ne ritaglia uno nuovo per ogni
richiesta. **La bici ha le sue zone** (TASK-190, ADR-0153): un'altra cache
(`bike_*`) e un altro insieme in memoria, di **una** zona sola, perché una
zona della bici di 26 km pesa 0,15–0,6 GB (stima nel task file); una
richiesta in bici in un'altra città la rilegge dal disco. Ogni richiesta
va sulle zone della sua attività (`activity_graphs.py`); una in canoa
non ha zone, va sull'acqua di `data/cache/water/` (TASK-191, sopra «Sull'acqua»). Una zona non in cache si scarica e si salva come con la CLI,
anche se la richiesta viene annullata durante il download: una zona pesa
circa 40 MB fra GraphML e pickle, e OSMnx tiene le risposte di Overpass
in `data/cache/http/` (244 MB il 2026-09-23).

C'è un lucchetto per zona (ADR-0032): mentre si scarica una zona, le
richieste per le altre zone non aspettano.

Il log dell'API dice per ogni richiesta da dove veniva il grafo (memoria,
disco o rete), quanto è durata e com'è andata. La posizione di partenza
non entra nel log.

## Tempi

Misurati il 2026-09-23 sul PC di sviluppo, da `curl` su `127.0.0.1`, con i
grafi già in cache; ogni caso chiesto due volte di seguito.

| Caso (5 km) | 1ª richiesta | 2ª richiesta | Risultato |
|---|---|---|---|
| Trento, cuore | 32,4 s | 24,7 s | 3866 m, somiglianza 0,89 |
| Trento, cerchio | 14,8 s | 12,6 s | 5152 m, 0,94 |
| Levico, cuore | 7,9 s | 7,7 s | 6570 m, 0,87 |
| Levico, cerchio | 7,5 s | 7,2 s | 4242 m, 0,74 |
| Trento, cerchio da una partenza nuova (46.0702, 11.1263) | 28,6 s | 20,2 s | 4725 m, 0,90 |

Quasi tutto il tempo è il calcolo del motore: il grafo pesa da 0,1 a 1,4 s
quando è in memoria. Pesa di più la prima volta: fino a 5 s per un ritaglio
già su disco, 10 s per leggere il GraphML di una zona senza pickle. I
quattro casi di riferimento trovano su disco il ritaglio esatto salvato
dalla CLI; una partenza nuova usa il grafo della zona, com'è per l'app.

La prima lettura di una zona senza pickle lo scrive accanto al GraphML
(11 MB per Trento), una volta sola, come fa la CLI. Nessun altro file
compare in `data/cache/`.

Tutti i casi stanno sotto i 60 s dopo i quali iOS tende a chiudere una
richiesta ferma; il cuore di Trento sfiora i 30 s dell'MVP (`PRODUCT.md`).

Con la ricerca del posto (TASK-038, ADR-0040), misurati il 2026-09-24 dal
motore, zone in cache, ogni caso due volte: gatto e pesce da 15 km a Levico
12–14 s, stella da 10 km a Levico 7–10 s, tutti spostati di 1 km; cuore da
15 km a Trento 47–52 s, perché prima finisce la ricerca vicina. Il primo
secondo tempo che non trova la zona la scarica (Levico: 42 s in più); lo
stato del job passa da `computing` a `downloading_map` e torna `computing`.

Dal telefono (TASK-023, PC sull'hotspot dell'iPhone) i casi fino a 10 km
nelle zone in cache hanno risposto in 5–25 s. Non stanno nei 60 s:
- **15 km**, sempre: circa 14 s per ritagliare la zona, anche dalla
  memoria, e circa 50 s di calcolo;
- **una zona nuova**: 72–100 s solo per scaricarla da Overpass sui dati
  mobili; una volta è fallita dopo 22 s (503).

Con le richieste in due tempi (TASK-025), sul PC di sviluppo:
- cerchio da 15 km a Trento, zona già in cache: accettato subito, finito
  in **31 s** (3,8 s di grafo, 26 s di calcolo; 15,9 km, somiglianza
  0,82). Nella prova sull'iPhone lo stesso caso era arrivato a 50 s di
  calcolo perché due 15 km giravano insieme;
- un 5 km chiesto subito dopo aver annullato un 15 km ancora in download:
  pronto in 18 s, senza aspettare l'altro.

### Oltre 15 km (TASK-026)

Misurati il 2026-09-23 sul PC di sviluppo, dalla partenza di Trento, con
`/route-jobs` su `127.0.0.1`, una richiesta alla volta. Le zone le ha
scaricate uno script usa-e-getta, con l'indirizzo di Overpass che risponde
(`MAPS.md`); ogni zona serve sia al cuore sia al cerchio.

| Zona | Area | Download | Su disco |
|---|---|---|---|
| 21 km | 16,7 × 16,7 km = 280 km² | 105 s | 55 MB (38 GraphML, 17 pickle), più 21 MB di risposta di Overpass |
| 30 km | 23 × 23 km = 530 km² | 279 s | 82 MB (57 GraphML, 25 pickle), più 33 MB di risposta di Overpass |

| Caso | 1ª richiesta | 2ª richiesta | Risultato |
|---|---|---|---|
| 21 km, cuore | 42 s | 47 s | 20,7 km, somiglianza 0,86 |
| 21 km, cerchio | 44 s | 36 s | 21,0 km, 0,82 |
| 30 km, cuore | 31 s | 28 s | `shape_not_drawable`: il migliore è 2,7 km più corto |
| 30 km, cerchio | 42 s | 41 s | 30,2 km, 0,90 |

Il grafo pesa 6–7 s dal disco e 2,5–4 s dalla memoria; il resto è il
calcolo, che cresce poco con la distanza. L'API con le due zone in memoria
occupa circa 400 MB. Quello che cresce è il **download** di una zona
nuova: 105 s a 21 km, 279 s a 30 km, già quasi i 5 minuti che l'app
aspetta prima del calcolo. Per questo l'app arriva a 21 km (ADR-0034):
anche in una zona nuova il percorso arriva in circa due minuti e mezzo. Sui
dati mobili il download è più lento (72–100 s per un 15 km, TASK-023).

### Dove va il tempo (TASK-063)

Misurato il 2026-09-25 dal motore, zone in cache, cuore e cerchio a 10, 15
e 21 km (numeri per fase in `tasks/TASK-063.md`). Quel giorno il PC era più
carico che nelle misure sopra: i totali assoluti vengono più alti, il
confronto prima/dopo vale. Più di metà del tempo era il **corridoio**, il
costo di ogni strada ricalcolato a ogni tracciato: reso da 1,3 a 4,5 volte
più veloce a percorsi identici (ADR-0059), Trento da 15 a 21 km è passata
da 80–97 s a 35–64 s. Sopra i 30 s restano la **seconda ricerca** fino a
2 km (ADR-0040), che a Trento corre quasi sempre, e a Milano il
**ritaglio** della zona dalla memoria, 6–13 s a richiesta.

### Il ritaglio (TASK-087)

Dal 2026-09-30 il ritaglio lo fa `ZoneCrop` (`route_engine/zone_crop.py`,
ADR-0082): lo stesso grafo di `network.crop`, nello stesso ordine, senza
passare dalle viste di NetworkX e col garbage collector sospeso. Ogni
richiesta ha ancora il suo grafo. Misurato su un Mac (non il PC delle
misure sopra), zona di Milano già in memoria: da 1,7–5,6 s a 0,3–1,0 s a
richiesta fra 10 e 21 km, percorsi identici punto per punto
(`tasks/TASK-087.md`). A Levico era già sotto il mezzo secondo.

## Domande ancora aperte

- Motore lento sulle distanze lunghe: 30–45 s da 15 a 30 km, più se lavora
  insieme a un'altra richiesta (`STATUS.md`).
- Zone oltre i 21 km: il download da Overpass supera i minuti che l'app
  aspetta; si ripensa con ADR-0009.
- Autenticazione, limiti di richieste, versione, HTTPS, deploy: fase 4.
- Motore di routing di produzione: ADR-0009, rinviata alla fase 4.

## Gli esempi preparati prima (TASK-316, ADR-0276)

### `draw_examples --all` e `--around`

`--all` chiede a ogni città **tutti** i suoi esempi, come l'app quando la
si tocca: le otto forme e poi le sei parole con la penna alzata, stile
`round`, 3 km a lettera, la più lunga per prima (`city_examples.py`; la
lista è `packages/shared-types/fixtures/city-examples.json`, letta da un
test qui e da uno dell'app). `--around CITTÀ` disegna i paesi che `GET
/nearby-cities` dà attorno alla città e poi quelli attorno a ognuno, un
giro dopo l'altro, ognuno **dal suo punto di `/nearby-cities`** (per un
paesino non è quello di `/cities`, TASK-236), al massimo `--towns` paesi
(20 di base). La città stessa si disegna per nome, se la si scrive.

```
python -m shaperoute_api.draw_examples --api https://… --all Trento Caldonazzo \
  --around Trento --around Caldonazzo
```

### `POST /kept-routes`: solo ciò che è tenuto

All'apertura l'app prepara gli esempi dei paesi vicini e della regione.
Con `POST /route-jobs` ogni telefono farebbe disegnare al server ciò che
non è tenuto, e scaricare le zone dei paesi; qui chiede in un colpo gli
esempi di un paese e riceve **solo quelli tenuti**, `null` per gli altri.
Nessun job, nessuna zona, nessun motore, niente scritto.

```json
{"requests": [{"start": [46.0671, 11.1214], "shape": "heart", "distance_m": 5000, "activity": "running"},
              {"start": [46.0671, 11.1214], "word": "CIAO", "style": "round", "pen_up": true, "distance_m": 12000, "activity": "running"}]}
```

```json
{"routes": [{"points": [...], "distance_m": 4004.5, "...": "come il result di un job"}, null]}
```

- Da 1 a **16** richieste (gli esempi di una città sono 14), di forma o di
  parola, con i campi di `POST /route-jobs`: un'immagine è un `422`, e una
  forma spostata (`near`) non è mai tenuta, quindi `null`.
- Una risposta per richiesta, nello stesso ordine: il `RouteResult` tenuto
  o `null`. Una richiesta che il motore rifiuterebbe è un `422` come da
  `/route-jobs`.
- **Solo i file dei centri** (`route_store.py`: i centri delle città e i
  punti sull'acqua, che non sono la posizione di nessuno), **mai
  l'archivio** di ADR-0256, che tiene anche i percorsi disegnati da dove
  erano gli utenti, senza chi: con una risposta «tenuto» o «no», un punto
  direbbe se qualcuno ci ha disegnato. Nessun account, nessun post.
- È un POST: conta uno nel limite al minuto, come gli altri (`access.py`).
- Tipi in `packages/shared-types/src/keptRoutes.ts`, fixture
  `kept-routes-request.json` e `kept-routes.json`.
