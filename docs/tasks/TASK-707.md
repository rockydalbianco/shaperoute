# TASK-707 — Una parola lunga non blocca il server; i tratti veloci si salvano interi

**Stato**: In lavorazione — PR 1 (API) #2575 in main; PR 2 (motore e API) e
PR 3a (app) in bozza; poi PR 5, PR 3b e PR 4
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
  server, in main). `to_request` conta le lettere come il motore (in
  maiuscolo: «ß» sono due) e risponde lo stesso `invalid_request`, con le
  stesse parole. Ci passano `/route-jobs`, `/routes`, `/kept-routes`, `/gpx` e
  il replay; `/pitch-shape` si controlla già da sé. Una parola lunga che ha
  anche un altro errore (uno spazio, un accento, una distanza sbagliata) ora si
  sente dire prima della lunghezza: stesso codice, e l'app la ferma già da sé.
  Il controllo resta anche dopo la PR 2: non costa niente.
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
    (`recent_runs.py`, `run_recount.py`): traccia, chilometri, tempo, linea del
    post, parziali, record, decollo, nomi di impianti e piste, e la riga in
    campana dell'attrezzatura che supera un limite. «Play», le calorie e il
    meteo restano quelli del salvataggio.
  - Prova «stessi percorsi» e `engine.zip` rifatto per ultimo.
- **PR 3a — il telefono dice lo sport quando salva**
  (`feat/TASK-707-sport-at-save`; app, solo JS, da unire e pubblicare **prima**
  del passo 56). Vale per tutte le strade che passano da «Save»: telefono,
  orologio, file, Apple Salute col percorso, e ciò che aspetta già in coda. Va
  bene anche col server di oggi: così un volo tiene punto più alto e velocità
  massima, una giornata di sci i nomi degli impianti, un'uscita sull'acqua le
  onde, che col disegno arrivavano tardi e si perdevano.
  - **Uno sport che il server non conosce**: risponde `422`, e l'attività
    riparte una volta senza sport, con la stessa chiave; poi il disegno lo dice
    come oggi. Le altre dello stesso sport, in quel giro, partono già senza.
  - **Un `422` per un altro motivo** resta quello che l'app mostra.
  - **Cosa cambia per «Play»**: oggi ogni attività è giudicata come una corsa,
    perché lo sport arriva dopo. Da qui valgono le regole di `GIOCO.md`:
    contano corsa, camminata, escursione, ciaspole, carrozzina e pattini; bici,
    pagaia, nuoto e sci no. Chilometri e forme già contati restano. Partite,
    alpinismo, sci alpinismo e surf nelle regole non ci sono: li chiede il
    Coordinatore all'utente, e la PR aspetta la risposta.
- **PR 3b — la copia della regola nell'app** (`air/flightRecords.ts`, #2573:
  12 m/s, 40 m, 1 m), da portare alla regola nuova dei voli dopo il passo 56.
- **PR 4 — la bici in auto** (solo server, dopo il passo 56): la sezione qui
  sotto.
- **PR 5 — i telefoni che non si aggiornano** (solo server, dopo la PR 2, nel
  passo 56): le cifre di volo e d'acqua che arrivano prima dello sport si
  tengono finché lo sport arriva. Regole del Coordinatore (2026-12-26): non si
  vedono da nessuna parte finché lo sport non arriva; se lo sport detto non le
  usa si cancellano; se non arriva mai vanno via dopo un giorno; stanno anche
  nella copia dei dati e nella cancellazione dell'attività. Nessuna promessa
  sulle attività già salvate.

I passi 55 e 56 li chiede il Coordinatore all'utente.

## La bici lasciata accesa in auto

Fuori dalla PR 2, in una PR piccola sul server (PR 4). **Regola proposta**
(numeri al Coordinatore il 2026-12-26): in bici, un tratto di almeno 3 minuti a
60 km/h o più di media su una strada che scende meno del 2% è un'auto, e si
toglie come una pausa fatta a mano. Senza un'altezza sicura il tratto resta:
meglio un'auto in più che una discesa vera in meno. Un'auto in città o giù da un
passo non si distingue da una bici.

## Criteri di accettazione

PR 1:

- [x] 9 e 30 lettere rifiutate senza mai chiamare `compose`; 8 passano.
- [x] `/route-jobs` e `/routes` rispondono con lo stesso errore di prima.

PR 2:

- [x] I quattro casi misurati (sci su pista media e veloce, parapendio, bici
      che finisce in discesa) tornano ad almeno il 99% dei chilometri veri,
      con tutta la durata.
- [x] Una traccia di corsa dà lo stesso risultato di prima, punto per punto,
      anche senza sport e anche col ritorno in auto.
- [x] I salti isolati del GPS spariscono ancora, anche negli sport veloci.
- [x] Senza sport, un'attività veloce si riconta una volta sola quando il
      disegno lo dice, dopo la risposta; mai una cancellata, cambiata o di un
      altro; nessuna posizione su disco o nei log.
- [x] Riga per riga nel database, un'attività ricontata è quella che avrebbe
      salvato un telefono che dice subito lo sport.
- [x] «Play» non cambia col riconteggio: né forme né chilometri.
- [x] La prova dice «stessi percorsi».

PR 3a:

- [x] La richiesta di «Save» porta lo sport da ogni strada, anche per le
      attività già in coda sul telefono.
- [x] Uno sport che il server non conosce: l'attività si salva una volta sola,
      con la stessa chiave, e il disegno porta lo sport.
- [ ] La risposta dell'utente su «Play».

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

PR 3a (ok del Coordinatore, 2026-12-27):

```
apps/mobile/src/activities/activitiesDoor.ts
apps/mobile/src/activities/activitiesDoorSport.test.tsx (nuovo)
apps/mobile/src/api/activities.ts
apps/mobile/src/api/activitySport.test.ts (nuovo)
apps/mobile/src/imports/flightQueue.ts (un commento)
apps/mobile/src/imports/importedDoor.test.tsx (una riga)
docs/tasks/TASK-707.md
```

PR 3b (ok del Coordinatore, 2026-12-26): `apps/mobile/src/air/flightRecords.ts`
e i suoi test. PR 4 e PR 5: la lista si dà al Coordinatore prima.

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
