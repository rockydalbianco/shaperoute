# TASK-555 — Server: piccole migliorie sicure (JIT, tile dello sci, tracce, costo fisso)

**Stato**: In corso · parte 0 (piano, misure di partenza, lista dei file),
nessun codice
**Fase**: 5 · **Branch**: parte 0 `docs/TASK-555-part-0` (senza PR, la
raccoglie il lotto docs del Coordinatore); poi una PR per parte
**Numero**: dal Coordinatore (fork 4), 2026-12-04; avvio dell'utente il
2026-12-05 («avvia la 555»)
**Migrazione**: una sola, per la parte A (prossima libera oggi `0104`, da
chiedere al Coordinatore)
**ADR**: nessuna per A, B, C (stesso risultato, nessuna scelta
architetturale); una precisazione di ADR-0249 solo se la misura di D0 porta
a D1 (prossima libera oggi ADR-0438, da chiedere quando D1 parte)
**Si incrocia con**: TASK-549 (file del server dello sci, parte B), TASK-556
(foto come indirizzi: `avatars.py`, `groups.py`, `drawing_photos.py`, parte
C4), TASK-531/533/544 (citano `activities.py`, parte C1), TASK-554 (stesso
gruppo di letture, nessun file in comune), TASK-559 (CI, nessun file in comune)

## Obiettivo

Meno lavoro per richiesta sul server, **senza che l'utente veda niente di
diverso**: stesse risposte (salvo le tracce a 7 decimali della parte C1, che
restano al centimetro), stesso contratto, nessun aggiornamento dell'app,
nessuna dipendenza nuova.

## Da dove viene

Gruppo 3 («Server: piccoli e sicuri») della lettura del 2026-12-04:
`out/prova-app-2026-12-04/PROPOSTE.md` nella copia principale, rapporto
completo in `out/prova-app-2026-12-04/lettura/api-ai.md` (punti 4, 6, 7,
9–12). L'utente ha detto sì a tutti e 7 i gruppi il 2026-12-04.

## Visto su `main` (`32e44779`, 2026-12-05)

- **JIT**: spento solo in `drawing_search.py:321` (`SET LOCAL jit = off`,
  TASK-344); il servizio `db` di `deploy/compose.yaml` ha i valori di
  fabbrica (`jit = on`, `jit_above_cost` 100 000).
- **Sci**: `/ski-resorts/{id}/lines` e `/mine` chiamano tutti e due
  `resort_lines` → `read_lines` → `read_tile` (`json.loads` del file a ogni
  richiesta, `ski_extract.py:175`), e `my_days_at`, che legge `rs.stats`
  intero; ma di `stats` tutte le query dello sci usano solo `ski_parts`
  (sempre via `stored_parts`, `ski_day_parts.py:82`): `ski_resort_mine.py:155`,
  `ski_season.py:205`, `ski_season_days.py:170`, `ski_resort_board.py:139`.
  `/lines` usa solo `r.ski_names`. `/lines` apre due connessioni (resort,
  poi giornate). `SkiLine` è `frozen`: i tile già letti si possono tenere.
  Anche `ski_names.py:86` (giornata salvata) rilegge i tile.
- **Tracce**: `ST_AsGeoJSON(…, 15)` in `activities.py` (lista e dettaglio),
  `drawings.py:588/591/598`, `post_links.py:124`, `messages.py:744`,
  `drawing_retrack.py:34-35`.
- **Chiavi calcolate dai punti** (perché C1 si ferma alle corse):
  `activityKey` si fa solo dai fix del telefono (`recordedRun.ts`,
  `skiDayStore.ts`, `SnowFinishCard.tsx`, import, salute), mai da una traccia
  arrivata dal server; `favoriteKey` invece si fa anche da un disegno
  ricevuto in un messaggio (`messageDrawing.ts:155`, `favoriteOfMessage`),
  cioè da punti del server: lì un arrotondamento a 7 decimali può cambiare il
  quinto e quindi la chiave del preferito.
- **Video**: `message_media.py:461` (`_body`) tiene i pezzi in una lista e li
  riunisce: fino a 40 MB × 2 in RAM per caricamento.
- **Zone**: `phone_zone_api.py:196` (`covering_zones`) fa `glob` della
  cartella delle zone a ogni chiamata. Il motore (`network.py`) non si tocca.
- **Cache delle immagini**: `private, max-age=86400` in `drawing_photos.py`,
  `avatars.py`, `groups.py`, `message_media.py`; `gear.py` ha già
  `immutable`.
