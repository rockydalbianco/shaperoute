# TASK-606 — Le prove dell'API dentro il limite

**Stato**: Done · 2026-12-22 · A, B e C in `main`; il limite resta 35 (misura del 2026-12-22, in fondo) · 2026-12-16 · A, B e C in `main`
**Fase**: 5 · **Filone**: piccola corsia (CI)
**Branch**: una PR per parte, ognuna da `main`; documenti su
`docs/TASK-606-b` (senza PR, li raccoglie il Coordinatore)
**ADR**: nessun numero nuovo: precisazione B di ADR-0437 (CI per area)
**Dipende da**: TASK-438 (le parti dell'API, `tools/ci_api_shards.py`),
TASK-559 (ADR-0365 e ADR-0437, le parti pesate sui casi raccolti)

## Obiettivo

Il job `api-tests` della CI gira in parti. Il 2026-12-10 la parte 3 è
arrivata a 1374 s di sole prove (97 % del limite di 25 minuti) e ha
tagliato #2245, #2258 e #2117, senza un test fermo. Alla fine: ogni parte
sotto ~15 minuti, con margine.

## Le parti

- **A** (fatta): #2266, b9c2f790 — `timeout-minutes` da 25 a 35 in
  `.github/workflows/ci.yml`, come rimedio subito.
- **C** (fatta, dalla sessione di TASK-597): #2285, e3f7ac77 — il giro
  delle copie dei dati avvolto intorno al lifespan dell'app: toglieva le
  prove instabili «data copies: the round failed».
- **B**: le parti riportate sotto ~15 minuti (qui sotto).

## Parte B — 6 parti, divise sui tempi veri

Deciso dall'agente su delega dell'utente; piano e file approvati dal
Coordinatore (fork 6) il 2026-12-12: 6 parti, divise per tempo, il
timeout resta 35 in questa PR.

**Misura** (5 giri verdi di `main`, 2026-12-08…10; dati in
`out/TASK-606/parte-B/` della copia principale): 65–75 minuti di prove
per giro. Le quattro parti avevano gli stessi casi (1018 ciascuna), ma la
più leggera faceva ~12 minuti e la più pesante 19–20 (27 su un runner
lento): un caso col database costa molto più di uno puro. Con 5 parti
divise sui casi la peggiore sarebbe rimasta a ~17–18 minuti.

**Come**:
- Il passo `Test` di ogni parte chiama pytest con `--durations=0
  --durations-min=0`: il log ha il tempo di ogni fase di ogni test.
- `tools/ci_api_times.py` legge i log di un giro e scrive
  `tools/ci_api_times.json`, secondi per file (setup, call e teardown
  sommati al file del test). La migrazione del database modello, una volta
  per parte (ADR-0365), va al file del primo test che la chiede: pochi
  secondi, una volta.
- `tools/ci_api_shards.py` legge la tabella da sé, in ogni passo: nessun
  passo può dividere senza. Un file che la tabella non ha (nuovo o
  rinominato) pesa i suoi casi raccolti × i millisecondi per caso della
  tabella: sta sempre in una parte sola. Stessa tabella e stessa raccolta
  danno la stessa divisione in ogni parte: le impronte restano uguali.
- «Every test is in a shard» fallisce per le stesse ragioni di prima;
  stampa anche quanti file hanno un tempo e avvisa (mai rosso) sopra il
  20 % senza.
- Il job `api` confronta FP_1…FP_6; `tools/test_ci_api_matrix.py` tiene
  insieme la lista `shard`, le chiavi `fp_N` e il confronto, e controlla
  che `api` sia rosso a meno che tutta la matrice sia `success` (una parte
  fallita, annullata o saltata).
- Nessuna impostazione del repository: il ruleset «protect main» rende
  obbligatori solo `route-engine`, `mobile`, `api` e `ai`; `api` è il
  riepilogo. `out/coordinatore/mergewhen.sh` guarda gli stati, non i nomi.

**Rigenerare la tabella** (quando il controllo avvisa, o dopo tanti file
nuovi), da un giro verde e intero di `main`:

```
gh run view <id del giro> --log > ci.log
python tools/ci_api_times.py ci.log --run <id del giro>
```

poi una PR con il solo `tools/ci_api_times.json`.

**Misure sulla PR #2297** (minuti di prove per parte; attesa in coda dei
job con 12–13 PR aperte):

