# TASK-590 — Traduzioni: correzioni, «tu» in francese, decimali della lingua

**Stato**: Done (2026-12-08) — tutte le PR in `main` (A, B1, B2, C); escono con l'OTA 40
**Fase**: 5 · **Branch**: `docs/TASK-590-part-0` (parte 0); parti A–C ognuna col suo branch `fix/TASK-590-…`

## Obiettivo

Le traduzioni dell'app non hanno più gli errori trovati dalla lettura
serale del 2026-12-05 (gruppo T1): plurali, «RUN» scritto a mano, etichette
VoiceOver dei calendari composte a mano, il francese che mescola «vous» e
«tu», i numeri col punto in it/de/es/fr. Cinque controlli nuovi nei test
impediscono che tornino.

## Origine e scelte dell'utente

- Lettura: `out/scan-2026-12-05-sera/lettura/traduzioni.md` (non in git),
  proposte in `out/scan-2026-12-05-sera/PROPOSTE.md`, gruppo T1. L'utente:
  «Sì, tutti e 7» (2026-12-07); numero dal Coordinatore (fork 5).
- **Scelta 2, 2026-12-07** — «Sì, «tu» ovunque»: il francese dà del «tu» in
  tutti i testi, anche voce guida, orologio e Wear già approvati.
- **Scelta 3, 2026-12-07** — «Sì, della lingua»: separatore decimale della
  lingua ovunque (virgola in it/de/es/fr, punto in en). Regola in
  **ADR-0454** (numero dal Coordinatore, 2026-12-07; voce scritta in
  `DECISIONS.md` sul branch della parte 0).

## Ricontrollo su `origin/main` 534e4bd3 (2026-12-07)

La lettura aveva letto dab1ea56. Tutti i punti ci sono ancora, con queste
differenze:

- `src/explore/ExploreHero.tsx:172-179` dice già «1 city»: **niente da fare**.
- `src/gym/GymDrawGuide.tsx` «RUN» è alla riga 293 (non 292).
- In più: `src/gym/GymPlanWizard.tsx:619` («{goal} · 1 day» / «… {n} days»)
  sbaglia lo 0 in francese come gli altri ternari.
- `src/gym/GymCalendar.tsx:62` è `monthSummary` («Workout · {time}» per 1).
- Il francese col «vous» è più largo delle 89 voci della lettura: ci sono
  anche ~150 righe di `fr.ts` con un imperativo in «-ez» senza «vous»
  («Revenez sur la ligne jaune», «Maintenez pour arrêter»). La voce guida
  `src/voice/fr.ts` ne ha ~20 (righe 27–110).
- Decimali: tutti i 30 `toFixed` elencati dalla lettura sono ancora lì
  (righe uguali); in tutto `src/` ha 54 `toFixed` in 42 file fuori dai test.

## Parti (poche PR, piccole: la CI è lenta)

### A — Correzioni senza testi nuovi + 3 controlli (S)

1. `fr.ts:3549` e `fr.ts:4164`: «Retrouvez-vous dans un lieu public, jamais
   chez toi.» → «… jamais chez l'un de vous.» (plurale ai partecipanti,
   non è il «vous» di cortesia; resta tra le eccezioni del controllo in B).
2. Plurali con `tPlural`:
   - `stretch/ExercisePage.tsx:162` «{seconds} seconds left» →
     `tPlural(left, "{count} second left", "{count} seconds left")`;
   - `coach/tipText.ts:110-113` (P4): «Add {n} sets…» e «{muscle} got {sets}
     sets…» → `tPlural`;
   - i ternari `=== 1` che sbagliano lo 0 in francese:
     `trainingmode/TrainingWorkoutsPage.tsx:58`, `gym/GymPlanWizard.tsx:619`
     e `:1627`, `gym/GymDrawGuide.tsx:85` e `:109`, `gym/GymCalendar.tsx:62`,
     `social/SkiNamesList.tsx:61`, `social/outfit/outfitWords.ts:257`
     (quest'ultimo ha tabelle sue per lingua: lì la regola di `tPlural`
     si applica a mano).
