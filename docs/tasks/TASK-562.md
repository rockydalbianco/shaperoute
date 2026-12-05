# TASK-562 — «Send to a friend» su un post di piano o di routine

**Stato**: Parte 0 · scelta di prodotto da fare all'utente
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
   dopo, se la vuole. → *da chiedere*

## Parti e lista dei file (da approvare da fork 4)

`m/` = `apps/mobile/src/`.

- **A — strada (a)**: `m/feed/PostActions.tsx`, `m/feed/PostShareSheet.tsx`,
  `m/feed/PostActionsShare.test.tsx`, `m/feed/PostShareSheet.test.tsx`;
  forse nuovo `m/feed/sendablePost.ts` (+ test). Niente i18n, niente
  server, niente `messages/`.
- **B — strada (b)**, solo se scelta: `services/api/shaperoute_api/messages.py`,
  `services/api/tests/test_message_posts.py` (+ forse `schemas.py`, che
  sta dentro engine.zip), poi la scheda in `m/messages/` dopo la 556 D1a e
  la 561 fetta 4. Lista precisa nella sua parte 0.

Nessun codice prima del via di fork 4.

## Criteri di accettazione

- [ ] Sotto un post di piano o di routine di un altro il foglio di «Share»
      non ha «Send to a friend»; sotto un post di corsa sì (test).
- [ ] Un post di piano o di routine senza link non ha «Share» (test).
- [ ] Test toccati verdi e `tsc` pulito in locale; il resto in CI.

## Stato

- 2026-12-05 — parte 0 aperta nella sessione che ha chiuso la 538. Nessuna
  PR, branch, worktree o sessione con la 562. Letti `messages.py`
  (`_sendable_post`, `_post_cards`), `drawings.py` (`_SEEN_FIELDS`),
  `feed/PostActions.tsx`, `feed/PostShareSheet.tsx`. Scelta 1 da fare
  all'utente.
