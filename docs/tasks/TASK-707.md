# TASK-707 — Una parola lunga non blocca il server; i tratti veloci si salvano interi

**Stato**: In lavorazione — PR 1 (API); poi PR 2 (motore)
**Fase**: manutenzione · nessuna migrazione · numero dal Coordinatore
(fork 7), 2026-12-25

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

## Le parti

- **PR 1 — l'API rifiuta la parola prima del motore**
  (`fix/TASK-707-long-word-guard`, passo 55 del server). `to_request` conta
  le lettere come il motore (in maiuscolo: «ß» sono due) e risponde lo stesso
  `invalid_request`, con le stesse parole. Ci passano `/route-jobs`,
  `/routes`, `/kept-routes`, `/gpx` e il replay; `/pitch-shape` si controlla
  già da sé. Il motore non cambia. Una parola lunga che ha anche un altro
  errore (uno spazio, un accento, una distanza sbagliata) ora si sente dire
  prima della lunghezza: stesso codice, e l'app la ferma già da sé. Il
  controllo resta anche dopo la PR 2: non costa niente.
- **PR 2 — il motore, una volta sola**
  (`fix/TASK-707-engine-word-and-speed`, passo 56; **la unisce l'utente**).
  `check_word` conta le lettere prima di comporre. Il limite di velocità
  diventa un parametro di `clean_track` e di `score_track`, col valore di oggi
  se non è detto; l'API passa quello dello sport. Prova «stessi percorsi» e
  `engine.zip` rifatto.

I passi 55 e 56 li chiede il Coordinatore all'utente.

## Criteri di accettazione

PR 1:

- [x] 9 e 30 lettere rifiutate senza mai chiamare `compose`; 8 passano.
- [x] `/route-jobs` e `/routes` rispondono con lo stesso errore di prima.

PR 2:

- [ ] I quattro casi misurati (sci su pista media e veloce, parapendio, bici
      che finisce in discesa) tornano ad almeno il 99% dei chilometri veri,
      con tutta la durata.
- [ ] Una traccia di corsa dà lo stesso risultato di prima, punto per punto.
- [ ] I salti isolati del GPS spariscono ancora, anche negli sport veloci.
- [ ] La prova dice «stessi percorsi».

## File toccati

PR 1:

```
services/api/shaperoute_api/app.py
services/api/tests/test_long_word.py
docs/tasks/TASK-707.md
```

PR 2:

```
services/route-engine/route_engine/models.py
services/route-engine/route_engine/track_score.py
services/route-engine/tests/ (i test dei due file)
services/api/shaperoute_api/activities.py
services/api/shaperoute_api/route_store.py
services/api/tests/ (i test toccati, fixtures/same_routes/)
apps/mobile/assets/engine/engine.zip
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
