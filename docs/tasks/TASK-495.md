# TASK-495 — I gruppi per uscire insieme («Groups»)

**Stato**: Done (2026-12-02: 0, A, A2, A3, B, C1, C2, D, E e le tre privacy in `main`; restano l'OTA 30 e le prove sul telefono)
**Fase**: 5 · **Branch**: una PR per parte; la parte 0 è
`docs/TASK-495-groups`
**Dipende da**: TASK-309 (le corse di gruppo, `EVENTI.md`, ADR-0269),
TASK-211 (follow), TASK-121 e TASK-291 (blocchi, segnalazioni, nascosti),
TASK-213 (il filtro dei testi), TASK-262 A (le push), TASK-178 (la foto del
profilo), TASK-463 (l'alpinismo senza percorso, ADR-0373)
**Si incrocia con**: TASK-309 B2 (la fila del Feed) e C (i commenti): i
loro file non si toccano; la parte C di questo task tocca `group_runs.py`
solo con la lista al Coordinatore. TASK-468 e TASK-319 (la chat) per la
parte E. TASK-482 D (il link che apre l'app) per gli inviti con un link.
**ADR**: **ADR-0402** · numero del task e dell'ADR dal Coordinatore
(fork 3) il 2026-11-23.

## Obiettivo

L'utente, il 2026-11-23: poter fare dei gruppi dentro l'app per andare a
camminare insieme, in bici insieme e in alpinismo insieme, e poi negli
altri sport. Gruppi che restano nel tempo, con una pagina, membri e uscite.
Le regole sono in `docs/GRUPPI.md`.

## Le scelte dell'utente (2026-11-23)

La proposta con i default è stata fatta una domanda alla volta; l'utente
ha detto sì a ogni default:

1. **Il gruppo**: nome (40), foto facoltativa, descrizione (500), da 1 a 3
   sport, zona = una città, mai un indirizzo; al più 5 gruppi creati per
   account, 300 membri per gruppo.
2. **Ingresso**: Public, Request (di partenza), Invite only; un gruppo con
   l'alpinismo mai Public.
3. **Ruoli**: admin e fino a 3 co-admin; l'admin passa il ruolo per
   uscire; con l'account cancellato il ruolo passa al co-admin più vecchio,
   poi al membro più vecchio; un rimosso può chiedere di nuovo.
4. **Pagina**: Next outings, Members, Recent activity (14 giorni, solo i
   post che chi guarda vede già), Past outings; chi non è membro di un
   gruppo Request vede solo intestazione e descrizione.
5. **Uscite**: le corse di gruppo legate al gruppo, con o senza percorso
   (l'alpinismo: ritrovo sulla mappa, giorno, ora, meta scritta); le crea
   ogni membro, admin e co-admin le annullano; di partenza solo i membri,
   «Everyone» in un gruppo Public.
6. **Chat di gruppo** come parte a sé (E) dopo A–D; prima ci si organizza
   dalla pagina dell'uscita.
7. **Trovarli**: Explore «Groups» entro 50 km, filtro per sport e ricerca
   per nome; nel Feed solo le uscite dei miei gruppi nella fila «Group
   runs»; sul profilo una riga «Groups» visibile solo a sé.
8. **Notifiche**: nuova uscita, promemoria, cambio, annullamento,
   richiesta d'ingresso, richiesta accettata, invito; «Push notifications»
   e blocchi come oggi, più «Mute» per gruppo; niente email del giorno.
9. **Alpinismo**: l'avviso di `GRUPPI.md` §9, così com'è, senza spunta;
   nessun grado dall'app.
10. **Fuori**: tutto quello di `GRUPPI.md` §13.

Proposta completa: `side-session-notes/local_bea49206-…/GRUPPI-proposta.md`
(fuori dal repository); le regole valgono come scritte in `GRUPPI.md`.

## Condizioni fisse (dai documenti, non chieste)

- Sicurezza dei ritrovi come `EVENTI.md` §10: luogo pubblico, 16 anni o
  più, avviso a chi crea.
- Contenuti degli utenti (Apple 1.2): filtro di TASK-213 su nome e
  descrizione, segnalazione e blocco; chi è bloccato dall'admin non vede il
  gruppo e non entra.
- Privacy: appartenenze, ruoli, richieste e inviti sono dati nuovi; la
  riga dell'informativa la approva l'utente **prima dell'OTA**; tutto si
  cancella con l'account.
- La migrazione prende il primo numero libero, chiesto al Coordinatore con
  la lista dei file della parte A (oggi la 0086 è di TASK-493).
- Server e OTA passano dal Coordinatore, col sì dell'utente.
- Nessun modulo nativo: foto col selettore che l'app ha già, giorno e ora
  come le corse di gruppo. Tutto esce con un OTA.
- Testi dell'interfaccia in inglese, documentazione in italiano.

## Le parti

Una PR per parte; prima del codice di ogni parte, i «File toccati» al
Coordinatore; per ogni PR «#NNNN pronta <sha>» al Coordinatore, che
mergia.

- **0 — Documenti** (questa PR): `GRUPPI.md`, questo file, ADR-0402,
  righe in `INDEX.md` e `STATUS.md`.
- **A — API e migrazione**: tabelle `groups`, `group_members`,
  `group_requests`, `group_invites`; endpoint per creare, cambiare,
  entrare, chiedere, invitare, accettare, uscire, rimuovere, passare il
  ruolo, Mute; chi vede che cosa (`GRUPPI.md` §5); il tipo `group` nelle
  segnalazioni; le push nuove; il passaggio del ruolo con
  `app.state.before_account_delete`; tipi e fixture in `shared-types`;
  `API.md` «Groups», `DATABASE.md`.
- **B — App: crea, entra, la pagina del gruppo**: modulo, pagina con le
  quattro sezioni (le uscite vuote finché non c'è C), richieste e inviti,
  gestione dei membri, la riga «Groups» del profilo, la push che apre la
  pagina.
- **C — Uscite di gruppo per più sport**: `group_id`, la visibilità
  `group` e le uscite senza percorso (`destination`) nelle corse di gruppo
  di TASK-309, nell'API e nell'app; l'avviso dell'alpinismo. Tocca file di
  TASK-309: la lista al Coordinatore, che controlla con B2 e C.
- **D — Scoperta e notifiche**: la sezione «Groups» di Explore (vicino,
  sport, ricerca), le uscite dei miei gruppi nella fila del Feed quando
  c'è, `group_outing_new` con «Mute».
- **Privacy**: la riga dell'informativa nelle cinque lingue
  (`about/content/*`, `site/privacy`), approvata dall'utente, prima
  dell'OTA che accende i gruppi.
- **E — Chat di gruppo**: una conversazione per gruppo, testo e foto,
  filtro dei testi su ogni messaggio, segnalazione del messaggio, l'admin
  cancella. Il disegno è nella sezione «Parte E» qui sotto (parte 0 del
  2026-12-02).

## Parte E — la chat del gruppo (parte 0, 2026-12-02)

Parte 0 di E data dal Coordinatore (fork 3) il 2026-12-02: solo documenti e
domande all'utente. Le regole fisse sono in `GRUPPI.md` §14 (testo e foto,
filtro dei testi su ogni messaggio, segnalazione, l'admin cancella); le
domande di prodotto sono in fondo a questa sezione, una alla volta, ognuna
con la sua proposta.

### Com'è la chat di oggi (TASK-319, 353, 458, 498)

- È fatta per **due persone**: `conversations` ha `low_id`/`high_id` con
  `UNIQUE` e `CHECK(low_id < high_id)`, `conversation_members` ha
  `other_id` con `UNIQUE(user_id, other_id)` (migrazione `0033`); in
  `messages.py` chi vede che cosa (`SEEN`, `UNREAD`, `_box`) passa da
  `other_id`; le richieste (`_state`) sono un discorso a due.
- Si legge a polling, mai WebSocket (ADR-0279): la prima pagina porta
  `latest`, `?after=<latest>` dà solo i nuovi (`MessageNews`, TASK-498);
  nell'app `conversationReading.ts` tiene il ritmo 5 s → 15 s → 30 s e la
  pagina intera una volta al minuto. Nessuna ricevuta di lettura.
- Le foto si caricano prima (`POST /me/message-media`, JPEG rifatto a
  1080 px senza EXIF) e si legano al messaggio con `media_id`
  (`message_media.message_id`); limiti 100 foto al giorno, 10 GB in tutto,
  i caricamenti mai mandati se ne vanno dopo un'ora.
- Il filtro dei testi (TASK-213) guarda solo il primo messaggio di una
  richiesta. Un messaggio si segnala già (tipo `message`); «Hide it from
  everyone else» lo nasconde all'altro. Cancella solo chi l'ha scritto, per
  tutti e due. Push `message` a ogni messaggio, senza «Mute».
- `ConversationScreen.tsx` (1348 righe) ha dentro una persona sola: la
  testata con la sua foto, le bolle «mie» e «sue» senza nome, il piede delle
  richieste.

### Il disegno (scelte tecniche dell'agente, su delega dell'utente)

**Tabelle nuove accanto a quelle di oggi, non una chat a N persone.**
Allargare `conversations` a più persone cambierebbe le regole della chat a
due (vincoli, `other_id`, richieste) e un contratto che l'app di oggi usa;
la chat del gruppo prende invece le regole che il gruppo ha già (membri,
ruoli, blocchi con l'admin, `hidden_at`). Si riusano i pezzi senza persona
dentro: il caricamento delle foto, il filtro, il ritmo di lettura,
`latest`/`?after=`, le bolle delle foto e il visore.

Migrazione (numero dal Coordinatore con la lista dei file della parte E1,
oggi la prima libera è la `0094`):

```
group_messages
  id           uuid, primaria
  group_id     → groups ON DELETE CASCADE
  sender_id    → users ON DELETE CASCADE
  text         text, al più 1000, vuoto solo con una foto
  attachment   'photo' o NULL
  created_at, hidden_at
  indice (group_id, created_at, id), indice (sender_id)

group_members, in più:
  chat_read_at timestamptz   — fin dove ha letto, per i non letti
  chat_pushed_at timestamptz — l'ultima push della chat, per la regola dei 5 minuti

message_media, in più:
  group_message_id → group_messages ON DELETE CASCADE, UNIQUE
  CHECK (message_id IS NULL OR group_message_id IS NULL)

reports_kind_check: anche 'group_message'
```

API (un modulo nuovo `group_chat.py`, montato in `app.py`):

| Metodo e percorso | Cosa fa |
|---|---|
| `GET /groups/{id}/messages` | la pagina, dalla più nuova, `cursor`, `latest`; con `?after=<latest>` solo i nuovi, come `MessageNews`; solo i messaggi da quando chi legge è entrato (scelta E2) |
| `POST /groups/{id}/messages` | `{ text, attachment: { media_id } }`; il filtro dei testi su **ogni** testo (422 `comment_rejected`); 20 al minuto per account |
| `PUT /groups/{id}/messages/read` | `chat_read_at` a ora |
| `DELETE /group-messages/{id}` | chi l'ha scritto, l'admin e i co-admin (scelta E4); sparisce per tutti |
| `GET /me/group-chats` | le chat dei miei gruppi per la scheda «Messages»: gruppo, ultimo messaggio, non letti (al più 10, come ADR-0305) |
| `GET /me/conversations/unread` | **in più** il campo `groups` (quante chat di gruppo hanno non letti), per il bollino; l'app di oggi lo ignora |

- **Chi legge e scrive**: solo i membri; chi vede il gruppo da fuori ha
  403 (`ONLY_MEMBERS`, come «Mute»), chi non lo vede (`seen_sql`: lontano
  dall'admin, un Invite only senza invito) 404 come un gruppo che non c'è.
  Chi esce o è rimosso non legge più; i suoi messaggi restano col suo nome.
- **Blocchi fra due membri**: i messaggi dell'uno non si vedono all'altro,
  nei due sensi (`apart_sql`), come nelle uscite (`GRUPPI.md` §10).
- **Segnalare**: `POST /reports` col tipo `group_message`, solo un membro e
  mai il proprio; l'email porta «Hide it from everyone else», che mette
  `hidden_at`: il messaggio lo vede solo chi l'ha scritto, come oggi.
- **Foto**: lo stesso `POST /me/message-media` di oggi; `stored()` di
  `message_media.py` le dà anche a un membro del gruppo del messaggio (non
  lontano da chi l'ha scritto, messaggio non nascosto); il giro orario dei
  caricamenti mai mandati guarda le due colonne. Niente video, disegni,
  post o live: testo e foto come dice `GRUPPI.md` §14.
- **Push**: un tipo nuovo `group_message` con `{ kind, group_id }`, che apre
  la chat; al più una ogni 5 minuti per gruppo e persona finché non legge
  (`chat_pushed_at`, `chat_read_at`: chi ha letto dopo l'ultima push la
  riceve subito); «Push notifications», blocchi e «Mute» del gruppo la
  zittiscono (scelta E3). Mai nell'email del giorno.
- **Account cancellato**: i suoi messaggi e le sue foto se ne vanno
  (`ON DELETE CASCADE`), come nella chat di oggi. **Gruppo cancellato**:
  tutta la chat con lui.
- Nessuna dipendenza nuova, nessun modulo nativo: la parte E esce con un
  OTA dopo il passo server della migrazione.

App (parte E2, dopo E1 in `main`):

- una pagina nuova `src/groups/GroupChat.tsx`: testata con la foto e il
  nome del gruppo (un tocco apre la pagina del gruppo), bolle con il nome
  e la foto piccola di chi scrive sopra le bolle degli altri, le mie in
  giallo (ADR-0403), «+» con la sola foto (`AttachButton` con `kinds`), il
  tocco lungo con «Delete» (mio, o di tutti per admin e co-admin) e
  «Report» (degli altri); il ritmo e i riduttori di
  `conversationReading.ts`; `src/groups/groupChatApi.ts` nuovo;
- il bottone «Chat» nella pagina del gruppo e la chat del gruppo nella
  scheda «Messages» con il bollino (scelta E1), la push che apre la chat in
  `notificationTap.ts`, i testi nelle cinque lingue.

### Le parti di E

- **E0** — questa PR di documenti (questo file, `GRUPPI.md`, la
  precisazione E di ADR-0402).
- **E1** — API e migrazione, con i test; poi il passo server del
  Coordinatore col sì dell'utente.
- **Privacy** — la frase della chat di gruppo nelle cinque lingue, col sì
  dell'utente, in una PR a parte, online **prima dell'OTA** di E2.
- **E2** — l'app.

### Le scelte dell'utente (2026-12-02, una domanda alla volta)

L'utente ha detto sì alla proposta di ognuna delle quattro domande:

- **E1 · Dove si apre la chat** — un bottone «Chat» nella pagina del
  gruppo, per i membri, e la chat del gruppo anche nella scheda
  «Messages», in mezzo alle conversazioni, con la foto del gruppo; i non
  letti nel bollino come oggi.
- **E2 · Cosa vede chi entra** — i messaggi da quando è entrato
  (`group_members.joined_at`), non quelli di prima; chi è rimosso e rientra
  riparte da quando rientra.
- **E3 · Le notifiche** — una push «{name} in {group}: {text}», al più una
  ogni 5 minuti per gruppo e persona finché non apre la chat; «Mute» del
  gruppo zittisce anche la chat (prima zittiva solo `group_outing_new`).
- **E4 · Chi cancella** — ognuno i suoi messaggi, admin e co-admin quelli
  di tutti; il messaggio sparisce per tutti, senza segnaposto.

I testi esatti (push, bottoni, pagina) e la frase della privacy si
approvano con l'utente nella parte E2 e nella PR della privacy.

## Criteri di accettazione

- [ ] Ogni regola di `GRUPPI.md` §2–§10 ha il suo test deterministico
      nell'API (parte A e C) e nell'app (parti B–D).
- [ ] Blocco con l'admin: il gruppo risponde 404 e non si entra (test).
- [ ] Invite only fuori da Explore e dalla ricerca (test).
- [ ] Un gruppo con l'alpinismo non può essere Public (test).
- [ ] Sempre un solo admin; il ruolo passa quando l'admin cancella
      l'account; un gruppo senza membri si cancella (test).
- [ ] Un'uscita dei soli membri non si vede né si dice «I'm going» da
      fuori (test).
- [ ] Uscita senza percorso: ritrovo, ora, «Destination», «Start» apre
      la registrazione senza percorso (test).
- [ ] «Mute» zittisce solo `group_outing_new` di quel gruppo (test).
- [ ] Nome e descrizione rifiutati dal filtro non si salvano (test).
- [ ] Nessuna dipendenza nuova, nessun modulo nativo; lint, typecheck,
      test e format:check verdi; i testi approvati dall'utente.
- [ ] Privacy approvata e in `main` prima dell'OTA.

## File toccati

Parte 0 (questa PR):
```
docs/GRUPPI.md              (nuovo)
docs/tasks/TASK-495.md      (nuovo)
docs/DECISIONS.md           (ADR-0402: la riga nell'Indice e la voce in fondo)
docs/INDEX.md               (una riga: «I gruppi» → GRUPPI.md)
docs/STATUS.md              (la voce in «In lavorazione»)
```

Parte A (#1538, lista approvata dal Coordinatore il 2026-11-23, con
`notification_list.py` e `test_moderation.py` in più):
```
services/api/migrations/0087_groups.sql            (nuovo, dopo la 0086 di TASK-493)
services/api/shaperoute_api/groups.py              (nuovo)
services/api/shaperoute_api/push.py                (tre Kind, group_id, i testi)
services/api/shaperoute_api/notification_list.py   (group_id nella campanella)
services/api/shaperoute_api/app.py                 (install_groups)
services/api/shaperoute_api/moderation.py, report_email.py   (il tipo group)
services/api/tests/test_groups.py                  (nuovo), test_moderation.py
packages/shared-types/src/groups.ts                (nuovo), src/index.ts (REPORT_KINDS, export)
packages/shared-types/fixtures/group*.json, my-groups.json   (nuovi)
packages/shared-types/test/groups.test.ts          (nuovo), moderation.test.ts
docs/API.md («Groups»), docs/DATABASE.md
```

Parte A2 (#1543): `groups.py`, `test_groups.py`, `src/groups.ts`,
`fixtures/group-activity.json` (nuovo), `test/groups.test.ts`, `API.md`.

Parte B (lista approvata dal Coordinatore il 2026-11-24): `apps/mobile/src/groups/`
(nuova), `src/screens/ProfileLayer.tsx`, `src/notifications/notificationTap.ts`
e il suo test, `src/i18n/{de,es,fr,it}.ts`; `src/profile/ProfileHome.tsx`
una riga sola, dopo #1517 di TASK-489 e col via del Coordinatore.

Parte C1 (API delle uscite; lista approvata dal Coordinatore il
2026-11-27, migrazione 0090 assegnata da lui; i documenti in una PR a
parte):
```
services/api/migrations/0090_group_outings.sql       (nuovo)
services/api/shaperoute_api/group_runs.py            (le uscite: corpo, chi vede, fila, push, annullare)
services/api/shaperoute_api/groups.py                (GET /groups/{id}/outings; uscire e rimuovere annullano le uscite)
services/api/shaperoute_api/push.py                  (group_outing_new e i suoi testi)
services/api/tests/test_group_outings.py             (nuovo)
services/api/tests/test_record_only.py               (TASK-375, chiuso: group_runs prende gli sport all'aperto; aggiunto dal Coordinatore)
packages/shared-types/src/index.ts                   (i tipi GroupOuting…, aggiunte sole)
packages/shared-types/fixtures/group-outing*.json    (nuove), group-run.json, group-runs.json, group-runs-of-profile.json (tre campi null)
packages/shared-types/test/groupOutings.test.ts      (nuovo)
docs/API.md, docs/DATABASE.md, docs/GRUPPI.md, docs/EVENTI.md, docs/DECISIONS.md, questo file   (PR di soli documenti)
```
I test sono in un file nuovo (`test_group_outings.py`), non in
`test_group_runs.py` né in `test_groups.py`: nessuno dei due cambia. Cambia
solo `test_record_only.py`, che voleva `group_runs_activity_check` senza
«skiing».

Parte D (Explore; via del Coordinatore il 2026-11-27, prima di C2: usa
solo `GET /groups`, già sul server; i documenti in una PR a parte):
```
apps/mobile/src/groups/groupsApi.ts         (findGroups, isGroupsFound) e il suo test
apps/mobile/src/groups/ExploreGroups.tsx    (nuovo: la fila e la ricerca dietro «See all») e il suo test
apps/mobile/src/explore/ExploreScreen.tsx   (la fila nel piede della lista, la ricerca sopra la pagina)
apps/mobile/src/tabs/TabSwipeOwners.test.ts (la fila nuova nel registro comune; aggiunto col sì del Coordinatore in #1718)
apps/mobile/src/i18n/{de,es,fr,it}.ts       (sei testi)
docs/GRUPPI.md, questo file                 (PR di soli documenti)
```

Parte C2 (l'app, dopo TASK-309 B2 in `main`; lista approvata dal
Coordinatore il 2026-11-28, con il turno di `App.tsx`; i documenti in una
PR a parte):
```
apps/mobile/src/groupRuns/groupRunsApi.ts (+test)      GroupOuting, outings=true, createGroupOuting, fetchGroupOutings, withoutRoute
apps/mobile/src/groupRuns/GroupRunForm.tsx (+test)     riga «Group», «Members only», l'uscita senza percorso (sport, ritrovo, «Destination»), avviso alpinismo
apps/mobile/src/groupRuns/GroupRunPage.tsx (+test)     il gruppo, «Destination», «Start» = registrazione, annullare da admin e co-admin
apps/mobile/src/groupRuns/GroupRunsRow.tsx (+test)     la scheda senza percorso (icona dello sport, «Destination»)
apps/mobile/src/groupRuns/ProfileGroupRuns.tsx         i tipi, «Destination» nella scheda del profilo
apps/mobile/src/groupRuns/MeetingPointMap.tsx (+test)  nuovo: il ritrovo col modo «Pick on map» di MapView
apps/mobile/src/groupRuns/recordDoor.ts (+test)        nuovo: «Start» senza percorso
apps/mobile/src/groups/GroupPage.tsx (+test)           «Next outings» e «Past outings», «New outing»
apps/mobile/src/groups/GroupOutings.tsx (+test)        nuovo: le schede due per riga, «New outing», la scelta del Preferito
apps/mobile/src/notifications/notificationTap.ts (+test)   group_outing_new apre l'uscita
apps/mobile/src/profile/UserProfileFollow.test.tsx, UserProfileReport.test.tsx   il filtro di /group-runs con ?outings=true
apps/mobile/src/tabs/TabSwipeOwners.test.ts            la mappa del ritrovo nel registro delle mappe da trascinare (sopra il Modal del modulo)
apps/mobile/src/i18n/{de,es,fr,it}.ts                  dodici testi
apps/mobile/App.tsx                                    useRecordAsked (sei righe, turno del Coordinatore)
docs/GRUPPI.md, questo file                            (PR di soli documenti)
```
`MapView.tsx` e `mapPage.ts` non cambiano: il ritrovo usa il modo `picking`
che c'è già (scelta dell'utente del 2026-11-28).

Parte E0 (documenti, questa PR):
```
docs/tasks/TASK-495.md   (la sezione «Parte E», le liste, il registro)
docs/GRUPPI.md           (§8 la push della chat e «Mute», §11 la privacy, §14 la chat)
docs/DECISIONS.md        (ADR-0402, precisazione E: la riga nell'Indice e la voce)
```

Parte E1 (API e migrazione; lista approvata dal Coordinatore il
2026-12-02 con la `0094`, più `notification_list.py` e `test_messages.py`;
`index.ts`, fixture e test di `shared-types` al suo turno):
```
services/api/migrations/0094_group_chat.sql          (nuovo: group_messages, chat_read_at, chat_pushed_at, message_media.group_message_id, reports_kind_check)
services/api/shaperoute_api/group_chat.py            (nuovo: le cinque rotte, chi legge, il filtro, la push rada)
services/api/shaperoute_api/app.py                   (install_group_chat)
services/api/shaperoute_api/message_media.py         (stored() per i membri del gruppo, i giri orari guardano le due colonne)
services/api/shaperoute_api/messages.py              (GET /me/conversations/unread: il campo groups, aggiunto)
services/api/shaperoute_api/push.py                  (Kind group_message, i testi, fuori dall'email del giorno)
services/api/shaperoute_api/moderation.py, report_email.py   (il tipo group_message)
services/api/shaperoute_api/notification_list.py     (group_message fuori dalla campanella)
services/api/tests/test_group_chat.py                (nuovo), test_moderation.py
services/api/tests/test_messages.py                  ("groups": 0 nei cinque assert dei non letti)
packages/shared-types/src/groupChat.ts               (nuovo), src/index.ts (export, REPORT_KINDS, ConversationsUnread.groups)
packages/shared-types/fixtures/group-chat*.json      (nuove), conversations-unread.json (il campo groups)
packages/shared-types/test/groupChat.test.ts         (nuovo), moderation.test.ts
docs/API.md («Group chat»), docs/DATABASE.md         (PR di soli documenti)
```

Parte E2 (l'app; lista approvata dal Coordinatore il 2026-12-02, più
`groupDoor.ts` e `GroupMessageSheet.tsx`):
```
apps/mobile/src/groups/GroupChat.tsx, groupChatApi.ts, groupChatReading.ts   (nuovi, coi test)
apps/mobile/src/groups/GroupChatRow.tsx, GroupMessageSheet.tsx              (nuovi: la riga in «Messages», il foglio del messaggio)
apps/mobile/src/groups/groupDoor.ts                    (openGroupChat / closeGroupChat: la chat sopra la pagina o da sola)
apps/mobile/src/groups/GroupPage.tsx (+test)           (il bottone «Chat», la frase di «Mute», GroupPageHost mostra la chat)
apps/mobile/src/messages/ConversationList.tsx          (le chat dei gruppi fra le conversazioni) · Messages.test.tsx
apps/mobile/src/messages/messagesDoor.ts               (withGroups: le chat nel bollino)
apps/mobile/src/notifications/notificationTap.ts, openTarget.ts (+test)   (group_message apre la chat)
apps/mobile/src/i18n/{de,es,fr,it}.ts                  (sette testi)
```
`ProfileLayer.tsx` e `App.tsx` non cambiano: la chat passa da `groupDoor`.
Privacy di E (PR #1850): `about/content/{en,it,de,fr,es}.ts`,
`documents.test.ts`, `site/privacy/**`, `site/tests/privacy.test.mjs`.

## Fuori scope

Tutto `GRUPPI.md` §13. Cambiare le corse di gruppo che non hanno un gruppo:
restano come in `EVENTI.md`.

## Esito

**Fatto il 2026-12-02.** I gruppi ci sono tutti: creare, entrare, chiedere
e invitare, la pagina del gruppo con le uscite (anche senza percorso),
«Delete group», i gruppi in Explore, le push con «Mute» e la chat del
gruppo, con testo e foto, in «Messages» fra le conversazioni. Server al
passo 33 (migrazioni 0087, 0090, 0094); privacy online. **Restano** l'OTA
30, che porta C2, D ed E2 sui telefoni (la fa il Coordinatore), e le prove
dell'utente sul telefono elencate nel Registro (C2, D, E).

**Registro**

- 2026-11-23 · parte 0 in `main` (#1515).
- 2026-11-23 · parte A in `main` (#1538, `ccb318c7`): l'API dei gruppi
  (`API.md` «Groups»), la migrazione `0087_groups.sql`, le tre push coi
  testi approvati dall'utente lo stesso giorno, la campanella, le
  segnalazioni. 45 test in `test_groups.py`. Sul server col prossimo passo
  del Coordinatore (`out/TASK-495/SERVER-A.md` e `check_a.sql` nel
  checkout principale, solo letture).
- 2026-11-24 · parte A2 (#1543): `GET /groups/{id}/activity`, i post dei
  membri degli ultimi 14 giorni negli sport del gruppo; armata dal
  Coordinatore, merge al verde.
- 2026-11-24 · parte A e A2 sul server (passo 22 del Coordinatore,
  `080a4e83`): `check_a.sql` torna come atteso.
- 2026-11-24 · parte B scritta; al simulatore (iPhone 17, API e DB usa e
  getta) nove schermate in `out/TASK-495/b/` del checkout principale,
  **approvate dall'utente con i testi** («Sì, approvo»). Trovato e
  corretto lì: un bottone spento non sembrava spento, perché `Tap` mette
  la sua opacità sopra lo stile; ora si spengono anche le parole. Scelta
  dell'utente lo stesso giorno: l'avviso di sicurezza del modulo parla di
  gruppi («MuW doesn't organise or check groups or their outings»).
- 2026-11-24 · privacy: la sezione «Groups» nelle cinque lingue (en e it
  approvati il 23–24, de/es/fr e «o un gruppo» in «Reports» il 24); #1561
  in `main` (`93da3378`), sito copiato dall'utente a `c33f3920`.
- 2026-11-24 · **«Delete group»**: l'utente vuole che l'admin cancelli il
  gruppo anche con membri dentro; testi approvati (bottone, conferma,
  push «{name} deleted the group {title}.» che non apre niente) → parte
  A3, lista dei file approvata dal Coordinatore. La privacy non cambia.
- 2026-11-26 · parte B in `main` (#1560, `7224177b`), col «Sì, unisci»
  dell'utente; esce con il prossimo OTA (la privacy è già online).
- 2026-11-26 · parte A3 (#1629, `98785b9a`): API + app in una PR, nessuna
  migrazione; con un server di prima l'app dice «Something went wrong.» e
  il gruppo resta, quindi l'OTA può partire prima del passo server
  (`out/TASK-495/SERVER-A3.md`). Merge col «Sì, unisci» dell'utente.
- **Prossimo**: OTA della B (Coordinatore) e prova dell'utente sul
  telefono; A3 in `main` e sul server; poi C (uscite di gruppo, anche
  senza percorso: tocca i file di TASK-309, lista al Coordinatore), D
  (Explore e `group_outing_new`), E (chat di gruppo).
- **TASK-309 B2** (la fila del Feed) va alla stessa sessione dopo la
  chiusura di B, con il contesto pulito: brief in
  `out/TASK-309/AVVIO-B2.md` del checkout principale.
- 2026-11-27 · parte 0 di C e D (`out/TASK-495/PARTE-0-C-D.md`): ordine
  309 B2 → C1 (API, subito) → C2 (app, dopo B2) → D (solo la sezione di
  Explore: `GET /groups` c'è dalla parte A) → E. Il Coordinatore approva
  C1 e assegna la `0090`. La push `group_outing_new` passa da D a C1.
- 2026-11-27 · **privacy**: la pagina online non dice che i membri del
  gruppo vedono ritrovo e «Destination» di un'uscita. Serve una frase
  nuova nelle cinque lingue, col sì dell'utente, **prima dell'OTA di C2**;
  la PR della privacy al turno del Coordinatore.
- 2026-11-27 · parte C1 scritta (API, migrazione `0090`, 20 test in
  `test_group_outings.py`), PR **#1704**; il testo della push
  `group_outing_new` aspetta il sì dell'utente. Dopo l'unione, il passo
  server del Coordinatore.
- 2026-11-27 · **scelta dell'utente Q1** («Sì, così»): un'uscita si crea
  dalla pagina del gruppo con «New outing» («With a route» dai Preferiti,
  «Without a route» col ritrovo sulla mappa) e anche dal modulo «Create
  group run» sotto il cuore, con una riga «Group».
- 2026-11-27 · **scelta dell'utente Q2** («Sì, così»): il ritrovo di
  un'uscita senza percorso si sceglie su una mappa che parte dalla zona del
  gruppo, con un tocco lungo che mette il segnaposto, poi trascinabile;
  sotto, «Where exactly» come oggi.
- 2026-11-27 · **scelta dell'utente Q3** («Sì, così»): la scheda di
  un'uscita senza percorso ha l'icona dello sport al posto della linea e la
  «Destination» sotto il titolo; il resto come la scheda di TASK-309 B2.
- 2026-11-27 · **testi della push `group_outing_new` approvati
  dall'utente** («Sì, approvo»), come sono in #1704: en «{name} planned a
  new outing in {group}: {title}», it «{name} ha organizzato una nuova
  uscita in {group}: {title}», più de, es, fr. CI di #1704 verde.
- 2026-11-27 · **scelta dell'utente D** («Sì, però in fondo ad Explore»,
  poi «Proprio in fondo»): la fila «GROUPS NEAR YOU» sta alla fine di
  Explore, dopo tutto il catalogo, con «See all» che apre la ricerca per
  nome e sport. #1704 e #1705 in `main`. Il Coordinatore dà il via a D
  subito (usa solo `GET /groups`, già sul server).
- 2026-11-27 · parte D scritta, PR **#1718**; provata al simulatore
  (iPhone 17e, API del worktree con un database di prova: la fila, «See
  all», nome, sport, la pagina del gruppo; schermate in
  `out/TASK-495/d/`). **Sei testi approvati dall'utente** («Sì,
  approvo»): «GROUPS NEAR YOU», «See all», «No groups near you yet.»,
  «No group found.», «Write at least {count} letters of a group's name.»,
  «The groups could not load. Check the connection and try again.», nelle
  cinque lingue col «tu».
- 2026-11-28 · TASK-309 B2 in `main` (#1654, `d43c88a0`): il via del
  Coordinatore a C2, con il «Sì, avviala» dell'utente.
- 2026-11-28 · **scelta dell'utente sul ritrovo** («Sì, come Pick on
  map»): al posto del tocco lungo con il segnaposto da trascinare (Q2), il
  ritrovo si sceglie come «Pick on map» di Draw: il segnaposto resta al
  centro e sotto si sposta la mappa, che parte dalla zona del gruppo. Così
  la pagina della mappa condivisa non cambia.
- 2026-11-28 · **frase della privacy approvata dall'utente** («Sì,
  approvo»), in fondo a «Groups»: en «If you plan an outing of a group
  without a route, its members see the meeting point exactly where you
  place it on the map and the «Destination» you write; in a public group,
  if you choose «Everyone», anyone on MuW sees them.», it «Se organizzi
  un'uscita di un gruppo senza percorso, i membri del gruppo vedono il
  punto di ritrovo esattamente dove lo metti sulla mappa e la
  «Destination» che scrivi; in un gruppo Public, se scegli «Everyone», li
  vede chiunque su MuW.», più de, es, fr. PR della privacy al turno del
  Coordinatore, dopo 459 C; online prima dell'OTA di C2.
- 2026-11-28 · parte C2 scritta, PR **#1746**: le uscite nella pagina del
  gruppo e nel modulo, il ritrovo sulla mappa, la scheda senza percorso,
  «Start» che registra lo sport. **Dodici testi approvati dall'utente**
  («Sì, approvo»): «Group», «New outing», «Members only», «Destination»,
  «e.g. Cima Tosa, normal route», «Meeting point», «Move the pin», «Move
  the map to put the pin on the meeting point.», «Finish the activity
  under way first.», «With a route», «Without a route», «Choose a
  favorite», nelle cinque lingue col «tu».
- 2026-11-29 · prova al simulatore (iPhone 17e, API del worktree con un
  database di prova, Expo Go): la pagina del gruppo con le uscite, l'uscita
  senza percorso, «New outing», il modulo e la mappa del ritrovo; foto in
  `out/TASK-495/c2/` del checkout principale, **approvate dall'utente**
  («Sì, vanno bene»). Corretto lì: «Publish» spento si vede grigio anche
  nelle parole. PR della privacy **#1753** (frase approvata, coi nomi dei
  bottoni tradotti, scelta dell'utente del 2026-11-28; data 29 novembre).
- 2026-12-01 · **parte C2 fatta**: col «Sì, unisci tutte e tre»
  dell'utente al Coordinatore, in `main` il codice (#1746, `d95a4b71`), la
  privacy (#1753, `34a5f14a`, datata 29 novembre; la copia sul sito la fa
  l'utente) e i documenti (#1754, `fa3ee132`).
- **Resta di C2**: l'OTA, che il Coordinatore fa dopo l'approvazione della
  1.2.0 e con la privacy online, e la prova dell'utente sul telefono (la
  pagina del gruppo con le uscite, «New outing» con e senza percorso, il
  ritrovo sulla mappa, «Start» di un'uscita senza percorso). Poi E (la
  chat del gruppo).
- 2026-12-02 · **parte 0 di E** (la chat del gruppo), data dal
  Coordinatore: il disegno nella sezione «Parte E» (tabelle nuove accanto
  alla chat a due, riuso di foto, filtro, ritmo e `latest`/`?after=`) e le
  **quattro scelte dell'utente**, tutte sulla proposta: «Chat» nella pagina
  e nella scheda «Messages»; i messaggi da quando si entra; push rade
  (una ogni 5 minuti per gruppo) e «Mute» anche per la chat; cancellano
  l'autore, l'admin e i co-admin, senza segnaposto. Lista della parte E1
  mandata al Coordinatore con la richiesta del numero della migrazione.
- 2026-12-02 · **testi della push della chat approvati dall'utente** («Sì,
  approvo»): en «{name} in {group}: {text}», con una foto «{name} in
  {group}: 📷 Photo» o «… 📷 {text}»; it uguale con «📷 Foto», de «in», es
  «en», fr «dans … :». Parte E1 = PR #1822 (migrazione `0094`, turno di
  `shared-types` dal Coordinatore).
- 2026-12-02 · **parte E1 in `main`** (#1822, `2511b6e8`): le cinque rotte
  della chat, la migrazione `0094` (0,94 s su 200 mila foto, nessuna
  riscrittura), la push rada, il tipo `group_message` nelle segnalazioni.
- 2026-12-02 · **privacy di E in `main`** (#1850, `f4608b3c`), le due
  frasi della chat in fondo a «Groups» nelle cinque lingue, approvate
  dall'utente (en e it, poi de, fr, es); data 2 dicembre 2026.
- 2026-12-02 · **parte E2**, PR **#1860**: la chat del gruppo nell'app.
  «Chat» nella pagina del gruppo, per i membri; la chat da sola da
  «Messages» e dalla push; il titolo della chat apre la pagina del gruppo;
  tenendo premuto un messaggio, «Delete this message for everyone?» (il
  proprio, o tutti per admin e co-admin) e «Report this message»; la foto
  dal «+». Lettura come la chat a due (5/15/30 s, `latest`/`?after=`,
  una pagina intera al minuto). **Sette testi approvati dall'utente**
  («Sì, approvo»): «Chat», «Write to the group…», «No messages yet. Say hi
  to the group.», «Delete this message for everyone?», «Opens the group's
  page», «This chat is only for the group's members.» e la frase di
  «Mute», ora «Mute stops the news of new outings and of the chat.».
- 2026-12-02 · prova al simulatore (iPhone 17, API del worktree con un
  database di prova, Expo Go; `out/TASK-495/e2/` del checkout principale,
  con `seed.py`): la lista, la chat, il foglio del messaggio, il bottone
  «Chat». Corretto lì: tornando dalla chat a «Messages» la riga del gruppo
  teneva il numero dei non letti; ora la lista si rilegge quando la chat
  si chiude. Passo server 33 del Coordinatore (`b7ae9646`): la `0094` sul
  server, le rotte rispondono 401 senza utente. #1860 armata dal
  Coordinatore col «Sì, tutte» dell'utente, unita al verde.
- **Resta di E**: l'OTA 30 e la prova dell'utente sul telefono, con due
  account nello stesso gruppo: scrivere e ricevere (anche una foto), la
  push che apre la chat, il numero in «Messages», «Mute», cancellare e
  segnalare un messaggio.
