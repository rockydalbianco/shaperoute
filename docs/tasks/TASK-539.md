# TASK-539 — Testi, date e unità

**Stato**: Done (2026-12-05: B #1943, C1 #1970, A #2001 in `main`)
**Fase**: migliorie 2026-12-03, gruppo F · **Branch**: `docs/TASK-539-part-0`
(parte 0), poi `feat/TASK-539-a-texts`, `feat/TASK-539-b-app-locale`,
`feat/TASK-539-c-plan-units`

## Obiettivo

Con l'app in una lingua e in un'unità, ogni testo, data, numero e peso
della corsa, del volo, dei piani e delle uscite segue quella lingua e
quell'unità, e i tre testi italiani sbagliati sono corretti.

## Contesto da leggere

- `out/prova-app-2026-12-03/PROPOSTE.md`, voci O20, O24, U1, U2 (scansione
  del 2026-12-03 su `d5338f77`).
- ADR-0172 (testi in inglese dentro `t`, tabelle delle lingue), ADR-0149
  (le unità seguono «Settings» subito): `grep -n "ADR-0172\|ADR-0149"
  docs/DECISIONS.md`.

## Stato del codice (verificato su `origin/main` `e1745cfd`, 2026-12-04)

Le righe sono quelle di `e1745cfd`; la scansione ne citava alcune spostate.

### O20 — Testi non tradotti nella corsa e nel volo

- `apps/mobile/src/runTiles/RunTiles.tsx:429`: `{value.unit === "mi" ?
  t("miles") : "kilometres"}`: «kilometres» scritto a mano, in italiano si
  legge in inglese. **Confermato.** Il secondo punto della scansione
  (`RunDashboard.tsx:284`) non c'è più: lì oggi non resta nessun
  «kilometres».
- `apps/mobile/src/air/FlightMap.tsx:297`: il pulsante mostra «3D» quando la
  mappa è in 3D, e VoiceOver legge «2D» (cioè dove porta), senza `t`.
  **Confermato.** Il pulsante accanto (testa in su / nord in su) usa già
  `t("North up")` / `t("Heading up")`.
- `apps/mobile/src/air/FlightWidget.tsx:193-243`: il riquadro (nome, numero,
  unità, riga sotto) viene letto come tre o quattro pezzi staccati.
  **Confermato.**

**Correzione proposta**: `t("kilometres")` nelle quattro tabelle; etichetta
del pulsante che dice l'azione, tradotta; il riquadro come un solo elemento
accessibile (`accessible` con un'etichetta composta da nome, numero, unità e
riga sotto: nessun testo nuovo).

### O24 — Piani di allenamento sempre in kg e km

- `apps/mobile/src/gym/NextWorkout.tsx:65-70`: «4 × 10 · 65 kg» sempre.
- `apps/mobile/src/gym/GymPlanWizard.tsx:207-209` (`kgText`), `:277`,
  `:297` («+2,5 kg» sotto le settimane), `:1315` (lungo «N km»).
- `apps/mobile/src/gym/PlanTodayCard.tsx:35-48` (`«60 km»`, `kmText`).
- `apps/mobile/src/gym/TargetSteps.tsx:97-104` (`metresText`, i chip «10 km»).
- Invece l'allenamento in corso rispetta miglia e libbre
  (`WorkoutScreen.tsx:107` → `useUnits`; `setKinds.ts:262` lb con mi;
  `body/bodyUnits.ts` `weightIn`, `weightLabel`). **Confermato.**

**Correzione proposta**: conversione solo a schermo con gli helper che ci
sono già (`useUnits`, `weightLabel`/`weightIn`, `distanceLabel`/`inUnits`);
il contratto resta in kg e metri; la salita resta in metri come nella corsa
(`RunPanel.tsx`, «the metres climbed stay metres»).

### U1 — Date e ore nella lingua del telefono

- `toLocaleDateString(undefined, …)` / `toLocaleTimeString(undefined, …)`:
  `apps/mobile/src/groupRuns/GroupRunForm.tsx:346,351`,
  `apps/mobile/src/liveShare/PlanLiveSheet.tsx:108,113`. **Confermato** (le
  righe sono cambiate dalla scansione).
- Già corretti dopo la scansione: `SkiSeason.tsx:57` e `outingText.ts:17`
  non formano più date.
- **Stesso difetto sui numeri** (trovato ora, non nella scansione):
  `toLocaleString()` senza lingua scrive il separatore delle migliaia del
  telefono: `apps/mobile/src/sportmode/outingText.ts:17`,
  `apps/mobile/src/skimode/SkiDayRow.tsx:56`,
  `apps/mobile/src/skimode/SeasonMap.tsx:215`,
  `apps/mobile/src/skimode/SkiSeason.tsx:96,102`.
- L'helper giusto c'è: `appLanguage()` (`src/i18n/language.ts`), già usato
  da `groupRuns/GroupRunsRow.tsx:128` (`whenLabel`).

**Correzione proposta**: passare `appLanguage()` a ognuna di queste chiamate;
un test nuovo (`src/i18n/appLocaleOnly.test.ts`) che legge il codice
dell'app e vieta `toLocale…String(undefined` e `toLocale…String()` senza
lingua, come `tables.test.ts` fa per i testi.

### U2 — Tre testi italiani sbagliati o fuori posto

- `it.ts:2173` «Vedi i {count} esercizi» (→ «Vedi i 8 esercizi»), usato da
  `stretch/TodayCard.tsx:131`. **Confermato.** de/fr/es vanno bene
  («Die {count} Übungen ansehen», «Voir les {count} exercices», «Ver los
  {count} ejercicios»).
- `it.ts:3882` «Oggi l'energia a riposo è contata fino a adesso.»
  (`nutrition/DiaryView.tsx:250`, `EnergySheet.tsx:285`). **Confermato.**
  de/fr/es vanno bene.
- «Pick an exercise from the grid» (`gym/GymDrawGuide.tsx:51`,
  `GUIDE_STEPS[0]`) è giusto nella palestra, dove la griglia c'è, ma
  `trainingmode/TrainingWorkoutsPage.tsx:278` mostra gli stessi tre passi
  in «Allenamenti», dove la griglia non c'è: c'è «Trova un esercizio».
  **Confermato**, e vale per tutte e cinque le lingue.

**Correzione proposta**: due testi italiani cambiati; in «Allenamenti» un
primo passo suo (lista locale in `TrainingWorkoutsPage.tsx`, gli altri due
passi restano quelli di `GUIDE_STEPS`; `GymDrawGuide.tsx` non si tocca).

## Scelte di prodotto (parte 0)

Ognuna con una proposta pronta; le risposte dell'utente si scrivono qui.

- **S1 — Unità dei piani (O24).** Proposta: i piani seguono la stessa scelta
  km/mi di «Settings» che già guida l'allenamento: con le miglia, pesi in lb
  al decimo come nell'allenamento in corso (65 kg → «143,3 lb», +2,5 kg →
  «+5,5 lb»), distanze in mi (chip 10 km → «6,2 mi», 42,2 km → «26,2 mi»),
  salita sempre in metri. Il piano salvato resta in kg e metri.
  *Risposta (utente, 2026-12-04)*: sì, come proposto.
