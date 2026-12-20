# TASK-626 — I passaggi in auto per l'uscita di gruppo

**Stato**: In corso · parte 0 (solo documenti): le scelte di prodotto, i
testi e la frase della privacy da approvare con l'utente; nessun codice
prima. Il codice (A server, B app) parte solo dopo TASK-610 B2, TASK-612 B e
TASK-616 B in `main` e col via del Coordinatore sulla lista dei file.
**Fase**: 5 · **Branch**: `docs/TASK-626-part-0` (spinto senza PR, nel lotto
del Coordinatore)
**ADR**: ADR-0478 (riservata dal Coordinatore, fork 7, 2026-12-19) ·
**Migrazione**: `0129_group_run_rides.sql` per la parte A, solo additiva
(riservata dal Coordinatore, 2026-12-19; si libera se non serve)
**Rimanda a**: TASK-495 / ADR-0402 (gruppi e uscite di gruppo, `GRUPPI.md`),
TASK-309 (le corse di gruppo, `EVENTI.md`), TASK-610 / ADR-0473 (le uscite
che si ripetono), TASK-612 / ADR-0476 («Who was there»), TASK-616 / ADR-0477
(il meteo dell'uscita): stessi file dell'uscita, vengono prima.

## Obiettivo

Sulla pagina di un'uscita di gruppo chi va può dire **«I can drive · 3
seats»** o **«I need a ride»**; chi va vede chi guida, quanti posti ha e chi
cerca un passaggio, e con un tocco apre la chat del gruppo per accordarsi.
Niente indirizzi, niente soldi, niente prenotazioni gestite dall'app: MuW
mette in vista la domanda «chi ha posto in macchina?», l'accordo si fa in
chat.

## Da dove viene

Lo studio del 2026-12-18 sui tre filoni (item 5, «Gruppi — i passaggi in
auto per l'uscita»); l'utente il 2026-12-18: «Sì, tutte e 5». Sessione
avviata da Pompo (local_bc1a9101).

**Doppioni** (ricontrollati il 2026-12-19 su `origin/main` 201ecfbb): nessun
«carpool», «ride», «seats», «passaggio» in `groupRuns/`, `groups/`,
`group_runs.py`, nei task file, in `GRUPPI.md` ed `EVENTI.md`; nessuna PR né
branch. `GRUPPI.md` §13 non lo nomina.

## Cosa vede l'utente (proposta, da confermare con le domande)

- Sulla pagina dell'uscita, **sotto «I'm going»**, per chi va (organizzatore
  compreso) e prima dell'inizio, una sezione **«Rides»**:
  - due bottoni **«I can drive»** e **«I need a ride»**; «I can drive»
    chiede i posti liberi con −/+ (1–8, partenza 3);
  - l'elenco: chi guida con «{n} seats» (o «Full» a 0), poi chi cerca un
    passaggio; volto e nome come l'elenco di chi va;
  - in cima una riga riassunto: «2 drivers · 5 seats · 3 need a ride»;
  - **«Open group chat»** apre la chat del gruppo (`groups/GroupChat.tsx`);
  - sulla propria riga «Change seats» e «Remove».
- Chi non va non vede la sezione.

## Come funziona oggi (da riusare)

- **Le uscite**: `group_runs` (0032, 0090, 0126), `group_id`, `starts_at`,
  `cancelled_at`, `hidden_at`; `status_of` → upcoming/started/over/cancelled.
- **Chi va**: `group_run_going` (0032), PK `(group_run_id, user_id)`;
  l'organizzatore va sempre, senza riga. `go` / `not_go` in `group_runs.py`
  (`_open_to_answer`: 422 se annullata o finita).
- **Chi vede chi**: `seen_sql` (vede l'uscita), `counted_sql` (la risposta
  conta per chi guarda: blocchi e allontanamenti), `people_sql` (volti).
- **Chi lascia il gruppo o è rimosso**: `cancel_outings_of` annulla le sue
  uscite e (612) cancella i suoi «Who was there» nel gruppo.
- **La chat del gruppo**: `groups/GroupChat.tsx` (TASK-495 E), solo membri.
- **Copia dei dati**: `data_copy.py`; **account cancellato**: `ON DELETE
  CASCADE`.

## Il piano tecnico (scelte dell'agente su delega, da ADR)

### 1. Modello dati: una riga per persona e uscita

```
group_run_rides                                   (migrazione 0129)
  group_run_id  → group_runs ON DELETE CASCADE
  user_id       → users      ON DELETE CASCADE
  kind          'drive' | 'need'
  seats         smallint 0–8, solo per 'drive' (CHECK: need → NULL)
  created_at, updated_at
  PRIMARY KEY (group_run_id, user_id)              o guida o chiede, non tutte e due
```

- Solo additiva: una tabella nuova, nessuna riga riscritta.
- Una riga vale **solo se chi l'ha scritta va** (riga in `group_run_going`
  o è l'organizzatore): «Not going» la cancella nella stessa transazione.

### 2. Rotte

- `PUT /group-runs/{id}/ride` `{ kind, seats? }`: crea o cambia la propria;
  422 se non va, se annullata, cominciata o finita; 403 se non membro (D1).
- `DELETE /group-runs/{id}/ride`: due volte è una.
- Il corpo dell'uscita (`GET /group-runs/{id}`) porta `rides` solo a chi va:
  `{ drivers: [{person, seats}], need: [person], my_ride }`; a chi non va
  niente (il campo manca, non un elenco vuoto: l'app di prima lo ignora).

### 3. Chi vede che cosa (D1, risposta dell'utente del 2026-12-19)

| | Chi va (membro) | Membro che non va | Fuori dal gruppo |
|---|---|---|---|
| la sezione «Rides» | sì | no | no |
| chi guida, posti, chi cerca | sì, con i blocchi di `counted_sql` | no | no |

### 4. Quando sparisce (D4, risposta dell'utente del 2026-12-21)

- Uscita annullata: le righe restano nel DB (finché l'uscita c'è), non si
  mostrano; nessuna push in più oltre a `group_run_cancelled`.
- «Not going»: la propria riga si cancella.
- Lascia il gruppo / è rimosso: le sue righe nelle uscite del gruppo si
  cancellano in `cancel_outings_of` (come 612).
- Cominciata o finita: la sezione sparisce dall'inizio dell'uscita.
- Uscita spostata (`change`): le righe restano; la push di cambio basta.

### 5. Interruttore

`GROUP_RIDES_ON` nell'app, **spento**: senza, la sezione non c'è e l'app è
identica a oggi. Le rotte del server sono nuove e innocue per l'app di prima.

### 6. Le PR piccole

- **A — server**: migrazione, `group_run_rides.py` (nuovo: rotte, lettura),
  ganci piccoli in `group_runs.py` (`not_go`, `cancel_outings_of`, `rides`
  nel corpo), `data_copy.py` (una riga), `app.py` (una riga), test
  deterministici. Poi un passo del server (sì di Luca al Coordinatore).
- **B — app** (spenta): tipi in `shared-types`, `groupRuns/RidesSection.tsx`
  (nuovo), un gancio in `GroupRunPage.tsx`, `groupRunsApi.ts`, traduzioni.
- **C — accensione**: `GROUP_RIDES_ON = true` dopo la prova sul telefono;
  la frase della privacy online **prima** dell'OTA che accende.

## Domande di prodotto per Luca (una per volta)

- **D1 — Chi vede e chi può offrire.** Proposta: solo **chi va all'uscita
  ed è membro del gruppo** (organizzatore compreso); in un'uscita
  «Everyone» chi è fuori dal gruppo non vede la sezione (non ha la chat per
  accordarsi).
- **D2 — I posti.** Proposta: chi guida dice i posti liberi (1–8) e li
  cambia a mano man mano che si riempie; a 0 la riga dice «Full». Nessuna
  prenotazione dentro l'app: ci si accorda in chat.
- **D3 — Il ritrovo della macchina.** Proposta: nessun punto né indirizzo
  di partenza nell'app; si decide in chat.
- **D4 — Annullata, «Not going», uscita dal gruppo.** Proposta: §4 qui
  sopra; nessuna push propria.
- **D5 — Notifiche.** Proposta: nessuna push nuova; la chat del gruppo ha
  già la sua (`group_message`).

## Testi da approvare (en / it / de / fr / es)

(dopo le risposte)

## Privacy (frase da approvare, nel turno privacy del Coordinatore)

(dopo le risposte)

## Risposte dell'utente

(Una per volta; qui la risposta con la data, poi l'ADR.)

- **D1 — Chi vede e chi può offrire** (2026-12-19, «Sì, solo loro»): la
  sezione «Rides» la vedono e la usano solo i **membri del gruppo che vanno
  all'uscita**, organizzatore compreso. Chi è fuori dal gruppo, anche se va
  a un'uscita «Everyone», non la vede e non può offrire né chiedere: il
  server non manda `rides` e risponde 403 a `PUT`/`DELETE`
  (`group_member_sql` nel `WHERE`); un membro che non va riceve 422.
- **D2 — I posti** (2026-12-19, «Sì, così»): chi guida sceglie i posti
  liberi con −/+ da **1 a 8** (partenza 3) e li cambia a mano man mano che
  la macchina si riempie («Change seats»); a **0** la sua riga dice «Full»
  e resta in elenco. **Nessuna prenotazione** dentro l'app: niente «Ride
  with …», niente posti presi da altri; ci si accorda nella chat del
  gruppo. `seats` 0–8 solo per `drive` (il primo `PUT` vuole 1–8; 0 solo
  cambiando).
- **D3 — Da dove parte la macchina** (2026-12-19, «Sì, solo chat»):
  nell'app **nessun punto, indirizzo o nota di partenza**; ci si accorda
  nella chat del gruppo. La tabella non ha colonne di luogo né di testo
  libero.
- **D4 — Quando un passaggio sparisce** (2026-12-21, «Sì, così»):
  uscita annullata → la sezione sparisce (le righe restano finché c'è
  l'uscita), basta `group_run_cancelled`; «Not going» → la propria riga si
  cancella nella stessa transazione; uscita dal gruppo o rimosso → le sue
  righe nelle uscite del gruppo si cancellano in `cancel_outings_of`;
  uscita cominciata → la sezione sparisce; uscita spostata → le righe
  restano, basta `group_run_changed`. **Nessuna push nuova** in nessuno di
  questi casi (nemmeno a chi cercava quando un autista se ne va).
- **D5 — Notifiche** (2026-12-21, «Sì, nessuna»): **nessun tipo di push
  nuovo**; ci si accorda nella chat del gruppo, che ha già `group_message`
  (al più una ogni 5 minuti, zittita da «Mute»). `push.py` non si tocca.

## Fuori da questa versione

- Rimborsi, quote della benzina, pagamenti tra utenti (niente soldi prima
  della società).
- Prenotare un posto con un tocco, abbinare in automatico passeggeri e
  autisti.
- Punti di partenza, indirizzi, mappe dei passaggi.
- Passaggi per le corse di gruppo senza gruppo (TASK-309): non hanno chat.
