# TASK-555 — Server: piccole migliorie sicure (JIT, tile dello sci, tracce, costo fisso)

**Stato**: Done (2026-12-05) · A #1978, B #1984, C2+C3 #1985, D2 #1987,
D3 #2004 in `main`; C1 chiusa senza codice; C4 passa alla 556; D1 ferma.
Sul server col passo 41 (2026-12-05, `3b17c837`)
**Fase**: 5 · **Branch**: parte 0 `docs/TASK-555-part-0` (senza PR, la
raccoglie il lotto docs del Coordinatore); poi una PR per parte
**Numero**: dal Coordinatore (fork 4), 2026-12-04; avvio dell'utente il
2026-12-05 («avvia la 555»)
**Migrazione**: una sola, per la parte A: `0104_jit_off.sql`, assegnata dal
Coordinatore il 2026-12-05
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
  `st_mtime_ns`, dimensione), al massimo 8 tile (la dimensione dei tile sul
  server, se serve, la legge il Coordinatore: `ls -l` della cartella `ski`);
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

- **C1 — chiusa senza codice (2026-12-05)**: è già fatta. Dalla TASK-501
  (O11, `answer_lines.py`) l'API riscrive le tracce a 6 decimali prima di
  risponderle (`short_line`, in `activities.py`, `post_links.py`,
  `drawings.py`, `favorites.py`, `group_runs.py`); il 15 di `ST_AsGeoJSON`
  vale solo tra PostgreSQL e l'API. Scendere a 7 lì romperebbe `short()`,
  che sceglie il sesto decimale guardando il valore intero per restare nella
  cella a 5 decimali di `line_key`/`favoriteKey`: arrotondato prima, circa 3
  valori su mille cambiano cella (misura sopra). La lettura del 12-04 non
  aveva visto `answer_lines.py`.
- **C2 — una sola copia del video in memoria**: il picco non era solo in
  `_body` (lista di pezzi + `join`), ma in `media_files.without_metadata`,
  che copiava il file due volte (`bytearray(data)` e `bytes(out)`): fino a
  ~120 MB per un video da 40 MB. Ora `_body` riempie un `bytearray` (stesso
  limite, stesso 422) e `blank_metadata` azzera i metadati sul posto:
  ~40 MB, file scritto uguale byte per byte. File: `message_media.py`,
  `media_files.py` (chiesto al Coordinatore il 2026-12-05) e i loro test.
  Nella stessa PR di C3.
- **C3 — indice delle zone**: lato API un indice in memoria dei file zona per
  rete, rifatto quando cambia l'`mtime` della cartella (le zone si
  ricostruiscono a parte e si spostano dentro: lo spostamento cambia
  l'`mtime`). `network.py` del motore non si tocca. Test: stessa lista di
  `covering_zones`; zona aggiunta → vista; rilettura almeno ogni 60 s, se due
  cambi cadono nello stesso scatto dell'orologio della cartella. Serve solo
  alle zone «larghe» (`margin_m` oltre il normale, TASK-214 parte E): la zona
  normale passa da `covering_path` del motore, che non si tocca. File:
  `phone_zone_api.py`, il suo test.
