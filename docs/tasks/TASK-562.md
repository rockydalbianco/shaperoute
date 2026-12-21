# TASK-562 — «Send to a friend» su un post di piano o di routine

**Stato**: Done (2026-12-05) · B1 (#2023) in `main` e sul server col
passo 42; B2 = #2066 («pronta» a fork 4). Esito: piani e routine si
mandano in chat con una scheda loro. Resta l'OTA (e la prova sul
telefono)
**Fase**: 5 · **Filone**: piccola corsia
**Branch**: parte 0 `docs/TASK-562-part-0`, senza PR (la raccoglie fork 4
nel lotto docs); poi una PR per parte
**ADR**: nessuna prevista · **Migrazioni**: nessuna
**Numero**: dato dal Coordinatore (fork 4) il 2026-12-05
**Dipende da**: TASK-455 (post allegato nei messaggi, ADR-0382), TASK-485
(post di un piano), TASK-466 E (post di una routine di stretching)
**Si incrocia con**: TASK-556 D1a (#2018) e TASK-561 fetta 4, che hanno
`messages/SendToFriend.tsx`, ConversationList/Screen e NewMessage: questo
task non li tocca

## Il problema

Nel Feed, sotto un post di un **piano** della palestra (TASK-485) o di
una **routine** di stretching (TASK-466 E), «Share» apre il foglio con
«Send to a friend». Si sceglie l'amico, si manda, e il server risponde
**404** («No drawing with this id.»): il messaggio non parte. Per i piani
è così dal TASK-485; visto il 2026-12-05 dalla sessione della 466 EC.

## Dove

- **Server** — `services/api/shaperoute_api/messages.py`:
  - `_sendable_post` (riga ~774) legge il post con
    `FROM drawings d JOIN runs r ON r.id = d.run_id`. Un post di piano o di
    routine è un disegno **senza corsa** (`d.run_id` nullo, il piano in
    `d.plan`, la routine in `d.stretch_routine`; `drawings.py`,
    `_SEEN_FIELDS`): il JOIN non trova niente, e il 404 è quello di un id
    che non c'è.
  - `_post_cards` (riga ~729), che fa la scheda del post dentro la chat, ha
    lo stesso JOIN e prende dalla corsa forma, parola, stile, distanza e
    sport (`PostCardBody`): anche passato il controllo, la scheda di un
    piano non uscirebbe.
- **App** — `apps/mobile/src/feed/PostActions.tsx`, riga ~220: «Share» è
  già nascosto sui post di sole foto (`isPhotoPost`, TASK-312 C) e della
  notte di sonno (`isSleepPost`, TASK-467 E), che non hanno corsa neanche
  loro e «non si mandano in chat». Piani e routine sono rimasti fuori da
  quella condizione. `feed/PostShareSheet.tsx` mostra «Send to a friend» a
  chiunque abbia un account e un'API coi messaggi (`usePostSendable`),
  senza guardare il tipo del post.
- `PLAN_SOURCE` e `ROUTINE_SOURCE` esistono già in
  `packages/shared-types` (`planPosts.ts`, `stretchRoutines.ts`).

## Riproduzione

Un test del server, sul modello di
`tests/test_message_posts.py::test_a_post_is_sent_as_a_pointer`, con il
post pubblicato come in `tests/test_plan_posts.py::published`:

```python
def test_a_plan_post_can_be_sent(client: TestClient) -> None:
    ada, bob = talking(client)
    post_id = published_plan(client, ada)["id"]  # PUT /me/plan-posts/{key}
    answer = attach(client, ada, bob, post_id)
    assert answer.status_code == 200  # today: 404, NO_DRAWING
```

Lo stesso con `PUT /me/routine-posts/{key}` per la routine. Oggi
entrambi danno 404 con `NO_DRAWING`. Il test non è stato lanciato in
locale (il Mac si blocca sotto carico; il database dei test è in CI): il
404 si legge dal codice sopra. Con la strada (b) diventa il test della
parte B; con la (a) la verifica è nell'app (il foglio non offre l'invio).

## Le due strade

- **(a) Solo app** — sui post di piano e di routine il foglio di «Share»
  non offre «Send to a friend», come oggi sui post di foto e del sonno.
  «Share» resta se il post ha altro da offrire (il link, o «Poster and
  video» sul proprio); altrimenti sparisce, come sugli altri post senza
  corsa.
  - Nessun testo nuovo, niente server, va in OTA.
  - File: `feed/PostActions.tsx`, `feed/PostShareSheet.tsx`, i loro test
    (`PostActionsShare.test.tsx`, `PostShareSheet.test.tsx`); al più un
    file nuovo piccolo per «questo post si può mandare».
