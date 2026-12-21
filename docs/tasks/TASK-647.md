# TASK-647 — «On training days»: un secondo obiettivo calorico, scritto dall'utente

**Stato**: In corso · parte 0 aperta il 2026-12-22 (domande all'utente,
una per volta, qui sotto)
**Fase**: 5 · **Branch**: `docs/TASK-647-part-0` (spinto senza PR, nel
lotto del Coordinatore); il codice in `feat/TASK-647-a-training-day-target`
**ADR**: ADR-0397 — se serve una precisazione nuova lo decide il
Coordinatore; per ora le scelte tecniche sono qui sotto, «Decise
dall'agente»
**Dimensione**: S · **Migrazione**: nessuna · **Server, motore, nativo,
privacy**: nessuno · **Esce con**: un OTA (A spenta), poi C accende

## Obiettivo

In «My daily target», accanto al numero di oggi, un secondo numero
facoltativo **scritto dall'utente**: «On training days». Nei giorni di
allenamento il diario usa quello (anello, «Left»), negli altri il numero di
sempre. Per chi segue la dietista, che quasi sempre dà due numeri: oggi
l'utente deve cambiare l'obiettivo a mano ogni giorno o tenerne uno
sbagliato metà della settimana.

## Da dove viene

Studio del 2026-12-22b (Pompo, local_bc1a9101), voce 1 («Alimentazione —
due obiettivi: giorni di allenamento e di riposo»), scelta dall'utente il
2026-12-22 («Sì, tutte e 5»); numero dal Coordinatore (fork 7).

## Paletti (da TASK-489 e ADR-0397, non si discutono)

- **Il numero è dell'utente**: MuW non calcola, non propone e non corregge
  l'obiettivo dei giorni di allenamento. Il riquadro della stima (parte J,
  `EstimateBox.tsx`) resta solo accanto al numero di sempre; il secondo
  campo non ne ha.
- Senza il secondo numero tutto resta com'è oggi.
- L'obiettivo resta dove è oggi: nelle impostazioni di «Nutrition» sul
  telefono (`nutritionStore.ts`), niente al server, nessuna frase nuova
  nella privacy.
- Nessuna dieta, nessun «ciclo dei carboidrati» proposto da MuW.

## Cosa c'è oggi (letto su `origin/main` 56c0855e, 2026-12-22)

- `nutrition/ownTarget.ts`: `targetOf` (kcal intere 1–20000) e `leftKcal`.
  Un solo numero, solo kcal: **nessun obiettivo di macronutrienti** esiste
  nell'app.
- `nutrition/nutritionStore.ts`: `NutritionSettings.target` e
  `targetFromEstimate` (parte K1); `useNutrition.ts`: `writeTarget`.
- `nutrition/TargetSheet.tsx`: il foglio «My daily target» col campo, il
  suggerimento «Best: write your own number, or your dietitian's.» e la
  stima chiusa (`EstimateBox`).
- `nutrition/DiaryView.tsx`: la riga «My daily target 2000 kcal (set by
  you)» · «Left 450 kcal» e gli anelli (`dayRings.ts`, `ringShares` con
  l'obiettivo sull'anello di «Eaten»); `NutritionWelcome.tsx` scrive il
  numero alla porta.
- `nutrition/activityEnergy.ts` (`dayEnergy`) e `useDayEnergy.ts`: le
  attività del giorno, quelle di MuW (anche la palestra) e gli
  allenamenti di Salute di altre app (`others`), già senza doppi conti
  (`dayBalance.ts`, `countedActivities`).
- `nutrition/weekBalance.ts`: la settimana mostra mangiato e consumato,
  **non** l'obiettivo.
- `gym/plans.ts`: `todayPlans` sa quale allenamento di un piano della
  palestra cade oggi (per giorno della settimana).
- Nessun «training day» in `nutrition/`; nessuna PR, branch o sessione
  «TASK-647» (controllo del 2026-12-22).

## Decise dall'agente su delega dell'utente (tecniche)

1. Il secondo numero è un campo nuovo `trainingTarget: number | null` in
   `NutritionSettings`, letto con lo stesso `targetOf`; un file di prima
   lo legge `null`. Si può scrivere solo se c'è il numero di sempre;
   «Remove target» li toglie tutti e due.
2. La scelta del giorno è una funzione pura nuova (`trainingDay.ts`):
   entra la lista delle attività del giorno (e le altre scelte della parte
   0), esce `"training" | "rest"`; l'obiettivo del giorno è
   `trainingTarget` in un giorno di allenamento, altrimenti `target`.
3. **Interruttore** `TRAINING_TARGET_ON = false` in `trainingTargetOn.ts`
   (come `waterOn.ts`): spento, il foglio e il diario sono quelli di oggi.
4. Nessun file nuovo sul telefono, niente al server, nessuna dipendenza.

## Le scelte dell'utente (parte 0, una alla volta)

1. **Che cosa fa «giorno di allenamento».** (domanda in corso)
2. **Solo kcal o anche i macronutrienti.** Proposta: solo kcal (oggi non
   c'è nessun obiettivo di macronutrienti).
3. **Dove si vede.** Proposta: solo nel diario (riga dell'obiettivo e
   anello), non nella settimana.
4. **I testi**, in cinque colonne.

## Testi

Da approvare dall'utente in chat, in cinque colonne.

## Le parti

- **A** — il secondo numero (dato e foglio) e la funzione del giorno, una
  PR solo app, interruttore spento. Lista file al Coordinatore dopo la
  parte 0 (629 A sta entrando in `main`).
- **B** — la riga del giorno nel diario e sull'anello.
- **C** — accensione, col sì dell'utente.

## Esito

—
