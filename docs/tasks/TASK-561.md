# TASK-561 — Tutti i tasti dell'app in stile Liquid Glass

**Stato**: In lavorazione — parte 0 chiusa il 2026-12-05: l'utente ha scelto la **direzione B** («Direzione b», sulle foto prima/dopo di A `out/TASK-561/TASK-561-A-prima-dopo.jpg` e sul vetro vero di TASK-469 `out/TASK-469/shots/TASK-469-B2-barra-vetro-vero.jpg`); prossima la fetta 1 dopo il via del Coordinatore sulla lista
**Fase**: 5 · **ADR**: ADR-0441 (Proposta) · **Branch**: parte 0
`docs/TASK-561-part-0` (senza PR, lotto docs del giorno); poi una per
fetta, da `main` · numeri dal Coordinatore (fork 4) il 2026-12-05

## Obiettivo

Tutti i tasti dell'app prendono il look Liquid Glass «Capsula» che
TASK-469 (ADR-0383) ha già dato a barra, segmenti, chip, header, fogli e
card. Richiesta dell'utente del 2026-12-05, nella sessione di TASK-347:
«Rendi i tasti più belli tipo Liquid Glass», poi, fra «solo Disegna sulla
mappa» e «tutti i tasti dell'app», **«Tutti i tasti dell'app rendili più
belli»**.

**I tasti sono di questo task**: TASK-541 (accessibilità) non li
ridisegna; se le serve cambiare un tasto, lo chiede qui.

## Contesto da leggere

- `docs/tasks/TASK-469.md` («Inventario delle superfici», «Vincoli»)
- ADR-0383 in `docs/DECISIONS.md` (grep)
- `apps/mobile/src/ui/glassRaise.ts`, `ui/useGlassMode.ts`,
  `screens/Segmented.tsx` (`segmentTrackFace`, `segmentPillFace`),
  `bell/BellButton.tsx` (`headerGlass`), `theme/tokens.ts` (`glass`)

## Inventario dei tasti (2026-12-05)

Oggi solo `route/SurprisePill.tsx`, `bell/BellButton.tsx` e
`settings/SportButton.tsx` sono di vetro; il resto è piatto.

**Componenti condivisi**

| Componente | Oggi | Usato in |
|---|---|---|
| `ui/Tap.tsx` | solo la pressione, non disegna | 181 file (445 `<Tap`); più 522 `<Pressable` in 228 file |
| `ui/CloseButton.tsx` (`CloseButton`, `RoundIconButton`) | cerchio 44, `surfaceRaised` | 17 (+3) |
| `ui/BackButton.tsx` | freccia nuda 44×44 | 31 (niente da fare) |
| `screens/HoldButton.tsx` | cerchio `surfaceRaised` + `borderStrong`, si riempie di `warning` | 3 |
| `screens/RunNoRouteButton.tsx` | pillola a contorno | 3 (13 test) |
| `route/RoutePanel.tsx` `DrawButton` | il comando giallo, `radius.lg`, riflesso animato | Crea e «Disegna sulla mappa» |
| `gym/gymStyles.ts` (`button`, `primary`, `chip`) | foglio di stili condiviso | 53 |
| `settings/ContactField.tsx` `contactStyles`, `groups/GroupSubPage.tsx` `subStyles`, `nutrition/photo/photoStyles.ts` | fogli di stili condivisi | 10, 5, 6 |
| `ui/Tile.tsx` | tessera | nessuno (solo il test) |

Tasti di funzione a sé, tutti pillola grigia con contorno: `PostButton`,
`FollowButton`, `FilterButton`, `SendToWatchButton`,
`CreateGroupRunButton`, `MessageButton`, `AttachButton`,
`SendDrawingButton`, `MapKindButton`; di forma diversa
`RoutineVideoButton`, `SaveRouteButton`, `TakeoffsButton`,
`EditDrawingButton` (senza nessuno che lo usi).

**Stili scritti a mano** (blocchi `StyleSheet`):

| Famiglia | Quanti | Esempi |
|---|---|---|
| Pillola grigia con contorno (`radius.pill` + `surfaceRaised` + `borderStrong`) | ~123 | `settings/EmailConfirmation.tsx`, `messages/SendToFriend.tsx`, `screens/RunDashboard.tsx` |
| Pillola grigia senza contorno | 25 | `messages/MessageSheet.tsx`, `yoga/CoursePage.tsx` |
| Rettangolo grigio (`radius.lg`/`md`) | 29 | `route/RoutePanel.tsx` (Salva/Avvia), `settings/ToneSetting.tsx`, `route/OutlineBoard.tsx` |
| Primario giallo | 28 (+18 «diventa giallo») | `sportmode/OutingsToday.tsx`, `yoga/PracticePage.tsx`, `groups/GroupPage.tsx` |
| Solo contorno, trasparente | 23 | `ui/EmptyState.tsx`, `liveShare/PlanLiveSheet.tsx` |
| Pieno del colore del testo | 5 | `liveShare/SendLiveSheet.tsx`, `tour/Tour.tsx` |

