# TASK-638 — «Save as plan»: l'allenamento libero diventa una scheda

**Stato**: A (#2436) e A2 (#2456) in `main`, spente; resta B: foto al turno «simulatore tuo», sì dell'utente, accensione, OTA
**Fase**: 0 documenti · A app (solo JS, OTA, spenta) · B accensione
**Branch**: documenti su `docs/TASK-638-part-0`; A su
`feat/TASK-638-a-save-as-plan`, A2 su `feat/TASK-638-a2-plan-days` · numero dal registro del Coordinatore
(fork 7), studio 12-21 bis · ADR: nessuno (nessun contratto nuovo)

## Obiettivo

Chi si allena senza scheda e trova un allenamento che gli piace non deve
riscriverlo esercizio per esercizio nella guida: alla fine
dell'allenamento libero, una riga «Save as plan» ne fa una scheda (gli
esercizi in quell'ordine, le serie, i valori); la volta dopo è in «My
plans» e si rifà con «Then: …» e «Last time».

## Da dove viene

Studio di prodotto del 2026-12-21 bis (Pompo), voce 2 di 5; scelta
dell'utente (2026-12-21): «Sì, tutte e 5». Copia durevole dello studio
nelle note di Pompo, `scan-2026-12-21b/PROPOSTE.md`, «## 2».

## Cosa c'è oggi (letto su `origin/main` 56c0855e, 2026-12-22)

- **La fine dell'allenamento** (`gym/GymEnd.tsx`): tempo, esercizi e serie
  correggibili, «+ Exercise», il post, «Discard» / «Save». «Save» chiude la
  schermata (`endGymWorkout`). Con una scheda (`workout.plan`) chiede
  «How did it go?» e salva l'adattamento con `keepPlan` (TASK-488).
- **L'allenamento** (`gym/workout.ts`): `sets: LoggedSet[]` in fila, ognuna
  con `exercise` (catalogo) o `name` (scritto dall'utente), `kind` e i
  valori del suo tipo; `plan` è `null` per l'allenamento libero.
- **Le schede** (`gym/plans.ts`): `keepPlan(owner, key|null, plan)` la
  scrive sul telefono («waiting») e `syncPlans` la manda con
  `PUT /me/gym-plans/{key}` (c'è già). `GymPlanRequest`: nome 1–40,
  `days` (anche vuoto), al più 30 voci (`MAX_GYM_PLAN_ITEMS`), serie
  1–20. Al più 20 schede per account (`MAX_GYM_PLANS`; il server risponde
  422 oltre).
- **Copiare una scheda** esiste già dal Feed (`feed/PlanPostTile.tsx`,
  «Use this plan»): stesso limite di 20 col testo «You already have 20
  plans: delete one to add this.» e la conferma «Added to your plans».
- **Superserie** (TASK-613, ADR-0483): `GymPlanItem.group` è in `main`
  (A); per scelta dell'utente non esistono nell'allenamento libero.
- **Riscaldamento** (TASK-623 B1, #2406, non ancora in `main`):
  `GymSet.warmup` segna le serie di riscaldamento, fuori da record,
  volume, Coach e post.
- Nessuna scheda creata da un allenamento in tutta l'app (`keepPlan(`
  solo in `GymEnd.tsx`, `RunEnd.tsx`, `plans.ts`); nessun task, PR o voce
  di DECISIONS su «save as plan».

## Già deciso dai documenti (non si chiede)

- Solo per l'allenamento **libero** (`workout.plan == null`): chi segue
  una scheda ce l'ha già, e il suo adattamento è TASK-488.
- Nessun server nuovo, nessuna migrazione, nessun nativo, nessuna frase
  della privacy (le schede sono già nell'elenco dei dati e vanno con
  l'account come ogni scheda).
- Niente gruppi nella scheda salvata: l'allenamento libero non ne ha
  (TASK-613, domanda 2); si legano dopo nell'editor della scheda.
- Le serie di riscaldamento (623 B) restano fuori dalla scheda: non
  contano fra le serie né danno i valori.
- Interruttore spento finché l'utente non dice sì; nessuna dipendenza
  nuova; test deterministici della funzione pura.

## Le scelte della parte 0 (una alla volta, con una proposta)

| # | Domanda | Proposta | Risposta |
|---|---|---|---|
| D1 | Quali valori finiscono nella scheda | Un esercizio una volta, nell'ordine della sua prima serie; le serie contate (al più 20); reps e peso **dell'ultima serie** (per il tempo e il cardio, i valori dell'ultima serie/blocco) | **Sì** (utente, 2026-12-22: «Sì, va bene») |
| D2 | Dove sta la riga e cosa fa | Sopra «Discard / Save», sotto le serie: «Save as plan» → la casella «Plan name» già scritta → «Save plan»; la scheda si salva subito (anche se poi non si salva l'allenamento) e la riga diventa «Added to your plans» | **Sì** (utente, 2026-12-22: «Sì, va bene») |
| D3 | Il nome già scritto | «Workout {date}» (es. «Workout 22 Dec»), cambiabile, 1–40 caratteri | **Sì** (utente, 2026-12-22: «Sì, va bene») |
| D4 | I giorni della settimana | Vuoti: la scheda è in «My plans» e si sceglie da lì; i giorni si danno dopo nella guida | ~~Sì (2026-12-22)~~ **Cambiata** il 2026-12-23: una scheda senza giorni non parte mai da «Today», quindi sette caselle Mon–Sun sotto il nome, col giorno dell'allenamento già scelto; senza giorni «Save plan» è spenta (utente: «Sì, va bene») |
| D5 | Con 20 schede già salvate | La riga c'è, il tocco dice «You already have 20 plans: delete one to add this.» come dal Feed | **Sì** (utente, 2026-12-22: «Sì, va bene») |
| D6 | Un giorno in comune con un'altra scheda | La scheda nuova va prima in «My plans» e quindi vince «Today»; le altre scendono di un posto | **Sì** (utente, 2026-12-23: «Sì, va bene») |

## Testi (approvati dall'utente il 2026-12-22: «Sì, approvo»)

| # | en | it | de | fr | es | Dove |
|---|---|---|---|---|---|---|
| T1 | Save as plan | Salva come piano | Als Plan speichern | Enregistrer comme programme | Guardar como plan | riga in `GymEnd` |
| T2 | Workout {date} | Allenamento del {date} | Training vom {date} | Séance du {date} | Entrenamiento del {date} | nome già scritto |

Già tradotti e riusati: «Plan name», «Save plan», «Added to your plans»,
«You already have 20 plans: delete one to add this.», «Days», Mon–Sun.

## Parti

- **0** — questo file: scelte di prodotto e testi approvati.
- **A** — app, spenta (S): `gym/workoutToPlan.ts` (nuovo, puro: allenamento
  → `GymPlanItem[]`), `gym/saveAsPlanOn.ts` (nuovo, interruttore
  `SAVE_AS_PLAN_ON = false`), `gym/SaveAsPlanRow.tsx` (nuovo: riga, nome,
  conferma), una riga in `gym/GymEnd.tsx`, i loro test, i18n al turno.
  Dopo #2406 (623 B1) in `main`, per saltare le serie `warmup`.
- **A2** — app, spenta: le caselle dei giorni (D4 nuova) e la scheda
  nuova per prima (D6) con `keepPlanFirst` in `gym/plans.ts` (approvato dal
  Coordinatore: le schede spostate tengono il loro `updated_at`, una sola
  scrittura, solo il proprio account).
- **B** — accensione col sì dell'utente, dopo la prova; poi OTA.
- Facoltativo, dopo: la stessa riga su un proprio allenamento passato.

## File toccati

Parte 0: `docs/tasks/TASK-638.md` (nuovo).

Parte A (bozza, da approvare dal Coordinatore prima del codice):

```
apps/mobile/src/gym/workoutToPlan.ts          (nuovo, puro)
apps/mobile/src/gym/workoutToPlan.test.ts     (nuovo)
apps/mobile/src/gym/saveAsPlanOn.ts           (nuovo, interruttore)
apps/mobile/src/gym/SaveAsPlanRow.tsx         (nuovo: riga + nome + conferma)
apps/mobile/src/gym/SaveAsPlanRow.test.tsx    (nuovo)
apps/mobile/src/gym/GymEnd.tsx                (una riga, solo con plan == null)
apps/mobile/src/i18n/{it,de,fr,es}.ts         (T1, T2 al turno i18n)
```

Parte A2 (#2456):

```
apps/mobile/src/gym/SaveAsPlanRow.tsx         (caselle dei giorni)
apps/mobile/src/gym/SaveAsPlanRow.test.tsx
apps/mobile/src/gym/plans.ts                  (keepPlanFirst)
apps/mobile/src/gym/keepPlanFirst.test.ts     (nuovo)
```

`GymEnd.tsx` oggi non è in nessuna PR aperta; 623 B potrebbe toccarlo
(ordine dal Coordinatore).

## Criteri di accettazione (parte A)

- `workoutToPlan` deterministica: ordine della prima serie, serie contate
  (max 20), valori dell'ultima serie, esercizi scritti a mano col loro
  `name`, riscaldamento escluso, al più 30 voci, nessun `group`.
- Con l'interruttore spento `GymEnd` è identico a oggi.
- Acceso, solo nell'allenamento libero con almeno una serie; la scheda
  salvata ha i giorni scelti (A2), passa da `keepPlanFirst`, compare per
  prima in «My plans» e nei suoi giorni è la scheda di «Today».

## Fuori scope

- Salvare come scheda un allenamento passato (forse dopo).
- Superserie e circuiti nella scheda salvata.
- Il recupero per esercizio nella scheda (dopo 613/631/633).

## Dove si riparte

A (#2436) e A2 (#2456) sono in `main`, `SAVE_AS_PLAN_ON = false`. Resta la
parte B, da una sessione nuova che parte da questo file:

1. Aspettare «simulatore tuo» dal Coordinatore (coda: dopo 637, 624, 675,
   634, 636). Un solo giro di foto con A2 dentro: interruttore acceso solo
   in locale, allenamento libero → «Save as plan» → nome e giorni →
   «Added to your plans» → la scheda prima in «My plans» e in «Today».
2. Foto all'utente → suo sì → PR di accensione (`saveAsPlanOn.ts` = true).
3. OTA dal Coordinatore col sì dell'utente; prova sul telefono: un
   allenamento libero salvato come scheda e rifatto da «Today» / «My plans»
   con «Then: …» e «Last time».

## Cronologia

- 2026-12-22: parte 0 aperta (sessione great-ellis-4656a3, da Pompo).
- 2026-12-22: D1–D5 «Sì, va bene» e testi T1–T2 «Sì, approvo»: parte 0 chiusa.
- 2026-12-22: parte A in #2436 (dopo #2406), testi tradotti; in attesa del turno di unione.
- 2026-12-23: #2436 in `main` (436a45a3). D4 cambiata (caselle dei giorni) e D6 scelta: parte A2 in #2456, in `main` (1c00064f), spenta. Sessione great-ellis-4656a3 chiusa; B da una sessione nuova.

## Esito

—
