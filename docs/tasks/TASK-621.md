# TASK-621 — «Edit post» dal Feed e lista «From Apple Health» più curata

**Stato**: Parte 0 chiusa · B = bozza #2341 (e7f28483) · A = bozza #2356 (7f663b3d) · tutte e due aspettano le foto al simulatore
**ADR**: precisazione di ADR-0431 (TASK-546, «Edit post») e di ADR-0464
(TASK-598, lista di Apple Health); ADR-0477 riservato se serve una
decisione nuova.
**Nato da**: TASK-607. L'utente, aperta «App e dispositivi» sull'app di
prova (OTA 44): «non riesco a modificarlo aggiungendo foto video
modificando la descrizione … migliora la grafica la selezione».
Proposta in due parti, video fuori: «Sì, prepara» (2026-12-17).

## Cosa c'è oggi (origin/main 180ba50f)

- **Modificare un post** (foto, titolo, «How did it go?», tag, sport,
  visibilità) si può solo da «My activities»: scheda dell'attività →
  «Edit post» (`activities/ActivityCard.tsx:204-215`, `PostSheet` in
  `activities/ActivityPost.tsx`), o dal «…» di una riga
  (`activities/ActivityRow.tsx`). Vale anche per le attività importate.
- **Nel Feed**, il «…» del proprio post (`feed/OwnPostMenu.tsx`, usato da
  `feed/FeedPost.tsx:282` e `feed/PostPage.tsx:161`) ha solo le voci della
  galleria ed esiste solo con `GALLERY_ON` acceso, che oggi è spento: sul
  proprio post nel Feed non c'è nessun «…».
- **Video nei post**: non esiste (solo nei Messaggi). Resta fuori da
  questo task, per scelta dell'utente.
- **Lista «From Apple Health»** (`imports/HealthWorkoutList.tsx`): righe
  con due righe di testo, «Run · COROS» e «Sat 6 Dec · 08:00 · 8.20 km».
  Niente icona, durata, mappa o raggruppamento.

## Proposta

### Parte A — «Edit post» dal «…» del proprio post nel Feed

- Il «…» compare sempre sul proprio post (nel Feed e nella pagina del
  post), non solo con la galleria accesa.
- Prima voce: **«Edit post»**, che apre lo stesso `PostSheet` di «My
  activities» (stessi campi, stesso salvataggio). Sotto, le voci della
  galleria come oggi, solo quando la galleria è accesa.
- Dopo «Done» il post nel Feed si aggiorna.
- Testi: nessuno nuovo («Edit post», «Cancel», «More» esistono già).

### Parte B — lista «From Apple Health» più curata

- Righe raggruppate per giorno, col giorno come intestazione (la data
  come la scrive già l'app, es. «Sat 6 Dec»).
- Ogni riga: **icona dello sport** a sinistra; titolo «Run · COROS»;
  sotto **ora · distanza · durata** (es. «08:00 · 8.20 km · 42:10»);
  a destra una **piccola mappa del percorso** quando Apple Health ce l'ha.
- Righe senza percorso: grigie come oggi, con «No route in Apple Health».
- Le mappe si leggono una alla volta mentre la lista si mostra (non 30
  percorsi insieme): deciso dall'agente su delega dell'utente.
- Testi: nessuno nuovo (date, durata e «No route in Apple Health»
  esistono già).

### Fuori

- Video nei post: task a parte, dopo (spazio sul server, lettore nel Feed).

## File (da confermare col Coordinatore prima del codice)

- A: `feed/OwnPostMenu.tsx`, `feed/FeedPost.tsx`, `feed/PostPage.tsx`,
  i loro test; forse `activities/ActivityPost.tsx` (solo se `PostSheet`
  va reso apribile dal Feed). **Ordine**: dopo TASK-482 E3 («Share link»
  su ogni post visibile, sessione local_022de661), che tocca gli stessi
  file.
- B: `imports/HealthWorkoutList.tsx`, il suo test, forse
  `health/workoutRoutes.ts` (lettura del percorso per la mappa).
- Nessun file i18n se i testi restano quelli esistenti.

## Criteri di accettazione (parte 0)

- [x] L'utente ha approvato l'aspetto della lista (parte B): «Sì, va bene» (2026-12-17).
- [x] Lista dei file approvata dal Coordinatore (2026-12-17); A dopo 482 E3;
      ADR-0477 non serve (torna libero).

## Condizioni per le mappe (Coordinatore, 2026-12-17)

`routes.track(id)` (lo stesso permesso e la stessa lettura del tocco): una
sola lettura alla volta; il risultato resta in memoria per la sessione
(mai su disco); errore o nessun percorso → riga senza mappa, senza
messaggi. La lista non riceve lo scroll (sta nel contenitore), quindi
legge le prime 8 righe con percorso (`MAPPED_ROWS`): deciso dall'agente
su delega dell'utente.

## Parte A — come trova l'attività (2026-12-17)

Via del Coordinatore ad A senza aspettare 482 E3 (nessun file in comune).
Un post del Feed non porta la chiave della sua attività (serve a
`PostSheet`): il file nuovo `feed/ownPostActivity.ts` la cerca in
`GET /me/activities` per lo stesso `started_at` (un account tiene
un'attività per partenza), dalla più recente, fermandosi alla prima più
vecchia del post, al massimo 6 pagine da 50. Niente server. Deciso
dall'agente su delega dell'utente. Limite: dopo «Done» la scheda del Feed
mostra la modifica al prossimo aggiornamento del Feed.

Condizioni del Coordinatore (2026-12-17): la ricerca parte solo al tocco su
«Edit post», mai col Feed; nessuna attività o due con lo stesso
`started_at` → nessuna scheda aperta («Something went wrong.»), con test
per tutti e due i casi.

**Pezzo server futuro** (non serve oggi): mettere la chiave dell'attività
(`runs.key`) nel corpo dei propri post (`GET /feed`, `GET /drawings/{id}`
solo per il proprietario), così l'app non deve cercarla. È il modo
pulito; va in un passo successivo, con il suo deploy.

## Dove si riparte (2026-12-18)

La sessione di 607/621 si è archiviata su richiesta dell'utente; il resto
aspetta solo il turno al simulatore. Da qui:

1. Turno dal Coordinatore → foto in `out/TASK-621/sim/` (scuro e chiaro):
   B = lista «From Apple Health» con dati finti (giorni, icona, durata,
   mappa); A = «…» del proprio post con «Edit post». Stesso metodo di
   TASK-607: harness locale non committato (`index.ts` che registra un
   componente di prova, Metro con `watchFolders` sul node_modules del
   checkout principale), poi ripristinare tutto e «simulatore libero».
2. Unire main in #2341 e #2356, prove toccate (src/feed, src/imports,
   src/i18n/textGuards, noToFixed, theme/noHandFontSize), poi «pronta
   <sha>» al Coordinatore per tutte e due.
3. Dopo il merge: OTA dal Coordinatore (sì dell'utente); `docs/UI.md`
   (lista e «…» del proprio post); task a `Done`, riga in COMPLETATI.

Worktree: `.claude/worktrees/task-621-a` (#2356, 99c43f86),
`task-621-b` (#2341, e7f28483), `task-621-docs` (questo branch).
