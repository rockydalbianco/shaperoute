# TASK-569 — App: invii doppi o persi quando si cambia mentre un invio è in corso

**Stato**: Done (2026-12-05) · A #2059, B #2067, C #2077, D #2079 (`0107`
sul server con il passo 44), E #2107 (b4980985): nessuna modifica fatta durante un
invio va persa, e un invio ripetuto dopo una risposta persa non crea un
doppione di messaggi di gruppo né di lezioni; restano l'OTA 38 (E; A, B, C
se non già uscite) e la prova sul telefono
**Fase**: 5 · **Filone**: corsia piccola (scansione dei difetti del 2026-12-05)
**Branch**: parte 0 `docs/TASK-569-part-0` (senza PR, la raccoglie il
Coordinatore nel lotto docs); codice `fix/TASK-569-<parte>`, una PR a parte
**ADR**: ADR-0445 per la «chiave del telefono» nelle creazioni (parte D); le parti A–C sono «decise dall'agente su delega
dell'utente» e non chiedono una voce
**Migrazione**: `0107_client_keys.sql` (parte D)
**Numero**: dal Coordinatore (fork 4) il 2026-12-05
**Fonte**: `out/prova-app-2026-12-05/PROPOSTE.md`, gruppo 5 (punti 1–5),
nel checkout principale; l'utente: «Sì, tutti e 6»
**Si incrocia con**: TASK-466 (routine, `stretch/`, `feed/RoutinePostFlow`),
TASK-485/490 (schede palestra, `gym/`), TASK-495 E (chat di gruppo),
TASK-540 S ed E3 (`group_chat.py`, `GroupChat.tsx`), TASK-548 (lezioni
yoga), TASK-566 (salvataggi sicuri sul telefono: nessun file in comune)

## Obiettivo

Quando l'utente cambia, cancella o ripreme mentre un invio al server è
ancora in viaggio, l'app oggi può perdere la modifica, lasciare sul server
una cosa cancellata, o crearla due volte. Dopo questo task: l'ultima
versione arriva sempre al server, una cancellazione arriva sempre, e un
secondo tocco dopo un tempo scaduto non crea un doppione.

Niente di quello che l'utente vede cambia: nessun testo nuovo, nessuna
schermata nuova. Per questo nessuna domanda all'utente.

## Cosa c'è nel codice (verificato il 2026-12-05 su `main` 51e60eb5)

### 1. Routine e schede della palestra: la modifica fatta durante l'invio si perde (media)

Stesso codice copiato due volte: `apps/mobile/src/stretch/routineStore.ts`
e `apps/mobile/src/gym/plans.ts`.

- **La v2 sovrascritta dalla risposta della v1.** `sent()`
  (`routineStore.ts:165-173`, `plans.ts:148-156`) mette la risposta del
  server al posto della voce locale se questa è ancora `waiting`, senza
  guardare se è la stessa versione che era partita. Corsa: l'utente salva
  v1 → parte la PUT (`routineStore.ts:206-211`, `plans.ts:189-196`) →
  durante l'attesa salva v2 (`keepRoutine`, nuova `updated_at`, `waiting`)
  → arriva la risposta di v1 → `sent()` scrive v1 con `state: "sent"`. La
  v2 è sparita dal telefono e non partirà mai.
- **La seconda chiamata viene saltata.** `syncing`
  (`routineStore.ts:179,189-191`, `plans.ts:162,172-174`) fa uscire subito
  la `sync()` chiamata da `keep`/`drop` mentre un giro è in corso: anche
  senza il difetto sopra, la v2 aspetterebbe il prossimo montaggio della
  pagina.
- **Togliere non aggiorna `updated_at`.** `dropRoutine`
  (`routineStore.ts:127-133`) e `dropPlan` (`plans.ts:110-116`) cambiano
  solo `state`. Al giro dopo `mergeRoutines`/`mergePlans`
  (`routineStore.ts:146-153`, `plans.ts:128-137`) tengono la voce locale
  solo se `here.updated_at >= remote.updated_at`: se il server ha una copia
  modificata (da un altro telefono) dopo l'ultima modifica di questo, ma
  prima della cancellazione, la routine torna con `state: "sent"` e la
  DELETE non parte.

### 2. Post con foto cancellato mentre carica le foto: resta sul server (media)

`apps/mobile/src/social/photoPostOutbox.ts`.

