# TASK-692 — Hockey: prima quello su ghiaccio, poi prato e inline

**Stato**: Fermo · **non si accende in MuW, deciso il 2026-12-27**. Parte 0
fatta il 2026-12-25; la parte A è ferma a un punto pulito, sul ramo, senza PR
(«Dove è arrivata la parte A»). Le parti B–I non partono
**Fase**: 5 · **Filone**: «Campo» (TASK-552), fuori dai tre filoni del
2026-11-26: il codice va in coda dopo TASK-579 A1 e parte solo col sì
dell'utente
**Branch**: parte 0 `docs/TASK-692-part-0` (senza PR, la raccoglie il
Coordinatore); poi una PR per parte
**ADR**: ADR-0505, dal Coordinatore il 2026-12-25 a scelte fatte · numero del task dal
Coordinatore (fork 7) il 2026-12-23
**Dipende da**: TASK-552 (ADR-0436, gli sport di campo), TASK-579 A1
(ADR-0459, precisazione A: la formazione)

## Obiettivo

L'utente, il 2026-12-23, chiedendo per il calcio il mini campo animato
della formazione: «stessa cpa per hockey...». L'hockey oggi non è uno sport
dell'app. Alla fine della parte 0 ogni scelta ha la risposta dell'utente,
con le sue parole e la data, e le parti del codice sono in ordine.

## Cosa c'è già (su `main` 90788275)

- **La partita a periodi**: `COURT_RULES` in
  `packages/shared-types/src/match.ts` dice per basket, tennis e padel
  ruoli, tocchi, numero e durata massima dei periodi; rotte
  `/me/court-matches`. Lo stampo più vicino all'hockey è il basket.
- **La partita al chiuso**: `/me/indoor-court-matches`, senza traccia, con
  la distanza a piedi e di corsa letta da Salute (iOS), «(stima)».
- **Lo schermo di gioco** (`match/play/`), le pagine «Matches» e «Oggi», il
  post, i badge, la partita dall'orologio.
- **La formazione**: solo la prova `out/formazione/prova.html` (nel checkout
  principale, fuori dal repository), approvata dall'utente il 2026-12-23
  con «Sì, così». Ha l'hockey su ghiaccio (6 in pista, moduli 2-3, 2-1-2,
  1-2-2, 2-2-1) e quello su prato (11). TASK-579 A1 la porta nell'app in
  `apps/mobile/src/match/lineup/`, per calcio e calcetto. Il soprannome si
  scrive anche per chi non ha l'account, resta solo sul telefono e non è
  mai pubblicato.

## Contesto da leggere

- `tasks/TASK-552.md`, «Parte 0» e le parti D1b/H1b (al chiuso); ADR-0436.
- `tasks/TASK-579.md`, «La formazione» (branch `docs/TASK-579-part-a` finché
  non è in `main`); ADR-0459 e la sua precisazione A.
- `docs/sports/COME-AGGIUNGERE.md`.

## I fatti che pesano

- **Il telefono non è in pista.** Si gioca al chiuso, senza GPS, e il
  telefono resta in panchina o nello spogliatoio: non può contare nulla di
  quello che fa il giocatore.
- **I passi non valgono sui pattini.** La stima usata per calcio e basket
  legge la distanza a piedi e di corsa: pattinando sarebbe sbagliata. Apple
  ha un dato suo per gli sport sui pattini
  (`HKQuantityTypeIdentifierDistanceSkatingSports`, già nei tipi della
  libreria che usiamo); se un orologio lo scriva durante una partita di
  hockey non è verificato.
- **L'orologio** può dare battito e calorie, se il giocatore lo tiene sotto
  il guanto. Apple ha il tipo di allenamento `hockey` (25); quello di
  Health Connect si verifica in A.
- **Il tempo è effettivo**: tre tempi da 20 minuti a cronometro fermo, con
  due pause; amatori e giovanili spesso giocano tempi più corti o a tempo
  corrente (da ricontrollare prima dei testi).
