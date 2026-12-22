# TASK-610 — Le uscite di gruppo che si ripetono

**Stato**: In corso · A e B1 (server) e **B2 (app, spenta) in `main`**
(#2420, `2f83e516`, 2026-12-22); prossimo: l'OTA, la prova sul telefono e la
parte C (accensione), ognuna col sì dell'utente (vedi «Dove si riparte»)
**Fase**: 5 · **Branch**: `docs/TASK-610-part-0` (spinto senza PR, nel lotto
del Coordinatore)
**ADR**: ADR-0473 (accettata il 2026-12-16) · numeri dal Coordinatore (fork 6, 2026-12-12)
**Migrazione**: `0126_group_run_series.sql` per la parte A, solo additiva
(tabella della serie + colonne facoltative sulle uscite, nessuna riscrittura)
**Rimanda a**: TASK-495 / ADR-0402 (gruppi e uscite di gruppo), TASK-309
(le corse di gruppo, `EVENTI.md`); `GRUPPI.md` §13 le metteva «fuori da
questa versione».

## Obiettivo

Un gruppo fissa una volta un'uscita come «ogni martedì alle 19» invece di
crearla a mano ogni settimana. Alla fine della parte 0: il modello dati, il
fuso e l'ora legale, cambiare e annullare una data o la serie, «I'm going»
per data, le notifiche, i limiti, l'interruttore e le PR piccole sono
scritti; le scelte di prodotto hanno una risposta dell'utente; i testi in
cinque lingue sono approvati. Nessun codice prima del via del Coordinatore.

## Da dove viene

Lo studio del 2026-12-12 sui filoni (item 2, «Gruppi — le uscite che si
ripetono»); l'utente il 2026-12-12: «Sì, le 5 dei filoni», poi «Sì, avvia
le prime due». Doppioni cercati: nessuna ripetizione nel codice
(`groupRuns/`, `groups/`, `group_runs.py`, `groups.py`), nei task, nelle PR,
nei branch e nelle sessioni.

## Cosa vede l'utente

Nel modulo «New outing» di un gruppo, sotto «Day and time», una riga
**«Repeats»**: «Never» (com'è oggi), «Every week», «Every 2 weeks». Scelto un
ritmo, l'uscita del martedì alle 19 compare da sola nelle «Next outings» del
gruppo, settimana dopo settimana, con il promemoria di un'ora prima di
sempre. Su ogni scheda e nella pagina dell'uscita una riga piccola «Every
Tuesday · 19:00». Cambiare o annullare chiede «Only this date» o «This and
the next dates».

## Come funziona oggi (da riusare)

- Un'uscita di gruppo è una riga di `group_runs` (TASK-309, migrazioni 0032
  e 0090): `starts_at` timestamptz, testi, `visibility`, `group_id`, il
  percorso (le colonne di un Preferito) o il ritrovo senza percorso
  (`start`, `destination`). Chi va: `group_run_going`. L'organizzatore va
  sempre.
- `GroupRuns.create/change/cancel/go/not_go` in `group_runs.py`;
  `GroupRunClock` ogni 5 minuti manda `group_run_soon` con un `UPDATE`
  condizionato (mai due volte, anche con due processi).
- Limiti: `starts_at` fra 30 minuti e 60 giorni; **al più 10 uscite in
  arrivo per account** (`MAX_UPCOMING`); finita 3 ore dopo l'inizio.
- Push: `group_outing_new` ai membri (non a chi ha messo «Mute»),
  `group_run_changed` / `group_run_cancelled` a chi va; le push non portano
  orari (il server non sa il fuso).
- Chi lascia il gruppo: `cancel_outings_of` annulla le sue uscite in arrivo.
- App: `GroupRunForm.tsx` (un solo modulo per creare e cambiare),
  `GroupRunPage.tsx`, `groups/GroupOutings.tsx`, `groupRunsApi.ts`; tipi in
  `packages/shared-types/src/index.ts`. Il fuso del telefono come nome IANA
  c'è già (`api/gymCalendar.ts`: `Intl.DateTimeFormat().resolvedOptions()
  .timeZone`); il server usa `zoneinfo` (`activity_calendar.py`).

## Il piano tecnico (scelte dell'agente su delega, da ADR)

### 1. Modello dati: una regola + le date generate (non un modello astratto)

Ogni data è **una riga vera di `group_runs`**: così «I'm going», promemoria,
pagina, Feed, profilo, segnalazioni e annullamento funzionano senza
cambiare niente. La serie tiene solo la regola e i testi da copiare.

```
group_run_series                                  (migrazione 0126)
  id            uuid, primaria
  group_id      → groups ON DELETE CASCADE        (solo uscite di un gruppo)
  owner_id      → users  ON DELETE CASCADE
  template_id   → group_runs ON DELETE CASCADE    la prima data: percorso o
                                                  ritrovo, sport, visibilità
  every_weeks   smallint, 1 | 2
  weekday       smallint, 0–6 (lunedì = 0), nel fuso della serie
  local_time    time, l'ora nel fuso della serie («19:00»)
  time_zone     text, nome IANA del telefono di chi crea («Europe/Rome»)
  first_day     date, la prima data
  title, meeting_note, description, destination   i testi delle date nuove
  created_at, updated_at, stopped_at

group_runs, in più:
  series_id     → group_run_series ON DELETE SET NULL, facoltativo
  series_n      integer, il numero della data nella serie (0, 1, 2, …),
                che non cambia anche se la data si sposta
  series_own    boolean, default false: cambiata da sola, la serie non la
                riscrive
  UNIQUE (series_id, series_n)
```

In più su `group_run_series`: `checked_at` (quando l'orologio l'ha
guardata l'ultima volta: ogni giro prende le serie guardate da più tempo).

**Precisazione della parte A** (2026-12-16, dell'agente su delega,
approvata dal Coordinatore): la chiave delle date è il **numero** della data
(`series_n`), non il suo giorno (`series_day`). La data n cade il
`first_day + 7 · every_weeks · n`; cambiare «questa e le prossime» sposta
`first_day` e `local_time` della regola e le date dopo, senza cambiare i
loro numeri, così il vincolo UNIQUE non si urta mai.

- **Il percorso e il ritrovo non cambiano mai** (oggi `change` non li tocca):
  le date nuove li copiano dalla prima data (`INSERT … SELECT … FROM
  group_runs WHERE id = template_id`). Nessuna colonna di percorso doppia.
- **Generare è idempotente**: `INSERT … ON CONFLICT (series_id, series_n)
  DO NOTHING`. Una data annullata o spostata resta nella tabella col suo
  `series_n`: non rinasce.
- **Chi genera**: subito alla creazione (le prime date nella stessa
  transazione) e poi l'orologio di ogni 5 minuti, dopo i promemoria, per le
  serie non fermate. Nessun processo nuovo.

### 2. Fuso e ora legale

- L'app manda il nome IANA del fuso (come il calendario della palestra); il
  server lo controlla con `zoneinfo` (sconosciuto → 422).
- Ogni data = il suo giorno (`first_day + 7 · every_weeks · series_n`) +
  `local_time` nel `time_zone` → UTC con
  `zoneinfo`. **Le 19:00 restano le 19:00** prima e dopo il cambio dell'ora.
- Ora che non esiste (salto di primavera, 02:30): la prima ora valida dopo
  il salto. Ora doppia (autunno): la prima delle due (`fold=0`).
- Il fuso è quello di chi crea, non del telefono di chi guarda: l'app mostra
  l'ora come oggi, nel fuso del telefono.

### 3. Fin dove si vede

`HORIZON` (scelta di prodotto D4): proposta **le prossime 2 date**
(settimanale: 2 settimane; ogni 2 settimane: 4 settimane), sempre dentro i
60 giorni di oggi. La fila del Feed mostra **solo la prossima data** di ogni
serie; la pagina del gruppo le mostra tutte.

### 4. Cambiare

- **«Only this date»**: il `PUT /group-runs/{id}` di oggi; in più segna
  `series_own = true`.
- **«This and the next dates»**: `PUT /group-run-series/{id}` con testi,
  giorno della settimana e ora. Cambia la serie (le date nuove) e le date
  non cominciate e non `series_own`; per ognuna che si sposta, reminder da
  capo e `group_run_changed` a chi va (**una push per persona**, non una per
  data). Spostata di giorno, chi andava resta fra chi va, come oggi quando
  si cambia l'ora di un'uscita.
- Chi può: chi l'ha creata; admin e co-admin come oggi solo per annullare.

### 5. Annullare

- **«Only this date»**: il `DELETE /group-runs/{id}` di oggi (organizzatore,
  admin, co-admin). La data resta annullata, la serie continua.
- **«This and the next dates»** = fermare la serie: `DELETE
  /group-run-series/{id}` mette `stopped_at`, annulla le date non
  cominciate, `group_run_cancelled` a chi va (una per persona). Possono
  chi l'ha creata, l'admin e i co-admin.
- **Chi crea lascia il gruppo o è rimosso**: `cancel_outings_of` ferma
  anche le sue serie in quel gruppo. Account cancellato: tutto va con
  `ON DELETE CASCADE`, le push di annullamento di oggi restano.
- **Il gruppo è cancellato**: CASCADE. **La prima data nascosta da una
  segnalazione**: la serie non genera più.

### 6. «I'm going» per data

Ogni data ha il suo «I'm going», come oggi. Nessun «vengo sempre» in questa
versione (scelta di prodotto D5).

### 7. Notifiche

- Creare una serie: **una** `group_outing_new` ai membri, come oggi, con il
  testo della serie (D5 di prodotto: «… planned a weekly outing in …»).
- **Le date generate dopo non mandano push** (sarebbe una push a settimana
  a ogni membro).
- `group_run_soon` un'ora prima a chi va, organizzatore compreso: com'è oggi,
  per data.
- Nessun tipo di push nuovo se D5 resta come proposto (solo un testo nuovo
  di `group_outing_new` per la serie, nelle cinque lingue).

### 8. Limiti

- Le date di una serie **non contano** nelle 10 uscite in arrivo per
  account; conta la serie: **al più 3 serie attive per account** e **5 per
  gruppo**.
- `first_day` da 30 minuti a 60 giorni, come oggi; nessuna data di fine
  (D3).
- Testi: filtro dei commenti negativi come oggi, sui testi della serie.

### 9. Interruttore

`GROUP_SERIES_ON` nell'app, **spento**: senza, «Repeats» non compare e
l'app è identica a oggi. Il server accetta le serie solo dall'app che lo
dice (come `outings=true` della C1); un'app di prima vede le date come
uscite normali e non sa cambiare la serie (cambia la sola data).

### 9b. Le rotte nuove e i dati (richiesta del Coordinatore, 2026-12-12)

- `/group-run-series`: **401** senza sessione; **404** per chi non è nel
  gruppo (come un id che non c'è); chi crea, l'admin o il co-admin sta nel
  `WHERE` della query, mai un controllo dopo la lettura. Ogni regola ha il
  suo test.
- `data_copy` copia anche `group_run_series` (le serie di chi chiede); la
  cancellazione dell'account la porta via con `ON DELETE CASCADE` su
  `owner_id`, provato da un test.
- La migrazione 0126 è **solo additiva**: una tabella nuova e colonne
  facoltative su `group_runs` (`series_id`, `series_n`, `series_own` col
  default), nessuna riga riscritta.
- Privacy: nessun dato nuovo su di sé oltre al nome del fuso orario del
  telefono di chi crea la serie; se serve una frase, al turno della
  privacy.

### 9c. Le condizioni del Coordinatore sulla lista (2026-12-12)

- Il ramo della parte A parte da `origin/main` **dopo** che #2302 (597 A3,
  `data_copy.py`) e #2299 (533 vela, `group_runs.py` e `shared-types`)
  sono in `main`: lo dice il Coordinatore. In `data_copy.py` solo la riga
  di `group_run_series`.
- Migrazione 0126 come descritta, con la prova che le uscite di oggi
  (`series_id` NULL) non toccano il vincolo UNIQUE.
- Il generatore: idempotente (UNIQUE + `ON CONFLICT DO NOTHING`), con un
  **tetto di date create per giro e per serie** (proposta: al più 50 serie
  per giro, al più `HORIZON` date per serie), **mai una data nel passato**
  (né prima di 30 minuti da adesso); la serie di un gruppo cancellato
  (CASCADE) o di chi ha lasciato il gruppo si ferma.
- `push.py`: solo il testo. Parte B: lista ok, i18n a turno.
- Codice solo dopo le risposte D1–D6 dell'utente.

### 10. Le PR piccole

- **A — server**: migrazione, `group_run_series.py` (nuovo: regola,
  generatore, endpoint `/group-run-series`), ganci piccoli in
  `group_runs.py` (`series_own` in `change`, serie fuori dal conto delle 10,
  `cancel_outings_of` ferma le serie, la riga «Every …» nel corpo,
  generatore nel giro dell'orologio), testo push in `push.py`, test
  deterministici (orologio finto, fuso con cambio d'ora 29/3 e 25/10).
  Poi un passo del server (sì di Luca al Coordinatore).
- **B — app** (spenta): tipi in `shared-types`, «Repeats» nel modulo, la
  riga «Every Tuesday · 19:00», la scelta «Only this date / This and the
  next dates» su cambia e annulla, la fila del Feed con la sola prossima
  data. Poi OTA (sì di Luca).
- **C — accensione**: `GROUP_SERIES_ON = true` dopo la prova sul telefono.

## File (da mandare al Coordinatore prima del codice)

A — server:
- nuovo `services/api/migrations/0126_group_run_series.sql`
- nuovo `services/api/shaperoute_api/group_run_series.py`
- nuovo `services/api/tests/test_group_run_series.py`
- `services/api/shaperoute_api/group_runs.py` (TASK-309/495, chiusi)
- `services/api/shaperoute_api/push.py` (solo il testo della serie)
- `services/api/shaperoute_api/app.py` (una riga: installare le rotte)
- `services/api/shaperoute_api/data_copy.py` (una riga: `group_run_series`
  con `owner_id` «own», come `group_runs`)
- `docs/DATABASE.md`, `docs/GRUPPI.md` — solo nel lotto docs

B — app:
- `packages/shared-types/src/index.ts`, nuovo test in `packages/shared-types/test/`
- `apps/mobile/src/groupRuns/GroupRunForm.tsx` (+ test)
- `apps/mobile/src/groupRuns/GroupRunPage.tsx` (+ test)
- `apps/mobile/src/groupRuns/groupRunsApi.ts` (+ test)
- `apps/mobile/src/groups/GroupOutings.tsx` (+ test)
- `apps/mobile/src/groupRuns/GroupRunsRow.tsx` (+ test)
- nuovi `apps/mobile/src/groupRuns/groupSeries.ts` (+ test) e
  `RepeatChoice.tsx`
- le traduzioni dell'app (file i18n delle cinque lingue)

## Domande di prodotto per Luca (una per volta)

- **D1 — Chi crea una serie.** Proposta: **admin e co-admin**; i membri
  continuano a creare uscite singole.
- **D2 — I ritmi.** Proposta: «Every week» e «Every 2 weeks»; il mensile
  dopo, se serve.
- **D3 — La fine.** Proposta: nessuna data di fine; la serie va finché chi
  l'ha creata (o admin/co-admin) la ferma.
- **D4 — Fin dove si vede.** Proposta: le prossime 2 date; nel Feed solo la
  prossima.
- **D5 — Push e «I'm going».** Proposta: una sola push ai membri quando
  nasce la serie, nessuna per le date dopo; «I'm going» data per data.
- **D6 — Cambiare e annullare.** Proposta: la scelta «Only this date» /
  «This and the next dates».

## Testi da approvare (en / it / de / fr / es)

| en | it | de | fr | es |
|---|---|---|---|---|
| Repeats | Si ripete | Wiederholung | Répétition | Se repite |
| Never | Mai | Nie | Jamais | Nunca |
| Every week | Ogni settimana | Jede Woche | Chaque semaine | Cada semana |
| Every 2 weeks | Ogni 2 settimane | Alle 2 Wochen | Toutes les 2 semaines | Cada 2 semanas |
| Every {weekday} · {time} | Ogni {weekday} · {time} | Jeden {weekday} · {time} | Chaque {weekday} · {time} | Cada {weekday} · {time} |
| Every other {weekday} · {time} | Un {weekday} sì e uno no · {time} | Jeden zweiten {weekday} · {time} | Un {weekday} sur deux · {time} | Un {weekday} sí y otro no · {time} |
| Only this date | Solo questa data | Nur dieser Termin | Seulement cette date | Solo esta fecha |
| This and the next dates | Questa e le prossime | Dieser und alle folgenden | Celle-ci et les suivantes | Esta y las siguientes |
| Which dates? | Quali date? | Welche Termine? | Quelles dates ? | ¿Qué fechas? |
| Stop repeating | Non ripetere più | Nicht mehr wiederholen | Ne plus répéter | Dejar de repetir |
| Stop repeating {title}? The next dates are cancelled and whoever is going is told. | Non ripetere più {title}? Le prossime date si annullano e chi va riceve un avviso. | {title} nicht mehr wiederholen? Die nächsten Termine werden abgesagt, und wer kommt, wird benachrichtigt. | Ne plus répéter {title} ? Les prochaines dates sont annulées et les participants sont prévenus. | ¿Dejar de repetir {title}? Las próximas fechas se cancelan y se avisa a quien va. |
| You can have 3 repeating outings at most. | Puoi avere al più 3 uscite che si ripetono. | Du kannst höchstens 3 wiederkehrende Ausflüge haben. | Tu peux avoir au plus 3 sorties répétées. | Puedes tener como máximo 3 salidas que se repiten. |
| A group can have 5 repeating outings at most. | Un gruppo può avere al più 5 uscite che si ripetono. | Eine Gruppe kann höchstens 5 wiederkehrende Ausflüge haben. | Un groupe peut avoir au plus 5 sorties répétées. | Un grupo puede tener como máximo 5 salidas que se repiten. |
| push: {name} planned a weekly outing in {group}: {title} | {name} ha organizzato un'uscita ogni settimana in {group}: {title} | {name} hat einen wöchentlichen Ausflug in {group} geplant: {title} | {name} a prévu une sortie chaque semaine dans {group} : {title} | {name} ha organizado una salida semanal en {group}: {title} |
| push: {name} planned an outing every 2 weeks in {group}: {title} | {name} ha organizzato un'uscita ogni 2 settimane in {group}: {title} | {name} hat einen Ausflug alle 2 Wochen in {group} geplant: {title} | {name} a prévu une sortie toutes les 2 semaines dans {group} : {title} | {name} ha organizado una salida cada 2 semanas en {group}: {title} |

Note: «Ogni {weekday}» vuole il giorno al singolare («Ogni martedì»;
«Ogni domenica»); in tedesco «Jeden» va bene per tutti i giorni (der
Montag…); in francese «Chaque mardi»; in spagnolo «Cada martes». I nomi
dei giorni vengono da `Intl` nella lingua dell'app.

## Risposte dell'utente

- **Testi** (2026-12-16, «Sì, approvo»): la tabella «Testi da approvare»
  così com'è, nelle cinque lingue, con i limiti di 3 serie attive per
  account e 5 per gruppo che i due testi dei limiti dicono.

(Una per volta; qui la risposta con la data, poi l'ADR.)

- **D1 — Chi crea una serie** (2026-12-12, «Sì, admin e co-admin»): solo
  l'admin e i co-admin del gruppo; i membri continuano a creare le uscite
  singole. Il server lo controlla nel `WHERE` (ruolo `admin` o `coadmin`),
  403 per un membro; l'app mostra «Repeats» solo a loro.
- **D2 — I ritmi** (2026-12-12, «Sì, quei due»): «Every week» e «Every 2
  weeks» (`every_weeks` 1 o 2); il mensile fuori da questa versione.
- **D3 — La fine** (2026-12-16, «Sì, senza fine»): nessuna data di fine e
  nessun campo «Until»; la serie va finché chi l'ha creata, l'admin o un
  co-admin tocca «Stop repeating» (`stopped_at`).
- **D4 — Fin dove si vede** (2026-12-16, «Sì, così»): `HORIZON` = le
  prossime **2 date** di ogni serie (settimanale: 2 settimane; ogni 2
  settimane: 4 settimane), dentro i 60 giorni di oggi; la pagina del gruppo
  le mostra tutte e due, la fila «Group runs» del Feed solo la prossima.
- **D5 — Push e «I'm going»** (2026-12-16, «Sì, così»): una sola
  `group_outing_new` ai membri quando nasce la serie (non a chi ha messo
  «Mute», non a chi la crea), col testo della serie; nessuna push per le
  date generate dopo; «I'm going» data per data, col promemoria di un'ora
  prima di oggi; nessun «vengo sempre».
- **D6 — Cambiare e annullare** (2026-12-16, «Sì, così»): «Edit» e
  «Cancel» su una data di una serie chiedono «Only this date» o «This and
  the next dates»; annullare «This and the next dates» ferma la serie come
  «Stop repeating»; chi andava a una data spostata resta fra chi va e
  riceve una sola push di cambio anche se va a più date.
- **Il creatore torna semplice membro** (2026-12-16, «Sì, si fermano»,
  domanda dalla rilettura di #2318): le sue serie in quel gruppo si
  fermano, come quando lascia il gruppo; le date a venire si annullano e
  chi va riceve una sola push. Vale anche per l'admin che passa il ruolo.
  Le sue uscite singole restano.

## Dove si riparte

- **Parte A (server)** = PR #2318, `feat/TASK-610-a-series-server`
  3faaef78. Tre riletture: la terza (2026-12-17) dice «non blocca», e il
  Coordinatore ha armato il merge. Dopo il merge la migrazione 0126 va sul
  server con il passo 52, e il sì lo chiede il Coordinatore all'utente.
- Una serie non ha mai più di 2 date a venire (HORIZON), la prima compresa:
  anche **una data spostata da sola occupa uno dei 2 posti**.
- **Da portare nella parte B** (piccoli punti della terza rilettura):
  1. in `extend` fare `JOIN users u ON u.id = s.owner_id` e mettere
     `FOR KEY SHARE OF gr, u SKIP LOCKED`, per chiudere l'ultimo stallo
     possibile con `set_role(admin)` e con la cancellazione dell'account;
  2. aggiungere un test positivo: l'orologio supera la data 0, fa un giro e
     restano esattamente 2 date a venire;
  3. nei tipi TS `GroupRun`/`GroupOuting`, `series_id` e `series_n`
     facoltativi;
  4. l'admin che ha bloccato il creatore può fermare la serie ma non
     leggerla (GET 404): l'app deve tenerne conto.
- **A in main** (#2318, 8f8a5c49). **B1 server in main** (#2349,
  cfc90b95, 2026-12-18): `series_every_weeks` su ogni uscita (LEFT JOIN
  `FROM_RUNS`), lucchetto `FOR KEY SHARE OF gr, u SKIP LOCKED`, nit 1 e 2
  fatti; fixture `group-run-series.json` in `NOT_READ_BY_THE_APP` finché B2
  non lo legge (togliere la riga in B2).
- **B2 app** (dietro `GROUP_SERIES_ON` spento), lista approvata dal
  Coordinatore il 2026-12-17: nuovi `groupRuns/groupSeriesOn.ts`,
  `groupRuns/groupSeries.ts` (+ test), `groupRuns/RepeatChoice.tsx` (+ test),
  `packages/shared-types/test/groupSeries.test.ts`; poi
  `shared-types/src/index.ts` (nit 3: `series_id`, `series_n`,
  `series_every_weeks` facoltativi + tipi della serie), `GroupRunForm.tsx`,
  `GroupRunPage.tsx` (404 della serie = pagina com'è oggi, con test),
  `GroupRunsRow.tsx`, `groups/GroupOutings.tsx`, `groupRunsApi.ts` (tutti +
  test), `api/fixtureContract.test.ts` (togliere `group-run-series`), i18n
  it/de/fr/es con i soli testi approvati. **Ordine**: dopo 612 B su
  `GroupRunPage.tsx` e i18n: partire da main quando 612 B è entrata. Nessun
  testo nuovo senza dirlo al Coordinatore.

- **B2 app in main** (#2420, `2f83e516`, 2026-12-22), `GROUP_SERIES_ON`
  **spento** (`groupRuns/groupSeriesOn.ts`): spenta, modulo, pagina e schede
  sono come prima e l'app non chiama `/group-run-series`. Che cosa c'è:
  - `groupSeries.ts`: le quattro rotte lette senza fidarsi della risposta,
    `repeatLine` («Every Tuesday · 19:00» nell'ora del telefono),
    `mayRepeat` (admin e co-admin), i due limiti del server detti nella
    lingua dell'app (`seriesLimit`, per confronto col messaggio inglese);
  - `RepeatChoice.tsx`: «Repeats» e le domande «Which dates?» e «Stop
    repeating» (un `Alert`, come «New outing»);
  - `GroupRunForm`: «Repeats» solo a chi guida il gruppo (`me` del gruppo);
    `mode.series` = «This and the next dates» (`PUT` alla serie);
  - `GroupRunPage`: la riga del ritmo; «Edit» chiede «Which dates?» solo
    con `may_change`, «Cancel» solo con `may_stop`; «This and the next
    dates» annullato = conferma «Stop repeating» e `DELETE` con
    `from_group_run_id`; serie non leggibile (404) = pagina com'è oggi;
  - `GroupRunsRow`: la riga del ritmo sulla scheda (la sola prossima data
    nel Feed la dà già il server).
  Scelte dell'agente su delega: `groups/GroupOutings.tsx` **non toccato**
  (il ruolo arriva già col gruppo passato al modulo); i test nuovi stanno
  in file nuovi (`*Series.test.tsx`) con l'interruttore acceso da un mock;
  la riga del ritmo usa giorno e ora della regola solo se il fuso del
  telefono è quello della serie, altrimenti quelli della data; una data
  finita o annullata non mostra la riga; «Never» c'era già fra le
  traduzioni (9 chiavi nuove, blocco «TASK-610 B2» dopo `TASK-592 E1`).
- **Che cosa resta** (non di questa sessione):
  1. l'OTA con la B2 (sì dell'utente al Coordinatore): spenta, non cambia
     niente di visibile;
  2. la prova sul telefono con l'interruttore acceso in una build di prova,
     da admin di un gruppo: creare «Every week», vedere le 2 date nel gruppo
     e 1 nel Feed, «Edit» → «This and the next dates» (cambia l'ora),
     «Cancel» → «Only this date», poi «Cancel» → «This and the next dates»
     → «Stop repeating»; da membro: nessun «Repeats», «I'm going» per data;
     guardare che su iPhone e Android la seconda domanda si apra dopo la
     prima (due `Alert` di fila);
  3. **C — accensione**: `GROUP_SERIES_ON = true` (+ il suo test), col sì
     dell'utente; poi `GRUPPI.md` §13 e `API.md` nel lotto docs.
  Sbloccati da B2 in `main`: 626 B, 632 A, 616 B (lavorano su `groupRuns/`).

## Fuori da questa versione

Il ritmo mensile (se D2 resta così); «vengo sempre» a tutte le date;
eccezioni scritte in anticipo («salta il 24/12»: si annulla la sola data);
serie di uscite fuori da un gruppo (le corse di gruppo di TASK-309);
«Add to calendar» (modulo nativo).
