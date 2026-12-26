# TASK-707 — Una parola lunga non blocca il server; i tratti veloci si salvano interi

**Stato**: In lavorazione — PR 1 (API) #2575; PR 2 (motore e API); poi PR 3
(app)
**Fase**: manutenzione · **ADR**: ADR-0511 · nessuna migrazione · numero dal
Coordinatore (fork 7), 2026-12-25

## Obiettivo

Le voci 23 e 6 della revisione del codice del 2026-12-25
(`out/scan-2026-12-25-codice/PROPOSTE.md`), col «Sì, passale» dell'utente
alle cinque correzioni del server.

1. Una richiesta con una parola lunga non tiene più occupato il server: il
   limite di 8 lettere si controllava dopo aver composto la parola, e il
   lavoro può raddoppiare a ogni lettera (14 lettere 0,46 s; con 30, stimate,
   ore).
2. Un'attività veloce si salva con tutti i suoi chilometri e tutto il suo
   tempo: il limite di 43 km/h contro i salti del GPS è nato per la corsa e
   valeva per tutti gli sport.

**Scelta dell'utente, 2026-12-26: «Sì, contali»**, con davanti la tabella
prima e dopo e quattro avvisi: le attività vecchie restano corte; una nuova
può battere un record vecchio salvato corto; una bici lasciata accesa in auto
conta anche l'auto; «Play» conta solo gli sport a piedi, e le forme già
sbloccate restano.

## Le parti

- **PR 1 — l'API rifiuta la parola prima del motore** (#2575, passo 55 del
  server). `to_request` conta le lettere come il motore (in maiuscolo: «ß»
  sono due) e risponde lo stesso `invalid_request`, con le stesse parole. Ci
  passano `/route-jobs`, `/routes`, `/kept-routes`, `/gpx` e il replay;
  `/pitch-shape` si controlla già da sé. Una parola lunga che ha anche un
  altro errore (uno spazio, un accento, una distanza sbagliata) ora si sente
  dire prima della lunghezza: stesso codice, e l'app la ferma già da sé. Il
  controllo resta anche dopo la PR 2: non costa niente.
- **PR 2 — il motore, una volta sola, e i telefoni di oggi**
  (`fix/TASK-707-engine-word-and-speed`, passo 56; tocca il motore: si unisce
  col sì dell'utente).
  - `check_word` conta le lettere prima di comporre.
  - Il limite di velocità diventa un parametro di `clean_track` e di
    `score_track`, col valore di oggi se non è detto; l'API passa quello dello
    sport (`track_speeds.py`). I salti isolati del GPS spariscono ancora.
  - **Senza sport**: l'app di oggi lo manda dopo, col disegno, e per una corsa
    senza niente di scelto non lo manda mai. L'attività si salva come una
    corsa, uguale a prima. Se restano fuori tratti veloci la richiesta aspetta
    in memoria, e quando arriva uno sport veloce si riconta intera
    (`recent_runs.py`, `run_recount.py`).
  - Prova «stessi percorsi» e `engine.zip` rifatto per ultimo.
- **PR 3 — il telefono manda lo sport quando salva** (app, solo JS, con
  un'uscita dopo il passo 56). Vale per tutte le strade che passano da «Save»:
  telefono, orologio, file, Apple Salute col percorso. La copia della regola
  in `air/flightRecords.ts` (#2573) si aggiorna insieme.

I passi 55 e 56 li chiede il Coordinatore all'utente.

## La bici lasciata accesa in auto

Fuori dalla PR 2. **Scelta proposta** (numeri al Coordinatore il 2026-12-26):
un taglio solo sul server, in una PR piccola a parte. In bici, un tratto di
almeno 3 minuti a 50 km/h o più di media su una strada che scende meno del 3%
è un'auto, e si toglie. Su tracce finte prende il 96–100% dell'auto su strade
extraurbane e non tocca nessuna discesa vera; la sola velocità ne toglieva
quasi tutte. L'auto in città o giù da un passo non si distingue da una bici.

## Criteri di accettazione

PR 1:

- [x] 9 e 30 lettere rifiutate senza mai chiamare `compose`; 8 passano.
- [x] `/route-jobs` e `/routes` rispondono con lo stesso errore di prima.

PR 2:

- [ ] I quattro casi misurati (sci su pista media e veloce, parapendio, bici
      che finisce in discesa) tornano ad almeno il 99% dei chilometri veri,
      con tutta la durata.
- [ ] Una traccia di corsa dà lo stesso risultato di prima, punto per punto,
      anche senza sport e anche col ritorno in auto.
- [ ] I salti isolati del GPS spariscono ancora, anche negli sport veloci.
- [ ] Senza sport, un'attività veloce si riconta una volta sola quando il
      disegno lo dice, dopo la risposta; mai una cancellata, cambiata o di un
      altro; nessuna posizione su disco o nei log.
- [ ] La prova dice «stessi percorsi».

PR 3:

- [ ] La richiesta di «Save» porta lo sport da ogni strada, anche per le
      attività già in coda sul telefono.

## File toccati

PR 1:

```
services/api/shaperoute_api/app.py
services/api/tests/test_long_word.py
docs/tasks/TASK-707.md
```

PR 2 (ok del Coordinatore a `drawings.py` e ai moduli nuovi, 2026-12-26):

```
services/route-engine/route_engine/models.py
services/route-engine/route_engine/track_score.py
services/route-engine/tests/test_track_score.py, test_words.py
services/api/shaperoute_api/activities.py, drawings.py, route_store.py
services/api/shaperoute_api/track_speeds.py, recent_runs.py, run_recount.py (nuovi)
services/api/tests/test_track_speeds.py, test_run_recount.py (nuovi)
services/api/tests/fixtures/same_routes/ (una prova nuova)
apps/mobile/assets/engine/engine.zip
docs/tasks/TASK-707.md
```

PR 3 (ok del Coordinatore, 2026-12-26):

```
apps/mobile/src/activities/activitiesDoor.ts
apps/mobile/src/api/activities.ts
apps/mobile/src/air/flightRecords.ts
i loro test
```

## Fuori scope

- Le attività già salvate: `runs` tiene solo la traccia già pulita, quindi
  non si recuperano. Nessun ricalcolo.
- Corsa, camminata, escursione, ciaspole, carrozzina e pattini: restano a
  12 m/s, le regole del gioco contano su quel limite (`game_rules.py`).
- `POST /track-scores` (`track_scores.py`; l'app di oggi non lo chiama più) e
  i pezzi delle forme di gruppo (`group_shape_rules.py`): il loro punteggio
  resta col limite di oggi. Il primo non sa lo sport.

## Esito

—
