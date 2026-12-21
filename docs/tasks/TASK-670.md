# TASK-670 — La mappa sotto le miniature di «My activities»

**Stato**: In corso
**Fase**: app (solo JS, OTA) · **Branch**: `feat/TASK-670-activity-row-map`
(documenti su `docs/TASK-670`) · nessuna ADR · numero dal Coordinatore
(fork 7), 2026-12-22

## Obiettivo

Nelle righe di «My activities» e di «Already recorded» il disegno
dell'attività sta sulla foto della mappa del posto, come nel Feed e nella
griglia del profilo, e non più sul fondo scuro.

## Le parole dell'utente (2026-12-22)

«Controlla che in app ci sia la mappa sotto ogni tipo di attività». Dal
controllo: la mappa c'è nel Feed, nella pagina del post, nella griglia del
profilo e in registrazione per tutti i 27 sport con traccia; mancava nelle
miniature delle liste. Alla domanda «Vuoi la mappa anche sotto le miniature
di «My activities»?»: «Sì, aggiungila».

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
- **Nessun interruttore**: il cambio è solo estetico e ricade da solo sul
  fondo scuro se la foto non arriva.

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
- [ ] Foto al simulatore mostrata all'utente (turno dal Coordinatore).
- [ ] Scorrimento di «My activities» misurato al simulatore: non peggiora.
- [ ] CI verde.

## File toccati

```
apps/mobile/src/activities/ActivityDrawing.tsx          (nuovo)
apps/mobile/src/activities/ActivityDrawing.test.tsx     (nuovo)
apps/mobile/src/activities/ActivityRow.tsx
apps/mobile/src/activities/ActivityRow.test.tsx
apps/mobile/src/activities/ActivitiesList.tsx
apps/mobile/src/activities/ActivitiesListRows.test.tsx
apps/mobile/src/feed/PastActivityPost.tsx
apps/mobile/src/feed/PastActivityPost.test.tsx
docs/tasks/TASK-670.md                                  (ramo docs/TASK-670)
```

## Fuori scope

- Le miniature dei risultati di ricerca (`search/DrawingResultCard.tsx`):
  disegni di altri, una superficie a sé; va chiesto all'utente.
- Il modulo di importazione (`imports/AddPastActivity.tsx`): è di TASK-668.
- La card del Feed di calcio e calcetto col punteggio (riquadro giallo al
  posto della mappa, scelta 11 di TASK-552): resta com'è.
- `RunDrawing.tsx`, `FeedMaps.tsx`, `scrollSight.tsx`: usati, non toccati.

## Stato (2026-12-22)

Codice e test sul ramo (commit `b05243da`). In locale: i 5 file di test
toccati verdi (25 test), Prettier ed ESLint puliti; `tsc`, guardie e suite
intera lasciati alla CI (Mac a carico 175–209). Resta: turno al simulatore
(foto per l'utente e misura dello scorrimento), poi «pronta» al
Coordinatore; arriva sui telefoni con la OTA successiva.

## Esito

*(a fine task)*
