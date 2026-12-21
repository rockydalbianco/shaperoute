# TASK-632 — «On my way»: chi sta arrivando il giorno dell'uscita

**Stato**: In corso · parte 0 (solo documenti) chiusa il 2026-12-21: le sei
scelte dell'utente, i testi e la frase della privacy approvati sono scritti
qui; prossimo: la parte A (server, migrazione 0130) dopo TASK-610 B2,
TASK-612 B, TASK-616 B e TASK-626 A in `main` e col via del Coordinatore
sulla lista dei file; prima di armare A il Coordinatore fa una rilettura
indipendente (strada nuova del server).
**Fase**: 5 · **Branch**: `docs/TASK-632-part-0` (spinto senza PR, nel lotto
del Coordinatore)
**ADR**: ADR-0480 (accettata il 2026-12-21; numero dal Coordinatore, fork 7,
2026-12-21) · **Migrazione**: `0130_group_run_arrivals.sql` per la
parte A, solo additiva (riservata dal Coordinatore, 2026-12-21)
**Rimanda a**: TASK-309 (le corse di gruppo, `EVENTI.md` §6, §8), TASK-495 /
ADR-0402 (gruppi e uscite di gruppo, `GRUPPI.md` §6, §8, §11, §13), TASK-610,
TASK-612, TASK-616, TASK-626 (stessi file dell'uscita, vengono prima).
**Da tenere separato da**: TASK-597 (il controllo di sicurezza di chi esce
da solo: lì «in ritardo» è il rientro mancato che avvisa i contatti, con la
posizione) e TASK-592 (la mappa Live col «Tifo»: lì c'è la posizione). Qui
**nessuna posizione**, nessun avviso automatico, nessun contatto esterno.

## Obiettivo

Il giorno di un'uscita, poco prima dell'inizio, chi va dice con un tocco
**«On my way»**, **«Running late · 10 min»** o **«I'm here»**; accanto al
suo nome, nell'elenco di chi va, compare lo stato. L'organizzatore riceve
una push **solo per «Running late»**: sa se aspettare senza leggere venti
messaggi. Lo stato lo scrive la persona, mai il telefono da solo: nessuna
posizione, nessun «arrivato» calcolato.

## Da dove viene

Lo studio del 2026-12-21 sui tre filoni (item 5, «Gruppi — «Sto arrivando»
il giorno dell'uscita»); l'utente il 2026-12-21: «Sì, tutte». Sessione
avviata da Pompo (local_bc1a9101).

**Perché**: è il messaggio più scritto la mattina di un'uscita (lo usano
perfino i test della chat, `groups/GroupChat.test.tsx`), e una corsa di
gruppo senza gruppo (TASK-309) non ha una chat dove scriverlo.

**Doppioni** (ricontrollati il 2026-12-21 su `origin/main` 1da12ea0): nel
codice «on my way», «running late», «I'm here» solo come testo di prova dei
test della chat; nessuna stringa nelle traduzioni dell'app; nessuno stato su
`group_run_going`. Nei task file «in ritardo» è solo il controllo di
sicurezza di TASK-597 (un'altra cosa, vedi sopra). Nessuna PR né branch
«TASK-632», «on my way», «running late». `GRUPPI.md` §13 non lo nomina; ne
tiene fuori le statistiche di gruppo, quindi niente «chi arriva tardi di
solito».

## Cosa vede l'utente (proposta, da confermare con le domande)

- Sulla pagina dell'uscita, **sotto l'elenco di chi va**, per chi va
  (organizzatore compreso) e solo **da 60 minuti prima dell'inizio a 30
  minuti dopo**: tre bottoni **«On my way»**, **«Running late»**, **«I'm
  here»**. «Running late» chiede quanto: **5, 10, 15, 30 min** (partenza
  10).
- Accanto al nome di chi va, nell'elenco: «On my way», «Late · 10 min»,
  «Here». Lo vede solo chi va (organizzatore compreso).
- Sul proprio stato, «Clear» per toglierlo.
- L'organizzatore riceve la push «{name} is running late for {title}: about
  {count} min.»; nessuna push per «On my way» né per «I'm here».
- Fuori dalla finestra i bottoni e gli stati non ci sono; la pagina è
  identica a oggi.

## Come funziona oggi (da riusare)

- **Le uscite e le corse di gruppo**: `group_runs` (0032, 0090, 0126),
  `group_id` (NULL per le corse di gruppo di TASK-309), `starts_at`,
  `cancelled_at`, `hidden_at`; `status_of` → upcoming/started/over/cancelled,
  `OVER_AFTER` = 3 h dopo l'inizio.
- **Chi va**: `group_run_going` (0032), PK `(group_run_id, user_id)`;
  **l'organizzatore va sempre e non ha riga**. `go` / `not_go` in
  `group_runs.py` (`_open_to_answer`: 422 se annullata o finita).
- **Chi vede chi**: `seen_sql` (vede l'uscita), `counted_sql` (la risposta
  conta per chi guarda: blocchi e allontanamenti), `people_sql` (volti).
  L'elenco di chi va (`run.people`) oggi lo vede chiunque veda l'uscita.
- **L'orologio**: `GroupRunClock` ogni 5 minuti (il promemoria
  `group_run_soon` un'ora prima, una volta, con `UPDATE … reminded_at IS
  NULL`).
- **Le push**: `push.py` (testi nelle cinque lingue nel server, nessun
  orario nei testi perché il server non sa il fuso; valgono l'interruttore
  «Push notifications» e i blocchi; i tipi delle uscite non vanno
  nell'email del giorno).
- **Chi lascia il gruppo o è rimosso**: `cancel_outings_of`.
- **Account cancellato**: `ON DELETE CASCADE`; copia dei dati:
  `data_copy.py`.
- **App**: `groupRuns/GroupRunPage.tsx` (l'elenco `run.people` con
  `PersonRow`, «I'm going» / «Not going»), `groupRuns/groupRunsApi.ts`.

## Il piano tecnico (scelte dell'agente su delega, da ADR)

### 1. Modello dati: una tabella nuova, non colonne su chi va

```
group_run_arrivals                              (migrazione 0130)
  group_run_id  → group_runs ON DELETE CASCADE
  user_id       → users      ON DELETE CASCADE
  state         'on_way' | 'late' | 'here'
  late_min      smallint 5|10|15|30, solo per 'late' (CHECK: altri → NULL)
  updated_at    timestamptz
  late_told_at  timestamptz NULL                 la push all'organizzatore, una volta
  PRIMARY KEY (group_run_id, user_id)
```

Una tabella a sé invece delle colonne su `group_run_going` (che lo studio
proponeva) perché **l'organizzatore non ha riga** in `group_run_going` e può
essere in ritardo anche lui; e perché si cancella intera a fine uscita
senza riscrivere le righe di chi va. Solo additiva.

- Una riga vale **solo se chi l'ha scritta va** (riga in `group_run_going`
  o è l'organizzatore): «Not going» la cancella nella stessa transazione.
- **Si cancella a fine uscita**: l'orologio (`GroupRunClock` o il suo
  gemello nel modulo nuovo) toglie le righe delle uscite cominciate da più
  di `OVER_AFTER` o annullate. Nessuno storico, nessun conto.

### 2. Rotte

- `PUT /group-runs/{id}/arrival` `{ state, late_min? }`: crea o cambia la
  propria; 422 fuori dalla finestra, se non va, se annullata; 404 se non la
  vede.
- `DELETE /group-runs/{id}/arrival`: due volte è una.
- Il corpo dell'uscita (`GET /group-runs/{id}`) porta `arrivals` **solo a
  chi va**, solo dentro la finestra: `[{ public_id, state, late_min }]` più
  `my_arrival`; a chi non va il campo manca (l'app di prima lo ignora).

### 3. La push

Un tipo nuovo `group_run_late` in `push.py`, all'organizzatore, quando
qualcuno passa a «Running late»: **una volta per persona e uscita**
(`late_told_at`, `UPDATE` condizionato come `reminded_at`). Porta `{ kind,
group_run_id }` e apre la pagina dell'uscita. Vale l'interruttore «Push
notifications», valgono i blocchi; non va nell'email del giorno; «Mute» del
gruppo non la zittisce (proposta D5).

### 4. Interruttore

`GROUP_ARRIVALS_ON` nell'app, **spento**: senza, la pagina è identica a
oggi. Le rotte del server sono nuove e innocue per l'app di prima; la push
parte solo da un `PUT`, che solo l'app accesa manda.

### 5. Le PR piccole

- **A — server**: migrazione, `group_run_arrivals.py` (nuovo: rotte,
  lettura, pulizia, push), ganci piccoli in `group_runs.py` (`not_go`,
  `cancel_outings_of`, `arrivals` nel corpo, la pulizia nell'orologio),
  `push.py` (il tipo e i testi), `data_copy.py` (una riga), `app.py` (una
  riga), test deterministici. Poi un passo del server (sì dell'utente al
  Coordinatore).
- **B — app** (spenta): tipi in `shared-types`, `groupRuns/ArrivalButtons.tsx`
  (nuovo), lo stato accanto al nome in `GroupRunPage.tsx`, `groupRunsApi.ts`,
  traduzioni.
- **C — accensione**: `GROUP_ARRIVALS_ON = true` dopo la prova sul telefono;
  la frase della privacy online **prima** dell'OTA che accende.

## File (da mandare al Coordinatore prima del codice)

A — server:
- nuovo `services/api/migrations/0130_group_run_arrivals.sql`
- nuovo `services/api/shaperoute_api/group_run_arrivals.py`
- nuovo `services/api/tests/test_group_run_arrivals.py`
- `services/api/shaperoute_api/group_runs.py` (ganci: `not_go`,
  `cancel_outings_of`, `arrivals` nel corpo, pulizia nell'orologio; dopo
  610 B2, 612 B, 616 B, 626 A)
- `services/api/shaperoute_api/push.py` (il tipo `group_run_late` e i testi)
- `services/api/shaperoute_api/app.py` (una riga: installare le rotte)
- `services/api/shaperoute_api/data_copy.py` (una riga)
- `docs/DATABASE.md`, `docs/GRUPPI.md`, `docs/EVENTI.md` — solo nel lotto
  docs

B — app:
- `packages/shared-types/src/index.ts`, nuovo test in `packages/shared-types/test/`
- nuovo `apps/mobile/src/groupRuns/ArrivalButtons.tsx` (+ test)
- `apps/mobile/src/groupRuns/GroupRunPage.tsx` (+ test, un gancio e lo stato
  accanto al nome; dopo 626 B)
- `apps/mobile/src/groupRuns/groupRunsApi.ts` (+ test)
- l'interruttore `GROUP_ARRIVALS_ON` (dove stanno gli altri dei gruppi)
- le traduzioni dell'app (file i18n delle cinque lingue)

Privacy — nel turno del Coordinatore: `apps/mobile/src/about/content/*.ts`
e `site/privacy/index.html`.

## Domande di prodotto per Luca (una per volta)

- **D1 — Quali uscite.** Proposta: **tutte le uscite con «I'm going»**: le
  uscite di un gruppo e le corse di gruppo senza gruppo (TASK-309, che non
  hanno una chat e ne hanno più bisogno).
- **D2 — La finestra.** Proposta: bottoni e stati **da 60 minuti prima a
  30 minuti dopo l'inizio** (chi è in ritardo arriva dopo l'ora); poi
  spariscono, e i dati si cancellano a fine uscita (3 h dopo l'inizio).
- **D3 — Gli stati e i minuti.** Proposta: tre stati, «On my way»,
  «Running late» con **5 / 10 / 15 / 30 min** (partenza 10), «I'm here»;
  uno solo per volta, si cambia o si toglie («Clear») quando si vuole.
  Nessun «I'm not coming» qui: c'è già «Not going».
- **D4 — Chi vede gli stati.** Proposta: **solo chi va**, organizzatore
  compreso, con i blocchi di sempre; chi vede l'uscita ma non va vede
  l'elenco come oggi, senza stati.
- **D5 — Le push.** Proposta: **solo «Running late»**, solo
  **all'organizzatore**, **una volta per persona e uscita** (se cambia da 10
  a 15 min lo vede sulla pagina); niente ore di silenzio (è l'ora prima di
  un'uscita che l'organizzatore ha scelto), «Mute» del gruppo non la
  zittisce, vale «Push notifications». Se è **l'organizzatore** in
  ritardo: lo vedono sulla pagina, nessuna push a tutti.
- **D6 — Quando sparisce.** Proposta: «Not going» → il proprio stato si
  cancella; uscita annullata → gli stati spariscono, nessuna push in più;
  uscita spostata (ora o luogo) → gli stati si cancellano; uscito dal
  gruppo o rimosso → si cancellano; fine uscita → si cancellano tutti.

Testi e frase della privacy: nella tabella a cinque colonne dopo D1–D6.

## Testi da approvare (en / it / de / fr / es)

Proposti e approvati il 2026-12-21, dopo D1–D6. Il francese col «tu» (TASK-590 B1);
«Organiser» come oggi senza genere («Organizza», «Organisiert»). Il bottone
parla in prima persona, lo stato accanto al nome in terza.

| en | it | de | fr | es |
|---|---|---|---|---|
| On my way | Sto arrivando | Bin unterwegs | J'arrive | Voy de camino |
| Running late | Sono in ritardo | Ich verspäte mich | Je suis en retard | Llego tarde |
| I'm here | Sono qui | Bin da | Je suis là | Ya estoy aquí |
| How late? | Quanto ritardo? | Wie viel später? | Combien de retard ? | ¿Cuánto retraso? |
| {count} min | {count} min | {count} Min. | {count} min | {count} min |
| On the way | In arrivo | Unterwegs | En route | De camino |
| Late · {count} min | In ritardo · {count} min | Verspätet · {count} Min. | En retard · {count} min | Con retraso · {count} min |
| Here | È qui | Ist da | Est là | Ya está |
| Clear | Togli | Entfernen | Retirer | Quitar |
| Starting soon: let the others know. | Si parte tra poco: fallo sapere agli altri. | Gleich geht's los: sag den anderen Bescheid. | Ça commence bientôt : préviens les autres. | Empieza pronto: avisa a los demás. |
| Only people going see this. | Lo vede solo chi va. | Das sehen nur die, die dabei sind. | Seules les personnes qui y vont le voient. | Solo lo ve quien va. |
| The organiser gets a notification. | Chi organizza riceve una notifica. | Wer organisiert, bekommt eine Mitteilung. | La personne qui organise reçoit une notification. | Quien organiza recibe una notificación. |
| *(push)* {name} is running late for {title}: about {count} min. | {name} è in ritardo per {title}: circa {count} min. | {name} verspätet sich bei {title}: etwa {count} Min. | {name} est en retard pour {title} : environ {count} min. | {name} llega tarde a {title}: unos {count} min. |

Dove vanno: i tre bottoni sotto l'elenco di chi va, con sopra «Starting
soon: let the others know.» e sotto «Only people going see this.»;
«Running late» apre «How late?» con i quattro «{count} min»; «The
organiser gets a notification.» è il suggerimento d'accessibilità di
«Running late» e la riga sotto i minuti (non per l'organizzatore). Accanto
ai nomi: «On the way», «Late · {count} min», «Here». «Clear» sul proprio
stato.

## Privacy (frase da approvare, nel turno privacy del Coordinatore)

Un paragrafo nuovo della sezione dei gruppi dell'informativa (dopo i
passaggi in auto di TASK-626, o dopo «Who was there» se 626 non è ancora
online), nelle cinque lingue, online **prima** dell'OTA che accende (parte
C), in una PR a parte nel turno privacy del Coordinatore. Vale anche per le
corse di gruppo senza gruppo (D1): dice «group outing or group run».

- **en**: On the day of a group outing or group run you are going to, you
  can say that you are on your way, running late or there. Only the people
  going see it, and the organiser gets a notification if you are running
  late; we never use your location for it. We delete it when the outing
  ends, when it is moved or cancelled, when you stop going, when you leave
  the group and when you delete your account.
- **it**: Il giorno di un'uscita o di una corsa di gruppo a cui vai, puoi
  dire che stai arrivando, che sei in ritardo o che sei arrivato. Lo vede
  solo chi ci va, e chi organizza riceve una notifica se sei in ritardo;
  non usiamo mai la tua posizione. Lo cancelliamo quando l'uscita finisce,
  quando viene spostata o annullata, quando non ci vai più, quando esci dal
  gruppo e quando elimini l'account.
- **de**: Am Tag eines Gruppenausflugs oder Gruppenlaufs, zu dem du gehst,
  kannst du sagen, dass du unterwegs bist, dich verspätest oder schon da
  bist. Das sehen nur die, die dabei sind, und wer organisiert, bekommt
  eine Mitteilung, wenn du dich verspätest; deinen Standort verwenden wir
  dafür nie. Wir löschen es, wenn der Ausflug endet, verschoben oder
  abgesagt wird, wenn du nicht mehr dabei bist, wenn du die Gruppe
  verlässt und wenn du dein Konto löschst.
- **fr**: Le jour d'une sortie ou d'une course de groupe à laquelle tu vas,
  tu peux dire que tu arrives, que tu es en retard ou que tu es là. Seules
  les personnes qui y vont le voient, et la personne qui organise reçoit
  une notification si tu es en retard ; nous n'utilisons jamais ta
  position pour cela. Nous l'effaçons quand la sortie se termine, quand
  elle est déplacée ou annulée, quand tu n'y vas plus, quand tu quittes le
  groupe et quand tu supprimes ton compte.
- **es**: El día de una salida o carrera de grupo a la que vas, puedes
  decir que vas de camino, que llegas tarde o que ya estás. Solo lo ve
  quien va, y quien organiza recibe una notificación si llegas tarde;
  nunca usamos tu ubicación para ello. Lo borramos cuando la salida
  termina, cuando se cambia o se cancela, cuando dejas de ir, cuando sales
  del grupo y cuando eliminas tu cuenta.

## Risposte dell'utente

(Una per volta; qui la risposta con la data, poi l'ADR.)

- **D1 — Quali uscite** (2026-12-21, «Sì, tutte»): «On my way» c'è in
  **tutte le uscite con «I'm going»**: le uscite di un gruppo (`group_id`
  non NULL, TASK-495) e le corse di gruppo senza gruppo (TASK-309, `group_id`
  NULL), con o senza percorso. Il server non filtra per `group_id`.
- **D2 — La finestra** (2026-12-21, «Sì, così»): bottoni e stati ci sono
  **da 60 minuti prima dell'inizio a 30 minuti dopo** (`starts_at − 60 min ≤
  adesso < starts_at + 30 min`); fuori, il `PUT` risponde 422 e il corpo non
  porta `arrivals`. Le righe si cancellano a fine uscita (`OVER_AFTER`, 3 h
  dopo l'inizio) dall'orologio. Un'uscita creata a meno di un'ora
  dall'inizio apre subito la finestra.
- **D3 — Gli stati e i minuti** (2026-12-21, «Sì, così»): tre stati,
  **uno solo per volta**: «On my way» (`on_way`), «Running late» (`late`)
  con **5 / 10 / 15 / 30 min** (partenza 10; `late_min` solo per `late`,
  altri valori 422), «I'm here» (`here`). Si cambia quando si vuole
  (`PUT`), «Clear» lo toglie (`DELETE`). Nessun «I'm not coming»: c'è già
  «Not going». Nessun testo libero accanto allo stato.
- **D4 — Chi vede gli stati** (2026-12-21, «Sì, solo loro»): gli stati li
  vede **solo chi va** (riga in `group_run_going` o organizzatore), con i
  blocchi e gli allontanamenti di sempre (`counted_sql`: chi è separato da
  chi guarda non c'è, né lui né il suo stato). Chi vede l'uscita ma non va
  vede l'elenco di chi va come oggi, senza stati: il corpo non porta
  `arrivals` (il campo manca).
- **D5 — Le push** (2026-12-21, «Sì, così»): un solo tipo nuovo,
  `group_run_late`, **solo per «Running late»**, **solo all'organizzatore**,
  **una volta per persona e uscita** (`late_told_at`, `UPDATE` condizionato:
  passare da 10 a 15 min o tornare a «Running late» dopo «On my way» non
  manda altro). Niente ore di silenzio; «Mute» del gruppo non la zittisce;
  valgono «Push notifications» e i blocchi; non va nell'email del giorno.
  Se in ritardo è **l'organizzatore**, nessuna push: chi va lo vede sulla
  pagina. Nessuna push per «On my way» né per «I'm here».
- **D6 — Quando sparisce** (2026-12-21, «Sì, così»): «Not going» → il
  proprio stato si cancella nella stessa transazione; uscita annullata →
  gli stati spariscono (il corpo non li porta, l'orologio li cancella),
  basta `group_run_cancelled`; uscita spostata (ora o luogo, `change`) →
  gli stati si cancellano; uscito dal gruppo o rimosso → i suoi stati nelle
  uscite del gruppo si cancellano in `cancel_outings_of`; fine uscita
  (`OVER_AFTER`) → l'orologio li cancella tutti. **Nessuna push in più** in
  nessuno di questi casi.
- **Testi e privacy** (2026-12-21, «Sì, approvo»): la tabella «Testi da
  approvare» (compreso il testo della push) e il paragrafo della privacy
  nelle cinque lingue, così come sono qui. La privacy va nel turno privacy
  del Coordinatore, online prima dell'OTA che accende (parte C).

## Fuori da questa versione

- La posizione di chi sta arrivando, il tempo d'arrivo calcolato, un «I'm
  here» automatico dal GPS: è la mappa Live (TASK-592), non le uscite.
- Statistiche dei ritardi o delle presenze (`GRUPPI.md` §13, TASK-578).
- Avvisi a contatti fuori dall'app (è TASK-597).
- Messaggi liberi accanto allo stato («parcheggio e arrivo»): si scrive in
  chat.
