# TASK-679 — Il Feed si aggiorna da solo, e il post aperto mostra la faccia

**Stato**: codice pronto in #2552; restano la pagina del post di
un'attività (file di #2356) e l'OTA col sì dell'utente
**Branch**: `fix/TASK-679-feed-refresh` · questo file su
`docs/delega-2026-12-25`, senza PR (lotto del Coordinatore)
**ADR**: nessuna (Coordinatore, 2026-12-23) · **Dimensione**: M ·
**Migrazione, server, motore, nativo, privacy**: niente

## Da dove viene

Difetti D2 e D4 dello studio del 2026-12-23, un task solo; scelta
dell'utente: «Sì, mettili in coda tutti e sei». Avviato il 2026-12-25 su
delega dell'utente, senza i file delle bozze #2347 e #2356.

## Che cosa vedeva l'utente

1. metteva «Like» nel post aperto, tornava indietro e nella lista il cuore
   era vuoto e il numero quello di prima (sul server il like c'era);
2. pubblicava una corsa e nel Feed già aperto non c'era finché non tirava
   giù;
3. riapriva l'app la mattina e vedeva il Feed di ieri;
4. apriva un post di foto e al posto della faccia c'era una lettera, e il
   nome non apriva il profilo.

## Soluzione (decisa dall'agente su delega dell'utente)

- **Un conto solo per ogni post** (`social/drawingCounts.ts`): «Mi piace» e
  commenti stanno in un posto solo per account, e li leggono la scheda nel
  Feed, la pagina aperta e la scheda sulla mappa. Quello che si mette in una
  si vede subito nelle altre. Vale l'ultima risposta dell'API, per turno e
  non per orologio: una pagina del Feed chiesta prima di un «Mi piace» non
  lo toglie. In memoria, al più 200 post.
- **I commenti**: uno scritto o cancellato altrove cambia il numero ovunque,
  e la lista aperta si rilegge dietro quella che si vede.
- **Un'attività pubblicata, cambiata o nascosta** fa rileggere le schede del
  Feed, da qualunque parte parta: a fine corsa, da «My activities», dal file
  di chi era senza rete. Più cose insieme sono una lettura sola. Un'attività
  a cui una foto non riesce a partire si dice al Feed una volta, e di nuovo
  quando la foto è andata: non a ogni tentativo.
- **Al ritorno nell'app** dopo 15 minuti la prima pagina si rilegge senza
  rotella, solo con la lista in cima; se non arriva, resta quella di prima.
  Con qualcosa di aperto sopra una scheda (un foglio, un post o una foto a
  tutto schermo, una scheda di allenamento, una routine, la barra delle
  reazioni) aspetta, al ritorno come dopo una pubblicazione, e si rilegge un
  secondo dopo che si è chiuso: un commento scritto a metà non si perde. Per
  questo chi apre uno strato nuovo da una scheda del Feed chiama
  `useOpenOver()` (`ui/openOver.ts`), se no una rilettura può chiuderlo.
- **Il post di foto aperto** mostra la faccia come la sua scheda, e il nome
  apre il profilo (`feed/PostAuthor.tsx`).

La rilettura al ritorno nell'app dopo **15 minuti**, solo con la lista in
cima, era la scelta di prodotto aperta (proposta dello studio: sì): presa su
delega dell'utente il 2026-12-25. Non in cima non si rilegge: chi sta
leggendo non perde il punto.

## Resta

- `feed/PostPage.tsx`, il post di un'attività aperto: ha ancora la lettera al
  posto della faccia. Il file è di #2356: si corregge lì o subito
  dopo, mettendo `PostAuthor` al posto di `Avatar`.
- `feed/SleepPostDetailPage.tsx` ha la stessa riga con la lettera al posto
  della faccia: basta `PostAuthor` anche lì.
- Un'attività messa «Only me» senza rete, e mandata dopo, esce dal Feed alla
  lettura successiva e non subito.
- Il Feed dice quante reazioni ha un post, non quante per tipo: dopo una
  rilettura il totale è giusto e i tipi possono restare quelli di prima
  finché non si riapre il post.

## File toccati

`social/drawingCounts.ts`, `feed/PostAuthor.tsx`, `ui/openOver.ts` (nuovi),
`social/useDrawingReactions.ts`, `social/useDrawingComments.ts`,
`social/drawingOutbox.ts`, `social/drawingsDoor.ts`, `feed/useFeed.ts`,
`screens/FeedScreen.tsx`, `feed/PhotoFeedPost.tsx`,
`feed/PhotoPostPage.tsx`, e una riga in quello che si apre sopra una scheda:
`ui/SheetModal.tsx`, `feed/PostViewer.tsx`, `feed/PhotoViewer.tsx`,
`feed/PlanPostDetail.tsx`, `feed/RoutinePostDetail.tsx`,
`feed/PostReactions.tsx`.

## Prove

`social/drawingCounts.test.tsx`, `feed/PostActionsShared.test.tsx` (la
scheda e la pagina insieme), `feed/useFeedRefresh.test.tsx` (i 15 minuti,
una lettura che non arriva, chi legge più in basso),
`screens/FeedScreenRefresh.test.tsx` (anche sotto ognuna delle sei cose che
una scheda apre), `feed/PhotoPostPage.test.tsx`, aggiunte a
`social/drawingOutbox.test.ts`, `social/drawingsDoor.test.tsx` e
`ui/SheetModal.test.tsx`. Non girate su questo Mac (memoria finita quel
giorno): le fa la CI.

## Da provare sul telefono (dopo l'OTA)

1. Aprire un post, «Like», tornare indietro: il cuore è pieno e il numero è
   salito anche nella lista.
2. Pubblicare un'attività col Feed aperto: compare da sola.
3. Lasciare l'app in secondo piano più di 15 minuti col Feed in cima e
   tornare: la lista è aggiornata senza tirare giù.
4. Aprire un post di foto: la faccia c'è, e il nome apre il profilo.