- **C4 — `Cache-Control` lungo sulle immagini a indirizzo versionato**:
  **solo se** una verifica mostra che la cache immagini dell'app (expo-image)
  tiene conto di `Cache-Control`; altrimenti si chiude senza codice. Tocca
  `avatars.py`, `groups.py`, `drawing_photos.py`, che la TASK-556 cambierà:
  propongo di passarla alla 556 o di farla dopo di lei (la decide il
  Coordinatore). I media dei messaggi solo se il loro id non torna mai.
  **Ferma** (Coordinatore, 2026-12-05): si decide con la parte 0 della 556.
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
  **Ferma** (Coordinatore, 2026-12-05): il guadagno è una stima dal Mac e
  supera la soglia di poco, mentre togliere `DISCARD ALL` cambia una garanzia
  di ADR-0249 (nessuno stato di sessione passa da una richiesta all'altra).
  Da riaprire con una misura sul server e la decisione dell'utente; il
  Coordinatore la mette nell'elenco per l'utente.
- **D2**: `access.py`, `phone_zone_places.py` come middleware ASGI puri, test
  invariati più uno sullo streaming dei file grandi.
- **D3**: `timeout_keep_alive` in `__main__.py` (dietro Caddy). Visto il
  2026-12-05: cinque file di test sostituiscono `uvicorn.run` con una
  funzione `(app, host, port)` (`test_email_rounds`, `test_phone_zone_places`,
  `test_phone_zone_api`, `test_warm_zones`, `test_connection_pool`), quindi D3
  li tocca tutti; il valore giusto è sopra i 2 minuti di keep-alive che Caddy
  usa verso l'API (130 s). **Rimandata** (Coordinatore, 2026-12-05): niente
  PR in più con la coda lunga. Il motivo vero non è la velocità: uvicorn
  chiude una connessione ferma dopo 5 s, Caddy la tiene per 2 minuti e può
  riusarla proprio mentre l'API la chiude; Go ripete da solo le GET, una POST
  invece può finire in un 502. Per contarli, `out/TASK-555/letture-502.sh`
  (solo letture dei log di Caddy, lo lancia il Coordinatore). Se i 502 ci
  sono davvero, D3 diventa una correzione e si fa a coda scesa: 130 s e i
  cinque test.
  Letto dal Coordinatore il 2026-12-05: sul server Caddy è un servizio
  systemd dell'host, non un container (lo script ora legge
  `journalctl -u caddy`). In 14 giorni il journal ha 97 righe (solo errori,
  nessun totale delle richieste) e 6 risposte 502: 3 × «EOF», 3 ×
  «connection reset by peer» verso `127.0.0.1:8000`. Sono le stesse cause
  sia di un riavvio dell'API sia della connessione riusata; nello stesso
  periodo ci sono stati 2–3 deploy (passi 37–39). Il confronto tra l'ora dei
  6 e l'ora dei passi decide: se cadono tutti sui deploy, D3 si chiude.
  Confronto (Coordinatore, 2026-12-05): i 3 GET `/route-jobs/…` delle
  2026-11-28 04:25Z cadono sul passo 28 (riavvio); le 3 POST `/route-jobs`
  con «EOF» (11-28 05:49Z, 12-03 10:19Z, 12-03 19:38Z) sono a 84, 96 e 131
  minuti dal deploy più vicino: è la connessione riusata, e Caddy non
  riprova le POST. **D3 diventa una correzione**, solo nel codice dell'API
  (nessun cambio al Caddyfile): `KEEP_ALIVE_S = 130` in `__main__.py`,
  `timeout_keep_alive` di uvicorn oltre i 2 minuti di Caddy, test nuovo
  `tests/test_keep_alive.py` e `**_` nei cinque test che sostituiscono
  `uvicorn.run`. Commit locale sul ramo `fix/TASK-555-d3-keep-alive`
  (95 test verdi). Lista approvata dal Coordinatore il 2026-12-05: una PR
  sola, da `main` dopo #1985 e #1987, push a coda scesa; entra nel passo 41
  col sì dell'utente, poi il Coordinatore rilegge i 502 dal journal a
  distanza di giorni. Nessuna ADR: basta questa nota. **Vincolo**: vale
  finché il Caddyfile non mette un `transport`; chi aggiunge un `keepalive`
  lo tiene sotto i 130 s di `KEEP_ALIVE_S`.
- `uvicorn[standard]` (httptools, uvloop) **non** fa parte del task: è una
  dipendenza nuova, va chiesta a parte.
- Se D0 mostra meno della soglia, D si chiude con la misura scritta qui.

**D0, misurato il 2026-12-05** (Mac, `out/TASK-555/misura_d0.py` e `.txt`):

| Cosa | Oggi | Cambiato |
|---|---|---|
| GET piccola via ASGI, due `@app.middleware("http")` | 614 µs (+447 µs su nessun middleware) | due middleware ASGI puri: 152 µs (−15 µs) |
| `connect()` + `SELECT 1` del pool | 4,9 giri | senza check 3,6; senza `DISCARD ALL` 3,7; senza tutti e due 2,1 |

Un giro sul Mac costa 508 µs (porta di colima); sul server, con API e
database nella stessa rete docker, molto meno: stimo 0,15–0,3 ms risparmiati
a `connect()`, due a richiesta autenticata. D2 da solo supera la soglia e non
tocca ADR-0249; D1 la supera di poco e la rivede. Il pool ha già
`prepare_threshold=None` per via di `DISCARD ALL`: D1 deve tenerne conto.
Ordine proposto al Coordinatore: D2 con D3, poi D1 col numero dell'ADR.

## File toccati

| Parte | File |
|---|---|
| 0 | `docs/tasks/TASK-555.md` (nuovo) |
| A | `services/api/migrations/0104_jit_off.sql` (nuovo), `services/api/tests/test_jit_off.py` (nuovo) |
| B | `services/api/shaperoute_api/{ski_extract,ski_resort_lines,ski_resort_mine,ski_season,ski_season_days,ski_resort_board}.py`, i loro test, `services/api/tests/test_ski_tile_cache.py` (nuovo) |
| C1 | — (chiusa senza codice) |
| C2 | `services/api/shaperoute_api/message_media.py`, `media_files.py`, i loro test |
| C3 | `services/api/shaperoute_api/phone_zone_api.py`, il suo test |
| C4 | `services/api/shaperoute_api/{avatars,groups,drawing_photos,message_media}.py` (solo se resta in questo task) |
| D | `out/TASK-555/` (D0); `db.py` (D1, ferma); `access.py`, `phone_zone_places.py`, `tests/test_access.py`, `tests/test_phone_zone_places.py` (D2); `__main__.py`, `tests/test_keep_alive.py` (nuovo) e i sette test di `uvicorn.run`: i cinque sopra più `test_main.py` e `test_accounts.py` (D3, sì del Coordinatore) |

