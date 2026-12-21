# TASK-671 — Il post a tutto schermo: swipe tra foto e attività, comandi in vetro

**Stato**: Parte 0 chiusa (2026-12-22); parte A approvata dal Coordinatore, da iniziare a contesto pulito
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
  `PhotoViewer` quando l'interruttore è acceso; `feed/PostPage.tsx` lo apre
  dalle sue foto. Foto dal simulatore all'utente.
- **Parte C — accensione**: dopo il sì dell'utente sulle foto.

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

Da mostrare all'utente con le foto del simulatore (proposta dell'agente,
non ancora chiesta): nel visore un tocco solo sulla pagina attività apre
ciò che oggi apre il tocco nel Feed (pagina del post o percorso).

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

Parte B (lista da approvare dal Coordinatore al momento):

```
apps/mobile/src/feed/FeedPost.tsx
apps/mobile/src/feed/PostPage.tsx
apps/mobile/src/feed/FeedPostPhotoTap.test.tsx
```

## Fuori scope

- Video nei post.
- La pagina del post (`PostPage`) ridisegnata: resta com'è.
- Vetro su altre schermate.

## Esito

(da scrivere)
