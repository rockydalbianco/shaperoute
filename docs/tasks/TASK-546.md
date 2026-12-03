# TASK-546 — Pubblicare nel Feed da «My activities» e dall'editor di condivisione

**Stato**: Done · 2026-12-03 · A = #1886 (`ab067112`), B0 privacy =
#1890 (`772a51c6`, sito online lo stesso giorno), B = #1900 (merge
automatica armata dal Coordinatore a `8c52f1d1`). Resta: l'OTA (lo
pubblica il Coordinatore) e la prova sul telefono; il video è TASK-336
**Fase**: 5 · **Filone**: corsia piccola, chiesto direttamente dall'utente
(Coordinatore fork 3, 2026-12-03)
**Branch**: parte 0 `docs/TASK-546-post-from-activities`; poi una PR per
parte (A, poi B)
**ADR**: ADR-0431 · numero del task e dell'ADR dal Coordinatore (fork 3)
il 2026-12-03
**Dipende da**: TASK-117 / TASK-456 («Edit post» sulla scheda
dell'attività), TASK-481 F / ADR-0390 («Already recorded» nel «+» del
Feed), TASK-529 / ADR-0425 (l'editor di condivisione), ADR-0170 (le foto
del post)
**Si incrocia con**: TASK-538 (scansione del 12-03, gruppo E: tocca
l'editor, parte dopo 489 M3b e si adegua a questo task), TASK-336 /
ADR-0292 (il video nei post: fermo, è la parte «dopo» di questa
richiesta), le tabelle `i18n` (condivise con #1883, #1884, 531 B2: chi
entra secondo unisce `main`)

## Obiettivo

L'utente il 2026-12-03: «Quando vado sulle mie attività, non c'è un modo
per postare l'attività direttamente da lì e io vorrei poter pubblicare
anche su MuW il video dell'attività oppure quanto abbiamo fatto, tutti i
progressi che abbiamo fatto sulla modifica del post, cioè aggiungendo la
mappa sopra la foto, eccetera».

Alla fine:

1. da «My activities» si pubblica un'attività nel Feed con una voce che
   lo dice, in lista e sulla scheda;
2. quello che l'editor di condivisione produce (il Poster, la Foto con la
   traccia sopra) può andare nel post dell'attività nel Feed di MuW, non
   solo fuori dall'app.

Il **video** nel Feed non è in questo task: è TASK-336, da riaprire in
una sessione sua (server, migrazione, testo privacy).

## Com'è oggi (`main` a `d5eecbf3`)

- **Lista** (`activities/ActivityRow.tsx`): la riga apre l'attività sulla
  mappa; nel suo «…» c'è solo «Delete». Un'attività pubblica dice
  «Public».
- **Scheda sull'attività aperta** (`activities/ActivityCard.tsx`): «Share»
  apre l'editor (TASK-529); «Edit post» apre il modulo del post
  (`social/PublicRow.tsx`) in un foglio. È lì che l'attività si apre agli
  altri («Who can see it»), ma il nome non lo dice, e il pulsante c'è solo
  con un account e un'API coi disegni.
- **Feed, «+» → «Already recorded»** (`feed/PastActivityPost.tsx`): le
  attività non ancora nel Feed, con lo stesso modulo. È la strada dal
  Feed; da «My activities» non c'è l'equivalente in vista.
- **Editor** (`share/SharePost.tsx`): un solo «Share» giallo, che apre il
  foglio di iOS (`share/sharePicture.ts`). Niente verso il post del Feed.
- **Post del Feed**: disegno e fino a 9 foto (`DRAWING_MAX_PHOTOS`), tenute
  sul telefono e mandate all'API mentre altri vedono il post (ADR-0170,
  `drawingsDoor.keepPhotoOf` + `choose`). Nessun video.

## La proposta (approvata dall'utente il 2026-12-03)

### Parte A — «Post to Feed» da «My activities» (solo app)

- Sulla scheda dell'attività il secondo pulsante dice **«Post to Feed»**
  finché nessun altro vede l'attività, e **«Edit post»** quando è già nel
  Feed. Apre lo stesso foglio di oggi (stesso modulo, stessa API).
