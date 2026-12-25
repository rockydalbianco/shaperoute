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
- [x] Una card della ricerca con `mapId` chiede la foto nel suo lato e la
      mette sotto la linea; senza `mapId`, palestra e piscina: nessuna foto.
- [x] Risultati e «Featured drawings»: il credito una volta sola, mai con
      una lista vuota.
- [x] Ricerca, disegno di un altro: la linea è `toBe` quella di
      `shownPost()`, la foto chiesta ha la camera di `lineCamera` di quella
      linea, nessun segmento in più, `fetch` mai chiamato (test scritto,
      primo giro in CI).
- [ ] Foto al simulatore mostrata all'utente (turno dal Coordinatore): le
      tre superfici, più uno sguardo allo scorrimento dei risultati.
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
apps/mobile/src/search/DrawingResultCard.tsx
apps/mobile/src/search/DrawingResultCardMap.test.tsx    (nuovo)
apps/mobile/src/search/ResultsGrid.tsx
apps/mobile/src/search/StartState.tsx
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

## Stato (2026-12-22)

Codice e test sul ramo: `b05243da` (liste), `4e84500f` (ricerca) e
`bb193f75` (test della geometria per i disegni di altri, non girato in
locale: niente jest durante la compilazione nativa), PR in bozza #2425. In locale: 63 file di test verdi (352 test: i toccati, quelli
che usano le liste e la card, le guardie), Prettier ed ESLint puliti, `tsc`
senza errori nei file del task; la suite intera è della CI. Resta: turno al simulatore
(foto per l'utente e misura dello scorrimento), poi «pronta» al
Coordinatore; arriva sui telefoni con la OTA successiva.

## Passi per il turno al simulatore (da fare a «turno tuo»)

1. Un solo simulatore su tutto il Mac: `simctl list devices | grep Booted`
   prima di accendere; iPhone 17 è quello di MuW. Carico sotto 20.
2. Metro dal worktree `.claude/worktrees/task-670` con `--clear` (sul disco
   T9 non vede le modifiche): prima di guardare, cercare `ActivityDrawing`
   nel bundle servito.
3. Con un account che ha attività con traccia, una di palestra e una in
   piscina, tre foto:
   - Profilo → «My activities»: righe con la mappa sotto la linea, riquadri
     di palestra e piscina invariati, il credito una volta in fondo;
   - Feed → «+» → «Already recorded»: lo stesso nel riquadro piccolo. È un
     `Modal` trasparente: se le foto della mappa non arrivano, il
     `FeedMapShooter` del `TabShell` sotto non sta lavorando → dirlo al
     Coordinatore prima di «pronta»;
   - Ricerca: «Featured drawings» e una ricerca con risultati (stessa
     verifica del `Modal`).
4. Scorrimento: in «My activities» con più pagine caricate («Show more») e
   nei risultati di ricerca, scorrere in fretta su e giù col monitor delle
   prestazioni acceso, sul ramo e su `main`; scrivere nella PR i fotogrammi
   al secondo dei due e quante foto vengono chieste (solo le righe a
   schermo).
5. Spegnere simulatore e Metro, togliere il `metro.config.js` non
   tracciato, mostrare le foto all'utente, poi «#2425 pronta <sha>» al
   Coordinatore a CI verde.

## Esito

*(a fine task)*
