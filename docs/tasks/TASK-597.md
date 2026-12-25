# TASK-597 — Il controllo di sicurezza per chi esce da solo

**Stato**: In corso — parte 0 chiusa il 2026-12-08 (solo documenti: scelte,
testi e paragrafo della privacy approvati dall'utente); prossima la parte A
**Fase**: 5 · **Branch**: `docs/TASK-597-part-0` (parte 0, senza PR: entra
col lotto di documenti del Coordinatore) · **ADR**: ADR-0463 · numeri dal
Coordinatore (fork 6, 2026-12-08)
**Estende**: TASK-424 (ADR-0352, «Share live activity») e TASK-468
(ADR-0381, la live in chat).

## Obiettivo

Dall'analisi di mercato del 2026-12-07
(`out/analisi-mercato-2026-12-07/ANALISI.md`, §4a, voce 5, «Sicurezza per
chi esce da solo»); l'utente il 2026-12-08: «Sì, i 5 rapidi», poi «Sì,
avvia la 597 e la 600».

Il link dal vivo per chi non ha l'app c'è già (TASK-424). Manca il
**controllo**: se non torno entro un'ora scelta, o resto fermo troppo a
lungo, i contatti che ho scelto vengono avvisati, con l'ultima posizione
del link dal vivo.

Alla fine deve essere vero che:

1. Alla partenza di un'attività con la mappa, chi accende il link dal vivo
   può accendere anche il **controllo di sicurezza**: un'ora di rientro e
   fino a 3 contatti.
2. Se l'ora passa senza che l'attività sia chiusa, o il telefono resta
   fermo (o muto) per 20 minuti, il telefono chiede **«Tutto ok?»**; senza
   risposta in 5 minuti i contatti ricevono l'avviso col link all'ultima
   posizione.
3. **«Sono arrivato»** o la fine dell'attività chiudono il controllo; «Sto
   bene» dopo un avviso manda ai contatti il «sta bene».
4. Il controllo lo fa il **server**: funziona anche col telefono scarico.

## Contesto da leggere

- `docs/tasks/TASK-424.md` (il link dal vivo: punti ogni 15 s, 24 h al
  massimo, il foglio del consenso a ogni link) e ADR-0352.
- `docs/tasks/TASK-468.md` (la live mandata in chat, «Send in MuW») e
  ADR-0381.
- `docs/tasks/TASK-592.md` (la mappa Live e il tifo, ADR-0456): stesso
  terreno, file in comune (sotto, «Incroci con TASK-592»).
- `docs/API.md` «Live shares»; `docs/DEPLOY.md` «Email di ritorno»
  (Resend).

## Parte 0 — Cosa c'è già e cosa manca

### Cosa c'è già (letto sul codice di `main` `e5dda647`, 2026-12-08)

- **Il link dal vivo** (`services/api/shaperoute_api/live_shares.py`,
  migrazioni 0063, 0073, 0075, 0077; `apps/mobile/src/liveShare/**`;
  `site/live/**`): `getmuw.app/live/#<token>`, il token solo dopo il `#`,
  sul server solo il suo SHA-256. Vale fino alla fine + 1 h, al massimo
  24 h; a fine o a «Stop» i punti si cancellano. Si apre **senza app e
  senza account**: chi lo riceve su WhatsApp o per SMS dal foglio di
  condivisione vede già la mappa. **Il server però non sa a chi è stato
  mandato** (il foglio di condivisione è del telefono), quindi oggi non può
  avvisare nessuno.
- **Il ritmo** (`liveSharer.ts`): un invio ogni 15 s in movimento (un punto
  ogni 5 s), ogni 60 s in pausa. Il server vede quindi sia se la persona si
  muove sia se il telefono tace.
- **Il giro di pulizia** `LiveShareSweep` ogni 5 minuti: chiude i link
  scaduti.
- **Le email** partono già dal server con Resend (`resend_email.py`,
  `away_email.py`, con `List-Unsubscribe` e la pagina per smettere);
  **le push** con Expo (`push.py`, `expo_push.py`). **Gli SMS no**: non
  c'è nessun fornitore.
- **La live in chat** («Send in MuW», TASK-468): la scheda dal vivo arriva
  a persone di MuW scelte una per una (`live_share_recipients`).

### Cosa manca

- Un elenco di **contatti di sicurezza** salvato sul server.
- Un **controllo armato** legato a una live: ora di rientro, contatti,
  stato (attivo, «Tutto ok?» chiesto, avvisati, «sta bene», chiuso).
- Un **giro del server ogni minuto** che decide quando chiedere e quando
  avvisare.
- Un **link per i contatti** che resta aperto dopo l'avviso (il token del
  link originale il server non lo conosce).
- I testi: il foglio nell'app, la push «Tutto ok?», l'email e la push ai
  contatti, il «sta bene», l'email «ti ha aggiunto».

## Scelte di prodotto dell'utente (una domanda alla volta)

1. **Chi riceve l'avviso** — **scelta dell'utente** (2026-12-08, «A: email
   + amici MuW»): fino a 3 contatti scelti da chi esce. Chi è su MuW riceve
   una push e la live in chat; chi non ha l'app un'email col link dal vivo
   e l'ultima posizione. **Niente SMS** (nessun fornitore nuovo, nessun
   costo per messaggio).
2. **Quando parte l'avviso** — **scelta dell'utente** (2026-12-08, «A: ora
   + fermo, con "Tutto ok?"»): due motivi, (a) l'attività non è chiusa
   entro l'ora di rientro scelta alla partenza, (b) fermo, o telefono muto,
   per 20 minuti. Prima il telefono chiede «Tutto ok?»; senza risposta in
   5 minuti partono gli avvisi. «Sono arrivato» chiude tutto.
3. **I testi** — **approvati dall'utente** (2026-12-08, «Sì, approvo»):
   la tabella sotto, «Testi», così com'è; de, fr, es mostrati nella PR
   dell'app.
4. **La privacy** — **approvata dall'utente** (2026-12-08, «Sì, approvo»):
   il paragrafo sotto, «Privacy», così com'è, con le etichette «Contacts»
   di Apple e Google (le aggiorna l'utente prima dell'accensione).

## Proposta

### Come funziona (per l'utente)

- **Dove si accende**: nel foglio del consenso del link dal vivo (quello
  che torna a ogni link, TASK-424 scelta 11), una sezione «Safety
  check-in» spenta di partenza: l'interruttore, «Back by» (di partenza:
  la durata stimata del percorso + 30 minuti se c'è un percorso, se no fra
  2 ore; al più 24 h, la vita del link) e i contatti.
- **I contatti**: fino a 3 per controllo, scelti da un elenco salvato
  («Safety contacts» nelle impostazioni, e dal foglio): persone di MuW
  (fra chi segui o con cui hai una chat) o un indirizzo email scritto a
  mano. **Niente rubrica del telefono**: servirebbe un permesso nativo
  nuovo (impronta iOS) e porterebbe dati di altri che non servono.
- **Quando si aggiunge un'email**, quella persona riceve **una** email
  «… ti ha aggiunto come contatto di sicurezza», con il link per non
  ricevere più queste email (vale per tutti gli account MuW).
- **Durante l'attività**: una riga «Check-in on · back by 18:30» sotto i
  numeri; un tocco apre «Sono arrivato», «+30 min» e i contatti.