- Nel «…» della riga in lista la stessa voce («Post to Feed» / «Edit
  post»), sopra «Delete»: apre il foglio senza passare dalla mappa.
- Niente di nuovo sul server.

### Parte B — L'editor pubblica nel Feed (solo app)

- Nell'editor, sotto «Share», un secondo pulsante **«Post to Feed»** sui
  formati «Poster» e «Photo»: l'immagine com'è in anteprima diventa una
  foto del post dell'attività, al primo posto.
- Se l'attività non è ancora nel Feed, dopo il tocco si apre il foglio
  «Post to Feed» della parte A con la foto già dentro: chi la vede lo
  sceglie l'utente lì. Niente si pubblica senza quella scelta.
- Se è già nel Feed, la foto entra nel post e l'editor lo dice in una
  riga.
- Solo su un'attività salvata e propria (`run.key` non nullo, nessun
  `owner`): non alla fine di una corsa prima di «Save», non sui post
  degli amici.
- «Sticker» no (è trasparente, pensato per essere incollato altrove);
  «Video» no (TASK-336).
- Con 9 foto già nel post il pulsante dice che il post è pieno.

### Parte C — Il video nel Feed (fuori da questo task)

Riaprire TASK-336 / ADR-0292, col sì dell'utente, in una sessione sua. Da
verificare lì: i messaggi (TASK-333) riproducono già i video in una
WebView (`messages/videoPage.ts`), quindi il lettore nativo che teneva
336 legato a una build potrebbe non servire più.

## Scelte da confermare con l'utente

1. L'ordine: A e B adesso, il video dopo — **sì dell'utente il
   2026-12-03** («Sì, in quest'ordine»).
2. I testi nuovi, in inglese e nelle quattro lingue: «Post to Feed» (il
   pulsante e il titolo del foglio), la riga dell'editor dopo l'aggiunta,
   quella del post pieno. Si confermano sulle foto del simulatore, prima
   del merge.
   **«Post to Feed» / «Pubblica nel Feed»: sì dell'utente il 2026-12-03**
   («Sì va bene», sulle foto della parte A). Restano da confermare, con
   le foto della parte B: «Added to your post.», «Your post has {count}
   photos already. Remove one first.», «Could not add it to your post.
   Try again.». **Sì dell'utente il 2026-12-03** («Sì, va bene», sulle
   foto della parte B), insieme alla scelta 3.
3. La foto dell'editor al **primo** posto del post (proposta) o in fondo.
   **Al primo posto: sì dell'utente il 2026-12-03.**
4. **Il testo privacy** (parte B): oggi dice che la foto con la traccia
   (TASK-525 / ADR-0422) non arriva mai al server. Pubblicata nel post ci
   arriva, come ogni foto di un post (ADR-0170). Prima del codice di B si
   rilegge il testo: se va cambiato, è una PR di testi col sì dell'utente.
   **Riletto il 2026-12-03**: la frase sulle foto fatte dagli altri dai
   propri post («never reaches us») resta vera, perché B vale solo per le
   attività proprie. Va cambiata un'altra frase, in «Privacy»
   (`about/content/en.ts` e le quattro lingue, più `site/privacy/`): «A
   picture or a video of your run made with «Share» is made on the phone
   and leaves it only through the share sheet». Proposta da far approvare
   all'utente: aggiungere «If you tap «Post to Feed» on a picture, it
   becomes a photo of your post: it goes to our server like the other
   photos of the post, and is seen by whoever can see the post.» È una PR
   di testi a sé, prima del codice di B.
   **Approvata dall'utente il 2026-12-03** («Sì, approvo», nelle cinque
   lingue) nella forma finale: «The one exception is «Post to Feed» on a
   picture: it becomes a photo of your post, goes to our server like the
   other photos of the post, and is seen by whoever can see the post.»
   Parte **B0** = PR #1890 (testi dell'app, pagine del sito, data al 3
   dicembre 2026). Dopo la merge il sito va copiato online; il codice di
   B entra in un OTA di produzione solo dopo.

## Note dalla sessione di TASK-525 (2026-12-03)