- **Costo fisso**: pool con `check=ConnectionPool.check_connection` e
  `reset=new_session` (`DISCARD ALL`, `db.py:89`); `user_of` apre una
  connessione sua; due `@app.middleware("http")` (`access.py:162`,
  `phone_zone_places.py:121`); `uvicorn.run` senza opzioni
  (`__main__.py:474`). Nel codice nessun `pg_advisory_lock` di sessione,
  nessun `LISTEN`, nessuna tabella temporanea, nessun `set_config(…)`.

## Misure di partenza (2026-12-05, Mac)

`out/TASK-555/misura_geojson.py` e `.txt` nella copia principale: un'ora a
1 Hz inventata (3 600 punti), nessun database.

| Decimali | JSON | gzip livello 6 |
|---|---|---|
| 15 (oggi) | 136,4 KB | 51,8 KB |
| 9 | 94,2 KB | 29,5 KB |
| **7** | **80,1 KB** | **21,5 KB** (−58 %) |

Arrotondare prima a 7 e poi a 5 cambia il quinto decimale in 24 valori su
7 200 (0,3 %): conferma che una chiave fatta da quei punti cambierebbe.
Il resto si misura nella parte che lo cambia, con misure piccole (mai la
suite intera in locale; pytest sempre con il limite duro).

## Parti (una PR ciascuna, in quest'ordine di comodità; nessuna dipende da un'altra)

### A — S4: JIT spento per tutto il database

- Migrazione nuova (numero dal Coordinatore, oggi `0104_jit_off.sql`):
  `DO $$ BEGIN EXECUTE format('ALTER DATABASE %I SET jit = off',
  current_database()); END $$;`. Va bene dentro una transazione; serve il
  proprietario del database (in produzione `POSTGRES_USER`, nei test chi ha
  fatto `CREATE DATABASE`: lo stesso utente). Vale per le connessioni
  **nuove**: sul server dopo il riavvio dell'API che il deploy fa già.
- Si torna indietro con una migrazione dopo: `ALTER DATABASE … RESET jit`.
- `drawing_search.py` resta com'è (il suo `SET LOCAL` diventa innocuo).
- Prima del passo sul server: uno script **solo letture** per il
  Coordinatore (`out/TASK-555/letture-jit.sh`, `BEGIN READ ONLY`,
  `EXPLAIN (ANALYZE)` di 2–3 query pesanti con `SET LOCAL jit = on` e `off`)
  per scrivere nel task file quanto si guadagna davvero.
- Test: dopo le migrazioni, una connessione nuova vede `SHOW jit` = `off`.
- File: `services/api/migrations/0104_jit_off.sql` (nuovo),
  `services/api/tests/test_jit_off.py` (nuovo).
- Passo sul server: deploy con la migrazione, col sì dell'utente; lo script
  lo prepara il Coordinatore.

### B — S5: la stazione sciistica legge meno

- `read_tile` con una piccola cache dei tile già letti, per (percorso,
  `st_mtime_ns`, dimensione), al massimo N tile (N dalla misura della
  dimensione dei tile sul server, solo letture: `ls -l` della cartella `ski`);
  un tile riscritto ha un altro `mtime` e si rilegge.
- `my_days_at` e le query dello sci leggono
  `jsonb_build_object('ski_parts', rs.stats -> 'ski_parts') AS stats`
  invece di `rs.stats`: `stored_parts` resta uguale. `/lines` legge solo
  `r.ski_names`; una sola connessione per richiesta.
- Test: risposte identiche prima e dopo su dati di prova (stesso JSON di
  `/lines`, `/mine`, `/me/ski-season`, giornate, classifica); il tile
  riscritto viene riletto; la cache non supera N.
- File: `services/api/shaperoute_api/ski_extract.py`, `ski_resort_lines.py`,
  `ski_resort_mine.py`, `ski_season.py`, `ski_season_days.py`,
  `ski_resort_board.py`; test esistenti di questi moduli dove servono, più
  `services/api/tests/test_ski_tile_cache.py` (nuovo).
- **Prima del codice**: sono file della TASK-549 (ancora aperta, G2 è solo
  app): via del Coordinatore.
- Passo sul server: deploy del codice, col sì dell'utente.

### C — S6: varie, quattro PR piccole

- **C1 — tracce delle corse a 7 decimali**: solo la colonna `track` (e
  `track_preview`) di `activities.py` e la traccia del link pubblico
  (`post_links.py`, pagina web). **Non** `route` delle corse, **non**
  `drawings.py`, `messages.py`, `drawing_retrack.py`: da lì l'app può fare
  `favoriteKey` (vedi sopra). Prima del codice, una grep nell'app su chi legge
  `track` delle attività dal server, scritta nella PR. Test: stessa forma,
  coordinate a ≤ 7 decimali. File: `activities.py`, `post_links.py` e i loro
  test. `activities.py` è citato da 531/533/544: via del Coordinatore.
