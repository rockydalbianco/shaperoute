# TASK-570 — Scansione difetti 12-05, gruppo 6: piccoli, da verificare

**Stato**: In corso (A ed E in `main`; resta la voce 3, che aspetta B0)
**Fase**: 5 · **Branch**: `docs/TASK-570-part-0` (parte 0); i branch
del codice sono in «Pull Request»

## Obiettivo

Confermare o scartare le tre voci del gruppo 6 della scansione dei difetti
del 2026-12-05 (`out/prova-app-2026-12-05/PROPOSTE.md`, «Gruppo 6»), e
dare per quelle confermate la correzione, la divisione in PR e i file.
L'utente ha detto sì a tutti e sei i gruppi; il gruppo 6 non chiede
scelte di prodotto.

## Contesto da leggere

- `docs/ROUTE_ENGINE.md` «Partenze vicine (TASK-076)» (voce 3)
- `services/api/shaperoute_api/route_store.py` docstring e `SAME_ROUTES_AS`;
  `route_archive.py` docstring (voce 3)
- memoria «engine change needs same-routes proof» (voci 2 e 3)

## Esito della parte 0 (2026-12-05, letto su `origin/main` def98dec)

### Voce 1 — Volo IGC lungo: **confermata, solo in un punto**

- In Node 24 `Math.max(...a)` va in `RangeError: Maximum call stack size
  exceeded` già a **125 000** valori (100 000 passa). Hermes non c'è sul Mac
  (solo `hermesc`, nessuna VM): la misura su Hermes non è fatta; jest gira
  in Node, quindi il test della correzione riproduce l'errore.
- Un IGC si tiene intero (`imports/importFile.ts:161-171` e `:205-211`: il
  `flight` è ogni punto con tempo crescente, `MAX_POINTS` vale solo per la
  linea). Un record B è di circa 37 byte: 25 MB sono fino a ~650 000 fix;
  un volo di 7 h a 5 Hz ne ha ~126 000.
