# TASK-670 — La mappa sotto le miniature di «My activities» e della ricerca

**Stato**: In corso
**Fase**: app (solo JS, OTA) · **Branch**: `feat/TASK-670-activity-row-map`
(documenti su `docs/TASK-670`) · nessuna ADR · numero dal Coordinatore
(fork 7), 2026-12-22

## Obiettivo

Nelle righe di «My activities» e di «Already recorded» e nelle card della
ricerca (risultati e «Featured drawings») il disegno sta sulla foto della
mappa del posto, come nel Feed e nella griglia del profilo, e non più sul
fondo scuro.

## Le parole dell'utente (2026-12-22)

«Controlla che in app ci sia la mappa sotto ogni tipo di attività». Dal
controllo: la mappa c'è nel Feed, nella pagina del post, nella griglia del
profilo e in registrazione per tutti i 27 sport con traccia; mancava nelle
miniature delle liste. Alla domanda «Vuoi la mappa anche sotto le miniature
di «My activities»?»: «Sì, aggiungila». Poi, a «Vuoi la mappa anche sotto
le miniature dei risultati di ricerca?»: «Sì, anche lì».

## Cosa c'era

- `activities/ActivityRow.tsx` (88 pt) e la riga di
  `feed/PastActivityPost.tsx` (64 pt) disegnavano `RunDrawing` senza la
  prop `map`: percorso giallo e traccia sul fondo scuro.
- `social/DrawingsGrid.tsx` aveva già la tecnica giusta (TASK-332,
  ADR-0131): `useFeedMap` + `RunDrawing` con `map`, chiesta solo quando il
  riquadro è a schermo (`useSeen`).

## Cosa fare

1. `activities/ActivityDrawing.tsx` (nuovo): il disegno di un'attività
   sulla foto della mappa, usato dalle due righe. Chiede la foto con
   `useFeedMap` solo quando il riquadro è a schermo (`useSeen`); finché non
   arriva, e dove non può arrivare, le linee sul fondo scuro come prima.
2. `ActivityRow.tsx` e `PastActivityPost.tsx` usano `ActivityDrawing` al
   posto di `RunDrawing`. Palestra, piscina e partite al chiuso tengono il
   loro riquadro: non hanno linea.
3. Il credito della mappa (`CardMapsCredit`, testo già esistente «Maps:
   {credit}») una volta sola sotto le righe, in `ActivitiesList.tsx` e in
   `PastActivityPost.tsx`, solo se almeno una riga ha una linea.
4. **Ricerca** (secondo sì): `search/DrawingResultCard.tsx` ha la prop
   facoltativa `mapId`; con quella mette la foto sotto la linea (stessa
   tecnica), senza resta identica. `ResultsGrid.tsx` e `StartState.tsx`
   («Featured drawings») le passano l'id del disegno e mostrano il credito
   una volta.

## Scelte tecniche (decise dall'agente su delega dell'utente)

- **La mappa è inquadrata su percorso e traccia insieme**: `RunDrawing`
  adatta le due linee nello stesso riquadro (`fitLines`), quindi la foto è
  chiesta per le due linee una dopo l'altra (`mapLineOf`); stessi punti,
  stessa media, stessa rotazione (`rotation_deg`), così mappa e linee
  combaciano.
- **Chiave della foto propria**: `activity:<id>:<lato>x<lato>`, separata da
  quella del post della stessa attività (altra linea, altra rotazione).
- **Nessuna richiesta nuova al server MuW**: le foto le fa il `FeedMapShooter`
  che c'è già (`TabShell`), una per volta, e restano sul telefono
  (`mapPictureFiles`, al massimo 300 foto / 30 MB, le meno usate escono).
  Le liste mostrano solo attività dell'utente: stessa visibilità di prima.
- **Nella ricerca la chiave è l'id del disegno**, come nel Feed, nel lato
  della card (`<id>:<larghezza>x<altezza>`): una foto a sé per misura. La
  ricerca è un `Modal` trasparente, quindi il `FeedMapShooter` del
  `TabShell` sotto resta disposto e fa le foto (da vedere al simulatore).
- **Disegni di altri (ricerca): stessa geometria del Feed** (condizione del
  Coordinatore, 2026-12-22). La card disegna e inquadra `post.track_preview`,
  la traccia già tagliata dal server (partenza nascosta esclusa, al massimo
  64 punti): è la stessa linea che `shownPost()` dà alla card del Feed, con
  la stessa `rotation_deg`. La foto è inquadrata solo su quella linea
  (`lineCamera`), nel riquadro della card con 8 pt di margine; il riquadro
  ha un'altra forma rispetto al Feed, quindi la striscia di mappa attorno
  non è identica al pixel. Nessuna richiesta della card al server.
- **Interruttore `DRAWING_MAPS_ON`, acceso solo nell'app di prova**
  (richiesta del Coordinatore, 2026-12-25, al posto della foto al
  simulatore: il Mac si era riavviato per i troppi lavori).
  `activities/drawingMapsOn.ts` vale `isPreview()` (`updates/channel`) ed è
  nella lista di `updates/previewOnly.test.ts`. Spento, i tre posti sono
  come prima del task: il `RunDrawing` semplice (nessun contenitore in più,
  nessun posto osservato), nessuna foto chiesta, nessun credito. Accenderlo
  per tutti è una riga, dopo il sì dell'utente sul telefono.

