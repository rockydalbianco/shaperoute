# TASK-503 — Profilo e schede: miniature, righe «memo», pagine ferme

**Stato**: Done (2026-12-02) — miniature dal server e nell'app, pagine
ferme in `TabShell`, celle e righe del profilo `memo`; restano l'OTA dopo
la 1.2.0, il passo 31 sul server (migrazione 0093) e la prova sull'iPhone
**OTA**: uscito. B, C e D (#1787, #1793, #1794) sono dentro l'OTA 29 di produzione (2026-12-02, da `225cd916`, sulla 1.2.0; visto su EAS il 2026-12-02): dove più sotto si legge che l'OTA resta da fare, vale questa riga. Anche il passo 31 sul server (migrazione 0093) è fatto, il 2026-12-02 (lo dice il Coordinatore): resta la prova sull'iPhone.
**Fase**: 5 · **PR**: #1784, #1792 (parte 0), #1786 (A), #1787 (B), #1793
(C), #1794 (D), `docs/TASK-503-closing` (chiusura)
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

### Nel simulatore (2026-12-02, turno del Coordinatore)

iPhone 17e simulato, Expo Go, `--no-dev --minify`, copia staccata di
`main` 2a2e00f4 (con #1786 e #1787; #1770 non ancora in `main`, ma le
scene non usano `ProfileHome`), carico del Mac 2–10. Device rimesso com'era
(sport `xc_ski`, la corsa lasciata da un'altra sessione mai toccata: nella
copia `loadRun` era spento).

**Galleria, «Photos»** (30 foto servite dal Mac, 3 aperture a freddo):

| Foto | Ultima foto caricata | Memoria di Expo Go |
|---|---|---|
| 1080 px | 148–176 ms | 615–630 MB |
| 540 px | 152–163 ms | 526–629 MB |

Dalla seconda apertura le foto vengono dalla cache, e iOS le decodifica alla
misura della cella: nel simulatore, in locale, la differenza non si vede.
Il guadagno di A e B è nei **byte scaricati** (3,4× meno, sopra), su una rete
vera e sul server, non nel disegno. La memoria di Expo Go non separa le foto
dal resto (come per la 502).

**Galleria, «Drawings»** (20 disegni, poi «Show more» per altri 20):

- 20 celle: 95–108 ms dalla prima all'ultima cella disegnata (3 aperture);
  ogni cella si disegna due volte (montata, poi vista sullo schermo).
- «Show more»: **155 e 162 ms** dalla seconda pagina all'ultima cella; 67
  ridisegni di cella, fra cui **le 20 celle già montate, senza niente di
  nuovo** (nessuna è `memo`).

**Schede** (`TabShell`, cronometro dall'inizio del suo render al suo
`useLayoutEffect`, cioè tutto il sotto-albero; il `Profiler` di React è
spento in un bundle di produzione):

| Pagine costruite | Evento | ms a commit |
|---|---|---|
| 1 (Disegna) | ridisegno della shell | 12–13 |
| 4 (Feed, Disegna, Explore, Profilo) | cambio di scheda (8 tocchi) | 36–52 |
| 4 | Explore lascia la cima / ci torna | 41,6 · 41,7 |

Con quattro pagine costruite **ogni tocco su una scheda e ogni passaggio
della soglia costano 25–40 ms in più**, 2–3 fotogrammi, per ridisegnare
pagine che non hanno niente di nuovo (la sonda jest dice quali: tutte).

### Esito della parte 0

- A e B (miniature) si fanno: fatte, #1786 e #1787 in `main`.
- **C sì** (pagine ferme in `TabShell`): 25–40 ms a ogni tocco e soglia.
- **D sì** (celle e righe `memo`): le celle già montate si ridisegnano a
  ogni «Show more».
- **Lista virtualizzata no**: 20 celle ~100 ms, «Show more» ~160 ms. Le
  pagine da 20/30 con «Show more» bastano; nessuna domanda all'utente.

## Proposta tecnica (confermata dai numeri)

- **A — miniature dal server** (API, una migrazione): `GET
  /drawings/{id}/photos/{n}?size=thumb` manda la foto col lato corto di
  360 px. La miniatura si fa al caricamento della foto e, per le foto già
  sul server, la prima volta che viene chiesta (poi resta nel database:
  nessuno script di recupero). Un'API vecchia ignora `size` e manda la foto
  intera: l'app nuova funziona con entrambe. Passo sul server col sì
  dell'utente, dal Coordinatore. **#1786 in `main`** (migrazione 0093:
  9,3 ms con 20 foto, 9,9 ms con 2000 foto, 201 MB, su una copia
  sintetica; una miniatura 12 ms in mediana, ~28 KB).
- **B — l'app chiede le miniature** dove la foto sta in una cella
  (`ProfileGallery`, `FirstPhoto` della griglia); il Feed e la pagina del
  post restano a 1080 px. Solo OTA. **#1787 in `main`** (`ThumbPhoto`:
  se la miniatura non si legge, la foto intera una volta).