- `keepPhotoPostDeleted` (`:200-221`) sostituisce la voce con una
  `deleted: true` che **tiene la stessa `choice`**, `photos: []`,
  `removed: []`, `order: null`.
- Alla fine del giro di quel post, `sendWaitingPhotoPosts` (`:355-363`)
  rilegge la voce e la toglie (`stop`) se foto e rimozioni sono vuote e
  `[choice, order]` è uguale a quella partita. Non guarda `deleted`: con
  `order: null` (il caso normale) il confronto passa, la voce sparisce e la
  DELETE (`:288-295`) non viene mai mandata. Il post resta sul server e
  ricompare al prossimo aggiornamento del Feed.
- Se il post partito aveva un `order`, il confronto fallisce e la DELETE
  parte al giro dopo: il difetto c'è solo quando l'ordine non è cambiato.

### 3. Lezione di yoga creata due volte (bassa)

- `createYogaClass` (`apps/mobile/src/yoga/classes/classesApi.ts:193-205`)
  è una POST senza nessuna chiave: se la risposta si perde o il tempo
  scade, `ClassForm.tsx:114-144` mostra l'errore e lascia «Publish»
  premibile; l'insegnante ripreme e il server crea una seconda lezione
  (`yoga_classes.py:494`, `create`). Le lezioni sono accese
  (`classesOn.ts:6`, `YOGA_CLASSES_ON = true`).
- Il corpo ha `extra="forbid"` (`yoga_classes.py:146-149`): un campo nuovo
  mandato a un server vecchio dà 422. L'app può mandarlo solo dopo il passo
  sul server.

### 4. Messaggio di gruppo doppio dopo un tempo scaduto (bassa)

- `GroupChat.tsx:396-417` (`send`): la POST di `sendGroupMessage`
  (`groups/groupChatApi.ts:88-105`) non ha chiave; a un tempo scaduto il
  testo resta nel campo e «Send» torna premibile: il secondo tocco crea un
  secondo messaggio (`group_chat.py:496-540`, INSERT senza controllo) e una
  seconda notifica.
- Con la foto (`sendDraft`, `GroupChat.tsx:437-479`) il doppione non c'è,
  ma per il motivo sbagliato: la seconda POST con lo stesso `media_id` dà
  404 «sent already» (`group_chat.py:516-524`) e l'utente vede un errore
  per un messaggio che invece è arrivato.
- Anche `GroupMessageRequestBody` (`group_chat.py:199`) ha
  `extra="forbid"`.
- I messaggi diretti (`messages.py:1519`) hanno lo stesso schema, ma non
  sono nel gruppo 5: li lascio fuori (vedi «Fuori»).

### 5. Invii saltati invece che rimandati (bassa)

Ogni coda «una alla volta» esce subito se un giro è già in corso, senza
segnarsi di ripartire. Una cosa salvata durante un giro lento aspetta il
prossimo ritorno dell'app in primo piano (o il prossimo accesso):

| File | Riga | Guardia |
|---|---|---|
| `feed/RoutinePostFlow.tsx` | `:39`, `:88` | `let sending` del modulo |
| `feed/PlanPostFlow.tsx` | `:37`, `:77` | `let sending` del modulo |
| `social/usePhotoPostOutbox.ts` | `:24`, `:57` | `let sending` del modulo |
| `gym/useGymOutbox.ts` | `:46`, `:55` | `useRef(false)` |
| `pool/usePoolOutbox.ts` | `:54`, `:63` | `useRef(false)` |
| `stretchSport/useStretchOutbox.ts` | `:39`, `:48` | `useRef(false)` |
| `stretch/routineStore.ts`, `gym/plans.ts` | punto 1 | `let syncing` |

Il rimedio c'è già, scritto a mano tre volte: `ski/dayNotesStore.ts:183-239`
(`sendAgain`), `ski/useSkiDayOutbox.ts:27-57` (`again`) e
`activities/activitiesDoor.ts:327-480` (`again.current`): chi arriva
durante un giro segna `again`, e il giro ricomincia finché nessuno l'ha
segnato.

## Le parti (una PR ciascuna)

Un aiutante nuovo, `api/oneRoundAtATime.ts`, toglie le sette copie della
guardia: `oneRoundAtATime(round)` restituisce una funzione che, chiamata
durante un giro, segna di ripartire e restituisce la promessa del giro in
corso; il giro riparte con gli **ultimi** argomenti ricevuti finché
qualcuno l'ha chiamata nel frattempo. Sta in `api/` e non in `storage/`
(che TASK-566 sta cambiando) ed è un file nuovo: nessun conflitto.

