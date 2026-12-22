# TASK-626 — I passaggi in auto per l'uscita di gruppo

**Stato**: In corso · parte 0 chiusa il 2026-12-21; parte A (server,
migrazione 0129) in `main` il 2026-12-22 (#2387 f2be9671, A2 #2408
88cb9fa3, ordine dei passaggi #2429 d2e5c549); parte B (app, **spenta**) in
`main` il 2026-12-23 (#2475, 949edcb6). Resta: il passo del server 54 (0129
e rotte) col sì dell'utente al Coordinatore; poi le foto dal simulatore, la
frase della privacy online e la parte C (accensione) col sì dell'utente.
**Fase**: 5 · **Branch**: `docs/TASK-626-part-0` (nel lotto del 2026-12-21),
poi `docs/TASK-626-a` (spinto senza PR, nel lotto del Coordinatore)
**ADR**: ADR-0478 (accettata il 2026-12-21; numero dal Coordinatore, fork 7, 2026-12-19) ·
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
  422 se non va, se cominciata o finita, e per `drive` con 0 posti alla
  prima offerta; **409** se annullata (come «I'm going»); 403 fuori dal
  gruppo (D1); 404 per un'uscita non vista, anche se sparisce fra il
  controllo e la scrittura.
- `DELETE /group-runs/{id}/ride`: la propria, sempre, anche dopo l'inizio;
  due volte è una; **404** fuori dal gruppo, come per un'uscita che non c'è
  (più prudente di un 403: non dice che l'uscita esiste).
- `GET /group-runs/{id}/rides`, una rotta a parte (precisazione del
  2026-12-21, parte A): `{ status, may_ride, drivers, looking, mine }`, ogni
  riga `{ person, kind, seats, mine }`; a un membro che non va elenchi vuoti
  e `may_ride: false`; fuori dal gruppo 403; un'uscita non vista 404. Come
  il meteo di TASK-616: `group_runs.py` cambia solo di due `DELETE`.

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
  Fatta il 2026-12-23 (#2475): vedi «Esito della parte B» qui sotto.
- **C — accensione**: `GROUP_RIDES_ON = true` dopo la prova sul telefono;
  la frase della privacy online **prima** dell'OTA che accende.

## File (da mandare al Coordinatore prima del codice)

A — server:
- nuovo `services/api/migrations/0129_group_run_rides.sql`
- nuovo `services/api/shaperoute_api/group_run_rides.py`
- nuovo `services/api/tests/test_group_run_rides.py`
- `services/api/shaperoute_api/group_runs.py` (ganci: `not_go`,
  `cancel_outings_of`, `rides` nel corpo; dopo 610 B2, 612 B, 616 B)
- `services/api/shaperoute_api/app.py` (una riga: installare le rotte)
- `services/api/shaperoute_api/data_copy.py` (una riga: `group_run_rides`
  dell'account)
- `docs/DATABASE.md`, `docs/GRUPPI.md` — solo nel lotto docs

B — app:
- `packages/shared-types/src/index.ts`, nuovo test in `packages/shared-types/test/`
- nuovo `apps/mobile/src/groupRuns/RidesSection.tsx` (+ test)
- `apps/mobile/src/groupRuns/GroupRunPage.tsx` (+ test, un gancio)
- `apps/mobile/src/groupRuns/groupRunsApi.ts` (+ test)
- l'interruttore `GROUP_RIDES_ON` (dove stanno gli altri dei gruppi)
- le traduzioni dell'app (file i18n delle cinque lingue)

Privacy — nel turno del Coordinatore: `apps/mobile/src/about/content/*.ts`
e `site/privacy/index.html`.

### Esito della parte B (2026-12-23, #2475 in `main` 949edcb6, spenta)

Lista approvata dal Coordinatore (fork 7) il 2026-12-23; la B è passata
davanti a 616 B, che unirà `main` dopo. Rispetto al piano, file nuovi in una
cartella propria come «Who was there» (`groupRuns/attended/`), invece di
toccare `groupRunsApi.ts`:

- `apps/mobile/src/groupRuns/rides/`: `ridesOn.ts` (`GROUP_RIDES_ON =
  false`), `ridesApi.ts` (GET `/rides`, PUT e DELETE `/ride`, letti senza
  fidarsi), `ridesText.ts` (posti, riga riassunto, testi del server),
  `SeatsStepper.tsx` (−/+ propri, 44 pt, un solo elemento «adjustable» per
  VoiceOver: lo `Stepper` di `GroupRunForm.tsx` è locale e il file è di
  TASK-675), `RidesSection.tsx`, ognuno col suo test;
- `GroupRunPage.tsx`: la sezione sotto «I'm going»; «Open group chat» apre
  la chat del gruppo al posto dell'uscita, come «Open group» apre il gruppo;
- `shared-types`: `groupRunRides.ts`, i fixture `group-run-rides.json`
  (uguale al corpo del server) e `group-run-ride-request.json`;
- i18n it/de/fr/es: 20 chiavi della tabella approvata («Remove», «Save» e
  «Cancel» c'erano già).

Le condizioni del Coordinatore, tutte con un test: spenta = pagina identica
e nessuna richiesta a `/rides`; 403/404 nascondono la sezione senza errore,
anche dopo una modifica; due tocchi = una richiesta; una modifica rifiutata
lascia lo stato di prima e dice il perché; mai un luogo, un indirizzo o un
numero.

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

Proposti il 2026-12-21, dopo D1–D5. «Ausflug», «uscita», «sortie»,
«salida» come le uscite di oggi; il francese col «tu» (TASK-590 B1).

| en | it | de | fr | es |
|---|---|---|---|---|
| Rides | Passaggi | Fahrgemeinschaft | Covoiturage | Compartir coche |
| I can drive | Posso guidare io | Ich kann fahren | Je peux conduire | Puedo llevar coche |
| I need a ride | Mi serve un passaggio | Ich brauche eine Mitfahrt | J'ai besoin d'une place | Necesito que me lleven |
| Drivers | Chi guida | Fahrer | Conducteurs | Conductores |
| Looking for a ride | Cercano un passaggio | Suchen eine Mitfahrt | Cherchent une place | Buscan plaza |
| 1 seat | 1 posto | 1 Platz | 1 place | 1 plaza |
| {count} seats | {count} posti | {count} Plätze | {count} places | {count} plazas |
| Full | Al completo | Voll | Complet | Completo |
| Free seats | Posti liberi | Freie Plätze | Places libres | Plazas libres |
| Change seats | Cambia i posti | Plätze ändern | Modifier les places | Cambiar plazas |
| Remove | Togli | Entfernen | Retirer | Quitar |
| 1 driver | 1 autista | 1 Fahrer | 1 conducteur | 1 conductor |
| {count} drivers | {count} autisti | {count} Fahrer | {count} conducteurs | {count} conductores |
| 1 looking for a ride | 1 cerca un passaggio | 1 sucht eine Mitfahrt | 1 cherche une place | 1 busca plaza |
| {count} looking for a ride | {count} cercano un passaggio | {count} suchen eine Mitfahrt | {count} cherchent une place | {count} buscan plaza |
| No rides yet. | Ancora nessun passaggio. | Noch keine Fahrgemeinschaft. | Pas encore de covoiturage. | Todavía nadie comparte coche. |
| Agree on times and where to meet in the group chat. | Orari e ritrovo si decidono nella chat del gruppo. | Uhrzeit und Treffpunkt macht ihr im Gruppenchat aus. | Horaires et lieu de rendez-vous : à voir dans le chat du groupe. | La hora y el punto de encuentro se acuerdan en el chat del grupo. |
| Open group chat | Apri la chat del gruppo | Gruppenchat öffnen | Ouvrir le chat du groupe | Abrir el chat del grupo |
| Say «I'm going» first. | Prima tocca «Ci vado». | Tippe zuerst auf «Ich bin dabei». | Touche d'abord « J'y vais ». | Primero toca «Voy». |
| Rides are only for the group's members. | I passaggi sono solo per i membri del gruppo. | Fahrgemeinschaften gibt es nur für Mitglieder der Gruppe. | Le covoiturage est réservé aux membres du groupe. | Compartir coche es solo para los miembros del grupo. |
| Rides close when the outing starts. | I passaggi si chiudono quando l'uscita comincia. | Fahrgemeinschaften schließen, wenn der Ausflug beginnt. | Le covoiturage se ferme quand la sortie commence. | Compartir coche se cierra cuando empieza la salida. |

La riga riassunto unisce i pezzi con « · »: «2 drivers · 5 seats · 3
looking for a ride».

## Privacy (frase da approvare, nel turno privacy del Coordinatore)

Un paragrafo nuovo della sezione dei gruppi dell'informativa (dopo «Who
was there»), nelle cinque lingue, online **prima** dell'OTA che accende
(parte C), in una PR a parte nel turno privacy del Coordinatore.

- **en**: If you offer or ask for a ride to a group outing you are going
  to, the members of that group who are going see your name, your photo
  and how many seats you offer; never where you leave from. You can remove
  it at any time. We remove it when you stop going, when you leave the
  group and when you delete your account.
- **it**: Se offri o chiedi un passaggio per un'uscita di gruppo a cui vai,
  i membri di quel gruppo che ci vanno vedono il tuo nome, la tua foto e
  quanti posti offri; mai da dove parti. Puoi toglierlo quando vuoi. Lo
  togliamo quando non ci vai più, quando esci dal gruppo e quando elimini
  l'account.
- **de**: Wenn du für einen Gruppenausflug, zu dem du gehst, eine Mitfahrt
  anbietest oder suchst, sehen die Mitglieder der Gruppe, die auch dabei
  sind, deinen Namen, dein Foto und wie viele Plätze du anbietest; nie, wo
  du losfährst. Du kannst das jederzeit entfernen. Wir entfernen es, wenn
  du nicht mehr dabei bist, wenn du die Gruppe verlässt und wenn du dein
  Konto löschst.
- **fr**: Si tu proposes ou demandes une place en voiture pour une sortie
  de groupe à laquelle tu vas, les membres de ce groupe qui y vont voient
  ton nom, ta photo et combien de places tu proposes ; jamais d'où tu pars.
  Tu peux la retirer à tout moment. Nous la retirons quand tu n'y vas plus,
  quand tu quittes le groupe et quand tu supprimes ton compte.
- **es**: Si ofreces o pides plaza en un coche para una salida de grupo a
  la que vas, los miembros de ese grupo que van ven tu nombre, tu foto y
  cuántas plazas ofreces; nunca desde dónde sales. Puedes quitarla cuando
  quieras. La quitamos cuando dejas de ir, cuando sales del grupo y cuando
  eliminas tu cuenta.

## Risposte dell'utente

(Una per volta; qui la risposta con la data, poi l'ADR.)

- **D1 — Chi vede e chi può offrire** (2026-12-19, «Sì, solo loro»): la
  sezione «Rides» la vedono e la usano solo i **membri del gruppo che vanno
  all'uscita**, organizzatore compreso. Chi è fuori dal gruppo, anche se va
  a un'uscita «Everyone», non la vede e non può offrire né chiedere: il
  server risponde 403 a `GET` e `PUT`, 404 a `DELETE`
  (`group_member_sql` nel `WHERE`); un membro che non va riceve elenchi
  vuoti da `GET` e 422 da `PUT`.
- **D2 — I posti** (2026-12-19, «Sì, così»): chi guida sceglie i posti
  liberi con −/+ da **1 a 8** (partenza 3) e li cambia a mano man mano che
  la macchina si riempie («Change seats»); a **0** la sua riga dice «Full»
  e resta in elenco. **Nessuna prenotazione** dentro l'app: niente «Ride
  with …», niente posti presi da altri; ci si accorda nella chat del
  gruppo. `seats` 0–8 solo per `drive`: il primo «I can drive» (anche da
  «I need a ride») vuole 1–8, altrimenti 422; 0 solo cambiando i posti di
  chi guida già (A2, #2408).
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
- **Testi e privacy** (2026-12-21, «Sì, approvo»): la tabella «Testi da
  approvare» e il paragrafo della privacy nelle cinque lingue, così come
  sono qui sotto. La privacy va nel turno privacy del Coordinatore, online
  prima dell'OTA che accende (parte C).

## Fuori da questa versione

- Rimborsi, quote della benzina, pagamenti tra utenti (niente soldi prima
  della società).
- Prenotare un posto con un tocco, abbinare in automatico passeggeri e
  autisti.
- Punti di partenza, indirizzi, mappe dei passaggi.
- Passaggi per le corse di gruppo senza gruppo (TASK-309): non hanno chat.
