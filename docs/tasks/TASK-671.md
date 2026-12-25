# TASK-671 — Il post a tutto schermo: swipe tra foto e attività, comandi in vetro

**Stato**: Done (2026-12-25) — A #2435, B #2449, D #2462, correzioni #2488, #2489, #2506, prova nell'app di prova #2512, accensione per tutti #2523; esce al pubblico con la prossima OTA
**Fase**: app (solo JS, OTA) · **Branch**: parte A `feat/TASK-671-a-post-viewer`
(documenti su `docs/TASK-671-part-0`) · nessun ADR per ora · numero dal
Coordinatore (fork 7), 2026-12-22

## Obiettivo

Toccando la foto o l'attività di un post nel Feed si apre una sola vista a
tutto schermo con le pagine del post in fila; con uno swipe a destra o a
sinistra si passa dalle foto all'attività e viceversa. I comandi sopra la
foto sono capsule di vetro («liquid glass»).

## Le parole dell'utente (2026-12-22)

«Magari gioca con un effetto liquid glass anche e migliora questione quando
clicco sul post attività foto: una volta dentro il post o la foto, con uno
swipe a destra e sinistra passo dal video foto all'attività.» Sulla proposta
(una vista sola a tutto schermo con le pagine in fila, comandi in vetro, per
tutti i post con foto, foto dal simulatore prima della consegna): «Sì, fai
così».

## Cosa c'è oggi

- Nel Feed un tocco sulla foto apre `feed/PhotoViewer.tsx`: quella sola
  foto a tutto schermo (zoom con due dita su iOS), «Save» e «Close» con un
  bordo, senza vetro. Da lì non si passa alle altre foto né all'attività.
- Un tocco sul disegno o sul riepilogo apre la pagina del post
  (`feed/PostPage.tsx`) o il percorso; due tocchi sono il super like.
- I post non hanno video: solo foto (`DrawingPhoto`). Il video nei post è
  fuori scope; il visore tiene le pagine come lista di «cose da mostrare»,
  così un video potrà entrarci come una pagina in più.
- Il vetro dell'app: `ui/NativeGlass.tsx`, `segmentTrackFace` (capsule sul
  contatore e sul titolo delle foto nel Feed, TASK-469 A4c).

## Cosa fare

- **Parte A — il visore, spento** (solo file nuovi): `feed/PostViewer.tsx`,
  un `Modal` a tutto schermo con un pager orizzontale: una pagina per foto
  (intera, zoom con due dita come oggi) e una pagina «attività» (ciò che il
  Feed mostra nella pagina del disegno: mappa o riepilogo, titolo, numeri).
  Si apre sulla pagina chiesta. Sopra: contatore «2/4», puntini, titolo,
  «Close» e, sulle foto, «Save», in capsule di vetro. Interruttore
  `feed/postViewerOn.ts` = `false`. Nessun testo nuovo: «Save», «Close»,
  «Photo {n}» esistono già.
- **Parte B — l'aggancio** (dopo #2418 e #2371 in main, e chiesto al
  Coordinatore di #2356): `feed/FeedPost.tsx` apre il visore al posto di
  `PhotoViewer` quando l'interruttore è acceso. `feed/PostPage.tsx` non è
  toccato: la pagina del post oggi non mostra foto, non c'è niente da cui
  aprire il visore (trovato scrivendo la B; vedi parte D).
