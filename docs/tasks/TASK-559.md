# TASK-559 — CI più veloce e più leggera (gruppo 7 della scansione del 2026-12-04)

**Stato**: Done · 2026-12-05 · tutte le parti in main (C1a, C5a, C4, C2,
C1b, C5b, C3, C5c), più la cache di Jest tolta (#2071) e il seguito C1b
(#2084). Esito in fondo
**Fase**: 5 · **Filone**: piccola corsia (CI)
**Branch**: parte 0 `docs/TASK-559-part-0` (senza PR, la raccoglie il
Coordinatore); poi una PR per parte, ognuna da `main`
**ADR**: ADR-0437 per C2 (filtro dei job per area); ADR-0365 (riservata
alla TASK-439) per C1b. Le voci intere vanno sul ramo docs, non nelle PR di
codice
**Dipende da**: TASK-393 / ADR-0331 (`tools/ci_changes.py`, job verdi con lo
stesso nome), TASK-438 (le 4 parti dell'API), TASK-248 (tempi massimi,
`faulthandler_timeout`)
**Si incrocia con**: TASK-439 (il «database modello dei test», mai avviato,
senza task file; ADR-0365 riservata): è la parte C1b qui sotto, vedi
«Domande al Coordinatore»

## Obiettivo

La CI costa meno minuti e meno coda **senza che nessun controllo prenda
meno errori**: stessi test, stessi check obbligatori (`route-engine`,
`mobile`, `api`, `ai`), stesso «su main gira tutto».

## Contesto da leggere

- `out/prova-app-2026-12-04/PROPOSTE.md`, «Gruppo 7 — CI più veloce».
- `out/prova-app-2026-12-04/lettura/ci-test-repo.md`, punti 1–8 (misure
  `gh` su `main` f93fb423).
- `.github/workflows/ci.yml`, `tools/ci_changes.py`, `tools/ci_api_shards.py`,
  `services/api/tests/conftest.py`.
- `docs/AGENTI.md`, tabella dei file: `conftest.py` e `ci.yml` «si chiede al
  coordinatore».

## Il «prima», misurato

Run verde di `main` 47162777921 (2026-12-03, f93fb423), dal rapporto:

| job | durata | note |
|---|---|---|
| api-tests ×4 | 933 / 1023 / 1271 / 1290 s | mediana 1,26 s per test, quasi tutto setup del DB |
| route-engine | 601 s | engine 438 s + tools 133 s (featured_catalog 51 s, sample_feed 25 s) |
| mobile | 517 s | npm ci 45, lint+prettier 103, tsc 25, jest 328 |
| docker | 375 s | ARM64 con QEMU 272 s |
| ai | 18 s | |

≈ 100 minuti-runner per run, cammino critico ≈ 21–22 min, 8 runner per
run. Il «dopo» si misura su un run di `main` dopo ogni merge (pochi
`gh run view --json jobs`, attenti al rate limit) e si scrive nella riga
della parte qui sotto.

## Le parti, in ordine

Ogni parte: una PR da `main`, CI verde, il «dopo» misurato. Nessuna parte
cambia cosa viene provato.

### C1a — PostgreSQL dei test senza fsync, su tmpfs

- **Cosa**: in `_docker_server()` di `conftest.py` il container postgis
  parte con `-c fsync=off -c synchronous_commit=off -c full_page_writes=off`
  e `--tmpfs /var/lib/postgresql/data`. Il database è usa-e-getta: nessun
  dato da proteggere da un crash. Con `SHAPEROUTE_TEST_DATABASE_URL` (un
  server dato da fuori) non cambia nulla.
- **File toccati**: `services/api/tests/conftest.py`.
- **Prova**: in locale un file solo prima e dopo (`test_activities.py`,
  94 test), col wrapper perl; in CI le 4 parti verdi; «dopo» = durata delle
  4 parti sul run di `main`.
- **Rischio**: nessuno sulla semantica SQL. Il container resta `--rm` e
  `_removal` con `-v` (TASK-274).

### C5a — Il catalogo letto una volta nei test di `tools/`

- **Cosa**: `starts()` di `tools/test_featured_catalog.py` con
  `functools.cache` (restituisce dati in sola lettura: tuple, o una copia);
  in `tools/test_sample_feed.py` il catalogo letto una volta in un fixture
  di modulo al posto delle tre `read_catalogue(DEFAULT_SEED)`.
- **File toccati**: `tools/test_featured_catalog.py`,
  `tools/test_sample_feed.py`.
- **Prova**: i due file in locale, prima e dopo (stesso numero di test,
  stessi esiti); «dopo» = step «Tools» del job route-engine.

### C4 — Job mobile: cache e il file Jest oltre il suo limite

- **Cosa**:
  1. `actions/cache` per `node_modules` (radice e workspace; chiave
     `package-lock.json` + `.nvmrc` + sistema), `npm ci` solo se la cache
     manca;
  2. ESLint e Prettier con `--cache --cache-strategy content`, cache in
     `actions/cache` (un file cambiato si controlla sempre: la strategia
     «content» guarda il contenuto, non la data);
  3. la `cacheDirectory` di Jest in `actions/cache` (chiave lockfile +
     config jest, `restore-keys` per il resto);
  4. `exploreCatalogEdit.test.ts` (65,8 s con un timeout di 60 s) diviso in
     più file per gruppi di città, gli stessi casi, con un test che
     controlla che l'unione dei gruppi sia tutto il catalogo (nessuna città
     persa).
  Gli script `lint`/`format:check` restano quelli che usano gli sviluppatori:
  i flag di cache vanno nei passi di `ci.yml` o in script `:ci` nuovi.
- **File toccati**: `.github/workflows/ci.yml` (job `mobile`),
  `package.json` e `apps/mobile/package.json` solo se servono script `:ci`
  (niente dipendenze), `apps/mobile/src/route/exploreCatalogEdit.test.ts`
  (diviso), i file nuovi `apps/mobile/src/route/exploreCatalogEdit.*.test.ts`
  e, se serve, un modulo comune nuovo per i casi.
- **Prova**: i file Jest toccati in locale (`CI=true`, `</dev/null`); `tsc`;
  in CI due run della PR (il secondo con le cache calde) e il numero di
  suite e di test di Jest **uguale** a prima (1536 suite → 1536 + i file
  nuovi − 1; 11 865 test + il test d'unione); «dopo» = job mobile su `main`.
- **Rischio**: cache sbagliata → si cambia chiave. Nessun test saltato:
  lo dice il conteggio.

### C2 — Un filtro per area in `tools/ci_changes.py`

- **Cosa**: `ci_changes.py` scrive, oltre a `code`, un'uscita per job
  (`engine`, `api`, `ai`, `mobile`, `docker`); ogni job usa la sua. Ogni job
  ha le sue radici più le **letture incrociate** (i test API leggono
  `packages/shared-types/fixtures` e file dell'app: `src/explore/*.json`,
  `presets.ts`, `sampleFeed.json`, `fields.ts`, `egm96Grid.ts`,
  `tokens.ts`, `languages.ts`, `favoriteKey.ts`, `App.tsx`,
  `assets/engine/`, `assets/ui/`, `src/nutrition/`, …; i test di `tools/`
  leggono `catalog/` e `src/explore/`; il job mobile legge `catalog/` e dati
  in `services/`). Le regole di oggi restano: su `push` a `main` tutto
  gira; senza merge commit o con git in errore tutto gira; un percorso che
  nessuna regola conosce fa girare tutto; il job saltato finisce verde con
  lo stesso nome (ADR-0331). Si parte prudenti: l'unico salto nuovo
  garantito è «PR solo dentro `apps/mobile/`, fuori dalle letture
  incrociate» → niente API×4, engine, docker, ai (35 dei 60 ultimi PR).
- **La guardia** (test nuovo in `tools/`): legge i `.py` di `services/` e
  `tools/`, raccoglie le stringhe che nominano un file o una cartella che
  esiste sotto `apps/` o `packages/` (per nome di file, così prende anche i
  percorsi costruiti con `Path(...) / "src" / ...`), e fallisce se uno non è
  coperto dalla lista delle letture incrociate. Così la lista non invecchia
  quando un test nuovo legge un file dell'app.
- **File toccati**: `tools/ci_changes.py`, `tools/test_ci_changes.py`,
  `.github/workflows/ci.yml` (solo le condizioni `if:` dei passi), un file
  nuovo per la guardia (`tools/test_ci_cross_reads.py`).
- **Prova**: test deterministici su percorsi inventati per ogni job (solo
  app, solo API, solo docs, misto, percorso sconosciuto, lettura
  incrociata) e sulla guardia (un `.py` finto che legge un file dell'app non
  in lista → fallisce); in CI una PR di prova solo-app vista saltare i job
  giusti (log di `Changes`), e il run di `main` dopo il merge con tutto.
- **Rischio**: un test che legge un file dell'app non visto dalla guardia
  non gira sulla PR; lo prende `main` (tutto gira) — un main rosso dopo il
  merge, non un bug in produzione. Serve una voce ADR (regola nuova sui
  job): numero dal Coordinatore.

### C1b — Un database modello migrato una volta, clonato per test

È la TASK-439 (vedi «Domande al Coordinatore»).

- **Cosa**: in `conftest.py` un fixture di sessione crea `test_template`,
  ci applica le migrazioni una volta, e un fixture nuovo dà a ogni test
  `CREATE DATABASE x TEMPLATE test_template STRATEGY FILE_COPY` (PG 16
  dell'immagine). `database_url` (vuoto) resta per i test che provano le
  migrazioni da uno stato vecchio o vuoto: in 27 file ci sono test così
  (`migrate(...)` con argomenti o col risultato confrontato:
  test_accounts, test_activities, test_favorites, test_contact, i test
  `*_api.py` degli sport, …). I fixture `database` che fanno solo
  `Database(url).migrate()` (48 definizioni) passano al clone.
  Prima del codice si decide, file per file, quali test restano sul vuoto:
  la scelta sicura è «il default resta vuoto, si sposta sul clone solo chi
  migra e basta», così un test dimenticato è solo lento, non sbagliato.
- **File toccati**: `services/api/tests/conftest.py` e i `services/api/tests/test_*.py`
  con un fixture `database` che migra soltanto (la lista esatta va nella PR,
  circa 48 file). Sono file in cui altri task aggiungono test: la parte
  parte quando gli altri PR dell'API sono pochi, e si fa a gruppi se serve.
- **Prova**: `test_migrations_apply_once_each` e i test di upgrade restano
  sul database vuoto e verdi; in locale un file prima e dopo; in CI il
  numero di test raccolti uguale a prima (lo stampa «Every test is in a
  shard»). Poi, se le parti scendono sotto ~8 min, `shard: [1, 2]` al posto
  di 4 (riga della matrice in `ci.yml`, la logica è già in
  `ci_api_shards.py`).
- **Rischio**: un test spostato sul clone che in realtà provava le
  migrazioni: per questo il default resta vuoto e si sposta per scelta.

### C5b — Parti dell'API bilanciate sui casi veri

- **Cosa**: `tools/ci_api_shards.py` pesa ogni file per i casi raccolti da
  `pytest --collect-only` (i `parametrize` contano) invece dei `def test_`.
  Il controllo «ogni test in una parte» resta. Va fatta dopo C1b: con il
  setup tolto il peso giusto cambia.
- **File toccati**: `tools/ci_api_shards.py`, `tools/test_ci_api_shards.py`,
  `.github/workflows/ci.yml` (solo se la raccolta va passata alle parti).
- **Prova**: test deterministici del nuovo peso; in CI lo scarto fra la
  parte più lenta e la media (oggi ~15 %).

### C3 — Le run superate di `main` si annullano da sole, tenendo i rilasci

- **Il vincolo**: oggi su `main` ogni run ha un gruppo suo e le superate le
  annulla `out/coordinatore/annulla-ci-superate.sh`, che **non annulla mai**
  gli SHA di `ci-da-tenere.txt` (il commit di un OTA o di un passo del
  server: la sua CI deve finire). Un `cancel-in-progress` puro su `main`
  annullerebbe anche quelle, perché lo SHA si fissa spesso dopo il push:
  così com'è non si può fare.
- **Proposta (da scegliere col Coordinatore, è il suo processo)**:
  - **(a, consigliata)** su `main` `group: ci-main`,
    `cancel-in-progress: true`; in più un `workflow_dispatch` con input
    `sha` e gruppo suo `ci-release-<sha>` (mai annullato), che fa il
    checkout di quello SHA. `ci-da-tenere.txt` resta la fonte: lo script
    guadagna un modo `rilancia` che, per ogni SHA della lista con la run di
    `main` annullata, lancia la dispatch su quello SHA. L'OTA aspetta il job
    mobile di quella run.
  - **(b, più piccola)** su `main` `group: ci-main`,
    `cancel-in-progress: false`: GitHub tiene una run in corso e una in
    attesa, e la nuova in attesa sostituisce la vecchia in attesa. Una run
    già partita finisce sempre (anche se fissata); una fissata ancora in
    attesa può essere sostituita → stesso `rilancia` di (a) per quelle.
    Svantaggio: le run di `main` vanno in fila (fino a ~2× l'attesa).
  - In tutti e due i casi: `--workflow CI` nello script e nei watcher (oggi
    `--limit 100` vede soprattutto run «Mirror» saltate).
- **File toccati**: `.github/workflows/ci.yml` (`on:` e `concurrency`).
  Fuori dal repository, del Coordinatore: `out/coordinatore/annulla-ci-superate.sh`
  (`--workflow CI`, modo `rilancia`) — lo cambia lui o lo cambio io col suo
  sì.
- **Prova**: PR di prova; su `main` due push ravvicinati → la prima run
  annullata, la seconda verde; una dispatch su uno SHA fissato → verde e
  non annullata da un push successivo.

### C5c — Build ARM64 senza QEMU

- **Cosa**: la build ARM64 del job `docker` su un runner ARM nativo
  (`ubuntu-24.04-arm`, gratuito per i repository pubblici: da verificare
  sull'account con una PR di prova) in un job nuovo, non obbligatorio come
  oggi non lo è il passo; in alternativa, se il runner ARM non c'è,
  `cache-from/cache-to: type=gha` sulla build emulata. Il server Hetzner è
  ARM: la build nativa è anche più fedele.
- **File toccati**: `.github/workflows/ci.yml` (job `docker` e un job nuovo
  `docker-arm64`).
- **Prova**: la PR mostra il job ARM verde e il job docker senza QEMU;
  «dopo» = durata dei due job.
- **Nota**: se il job nuovo deve diventare obbligatorio nel ruleset di
  `main`, è un cambio di impostazioni del repository: lo fa l'utente.

## Fuori da questo task

- `pytest-xdist` (dipendenza nuova): è una delle 4 scelte dell'utente della
  scansione; nessuna parte qui ne ha bisogno. Se l'utente dice sì, diventa
  una parte nuova dopo C1b.
- Python 3.12 in CI, i file lenti del route-engine (punti 9 e 12 del
  rapporto): non chiesti nel gruppo 7.
- Pulizia dei worktree e di `.git` (punto 10): del Coordinatore.

## Risposte del Coordinatore (fork 4, 2026-12-04)

1. **TASK-439 assorbita da TASK-559 C1b.** La 439 non ha task file: la
   riga sta qui. ADR-0365 resta per la C1b.
2. **C3 = (a)**: `group: ci-main` con cancel su `main`, più
   `workflow_dispatch` con input `sha` e gruppo `ci-release-<sha>`.
   `out/coordinatore/annulla-ci-superate.sh` lo cambia il Coordinatore
   (modo «rilancia», `--workflow CI`) quando la PR della C3 è pronta: gli si
   mandano il nome esatto dell'input e del gruppo. La C3 è l'ultima tra le
   parti di `ci.yml` e la arma lui a mano, senza OTA né passi server in
   corso.
3. **ADR-0437** per la C2.

**Regola su `ci.yml`** (C4, C2, C5b, C3, C5c): una sola PR aperta alla
volta su quel file, e il Coordinatore avvisato prima di ognuna (cambia la
CI di tutte le PR armate).

## Criteri di accettazione

- [x] Ogni parte mergiata con CI verde, una PR per parte.
- [x] Nessun controllo perso: stesso numero di test raccolti per API e
      Jest (salvo i file divisi, con il test d'unione), stessi check
      obbligatori, su `main` gira tutto.
- [x] «Prima» e «dopo» scritti qui per ogni parte, da `gh`.
- [x] Task file chiuso, «TASK-559 fatto» al Coordinatore.

## File toccati

Per parte, sopra. In tutto:

```
services/api/tests/conftest.py                       (C1a, C1b)
services/api/tests/test_database_server.py           (C1a nuovo, C1b)
services/api/tests/test_*.py con un fixture database (C1b, lista nella PR)
tools/test_featured_catalog.py                       (C5a)
tools/test_sample_feed.py                            (C5a)
.github/workflows/ci.yml                             (C4, C2, C5b, C3, C5c, cache di Jest)
package.json, apps/mobile/package.json               (C4, solo script :ci)
apps/mobile/src/route/exploreCatalogEdit.test.ts     (C4, diviso)
apps/mobile/src/route/exploreCatalogEdit.*.test.ts   (C4, nuovi)
apps/mobile/src/route/exploreCatalogEditCases.ts     (C4, nuovo)
tools/ci_changes.py, tools/test_ci_changes.py        (C2)
tools/test_ci_cross_reads.py                         (C2, nuovo)
tools/ci_api_shards.py, tools/test_ci_api_shards.py  (C5b)
out/coordinatore/annulla-ci-superate.sh              (C3, fuori dal repo, del Coordinatore)
```

## Esito

- Parte 0 (2026-12-04): questo file (c88690c3), approvato da fork 4 lo
  stesso giorno con le risposte sopra.
- C1a (2026-12-05): PR #1954, 9c7617c2. Parti API su PR alla stessa ora:
  1344/1145/1099/1035 s senza, 961/792/1017/800 s con (−23 %).
- C5a (2026-12-05): PR #1956, f37c357d. In locale gli stessi 27 test da
  24,2 s a 4,9 s; route-engine 590 → 462 s.
- C4 (2026-12-05): PR #1967, ab017b70. Job mobile 517 s prima, 511 s a
  freddo, 496 s a caldo: npm ci 42 → 4 s, lint 105 → 30 s, Jest 303 →
  408 s su un solo campione (più suite). Da ricontrollare sulla prima run
  completa di `main`: se Jest resta più lento con la cache, una piccola PR
  toglie dalla cache la sua cartella (lista dei file a fork 4 prima).
- C2 (2026-12-05): PR #1983, 64515df1, ADR-0437. Le 6 PR solo dell'app
  finite dopo il merge: gira solo il job mobile (490–622 s), gli altri
  job verdi in 7–15 s; nessuna rimasta BLOCKED.
- C1b (2026-12-05): PR #2005, ADR-0365. Parti API 950/596/669/886 s
  contro 961/792/1017/800 s (−13 %, con più test). Primo giro rosso su
  `test_jit_off.py`: la copia perdeva `ALTER DATABASE … SET jit = off`
  (0104), ora riapplicato. Restano sul database vuoto, per un piccolo
  seguito dopo le loro PR: `test_accounts`, `test_connection_pool`,
  `test_profiles`, `test_yoga_classes`.
- xdist (2026-12-05): scelta dell'utente «sì, solo se serve»; non serve
  dopo C1a, C1b e C5b, quindi nessuna dipendenza nuova.
- C1b (2026-12-05): unita be6c5562 dopo due merge di main (nessun file
  nuovo da spostare: i test nuovi importano fixture già spostate).
- C5b (2026-12-05): PR #2052, 4fba8b06. Ogni file pesa i test che pytest
  raccoglie; solo pytest, la parte più lenta passa da +21 % a +15 % sulla
  media (885/559/634/848 → 919/705/852/710 s, run più lenta dell'8 %), il
  distacco fra la più lenta e la più veloce da 326 a 214 s. Ogni parte
  scrive l'impronta della divisione (output `fp_<parte>`), `api` fallisce
  se sono diverse o ne manca una: le quattro impronte arrivano uguali.
  Tempi per file in `out/TASK-559/c5b/` e `c5b-after/`.
- Cache di Jest (2026-12-05): PR #2071, c9618b53. Con la cartella di Jest
  nella cache il passo Test durava 408 (PR) e 439/445/461 s su main;
  senza, 322 (PR), 504 e 387 s su main. In media ~438 contro ~404 s, ma lo
  stesso passo varia fino a 180 s fra una run e l'altra: la cache di Jest
  non aiutava, toglierla non è un guadagno dimostrato. Il Coordinatore:
  si lascia così. La cache del lint resta (lint 20 s).
- Seguito C1b (2026-12-05): PR #2084, 4086f5b2. `test_accounts`,
  `test_connection_pool`, `test_profiles` sulla copia (77 test in locale).
  `test_yoga_classes` resta sul database vuoto (lo tocca la #2079): un
  test nuovo che migra soltanto può passare a `migrated_database_url`
  quando vuole, non è un obbligo.
- C3 (2026-12-05): PR #2072, d656baa7, dopo il «C3 via» (OTA 37 e step 43
  fatti). `ci-main` con cancel-in-progress; rilancio con
  `gh workflow run ci.yml --ref main -f sha=<SHA>` (gruppo
  `ci-release-<sha>`, titolo «CI release <sha>», headSha = punta di main);
  job `release-sha` che ferma uno `sha` fuori da main. Prove dopo il merge:
  rilancio di d656baa7 tutto verde e intatto dopo 7 push su main (run
  47516286359); `sha` fuori da main fermato in `release-sha` (run
  47516332824); nessuna run di PR annullata da `ci-main`. Il Coordinatore
  usa il rilancio al posto di `ci-da-tenere.txt` (step 44, run
  47518776606).
- C5c (2026-12-05): PR #2102, 14c29b24. Job `docker-arm64` su
  `ubuntu-24.04-arm`: build nativa 23 s e prova di avvio (`/health` ok), al
  posto della build ARM64 emulata nel job docker. Docker 373 s → 89 s,
  più 32 s del job ARM: 121 s contro 373. In coda il runner ARM ha
  aspettato quanto il job docker (214 contro 213 s). Non è un check
  obbligatorio né nell'aggregato `api`; farlo obbligatorio è
  un'impostazione del repository, dell'utente.
- **Esito**: la CI fa le stesse prove con meno macchina e meno coda. Una PR
  solo dell'app fa girare solo il job mobile (circa 10 invece di circa 100
  minuti di macchina); le 4 parti dell'API sono passate da
  933/1023/1271/1290 s (prima della C1a) a 919/705/852/710 s di solo pytest
  con più test, con la divisione controllata fra le parti; il job docker
  da 373 a 121 s in tutto; le run superate di `main` non occupano più la
  coda. Nessuna dipendenza nuova (xdist non è servito).