- **«Tutto ok?»**: una push dal server (e, di scorta, una notifica locale
  programmata dal telefono all'ora di rientro) con due pulsanti, «I'm OK»
  (rimanda di 30 minuti, o azzera i 20 minuti da fermo) e «I've arrived»
  (chiude il controllo e il link).
- **L'avviso**: ai contatti MuW una push e la live in chat; alle email un
  messaggio col motivo, l'ora dell'ultimo segnale, il link alla posizione
  e «prova a chiamare; in pericolo chiama il numero di emergenza». Un solo
  avviso per controllo.
- **Dopo l'avviso**: il link per i contatti resta aperto finché chi è
  uscito non dice «Sto bene» (o 24 ore dopo l'avviso); «Sto bene» manda ai
  contatti «… sta bene». La fine dell'attività dopo un avviso chiede
  «Dillo ai tuoi contatti?» con «I'm OK» già pronto.
- **Dove vale**: solo le attività col link dal vivo **con la mappa**
  (corsa, bici, camminata, sci, acqua, volo…). Piscina e palestra no: non
  c'è posizione da mandare.
- **Non è un servizio di emergenza**: il foglio lo dice, e anche l'email.
  Senza rete il telefono non manda nulla: il server lo vede come «telefono
  muto» e, dopo 20 minuti, chiede e poi avvisa (meglio un avviso in più
  che uno in meno; il «Tutto ok?» filtra le pause).

### La tecnica (proposta, da decidere in ADR-0463)

- **Tabelle nuove**, nessuna colonna su `live_shares` né su `users`:
  `safety_contacts` (i contatti salvati: una persona di MuW o un'email),
  `safety_checkins` (uno per live: ora di rientro, stato, orari, il token
  dei contatti come SHA-256), `safety_checkin_contacts` (i contatti di quel
  controllo), `email_stops` (l'SHA-256 delle email che non vogliono più
  queste email).
- **Il giro del server** in un modulo nuovo (`safety_checkins.py`), ogni
  60 s, nel suo thread come `LiveShareSweep`: legge l'ultimo invio e
  l'ultimo punto di ogni controllo attivo; «fermo» = nessun punto a più di
  50 m dagli ultimi 20 minuti, «muto» = nessun invio da 20 minuti. Ogni
  passaggio di stato è un `UPDATE … WHERE state = …`: un solo avviso anche
  con due giri insieme.
- **Il link dei contatti**: all'avviso il server crea un token nuovo (il
  suo SHA-256 in `safety_checkins`) e lo mette nell'email e nella push
  (`getmuw.app/live/#c.<token>`); lo legge un endpoint nuovo, `GET
  /live/checkin`, che dà la live più il motivo e l'ultimo segnale. Finché
  il controllo è «avvisati», il link e i punti non scadono (al più 24 h
  dopo l'avviso). I contatti MuW ricevono la live in chat con
  `LiveShares.send` così com'è: `live_shares.py` non si tocca.
- **Un interruttore sul server per le email**: il nome «safety» in
  `SHAPEROUTE_EMAIL_ROUNDS` (TASK-515); senza, nessuna email a contatti
  esterni, anche con l'app accesa. Si aggiunge col sì dell'utente al
  passo del server.
- **Le email** con Resend, come `away_email.py`: chiave di idempotenza per
  controllo e contatto, `List-Unsubscribe`, testi nella lingua dell'app di
  chi è uscito; mai l'indirizzo nei log.
- **Limiti**: 3 contatti per controllo, 10 contatti salvati, al più 5
  email «ti ha aggiunto» al giorno per account, nessuna email a un
  indirizzo in `email_stops`.
- **Un interruttore dell'app, `SAFETY_CHECKIN_ON`, spento**: il codice
  entra in `main` senza comparire; si accende col sì dell'utente dopo
  privacy online ed etichette degli store aggiornate. Server prima
  dell'app.

### Le parti (una PR ciascuna; liste previste, da rileggere sul codice e mandare al Coordinatore prima del codice)

I file nuovi sono preferiti a quelli esistenti (un file nuovo non ha
padroni). I nomi vengono da `main` `e5dda647` (2026-12-08).

- **A — Server: contatti, controllo, giro, email e push.** Lista esatta,
  riletta sul codice di `main` `e5dda647` e su #2211 (592 A) il
  2026-12-08, per il via del Coordinatore. Si parte da `main` dopo «#2211
  in main»; si unisce dopo la 0114 di TASK-596 A (se no, scambio dei
  numeri col Coordinatore prima del push).

  Nuovi:

  ```
  services/api/migrations/0115_safety_checkins.sql      safety_contacts, safety_checkins (FK live_shares ON DELETE CASCADE), safety_checkin_contacts, email_stops
  services/api/shaperoute_api/safety_checkins.py        regole, endpoint, giro ogni 60 s (thread come LiveShareSweep), install_safety_checkins
  services/api/shaperoute_api/safety_email.py           le email ai contatti (avviso, «sta bene», «ti ha aggiunto»), testi en/it/de/fr/es, /safety-email/stop
  services/api/tests/test_safety_checkins.py
  services/api/tests/test_safety_email.py
  packages/shared-types/src/safetyCheckin.ts
  packages/shared-types/test/safetyCheckin.test.ts
  packages/shared-types/fixtures/safety-contact-request.json
  packages/shared-types/fixtures/safety-contacts.json
  packages/shared-types/fixtures/safety-checkin-request.json
  packages/shared-types/fixtures/safety-checkin.json
  packages/shared-types/fixtures/safety-live-view.json
  packages/shared-types/fixtures/safety-push-data.json
  ```

  Esistenti, con le righe previste:

  ```
  services/api/shaperoute_api/push.py          Kind +3 («safety_check», «safety_alert», «safety_ok»); TEXTS +3 × 5 lingue; un campo
                                               `time` in PushEvent e `{time}` in text_of; data_of apre la live (~45 righe; a turno, 592 B lo chiederà)
  services/api/shaperoute_api/notification_list.py   «safety_check» fuori da BELL_KINDS (1 riga + commento)
  services/api/shaperoute_api/app.py           import + install_safety_checkins dopo install_live_shares (3 righe; a turno, dopo #2211)
  services/api/shaperoute_api/__main__.py      safety_round = only_named("safety", rounds, away_setup) e install_safety_email (~8 righe)
  services/api/shaperoute_api/email_rounds.py  "safety" in Round + docstring (~4 righe): le email ai contatti esterni restano spente
                                               sul server finché SHAPEROUTE_EMAIL_ROUNDS non le nomina, col sì dell'utente al passo
  services/api/shaperoute_api/access.py        "/live/checkin" e "/safety-email/stop" in OPEN_PATHS + commento (~4 righe)
  services/api/shaperoute_api/data_copy.py     ("safety_contacts","owner_id"): own, ("safety_contacts","contact_user_id"): other,
                                               ("safety_checkin_contacts","contact_user_id"): other (3 righe; dopo #2211)
  services/api/tests/test_push.py              i tre tipi nuovi, i testi in 5 lingue
  services/api/tests/test_email_rounds.py      il nome «safety»
  services/api/tests/test_access.py            i due percorsi aperti
  packages/shared-types/src/index.ts           1 riga di export (dopo quella di liveMap.ts di #2211)
  deploy/backup.sh                             --exclude-table-data=safety_checkins e =safety_checkin_contacts + commento (file del
                                               Coordinatore; senza le live non si ripristinerebbero)
  docs/API.md, docs/DATABASE.md, docs/DEPLOY.md («Email di ritorno»: il nome «safety»)
  ```

  **Non toccati da A**: `live_shares.py` e `test_live_shares.py`. Il link
  dei contatti ha un endpoint suo (`GET /live/checkin?t=&after=`, in
  `safety_checkins.py`, con `_view`, il limitatore e `VIEW_HEADERS` di
  `live_shares.py` importati); la scadenza tenuta aperta dopo l'avviso è un
  `UPDATE live_shares SET expires_at` del giro; la live in chat ai
  contatti MuW passa da `LiveShares.send(…)` così com'è.

  Endpoint (con l'account, tranne gli ultimi due): `GET`, `POST`, `DELETE
  /me/safety-contacts`; `PUT /me/live-shares/{id}/checkin` (accende: ora,
  scarto UTC del telefono, contatti), `POST …/checkin/ok` («Sto bene» /
  «+30 min»), `DELETE …/checkin` («Sono arrivato»; anche la fine o lo stop
  della live lo chiudono); `GET /live/checkin?t=&after=` (la pagina dal vivo
  aperta dall'avviso: la live più motivo, ultimo segnale e stato);
  `GET`/`POST /safety-email/stop` (la pagina «non mandarmi più», servita
  dall'API come quella di `away_email.py`).

  Gli orari nei testi sono nell'ora del telefono di chi è uscito (lo scarto
  UTC mandato all'accensione): i contatti di solito stanno nello stesso
  fuso.

- **B — Sito: la pagina dal vivo aperta dall'avviso.**

  ```
  site/live/view.js, live.js, texts.js               (il link `#c.<token>` chiede GET /live/checkin; la riga «… non ha ancora chiuso l'attività · ultimo segnale alle …», poi «sta bene»)
  ```

  La pagina «non mandarmi più» la serve l'API (parte A): nessuna cartella
  nuova sul sito.

- **C — App: il foglio, i contatti, la riga, «Tutto ok?».**

  ```
  apps/mobile/src/safetyCheckin/**                   (nuovo: sezione del foglio, elenco contatti, riga, api, azioni della notifica, test)
  apps/mobile/src/settings/SafetyContactsSetting.tsx (nuovo)
  apps/mobile/src/liveShare/LiveShareButton.tsx      (la sezione nel foglio del consenso)
  apps/mobile/src/screens/RunDashboard.tsx           (la riga sotto i numeri; da rileggere, anche TASK-592 E)
  apps/mobile/src/notifications/notificationTap.ts   (le due azioni di «Tutto ok?»)
  apps/mobile/App.tsx                                (a turno, dal Coordinatore)
  apps/mobile/src/i18n/{it,de,fr,es}.ts              (in fondo alle tabelle)
  docs/UI.md
  ```

  Le categorie di notifica coi pulsanti sono API JS di
  `expo-notifications`: niente cambio nativo atteso (da verificare con
  l'impronta prima della PR).

- **D — Privacy e accensione.** `apps/mobile/src/about/content/{en,it,de,es,fr}.ts`,
  `site/privacy/**` (rigenerato), i loro test: il paragrafo approvato
  entra con la sua PR, a turno dal Coordinatore. Poi l'interruttore
  `SAFETY_CHECKIN_ON` e il nome «safety» in `SHAPEROUTE_EMAIL_ROUNDS` sul
  server, ognuno col sì dell'utente.

  **Da fare a mano (l'utente, non una PR)**: la voce «Contacts» in App
  Store Connect (App Privacy: collegata all'utente, «App Functionality»,
  nessun tracciamento) e in Play Console (Data safety: «Contacts»
  raccolta, non condivisa), prima dell'accensione.

**Ordine**: A → B → C, D prima dell'accensione. Server (passo del
Coordinatore, sì dell'utente) prima dell'OTA dell'app.

### Incroci con TASK-592 (mappa Live e tifo, ADR-0456)

TASK-592 lascia a questo task `live_shares.py` e `site/live/**` (la sua
parte A li dichiara «occupati, non toccati»); la parte A di questo task
alla fine non tocca `live_shares.py`. In comune, da fare a turno:

- `services/api/shaperoute_api/push.py` e `app.py` (592 B e C);
- `services/api/shaperoute_api/data_copy.py`, `packages/shared-types/src/index.ts`,
  `docs/API.md`, `docs/DATABASE.md`, `deploy/backup.sh` (592 A, #2211);
- `apps/mobile/App.tsx`, le tabelle `i18n`, `notifications/` (592 D/E);
- `apps/mobile/src/screens/RunDashboard.tsx` (592 E, la riga del tifo):
  le due righe stanno una sotto l'altra, chi arriva secondo unisce `main`;
- i file della privacy (592 G).

Nessuna modifica a file di TASK-592 in questa parte 0.

### Criteri di accettazione (da coprire coi test, parte A)

- Senza ora di rientro passata e con punti che si muovono: nessuna push,
  nessuna email.
- Ora di rientro passata: una push «Tutto ok?» al proprietario; dopo 5
  minuti senza risposta, un avviso per contatto, uno solo anche con due
  giri insieme.
- 20 minuti senza punti oltre 50 m, o senza invii: stesso percorso.
- «Sto bene» prima dell'avviso: nessun avviso; dopo: un «sta bene» per
  contatto.
- Fine della live o «Sono arrivato»: controllo chiuso, nessun avviso dopo.
- Un indirizzo in `email_stops` non riceve nulla; un contatto MuW che ha
  bloccato o è stato bloccato non riceve nulla (`404` alla scelta).
- Il token dei contatti apre `GET /live/checkin` e solo quella live;
  24 h dopo l'avviso, o a live cancellata, risponde come un link scaduto.
- Senza «safety» in `SHAPEROUTE_EMAIL_ROUNDS` nessuna email parte; le push
  ai contatti MuW sì.
- Nessun indirizzo email nei log.

### Testi — **approvati dall'utente il 2026-12-08** («Sì, approvo»)

Nell'app (en / it; de, fr, es nella PR dell'app, mostrati all'utente):

| Dove | en | it |
|---|---|---|
| Sezione del foglio | Safety check-in | Controllo di sicurezza |
| Sotto l'interruttore | If you're not back in time, or you don't move for 20 minutes, we'll warn your contacts. | Se non torni in tempo, o non ti muovi per 20 minuti, avvisiamo i tuoi contatti. |
| Ora | Back by | Rientro entro le |
| Contatti | Safety contacts | Contatti di sicurezza |
| Aggiungere | Add a contact | Aggiungi un contatto |
| Da MuW / email | From MuW · Email address | Da MuW · Indirizzo email |
| Limite | Up to 3 contacts | Fino a 3 contatti |
| Avvertenza | MuW is not an emergency service. If you're in danger, call your local emergency number. | MuW non è un servizio di emergenza. Se sei in pericolo, chiama il 112. |
| Riga durante l'attività | Check-in on · back by {time} | Controllo attivo · rientro entro le {time} |
| Push «ora» | Are you OK? It's past {time}, your back-by time. If you don't answer within 5 minutes, we'll warn your contacts. | Tutto ok? Sono passate le {time}, l'ora di rientro. Se non rispondi entro 5 minuti avvisiamo i tuoi contatti. |
| Push «fermo» | Are you OK? You haven't moved for 20 minutes. If you don't answer within 5 minutes, we'll warn your contacts. | Tutto ok? Non ti muovi da 20 minuti. Se non rispondi entro 5 minuti avvisiamo i tuoi contatti. |
| Pulsanti | I'm OK · I've arrived · +30 min | Sto bene · Sono arrivato · +30 min |
| Dopo l'avviso | Your contacts have been warned. Tap «I'm OK» to tell them you're fine. | I tuoi contatti sono stati avvisati. Tocca «Sto bene» per dire loro che va tutto bene. |

Ai contatti (email e push; lingua dell'app di chi è uscito):

| Cosa | en | it |
|---|---|---|
| Oggetto | Check on {name} | Controlla come sta {name} |
| Motivo «ora» | {name} planned to be back by {time} and hasn't ended their activity ({sport}) yet. | {name} doveva rientrare entro le {time} e non ha ancora chiuso l'attività ({sport}). |
| Motivo «fermo» | {name}'s phone hasn't moved, or sent a signal, since {lastTime}, and {name} didn't answer «Are you OK?». | Il telefono di {name} è fermo, o non manda segnale, dalle {lastTime}, e {name} non ha risposto a «Tutto ok?». |
| Link | See the last position (at {lastTime}) | Guarda l'ultima posizione (alle {lastTime}) |
| Cosa fare | Try calling {name}. If you think they're in danger, call the emergency number. | Prova a chiamare {name}. Se pensi che sia in pericolo, chiama il 112. |
| «Sta bene» | {name} is OK: they answered «I'm OK» at {time}. | {name} sta bene: ha risposto «Sto bene» alle {time}. |
| «Ti ha aggiunto» (oggetto) | {name} added you as a safety contact on MuW | {name} ti ha aggiunto come contatto di sicurezza su MuW |
| «Ti ha aggiunto» (testo) | If {name} isn't back from an activity in time, MuW will email you a link to their last position. You don't need the app. | Se {name} non torna in tempo da un'attività, MuW ti manda un'email col link alla sua ultima posizione. Non serve l'app. |
| Smettere | Don't send me these emails | Non mandarmi più queste email |

Il 112 nel testo italiano; in inglese «your local emergency number»
(l'app è anche fuori dall'Europa). I testi evitano il genere di chi è
uscito («non ti muovi», «il telefono è fermo»).

### Privacy — **paragrafo approvato dall'utente il 2026-12-08** («Sì, approvo»)

- È la prima volta che MuW tiene **dati di persone che non sono utenti**
  (l'email dei contatti): va detto cosa si tiene, per quanto, e che la
  persona è avvisata e può dire di no.
- Paragrafo nuovo «Safety check-in» nella sezione «Sharing live» della
  privacy dell'app e del sito:

  > **Safety check-in.** It is off until you turn it on for an activity.
  > You choose a back-by time and up to 3 contacts: people on MuW, or email
  > addresses you type. MuW keeps your saved contacts until you remove them
  > or delete your account. When you add an email address, MuW sends that
  > person one email to tell them, with a link to never receive these
  > emails again; MuW then keeps only a coded form of that address, to
  > respect the choice. If you aren't back in time, or your phone doesn't
  > move or send a signal for 20 minutes, MuW asks «Are you OK?»; if you
  > don't answer within 5 minutes, it sends your contacts the reason and a
  > link to your live position. That link works until you say you are OK,
  > or for 24 hours. The record of the check-in is deleted with the live
  > link. MuW is not an emergency service: without network or battery the
  > warning can be late or not arrive.

  > **Controllo di sicurezza.** È spento finché non lo accendi per
  > un'attività. Scegli un'ora di rientro e fino a 3 contatti: persone su
  > MuW, o indirizzi email che scrivi tu. MuW tiene i contatti salvati
  > finché non li togli o non cancelli l'account. Quando aggiungi un
  > indirizzo email, MuW manda a quella persona un'email per dirglielo, con
  > un link per non ricevere mai più queste email; da quel momento MuW
  > tiene solo una forma cifrata di quell'indirizzo, per rispettare la
  > scelta. Se non torni in tempo, o il telefono non si muove o non manda
  > segnale per 20 minuti, MuW chiede «Tutto ok?»; se non rispondi entro 5
  > minuti, manda ai tuoi contatti il motivo e un link alla tua posizione
  > dal vivo. Quel link vale finché non dici che stai bene, o per 24 ore.
  > I dati del controllo si cancellano insieme al link dal vivo. MuW non è
  > un servizio di emergenza: senza rete o batteria l'avviso può arrivare
  > tardi o non arrivare.

- **App Privacy (Apple)**: nuova voce **«Contacts»** (collegata
  all'utente, «App Functionality», nessun tracciamento). «Precise
  Location» c'è già.
- **Data safety (Google)**: nuova voce **«Contacts»**, raccolta, non
  condivisa (Resend è un fornitore di servizio), obbligatoria solo per chi
  accende il controllo. Da rileggere col Coordinatore (`DEPLOY.md` G.7).
- Le etichette le aggiorna l'utente, col suo sì, prima dell'accensione.

## Rischi

- **Falsi allarmi** (pause lunghe, zone senza rete in montagna): il
  «Tutto ok?» e il «+30 min» li filtrano; l'email dice «prova a chiamare»,
  non «è in pericolo».
- **Falsa sicurezza**: senza rete o batteria l'avviso può non partire o
  partire tardi; il foglio, l'email e la privacy lo dicono.
- **Abuso delle email** (MuW usato per scrivere a sconosciuti): 3 contatti
  per controllo, 10 salvati, 5 email «ti ha aggiunto» al giorno,
  `email_stops` per sempre.
- **Dati di non utenti**: solo l'indirizzo, niente rubrica; avviso alla
  persona aggiunta; via con l'account.
- **Il giro del server fermo** (deploy, riavvio): al riavvio il giro
  riprende dai tempi salvati, non da zero.

## File toccati

Parte 0:

```
docs/tasks/TASK-597.md   (nuovo)
docs/DECISIONS.md        (ADR-0463: voce e riga dell'indice)
docs/STATUS.md           (la voce del task)
docs/INDEX.md            (una riga)
```

Le liste delle parti A–D sono sopra («Le parti»): ognuna si rilegge sul
codice e va al Coordinatore prima del codice.

## Fuori scope

- SMS (scelta 1 dell'utente) e la rubrica del telefono.
- Piscina e palestra (nessuna posizione da mandare).
- L'Apple Watch («Tutto ok?» sul polso): un seguito, al taglio nativo.
- Il rilevamento di una caduta dai sensori.
- La mappa Live e il tifo (TASK-592).
- Qualunque codice, migrazione o prova in questa parte.

## Avanzamento

- 2026-12-08: numeri dal Coordinatore (fork 6, via Pompo); letti il link
  dal vivo, il ritmo degli invii, email e push del server, TASK-592.
  Scelte 1 e 2 prese dall'utente. Numero della migrazione chiesto al
  Coordinatore (0113 è di TASK-592 A).
- 2026-12-08: testi approvati («Sì, approvo»), paragrafo della privacy
  approvato («Sì, approvo»): la parte 0 non ha più domande aperte.
  ADR-0463, voce in `STATUS.md` e riga in `INDEX.md` scritti; branch e
  commit mandati al Coordinatore per il lotto di documenti.
- 2026-12-08: il Coordinatore riserva la migrazione 0115; lista esatta
  della parte A riletta sul codice e su #2211, scritta sopra e mandata al
  Coordinatore. `live_shares.py` resta fuori da A (endpoint nuovo
  `/live/checkin`); interruttore delle email sul server (`safety`); le
  etichette degli store «da fare a mano» dall'utente.
- **Da dove riparte la parte A**: aspettare il via del Coordinatore sulla
  lista qui sopra e «#2211 in main», poi un branch da `main`. Migrazione
  0115 (riservata il 2026-12-08): se A è pronta prima che la 0114 di
  TASK-596 sia in `main`, decidere col Coordinatore lo scambio prima del
  push. `push.py` e `app.py` a turno. Server prima dell'app.
- 2026-12-08/09: parte A divisa in A1 (tabelle, API, giro, push; nessuna
  email) e A2 (email), approvato dal Coordinatore. A1 = PR #2231. Testi
  push de/es/fr approvati dall'utente («Sì, approvo»). La lettura di
  sicurezza indipendente del Coordinatore ha trovato F1–F9, corretti in
  #2231 prima del merge: il link dei contatti si chiude a «Sto bene», a
  «Sono arrivato» e a fine live (scadenza rimessa, accesso tolto); un
  controllo avvisato non si riarma; nessun avviso a live finita nel
  frattempo; contatti solo fra chi si segue o con cui si scrive (come
  nel testo approvato), senza chi ha un blocco di mezzo; un avviso
  fermato a metà si rimanda. F8 (il 422 per un indirizzo che ha detto
  basta rivela la scelta altrui) va in A2: accettare in silenzio e non
  spedire.

### Domande per l'utente prima della parte C (l'app), non prima

Dalla lettura di sicurezza di #2231. Una alla volta, ciascuna con la sua
proposta:

1. **Un contatto MuW accetta prima di essere avvisato?** Oggi una persona
   che segui può diventare tuo contatto senza saperlo: se A segue B
   (profilo pubblico), lo aggiunge e arma un rientro fra un minuto, B
   riceve «Controlla A» senza aver mai detto sì. Proposta: **il contatto
   accetta una volta** (una richiesta in app, come quella per seguire);
   finché non accetta, non viene avvisato e l'app lo mostra «in attesa».
2. **Push spente**: chi ha spento le notifiche (`notify_push`) non riceve
   «Tutto ok?», ma i contatti vengono avvisati lo stesso 5 minuti dopo.
   Proposta: **armare il controllo chiede di accendere le notifiche**, e
   se restano spente l'app lo dice chiaro («Non potremo chiederti se va
   tutto bene: avviseremo i tuoi contatti direttamente»).
3. **«Sta bene» che può non arrivare** (dalla seconda lettura di
   sicurezza, nota 7): (a) se l'attività finisce dopo un avviso e il giro
   chiude il controllo, un «Sto bene» detto dopo non arriva più ai
   contatti; (b) un «Sto bene» detto proprio mentre l'avviso parte manda
   «sta bene» a contatti che l'avviso non l'hanno ricevuto; (c) dopo «Sto
   bene» il contatto MuW non vede più la live e i tre avvisi non stanno
   nel campanello: senza la push, nell'app nulla gli dice «sta bene».
   Proposta: **«sta bene» sempre recapitato** (anche dopo la fine
   dell'attività), **solo a chi ha ricevuto l'avviso**, e **avviso e «sta
   bene» anche nel campanello** dei contatti.
   Dalla terza lettura (D5): oggi «sta bene» parte una volta sola, senza
   riprovare se la push non parte; la stessa proposta lo fa riprovare come
   l'avviso.

4. **Un tetto agli avvisi per indirizzo** (revisione di #2265, E3): oggi
   un account può mandare fino a 20 «Controlla come sta…» al giorno allo
   stesso indirizzo (una live alla volta), e chi riceve non ha mai detto
   sì. Proposta: **l'«accetta una volta» della domanda 1 vale anche per
   le email** (il primo «ti ha aggiunto» chiede «Va bene»; finché non
   risponde, gli avvisi non partono), più un tetto di 3 avvisi al giorno
   per indirizzo.
5. **Un contatto che poi ferma le email** (revisione di #2265, E5): chi
   esce continua a vederlo tra i contatti e crede che verrà avvisato.
   Proposta: l'app lo mostra **«non riceve più le email»** nella lista e
   nel foglio del controllo, e non lo conta fra i 3.

### Risposte dell'utente alle domande prima della parte C (2026-12-12)

Sei domande, una alla volta (le 1–5 qui sopra, più il testo di «Sono
arrivato» e le 24 ore della A3), tutte con la proposta:

1. **Il contatto accetta una volta** — «Sì, accetta una volta». Una
   persona di MuW o un indirizzo email dice «Va bene» una volta (in app; o
   nell'email «ti ha aggiunto») prima di poter essere avvisato; finché non
   accetta, l'app di chi esce lo mostra «in attesa» e non lo avvisa. Al
   più 3 avvisi al giorno per indirizzo.
2. **Notifiche spente** — «Sì, servono le notifiche». Il controllo si
   accende solo con le notifiche di MuW accese; se sono spente il foglio
   dice «Accendi le notifiche: ti chiediamo «Tutto ok?» prima di avvisare
   i tuoi contatti», con un pulsante che le accende (server: `422` ad
   armare senza push).
3. **«Sta bene» sempre** — «Sì, così». Arriva anche dopo la fine
   dell'attività, entro 24 ore dall'avviso, solo a chi ha ricevuto
   l'avviso; avviso e «sta bene» restano anche nel campanello dei
   contatti.
4. **Un contatto che ferma le email** — «Sì, mostrarlo così». Nella lista
   e nel foglio è grigio con «Non riceve più le email di MuW», non si
   sceglie e non conta fra i 3 (quindi la `POST` di stop **non** cancella
   le righe dei contatti: le segna).
5. **«Sono arrivato» dopo un avviso**, testo nuovo — «Sì, approvo»: en
   «{name} is back: they ended the activity at {time}.» · it «{name} è al
   sicuro: ha chiuso l'attività alle {time}.»; de/es/fr con i testi della
   parte C.
6. **Le 24 ore dopo un avviso** (A3 n. 3) — «Sì, solo ai contatti». Per
   tutti gli altri (link pubblico, follower, mappa Live) la live finisce
   quando sarebbe finita comunque; le 24 ore valgono solo per il link dei
   contatti e i contatti MuW avvisati.

### Note della seconda lettura di sicurezza (#2231, 2026-12-09)

Rapporto: `out/coordinatore/review-2231-fix.md`. Corretti in #2231: F1–F7;
punto 1 («Sto bene» mentre parte la chat: la live si ritoglie, niente push
né lettera dopo); punto 2 (ogni pezzo dell'avviso segnato solo quando è
partito davvero, `Pusher.deliver`, al più 10 invii); punto 5 (interruttore
sul server `safety_checkins.SWITCHED_ON`, spento: si accende col sì
dell'utente dopo le domande qui sopra). Restano:

- **Prima della parte A2 (email)**, punto 3: il reinvio cambia il token e
  uccide il link già spedito per email, e i reinvii non hanno tetto fra un
  riavvio e l'altro sulle push. Rimedio: token derivato da un segreto del
  server + share + `alerted_at` (lo stesso link a ogni reinvio); il tetto
  c'è già (`alert_tries`, 10). F8: un indirizzo che ha detto basta si
  accetta in silenzio e non si scrive (il 422 rivela la scelta altrui).
- Nota 4: il giro legge al più 500 controlli ordinati per `back_by`, e
  quelli avvisati restano fino a fine live: oltre 500 attivi insieme, gli
  ultimi non vengono guardati. Rimedio quando servirà: gli avvisati in una
  lettura a parte.
- Nota 6: la fine della live chiude il link al giro dopo (fino a ~60 s);
  la pagina intanto non mostra già posizioni.
- Nota 9: la pagina risponde sempre `expired` per link ignoto, scaduto o
  live fermata (corretto anche `API.md`).
- Nota 10: la 0115 è stata cambiata sul branch prima del merge: un
  database locale o di CI che aveva la 0115 vecchia va rifatto.

### Parte A1b — condizioni prima dell'accensione (terza lettura, 2026-12-09)

Rilettura del delta 89144ac3 → 697c8c14 in
`out/coordinatore/review-2231-fix.md`: interruttore spento, punto 1 e
punto 2 verificati; #2231 si unisce spenta. Una PR dopo, **A1b**, prima
di accendere `SWITCHED_ON`:

- **D1** (prima dell'accensione): lo stato si rilegge una volta sola prima
  delle push; con Expo lento (`deliver` aspetta fino a 20 s per contatto)
  «Controlla X» può arrivare al 2° e 3° contatto, e alle email, dopo «X sta
  bene». Rimedio: rileggere lo stato prima di ogni `deliver` e prima della
  lettera.
- **D2** (prima di A2): ogni tentativo riscrive `alert_token_hash` anche
  con `alert_mailed_at` già scritto: il link già spedito per email
  risponde «expired» e nessuno ha quello nuovo. Rimedio: cambiare l'hash
  solo finché `alert_mailed_at` è vuoto, o token derivato da segreto +
  share + `alerted_at` (vedi punto 3 sopra).
- **D3**: al decimo tentativo fallito, una riga d'errore nel log.
- **D4** (note): il giro aspetta Expo (un thread solo); gli errori di Expo
  diversi da «Unreachable» contano come partiti; `_still_warned` non
  guarda se la live è finita (la chiude il giro dopo).
- **D5**: «sta bene» una volta sola, senza ritento: nella domanda 3 qui
  sopra.

### Parte A3 — condizioni della scansione del codice 2026-12-10 (gruppo G2)

Dalla scansione del codice nuovo (8–10 dicembre, smistata dal Coordinatore;
note intere in `out/scan-2026-12-10/lettura/597-592-live.md`). Non
ripetono quelle di `review-2231-fix.md`. Una PR **A3** prima
dell'accensione, con la lista dei file al Coordinatore prima del codice.

1. **Media — falso allarme sicuro.** «Tutto ok?» parte con `notify`: se
   chi è uscito ha le push spente o nessun telefono con le push, o Expo
   fallisce, non arriva niente, ma lo stato passa ad `asking` e 5 minuti
   dopo i contatti sono avvisati senza che nessuno l'abbia chiesto. Proposta:
   «Tutto ok?» con `deliver` (esito); armare chiede le push accese e un
   telefono registrato (`422` altrimenti); se la domanda non parte, si
   riprova al giro dopo e si conta da quando è partita davvero. Legata
   alla domanda 2 per l'utente (notifiche spente).
2. **Bassa — fermo e sport di campo.** I 50 m di «fermo» fanno sembrare
   immobili tennis, padel, basket, calcetto: «Tutto ok?» ogni 20 minuti.
   L'elenco degli sport senza mappa è scritto a mano invece di venire da
   `trackless` del registro degli sport. Proposta: il «fermo» solo per gli
   sport di percorso (dal registro), per i campi solo l'ora di rientro.
3. **Bassa — l'avviso allunga la live a tutti.** `expires_at` + 24 h vale
   per chiunque veda la live (link pubblico, follower, mappa), non solo per
   i contatti. Proposta: tenere la scadenza della live com'era e far valere
   24 h solo il link dei contatti e la vista dei `recipient_added`.
4. **Bassa — rientro a ridosso della fine.** Con l'ora di rientro a pochi
   minuti dalla fine della live, il giro chiude il controllo senza
   avvisare; se coincide con la fine, nessuno viene nemmeno chiesto.
   Proposta: `back_by` al più la fine della live meno 10 minuti (`422`), e
   la fine della live con un controllo armato e l'ora passata vale come
   «in ritardo».
5. **Bassa — senza mailer.** Senza la A2 accesa i contatti email sono
   accettati e la lettera conta come mandata. Proposta: con le email spente
   l'aggiunta di un indirizzo risponde `422` («non disponibile»), e l'app
   lo mostra.
6. **Bassa — «Sono arrivato» dopo un avviso** manda ai contatti «ha
   risposto Sto bene». Proposta: un testo suo («… è arrivato alle …»),
   nuovo, da far approvare all'utente con la parte C.
7. **Bassa — copia dei dati.** `safety_checkin_contacts` ha solo la
   colonna «other»: la copia di chi è uscito non porta gli indirizzi
   scritti per ogni controllo. Proposta: la riga «own» per il proprietario
   (dalla live), con `data_copy.py` a turno.
8. **Bassa — due processi.** Il reinvio non controlla `updated_at`: con due
   processi dell'API (sovrapposizione al deploy) l'avviso parte due volte.
   Proposta: l'UPDATE che prende il tentativo vuole lo stesso `updated_at`
   letto dal giro (presa del turno).
9. **Bassa — «Non mandarmi più»** non toglie l'indirizzo dalle liste dei
   contatti di chi l'ha salvato. Proposta: la `POST` toglie anche quelle
   righe (per hash) e l'app mostra il contatto come non più disponibile.
10. **Test mancanti**: account nascosto, proprietario con le push spente,
    live allungata dall'avviso, rientro alla fine della live.

Dalla seconda lettura di #2265 (A2, `review-2231-fix.md`, «PR #2265 second
read at 9e0398e6»), anche questi nella A3:

11. **G1 — una casella, tanti indirizzi.** `anna+1@…`, `anna+2@…` e le
    grafie Unicode sono stringhe diverse: lo stop e i tetti valgono sulla
    stringa esatta, così chi è stato fermato può riscrivere con 5 stringhe
    nuove al giorno. Rimedio: per i contatti di sicurezza solo indirizzi
    ASCII semplici, e stop e tetti sull'indirizzo senza `+tag`.
12. **G2 — punti vecchi tra due tentativi.** Un telefono che carica punti
    vecchi tra due tentativi cambia `{last}`, e Resend risponde 409 alla
    stessa chiave. Rimedio: il testo dell'avviso tenuto col controllo al
    primo tentativo, oppure `invalid_idempotent_request` contato come preso.
13. **G3 — «sta bene» in memoria.** Un riavvio entro due minuti lo perde.
    Rimedio: `ok_mailed_at` e l'invio dal giro, come per l'avviso.
14. **G4 — il token di stop.** Dopo la decodifica, richiedere che la
    ricodifica dia lo stesso token (una sola grafia valida).
15. **G6 — `ok` «non solleva mai»**, ma un invio a un pool già chiuso
    solleva. Rimedio: prenderlo e scriverlo nel log.

### Parti dopo A3 (piano del 2026-12-12)

- **A3** (PR a sé, migrazione `0122`): i punti 1, 2, 4, 5, 7, 8, 9 (segnato,
  non cancellato), 10–15 qui sopra. Fuori: il punto 3 e il 6.
- **A3b — le 24 ore solo ai contatti** (punto 3, risposta 6): tocca
  `live_shares.py` (la pulizia dei punti e `MAY_SEE_SQL`), che la S3 di
  TASK-592 sta cambiando. Dopo la S3, con la sua lista al Coordinatore.
  Condizione dell'accensione.
- **A4 — il consenso** (risposte 1, 3 e 5; migrazione `0123`): il contatto
  accetta una volta (persona di MuW in app; indirizzo dal link dell'email
  «ti ha aggiunto», percorso aperto con rilettura indipendente); al più 3
  avvisi al giorno per indirizzo; avviso e «sta bene» nel campanello dei
  contatti; il testo di «Sono arrivato» (en/it approvati, de/es/fr da
  approvare) in `push.py` e nelle email. Tocca `push.py` e
  `notification_list.py` (a turno con TASK-592): lista esatta al
  Coordinatore prima del codice.

### Note della rilettura di #2302 (A3, 2026-12-12)

Rapporto: `out/coordinatore/review-2302.md`. Corretti in #2302: una casella
un contatto (`email_key` anche per i doppioni e la scelta del controllo),
«sta bene» a chi l'avviso ha raggiunto (`told_at` per indirizzo), un tetto
ai tentativi di «sta bene» (10), i punti di Gmail nella chiave (ADR-0463,
punto 11). Restano, **condizioni dell'accensione (A4 prima di
`SWITCHED_ON`)**:

- fino ad A4 un account può mandare circa 10 controlli al minuto × 3
  indirizzi, senza tetto giornaliero per indirizzo né consenso: li chiude
  A4 (consenso una volta, 3 avvisi al giorno per indirizzo);
- `ask_tries` è letto all'inizio del giro (un giro che dura oltre un
  minuto può contare un tentativo in più: innocuo, ma da rivedere in A4);
- un avviso fa rivivere una live scaduta (la proroga di 24 ore): è A3b;
- il `+` in testa alla parte locale ora è rifiutato (la chiave sarebbe
  stata «@dominio»).

### Note della rilettura del delta di #2302 (2026-12-16)

Rapporto: `out/coordinatore/review-2302-delta.md`. #2302 armata a
`dcabdf5a`, le quattro correzioni verificate. **Condizioni
dell'accensione**, in A4 o in una PR piccola prima di `SWITCHED_ON`:

1. «… sta bene» ritentato **con distanza** (`RESEND_AFTER` o un backoff),
   così i 10 tentativi coprono almeno un'ora, non dieci minuti.
2. `told_at` di un indirizzo scritto **appena Resend lo prende** (una
   richiamata da `warn`), non a fine giro: un giro fermato a metà non
   rimanda a chi l'ha già avuta.
3. Prove mancanti: il ritentativo va solo agli indirizzi non avvisati;
   nel test del rifiuto parziale, zoe contata dentro la funzione che la
   rifiuta; due processi su `_mail_ok` mandano un solo «sta bene».

Note per il passo sul server con la `0122` (le fa il Coordinatore):
`SELECT count(*) FROM email_stops` prima del passo; i database locali o
del simulatore che hanno la `0122` di prima vanno ricreati.

**Accensione di `SWITCHED_ON`**: dopo A1b, A3, A3b e A4, dopo le risposte dell'utente
alle domande 1–3 qui sopra, e con un passo server col suo sì dato al
Coordinatore.

### Note della rilettura di #2361 (A4, 2026-12-21)

Rapporto: `out/coordinatore/review-2361.md`: **non blocca**, le cinque
condizioni del via reggono. Corretti in A4:

- (a) la push «… ti chiede di fare da contatto» ha la chiave della
  coppia proprietario+persona, non della riga: togliere e riaggiungere
  non fa suonare di nuovo entro il giorno del pusher, e nel campanello
  resta una riga sola;
- (b) la mail «added you» ha una Idempotency-Key per riga: un
  indirizzo tolto e riaggiunto riceve il link della riga nuova;
- (4) chi è già stato avvisato riceve la push «… sta bene» anche se
  nel frattempo è stato tolto dai contatti, come per email.

**Seguito di A4** (prima di `SWITCHED_ON`, in una parte piccola):

1. **Un rifiuto si deduce.** Riaggiungere una persona che ha rifiutato
   risponde 200 `pending`, ma la lista non la mostra e `arm` dà 404
   invece di 422 `CONTACT_PENDING`. Proposta: la riga rifiutata si
   mostra come `pending` (senza push) e `arm` dà 422 anche per lei.
2. **Chi ha accettato non può ritirare il consenso.** Un indirizzo ha
   il link di stop; una persona su MuW può solo bloccare. Proposta:
   `decline` anche dopo l'accettazione («Smetti di fare da contatto»).
   È anche una scelta di prodotto (cosa vede chi smette): va
   all'utente con i testi della parte C.
3. **Un invito email non si rimanda.** Dopo 14 giorni il link scade, e
   più di `NOTICES_PER_ADDRESS` (2) aggiunte al giorno non scrivono:
   la riga resta in attesa senza link valido. Proposta: «rimanda
   l'invito» nella parte C, con un suo limite.

Minori, da ricordare: le righe del campanello restano 90 giorni anche
dopo che il contatto è stato tolto; `_OVER_THE_CAP` senza indice su
`told_at` (un indice parziale quando cresce); i contatti creati prima
della `0123` diventano in attesa: controllarlo sui database del
simulatore prima dell'accensione.

### Note della seconda rilettura di #2398 (A3b, 2026-12-23)

Rilettura indipendente a `055b1f88`: nessuna posizione arriva a chi non
deve vederla dopo la scadenza; un bloccante, corretto in #2398: un
avviso che parte subito dopo la scadenza della live (il caso normale:
«Sto bene» e «+30 min» si fermano a `expires_at`, il giro chiede lì e
avvisa `ANSWER_WITHIN` dopo) non aveva posizione. Ora una live con
controllo ancora in attesa (`armed`, `asking`) resta viva
`CHECKIN_GRACE` (15 minuti) dopo la fine, solo per il telefono e la
pulizia; chi guarda la vede scaduta. In #2398 anche: una nuova
registrazione chiude la live tenuta per i contatti; la tessera in chat
senza `updated_at` a live fermata o scaduta; la finestra dei contatti
esclusa in SQL a live finita o fermata; oltre `MAX_POINTS` vanno via i
punti più vecchi.

**Condizioni dell'accensione** (PR a parte, prima di `SWITCHED_ON`):

1. **«Mandato» solo se mandato.** `deliver()` risponde «mandato» anche
   quando non c'era nessuno a cui mandare (push spente, nessun token):
   se è l'unico contatto, l'avviso risulta partito e non è arrivato a
   nessuno. È la più grave: **non si accende senza**. Va contato come
   non arrivato (`told_at` vuoto, nuovo tentativo, e il proprietario lo
   sa), come già fa `_ask_left` per «Tutto ok?».
2. **Togliere un contatto toglie la live.** Chi è tolto dai contatti
   dopo l'avviso non deve più vedere la posizione (per chi è su MuW
   oggi la perde solo se rifiuta o blocca). Per il contatto via email,
   documentare fin quando vale il suo link (oggi: fino a «Sto bene»,
   «Sono arrivato», alla fine della live o alle 24 ore).

3. **La frase della privacy sui 15 minuti, pubblicata.** L'utente ha
   scelto il 2026-12-23 («Sì, 15 minuti»): in quei 15 minuti nessuno
   vede i punti, e servono solo se l'avviso parte; senza avviso si
   cancellano. La privacy pubblicata dice che a fine link le posizioni
   si cancellano: alla parte D una frase in più nel paragrafo del
   controllo, con i cinque testi mostrati all'utente. **Non si accende
   senza la frase pubblicata.**

4. **(B) Una nuova live non svela il controllo.** Una nuova live durante
   i 15 minuti ferma la vecchia, che da «scaduta» diventa «fermata»: da
   fuori si capisce che c'era un controllo. Deve restare «scaduta».
5. **(C) Una nuova live chiude in silenzio un controllo aperto**, anche
   da un altro telefono dello stesso account. **Scelta dell'utente del
   2026-12-23** («Sì, prima chiede»): una nuova live non spegne mai da
   sola un controllo aperto; prima l'app chiede «Stai bene?» e il
   controllo si chiude solo con il sì. Senza risposta il controllo resta
   e l'avviso parte come sempre. Testi della domanda in 5 lingue con la
   parte C.
6. **(D) «+30 min» dopo la fine della live chiude il controllo**: l'app
   lo deve dire chiaro (testi della parte C).
7. **(E) Server giù a cavallo della fine**: l'avviso parte senza
   posizione (la grazia di 15 minuti conta dalla fine, non dal ritorno
   del server). Da decidere se si accetta o si allunga.

Rilettura del delta di #2398 (2026-12-23), corretti lì: un'attività
finita durante i 15 minuti chiudeva il controllo solo dopo «Tutto ok?» e
un avviso (`_late_and_expired` senza `finished_at IS NULL`); «sta bene»
partiva anche per un avviso mai arrivato (ora solo a chi l'avviso ha
raggiunto, con la push o la chat); `insert_share` prende il lucchetto
della live prima di cancellarne i punti; oltre `MAX_POINTS` i più
vecchi vanno via solo dopo la fine (prima resta il primo punto, che
nasconde la partenza nella mappa Live).

Corretto in #2398 anche (esisteva prima): «Sto bene» in `armed`/`asking`
con la live già scaduta riportava `back_by` a `expires_at`, già
passata, e il giro richiedeva subito e avvisava lo stesso: un falso
allarme. Ora chiude il controllo (`ended`, `closed_at`), niente nuova
domanda né avviso, e i punti tenuti per i 15 minuti si cancellano
subito; un «Sto bene» che arriva mentre l'avviso parte lo ferma (stesso
lucchetto sulla live).

### A5, B, C1 e C2 (2026-12-25)

Tutto resta spento: `SWITCHED_ON = False` sul server, `SAFETY_CHECKIN_ON =
false` nell'app.

- **A5, il server** (#2539, migrazione `0140`): chiude le condizioni 1, 2,
  4 (B) e 5 (C) qui sopra e il seguito di A4. Due riletture del
  Coordinatore: otto punti chiusi in `c89c68ee`, cinque in `b4408b3d`,
  nessun blocco.
- **B, la pagina del sito** per chi riceve l'avviso: #2542, in main. La
  copia sul sito vero vuole il sì dell'utente.
- **C1, i contatti** (#2562) e **C2, il controllo durante l'attività**
  (#2569): bozze una sull'altra, poi su `main` quando A5 è dentro. Tipi,
  lint e jest di C2 li dice la CI di allora. Foto al simulatore a turno.

**Scelte dell'utente** (2026-12-25): chi ha accettato può smettere di fare
da contatto («Sì, può smettere»); approvati i 14 testi dei contatti e i 19
del controllo durante l'attività, in cinque lingue.

**Decise dall'agente su delega dell'utente**:

- chi ha smesso si può richiedere di nuovo, una volta per ogni suo sì; un
  no a quella richiesta è definitivo e non si vede;
- la condizione 7 (E, server giù oltre 15 minuti a cavallo della fine) è
  accettata: l'avviso parte senza posizione;
- «ha ricevuto l'avviso» = ha la riga nel campanello (`bell_at`) o gli è
  partita la push o la lettera (`told_at`). Le righe del campanello si
  scrivono nella stessa transazione di ciò che dicono, con la live
  bloccata;
- le ricevute di Expo si aspettano in memoria: un riavvio in quei 15
  minuti le perde;
- i pulsanti di «Tutto ok?» aprono l'app: una risposta data a telefono
  chiuso e mai arrivata sembrerebbe data.

**Prima dell'accensione** (parte piccola, prima di `SWITCHED_ON`; il testo
intero in `out/coordinatore/review-2539-delta.md`):

1. **(P4)** Il `429` di «Rimanda l'invito» rivela che altri hanno scritto a
   quell'indirizzo, e tiene uno slot anche se non parte niente. Una sola
   risposta neutra per i due rifiuti, e lo slot si rende.
2. **Un limite per gli inviti falliti**: oggi rendono sia lo slot sia il
   posto dell'indirizzo, e resta solo il limite generale dell'API. Un
   limite all'ora per account che conta ogni tocco, come `adds`. Va fatto
   insieme al punto 1.
3. **(P6)** Se si torna indietro all'interruttore spento con un controllo
   aperto, le nuove live rispondono `409` e l'app non può chiuderlo:
   leggere l'interruttore in `insert_share`, o contare i controlli aperti
   prima di tornare indietro.
4. **(P8)** Un contatto dall'altra parte di un blocco conta ancora fra i 10
   salvati, e la copia dei dati lo mostra: togliere quelle righe come fa
   l'app.
5. **Righe dei documenti da correggere**: in `API.md` la chat saltata a live
   scaduta «si segna fatta» (resta vuota); manca il `422` di «Rimanda
   l'invito» con le email spente; «… sta bene» per email lo manda il giro,
   10 volte a 6 minuti (non 3 a 30 secondi), e con le email accese il token
   del link è lo stesso a ogni tentativo. In `safetyCheckin.ts`: `back_by`
   vale fino a 10 minuti prima della fine della live.
6. **La domanda all'utente**: se durante l'uscita l'ultimo contatto se ne
   va (smette, blocca o ferma le email), chi è fuori lo deve sapere?
   Proposta: una sola notifica, col testo in cinque lingue. Aperta.
7. **La notifica locale di scorta** (ADR-0463, punto 1) non è in C2: il
   telefono non sa se il controllo è ancora aperto, e potrebbe annunciare
   un avviso che non parte. Da decidere: farla o toglierla dall'ADR.
8. **«Back by» dalla durata del percorso** più 30 minuti: in C2 parte
   sempre da due ore. Vuole `RunDashboard.tsx`, fermo fino a #1798.
9. **La frase della privacy sui 15 minuti** (condizione 3) e le voci
   «Contacts» di App Store Connect e Play Console, a mano dell'utente.

## Esito
