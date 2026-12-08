# TASK-541 — Accessibilità (gruppo H della scansione del 2026-12-03)

**Stato**: Done · 2026-12-05 · parte A #2021 (merge 4db4692d), parte B
#2036 (merge 9bc65815) · restano l'OTA 37 (A e B) e la prova sull'iPhone
con VoiceOver
**Fase**: 5 · **Filone**: piccola corsia, solo app (OTA)
**Branch**: parte 0 `docs/TASK-541-part-0` (senza PR, la raccoglie fork 4);
poi una PR per parte (A, B)
**ADR**: nessuna proposta: le scelte seguono modelli già in `main`
(stretching, `share/editor/TrackPlacement.tsx`); se il Coordinatore la
vuole, il numero lo dà lui
**Dipende da**: niente di aperto. La coda dei testi (#1965 TASK-540 E1,
538 C #1996, 535 E #2006, 539 A #2001) è tutta in `main` (controllato il
2026-12-05 su `3b17c837`)
**Si incrocia con**: TASK-561 (tasti di vetro, ADR-0441), TASK-489
(`nutrition/*` in «In lavorazione»), TASK-540 (O23, titoli di `gym/`),
TASK-495 (`groups/GroupOutings.test.tsx`), #2008 TASK-548 D2 (file i18n)

## Obiettivo

Dalla scansione (`out/prova-app-2026-12-03/PROPOSTE.md`, O25): VoiceOver e
TalkBack leggono bene il recupero della palestra, i pulsanti radio, l'ora
delle uscite di gruppo, i risultati del cibo, le righe dei pesi e i giorni
del piano, e spostano le emoji del poster. Niente cambia a vista.

## Contesto da leggere

- `CLAUDE.md`, `docs/STATUS.md`, questo file.
- I modelli da copiare: `stretch/StretchScreen.tsx:369-381` (gli annunci
  del tempo), `share/editor/TrackPlacement.tsx:36-62,165-176` (le azioni
  di VoiceOver per spostare), `yoga/classes/ClassForm.tsx:146-150` (il
  giorno intero con `toLocaleDateString(appLanguage(), …)`).

## Il controllo su `main` (2026-12-05, `3b17c837`)

I numeri di riga della scansione erano del 12-03: rifatti qui.
Percorsi sotto `apps/mobile/src/`.

| # | Punto | Dove adesso | Esito |
|---|---|---|---|
| 1 | Recupero non annunciato; «−15 s» letto «meno 15 s» | `gym/RestPanel.tsx:51-78` (il passo è 15 s, non 30) | **resta** |
| 2 | Radio con `selected` invece di `checked` | `gym/`: **14**, non 16 (2 erano `tab`, dove `selected` è giusto): `AdaptQuestion.tsx:65`, `RunnerStep.tsx:139,177`, `TargetSteps.tsx:147,184`, `GymPlanWizard.tsx:1014,1046,1151,1567,1597,1723`, `RunDayEditor.tsx:142,196,216`. Fuori da `gym/` altri **6**: `groupRuns/GroupRunForm.tsx:606`, `nutrition/WeightPage.tsx:437`, `nutrition/WeightGoalSheet.tsx:251`, `route/RouteTiles.tsx:47`, `liveShare/PlanLiveSheet.tsx:159`, `groups/GroupForm.tsx:405` | **resta** |
| 3 | «−»/«+» delle uscite che dicono solo «meno»/«più» | `groupRuns/GroupRunForm.tsx:640-667` (`Stepper`). Il giorno ora è un calendario (`DayCalendar`): resta solo l'ora, a passi di 15 min | **resta**, solo l'ora |
| 4 | Risultati del cibo e righe dei pesi | `nutrition/AddFoodSheet.tsx:326-341` (letto «… kcal barra 100 g»), `nutrition/WeightPage.tsx:232-262` («4 Sep, 72,4 kg ›», e la riga dell'obiettivo con «›») | **resta** |
| 5 | Giorni abbreviati letti così | `nutrition/PlanView.tsx:33-46,107-123` (i bottoni e il titolo «Tue») | **resta** |
| 6 | Emoji del poster non spostabili con VoiceOver | `share/PostImage.tsx:241-312`: il doppio tocco la toglie, nessun modo di spostarla | **resta** |

`AdaptQuestion.tsx:65` è un caso a parte: radio con `selected: false`
sempre, ma il tocco risponde subito e va avanti. È un bottone, non una
scelta: `accessibilityRole="button"`, senza stato.

## Cosa fare (proposta)

### Parte A — palestra e uscite di gruppo

1. `RestPanel.tsx`: etichette vere su «−15 s» e «+15 s» (testi nuovi 1 e
   2); il tempo che resta annunciato con
   `AccessibilityInfo.announceForAccessibility` come fa lo stretching,
   coi testi che ci sono già («{seconds} seconds left», «Rest over — next
   set»). Ogni quanto: **scelta S1** dell'utente.
2. Radio: `checked` al posto di `selected` nei 14 di `gym/` (13 + il
   bottone di `AdaptQuestion`) e in `GroupRunForm.tsx`.
3. `GroupRunForm.tsx`, `Stepper`: l'ora diventa un solo elemento
   `accessibilityRole="adjustable"`, etichetta «Start time» (testo nuovo
   3), valore l'ora, `increment`/`decrement` di 15 min (le stesse
   `movedTime`); i due tasti nascosti a VoiceOver, che li sostituisce con
   lo scorrimento su e giù. La pressione lunga che ripete: **scelta S2**.
