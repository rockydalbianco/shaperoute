# TASK-567 — Scansione difetti 12-05, gruppo 2: server, privacy e account

**Stato**: In corso (parte 0 chiusa, codice dopo il via del Coordinatore)
**Fase**: 5 · **Branch**: `docs/TASK-567-part-0` (parte 0); i branch del
codice sono nelle parti

## Obiettivo

Confermare o scartare le sei voci del gruppo 2 della scansione dei difetti
del 2026-12-05 (`out/prova-app-2026-12-05/PROPOSTE.md`, «Gruppo 2 —
Server: privacy e account»), e dare per quelle confermate la correzione, la
divisione in PR, i file e i test. L'utente ha detto sì al gruppo e alla
sua scelta n. 1 («Togli il mio tag», parte F): sì, come proposto.

## Contesto da leggere

- `services/api/shaperoute_api/follows.py` `apart_sql` (blocco o account
  nascosto: ADR-0228, ADR-0251)
- `services/api/shaperoute_api/drawings.py` `drawing_seen_sql`, `_tagged`,
  `_details`
- `services/api/shaperoute_api/moderation.py` `Moderation.block`
- `services/api/shaperoute_api/push.py` `PushTokens`, `blocked_between`
- `apps/mobile/src/notifications/pushRegistration.ts` (parte B1)
- `docs/API.md`, voci dei tag, dei blocchi e di `/me/push-token`

## Esito della parte 0 (2026-12-05, letto su `origin/main` 51e60eb5)

### Voce 1 — Tag e blocchi: **confermata in tre punti su quattro**

- **Il tag non guarda i blocchi.** `drawings.py:778-791` `_tagged` rifiuta
  solo il doppione, chi non esiste e sé stessi: chi ti ha bloccato (o chi
  hai bloccato tu) si tagga. Lo usano sia il disegno di una corsa
  (`drawings.py:867`) sia il post di sole foto (`photo_posts.py:267`).
  La notifica no: `push.py:872` ferma ogni evento fra bloccati (`blocked_between`,
  `push.py:751`), e la lista delle notifiche lo toglie con
  `drawing_seen_sql` (`notification_list.py:182-190`). Il tag resta però
  scritto e visibile sul post.
- **Il blocco lascia i tag.** `moderation.py:171-198` `block` scrive il
  blocco, cancella i follow nei due versi e chiama gli `on_block`; l'unico
  registrato è delle squadre (`game_teams.py:397`, `:471`). `drawing_tags`
  non si tocca.
- **La lista dei tag non filtra.** `drawings.py:659-666` (`_details`) dà
  ogni riga di `drawing_tags` con nome e `public_id`, a chiunque veda il
  post: un terzo vede «A ha taggato T» anche se A e T si sono bloccati, e
  chi ha bloccato T vede T fra i taggati di un amico.
- **`together.py:268`: scartata.** I taggati sono letti senza filtro, ma la
  traccia a tempo di ognuno passa da `_same_run` (`together.py:289-316`),
  che vuole `drawing_seen_sql` dell'autore sul disegno del taggato: «never
  across a block» (`drawings.py:158-169`, `apart_sql`). Fra due account
  bloccati la traccia non esce già oggi. Un test della parte A lo fissa.

### Voce 2 — Token push dopo il cambio di password: **confermata**

- Il reset (`account_email.py:452-461`) e il collegamento Apple/Google a un
  account non confermato (`sign_in_providers.py:519-529`) cancellano le
  `sessions`, non i `push_tokens` (`push.py:205-227`; l'unico DELETE per
  account è quello del telefono stesso, `forget`). Un telefono entrato con
  la vecchia password, ora senza sessione, riceve ancora ogni notifica, con
  l'inizio dei messaggi.
