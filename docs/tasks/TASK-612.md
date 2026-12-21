# TASK-612 — «Chi c'era»: l'uscita di gruppo finita tiene le attività di chi è venuto

**Stato**: In corso · parte 0 chiusa il 2026-12-16; parte A = #2364 e
privacy = #2359, in `main`; parte B = #2376 nel main 907d7c02
(2026-12-21, spenta); poi OTA e la parte C (accensione)
**Fase**: 5 · **Branch**: `docs/TASK-612-part-0` (spinto senza PR, nel lotto
del Coordinatore)
**ADR**: ADR-0476 · **Migrazione**: `0127_group_run_attended.sql`, solo
additiva (numeri dal Coordinatore, fork 7, 2026-12-16)
**Rimanda a**: TASK-495 / ADR-0402 (gruppi e uscite di gruppo), TASK-309
(le corse di gruppo, `EVENTI.md`), TASK-610 / ADR-0473 (le uscite che si
ripetono: stessi file, viene prima), TASK-602 / ADR-0468 (la forma di
gruppo: il precedente di una corsa legata al gruppo da chi l'ha fatta).

## Obiettivo

Dopo un'uscita di un gruppo, l'uscita tiene le attività di chi è venuto:
«Chi c'era», con nomi, foto e le linee insieme sulla mappa. Un'attività si
lega **solo col «Yes» di chi l'ha fatta**, uscita per uscita, e si toglie
quando si vuole. Alla fine della parte 0: il modello del consenso, cosa
vedono gli altri, le attività private, l'uscita dal gruppo, le notifiche,
l'interruttore e le PR piccole sono scritti; le scelte di prodotto hanno
una risposta dell'utente; i testi e la frase della privacy in cinque lingue
sono approvati. Nessun codice prima di allora.

## Da dove viene

Lo studio del 2026-12-12 sui filoni (item 3, «Gruppi — Chi c'era»);
l'utente il 2026-12-12: «Sì, le 5 dei filoni»; il Coordinatore gli ha dato
il numero 612; l'utente il 2026-12-16: «Sì, avviala». `GRUPPI.md` e
TASK-309 lo lasciavano fuori («Legare le corse fatte alla corsa di
gruppo»).

**Doppioni** (ricontrollati il 2026-12-16 su `origin/main` 6312969d):
nessun legame fra attività e uscita (`group_run_id` assente in
`activities.py`, `drawings.py`, nelle migrazioni di `runs`); il video
«Together» di TASK-417 è un'altra cosa (persone in un post); la forma di
gruppo (602) lega una corsa a un **pezzo** di forma, non a un'uscita, e i
membri non vedono mai la traccia. Nessuna PR, branch o task file 612.

## Cosa vede l'utente

- **Sulla pagina dell'uscita**, da quando è cominciata, una sezione
  **«Who was there»**: i volti di chi ha aggiunto la sua attività, «5 were
  there», e le loro linee insieme sulla mappa dell'uscita, ognuna col suo
  colore, sopra il percorso pianificato (o il ritrovo, per un'uscita senza
  percorso). Toccando un volto si apre il profilo; il post dell'attività
  solo se chi guarda lo vede già nel Feed.
- **A chi ha un'attività che combacia** (registrata in quell'ora e in quel
  posto) e non l'ha ancora aggiunta, in cima alla pagina dell'uscita, una
  card **«Was this the outing?»** con l'attività (sport, distanza, ora di
  partenza: la vede solo lui), la riga su chi vedrà cosa e i bottoni
  **«Yes»** / **«No»**. «No» non la ripropone.
- **Chi non trova la card** (registrato con un altro telefono, importato da
  Apple Health…) tocca **«I was there»** e sceglie fra le sue attività che
  combaciano («Choose your activity»), come «Choose activity» della forma
  di gruppo.
- **Togliere**: «Remove my activity» sulla propria riga, sempre; l'admin e
  i co-admin del gruppo hanno «Remove from the outing» sulle righe degli
  altri (proposta D5).
- **In «Past outings»** del gruppo la scheda di un'uscita dice «5 were
  there».
- Una **push**, una volta per uscita, a chi aveva detto «I'm going» (e
  all'organizzatore) e ha un'attività che combacia non ancora aggiunta
  (proposta D4).

## Come funziona oggi (da riusare)

