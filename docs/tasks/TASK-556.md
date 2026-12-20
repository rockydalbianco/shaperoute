# TASK-556 — Foto delle persone come indirizzi

**Stato**: Done · 2026-12-05 · A #1988, B #2007, C #2012, D1a #2018, D1b
#2020 in main, D2 #2027 armata; server col passo 41; D1a e D1b nell'OTA 36,
D2 nella successiva
**Fase**: 5 · **Filone**: corsia piccola delle «Migliorie 12-04» (gruppo 4,
punto S8)
**Branch**: parte 0 `docs/TASK-556-part-0` (senza PR: la raccoglie il
Coordinatore); codice `feat/TASK-556-a-...`, `-b-`, `-c-`, `-d1-`, `-d2-`,
una PR per parte, da `origin/main`
**ADR**: ADR-0440 (dal Coordinatore, fork 4, 2026-12-05) · nessuna migrazione
**Dipende da**: TASK-543 (ADR-0429: `photo_urls` in `X-MuW-Reads`,
`photo_url` nella chat del gruppo), TASK-355 B e TASK-497 (`avatars.py`,
`avatar_url`, la foto piccola a un indirizzo suo; `CommentAvatar`
nell'app), TASK-387 (`X-MuW-Reads`, ADR-0328)
**Si incrocia con**: TASK-548 (yoga, `yoga_classes.py`), TASK-495 (gruppi,
`groups.py`, `group_runs.py`), TASK-555 (server, punti piccoli): i file
condivisi li assegna il Coordinatore

## Obiettivo

L'utente il 2026-12-04 ha approvato le «Migliorie 12-04»
(`out/prova-app-2026-12-04/PROPOSTE.md`, gruppo 4, punto S8). Oggi la foto
di una persona viaggia in base64 dentro il JSON di quasi ogni lista
(campanella, posta, ricerca, follower, bloccati, contatti, squadre, uscite,
membri dei gruppi, live, yoga) e del profilo, e il database legge il JPEG
intero salvato a ogni riga. Il telefono non la può tenere in cache: la
stessa faccia torna a ogni apertura e a ogni aggiornamento.

Alla fine:

1. ogni risposta che porta una persona porta anche `photo_url`, l'indirizzo
   versionato di `avatars.py`; il profilo l'indirizzo della foto grande;
2. un'app che dice `photo_urls` in `X-MuW-Reads` non riceve più il base64
   e il server non legge più i JPEG per quelle righe;
3. l'app mostra le foto dai loro indirizzi, con il base64 come ripiego, e
   poi dice `photo_urls`.

**Vincolo**: le app già installate continuano a vedere tutto come oggi
(solo campi aggiunti, nessun campo tolto o cambiato per chi non dice
`photo_urls`). Prima il server, poi l'app. Nessuna modifica al motore,
nessuna dipendenza, impronta iOS `5e1b5ce5` invariata (solo JS).

## Contesto da leggere

- `out/TASK-556/PARTE-0.md` (checkout principale): l'elenco di endpoint e
  schermate con le righe, la misura, la proposta
- `out/prova-app-2026-12-04/lettura/api-ai.md` §5
- ADR-0429 (`grep -n "ADR-0429" docs/DECISIONS.md`) e `docs/tasks/TASK-543.md`
  parte A: il modello
- `docs/API.md` «Quello che un'app sa leggere: `X-MuW-Reads`»
- `services/api/shaperoute_api/avatars.py`, `follows.py` (`PersonBody`,
  `PERSON_COLUMNS`, `_person`), `group_chat.py` (`message_columns`)
- `apps/mobile/src/social/CommentAvatar.tsx`, `api/people.ts`, `api/reads.ts`

## Lo stato di oggi (letto il 2026-12-05 su `main` 32e44779)

- `follows.py:315` `PERSON_COLUMNS = "u.public_id, u.username, p.jpeg"` e
  `_person(row)` (`:274`, `SMALL_PHOTOS.of` → base64 128 px) servono 17
  endpoint in 11 file (tabella in `PARTE-0.md` §2). Il profilo
  (`profiles.py:210,248`) manda la foto 256 px intera in base64.
- La foto piccola in base64 pesa ~8 KB a persona (5–12 KB), il JPEG letto
  dal DB ~19 KB (9–28 KB). Una pagina della campanella con 30 persone
  diverse: ~253 KB (170 KB gzip) contro ~8 KB con gli indirizzi; 20 persone
  di una lista ~167 KB contro ~6 KB; le prenotazioni yoga fino a ~836 KB.
- Già per indirizzo: Feed, commenti, attività del gruppo, chat del gruppo
  (lato server). L'app non legge ancora nessun `photo_url` di persona, la
  chat del gruppo compresa; mostra un indirizzo solo con `CommentAvatar` e
  nel Feed.
- L'app manda `X-MuW-Reads` in ogni chiamata (`api/accounts.ts`, `ask`).

## Cosa fare

Le scelte tecniche sono **decise dall'agente su delega dell'utente** (ADR
dal Coordinatore). Nessuna scelta di prodotto: niente cambia a vista.

### Server — regole comuni (A, B, C)

1. **Lo stesso valore `photo_urls`** di ADR-0429, letto per tutte le
   persone: `READS_PHOTO_URLS` e `photo_urls_of(header)` in `avatars.py`
   (`group_chat.py` resta com'è; può importarli più avanti).
2. **`person_columns(photo_urls)`** in `follows.py`, accanto a
   `PERSON_COLUMNS`: `u.public_id, u.username, p.updated_at AS photo_at` più
   `NULL::bytea AS jpeg` per chi dice `photo_urls`, `p.jpeg` per gli altri.
   `_person` mette `photo_url = avatar_url(public_id, photo_at)` (`null`
   senza foto) e `photo` come oggi (che con `NULL::bytea` è `null`).
3. **`PersonBody.photo_url: str | None`** sempre presente: lo ereditano
   `MemberBody`, `ContactPersonBody`, `YogaTeacherBody`. Le query scritte a
   mano (`group_runs.py:230`, `planned_lives.py:188,203`) leggono anche
   `p.updated_at AS photo_at`.
4. **Ogni rotta toccata passa il valore** dall'header fino alla query; senza
   l'header, risposta identica a oggi più `photo_url`.

### Parte A — base e liste di persone

`avatars.py` (costante, `photo_urls_of`; `side=256` vedi parte C),
`follows.py` (`GET /users?q=`, `/me/followers`, `/me/following`,
`/me/follow-requests`), `moderation.py` (`GET /me/blocked`),
`contact_people.py` (`POST /people/from-contacts`), `game_teams.py`
(`/game/teams`). Tipi: `Person.photo_url?: string | null` in
`packages/shared-types/src/index.ts`, `READS_PHOTO_URLS` (con
`READS_GROUP_CHAT_PHOTO_URLS` come alias). Fixture: `people.json`,
`people-page.json`, `contacts-people.json`, `game-team.json`.

### Parte B — campanella e posta

`notification_list.py` (`GET /notifications`, `actor`), `messages.py`
(`GET /me/conversations`, `GET /conversations/{id}/messages` `person`,
`post.author` dei post allegati). Fixture: `notifications.json`,
`conversations.json`, `messages.json`, `message-post.json`.

### Parte C — gruppi, uscite, live, yoga, profilo

`groups.py` (`/groups/{id}/members`, `/groups/{id}/requests`),
`group_runs.py` (`organiser`, `faces`, `people` di liste e dettaglio),
`planned_lives.py` (`owner`), `yoga_classes.py` (`teacher`, prenotazioni),
`profiles.py`: `PublicProfileBody.photo_url` =
`/users/{id}/photo?v=<µs>&side=256`, e `avatars.py` che con `side=256` dà il
JPEG salvato così com'è (stessi controlli e stesso `Cache-Control`); con
`photo_urls` il profilo non legge il JPEG e `photo` è `null`. Tipi:
`PublicProfile.photo_url?`, `owner` in `plannedLive.ts`. Fixture dei gruppi,
delle uscite, delle live, dello yoga e `public-profile.json`.

### Passo sul server

Dopo A, B, C in `main`: il Coordinatore lo prepara, col sì dell'utente.

### Parte D — l'app (dopo il passo sul server)

- **D1**: `PersonPhoto` (file nuovo, sul modello di `CommentAvatar`: la
  lettera sotto, la foto all'indirizzo con token e chiave sopra; senza
  `photo_url` il base64 come oggi) in ogni schermata di `PARTE-0.md` §3,
  chat del gruppo compresa (`sender.photo_url`), e il profilo con
  `photo_url` grande. Funziona col server vecchio e col nuovo.
- **D2**: `photo_urls` in `READS` (`api/reads.ts`), solo quando nessuna
  schermata legge più soltanto `photo`. Poi OTA (Coordinatore, col sì
  dell'utente).

## Criteri di accettazione

Test deterministici: pytest sul database dei test, jest con `CI=true`.

Server (A, B, C, ognuna per i suoi endpoint)
- [ ] Senza `photo_urls`: `photo` in base64 identico a oggi sugli stessi
      dati, più `photo_url` = `avatar_url(...)`; `null` senza foto.
- [ ] Con `X-MuW-Reads: swimming,photo_urls` (anche con spazi e
      maiuscole): `photo` è `null`, `photo_url` come sopra.
- [ ] Una foto nuova cambia l'indirizzo.
- [ ] Con `photo_urls` le query non leggono `p.jpeg` (connessione che
      registra il testo SQL, come in TASK-543).
- [ ] Profilo (C): `GET /users/{id}/photo?v=…&side=256` dà il JPEG salvato,
      stessi `404` (blocco, senza foto, id sbagliato) e `Cache-Control` della
      piccola; `side` assente o diverso → la piccola come oggi.
- [ ] Le fixture toccate passano in pytest (`model_validate`) e in
      `packages/shared-types` (tsc + test).
- [ ] `ruff`, `black`, mypy puliti sui file toccati; nessun campo tolto,
      nessuna migrazione, nessuna dipendenza.

App (D)
- [ ] Ogni schermata di §3 mostra la foto da `photo_url` con le
      intestazioni di ogni chiamata; senza `photo_url` (API di prima) dal
      base64; senza nessuna dei due la lettera; un indirizzo che non
      risponde lascia la lettera.
- [ ] D2: `readsHeaders()` contiene `photo_urls`; nessun uso di
      `personPhotoUri`/`profilePhotoUri` rimasto senza ripiego all'indirizzo.
- [ ] `tsc` pulito; test jest dei file toccati verdi; impronta iOS
      invariata (nessun pacchetto nativo).

## File toccati

Parte 0 (questo branch, documenti):

```
docs/tasks/TASK-556.md            (nuovo)
```

Parte A (PR #1988; `avatar_url` passa in `follows.py` per evitare un import
circolare, `avatars.py` lo reimporta; `groupChat.ts` non serve: la sua
costante resta com'è):

```
services/api/shaperoute_api/avatars.py
services/api/shaperoute_api/follows.py
services/api/shaperoute_api/moderation.py
services/api/shaperoute_api/contact_people.py
services/api/shaperoute_api/game_teams.py
services/api/shaperoute_api/group_chat.py         (una riga in _sender)
services/api/tests/test_person_photo_urls.py      (nuovo)
services/api/tests/test_group_chat_sender_unchanged.py (nuovo)
services/api/tests/test_follows.py                (chiavi esatte + photo_url)
services/api/tests/test_contact_people.py         (idem)
services/api/tests/test_game_teams.py             (idem)
services/api/tests/test_yoga_classes.py           (idem, due righe)
packages/shared-types/src/index.ts                (Person, READS_PHOTO_URLS)
packages/shared-types/test/follows.test.ts
packages/shared-types/test/contactsPeople.test.ts
packages/shared-types/fixtures/people.json
packages/shared-types/fixtures/people-page.json
packages/shared-types/fixtures/contacts-people.json
packages/shared-types/fixtures/game-team.json
```

Parte B:

```
services/api/shaperoute_api/notification_list.py
services/api/shaperoute_api/messages.py
services/api/tests/test_bell_mail_photo_urls.py   (nuovo)
packages/shared-types/fixtures/notifications.json
packages/shared-types/fixtures/conversations.json
packages/shared-types/fixtures/messages.json
packages/shared-types/fixtures/message-post.json
```

Parte C:

```
services/api/shaperoute_api/groups.py
services/api/shaperoute_api/group_runs.py
services/api/shaperoute_api/planned_lives.py
services/api/shaperoute_api/yoga_classes.py
services/api/shaperoute_api/profiles.py
services/api/shaperoute_api/avatars.py            (side=256)
services/api/tests/test_groups_profile_photo_urls.py (nuovo)
packages/shared-types/src/index.ts                (PublicProfile)
packages/shared-types/src/plannedLive.ts
packages/shared-types/fixtures/group-members.json
packages/shared-types/fixtures/group-run.json
packages/shared-types/fixtures/group-runs.json
packages/shared-types/fixtures/group-runs-of-profile.json
packages/shared-types/fixtures/group-outing.json
packages/shared-types/fixtures/group-outings.json
packages/shared-types/fixtures/lives-page.json
packages/shared-types/fixtures/planned-live.json
packages/shared-types/fixtures/yoga-class.json
packages/shared-types/fixtures/yoga-classes.json
packages/shared-types/fixtures/my-yoga-classes.json
packages/shared-types/fixtures/yoga-class-bookings.json (da B: viene da yoga_classes.py)
packages/shared-types/fixtures/public-profile.json
services/api/tests/test_profiles.py               (chiavi esatte)
packages/shared-types/test/accounts.test.ts       (chiavi esatte)
packages/shared-types/test/yogaClasses.test.ts    (chiavi esatte)
```

Parte D1 / D2 (dopo C in `main`; il passo sul server non serve prima: ogni
schermata legge `photo_url` se c'è, se no il base64 come oggi).

L'indirizzo si legge come le foto dei disegni (`drawingPhotoSource` in
`api/drawings.ts`): `{ uri: baseUrl + photo_url, headers: token + chiave }`.
`personPhotoSource(baseUrl, token, person)` in `api/people.ts` dà quello, o
`null` senza `photo_url`; `PersonPhoto` disegna la lettera e il base64 sotto
(`Avatar`), l'indirizzo sopra, come `CommentAvatar`. Le schermate passano il
`baseUrl` e il token che hanno già; `PersonLine` dei gruppi prende la foto
dai chiamanti.

D1a — posta, campanella, persone:

```
apps/mobile/src/profile/PersonPhoto.tsx           (nuovo)
apps/mobile/src/profile/PersonPhoto.test.tsx      (nuovo)
apps/mobile/src/api/people.ts                     (personPhotoSource)
apps/mobile/src/api/people.test.ts
apps/mobile/src/bell/BellOverlay.tsx
apps/mobile/src/messages/ConversationList.tsx
apps/mobile/src/messages/ConversationScreen.tsx
apps/mobile/src/messages/ConversationScreen.test.tsx
apps/mobile/src/messages/NewMessage.tsx
apps/mobile/src/messages/NewMessage.test.tsx
apps/mobile/src/messages/SendToFriend.tsx
apps/mobile/src/liveShare/SendLiveSheet.tsx
apps/mobile/src/liveShare/SendLiveSheet.test.ts
apps/mobile/src/social/PeopleSearch.tsx
apps/mobile/src/social/PeopleSearch.test.tsx
apps/mobile/src/social/FollowLists.tsx
apps/mobile/src/social/FollowLists.test.tsx
apps/mobile/src/social/BlockedPeople.tsx
apps/mobile/src/social/BlockedPeople.test.tsx
apps/mobile/src/social/ContactsFriends.tsx
apps/mobile/src/social/ContactsFriends.test.tsx
```

D1b — gruppi, uscite, gioco, yoga, profilo (dopo D1a in `main`):

```
apps/mobile/src/groups/GroupSubPage.tsx           (PersonLine: la foto)
apps/mobile/src/groups/GroupMembers.tsx
apps/mobile/src/groups/GroupMembers.test.tsx
apps/mobile/src/groups/GroupRequests.tsx
apps/mobile/src/groups/GroupRequests.test.tsx
apps/mobile/src/groups/GroupInvite.tsx
apps/mobile/src/groups/GroupInvite.test.tsx
apps/mobile/src/groups/GroupPage.tsx
apps/mobile/src/groups/GroupPage.test.tsx
apps/mobile/src/groups/GroupChat.tsx              (sender.photo_url)
apps/mobile/src/groups/GroupChat.test.tsx
apps/mobile/src/groupRuns/GroupRunsRow.tsx
apps/mobile/src/groupRuns/GroupRunsRow.test.tsx
apps/mobile/src/game/TeamView.tsx
apps/mobile/src/yoga/classes/ClassPage.tsx        (insegnante, prenotazioni)
apps/mobile/src/yoga/classes/ClassPage.test.tsx
apps/mobile/src/api/profiles.ts                   (foto grande)
apps/mobile/src/api/profiles.test.ts
apps/mobile/src/profile/UserProfilePage.tsx
apps/mobile/src/profile/UserProfilePage.test.tsx
```

D2 — l'app dice `photo_urls` (dopo D1b in `main` e A+B+C sul server):

```
apps/mobile/src/api/reads.ts
apps/mobile/src/api/reads.test.ts
```

Poi OTA (Coordinatore, col sì dell'utente). Fuori: `social/commentsDoor.ts`
(ripiego per un'API più vecchia di TASK-497, che il server non è più).

Chiusura (branch docs): `docs/tasks/TASK-556.md`, `docs/API.md`,
la voce ADR in `docs/DECISIONS.md`.

## Fuori dal perimetro

- Le foto **dei gruppi** nelle liste dei gruppi (`groups.py:224`,
  `photo`/`big_photo`): stesso difetto, l'indirizzo esiste già
  (`GET /groups/{id}/photo`); un seguito possibile, da proporre a parte.
- Togliere il base64 alle app che non dicono `photo_urls`: chi non aggiorna
  vedrebbe le iniziali, è una scelta dell'utente, in un task a parte.
- `Cache-Control` lungo (`immutable`) sugli indirizzi versionati: punto 12
  della lettura, non di questo task.

## Esito

2026-12-05 — fatto. Server: ogni persona di campanella, posta, liste,
gruppi, uscite, live e yoga porta `photo_url`; il profilo la foto grande a
`…/photo?v=…&side=256`; chi dice `photo_urls` non riceve più il base64 e il
server non legge il JPEG (A #1988, B #2007, C #2012; sul server col passo
41, 08:16Z). App: `PersonPhoto` e `personPhotoSource` in tutte le schermate
di `PARTE-0.md` §3, chat del gruppo e profilo compresi, col base64 come
ripiego (D1a #2018, D1b #2020); `photo_urls` nell'header, non in `READS`
(D2 #2027). Fuori lista, approvati dal Coordinatore: `group_chat.py`
(`_sender`), i test con le chiavi esatte (`test_follows`,
`test_contact_people`, `test_game_teams`, `test_yoga_classes`,
`test_profiles`, `accounts.test.ts`, `yogaClasses.test.ts`,
`readsSleep.test.ts`), `profile/ProfileHeader.tsx` (+ test).
`commentsDoor.ts` non toccato (ripiego per un'API prima di TASK-497).

D1a e D1b escono con l'OTA 36 (da 9455b443): le schermate leggono già
`photo_url`, il base64 arriva ancora. Resta: l'**OTA dopo D2**
(Coordinatore, col sì dell'utente), che toglie il base64, e la prova sul
telefono: campanella, posta, un gruppo, un profilo con la foto. Se un
indirizzo non carica si vede l'iniziale (dopo D2 il base64 non arriva
più). Seguito possibile, da proporre a parte: le foto dei gruppi nelle
liste dei gruppi, stesso modello.