- **Trappola per la correzione.** L'app manda il token «once; again only
  for another account, another token or another language»
  (`pushRegistration.ts:16-18`, `:56-63`); lo ripulisce solo quando lo
  spegni o esci tu (`takeBackPushToken`, `:77-94`). Dopo un reset il
  telefono del proprietario rientra con lo stesso account e lo stesso
  token: risponde `already` e non lo rimanda. Se il server cancellasse i
  token prima che l'app lo rimandi a ogni accesso nuovo, il proprietario
  perderebbe le notifiche senza saperlo. Quindi prima l'app (B1, in un OTA),
  poi il server (B2).

### Voce 3 — Account «pre-preso» col collegamento: **scartata**

- `sign_in_providers.py:487-529` `_settle`: un'identità Apple/Google si
  aggancia a un account solo per email uguale, e l'email la verifica il
  fornitore. Chi apre un account con l'indirizzo di un altro (con l'email
  del server spenta resta non confermato, `accounts.py:322`) non può
  agganciarci identità sue. Quando il vero proprietario entra con Apple o
  Google, il ramo «non confermato» (`:523-529`) cambia la password e chiude
  le sessioni. Non c'è un'«altra identità» da togliere. Resta solo il token
  push dell'intruso, che è la voce 2 (B2 copre anche `:529`).

### Voce 4 — Token push nel percorso: **confermata**

- `push.py:1104` `DELETE /me/push-token/{token}`: il token Expo intero
  finisce nella riga del log d'accesso (uvicorn e Caddy). Chi legge i log
  può mandare notifiche a quel telefono solo con la chiave Expo del
  progetto, che non ha. Il rischio è basso, ma un token non sta nei log.
- La rotta resta per le app vecchie (il contratto è in uso). Si aggiunge
  `POST /me/push-token/forget` col token nel corpo (parte C1), e l'app la
  usa (parte D). Quando nessuna build in giro usa più la rotta vecchia, la
  si toglie in un task a parte.

### Voce 5 — Blocco del login per sola email: **confermata**

- `accounts.py:357-370`: `FailedSignIns` conta le password sbagliate per
  `email` (`accounts.py:234-273`, `MAX_FAILED_SIGN_INS = 5` in
  `FAILED_WINDOW_S = 15 min`, `:67-68`). Chi conosce l'indirizzo tiene fuori
  il proprietario per 15 minuti alla volta, da qualsiasi IP.
- L'IP vero arriva: `deploy/compose.yaml:121` `FORWARDED_ALLOW_IPS: "*"`,
  e gli altri limiti per indirizzo leggono già `request.client.host`
  (`access.py:194`, `feedback.py:288`).

### Voce 6 — Codici delle squadre: **confermata**

- `game_teams.py:72-75`: 6 caratteri su 32 (32⁶ ≈ 1,07·10⁹); un codice
  sbagliato dà 404 (`game_teams.py:286-299`), senza conto per account.
  L'unico freno è il limite generale per IP sui POST (`access.py:38`,
  `DEFAULT_POSTS_PER_MINUTE = 30`). Con poche centinaia di squadre servono
  milioni di tentativi per entrare in una: basso, ma un conto per account
  costa poco.

## Parti, una PR ciascuna (server prima)

Ordine: **A → B1 (OTA) → B2 → C1 → C2 → C3 → D**, e **F1 → F2** dopo A.
A, C2 e C3 sono indipendenti fra loro e possono andare in
parallelo se il Coordinatore lo dice. Nessuna parte chiede una migrazione
o un ADR: le scelte tecniche vanno in «Voci nuove» di `DECISIONS.md` col
lotto docs di fork 4.

### Parte A — Tag fra account bloccati (server)

Branch `fix/TASK-567-a-tags-and-blocks`. **Aspetta #2041** (TASK-564 A,
tocca `drawings.py` e `photo_posts.py`): si parte da `main` dopo il suo merge.

