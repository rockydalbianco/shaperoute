# TASK-551 — Volpe, medaglia e campana non si propongono più

**Stato**: Done · **Coordinatore**: fork 3 · 2026-12-03 · ADR-0434

**Esito**: #1907 (server, `0258267c`) e #1908 (app, `27574883`) in `main`
il 3 dicembre. Volpe, medaglia e campana non si propongono più; i disegni
già fatti, gli id del catalogo e la parola scritta restano come prima.
Restano il passo sul server, l'OTA e la prova sul telefono (sotto).

Chiesto dall'utente il 3 dicembre, da Chiang Mai: un cavallo lento da
disegnare, e la domanda se togliere le forme che vengono male.

## Cosa ha scelto l'utente

Vista la pagina `out/emoji-deboli/forme-deboli.html` della copia principale
(le 14 forme più deboli sulle strade vere, fatta da `page.py` lì accanto con
`out/TASK-516/b/runs.jsonl`), l'utente ha risposto **«Le prime tre»**:
`fox_head`, `medal`, `bell` escono dal catalogo. Le altre undici restano.

| Forma | Disegni sopra 0,90 | Città |
|---|---|---|
| `fox_head` | 3 su 7 | 4 |
| `medal` | 3 su 7 | 4 |
| `bell` | 4 su 8 | 4 |

La lentezza non c'entra con la forma: con la zona pronta il tempo mediano è
2,6 s e le forme difficili non sono più lente. A Chiang Mai mancano le zone,
come a Bangkok il 22 novembre.

## Come (ADR-0434)

Le tre forme **non si propongono più**; motore, contratto e file del
catalogo non cambiano, così i disegni già fatti, i preferiti e le app non
aggiornate continuano a funzionare.

- **A — app (OTA)**. Un elenco solo, `HIDDEN_SHAPES`, e `PROPOSED_SHAPES` =
  il catalogo senza quelle. Lo leggono le tessere di «Draw» e «See all», le
  figure sotto un percorso e in «Draw on the map», la sorpresa.
- **B — server**. `recommended.py` non elenca più le rotte di quelle forme
  (`near`, la pagina del catalogo, «Best near you»); `get` le trova ancora
  per id. I file `catalog/seed/*.json` restano uguali: l'id di una rotta è
  il suo posto nel file, e toglierne 82 sposterebbe gli id delle altre.
  **82 rotte su 4782** non si elencano più (45 volpi, 34 campane,
  3 medaglie, in 33 città), tutte di corsa.

## File toccati

A (`feat/TASK-551-a-app-hidden-shapes`):

- `apps/mobile/src/route/proposedShapes.ts` (nuovo) e il suo test
- `apps/mobile/src/route/ShapeGrid.tsx`, `ShapeTiles.tsx`, `RoutePanel.tsx`
  (il solo valore di partenza di `ShapeChoices`), `sportDraw.ts`,
  `surprisePick.ts`
- `apps/mobile/src/mapdraw/FigureTiles.tsx`
- `apps/mobile/src/route/shapeWords.ts` (la sola `shapeList()`, aggiunta
  col via del Coordinatore)
- i test di quei file, dove contano le forme, `ChangeFigureApp.test.tsx`
  (le stesse tessere dentro l'App) e `__tests__/App.test.tsx` (le due
  attese col testo «Try: …», col via del Coordinatore)

B (`feat/TASK-551-b-catalog-hidden-shapes`):

- `services/api/shaperoute_api/recommended.py`
- `services/api/tests/test_recommended.py`

Non si toccano: `services/route-engine/**`, `packages/shared-types/**`,
`engine.zip`, `catalog/seed/**`, `tools/catalog_*.py`,
`search/categories.ts` (classifica i disegni già fatti, non ne propone),
`game_catalog.py` (la sua «medal» è un traguardo del gioco, non la forma).

## Criteri di accettazione

- [x] Le tre forme non compaiono fra le tessere di «Draw», in «See all»,
      fra le figure sotto un percorso, in «Draw on the map», nella sorpresa,
      nel suggerimento «Unknown shape. Try: …».
- [x] Chi scrive «volpe», «medaglia» o «campana» ottiene ancora la forma.
- [x] Una delle tre già scelta (un disegno vecchio riaperto) si vede ancora
      come scelta e si ridisegna.
- [x] `GET /recommended` e la pagina del catalogo non le elencano; una rotta
      di quelle forme si apre ancora dal suo id.
- [x] Gli id delle altre rotte sono gli stessi di prima.
- [x] Test deterministici per A e per B.

## La parola scritta

Scelta dell'utente del 3 dicembre, portata dal Coordinatore: **«Sì, solo
nascoste»**. Chi scrive «volpe», «medaglia» o «campana» nel campo ottiene
ancora la forma: `WORD_TO_SHAPE` in `shapeWords.ts`, la lista dell'AI
(`ShapeReader(…, SUPPORTED_SHAPES)` in `services/api/shaperoute_api/__main__.py`)
e `prompt.py` non cambiano. Cambia solo il suggerimento «Unknown shape.
Try: …» (`shapeList()`), che elenca le forme proposte.

## Stato e seguito

- B: #1907 in `main` il 3 dicembre (`0258267c`). Resta il passo sul server
  (deploy dell'API, lanciato dall'utente; niente dati da copiare). Controlli
  dopo il deploy: log di avvio «4700 recommended routes» (prima 4782);
  `GET /catalog?lat=45.4642&lon=9.19&limit=1` → `total` 3542, `cities` 63;
  `GET /recommended-routes?lat=45.4642&lon=9.19&radius_m=50000&shape=fox_head`
  → nessuna rotta; `GET /recommended-routes/milano-fox_head-5000-196` → 200.
- A: #1908 in `main` il 3 dicembre (`27574883`, unita col «si unisci 1908»
  dell'utente). Resta l'OTA del Coordinatore.
- Prova sul telefono, dopo OTA e passo sul server: in «Draw», «See all» dice
  63 forme e non ci sono volpe, medaglia, campana; scrivendo «volpe» esce
  ancora la volpe; in «Explore» nessuna rotta di quelle forme.
- Dopo le due PR: passo sul server (API) e OTA, del Coordinatore, col sì
  dell'utente; poi la prova sul telefono.
- Le zone di Chiang Mai: offerte, non scelte.
