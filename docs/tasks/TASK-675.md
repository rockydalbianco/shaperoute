# TASK-675 — Un bottone spento deve sembrare spento

**Stato**: Done · #2465 (`712dc0e2`) e #2482 (`ad388491`) in `main` il
2026-12-23, foto dei bottoni approvate dall'utente («Sì, va bene»). **Fuori con
l'OTA 49**, pubblicato dal Coordinatore il 2026-12-25 da `d62ca915`, che
contiene tutt'e due. Un bottone spento ora si vede spento in tutta l'app.
**Provato dall'utente sul telefono** il 2026-12-25: va bene (vedi «Prova sul
telefono»). Chiuso.
**Branch**: `fix/TASK-675-disabled-tap-look`, `fix/TASK-675-health-row-reason` ·
questo file su `docs/TASK-675-close`, senza PR (lotto del Coordinatore)
**ADR**: nessuna (Coordinatore, 2026-12-23) · **Dimensione**: S ·
**Migrazione, server, motore, nativo, testi, privacy**: niente

## Obiettivo

Un bottone che non si può premere si vede attenuato, come il suo codice
chiede già. Trovato il 2026-12-23 fotografando TASK-629: «Aggiungi» senza
calorie è spento ma identico a quello acceso.

## Causa

`ui/Tap.tsx` metteva il suo stile animato (`opacity` 1 a riposo) dopo lo
`style` di chi lo usa: l'opacità del chiamante si perdeva sempre, anche con
«Riduci movimento». TASK-495 l'aveva notato (2026-11-24) e aggirato
attenuando anche le parole.

## Soluzione (decisa dall'agente su delega dell'utente)

`Tap` legge l'opacità del chiamante con `StyleSheet.flatten` e la usa come
luce a riposo; premuto va a `opacità × motion.pressOpacity`.
- Un numero entra nell'`outputRange` dell'interpolazione: il nodo si rifà
  solo quando il numero cambia, non a ogni render.
- Un valore animato passa per `Animated.multiply`. Deve girare sul driver
  nativo, come la pressione (limite di React Native, scritto nel commento
  della prop). Oggi nessun chiamante ne passa uno.
- Stesso componente con e senza «Riduci movimento» (TASK-535 parte F).

Fuori: un `transform` del chiamante resta coperto dalla scala della
pressione, come prima; `PillButton` attenua già una cornice sua e resta così.

## File toccati

`ui/Tap.tsx`, `ui/Tap.test.tsx`, `ui/TapStill.test.tsx`,
`groups/GroupForm.tsx`, `groups/GroupPage.tsx`, `groups/GroupSubPage.tsx`,
`groupRuns/GroupRunForm.tsx`, `groupRuns/GroupRunForm.test.tsx`
(lista approvata dal Coordinatore il 2026-12-23).

## Censimento (main 2b73f96a, dall'albero del codice, non a testo)

609 `<Tap>`; **80** in 55 file passano un'opacità propria (la prima
stima diceva 81). Limite: uno `style` ricevuto da fuori (`ActivityGear`,
`SessionOfDay`, `YogaPractice`) non è seguito fino a chi lo passa.

**Casi in cui l'opacità si vede senza che il bottone sia spento: nessuno.**
In tutti gli 80 la condizione che attenua implica `disabled`. Da guardare
comunque nelle foto:
- `game/PrizesPage.tsx`: i premi non ancora presi (0.85) sono righe da
  leggere, non bottoni;
- `imports/HealthWorkoutList.tsx`: gli allenamenti senza percorso (0.5) hanno
  dentro la frase che dice perché;
- `groupRuns/DayCalendar.tsx`: le frecce dei mesi fuori limite (0) ora
  spariscono, come voleva il codice;
- i casi «occupato» (`busy`, `waiting`, `loadingMore`, `opening`…): il
  bottone si attenua per il tempo dell'attesa.