- **I cambi sono volanti**: turni sotto il minuto, tre o quattro linee
  d'attacco e coppie di difesa. Nessuno li segna a mano col telefono.
- **Le penalità** (2, 5, 10 minuti) lasciano la squadra in inferiorità:
  contano più dei cartellini.
- **Persone senza account e minori**: valgono le regole di ADR-0436 e
  ADR-0459.

## Parte 0 — le scelte dell'utente

Una domanda per volta, con la proposta già pronta. Le risposte si scrivono
qui con le parole dell'utente e la data.

1. **Che cosa registra il telefono sul ghiaccio.** Proposta: tempo,
   risultato e i propri numeri, più battito e calorie con l'orologio;
   nessun km, neanche stimato.
   **Risposta**: «Sì, senza km» (2026-12-25): la proposta com'è. Scartate
   «Km solo dall'orologio» (da Salute, dopo una prova in pista) e «Km
   stimati dai passi».
2. **I tre tempi.** Proposta: un tasto a inizio e fine di ogni tempo, le
   pause non contano, più supplementare e rigori; l'app conta il tempo
   vero, non quello effettivo.
   **Risposta**: «Anche tempo effettivo» (2026-12-25): la proposta, **e in
   più** un cronometro da fermare e far ripartire a ogni fischio, per chi
   in panchina lo segue. Scartata «Solo durata totale».
   Letto dall'agente: «anche» vuol dire in aggiunta, quindi il cronometro
   non è obbligatorio e la partita si salva anche senza averlo toccato.
3. **Il punteggio, i propri numeri e il ruolo.** Proposta: il risultato di
   ogni tempo; gol, assist, tiri e minuti di penalità; per il portiere
   parate e gol subiti al posto di quelli; segnati durante la partita dalla
   panchina o alla fine con + e −. Ruoli: portiere, difensore, centro, ala.
   **Risposta**: «Sì, così» (2026-12-25): la proposta com'è. Scartate «Meno
   numeri» (senza tiri né parate) e «Più numeri» (anche più/meno e ingaggi).
4. **Le penalità.** Proposta: un tasto «noi» o «loro» con 2, 5 o 10 minuti,
   il conto alla rovescia che si ferma col cronometro effettivo (senza,
   segue il tempo vero) e chi è in superiorità; fra le nostre si segnano le
   proprie; sulla penalità da 2 minuti, al gol di chi è in superiorità
   l'app propone di chiuderla.
   **Risposta**: «Anche il numero di maglia» (2026-12-25): la proposta **più**
   il numero di maglia di chi è punito, nostro o avversario. Scartata «Solo
   le mie». Solo il numero, mai un nome: è la regola di ADR-0459.
   Nota per il codice: i 10 minuti sono personali e di norma non lasciano la
   squadra in inferiorità (da ricontrollare sul regolamento).
5. **Le linee e i cambi veloci.** Proposta: le linee preparate prima della
   partita (fino a 4 d'attacco da tre, 3 coppie di difesa, 2 portieri) e
   mostrate in pista con un tocco, senza contare i cambi.
   **Risposta**: «Conta anche i cambi» (2026-12-25): la proposta **più** il
   conto: chi è in panchina tocca la linea a ogni cambio e l'app somma turni
   e minuti di ciascuna. Scartata «Niente linee».
   Letto dall'agente: come il cronometro (scelta 2), è per chi lo segue
   dalla panchina; senza tocchi la partita si salva lo stesso, senza turni.
6. **La formazione.** Proposta: il modello approvato il 2026-12-23 (sei in
   pista, moduli 2-3, 2-1-2, 1-2-2, 2-2-1, soprannome solo sul telefono e
   mai pubblicato), con due aggiunte: rosa di 22 maglie invece di 16, e gli
   schemi per superiorità (cinque contro quattro) e inferiorità.
   **Risposta**: «Sì, tutte e due» (2026-12-25). Scartate «Solo la rosa da
   22» e «Uguale alla prova». Gli schemi di superiorità e inferiorità
   l'utente li vede prima dell'accensione.
7. **Hockey su prato e inline.** Proposta: dopo che il ghiaccio è uscito e
   l'utente l'ha provato, come due sport a parte; prima il prato (undici in
   campo, quattro quarti, GPS e mappa del campo), poi l'inline (cinque in
   pista, due tempi, niente km). Le regole precise si chiedono allora.
   **Risposta**: «Sì, dopo il ghiaccio» (2026-12-25): la proposta com'è.
   Scartate «Solo il prato» e «Tutti insieme».