**Test che controllano la faccia di un tasto** (da aggiornare nelle
fette): `ui/CloseButton.test.tsx`, `route/DrawButtonSheen.test.tsx`,
`route/SurprisePill.test.tsx`, `screens/SignInYellow.test.tsx`,
`screens/ChooseScreen.test.tsx`, `screens/RecordDay.test.tsx`,
`gym/GymDraw.test.tsx`, `gym/SportsDoor.test.tsx`,
`social/CommentActions.test.tsx`, `social/FollowListsColours.test.tsx`,
`messages/ChatMinor.test.tsx`, `tabs/MessagesPage.test.tsx`,
`feed/AddToFeed.test.tsx`, `ui/Tile.test.tsx`,
`settings/ToneSetting.test.tsx`; da allargare `ui/glassRaise.test.tsx`,
`ui/ChipGlass.test.tsx`, `screens/SegmentedGlass.test.tsx`,
`tabs/HeaderGlass.test.tsx`.

## Le parti

- **0 — Inventario e direzione** (questa). Due direzioni da far scegliere
  all'utente con foto prima/dopo dal simulatore (turno dal Coordinatore,
  prove su un ramo locale mai pushato):
  - **A — Capsula sui tasti** (proposta). Una famiglia sola invece di
    quattro: pillole e rettangoli grigi e tasti a solo contorno diventano
    pillole di vetro (la faccia velata dei segmenti, il filo di luce in
    alto e l'ombra corta di `glassRaise`); i tasti tondi (`CloseButton`,
    `RoundIconButton`, `HoldButton`) cerchi di vetro come quelli
    dell'header; il primario giallo resta giallo (il giallo è del
    percorso e del suo comando, mai tinta del vetro) e prende solo il
    filo di luce e l'ombra, col riflesso di oggi. Tutto in OTA.
  - **B — A più il vetro vero sui tasti che galleggiano**: come A, e i
    tasti sopra mappa e foto (chiudi sulle foto, i tasti della mappa)
    col vetro vero del telefono (`NativeGlass`, già nella build 1.2.0)
    su iOS 26; altrove la velatura di A. Esce in OTA perché il modulo è
    già nella build, ma il vetro vero lo vede solo chi ha la 1.2.0 su
    iOS 26.
  - **Per la domanda all'utente** (verificato il 2026-12-05):
    `expo-glass-effect` `~57.0.5` è in `apps/mobile/package.json` su main
    dalla #1557 (TASK-469 B1, merge c61a42e8), antenato del commit
    1fc55bfe da cui è stata fatta la build 1.2.0 (iOS 8abaeb92). Quindi B
    esce in OTA senza cambiare l'impronta nativa. B non si fotografa sui
    tasti: niente `npm ci` in un worktree su T9 (pesa sulle altre sessioni),
    e in Expo Go il modulo nativo non è garantito. All'utente si mostrano
    le foto della parte B di TASK-469 (barra e header di vetro vero),
    dicendo chiaro che sono il vetro **già in app**, non i tasti nuovi.
    Rischio noto da TASK-469 B2: sul vetro vero le icone a colore fisso
    scendono sotto 4,5:1 sopra una foto chiara (vincolo 2), quindi per B
    ogni tasto va misurato.