## Criteri di accettazione

- [x] Una riga con linea mostra la foto della mappa sotto percorso e
      traccia quando la foto arriva; prima, le linee sul fondo scuro.
- [x] In una pagina che scorre la foto è chiesta solo quando la riga è a
      schermo.
- [x] La foto è inquadrata su percorso e traccia insieme, nel lato della
      riga (88 e 64 pt).
- [x] Palestra, piscina e al chiuso: nessuna foto chiesta, riquadro di
      prima.
- [x] Il credito della mappa compare una volta sola, e non compare in una
      lista senza linee.
- [x] Una card della ricerca con `mapId` chiede la foto nel suo lato e la
      mette sotto la linea; senza `mapId`, palestra e piscina: nessuna foto.
- [x] Risultati e «Featured drawings»: il credito una volta sola, mai con
      una lista vuota.
- [x] Ricerca, disegno di un altro: la linea è `toBe` quella di
      `shownPost()`, la foto chiesta ha la camera di `lineCamera` di quella
      linea, nessun segmento in più, `fetch` mai chiamato (test scritto,
      primo giro in CI).
- [x] Con l'interruttore spento i tre posti sono come prima: nessuna foto
      chiesta, nessun credito, il disegno di prima (un test per file).
- [x] `DRAWING_MAPS_ON` è nella lista di `updates/previewOnly.test.ts`:
      acceso sul canale `preview`, spento su `production` e senza canale.
- [ ] Prova dell'utente sul telefono con l'app di prova: i tre posti e
      «scorri veloce una lista lunga: deve restare liscia» (al posto della
      foto e della misura al simulatore, decisione del Coordinatore del
      2026-12-25).
- [ ] Sì dell'utente → interruttore acceso per tutti (una riga) → OTA.
- [ ] CI verde.

## File toccati

```
apps/mobile/src/activities/ActivityDrawing.tsx          (nuovo)
apps/mobile/src/activities/ActivityDrawing.test.tsx     (nuovo)
apps/mobile/src/activities/drawingMapsOn.ts             (nuovo)
apps/mobile/src/activities/ActivityRow.tsx
apps/mobile/src/activities/ActivityRow.test.tsx
apps/mobile/src/activities/ActivitiesList.tsx
apps/mobile/src/activities/ActivitiesListRows.test.tsx
apps/mobile/src/feed/PastActivityPost.tsx
apps/mobile/src/feed/PastActivityPost.test.tsx
apps/mobile/src/search/DrawingResultCard.tsx
apps/mobile/src/search/DrawingResultCardMap.test.tsx    (nuovo)
apps/mobile/src/search/ResultsGrid.tsx
apps/mobile/src/search/StartState.tsx
apps/mobile/src/updates/previewOnly.test.ts             (una voce)
docs/tasks/TASK-670.md                                  (ramo docs/TASK-670)
```

## Fuori scope

- «Members' days here» nella pagina del comprensorio
  (`ski/ResortPosts.tsx`): usa la stessa card ma non le passa `mapId`,
  resta com'è; va chiesto all'utente.
- Il modulo di importazione (`imports/AddPastActivity.tsx`): è di TASK-668.
- La card del Feed di calcio e calcetto col punteggio (riquadro giallo al
  posto della mappa, scelta 11 di TASK-552): resta com'è.
- `RunDrawing.tsx`, `FeedMaps.tsx`, `scrollSight.tsx`: usati, non toccati.

## Stato (2026-12-25)

PR #2425, con `main` unito: liste (`b05243da`), ricerca (`4e84500f`), test
della geometria per i disegni di altri (`bb193f75`, CI verde il 12-22) e
interruttore dell'app di prova (`a377642d`, 2026-12-25). L'ultimo commit
non è girato in locale (niente jest né tsc sul Mac dopo il riavvio):
Prettier pulito, la prova è la CI. Niente turno al simulatore: non si è
mai fatto.

Resta: «pronta» al Coordinatore a CI verde → unione → app di prova →
prova dell'utente → il suo sì → interruttore acceso per tutti → OTA.

## Prova sul telefono (app di prova)

I passi per l'utente sono in `out/coordinatore/prova-app-prossima.md`
(fuori da git), voce «Mappa sotto «My activities», «Already recorded» e la
ricerca»:

1. Profilo → «My activities»: il disegno sulla mappa del posto, palestra
   piscina e al chiuso col loro riquadro, il credito una volta in fondo.
2. Feed → «+» → «Already recorded»: lo stesso nel riquadro piccolo.
3. Ricerca: «Featured drawings» e i risultati, col credito una volta.
4. Scorrere veloce una lista lunga: deve restare liscia.
5. Tono chiaro e scuro: la linea si legge sopra la mappa?

**Mai verificato da nessuno**: che le foto arrivino sotto le due finestre
a comparsa («Already recorded» e ricerca sono `Modal` trasparenti, la
pagina che fa le foto sta nel `TabShell` sotto). Se sul telefono lì le
mappe non arrivano, serve un `FeedMapShooter` dentro la finestra: è un
seguito di questo task, prima di accendere per tutti.

Per chi dovesse comunque provare al simulatore: `out/TASK-670/
seed_account.py` nel checkout principale (fuori da git, mai eseguito) crea
su un'API locale usa e getta un account con 36 attività disegnate,
palestra, piscina e un secondo account con 6 disegni pubblici.

## Esito

*(a fine task)*
