# TASK-538 — Alimentazione e condivisione (gruppo E della scansione del 2026-12-03)

**Stato**: Done (2026-12-05) · A (#1947), D1 (#1949), B (#1957), D2
(#1963) in `main`; C = #1996 («pronta» a fork 4). Esito: conti
dell'energia una volta al minuto con l'indice per giorno e pagine da 50;
ultime 30 pesate più «Show more»; anteprima ferma mentre si fa il video,
«Together» solo col video, base64 a tabella; trascinamento salvato al
rilascio; «kcal» accanto a ogni numero di energia. Restano l'OTA e la
prova sul telefono (anche il tempo di «Making the video…» su un 3D)
**Fase**: 5 · **Filone**: piccola corsia
**Branch**: parte 0 `docs/TASK-538-part-0` (senza PR, la raccoglie fork 3);
poi una PR per parte
**ADR**: nessuna per ora (si appoggia ad ADR-0397 e ADR-0425); se serve, il
numero lo dà il Coordinatore (prossima libera ADR-0437)
**Dipende da**: TASK-489 (Alimentazione, ADR-0397), TASK-529 (editor di
condivisione, ADR-0425), TASK-546 (post dall'editor al Feed)
**Si incrocia con**: TASK-540 B2/E1/E2 (`DiaryView`, `OwnBalance`,
`WeightPage`, `NutritionWelcome`, `TargetSheet`, `AddToFeed`), TASK-545
(N1: la parte Apple Health di O16), TASK-541 (accessibilità)

## Obiettivo

Dalla scansione del 2026-12-03 (`out/prova-app-2026-12-03/PROPOSTE.md`,
sezione D per O16 e O17, sezione U per U3; rapporto completo in
`lettura/alimentazione-condivisione.md`, punti 1–6 e 11): la pagina Peso e
il Diario senza lavoro sprecato, l'editor di condivisione che non lavora
due volte, e le calorie sempre con la loro unità. Solo app (OTA).

## Controllo dei doppioni (2026-12-04, su `main` e1745cfd)

- **TASK-489** M3a–M3c (foto del cibo, `nutrition/photo/`) non tocca
  energia dei giorni, pagina Peso né unità del Diario: nessun doppione.
- **TASK-529** B4 (#1880) apre già l'editor dalla «Photo with track» del
  Feed (era il punto 7 del rapporto, fuori da questo task comunque).
  Nessuna delle correzioni di O17 è stata fatta: anteprima viva durante la
  creazione (`SharePost.tsx:419-426,471-472`), `useTogether` all'apertura
  (`:226`), `setStickers`/`setPlace` a ogni movimento (`:505,534`), `source`
  base64 ricreato (`:488`), base64 a mano (`videoFile.ts:22-44`,
  `videoCharacter.ts:149`).
- **TASK-546** (post al Feed dall'editor) aggiunge un'uscita, non tocca
  anteprima, trascinamento né «Together».
- Tutti i riferimenti di O16 sono ancora veri: `new Date()` a ogni render
  (`DiaryView.tsx:121`, `OwnBalance.tsx:102`), memo con `at` in ms
  (`useDayEnergy.ts:64-81`), filtro di tutte le attività per giorno
  (`activityEnergy.ts:121-130`), pagine da 20 senza `limit`
  (`api/activities.ts:329-342`), pesate non virtualizzate
  (`WeightPage.tsx:241`).

## Punti, uno per uno

### O16 (parte app) — Diario e pagina Peso

- **Problema**: il memo dell'energia dei giorni non serve mai (riceve un
  momento nuovo a ogni render) e ogni giorno filtra tutta la lista delle
  attività; la pagina Peso calcola ogni giorno dal primo peso e chiede le
  attività a pagine da 20 in serie: 3–6 s stimati per un anno. «Tutte le
  pesate» monta una riga per pesata.
- **Dove**: `nutrition/useDayEnergy.ts:40-81`, `nutrition/activityEnergy.ts:121-130,261`,
  `nutrition/weightPeriod.ts:35-39`, `activities/useActivities.ts:169`,
  `api/activities.ts:329-342`, `nutrition/WeightPage.tsx:236-253`.
- **Correzione proposta**:
  1. il memo di `useDaysEnergy` usa il **minuto** (`floor(ms / 60 000)`),
     non i millisecondi: stabile senza toccare `DiaryView` e `OwnBalance`
     (che sono di TASK-540 B2). L'energia a riposo «fino a adesso» si
     aggiorna al minuto come prima, al render successivo;
  2. un indice per giorno (`Map<LocalDay, Activity[]>`) calcolato una
     volta per lista, letto da `dayEnergy`: da giorni × attività a
     attività + giorni;
  3. quando il Diario o la pagina Peso hanno bisogno di giorni vecchi,
     pagine da 50 (il massimo del server, `activities.py:113`) con un
     `limit` facoltativo in `fetchActivities` e in `loadMore`; la lista
     «Le mie attività» resta a 20. Il calendario mensile
     (`api/activityCalendar.ts`, 12 richieste parallele per un anno) si
     usa solo se la parte A verifica che dia tutto ciò che serve a
     `hubActivityKcal` (vasche comprese); altrimenti restano le pagine da
     50 (deciso dall'agente su delega dell'utente);
  4. «Tutte le pesate»: le ultime 30, poi «Mostra altro» (testo che c'è
     già, `"Show more"`) ne aggiunge 30 — vedi scelta 2.
- **Fuori**: la parte Apple Health (`useHealthEnergy.ts:136-142`, una query
  per intervallo e un solo aggiornamento di stato) va con la build nativa
  della TASK-489 nella TASK-545 (N1), come da scansione.

### O17 — Editor di condivisione

- **Problema**: mentre si crea il video l'anteprima continua a girare a
  ~30 fps con la sua mappa WebGL accanto a quella che codifica (la prova a
  vuoto del 3D misura un telefono occupato); trascinare un'emoji o la
  traccia sulla foto ridisegna tutto l'editor a ogni movimento, con
  centinaia di segmenti e la foto ricostruita come stringa base64;
  «Together» (la richiesta più pesante) parte a ogni apertura anche per un
  poster; base64 a mano carattere per carattere.
- **Dove**: `share/SharePost.tsx:226,419-426,471-472,488,505,534`,
  `share/VideoPreview.tsx:123,137-139`, `share/videoPage.ts:1549-1597`,
  `share/PostImage.tsx:161,243`, `share/editor/TrackPlacement.tsx:106,115`,
  `share/TrackPhoto.tsx:69-72,99,105`, `share/useTogether.ts:32-59`,
  `share/videoFile.ts:22-44`, `share/videoCharacter.ts:148-160`,
  `share/myImage.ts:189,215`.
- **Correzione proposta**:
  1. anteprima in pausa mentre si crea il video (`paused` a
     `VideoPreview`, che ferma il `tick` della pagina e i messaggi `time`)
     — vedi scelta 3;
  2. segmenti in un componente `memo` che dipende solo da segmenti, colore
     e spessore; spostamento locale durante il trascinamento e stato
     dell'editor scritto al rilascio; `source` della foto memorizzato;
  3. «Together» chiesto solo quando si apre il formato «Video», tenuto in
     memoria per `drawingId`;
  4. base64 con una tabella `Uint8Array` (o `atob` se Hermes lo dà),
     modello dell'animale in base64 tenuto in memoria, GIF decodificata
     una volta sola.
- **Misura prima/dopo** (parte D1): tempo di «Making the video…» e modo
  scelto (`done.mode`) su un 3D, nel simulatore col turno del Coordinatore.

### U3 — Calorie senza unità

- **Problema**: le righe dei cibi dicono «78 kcal», ma i numeri accanto
  agli anelli del Diario no («78 · 757 · −679»), né l'obiettivo («Il mio
  obiettivo del giorno 2000 (scritto da te)») né «Restano»; l'esempio
  dell'introduzione «Mangiate 1850 · Consumate (stima) 2300» non dice
  quale anello è quale; il campo dell'obiettivo non ha «kcal» accanto.
  Schermate `out/prova-app-2026-12-03/shots/s19`, `s20`, `s21`, `s23`.
- **Dove**: `nutrition/DiaryView.tsx:212-275` (`Figure`, `CountUp`, riga
  dell'obiettivo), `nutrition/NutritionWelcome.tsx:76-84`,
  `nutrition/TargetSheet.tsx:59-70`, `nutrition/OwnBalance.tsx:150-156`.
- **Correzione proposta**: vedi scelta 1. «kcal» è già scritta così in
  tutte e cinque le lingue (`MealCard.tsx:48`): nessuna chiave i18n nuova.

## Scelte dell'utente (parte 0)

Una per volta, ognuna con la proposta (2026-12-04).

1. **U3 — dove va «kcal»**. Proposta: una «kcal» piccola e grigia accanto
   a ogni numero di energia del Diario (Mangiate, Consumate, Bilancio,
   obiettivo, Restano) e anche nelle etichette di VoiceOver; nell'esempio
   dell'introduzione i due puntini colorati del Diario davanti a
   «Mangiate» e «Consumate (stima)» più «kcal»; «kcal» accanto al campo
   dell'obiettivo; nella tabella del Profilo una sola «kcal» sopra le
   colonne. Nessun testo tradotto cambia. → **«Sì, la proposta»** (ovunque)
2. **O16 — «Tutte le pesate»**. Proposta: le ultime 30, poi «Mostra
   altro» ne aggiunge 30 (testo già esistente). → **«Sì, la proposta»**
3. **O17 — l'anteprima mentre si crea il video**. Proposta: si ferma
   sull'immagine in cui è, con la barra «Making the video… %» come oggi;
   riparte quando il video è pronto o annullato. → **«Sì, la proposta»**

Le altre correzioni (memo, indice, pagine da 50, «Together» solo per il
video, trascinamento salvato al rilascio, base64) non cambiano ciò che
l'utente vede: decise dall'agente su delega dell'utente.

## Parti e lista dei file (da approvare da fork 3)

`m/` = `apps/mobile/src/`. Ogni file si porta dietro il suo test accanto,
quando c'è. Nessun file i18n, nessuna migrazione, nessun server.

- **A — O16, i conti** (nessun file di TASK-540)
  - `m/nutrition/useDayEnergy.ts`, `m/nutrition/activityEnergy.ts`,
    `m/nutrition/activityEnergy.test.ts`, `m/nutrition/weightPeriod.ts`,
    nuovo `m/nutrition/useDayEnergy.test.ts` (se non basta quello del
    Diario), `m/activities/useActivities.ts`, `m/activities/activitiesDoor.ts`,
    `m/api/activities.ts` e i loro test
- **B — O16, «Tutte le pesate»** (dopo il merge di 540 B2 ed E2:
  `WeightPage.tsx` è loro)
  - `m/nutrition/WeightPage.tsx`, `m/nutrition/WeightPage.test.tsx`
- **C — U3, «kcal»** (dopo il merge di 540 B2, E1 ed E2)
  - `m/nutrition/DiaryView.tsx`, `m/nutrition/NutritionWelcome.tsx`,
    `m/nutrition/TargetSheet.tsx`, `m/nutrition/OwnBalance.tsx` e i loro
    test (`DiaryView.test.tsx`, `NutritionWelcome.test.tsx`,
    `TargetSheet.test.tsx`, `OwnBalance.test.tsx`)
- **D1 — O17, il video** (nessun file di altri task il 2026-12-04)
  - `m/share/SharePost.tsx`, `m/share/VideoPreview.tsx`,
    `m/share/videoPage.ts`, `m/share/useTogether.ts`, `m/share/videoFile.ts`,
    `m/share/videoCharacter.ts`, `m/share/videoActor.ts`, `m/share/myImage.ts`
    e i loro test (`SharePost*.test.tsx`, `videoCharacter.test.ts`, …)
- **D2 — O17, il trascinamento** (dopo D1: stesso `SharePost.tsx`)
  - `m/share/SharePost.tsx`, `m/share/PostImage.tsx`,
    `m/share/TrackPhoto.tsx`, `m/share/editor/TrackPlacement.tsx` e i loro
    test

Ordine proposto: A → D1 → D2 → B → C (B e C quando 540 libera i file).
Nessun codice prima che fork 3 approvi la lista dei file.

## Criteri di accettazione

- [x] Con un anno di attività finte, `useDaysEnergy` su 365 giorni non
      ricalcola se cambia solo il render (test) e `dayEnergy` non scorre
      la lista per giorno (test sull'indice).
- [x] Il Diario e la pagina Peso chiedono pagine da 50; «Le mie attività»
      resta a 20 (test).
- [x] «Tutte le pesate» mostra al più 30 righe e «Mostra altro» (test).
- [x] Ogni numero di energia del Diario e l'esempio dell'introduzione
      hanno «kcal», anche per VoiceOver (test).
- [x] Durante la creazione del video l'anteprima non manda `time` (test);
      «Together» non viene chiesto per un poster (test); trascinare non
      cambia lo stato dell'editor prima del rilascio (test).
- [x] Base64: stessi byte di prima su campioni (test), tempo misurato su
      un pezzo da 9 MB prima/dopo, scritto qui.
- [x] Test toccati verdi e `tsc` pulito in locale; il resto in CI.

## Stato

- 2026-12-04 — parte 0 aperta in una sessione nuova (la prima,
  local_c2ac8a43, è stata archiviata prima di cominciare). Nessuna PR,
  branch o worktree della 538. Doppioni con 489, 529, 546 controllati:
  nessuno. Scelte 1–3 da fare all'utente, una per volta.
- 2026-12-04 — l'utente ha scelto la proposta in tutte e tre le scelte
  («kcal» ovunque; 30 pesate + «Mostra altro»; anteprima ferma durante la
  creazione del video). Lista dei file mandata a fork 3: si aspetta il suo
  via. Prima parte proposta: A.
- 2026-12-04 — fork 4 (fork 3 è archiviato) approva la lista e l'ordine
  A → D1 → D2 → B → C; via su A e D1. **A** = #1947 (memo al minuto,
  `hubActivitiesByDay`, `loadOlder` a pagine da 50; `activitiesDoor.ts` e
  `weightPeriod.ts` non serviti). **D1** = #1949 (anteprima ferma durante
  la creazione, la pagina a riposo in pausa; «Together» solo col video;
  base64 a tabella: in Node 9 MB decodificati in 48 ms invece di 213,
  4 MB codificati in 78 ms invece di 156; `useTogether.ts` e `myImage.ts`
  non serviti). D2 dopo il merge di D1; B dopo 540 E2; C dopo 540 E1 ed
  E2 (fork 4 avvisa).
- 2026-12-04 — 540 E2 in `main` (9197e8a7): via di fork 4 sulla B.
  **B** = #1957 (le ultime 30 pesate, poi «Show more», testo esistente,
  +30 a ogni tocco; solo `WeightPage.tsx` e il suo test). C aspetta 540 E1.
- 2026-12-05 — A, D1 e B in `main`. **D2** = #1963 da `main` dopo la D1:
  l'emoji si muove da sola sotto il dito e l'editor sente solo il rilascio
  (anche se il sistema prende il tocco); la traccia sulla foto si muove in
  un componente nuovo, `editor/PlacedTrackPhoto.tsx` (fuori lista, file
  nuovo, detto a fork 4), che fa la `source` della foto una volta;
  `TrackPlacement` ha `onDrag`; segmenti in componenti `memo`. Resta C,
  dopo 540 E1.
- 2026-12-05 — D2 (#1963) in `main` (99ff057e), va nell'OTA 35. Resta C,
  da `origin/main` quando fork 4 dice «1965 in main»; poi i docs di
  chiusura.
- 2026-12-05 — 540 E1 in `main` (c6645bb0): via di fork 4 sulla C.
  **C** = #1996: «kcal» piccola e grigia dopo Eaten, Used (est.) e Balance
  (mai dopo «—»), dopo l'obiettivo e «Left», e nelle etichette di
  VoiceOver; nell'esempio dell'introduzione i puntini degli anelli e
  «kcal»; «kcal» accanto al campo dell'obiettivo (introduzione e foglio);
  una «kcal» sopra le colonne di «Calorie balance». Nessun testo i18n.
  Fuori lista una riga di `HealthEnergy.test.tsx` (rende il Diario), detta
  a fork 4. `UI.md` aggiornato (Diario, introduzione, tabella del Profilo,
  anteprima del video). Task chiuso: restano l'OTA e la prova sul
  telefono; la misura «Making the video…» prima/dopo nel simulatore resta
  da fare col turno del Coordinatore.
- 2026-12-05 — turno del simulatore saltato (deciso dall'agente su delega
  dell'utente). Il video del 3D si fa in una WebView e scrive un file:
  misurarlo prima e dopo voleva dire due bundle con un'impalcatura senza
  tocchi, oltre i 15 minuti concessi e su un Mac già carico. Il guadagno
  della base64 è già misurato in Node (sopra). Il tempo di «Making the
  video…» si guarda sul telefono dopo l'OTA 35, insieme alla prova.
