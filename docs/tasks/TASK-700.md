# TASK-700 — partite e registrazioni che si perdono

**Stato**: Done — 2026-12-27: tutto in `main` (#2563, #2574, #2589, #2595, #2598, #2601); resta l'OTA pubblico (sì dell'utente) e la prova sul telefono
**Fase**: 5 · **ADR**: ADR-0509 · numeri dal Coordinatore il 2026-12-25

## Obiettivo

Correggere tre perdite di dati già sui telefoni, trovate nella rilettura del
codice del 2026-12-25 (`out/scan-2026-12-25-codice/PROPOSTE.md`, voci 1, 2
e 3). Richiesta dell'utente: «sì, avvia TASK-700»; il 2026-12-25 anche
«includi anche il caso del GPS dopo 5 minuti», dentro la PR 1.

## Le parti

- **PR 1 — la partita non torna a 0–0** (`fix/TASK-700-match-survives-keep-running`).
  La scheda della partita decide al primo disegno, quando la registrazione
  non è ancora ripartita e la traccia è vuota: con la regola dei 5 minuti non
  riconosceva la partita e ne scriveva una nuova sopra. Ora, con la traccia
  vuota, guarda la traccia che il registratore riprenderà dal file
  (`match/runSpan.ts`). Una sola decisione, `wouldResume` in
  `navigation/trackStore.ts`, usata da `startRun` e dai quattro ganci
  (calcio e calcetto, basket, tennis e padel, golf).
  Nella stessa PR il caso del palazzetto: primo punto GPS più di 5 minuti
  dopo il foglio. La partita tiene `firstFixMs` (facoltativo), scritto
  quando arriva il primo punto, e la si riconosce anche da quello. Le
  partite salvate prima, senza il campo, valgono come oggi; i lettori di
  prima ignorano il campo (prova in `match/lateFirstFix.test.tsx`).
- **PR 2 — «Keep running» dopo più di 30 minuti**: il pulsante riprende
  sempre quella registrazione, la sosta come pausa; un nuovo «Start» resta
  com'è. Il permesso vale una volta sola e si toglie anche se la partenza
  fallisce.
- **PR 3 — «Stop» senza GPS**: la partita di questa registrazione va nelle
  partite al chiuso, chiusa, e si apre la loro fine (Save, Discard). Con una
  partita al chiuso già in corso non si cancella niente.

## Dopo la rilettura di #2563 (2026-12-25)

Nella PR 2, oltre al «Keep running»: `firstFixMs` riscritto quando cambia
(la partita continua in una seconda registrazione); nessun minuto sbagliato
dopo un primo punto in ritardo (`match/tapTimes.ts`: senza minuto i tocchi
di un tempo tagliato di più di un minuto, quelli dopo un tempo lasciato
fuori e, nel calcio, quelli del secondo tempo dopo un primo tagliato); una
prova che passa da «Save»; la finestra presa dal file finisce adesso, non
all'ultimo punto (un giro di golf iniziato dopo l'ultimo punto si ritrova
all'app riaperta).

«Record» sopra una registrazione finita e non salvata apre prima quella:
la si salva o la si scarta, poi ne comincia una nuova
(`navigation/recordNew.ts`). Scelta di Luca del 2026-12-25 («si va bene»).
«Keep running», lo «Start» di un'uscita di gruppo e l'orologio non ci passano
due volte; la riapertura dopo che il telefono ha chiuso l'app resta com'è.
Dopo la rilettura di #2574 (`out/coordinatore/review-2574.md`): passano di
lì tutti gli avvii senza percorso (Draw, «+» del Feed, sci, uscite e acqua,
volo, «registra liberamente») e i tre con percorso (Explore, disegno,
RouteOutcome), prima che il percorso cambi. La fine riporta in
«Impostazioni» lo sport con cui era stata registrata (`stoppedWith`): una
corsa non diventa una partita 0–0. Lo «Start» dell'uscita riparte dopo
«Save», «Discard» o «Done»; un'altra pagina o «Keep running» lo lasciano
andare. «Keep running» su un percorso segue il percorso della corsa, e
riscrive nel file la corsa della scheda se non c'è più. «Save» e «Discard»
valgono per la fine a schermo. Una corsa del telefono nascosta da un
allenamento dell'orologio si legge dal file. Prova sull'app intera:
`__tests__/AppRecordAfterEnd.test.tsx`.

Caso noto, lasciato com'è: dopo una sosta di ore il tabellone della partita
conta anche il tempo fermo (175').

Nella PR 3 anche: «senza GPS» si decide sui punti presi dopo l'inizio della
partita, non su `endFreeRun()` nullo; una scheda di fine che non trova la sua
partita la comincia al primo punto; «Discard» e «Done» lasciano andare la
partita della registrazione; **una partita mai toccata non si salva** (mai
chiuso il foglio con «Done», nessun tempo, nessun tocco, 0–0; nel golf
nessuna buca): la registrazione sì, come sempre. Uno 0–0 vero (orologio o
tocchi usati, o foglio chiuso con «Done») si salva. Scelta di Luca del
2026-12-25 («no no» al salvare lo 0–0 mai toccato). Confermata il 2026-12-26: «Sì, la partita mai toccata non va
salvata».

Dopo la rilettura della PR 3 (`out/coordinatore/review-700-3.md`): con la
posizione negata dopo che la partita aveva già una traccia («Keep running»,
app riaperta) i punti si contano dal file della registrazione, sempre da
`startedMs`; la partita spostata al chiuso perde campo, mappa del calore e
campo da gioco, che l'API rifiuta al chiuso.

Restano aperti:
- **app chiusa prima del primo punto** e «Start» di nuovo dopo più di 5
  minuti: la partita è ancora scritta sopra a 0–0. Non si allarga la regola
  prima della PR 3;
- **prima della build 20 dell'iPhone**, una PR piccola: la partita preparata
  dall'orologio con il suo `firstFixMs` (il primo punto che il telefono
  tiene) e lo stesso confronto in `keeps()` (`watch/watchMatchSeed.ts`).

## Caso noto (PR 3)

Un solo posto per la partita al chiuso di ogni tipo (calcio e calcetto; basket,
tennis e padel). Se è già occupato, «Stop» su una partita senza GPS non fa
niente: la registrazione va avanti, niente si sposta né si cancella. Quella al
chiuso è già sopra l'app; salvata o scartata, il «Stop» dopo porta questa alla
sua fine, una volta sola. Succede solo mentre quella al chiuso è nascosta da
«Sign up or log in». Deciso dal Coordinatore il 2026-12-25; prova in
`match/endWithoutGps.test.ts`.

## Golf

Il golf è nella PR 1 ma non nella PR 3: non ha una fine al chiuso. **Va
chiuso prima di accendere il golf per tutti (#2510)**: oggi «Stop» senza GPS
lascia il giro nel file, senza salvarlo né dirlo.

## Scelte tecniche (decise dall'agente su delega dell'utente)

- La partita si lega alla registrazione con le ore dei punti, come prima;
  con la traccia ancora vuota si leggono dalla traccia che il registratore
  riprenderà. Un solo campo nuovo, facoltativo: `firstFixMs`.
- I lettori dei file (`matchStore`, `courtStore`, `tennisStore`,
  `golfStore`) non cambiano: guardano solo i campi che conoscono, e un
  valore strano di `firstFixMs` non fa che non riconoscere la partita.

## Esito

—

## Testi di «corsa» nelle fini degli sport senza percorso (da scegliere con Luca)

Visti nella prova al simulatore (2026-12-26), non cambiati qui: sono testi
di oggi, il testo nuovo lo sceglie Luca.

- Chiave `"Keep running"` («Continua a correre»), tasto della fine: le
  partite `match/MatchEnd.tsx`, `match/BasketEnd.tsx`, `match/TennisEnd.tsx`,
  `golf/GolfEnd.tsx`; al chiuso `match/IndoorMatchEnd.tsx`,
  `match/CourtIndoorEnd.tsx`; l'acqua `water/WaterEnd.tsx`; il volo
  `air/FlightFinishCard.tsx`; la neve `screens/SnowFinishCard.tsx`, lo
  scialpinismo `screens/SkiTourFinishCard.tsx`; la corsa
  `screens/FreeRunScreen.tsx` e `screens/FinishScreen.tsx` (qui è giusto).
- Chiave `"Sign up or log in to keep your runs and share them as drawings."`
  (`SIGN_IN_TO_KEEP_RUNS`, `activities/activitiesDoor.ts`), la riga sotto la
  fine senza account: `activities/RunEnd.tsx` (sotto tutte le fini senza
  percorso qui sopra, partite comprese), `match/IndoorMatchEnd.tsx`,
  `match/CourtIndoorEnd.tsx`, `gym/GymEnd.tsx`, `pool/PoolSwimEnd.tsx`.

## Partita col telefono fermo (punto 17 della revisione del codice)

Il registratore tiene un punto solo dopo 5 m di movimento: col telefono
fermo in borsa la registrazione finiva quando era stato posato, e al «Save»
i tempi venivano tagliati lì (il secondo perso, i gol senza minuto); l'API
non prende tempi dopo l'ultimo punto (`HALVES_AFTER`, 120 s di margine).
A «Stop» la registrazione si chiude con un punto in più, 2,2 m verso
l'equatore dall'ultimo (il server scarta un passo sotto 1 m, `clean_track`: sullo stesso
punto la partita veniva rifiutata con 422), alla fine vera della partita: la
fine dell'ultimo tempo o l'ultimo tocco, il più tardi dei due, mai oltre
«Stop» (`match/closeAtStop.ts`). È un salto: niente metri, niente peso nella
mappa dei passaggi, niente velocità.
- Un tempo ancora aperto (il secondo tempo non ha fischio sullo schermo)
  conta al massimo quanto l'API ne prende (60' calcio e basket, 3 h tennis e
  padel); un set di tennis o padel aperto senza nemmeno un game non conta. Una
  registrazione lasciata accesa per ore non fa una partita di ore.
- Una pausa del giocatore aperta a «Stop» ferma il punto lì; una pausa
  «away» (telefono bloccato in borsa) no: il punto la supera e la pausa se ne va.
- Prova lato server: `services/api/tests/test_match_closing_fix.py`.

Resta com'è: l'app chiusa dal telefono durante la partita e riaperta sulla
fine (senza «Stop») non chiude la registrazione: i tempi dopo l'ultimo punto
si perdono ancora.

Da sapere (rilettura di #2598): un 422 su una partita fa sì che il telefono
la cancelli senza dire niente (`matchOut.ts` sendWaitingMatches,
`courtOut.ts` settled): punteggio compreso. Proposta al Coordinatore:
rimandarla una volta senza tempi né minuti invece di cancellarla.

## Esito

Tutto in `main`, nell'aggiornamento pubblico che viene:
- #2563 (PR 1): la partita riprende con «Keep running» dopo «Stop» e anche col GPS arrivato dopo 5 minuti;
- #2574 (PR 2): «Keep running» oltre 30 minuti non butta la registrazione, e «Record» riapre prima la corsa non salvata;
- #2589 (PR 3): «Stop» senza GPS non perde la partita, e la partita mai toccata non va salvata;
- #2595: la partita dell'orologio col primo GPS tardivo, e i tocchi al polso prima di «Fatto»;
- #2598 (punto 17): telefono fermo in borsa, la registrazione si chiude alla fine vera della partita;
- #2601: una partita rifiutata per i tempi viene rimandata una volta senza tempi né minuti.

Restano fuori: l'app chiusa dal telefono senza «Stop» (vedi sopra); una
partita rifiutata per altri motivi si perde ancora senza avviso (manca un
testo); le partite al chiuso non hanno la rete di sicurezza di #2601.