- **Le uscite**: righe di `group_runs` (0032, 0090), `starts_at`,
  `group_id`, `start` (il primo punto del percorso o il ritrovo),
  `activity`, `cancelled_at`, `hidden_at`; finita 3 ore dopo l'inizio
  (`OVER_AFTER`); `status_of` dà upcoming/started/over/cancelled. Chi va:
  `group_run_going` (l'organizzatore va sempre, senza riga). Chi la vede:
  `seen_sql`; i volti: `people_sql` con `counted_sql` (blocchi, nascosti).
- **Le attività**: righe di `runs` (0003): `user_id`, `key`, `track`
  (LineStringM), `started_at`, `distance_m`, `activity`, `source`
  (`muw`, import). Il **post** è la riga di `drawings` (0009, 0014) con
  `run_id` unico e `visibility` `everyone` / `followers` / `only_me`:
  «privata» = senza post pubblicato o `only_me`.
- **Il precedente** (TASK-602, `group_shapes.py` `drew`): l'app manda la
  `key` di una corsa propria, il server la legge con `user_id` nel `WHERE`,
  controlla sport e finestra di tempo, la lega per id (mai copiata); i
  membri non vedono la traccia. Nell'app: `groupShapes/ActivityChoice.tsx`
  sceglie fra le attività di `api/activities.fetchActivities`.
- **Chi lascia il gruppo o è rimosso**: `GroupRuns.cancel_outings_of`
  (chiamato da `groups.py`) annulla le sue uscite in arrivo.
- **Copia dei dati**: `data_copy.py` (`group_run_going`, `group_runs` come
  «own»). **Cancellazione dell'account**: `ON DELETE CASCADE`.

## Il piano tecnico (scelte dell'agente su delega, da ADR)

### 1. Modello dati: un legame, non una copia

```
group_run_attended                                (migrazione 0127)
  group_run_id  → group_runs ON DELETE CASCADE
  user_id       → users      ON DELETE CASCADE
  run_id        → runs       ON DELETE CASCADE    l'attività, mai copiata
  created_at
  PRIMARY KEY (group_run_id, user_id)              una attività per persona
  UNIQUE (run_id)                                  un'attività, una uscita
  indice (user_id)                                 copia dei dati, uscita dal gruppo

group_run_attended_no                             i «No» alla card
  group_run_id  → group_runs ON DELETE CASCADE
  user_id       → users      ON DELETE CASCADE
  run_id        → runs       ON DELETE CASCADE
  created_at
  PRIMARY KEY (group_run_id, user_id, run_id)

group_run_going, in più:
  attended_asked_at  timestamptz, facoltativo: la push di D4 è partita
```

- **Il legame è il consenso**: esiste solo dopo il «Yes» (o la scelta in
  «I was there») di chi ha fatto l'attività; nessuna riga nasce da sola,
  nemmeno dalla card. Toglierlo cancella la riga.
- **L'attività non cambia**: resta con la sua visibilità nel Feed; il
  legame non pubblica niente e non apre il post a nessuno.
- La migrazione è **solo additiva** (due tabelle nuove, una colonna
  facoltativa su `group_run_going`), nessuna riga riscritta.

### 2. Quando un'attività «combacia»

Il server lo controlla a ogni «Yes», l'app lo usa per proporre:

- l'attività è **di chi chiede** (`runs.user_id` nel `WHERE`, come 602);
- è partita **fra 1 ora prima e 3 ore dopo** `starts_at` (la finestra
  dell'uscita, `OVER_AFTER`);
- la sua traccia passa **a meno di 1 km dal ritrovo** (`ST_DWithin` fra
  `track::geography` e `start`);
- l'uscita è di **un gruppo**, non annullata, non nascosta, cominciata, e
  **al più 30 giorni** fa;
- chi chiede è **membro del gruppo** e vede l'uscita (`seen_sql`);
- **lo sport non si controlla**: chi va in bici a un'uscita a piedi c'era
  lo stesso; la linea dice lo sport.

Una che non combacia → 422 «This activity doesn't fit the outing's day and
place.»; già su un'altra uscita → 409.

### 3. Chi vede che cosa

| | Membro del gruppo | Chi è fuori (uscita «Everyone») |
|---|---|---|
| nome e foto di chi c'era | sì | no |
| «5 were there» | sì | sì, solo il numero (D3) |
| sport, distanza, la linea sulla mappa dell'uscita | sì | no |
| ora di partenza, tempi, passo, battito, foto dell'attività | **mai** | mai |
| il post dell'attività | solo se lo vede già nel Feed | idem |

- **Le attività private** (`only_me` o senza post): col «Yes» i membri
  vedono la linea e la distanza nell'uscita, non nel Feed, non sul profilo.
  La riga della card lo dice prima del «Yes».
- **Blocchi**: chi è bloccato o blocca (`apart_sql`) non si vede, come i
  volti di «I'm going». Un account nascosto da una segnalazione, un post
  nascosto (`drawings.hidden_at`): la sua riga non si mostra.
- **La linea è la traccia intera** dell'attività (l'utente ha scelto di
  non nascondere partenza e arrivo, ADR-0330); la riga della card dice
  «line». Se D2 cambia, si taglia qui.

### 4. Togliere

- **Chi l'ha aggiunta**: `DELETE /group-runs/{id}/attended` (la propria
  riga), sempre, anche dopo i 30 giorni.