- **S2 — Lingua di date e numeri (U1).** Proposta: date, ore e numeri
  seguono la lingua scelta nell'app (`appLanguage()`), non quella del
  telefono, compresi i cinque numeri di sci e uscite; un test lo vieta per
  sempre. *Risposta (utente, 2026-12-04)*: sì, date e numeri.
- **S3 — Testi nuovi di O20** (cinque lingue). Proposta:

  | en (chiave) | it | de | fr | es |
  |---|---|---|---|---|
  | kilometres | chilometri | Kilometer | kilomètres | kilómetros |
  | Show the map in 2D | Mostra la mappa in 2D | Karte in 2D zeigen | Afficher la carte en 2D | Mostrar el mapa en 2D |
  | Show the map in 3D | Mostra la mappa in 3D | Karte in 3D zeigen | Afficher la carte en 3D | Mostrar el mapa en 3D |

  *Risposta (utente, 2026-12-04)*: sì, come proposto.
- **S4 — Testi di U2** (cinque lingue). Proposta:

  | en (chiave) | it | de | fr | es |
  |---|---|---|---|---|
  | See the {count} exercises *(invariato)* | **Vedi tutti gli esercizi ({count})** | invariato | invariato | invariato |
  | Today the energy at rest is counted up to now. *(invariato)* | **Oggi l'energia a riposo è contata finora.** | invariato | invariato | invariato |
  | **Find an exercise or start from a plan** *(nuovo, primo passo in «Allenamenti»)* | Trova un esercizio o parti da un piano | Finde eine Übung oder starte mit einem Plan | Trouve un exercice ou pars d'un plan | Busca un ejercicio o empieza con un plan |

  *Risposta (utente, 2026-12-04)*: sì, come proposto.