| File (`apps/mobile/src/`) | Riga · opacità · quando si attenua |
|---|---|
| `explore/AskForRoute.tsx` | 97 · 0.4 · `!ready` |
| `feed/PostSettings.tsx` | 150 · 0.4 · `!changed` |
| `feed/StyleProductSheet.tsx` | 86 · 0.6 · `busy` |
| `game/ChallengeView.tsx` | 205 · 0.4 · `busy`<br>220 · 0.4 · `busy` |
| `game/ChallengesTab.tsx` | 353 · 0.4 · `creating \|\| name.trim() === ""`<br>391 · 0.4 · `joining \|\| code.trim() === ""` |
| `game/NewChallenge.tsx` | 284 · 0.4 · `!canStart` |
| `game/PrizesPage.tsx` | 258 · 0.85 · `!state.got` |
| `game/TeamView.tsx` | 274 · 0.4 · `busy`<br>296 · 0.4 · `busy` |
| `groupRuns/DayCalendar.tsx` | 51 · 0 · `!hasBefore`<br>67 · 0 · `!hasAfter` |
| `groupRuns/GroupRunForm.tsx` | 552 · 0.5 · `!ready` |
| `groupShapes/GroupShapeForm.tsx` | 220 · 0.5 · `!ready`<br>269 · 0.5 · `value <= min`<br>280 · 0.5 · `value >= max` |
| `groups/GroupForm.tsx` | 347 · 0.5 · `off`<br>395 · 0.5 · `off`<br>434 · 0.5 · `!ready` |
| `groups/GroupMenu.tsx` | 132 · 0.5 · `disabled` |
| `groups/GroupPage.tsx` | 757 · 0.5 · `disabled` |
| `groups/GroupSubPage.tsx` | 155 · 0.5 · `disabled` |
| `imports/AddPastActivity.tsx` | 260 · 0.6 · `reading`<br>282 · 0.6 · `reading`<br>296 · 0.6 · `reading` |
| `imports/HealthWorkoutList.tsx` | 122 · 0.5 · `!routed` |
| `liveShare/LiveShareButton.tsx` | 343 · 0.5 · `starting`<br>356 · 0.5 · `starting`<br>366 · 0.5 · `starting` |
| `liveShare/PlanLiveSheet.tsx` | 192 · 0.5 · `!ready` |
| `mapdraw/HistorySheet.tsx` | 67 · 0.4 · `!enabled` |
| `nutrition/AddFoodSheet.tsx` | 325 · 0.4 · `made === null` |
| `nutrition/BarcodeStep.tsx` | 254 · 0.4 · `!ready` |
| `nutrition/DiaryView.tsx` | 252 · 0.4 · `last` |
| `nutrition/EnergyEditForm.tsx` | 82 · 0.4 · `kcal === null` |
| `nutrition/MeasurementsForm.tsx` | 142 · 0.4 · `!ready`<br>196 · 0.4 · `cm === null` |
| `nutrition/NutritionWelcome.tsx` | 180 · 0.4 · `purpose === null` |
| `nutrition/OwnBalance.tsx` | 136 · 0.4 · `current` |
| `nutrition/OwnFoodForm.tsx` | 107 · 0.4 · `!ready` |
| `nutrition/QuickAddForm.tsx` | 153 · 0.4 · `made === null` |
| `nutrition/ShoppingSheet.tsx` | 145 · 0.4 · `text === null` |
| `nutrition/TargetSheet.tsx` | 179 · 0.4 · `!canSave` |
| `nutrition/WaterCard.tsx` | 104 · 0.4 · `none` |
| `nutrition/WaterSheet.tsx` | 117 · 0.4 · `!ready` |
| `nutrition/WeighInCard.tsx` | 132 · 0.4 · `kg === null` |
| `nutrition/WeightGoalSheet.tsx` | 150 · 0.4 · `!goalOk`<br>212 · 0.4 · `!stepOk` |
| `nutrition/WeightPage.tsx` | 412 · 0.4 · `kg === null` |
| `nutrition/photo/FoodPhotoResult.tsx` | 311 · 0.4 · `made === null`<br>473 · 0.4 · `portions === null` |
| `nutrition/photo/FoodPhotoStep.tsx` | 194 · 0.4 · `busy`<br>205 · 0.4 · `busy` |
| `nutrition/userRecipes/IngredientsStep.tsx` | 173 · 0.4 · `line === null` |
| `nutrition/userRecipes/PhotosStep.tsx` | 129 · 0.4 · `picking` |
| `profile/ProfileGallery.tsx` | 220 · 0.6 · `loadingMore`<br>277 · 0.6 · `opening` |
| `profile/SettingsPage.tsx` | 260 · 0.6 · `deleting` |
| `share/MyImageChoices.tsx` | 66 · 0.5 · `busy` |
| `social/BlockedPeople.tsx` | 199 · 0.6 · `waiting`<br>213 · 0.6 · `loadingMore` |
| `social/DrawingsGrid.tsx` | 295 · 0.6 · `opening` |
| `social/FollowButton.tsx` | 113 · 0.6 · `busy` |
| `social/FollowLists.tsx` | 503 · 0.6 · `loadingMore`<br>538 · 0.6 · `disabled` |
| `social/SuperLikeSheet.tsx` | 166 · 0.4 · `!canSend` |
| `social/outfit/OutfitTagSheet.tsx` | 141 · 0.6 · `busy` |
| `stretch/CategoryPage.tsx` | 64 · 0.4 · `!option.offered` |
| `stretch/RoutineEditor.tsx` | 183 · 0.4 · `index === 0`<br>193 · 0.4 · `index === items.length - 1`<br>216 · 0.4 · `room <= 0`<br>245 · 0.4 · `items.length === 0`<br>303 · 0.4 · `room <= 0` |
| `stretch/RoutineVideoButton.tsx` | 89 · 0.7 · `busy` |
| `watch/SendCourseSheet.tsx` | 142 · 0.5 · `disabled` |
| `yoga/classes/ClassForm.tsx` | 317 · 0.6 · `!ready` |
| `yoga/classes/ClassPage.tsx` | 229 · 0.6 · `busy`<br>250 · 0.6 · `busy`<br>371 · 0.6 · `busy` |

