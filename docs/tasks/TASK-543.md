# TASK-543 — Gruppi lato server: foto per indirizzo, push fuori dalla richiesta, pagine più leggere

**Stato**: Done · 2026-12-03 · B #1892, A #1893, C #1894 in `main`;
resta il passo 36 sul server (Coordinatore, col sì dell'utente)
**Fase**: 5 · **Filone**: Gruppi (corsia piccola delle «Migliorie 12-03»)
**Branch**: parte 0 `docs/TASK-543-part-0` (senza PR: la raccoglie il
Coordinatore); codice `feat/TASK-543-a-...`, `feat/TASK-543-b-...`,
`feat/TASK-543-c-...`, una PR per parte
**ADR**: ADR-0429 · numeri dal Coordinatore (fork 3) il 2026-12-03
**Dipende da**: TASK-495 (gruppi e chat del gruppo, ADR-0402, in `main`),
TASK-355 B (`avatars.py`, la foto piccola a un indirizzo suo), TASK-486
(l'attrezzatura, `gear.photo_url`), TASK-387 (`X-MuW-Reads`, ADR-0328)
**Si incrocia con**: TASK-537 (stessa area, lato app: parte **dopo** questa
parte 0 e legge i campi nuovi solo dopo il passo server di questo task)

## Obiettivo

L'utente il 2026-12-03 ha approvato le «Migliorie 12-03»
(`out/prova-app-2026-12-03/PROPOSTE.md`, sezione D, gruppo S1). Questo task
ne fa la parte server, punti O11, O12 e la parte server di O13. Alla fine:

1. la chat del gruppo non manda più la foto di chi scrive in base64 dentro
   ogni messaggio a un'app che sa leggere un indirizzo, né la foto del
   gruppo a ogni pagina;
2. i push di un messaggio, di un'uscita nuova o annullata, di un gruppo
   eliminato non girano più nel thread della richiesta: «Send» e
   «Pubblica» rispondono senza aspettare i destinatari;
3. il controllo «sono membro?» della chat non legge il JPEG del gruppo, il
   dettaglio di un'uscita fa una query in meno e dice da sé se chi guarda
   la può annullare (`may_cancel`).

**Vincolo**: le app già installate (con la chat dell'OTA 30) continuano a
vedere tutto come oggi. Solo campi nuovi, nessun campo tolto, nessun campo
che cambia significato per chi non lo chiede. Niente che l'utente veda:
nessuna scelta di prodotto (tutto deciso dall'agente su delega
dell'utente, ADR-0429).

## Contesto da leggere

- `out/prova-app-2026-12-03/PROPOSTE.md` §D, punti O11, O12, O13 (nel
  checkout principale: `out/` non è nel repository)
- `out/prova-app-2026-12-03/lettura/gruppi-chat-attrezzatura.md` punti 1,
  3, 8, 9, 10
- `docs/API.md` «Quello che un'app sa leggere: `X-MuW-Reads`», «Group runs»,
  «Groups» (la chat del gruppo)
- `docs/GRUPPI.md` §8 (notifiche), §15 (la chat)
- ADR-0175 punto 9 (`grep -n "ADR-0175, aggiunta (TASK-497)" docs/DECISIONS.md`):
  il modello della foto per indirizzo nei commenti
- `services/api/shaperoute_api/avatars.py` (`avatar_url`, la rotta),
  `gear.py:334-338` e la rotta `GET /gear/{id}/photo`

## Lo stato di oggi (letto il 2026-12-03 su `main` 442e1538)

- `group_chat.py:136-149`: `MESSAGE_COLUMNS` e `LAST_COLUMNS` leggono
  `p.jpeg` (la foto di chi scrive); `_message()` mette `sender=_person(row)`,
  cioè la foto da 128 px in base64 in `sender.photo`. Lo fanno la pagina
  (`page`), le novità (`news`, `?after=`, ogni 5–30 s), la risposta di
  `POST` (`send`) e ogni riga di `GET /me/group-chats` (`chats`).
- `group_chat.py:336-355`: `_member` fa `LEFT JOIN group_photos` e legge
  `ph.jpeg`; `news`, `send` e `read` lo usano solo per il controllo
  d'accesso e buttano la foto. `_group()` manda la foto del gruppo in
  base64 a ogni pagina e a ogni riga di `/me/group-chats`.
- Non esiste una rotta che dia la foto di un gruppo a un indirizzo: ci sono
  solo `PUT` e `DELETE /groups/{id}/photo` (`groups.py:1255-1271`).
- `group_chat.py:524-543`, `group_runs.py:530-547`, `groups.py:437-454`: i
  tre `_tell` chiamano `pusher.notify` per ogni destinatario nel thread
  della richiesta. `Pusher.notify` (`push.py:785-799`) fa girare lì i
  listener (la campanella, `notification_list.py:313-338`: una transazione
  con un `DELETE` di pulizia su tutta la tabella a ogni riga) e `messages()`
  (3–4 query); solo l'invio a Expo va nel pool (`self.run`). Gruppi fino a
  300 membri (`groups.py:123`).
- `group_runs.py:670-693`: `_detail` legge `PEOPLE_SQL` tre volte (pagina,
  totale, `faces`); `faces` sono le prime `FACES = 3` della stessa pagina
  (`FIRST_PEOPLE = PAGE_SIZE`, stesso ordine `rank, at, public_id`).
- `GroupRunDetailBody` non dice se chi guarda può annullare: l'app chiede
  l'intero gruppo (`GroupRunPage.tsx:122-139`, con la foto da 256 px) per
  saperlo. Chi può annullare: l'organizzatore, o l'admin e i co-admin del
  gruppo di un'uscita di gruppo, prima della partenza, se non è già
  annullata (`group_runs.py:1025-1045`, `_own_before_start` con
  `group_admins=True`).

## Cosa fare

Le scelte tecniche sono in ADR-0429. Tre parti, ognuna una PR, in
quest'ordine (A e B non si toccano: possono anche andare insieme se il
Coordinatore preferisce una PR sola).

### Parte A — La chat del gruppo con le foto per indirizzo (O11, O13 `_member`)

1. **Un valore nuovo di `X-MuW-Reads`: `photo_urls`**, letto in
   `group_chat.py` (come `post` e `live` in `messages.py`, non in
   `reads.py`, che elenca i tipi di corsa).
2. **Campi nuovi**, sempre presenti:
   - `sender.photo_url` nei messaggi (un tipo `GroupChatPersonBody` che
     estende `PersonBody` con `photo_url: str | None`): l'indirizzo di
     `avatar_url(public_id, pp.updated_at)`, `null` senza foto;
   - `group.photo_url` in `GroupChatGroupBody`: `/groups/{id}/photo?v=<µs>`
     dalla `updated_at` di `group_photos`, `null` senza foto.
3. **Con `photo_urls` nell'header** `sender.photo` e `group.photo` sono
   `null` e la query **non legge** i JPEG (né di `profile_photos` né di
   `group_photos`), solo `updated_at`. **Senza** l'header tutto come oggi
   (base64 in `photo`) più i due campi nuovi. Vale per
   `GET /groups/{id}/messages` (pagina e `?after=`),
   `POST /groups/{id}/messages` e `GET /me/group-chats`.
4. **`GET /groups/{group_id}/photo`** in `groups.py`: la foto quadrata
   piccola del gruppo in JPEG (la stessa di `photo` in base64, decodificata),
   `Cache-Control: private, max-age=86400` come `avatars.py`; solo a chi è
   entrato e vede il gruppo (`seen_sql`), `404` senza foto o per un gruppo
   che non vede, come per un id che non c'è.
5. **`_member` senza la foto**: legge `ph.updated_at` invece di `ph.jpeg`;
   `news`, `send` e `read` non toccano più il JPEG del gruppo; solo `page`
   e `chats` lo leggono, e solo per un'app senza `photo_urls`.
6. Fixture e tipi: `group-chat-message.json`, `group-chat-messages.json`,
   `group-chat-news.json`, `group-chats.json` con i campi nuovi;
   `packages/shared-types/src/groupChat.ts` con `photo_url` facoltativo
   (un'API di prima non lo manda). `docs/API.md` nella sezione della chat
   e in «Quello che un'app sa leggere».

### Parte B — I push dei gruppi fuori dalla richiesta (O12)

1. **`Pusher.notify_all(events)`** in `push.py`: mette **un solo** compito
   nel pool che c'è già (`self.run`), che chiama `notify` per ogni evento
   nell'ordine dato. Mai un'eccezione verso chi chiama. `notify` resta
   com'è per tutti gli altri.
2. I tre `_tell` (`group_chat.py`, `group_runs.py`, `groups.py`) costruiscono
   la lista degli eventi e chiamano `notify_all` una volta, sempre dopo il
   commit (come oggi). Stessi destinatari, stessi tipi, stessi testi.
3. **La pulizia della campanella non a ogni riga**: in
   `NotificationList.record` il `DELETE ... WHERE at <= now - KEPT_DAYS`
   gira al più una volta ogni `CLEAN_EVERY` (10 minuti, sull'orologio
   `now` della classe); il `DELETE` della riga uguale e l'`INSERT` restano
   a ogni evento. Le letture filtrano già `at > now - KEPT_DAYS`
   (`notification_list.py:149, 345, 368`): una riga vecchia rimasta qualche
   minuto non si vede. Vale per tutti i tipi della campanella, non solo i
   gruppi (è lì che i gruppi la moltiplicano per 300).

### Parte C — Il dettaglio dell'uscita più leggero (O13, campo server)

1. **`faces = people[:FACES]`** in `_detail`: la terza lettura di
   `PEOPLE_SQL` sparisce; `going` resta il totale vero.
2. **`may_cancel: bool`** in `GroupRunDetailBody`: vero quando
   `POST /group-runs/{id}/cancel` di chi guarda annullerebbe davvero adesso
   (organizzatore, o admin/co-admin del gruppo per un'uscita di gruppo;
   prima della partenza; non già annullata). Calcolato nella query che
   legge già la riga (`_seen_row`), con un `EXISTS`: nessuna query in più.
   In ogni risposta che porta `GroupRunDetailBody` (`GET`, `POST`, `PUT`
   delle uscite e delle corse di gruppo).
3. Fixture `group-run.json` e `group-outing.json` con `may_cancel`;
   `GroupRunDetail` in `packages/shared-types/src/index.ts` con
   `may_cancel?: boolean`; `docs/API.md` «Group runs».

## Criteri di accettazione

Tutti con test deterministici in pytest sul database dei test (nessuna
rete, Expo finto, `run=lambda task: task()` o un `run` che raccoglie i
compiti, orologio iniettato). Test nuovi in file nuovi dove si può.

Parte A
- [ ] Senza `photo_urls`: pagina, `?after=`, `POST` e `/me/group-chats`
      danno `sender.photo` e `group.photo` in base64 identici a oggi, più
      `sender.photo_url` e `group.photo_url` (test che confronta col
      risultato di prima su gli stessi dati).
- [ ] Con `X-MuW-Reads: swimming,photo_urls` (e con spazi e maiuscole):
      `sender.photo` e `group.photo` sono `null`, `sender.photo_url` è
      `avatar_url(...)` di chi scrive e `group.photo_url` è
      `/groups/{id}/photo?v=...`; `null` per chi non ha foto.
- [ ] Una foto nuova (profilo o gruppo) cambia l'indirizzo.
- [ ] `GET /groups/{id}/photo` dà `image/jpeg` con il `Cache-Control` di
      `avatars.py` a un membro e a chi vede un gruppo pubblico; `404` senza
      foto, per un gruppo nascosto a chi chiede (`seen_sql`) e per un id che
      non c'è; `401` senza accesso.
- [ ] Con `photo_urls` le query della chat non leggono nessun JPEG; `news`,
      `send` e `read` non leggono mai il JPEG del gruppo (test sul testo SQL
      eseguito, con una connessione che registra le istruzioni).
- [ ] Le quattro fixture della chat passano sia in pytest
      (`model_validate`) sia in `packages/shared-types` (tsc + test).

Parte B
- [ ] Con un `run` che raccoglie i compiti senza eseguirli: dopo `send` di
      un messaggio, `create` di un'uscita di gruppo, l'annullamento delle
      uscite e l'eliminazione di un gruppo, la risposta arriva con **zero**
      listener chiamati, zero query di `messages()` e **un** compito in
      coda.
- [ ] Eseguito il compito: stessi push e stesse righe della campanella di
      oggi (stessi destinatari, tipi, testi, `group_id`), negli stessi test
      dei moduli dei gruppi che oggi verificano i push.
- [ ] Un evento che fallisce dentro `notify_all` non ferma gli altri e non
      solleva verso chi chiama.
- [ ] Campanella: una riga vecchia di più di `KEPT_DAYS` resta dopo un
      secondo `record` entro `CLEAN_EVERY` dal primo, e va via al primo
      `record` dopo `CLEAN_EVERY` (orologio iniettato); nessuna lettura la
      mostra mentre resta.

Parte C
- [ ] `faces` è uguale ai primi `FACES` di `people`, `going` uguale al
      totale, per un'uscita con 0, 1, 3 e più di `FACES` partecipanti; il
      dettaglio legge `PEOPLE_SQL` due volte, non tre (connessione che
      registra).
- [ ] `may_cancel` è vero per l'organizzatore e per admin e co-admin di
      un'uscita di gruppo prima della partenza; falso per un membro
      qualunque, per un partecipante, dopo la partenza, per un'uscita
      annullata e per l'admin di un gruppo su una corsa di gruppo senza
      gruppo; coincide con l'esito di `cancel` negli stessi casi.
- [ ] `group-run.json` e `group-outing.json` passano in pytest e in
      `packages/shared-types`.

Per tutte
- [ ] `ruff`, `black` e mypy puliti sui file toccati; i test dei file
      toccati verdi in locale (mai la suite intera sul Mac: la fa la CI).
- [ ] Nessun campo tolto da una risposta, nessuna migrazione, nessuna
      dipendenza nuova.

## File toccati

Parte 0 (questo branch, documenti):

```
docs/tasks/TASK-543.md            (nuovo)
docs/DECISIONS.md                 (voce ADR-0429 + riga d'indice)
```

Parte A:

```
services/api/shaperoute_api/group_chat.py
services/api/shaperoute_api/groups.py            (solo la rotta GET /groups/{id}/photo e il suo indirizzo)
services/api/tests/test_group_chat_photo_urls.py (nuovo)
services/api/tests/test_group_photo_route.py     (nuovo)
packages/shared-types/src/groupChat.ts
packages/shared-types/fixtures/group-chat-message.json
packages/shared-types/fixtures/group-chat-messages.json
packages/shared-types/fixtures/group-chat-news.json
packages/shared-types/fixtures/group-chats.json
packages/shared-types/test/groupChat.test.ts     (se il test vuole il campo nuovo)
```

Parte B:

```
services/api/shaperoute_api/push.py               (solo notify_all)
services/api/shaperoute_api/group_chat.py         (solo _tell)
services/api/shaperoute_api/group_runs.py         (solo _tell)
services/api/shaperoute_api/groups.py             (solo _tell)
services/api/shaperoute_api/notification_list.py  (solo la pulizia in record)
services/api/tests/test_group_pushes_in_pool.py   (nuovo)
services/api/tests/test_bell_cleanup.py           (nuovo)
```

Parte C:

```
services/api/shaperoute_api/group_runs.py
services/api/tests/test_group_run_may_cancel.py   (nuovo)
packages/shared-types/src/index.ts                (solo GroupRunDetail.may_cancel)
packages/shared-types/fixtures/group-run.json
packages/shared-types/fixtures/group-outing.json
```

Documenti (nella PR dei documenti del giorno, non nelle PR di codice):
`docs/API.md` (chat del gruppo, «X-MuW-Reads», «Group runs»),
`docs/GRUPPI.md` §8 (i push dopo la risposta), `docs/STATUS.md` (la voce
del task), `docs/archive/COMPLETATI.md` a fine task.

Se un test esistente dei gruppi va adattato (per esempio
`tests/test_group_chat.py`, `tests/test_group_runs.py`,
`tests/test_groups.py`, `tests/test_notification_list.py`), lo si dice al
Coordinatore prima: non è nella lista.

## Fuori scope

- **L'app** (leggere `photo_url`, mandare `photo_urls`, usare
  `may_cancel`, `limit` sulla pagina del gruppo): TASK-537, dopo il passo
  server di questo task.
- Foto per indirizzo fuori dalla chat: card e dettaglio del gruppo
  (`photo`, `big_photo`), elenco membri, card delle uscite (`organiser` e
  `faces` con la foto due volte), richieste. Stesso modello, un task a sé
  se serve.
- Un `messages_many()` che legge `users` e `push_tokens` con `= ANY` per
  tutti i destinatari (scartato per ora in ADR-0429).
- Un `LIMIT` sulle uscite future di un gruppo; togliere `photo` base64
  quando tutte le app leggono l'indirizzo (passo futuro, quando le app di
  prima dell'OTA di TASK-537 non contano più).
- Il push mandato di nuovo appena si è letto (`_recipients`, punto 2 della
  lettura): è O14, lato app, TASK-537.

## Cronologia

- 2026-12-03 · parte 0 (`docs/TASK-543-part-0`); via del Coordinatore:
  B subito, A e C con `packages/shared-types` dopo la #1885, tre PR
  nell'ordine B → A → C.
- 2026-12-03 · **B**, PR #1892: `Pusher.notify_all`, i tre `_tell`, la
  pulizia della campanella ogni 10 minuti; test nuovi
  `test_group_pushes_in_pool.py`, `test_bell_cleanup.py`; 186 test dei
  moduli toccati verdi in locale.
- 2026-12-03 · **A** (branch locale `feat/TASK-543-a-chat-photo-urls`,
  parte server) e **C** (`feat/TASK-543-c-group-run-may-cancel`, server,
  fixture e `index.ts`) scritte e verdi in locale, non pubblicate.
- Il test previsto sul testo SQL con «una connessione che registra» è
  fatto come in `test_comment_author_photos.py`: `psycopg.Connection.execute`
  sostituito per la durata del test.

- 2026-12-03 · **A** #1893 e **C** #1894 aperte da `main` dopo la #1885;
  il Coordinatore ha armato la catena B → A → C, tutte e tre in `main`
  (c8a7c0b9, c6f00475, 2cb40924).

## Esito

Fatto il 2026-12-03. La chat del gruppo manda `sender.photo_url` e
`group.photo_url`, e senza JPEG a chi dice `photo_urls` in `X-MuW-Reads`;
`GET /groups/{id}/photo` serve la foto del gruppo; `_member` non legge più
la foto. I push dei gruppi partono dopo la risposta in un solo compito
(`Pusher.notify_all`), la campanella si pulisce al più ogni 10 minuti. Il
dettaglio dell'uscita ha `may_cancel` e legge chi va due volte invece di
tre. Le app installate vedono tutto come prima. **Resta**: il passo 36 sul
server (il Coordinatore, col sì dell'utente); dopo, la TASK-537 fa leggere
all'app gli indirizzi (con `photo_urls`) e `may_cancel`.