- **Parte D — lo swipe dalla pagina del post** (chiesta dall'utente il
  2026-12-23: «aggiungi lo swipe anche dalla pagina del post»): la pagina
  del post oggi mostra solo la mappa, il titolo e le schede, nessuna foto.
  Il «come» è la domanda 6. Tocca `feed/PostPage.tsx`: lista dei file e
  turno dal Coordinatore (ci passano #2356 e la Grafica, TASK-666 C3).
  Interruttore spento come il resto.
- **Parte C — accensione**: foto dal simulatore (Feed e pagina del post),
  poi il sì dell'utente.

## Domande di prodotto (una per volta, all'utente)

1. **Ordine delle pagine e pagina di partenza** — proposta: lo stesso
   ordine del Feed, e si apre sulla pagina toccata. **Deciso
   dall'utente, 2026-12-22: «Sì, come nel Feed».**
2. **Doppio tocco e zoom** — proposta: due dita = zoom sulla foto; due
   tocchi = super like, come nella pagina del post. **Deciso
   dall'utente, 2026-12-22: «Sì, così».**
3. **«Save»** — proposta: come oggi, solo sulle pagine foto, apre il foglio
   del telefono. **Deciso dall'utente, 2026-12-22: «Sì, come oggi».**
   (Il salvataggio diretto tra le foto chiederebbe un permesso nuovo e
   una build nativa.)
4. **Dal Feed, il tocco sull'attività** — proposta: apre il visore sulla
   pagina attività solo se il post ha foto; senza foto resta com'è oggi.
   **Deciso dall'utente, 2026-12-22: «Sì, solo con foto».**
5. **Video con audio** — fuori scope oggi (i post non hanno video); da
   decidere quando arriveranno i video.

6. **Lo swipe dalla pagina del post** (parte D) — la pagina non ha foto
   oggi. Proposta: in alto, al posto della sola mappa, le stesse pagine
   del Feed (foto e attività) con contatore e puntini, da scorrere già
   lì; un tocco su una pagina apre il visore a tutto schermo su quella.
   Un post senza foto resta com'è. Alternativa: solo lo swipe nella
   pagina, senza visore. **Deciso dall'utente, 2026-12-23: «Sì, così».** **Il tocco sulla
   mappa — deciso dall'utente, 2026-12-23: «anche la mappa apre il
   visore»**: nella pagina di un post con foto il tocco sulla mappa apre
   il visore sulla pagina della mappa, non più il percorso. Post senza
   foto: invariato.
7. **La strada verso il percorso** («Start», «Export GPX») dalla pagina
   di un post con foto — proposta (già scritta così, interruttore
   spento): nel visore un tocco sulla pagina della mappa chiude il visore
   e apre il percorso. **Deciso dall'utente, 2026-12-23:
   «Sì, così»**; niente bottone nella pagina del post.

8. **Dal visore aperto nel Feed, la strada verso la pagina del post** —
   visto nel simulatore (2026-12-23): con il visore acceso, in un post con
   foto sia la foto sia l'attività aprono il visore, e alla pagina del
   post si arrivava solo dalla striscia accanto ai puntini. Proposta: nel
   visore aperto dal Feed un tocco sulla pagina attività chiude il visore
   e apre la pagina del post. **Deciso dall'utente, 2026-12-23: «Sì, con
   quel tocco».**

Primo turno al simulatore (2026-12-23, tono scuro, foto in
`out/TASK-671/photos/shots/` del checkout principale): tutto funziona;
trovato un difetto, la barra in alto del visore sotto l'orologio (margini
sicuri a zero dentro il Modal) → PR #2488. Secondo turno prima
dell'accensione: tono chiaro, zoom, «Save», super like dal visore, e il
visore col look «nero e giallo» (TASK-666) acceso.

Secondo turno al simulatore (2026-12-23, tono chiaro, foto 10–21 nella
stessa cartella), con #2488 (margini) e #2489 (scelta 8) in main: funzionano
tono chiaro, zoom a due dita, «Save» col foglio del telefono, il tocco
sull'attività nel visore → pagina del post (anche su iOS, senza `onDismiss`),
il visore col look «nero e giallo» in tono chiaro. Trovato: in tono chiaro
l'orologio restava scuro sulle pagine foto → PR #2506, insieme al bottone
«apri il post» per chi usa VoiceOver (nome e suggerimento della scheda,
nessun testo nuovo). Il look nuovo in tono scuro lo guarda TASK-666 nel suo
giro.

### Prova sul telefono prima dell'accensione (utente, app di prova)

Il simulatore non sa fare due tocchi entro 300 ms, e #2506 è arrivata dopo
il giro: queste tre cose si vedono solo sul telefono.

1. Apri un post con foto dal Feed, scorri fino a una foto, **due tocchi
   veloci**: deve partire il super like (il cuore sul post), senza chiudere
   il visore.
2. In tono chiaro, su una pagina foto del visore: orologio e icone in alto
   **chiari** sul nero; sulla pagina attività e dopo «Close» tornano scuri.
3. (Se usi VoiceOver) sulla pagina attività del visore il titolo è un
   bottone: due tocchi aprono la pagina del post.

## Per chi riparte (parte A)

- File nuovi soltanto: `feed/PostViewer.tsx`, `feed/PostViewer.test.tsx`,
  `feed/postViewerOn.ts` (`false`). Lista approvata dal Coordinatore
  (fork 7) il 2026-12-22.