| giro | (1) | (2) | (3) | (4) | (5) | (6) | coda |
|---|---|---|---|---|---|---|---|
| 1, divise sui casi (472ff50d) | 7,8 | 12,1 | 9,8 | 7,7 | 11,8 | 8,4 | 3–12 |
| 2, divise sui tempi (df726cdb) | 8,6 | 11,4 | 9,1 | 15,6 | 10,6 | 11,6 | 5–7 |
| 3, sui tempi, rilancio (df726cdb) | 9,1 | 7,7 | 12,7 | 12,1 | 14,1 | 8,0 | 0–8 |
| 4, sui tempi, main unito (c98fe5b5) | 15,0 | 9,4 | 9,5 | 10,9 | 9,5 | 10,1 | 0–0,5 |

- La tabella del giro 1: 312 file, 57,1 minuti in tutto; divise sui tempi
  le 6 parti valgono 9,5 minuti ciascuna.
- Nei giri 2–4 ogni parte ha preso fra 0,80 e 1,62 volte il previsto, e
  in ogni parte il rapporto coincide con quello mediano dei suoi file (giro
  4, parte 1: 1,55 in tutto, 1,58 per file): è la velocità del runner, non
  la divisione. Con 4 parti un runner così portava una parte a 27 minuti; con 6
  la porta a ~15. Sotto i 15 anche coi runner lenti vorrebbe 7 parti.
- La migrazione del database modello, 10–14 s, sta nel setup del primo
  test di ogni parte e va al suo file nella tabella: un errore di pochi
  secondi su 9,5 minuti.

### Criteri della B

- [x] 6 parti, divise sui secondi della tabella; un file senza tempo sta
      in una parte sola (prova esplicita).
- [x] `tools/ci_api_times.py` con le sue prove (log di `gh` e di pytest).
- [x] `tools/test_ci_api_matrix.py`: lista, chiavi e confronto insieme;
      `api` rosso con una parte mancante, annullata o fallita.
- [x] Avviso (non errore) con più del 20 % dei file senza tempo.
- [x] `pytest tools` verde in locale; due giri verdi della CI coi tempi
      delle 6 parti e l'attesa in coda nel corpo della PR.
- [x] `timeout-minutes` resta 35; si abbassa in una PR sua dopo una
      settimana di giri misurati.

## File toccati

Parte B:

```
.github/workflows/ci.yml
tools/ci_api_shards.py
tools/test_ci_api_shards.py
tools/ci_api_times.py
tools/ci_api_times.json
tools/test_ci_api_times.py
tools/test_ci_api_matrix.py
```

## Fuori scope

- Il codice e le prove dell'API.
- Abbassare `timeout-minutes`: dopo una settimana di giri misurati.

## Esito

Fatto il 2026-12-16. B unita col sì dell'utente («sì, unisci la #2297»):
#2297, bb176f7d. Le prove dell'API girano in 6 parti divise sui tempi;
la previsione è 9,5 minuti a parte, i giri veri vanno da 7,7 a 15,6 a
seconda della velocità del runner (prima 20–27 su un runner lento).
Resta, in una PR sua dopo una settimana di giri misurati di `main`: il
`timeout-minutes` da 35 a 25, se la parte peggiore resta sotto ~16 minuti.

## Riaperto il 2026-12-22

Riaperto su scelta dell'utente («riapri le task chiuse ma non finite»). Lavoro rimasto: `timeout-minutes` da 35 a 25 in una PR sua, dopo una settimana di giri misurati di `main` (B è in `main` dal 2026-12-16), se la parte peggiore resta sotto ~16 minuti; i tempi si leggono dai giri di `main`, non si stimano.

**Misura e chiusura (2026-12-22)** — deciso dall'agente su delega
dell'utente, col criterio già scritto qui sopra. Giri di `main` (push) dal
2026-12-16: 96, di cui 86 annullati da una spinta successiva e 8 finiti
verdi; nelle 48 parti di `api-tests` di quegli 8 giri la durata media è
13,7 minuti, la peggiore 21,0 (giro `50699592332`, parte 1, 2026-12-21) e
10 parti su 48 superano i 16 minuti. La condizione «la parte peggiore resta
sotto ~16 minuti» non vale: **`timeout-minutes` resta 35**, nessuna PR. A
25 il margine sulla parte peggiore sarebbe di 4 minuti, troppo poco su un
runner lento. Se si vuole riprovare: prima rigenerare
`tools/ci_api_times.json` (la divisione è sui tempi del 12-16 e la suite è
cresciuta), poi una settimana di giri; è un task nuovo, non questo.