1. `_tagged` (`drawings.py:778`) **toglie in silenzio** i membri tenuti
   lontani dal proprietario (`apart_sql`, nei due versi, account nascosto
   compreso) invece di dare 422. Scelta dell'agente su delega: la coda
   dell'app (`drawingOutbox.ts`, `photoPostOutbox.ts`) rimanda la lista
   intera dei tag; con un 422 un post salvato dopo un blocco resterebbe in
   coda per sempre. Toglierlo in silenzio non dice neanche chi ha bloccato
   chi (come un id che non c'è, ADR-0228).
2. `Moderation.block` (`moderation.py:171`) cancella, nella stessa
   transazione dei follow, i tag fra i due nei due versi: i post del primo
   che taggano il secondo e viceversa. Lo sblocco non li rimette.
3. `_details` (`drawings.py:648`) lascia fuori un taggato tenuto lontano
   dal **proprietario del post** (copre anche le righe vecchie, scritte
   prima di questa PR, senza migrazione) o dal **lettore**, quando c'è.
   I tre chiamanti che oggi non passano il lettore e ce l'hanno
   (`contest_entries.py:226`, `contests.py:394`, `drawing_search.py:324`)
   lo passano. Il parametro dei tag è separato da quello degli oggetti sulle
   foto (`tags_on_photos`), che non cambia significato.

**Criteri**

- [ ] Taggare chi ti ha bloccato, o chi hai bloccato, salva il post senza
      quel tag (corsa e sole foto); gli altri tag restano nell'ordine.
- [ ] Un blocco cancella i tag fra i due nei due versi; quelli con terzi
      restano; lo sblocco non li rimette.
- [ ] Una riga di tag fra due account bloccati scritta prima (inserita a
      mano nel test) non compare nel post per nessuno.
- [ ] Chi ha bloccato T non vede T fra i taggati del post di un terzo;
      gli altri lettori lo vedono.
- [ ] `GET` «together»: un taggato che ha bloccato l'autore non dà la sua
      traccia (fissa il comportamento di oggi).
- [ ] Nessuna notifica `tag` fra bloccati (già oggi; test di regressione).

**Test**: file nuovo `services/api/tests/test_tags_and_blocks.py`
(PostgreSQL del test come gli altri `test_drawings*`): due account, blocco,
salvataggio, lettura da feed, profilo, ricerca, gara e «together».

### Parte B1 — L'app rimanda il token a ogni accesso nuovo (app)

Branch `fix/TASK-567-b1-push-after-sign-in`. In un OTA prima di B2.

1. `PushSent` (`pushSent.ts:10`) tiene anche un'impronta della sessione
   (`sessionMark`: FNV-1a a 32 bit, 8 cifre esadecimali, sincrono, senza
   dipendenze; mai il token). `sendPushToken` risponde `already` solo per
   lo stesso account, token, lingua **e sessione**: dopo un accesso nuovo il
   token riparte.
2. Un record vecchio senza impronta vale come sessione diversa: il token
   riparte una volta, poi torna come oggi.

**Criteri**

- [ ] Stesso account, stesso token, sessione nuova: il token va all'API.
- [ ] Stessa sessione: `already`, nessuna chiamata (come oggi).
- [ ] Il record vecchio senza impronta si legge e porta a un invio.
- [ ] Il token di sessione non è mai scritto nel record.

**Test**: casi nuovi in `pushRegistration.test.ts` e
`usePushNotifications.test.ts`; `npx tsc` e solo i test toccati in locale.

Stato: in main (#2058, a6814405), nelle app con l'OTA 37.

### Parte B2 — Reset e collegamento chiudono anche i token push (server)

Branch `fix/TASK-567-b2-push-tokens-on-reset`. Dopo che il Coordinatore
dice «B1 in un OTA pubblicato».

1. `account_email.py:461` e `sign_in_providers.py:529`: accanto al DELETE
   delle sessioni, `DELETE FROM push_tokens WHERE user_id = %s`.

**Criteri**

- [ ] Dopo un reset riuscito l'account non ha token push; un reset
      fallito (password di prima cambiata nel frattempo) li lascia.
- [ ] Dopo il collegamento Apple/Google a un account non confermato non ha
      token push; il collegamento a un account confermato li lascia.

**Test**: file nuovo `services/api/tests/test_push_tokens_reset.py`.

### Parte C1 — Togliere il token senza metterlo nel percorso (server)

Branch `fix/TASK-567-c1-push-token-forget`.

1. `POST /me/push-token/forget`, corpo `{"token": "..."}` (stesso controllo
   di forma del PUT), 204; fa ciò che fa `forget`. Il tipo del corpo va in
   `packages/shared-types`. La rotta vecchia resta, uguale.

**Criteri**

- [ ] Il POST toglie il token dell'account; quello di un altro resta.
- [ ] Senza sessione 401, come il PUT; corpo non valido 422.
- [ ] `DELETE /me/push-token/{token}` risponde come prima.

**Test**: file nuovo `services/api/tests/test_push_token_forget.py`.

### Parte C2 — Blocco del login per email e IP (server)

Branch `fix/TASK-567-c2-sign-in-lockout`.

1. `FailedSignIns` conta per **(email, IP)**: 5 sbagliate in 15 minuti
   fermano quell'indirizzo per quell'email. Per non aprire la prova da
   tanti IP resta un tetto per sola email più alto: **50** in 15 minuti
   (scelta dell'agente su delega). Una password giusta azzera il conto di
   quel client e quello dell'email; il reset della password (senza client)
   azzera ogni conto dell'email.
2. `POST /session` passa `request.client.host` a `sign_in`.
3. Gli sbagli da una sessione già aperta («Change email», `contact.py`,
   senza IP) hanno un conto loro, che come prima ferma il login da ogni IP:
   un estraneo non ha una sessione per usarlo. `contact.py` e
   `account_email.py` non cambiano.

Stato: in main (#2061, 1ecc7989), sul server con lo step 44.

**Criteri**

- [ ] 5 sbagliate da un IP: il sesto tentativo da quell'IP dà 429; da un
      altro IP la password giusta entra.
- [ ] 50 sbagliate da IP diversi: 429 da qualsiasi IP fino alla fine della
      finestra.
- [ ] Una password giusta azzera il conto di quell'email.

**Test**: file nuovo `services/api/tests/test_sign_in_lockout_ip.py`
(orologio finto di `FailedSignIns`).

### Parte C3 — Conto dei codici di squadra sbagliati (server)

Branch `fix/TASK-567-c3-team-code-tries`.

1. In `Teams.join` (`game_teams.py:286`): **10** codici sbagliati
   (`MAX_WRONG_CODES`) in **un'ora** (`WRONG_CODES_WINDOW_S`, finestra
   scorrevole) per account danno 429 `too_many_requests` con `Retry-After`,
   anche per un codice giusto. Il conto sta in memoria (`WrongCodes` su
   `app.state`), come `FailedSignIns`. Un codice giusto non azzera (non
   serve); una stringa che non è un codice (`normalized_code` None) non
   indovina niente e non si conta. Scelta dell'agente su delega, approvata
   da fork 4 il 2026-12-05.
2. Nessun testo nuovo nell'app: per un 429 mostra il suo «Too many tries.
   Wait {minutes} minutes and try again.», già tradotto (`teamProblem` →
   `accountProblem`, `account/messages.ts:79`). Il messaggio dell'API
   (`TOO_MANY_CODES`, solo nel JSON) non si vede.

Processi (verificato su `main` il 2026-12-05): l'API in produzione è **un
solo processo HTTP**. `deploy/compose.yaml:104-133` ha un solo servizio `api`,
senza `replicas`, con `python -m shaperoute_api --lan`, e
`__main__.py:484` chiama `uvicorn.run(app, …)` senza `workers`. I
`RouteProcesses` (`__main__.py:310-316`) sono processi del motore, non
servono richieste. Quindi la soglia reale è 10, non 10 × processi. Lo
stesso vale per il conto del login di C2 (5 per IP, 50 per email). Se un
giorno l'API gira con più worker uvicorn o più repliche, le soglie diventano
N volte tanto e i conti vanno spostati nel database.

Stato: in main (#2065, 2044d198), sul server con lo step 43.

**Criteri**

- [ ] Il decimo codice sbagliato dà ancora 404, l'undicesimo 429, anche
      con un codice giusto.
- [ ] Un altro account non è toccato; dopo un'ora si riprova.

**Test**: file nuovo `services/api/tests/test_team_code_tries.py`.

### Parte D — L'app usa la rotta nuova (app)

Branch `fix/TASK-567-d-forget-push-token-body`. Dopo C1 sul server.

1. `forgetPushToken` (`apps/mobile/src/api/pushToken.ts`) chiama
   `POST /me/push-token/forget`; con un 404 (server vecchio) riprova la
   rotta vecchia.

**Criteri**

- [ ] Il token non compare più nell'URL di nessuna chiamata.
- [ ] Server senza la rotta nuova: il token si toglie lo stesso.

**Test**: casi nuovi in `pushToken.test.ts`.

### Parte F — «Togli il mio tag» (server + app)

Scelta n. 1 dell'utente, **sì come proposto** (2026-12-05, in questa
sessione): nel foglio «…» del post, solo per chi è fra i taggati, la riga
«Remove my tag»; un tocco toglie subito il suo nome dal post e mostra
«Your tag was removed.». L'autore non è avvisato, il post resta com'è,
l'autore può taggare di nuovo. Testi inglesi approvati; le traduzioni
seguono le regole di `i18n/`.

**F1 — server**, branch `feat/TASK-567-f1-remove-my-tag`, dopo A (stesso
`drawings.py`).

1. `DELETE /drawings/{drawing_id}/tags/me` nel router dei disegni: toglie la
   riga di `drawing_tags` di chi chiede e ricompatta le `position` degli
   altri. 204 anche se il tag non c'era più; 404 se il post non è visibile a
   chi chiede (`drawing_seen_sql`), come un id che non c'è. Nessuna
   notifica. La notifica `tag` già arrivata sparisce dalla lista da sola
   (`notification_list.py:182`).
2. Il prossimo salvataggio dell'autore che lo tagga di nuovo lo rimette e lo
   avvisa di nuovo (`notify_tagged`: non era fra quelli di prima).

Criteri F1:

- [ ] Un taggato si toglie: il post non lo elenca più, gli altri tag restano
      nell'ordine; la sua notifica `tag` non è più nella lista.
- [ ] Una seconda chiamata dà 204; chi non è taggato riceve 204 e non cambia
      niente.
- [ ] Post non visibile (solo per l'autore, bloccati, id inventato): 404.
- [ ] L'autore non riceve notifiche; se lo tagga di nuovo, il taggato è
      avvisato di nuovo.

Test: file nuovo `services/api/tests/test_remove_my_tag.py`.

**F2 — app**, branch `feat/TASK-567-f2-remove-my-tag`, dopo F1 sul server.

1. `ReportMenu` (`social/ReportMenu.tsx`) riceve un `myTag` facoltativo
   (`drawingId`, `onRemoved`): se c'è, la riga «Remove my tag» sta sopra
   «Report». Un tocco chiama la rotta (file nuovo `api/myTag.ts`), chiude il
   foglio, dice «Your tag was removed.» nell'isola e toglie il nome dal post
   sullo schermo.
2. `myTag` lo passano i post dove l'utente è fra i taggati:
   `feed/FeedPost.tsx`, `feed/PostPage.tsx`, `feed/PhotoPostPage.tsx`.
3. I due testi in `i18n/it.ts`, `de.ts`, `es.ts`, `fr.ts`.

Criteri F2:

- [ ] La riga c'è solo sui post dove sei taggato, mai sui tuoi.
- [ ] Dopo il tocco il nome sparisce dal post senza ricaricare; errore di
      rete: il messaggio di errore solito, il nome resta.
- [ ] Sessione scaduta: `onSessionEnded`, come «Report».

Test: casi nuovi in `social/ReportMenu.test.tsx`, file nuovo
`api/myTag.test.ts`; `npx tsc` e solo i test toccati in locale. Prima della
PR «pronta», le foto del simulatore all'utente (turno del simulatore dal
Coordinatore).

## Avanzamento (2026-12-05)

| Parte | PR | Stato |
|---|---|---|
| A tag e blocchi | #2076 | in main fc13759f, server step 44 |
| B1 token dopo l'accesso | #2058 | in main a6814405, OTA 37 |
| B2 token via con reset e collegamento | #2092 (bozza) | verde 898d9f61; il Coordinatore la arma non prima del 12-08, col sì dell'utente |
| C1 `POST /me/push-token/forget` | #2078 | in main d29351c1, server step 45 |
| C2 login per email e IP | #2061 | in main 1ecc7989, server step 44 |
| C3 codici di squadra | #2065 | in main 2044d198, server step 43 |
| D l'app usa la rotta nuova | #2125 | in main 0686577e, OTA 39 |
| E testo di «Blocca» con i tag | #2108 | in main 05803008, OTA 38 (sì dell'utente 12-05) |
| F1 `DELETE /drawings/{id}/tags/me` | #2091 | in main 6a8e18fb, server step 45 |
| F2 «Remove my tag» nell'app | #2130 | in main 99328b02, OTA 39 (foto del simulatore approvate dall'utente 12-05 14:06Z) |

La pagina privacy del sito non ha una parte sui blocchi: lì non cambia
niente (deciso dall'agente su delega dell'utente, 12-05).

F2 come è stato fatto (deciso dall'agente su delega dell'utente): invece di
`myTag` (`drawingId`, `onRemoved`) `ReportMenu` riceve `myTagIn` (l'id del
disegno, o niente) e la funzione `taggedIn(drawing, me)` lo calcola nei tre
chiamanti; dopo il tocco la riga sparisce dal foglio. L'app non mostra i
taggati sui post degli altri, quindi sullo schermo non c'è un nome da
togliere: si vedono solo il messaggio nell'isola e la riga che non c'è più.

`docs/API.md` aggiornato il 12-05 su questo branch per A, C1, C2, C3, D,
F1; B2 si aggiunge quando entra in main. Resta solo B2 (#2092).

## File toccati

```
docs/tasks/TASK-567.md                                   (parte 0)
services/api/shaperoute_api/drawings.py                  (A)
services/api/shaperoute_api/moderation.py                (A)
services/api/shaperoute_api/contest_entries.py           (A)
services/api/shaperoute_api/contests.py                  (A)
services/api/shaperoute_api/drawing_search.py            (A)
services/api/tests/test_tags_and_blocks.py               (A, nuovo)
apps/mobile/src/notifications/pushSent.ts                (B1)
apps/mobile/src/notifications/pushRegistration.ts        (B1)
apps/mobile/src/notifications/usePushNotifications.ts    (B1)
apps/mobile/src/notifications/pushRegistration.test.ts   (B1)
apps/mobile/src/notifications/usePushNotifications.test.ts (B1, ok di fork 4)
services/api/shaperoute_api/account_email.py             (B2)
services/api/shaperoute_api/sign_in_providers.py         (B2)
services/api/tests/test_push_tokens_reset.py             (B2, nuovo)
services/api/shaperoute_api/push.py                      (C1)
packages/shared-types/src/index.ts                       (C1)
services/api/tests/test_push_token_forget.py             (C1, nuovo)
services/api/shaperoute_api/accounts.py                  (C2)
services/api/tests/test_sign_in_lockout_ip.py            (C2, nuovo)
services/api/shaperoute_api/game_teams.py                (C3)
services/api/tests/test_team_code_tries.py               (C3, nuovo)
apps/mobile/src/api/pushToken.ts                         (D)
apps/mobile/src/api/pushToken.test.ts                    (D)
apps/mobile/src/account/signOutPush.test.ts              (D, ok di fork 4)
apps/mobile/src/notifications/usePushNotifications.test.ts (D, ok di fork 4)
apps/mobile/src/social/DrawingComments.test.tsx          (E, ok di fork 4)
services/api/tests/test_remove_my_tag.py                 (F1, nuovo; drawings.py già in A)
apps/mobile/src/api/myTag.ts                             (F2, nuovo)
apps/mobile/src/api/myTag.test.ts                        (F2, nuovo)
apps/mobile/src/social/ReportMenu.tsx                    (F2, E)
apps/mobile/src/social/ReportMenu.test.tsx               (F2)
apps/mobile/src/feed/FeedPost.tsx                        (F2)
apps/mobile/src/feed/PostPage.tsx                        (F2)
apps/mobile/src/feed/PhotoPostPage.tsx                   (F2)
apps/mobile/src/i18n/it.ts                               (F2, E)
apps/mobile/src/i18n/de.ts                               (F2, E)
apps/mobile/src/i18n/es.ts                               (F2, E)
apps/mobile/src/i18n/fr.ts                               (F2, E)
```

Il 2026-12-05 nessuna PR aperta tocca questi file tranne #2041 (TASK-564 A:
`drawings.py`, `photo_posts.py`): la parte A parte dopo il suo merge.
`photo_posts.py` non serve (usa `_tagged` di `drawings.py`).

## Fuori scope

- Togliere `DELETE /me/push-token/{token}`: dopo che nessuna build lo usa.
- `docs/API.md` (tag, `/me/push-token/forget`, 429 di login e squadre):
  col lotto docs di fork 4 a fine task, come `STATUS`, `DECISIONS` e
  `INDEX`.
- Le altre scelte della scansione (G1-4 mappe offline, archivio dei
  percorsi): non sono di questo gruppo.

## Passaggio di consegne (2026-12-07)

La sessione di TASK-567 è archiviata: resta solo B2, che non può entrare
prima del 12-08. Chi la riprende (il Coordinatore o una sessione nuova):

1. **B2** — PR #2092, bozza, branch `fix/TASK-567-b2-push-tokens-on-reset`,
   CI verde a 898d9f61, `MERGEABLE` il 12-07. Non prima del 2026-12-08 e
   col sì dell'utente (B1 deve essere sui telefoni da qualche giorno, se no
   il telefono del proprietario perde le notifiche dopo un reset). Prima di
   armarla: merge di `main` nel branch, CI verde, togliere «do not merge
   before the Coordinatore's go» dal titolo, `gh pr ready 2092`. Poi uno
   step del server (ogni step è un sì dell'utente).
2. **`docs/API.md`**, dopo il merge di B2, in «Push notifications»: un reset
   della password riuscito e il collegamento Apple/Google a un account non
   confermato cancellano anche i token push dell'account, nella stessa
   transazione delle sessioni (TASK-567 B2).
3. **Chiusura**: «Esito» qui sotto, `Stato: Done`, la riga in
   `docs/archive/COMPLETATI.md` (`TASK-567 — Scansione difetti 12-05,
   gruppo 2: server, privacy e account · data · #2058 #2061 #2065 #2076
   #2078 #2091 #2092 #2108 #2125 #2130 · esito`), la voce fuori da
   «In lavorazione» in `STATUS.md`. Nessun ADR: le scelte sono in questo
   file come «deciso dall'agente su delega dell'utente».
4. **Restano dopo la chiusura**: OTA 39 (D, F2) e prova sul telefono di
   «Remove my tag» e dell'uscita dall'account (il token non deve più
   comparire nei log degli accessi del server).

## Esito

*(a fine task)*