8. **Nome, posto nell'app, post e badge.** Proposta: «Ice hockey» /
   «Hockey su ghiaccio» 🏒 nella famiglia «On the field» / «In campo», con
   «Matches» e «Oggi», il post col risultato e i badge: prima partita, 10 e
   50 partite, primo gol, tripletta, porta inviolata per il portiere.
   **Risposta**: «Sì, così» (2026-12-25): la proposta com'è. Scartate «Nel
   gruppo "Sulla neve"» e «Senza badge».
9. **L'ordine e l'accensione.** Proposta: prima la partita, poi formazione
   e linee, poi cronometro effettivo, penalità e conto dei cambi, infine
   post e badge; tutto acceso insieme col sì dell'utente; orologio, prato e
   inline dopo. Il codice aspetta la formazione del calcio (TASK-579 A1).
   **Risposta**: «Sì, quest'ordine» (2026-12-25): la proposta com'è.
   Scartate «Prima la formazione» e «Accendi a pezzi».

## Le parti (scelta 9)

Nessuna è partita. Tutte aspettano TASK-579 A1 in `main`, il sì dell'utente
a partire e un posto in coda dal Coordinatore, a cui va prima la lista dei
file. Fino alla F l'hockey resta «Soon». I testi nuovi si approvano nelle
cinque lingue, in chiaro nella domanda, prima del codice che li usa.

- **A — Lo sport, il contratto e il server** (scelte 1–4, 8). `ice_hockey`
  nel registro e il profilo dell'app, nascosto; la migrazione (numero dal
  Coordinatore) che allarga i CHECK; tempi, supplementare e rigori, il
  risultato per tempo, i propri numeri, le penalità col numero di maglia,
  i turni per linea senza nomi. Un'app che non conosce l'hockey non deve
  mai riceverlo (`X-MuW-Reads`, ADR-0328). **Aspetta**: solo quanto sopra;
  poi il passo del server, col sì dell'utente.
- **B — La partita nell'app** (1–3, 8): prima dell'ingaggio squadra,
  avversario e ruolo; i tre tempi; i numeri a un tocco o alla fine;
  battito e calorie da Salute, mai la distanza; «Matches» e «Oggi».
  **Aspetta**: A in `main` e sul server.
- **C — La formazione e le linee** (5, 6): la pista, i quattro moduli, gli
  schemi di superiorità e inferiorità, 22 maglie, le linee mostrate con un
  tocco. Riusa `match/lineup/` di TASK-579 A1. Soprannomi solo sul
  telefono, con le regole di A1 (ADR-0459, precisazione A). **Aspetta**:
  579 A1 e B.
- **D — La panchina dal vivo** (2, 4, 5): il cronometro effettivo, le
  penalità col conto alla rovescia, turni e minuti di ogni linea.
  Facoltativo per chi gioca. **Aspetta**: B e C.
- **E — Il post e i badge** (8): il risultato grande coi tempi, i propri
  numeri; i sei badge. Mai i soprannomi. **Aspetta**: B; dopo D nell'ordine.
- **F — L'accensione**: foto dal simulatore, frase della privacy se i dati
  nuovi la chiedono, sì dell'utente, poi OTA. **Aspetta**: A–E.
- **G — L'orologio**: i tocchi dal polso, come TASK-552 F. **Aspetta**: F
  e un taglio nativo.
- **H — Hockey su prato**, poi **I — Hockey inline** (7): domande loro
  prima del codice. **Aspettano**: F e la prova dell'utente sul ghiaccio.

### Server e migrazione

