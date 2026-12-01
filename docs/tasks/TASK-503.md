# TASK-503 — Profilo e schede: miniature, righe «memo», pagine ferme

**Stato**: In lavorazione — parte 0 (misura e piano); nessun codice
**Fase**: 5 · **Branch**: `docs/TASK-503-part-0`, poi `feat/TASK-503-...`
**ADR**: nessuno nuovo (se servisse, il prossimo libero è ADR-0425: lo
assegna il Coordinatore) · assegnata dal Coordinatore (fork 3), 2026-12-01

## Obiettivo

Il profilo e le sue griglie costano meno: le foto piccole arrivano come
miniature e non a 1080 px, le righe delle liste non si ridisegnano quando
non cambiano, e una pagina che passa la soglia in cima (o un cambio di
scheda) non ridisegna tutte le altre schede aperte.

## Da dove viene

La lettura del codice del 2026-11-23 (O1–O15, tutte approvate
dall'utente), **O14** in `out/prova-app-2026-11-23/PROPOSTE.md`: «il
profilo disegna tutte le attività caricate e tutta la griglia dentro uno
scorrimento semplice, ogni cella da 120 punti scarica la foto da 1080 px,
nessuna riga è memo, passare la soglia in cima ridisegna tutte le schede».

## Contesto da leggere

- `apps/mobile/src/screens/ProfileScreen.tsx` (la pagina: un
  `SightScrollView` con `ProfileHome` o `ActivitiesList` dentro).
- `profile/ProfileHome.tsx`, `profile/ProfileGallery.tsx`,
  `social/DrawingsGrid.tsx`, `activities/ActivitiesList.tsx`.
- `tabs/TabShell.tsx`, `tabs/headerScroll.tsx` (TASK-469 A5b/B3).
- `services/api/shaperoute_api/drawing_photos.py` (ADR-0170: le foto a
  1080 px, JPEG 82, nel database).

## Verificato su `main` (`819c15c4`, 2026-12-01)

- **Pagine, non «tutto»**: disegni 20 a pagina (`drawings.py:100`), foto
  30 (`user_photos.py:45`), attività 20 (`activities.py:112`), ognuna con
  «Show more». Lo scorrimento semplice monta tutto ciò che è stato
  caricato, quindi il costo cresce a ogni «Show more», non all'apertura.
- **Mappe sotto i disegni già pigre**: `DrawingCell` chiede la foto della
  mappa solo quando la cella entra nello schermo (`useSeen`, TASK-332).
- **Foto a 1080 px in celle da ~120 pt**: la scheda «Photos»
  (`ProfileGallery.tsx:221`) e la prima foto di un post di sole foto
  (`DrawingsGrid.tsx`, `FirstPhoto`) usano `drawingPhotoSource`, cioè
  `GET /drawings/{id}/photos/{n}`, che manda sempre il JPEG intero
  (`PHOTO_SIDE = 1080`, `drawing_photos.py:73`). Una cella da 120 pt su un
  iPhone a 3× è 360 px: basta una foto col lato corto di 360 px.
- **Un solo `memo(` nell'app** (`route/ShapeGlyph.tsx`): `ActivityRow`,
  `DrawingCell`, le celle delle foto si ridisegnano a ogni ridisegno del
  genitore; le loro `onOpen`/`onPress` sono funzioni nuove a ogni volta.
- **`TabShell` ridisegna tutte le pagine**: chiama `each.render()` di ogni
  pagina costruita a ogni suo ridisegno (`TabShell.tsx:440`), e tiene nel
  suo stato `awayFromTop` (la testata in vetro, `TabShell.tsx:196`) e la
  pagina mostrata. Una pagina che lascia la cima, una che ci torna, un
  cambio di scheda: ogni volta tutte le pagine costruite si ridisegnano.

## Parte 0 — misura

Strumenti, fuori dal repository (mai committati):
`/Volumes/T9/Progetti/tmp/task503/` — `sizes/` (pesi delle foto),
`misure/` (patch di misura, `runs.sh`, `watchdog.sh`, risultati), `app/`
(copia staccata di `origin/main` 819c15c4 con la patch), `srv/` (60 foto
servite dal Mac a 1080 e a 540 px). La sonda jest è
`src/tabs/t503probe.test.tsx` nel worktree della parte 0, non committata.

### Senza simulatore (2026-12-01)

**Peso delle foto** — 16 foto vere (persone che corrono, 3:2),
ridimensionate come fa il server (Lanczos, JPEG 82):

| Lato lungo | Misura | KB a foto (media) | Decodificata |
|---|---|---|---|
| 1080 (oggi) | 1080×720 | 95 | 3,1 MB |
| 540 | 540×360 | 28 | 0,78 MB |
| 360 | 360×240 | 13,5 | 0,35 MB |

Per riempire una cella quadrata da 360 px («cover») serve il **lato corto
da 360**: 540×360 per una foto 3:2. Una pagina di «Photos» (30 foto) passa
da ~2,9 MB a ~0,8 MB scaricati (60 foto: 6,0 → 1,7 MB, misurati sui file
serviti), cioè **3,4× meno byte e 4× meno pixel da decodificare**.

**Ridisegni di `TabShell`** — sonda jest con il `TabShell` vero, 5 pagine
costruite da 20 righe ciascuna:

| Evento | Pagine ridisegnate | Righe ridisegnate |
|---|---|---|
| la pagina mostrata lascia la cima | 5 di 5 | 100 |
| la pagina torna in cima | 5 di 5 | 100 |
| tocco su un'altra scheda | 5 di 5 | 100 |

Nessuna di quelle pagine aveva qualcosa di nuovo da mostrare: tutto il
lavoro è sprecato. Nell'app vera ogni pagina è uno schermo intero (Feed,
Disegna, Explore, profilo): quanto costa in ms lo dice il simulatore.

