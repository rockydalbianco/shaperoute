# TASK-347 — Il disegno libero ancorato alle strade: map matching per tratto, confronto e punteggio, strumenti da professionista, guide

**Stato**: Proposta approvata · 2026-10-30 · le cinque scelte di prodotto
fatte dall'utente lo stesso giorno (§«Scelte di prodotto»); i documenti
in `main`; le parti partono una alla volta, ognuna nella sua sessione:
**parte A fatta** (branch `feat/TASK-347-a-engine-anchored`, §«Esito»),
**B in `main`** (#1389, 2026-11-22), C divisa in C1, C2 e C3 (testi
approvati dall'utente il 2026-11-22)
**Prova sul telefono** (il disegno a mano agganciato alle strade, C1–C3b): fatta dall'utente il 2026-11-26, prova generale sull'OTA 25: «ok».
**Fase**: 5 · **Branch**: `docs/TASK-347-pro-freehand` (documenti); le
parti `feat/TASK-347-a-engine-anchored` e così via
**Dipende da**: TASK-331 (a mano solo sulla mappa, in `main`), TASK-214
(il motore sul telefono), TASK-072/084 (il contorno da una foto),
TASK-282 (il percorso dove la figura è stata messa: lo assorbe)
**ADR**: ADR-0300 (proposto). Numeri dal Coordinatore il 2026-10-30

## Obiettivo

Chi disegna a mano libera sulla mappa vede il tratto **seguire da solo
strade e sentieri reali**, tratto per tratto, mentre disegna: il dito
impreciso viene corretto subito, non 7–50 secondi dopo «Draw route». Il
disegno originale resta visibile come fantasma sotto il percorso, un
punteggio dice quanto le strade lo seguono e un colore dice dove la
correzione è stata forte. Attorno, gli strumenti di un editor: magnete
regolabile, penna a punti su strada, nodi, ruota, righello, guide da
immagine, cronologia completa, bozza automatica, informazioni in tempo
reale ed esportazione.

## Contesto

Richiesta dell'utente del 2026-10-30, dopo la prova del TASK-331 sul
telefono: «Nell'app Expo/React Native devo migliorare la sezione di
disegno libero sulla mappa per la GPS Art. Oggi funziona ma non è
professionale. Obiettivo: l'utente disegna a mano libera e il tracciato
segue automaticamente strade e sentieri reali, correggendo da solo le
imprecisioni del dito», con sei capitoli (disegno fluido, map matching,
confronto, strumenti, informazioni, salvataggio) e cinque fasi, con una
fermata dopo ognuna.

### Com'è oggi (dal codice)

- Si disegna nella pagina della mappa (`map/mapPage.ts`, MapLibre in una
  WebView): con «Draw» i gesti di MapLibre sono spenti, la mappa è ferma, la
  pagina disegna l'inchiostro come linea GeoJSON ogni 3 px sulla GPU, senza
  passare dal ponte durante il tratto; al sollevamento la linea va all'app
  (`drawn`). Già fluido.
- `mapdraw/drawing.ts` semplifica (Douglas-Peucker all'1% della
  grandezza), chiude la prima linea entro il 15% o la tiene aperta, appende
  le linee dopo come dettagli; `tools.ts` ha gomma a pezzi, linea a tocchi,
  piega; `useMapCanvas.ts` stato, Undo/Redo, Clear all, richiesta. Niente
  smoothing. **Nessun aggancio alle strade mentre si disegna.**
- «Draw route» manda un `ImageRouteRequest` al motore: sul telefono
  (Pyodide, TASK-214) se c'è la zona scaricata attorno alla partenza (6 km)
  e il percorso è ≤ 8 km a piedi / 30 in bici, altrimenti al server.
- Il motore (`ROUTE_ENGINE.md` §4–5) aggancia con zone e corridoio, poi
  **cerca**: ruota (±15°, fino a ±45°), riscala (0,4–1,1), sposta la
  partenza fino a 500 m (2 km lontano), 20 tracciamenti più 10 inclinati.
  Somiglianza = media armonica di copertura e precisione entro il 2% del
  perimetro, −0,10 per punta mancata; Hausdorff e Fréchet provate e
  scartate. C'è già `--no-optimize` (un tracciamento nel piazzamento
  iniziale, TASK-017), solo da riga di comando; una linea aperta si
  pianifica come andata e ritorno (TASK-040/041).
- Tempi misurati: un cuore da 5 km ≈ 7,7 s sul telefono (2026-10-29),
  pochi secondi sul server; 21 km fino a 50 s sul server. Sono i tempi
  della ricerca intera; un tracciamento solo ne è una frazione (da misurare
  nella parte A).
- `RouteResult` porta `points`, `distance_m`, `similarity`, `warnings`,
  `alternatives`, `try_km`; **non** la forma come piazzata, quindi l'app
  non può disegnare il fantasma e la figura sparisce quando arriva il
  percorso. Niente dislivello, niente tempo.
- Lo stato del disegno vive in memoria e si perde chiudendo l'app.
- Dipendenze: WebView + MapLibre; **non** ci sono `react-native-skia`,
  `react-native-gesture-handler`, `react-native-reanimated`, `expo-haptics`,
  `react-native-svg`. L'impronta iOS deve restare `83793e26` fino alla
  prossima build nativa: ogni nativo nuovo va a quella build.
- L'API rifiuta i campi sconosciuti (`extra="forbid"`): un campo nuovo
  nella richiesta si manda solo a un server che lo conosce.

### Cosa non va

1. La verità arriva solo alla fine, e tardi.
2. Il motore sposta, ruota e riscala la figura: giusto per «un cuore da
   5 km vicino a casa», sbagliato per «l'ho disegnato qui» (TASK-282).
3. Nessun confronto disegno/percorso sulla mappa; la somiglianza è un
   numero sulle tessere, senza dire dove.
