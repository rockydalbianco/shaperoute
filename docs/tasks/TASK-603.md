# TASK-603 — «Pronto oggi?»: allenati, vai piano o riposa, e la seduta del giorno

**Stato**: In corso — in main A (#2242), B1 (#2250), B2 (#2253),
privacy (#2263), B1b (#2286, 01a5a489), B3 (#2289, b70a3451), tutto dietro
`READINESS_ON` spento; restano le condizioni d'accensione (sotto), poi C e D
**Fase**: 5 · **Branch**: un branch di documenti alla volta, senza PR
(entra col lotto del Coordinatore; l'ultimo `docs/TASK-603-b3`) · **ADR**:
ADR-0470 · numeri dal Coordinatore (fork 6, 2026-12-09)
**Usa**: TASK-467 (punteggio del sonno, ADR-0379), TASK-489
(alimentazione, ADR-0397), TASK-452 (andature di corsa, ADR-0369),
TASK-491 (il Coach, ADR-0399), TASK-490 (modalità Allenamento, ADR-0398),
TASK-531 / TASK-584 (yoga), TASK-466 (stretching, ADR-0378)
**Si incrocia con**: TASK-600 (piani a forme 5K/10K, ADR-0466, sessione
`local_0fbd7308`)

## Obiettivo

L'utente il 2026-12-09: una sezione che dica all'utente se può allenarsi o
se può o deve riposare, analizzando tutti i suoi allenamenti, quanto dorme
e cosa mangia; che suggerisca gli allenamenti in base a come ha dormito e a
quando si è allenato, coi watt in bici e le andature di corsa, e che
integri yoga e stretching.

Proposta con la schermata d'esempio (tre stati), le regole coi loro studi
e le domande: https://claude.ai/artifact/MsxqCFgUjUoJzoU2FuReHg (sorgente
`out/prontezza/prontezza-proposta.html` nel checkout principale).

Alla fine deve essere vero che:

1. Ogni mattina l'utente vede **una parola** (Train / Go easy / Rest), un
   **numero 0–100** e **i due motivi** che pesano di più.
2. Sotto, **la seduta del giorno** per i suoi sport: bici in watt sulla
   FTP, corsa nelle sue andature, palestra dalla scheda e dal Coach, yoga
   o stretching nei giorni «Go easy» e «Rest».
3. Gli stessi dati danno sempre lo stesso giudizio: regole fisse sul
   telefono, un test per regola, **niente AI**, niente rete.
4. È un **consiglio, non un parere medico**: una frase fissa approvata
   dall'utente, nessuna parola medica, il numero mai nel Feed.

## Contesto da leggere

- `docs/tasks/TASK-491.md` (le regole del Coach e i loro studi:
  `apps/mobile/src/coach/rules.ts`); questa sezione **usa** il Coach per
  la palestra, non lo sostituisce.
- `docs/tasks/TASK-467.md` (il punteggio del sonno sul telefono:
  `src/health/sleepNight.ts`, `sleepScore.ts`).
- `docs/tasks/TASK-489.md` (il diario delle calorie, sul telefono).
- `docs/tasks/TASK-452.md` (l'andatura sui 10 km e i passi delle sedute).
- `docs/tasks/TASK-490.md` (la pagina «Today» della modalità Allenamento).

## Come funziona (proposta, da confermare con le domande)

**Il numero.** Si parte da 100 e ogni segnale toglie punti; 70–100 =
Train, 45–69 = Go easy, sotto 45 = Rest. Con meno di 7 giorni di dati la
scheda dice che sta imparando e propone solo sedute facili.

| Segnale | Quando toglie punti | Quanto | Da dove viene |
|---|---|---|---|
| Sonno della notte | punteggio sotto 60 o meno di 6 ore | fino a −25 | Fullagar et al., Sports Med 2015; Milewski et al., J Pediatr Orthop 2014 |
| Sonno della settimana | media dei 7 giorni sotto 65 | fino a −10 | Mah et al., Sleep 2011 |
| Carico acuto contro cronico | 7 giorni oltre 1,5 volte la media delle 4 settimane | fino a −20 | Gabbett, BJSM 2016 (criticato da Impellizzeri 2020: pesa poco da solo) |
| Giorni duri di fila | due o più consecutivi | −10 per giorno | Foster, MSSE 1998; ACSM 2009 (48–72 h) |
| Intensità della settimana | meno del 75% del tempo a ritmo facile | non toglie: la seduta diventa facile | Seiler, IJSPP 2010 (80/20) |
| Energia | calorie mangiate molto sotto quelle spese per 3 giorni (solo chi usa il diario) | fino a −15 | Mountjoy et al., BJSM 2018 (consenso IOC) |
| Battito a riposo | oltre 5 bpm sopra la media dei 14 giorni | fino a −15 | Buchheit, Front Physiol 2014 |
| HRV | sotto la media dei 7 giorni di oltre una deviazione | fino a −20 | Kiviniemi et al., EJAP 2007; Plews et al., Sports Med 2013 |
| Come ti senti | faccia triste o molto stanca | fino a −15 | Saw et al., BJSM 2016 |
| Pausa lunga | oltre 14 giorni senza allenamenti | nessuna: Go easy alla prima seduta | Mujika & Padilla, Sports Med 2000 |

Le soglie e i punti esatti li fissa la parte A, scritti nell'ADR; i
segnali che mancano (niente orologio, niente diario) non tolgono punti.

**La seduta del giorno.**

- **Bici in watt**: zone di Coggan sulla FTP (Z1 sotto 55%, Z2 56–75%, Z3
  76–90%, sweet spot 88–94%, Z4 95–105%, Z5 106–120%). Train: sweet spot o
  soglia; Go easy: Z2; Rest: niente, o Z1. Senza misuratore di potenza la
  stessa seduta in battito o in sensazione.
- **Corsa in andature**: dai passi di TASK-452 (facile +1:05/km, lungo
  +1:15/km, 400 m −0:25/km). Train: ripetute o tempo run; Go easy: corsa
  facile; l'80/20 può rendere facile anche un giorno «Train».
- **Palestra**: la scheda e il consiglio del Coach; Go easy = una serie in
  meno per esercizio e il peso dell'ultima volta; salta i muscoli lavorati
  duro nelle ultime 48 ore.
- **Yoga e stretching**: nei giorni Go easy e Rest, un corso o una routine
  già in MuW, scelti sui muscoli più usati negli ultimi 3 giorni.

## Le domande per l'utente (una alla volta, con la proposta)

| # | Domanda | Proposta | Risposta |
|---|---|---|---|
| 1 | Dove sta? | Scheda in cima a «Today» nella modalità Allenamento + una pagina sua | **Sì, così** (2026-12-09: «Today + pagina sua») |
| 2 | Cosa vede? | Parola + numero 0–100 + 2 motivi | **Sì, così** (2026-12-09: «Parola+numero+2 motivi») |
| 3 | Battito a riposo e HRV da Apple Salute? | Sì, se c'è un orologio; senza, il resto | **Sì, se c'è l'orologio** (2026-12-09); serve la frase della privacy approvata, parte D probabilmente nativa |
| 4 | «How do you feel?» la mattina? | Sì, un tocco, facoltativa | **Sì, facoltativa** (2026-12-09); senza risposta non toglie punti |
| 5 | La FTP per i watt? | La scrive l'utente o test dei 20 minuti guidato; senza misuratore, battito o sensazione | **Sì, così** (2026-12-09: «La scrivo o test 20 min»); FTP = 95% della media dei 20 minuti |
| 6 | Serve un account? | No: calcoli e dati solo sul telefono | **Sì, senza account** (2026-12-09); il server non vede niente; la palestra dal Coach solo con l'account |
| 7 | Notifica la mattina? | Non adesso | **Sì, subito** (2026-12-09: l'utente sceglie di averla già nella prima versione); ora e testo nella domanda 9 |
| 8 | La frase fissa sotto il numero | «A suggestion from your data. Listen to your body.» | **Approvo** (2026-12-09); le altre tre lingue le traduce l'agente |
| 9 | Ora e testo della notifica | Notifica locale del telefono (niente server), alle 7:30 cambiabili, spegnibile; testo senza numero: «Good morning. See if you're ready to train today.» — il numero ha bisogno della notte appena finita, che il telefono legge solo quando l'app si apre | **Approvo** (2026-12-09) |

## Paletti (dal Coordinatore, 2026-12-09)

- **Consiglio, non parere medico**: la frase della domanda 8 la approva
  l'utente (come per TASK-600); mai «diagnosi», «malattia»,
  «sovrallenamento».
- **Battito a riposo e HRV sono dati di salute**: frase della privacy
  approvata dall'utente; se cambia l'elenco dei tipi letti da HealthKit è
  una parte **nativa** (bozza fino al taglio nativo).
- **Regole deterministiche sul telefono**, niente AI.
- File di `src/gym` o del Coach: solo dopo averlo chiesto al Coordinatore.

## Scelte dell'utente dopo la parte 0

- **Colori** (2026-12-10, «più colori stile Apple e più premium», poi
  «ottimo» sulle schermate): anello del punteggio verde «Allenati»,
  arancio «Vai piano», viola «Riposo»; un colore per segnale (indaco
  sonno, rosa cuore, azzurro carico, menta cibo, magenta sensazione). Gruppo
  `readiness` in `tokens.ts`, nella PR B2 (#2253). Schermate:
  `out/TASK-603/shots/b2-colours-*.png`.
- **Frase della privacy** (2026-12-10, «Approvo»):
  «"Pronto oggi?" legge sul tuo telefono i tuoi allenamenti, il tuo sonno,
  quello che scrivi nel diario del cibo e come ti senti la mattina, per
  darti un suggerimento ogni giorno. Tutto resta sul telefono: MuW non lo
  manda al suo server.» In inglese per la pagina della privacy: «"Ready
  today?" reads your workouts, your sleep, what you log in the food diary
  and how you feel in the morning on your phone, to give you a suggestion
  each day. It all stays on your phone: MuW does not send it to its
  server.» Il file della privacy si tocca solo col turno del Coordinatore;
  battito a riposo e HRV (parte D) allungheranno la frase, con un nuovo sì.
  Traduzioni en/de/es/fr della frase approvate (2026-12-10, «Approvo»):
  PR #2263, entra dopo quella di 602.
- **Testi di B2** (2026-12-10): i 24 testi italiani «Approvo» (il maschile
  «stanco» resta), de/es/fr «Approvo». #2253 «pronta» a c5d21cb6.
- **Notifica delle 7:30** (2026-12-10, «No, accesa»): parte **accesa**, si
  spegne o si sposta dalla pagina «Pronto oggi?». Deciso dall'agente su
  delega: il permesso di iOS si chiede una volta sola, la prima volta che
  la scheda «Pronto oggi?» compare su «Today» (mai all'apertura dell'app);
  se l'utente rifiuta non si programma niente e l'interruttore lo dice.
  Notifica sempre locale (`expo-notifications`, come `stretch/morning.ts`),
  mai push dal server.

## Condizioni prima di READINESS_ON (scansione del 12-10, gruppo G4)

Dalla scansione del codice nuovo (note: `scan-2026-12-10/lettura/598-603-copertura.md`),
smistata dal Coordinatore; si chiudono prima di accendere, non nella #2253.

1. **Corse dell'orologio MuW contate due volte** nel carico (ACWR, giorni
   duri): l'orologio salva in Salute senza `HKSyncIdentifier`, e
   `activitiesFromHealth` toglie solo per `syncId`. Correzione: un
   allenamento di Salute che si sovrappone nel tempo a un'attività MuW
   dell'account si toglie, con o senza `syncId`.
2. **Allenamenti importati con «From Apple Health» (598) contati due volte**:
   stessa correzione del punto 1 (l'attività salvata tiene gli orari
   dell'allenamento di Salute).
3. **Senza account e con `HEALTH_ENERGY_ON` spento** non arriva nessuna
   attività: il punteggio resta «learning» per sempre. Condizione
   d'accensione: `HEALTH_ENERGY_ON` acceso (build nativa di TASK-489),
   oppure la scheda non compare finché non c'è nessuna fonte di attività.
4. **`intensity.ts`: il tipo 45 è surf**, non uno sport calmo: esce dalla
   tabella (diventa «other»).
5. **`FEELING_FILE` non si cancellava con l'account**: chiuso dalla #2253
   (riga in `account/phoneOwners.ts`, col suo test).
6. **Solo la prima pagina delle attività MuW** può falsare l'ACWR: se le
   attività caricate non coprono i 35 giorni, il carico non conta (o si
   chiede la pagina che manca); da decidere nella parte di correzione.

Test mancanti: un allenamento dell'orologio MuW (`syncId` nullo, sovrapposto
a un'attività dell'account); casi NaN espliciti nel punteggio.

Parte **B1b** (correzioni 1, 2, 4, 6 e i test): **in main** con la #2286
(01a5a489, 2026-12-12). Deciso dall'agente su delega:
- un allenamento di Salute e un'attività dell'account sono la stessa seduta
  se sono iniziati a meno di 5 minuti, hanno in comune almeno metà della
  più corta e i loro sport non sono diversi («other» va con tutti);
  un'attività ne toglie al massimo uno, quindi una seconda seduta vera
  dello stesso giorno resta; il confronto è su istanti assoluti (fusi);
- il carico usa le attività dell'account solo se arrivano a 35 giorni fa
  (o sono tutte): prima aspetta e chiede la pagina dopo; se la pagina non
  arriva, conta solo Salute;
- il surf (45) diventa «other»; i casi NaN hanno i loro test.

Restano da questa scansione: il **punto 3** (condizione d'accensione).

## Notifica del mattino (parte B3, in main)

**In main** con la #2289 (b70a3451, 2026-12-12). Notifica locale ogni
giorno alle 7:30, accesa dall'inizio; interruttore e ora nella pagina
«Pronto oggi?»; il permesso di iOS si chiede una volta, alla prima
scheda; se rifiutato si spegne e la pagina dice perché. Testi approvati
dall'utente il 2026-12-12: le traduzioni it/de/es/fr della notifica e di
«Morning reminder» / «Reminder time» («Approvo»), poi l'inglese dei due
(«Approvo», 03:08Z). Il tocco sulla notifica apre l'app dov'era: niente
salto alla pagina.

## Prima di accendere READINESS_ON

1. ~~**Copia del sito sul server**~~ — **fatta** il 2026-12-12 (~04:05Z) dal
   Coordinatore, da main 67c3e8ca: l'informativa online ha «Pronto oggi?»,
   data 12 dicembre, nelle 5 lingue.
2. **Punto 3 della scansione**: scelta dell'utente del 2026-12-12 («Aspetta
   la build»): niente scheda nascosta; `READINESS_ON` si accende solo dopo
   che `HEALTH_ENERGY_ON` è acceso con la build nativa di TASK-489.
3. **Prova sul telefono**: scheda, pagina, facce, notifica delle 7:30
   (permesso alla prima scheda, rifiuto, cambio d'ora), con e senza
   account.
4. Accensione = sì dell'utente, poi OTA dal Coordinatore.

Dopo: **C** (la seduta del giorno); **D** (battito a riposo e HRV) al
prossimo taglio nativo, con la frase della privacy allungata e un nuovo sì.

## Parti (proposta)

- **A** — il numero: funzioni pure in file nuovi (`src/readiness/`), coi
  test, a partire da allenamenti, sonno e calorie già sul telefono.
- **B** — la scheda su «Today» e la pagina (dopo la risposta 1 e 2),
  testi in quattro lingue, schermate all'utente prima di «pronta».
- **C** — la seduta del giorno: bici (FTP, zone), corsa, palestra dal
  Coach, yoga e stretching.
- **D** — battito a riposo e HRV da Apple Salute (se sì alla 3): nativa se
  cambiano i tipi letti, con la frase della privacy.
- **E** — «How do you feel?» (sì alla 4).
- **F** — la notifica del mattino (sì alla 7): locale, ora e testo dalla domanda 9.

## File toccati

Parte 0: `docs/tasks/TASK-603.md` (nuovo), `docs/DECISIONS.md` (voce
ADR-0470 e la sua riga), `docs/INDEX.md` (una riga), `docs/AGENTI.md` (una
riga).

Parte A (proposta al Coordinatore, solo file nuovi, niente nativo, niente
testi visibili): `apps/mobile/src/readiness/readinessScore.ts` (la
funzione pura: segnali in, numero, parola e due motivi fuori; soglie con
il loro studio), `apps/mobile/src/readiness/readinessScore.test.ts` (un
test per regola, più i casi senza orologio, senza diario, meno di 7
giorni). Gli adattatori che leggono allenamenti, sonno e calorie dal
telefono vanno nella B, insieme alla scheda.

## Criteri di accettazione

- [x] Le 9 domande hanno una risposta dell'utente, scritta qui (2026-12-09).
- [x] ADR-0470 passa da «Proposta» ad «Accettata» con le scelte.
- [ ] Lista dei file di A al Coordinatore e suo via.