- **C2 — video in un file temporaneo**: `_body` scrive i pezzi in un file
  temporaneo nella cartella media mentre arrivano (stesso limite, stesso 422),
  il file va a `media.upload` e si cancella sempre. Test: limite rispettato,
  file temporaneo tolto anche con errore. File: `message_media.py`, il suo
  test.
- **C3 — indice delle zone**: lato API un indice in memoria dei file zona per
  rete, rifatto quando cambia l'`mtime` della cartella (le zone si
  ricostruiscono a parte e si spostano dentro: lo spostamento cambia
  l'`mtime`). `network.py` del motore non si tocca. Test: stessa lista di
  `covering_zones`; zona aggiunta → vista. File: `phone_zone_api.py`, il suo
  test.
- **C4 — `Cache-Control` lungo sulle immagini a indirizzo versionato**:
  **solo se** una verifica mostra che la cache immagini dell'app (expo-image)
  tiene conto di `Cache-Control`; altrimenti si chiude senza codice. Tocca
  `avatars.py`, `groups.py`, `drawing_photos.py`, che la TASK-556 cambierà:
  propongo di passarla alla 556 o di farla dopo di lei (la decide il
  Coordinatore). I media dei messaggi solo se il loro id non torna mai.
- Passo sul server per ogni PR unita, col sì dell'utente (anche raccolte in
  un solo deploy).

### D — S7: costo fisso per richiesta (prima si misura)

- **D0, misura, nessun codice in `services/`**: uno script in
  `out/TASK-555/` che con il database locale dei test (colima, solo i propri
  container) fa N richieste leggere autenticate via ASGI e confronta: oggi;
  `check` solo per connessioni ferme da più di ~30 s + reset leggero al posto
  di `DISCARD ALL`; middleware ASGI puri al posto dei due
  `@app.middleware("http")`. Misura piccola, pochi secondi.
- **D1, solo se D0 mostra ≥ 0,5 ms o ≥ 10 % a richiesta**: `db.py` (check e
  reset) con la precisazione di ADR-0249 (numero dal Coordinatore). Da
  verificare in D0: psycopg 3 e le istruzioni preparate dopo `DISCARD ALL`.
- **D2**: `access.py`, `phone_zone_places.py` come middleware ASGI puri, test
  invariati più uno sullo streaming dei file grandi.
- **D3**: `timeout_keep_alive` ~75 s in `__main__.py` (dietro Caddy).
- `uvicorn[standard]` (httptools, uvloop) **non** fa parte del task: è una
  dipendenza nuova, va chiesta a parte.
- Se D0 mostra meno della soglia, D si chiude con la misura scritta qui.

## File toccati

| Parte | File |
|---|---|
| 0 | `docs/tasks/TASK-555.md` (nuovo) |
| A | `services/api/migrations/0104_jit_off.sql` (nuovo), `services/api/tests/test_jit_off.py` (nuovo) |
| B | `services/api/shaperoute_api/{ski_extract,ski_resort_lines,ski_resort_mine,ski_season,ski_season_days,ski_resort_board}.py`, i loro test, `services/api/tests/test_ski_tile_cache.py` (nuovo) |
| C1 | `services/api/shaperoute_api/activities.py`, `post_links.py`, i loro test |
| C2 | `services/api/shaperoute_api/message_media.py`, il suo test |
| C3 | `services/api/shaperoute_api/phone_zone_api.py`, il suo test |
| C4 | `services/api/shaperoute_api/{avatars,groups,drawing_photos,message_media}.py` (solo se resta in questo task) |
| D | `out/TASK-555/` (D0); `services/api/shaperoute_api/db.py` (D1), `access.py`, `phone_zone_places.py` (D2), `__main__.py` (D3), i loro test |

`STATUS.md`, `DECISIONS.md`, `INDEX.md`, `docs/API.md`, `docs/DATABASE.md`:
solo nel lotto docs del Coordinatore. I test esatti di ogni parte vanno nella
lista mandata al Coordinatore prima del codice.

## Criteri di accettazione

- [ ] Ogni parte ha test deterministici; CI verde; pytest in locale solo sui
      file toccati, col limite duro.
- [ ] Risposte identiche prima e dopo (B, C2, C3, D), provate da un test;
      C1 cambia solo i decimali delle tracce delle corse.
- [ ] Nessun file dell'app, nessuna dipendenza nuova, nessun cambio del
      contratto (`shared-types` invariato).
- [ ] Misure scritte qui (A dalle letture sul server, B dimensione dei tile,
      D0) con i dati in `out/TASK-555/`.
- [ ] Ogni passo sul server col sì dell'utente, script del Coordinatore.

## Esito

Parte 0 scritta il 2026-12-05.