- **(b) Server e app** — piani e routine si mandano davvero.
  - Server: `_sendable_post` legge il disegno senza obbligare la corsa
    (`LEFT JOIN`, e il controllo di chi lo vede resta
    `drawing_seen_sql`); `_post_cards` dà per un post senza corsa una
    scheda sua (titolo, autore, tipo «plan» o «routine», nessuna linea),
    e il tipo nuovo va detto anche alle app di prima (un'app che non lo
    conosce vede l'etichetta, come per `READS_POST`).
  - App: la scheda del post in chat deve saper mostrare un piano e una
    routine. Quei file sono in `messages/`, oggi della 556 D1a e poi della
    561 fetta 4: si fa dopo di loro.
  - Va col passo 42 del server, poi l'OTA; probabilmente testi nuovi
    (i18n a turno).

**Proposta**: (a) adesso, piccola e senza server; (b) come seguito, se
l'utente vuole poter mandare un piano o una routine a un amico.

## Scelte dell'utente (parte 0)

1. **Piani e routine in chat**: (a) togliere «Send to a friend» da quei
   post, oppure (b) farli mandare davvero? Proposta: (a) adesso, (b)
   dopo, se la vuole. → **«Falli mandare davvero»** (b), 2026-12-05

## Parti e lista dei file (da approvare da fork 4)

`m/` = `apps/mobile/src/`, `api/` = `services/api/`. Strada (b), scelta
dall'utente.

- **B1 — server**: il post di piano o di routine si manda e la chat lo
  mostra.
  - `api/shaperoute_api/messages.py`:
    - `_sendable_post` con `LEFT JOIN runs`, così passano il piano
      (`d.plan`) e la routine (`d.stretch_routine`). I post di foto e del
      sonno restano non mandabili: l'app non offre «Share» su quelli.
      `drawing_seen_sql` resta il controllo di chi lo vede.
    - `_post_cards` con `LEFT JOIN runs` e la condizione
      `reads.drawings_sql()` (`reads.py`): un'app che non legge `plans` o
      `routines` non riceve la scheda e vede quello che vede oggi per un
      post sparito.
    - `PostCardBody` con un campo nuovo facoltativo `source`
      (`plan` / `routine`; null per una corsa) e i dati per la scheda
      (nome del piano o della routine). `activity` e `distance_m` di un
      post senza corsa sono da fissare nella B1, senza rompere le app di
      prima.
  - `packages/shared-types/fixtures/message-post.json` e i tipi di
    `MessagePostCard` in `packages/shared-types/src/` (contratto
    condiviso: campo nuovo facoltativo, mai tolto né cambiato).
  - `api/tests/test_message_posts.py`: il test di riproduzione
    (piano e routine mandati, scheda letta da chi legge `plans` /
    `routines`, assente per chi non li legge).
  - Va col **passo 42** del server. Nessuna migrazione: `messages.post_id`
    punta già a `drawings`.
- **B2 — app**: la scheda in chat di un piano e di una routine.
  - `m/messages/PostCard.tsx`, `m/messages/messagePost.ts` e i loro test:
    per un post di piano o di routine, titolo, autore e il tipo, senza la
    linea; un tocco apre il post come dal Feed.
  - Testi: si riusano quelli dei post di piano e di routine del Feed; se
    ne serve uno nuovo, si chiede all'utente e si aspetta il turno i18n.
  - Da verificare con fork 4: `PostCard.tsx` e `messagePost.ts` non sono
    nella lista della 556 D1a e della 561 fetta 4 (`SendToFriend`,
    ConversationList/Screen, NewMessage), ma stanno in `messages/`. Se uno
    di quei task li tocca, la B2 aspetta.
  - Dopo il passo 42, in OTA.

Ordine: B1 → passo 42 → B2 → OTA. Nessun codice prima del via di fork 4.

## Criteri di accettazione

- [x] Un post di piano e uno di routine si mandano a un amico: niente più
      404 (test del server).
- [x] Chi legge `plans` / `routines` vede in chat la scheda del piano o
      della routine; un'app che non li legge non riceve la scheda (test).
- [x] I post di foto e del sonno restano non mandabili (test).
- [x] Il contratto `message-post.json` ha solo campi in più (test dei
      fixture).
- [x] La scheda in chat mostra il piano o la routine e si apre col tocco
      (test dell'app).
- [x] Test toccati verdi e `tsc` pulito in locale; il resto in CI.

## Stato

- 2026-12-05 — parte 0 aperta nella sessione che ha chiuso la 538. Nessuna
  PR, branch, worktree o sessione con la 562. Letti `messages.py`
  (`_sendable_post`, `_post_cards`), `drawings.py` (`_SEEN_FIELDS`),
  `feed/PostActions.tsx`, `feed/PostShareSheet.tsx`. Scelta 1 da fare
  all'utente.
- 2026-12-05 — l'utente sceglie (b): piani e routine si mandano davvero.
  Parti B1 (server, passo 42) e B2 (scheda in chat, app); lista a fork 4.
- 2026-12-05 — fork 4 approva la lista; via sulla B1. **B1** = #2023:
  `_sendable_post` senza JOIN su runs e con `SENDABLE_SQL` (corsa, piano,
  routine; foto e sonno restano rifiutati); `_post_cards` con `LEFT JOIN`
  e `Reads.drawings_sql()`; `PostCardBody.source` e `name` facoltativi
  (scheda: `activity` `gym` / `stretching`, distanza 0, nessuna linea).
  Fuori lista due file nuovi, detti a fork 4: `fixtures/message-post-plan.json`
  e `test/message-post-plan.test.ts`. In locale 16 test di
  `test_message_posts.py` verdi. `PostCard.tsx` e `messagePost.ts` sono
  liberi per la B2 (fork 4); la B2 mostra foto all'utente prima della PR.
- 2026-12-05 — passo 42 fatto (95059555): B1 viva. **B2** = #2066: in chat
  la scheda di un piano o di una routine dice il tipo in alto («Workout
  plan» / «Stretching routine», testi del Feed, nessun i18n), poi il
  titolo o il nome e «by {user}», senza linea. Dalla foto del simulatore
  (fixture, `out/TASK-562/b2-chat-card.png`) è uscita una correzione: in
  italiano «PIANO DI ALLENAMENTO» era tagliato, ora va su due righe.
  L'utente ha detto «Sì, così». `UI.md` aggiornato. Task chiuso: resta
  l'OTA.