4. Se il Coordinatore lo vuole (**domanda D1**): gli altri 4 radio fuori
   da `gym/` e un test nuovo che vieta `accessibilityRole="radio"` con
   `selected` in tutto `src/`.

### Parte B — alimentazione e poster

5. `AddFoodSheet.tsx`: ogni risultato con etichetta «{nome}, {kcal} per
   100 g» (testo nuovo 4).
6. `WeightPage.tsx`: righe dei pesi con etichetta «giorno intero, peso»
   (il giorno in parole con `toLocaleDateString(appLanguage(), …)`,
   nessun testo nuovo), senza «›»; la riga dell'obiettivo «My goal weight,
   72 kg» con i testi che ci sono; il radio a `checked`.
   `WeightGoalSheet.tsx`: il radio a `checked`.
7. `PlanView.tsx`: i sette bottoni e il titolo con il nome intero del
   giorno come etichetta, dalla lingua dell'app con
   `toLocaleDateString(appLanguage(), { weekday: "long" })`: nessun testo
   nuovo; a vista resta «Tue».
8. `PostImage.tsx`: le azioni di VoiceOver «Move up / down / left /
   right» (testi che ci sono, usati da `TrackPlacement`) che spostano
   l'emoji di un passo, e «Remove {name}» (c'è) per toglierla; il doppio
   tocco resta «togli».

## Testi nuovi (scelta dell'utente)

**Approvati** il 2026-12-05 così come proposti (inglese e italiano):
l'utente ha risposto «Sì, approvate» a Pompo (`local_bc1a9101`), che lo ha
riferito a questa sessione.

Solo etichette lette da VoiceOver/TalkBack, mai a vista. In inglese nel
codice, con le traduzioni in `i18n/{it,de,es,fr}.ts`.

| # | Inglese | Italiano proposto | Dove |
|---|---|---|---|
| 1 | `{seconds} seconds less rest` | «15 secondi di recupero in meno» | «−15 s» |
| 2 | `{seconds} seconds more rest` | «15 secondi di recupero in più» | «+15 s» |
| 3 | `Start time` | «Ora di partenza» | l'ora dell'uscita |
| 4 | `{kcal} per 100 g` | «{kcal} per 100 g» | i risultati del cibo |

Tutto il resto riusa testi già tradotti: «{seconds} seconds left», «Rest
over — next set», «Move up/down/left/right», «Remove {name}», «My goal
weight».

## Scelte per l'utente

**Fatte** il 2026-12-05: S1 **(c)**, solo alla fine («(c) Solo alla
fine», dopo un primo «S1 (a)» corretto); S2 **(a)**, nessuna pressione lunga.

- **S1 — Ogni quanto si annuncia il recupero.** (a) **proposta**: a 30 s e
  a 10 s dalla fine, e alla fine «Recupero finito: prossima serie»; (b)
  ogni 10 s come lo stretching (in un recupero di 2 min sono 11 annunci);
  (c) solo alla fine.