**Sì, servono tutti e due**, nella parte A; B–G non toccano il server salvo
E (post e badge). La migrazione (numero dal Coordinatore quando si parte;
il 2026-12-25 la prima libera è la 0138) solo allarga, sullo stampo della
0110 e della 0124:

- `runs_activity_check` con `ice_hockey`;
- `runs_track_check`: l'hockey si salva senza traccia;
- `run_matches_position_check` coi ruoli che mancano;
- colonne nuove per penalità, turni delle linee e risultato per tempo,
  vuote per gli altri sport.

Il server va aggiornato prima dell'OTA che accende l'hockey, col sì
dell'utente. I soprannomi e la formazione non arrivano mai al server.

### Che cosa riusa delle schermate di gioco dei cinque sport

Le schermate su misura sono in `apps/mobile/src/match/play/` (TASK-552 N).

- **Così com'è**: `PlayFrame.tsx` (cornice, «Undo», i tocchi in fila, il
  piede con pausa e «Stop» da tenere premuto) e `PlayScore.tsx` (la card in
  due metà «Us» / «Them», la voce che legge il risultato).
- **`liveScore.ts`**: punti di squadra, «Undo», risultato di ogni periodo.
  Oggi quest'ultimo resta sul telefono; l'hockey lo manda anche al server.
- **Stampo**: `BasketPlay.tsx` per i periodi e i tocchi; il flusso al chiuso
  `CourtIndoorScreen.tsx`, `CourtIndoorEnd.tsx` e la coda d'invio, senza la
  distanza.
- **Da aggiungere**: `playSports.ts` e `PlayRun.tsx` con l'hockey, le icone
  in `playIcons.ts`.
- **Nuovo, non c'è in nessuno dei cinque**: il cronometro effettivo, il
  conto delle penalità, la striscia delle linee, i numeri del portiere.

### Da decidere in A (scelte tecniche)

- Se l'hockey entra in `COURT_RULES` e `/me/court-matches` o ha rotte sue.
  I periodi e i ruoli ci stanno; penalità con durata e numero di maglia,
  turni per linea e risultato per tempo no.
- La partita al chiuso di oggi chiede a Salute distanza **e** battito in un
  solo foglio (`MATCH_READ_TYPES`): per l'hockey solo il battito.
- Il numero di Health Connect per l'hockey su ghiaccio; quello di Apple è
  `hockey` = 25.

## Dove è arrivata la parte A (2026-12-27)

Ramo `feat/TASK-692-a-ice-hockey`, mai unito, senza PR. La migrazione `0141`
non è sul server e il numero resta di questo task.

**Scritto e provato**

- **Contratto**: `src/iceHockey.ts`, `src/sports/ice_hockey.ts`, tre esempi in
  `fixtures/`, `test/iceHockey.test.ts`.
- **Server**: `ice_hockey_matches.py`, `sports/ice_hockey.py`, la migrazione
  `0141_ice_hockey.sql`, `tests/test_ice_hockey_api.py`, e lo sport nei
  registri dell'API (`activities.py`, `reads.py`, `sport_words.py`,
  `sports/__init__.py`, `app.py`).

**Scritto e mai provato**: `apps/mobile/src/sports/ice_hockey.ts`,
`iceHockeyProfile.test.ts`, `api/readsIceHockey.test.ts`. Non compilano finché
lo sport non è nei registri del contratto e dell'app. L'icona (due mazze
incrociate col disco) è in `assets/ui/sports/ice_hockey*.png`.

**Non fatto**: i registri del contratto (`sports/index.ts`, `index.ts`,
`reads.json`, `run-activities.json`) e dell'app, le liste «aggiunte da allora»
dei test, i testi, l'orologio, `site/p/texts.js`, `docs/API.md`,
`docs/DATABASE.md`, `engine.zip`. Finché mancano, i test che confrontano l'API
col contratto falliscono su questo ramo: non va unito così.

**Scelte tecniche** (decise dall'agente su delega dell'utente)

- Rotte proprie, `/me/ice-hockey-matches`: corsa e partita in un solo invio.
  `COURT_RULES` e le altre partite non cambiano.