### Doppie attenuazioni

Figli di un `Tap` con un'opacità loro, cercati in tutti i 609:
- **da togliere, si sommerebbero** (`Tap` e figlio attenuati insieme):
  `GroupForm.tsx` (sport, «Who can join», «Create»/«Save»), `GroupPage.tsx`,
  `GroupSubPage.tsx`, `GroupRunForm.tsx` («Publish»);
- **restano, il `Tap` non è attenuato** e si attenua solo la parola o il
  segno: `nutrition/CookSteps`, `RecipeIngredient` (2), `RecipeSheet`,
  `WeekStrip`, `userRecipes/RecipeWizard`, `userRecipes/UserRecipeSheet`,
  `water/WaterTodayEditor`, `route/SurprisePill`, `mapdraw/HistorySheet`.

### Commenti diventati falsi (fuori dalla lista, da pulire a parte)

Dicono che `Tap` copre l'opacità del bottone; non è più vero. L'aspetto non
cambia, perché lì si attenua ancora solo la parola o il segno. Righe di main
2b73f96a, sotto `apps/mobile/src/`:
- `nutrition/CookSteps.tsx:82`
- `nutrition/RecipeIngredient.tsx:182`
- `nutrition/RecipeSheet.tsx:425`
- `nutrition/userRecipes/RecipeWizard.tsx:357`
- `nutrition/userRecipes/UserRecipeSheet.tsx:535`
- `route/SurprisePill.tsx:63`
- `water/WaterTodayEditor.tsx:197`

Un ottavo, `ui/PillButton.tsx:142`, dà lo stesso motivo per la cornice che
attenua la pillola: la cornice serve ancora, il motivo è cambiato. Quelli di
`GroupForm.tsx` e `GroupRunForm.tsx` li toglie questo task.

## Contrasto dei bottoni spenti (calcolato, testo sul suo fondo)

| | scuro | medio scuro | medio chiaro | chiaro |
|---|---|---|---|---|
| palestra e Nutrition, 0.4 | 3.2 | 2.8 | 2.3 | 2.5 |
| bottone giallo, 0.4 | 2.9 | 3.3 | 2.5 | 2.3 |
| gruppi, 0.5 | 4.3 | 3.5 | 3.0 | 3.3 |
| gruppi, bottone pieno, 0.5 | 4.9 | 4.4 | 3.4 | 3.7 |
| Salute, riga senza percorso: titolo, 0.5 | 4.8 | 4.1 | 3.2 | 3.5 |
| Salute, riga senza percorso: dettaglio, 0.5 | 2.5 | 3.0 | 2.1 | 2.2 |
| premi non presi, testo grigio, 0.85 | 5.2 | 5.5 | 4.3 | 4.5 |