- Il Feed ha già la foto col disegno sopra: `social/composer/`
  (`PostComposer.tsx`, `ComposedPhoto.tsx`, TASK-348 / ADR-0330), fatta
  con view-shot. La parte B passa l'immagine dell'editor per quella
  strada delle foto del post, non per un caricamento nuovo.
- `share/trackPhotoFrame.ts` si chiama così apposta: `trackPhoto.ts`
  accanto a `TrackPhoto.tsx` si scontra sul disco T9, che non distingue
  maiuscole e minuscole. Vale per i nomi dei file nuovi.

## Deciso dall'agente su delega dell'utente

- Nessuna chiamata nuova all'API e nessuna dipendenza nuova: la foto
  dell'editor è una foto del post come le altre (ADR-0170), fatta con
  `react-native-view-shot` che l'app ha già.
- Il foglio «Edit post» esce da `ActivityCard.tsx` in un file nuovo, così
  lista, scheda ed editor aprono lo stesso.

## File (lista proposta; quella vera va al Coordinatore prima del codice)

**Parte A** (lista vera, mandata al Coordinatore il 2026-12-03):
`activities/ActivityPost.tsx` (nuovo: il foglio del post e la voce del
«…») col suo test; `activities/ActivityCard.tsx` e `ActivityRow.tsx` coi
loro test; una chiave nuova, «Post to Feed», in `i18n/it.ts`, `de.ts`,
`es.ts`, `fr.ts`. `ActivitiesList.tsx` non si tocca: la riga sa già se
l'attività è pubblica. Nel «…» la voce c'è con un account; il modulo fa
il resto. In più, accettato dal Coordinatore: `__tests__/AppDrawings.test.tsx`
(il suo aiuto premeva «Edit post» su un'attività non ancora nel Feed: ora
accetta i due nomi).

**Parte B** (lista vera, accettata dal Coordinatore il 2026-12-03):
`share/SharePost.tsx`; `share/postToFeed.ts` (nuovo: fa l'immagine e la
mette nel post) col suo test; `share/SharePostFeed.test.tsx` (nuovo);
`share/postRun.ts` (`imported` sul post, per il modulo); tre testi nuovi
nelle tabelle `i18n`. La PR parte da `main` dopo la merge di #1886. Il
codice di B entra in un OTA di produzione solo con #1890 in `main` e il
sito copiato online.

**Chiusura** (branch di documenti, senza PR): `UI.md` («My activities»,
«Il post da condividere»), `STATUS.md`, `DECISIONS.md`, questo file.

## Criteri di accettazione

- [x] Da una riga di «My activities» e dalla scheda aperta si arriva al
      modulo del post con una voce che dice «Post to Feed» quando
      l'attività non è nel Feed, «Edit post» quando lo è.
- [x] Un'attività pubblicata così compare nel Feed come una pubblicata da
      «Already recorded».
- [x] Dall'editor, «Post to Feed» mette il Poster o la Foto con la traccia
      fra le foto del post; su un'attività non ancora nel Feed chiede
      prima chi la vede.
- [x] Il pulsante non c'è su una corsa non salvata, sui post degli altri,
      sui formati «Sticker» e «Video».
- [x] Test deterministici per ogni caso sopra; `tsc` ed `eslint` verdi.
- [x] Testi confermati dall'utente sulle foto del simulatore.

## Fuori scope

- Il video nel Feed (TASK-336).
- Cambi al modulo del post (`PublicRow`) o al Feed.
- Qualsiasi cosa sul server.

## Esito

Fatto il 2026-12-03, solo app, nessun passo sul server. «Post to Feed»
(«Pubblica nel Feed») sulla scheda dell'attività aperta e nel «…» della
riga in lista, «Edit post» quando l'attività è già nel Feed; nell'editor
di condivisione il secondo pulsante mette il Poster o la Foto al primo
posto del post, e su un'attività non ancora nel Feed apre il modulo per
scegliere chi la vede. Testo privacy nuovo nelle cinque lingue, online
dal 3 dicembre 2026. Foto: `out/TASK-546/foto-a/` e `out/TASK-546/foto-b/`
nel checkout principale. Non verificato su un telefono vero: dopo l'OTA.
Il video nel Feed non è fatto: TASK-336 / ADR-0292, da riaprire in una
sessione sua.