- **S2 — Ora delle uscite: tenere premuto per scorrere.** (a)
  **proposta**: no, solo VoiceOver (scorrimento su/giù) e le etichette; (b)
  sì, «−»/«+» tenuti premuti ripetono il passo (cambia come si usa a vista).

## Domande per il Coordinatore (fork 4)

- **D1** — Gli altri 4 radio fuori da `gym/` (`route/RouteTiles.tsx`,
  `liveShare/PlanLiveSheet.tsx`, `groups/GroupForm.tsx` +
  `groups/GroupForm.test.tsx`) e il test-guardia nuovo `a11y/radioChecked.test.ts`
  nella parte A? Proposta: sì, sono una riga ciascuno.
- **D2** — `nutrition/*` è ancora elencato da TASK-489 in «In lavorazione»
  (resta M4/M5 e la riga di `App.tsx`): la parte B tocca `AddFoodSheet.tsx`,
  `WeightPage.tsx`, `WeightGoalSheet.tsx`, `PlanView.tsx` e i loro test. Via
  libera o aspetto?
- **D3** — `groups/GroupOutings.test.tsx:71-76` controlla `{ selected: true }`
  sui radio di `GroupRunForm`: va cambiato a `checked` (solo il test).

## File toccati

Parte A:
- `apps/mobile/src/gym/RestPanel.tsx`
- `apps/mobile/src/gym/AdaptQuestion.tsx`, `RunnerStep.tsx`,
  `TargetSteps.tsx`, `GymPlanWizard.tsx`, `RunDayEditor.tsx`
- `apps/mobile/src/groupRuns/GroupRunForm.tsx`,
  `apps/mobile/src/groupRuns/GroupRunForm.test.tsx`
- `apps/mobile/src/groups/GroupOutings.test.tsx` (D3)
- `apps/mobile/src/i18n/it.ts`, `de.ts`, `es.ts`, `fr.ts` (testi 1–3)
- nuovo `apps/mobile/src/gym/RestPanelA11y.test.tsx`
- nuovo `apps/mobile/src/gym/GymRadios.test.tsx`
- con D1: `route/RouteTiles.tsx`, `liveShare/PlanLiveSheet.tsx`,
  `groups/GroupForm.tsx`, `groups/GroupForm.test.tsx`, nuovo
  `a11y/radioChecked.test.ts`

Parte B:
- `apps/mobile/src/nutrition/AddFoodSheet.tsx`, `AddFoodSheet.test.tsx`
- `apps/mobile/src/nutrition/WeightPage.tsx`, `WeightPage.test.tsx`
- `apps/mobile/src/nutrition/WeightGoalSheet.tsx`
- `apps/mobile/src/nutrition/PlanView.tsx`, `PlanView.test.tsx`
- `apps/mobile/src/share/PostImage.tsx`
- nuovo `apps/mobile/src/share/PostImageA11y.test.tsx`
- `apps/mobile/src/i18n/it.ts`, `de.ts`, `es.ts`, `fr.ts` (testo 4)

Fuori: i componenti condivisi dei tasti (`ui/`, `gym/gymStyles.ts`) e gli
stili: sono di TASK-561. Nessun test delle immagini, nessun server.

## Sovrapposizioni (2026-12-05)

- **PR aperte**: solo #2008 (TASK-548 D2) tocca gli stessi file, i quattro
  `i18n/*.ts`: chi arriva dopo unisce `main`. #2017 (561 fetta 3) tocca
  `settings/`, nessuno dei miei.
- **TASK-561**: le fette «allenamento» (gym), «pratica» (nutrition),
  «gruppi» e «percorso» (share) cambieranno lo stile degli stessi
  `Pressable` di `RestPanel`, `GroupRunForm`, `AddFoodSheet`, `WeightPage`,
  `PlanView`, `PostImage`: righe vicine, conflitti di testo probabili. La
  541 cambia solo le proprietà `accessibility*`. Proposta: la 541 prima di
  quelle fette (sono piccole e già pronte), o dopo, ma non insieme.
- **TASK-540** (O23): toccherà i titoli di `GymPlanWizard`, `TargetSteps`,
  `RunnerStep`, `RunDayEditor` (`fontSize`), righe diverse dai radio.
  Nessuna PR aperta.
