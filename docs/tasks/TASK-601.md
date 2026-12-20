# TASK-601 — Percorsi più belli: marciapiedi, parchi, luce, strade tranquille

**Stato**: In corso (parte 0 chiusa il 2026-12-10; A0 nella PR #2262; D0:
testi approvati; D1–D2 rinviate dall'utente il 2026-12-10) · **ADR**: ADR-0467 (accettata) · **Fase**: 5 ·
**Branch della parte 0**: `docs/TASK-601-part-0` (senza PR)
**Numeri**: dal Coordinatore (fork 6) il 2026-12-08, dopo il «Sì, tutti e
5» dell'utente ai suggerimenti dell'analisi di mercato; parte dopo 597,
600, 602, 598, 599 («continua con altre migliorie»).

## Obiettivo

Oggi la qualità di un percorso di MuW è **solo geometrica**: somiglianza
alla forma, distanza, baffi. Il motore non sa se una strada ha il
marciapiede, se è illuminata, se passa in un parco o se è una statale
trafficata. L'analisi di mercato (`out/analisi-mercato-2026-12-07/ANALISI.md`,
§4b punto 9) dice che la critica principale ai percorsi AI di Strava è
proprio la qualità **[V]**. Questa task vuole percorsi che, **a parità di
forma**, preferiscano le strade belle e sicure per lo sport.

**La parte 0 è solo uno studio e un piano di misura.** Nessuna riga del
motore cambia prima delle risposte dell'utente e del via del Coordinatore.

## Regole fisse (dal Coordinatore, fork 6)

1. **Parte 0 = studio + piano di misura**, nient'altro.
2. Ogni modifica del motore porta la **prova «stesse rotte»**
   (`services/api/tests/test_same_routes.py`, `SAME_ROUTES_AS` in
   `route_store.py`, ADR-0320). Se i percorsi cambiano davvero, i percorsi
   tenuti sul server vanno ridisegnati (e `draw_examples` rilanciato,
   `AGENTI.md` regola 11): serve il **sì dell'utente**.
3. Le PR del motore le **unisce l'utente in persona**.
4. L'«aggregato anonimo delle corse di MuW» è un **testo della privacy
   dell'utente e una scelta di prodotto**: è una fase facoltativa e
   successiva, chiesta prima, mai data per scontata. *(Chiesta il
   2026-12-10: l'utente la vuole subito nel piano, parti D0–D2; il testo
   della privacy resta suo e viene prima del codice.)*
5. **Niente codice basato su previsioni**: ogni peso si sceglie su misure
   fatte, non su stime.
6. **L'AI interpreta, il motore decide il percorso.** L'AI al massimo
   traduce «strade illuminate» in una preferenza; i pesi e la scelta delle
   strade stanno nel motore. `services/route-engine/` non importa nulla da
   `api` o `ai` e resta eseguibile offline, da riga di comando.

## Cosa fa il motore oggi (letto dal codice il 2026-12-09, `main` be28a524)

**Il costo di una strada è la sua lunghezza**, con tre soli moltiplicatori,
tutti geometrici o di rete:

| Dove | Cosa | Valore |
|---|---|---|
| `network._corridor_costs` | strade lontane dal contorno oltre la fascia | `1 + CORRIDOR_WEIGHT · eccesso / fascia`, peso 2, fascia 2 % del perimetro |
| `network._route_through_zones` | strade già percorse | × `EDGE_REUSE_PENALTY` = 2 (× `retrace` < 1 sui tratti voluti) |
| `network.step_cost`, `_work_out_steps` | bici portata a mano (archi `walk`) | × `WALK_COST` = 6 |

Poi la ricerca (`optimizer.py`) sceglie posizione, scala e rotazione col
costo `3 · (1 − somiglianza) + |dist − bersaglio| / bersaglio` (+ inclinazione,
baffi). **Nessun peso dipende dal tipo di strada.** I profili degli sport
(`activities/*.py`) scelgono solo **la rete** (quali strade esistono),
non quanto costano:

| Sport | Rete | Cosa esclude già |
|---|---|---|
| corsa, camminata | `foot` | autostrade, `access=private`, `foot=no`, cancelli chiusi (ADR-0349); **le strade con `sidewalk=separate`** (si corre sul marciapiede disegnato a parte, ADR-0054) |
| bici | `bike` | `trunk`, autostrade, scale, `bicycle=no`; sensi unici veri; a piedi × 6 |
| escursione, MTB, pattini, carrozzina | `hike`, `mtb`, `roller`, `wheel` | per scala, fondo (`surface`, `smoothness`), cordoli |

**Quali tag arrivano sugli archi.** OSMnx tiene di suo `highway`,
`maxspeed`, `lanes`, `width`, `name`, `oneway`, `access`, `service`,
`junction`, `bridge`, `tunnel`, `landuse`, `ref`. In più: `foot` (rete
`foot`); `bicycle`, `cycleway*`, `surface`, `tracktype` (`bike`, `mtb`);
`surface`, `smoothness` (`roller`); `sidewalk*` (`wheel`). **`lit` non
arriva su nessuna rete; `sidewalk` solo su `wheel`; `surface` non sulla
rete della corsa.** Ma le risposte grezze di Overpass in `data/cache/http/`
e l'estratto del server hanno **tutti i tag delle vie**: tenerli è un
cambio di *come si costruisce* il grafo, non di *cosa si chiede*, quindi
nessun download nuovo (`MAPS.md`, «Overpass: come si scarica»).