3. «RUN» (`gym/RunnerStep.tsx:297`, `gym/GymDrawGuide.tsx:293`, segno
   visivo, `importantForAccessibility="no"`) → `t("RUN@@mark")`:
   CORSA / LAUF / CARRERA / COURSE.
4. VoiceOver dei calendari: `groupRuns/DayCalendar.tsx:107`,
   `activities/ActivityCalendar.tsx:345`, `gym/GymCalendar.tsx:257` e `:259`
   compongono `${day} ${monthLabel(month)}` → un modello `t()` con giorno,
   mese e anno (in tedesco «{day}. {month} {year}»).
5. `favorites/FavoritesList.tsx:23` importa `MONTHS` da
   `activities/activityText.ts` invece di averne una copia.
6. Controlli nuovi (test, nessuna dipendenza nuova):
   - **permessi**: ogni `*UsageDescription` / `*Permission` di `app.json` ha
     la sua voce in ogni `locales/*.json`. Oggi mancano 3 chiavi (fotocamera,
     foto, contatti): restano in una lista «da fare» nel test, che svuota
     TASK-591;
   - **plurali dentro `t()`**: `t("{n|count|…} parola-s…")` fuori da
     `tPlural` fallisce, con la lista delle eccezioni a valore fisso (≥ 2);
   - **`t(variabile)`**: le chiamate non letterali passano solo da valori
     marcati con `tLater` o da tabelle per lingua note (lista nel test).

Chiavi nuove × 4 lingue: «{count} second left/seconds left», i due P4 al
plurale, «RUN@@mark», il modello della data del calendario, «{goal} · {n}
day(s)» con `{count}`. Sono traduzioni di testi che esistono già.

### B — Il francese dà del «tu» ovunque (M), in due PR

Divisa dal Coordinatore il 2026-12-07: ciò che sta in `apps/mobile/targets/`
entra nell'impronta nativa, e in `main` fermerebbe gli OTA alla 1.2.2.

- **B1 (solo JS, con un OTA)**: punti 1, 2 e 5 qui sotto, **senza** le voci
  di `fr.ts` che l'orologio legge (`watchTexts.ts` le copia nelle
  `.strings`: cambiarle senza rigenerare fa fallire `watchTexts.test.ts`).
- **B2 (bozza, «DO NOT MERGE until the native cut», come #1798, con
  586/587)**: punti 3 e 4, cioè `watchTexts.ts`, le voci di `fr.ts`
  dell'orologio e le `.strings` rigenerate di orologio e Wear.
- `watchTexts.ts` non lo legge né `app.config.ts` né un plugin (grep del
  2026-12-07); va in B2 perché senza le `.strings` il suo test fallisce.


1. `src/i18n/fr.ts`: tutte le voci col «vous» di cortesia, gli imperativi in
   «-ez» e «votre/vos» → «tu» («Préparez-vous» → «Prépare-toi», «Votre
   course» → «Ta course», «Maintenez» → «Maintiens»). Restano i «vous»
   plurali veri («vous deux», «rendez-vous», A1).
2. `src/voice/fr.ts`: le ~20 frasi della voce guida.
3. Orologio: `src/watch/watchTexts.ts:103` (WATCH_LOCATION fr) e le voci di
   `fr.ts` che l'orologio usa; poi `scripts/watch-texts.sh` rigenera
   `targets/watch/fr.lproj/Localizable.strings` e `InfoPlist.strings`.
4. Wear: `targets/wear/texts/fr.strings:5-8`, i 4 testi.
5. **Controllo registro**: un test che segnala `vous|votre|vos` e gli
   imperativi in «-ez» in `fr.ts`, `voice/fr.ts`, `watchTexts.ts`,
   `wear/texts/fr.strings`, `about/content/fr.ts`, con le eccezioni plurali
   scritte nel test.

Orologio e Wear cambiano davvero solo con la prossima build nativa; i testi
dell'app e della voce con l'OTA.

### C — Decimali nella lingua (M) · ADR-0454

1. ADR-0454 (già scritto nella parte 0): «i numeri con decimali col separatore della lingua
   dell'app (virgola in it/de/es/fr, punto in en), anche in corsa e sul
   cruscotto; mai `toFixed` per un testo visibile». Toglie la regola scritta
   solo nei commenti («two decimals and a point in every language»).
