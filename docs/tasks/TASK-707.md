# TASK-707 — Una parola lunga non blocca il server; i tratti veloci si salvano interi

**Stato**: In pausa dal 2026-12-27 — PR 1 (API) #2575 e PR 3a (app) #2604 in
main; in bozza per il passo 56: PR 2 (motore e API) #2600, PR 5 (il meteo della
neve) #2608, PR 6 (lo sport corretto) #2609; poi PR 3b e PR 4. Da dove si
riparte: in fondo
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

**Scelta dell'utente, 2026-12-27: «ok si»**, alla domanda del Coordinatore
«Dalla prossima uscita per tutti, lascio fuori da "Play" partite, alpinismo, sci
alpinismo e surf, tenendo a tutti le forme già sbloccate?». Vale con la PR 3a, ed
è in `GIOCO.md` §3.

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
  - **Senza sport**: l'app pubblicata lo manda dopo, col disegno, e per una corsa
    senza niente di scelto non lo manda mai. L'attività si salva come una
    corsa, uguale a prima. Se restano fuori tratti veloci la richiesta aspetta
    in memoria, al massimo un'ora, e quando arriva uno sport veloce si riconta
    intera (`recent_runs.py`, `run_recount.py`); vale anche per chi corregge uno
    sport sbagliato. Cambiano traccia, chilometri, tempo, linea del post,
    punteggio, parziali, record, decollo, nomi di impianti e piste, e la riga in
    campana dell'attrezzatura che supera un limite. «Play», le calorie e il
    meteo restano quelli del salvataggio.
  - In due passi, ognuno tentato due volte: la traccia con la riga bloccata, il
    resto senza. Se il secondo non riesce il log lo dice: l'attività è intera,
    con parziali, record e punteggio di prima.
  - Prova «stessi percorsi» e `engine.zip` rifatto per ultimo.
- **PR 3a — il telefono dice lo sport quando salva** (#2604; app, solo JS, da
  pubblicare **prima** del passo 56). Vale per tutte le strade che passano da
  «Save»: telefono, orologio, file, Apple Salute col percorso, e ciò che aspetta
  già in coda. Va bene anche col server di oggi: una giornata di sci tiene i
  nomi di impianti e piste, che si trovano al salvataggio. Le cifre di volo e
  d'acqua le tiene già TASK-665, che le manda dopo il disegno.
  - **Uno sport che il server non conosce**: risponde `422`, e l'attività
    riparte una volta senza sport, con la stessa chiave; poi il disegno lo dice
    come oggi. Le altre dello stesso sport, in quel giro, partono già senza.
  - **Un `422` per un altro motivo** resta quello che l'app mostra.
  - **Cosa cambia per «Play»**: prima ogni attività era giudicata come una
    corsa, perché lo sport arrivava dopo. Da qui valgono le regole di
    `GIOCO.md` §3. Camminata, escursione, ciaspole, carrozzina e pattini danno
    metri ma non più tempi; bici, pagaia, nuoto, sci, partite, alpinismo e surf
    non danno niente. Forme e metri già contati restano. La stessa corsa di 5,2
    km sblocca 19 forme come corsa, 3 come camminata, nessuna come bici: uno
    sport corretto dopo «Save» si rigiudica con la PR 6.
- **PR 3b — la copia della regola nell'app** (`air/flightRecords.ts`, #2573:
  12 m/s, 40 m, 1 m), da portare alla regola nuova dei voli dopo il passo 56.
- **PR 4 — la bici in auto** (solo server, dopo il passo 56): la sezione qui
  sotto.
- **PR 5 — il meteo della neve** (#2608; solo server, nel passo 56, chiesta dal
  Coordinatore il 2026-12-27). La Privacy promette che per
  lo sci a MET Norway va la posizione della stazione, mai quella dell'utente. Il
  server salta la neve guardando lo sport; l'app pubblicata il 2026-12-25 (OTA
  49) lo manda dopo le cifre, e in quel momento una giornata di sci è una corsa.
  Sul server non è mai successo (0 giornate, contate dal Coordinatore). Ora il
  meteo si chiede solo quando qualcuno ha detto lo sport: il telefono al
  salvataggio, o il disegno. Se manca si riguarda una volta dopo cinque minuti;
  se non c'è ancora, niente meteo. Da un'app vecchia una corsa senza niente di
  scelto resta quindi senza: per questo la PR 3a esce prima. Volo, acqua, golf e
  campi: controllati, la Privacy è rispettata (`golf_courses.py`, `courts.py` e
  `pitches.py` chiedono a Overpass un riquadro fisso, non centrato su chi
  chiede).

- **PR 6 — uno sport corretto dopo «Save»** (#2609, sopra la PR 2; solo server, nel passo 56, chiesta dal Coordinatore il 2026-12-27
  dopo la rilettura della PR 3a).
  - Quando un disegno cambia lo sport, «Play» rigiudica l'attività come se fosse
    stata salvata così: metri, tempi, forme, tappe. Ciò che ha già dato resta, e i
    metri alla squadra non si danno due volte. Sovrapposizioni e tetto del giorno
    guardano tutte le altre corse, che però non si rigiudicano. Nessuna notifica,
    nemmeno ai compagni di squadra (regole approvate dal Coordinatore).
  - Se non ha record personali perché il primo sport non ne tiene (alpinismo), si
    contano.
  - Corretta in uno sport sulla neve, perde il meteo chiesto per una corsa, che è
    quello di dov'era l'utente; una giornata di sci senza nomi di impianti e piste
    li trova adesso, anche se è stata sempre sotto i 43 km/h.
  - Una tile dello sci rovinata non ferma più il salvataggio: la giornata resta
    senza nomi, con una riga nel log che non dice dove.