- **S5 — Perimetro di O24** (emerso scrivendo la C: i punti in kg/km sono
  molti più dei quattro file della scansione). Proposta: C1 converte solo i
  pesi e le distanze scritti come numeri; i testi con l'unità scritta dentro
  («+{kg} kg a week · the last one lighter», «+{kg} kg, the last week lighter
  to recover», «Write the kg at the first workout», «kg · touch a week to
  change it», «Draw draws the hike with its km ({km})…») diventano testi con
  `{weight}` / `{distance}`, identici in kg e km, e vanno con la A al turno
  i18n, mostrati all'utente nelle cinque lingue; i ritmi «/km» dei piani di
  corsa (ritmo sui 10 km, giorni di corsa, guida, pagina del corridore)
  restano in km e diventano un task a parte, perché serve un inserimento del
  ritmo in min/mi. *Risposta (utente, 2026-12-04)*: sì, come proposto.

## Cosa fare

Tre parti di codice, una PR ciascuna, dopo il via del Coordinatore sulla
lista dei file.

1. **A — Testi (O20 + U2)**: `t("kilometres")`; etichette del pulsante
   3D/2D; riquadro del volo come un elemento solo; i due testi italiani;
   primo passo di «Allenamenti». Tocca le tabelle delle lingue e due file di
   #1924 (TASK-542): parte dopo #1924, nell'ordine i18n del Coordinatore.
2. **B — Lingua dell'app per date e numeri (U1)**: `appLanguage()` nelle
   sette chiamate; test nuovo che vieta il locale del telefono. Nessuna
   tabella delle lingue: può partire prima di A.
