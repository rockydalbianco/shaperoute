# TASK-540 — Coerenza dell'interfaccia (gruppo G della scansione del 2026-12-03)

**Stato**: Done · 2026-12-05 · tutte le parti in `main` (A, S, B1–B5, C, D,
E1–E4); restano l'OTA e le prove sul telefono (O21 con la Dynamic Island)
**Fase**: 5 · **Filone**: piccola corsia, «con TASK-523»
**Branch**: parte 0 `docs/TASK-540-part-0` (senza PR, la raccoglie fork 3);
poi una PR per parte
**ADR**: nessuna per ora (si appoggia ad ADR-0417 e ADR-0293); se serve, il
numero lo dà il Coordinatore (prossima libera ADR-0436)
**Dipende da**: TASK-523 (restyle, ADR-0417: il kit di `apps/mobile/src/ui/`,
`font.title`, `SectionHeader`), TASK-339 (gli stili del testo, ADR-0293),
TASK-510 (le icone a linea)
**Si incrocia con**: TASK-523 C2 (#1916, Impostazioni), TASK-549 E
(`skimode/`, `ski/`, i18n), TASK-489 e TASK-511 (pagine della palestra),
TASK-535 (stretching e palestra, gruppo B), TASK-541 (accessibilità),
TASK-543 (gruppi lato server)

## Obiettivo

Dalla scansione del 2026-12-03 (`out/prova-app-2026-12-03/PROPOSTE.md`,
sezioni E e U): O21, O22, O23, O26, U7, U11. L'app torna indietro, chiude,
titola e nomina i gruppi in un modo solo, con i pezzi del kit di TASK-523.
Solo app (OTA), salvo l'icona del gruppo per sport (vedi «Fuori»).

## Controllo contro TASK-523 (2026-12-04, su `main` 37dab73c)

| Punto | Stato in `main` | Esito |
|---|---|---|
| O21 stretching sotto la barra di stato | `CategoryPage.tsx:322` e `ExercisePage.tsx:233` hanno ancora `paddingTop: space.xxl * 1.5` fisso | **resta** |
| O22 tre modi di tornare indietro | nessun `BackButton`/`CloseButton`; «‹» in 13 file, «✕» in 20, la parola «Back» visibile in `GearPage` e altri; ❚❚/▶ come testo in `stretch/ExercisePage.tsx:161` | **resta** (scelta di stile) |
| O23 titoli in quattro misure | `font.title` (30, regolare) c'è già; `gym/` ha ancora 28, 26, 24, 22 a mano (`GymPlanWizard`, `GymPlans`, `SportsDoor`, `TargetSteps`, `RunnerStep`, `RunDayEditor`, `GymIntroSheet`); `air/` ha 25 `fontSize` numerici | **resta**, solo l'adozione |
| O26 piccole incoerenze | tutte ancora lì (dettaglio sotto) | **resta**, tranne l'icona del gruppo |
| U7 intestazioni di sezione | `SectionHeader` esiste (523 A2): il `SectionLabel` proposto è un doppione. Le Impostazioni (ACCOUNT azzurro / SPORT grigio) le chiude 523 C2 #1916 | **tolti**: il componente nuovo e le Impostazioni. **Resta**: stretching e palestra, l'icona del cibo nel selettore, l'aereo di carta senza cerchio |
| U11 piccole cose | tutte ancora lì | **resta** |

Le pagine sopra un'altra del restyle (giorno sci, stazione) hanno «‹ Back»:
sono in `skimode/` e `ski/`, occupati da 549 E il 2026-12-04; si
allineano alla scelta di O22 quando si liberano.

## Quello che resta, punto per punto

- **O21** — `stretch/CategoryPage.tsx`, `stretch/ExercisePage.tsx`: la
  safe area (`useSafeAreaInsets`, come `MorningStretchSetting.tsx`) al
  posto dei 48 punti fissi. Da guardare su un telefono vero con Dynamic
  Island prima di chiudere (sul 17e del simulatore non si vede).
- **O22** — `ui/BackButton.tsx` e `ui/CloseButton.tsx` da 44 punti con
  icone a linea nuove (indietro, chiudi; play e pausa per lo stretching),
  etichetta VoiceOver `t("Back")` / `t("Close")` (testi già presenti);
  adozione file per file, a gruppi, saltando i file occupati.
- **O23** — `font.title` per i titoli di pagina in `gym/` e `stretch/`;
  un test che vieta nuovi `fontSize: <numero>` fuori da `theme/` (i file
  di oggi elencati e destinati a scendere, come per i colori).
- **O26** — tastiera che segue il tono (35 `keyboardAppearance="dark"` in
  30 file); una forma oltre al colore nelle colonne della settimana del
  Diario (`nutrition/WeekStrip.tsx`); segnaposto dell'attrezzatura per
  tipo (`gear/GearEditor.tsx:411,420`); plurali dello stretching
  (`stretch/StretchWeek.tsx`, «0 séances»); la sessione di stretching che
  scorre col testo grande (`StretchScreen.tsx`); le caselle delle emoji del
  poster visibili sul pannello (`share/editor/EmojiPanel.tsx`).
- **U7** — `SectionHeader` per le intestazioni di gruppo dello stretching
  e della palestra; un'icona a linea per «Alimentazione» nel selettore
  degli sport; il pulsante dei messaggi cerchiato come gli altri
  nell'intestazione della modalità Palestra.
- **U11** — una sola attribuzione della mappa durante il calcolo del
  disegno; «85%» delle varianti A/B/C che dice cos'è; un segno di spunta
  nella scelta «Perché sei qui?» dell'Alimentazione.

## Fuori

- **Icona del gruppo per sport** (O26, `GroupChat.tsx:569,587`,
  `GroupChatRow.tsx`): oggi l'app passa `sports: []` perché la chat non
  riceve gli sport del gruppo (`api/group_chat.py` non li manda). Fork 3
  (2026-12-04): TASK-543 è chiusa, il campo lo aggiunge questo task in una
  PR server a parte (parte S, sotto). Non è più «fuori».
- Le pagine della palestra che hanno un task proprio: `GymEnd.tsx`,
  `GymEndSleep` (489), la seduta dal vivo e la fine (`GymWorkoutHost`,
  `GymLive*`, 511). Gli altri file di `gym/` fork 3 li confronta con
  511 e 535 prima del via.

## Scelte dell'utente (parte 0)

Una per volta, ognuna con la proposta (2026-12-04).

1. **O22 — tornare indietro e chiudere** (scelta di stile). Proposta: «‹»
   a linea senza parola per le pagine che si aprono sopra un'altra, «✕»
   tonda per i fogli che salgono dal basso; tutti da 44 punti; ❚❚/▶
   diventano icone. → **«Sì, la proposta»**
2. **O23 — titoli**. Proposta: `font.title` per ogni titolo di pagina
   (anche palestra e stretching), `font.heading` solo sopra una foto o un
   riquadro; il test che blocca i nuovi `fontSize` numerici. → **«Sì, la proposta»**
3. **U7 — nomi dei gruppi**. Proposta: `SectionHeader` (maiuscolo, il
   grigio quieto o il colore della sezione) anche in stretching e palestra.
   → **«Sì, la proposta»**
4. **O26 — settimana del Diario**. Proposta: i colori restano (scelta
   dell'utente); la colonna di quello che si è mangiato piena, quella
   consumata a righe/vuota col bordo, più una legenda di due parole sotto.
   → **«Sì, la proposta»**
5. **U11 — «85%» delle varianti**. Proposta: «Somiglianza 85%» (testo
   nuovo nelle 5 lingue). → **«Sì, la proposta»**

Le altre correzioni (O21, la tastiera, i plurali, lo scorrere, le emoji,
l'attribuzione, la spunta, i segnaposto) non sono scelte: seguono le regole
già scritte (safe area, tono, accessibilità non solo col colore).

## Parti e lista dei file (da approvare da fork 3)

`m/` = `apps/mobile/src/`. Ogni file si porta dietro il suo test accanto
(`*.test.tsx`), quando c'è. Controllato il 2026-12-04 su `main` 37dab73c:
nessuna PR aperta (#1798, #1913, #1916, #1919, #1920) tocca questi file.
Da fork 3 (2026-12-04): fuori `gym/GymEnd.tsx`, `GymEndSleep` (489) e la
seduta dal vivo e la fine (`GymWorkoutHost`, `GymLive*`, 511); nessuno di
questi è nella lista.

- **A — kit e O21** (prima di tutte, le altre la usano)
  - nuovi: `m/ui/BackButton.tsx`, `m/ui/CloseButton.tsx` e i loro test;
    `apps/mobile/assets/ui/icons/{chevron-left,play,pause}{,@2x,@3x}.png`
    (Lucide, come le altre; `x.png` c'è già)
  - `m/stretch/CategoryPage.tsx`, `m/stretch/ExercisePage.tsx` (safe area,
    ✕ e ❚❚/▶ coi pezzi nuovi)
- **B — O22, adozione** (tre PR piccole). Un «‹» che non è «indietro»
  (mese prima/dopo, giorno prima) resta com'è.
  - **B1**, la parola «Back» visibile: `m/gear/GearPage.tsx`,
    `m/gym/ExercisePicker.tsx`, `m/nutrition/AddFoodSheet.tsx`,
    `m/nutrition/photo/FoodPhotoResult.tsx`, `m/settings/BodyPage.tsx`,
    `m/settings/HeartZonesPage.tsx`, `m/stretch/MorningStretchSetting.tsx`
  - **B2**, il glifo «‹»: `m/air/FlightEditor.tsx`, `m/coach/CoachPage.tsx`,
    `m/feed/AddToFeed.tsx`, `m/feed/PastActivityPost.tsx`,
    `m/feed/PhotoPostPage.tsx`, `m/feed/PostPage.tsx`,
    `m/feed/SleepPostDetailPage.tsx`, `m/gym/ExerciseGuide.tsx`,
    `m/gym/ExerciseHistoryPage.tsx`, `m/gym/GymByHand.tsx`,
    `m/gym/GymCalendar.tsx`, `m/gym/GymPlanWizard.tsx`, `m/gym/GymPlans.tsx`,
    `m/gym/Leaderboard.tsx`, `m/gym/PlanTable.tsx`,
    `m/nutrition/DiaryView.tsx`, `m/nutrition/OwnBalance.tsx`,
    `m/nutrition/WeightPage.tsx`, `m/share/ScenesRows.tsx`,
    `m/trainingmode/TrainingCoachRow.tsx`,
    `m/trainingmode/TrainingWorkoutsPage.tsx`
  - **B3**, la «✕» dei fogli: `m/engine/OfflineMapsSetting.tsx`,
    `m/feed/PlanPostDetail.tsx`, `m/nutrition/CookSteps.tsx`,
    `m/nutrition/HowWeCalculate.tsx`, `m/nutrition/NutritionWindow.tsx`,
    `m/nutrition/RecipeSheet.tsx`, `m/nutrition/photo/MealPhoto.tsx`,
    `m/search/SearchScreen.tsx`, `m/settings/SportMenu.tsx`,
    `m/social/DrawingComments.tsx`, `m/takeoffs/TakeoffSheet.tsx`,
    `m/takeoffs/TakeoffsMap.tsx`, `m/yoga/PracticePage.tsx` (se 531 l'ha
    lasciato), più la ✕ dei file già in B1/B2
  - **dopo 549 E**: `m/ski/ResortPage.tsx`, `m/skimode/SkiDayPage.tsx`,
    `m/skimode/SkiDaysMonth.tsx`, `m/skimode/SkiMessages.tsx`
- **C — O23, titoli**
  - `m/gym/GymIntroSheet.tsx`, `m/gym/GymPlanWizard.tsx`,
    `m/gym/GymPlans.tsx`, `m/gym/RunDayEditor.tsx`, `m/gym/RunnerStep.tsx`,
    `m/gym/SportsDoor.tsx`, `m/gym/TargetSteps.tsx`,
    `m/gym/GymCalendar.tsx`, `m/gym/Leaderboard.tsx`,
    `m/stretch/CategoryPage.tsx`, `m/stretch/ExercisePage.tsx`,
    `m/stretch/MorningStretchSetting.tsx`, `m/stretch/RoutineChooser.tsx`,
    `m/stretch/StretchScreen.tsx`, `m/trainingmode/WeekBodyCard.tsx`
  - nuovo: `m/theme/noHandFontSize.test.ts` (vieta `fontSize: <numero>`
    fuori da `theme/`; i file di oggi, `air/` compreso, in una lista che
    può solo scendere)
- **D — U7, nomi dei gruppi**
  - `m/stretch/StretchWeek.tsx`, `m/stretch/TodayCard.tsx`,
    `m/stretch/CategoryPage.tsx`, `m/stretch/ExercisePage.tsx`,
    `m/stretch/RoutineChooser.tsx`, `m/stretch/StretchScreen.tsx`,
    `m/trainingmode/WeekBodyCard.tsx`,
    `m/trainingmode/TrainingWorkoutsPage.tsx`, e le etichette di gruppo
    nei sette file di `gym/` della parte C
  - l'icona del cibo nel selettore: `m/nutrition/NutritionTile.tsx`, nuovo
    `apps/mobile/assets/ui/icons/utensils{,@2x,@3x}.png`
  - **dopo 549 E**: l'aereo di carta senza cerchio,
    `m/skimode/MessagesButton.tsx`
- **E — O26 e U11** (i testi nuovi quando 549 E libera gli i18n, col sì
  dell'utente nelle 5 lingue)
  - **E1**: `m/nutrition/WeekStrip.tsx` (forma + legenda),
    `m/gear/GearEditor.tsx` (segnaposto per tipo), `m/stretch/StretchWeek.tsx`
    (plurali), `m/stretch/StretchScreen.tsx` (scorre col testo grande),
    `m/share/editor/EmojiPanel.tsx`, `m/route/choices.ts` e
    `m/route/RouteTiles.tsx` («Somiglianza 85%»),
    `m/nutrition/NutritionWelcome.tsx` (la spunta), la doppia attribuzione
    (`m/map/mapPage.ts` o `m/route/RoutePanel.tsx`, da confermare con una
    foto), `m/i18n/{en,it,fr,de,es}.ts`
  - **E2**, la tastiera che segue il tono: nuovo `m/theme/keyboardTone.ts`
    e i 30 file con `keyboardAppearance="dark"`: `explore/AskForRoute`,
    `explore/ExploreTools`, `game/ChallengesTab`, `gear/GearEditor`,
    `nutrition/{AddFoodSheet,BarcodeStep,EnergyEditForm,NutritionWelcome,OwnFoodForm,RecipeIngredient,TargetSheet,WeighInCard,WeightGoalSheet,WeightPage}`,
    `nutrition/photo/FoodPhotoResult`, `paddle/PaddleExplore`,
    `places/PlaceSearch`, `profile/EditProfile`,
    `route/{DistanceDial,DistanceStepper,OtherShapeField,RoutePanel}`,
    `screens/SignInScreen`,
    `settings/{BodyPage,ContactField,FeedbackSetting,HeartZonesPage}`,
    `social/{DrawingComments,PeopleSearch,SuperLikeSheet}`
  - **E3**, l'icona del gruppo per sport (app): `m/groups/GroupChat.tsx`,
    `m/groups/GroupChatRow.tsx`, il tipo della chat se sta in un file a
    parte; senza il campo resta l'icona di oggi
- **S — server, l'icona del gruppo** (PR separata, prima di E3; passo sul
  server chiesto da fork 3 all'utente): `services/api/shaperoute_api/group_chat.py`
  (un campo `sports` in più, preso dai dati che ci sono già; nessuna
  migration, nessun contratto cambiato),
  `services/api/tests/test_group_chat.py`; `shared-types` solo se serve.
  `gh pr list --search group_chat` (2026-12-04): nessuna PR aperta.

Ordine proposto: A → S → B1 → B2 → B3 → C → D → E1 → E2 → E3.
Nessun codice prima che fork 3 approvi la lista dei file.

## Stato

- 2026-12-04 — parte 0 aperta: doppioni con TASK-523 tolti (il
  `SectionLabel` nuovo, le Impostazioni di U7); scelte 1–5 da fare
  all'utente una per volta.
- 2026-12-04 — l'utente ha scelto la proposta in tutte e cinque le scelte
  (‹ per le pagine e ✕ per i fogli; `font.title` ovunque col test;
  `SectionHeader` in stretching e palestra; forma + legenda nel Diario;
  «Somiglianza 85%»). Prossimo passo: la lista dei file a fork 3, con le
  sue risposte sull'icona del gruppo (server) e sui file di `gym/`.
- 2026-12-04 — fork 3: icona del gruppo = parte server qui (S); `gym/`
  libero salvo 489 e 511. Lista dei file scritta sopra e mandata a fork 3:
  si aspetta il suo via.
- 2026-12-04 — via di fork 3 su A e S. **A** = #1921 (`BackButton`,
  `CloseButton`, icone chevron-left/play/pause, stretching sotto la barra
  di stato con `StretchModal` + `SafeTop`; il mock della safe area anche in
  `StretchHome*.test.tsx` e `CategoryPageVideo.test.tsx`, nuovo
  `StretchPageInset.test.tsx`). **S** = #1923 (`sports` nel gruppo della
  chat; dopo il merge un passo sul server, lo chiede fork 3). B1/B3 dopo
  #1916: ricontrollare `BodyPage`, `HeartZonesPage`, `SportMenu`;
  `yoga/PracticePage` lo conferma fork 3 a B2.
- 2026-12-04 — fork 3: `gym/GymPlans.tsx` e
  `trainingmode/TrainingWorkoutsPage.tsx` sono ora di TASK-542
  (local_510c4a38). Sono nelle liste di B2, B3, C e D: prima di quelle
  parti unire `main`, ricontrollare con `gh pr list` e mandare a fork 3 la
  lista aggiornata.
- 2026-12-04 — fork 3: `ski/`, `skimode/` (e `social/drawingsDoor.ts`)
  passano a TASK-549 F (F1 → F2 → F3): i file di `ski/` e `skimode/` di
  B2, B3 e D (`skimode/MessagesButton.tsx`) solo dopo che F3 è in `main`.
- 2026-12-04 — A (#1921) e S (#1923) in `main`; S aspetta il passo sul
  server (fork 3). **B1+B3** = #1932: `BackButton` su Gear, Body, Heart
  zones, Morning stretch; `CloseButton` su 11 fogli e sul wizard dei piani
  (✕ poi ‹); `yoga/PracticePage.tsx` anche con `StretchModal` + `SafeTop`
  (O21). Lasciati apposta: la ✕ che toglie (mappe offline), che pulisce
  (filtro di ricerca), che annulla (risposta nei commenti), e i «Back» in
  fondo ai moduli (`ExercisePicker`, `AddFoodSheet`, `FoodPhotoResult`).
  Prossime: B2 (il glifo «‹»), poi C e D, ognuna con la sua lista a fork 3
  dopo aver unito `main`.
- 2026-12-04 — pronte in locale, impilate sopra #1932, una PR per parte
  dopo il merge della precedente:
  - **B2** (`feat/TASK-540-b2-back-glyph`, 9c455aee): `BackButton` al
    posto del «‹» in 9 pagine (coach, post, foto, sonno, Aggiungi al Feed,
    guida e storico esercizi, tabella del piano, peso); tolte da
    `ui/ChipGlass.test.tsx` le due pagine senza più chip (OK di fork 3).
  - **C** (`feat/TASK-540-c-titles`, 0c88337b): `font.title` per i titoli
    di 6 pagine di palestra e stretching; nuovo
    `theme/noHandFontSize.test.ts`: nessuna misura del testo nuova scritta
    a mano, l'elenco di quelle rimaste (volo, numeri della palestra) può
    solo scendere.
  - **D** (`feat/TASK-540-d-section-headers`, 86dc60c2): `SectionHeader`
    per i nomi dei gruppi in stretching, palestra e «Questa settimana»
    della modalità allenamento; l'icona a linea «utensils» al posto di 🥗
    nella casella dell'Alimentazione. Lasciati: i contatori («2 di 6»,
    «Passo n di m»), i titoli di famiglia di `SportMenu`. Lista e test
    inviati a fork 3.
  - Poi: B4 (frecce «←», lista a fork 3 dopo D), E1–E3.
- 2026-12-04 — in `main`: B2 #1934, C #1935, D #1938. **B4** = #1941
  (90ee66bf): `BackButton` al posto della «←» di 18 pagine (lista
  approvata file per file da fork 3), `CanvasTop` sopra la mappa con
  `RoundIconButton`. Tolti: `screens/MapScreen` (è di 536 A → **B5**,
  piccola, dopo 536 A, su avviso del coordinatore) e «← Map» di
  `air/FlightScreen` (aspetto proprio di TASK-479).
  Restano: E1 (testi nuovi: sì dell'utente in 5 lingue, i18n liberi da
  549), E2 (tastiera col tono, 30 file + `theme/keyboardTone.ts`) ed E3
  (icona del gruppo per sport, dopo #1941) con le liste inviate a fork 4
  per il via; B5; la prova di O21 su un telefono con Dynamic Island.
- 2026-12-04 — E2 = #1945 (8e44776f), E3 = #1951 (c25d94a3), B4 #1941 in
  `main`. **Testi di E1 approvati dall'utente** (2026-12-04, «Sì, così»):
  - «Similarity {percent}%»: it «Somiglianza {percent}%», fr «Similarité
    {percent}%», de «Ähnlichkeit {percent}%», es «Similitud {percent}%»;
  - «{count} session · {minutes} min» (la forma `one` di `tPlural`, il
    francese la usa anche per 0): it «{count} sessione · {minutes} min»,
    fr «{count} séance · {minutes} min», de «{count} Einheit · {minutes}
    Min.», es «{count} sesión · {minutes} min».
  Le altre voci di E1 non hanno testi nuovi: la legenda della settimana del
  Diario usa «Eaten» e «Used (est.)» che ci sono già, i segnaposto
  dell'attrezzatura sono nomi di marca. E1 aspetta il turno sugli i18n da
  fork 4 (dopo 549 F3/G); la doppia attribuzione va confermata con una foto
  dal simulatore (turno da chiedere).
- 2026-12-04 — fork 4: lista di E1 approvata. Si parte da `main` dopo il
  merge di #1945 (GearEditor, NutritionWelcome), col turno sugli i18n
  quando entrano #1940 (549 F3) e #1942 (531 C2); StretchScreen è anche
  di 531 D, chi arriva secondo unisce `main`. La doppia attribuzione non si
  vede dal codice: con E1 un turno al simulatore per la foto, poi
  `map/mapPage.ts` o `route/RoutePanel.tsx` a fork 4.
- 2026-12-05 — **Chiuso.** In `main`: E2 #1945, E3 #1951, E1 #1965
  (c6645bb0; «Similarity {percent}%» nelle tessere, il plurale della
  settimana dello stretching, la legenda del Diario, i segnaposto
  dell'attrezzatura, la spunta di «Perché sei qui?», lo stretching che
  scorre, i bordi delle emoji), B5 #1968 (7bd11d68; la freccia tonda della
  mappa) ed E4 #1977 (6256d4f5). La doppia attribuzione si è trovata nel
  codice, senza foto: mentre «Disegna» calcola, `route/WhileRouting.tsx`
  metteva «Maps: …» sotto le schede del Feed, proprio sotto la barra della
  mappa grande che nomina gli stessi autori; la riga è tolta (in «Vicino a
  te» resta, lì sopra non c'è una mappa). Restano, dopo l'OTA: la prova di
  O21 su un telefono con Dynamic Island (stretching sotto la barra di
  stato), il colpo d'occhio sulle frecce «‹» e sulle ✕ tonde, la tastiera
  chiara nel tono chiaro.