4. Tratto grezzo: niente smoothing, i limiti di punti arrivano presto.
5. Strumenti a metà: mancano magnete, nodi, ruota col dito, righello,
   blocco mappa, guida da immagine, bozza, dislivello e tempo.
6. Il motore sul telefono copre 6 km attorno alla partenza e ≤ 8 km.
7. Logica sparsa: `useMapCanvas` fa tutto, la pagina ripete in JS la piega.
8. Attesa muta durante il calcolo.

### Perché non un servizio esterno di map matching

OSRM `/match`, Valhalla `trace_route`, Mapbox Map Matching e GraphHopper
Map Matching sono modelli di Markov nascosti per **tracce GPS vere**
(punti con orario, errore 10–50 m): cercano la sequenza di strade più
probabile per un veicolo, tagliano punte e anse, non ripassano un tratto
apposta. Un dito a zoom 13 sbaglia di 50–150 m e vuole «la strada che
disegna questa forma»: è ciò che il nostro motore fa già (zone,
corridoio, speroni potati, tratti ripassati, punte), misurato su sette
città. Mapbox vuole una chiave nell'app (un segreto) e costa a richiesta;
Valhalla/OSRM/GraphHopper vogliono un servizio nuovo sul server con grafi
in RAM, quando i nostri grafi e le zone sono già lì; tutti vogliono la
rete, contro l'offline del motore sul telefono. **Il map matching è una
modalità «ancorata» del nostro motore.**

## Architettura proposta

**Principio.** La figura resta dove e come il dito l'ha messa: il motore
non cerca, aggancia. Il percorso finale è la concatenazione dei tratti
agganciati, chiusa dove il disegno è chiuso. La ricerca di oggi («free»)
resta per forme del catalogo, parole e chi vuole una forma «vicino a casa».

**Contratto** (`packages/shared-types`, tutto opzionale):
`ImageRouteRequest.placement?: "free" | "anchored"` (default `free`);
`ImageRouteRequest.fit?: number` in [0, 1], la forza del magnete (0 =
fedele al disegno: fascia e zone strette; 1 = tutto su strada: fascia
larga, come oggi); `RouteResult.placed_outline?: LatLon[][]` (la forma
come piazzata, per il fantasma, anche in `free`); nuovo `POST
/stroke-matches` `{activity, fit, line, from?}` → `{points, off_roads,
away_m[]}`, sincrono e piccolo: un tratto aperto agganciato che parte dal
nodo di `from` (la fine del tratto prima). Mandati solo dopo una sonda del
server (come `GET /feedback`, TASK-308).

**Motore.** `snap_stroke(line, graph, fit, start_node)`: zone + corridoio
su una polilinea aperta, senza chiusura né ricerca; per punto la distanza
dal percorso e `off_roads` quando la distanza media punto→nodo supera la
soglia che oggi dà il warning. `plan_route(optimize=False)` con `fit` e il
piazzamento in uscita; `anchored` sull'intero disegno chiude il giro e
valida la distanza senza riscalare. Tutto da riga di comando (`--anchored`,
`--fit`, `--stroke`), test deterministici sui grafi in cache di Trento.

**Dove gira e quanto ci mette** (richiesta del Coordinatore). Il tratto si
aggancia **prima sul telefono** (TASK-214: `phoneEngine` con una chiamata
nuova `match`, sulla zona già scaricata attorno alla partenza o, per un
disegno lontano, sulla zona del posto chiesta a `/phone-zones` come fa
TASK-334), **poi sul server** come oggi. Stima: un tracciamento solo invece
di 20–30, quindi sotto il secondo sul telefono per tratti di qualche km;
**da misurare nella parte A** col banco di TASK-335 (`out/TASK-335/`): se
supera ~1,5 s, server prima e telefono dopo, come per i percorsi lunghi.
Senza zona e senza rete il tratto resta fantasma e si aggancia alla prima
occasione.

**App** (`apps/mobile/src/mapdraw`). Il tratto resta nella pagina della
mappa: Skia e gesture-handler sono nativi (build successiva) e un livello
sopra la WebView passerebbe dal ponte, con ritardo. Moduli nuovi, logica
fuori dalla UI: `strokes.ts` (ricampionamento a passo fisso in metri,
Catmull-Rom o Chaikin, Douglas-Peucker all'1%; la stessa funzione nella
pagina per l'anteprima); `matching.ts` + `useMapMatching.ts` (al
sollevamento, debounce 300 ms, cache per punti+fit+attività, abort, stato
`pending | matched | off_roads | failed`, fallback); `history.ts` (pila di
stati immutabili con l'etichetta dello strumento, Undo/Redo/«torna a», al
posto di `Step put/swap`); `fidelity.ts` (distanza per punto fantasma →
percorso, soglia per «correzione forte»; il numero 0–100 è la
`similarity` del motore × 100); `useMapCanvas.ts` ridotto a composizione.
Pagina: fantasma (sottile, semitrasparente), percorso agganciato (giallo),
tratti corretti forte (terzo colore dai token), «Snapping…» discreto.

**Flusso di un tratto.** Dito su → smoothing + semplificazione → il tratto
entra come fantasma → aggancio (telefono, server) con «Snapping…» → il
tratto agganciato lo sostituisce come percorso, i punti lontani si
colorano, il punteggio si aggiorna; il tratto dopo parte dal nodo finale
di questo, così i tratti si collegano lungo le strade da soli. «Draw
route» = `anchored` sull'intero disegno (chiusura, distanza, GPX, Start),
col fantasma ancora sulla mappa.

**Casi difficili.** Zona senza strade → `off_roads`: il tratto resta
fantasma con un avviso e il nodo più vicino segnato. Aggancio fallito →
routing fra i vertici della semplificazione (`nearest_nodes` + percorso di
costo minimo), tratto segnato «approssimato». Tratto lungo → spezzato ogni
N km e concatenato.