### Nel simulatore — *in attesa del turno del Coordinatore*

Scenari (Expo Go, `--no-dev --minify`, iPhone 17e simulato, 3 aperture
ciascuno, carico del Mac annotato, watchdog sul carico come per la 502):

1. **Galleria, «Photos»**, 30 foto poi 60 («Show more»), a 1080 e a 540 px:
   tempo dall'apertura all'ultima foto caricata, memoria di Expo Go.
2. **Galleria, «Drawings»**, 20 poi 40 celle: ms di React per montarle.
3. **App vera, schede**: ms di React di ogni pagina (un `Profiler` per
   pagina in `TabShell`) quando Explore lascia la cima e ci torna, e a ogni
   cambio di scheda.

## Proposta tecnica (da confermare coi numeri)

- **A — miniature dal server** (API, una migrazione): `GET
  /drawings/{id}/photos/{n}?size=thumb` manda la foto col lato corto di
  360 px. La miniatura si fa al caricamento della foto e, per le foto già
  sul server, la prima volta che viene chiesta (poi resta nel database:
  nessuno script di recupero). Un'API vecchia ignora `size` e manda la foto
  intera: l'app nuova funziona con entrambe. Passo sul server col sì
  dell'utente, dal Coordinatore.
- **B — l'app chiede le miniature** dove la foto sta in una cella
  (`ProfileGallery`, `FirstPhoto` della griglia); il Feed e la pagina del
  post restano a 1080 px. Solo OTA.
- **C — pagine ferme in `TabShell`**: ogni pagina in un contenitore `memo`
  che si ridisegna solo quando cambia qualcosa di suo (mostrata o no, la
  sua `render`); lo stato della testata in vetro fuori dallo stato della
  shell. Solo OTA. File condiviso: va chiesto al Coordinatore.
- **D — righe `memo`**: `ActivityRow`, `DrawingCell`, la cella delle foto,
  con le funzioni per id invece che nuove a ogni riga.
- **Lista virtualizzata del profilo**: solo se il simulatore dice che 40
  celle o 60 foto montate costano troppo. Vorrebbe dire rifare la pagina
  (`ProfileScreen` + `ProfileHome` + le griglie) come una `FlatList`, e
  probabilmente togliere «Show more» (domanda di prodotto).

## Domande di prodotto

Nessuna per A–D: cosa si vede non cambia (la miniatura riempie la stessa
cella). Se la lista virtualizzata serve, una domanda all'utente: «Show
more» resta o la griglia carica da sola scorrendo.

## File toccati

Da mandare al Coordinatore prima del codice. Bozza:

- A: `services/api/shaperoute_api/drawing_photos.py` (+ test),
  `services/api/migrations/0093_drawing_photo_thumbs.sql` (numero da
  confermare), `docs/API.md`.
- B: `apps/mobile/src/api/drawings.ts` (`drawingPhotoSource` con la
  misura), `profile/ProfileGallery.tsx`, `social/DrawingsGrid.tsx` (+ test).
- C: `apps/mobile/src/tabs/TabShell.tsx` (+ test), forse un file nuovo in
  `tabs/`.
- D: `activities/ActivitiesList.tsx`, `social/DrawingsGrid.tsx`,
  `profile/ProfileGallery.tsx` (+ test).
- Sovrapposizioni al 2026-12-01: 523 E (#1770: `ProfileHome.tsx`,
  `FollowLists.tsx`) passa prima; nessuna PR aperta su `ActivitiesList`,
  `DrawingsGrid`, `ProfileGallery`, `TabShell`, `drawing_photos.py`.

## Criteri di accettazione

- [x] Parte 0, senza simulatore: pesi delle foto e ridisegni di `TabShell`
      scritti qui (2026-12-01).
- [ ] Parte 0, simulatore: numeri di prima degli scenari 1–3.
- [ ] Le celle del profilo chiedono la miniatura; un'API vecchia manda la
      foto intera e la cella la mostra lo stesso (test).
- [ ] Una pagina che lascia la cima o un cambio di scheda non ridisegna le
      altre pagine (test con la sonda di ridisegni).
- [ ] Le righe delle liste del profilo non si ridisegnano se non cambiano
      (test).
- [ ] Numeri di dopo nel simulatore, stessi scenari.
- [ ] Test deterministici dei file toccati verdi, `tsc` pulito; pytest dei
      file toccati dell'API.