| Parte | Cosa | File nuovi | File da cambiare | Quando |
|---|---|---|---|---|
| A | L'aiutante + routine e schede (punto 1 e la sua parte del 5) | `api/oneRoundAtATime.ts`, `api/oneRoundAtATime.test.ts` | `stretch/routineStore.ts`, `stretch/routineStore.test.ts`, `gym/plans.ts`, `gym/plans.test.ts` | via del Coordinatore il 2026-12-05 |
| B | Post con foto: la cancellazione arriva (punto 2) + la sua coda (5) | — | `social/photoPostOutbox.ts`, `social/photoPostOutbox.test.ts`, `social/usePhotoPostOutbox.ts`, `social/usePhotoPostOutbox.test.tsx` (nuovo) | dopo A in `main` (usa l'aiutante); `social/` va liberata |
| C | Le altre code rimandano invece di saltare (punto 5) | `gym/useGymOutbox.test.tsx`, `pool/usePoolOutbox.test.tsx`, `stretchSport/useStretchOutbox.test.tsx` | `feed/RoutinePostFlow.tsx`, `feed/RoutinePostFlow.test.tsx`, `feed/PlanPostFlow.tsx`, `feed/PlanPostFlow.test.tsx`, `gym/useGymOutbox.ts`, `pool/usePoolOutbox.ts`, `stretchSport/useStretchOutbox.ts` | dopo A in `main` |
| D | Server: la chiave del telefono per messaggi di gruppo e lezioni (punti 3, 4) | `services/api/migrations/0107_client_keys.sql` | `services/api/shaperoute_api/group_chat.py`, `services/api/shaperoute_api/yoga_classes.py`, `services/api/tests/test_group_chat.py`, `services/api/tests/test_yoga_classes.py`, `packages/shared-types/src/groupChat.ts`, `packages/shared-types/src/yogaClasses.ts`, `packages/shared-types/fixtures/group-chat-message-request.json`, `packages/shared-types/fixtures/yoga-class-request.json`, `packages/shared-types/test/groupChat.test.ts`, `packages/shared-types/test/yogaClasses.test.ts` | quando il Coordinatore dà migrazione e ADR, e dopo TASK-540 S (stesso `group_chat.py`) |
| E | App: manda la chiave (punti 3, 4) | — | `groups/groupChatApi.ts`, `groups/groupChatApi.test.ts`, `groups/GroupChat.tsx`, `groups/GroupChat.test.tsx`, `yoga/classes/classesApi.ts`, `yoga/classes/classesApi.test.ts`, `yoga/classes/ClassForm.tsx`, `yoga/classes/ClassForm.test.tsx` | **solo dopo D sul server** (`extra="forbid"`: prima darebbe 422) e dopo TASK-540 E3 (`GroupChat.tsx`) |

### A — cosa cambia

- `sent(owner, routine, sentAt)`: la risposta prende il posto della voce
  solo se la voce è ancora `waiting` **e** la sua `updated_at` è quella
  partita; altrimenti la voce resta `waiting` (la v2) e il giro la manda.
- `syncRoutines` / `syncPlans` passano per `oneRoundAtATime`: una
  `keep`/`drop` durante il giro lo fa ripartire.
- `dropRoutine(owner, key, nowMs = Date.now())` e `dropPlan` mettono
  `updated_at` all'ora della cancellazione: la cancellazione vince su ogni
  copia del server più vecchia di lei; una modifica fatta altrove **dopo**
  la cancellazione vince ancora (ultima scrittura, come oggi per le
  modifiche).

### B — cosa cambia

- Il controllo di fine giro (`photoPostOutbox.ts:355-363`) toglie la voce
  solo se `now.deleted !== true`; una voce diventata `deleted` resta e la
  DELETE parte (nello stesso giro rifatto da `oneRoundAtATime`, chiamato da
  `remove`).
- `usePhotoPostOutbox.ts` passa per l'aiutante.

### C — cosa cambia

Solo la guardia: `let sending` / `useRef(false)` → `oneRoundAtATime` (per
gli hook, uno per istanza in un `useRef`). Nessun altro cambiamento.

### D — cosa cambia (contratto additivo)

- Campo facoltativo `client_key` (stringa, 8–64 caratteri `[A-Za-z0-9_-]`)
  nei corpi di `POST /groups/{id}/messages` e `POST /yoga-classes`.
- Migrazione: colonna `client_key text` nulla in `group_messages` e
  `yoga_classes`, con un indice unico parziale `(sender_id, client_key)` e
  `(teacher_id, client_key)` `WHERE client_key IS NOT NULL`. Le due tabelle
  sono giovani (0094 chat di TASK-495 E, 0098 lezioni): indice normale, niente
  `CONCURRENTLY`; la misura sui dati del server va nella PR.
- Con una chiave già vista dallo stesso autore il server restituisce la
  riga che c'è (stessa risposta 201), **senza** una seconda notifica né un
  secondo collegamento della foto; senza chiave, tutto come oggi. Nella
  chat la chiave vale per autore e gruppo (indice su `group_id`,
  `sender_id`, `client_key`): la stessa chiave in un altro gruppo è un
  messaggio nuovo, niente 409.
- Un'app vecchia non manda la chiave: nessun cambiamento per lei.

### E — cosa cambia

- Chat: la chiave nasce quando si preme «Send» (o «invia» la foto) e resta
  finché il messaggio non arriva o il testo/la foto cambiano; il tentativo
  dopo un tempo scaduto riusa la stessa chiave. Con la foto: un secondo
  tentativo restituisce il messaggio invece del 404.
- Lezioni: la chiave nasce all'apertura del modulo di una lezione nuova e
  vale per tutti i «Publish» di quel modulo.

## Test deterministici (corse con tempi finti)

Ogni corsa si riproduce con un `fetch` finto che **trattiene** la risposta
(una promessa risolta dal test) e senza timer veri:

- **A**: (1) `keep` v1 → `syncRoutines` parte e la PUT resta appesa →
  `keep` v2 → si risolve la PUT di v1 → la voce è ancora v2 `waiting`, e il
  `fetch` riceve una seconda PUT con v2; finita, v2 `sent`. Stessa prova per
  `plans.ts`. (2) `drop` di una routine con una copia del server modificata
  dopo la sua ultima modifica locale ma prima della cancellazione → la
  DELETE parte e la routine non torna. (3) La copia del server modificata
  **dopo** la cancellazione torna (ultima scrittura). (4) Aiutante: tre
  chiamate durante un giro → un solo giro in più, con gli ultimi argomenti;
  un giro senza chiamate nel frattempo non riparte (niente ciclo infinito);
  un giro che lancia libera la guardia.
- **B**: post con due foto; la prima `savePhotoPostPhoto` resta appesa →
  `keepPhotoPostDeleted` → si risolve → il `fetch` riceve la DELETE del
  post e la voce sparisce solo dopo il suo `ok`; con DELETE senza rete la
  voce resta `deleted` per il giro dopo.
- **C**: per ogni coda, un salvataggio fatto mentre il primo invio è
  appeso parte appena il primo finisce, senza un nuovo ritorno in primo
  piano.
- **D** (`pytest`): stessa chiave due volte → una riga, la stessa risposta,
  una notifica; chiavi diverse → due righe; senza chiave → due righe come
  oggi; chiave su un altro gruppo → un messaggio nuovo; foto: seconda POST con stessa
  chiave e stesso `media_id` → il messaggio, non 404. Le fixture nuove
  provate da `shared-types` e dai test del server.
- **E**: tempo scaduto (il `fetch` finto rifiuta) → secondo tocco → le due
  POST portano la **stessa** `client_key`; testo cambiato → chiave nuova.

## File toccati

Parte 0: `docs/tasks/TASK-569.md` (nuovo). `STATUS.md`, `DECISIONS.md` e
`INDEX.md` li aggiorna il lotto docs del Coordinatore.

Parti A–E: le colonne «File nuovi» e «File da cambiare» della tabella
sopra, tutti sotto `apps/mobile/src/` salvo quelli della parte D. Il numero
della migrazione è `0107` e l'ADR è ADR-0445 (dal Coordinatore il 2026-12-05); `docs/API.md` e
`docs/DATABASE.md` per D vanno nel ramo docs della parte.

## Criteri di accettazione

- [ ] Routine e schede: una modifica fatta durante l'invio della versione
      precedente arriva al server, nello stesso giro.
- [ ] Una routine o una scheda tolte non tornano da una copia del server
      più vecchia della cancellazione.
- [ ] Un post con foto cancellato mentre le foto caricano riceve la DELETE
      e non ricompare nel Feed.
- [ ] Nessuna coda della tabella del punto 5 salta un invio chiesto
      durante un giro: lo rifà appena il giro finisce.
- [ ] Un secondo tocco dopo un tempo scaduto non crea un secondo messaggio
      di gruppo, né una seconda lezione, né una seconda notifica.
- [ ] Un'app vecchia (senza `client_key`) funziona come prima.
- [ ] Per ogni parte, i test deterministici sopra; test toccati + `tsc` (e
      `pytest` dei file toccati per D) verdi in locale; la suite intera è
      della CI.

## Fuori

- I messaggi diretti (`messages.py:1519`, `messages/`) hanno lo stesso
  schema senza chiave del punto 4. Non sono nel gruppo 5: se il
  Coordinatore li vuole, sono una parte F dopo D, con la stessa colonna.
- I salvataggi interrotti dei file del telefono: TASK-566.

## Registro

- 2026-12-05: parte 0 (sola lettura) su `main` 51e60eb5. I cinque punti
  del gruppo 5 confermati sul codice. Trovato in più: la cancellazione del
  post con foto si perde solo se l'ordine non è cambiato; la foto nella
  chat di gruppo non si doppia ma dà un 404 sbagliato al secondo tentativo;
  le code con la guardia senza «again» sono sette, non tre; i corpi di chat
  e lezioni rifiutano campi sconosciuti, quindi l'app (E) solo dopo il
  server (D). Nessuna scelta cambia ciò che l'utente vede: nessuna domanda
  all'utente. Al Coordinatore: chi tiene `gym/`, `social/`,
  `groups/GroupChat.tsx` e `group_chat.py` (TASK-540 S, E3) e
  `yoga_classes.py` (TASK-548 E); numero di migrazione e di ADR per D.
- 2026-12-05, più tardi: dal Coordinatore (tramite la sessione 555) `gym/` è
  occupata: A divisa in A1 (aiutante + routine, subito) e A2 (`gym/plans.ts`
  e `gym/useGymOutbox.ts`, tolta da C, quando `gym/` si libera). Prossimi
  numeri liberi indicati: migrazione 0107, ADR-0444, da confermare prima
  dell'uso. `messages.py` (562) non è toccato da nessuna parte.
- 2026-12-05: via del Coordinatore alla parte A intera (`gym/` libera:
  la divisione A1/A2 di prima non serve più). Numeri: migrazione 0107,
  ADR-0445. Prima di B, C ed E si chiede il turno su `feed/`, `social/`,
  `groups/` (TASK-561) e `stretch/` (TASK-526 B). D va sul server con un
  passo del Coordinatore; E solo dopo.
- 2026-12-05: A in `main` (#2059, 65147ee6). B = #2067 (armata), C = #2077
  (armata), D = #2079 (server: `0107_client_keys.sql`, ADR-0445). La chiave
  della chat vale per autore e gruppo, non solo per autore: niente 409.
  Resta: il passo sul server con la `0107` (Coordinatore, sì dell'utente),
  poi E (l'app manda la chiave), col turno su `groups/` e `yoga/classes/`.
- 2026-12-05: B in `main` (#2067), C in `main` (#2077, c994731a), D in
  `main` (#2079, 8bfe68aa). La `0107` è andata sul server con il passo 44
  del Coordinatore (sì dell'utente; 12:37–12:42Z, server a 8f1765ff, 0 righe
  con chiave). E = #2107: `newClientKey()` in `groups/groupChatApi.ts`; la
  chat tiene la chiave del messaggio non ancora arrivato insieme al testo e
  alla foto (stessi testo e foto → stessa chiave, cambiati → chiave nuova,
  arrivato → si azzera); il modulo di una lezione nuova crea la chiave
  quando si apre e la manda a ogni «Publish», una modifica (PUT) no.
  `classesApi.ts` non è servito toccarlo. Test: risposta persa e secondo
  tocco con la stessa chiave (chat, foto, lezione), testo cambiato con
  chiave nuova. Esito: task chiuso; restano l'OTA e la prova sul telefono.
  Le code di palestra, vasca e stretching (parte C) sono il punto di
  partenza di TASK-572.