- **L'unico spread su ogni fix è `air/flightAnalysis.ts:205-212`**
  (`heights`, `maxAltM`). Gli altri tre segnalati ricevono serie già corte:
  - `air/FlightCharts.tsx:107-108` e `:276`: `samples` di `samplesOf`
    (al più `MAX_SAMPLES` = 600), poi `columnsOf`;
  - `air/widgets/AltitudeChart.tsx:29-30`: `series` = `altitudeSeries`
    (`instrument.ts:236`), `CHART_BARS` barre;
  - `air/sameTakeoff.ts:68`: un valore per volo confrontato.
  Scartati. Visti anche gli altri spread dell'app (`grep 'Math.(max|min)(...'`):
  tutti su serie corte (figure, mesi, uscite, campioni del cuore).
- **Correzione**: un ciclo per il massimo delle quote in `analysisOf`,
  senza l'array `heights` intermedio. Gli altri tre restano come sono.

### Voce 2 — Latitudine ±90: **confermata; antimeridiano solo una nota**

- `route_engine/models.py:197` `check_start` accetta |lat| ≤ 90. Misurato
  con `area_around([p])`: a 89,99° il riquadro va da −15,8° a 35,8° di
  longitudine; a 90° `local_to_latlon` divide per cos 90° e dà
  ±7,3·10¹³; `download_box` lo stringe a −180…180, 89,9…90. Nessun crash:
  finisce in un download vuoto o fallito.
- `check_start` vale per ogni ingresso: `RouteRequest.start` e `near`,
  le nuotate, `anchored.py`, la CLI, `images.py`, `stroke_matches.py`.
  L'API trasforma già `InvalidRequestError` in 422 (`app.py:883-890`),
  quindi basta il motore: né `schemas.py` né `app.py`.
- **Correzione**: `MAX_START_LAT = 85.0` in `models.py`, e
  `latitude must be between -85 and 85, got …` (il test dell'API controlla
  solo «latitude must be between», `test_routes.py:78`; la CLI controlla il
  testo intero, `test_cli.py:49,51`). Nessun telefono manda |lat| > 85:
  ci sono solo l'oceano e il ghiaccio; Alert, il posto abitato più a nord,
  è a 82,5°.
- **Antimeridiano**: non si gestisce. Con un solo punto `download_box` si
  ferma a ±180 (−16,8°, 179,99° → est 180,0); una forma che passa ±180 non
  trova strade dall'altra parte e fallisce come forma non disegnabile.
  Di terra entro una forma da ±180 ci sono solo Taveuni e Vanua Levu (Figi),
  la Čukotka e l'isola di Wrangel. Gestirlo vuol dire avvolgere la
  longitudine nel riquadro, nelle zone in cache e nei loro nomi: troppo per
  il guadagno. Resta una riga in `ROUTE_ENGINE.md` (PR docs).
- `models.py` è dentro `apps/mobile/assets/engine/engine.zip` e conta
  nell'impronta di `route_store`: la PR rifà lo zip (in coda, uno alla volta)
  e porta la prova dei percorsi uguali.

### Voce 3 — Partenze vicine sotto carico: **confermata, è un difetto vero**

- `nearby_starts.plan_nearby` (`:764-806`): `workers_that_fit(...,
  free_mb())` toglie partenze vicine quando la memoria non basta, e chi non
  finisce entro la scadenza (`grace_s` 8 s, `budget_s` 25 s, 3 s dopo una
  partenza già buona) viene lasciato. La scelta (`_choose`) è fra quelle
  arrivate: sotto carico **può cambiare il percorso scelto**, non solo le
  alternative.
- **Due depositi tengono questa risposta, con l'impronta del motore nella
  chiave, per 30 giorni (`KEEP_S`)**:
  - `route_store` (i file degli esempi dal centro di una città), «with its
    alternatives»;
  - `route_archive` (ADR-0256, le righe nel database da ogni partenza,
    `put_plan`), sia da `jobs._keep` (`jobs.py:312-325`) sia dal ridisegno
    di `RouteArchive.nearby` (`route_archive.py:289-295`).
  Nessuno guarda `NearbyPlan.skipped` né le partenze arrivate tardi. Una
  risposta ridotta resta quindi a chiunque chieda lo stesso per un mese, o
  fino a un'impronta nuova.
- Quanto succede: nelle righe `job_times` del server salvate sul Mac
  (`out/coordinatore/passo1x-23`, `out/TASK-436`, `out/TASK-464`, 392 job
  distinti, prima di 553 M-c) 142 job hanno pianificato partenze vicine;
  **17 (12%) ne hanno almeno una senza risposta in tempo** (6 tutte), e una
  partenza vicina è stata scelta in 54 su 142 (38%). Dopo M-c (forkserver,
  passo 43) i ritardi dovrebbero calare: va misurato di nuovo.
- I test usano `processes=False` (deterministico); la prova dei percorsi
  uguali gira così, quindi resta valida: il problema è solo cosa si tiene.
- **Correzione**: `NearbyPlan.whole: bool = True` nel motore, falso quando
  `plan_nearby` ha tolto partenze per la memoria o ne ha lasciata una in
  ritardo (non per `NEARBY_MAX_NODES`, che dipende solo dal grafo). Nell'API
  una risposta con `whole` falso **non si tiene** (né `route_store` né
  `route_archive`): il prossimo che chiede la ridisegna e la tiene se arriva
  intera. Al 12% di oggi vuol dire un job su otto in più da ridisegnare,
  non un esempio perso.
  Scartata l'alternativa senza motore: leggere `skipped` e le note
  «still running» dall'API dipende dal testo del log.

## Pull Request

L'ordine è A, poi B0, poi E, poi B. A è indipendente; E e B solo dopo il
via del Coordinatore.

**A — app, `fix/TASK-570-a-flight-max-alt`** (filone Parapendio; si può
fare subito al via; `air/` è libero: nessun worktree né PR aperta lo tocca
il 2026-12-05). Di `air/` cambiano solo i due file qui sotto; `imports/`
non si tocca (`importFile.ts` è stato solo letto).

```
apps/mobile/src/air/flightAnalysis.ts        # ciclo per maxAltM
apps/mobile/src/air/flightAnalysis.test.ts   # 200 000 fix: maxAltM giusto, nessun RangeError
```

Il test, se `analysisOf` su 200 000 fix supera i 5 s di jest in CI, prova
un `highestOf` esportato da `flightAnalysis.ts` sui 200 000 valori e
`analysisOf` su un volo corto. Controllo locale: solo quel file,
`CI=true --maxWorkers=2 </dev/null`, più `tsc`.

**B0 — misura, nessun codice (Coordinatore)**: dopo il passo 43 (M-c sul
server), qualche giorno di `job_times` (`out/TASK-553/lettura_job_times.py`):
quanti job con una partenza vicina `-`. Se sono quasi zero, la voce 3 resta
una nota in `ROUTE_ENGINE.md` ed E porta solo la voce 2.

**E — motore, `fix/TASK-570-e-engine-limits`** (553 M-c è già in `main`,
def98dec; coda di `engine.zip`, uno alla volta: 565 A+B+D → 568 3-1/3-2 →
570; la mergia l'utente; sul server con un passo del Coordinatore)

```
services/route-engine/route_engine/models.py          # MAX_START_LAT = 85
services/route-engine/route_engine/nearby_starts.py   # NearbyPlan.whole (solo se B0 lo chiede)
services/route-engine/tests/test_cli.py               # testo nuovo, 85,1 rifiutato, 85 accettato
services/route-engine/tests/test_start_limits.py      # nuovo: check_start a ±85/±85,1/±90, start e near
services/route-engine/tests/test_nearby_workers.py    # whole falso con free_mb basso e con una in ritardo
apps/mobile/assets/engine/engine.zip                  # rifatto per ultimo (uno alla volta)
services/api/shaperoute_api/route_store.py            # righe SAME_ROUTES_AS (motore e nuotate; paddle se si muove)
```

Prova `test_same_routes.py` sul Mac col codice del worktree prima del
primo push: gli stessi hash, poi le righe `nuova → precedente`.
`route_store.py` e la fixture col sì del Coordinatore.

**B — API, `fix/TASK-570-b-keep-whole-only`** (dopo E; solo se B0 lo chiede)

```
services/api/shaperoute_api/jobs.py                   # _keep salta quando times.nearby.whole è falso
services/api/shaperoute_api/route_archive.py          # nearby(): put_plan solo se whole
services/api/tests/test_jobs.py                       # non tenuto se non intero, tenuto se intero
services/api/tests/test_route_archive_redraw.py       # lo stesso per il ridisegno
```

Nessuno di questi file è fra quelli già presi oggi (`messages.py`,
`profile_photos.py`, `photo_limits.py`, `drawing_photos.py`, `gear.py`,
`drawings.py`, `photo_posts.py`, `reads.py`, `app.py`, `phone_zone_*.py`,
`schemas.py`). Solo `engine.zip` aspetta la coda.

**Docs (al Coordinatore, nel PR docs del giorno)**: `ROUTE_ENGINE.md`
(limite ±85, antimeridiano non gestito, cosa si tiene delle partenze vicine
sotto carico), `API.md:1062` (la latitudine impossibile ora vale oltre
±85), una voce ADR se E porta `whole` (numero dal Coordinatore).

## Stato al 2026-12-05 sera

- **A** — #2045 unita (`51e60eb5`); va sul telefono con l'OTA del
  Coordinatore.
- **E** — #2088 unita (`01c974cc`), solo voce 2: `MAX_START_LAT = 85`,
  prova dei percorsi uguali `8a02091b6e7f` (9 hash uguali a
  `f7896790c1f0`), righe `SAME_ROUTES_AS` per motore, nuotate e paddle,
  `engine.zip` rifatto. Sul server con lo step 44 (12:42Z, server
  `8f1765ff`, risposte uguali); sul telefono con l'OTA 38.
- **B0** — del Coordinatore. Le righe dei tempi di prima degli step 43 e 44
  sono perse: il grep cercava `job_times`, ma la riga del log è
  `job <id>: times …`. Da passo45 il Coordinatore le salva prima di ogni
  deploy in `out/coordinatore/logs/` (`grep -E 'job [^ ]+: times '`) e le
  somma finché l'impronta resta `8a02091b6e7f`; se un'altra PR del motore
  la cambia, il conto riparte. La base di prima è il 12% della voce 3.
- **Regola di B0** (accordata col Coordinatore): con
  `out/TASK-553/lettura_job_times.py`, per id distinto, servono almeno
  **50 job con partenze vicine**. Il Coordinatore manda quattro numeri:
  job con partenze vicine, con almeno un `-`, con tutti `-`, con
  `chosen` ≠ 0. Poi:
  - 0–1 con un `-` → la voce 3 resta una nota in `ROUTE_ENGINE.md` (PR
    docs del giorno) e il task si chiude;
  - ≥3 → `NearbyPlan.whole` nel motore (la stessa procedura di E: prova
    dei percorsi uguali, `SAME_ROUTES_AS`, `engine.zip` per ultimo, la
    mergia l'utente) e poi PR B; ADR-0444 tenuta dal Coordinatore;
  - 2 → altri 50 job.
- La sessione di A ed E è archiviata: a B0 il Coordinatore apre una
  sessione nuova che parte da questo file.

## Criteri di accettazione

- [x] A: un volo di 200 000 fix ha `maxAltM` giusto, senza `RangeError`.
- [x] E: `check_start` rifiuta |lat| > 85 con 422 `invalid_request`
      dall'API e accetta 85; i percorsi di `test_same_routes` restano uguali.
- [ ] E/B (se B0 li chiede): una risposta con una partenza vicina tolta
      per la memoria o in ritardo non entra né in `route_store` né in
      `route_archive`; una intera sì.

## Fuori scope

- Gestire l'antimeridiano.
- Rendere `plan_nearby` deterministico sotto carico: le scadenze servono a
  restare nei 30 s (PRODUCT.md).
- Gli altri spread dell'app su serie corte.
- Inviare il volo intero alla mappa o all'analisi con meno punti.