- **L'admin e i co-admin** del gruppo (D5): `DELETE
  /group-runs/{id}/attended/{user_id}`, ruolo nel `WHERE`.
- **Chi lascia il gruppo o è rimosso**: le sue righe nelle uscite di quel
  gruppo si cancellano (gancio in `cancel_outings_of`); in più ogni
  lettura tiene solo chi è ancora membro, così un errore non le mostra.
- **Attività cancellata, account cancellato, gruppo cancellato, uscita
  cancellata**: `ON DELETE CASCADE`.
- Un'uscita **annullata** non ha «Who was there» (le righe restano finché
  l'uscita c'è, mai mostrate).

### 5. Notifiche (D4)

- **Un tipo nuovo**, `group_run_attended_ask`: l'orologio di
  `GroupRunClock` (ogni 5 minuti, già c'è) guarda le uscite **finite da
  poco** (fra 3 e 27 ore dopo l'inizio) e, a chi aveva detto «I'm going» o
  le ha organizzate, con un'attività che combacia, non aggiunta e senza
  «No», manda **una** push: «Were you at {title}? …». Una volta sola per
  persona e uscita (`attended_asked_at`, `UPDATE` condizionato come i
  promemoria). Apre la pagina dell'uscita.
- Valgono «Push notifications», i blocchi e **«Mute»** del gruppo (D4).
- Aggiungere un'attività **non manda push** a nessuno.
- Spenta sul server finché l'app non è accesa (§7).

### 6. Le rotte nuove

- `GET /group-runs/{id}/attended` — «Who was there» (righe come §3) più,
  per chi chiede, le sue attività che combaciano non aggiunte e non
  rifiutate (la card).
- `PUT /group-runs/{id}/attended` `{ key }` — «Yes» / «I was there»:
  lega l'attività (rimpiazza la propria, se ce n'era una).
- `POST /group-runs/{id}/attended/no` `{ key }` — «No».
- `DELETE /group-runs/{id}/attended` e `.../attended/{user_id}` — §4.
- Tutte: **401** senza sessione; **404** per chi non è membro del gruppo
  o non vede l'uscita (come un id che non c'è); il proprietario
  dell'attività e il ruolo dell'admin stanno **nel `WHERE`**, mai in un
  controllo dopo la lettura. Ogni regola ha il suo test.
- `GET /groups/{id}/outings` e le schede: `attended_count` in più, solo
  per le uscite cominciate, contato come §3.

### 7. Interruttori

- **App**: `WHO_WAS_THERE_ON` **spento**: senza, la pagina e le schede sono
  identiche a oggi.
- **Server**: la push di §5 solo con la variabile
  `WHO_WAS_THERE_ASK=1` (spenta di partenza, in `.env.example`); le rotte
  rispondono anche spente, ma nessuna app le chiama.
- Accensione = una PR piccola + il sì dell'utente, dopo la prova sul
  telefono con due account e la frase della privacy online.

### 8. Copia dei dati e privacy

- `data_copy.py`: `group_run_attended` e `group_run_attended_no` con
  `user_id` «own» (le proprie righe).
- La **frase della privacy** (sotto, cinque lingue) va online in
  `about/content/*` e `site/privacy/*` **prima dell'OTA che accende**, al
  turno del Coordinatore, in una PR a parte.

### 9. Le PR piccole

Dopo TASK-610 A (#2318) e B, che toccano gli stessi file delle uscite:

- **A — server**: migrazione, `group_run_attended.py` (nuovo: regole,
  rotte, la ricerca delle attività che combaciano, la push), ganci piccoli
  in `group_runs.py` (`attended_count`, il tick dell'orologio, le righe
  tolte in `cancel_outings_of`), il testo push in `push.py`, una riga in
  `app.py` e in `data_copy.py`, test deterministici (orologio finto,
  401/404, proprietario e ruolo nel `WHERE`, finestra e distanza, blocchi,
  uscita dal gruppo, CASCADE, una sola push). Poi un passo del server (sì
  di Luca al Coordinatore).
- **B — app** (spenta): tipi in `shared-types`, `attendedApi.ts`, la
  sezione «Who was there» con la mappa, la card «Was this the outing?»,
  «I was there» con la scelta dell'attività, togliere, il numero sulle
  schede passate, le traduzioni. Poi OTA (sì di Luca).
- **Privacy**: la frase nelle cinque lingue, al turno del Coordinatore.
- **C — accensione**: `WHO_WAS_THERE_ON = true` e `WHO_WAS_THERE_ASK=1`
  dopo la prova sul telefono con due account.

### 9b. Le condizioni del Coordinatore (fork 7, 2026-12-16)

- Ordine: **dopo 610 A** (#2318, che ora tiene `group_runs.py`, `push.py`,
  `app.py`, `data_copy.py`: chi unisce per secondo unisce `main`) **e dopo
  610 B** (`GroupRunPage.tsx`, `GroupOutings.tsx`).
- Lista A/B approvata in principio; codice **solo dopo il sì dell'utente
  alla frase della privacy e il via del Coordinatore**.
- Il legame è **opt-in per uscita e revocabile** (§1, §4).
- **Solo i membri del gruppo vedono chi c'era** (nomi, foto, linee; §3).
- **Chi lascia il gruppo**: i suoi legami spariscono (§4, cancellati, non
  solo nascosti).
- **Nessuna push di richiesta** a chi ha spento le push o ha messo «Mute»
  al gruppo (§5).
- **Un tetto alle richieste**: al più **una push per persona e uscita**
  (`attended_asked_at`, §5).

### 9c. Dove si riparte (Coordinatore, 2026-12-16)

- Parte 0 annotata dal Coordinatore (88822b71, nel lotto docs del
  2026-12-17).
- **A server**: aspetta #2318 (610 A) in `main`; poi la lista esatta dei
  file al Coordinatore e il suo via.
- **L'ordine sui gruppi** (Coordinatore, 2026-12-17): #2318 armata; 612 A
  parte da `main` dopo #2318, al via del Coordinatore; quando 610 B1
  (`group_runs.py`, `COLUMNS` con il `LEFT JOIN` su `group_run_series`)
  entra, 612 A unisce `main`. Lato app **612 B viene prima** di 610 B2
  (`GroupRunPage.tsx`, i18n).
- **PR della privacy**, al turno del Coordinatore: nella stessa PR anche la
  parola «water» / «acqua» nell'elenco dei dati che restano sul telefono
  (TASK-611, sì dell'utente «Sì, al prossimo giro»), nelle cinque lingue.

### 9d. Esito della parte A e della privacy (2026-12-18)

- **A server** = PR #2364, «pronta» 635987bc, con `main` unito dopo 610 B1
  (#2349). Lista più piccola approvata dal Coordinatore il 2026-12-17:
  migrazione 0127, `group_run_attended.py` + test, `group_runs.py` (solo il
  DELETE in `cancel_outings_of`), `push.py`, `app.py`, `data_copy.py`,
  `.env.example` (`SHAPEROUTE_WHO_WAS_THERE_ASK`, vuota = nessuna push).
  Va nel passo 53 del server, col sì dell'utente.
- **Scarti dal piano, su delega**: i numeri per le card arrivano da
  `GET /groups/{id}/outings/attended` invece che da un campo in
  `GET /groups/{id}/outings` (per non toccare `COLUMNS` di 610); la
  tabella `group_run_attended_asked` sostituisce la colonna
  `group_run_going.attended_asked_at`, perché l'organizzatore non ha una
  riga «going». La push nuova va anche nella campanella (come tutte).
- **Rilettura indipendente**: nessuna fuga di tempi, passo o battito;
  corretti (4c9a5ecc) la rimozione propria anche fuori vista, nessuna
  rimozione dell'admin oltre un blocco, la corsa aggiungi/lascia (gruppo
  FOR SHARE), niente proposta dopo aver aggiunto, `created_at` tenuto.
- **Domanda di prodotto aperta, per la parte B**: dopo «Remove from the
  outing» dell'admin, il proprietario può rimettere la stessa attività
  (il PUT cancella il «No»). Va bene così, o resta tolta?
- **Privacy** = PR #2359 «pronta» c0eba2bb: la frase «Chi c'era», «acqua»
  (611) e il battito della partita al chiuso (sì dell'utente del
  2026-12-18, «Sì, approvo»), data 18 dicembre.
- **Parte B** (app, dietro `WHO_WAS_THERE_ON`): prima di 610 B2, al via del
  Coordinatore; usa la route dei numeri qui sopra.

### 9e. La parte B (2026-12-21)

- **PR #2376**, bozza, branch `feat/TASK-612-b-who-was-there-app`, dietro
  `WHO_WAS_THERE_ON = false` (`groupRuns/attended/attendedOn.ts`). Lista
  approvata dal Coordinatore (fork 7, «VIA» del 2026-12-21).
- **Cosa c'è**: tipi `shared-types/src/groupRunAttended.ts` (+ 3 fixture);
  `attendedApi.ts`; `useWhoWasThere` con `AttendedCard` («Was this the
  outing?» in cima alla pagina, a chi andava o organizzava) e
  `WhoWasThere` (volti, «N were there», le linee colorate su una **mappa
  vera**, risposta B1, «I was there» con la scelta fra le attività che
  combaciano, «Remove my activity» / «Remove from the outing» con
  conferma); `useAttendedCounts` per «N were there» sotto le carte di
  «Past outings». La mappa ha una prop nuova `people` (`MapView.tsx`,
  layer `people` in `mapPage.ts`, `showPeople` in `messages.ts`), che
  inquadra linee, percorso e ritrovo. Le 15 traduzioni approvate.
- **Scelte dell'agente su delega**: i colori vengono da quelli dei pezzi di
  una sfida (ADR-0255), nell'ordine in cui le attività sono state aggiunte,
  ma riordinati dopo le foto: azzurro, bianco, arancione, rosso, giallo
  (l'arancione e il rosso vicini si confondevano; il giallo è il colore del
  percorso pianificato sotto); dopo un «No» la card passa subito alla prossima attività,
  senza rileggere; il post si apre col `drawingsDoor` sopra la pagina.
- **In più**: corretto il test instabile della parte A
  `test_a_block_either_way_leaves_it_out` (ordine con `sorted`).
- **Foto al simulatore** (2026-12-21, iPhone 17, schermata di prova non
  committata): `out/TASK-612/b/shots/` nel checkout principale, card en/it,
  vista admin en/it, la propria riga in it, le carte passate en/it.
- **Risposte di Luca sulle foto (2026-12-21)**: «Cambia qualcosa» → mappa
  più grande (220 → 300 punti di altezza); «aggiungi anche la foto profilo»
  → sulla mappa, alla fine della linea di ognuno, un tondino con la sua foto
  (o l'iniziale) bordato del colore della linea. La «pronta» è sospesa fino
  al suo ok sulle foto nuove (richiesta del Coordinatore).
- **Foto nuove** (2026-12-21, file 8–10 in `out/TASK-612/b/shots/`): ok di
  Luca («Sì, vanno bene»). Dalle foto: i volti di chi chiude il giro nello
  stesso punto (entro 150 m) stanno uno accanto all'altro, non impilati.
- **Parte B nel main** (2026-12-21): #2376 = 907d7c02, interruttore spento;
  la correzione del test API #2377 = 96b6a373.
- **Dove si riparte**:
  OTA (sì di Luca) →
  parte C: `WHO_WAS_THERE_ON = true` e `SHAPEROUTE_WHO_WAS_THERE_ASK=1`
  dopo la prova sul telefono con due account (passo 53 del server prima).

## File (mandati al Coordinatore il 2026-12-16, prima del codice)

A — server:
- nuovo `services/api/migrations/0127_group_run_attended.sql`
- nuovo `services/api/shaperoute_api/group_run_attended.py`
- nuovo `services/api/tests/test_group_run_attended.py`
- `services/api/shaperoute_api/group_runs.py` (ganci piccoli; dopo 610 A)
- `services/api/shaperoute_api/push.py` (solo il testo del tipo nuovo)
- `services/api/shaperoute_api/app.py` (una riga: le rotte)
- `services/api/shaperoute_api/data_copy.py` (due righe)
- `services/api/shaperoute_api/notification_list.py` solo se il tipo nuovo
  va nell'elenco delle notifiche
- `.env.example` (`WHO_WAS_THERE_ASK`)
- `groups.py` **non** si tocca.
- `docs/DATABASE.md`, `docs/GRUPPI.md` — solo nel lotto docs

B — app:
- `packages/shared-types/src/index.ts`, nuovo test in `packages/shared-types/test/`
- nuovi `apps/mobile/src/groupRuns/attended/attendedApi.ts`,
  `WhoWasThere.tsx`, `WasThisTheOuting.tsx`, `attendedOn.ts` (+ test)
- `apps/mobile/src/groupRuns/GroupRunPage.tsx` (la sezione; + test)
- `apps/mobile/src/groups/GroupOutings.tsx` (il numero; + test)
- le traduzioni dell'app (`apps/mobile/src/i18n/{it,de,fr,es}.ts`)

Privacy — `about/content/*`, `site/privacy/*`, al turno del Coordinatore.

## Domande di prodotto per Luca (una per volta)

- **D1 — Chi può dire «c'ero».** Proposta: **ogni membro del gruppo**,
  anche chi non aveva detto «I'm going» (alle uscite si va anche senza
  dirlo); la card e la push solo a chi aveva detto «I'm going» e
  all'organizzatore; gli altri usano «I was there».
- **D2 — Cosa vedono gli altri.** Proposta: **nome, foto, sport, distanza e
  la linea** dell'attività sulla mappa dell'uscita; mai ora di partenza,
  tempi, passo, battito, foto; il post solo se lo vedono già nel Feed.
- **D3 — Chi lo vede.** Proposta: **solo i membri del gruppo**, anche per
  le uscite «Everyone»; chi è fuori vede solo il numero («5 were there»).
- **D4 — La push.** Proposta: **una sola**, da 3 a 27 ore dopo l'inizio,
  a chi aveva detto «I'm going» (o organizzato) e ha un'attività che
  combacia non ancora aggiunta; zittita da «Mute» del gruppo.
- **D5 — Togliere.** Proposta: chi l'ha aggiunta la toglie quando vuole;
  **l'admin e i co-admin** possono togliere quella di un altro dalla loro
  uscita; chi lascia il gruppo o è rimosso perde le sue attività in quel
  gruppo.

## Testi da approvare (en / it / de / fr / es)

| en | it | de | fr | es |
|---|---|---|---|---|
| Who was there | Chi c'era | Wer dabei war | Qui était là | Quién estuvo |
| {count} were there | C'erano in {count} | {count} waren dabei | {count} étaient là | Estuvieron {count} |
| 1 was there | C'era 1 persona | 1 war dabei | 1 personne était là | Estuvo 1 persona |
| Was this the outing? | Era questa l'uscita? | War das der Ausflug? | C'était la sortie ? | ¿Era esta la salida? |
| The members of {group} will see your name, your photo and this activity's sport, distance and line on the outing. Never your times or pace. | I membri di {group} vedranno il tuo nome, la tua foto e lo sport, la distanza e la linea di questa attività nell'uscita. Mai i tuoi tempi o il tuo passo. | Die Mitglieder von {group} sehen deinen Namen, dein Foto sowie Sport, Distanz und Linie dieser Aktivität beim Ausflug. Nie deine Zeiten oder dein Tempo. | Les membres de {group} verront ton nom, ta photo ainsi que le sport, la distance et le tracé de cette activité sur la sortie. Jamais tes temps ni ton allure. | Los miembros de {group} verán tu nombre, tu foto y el deporte, la distancia y la línea de esta actividad en la salida. Nunca tus tiempos ni tu ritmo. |
| Yes | Sì | Ja | Oui | Sí |
| No | No | Nein | Non | No |
| I was there | C'ero anch'io | Ich war dabei | J'y étais | Yo estuve |
| Choose your activity | Scegli la tua attività | Wähle deine Aktivität | Choisis ton activité | Elige tu actividad |
| None of your activities fits this outing's day and place. | Nessuna tua attività combacia con giorno e luogo dell'uscita. | Keine deiner Aktivitäten passt zu Tag und Ort des Ausflugs. | Aucune de tes activités ne correspond au jour et au lieu de la sortie. | Ninguna de tus actividades encaja con el día y el lugar de la salida. |
| This activity doesn't fit the outing's day and place. | Questa attività non combacia con giorno e luogo dell'uscita. | Diese Aktivität passt nicht zu Tag und Ort des Ausflugs. | Cette activité ne correspond pas au jour et au lieu de la sortie. | Esta actividad no encaja con el día y el lugar de la salida. |
| This activity is already on another outing. | Questa attività è già in un'altra uscita. | Diese Aktivität ist schon bei einem anderen Ausflug. | Cette activité est déjà sur une autre sortie. | Esta actividad ya está en otra salida. |
| Nobody has added an activity yet. | Nessuno ha ancora aggiunto un'attività. | Noch niemand hat eine Aktivität hinzugefügt. | Personne n'a encore ajouté d'activité. | Nadie ha añadido aún una actividad. |
| Remove my activity | Togli la mia attività | Meine Aktivität entfernen | Retirer mon activité | Quitar mi actividad |
| Remove your activity from {title}? The members won't see it here any more. | Togliere la tua attività da {title}? I membri non la vedranno più qui. | Deine Aktivität aus {title} entfernen? Die Mitglieder sehen sie hier nicht mehr. | Retirer ton activité de {title} ? Les membres ne la verront plus ici. | ¿Quitar tu actividad de {title}? Los miembros ya no la verán aquí. |
| Remove from the outing | Togli dall'uscita | Aus dem Ausflug entfernen | Retirer de la sortie | Quitar de la salida |
| Remove {name}'s activity from {title}? | Togliere l'attività di {name} da {title}? | Die Aktivität von {name} aus {title} entfernen? | Retirer l'activité de {name} de {title} ? | ¿Quitar la actividad de {name} de {title}? |
| push: Were you at {title}? Add your activity so {group} sees who was there. | Eri a {title}? Aggiungi la tua attività: {group} vedrà chi c'era. | Warst du bei {title}? Füge deine Aktivität hinzu, damit {group} sieht, wer dabei war. | Tu étais à {title} ? Ajoute ton activité pour que {group} voie qui était là. | ¿Estuviste en {title}? Añade tu actividad para que {group} vea quién estuvo. |

Note: «Ausflug» e «sortie» / «salida» come le uscite di oggi («Nächste
Ausflüge», «Prochaines sorties», «Próximas salidas»); il «tu» come il resto
dell'app. Il numero al plurale passa dalle forme plurali di `t()` come gli
altri conteggi.

## La frase della privacy (da approvare PRIMA del codice)

| en | it | de | fr | es |
|---|---|---|---|---|
| If you add one of your activities to a group outing («Who was there»), the members of that group see your name, your photo and the activity's sport, distance and line on the outing's map, even if the activity is private; never your times, pace or heart rate. You can remove it at any time. We remove it when you leave the group, when you delete the activity and when you delete your account. | Se aggiungi una tua attività a un'uscita di gruppo («Chi c'era»), i membri di quel gruppo vedono il tuo nome, la tua foto e lo sport, la distanza e la linea dell'attività sulla mappa dell'uscita, anche se l'attività è privata; mai i tuoi tempi, il tuo passo o il battito. Puoi toglierla quando vuoi. La togliamo quando lasci il gruppo, quando cancelli l'attività e quando cancelli l'account. | Wenn du eine deiner Aktivitäten zu einem Gruppenausflug hinzufügst («Wer dabei war»), sehen die Mitglieder dieser Gruppe deinen Namen, dein Foto sowie Sport, Distanz und Linie der Aktivität auf der Karte des Ausflugs, auch wenn die Aktivität privat ist; nie deine Zeiten, dein Tempo oder deine Herzfrequenz. Du kannst sie jederzeit entfernen. Wir entfernen sie, wenn du die Gruppe verlässt, die Aktivität löschst oder dein Konto löschst. | Si tu ajoutes une de tes activités à une sortie de groupe (« Qui était là »), les membres de ce groupe voient ton nom, ta photo ainsi que le sport, la distance et le tracé de l'activité sur la carte de la sortie, même si l'activité est privée ; jamais tes temps, ton allure ni ta fréquence cardiaque. Tu peux la retirer à tout moment. Nous la retirons quand tu quittes le groupe, quand tu supprimes l'activité et quand tu supprimes ton compte. | Si añades una de tus actividades a una salida de grupo («Quién estuvo»), los miembros de ese grupo ven tu nombre, tu foto y el deporte, la distancia y la línea de la actividad en el mapa de la salida, aunque la actividad sea privada; nunca tus tiempos, tu ritmo ni tu frecuencia cardiaca. Puedes quitarla cuando quieras. La quitamos cuando dejas el grupo, cuando borras la actividad y cuando borras tu cuenta. |

Se D2–D5 cambiano, la frase si riscrive prima di chiedere il sì.

## Risposte dell'utente

(Una per volta; qui la risposta con la data, poi l'ADR.)

- **D1 — Chi può dire «c'ero»** (2026-12-16, «Sì, ogni membro»): ogni
  membro del gruppo che vede l'uscita, anche senza «I'm going»; la card
  «Was this the outing?» e la push solo a chi aveva detto «I'm going» e
  all'organizzatore; gli altri con «I was there».
- **D2 — Cosa vedono gli altri** (2026-12-16, «Sì, così»): nome, foto,
  sport, distanza e la linea dell'attività (traccia intera, ADR-0330) sulla
  mappa dell'uscita; mai ora di partenza, tempi, passo, battito, foto
  dell'attività; il post solo se chi guarda lo vede già nel Feed; una
  privata si vede solo dentro l'uscita.
- **D3 — Chi lo vede** (2026-12-16, «Sì, così»): nomi, foto, linee e
  distanze solo ai membri del gruppo, anche per le uscite «Everyone»; chi
  è fuori vede solo il numero («5 were there»).
- **D4 — La push** (2026-12-16, «Sì, così»): una sola
  `group_run_attended_ask` per persona e uscita, fra 3 e 27 ore dopo
  l'inizio, a chi aveva detto «I'm going» o l'ha organizzata e ha
  un'attività che combacia non aggiunta e senza «No»; mai con le push
  spente o il gruppo in «Mute»; aggiungere non avvisa nessuno.
- **D5 — Togliere** (2026-12-16, «Sì, così»): chi l'ha aggiunta la toglie
  quando vuole («Remove my activity»); l'admin e i co-admin del gruppo
  tolgono quella di un altro dall'uscita («Remove from the outing», ruolo
  nel `WHERE`); chi lascia il gruppo o è rimosso perde subito i suoi
  legami in quel gruppo.
- **Testi** (2026-12-16, «Sì, approvo»): la tabella «Testi da approvare»
  così com'è, i 18 testi nelle cinque lingue.
- **Frase della privacy** (2026-12-16, «Sì, approvo»): la tabella «La
  frase della privacy» così com'è, nelle cinque lingue; online in
  `about/content/*` e `site/privacy/*` prima dell'OTA che accende, al turno
  del Coordinatore.
- **B1 — Le linee nella pagina dell'uscita** (2026-12-21, «no metti le
  mappe»): la pagina dell'uscita non ha una mappa; le linee di chi c'era,
  ognuna col suo colore, sopra il percorso pianificato (o il ritrovo), si
  disegnano su una **mappa vera con le strade** (`MapView`), non in un
  riquadro senza strade.
- **B2 — Rimettere dopo l'admin** (2026-12-21, «Sì, può rimetterla»): dopo
  «Remove from the outing» dell'admin il proprietario può rimettere la
  stessa attività con «I was there», come fa già il server della parte A.

## Fuori da questa versione

«Chi c'era» per le corse di gruppo senza gruppo (TASK-309); la linea
dell'uscita sul profilo o nel Feed («Together» di 417 resta a parte); la
riga «Added to {title}» sulla pagina dell'attività; le foto dell'attività
nell'uscita; un post dell'uscita col disegno di tutti; statistiche o
classifiche dell'uscita (niente concorsi, TASK-578).