- Da leggere, senza toccarli: `feed/PhotoViewer.tsx` (zoom e «Save» da
  riprendere), `feed/FeedPost.tsx` (come nascono `pages` e `photos`),
  `ui/NativeGlass.tsx` e `segmentTrackFace` (il vetro),
  `feed/PostPageDoubleTap.test.tsx` (il doppio tocco).
- Niente i18n. Foto dal simulatore solo in parte B, col turno del
  Coordinatore.

## Criteri di accettazione

- [ ] Parte A: il visore mostra le pagine nell'ordine dato, si apre su
      quella chiesta, lo swipe cambia pagina, contatore e puntini seguono.
- [ ] La foto è intera e si ingrandisce con due dita; «Save» come oggi.
- [ ] «Close» e il gesto indietro di Android chiudono.
- [ ] Comandi in vetro, leggibili su foto chiara e scura, tono chiaro e
      scuro; nessun colore a mano.
- [ ] Uno screen reader sente pagina, contatore e bottoni.
- [ ] Interruttore spento: il Feed è identico a oggi.
- [ ] Test dei file toccati, guard e `tsc` verdi.

## File toccati

Parte A (tutti nuovi):

```
apps/mobile/src/feed/PostViewer.tsx
apps/mobile/src/feed/PostViewer.test.tsx
apps/mobile/src/feed/postViewerOn.ts
```

Parte A, aggiunto dal Coordinatore per il guard degli scroll orizzontali:

```
apps/mobile/src/tabs/TabSwipeOwners.test.ts
```

Parte B (#2449; lista approvata dal Coordinatore, `PostPage.tsx` e
`FeedPostPhotoTap.test.tsx` poi non toccati):

```
apps/mobile/src/feed/FeedPost.tsx
apps/mobile/src/feed/FeedPostViewer.test.tsx
```

Parte D (lista approvata dal Coordinatore il 2026-12-23):

```
apps/mobile/src/feed/PostPage.tsx
apps/mobile/src/feed/PostPagePages.tsx         (nuovo: le pagine in cima)
apps/mobile/src/feed/PostPageViewer.test.tsx   (nuovo)
apps/mobile/src/tabs/TabSwipeOwners.test.ts    (una riga: lo scroll nuovo)
```

Parte C, accensione (#2523, 2026-12-25): l'interruttore e i test che
descrivevano il tocco di prima (segnalati dalla CI).

```
apps/mobile/src/feed/postViewerOn.ts
apps/mobile/src/feed/postViewerOn.test.tsx
apps/mobile/src/feed/PostViewer.test.tsx
apps/mobile/src/feed/FeedPostDoubleTap.test.tsx
apps/mobile/src/feed/FeedPostPhotoTap.test.tsx
apps/mobile/src/feed/PostPageDoubleTap.test.tsx
apps/mobile/src/screens/FeedScreenPosts.test.tsx
apps/mobile/__tests__/AppDrawAgain.test.tsx
apps/mobile/__tests__/AppDrawingStart.test.tsx
apps/mobile/__tests__/AppEditDrawing.test.tsx
apps/mobile/__tests__/AppEditRun.test.tsx
apps/mobile/__tests__/AppFeedDrawing.test.tsx
```

## Fuori scope

- Video nei post.
- La pagina del post (`PostPage`) ridisegnata oltre la parte D: il resto
  resta com'è.
- Vetro su altre schermate.

## Esito

Done, 2026-12-25. Il visore del post (`feed/PostViewer.tsx`) è acceso per
tutti (`POST_VIEWER_ON = true`, #2523): su un post con foto un tocco sulla
foto o sull'attività lo apre a tutto schermo, con lo swipe tra le pagine e i
comandi in vetro; un tocco sull'attività nel visore apre la pagina del post
(scelta 8); la pagina del post ha le pagine in cima e la mappa nel visore
porta al percorso (parte D). L'utente l'ha provato sul telefono nell'app di
prova (#2512) e ha detto: «ok procedi va bene funziona tutto». Arriva al
pubblico con la prossima OTA (la pubblica il Coordinatore, col sì
dell'utente).

Resta, fuori da questo task: `feed/PhotoViewer.tsx` e il ramo «interruttore
spento» in `FeedPost.tsx` / `PostPage.tsx` non sono più raggiungibili e si
possono togliere in un task di pulizia; il visore su Android non è mai stato
provato su un telefono.
