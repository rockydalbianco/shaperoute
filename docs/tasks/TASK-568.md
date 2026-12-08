# TASK-568 — Errori 500 su richieste normali (scansione difetti 12-05, gruppo 3)

**Stato**: Done (2026-12-05)
**Fase**: 5 · **Branch**: `docs/TASK-568-part-0` (parte 0); A `fix/TASK-568-a-walks-nan`, B `fix/TASK-568-b-month-year`, C `fix/TASK-568-c-outline-zero-side`

## Obiettivo

Un input ordinario sbagliato riceve un 422 che dice cosa non va, e un lavoro
finito si legge sempre: niente più 500 per le quattro cause trovate dalla
scansione dei difetti del 2026-12-05 (`out/prova-app-2026-12-05/PROPOSTE.md`,
«Gruppo 3»; sì dell'utente «Sì, tutti e 6», numero dato dal Coordinatore).
Nessuna scelta di prodotto.

## Contesto da leggere

- `services/api/shaperoute_api/schemas.py`: `MAX_WALKS` (r. 51),
  `RouteResultBody.walks` (r. 287), `TrackFixBody`, `TrackScoreRequestBody`
  (r. 520-560)
- `services/route-engine/route_engine/swimming.py`: `lapped` (r. 317-332)
- `services/route-engine/route_engine/water_fit.py`: `_route_in_pieces` (r. 633-668)
- `services/route-engine/route_engine/shapes/outline.py`: `_strokes` (r. 337-364),
  `_attach`, `_share` (r. 525-558)
- `services/api/shaperoute_api/gym_calendar.py` (r. 36, 115-190),
  `activity_calendar.py` (r. 116-160), `gym_leaderboard.py` (r. 55, 185-200)
- `tools/phone_engine/phone_engine.py` (che cosa entra in `engine.zip`)

## Parte 0 — verifica sul codice (2026-12-05, da `origin/main` 93c0685a)

Verificato leggendo il codice e con tre script usa-e-getta nello scratchpad
(fuori dal repo), col codice del worktree primo su `sys.path`.

### 3-1 Nuoto e pagaia a pezzi: più passaggi di quanti un risultato ne tiene — CONFERMATO

- L'app chiede **sempre** `pen_up: true` per una forma a pezzi sull'acqua
  (`apps/mobile/src/route/penUpShapes.ts`, `shapeAsked`: sull'acqua
  l'interruttore non conta, TASK-226/323); per un'immagine con i pezzi
  `imageAsked` fa lo stesso.
- Sull'acqua ogni pezzo ha un passaggio di andata e, dopo l'ultimo, uno di
  ritorno al contorno (`water_fit._route_in_pieces`): il sole ha 8 pezzi,
  quindi **9 passaggi per giro**. `swimming.lapped` li ripete per ogni giro:
  con 2 giri 18, con 5 giri 45.
- I giri non servono chiederli: senza `laps` il motore prova da 1 a
  `MAX_SWIM_LAPS = 5` giri e tiene il primo che entra (`swim_on`, r. 245).
  Un sole a nuoto abbastanza lungo prende da solo 2+ giri.
- `RouteResultBody.walks` ha `max_length=MAX_WALKS` (9):
  `RouteResultBody.from_result` solleva `ValidationError` → handler
  generico → **500 a ogni GET `/route-jobs/{id}`** (`app.py:256`, `:267`), e
  lo stesso nel motore sul telefono (`on_phone.py:133`, che usa `schemas.py`
  dentro `engine.zip`). Verificato: 18 passaggi → `ValidationError`.
- Il salvataggio respinge gli stessi passaggi: `activities.py:261` e
  `favorites.py:89` (`max_length=MAX_WALKS`, qui un 422 sul corpo, ma la
  corsa non si salva), e `TrackScoreRequestBody.walks` (`schemas.py:551`)
  rifiuta il punteggio.
- **Pagaia con un'immagine**: `images.MAX_PIECES = MAX_WALKS = 9` pezzi →
  sull'acqua 10 passaggi già con un giro (la pagaia non ha giri:
  `check_laps` li rifiuta fuori dal nuoto). A nuoto un'immagine di 9 pezzi
  arriva a 10 × 5 = 50.
- Le colonne `walks` sono `jsonb` (`migrations/0006`, `0032`): nessun limite
  nel database, nessuna migrazione. L'app non ha limiti sul numero di
  passaggi (`packages/shared-types`, `apps/mobile/src/route/walks.ts`).

### 3-2 Contorno di un'immagine: divisione per zero — CONFERMATO

- Tratto `[[0.9995,1],[1,1],[0.5,0.5]]` sul quadrato: l'inizio si aggancia
  al vertice `(1,1)` (`_attach`, «vicino a un vertice è quel vertice»), e
  diventa uguale al secondo punto. Le doppie si tolgono **prima**
  dell'aggancio (r. 342-344), non dopo: il tratto resta
  `((1,1),(1,1),(0.5,0.5))` con un lato lungo zero.
- Il tratto seguente `[[0.5,0.5],[0,0]]` cerca dove agganciarsi anche su quel
  lato: `_share` divide per `dx*dx + dy*dy = 0` → `ZeroDivisionError`.
  `images.outline_of` prende solo `InvalidOutlineError` → **500
  `engine_error`**. Verificato. Lo stesso `parse_outline` serve anche i
  dettagli disegnati a mano (`outline_edits`) e i disegni sull'acqua.
- Da solo, il primo tratto passa oggi (col punto doppio dentro).

### 3-3 `?month=0000-06` — CONFERMATO

- La regex `^(\d{4})-(0[1-9]|1[0-2])$` (`gym_calendar.py:36`, copiata in
  `gym_leaderboard.py:55`, importata da `activity_calendar.py`) accetta
  l'anno 0000; PostgreSQL rifiuta `make_timestamp(0, …)` e Python
  `date(0, …)` (`ValueError: year 0 is out of range`, verificato) → 500 su
  `GET /me/gym-calendar`, `/me/activity-calendar`, la classifica della
  palestra.
- `0001-05` cade anch'esso: il trend di 12 mesi di `activity_calendar`
  torna a `(0, 6)` (`_shifted`, verificato).
- In alto non c'è problema: `9999-12` più un mese in PostgreSQL va bene, e
  `date(9999, 12, 31)` anche.

### 3-4 Punti NaN nel punteggio della traccia — CONFERMATO, ed è un 500

- `TrackScoreRequestBody.points` e `TrackFixBody` non chiedono valori finiti;
  il JSON di Python accetta `NaN` e Pydantic lo lascia passare.
- Non è un punteggio 0, come diceva la scansione: un `NaN` in un punto della
  rotta (primo, in mezzo o ultimo) dà `ValueError: cannot convert float NaN
  to integer` dentro `score_track` → **500**. Verificato.
- `Infinity` dà oggi un 422 con un messaggio senza senso («… of the inf m
  planned»); un fix `NaN` nella traccia viene scartato da `clean_track`
  (punteggio normale), e così un `time_ms` `NaN`.
- `ActivityFixBody` (`activities.py:204`) eredita da `TrackFixBody`: un `NaN`
  in una corsa salvata finirebbe nel `jsonb`, che non lo accetta. Il fix
  sotto lo copre per eredità.

## Cosa fare

### PR A — API, senza motore: passaggi sull'acqua (3-1) e valori finiti (3-4)

Le due correzioni toccano entrambe `schemas.py`, che sta in `engine.zip`:
una PR sola, un solo rebuild.

1. `schemas.py`: una costante nuova
   `MAX_ROUTE_WALKS = (MAX_WALKS + 1) * MAX_SWIM_LAPS` (= 50): i passaggi di
   un risultato, con quello di ritorno al contorno sull'acqua e i giri del
   nuoto. Usarla per `RouteResultBody.walks` e `TrackScoreRequestBody.walks`.
   `MAX_WALKS` resta 9 per i pezzi chiesti (`ImageRouteRequestBody.pieces`,
   `images.MAX_PIECES`) e per il motore sulle strade (`detours.MAX_WALKS`,
   `test_lifted_detours.py` invariato).
2. `activities.py:261`, `favorites.py:89`: `max_length=MAX_ROUTE_WALKS`.
3. `schemas.py`: `allow_inf_nan=False` nel `model_config` di
   `TrackFixBody` e `TrackScoreRequestBody` → 422 `invalid_request` per
   `NaN`/`Infinity` nei punti, nei fix, in `time_ms`, `accuracy_m`,
   `similarity`. L'app non manda mai `NaN` (`JSON.stringify` lo fa `null`).
4. Test:
   - `services/api/tests/test_water_walks.py` (nuovo, per non toccare
     `test_activities.py`/`test_favorites.py`, che la #2005 cambia): un
     `RouteResult` con 18 e con 50 passaggi passa da `from_result`; 51 no;
     `lapped` del sole a 2 giri dà 18 passaggi che un risultato tiene; un
     `GET /route-jobs/{id}` di un lavoro finito con 18 passaggi dà 200; una
     corsa e un preferito con 18 passaggi si salvano (o, senza database, il
     corpo passa la validazione).
   - `services/api/tests/test_track_scores.py`: `NaN` nel primo, in mezzo e
     nell'ultimo punto, `NaN` in un fix, `Infinity` → 422.
5. Ultimo, dopo l'ultimo merge di `main`:
   `python tools/phone_engine/phone_engine.py engine` e
   `pytest tools/phone_engine/test_phone_engine.py`.

### PR B — API, senza motore e senza `engine.zip`: l'anno del mese (3-3)

1. `gym_calendar.py`: `MONTH = re.compile(r"^([1-9]\d{3})-(0[1-9]|1[0-2])$")`
   (anni 1000-9999: il trend di 12 mesi resta ≥ 999, valido in PostgreSQL e
   in Python). FastAPI risponde 422 da solo, perché la regex è il `pattern`
   della `Query`.
2. `gym_leaderboard.py`: importare `MONTH` da `gym_calendar` invece della
   copia.
3. Test: `0000-06`, `0001-05`, `0999-12` → 422; `1000-01` e `9999-12` → 200,
   in `services/api/tests/test_gym_calendar.py`,
   `test_activity_calendar.py`, `test_gym_leaderboard.py` (accanto ai casi
   422 che ci sono già).

### PR C — motore (la unisce l'utente): lato lungo zero nel contorno (3-2)

1. `route_engine/shapes/outline.py`, `_share`: con `a == b` (lato lungo
   zero) restituisce 0.0, il punto più vicino di quel lato è `a`. Ogni
   contorno che oggi si legge resta identico bit per bit: cambia solo
   l'input che oggi dà `ZeroDivisionError`. Verificato con una patch al volo
   fuori dal repo: l'esempio si legge, `pen_up_lines`, `path()` e
   `outline(64)` danno punti finiti.
   *Non* scelto: togliere il punto doppio dopo l'aggancio. Sarebbe più
   pulito, ma cambia i contorni con un solo tratto così, che oggi passano.
2. Test:
   - `services/route-engine/tests/test_outline.py`: i due tratti
     dell'esempio sul quadrato si leggono, senza eccezioni.
   - `services/api/tests/test_images.py`: `outline_of` con l'esempio non
     solleva `ZeroDivisionError` (risposta 200/202 o 422, mai 500).
3. Prova delle stesse rotte (TASK-376 B1, ADR-0320): `outline.py` conta
   nell'impronta del motore. `python tests/test_same_routes.py` da
   `services/api` sul Mac col codice del worktree primo; hash uguali alla
   prova precedente → righe `nuova → precedente` in `SAME_ROUTES_AS`
   (`route_store.py`) per motore e nuoto, pagaia solo se si muove.
   Toccare `route_store.py` chiede l'ok del Coordinatore: lo chiedo qui,
   con questa parte 0.
4. Rebuild di `engine.zip` per ultimo (contiene tutto `route_engine`).
5. Dopo TASK-553 M-c (già nel motore); se la PR A è ancora aperta, la C si
   rifà `engine.zip` dopo il suo merge.

### Ordine

Condizioni del Coordinatore (fork 4), 2026-12-05:

- **A dopo «565 A+B+D in main»**: TASK-565 A+B+D (`GpxRequestBody`, parte
  dopo «#2026 in main») tocca anche `schemas.py` ed `engine.zip`; uno zip
  alla volta. Vale per 3-1 e per 3-4, che stanno nella stessa PR.
- **C dopo «568 A in main»** (553 M-c è già in `main`, def98dec): coda del
  motore, uno zip alla volta, 565 A+B+D → 568 A → 568 C → 570. Prova delle
  stesse rotte, con l'impronta calcolata sopra def98dec; riga
  `SAME_ROUTES_AS` in `route_store.py` approvata da fork 4. La unisce
  l'utente; sul server va con un passo del Coordinatore.
- **B: via subito** (fork 4, 2026-12-05). A si può scrivere in locale, ma
  push e PR solo dopo «565 A+B+D in main»; poi merge di `main` e rebuild
  dello zip per ultimo.
- Nessun file delle tre PR è tra quelli del server già presi oggi
  (`messages.py`, `profile_photos.py`, `photo_limits.py`,
  `drawing_photos.py`, `gear.py`, `drawings.py`, `photo_posts.py`,
  `reads.py`, `app.py`, `phone_zone_*.py`).
- Prossimi numeri liberi, se servissero: migrazione 0107, ADR-0444 (qui
  non servono).

## Criteri di accettazione

- [x] Un sole a nuoto con 2 o più giri (e un'immagine di 9 pezzi a pagaia):
      `GET /route-jobs/{id}` 200, corsa e preferito si salvano, il punteggio
      della traccia si calcola.
- [x] Il contorno dell'esempio 3-2 non dà più 500.
- [x] `?month=0000-06` e `?month=0001-05` danno 422 sui tre endpoint.
- [x] `NaN`/`Infinity` in `/track-scores` danno 422.
- [x] PR C: stessi hash nella prova delle stesse rotte, riga in
      `SAME_ROUTES_AS`; `engine.zip` ricostruito in A e in C.

## File toccati

PR A (API, `engine.zip`):

```
services/api/shaperoute_api/schemas.py
services/api/shaperoute_api/activities.py
services/api/shaperoute_api/favorites.py
services/api/tests/test_water_walks.py        (nuovo)
services/api/tests/test_track_scores.py
apps/mobile/assets/engine/engine.zip          (rebuild, per ultimo)
```

PR B (API):

```
services/api/shaperoute_api/gym_calendar.py
services/api/shaperoute_api/gym_leaderboard.py
services/api/tests/test_gym_calendar.py
services/api/tests/test_activity_calendar.py
services/api/tests/test_gym_leaderboard.py
```

PR C (motore, la unisce l'utente):

```
services/route-engine/route_engine/shapes/outline.py
services/route-engine/tests/test_outline.py
services/api/tests/test_images.py
services/api/shaperoute_api/route_store.py    (riga SAME_ROUTES_AS, ok del Coordinatore)
apps/mobile/assets/engine/engine.zip          (rebuild, per ultimo)
```

Nessun ADR e nessuna migrazione: non servono numeri. Le PR di codice non
toccano STATUS, DECISIONS, INDEX.

## Fuori scope

- Un controllo dei valori finiti in tutti gli altri corpi con coordinate
  (rotte, disegni, preferiti): qui solo `/track-scores` e i fix delle corse,
  dove la scansione ha trovato il 500.
- Il messaggio del 422 di `Infinity` oggi («inf m planned»): sparisce col
  fix, nessun lavoro a parte.
- Alzare `MAX_PIECES` o cambiare quanti pezzi traccia `POST /image-outlines`.
- Gli altri gruppi della scansione (565, 566, 567, 569, 570).

## Esito

Done il 2026-12-05. I quattro 500 del gruppo 3 non ci sono più:

- **B #2044** (bdc01784): i mesi prima dell'anno 1000 ricevono 422 su
  calendario della palestra, calendario delle attività e classifica.
- **A #2056** (b49b4b36): un risultato, una corsa, un preferito e un
  punteggio tengono fino a `MAX_ROUTE_WALKS` = 50 passaggi (nuoto e pagaia a
  pezzi, con i giri); NaN/Infinity in `/track-scores` ricevono 422.
  `engine.zip`: cambia solo `shaperoute_api/schemas.py`.
- **C #2075** (motore, unita col sì dell'utente): un lato lungo zero in un
  tratto è il suo punto, non una divisione per zero. Prova delle stesse rotte
  `f7896790c1f0` con gli stessi 9 hash di `17ef3bbcf27e`; tre righe in
  `SAME_ROUTES_AS` (motore, nuoto, pagaia: si muove anche l'impronta della
  pagaia, perché conta `outline.py`). `engine.zip`: cambia solo
  `route_engine/shapes/outline.py`. Con i pezzi, dove gli incroci non sono
  permessi, quell'input ora riceve 422 «crosses the outline».

In più rispetto alla lista: la fixture della prova
`services/api/tests/fixtures/same_routes/f7896790c1f0.json` nella PR C.

Restano: l'OTA con i due `engine.zip` (A e C) e il passo sul server del
Coordinatore per A, B e C. Non serve una prova sul telefono: sono risposte
d'errore e limiti del contratto.