- `ui/ChipGlass.test.tsx` legge `gym/RestPanel.tsx` e `gym/TargetSteps.tsx`
  (il rialzo dei chip): la 541 non tocca quegli stili, il test resta verde.

## Criteri di accettazione

- [ ] Nessun `accessibilityRole="radio"` con `selected` nei file toccati
      (con D1: in tutto `src/`, controllato da un test).
- [ ] «−15 s»/«+15 s» hanno l'etichetta dei testi 1 e 2; il recupero
      annuncia solo la fine, scelta S1 (c) (test con `announceForAccessibility` finto).
- [ ] L'ora dell'uscita è `adjustable` con etichetta, valore e
      `increment`/`decrement` di 15 min (test).
- [ ] Risultati del cibo, righe dei pesi e giorni del piano hanno
      un'etichetta in parole intere (test).
- [ ] Un'emoji del poster si sposta e si toglie con le azioni di VoiceOver
      (test).
- [ ] A vista niente cambia; `tsc` e i test toccati verdi; CI verde.

## Registro

- 2026-12-05: parte 0. Controllo su `main` `3b17c837`; nessuna PR né
  sessione su 541 prima di questa. Lista dei file, testi 1–4, scelte S1–S2
  e domande D1–D3 mandate al Coordinatore (fork 4). Nessun codice.
- 2026-12-05: fork 4 risponde D1 sì (4 radio + test-guardia nella A), D2
  via libera su `nutrition/` per la B, D3 sì (541 prima delle fette 561 su
  gym/nutrition/gruppi/share); la 560 parte su `RunnerStep`, `RunDayEditor`,
  `GymPlanWizard` dopo la A. Parte A: PR #2021 (`8ba9133d`); `GymRadios.test`
  non serve (lo copre `a11y/radioChecked.test.ts`); 3 test fuori lista
  (`GymPlans.test`, `ExploredCard.test`, `__tests__/AppExploreChoices.test`,
  solo `toBeSelected` → `toBeChecked`) chiesti a fork 4.
- 2026-12-05: testi 1–4 approvati dall'utente («Sì, approvate», riferito da
  Pompo). Restano S1 e S2.
- 2026-12-05: S1 (a) e S2 (a) scelte dall'utente in questa sessione; il
  codice della A le seguiva già. #2021 aggiornata con `main` (`eb7d8184`),
  «pronta» a fork 4. Poi la parte B, dopo la A in `main`.
- 2026-12-05: S1 corretta dall'utente in **(c)** «Solo alla fine» (Pompo
  aveva riferito lo stesso): `RestPanel` dice solo «Rest over — next set»
  quando il recupero finisce, nessun conto alla rovescia. #2021 a `c3975f09`.
- 2026-12-05: A in `main` (#2021, merge 4db4692d), dopo 4 test delle
  tessere dei percorsi corretti (`AppChoices`, `AppEditResult`,
  `AppShapeGhost`, approvati da fork 4). B in `main` (#2036, merge 9bc65815), 14 file
  della lista, testo 4; la guardia dei radio senza eccezioni.

## Esito

Fatto: VoiceOver e TalkBack sentono i radio «checked» in tutta l'app, i
tasti del recupero in parole e la sola fine del recupero, l'ora delle uscite
come un elemento regolabile, i risultati del cibo, le pesate e i giorni del
piano in parole intere; le emoji del poster si spostano con le azioni di
VoiceOver. Regole in `UI.md`, «Cosa sentono VoiceOver e TalkBack».

**Cosa resta** (non codice): l'OTA con A e B; poi, sull'iPhone con
VoiceOver acceso:
1. Palestra, un recupero: «−15 s» si sente «15 secondi di recupero in
   meno»; alla fine «Recupero finito: prossima serie», nient'altro prima.
2. Un piano della palestra: le scelte dicono «selezionato».
3. Nuova uscita di gruppo: «Ora di partenza», scorrere su/giù sposta di 15
   minuti.
4. Alimentazione: un risultato della ricerca «…, 52 kcal per 100 g»; una
   pesata col giorno intero; i giorni del piano interi.
5. Poster: un'emoji, «Azioni» → «Sposta a destra» la sposta.