2. I punti di visualizzazione passano a `decimal()` / `decimalIn()`
   (`i18n/translate.ts`):
   corsa `units/format.ts:60`, `units/runFormat.ts:23` e `:70`,
   `navigation/freeRun.ts:55` e `:61`, `screens/RunDashboard.tsx:765` e
   `:783`; bici `navigation/ride.ts:60` e `:68`, `feed/postSections.ts:101`
   e `:275`, `activities/activityText.ts:160`; acqua
   `water/waterUnits.ts:30` e `:47`, `water/waterOutings.ts:81`,
   `water/waterNumbers.ts:61`; volo `air/flightUnits.ts:101`, `:130`,
   `:134`, `:158`, `air/FlightLive.tsx:47`, `air/FlightAnalysisPage.tsx:92`
   e `:103`, `air/postFlightNumbers.ts:150`; neve
   `screens/SnowFinishCard.tsx:49`, `skimode/SkiSeason.tsx:37`,
   `skimode/SkiEveningsBoard.tsx:19` e `:27`; piscina `pool/PoolDraw.tsx:37`;
   Style `feed/styleWords.ts:235` (`stylePrice` fa già la virgola a mano:
   passa a `decimalIn`, stesso risultato).
   Dove un valore torna a un calcolo (non a schermo) resta `toFixed`.
   **Fuori da `i18n/`, letti il 2026-12-07 e da non toccare** (usano già
   `decimal()` o passano numeri a `t()`, che mette la virgola):
   `units/duration.ts`, `units/timeOfDay.ts` (TASK-576), `units/distanceInput.ts`
   (accetta già punto e virgola), `gym/planUnits.ts` (`planWeight`,
   `planDistance`, TASK-571 C / Coach), `gym/runDay.ts`, `game/goalText.ts`,
   `profile/ProfileStats.tsx`, `nutrition/weightText.ts`, `coach/rules.ts`
   (C3, il rapporto non si mostra). Orologio JS (`watch/watchRoute.ts`,
   `guideTrace.ts`, `guideScenarios.ts`): coordinate, non testi.
   **Lista ammessa del controllo** (`toFixed` che resta): chiavi e cache
   (`route/previewFrame.ts`, `explore/RouteCard.tsx`,
   `explore/exampleRoutes.ts`, `body/weightGoal.ts:119`,
   `mapdraw/matching.ts`, `air/siteLandings.ts`, `game/pieceSegments.ts`),
   URL e query (`places/photon.ts`, `explore/nearbyCities.ts`, `api/*.ts`),
   GPX (`air/flightGpx.ts`, `social/drawingRoute.ts`), coordinate
   (`air/MapPointSheet.tsx`, `watch/*.ts`), errori di sviluppo
   (`route/exploreCatalogEditCases.ts`), `i18n/translate.ts` stesso.
3. **Controllo `toFixed`**: come `appLocaleOnly.test.ts`, segnala `toFixed(`
   nei file d'interfaccia fuori da una lista ammessa (calcoli, chiavi, file
   GPX).
4. Orologio `targets/watch/Core/Sources/WatchCore/WatchFormat.swift:94-108`
   (`String(format: "%.1f")`): **non in C**, va con la parte nativa
   (domanda 3). I testi dell'orologio (`watchTexts.ts`,
   `fr.lproj/*.strings`) non hanno numeri con decimali: li tocca solo B.

## Test

Solo i test toccati + `tsc` in locale (Mac sotto carico), l'intera suite
in CI:

- A: `tables.test.ts`, i test dei file toccati (`ExercisePage`, `tipText`,
  `GymDrawGuide`, `GymCalendar`, `GymPlanWizard`, `SkiNamesList`,
  `outfitWords`, `DayCalendar`, `ActivityCalendar`, `FavoritesList`), i 3
  test nuovi.
- B: `tables.test.ts`, `watchTexts.test.ts`, i test della voce
  (`voice/*.test.ts`), `withWearApp.test.ts`, il test del registro.
- C: i test di `units/`, `navigation/freeRun`, `ride`, `postSections`,
  `water/`, `air/`, `skimode/`, `pool/`, `RunDashboard`, il test `toFixed`;
  le attese «4.01 km» diventano «4,01 km» nelle lingue con la virgola.