**Confronto e punteggio.** Fantasma, percorso, terzo colore oltre la
soglia; punteggio = somiglianza del motore, spiegata come «quanto le strade
seguono il tuo disegno», sotto la mappa; non nei post (TASK-241).

## Le parti

- **A — Motore e API**: `snap_stroke`, `fit`, `placed_outline`,
  `placement`, `POST /stroke-matches`, test sui grafi di Trento, misura dei
  tempi (server e telefono col banco di TASK-335). `ROUTE_ENGINE.md`,
  `API.md`.
- **B — Telefono**: `match` in `phoneEngine`, la zona del posto per un
  disegno lontano, fallback al server.
- **C — App, fase 2 dell'utente**: `strokes.ts`, `matching.ts` +
  `useMapMatching`, `fidelity.ts`, `history.ts`, i tre livelli sulla
  mappa, «Snapping…», punteggio, «Draw route» ancorato. Server aggiornato
  col sì dell'utente prima dell'OTA (la sonda copre l'app più vecchia).
- **D — Strumenti, fase 3**: magnete (slider di `fit`, re-match del tratto
  corrente); penna a punti con percorso su strada fra i punti («Line» +
  match); nodi: trascina/inserisci/elimina un vertice **del tratto
  disegnato** → re-match di quel tratto; seleziona tutto / sposta / ruota
  (due dita) / ridimensiona con re-match alla fine; righello; blocco
  mappa; cronologia completa con «torna a».
- **E — Forme e guide, fase 4**: le tessere di oggi (forme, immagini
  pronte, foto → contorno) mandate `anchored`; **livello guida**: PNG/JPEG
  (e SVG caricato come immagine dalla pagina, senza librerie)
  semitrasparente sulla mappa, opacità, posizione e scala; «adatta alle
  strade» = il contorno già tracciato dal motore (`POST /image-outlines`,
  TASK-072/084, coi pezzi di TASK-297) mandato `anchored`.
- **F — Informazioni, bozza, esportazione, fase 5**: km (c'è), tempo per
  sport (passo medio dalle corse salvate o un default), punteggio; avviso
  «qui non c'è una strada percorribile» (`off_roads`: la rete pedonale e
  bici esclude già superstrade e vietate); bozza automatica (`draft.ts` su
  `expo-file-system`, ripresa all'apertura, anche offline); GPX, Start,
  condivisione e pubblicazione ci sono già; anteprima immagine dalla
  condivisione (TASK-231).
- **G — Dislivello e profilo altimetrico, nella fase 5** (scelta
  dell'utente: «Subito»): le quote vengono dalle **tegole del terreno di
  AWS** (Terrarium, circa 30 m, gratuite e senza chiave), le stesse che la
  mappa 3D usa già (TASK-264, ADR-0232). Il server le scarica una volta e
  le tiene in cache sul Volume (`data/cache/terrain/`, qualche decina di
  KB a tegola), le decodifica con Pillow (già nel motore) e misura un
  percorso campionato ogni 20–30 m: quota per punto, lisciata (mediana su
  finestra) e con isteresi di 3 m per non contare il rumore; dislivello in
  salita e in discesa; profilo decimato a ~100 punti. Contratto,
  opzionale: `RouteResult.elevation { gain_m, loss_m, profile:
  [along_m, m][] }` e `POST /elevations` per le linee mentre si disegna
  (dopo ogni tratto agganciato, con debounce e cache per tratto); il GPX
  esportato ha `<ele>`. Nel motore una funzione pura
  `elevation_profile(points, tiles)` con test su tegole salvate; la rete
  la fa l'API, non il motore. **Senza rete niente quote** («—» nella
  barra): le tegole non sono nelle zone del telefono; se servirà offline,
  si aggiungeranno alle zone, a parte.
  **Spazio sul server** (condizione del Coordinatore, 2026-10-30: il
  Volume ha 12 GB liberi, all'82%): si usa lo zoom 12, dove una tegola
  copre circa 10 × 7 km alle nostre latitudini con un pixel di 25–30 m,
  quanto basta per campionare ogni 20–30 m; una tegola PNG pesa 20–60 KB
  (le montagne di più, fino a ~100 KB). Un percorso da 5 km tocca 1–4
  tegole (0,1–0,2 MB), una città 25–50 (1–3 MB), le zone italiane
  servite oggi qualche decina di MB. Le tegole si scaricano solo quando
  un percorso le tocca, in `data/cache/terrain/12/{x}/{y}.png` sul
  Volume, come i grafi. **Tetto: 1 GB** (≈ 25 000 tegole, ≈ 2 milioni di
  km², più di quanto si userà mai): superato, la pulizia toglie le meno
  usate di recente (per data d'ultimo uso) fino a tornare sotto, a ogni
  scrittura e in una passata notturna; e se il Volume scende sotto 2 GB
  liberi la tegola si usa in memoria e non si salva. Se il Volume non
  bastasse, la stessa cache va su `/` (57 GB) cambiando una sola
  variabile (`TERRAIN_CACHE_DIR`). Lo zoom 13 raddoppierebbe la
  risoluzione per quattro volte lo spazio: non serve.

Dopo, alla build nativa successiva: feedback aptico (`expo-haptics`) e,
se mai servisse, Skia.

## Scelte di prodotto

Da fare all'utente **una per volta**, in quest'ordine, ognuna con la
proposta pronta:

1. **L'aggancio col nostro motore** (modalità ancorata, per tratto) e non
   con Mapbox/Valhalla/OSRM/GraphHopper. Proposta: sì. **Scelta
   dell'utente, 2026-10-30: «Sì, motore nostro».**
2. **Il tratto nella pagina della mappa**, niente Skia/gesture-handler/
   haptics fino alla build successiva. Proposta: sì. **Scelta
   dell'utente, 2026-10-30: «Sì, nella pagina».**
3. **Il punteggio = somiglianza del motore**, 0–100%, sotto la mappa mentre
   si disegna, non nei post. Proposta: sì. **Scelta dell'utente,
   2026-10-30: «Sì, così».**
4. **Dislivello e profilo** come parte a sé (G), dopo le altre. Proposta:
   sì; fino ad allora km, tempo e punteggio. **Scelta dell'utente,
   2026-10-30: «Subito»**: dislivello e profilo già nella fase 5, dalle
   tegole del terreno sul server (parte G, sotto).
5. **Tre campi opzionali nel contratto e un endpoint nuovo**, con la sonda
   per il server vecchio; il server si aggiorna col sì dell'utente prima
   dell'OTA. Proposta: sì. **Scelta dell'utente, 2026-10-30: «Sì,
   così»** (con la parte G sono due endpoint: `/stroke-matches` e
   `/elevations`).

Tutte e cinque fatte il 2026-10-30, una per volta, in questa sessione.

## Criteri di accettazione (proposta)

- [ ] Documenti in `main`: questo file, ADR-0300, la riga in `INDEX.md`,
      la voce in `STATUS.md`.
- [x] Le cinque scelte fatte dall'utente, registrate qui e in ADR-0300
      (2026-10-30).
- [ ] Le parti A–G con i loro file, pronte a partire una alla volta.

## File toccati

```
docs/DECISIONS.md (ADR-0300)
docs/INDEX.md (una riga)
docs/STATUS.md (righe nuove)
docs/tasks/TASK-347.md
```

Le parti elencano i propri. **Parte A** (fatta: nessun file del motore di
prima toccato, condizione del Coordinatore sull'impronta):

```
services/route-engine/route_engine/anchored.py          (nuovo)
services/route-engine/route_engine/stroke_match.py      (nuovo)
services/route-engine/tests/test_anchored.py            (nuovo)
services/route-engine/tests/test_stroke_match.py        (nuovo)
services/route-engine/tests/test_contract_anchored.py   (nuovo)
services/api/shaperoute_api/stroke_matches.py           (nuovo)
services/api/shaperoute_api/stroke_matches_api.py       (nuovo)
services/api/shaperoute_api/schemas.py, images.py, app.py, jobs.py,
    on_phone.py, route_store.py, route_archive.py
services/api/tests/test_stroke_matches.py, test_anchored_requests.py,
    test_anchored_fingerprint.py                        (nuovi)
services/api/tests/test_contract.py, test_routes.py, test_request_log.py,
    test_better_distance.py, test_rotation.py
packages/shared-types/src/index.ts, test/contract.test.ts,
    test/strokeMatch.test.ts (nuovo), fixtures/*-anchored.json e
    stroke-match*.json (nuove)
apps/mobile/assets/engine/engine.zip                    (rifatto)
docs/ROUTE_ENGINE.md, docs/API.md, docs/DECISIONS.md, docs/STATUS.md,
    docs/INDEX.md, docs/tasks/TASK-347.md
```

Le altre: B `apps/mobile/src/engine/`; C–F `apps/mobile/src/mapdraw/`,
`apps/mobile/src/map/mapPage.ts`, `messages.ts`, `MapView.tsx`, `App.tsx`
(poche righe), `i18n/`, `UI.md`.

## Fuori scope

- **Modificare i nodi della traccia vera** (il percorso registrato o
  calcolato): non è in nessun task. TASK-346 (#655) non ha nodi: l'utente ha
  scelto «Traccia dov'è» e scartato «Trascinare il percorso» (precisazione
  del Coordinatore, 2026-10-30; in `DECISIONS.md` in fondo). Qui si
  modificano i tratti **disegnati** e si riaggancia; non si tocca una
  traccia corsa.
- Un servizio esterno di map matching, per le ragioni sopra.
- Dipendenze native (Skia, gesture-handler, haptics, svg): alla build
  successiva, se mai.
- Un modello del terreno scaricato intero sul server o sul telefono: le
  quote si leggono dalle tegole, per zona, in cache (parte G).
- Pubblicare il punteggio nei post (TASK-241 lo ha tolto).

## Esito

### Parte A — motore ancorato e API (2026-10-30)

Branch `feat/TASK-347-a-engine-anchored`. Quel che c'è e come, in
`ROUTE_ENGINE.md` §4 «Il disegno ancorato e i tratti» e `API.md` «Stroke
matches»; le scelte in `DECISIONS.md`, ADR-0300 «Aggiunta — parte A».

- **Il motore non cambia**: la modalità ancorata sta in due moduli nuovi
  (`stroke_match.py`, `anchored.py`), esclusi dall'impronta del motore
  dell'API (`route_store.ANCHORED_ONLY`); l'impronta resta `abaea5bb82b3`
  su `main` e sul branch (`services/api/tests/test_anchored_fingerprint.py`
  lo tiene così), e gli esempi tenuti sul server restano validi. Per
  questo `placement`, `fit` e `placed_outline` sono campi dell'API
  (`AnchoredRouteRequest`, `ImageRequest`, `RouteResultBody`) e la riga di
  comando è `python -m route_engine.anchored`.
- **`engine.zip`** rifatto (i due moduli e `stroke_matches.py`, senza
  FastAPI, per `on_phone.match_json`); impronta iOS su copia pulita
  (`npm ci`, `APP_VARIANT=production`): `83793e26fc0da7cdc7d8c7f7b1b7ad09e6f823b3`,
  invariata.
- **Test**: motore 1735 verdi e uno rosso che è rosso anche su `main` nel
  venv locale (`test_first_placement[levico heart 1000]`, l'impronta della
  ricerca di prima; verde in CI, non c'entra col task); API: i file
  toccati e quelli nuovi verdi (la suite intera in CI); `shared-types`
  tipi e test verdi; ruff, black, tsc, Prettier verdi.

**Tempi.** Tratti disegnati lungo strade vere di Trento (un punto ogni
60 m, rumore fino a 30 m: `out/TASK-347/` nelle note della sessione), zona
di Trento in cache, un tratto per richiesta come fa l'app, mediane di 3.
«A freddo» è il primo aggancio su un ritaglio nuovo (paga i campioni del
grafo), «a caldo» il secondo sullo stesso ritaglio.

| Tratto | punti | ritaglio (nodi) | server a freddo, fit 1 / 0 | server a caldo | Pyodide sul Mac a freddo, fit 1 / 0 | Pyodide a caldo |
|---|---|---|---|---|---|---|
| 1,3 km | 24 | 2121 | 0,36 / 0,30 s | 0,03 s | 0,20 / 0,47 s | 0,02 s |
| 3,7 km | 62 | 3620 | 0,57 / 0,44 s | 0,06 s | 0,56 / 0,56 s | 0,07 s |
| 4,0 km | 67 | 5338 | 0,66 / 0,30 s | 0,07 s | 1,15 / 1,12 s | 0,14 s |

Il ritaglio della zona costa 0,08 s sul server e 0,03–0,24 s in Pyodide; la
prima lettura della zona del telefono (2,7 MB, gzip) 0,9 s a Mac libero,
5,3 s in questa misura. **Queste misure sono con il Mac saturo** (load
average 40–50: altre sessioni con `npm ci`, un simulatore e una VM); a Mac
libero, prima, il server a freddo faceva **0,06 / 0,18 / 0,29 s** per gli
stessi tre tratti e il ritaglio 0,02–0,07 s. Pyodide sul Mac sta in ogni
caso sotto la soglia di **1,5 s** per tratti fino a 4 km; il telefono è
più lento del Mac di un fattore che per questo lavoro non è misurato
(TASK-335 misurava la ricerca intera, 7,7 s per un cuore da 5 km). Per la
parte B: **prima il telefono** per i tratti fino a circa 3 km, con la zona
già in memoria dopo il primo; se un tratto supera 1,5 s sul telefono, i
successivi vanno al server; da misurare sul telefono col banco di TASK-335.

Per il disegno intero (`plan_anchored`): un cuore da 5 km ancorato a
Trento (46.0702, 11.1265), magnete 0,5, dalla CLI: 7,6 km sulle strade
(+53 %, detto in `warnings`), somiglianza 0,91, 619 punti, sotto il secondo.

**Non in questa parte**: il server (si aggiorna col sì dell'utente, insieme
alla parte C), le parti B–G.

### Parte B — l'aggancio sul telefono, poi sul server (2026-11-22)

In `main` con la #1389 (`af5e6fa7`), mergiata dal Coordinatore. Solo JS:
niente server (la parte A c'è già: `GET /stroke-matches` risponde 204,
controllato dal Coordinatore il 2026-11-22), niente `engine.zip`
(`on_phone.match_json` c'era già), niente impronta.

- `engine/page.ts` e `phoneEngine.ts`: la chiamata `match`, con
  `MATCH_TIMEOUT_MS` di 15 s; una morte della WebView durante un aggancio
  conta come durante un percorso.
- `api/strokeMatches.ts`: la sonda `GET /stroke-matches` (204 o 404,
  tenuta per server finché l'app è aperta; se non si capisce, si richiede
  la volta dopo), `POST /stroke-matches` e il controllo della risposta.
- `engine/matchOnPhone.ts`, `matchStroke`:
  - prima il telefono, per un tratto fino a 3 km con una zona salvata
    attorno a `from` (o al primo punto);
  - prima il server per un tratto più lungo, o dopo un tratto che sul
    telefono ha messo più di 1,5 s con la zona già letta (il primo tratto
    su una zona la legge e non conta);
  - per un disegno lontano, senza zona: il server, e intanto si scarica la
    zona del posto come zona in anticipo, una per volta per rete
    (`prefetch=1`: conta nel tetto del giorno e, dopo un 429, niente fino
    a `Retry-After`);
  - un verdetto (`shape_not_drawable`, `invalid_request`) torna senza
    chiedere all'altra parte;
  - senza risposta (`none`) il tratto resta fantasma.

**Parte C**, divisa (proposta e testi in `out/TASK-347/PROPOSTA-C.md`,
approvati dall'utente il 2026-11-22):

- **C1** (#1398): la logica, senza niente di visibile.
  - `strokes.ts`: ricampionamento a 10 m, Chaikin, Douglas-Peucker all'1%
    fra 2 e 30 m, spezzatura a 500 punti e 9,9 km.
  - `matching.ts` e `useMapMatching.ts`: i tratti mandati uno dopo l'altro
    300 ms dopo l'ultimo cambio, ognuno da `from`; le risposte tenute
    (200) per Undo e Redo.
  - `fidelity.ts`: il punteggio mentre si disegna e i tratti oltre 40 m.
- **C2**: fantasma, percorso agganciato, terzo colore (`warning`),
  «Snapping to roads…», punteggio e avviso fuori strada. Schermate da
  mostrare all'utente prima della PR.
- **C3**: «Draw route» ancorato. Non serve un passo sul server.

### Parte D — la linea a tocchi e le forme del disegno ancorato: parte 0 (2026-12-04)

Assegnata dal Coordinatore il 2026-11-26 («Avvia D ed E», scelta
dell'utente), ripresa il 2026-12-04. Con la divisione della proposta C la
**D** è la linea a tocchi e le forme, la **E** (dopo) foto e strumenti.
Le parti C1, C2, C3 e C3b sono in `main` (#1398, #1449, #1468, #1491).

**Com'è oggi** (dal codice, `main` 2525cb19):

- la **linea a tocchi** («Line») fa parte del disegno ed è già agganciata,
  ma come un tratto a mano: `strokes.ts` la liscia (Chaikin) e gli angoli
  toccati si arrotondano;
- **forme del catalogo e immagini pronte** sulla mappa vanno `free`: il
  motore le sposta, gira e ingrandisce; niente fantasma agganciato né
  punteggio;
- **più pezzi** (TASK-402) non sono mai ancorati (`handDrawn` vuole un
  pezzo solo);
- **«Prova X km»** (punto aperto dalla C3b): il motore ancorato non dà mai
  `better_distance_m`, quindi sotto un disegno ancorato oggi non compare; se
  comparisse (da un errore con `suggested_distance_m`), `sizeTo`
  riscalerebbe il disegno attorno al centro.

Il server accetta già `placement: "anchored"` per una forma per nome
(`RouteRequest`) e per un contorno (`ImageRouteRequest`): **la D è solo
app**. Niente motore (niente prova «stessi percorsi»), niente server,
niente `engine.zip`, niente impronta; testi nuovi non previsti.

**Scelte di prodotto**, una per volta, ognuna con la proposta:

1. **La linea a tocchi fra un tocco e l'altro.** Proposta: le strade più
   vicine alla linea dritta, con il magnete del disegno a mano, ma senza
   lisciatura: ogni tocco resta un angolo netto e un punto di passaggio.
   Alternativa: il percorso più breve su strada fra i tocchi (da
   pianificatore). **Scelta dell'utente, 2026-12-04: «Angoli netti».**
2. **Le forme del catalogo sulla mappa.** Proposta: con «Disegna percorso»
   restano dove e come sono state messe (`anchored`), con fantasma e
   punteggio; niente aggancio dal vivo mentre si spostano. Alternativa:
   libere come oggi. **Scelta dell'utente, 2026-12-04: «Restano dove
   sono».**
3. **Immagini pronte e pezzi.** Proposta: le immagini pronte con le forme,
   ancorate in D; più pezzi ancorati insieme come un disegno solo; le foto
   alla E. **Scelta dell'utente, 2026-12-04: «Sì, entrambi».**
4. **«Prova X km» sotto un disegno ancorato.** Proposta: mai offerto; la
   dimensione si decide con due dita e il percorso dice già di quanto è
   più lungo. **Scelta dell'utente, 2026-12-04: «Mai».**

Dopo le scelte: la lista dei file al Coordinatore prima del codice, le
schermate all'utente prima della PR (turno di simulatore dal
Coordinatore).

Tutte e quattro fatte il 2026-12-04, una per volta, con la proposta.

**File** (proposti al Coordinatore prima del codice; solo app, niente
i18n):

```
apps/mobile/src/mapdraw/tapped.ts                  (nuovo: le linee a tocchi)
apps/mobile/src/mapdraw/tools.ts                   (segna le linee a tocchi)
apps/mobile/src/mapdraw/strokes.ts                 (angoli netti, senza Chaikin)
apps/mobile/src/mapdraw/useMapMatching.ts          (gli angoli per linea)
apps/mobile/src/mapdraw/canvasRequest.ts           (forme, immagini pronte, pezzi)
apps/mobile/src/mapdraw/useMapCanvas.ts            (cosa si ancora, sonda, pezzi)
apps/mobile/src/route/betterDistance.ts            (niente «Prova» se ancorato)
apps/mobile/src/route/RoutePanel.tsx               (idem sotto un errore)
apps/mobile/src/mapdraw/*.test.ts(x), route/*.test.ts(x) (nuovi, e
    canvasRequest.test.ts)
docs/UI.md
```


### Parte E5b — spostare una figura è un passo di «Annulla» (2026-12-05)

Scelta dell'utente, 2026-12-05, via il Coordinatore: **«Sì, annullabile»**.
In «Disegna sulla mappa» spostare e ingrandire con le dita **una figura
sola** diventa un passo: uno per gesto, dato quando il dito si alza (mai uno
per movimento). «Annulla» lo riprende e la Cronologia lo mostra come
«Sposta» (testo già presente dalla E5, niente i18n). Un gesto che lascia la
figura dov'era e grande uguale non è un passo. Pezzi scelti e più pezzi
erano già passi.

#2090, in `main` ade68918 (`useMapCanvas.ts`, `MoveStep.test.ts` nuovo,
`useMapCanvas.test.ts` approvato dal Coordinatore). `history.ts` non
toccato. Resta: OTA 38 (Coordinatore), prova sul telefono dell'utente.

**Esito della parte D** (2026-12-04): PR #1928, `e6764ed0`, CI verde,
«pronta» al Coordinatore (fork 4); solo app, come previsto.

- **Linea a tocchi**: `mapdraw/tapped.ts` segna le linee fatte con «Line»;
  `strokesOf(line, corners)` le manda senza Chaikin, ogni tocco un angolo.
  Una linea piegata o cancellata in parte torna un tratto a mano.
- **Forme, immagini pronte, pezzi**: ancorati con «Disegna percorso» dove
  sono (per nome, o per contorno se girati); niente tratti mentre si
  spostano, la sonda `GET /stroke-matches` 300 ms dopo. Una foto fra i
  pezzi li lascia tutti liberi (foto = parte E).
- **«Prova N km»**: mai sotto un disegno ancorato, né sotto il percorso né
  sotto un errore.
- **Trovato strada facendo**: un disegno a mano sull'acqua o sulla neve
  partiva ancorato e il server lo rifiutava (`ANCHORED_ON_LAND_ONLY`); ora
  lì niente ancoraggio e niente sonda.
- **File in più** rispetto alla lista, approvati dal Coordinatore:
  `mapdraw/matching.ts`, `useMapCanvasAnchoredRoute.test.tsx`, la fixture
  `packages/shared-types/fixtures/route-request-shape-anchored.json` e
  `services/api/tests/test_anchored_shapes_from_the_map.py` (il server
  prende il corpo dell'app così com'è).
- **Simulatore** (iPhone 17, Trento): la linea a tocchi arriva al server
  con i suoi 3 punti («stroke of 3 points», 100%); il cuore ancorato dà
  fantasma e «Le strade seguono il tuo disegno: 85%», senza «Prova».
  Schermate approvate dall'utente il 2026-12-04.
- **Resta**: OTA e prova sul telefono dopo il merge; poi la parte E (foto
  e strumenti), dal Coordinatore.

### Parte E — foto e strumenti: parte 0 (2026-12-04)

Via del Coordinatore (fork 4) il 2026-12-04, dopo la «pronta» della D
(#1928). La E raccoglie quello che resta delle vecchie D ed E della
proposta: la foto ancorata, il livello guida e gli strumenti.

**Com'è oggi** (dal codice, `main` più #1928):

- **«+ foto»**: il motore traccia il contorno (`POST /image-outlines`) e
  la foto va sulla mappa come figura `picture` senza `sample`; con
  «Disegna percorso» va **libera** (`anchorable` dice no: scelta 3 della
  D, «le foto alla E»). Una foto fra più pezzi li lascia tutti liberi.
- **Livello guida**: non c'è. La foto si vede solo come contorno giallo,
  mai come immagine sotto la mappa da ricalcare a mano.
- **Magnete**: l'app non manda mai `fit`, quindi vale il default del
  motore, `DEFAULT_FIT = 1.0` (fascia larga, «tutto su strada»). Il
  contratto lo prende già, da 0 (fedele) a 1.
- **Strumenti** di oggi: Disegna, Linea, Cancella, Sposta (trascina, due
  dita per ingrandire e girare, ±15°), piega una linea tenendo il dito,
  Annulla/Ripeti, Cancella tutto; la mappa si sposta con due dita; i km
  sono sotto. Ogni linea cambiata si riaggancia da sola (300 ms).
- Della vecchia lista mancano: spostare un singolo punto (vertice) di un
  tratto, righello, blocco della mappa, cronologia con «torna a».

Il server prende già tutto (`placement`, `fit`, `/image-outlines`): **la E
è solo app**, come la D. Niente motore, niente server, niente impronta;
servono testi nuovi (i18n) per ciò che l'utente sceglie di vedere.

**Scelte di prodotto**, una per volta, ognuna con la proposta:

1. **La foto sulla mappa.** Proposta: con «Disegna percorso» resta dove e
   come l'hai messa (`anchored`), con fantasma e punteggio, come forme e
   immagini pronte; anche fra più pezzi. Alternativa: libera come oggi.
   **Scelta dell'utente, 2026-12-04: «Libera come oggi»** (contro la
   proposta): la foto resta `free` e, fra più pezzi, li lascia liberi.
2. **Il livello guida** (ricalcare una foto a mano). Proposta: sì, nella
   versione semplice: «Ricalca» mette la foto semitrasparente sulla mappa,
   la sposti e ingrandisci con gli stessi gesti di Sposta, una sola
   regolazione di trasparenza, e ci disegni sopra con Disegna e Linea; la
   foto guida non si manda mai al server e sparisce con «Disegna
   percorso». Alternativa: niente guida, basta «+ foto».
   **Scelta dell'utente, 2026-12-04: «Sì, versione semplice».**
3. **Il magnete.** Proposta: tre posizioni invece di uno slider —
   «Fedele», «Normale», «Strade» (`fit` 0,3 / 0,6 / 1,0), «Strade» come
   oggi; cambiarlo riaggancia tutto il disegno. Alternativa: niente
   magnete, resta «Strade».
   **Scelta dell'utente, 2026-12-04: «Tre posizioni».**
4. **Gli altri strumenti.** Proposta: solo **spostare un angolo della
   linea a tocchi** (tieni il dito su un angolo e trascina), che con la D
   ha un senso preciso; niente righello (i km ci sono già), niente blocco
   mappa (un dito disegna, due spostano), niente cronologia «torna a»
   (Annulla e Ripeti bastano). Alternativa: anche righello e «torna a».
   **Scelta dell'utente, 2026-12-04: «Angolo più righello e "torna a"»**
   (più della proposta): spostare un angolo, il righello e la cronologia
   con «torna a». Blocco mappa no.

Tutte e quattro fatte il 2026-12-04, una per volta, con la proposta.

**Divisione e file** (proposti al Coordinatore prima del codice; solo app,
una PR per pezzo, in quest'ordine; testi nuovi in `i18n/` × 5):

- **E1 — magnete**: `fit` 0,3 / 0,6 / 1,0 nei tratti e in «Disegna
  percorso».
  `mapdraw/magnet.ts` (nuovo), `mapdraw/MagnetSwitch.tsx` (nuovo),
  `mapdraw/useMapCanvas.ts`, `mapdraw/canvasRequest.ts`,
  `mapdraw/DrawOnMap.tsx`, `i18n/index.ts it.ts de.ts es.ts fr.ts`, test
  nuovi in `mapdraw/`.
- **E2 — spostare un angolo** della linea a tocchi (dito fermo su un
  angolo, poi trascina; il tratto resta a tocchi e si riaggancia).
  `mapdraw/tools.ts`, `mapdraw/tapped.ts`, `mapdraw/useMapCanvas.ts`,
  `mapdraw/DrawOnMap.tsx` (la riga d'aiuto), `i18n/` × 5, test.
- **E3 — livello guida «Ricalca»**: la foto rimpicciolita
  (`expo-image-manipulator`, già nell'app) come immagine semitrasparente
  nella pagina della mappa, spostata e ingrandita con Sposta, una
  trasparenza; mai mandata al server, tolta con «Disegna percorso».
  `mapdraw/guide.ts` (nuovo), `mapdraw/GuideControls.tsx` (nuovo),
  `map/messages.ts`, `map/mapPage.ts`, `map/MapView.tsx`,
  `mapdraw/useMapCanvas.ts`, `mapdraw/DrawOnMap.tsx`, `i18n/` × 5, test
  (`map/mapPageGuide.test.ts` nuovo).
- **E4 — righello**: modo «Misura» (`CanvasMode` + `"measure"`): due tocchi,
  la distanza in linea d'aria sulla mappa; non cambia il disegno.
  `mapdraw/ruler.ts` (nuovo), `map/messages.ts`, `map/mapPage.ts`,
  `mapdraw/useMapCanvas.ts`, `mapdraw/DrawOnMap.tsx`, `i18n/` × 5, test.
- **E5 — cronologia «torna a»**: la lista dei passi (lo strumento di ogni
  passo, dalla pila di Annulla di oggi) e «torna a» un passo; Ripeti
  riporta avanti.
  `mapdraw/history.ts` (nuovo), `mapdraw/HistorySheet.tsx` (nuovo),
  `mapdraw/useMapCanvas.ts`, `mapdraw/DrawOnMap.tsx`, `i18n/` × 5, test.

Non tocca `RoutePanel.tsx` (nella 540 E2) né `CanvasTop.tsx` (nella #1941
di 540 B4). La foto resta libera (scelta 1): niente cambio in
`canvasRequest.anchorable`. Schermate all'utente prima di ogni PR con
qualcosa di nuovo da vedere (turno di simulatore dal Coordinatore).

Dopo le scelte: la lista dei file al Coordinatore prima del codice
(`RoutePanel.tsx` è anche nella 540 E2; `CanvasTop.tsx` è nella #1941 di
540 B4), le schermate all'utente prima della PR (turno di simulatore dal
Coordinatore).

### Parte E — esito di E1, E2, E3 (2026-12-05)

- **E1 — magnete**: PR #1973, in `main` (edc5d883). «Magnete: Fedele /
  Normale / Strade» (`fit` 0,3 / 0,6 / 1,0) sotto la mappa quando c'è un
  disegno da agganciare; cambiarlo riaggancia tutto. Viaggia dentro
  `anchoring`, così `App.tsx` resta fuori. Prova al simulatore: Strade
  38% → Fedele 46%; sì dell'utente.
- **E2 — spostare un angolo**: PR #1997, in `main` (4fad3916). Con
  «Sposta», il dito fermo su un angolo di una linea a tocchi sposta solo
  quell'angolo; i lati restano dritti e la linea resta a tocchi. La pagina
  della mappa lo mostra dal vivo (`cornered` accanto a `bendable`). Foto
  approvate dall'utente.
- **E3 — «Ricalca una foto»**: PR #2011, in `main` (8eb00c7e); testi e foto
  approvati dall'utente il 2026-12-05. Sotto gli strumenti di «Disegna
  sulla mappa»: si sceglie una foto dalla libreria, rimpicciolita a 1024 px
  (JPEG 0,7, in base64) e messa in mezzo alla mappa, semitrasparente,
  larga quanto la distanza / π (fra 100 m e 30 km). Finché si posiziona
  («Sposta la foto» / «Fatto») un dito la trascina e due la ridimensionano
  (al massimo ×5 o ÷5 per gesto); poi le dita disegnano sopra.
  «Leggera / Media / Forte» = opacità 0,3 / 0,5 / 0,75. «Togli la foto», e
  «Disegna il percorso» la toglie sempre prima di chiedere: non lascia mai
  il telefono. Nella pagina è una sorgente `image` di MapLibre con un
  livello `raster` sotto il disegno. Una riga in `App.tsx`
  (`guide={mapDraw.guide}`), approvata. Il ridimensionamento con due dita
  è provato solo nei test.
- **Scelte tecniche di E3** (decise dall'agente su delega dell'utente, voce
  in `DECISIONS.md` sotto ADR-0300): un modo «posiziona» a parte invece di
  mescolare la foto con «Sposta» della figura (le dita non spostano mai le
  due cose insieme); la guida vive in `useMapCanvas` e arriva alla pagina
  dentro il canvas (`canvas.guide`); la larghezza iniziale come un cerchio
  della distanza scelta.
- **Restano**: E4 righello, E5 cronologia «torna a» (liste file al
  Coordinatore prima del codice); OTA dopo il 35 e prova sul telefono.
- **Lista di E4 — righello** (al Coordinatore il 2026-12-05, prima del
  codice): `CanvasMode` + `"measure"`, quinto segmento «Misura»; due tocchi
  sulla mappa, linea tratteggiata fra i due punti e la distanza in linea
  d'aria scritta dalla pagina accanto alla linea (testo già formattato
  dall'app, km o miglia); un terzo tocco ricomincia; non cambia il disegno
  né Annulla. La misura viaggia nel canvas come la guida, così `App.tsx`
  resta fuori. File: `mapdraw/ruler.ts` (nuovo), `map/messages.ts`,
  `map/mapPage.ts`, `map/MapView.tsx`, `mapdraw/useMapCanvas.ts`,
  `mapdraw/DrawOnMap.tsx`, `i18n/` it de es fr (nel blocco della E), test
  nuovi `map/mapPageRuler.test.ts`, `mapdraw/ruler.test.ts`,
  `mapdraw/DrawOnMapRuler.test.tsx`. `mapPage.ts` e `MapView.tsx` sono
  anche nella 557 F: si parte dopo il suo merge, o si unisce `main` prima
  della PR.