`STATUS.md`, `DECISIONS.md`, `INDEX.md`, `docs/API.md`, `docs/DATABASE.md`:
solo nel lotto docs del Coordinatore. I test esatti di ogni parte vanno nella
lista mandata al Coordinatore prima del codice.

## Criteri di accettazione

- [x] Ogni parte ha test deterministici; CI verde; pytest in locale solo sui
      file toccati, col limite duro.
- [x] Risposte identiche prima e dopo (B, C2, C3, D), provate da un test;
      C1 chiusa senza codice.
- [x] Nessun file dell'app, nessuna dipendenza nuova, nessun cambio del
      contratto (`shared-types` invariato).
- [x] Misure scritte qui (A dalle letture sul server, D0, i 502 di D3) con i
      dati in `out/TASK-555/`; la dimensione dei tile non è servita (la
      cache tiene al massimo 8 tile qualunque sia la loro dimensione).
- [x] Ogni passo sul server col sì dell'utente, script del Coordinatore:
      passo 41.

## Esito

Parte 0 scritta il 2026-12-05.

- **A** (2026-12-05): PR #1978. Letture sul server (Coordinatore,
  `out/TASK-555/letture-jit.txt`): `runs` ha 15 righe, nessuna query si
  avvicina a `jit_above_cost`: oggi nessun guadagno, è una protezione per
  quando le tabelle crescono. Il `search_path` già impostato sul database
  resta.
- **B** (2026-12-05): PR #1984, cache di 8 tile e `PARTS_COLUMN`; 80 test
  dello sci verdi in locale. Anche qui il guadagno cresce con i dati.
- **C1** chiusa senza codice; **C2+C3** PR #1985 (sì del Coordinatore su
  `media_files.py`); **C4** ferma; **D0** misurato.
- **D2** (2026-12-05): PR #1987, i due middleware come ASGI puri; un test
  tiene il middleware di prima parola per parola e prova stesse risposte e
  stessi header su nove richieste. **D1** ferma; **D3** correzione dei 502 (sopra).
- **D3** (2026-12-05): PR #2004, merge `897bf8ef`. Al momento del rebase su
  `main` erano due i test in più che sostituivano `uvicorn.run` senza `**_`
  (`test_main.py`, `test_accounts.py`): aggiunti col sì del Coordinatore,
  9 file in tutto; una ricerca su `services/` non ne trova altri.
- **Chiusura** (2026-12-05): tutte le parti con codice sono in `main`.
  Restano, fuori da questo task:
  - **passo 41** FATTO (sì dell'utente, script del Coordinatore,
    2026-12-05 08:16Z, server a `3b17c837`): 0104 applicata (`SHOW jit` =
    off sulle connessioni nuove), `KEEP_ALIVE_S` 130 in esecuzione, senza
    chiave 401 anche su una strada che non esiste, con chiave 200, nessun
    Traceback. Resta la rilettura dei 502 delle POST dal journal di Caddy
    tra qualche giorno (`out/TASK-555/letture-502.sh`, sola lettura, la fa
    il Coordinatore);
  - **C4** si decide con la parte 0 della TASK-556;
  - **D1** si riapre solo con una misura sul server e la decisione
    dell'utente (la tiene in lista il Coordinatore).
- Letture JIT, dettagli: nessuna riga «JIT:» nei piani (costi stimati tra 9
  e 19, contro una soglia di 100 000); il 3,07 → 0,28 ms di Q2 è la prima
  esecuzione a freddo, non il JIT.

## Nota per il giorno dell'accensione delle foto del cibo (TASK-489 M5)

Dalla scansione 12-04, scelta dell'utente su qwen3: «Sì, così». Il
`KEEP_ALIVE` di 15 minuti resta; qwen3 si scarica solo quando una lettura di
foto del cibo non trova memoria. Letto sul server dal Coordinatore il
2026-12-05: nessun contenitore Ollama acceso (servizi db, data-owner,
offsite, api, backup; RAM 5,7 su 7,7 GB). Oggi non c'è niente da cambiare:
da riguardare quando la 489 M5 accende le foto del cibo.