## File toccati

Parte 0: `docs/tasks/TASK-590.md`, `docs/DECISIONS.md` (ADR-0454 e la
sua riga d'indice).

```
A: apps/mobile/src/i18n/{it,de,es,fr}.ts
   apps/mobile/src/stretch/ExercisePage.tsx, coach/tipText.ts,
   trainingmode/TrainingWorkoutsPage.tsx, gym/GymPlanWizard.tsx,
   gym/GymDrawGuide.tsx, gym/GymCalendar.tsx, gym/RunnerStep.tsx,
   social/SkiNamesList.tsx, social/outfit/outfitWords.ts,
   groupRuns/DayCalendar.tsx, activities/ActivityCalendar.tsx,
   favorites/FavoritesList.tsx, e i loro test
   apps/mobile/src/i18n/{permissionLocales,pluralsInT,tVariable}.test.ts (nuovi)
B1: apps/mobile/src/i18n/fr.ts, src/voice/fr.ts,
    src/i18n/frenchRegister.test.ts (nuovo)
B2 (bozza): apps/mobile/src/watch/watchTexts.ts, src/i18n/fr.ts (voci
    dell'orologio), targets/watch/fr.lproj/{Localizable,InfoPlist}.strings,
    targets/wear/texts/fr.strings
C: apps/mobile/src/units/format.ts, units/runFormat.ts,
   navigation/freeRun.ts, navigation/ride.ts, screens/RunDashboard.tsx,
   feed/postSections.ts, feed/styleWords.ts, activities/activityText.ts,
   water/waterUnits.ts, water/waterOutings.ts, water/waterNumbers.ts,
   air/flightUnits.ts, air/FlightLive.tsx, air/FlightAnalysisPage.tsx,
   air/postFlightNumbers.ts, screens/SnowFinishCard.tsx,
   skimode/SkiSeason.tsx, skimode/SkiEveningsBoard.tsx, pool/PoolDraw.tsx
   (19 file) e i loro test; apps/mobile/src/i18n/noToFixed.test.ts (nuovo).
   ADR-0454 è già nella parte 0 (docs/DECISIONS.md).
```

`i18n/*.ts` li tocca anche TASK-584 (yoga, voci nuove): T1 corregge le
righe al loro posto, nessuna coda, e unisce `main` prima di ogni push.

## Fuori scope

- Pulizia delle chiavi dei contest: fatta da #2180 (TASK-578).
- «1 exercise» di `GymPlans.tsx`: TASK-571 D1, in `main`.
- Testi dei permessi iOS (fotocamera, foto, contatti) e la loro build:
  TASK-591. Qui solo il controllo, con le 3 chiavi in lista «da fare».
- **Dopo, col giro al simulatore** (turno del Coordinatore): tipografia
  francese (spazio non separabile prima di «: ; ? !», 367 voci), virgolette
  tedesche „…“, «%» attaccato o staccato, «Handy»/«Telefon», i 418 testi
  che si allungano (~8 in posti stretti, «Durchschn. Herzfrequenz»
  sull'orologio). Un task a parte quando c'è il turno.
- `it.ts:4490` «corsa delle {time}» (modello meteo): testo nuovo in
  italiano, serve il sì dell'utente; fuori da T1.

## Domande (al Coordinatore) e risposte del 2026-12-07

1. ADR per i decimali → **ADR-0454**, scritto.
2. `screens/RunDashboard.tsx` (bozza #1798) → prima «C lo cambia in
   `main`», poi **cambiata**: C **non** lo tocca; nel controllo `toFixed`
   è in lista ammessa con «after #1798». I suoi due decimali (`:765`, `:783`)
   passano a `decimal()` quando #1798 è in `main`.
3. Orologio e Wear → **B divisa in B1 (JS, OTA) e B2 (bozza al taglio
   nativo)**; `WatchFormat.swift` (decimali) va a 586/587. Prima di
   «pronta» di ogni PR: `git diff --name-only origin/main...HEAD` non tocca
   `apps/mobile/targets`, `plugins`, `app.config.ts`, `package*.json`.
4. Chiavi nuove e plurali di A, «tu» di B1 → **una domanda all'utente** per
   PR, con l'elenco prima/dopo nelle 5 lingue e una proposta (per B1 un
   campione più la regola), poi «pronta».
5. Ordine → **A → B1 → C**, una PR alla volta; **via per A** il 2026-12-07.
   Per C, lista dei file al Coordinatore prima del codice (584 lavora in
   `yoga/`, 574 in `notifications/` e `ProfileLayer`).

## Esito

**2026-12-08** — quattro PR.

- **A** #2186, in `main` 9b7f2531: «Retrouvez-vous» al posto del misto
  vous/toi; plurali con `tPlural` (secondi rimasti in Stretch ×3, serie del
  Coach P4 ×2, nome del piano in `GymPlanWizard`); `t("RUN@@mark")`
  (CORSA/LAUF/CARRERA/COURSE) in `RunnerStep` e `GymDrawGuide`; etichetta
  VoiceOver dei calendari da `activities/calendarDay.ts` (chiave
  «{day} {month} {year}», tedesco «{day}. {month} {year}»); mesi di
  `FavoritesList` da `activityText.MONTHS`. Controlli nuovi:
  `permissionLocales.test.ts` (camera/foto/contatti «da fare» per
  TASK-591), `textGuards.test.ts` (plurali e `t(row.…)` → `tLater`),
  `calendarDay.test.ts`. Lasciati dopo controllo: «{n} times» (fois
  invariabile), conti sempre > 1.
- **B1** #2193, in `main` d2094ac5: 172 voci di `i18n/fr.ts` e la voce
  guida `voice/fr.ts` al «tu»; `frenchRegister.test.ts` controlla
  `fr.ts`, `voice/fr.ts`, `about/content/fr.ts` (eccezioni plurali scritte
  nel test).
- **C** #2199, in `main` 184178a1:
  ADR-0454, `toFixed` → `decimal()`/`decimalIn()` in 18 file d'interfaccia,
  `noToFixed.test.ts` con lista ammessa. Dopo l'unione con `main` tre test italiani
  (`RunPaddle`, `RunBike`, `FeedPostFlight`) aspettavano ancora il punto:
  allineati alla virgola, parole approvate identiche. **PREVISIONE: in corsa e nelle
  schede i decimali con la virgola in it/de/es/fr (es. «4,01 km»,
  «12,4 mph») — previsione dell'agente, da confermare dall'utente** (scelta
  3 già data; regola di notte del Coordinatore).
- **B2** #2201, in `main` 3e995670: 3 voci di `fr.ts` lette dall'orologio,
  `WATCH_LOCATION` fr, `targets/watch/fr.lproj/*.strings` rigenerate,
  `targets/wear/texts/fr.strings`; il controllo registro legge anche
  `watchTexts.ts` e i 4 testi Wear. Aperta in bozza «al taglio», poi il
  Coordinatore ha misurato le impronte sulla copia pulita (iOS 8abaeb92,
  Android 3e94d1b9: uguali, `targets/watch` e `targets/wear/texts` ne sono
  fuori): solo stringhe, niente da compilare → entra in `main` subito.
  Orologio e Wear le mostrano dalla prossima build nativa, le 3 voci di
  `fr.ts` sul telefono dal prossimo OTA.

**Resta**

- OTA 40 con A, B1, C e le 3 voci di B2 (sì dell'utente al Coordinatore) e prova sul telefono in
  francese e in italiano (decimali in corsa).
- Orologio e Wear in francese col «tu» dalla prossima build nativa; `WatchFormat.swift` (decimali dell'orologio) a 586/587.
- `RunDashboard.tsx` `:765`/`:783` → `decimal()` dopo #1798 (togliere la
  riga «after #1798» da `noToFixed.test.ts`).
- Plurali da rileggere con un madrelingua, non toccati perché il conto è
  sempre > 1 o il testo ha due numeri: «{flights} flights by {pilots}
  pilots», «{left} of {seats} seats left», «{n} minutes».
- Tipografia e lunghezze col giro al simulatore; `it.ts:4490` (vedi
  «Fuori scope»).