- **1 — I pezzi condivisi** (prima fetta di codice, lista al
  Coordinatore prima), con la direzione B:
  - nuovo `ui/buttonGlass.ts` (+ `ui/ButtonGlass.test.tsx`): le facce
    `plain` / `primary` / `round` costruite da `segmentTrackFace`,
    `glassRaise` e dai token `glass`, senza importare da `bell/`;
  - `ui/CloseButton.tsx` (+ `CloseButton.test.tsx`): `RoundIconButton` e
    `CloseButton` cerchi di vetro vero con `NativeGlass` (velatura dove
    non c'è), segno nel colore pieno del testo;
  - `ui/BackButton.tsx` (+ `BackButton.test.tsx`): lo stesso cerchio;
  - `screens/HoldButton.tsx`, `screens/RunNoRouteButton.tsx`: faccia
    `plain` / `round` (velatura, non galleggiano);
  - `gym/gymStyles.ts` resta fuori: è uno `StyleSheet`, la faccia dipende
    dalla modalità e va messa dove si usa, nella fetta delle schermate
    di allenamento; `tokens.ts` solo se serve, solo aggiunte.
  - Prova al simulatore prima della PR: contrasto del segno sul vetro
    vero sopra una foto chiara e una scura (mappa e `MealPhoto`).
- **2 — Il comando giallo** (`route/RoutePanel.tsx` `DrawButton`), dopo
  la 540 E2 che tiene `RoutePanel.tsx`.
- **3…n — Le schermate a gruppi**: allenamento (gym, pool, training),
  account e messaggi (settings, messages, social), pratica (yoga, stretch,
  nutrition), gruppi (groups, liveShare, sportmode, ski), percorso
  (route, mapdraw, explore, search, share), corsa (RunDashboard,
  ChooseScreen, RecordDay). Ogni gruppo confrontato con `gh pr list`
  prima di chiedere il via.

## Vincoli

1. Colori solo da `tokens.ts`, valori esistenti intatti; nessuna
   dipendenza o pacchetto nativo nuovo; l'impronta iOS non si muove.
2. Contrasto ≥ 4,5:1 sulle facce di vetro, «non solo colore» (etichette
   App Store); con «Riduci trasparenza» o «Aumenta contrasto» i tasti
   restano piatti come oggi (`glassRaise` lo fa già).
3. La zona da toccare non cambia (MIN_TAP).
4. Una PR per fetta; i file di task in lavorazione si chiedono prima.

## Criteri di accettazione

- [ ] Parte 0: inventario (sopra), direzioni con foto, scelta dell'utente.
- [ ] Ogni fetta: test deterministici dei componenti toccati, `tsc`
      verde, un test per «Riduci trasparenza»/«Aumenta contrasto».
- [ ] Foto prima/dopo in chiaro e scuro, sì dell'utente prima di ogni PR.
- [ ] ADR-0441 «Attiva» dopo la scelta; `docs/UI.md` aggiornato a fine
      task.

## File toccati

- Parte 0: `docs/tasks/TASK-561.md`, `docs/DECISIONS.md`.
- Fette di codice: la lista di ognuna al Coordinatore prima del codice.

## Fuori scope

- Barra, segmenti, chip, header, fogli e card (fatti da TASK-469).
- Cambiare il giallo o i colori esistenti; la mappa e la linea del
  percorso.
- `BackButton` (una freccia, niente da vestire).

## Cronologia

- 2026-12-05: richiesta dell'utente nella sessione di TASK-347; numeri
  TASK-561 e ADR-0441 dal Coordinatore (fork 4); inventario fatto.
- 2026-12-05: **fetta 1** in `main` (#2000, 0c7df6db): `ui/buttonGlass.ts`
  con le facce `plain` / `primary` / `round`; `CloseButton`,
  `RoundIconButton` e `BackButton` cerchi di vetro vero (`NativeGlass`,
  velatura dove non c'è); `HoldButton` e `RunNoRouteButton` velati.
  Contrasto del segno sul vetro vero: scuro 15,6:1 su mappa, 12:1 su
  satellite; chiaro 19,8:1 e 16,8:1. Pubblicata sull'app di prova dal
  Coordinatore (gruppo d0185565, da `main` 0ffdb02e).
- 2026-12-05: **fetta 2** in `main` (#2010, 772bc436): il giallo di
  «Disegna» e «Avvia» in `route/RoutePanel.tsx` prende la faccia
  `primary` (luce dentro, ombra fuori). L'ombra esterna va su una `View`
  che avvolge il tasto (un `boxShadow` esterno è tagliato da `overflow:
  hidden`), la luce resta sul tasto; spento e «Aumenta contrasto» restano
  piatti. Foto al simulatore approvate dall'utente. Non è nell'OTA 35:
  va col prossimo.
- 2026-12-05: **fetta 3 proposta** (lista al Coordinatore prima del
  codice): i tasti di **Impostazioni**. Delle schermate a gruppi è il primo
  libero: le schermate della corsa sono nelle 370, 385, 526, 528 (#1798),
  533; `settings/`, `messages/`, `social/` non sono in nessun task in
  lavorazione né in PR aperte. Solo i tasti veri, faccia `plain`:
  `settings/EmailSetting.tsx`, `settings/PhoneSetting.tsx`,
  `settings/FeedbackSetting.tsx` (il `button` di `contactStyles`, che
  resta com'è in `ContactField.tsx`), `settings/EmailConfirmation.tsx`,
  `settings/BodyPage.tsx` (`choice`), `settings/ToneSetting.tsx`
  (`apply`); test `settings/ToneSetting.test.tsx` e nuovo
  `settings/SettingsButtonGlass.test.tsx`. Fuori: gli interruttori
  (`track`/`knob`), i menu e i campi, l'anteprima dei colori. Poi
  fetta 4 = `messages/`, fetta 5 = `social/`.