I passi 55 e 56 li chiede il Coordinatore all'utente.

## La bici lasciata accesa in auto

Fuori dalla PR 2, in una PR piccola sul server (PR 4). **Regola proposta**
(numeri al Coordinatore il 2026-12-26): in bici, un tratto di almeno 3 minuti a
60 km/h o più di media su una strada che scende meno del 2% è un'auto, e si
toglie come una pausa fatta a mano. Senza un'altezza sicura il tratto resta:
meglio un'auto in più che una discesa vera in meno. Un'auto in città o giù da un
passo non si distingue da una bici.

Numeri raccolti il 2026-12-26, su tracce finte:

- **Perché 60 e non 50**: a 50 km/h in piano bastano 235 W con 20 km/h di vento a
  favore, o 164 W in gruppo col vento. A 60 servono 921 W da soli, 581 in scia,
  448 col vento a 20 km/h, 297 in gruppo col vento a 20. Il margine sparisce solo
  col vento a 30 km/h (282 W).
- **Auto prese**: provinciale a 70 km/h 92%, statale 100%, valle in salita 96%,
  statale in discesa del 2% 91–98%. Non prese: città, provinciale a 60, giù da un
  passo.
- **Quota rumorosa**: con un errore lento di 15 m nessuna discesa vera è tolta; con
  uno di 35 m una discesa al 6% perde fino al 29%. Serve che la quota sia coerente
  in tutta la finestra; ferma o assente (meno di metà valori diversi), si tiene.
- Un pezzo tolto in mezzo si scrive come una pausa chiesta a mano: distanza,
  tempo, parziali e record non lo contano (`_stopped_between`).
- Da provare ancora: buchi del GPS in galleria, tracce vere.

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
- [x] Un passo che il database non prende si ritenta una volta; se fallisce
      ancora il log dice quale, senza posizioni.
- [x] La prova dice «stessi percorsi».

PR 3a:

- [x] La richiesta di «Save» porta lo sport da ogni strada, anche per le
      attività già in coda sul telefono.
- [x] Uno sport che il server non conosce: l'attività si salva una volta sola,
      con la stessa chiave, e il disegno porta lo sport.
- [x] La risposta dell'utente su «Play».

PR 5:

- [x] Attività, cifre e disegno nell'ordine dell'app pubblicata, con ognuno dei
      quattro sport sulla neve: nessuna richiesta parte per MET Norway.
- [x] Una corsa, detta tale o col suo disegno, ha il meteo come prima.

PR 6:

- [x] Corretta in corsa, un'attività è per «Play» e per i record la stessa che
      dice subito di essere una corsa.
- [x] Corretta avanti e indietro, o due volte nello stesso istante, i metri
      contano una volta sola, alla squadra e nel totale.
- [x] Con una tile rovinata la giornata di sci si salva, senza nomi.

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
apps/mobile/src/imports/importedDoor.test.tsx (due righe)
apps/mobile/__tests__/AppActivities.test.tsx (due righe)
```

PR 5:

```
services/api/shaperoute_api/sport_said.py (nuovo)
services/api/shaperoute_api/run_weather.py, run_stats.py, activities.py
services/api/tests/test_run_weather.py, test_run_weather_pause.py
```

PR 6 (ok del Coordinatore, 2026-12-27):

```
services/api/shaperoute_api/sport_corrected.py (nuovo)
services/api/shaperoute_api/game.py, game_challenges.py (una condizione)
services/api/shaperoute_api/drawings.py, activities.py
services/api/shaperoute_api/ski_names.py, ski_day_parts.py, run_recount.py
services/api/tests/test_sport_corrected.py (nuovo)
services/api/tests/test_run_recount.py, test_ski_names_api.py
docs/tasks/TASK-707.md
```

PR 3b (ok del Coordinatore, 2026-12-26): `apps/mobile/src/air/flightRecords.ts`
e i suoi test. PR 4: la lista si dà al Coordinatore prima.

## Fuori scope

- Le attività già salvate: `runs` tiene solo la traccia già pulita, quindi
  non si recuperano. Nessun ricalcolo.
- Corsa, camminata, escursione, ciaspole, carrozzina e pattini: restano a
  12 m/s, le regole del gioco contano su quel limite (`game_rules.py`).
- `POST /track-scores` (`track_scores.py`; l'app di oggi non lo chiama più) e
  i pezzi delle forme di gruppo (`group_shape_rules.py`): il loro punteggio
  resta col limite di oggi. Il primo non sa lo sport.

## Da dove si riparte

1. **#2609**: l'ultimo commit (il meteo e i nomi quando lo sport corretto è sulla
   neve) è scritto e non provato sul Mac. Da lanciare:
   `tests/test_sport_corrected.py` e `tests/test_ski_names_api.py`; poi una
   rilettura del solo `sport_corrected.py`. Il resto della PR ha 119 prove verdi
   ed è riletto.
2. **Unioni dopo il passo 55**, nell'ordine del Coordinatore: #2600 (col sì
   dell'utente, tocca il motore), #2609, #2608. Provate insieme: si uniscono
   pulite. La PR 3a deve essere uscita per tutti prima del passo 56.
3. **Documenti**, dopo le unioni: ramo `docs/TASK-707-step-56`, senza PR (ADR-0511,
   motore, API, «Play», meteo, come aggiungere uno sport).
4. **PR 3b** e **PR 4**, dopo il passo 56.

## Esito

—