- Tabella propria, `run_ice_hockey_matches`, sullo stampo del golf (`0125`),
  invece di colonne in `run_matches`.
- Sport senza traccia, come yoga: serve `ice_hockey` **e** `trackless` in
  `X-MuW-Reads`. Nessun campo per i metri, nessun nome di giocatore.
- Bastano inizio, fine e risultato: cronometro effettivo, penalità e turni
  sono facoltativi. Chi vince ai rigori ha un gol in più nel risultato.
- Rimandata, la partita si sostituisce e la corsa resta; il battito si può
  nascondere, non rimostrare.
- Niente calorie calcolate dall'app: si sta quasi sempre in panchina.

**Scelte dell'utente** (2026-12-25): nome «Ice hockey», «Hockey su ghiaccio»,
«Eishockey», «Hockey sur glace», «Hockey sobre hielo» («Sì, così»); icona con le
due mazze («Sì, la A»).

## Criteri di accettazione

- [x] Parte 0: le scelte 1–9 hanno una risposta dell'utente, scritta qui
      con le sue parole e la data.
- [x] Le parti del codice sono in ordine, con quello che ognuna aspetta.
- [x] ADR-0505: voce intera e riga d'indice in `DECISIONS.md`.
- [x] Branch spinto e Coordinatore avvisato.

## File toccati

Parte 0:

```
docs/tasks/TASK-692.md   (nuovo)
docs/DECISIONS.md
```

Previsti per il codice (da ricontrollare su `main` e mandare al Coordinatore
prima di ogni parte):

- **A, nuovi**: `packages/shared-types/src/sports/ice_hockey.ts` e gli
  esempi in `fixtures/`; `services/api/shaperoute_api/sports/ice_hockey.py`;
  la migrazione; i test; `apps/mobile/src/sports/ice_hockey.ts`.
  **Condivisi**: i registri degli sport (`sports/index.ts`,
  `sports/__init__.py`), `match.ts`, `indoorMatch.ts`, `activities.py`,
  `reads.py`, `court_matches.py`, `indoor_matches.py`, le fixture del
  contratto, le liste «aggiunte da allora» dei test, `settings/sport.ts`,
  `settings/sportFamilies.ts`, `sportSigns/sportIcons.ts` con l'icona,
  `i18n/`; `engine.zip` rifatto per ultimo.
- **B, nuovi**: `apps/mobile/src/match/hockey*` e `Hockey*`,
  `match/play/HockeyPlay.tsx`. **Condivisi**: `match/play/playSports.ts`,
  `PlayRun.tsx`, `playIcons.ts`, `match/courtSport.ts`, `courtIndoor*.ts`,
  `CourtIndoor*.tsx`, `health/distanceReader.ts` o un lettore del solo
  battito, `account/phoneOwners.ts`, `i18n/`.
- **C**: `match/lineup/` (di TASK-579 A1) e file nuovi per pista e linee;
  `account/phoneOwners.ts`, `i18n/`.
- **D**: file nuovi `match/hockey*` per cronometro, penalità e turni;
  `match/play/HockeyPlay.tsx`, `i18n/`.
- **E**: `CourtMatchPostTile.tsx`, `courtMatchPost.ts`,
  `court_match_posts.py`, `badges.py`, `profile/BadgesSection.tsx`, `i18n/`.
- **F**: l'interruttore dell'hockey; la privacy solo se serve, al turno.
- **G–I**: lista allora.

## Fuori scope

- Qualsiasi codice, in questa parte.
- Squadre, rose con l'account, campionati e dirette dell'hockey: seguono
  TASK-579 B–E, con domande loro.
- I nomi di persone senza account fuori dal telefono di chi li scrive.

## Esito

**Parte 0** (2026-12-25): nove domande, nove risposte dell'utente. Sei
proposte accolte com'erano; tre allargate: il cronometro effettivo in più,
il numero di maglia sulle penalità, il conto dei cambi. La decisione è
ADR-0505. Il codice parte al turno del Coordinatore, in un contesto nuovo.