**Parchi**: non ci sono. La query della rete chiede solo vie con
`highway`; l'estratto del server è filtrato `w/highway`
(`zone_extract.py`). I poligoni `leisure=park|garden`, `landuse=grass|
forest|recreation_ground` richiedono **una query o un filtro in più**: nuovi
dati sul server (passo del server, sì dell'utente).

**Traffico**: nessun dato di traffico vero. Si può solo stimare dalla
classe (`primary`/`secondary`/`tertiary`), da `maxspeed` e da `lanes`.

**Popolarità**: nessuna. La Heatmap di Strava non è usabile (licenza);
l'unica fonte nostra sarebbero le corse di MuW (fase D, facoltativa).

## Quanti tag ci sono davvero (cache del Mac, 2026-12-09)

Vie con `highway` entro **2 km dal centro**, quota della **lunghezza** che
porta il tag. Script e risultati: `out/TASK-601/` (copiati dal
scratchpad); le città sono indicative, perché alcune risposte grezze sono
la seconda query della bici (solo `footway`/`path`).

| Zona | km di vie | `lit` (di cui `yes`) | `sidewalk*` (di cui `no`) | `surface` | `maxspeed` | `footway`+`pedestrian`+`cycleway` |
|---|---:|---:|---:|---:|---:|---:|
| Trento | 374 | 45 % (41 %) | 4 % (3 %) | 82 % | 7 % | 46 % |
| Levico Terme | 146 | 17 % (8 %) | 7 % (5 %) | 74 % | 7 % | ≈ 6 % |
| Caldonazzo | 146 | 31 % (19 %) | 14 % (9 %) | 69 % | 11 % | ≈ 6 % |
| Milano | 625 | 47 % (46 %) | 8 % (7 % `both`) | 76 % | 11 % | 76 % |
| Barcellona | 520 | 25 % | 2 % | 50 % | 18 % | 62 % |
| Parigi | 627 | 84 % (79 %) | 1 % | 79 % | 6 % | 89 % |

Cosa ne segue:

- **Il tag `sidewalk` è quasi assente in Trentino** (4–14 % della
  lunghezza, e per lo più `no`). «Preferire il marciapiede» in pratica
  vuol dire: **preferire `footway`, `pedestrian`, `cycleway`,
  `living_street`, i marciapiedi disegnati a parte (già scelti, ADR-0054) e
  le strade con `sidewalk=yes|both|left|right`; evitare le strade
  principali senza marciapiede.**
- **`lit` copre poco fuori città** (17–31 % nei paesi): «illuminata» è un
  premio dove si sa, mai una penalità dove non si sa. Una via senza tag
  costa come oggi.
- **Le strade trafficate si riconoscono dalla classe**: `primary`,
  `secondary`, `tertiary` (e `_link`), `maxspeed` > 50 dove c'è.
- **I parchi chiedono dati nuovi**: si misurano a parte (fase C).

## Dove agganciarsi nel motore (proposta tecnica, da misurare)

Un **fattore di qualità per arco** `q(e)`, calcolato **una volta per grafo**
come i passi di oggi (`_work_out_steps`, tenuto da `_kept`, ADR-0162), che
moltiplica la lunghezza accanto a `WALK_COST`:

```
costo(e) = lunghezza · walk · q(e) · corridoio(e)
q(e) = clamp(1 + Σ_k w_k · malus_k(e) − Σ_k w_k · bonus_k(e), Q_MIN, Q_MAX)
```

- `malus`: strada trafficata senza marciapiede; `bonus`: car-free o
  marciapiede, `lit=yes` (solo se la preferenza «luce» è chiesta),
  dentro/accanto a un parco (fase C).
- **Limiti stretti** (`Q_MIN` ≈ 0,8, `Q_MAX` ≈ 1,5 da misurare): il
  corridoio resta il termine che conta, così la forma non si perde.
- **Senza tag o senza preferenza, `q = 1`**: lo stesso numero di oggi.
- **In un modulo nuovo** `route_engine/quality.py` (puro: tag in, numero
  fuori), così `network.py` cambia di poche righe.
- Il fattore entra anche in `step_cost` (vie più brevi fuori dalla forma,
  avvicinamenti, penna alzata), con la stessa funzione.

**La prova «stesse rotte» si tiene così**: nella prima PR del motore la
preferenza è un **campo nuovo della richiesta, spento di default**
(`prefer = ()`, in A1 un parametro di `plan_route`); con `prefer` vuoto `q = 1` ovunque e
`test_same_routes.py` dà gli stessi hash → una riga in `SAME_ROUTES_AS`,
nessun ridisegno. **Accenderla di default** (se l'utente lo vuole) è un
cambio di comportamento: niente riga, ridisegno sul server, sì dell'utente.

## Piano di misura

### Il banco fisso

Un file nuovo, `services/route-engine/tests/measure_quality.py` (non è
codice del motore: non sposta l'impronta), sullo stile di
`measure_snapping.py`: legge le zone da `data/cache/`, ricostruisce i grafi
coi tag in più **dalle risposte grezze** (nessun download), disegna, scrive
una riga per caso in JSON (`out/TASK-601/<peso>.json`).

| Gruppo | Partenze | Forme | Distanze | Casi |
|---|---|---|---|---:|
| Corsa, Trentino | Trento P.zza Duomo (46.0671, 11.1214), Levico (46.0122, 11.2986), Caldonazzo (45.9978, 11.2626) | cuore, cerchio, stella, gatto, parola «MUW» | 5, 10, 15 km | 45 |
| Bici, Trentino | Trento, Levico | cuore, cerchio, stella | 15, 25 km | 12 |
| Corsa, città | Milano, Barcellona, Parigi, New York (zone con risposta grezza) | cuore, cerchio, stella | 5, 10 km | 24 |
| | | | **Totale** | **81** |

### I numeri della qualità (per percorso, quota della lunghezza)

1. **Q-auto**: su strade trafficate senza marciapiede (`primary`,
   `secondary`, `tertiary`, `_link`, o `maxspeed` > 50; senza
   `sidewalk=yes|both|left|right`). **Più basso è meglio.**
2. **Q-piedi**: su vie senza auto o col marciapiede (`footway`,
   `pedestrian`, `path`, `cycleway`, `living_street`, `track`,
   marciapiedi a parte, `sidewalk` sì). Più alto è meglio.
3. **Q-luce**: `lit=yes`; accanto, la quota con `lit` ignoto.
4. **Q-verde** (dalla fase C): dentro o entro 30 m da un parco o dal verde.
5. **Q-ignoto**: quota senza nessuno dei tag usati, per sapere quanto il
   risultato dipende dai dati di OSM.

### I numeri della forma (non devono peggiorare)

Somiglianza (`fit`), copertura, precisione, rapporto di distanza, baffi
(`whiskers.py`), percorso «buono» (somiglianza ≥ `SIMILARITY_THRESHOLD` =
0,90, distanza entro i limiti).

**Un insieme di pesi passa solo se**, sui 81 casi:

- nessun percorso passa da «buono» a «non buono»;
- la somiglianza mediana scende al massimo di **0,01**, e nessun percorso
  di più di **0,03**;
- il rapporto di distanza resta nei limiti di oggi, i baffi non salgono
  oltre il 3 % dove `W_WHISKERS` vale;
- **Q-auto scende** in mediana (obiettivo: almeno un terzo in meno dove la
  baseline è > 5 %) e Q-piedi sale.

### Baseline e candidati

- **W0**: i pesi di oggi (`q = 1`), la baseline; i suoi hash devono
  coincidere con quelli del motore senza patch (controllo del banco).
- **W1 leggero**, **W2 medio**, **W3 forte**: tre insiemi di `w_k` con gli
  stessi `Q_MIN`/`Q_MAX` crescenti; uno per preferenza (auto, piedi,
  luce) e uno con tutte.
- Per ogni insieme la tabella dei 5 + 6 numeri, mediana e peggiore, e 6
  percorsi da guardare a occhio prima/dopo (`samples/README.md`), da
  mostrare all'utente.

### Il costo in tempo

- `q(e)` si calcola una volta per grafo: si misura a parte (ms per zona,
  sulle zone più grandi: Milano, Trento).
- Per ogni caso: tempo totale della ricerca, W0 contro il candidato.
  **Soglia: mediana ≤ +5 %, p95 ≤ +10 %.**
- Memoria: i tag in più sugli archi gonfiano GraphML e pickle; si misura
  la dimensione di 3 zone (Trento, Milano, Levico) prima e dopo. Le zone
  del telefono (`phone_zones.py`, TASK-214) portano solo un numero per
  arco, non i tag.

### Come si fa girare senza bloccare il Mac

Un gruppo per volta, `nice -n 19` e un limite duro
(`perl -e 'alarm shift; exec @ARGV' 900 …`), mai in parallelo, mai mentre
gira il simulatore o un'altra misura; `pgrep -fl measure_quality` dopo.
Stima: 81 casi × 5–30 s ≈ 15–30 min per insieme di pesi, quindi 4 insiemi
in 4 corse separate. I dati in `out/TASK-601/` della copia principale.

## Le parti (proposta)

| Parte | Cosa | Tocca | Serve |
|---|---|---|---|
| **0** | questo studio | solo documenti | — |
| **A0** | il banco `measure_quality.py` e la baseline W0 sui 81 casi | file nuovi in `tests/` | via del Coordinatore |
| **A1** | `quality.py`, i tag in più sugli archi (`lit`, `sidewalk*`, `surface`, `maxspeed` sulla rete `foot`; `lit`, `sidewalk*` sulla `bike`), `prefer` spento di default | motore + prova stesse rotte | via del Coordinatore; **PR unita dall'utente** |
| **A2** | misura W1–W3, scelta dei pesi coi percorsi a occhio | solo misure e documenti | **scelta dell'utente** |
| **B** | `prefer` nel contratto e nell'API; l'AI che traduce «strade illuminate» in `prefer`; nell'app un interruttore o un default | API, tipi condivisi, app | testi dell'utente; zone del server rifatte coi tag (passo del server, sì) |
| **C** | i parchi: filtro dell'estratto e query in più, Q-verde | `zone_extract.py`, rete | passo del server, sì dell'utente |
| **D0** | paragrafo della privacy (testo dell'utente), quali corse contano, conteggio in sola lettura sul server di quanti tratti arrivano alla soglia | documenti; una query del Coordinatore | **testo e scelte dell'utente** |
| **D1** | il lavoro notturno del server che conta le persone per tratto | API, migrazione nuova | via del Coordinatore, passo del server col sì |
| **D2** | la popolarità come bonus in `q(e)`, passata al motore come dato | motore (prova stesse rotte), API | PR unita dall'utente |

**La parte D è nel piano dal 2026-12-10** (risposta 2 dell'utente: «Le
voglio già»). Cosa c'è già: il server tiene la traccia GPS di ogni corsa
salvata (`runs.track`, migrazione 0003), visibile solo a chi l'ha fatta.
Regole tecniche (decise dall'agente su delega dell'utente, da rivedere con
la privacy):

- si contano le **persone diverse** per tratto di strada, non i passaggi:
  una persona che corre lo stesso giro 100 volte vale 1;
- un tratto entra solo con **almeno 5 persone diverse** (k ≥ 5); sotto, non
  esiste;
- si tolgono **i primi e gli ultimi 200 m** di ogni corsa (casa, lavoro);
- il server tiene solo il conteggio per tratto (`way_popularity`: tratto,
  persone, aggiornato il), **mai chi**; nessun dato per persona esce dal
  server, il telefono riceve solo un numero per arco;
- la traccia si aggancia alle strade col map matching che il motore ha già
  (`stroke_match.py`, TASK-347); il lavoro gira di notte, staccato;
- **il motore resta puro**: la popolarità gli arriva come dato (arco →
  numero), da un file in riga di comando, dall'API sul server. Non importa
  nulla da `api`;
- **effetto valanga**: chi corre un percorso di MuW lo rende «popolare».
  Per questo il bonus è piccolo e stretto da `Q_MIN` come gli altri, e
  nel banco si misura anche con la popolarità spenta;
- prima del codice, **D0 misura se serve**: con pochi utenti per zona,
  in Trentino pochi tratti arriveranno a 5 persone. Una query in sola
  lettura (Coordinatore) conta quanti.

## File del motore occupati oggi (controllato il 2026-12-09)

- **PR #2117** (TASK-533 G1, vela): `route_engine/__main__.py`,
  `activities/__init__.py`, `activities/sailing.py`, `sail_water.py`,
  `sailing.py`, `water_fit.py` e i loro test. Nessuno di questi serve qui.
- `STATUS.md`, «In lavorazione»: nessun task elenca file di
  `services/route-engine/` occupati. TASK-347 D/E (disegno ancorato) e
  TASK-599/602 (parti successive) possono tornare sul motore: la lista dei
  file di A1 va chiesta al Coordinatore prima di partire.
- File che A1 toccherebbe: `network.py` (`_work_out_steps`, `step_cost`,
  `snap_to_network`), `networks/foot.py`, `networks/bike.py`
  (`way_tags`), `models.py` (`RouteRequest.prefer`), nuovo
  `quality.py`; in A0 solo file nuovi.

## Domande di prodotto per l'utente (una alla volta)

1. **Quali qualità contano di più?** Proposta: prima **strade tranquille**
   (via dalle statali senza marciapiede) e **vie pedonali/marciapiedi**;
   la **luce** come preferenza in più; i **parchi** dopo, perché servono
   dati nuovi sul server.
2. **Usare più avanti le corse di MuW (aggregate e anonime)?** Proposta:
   **non ora**; se ne riparla dopo A2, con un paragrafo della privacy
   scritto dall'utente.
3. **Quali corse contano per la popolarità?** Proposta: tutte le corse
   salvate sul server, con un interruttore in Impostazioni per togliersi
   (acceso di default), k ≥ 5 persone e senza i primi e gli ultimi 200 m;
   il paragrafo della privacy lo approva l'utente prima del codice.
4. **Acceso per tutti o un interruttore?** Proposta: un interruttore
   «Prefer quiet streets» acceso di default per corsa e camminata, dopo la
   prova sui percorsi a occhio.

Risposte:

1. **2026-12-10, «Sì, così»**: l'ordine proposto. Prima strade tranquille
   (malus alle strade trafficate senza marciapiede) e vie pedonali o col
   marciapiede (bonus); la luce come preferenza in più; i parchi dopo, con
   la fase C.
2. **2026-12-10, «Le voglio già»**: le corse di MuW entrano nel piano
   subito (parti D0–D2), non come fase rinviata. Il testo della privacy
   resta dell'utente e viene prima del codice.
3. **2026-12-10, «Sì, così»**: contano tutte le corse salvate sul server;
   un interruttore in Impostazioni per togliersi, acceso di default; k ≥ 5
   persone, senza i primi e gli ultimi 200 m. Il paragrafo della privacy e
   il testo dell'interruttore li approva l'utente prima del codice (D0).
4. **2026-12-10, «Sì, così»**: dopo la misura dei pesi (A2) e la prova
   dei percorsi a occhio, «Prefer quiet streets» è **acceso di default**
   per corsa e camminata, con un interruttore per spegnerlo. Accenderlo
   ridisegna i percorsi tenuti sul server: passo del server col sì
   dell'utente. Il testo dell'interruttore lo approva l'utente in B.

## A0 — La linea di base W0 (2026-12-10)

PR #2262 (`feat/TASK-601-a0-quality-bench`): `tests/measure_quality.py` e
`tests/test_measure_quality.py`, file nuovi, il motore non cambia. Misura
sul Mac col motore di `main` c5b26093, offline: 78 casi (81 meno la parola
a 5 km, troppo corta), 0 saltati. Dati in `out/TASK-601/` della copia
principale (`W0.jsonl`, `way_tags.json`, `W0.txt`). Tag trovati per 8523
vie su 8821; la quota senza tag è 0 % in mediana (New York fino al 66 %:
la sua risposta grezza in cache è parziale).

| Gruppo | Casi | Somiglianza | Trafficate senza marciapiede | Senza auto o col marciapiede | `lit=yes` |
|---|---:|---:|---:|---:|---:|
| Trento (corsa) | 14 | 0,91 | 4 % | 66 % | 67 % |
| Levico (corsa) | 14 | 0,81 | 21 % | 28 % | 21 % |
| Caldonazzo (corsa) | 14 | 0,86 | 8 % | 38 % | 26 % |
| Bici (Trento, Levico) | 12 | 0,87 | 19 % | 39 % | 23 % |
| Città | 24 | 0,99 | 0 % | 90 % | 56 % |

Su tutti i casi: somiglianza p5 0,71 · mediana 0,91; rapporto di distanza
mediana 0,98; baffi mediana 7 %; tempo mediana 1,95 s, p95 5,4 s;
trafficate senza marciapiede mediana 5,5 %, p95 31 %. «Buoni» per il
motore (la sua prova, baffi compresi per alcune forme) 29; somiglianza
≥ 0,90 e distanza entro il 10 %: 36.

**Cosa dice**: il problema c'è dove MuW gioca in casa. A Levico un quinto
della corsa (mediana) e in bici un quinto dell'uscita passano su strade
trafficate senza marciapiede; nei casi peggiori (la stella da 15 km a
Levico, a piedi e in bici; il cerchio da 15 km a Caldonazzo) più di un
terzo. In città il problema quasi non esiste.

## D0 — I testi approvati dall'utente (2026-12-10)

**Paragrafo della privacy** («Sì, approvo»), in fondo a «Your runs and
their GPS tracks», parola per parola:

> Your saved runs and rides, private ones too, help MuW choose better
> streets for everyone. Every night our server matches their tracks to the
> streets they follow, leaving out the first and last 200 metres of each,
> and counts how many different people went along each stretch of street.
> It keeps only that number, never who it was, and a stretch counts only
> when at least five different people went along it. These numbers only
> help the routes MuW draws prefer the streets people choose: they are
> never shown on a map or to other members. Turn off «Help improve routes»
> in Settings and your activities stop counting from the next night;
> deleting an activity or your account does the same.

**Interruttore e base giuridica** («Sì, approvo»):

- Impostazioni, acceso di default: **«Help improve routes»**, sotto
  «Your saved activities count, without your name, in how many people use
  each street.» In italiano: «Aiuta a migliorare i percorsi» / «Le tue
  attività salvate contano, senza il tuo nome, nel numero di persone che
  passano su ogni strada.»
- «Why we may use your data», legittimo interesse: «the count of how many
  different people went along each stretch of street, which keeps no names
  and which you can refuse with «Help improve routes» in Settings».
- Tedesco, francese e spagnolo: con il codice, da rileggere dall'utente.

**La conta sul server**: `out/TASK-601/D0-count.sql`, una sola SELECT in
una transazione di sola lettura, 6 numeri (persone con attività, celle di
~55 m con almeno una e con almeno 5 persone, in tutto e in Trentino, il
massimo di persone in una cella), mai tracce né id. La lancia il
Coordinatore; niente codice di D prima dei numeri.

**Il risultato** (Coordinatore, 2026-12-10 ~05:27Z, `out/TASK-601/D0-count-result.txt`):
persone con attività 2 · celle con almeno una persona 1126 · con almeno 5
persone 0 · in Trentino 1069 e 0 · al massimo 2 persone in una cella. Oggi
sul server ci sono attività utili di 2 sole persone (12 account, 15 corse):
con k ≥ 5 la popolarità non darebbe nessun dato al motore.

**Scelta dell'utente (2026-12-10, «Sì, rimandiamo»)**: D1 e D2 (lavoro
notturno, migrazione, bonus nel motore) **rinviate**. La stessa conta si
rifà più avanti (proposta: quando ci sono almeno 100 persone con attività
salvate) e D parte quando un po' di tratti superano le 5 persone. I testi
approvati di D0 restano qui, pronti, ma **non si pubblicano** finché D non
esiste: direbbero una cosa che l'app non fa. Le regole tecniche di D
(sopra, «Le parti») restano valide. Si va avanti con A1–A2 (tag di OSM).

## A1 — Il fattore nel motore (2026-12-10, PR #2268, in `main`)

Spento di default: `prefer` è un parametro di `plan_route` e un campo di
`ShapeJob`, vuoto; nessuno lo manda (né l'API né il telefono). Scelta
tecnica: ADR-0467 punto 8.

- Prova degli stessi percorsi (Mac): i 9 percorsi identici;
  `SAME_ROUTES_AS` motore `878b6fa65bf8` → `331db626ec74`, nuoto
  `7698d3c2abe3` → `ab68d39d4c04`, pagaia `a2cf67bdcbaa` → `4ed13748de0d`.
- Banco con `prefer` vuoto (codice di A1 senza il cambio finale, che toglie
  solo il campo dalla richiesta): 78 casi su 78 identici a W0; secondi
  mediana 1,50 (W0 1,95), p95 4,10 (W0 5,40). Dati:
  `out/TASK-601/A1.jsonl`, `out/TASK-601/A1-vs-W0.txt`.
- I grafi fatti da A1 in poi tengono `lit` e `sidewalk*` e il segno
  `quality_tags`; quelli già in cache no, e restano a lunghezza anche con
  `prefer`.

### Cosa deve controllare il passo del server che porta A1

L'impronta sul server è `8a02091b6e7f`, in `main` `331db626ec74`, dopo
A1 `878b6fa65bf8`: tutte collegate da `SAME_ROUTES_AS`, quindi **nessun
ridisegno**.

1. Dopo il deploy, `route_store.engine_fingerprint()` sul server dà
   `8a02091b6e7f` (la catena di `SAME_ROUTES_AS`), non `878b6fa65bf8`: i
   percorsi salvati restano validi.
2. La prova degli stessi percorsi **sul server** (Linux): la prova scritta
   qui è del Mac e vale solo sul Mac. Sul server
   `python tests/test_same_routes.py` in una cartella di lavoro (mai nel
   checkout del servizio), poi il confronto dei 9 hash col file di
   `331db626ec74` (o di `8a02091b6e7f`) fatto **sullo stesso server**:
   devono essere uguali. Se non c'è una prova Linux di quelle impronte, si
   fanno le due prove sul server (codice di prima, codice di A1) e si
   confrontano; diversi = fermarsi, niente ridisegno, avvisare.
3. Una richiesta di prova (cuore 5 km a Levico, corsa) dà lo stesso
   percorso di prima del deploy (stesso `line_key`, stessa lunghezza).
4. Nessuna zona da rifare in questo passo: i tag nuovi servono solo ad A2.
   Le zone vecchie non hanno il segno `quality_tags` e restano a lunghezza.
5. Niente variabili d'ambiente nuove, niente migrazioni.

## A2 — I pesi sul banco (2026-12-12, PR #2301)

Sul Mac, offline. Le zone in cache sono di prima di A1: il banco aggiunge
a ogni grafo, mentre lo legge, i tag `lit`/`sidewalk*` delle sue vie,
presi dalle risposte grezze di Overpass (`zone-tags`: 2,55 milioni di vie
viste, 812 mila con almeno uno dei tag), come fa il motore quando
costruisce una zona. Mediana della lunghezza su vie mai viste 0 %, p95
27 %: lì il fattore vale 1 o, sulle trafficate, conta il marciapiede come
assente.

- **W0t** (tag sì, niente preferito): 78 percorsi su 78 identici a W0.
- Candidati con `prefer=quiet` (W2L con `quiet,lit`), contro W0t:

| | pesi (trafficata, piedi, luce, min, max) | auto mediana | taglio auto dove W0 > 5 % | piedi | buoni (+/−) | somiglianza mediana |
|---|---|---|---|---|---|---|
| W1 | 0,15 · 0,05 · 0,05 · 0,9–1,25 | 6 % → 2 % | 26 % | 50 → 58 % | 36 → 38 (+6 −4) | 0,91 → 0,90 |
| **W2** | **0,3 · 0,1 · 0,1 · 0,8–1,5** (quelli in `quality.py`) | 6 % → 2 % | **31 %** | 50 → 61 % | 36 → **39** (+7 −4) | 0,91 → 0,91 |
| W3 | 0,6 · 0,2 · 0,15 · 0,7–2,0 | 6 % → 3 % | 39 % | 50 → 63 % | 36 → 37 (+6 −5) | 0,91 → 0,92 |
| W2L | W2 + luce | 6 % → 2 % | 35 % | 50 → 60 % | 36 → 39 (+6 −3) | 0,91 → 0,90 |

Per gruppo, W2: Levico auto 21 → 13 %, bici 19 → 11 %, Trento 4 → 0 %,
Caldonazzo 9 → 7 %, città 0 → 0 % (piedi 90 → 98 %).

**La soglia «nessun percorso scende di più di 0,03» non si può tenere**
(deciso dall'agente su delega dell'utente, 2026-12-12): ogni cambio di
costo sposta la ricerca, e i percorsi si muovono nei due versi in egual
misura. Con W2: 14 salgono e 13 scendono di più di 0,03, media −0,002;
diventano buoni 7, smettono 4. La regola nuova guarda l'insieme:
nessuna perdita netta di percorsi buoni, somiglianza mediana entro
−0,01, e i casi peggiori mostrati all'utente a occhio.

**Tempo**, a coppie (W0t e W2 alternati caso per caso nello stesso
processo, Mac fermo, nessuna pausa): mediana per caso ×1,00, p95 ×1,18
(la ricerca prende un'altra strada, a volte più lunga), totale 196 s →
192 s. Le misure di W1–W3 dentro i giri sono state fatte col Mac carico
(emulatore Android) e non valgono per il tempo.

**Proposta**: W2 con «strade tranquille», cioè i pesi già in
`quality.py`, nessuna modifica al motore; la luce resta una preferenza
a parte (aggiunge poco: luce 41 → 42 %). Sei immagini prima/dopo in
`out/TASK-601/pictures-W2/`, compreso il caso peggiore (cerchio 10 km
Caldonazzo, somiglianza 0,90 → 0,80). **Scelta dell'utente**
(2026-12-12): «Sì, W2 e regola nuova». Pesi W2 e regola sull'intero
banco; A2 vero (`RouteRequest.prefer` + `schemas.py`) nel turno del
motore dopo 605 A1, PR unita dall'utente.

Dati: `out/TASK-601/` (`W0t`, `W1`, `W2`, `W3`, `W2L` `.jsonl`,
`compare-*.txt`, `balance-A2.txt`, `paired-time.txt`, `zone_tags.json`).

## Passo del server: zone coi tag (prima di accendere B)

Lo fa il Coordinatore, con uno script di passo e il sì dell'utente.
**Nessun codice nuovo nel repo.** Dal 2026-12-10 (A1) il motore tiene
`lit` e `sidewalk*` sugli archi quando costruisce una zona, e segna il
grafo `quality_tags`. `zone_extract.py` passa a OSMnx tutti i tag delle
vie dell'estratto: `osmium tags-filter … w/highway` tiene l'oggetto
intero. Basta quindi rifare le zone col metodo di TASK-421 (`DEPLOY.md`
F.15): cartella a parte, scambio per nome, zone all'ombra spostate da
parte. Si usa lo stesso estratto del 2026-09-30, per non cambiare i dati
OSM sotto i percorsi.

**Prima.** Il server deve avere il `main` col motore di A1 (impronta
331db626ec74 o successiva, passo 52). L'immagine `shaperoute-prefetch`
va rifatta sopra quell'API: senza, le zone escono senza tag. Il passo
non si fa mai mentre girano `draw_examples` o `phone_zone_api`.

**Quali zone.** Quelle a piedi delle 53 città di «Explore», come
TASK-421: `--preset italy --preset featured Rovereto`. Poi quelle in bici
delle città italiane che ne hanno già una. Le circa 400 zone a piedi
fuori da «Explore» restano senza tag: lì `prefer` pesa ogni strada a
lunghezza, niente si rompe.

**Dimensioni attese**, misurate sul Mac aggiungendo i tag in memoria
alle zone della cache:

| zona | GraphML | pickle | zona del telefono | archi con un tag |
|---|---|---|---|---|
| piedi Levico | 15,1 → 15,3 MB | 7,1 → 7,1 MB | 2,72 → 2,73 MB | 15 % |
| piedi Trento | 37,4 → 38,2 MB | 16,4 → 16,6 MB | 6,03 → 6,07 MB | 25 % |
| piedi Milano | 144,6 → 148,5 MB | 59,9 → 61,2 MB | 20,5 → 20,7 MB | 30 % |
| bici Trento | 63,7 → 65,0 MB | 27,4 → 27,7 MB | 10,0 → 10,1 MB | 26 % |
| bici Milano | 250,6 → 258,0 MB | 95,0 → 97,2 MB | 32,8 → 33,2 MB | 31 % |

In tutto: GraphML +2–3 %, pickle +1–2 %, zone del telefono +1 %. Spazio
libero come TASK-421: circa 15 GB per le zone a piedi nuove, più le
vecchie tenute da parte. osmium vuole `--memory 5g`, un container per
volta. Tempo: circa 85 s per zona a piedi, poco più di un'ora per le 53.

**I comandi**, uno per volta dal Mac. Gli script sono in
`out/TASK-601/` del checkout principale, provati sul Mac il 2026-12-12.

1. Copia e spazio: `backup.sh now`, `df -h /`, `du -sh data/cache`.
   Controllo dell'immagine:

   ```bash
   ssh root@188.245.9.220 'docker run --rm shaperoute-prefetch python -c "from route_engine.networks.quality_tags import TAGGED; print(TAGGED)"'
   ```

   Deve stampare `quality_tags`; un errore vuol dire immagine vecchia.

2. Le zone a piedi in una cartella a parte:

   ```bash
   ssh root@188.245.9.220 'cd /root/shaperoute/data && mkdir -p cache-task601 && cp cache/names_*.json cache-task601/ && ls cache-task601 | wc -l'
   ```

   ```bash
   ssh -f root@188.245.9.220 'cd /root/shaperoute && (setsid nohup docker run --rm --memory 5g --env-file deploy/.env -v /root/shaperoute/data/cache-task601:/app/data/cache -v /srv/shaperoute/extracts:/extracts shaperoute-prefetch python -m shaperoute_api.prefetch_zones --preset italy --preset featured Rovereto --extract /extracts/italy-260930-highways.osm.pbf --cache-dir /app/data/cache > data/prefetch-task601.log 2>&1 &)'
   ```

   Il log deve finire con «missing» a 0. Le città estere di `featured`
   vengono da Overpass, come nel 2026-11.

3. Le zone in bici. Prima l'elenco di quelle che il server ha già (la
   prova a vuoto le dice «ready»):

   ```bash
   ssh root@188.245.9.220 'cd /root/shaperoute && docker run --rm --env-file deploy/.env -v /root/shaperoute/data/cache:/app/data/cache shaperoute-prefetch python -m shaperoute_api.prefetch_zones --activity cycling --preset italy --dry-run --cache-dir /app/data/cache | grep ready'
   ```

   Poi solo quelle città, nella stessa cartella a parte (CITTÀ = i nomi
   «ready»):

   ```bash
   ssh -f root@188.245.9.220 'cd /root/shaperoute && (setsid nohup docker run --rm --memory 5g --env-file deploy/.env -v /root/shaperoute/data/cache-task601:/app/data/cache -v /srv/shaperoute/extracts:/extracts shaperoute-prefetch python -m shaperoute_api.prefetch_zones --activity cycling --extract /extracts/italy-260930-highways.osm.pbf --cache-dir /app/data/cache CITTÀ > data/prefetch-task601-bike.log 2>&1 &)'
   ```

4. **Controllo dei tag** sulle zone nuove, prima dello scambio. Ogni riga
   deve dire `quality_tags: true` e percentuali vicine alla tabella:

   ```bash
   ssh root@188.245.9.220 'docker run --rm -i --network none -v /root/shaperoute/data/cache-task601:/c shaperoute-prefetch python - /c' < out/TASK-601/zone_tag_check.py
   ```

5. **Stessi percorsi, prima dello scambio.** Per Trento, Levico, Milano
   (a piedi) e Trento (in bici) servono i nomi delle zone nuove che hanno
   un file con lo stesso nome in `cache/`. Le vecchie si collegano (hard
   link, niente spazio) in una cartella a sé. Lo script disegna 3 forme
   a piedi o 2 in bici al centro di ogni zona, con `prefer` vuoto e senza
   rete, e stampa un hash dei punti:

   ```bash
   ssh root@188.245.9.220 'cd /root/shaperoute/data && mkdir -p cache-old601 && cp cache/names_*.json cache-old601/ && for z in ZONE…; do ln cache/${z%.graphml}.graphml cache/${z%.graphml}.pickle cache-old601/ 2>/dev/null; done; ls cache-old601 | wc -l'
   ```

   ```bash
   ssh root@188.245.9.220 'docker run --rm -i --network none -v /root/shaperoute/data/cache-old601:/c shaperoute-prefetch python - /c ZONE…' < out/TASK-601/zone_routes.py > out/TASK-601/server-routes-old.txt
   ```

   ```bash
   ssh root@188.245.9.220 'docker run --rm -i --network none -v /root/shaperoute/data/cache-task601:/c shaperoute-prefetch python - /c ZONE…' < out/TASK-601/zone_routes.py > out/TASK-601/server-routes-new.txt
   ```

   ```bash
   diff <(sed 's/ #.*//' out/TASK-601/server-routes-old.txt) <(sed 's/ #.*//' out/TASK-601/server-routes-new.txt) && echo SAME
   ```

   Deve dire `SAME`. Una differenza ferma il passo: niente scambio.
   Sul Mac, Levico coi tag e senza ha dato gli stessi tre hash.

6. **Scambio per nome**, come TASK-421 punto 3. Ogni `foot_*` e `bike_*`
   nuova entra in `cache/`; la vecchia con lo stesso nome (graphml,
   pickle, `.zone.json.gz`) va in `cache/before-task601/` col suffisso
   `.old`.

7. **Zone all'ombra**, prima a vuoto e poi con `--apply`, una rete per
   volta. Lo script è la copia di quello di TASK-421 con `--network` e la
   cartella `before-task601`:

   ```bash
   ssh root@188.245.9.220 'python3 - /root/shaperoute/data/cache --network foot --new-after ORA_DEL_PUNTO_2' < out/TASK-601/zone_shadows.py
   ```

   Lo stesso con `--network bike`, poi entrambi con `--apply`. Non serve
   riavviare: `covering_path` rilegge il disco a ogni richiesta.

8. **Zone del telefono**: `phone_zone_api`, come TASK-421 punto 5,
   riscrive i `.zone.json.gz` più vecchi del loro grafo. Le zone rifatte
   pesano circa l'1 % in più, e i telefoni le riscaricano una volta.
   Gli esempi (`draw_examples`) **non** vanno ridisegnati: l'impronta del
   motore non cambia, e il punto 5 prova che i percorsi restano uguali.

9. **Dopo**: nel log dell'API una richiesta a Trento dice «graph from
   disk (foot_…)» con il nome nuovo; `du -sh data/cache`. Dopo una
   settimana buona: `rm -r data/cache/before-task601 data/cache-task601
   data/cache-old601`.

**Rollback**: `mv data/cache/before-task601/* data/cache/`, togliendo il
suffisso `.old`; poi `docker compose restart api`.

Finché le zone non sono rifatte, una richiesta con `prefer` pesa ogni
strada a lunghezza, perché il grafo non ha il segno: niente si rompe, la
preferenza non ha effetto. Per questo il passo viene **prima**
dell'accensione di B.

## B1 — `prefer` nel contratto (2026-12-17, PR #2355)

Via del Coordinatore (fork 7) il 2026-12-17 alla lista dei file, più
`route-engine/tests/test_contract.py` e `test_contract_anchored.py`
(solo `PREFER` negli insiemi delle fixture vecchie). Scelte tecniche:
ADR-0467 punto 9.

- `RouteRequest.prefer` (tupla ordinata, vuota di default) e
  `RouteRequestBody.prefer` (lista, al più 2 voci); `ShapeJob.of_request`
  la porta al job, `plan_route` usa quella della richiesta se il suo
  parametro non è dato. Valori sconosciuti: `422 invalid_request` con
  «prefer takes only: lit, quiet», mai il valore mandato.
- `route_store`: la chiave prende `prefer` solo se non vuota (nomi dei
  file di sempre invariati, provato contro la formula di prima); con
  `prefer` il percorso è tenuto a parte. `route_archive`: con `prefer`
  non tiene né risponde (nessuna colonna, nessuna migrazione).
- Fuori da B1 (parte B): tipi condivisi, app, AI, foto, disegni ancorati.
- **Prova stesse rotte (Mac)**: 9 hash uguali a `0b00925addc1` (main);
  `SAME_ROUTES_AS` motore `49a3e9ee2993` → `0b00925addc1`, nuoto
  `b96773a566ad` → `73b653bb3dc1`, pagaia `0eb31ad6aeed` →
  `3321a6b785ab`. Nessun ridisegno. `engine.zip` ricostruito per ultimo.
- **Ordine col server** (condizione del Coordinatore): la PR entra in
  `main` **solo dopo il passo 52**, perché cambia impronta e `engine.zip`.
  La unisce l'utente quando il Coordinatore glielo dice.
- Sul server, dopo il deploy: `engine_fingerprint()` deve dare ancora la
  catena di `SAME_ROUTES_AS` (in fondo `8a02091b6e7f`), e la prova stesse
  rotte va rifatta su Linux come in «A1 — Cosa deve controllare il passo
  del server», punto 2.

## Dove si riparte (2026-12-17)

La sessione di A0–A2 è chiusa; il prossimo parte da qui, non dalla chat.

- **Fatto**: A0 (#2262), A1 (#2268, unita dall'utente), banco A2
  (#2301). L'utente il 2026-12-12 ha scelto i pesi W2 (quelli già in
  `quality.py`) e la regola sull'intero banco: nessun codice per i pesi.
- **B1**: PR #2355 (sezione qui sopra), pronta; entra dopo il passo 52,
  la unisce l'utente.
- **Passo del server «zone coi tag»**: sezione qui sopra, definitiva.
  Lo fa il Coordinatore dopo il passo 52, con un sì a parte
  dell'utente, prima di accendere B.
- **Dopo**: B (app, AI, testi dell'utente), C (parchi), D (rimandata
  dall'utente il 2026-12-10).
- Dati e script: `out/TASK-601/` del checkout principale.

## Criteri di accettazione della parte 0

- [x] Mappa dei pesi e dei tag di oggi, per sport.
- [x] Conteggio dei tag dalla cache, offline.
- [x] Piano di misura: banco, numeri di qualità, soglie della forma, tempo.
- [x] File del motore occupati.
- [x] Bozza di ADR-0467 in `DECISIONS.md`.
- [x] Risposte dell'utente alle domande 1–4 (2026-12-10).
- [x] Via del Coordinatore per la parte A0 (2026-12-10).

## Registro

- **2026-12-17**: B1 nella PR #2355 (via del Coordinatore, prova stesse
  rotte sul Mac: 9 percorsi uguali; rilettura indipendente senza difetti);
  merge dopo il passo 52.
- **2026-12-16**: sessione chiusa; «Dove si riparte» scritto, B1
  aspetta il turno motore dopo 605 A1.
- **2026-12-12**: sezione «Passo del server: zone coi tag» definitiva,
  coi comandi, le dimensioni misurate sul Mac e gli script
  `out/TASK-601/zone_tag_check.py`, `zone_routes.py`, `zone_shadows.py`.
- **2026-12-12**: l'utente sceglie W2 e la regola sull'intero banco;
  banco A2 in main (#2301, 3090c2c4).
- **2026-12-12**: A2 misurata (PR #2301, solo il banco): W2 proposta,
  soglia per percorso sostituita da quella d'insieme; scelta dei pesi
  chiesta all'utente.
- **2026-12-10**: #2268 unita dall'utente (06:26Z, `9962ca0a`): A1 in
  `main`, spenta. Resta il passo del server (controlli in «A1 — Cosa deve
  controllare il passo del server»), poi A2.
- **2026-12-10**: A1 nella PR #2268 (bozza → pronta). Ok del Coordinatore a
  `optimizer.py`, `nearby_starts.py`, `networks/quality_tags.py` e alle sei
  condizioni, ognuna con una prova; `prefer` tolto da `RouteRequest` (il
  contratto dell'API resta com'è); prova degli stessi percorsi e
  `engine.zip` sul turno dato dal Coordinatore. La unisce l'utente, dopo
  l'OTA 43.
- **2026-12-10**: conta di D0 sul server: 2 persone, 0 tratti con 5; D1–D2
  rinviate dall'utente («Sì, rimandiamo»). #2262 armata dal Coordinatore.
- **2026-12-10**: A0 nella PR #2262 (W0 misurata, 78 casi); D0: paragrafo della
  privacy, interruttore e base giuridica approvati; conta sul server al
  Coordinatore.
- **2026-12-10**: risposte 1–4 dell'utente, parte 0 chiusa; parte D (corse di MuW) nel piano.
- **2026-12-09**: parte 0 scritta sul branch `docs/TASK-601-part-0`
  (nessun codice). Conteggio dei tag su 6 zone dalla cache del Mac.
