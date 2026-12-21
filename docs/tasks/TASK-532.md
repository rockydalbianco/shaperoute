# TASK-532 — R, B, D tonde e le lettere squadrate a penna alzata

**Stato**: Done · **Coordinatore**: fork 3 · 2026-12-02 · ADR-0427

**Esito**: #1843 in `main` (`f0fe6430`). A penna alzata R, B, D tonde e A,
B, D, O, Q, R squadrate disegnano tutti i loro tratti; le parole chiuse
sono le stesse punto per punto. Restano il passo sul server e l'OTA.

Seguito di TASK-522 (ADR-0418), aperto dall'utente il 2 dicembre.

## Il difetto

A penna alzata una lettera disegna il suo `out`, oppure la sua `pen` se ce
l'ha (TASK-522: la A e la Q tonde). Restavano corte le lettere che tengono
un tratto solo in `back`:

| Stile | Lettera | Tratto che spariva | Lungo |
|---|---|---|---|
| tonde | R | la chiusura dell'occhiello verso l'asta | 0,25 |
| tonde | B | la base sotto l'occhiello basso | 0,27 |
| tonde | D | la base | 0,25 |
| squadrate | A | la stanghetta | 0,80 |
| squadrate | B | la base | 0,80 |
| squadrate | D | la base | 0,60 |
| squadrate | O | la base (la O si leggeva «∩») | 0,80 |
| squadrate | Q | la base | 0,80 |
| squadrate | R | la chiusura dell'occhiello verso l'asta | 0,30 |

Analisi in `out/TASK-532/PARTE-0.md` della copia principale, con
l'immagine prima/dopo `lettere-prima-dopo.png`.

## La correzione

- `letters.json` e `letters_block.json`: la chiave `pen` per le nove
  lettere. `out` e `back` non cambiano, quindi la parola chiusa resta la
  stessa punto per punto. `pen` parte dall'ingresso di `out` e finisce alla
  sua uscita, quindi il tratto che `out` lascia a `back` si fa andata e
  ritorno: è il ripasso più corto possibile. `words.py` non cambia.
- I percorsi tenuti (ADR-0427): impronta del motore nuova con prova degli
  stessi percorsi (`SAME_ROUTES_AS` 09d89aaba640 → 71c18b07221b,
  d92a2a5f3401 → be0cdba04cc4; l'impronta delle pagaiate non si muove;
  prova sul Mac). Le parole a penna alzata con
  una lettera di questo task cambiano davvero: `route_store.kept_engine` le
  tiene sotto l'impronta con «+L3»; quelle che hanno solo la A o la Q tonde
  restano sotto «+L2» e non si ridisegnano.
- `engine.zip` ricostruito per ultimo: cambiano solo i due file delle
  lettere.

## Ordine

TASK-447 A (#1839) aggiunge anche lei righe a `SAME_ROUTES_AS`, una prova in
`fixtures/same_routes` e un `engine.zip` ricostruito. Per scelta dell'utente
(2 dicembre, «Sì, prima 532») questa PR è entrata per prima, sopra `main`
senza 447 A: è 447 A a rifare righe, prova ed `engine.zip` sopra questa.

## File toccati

- `services/route-engine/route_engine/letters.json`
- `services/route-engine/route_engine/letters_block.json`
- `services/route-engine/tests/test_words.py`
- `services/route-engine/tests/test_pen_up.py`
- `services/api/shaperoute_api/route_store.py`
- `services/api/tests/test_route_store.py`
- `services/api/tests/fixtures/same_routes/09d89aaba640.json` (nuovo)
- `apps/mobile/assets/engine/engine.zip`
- Documenti: `docs/tasks/TASK-532.md` (nuovo), `docs/ROUTE_ENGINE.md`,
  `docs/DECISIONS.md`, `docs/archive/COMPLETATI.md`

## Criteri di accettazione

- [x] A penna alzata ogni lettera dei due alfabeti disegna tutti i suoi
      tratti e nessun tratto in più (`test_words.py`).
- [x] La parola chiusa è la stessa di prima, punto per punto.
- [x] Gli hash fissati di «CIAO» e «IO» non si muovono.
- [x] Prova degli stessi percorsi sul Mac con gli stessi nove hash.
- [x] Una parola a penna alzata con una lettera nuova tenuta prima si
      ridisegna, anche se era già sotto «+L2» («AMORE»); una con sole A o Q
      resta.

## Resta

- [ ] Passo sul server (Coordinatore, col sì dell'utente): nessun lavoro in
      background, le parole toccate si ridisegnano alla richiesta. Esempi
      delle città con una lettera nuova: AMORE e RUN.
- [ ] OTA (Coordinatore): il motore sul telefono con le lettere nuove.
- Le parole del catalogo con R (37), B (15), D (28) hanno i punti salvati
  nei semi: restano di TASK-521.
