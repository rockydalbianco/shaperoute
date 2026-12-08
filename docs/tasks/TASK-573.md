# TASK-573 — Database: indici, pulizie, date limite

**Stato**: Done · 2026-12-05. A, B, C1 in `main`, C2 armata (#2133);
migrazione **0112**, **ADR-0450**. Resta lo step 46 del server (utente);
D e il seguito su `sign_in_providers.py` non ora. «Registro» ed «Esito» in
fondo.
**Fase**: rete di sicurezza del server · **Branch**: uno per parte
(`feat/TASK-573-a-fk-indexes`, `fix/TASK-573-b-session-sweep`,
`fix/TASK-573-c1-day-range`, `fix/TASK-573-c2-match-days`,
`chore/TASK-573-d-no-key-lock`)

Gruppo 3 della scansione del 2026-12-05 pomeriggio
(`out/scan-2026-12-05/PROPOSTE.md` del checkout principale, «Gruppo 3»;
rapporto inglese con le righe in `out/scan-2026-12-05/lettura/server.md`,
voci 1, 4, 5, 6, 8). L'utente ha detto sì a tutti e 7 i gruppi
(«Sì, tutti e 7»); numero dal Coordinatore (G3 = TASK-573).

## Obiettivo

Cancellare una corsa o un account costa O(log n) sulle tabelle del gioco e
non più una scansione intera per corsa; un test sullo schema intero
impedisce alle migrazioni future di lasciare chiavi esterne senza indice o
senza `ON DELETE`; le sessioni scadute non restano nel database per
sempre; le date fuori scala danno 422 e non 500.

Tutto sul server, nessun cambiamento visibile nell'app, nessun contratto
nuovo, nessun OTA.

## Contesto da leggere

- `docs/DATABASE.md` «Migrazioni» (una transazione ciascuna, applicate
  all'avvio dell'API; una migrazione in `main` non si tocca più)
- `docs/TESTING.md` (test deterministici; database di prova da
  `tests/conftest.py`, fixture `migrated_database_url`)
- `out/scan-2026-12-05/lettura/server.md` voci 1, 4, 5, 6, 8

## Che cosa ho verificato nel codice (a `a0163ba1`, 2026-12-05)

- `game_unlocks.run_id` (`0025_game.sql:44`) e `game_personal.run_id`
  (`0065_game_personal.sql:29`): `REFERENCES runs ON DELETE SET NULL`,
  nessun indice che inizi con `run_id` (le chiavi primarie iniziano con
  `user_id`). Le altre chiavi esterne senza indice trovate dalla scansione:
  `planned_lives.post_id` (0075), `email_notices.drawing_id/comment_id`
  (0028), `conversation_members.other_id` (0033),
  `group_invites.invited_by` (0087), `game_teams.owner_id`,
  `game_challenges.created_by`, `game_contributions.user_id`,
  `game_unlocks.challenge_id` (0027), `contest_entries.user_id` (0039),
  `resort_follows.resort_id` (0062). La lista vera la dà il test della
  parte A: fa fede quella.
- Sessioni: `accounts.py:421-446` tiene valida una sessione finché
  `last_used_at > now − SESSION_DAYS (90) − USE_WRITTEN_EVERY (1 h)`;
  una sessione scaduta si cancella solo se il suo token torna.
  `open_session` (`accounts.py:225`) è l'unico punto che crea sessioni
  (anche Apple/Google la chiamano).
- L'app tratta `session_expired` e `not_signed_in` allo stesso modo
  (`apps/mobile/src/account/messages.ts:57-59`, `sessionEnded`, e ogni
  `api/*.ts`): togliere le righe scadute non cambia nulla per l'utente.
- Date: `datetime.combine(to_day + timedelta(days=1), …)` in
  `sport_outings.py:138`, `matches.py:550`, `ski_season.py:191`. Con
  `to=9999-12-31` → `OverflowError` → 500. Il blocco «al contrario / più
  di 400 giorni» è copiato tre volte (`ski_season.season_bounds`,
  `sport_outings.py:133-136`, `matches.py:607-610`), con le stesse
  costanti (`MAX_*_DAYS = 400`, `BACKWARDS`, `LONG_SEASON`) ripetute.
  `season_bounds` serve già cinque endpoint dello sci
  (`ski_season.py`, `ski_season_days.py`, `ski_day_notes.py`,
  `ski_resort_board.py`, `ski_resort_mine.py`): correggerlo lì li
  corregge tutti. I test importano `MAX_LIST_DAYS`, `MAX_SEASON_DAYS`,
  `MAX_OUTING_DAYS`: restano esportati.
- `FOR UPDATE` sulla riga di `users` come lucchetto per account: 18
  punti in 15 moduli (elenco nella parte D).

## Le parti

Ordine: A (solo file nuovi, zero conflitti) → B → C1 → C2 (dopo la
#2093 della 552) → D (facoltativa, a un momento tranquillo). A, B, C1
sono indipendenti tra loro e possono andare in parallelo.

### Parte A — Indici sulle chiavi esterne e test dello schema (voci 1 e 2)

**Migrazione**: una, numero dal Coordinatore (prossimo libero 0111;
la 0110 è della 552, #2093). Nome proposto `0111_fk_indexes.sql`.

1. Test nuovo `tests/test_schema_keys.py` sul database migrato
   (fixture `migrated_database_url`), leggendo `pg_constraint` e
   `pg_index`:
   - (a) ogni chiave esterna verso `users` ha `confdeltype` in
     (`c` cascade, `n` set null);
   - (b) ogni chiave esterna ha un indice (anche parziale) le cui prime
     colonne sono le colonne della chiave, in quest'ordine; un elenco
     esplicito `SMALL_TABLES` per le eccezioni volute, ognuna con il suo
     perché (proposta: vuoto; al più `email_notices`, svuotata ogni
     giorno);
   - il messaggio d'errore elenca `tabella(colonne)` di ogni chiave
     scoperta, così chi scrive la prossima migrazione sa cosa aggiungere.
2. Prima di scrivere la migrazione, far girare il test **senza** di essa:
   deve fallire e la sua lista è quella da indicizzare (attesa: le 12
   colonne sopra). Il risultato del giro rosso va nella PR.
3. La migrazione: un `CREATE INDEX` per ogni colonna della lista, nomi
   nello stile del progetto (`<tabella>_<colonna>_idx`);
   `game_unlocks (run_id)` e `game_personal (run_id)` parziali
   `WHERE run_id IS NOT NULL` (le righe senza corsa non servono alla
   cancellazione). Niente `CONCURRENTLY`: la migrazione gira in una
   transazione, e le tabelle sono piccole (il blocco delle scritture
   dura millisecondi all'avvio dell'API). Commento in testa come le
   altre migrazioni, con «indietro: `DROP INDEX`».

**Test**: `tests/test_schema_keys.py` verde con la migrazione, rosso senza
(provato una volta, scritto nella PR). Solo questo file in locale; il
resto lo fa la CI.

**Criteri di accettazione**
- [ ] `test_schema_keys.py` fallisce su `main` senza la migrazione,
      elencando almeno `game_unlocks(run_id)` e `game_personal(run_id)`.
- [ ] Con la migrazione passa, senza eccezioni oltre a quelle elencate e
      motivate in `SMALL_TABLES`.
- [ ] La parte (a) passa senza eccezioni (la scansione ha già visto le
      120 chiavi verso `users` tutte a posto).
- [ ] Nessun altro file toccato; CI verde.

**File toccati**
```
services/api/migrations/0111_fk_indexes.sql        (nuovo; numero dal Coordinatore)
services/api/tests/test_schema_keys.py              (nuovo)
```

**Server**: la migrazione si applica al primo avvio dell'API dopo il
deploy: è un passo del server dell'utente, preparato dal Coordinatore.
Prima del passo il Coordinatore può leggere quante righe hanno
`game_personal` e `game_unlocks` (lettura, permessa).

### Parte B — Le sessioni scadute si tolgono (voce 3)

Nessuna migrazione.

1. In `accounts.py`, dentro `open_session`, al più una volta al giorno
   per processo (`SWEEP_EVERY = timedelta(days=1)`, un orologio a livello
   di modulo con un `threading.Lock`, come `CLEAN_EVERY` in
   `notification_list.py:331-345`):
   `DELETE FROM sessions WHERE last_used_at <= now − SESSION_DAYS − USE_WRITTEN_EVERY`,
   nella stessa transazione della nuova sessione. Lo stesso confine di
   `current_user`: si toglie solo ciò che `current_user` già rifiuta.
2. Perché lì e non in un orologio nuovo: `open_session` è l'unico punto
   che crea sessioni (la tabella cresce solo lì), e un orologio nuovo
   vorrebbe una riga in `app.py`, che è a turno (`docs/AGENTI.md`).
3. Effetto osservabile: un token scaduto mostrato dopo la pulizia riceve
   `not_signed_in` invece di `session_expired`; l'app li tratta uguali
   (vedi sopra). Detto nel docstring.

**Test**: file nuovo `tests/test_session_sweep.py` (con `now` finto):
una sessione scaduta da più di 90 giorni + 1 h sparisce alla prossima
entrata; una usata 89 giorni fa resta e continua ad aprire; una seconda
entrata nello stesso giorno non ripulisce di nuovo (si conta con una
sessione scaduta inserita in mezzo); il token scaduto e pulito dà 401
`not_signed_in`. In locale: questo file e `tests/test_accounts.py`.

**Criteri di accettazione**
- [ ] Le righe con `last_used_at` oltre il confine spariscono alla prima
      entrata del giorno; le altre restano tutte.
- [ ] Al più una pulizia al giorno per processo.
- [ ] `test_accounts.py` invariato e verde; CI verde.

**File toccati**
```
services/api/shaperoute_api/accounts.py
services/api/tests/test_session_sweep.py            (nuovo)
```

### Parte C1 — Date fuori scala: 422 invece di 500, un controllo solo (voce 4)

Nessuna migrazione.

1. File nuovo `shaperoute_api/day_range.py`: `MAX_RANGE_DAYS = 400`,
   i testi `BACKWARDS`, `LONG_SEASON` e un testo nuovo `PAST_LAST_DAY`
   (««to» is past the last day we can count.»), e
   `day_bounds(from_day, to_day, max_days=MAX_RANGE_DAYS) -> (since, until)`:
   422 se al contrario, se troppo lungo, se `to_day == date.max`
   (l'unico giorno dopo il quale Python non sa contare); poi i due
   istanti UTC come oggi. Scelta: rifiutare solo `date.max`, non porre un
   anno limite (come la 568 per i mesi, che accetta 1000–9999): nessuna
   richiesta oggi valida diventa 422.
2. `ski_season.season_bounds` chiama `day_bounds` (il nome resta: lo
   usano cinque moduli dello sci); `MAX_SEASON_DAYS`, `BACKWARDS`,
   `LONG_SEASON` restano come nomi presi da `day_range`.
3. `sport_outings.py`: il blocco copiato (righe 133-138) diventa
   `since, until = day_bounds(from_day, to_day, MAX_OUTING_DAYS)`;
   `MAX_OUTING_DAYS` resta esportato.

**Test**: file nuovo `tests/test_day_range.py` (unitario: al contrario,
401 giorni, 400 giorni, `9999-12-30` sì, `9999-12-31` 422, istanti UTC);
un caso `to=9999-12-31` → 422 in `tests/test_sport_outings.py` e in
`tests/test_ski_season.py`. In locale solo questi tre file.

**Criteri di accettazione**
- [ ] `GET /me/sport-outings` e `GET /me/ski-season` con
      `from=to=9999-12-31` rispondono 422, non 500.
- [ ] Le risposte di oggi per date normali non cambiano (test esistenti
      verdi senza modifiche, a parte il caso aggiunto).
- [ ] Il blocco «al contrario / troppo lungo» esiste una volta sola,
      in `day_range.py`, fuori da `matches.py` (parte C2).

**File toccati**
```
services/api/shaperoute_api/day_range.py            (nuovo)
services/api/shaperoute_api/ski_season.py
services/api/shaperoute_api/sport_outings.py
services/api/tests/test_day_range.py                (nuovo)
services/api/tests/test_ski_season.py
services/api/tests/test_sport_outings.py
```

### Parte C2 — Le stesse date per le partite

Dopo che la #2093 (552 B6a, tocca `matches.py`) è in `main`, e quando il
Coordinatore dice che `matches.py` è libero (la 552 B8 lavora lì).

1. `matches.py`: `list_matches` (righe 607-610) e `season` (548-550)
   usano `day_bounds(from_day, to_day, MAX_LIST_DAYS)`; `season` riceve
   `since, until` già calcolati o li calcola con `day_bounds`.
   `MAX_LIST_DAYS`, `BACKWARDS`, `LONG_SEASON` restano esportati.

**Test**: un caso `to=9999-12-31` → 422 in `tests/test_matches_list.py`.

**Criteri di accettazione**
- [ ] `GET /me/matches` con `from=to=9999-12-31` → 422.
- [ ] `grep "to_day + timedelta" services/api/shaperoute_api` vuoto fuori
      da `day_range.py`.

**File toccati**
```
services/api/shaperoute_api/matches.py
services/api/tests/test_matches_list.py
```

### Parte D — `FOR NO KEY UPDATE` al posto di `FOR UPDATE` (voce 5, facoltativa)

Nessuna migrazione. Solo dopo, a un momento in cui i file sono liberi:
tocca molti file di task aperti. La decide il Coordinatore; se i file non
si liberano, resta qui come nota e il task si chiude senza.

1. Nei 18 punti `SELECT 1 FROM users WHERE id = %s FOR UPDATE` la parola
   diventa `FOR NO KEY UPDATE`: stessa esclusione tra le sezioni (il
   lucchetto è in conflitto con sé stesso), ma non blocca più gli
   inserimenti altrui che puntano all'utente (notifiche, follow, tag,
   messaggi, inviti), che prendono `FOR KEY SHARE`. Fuori:
   `sign_in_providers.py:498` (cerca per email, è un altro lucchetto).
2. Prima, misurare: un test che apre due connessioni, tiene il lucchetto
   nella prima e nella seconda inserisce una notifica per lo stesso
   utente con `lock_timeout = '1s'`: con `FOR UPDATE` va in timeout, con
   `FOR NO KEY UPDATE` passa.

**Test**: file nuovo `tests/test_account_lock.py` (il test sopra, più:
due sezioni con `FOR NO KEY UPDATE` si escludono ancora). In locale solo
quello; i test dei 15 moduli li fa la CI.

**Criteri di accettazione**
- [ ] `grep -n "FROM users WHERE id = %s FOR UPDATE" services/api/shaperoute_api`
      vuoto.
- [ ] `test_account_lock.py` verde; CI verde.

**File toccati**
```
services/api/shaperoute_api/activities.py
services/api/shaperoute_api/favorites.py
services/api/shaperoute_api/game_backfill.py
services/api/shaperoute_api/game_teams.py
services/api/shaperoute_api/gear.py
services/api/shaperoute_api/group_runs.py
services/api/shaperoute_api/groups.py
services/api/shaperoute_api/gym_plans.py
services/api/shaperoute_api/gym_sessions.py
services/api/shaperoute_api/live_shares.py
services/api/shaperoute_api/planned_lives.py
services/api/shaperoute_api/pool_swims.py
services/api/shaperoute_api/sleep.py
services/api/shaperoute_api/stretch_routines.py
services/api/shaperoute_api/stretch_sessions.py
services/api/tests/test_account_lock.py             (nuovo)
```

## Decisioni da registrare (ADR, numero dal Coordinatore)

Una voce, «decisa dall'agente su delega dell'utente», scritta nel ramo
dei documenti a fine parte A:
- ogni colonna di chiave esterna ha un indice che inizia con lei, e ogni
  chiave verso `users` cancella o azzera: lo controlla
  `test_schema_keys.py`, con le eccezioni elencate e motivate;
- le sessioni scadute si tolgono in `open_session`, una volta al giorno;
- le date dei periodi si controllano in `day_range.py`; si rifiuta solo
  `date.max`, nessun anno limite.

`docs/DATABASE.md` «Migrazioni»: una riga sulla regola degli indici e
sul test (nel ramo dei documenti, non nelle PR di codice).

## Fuori scope

- `GET /recipes` che ordina tutte le ricette (voce 7 della lettura): è
  della 564, già passato.
- `GET /pitches` senza limite (voce 2 della lettura): è della 552.
- La copia dei dati e l'insegnante di yoga: TASK-574.
- Un orologio di pulizia generale in `app.py` (è a turno): non serve.
- Toccare migrazioni già in `main`.

## Registro

- 2026-12-05 — parte 0 chiusa (c91ec513, nel lotto dei documenti). Numeri
  dal Coordinatore: migrazione 0112 (non 0111), ADR-0450.
- 2026-12-05 — **A** #2113 (bd002601), armata. Il test senza migrazione
  era rosso con 13 colonne (le 12 attese più `email_notices.comment_id`,
  contata insieme a `drawing_id`). Righe lette dal Coordinatore sul server:
  `game_unlocks` 79, `conversation_members` 6, `game_personal` 3,
  `game_teams` 1, `game_challenges` 1, le altre sei 0: `CREATE INDEX`
  semplice. La 0112 va sul server con lo step dopo il 45 (passo
  dell'utente); note del passo nella cartella delle note della sessione
  (`TASK-573/PASSO-SERVER-A.md`).
- 2026-12-05 — **C1** #2116 (b1d74440), armata. L'app di oggi manda solo
  periodi costruiti da oggi (`seasonOf`, anno solare, `lastYearOf`): il
  422 nuovo non le arriva.
- 2026-12-05 — **B** #2119 (54719982), armata. Lo stato della pulizia sta
  in ogni `Accounts` (`Accounts.sweep`), non nel modulo: i test con orologi
  finti non dipendono dall'ordine. Dopo la pulizia un token scaduto riceve
  `not_signed_in` invece di `session_expired`; l'app li tratta uguali.
- **Seguito di B, non fatto**: l'entrata con Apple/Google
  (`sign_in_providers.py:472`) chiama `open_session` senza pulizia. Quando
  il file è libero (la 567 B2, bozza #2092, ferma fino al 12-08) basta
  passare `self.accounts.sweep`; le entrate via email puliscono già le
  righe di tutti. Non ora (Coordinatore).
- 2026-12-05 — A #2113 in `main` (32c2f852), B #2119 in `main`
  (956e7722), C1 #2116 in `main` (c892e71c).
- 2026-12-05 — **C2** #2133 (347212f5), partita da `main` dopo #2114 (552
  B8) e #2116; armata dal Coordinatore, entra al verde. `matches.py` usa
  `day_bounds`: `to_day + timedelta` resta solo in `day_range.py`.
- **D**: non ora (Coordinatore).

## Esito

Cancellare una corsa o un account non scorre più per intero le tabelle del
gioco (13 indici nuovi, migrazione 0112), e `test_schema_keys.py` ferma le
migrazioni future che lasciano una chiave esterna senza indice o senza
`ON DELETE`. Le sessioni scadute si tolgono una volta al giorno, e le date
fuori scala delle stagioni (sci, uscite, partite) danno 422 invece di 500,
con un controllo solo (`day_range.py`).

Resta:
- **step 46 del server** (passo dell'utente, preparato dal Coordinatore):
  0112, B, C1, C2. Note del passo in `TASK-573/PASSO-SERVER-A.md`, nella
  cartella delle note della sessione;
- **seguito di B**: anche l'entrata con Apple/Google
  (`sign_in_providers.py:472`) passi `self.accounts.sweep`, quando la 567
  lascia il file. Non ora;
- **D** (`FOR NO KEY UPDATE` nei 18 punti): non ora, quando i 15 file sono
  liberi.