Le WCAG escludono i controlli spenti dalla soglia. Il più debole è il
dettaglio della riga di Salute, che spiega perché la riga è spenta: si decide
con le foto. Se l'utente vuole alzarlo, `imports/HealthWorkoutList.tsx` è
approvato (Coordinatore, 2026-12-23), ma quel file è nella bozza #2341
(TASK-621 B) e TASK-672 lavora sulla stessa lista: prima ci si accorda con loro.

## Prove

- `Tap.test.tsx`, `TapStill.test.tsx`: a riposo senza opacità, oggetto, foglio
  registrato, array, array annidato, valore animato, zero; spento e riacceso
  sullo stesso controllo; premuto e lasciato; «Riduci movimento»; il valore
  animato passa davvero al driver nativo. Con il `Tap` di prima 12 falliscono.
- Al simulatore: foto prima/dopo; un bottone che si spegne **subito dopo** la
  sua pressione (le frecce di `RoutineEditor` e `DayCalendar`), perché lì il
  nodo nativo cambia mentre la molla torna e jest non può vederlo.
- `DayCalendar`, frecce a opacità 0: sono `disabled`, quindi già oggi non
  rispondono al tocco. Se VoiceOver oggi le legga si guarda al simulatore; se
  le legge, si correggono in questa PR (Coordinatore, 2026-12-23).

## Criteri di accettazione

- [x] `Tap` tiene l'opacità del chiamante, a riposo e premuto
- [x] Prove deterministiche verdi in locale
- [x] Niente doppie attenuazioni (`GroupRunForm.tsx` sistemato dopo #2420)
- [x] Pressione nativa e frecce provate al simulatore
- [x] Foto prima/dopo approvate dall'utente
- [x] CI verde

## Esito al simulatore (2026-12-23, iPhone 17, Expo Go)

- Un bottone che si spegne col suo stesso tocco resta attenuato e si riaccende
  pieno; la «›» di `DayCalendar` sparisce all'ultimo mese e la «‹» torna.
- Un'opacità animata continua a muoversi dopo la pressione, senza errori.
- La freccia nascosta di `DayCalendar` non era nell'albero di accessibilità
  neanche prima: niente da correggere per VoiceOver.
- «Riduci movimento» provato solo in jest.
- Censimento rifatto su main 9f4ab8a3: due `Tap` attenuati in più
  (`air/LogbookBeforeSheet`, `imports/AddPastActivity`), entrambi solo da
  spenti; nessuna doppia attenuazione nuova.
- Foto in `out/TASK-675/foto/` del checkout principale.

## La riga di Salute senza percorso (scelta dell'utente, 2026-12-23)

Alla domanda «tengo leggibile la frase che spiega perché è spenta?» l'utente
ha risposto **«Sì, leggibile»**. In `imports/HealthWorkoutList.tsx` si attenuano
il titolo e i dati dell'allenamento, non la frase «No route in Apple Health».
La riga resta `disabled` e VoiceOver ne legge ancora tutte le parole. Fatta in
#2482 (ramo `fix/TASK-675-health-row-reason`, solo quel file e la sua prova), su
indicazione del Coordinatore, perché la bozza #2341 (TASK-621 B) non entra prima
dell'OTA 49: chi la riprende unisce main e tiene questa scelta.

## Prova sul telefono (2026-12-25)

L'utente ha risposto «provate tutto top procedi» a un elenco di prove in cui i
bottoni spenti con la riga di Salute erano una voce. È un sì all'insieme, non
voce per voce, dato nella chat della sessione Pompo e riferito a questa.

## Resta

- Niente che blocchi. La foto di controllo della riga di Salute (#2482) non è
  stata fatta: al suo posto vale la prova sul telefono.
- I sette commenti falsi su `Tap` e quello di `PillButton.tsx`: pulizia
  senza effetto visibile, quando un task tocca quei file.
