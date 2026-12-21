# TASK-577 — Motore, CI e server: riproducibilità

**Stato**: Done (2026-12-07) — tutte e sette le parti in `main`
(ADR-0451); restano passi fuori dal codice (sotto, «Esito»)
**Fase**: scansione del 2026-12-05 pomeriggio, gruppo 7 (G7) ·
**Branch**: una per parte (sotto)

## Obiettivo

Un percorso che cambia lo vede la CI, non l'utente; il server si ricostruisce
uguale; il secondo repository torna uguale al primo.

## Contesto da leggere

- `out/scan-2026-12-05/PROPOSTE.md` (checkout principale), «Gruppo 7»,
  «Numeri assegnati», «Scelte dell'utente».
- `out/scan-2026-12-05/lettura/engine-ci.md`, voci F1–F8, F11–F15.
- `docs/TEAM_WORKFLOW.md`, «I due repository» (ADR-0285).
- `services/api/tests/test_same_routes.py` (TASK-376, ADR-0320).

## Cosa si è trovato rileggendo il codice (2026-12-05)

- **Mirror** (G7-1): in `mirror.yml` la spinta verso MUW usa
  `HERE_TOKEN: ${{ github.token }}`, un token di GitHub App che non avrà mai
  il permesso `workflows`: ogni commit che tocca `.github/workflows/` blocca
  il branch in MUW. Il `main` di MUW è fermo a `ba91ee3b` (2026-11-05,
  #832), antenato del `main` di shaperoute: si può portare avanti senza
  forzare. Il `mirror.yml` che gira è **quello di MUW**: la correzione non
  ci arriva da sola (la porterebbe proprio lo specchio rotto), serve una
  spinta a mano del `main` una volta (parte A, passo 4).
  `TEAM_WORKFLOW.md` chiede già un `MIRROR_TOKEN` con `repo` e `workflow`;
  l'utente lo crea (scelta del 12-05, «Token, lo creo io»).
- **Prova «stessi percorsi»** (G7-2): ogni prova in
  `tests/fixtures/same_routes/` è `darwin-arm64`; in CI (linux-x86_64)
  `test_the_engine_of_now_draws_what_its_proof_says` salta sempre. Ma
  `record()` e `line_fault()` esistono già: la CI può disegnare i 9 percorsi
  col codice di `main` e con quello della PR, **sulla stessa macchina**, e
  confrontarli con la stessa regola di una riga di `SAME_ROUTES_AS`. Niente
  prove Linux da tenere nel repository.
- **Versioni** (G7-3/4/5): il Dockerfile risolve intervalli a ogni build
  (`numpy>=1.24,<3`, `fastapi>=0.141,<1`, …); la CI usa Python 3.11, il
  server 3.12 (`FROM python:3.12-slim`); `ruff>=0.5` e `black>=24` senza
  tetto nei tre `pyproject.toml`.
- **Varie** (G7-7): `ollama/ollama` e `caddy:2` senza versione in
  `deploy/compose.yaml`, `caddy:2` anche in `ci.yml`; `data-owner` fa
  `chown -R` di tutto `data/` a ogni `up`; `backup.sh push` copia con
  `rsync --delete` e `backup.sh check` non gira mai sul server; tutte le
  azioni su Node 20; nessun `permissions:` in `ci.yml`, `site.yml`,
  `watch.yml`, `wear.yml`; `site.yml` senza `timeout-minutes`;
  `letters_block.json` (letto da `words.py:91`) manca dal package-data del
  motore.
- **G7-6 (Caddyfile vero)** non è di questo task: sta nel passo 565 E del
  Coordinatore.

## Le parti

Ogni parte = un branch = una PR. Le parti che toccano `.github/workflows/ci.yml`
(B, C, D, E, G) vanno **una alla volta**. Nessuna tocca `route_engine/` né
`engine.zip`: nessuna è una PR del motore, nessuna chiede una prova «stessi
percorsi». Le PR di codice non toccano `STATUS.md`, `DECISIONS.md`,
`INDEX.md`, `TEAM_WORKFLOW.md`, `DEPLOY.md`: i testi vanno nel branch dei
documenti del giorno.

Ordine proposto: **A → B → C → D → G → E → F** (A e F non toccano `ci.yml`:
possono andare in parallelo alle altre).

### Parte A — Il Mirror torna verde (G7-1)

Branch `fix/TASK-577-a-mirror-workflow-token`.

1. `tools/mirror_repos.py`: un terzo argomento facoltativo, l'URL di riserva
   del lato A. Una spinta (o una cancellazione) verso A che il server
   rifiuta si riprova **una volta** con l'URL di riserva; se anche quella è
   rifiutata, si riporta come oggi. Le spinte normali restano col token del
   workflow, che non fa partire altri workflow in MUW (il motivo scritto in
   testa a `mirror.yml`); il token personale serve solo ai commit che
   toccano i workflow.
2. `.github/workflows/mirror.yml`: passa
   `https://x-access-token:${MIRROR_TOKEN}@github.com/${GITHUB_REPOSITORY}`
   come riserva; commento aggiornato (il token deve scrivere **anche** in
   LPPL1316/MUW, scope `repo` e `workflow`).
3. `tools/test_mirror_repos.py`: la riserva usata solo dopo un rifiuto; il
   rifiuto della riserva riportato; senza riserva tutto come oggi; nessun URL
   stampato.
4. Dopo il merge, **una volta** (passo verso l'esterno: col sì
   dell'utente, lo fa il Coordinatore o l'utente): il `main` di MUW portato
   al `main` di shaperoute con una spinta che sia solo un fast-forward
   (`git push https://github.com/LPPL1316/MUW <sha>:refs/heads/main`, con
   un account con scope `workflow`; il `gh` del Mac lo ha). Da lì gira il
   `mirror.yml` nuovo.
5. L'utente crea (o ricrea) il segreto `MIRROR_TOKEN` in LPPL1316/MUW. Mai
   chiedere né toccare il token.

**Criteri**: test di `test_mirror_repos.py` verdi; dopo i passi 4–5 una
esecuzione del Mirror finisce verde, o rossa solo per branch «diverged»
nominati; il `main` di MUW uguale a quello di shaperoute.

**File toccati**
```
tools/mirror_repos.py
tools/test_mirror_repos.py
.github/workflows/mirror.yml
```
Documenti (branch del giorno): `docs/TEAM_WORKFLOW.md`, «I due repository».

### Parte B — La prova «stessi percorsi» controllata in CI (G7-2)

Branch `feat/TASK-577-b-same-routes-ci`.

1. Nuovo `services/api/tests/same_routes_vs_main.py` (non raccolto da
   pytest): legge due prove (quella di `main` e quella della PR, fatte sulla
   stessa macchina con `record()`), e per ogni riga di `SAME_ROUTES_AS` che
   la PR aggiunge applica `line_fault()`: una riga che non regge fa uscire
   con 1 e nomina i percorsi diversi. Fingerprint cambiato senza riga nuova
   (un cambio di comportamento): stampa quali percorsi cambiano, esce 0.
   Fingerprint uguale: esce 0 subito.
2. `.github/workflows/ci.yml`: job nuovo `same-routes`, solo sulle PR e
   solo se `ci_changes` dà `api`; checkout del commit base in un worktree,
   `python tests/test_same_routes.py` nel base (con `PYTHONPATH` sulle sue
   sorgenti) e nella PR, poi il confronto. Le prove scritte qui non si
   committano. Non è un controllo obbligatorio (il ruleset è dell'utente):
   rosso visibile a chi unisce le PR del motore. linux-aarch64 (la
   macchina del server, runner `ubuntu-24.04-arm`, gratis sui repository
   pubblici) come seconda gamba della matrice **se** il tempo del job resta
   sotto i 10 minuti; altrimenti fuori scope.
3. Nuovo `services/api/tests/test_same_routes_vs_main.py`: le decisioni del
   confronto su prove finte (riga che regge, riga che non regge, nessuna
   riga, fingerprint uguale), come `test_a_line_fails_*` di oggi.

**Criteri**: test nuovo verde; su una PR di prova che aggiunge una riga
falsa a `SAME_ROUTES_AS` il job è rosso (si prova su un branch che non si
unisce, poi si chiude); sulla PR stessa (fingerprint uguale) il job è verde
e veloce.

**File toccati**
```
services/api/tests/same_routes_vs_main.py
services/api/tests/test_same_routes_vs_main.py
.github/workflows/ci.yml
```

### Parte C — La CI sul Python del server, black e ruff con un tetto, i dati del motore (G7-4, G7-5, G7-7 letters_block)

Branch `chore/TASK-577-c-python-312-pins`.

1. `ci.yml`: `python-version: "3.12"` nei tre job Python (oggi righe
   101, 178, 306) e in `same-routes`. `target-version = ["py311"]` e
   `requires-python = ">=3.11"` restano.
2. I tre `pyproject.toml`: `black` e `ruff` con un tetto, alla major/minor
   che la CI installa oggi (letta dal log di una run verde, es.
   `black>=26.1,<27`, `ruff>=0.N,<0.N+1`).
3. `services/route-engine/pyproject.toml`: package-data
   `"route_engine" = ["*.json"]` (copre `letters_block.json`).
4. Nuovo `services/route-engine/tests/test_package_data.py`: ogni `.json`
   in `route_engine/` (e `shapes/outlines/`) è coperto da un glob del
   package-data.

`pyproject.toml` non è nel fingerprint (che legge `route_engine/*.py` e
`*.json`): nessuna prova. Se la 3.12 fa cambiare un test, si guarda il
perché prima di toccarlo; se è un numero del motore, ci si ferma e si
chiede.

**Criteri**: CI verde su 3.12 in tutti i job; test nuovo verde; `pip
install services/route-engine` (non editabile) porta con sé
`letters_block.json` (il test lo dimostra senza installare).

**File toccati**
```
.github/workflows/ci.yml
services/route-engine/pyproject.toml
services/api/pyproject.toml
services/ai/pyproject.toml
services/route-engine/tests/test_package_data.py
```

### Parte D — Le versioni di Python bloccate (G7-3)

Branch `chore/TASK-577-d-constraints`. Dopo C (stesso Python dappertutto).

0. **Lettura sul server, del Coordinatore** (solo lettura): `pip freeze` e
   `python --version` dentro il container `api`, la versione di Ollama e
   di Caddy in uso, in `out/TASK-577/versioni-server.txt`. Bloccare le
   versioni **che il server usa già** vuol dire che la prossima build
   dell'immagine non cambia niente.
1. Nuovo `constraints.txt` nella radice: `==` per ogni dipendenza del
   `pip freeze` del server, più quelle di sviluppo (pytest, ruff, black,
   httpx) alle versioni della CI di oggi. Nessuno strumento nuovo
   (niente pip-tools/uv), niente hash (le ruote cambiano tra x86_64 e
   aarch64; le versioni no).
2. `Dockerfile`: `COPY constraints.txt` e `pip install -c constraints.txt
   -r /tmp/requirements.txt`; `FROM python:3.12.<patch>-slim` alla patch
   letta al passo 0.
3. `ci.yml`: ogni `pip install` con `-c constraints.txt`; la chiave della
   cache di pip comprende `constraints.txt`.
4. Nuovo `tools/test_constraints.py`: ogni dipendenza dei tre
   `pyproject.toml` (anche `dev`) ha la sua riga `==` in `constraints.txt`,
   ogni versione sta nell'intervallo del `pyproject.toml`, il Dockerfile e
   la CI usano il file.

Un aggiornamento di versione diventa da qui una PR sua (con la prova
«stessi percorsi» se tocca numpy, shapely, networkx, osmnx, pillow).
`constraints.txt` sta nella radice: `ci_changes` fa già girare tutti i job
per un file fuori da `apps/`.

Se la CI con le versioni del server diventa rossa in un test del motore:
ci si ferma e si chiede (vuol dire che la CI provava versioni diverse dal
server).

**Criteri**: CI verde con i vincoli; `test_constraints.py` verde;
l'immagine costruita in CI (job `docker`) installa le stesse versioni del
server (il job stampa `pip freeze`, confrontato a mano con il passo 0).
Sul server: passo del Coordinatore col sì dell'utente.

**File toccati**
```
constraints.txt
Dockerfile
.github/workflows/ci.yml
tools/test_constraints.py
```

### Parte G — I workflow su Node 24, permessi minimi (G7-7)

Branch `chore/TASK-577-g-actions-node24`.

1. Tutti i workflow: le azioni alla major che dichiara `node24` (verificata
   nel suo `action.yml`): `actions/checkout`, `setup-python`, `setup-node`,
   `cache/restore`, `cache/save`, `setup-java`, `docker/setup-qemu-action`,
   `docker/setup-buildx-action`.
2. `permissions: contents: read` in testa a `ci.yml`, `site.yml`,
   `watch.yml`, `wear.yml` (`mirror.yml` ha già `contents: write`).
3. `site.yml`: `timeout-minutes` al doppio del tempo normale (TASK-248).

**Criteri**: tutti i workflow verdi su una PR che li tocca tutti (con i
`paths` di site/watch/wear toccati dal file stesso); nessun avviso
«Node.js 20 is deprecated» nei log.

**File toccati**
```
.github/workflows/ci.yml
.github/workflows/site.yml
.github/workflows/watch.yml
.github/workflows/wear.yml
.github/workflows/mirror.yml
```

### Parte E — Le immagini del deploy con la versione, meno `chown` (G7-7)

Branch `chore/TASK-577-e-deploy-pins`. Dopo D (usa le versioni del passo 0).

1. `deploy/compose.yaml`: `ollama/ollama:<versione del server>`,
   `caddy:2.<minor>` (profilo `public`, oggi non usato sul server);
   `data-owner`: `find /data ! -user 10001 -exec chown 10001:10001 {} +`
   al posto di `chown -R` (tocca solo i file portati da rsync).
2. `ci.yml`: `caddy:2.<minor>` nel `caddy validate`.
3. Un test che legge `compose.yaml`: nessuna immagine senza versione
   (busybox, postgis, ollama, caddy), `data-owner` senza `chown -R`
   (in `tools/test_backup_push.py` se ci sta, altrimenti un file nuovo
   `tools/test_compose_pins.py`).

**Criteri**: test verde; sul server, al passo del Coordinatore col sì
dell'utente, `docker compose up` non cambia la versione di Ollama e
l'avvio dell'API dopo `data-owner` è misurato prima e dopo.

**File toccati**
```
deploy/compose.yaml
.github/workflows/ci.yml
tools/test_compose_pins.py
```

### Parte F — I backup: la prova di ripristino sul server (G7-7)

Branch `feat/TASK-577-f-backup-weekly-check`.

1. `deploy/backup.sh`: dopo la copia della domenica, `check` sull'ultima
   copia (ripristino in un database di prova, poi lo cancella); un
   fallimento scritto nel log come oggi (`FAILED at`).
2. Il test della copia (`tools/test_backup_push.py`, o file nuovo
   `tools/test_backup_weekly.py`): il giorno della settimana sceglie se
   fare `check`, con la data passata dal test.
3. `rsync --delete` resta: serve alla regola dei 14 giorni (ADR-0114).
   La protezione da una cancellazione sul server la danno le istantanee
   dello Storage Box: **scelta per l'utente, da chiedere quando si arriva
   qui** (proposta: una al giorno, tenute 7 giorni, dentro i 14 promessi
   dalla privacy; si attivano dalla console di Hetzner, le attiva l'utente).

**Criteri**: test verde; dopo il passo sul server, il log del servizio
`backup` mostra il primo `check` della domenica riuscito.

**File toccati**
```
deploy/backup.sh
tools/test_backup_weekly.py
```

## Numeri

- **ADR-0451** (dal Coordinatore): riserva del token del Mirror solo dopo un
  rifiuto; confronto «stessi percorsi» base↔PR sulla macchina della CI;
  versioni bloccate su quelle del server e un aggiornamento = una PR; CI
  sul Python del server. Nessuna migrazione.

## La scoperta della parte C (2026-12-05)

Il server è **x86_64** (Ubuntu 24.04.5, Python 3.12.16; letto dal
Coordinatore, `out/TASK-577/versioni-server.txt` nel checkout principale),
non ARM come diceva un commento di `ci.yml`. Con Python 3.12 la CI installa
le stesse versioni del server: numpy 2.5.5, networkx 3.7, osmnx 2.2.0,
pyproj 3.8.0 (su 3.11 erano numpy 2.4.6, networkx 3.6.1, osmnx 2.1.2,
pyproj 3.7.2). Con queste il cuore di prova di `test_task553_same_answers`
(Trento, 6000 m) **esce diverso**: il primo giro è già pulito, senza la
seconda passata che c'era con le versioni della CI su 3.11 e sul Mac. Fino
a oggi, quindi, il server disegnava con pacchetti che nessun test aveva
provato: è il fatto che giustifica G7-3 (parte D). Su 3.12
`test_same_routes` e il job `same-routes` sono verdi, e gli altri 3942
test del motore pure. Il test ora prova sei casi (cuore e stella a 4, 6 e
8 km, il cuore a 6 km sempre fra questi), salta quelli già puliti al primo
giro e ha un test di guardia che fallisce, nominandoli, se lo sono tutti.

## Fuori scope

- G7-6, il Caddyfile vero e i suoi timeout: passo 565 E del Coordinatore.
- Il motore sotto Python 3.14 (Pyodide, telefono): TASK-214.
- Dependabot: aprirebbe PR che nessuno ha assegnato; gli avvisi di
  sicurezza sono un'impostazione del repository dell'utente.
- La validazione del Gradle wrapper in `wear.yml`: un'azione nuova di terzi
  (dipendenza nuova: da chiedere a parte).
- F10 (rete bloccata nei test del motore), F16 (codice morto), F17
  (script dei passi del server): non nel gruppo 7 delle proposte.
- Ogni modifica a `route_engine/` o `engine.zip`.

## Registro

- 2026-12-05: parte 0 scritta (sessione aperta su «Avvia 577 e 573»).
  Nessun codice prima del via del Coordinatore (fork 4) sulla lista dei
  file di ogni parte.
- 2026-12-05: via del Coordinatore, ordine A → B → C → D → G → E → F.
  - **A** #2112 in `main` (`effd00a1`). Restano dell'utente, chiesti dal
    Coordinatore: il segreto `MIRROR_TOKEN` (scope `repo` e `workflow`) in
    LPPL1316/MUW e una spinta fast-forward del `main` di MUW (passi nella
    PR). Fino ad allora il Mirror di MUW resta rosso come prima.
  - **B** #2115 in `main` (`51d0e7db`); file in più approvati:
    `tools/ci_changes.py`, `tools/test_ci_changes.py` (uscita `routes`).
    Il job costa ~51 s sulle PR dei percorsi.
  - **F** #2118 in `main` (`ac50e6cb`); sul server col passo 46 del
    Coordinatore (note per lo step nella cartella delle note delle
    sessioni). Scelta dell'utente: istantanee dello Storage Box sì, una al
    giorno tenute 7 giorni; le attiva lui dalla console di Hetzner.
  - **C** #2126: rosso su 3.12 per la scoperta sopra; file in più
    approvato: `services/route-engine/tests/test_task553_same_answers.py`.
  - **D**: file in più `.dockerignore` (deve lasciar passare
    `constraints.txt`), da dire al Coordinatore prima della PR.
  - **E**: Ollama per digest (`sha256:7e8c7ba3…`, l'immagine presente sul
    server dal 2026-11-27, senza etichetta di versione), Caddy a 2.6 come
    quello vivo (2.6.2).
- 2026-12-05 → 2026-12-07: le altre parti in `main`, una alla volta.
  - **C** #2126 in `main` (`839ad891`).
  - **D** #2156 in `main` (`5be96bfa`), con `.dockerignore`.
  - **G** #2168 in `main` (`dce89f7c`).
  - **E** #2175 in `main` (`dab1ea56`).

## Esito

Fatto il 2026-12-07: lo specchio riprova col `MIRROR_TOKEN` quando MUW
rifiuta, la prova «stessi percorsi» gira in CI contro `main`, CI e server
sulle stesse versioni (Python 3.12, `constraints.txt`, immagine
`python:3.12.16-slim`), azioni su Node 24, Ollama e Caddy fissati, backup
controllato ogni domenica. PR #2112 (A), #2115 (B), #2126 (C), #2156 (D),
#2168 (G), #2175 (E), #2118 (F).

**Resta** (niente codice):

1. **Step sul server** (Coordinatore, col sì dell'utente): nel passo 46 D
   (immagine ricostruita da `constraints.txt`, `pip freeze` confrontato con
   `out/TASK-577/versioni-server.txt`, Python 3.12.16) e F
   (`docker compose up -d backup`); E nel passo dopo (controlli di
   `data-owner`). Note per lo step nella cartella delle note delle
   sessioni (`TASK-577-F-note-per-lo-step.md`,
   `TASK-577-E-note-per-lo-step.md`).
2. **Utente**: il segreto `MIRROR_TOKEN` in LPPL1316/MUW (scope `repo` e
   `workflow`, account che scrive nei due repository) e una spinta
   fast-forward, una volta, del `main` di MUW
   (`git push https://github.com/LPPL1316/MUW origin/main:refs/heads/main`,
   senza `--force`). Fino ad allora il Mirror di MUW resta rosso.
3. **Utente**: istantanee dello Storage Box dalla console di Hetzner, una
   al giorno tenute 7 giorni.