3. **C1 — Unità nei piani (O24)**: conversione a schermo dei numeri (S5),
   con un helper nuovo `gym/planUnits.ts`. Nessuna tabella delle lingue (le
   unità «lb», «mi» sono simboli già scritti così nell'app).
4. **A** comprende anche i testi dei piani con l'unità dentro (S5).

## Criteri di accettazione

- [ ] Con l'app in italiano il riquadro grande della distanza dice
      «chilometri»; con le miglia «miglia».
- [ ] VoiceOver sul pulsante della mappa del volo dice «Mostra la mappa in
      2D» quando la mappa è in 3D, e viceversa; il riquadro del volo si legge
      in una volta sola.
- [ ] «Vedi tutti gli esercizi (8)», «contata finora»; in «Allenamenti» il
      primo passo non parla di griglia; in palestra sì.
- [ ] Con l'app in italiano e il telefono in inglese, una nuova uscita del
      gruppo mostra «ven 4 dic»; il test nuovo fallisce se torna un
      `toLocale…String(undefined` o senza lingua.
- [ ] Con le miglia, prossimo allenamento, settimane del piano, carta di oggi
      e chip dei traguardi sono in lb e mi; il piano salvato resta in kg e m.
- [ ] `tables.test.ts` verde (cinque lingue complete); test toccati e `tsc`
      verdi in locale, suite intera in CI.

## File toccati

**Parte 0** (questo branch): `docs/tasks/TASK-539.md` (nuovo).

**A — testi** (dopo #1924):
```
apps/mobile/src/runTiles/RunTiles.tsx
apps/mobile/src/runTiles/RunTiles.test.tsx
apps/mobile/src/air/FlightMap.tsx
apps/mobile/src/air/FlightMap.test.tsx
apps/mobile/src/air/FlightWidget.tsx            (anche in #1924)
apps/mobile/src/trainingmode/TrainingWorkoutsPage.tsx       (anche in #1924)
apps/mobile/src/trainingmode/TrainingWorkoutsPage.test.tsx  (anche in #1924)
apps/mobile/src/nutrition/DiaryView.test.tsx    (solo se controlla il testo italiano)
apps/mobile/src/i18n/it.ts
apps/mobile/src/i18n/de.ts
apps/mobile/src/i18n/fr.ts
apps/mobile/src/i18n/es.ts
apps/mobile/src/air/FlightWidgetLabel.test.tsx  (nuovo)
apps/mobile/src/gym/GymPlanWizard.tsx           (testi con «kg», S5)
apps/mobile/src/gym/PlanTable.tsx               (intestazione «kg», S5)
apps/mobile/src/gym/tableOfPlan.ts              (S5)
apps/mobile/src/gym/PlanTodayCard.tsx           (testo con «km», S5)
```

**B — lingua dell'app**:
```
apps/mobile/src/groupRuns/GroupRunForm.tsx
apps/mobile/src/groupRuns/GroupRunForm.test.tsx
apps/mobile/src/liveShare/PlanLiveSheet.tsx
apps/mobile/src/liveShare/PlanLiveSheet.test.tsx
apps/mobile/src/sportmode/outingText.ts
apps/mobile/src/skimode/SkiDayRow.tsx
apps/mobile/src/skimode/SeasonMap.tsx
apps/mobile/src/skimode/SkiSeason.tsx
apps/mobile/src/i18n/appLocaleOnly.test.ts      (nuovo)
```

**C1 — unità nei piani** (#1970, file effettivi):
```
apps/mobile/src/gym/planUnits.ts                (nuovo)
apps/mobile/src/gym/planUnits.test.tsx          (nuovo)
apps/mobile/src/gym/NextWorkout.tsx
apps/mobile/src/gym/GymPlanWizard.tsx
apps/mobile/src/gym/PlanTodayCard.tsx
apps/mobile/src/gym/TargetSteps.tsx
apps/mobile/src/gym/outingDay.ts                (fuori dalla lista del 12-03)
apps/mobile/src/feed/PlanPostTile.tsx           (fuori dalla lista del 12-03)
```

## Fuori scope

- Le altre voci della scansione (O21–O23, O25: TASK-540 e TASK-541).
- Ritradurre altri testi delle quattro tabelle oltre ai punti qui sopra.
- Salita in piedi con le miglia: la regola dell'app è «la salita resta in
  metri»; cambiarla è una scelta a parte.
- Piani salvati in libbre o miglia: il contratto resta in kg e metri.
- Ritmi dei piani di corsa in min/mi (S5): seguito: TASK-560.

## Diario

- 2026-12-04 — parte 0: nessun lavoro esistente (`gh pr list --search
  TASK-539`, `git worktree list`); quattro punti verificati su `e1745cfd`;
  trovato in più il separatore delle migliaia del telefono (U1, cinque
  chiamate). Scelte S1–S4 chieste all'utente: tutte approvate come
  proposte (testi nelle cinque lingue compresi). Lista dei file mandata al
  Coordinatore; si aspetta il suo via e l'ordine i18n (A dopo #1924).
- 2026-12-04 — B: #1943, in `main` (018062fe) il 2026-12-05; un file fuori
  lista approvato dal Coordinatore (`skimode/SeasonMap.test.tsx`).
- 2026-12-05 — C1: #1970 «pronta» e1360120 al Coordinatore (fork 4), con
  due file fuori lista da approvare; perimetro S5. Prossima: A, al turno
  i18n (dopo la 540 E1).
- 2026-12-05 — C1 in `main` (17eb04b3). A: lista allargata (S5) approvata
  dal Coordinatore dopo la #1965; sette testi dei piani con `{weight}`,
  `{unit}`, `{distance}` approvati dall'utente nelle cinque lingue; #2001
  in `main` (0ffdb02e) dopo il merge della #1996; un file fuori lista
  approvato (`gym/GymPlans.test.tsx`, una riga). TASK-560 avviata in una
  sessione nuova su parola dell'utente.

## Esito

Fatto: con l'app in una lingua e un'unità, i testi di corsa e volo sono
tradotti (e il riquadro del volo si legge tutto insieme), date, ore e numeri
seguono la lingua dell'app (un test lo vieta per sempre), i piani mostrano
pesi e distanze in kg/km o lb/mi, i tre testi italiani sono corretti.
Restano: OTA 35 (C1, A) e prova sul telefono; i ritmi dei piani di corsa in
min/mi sono la TASK-560.