- **C — pagine ferme in `TabShell`**: ogni pagina in un contenitore `memo`
  (`tabs/PageSlot.tsx`) che si ridisegna solo quando cambia la sua `render`
  o quando diventa, o smette di essere, quella sullo schermo. Lo stato della
  testata in vetro è rimasto nella shell: con le pagine ferme il suo
  ridisegno costa solo la shell. Solo OTA. **#1793 in `main`**.
- **D — righe `memo`**: `DrawingCell`, la cella delle foto (`PhotoCell`),
  le righe di «My activities» (`Row` intorno ad `ActivityRow`), con le
  `open`/`remove` delle porte (già `useCallback`) invece di funzioni nuove a
  ogni riga. Solo OTA. **#1794 in `main`**.
- **Lista virtualizzata del profilo**: non si fa (numeri sopra).

### Limite di C e seguito proposto (non aperto)

Un tocco su una scheda passa da `App.tsx` (`showPage`), che costruisce le
`render` delle pagine dentro il suo render: a ogni tocco le funzioni sono
nuove e tutte le pagine costruite si ridisegnano ancora (36–52 ms con
quattro pagine, misura della parte 0). C toglie i ridisegni che partono
dalla shell (soglia in cima, swipe a metà strada, pagina pigra costruita),
non questo. **Proposta**: in `App.tsx`, `render` stabili per pagina (una
`useCallback` o un componente per pagina con le sue props), così un tocco
ridisegna solo le due pagine che cambiano. Non aperto: `App.tsx` è in coda
per 526 A3 (Coordinatore, 2026-12-02); se si fa, è un task suo.

## Domande di prodotto

Nessuna: cosa si vede non cambia (la miniatura riempie la stessa cella), e
la lista virtualizzata non si fa, quindi «Show more» resta com'è.

## File toccati

Approvati dal Coordinatore (fork 3) il 2026-12-01 (A, B) e il
2026-12-02 (C, D):

- A (fatta, #1786): `services/api/shaperoute_api/drawing_photos.py`,
  `tests/test_drawing_photos.py`, `migrations/0093_drawing_photo_thumbs.sql`,
  `docs/API.md`, `docs/DATABASE.md`.
- B (fatta, #1787): `apps/mobile/src/api/drawings.ts`,
  `social/ThumbPhoto.tsx` (nuovo), `profile/ProfileGallery.tsx`,
  `social/DrawingsGrid.tsx` (+ test).
- C (fatta, #1793): `apps/mobile/src/tabs/TabShell.tsx`, `tabs/PageSlot.tsx`
  (nuovo), `tabs/TabShellStill.test.tsx` (nuovo).
- D (fatta, #1794): `activities/ActivitiesList.tsx`, `social/DrawingsGrid.tsx`,
  `profile/ProfileGallery.tsx`, e i test nuovi `ActivitiesListRows.test.tsx`,
  `DrawingsGridCells.test.tsx`, `ProfileGalleryCells.test.tsx`.
- Sovrapposizioni al 2026-12-01: 523 E (#1770: `ProfileHome.tsx`,
  `FollowLists.tsx`) passa prima; nessuna PR aperta su `ActivitiesList`,
  `DrawingsGrid`, `ProfileGallery`, `TabShell`, `drawing_photos.py`.

## Criteri di accettazione

- [x] Parte 0, senza simulatore: pesi delle foto e ridisegni di `TabShell`
      scritti qui (2026-12-01).
- [x] Parte 0, simulatore: numeri di prima degli scenari 1–3 (2026-12-02).
- [x] Le celle del profilo chiedono la miniatura; un'API vecchia manda la
      foto intera e la cella la mostra lo stesso (test; #1786, #1787).
- [x] Una pagina che lascia la cima o uno swipe non ridisegna le altre
      pagine; un cambio di scheda con le stesse `render` ridisegna solo le
      due pagine che cambiano (`TabShellStill.test.tsx`, #1793).
- [x] Le celle e le righe del profilo non si ridisegnano se non cambiano
      (tre test nuovi, #1794).
- [x] Test deterministici dei file toccati verdi, `tsc` pulito; pytest dei
      file toccati dell'API (39 test di `test_drawing_photos.py`); CI verde
      su tutte le PR.
- [ ] Numeri di dopo nel simulatore: **non presi**. Il simulatore è
      passato ai video promo; i test dicono quali ridisegni sono tolti, non
      quanti ms. Si possono prendere con lo stesso kit
      (`/Volumes/T9/Progetti/tmp/task503/misure/`) a un turno libero.

## Cosa resta

- **OTA**: B, C e D escono con un OTA dopo la 1.2.0 (Coordinatore, col sì
  dell'utente). B funziona anche prima del passo sul server: un'API senza
  `size` manda la foto intera.
- **Server, passo 31**: la migrazione 0093 (`drawing_photos.thumb`) e il
  codice di #1786, col sì dell'utente, dopo il passo 30 (Coordinatore).
  Nessuno script: le miniature delle foto vecchie si fanno alla prima
  richiesta.
- **Prova sull'iPhone**: «Photos» del profilo con molte foto (celle piene,
  nitide), un tocco su una foto apre il suo disegno; scorrere una pagina
  fino a far comparire la testata in vetro e tornare su; cambiare scheda.
