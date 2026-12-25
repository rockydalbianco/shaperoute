# TASK-647 — «On training days»: un secondo obiettivo calorico, scritto dall'utente

**Stato**: In corso · parte 0 chiusa il 2026-12-22; A (#2417, c7e0f2f5)
e B (#2441, e8675b3b) in `main`, spente; prossimo: C in una sessione
nuova da questo file, al «tocca a te» del Coordinatore (foto dal
simulatore, poi il sì dell'utente)
**Fase**: 5 · **Branch**: `docs/TASK-647-part-0` (spinto senza PR, nel
lotto del Coordinatore); il codice in `feat/TASK-647-a-training-day-target` e
`feat/TASK-647-b-diary-day`
**ADR**: ADR-0397, **precisazione 14** (nessuna ADR nuova, numero dal
Coordinatore): la regola cambia da «un obiettivo» a «due, scelti dal
giorno», quindi la precisazione è scritta in `DECISIONS.md`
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
   `NutritionSettings`, letto con lo stesso `targetOf` (kcal intere
   1–20000); un file di prima lo legge `null`. Si scrive solo se c'è il
   numero di sempre; «Remove target» li toglie tutti e due; il foglio non
   ha la stima accanto al secondo campo, e `targetFromEstimate` riguarda
   solo il numero di sempre.
2. **Giorno di allenamento** (funzione pura nuova, `trainingDay.ts`): il
   giorno ha almeno un'attività contata dal bilancio
   (`countedActivities`: quelle di MuW, palestra compresa, e gli
   allenamenti di Salute di altre app), tolte le camminate: lo sport
   `"walking"` di MuW e l'`HKWorkoutActivityType` 52 di Salute. La sola
   energia attiva di Salute, senza un allenamento, non fa giorno di
   allenamento. Il tocco della giornata vince sempre su questa regola.
3. **Il tocco** è tenuto in `NutritionSettings.dayKinds`
   (`{ "2026-12-22": "training" | "rest" }`), solo per i giorni fino a
   oggi; un tocco che riporta il giorno a quello della regola toglie la
   voce; alla scrittura si tolgono le voci più vecchie di 400 giorni. Un
   file di prima lo legge vuoto.
4. **L'obiettivo del giorno**: senza `trainingTarget` è `target`, come
   oggi (riga «My daily target …» invariata); con `trainingTarget`, nei
   giorni di allenamento `trainingTarget`, negli altri `target`. Lo usano
   «Left» e il segno sull'anello (`ringShares`, invariato: riceve il
   numero del giorno).
5. **Interruttore** `TRAINING_TARGET_ON = false` in `trainingTargetOn.ts`
   (come `waterOn.ts`): spento, il foglio e il diario sono quelli di oggi,
   e i campi nuovi non vengono scritti.
6. Nessun file nuovo sul telefono, niente al server, nessuna dipendenza,
   nessuna frase nuova nella privacy.

## Le scelte dell'utente (parte 0, una alla volta)

1. **Che cosa fa «giorno di allenamento».** Proposta: un giorno con
   almeno un'attività registrata in MuW (palestra compresa) o un
   allenamento letto da Salute, tranne le camminate; più un tocco nel
   diario «Training day / Rest day» che lo cambia a mano per quel giorno
   soltanto (la mattina, prima di allenarsi la sera). **Risposta:
   «Attività + tocco»** (2026-12-22). Scartate: solo le attività (fino a
   sera l'obiettivo del riposo); anche il piano della palestra di oggi
   (vale solo per chi ha un piano; il tocco copre lo stesso caso).
2. **Solo kcal o anche i macronutrienti.** Proposta: solo kcal (oggi non
   c'è nessun obiettivo di macronutrienti). **Risposta: «Solo kcal»**
   (2026-12-22). Scartata: anche i macronutrienti (vorrebbe obiettivi di
   macronutrienti per tutti i giorni: un task a sé, se mai).
3. **Dove si vede.** Proposta: il secondo campo nel foglio «My daily
   target», sotto il numero di sempre, senza la stima accanto, solo se il
   numero di sempre c'è; «Remove target» li toglie tutti e due. Nel diario
   la riga dell'obiettivo dice il giorno («Training day · 2400 kcal (set
   by you)», «Left …») e il segno sull'anello di «Eaten» usa quel numero;
   sulla stessa riga il tocco «Mark as rest day / Mark as training day»,
   per quel giorno soltanto, su ogni giorno del diario fino a oggi, solo
   con il secondo numero scritto. Non nella settimana (non mostra
   obiettivi) né alla porta di «Nutrition». **Risposta: «Solo nel
   diario»** (2026-12-22). Scartata: il secondo campo anche alla porta.
4. **I testi**, in cinque colonne. **Risposta: «Sì, approvo»**
   (2026-12-22).

Le domande della parte 0 sono finite il 2026-12-22.

## Testi

Approvati dall'utente il 2026-12-22 in chat, in cinque colonne («Sì,
approvo»). Si riusano parole già nell'app: «(set by you)», «Left»,
«Remove target», «Save», «Cancel». Il numero si scrive come oggi
(«2400 kcal»), uguale in tutte le lingue.

| en | it | de | fr | es |
|---|---|---|---|---|
| On training days | Nei giorni di allenamento | An Trainingstagen | Les jours d'entraînement | Los días de entrenamiento |
| Optional. Your own number for days with a workout or another activity; walks don't count. MuW never suggests one. | Facoltativo. Il tuo numero per i giorni con un allenamento o un'altra attività; le camminate non contano. MuW non ne propone mai uno. | Optional. Deine eigene Zahl für Tage mit einem Training oder einer anderen Aktivität; Spaziergänge zählen nicht. MuW schlägt nie eine vor. | Facultatif. Ton propre chiffre pour les jours avec un entraînement ou une autre activité ; les marches ne comptent pas. MuW n'en propose jamais. | Opcional. Tu propio número para los días con un entrenamiento u otra actividad; las caminatas no cuentan. MuW nunca propone uno. |
| Training day | Giorno di allenamento | Trainingstag | Jour d'entraînement | Día de entrenamiento |
| Rest day | Giorno di riposo | Ruhetag | Jour de repos | Día de descanso |
| Mark as training day | Segna come giorno di allenamento | Als Trainingstag markieren | Marquer comme jour d'entraînement | Marcar como día de entrenamiento |
| Mark as rest day | Segna come giorno di riposo | Als Ruhetag markieren | Marquer comme jour de repos | Marcar como día de descanso |

Nel diario: «Training day · 2400 kcal (set by you)», sotto «Left 600
kcal», e il tocco «Mark as rest day»; un giorno di riposo «Rest day ·
2000 kcal (set by you)» e «Mark as training day». Senza il secondo numero
la riga di oggi, «My daily target 2000 kcal (set by you)».

## Le parti

### A — il secondo numero e il giorno (una PR, solo app, interruttore spento)

**Fatta**: #2417, in `main` il 2026-12-22 (c7e0f2f5). Lista approvata dal
Coordinatore; in più solo file nuovi: `trainingDayTexts.ts` (+ test: le
parole del diario, così B non ha turno i18n), `trainingTarget.test.ts`
(le funzioni che scrivono), `TargetSheet.training.test.tsx`
(interruttore acceso). Al posto di `writeTrainingTarget`, `writeTarget`
prende un terzo argomento (il numero dei giorni di allenamento). I 6
testi sono entrati con A (5 chiavi nuove, «Rest day» c'era già).

```
apps/mobile/src/nutrition/trainingDay.ts           (nuovo: giorno e obiettivo del giorno)
apps/mobile/src/nutrition/trainingDay.test.ts      (nuovo)
apps/mobile/src/nutrition/trainingTargetOn.ts      (nuovo: interruttore spento)
apps/mobile/src/nutrition/nutritionStore.ts        (trainingTarget, dayKinds)
apps/mobile/src/nutrition/nutritionStore.test.ts
apps/mobile/src/nutrition/useNutrition.ts          (writeTrainingTarget, writeDayKind)
apps/mobile/src/nutrition/TargetSheet.tsx          (il secondo campo)
apps/mobile/src/nutrition/TargetSheet.test.tsx
apps/mobile/src/i18n/{it,de,fr,es}.ts              (i 6 testi, nel turno i18n del Coordinatore)
```

### B — la riga del giorno e il tocco nel diario (una PR, spenta)

**Fatta**: #2441, in `main` il 2026-12-22 (e8675b3b): solo
`nutrition/DiaryView.tsx` e il test nuovo `DiaryView.trainingDay.test.tsx`
(`DiaryView.test.tsx` non toccato). La riga dell'obiettivo del giorno,
«Left» e l'anello con quel numero, il tocco «Mark as …»; il foglio salva
il secondo numero. Se #2401 (629 A, anche lei sul diario) entra prima,
si unisce `main` e si rimanda lo SHA.

### C — accensione

`TRAINING_TARGET_ON = true` in `trainingTargetOn.ts` (una riga, una PR),
con le foto dal simulatore e il sì dell'utente; poi un OTA.

Le foto (turno simulatore del Coordinatore, con l'interruttore acceso
solo in locale), in inglese e in italiano:

1. Foglio «My daily target» con 2000 e, sotto, «On training days» 2400
   e la frase «Optional. …».
2. Diario di un giorno senza attività: «Rest day · 2000 kcal (set by
   you)», «Left …», e sotto «Mark as training day».
3. Lo stesso giorno dopo il tocco: «Training day · 2400 kcal (set by
   you)», «Mark as rest day», il segno sull'anello spostato.
4. In italiano la riga lunga («Giorno di allenamento · 2400 kcal …»): va
   a capo e «Restano» resta intero.

Prova sul telefono dopo l'OTA: un giorno con una corsa vera diventa
giorno di allenamento da solo; una camminata no.

## Esito

—
