# TASK-560 — I piani di corsa in miglia: ritmi in min/mi

**Stato**: Done · 2026-12-05 · A #2022, B #2043 in `main`; restano l'OTA 37
e la prova sul telefono
**Fase**: 5 · **Filone**: piccolo (seguito di TASK-539, scansione 12-03,
gruppo F)
**Branch**: parte 0 `docs/TASK-560-part-0` (senza PR, la raccoglie il
Coordinatore); poi una PR per parte
**ADR**: nessuno previsto (è la regola di ADR-0149 e di TASK-539 C1 estesa
ai ritmi: a schermo nelle unità di «Settings», salvato in metri e secondi
al km)
**Numero**: dal Coordinatore (fork 4) il 2026-12-05
**Dipende da**: TASK-539 C1 (#1970, `gym/planUnits.ts`) e A (#2001), in
`main`
**Si incrocia con**: gli i18n (oggi aperte sulle quattro tabelle: #2011
TASK-347 E3, #2008 TASK-548 D2, #1982 TASK-466 EB2)

## Obiettivo

Il 2026-12-04 l'utente ha scelto S5 di TASK-539: i ritmi «/km» dei piani di
corsa vanno in un task a parte. Oggi, con le miglia scelte in «Settings», i
piani di corsa mostrano ancora i ritmi in min/km e le distanze delle corse
in km. Alla fine: con le miglia, ritmi in **min/mi** e distanze in **mi**,
solo a schermo, come TASK-539 C1 ha fatto per i pesi in lb e le distanze
delle uscite. Con i km nulla cambia, al carattere.

## Vincolo fisso

Il piano salvato e il contratto restano come sono: `pace_10k_s` intero in
secondi al km (180–900), `long_m` intero in metri (1000–60 000),
`distance_m` / `rep_m` in metri (`services/api/shaperoute_api/gym_plans.py:295-297`,
`packages/shared-types/src/gym.ts:391-397`). Converte solo lo schermo; un
ritmo scelto in min/mi torna in secondi al km interi.

## Il problema, punto per punto

Verificato su `origin/main` `5bd9c5b3` (2026-12-05).

**Distanze delle corse** (in km fissi):

1. `gym/runDay.ts:30-33` — `kmText()` scrive sempre «5.5 km»;
   `runAmount()` (`:41-52`) la usa per facili e lunghi. Da `runAmount`
   passano tutti questi:
   - `runTitle()` (`runDay.ts:55-57`) → `GymPlanWizard.tsx:1278` e `:1753`
     (le liste dei giorni), `NextWorkout.tsx:121`, `planReminder.ts:100`
     (la notifica), `feed/PlanPostTile.tsx:113`, `GymDrawGuide.tsx:290`
     (la carta di oggi);
   - `tableOfPlan.ts:82` (la riga della corsa nella tabella del piano:
     prende già `units`, non lo passa);
   - `adapt.ts:188-189` (prima/dopo di «Com'è andata?»: `nextTime` prende
     già `units`, non lo passa);
   - `RunnerStep.tsx:235` (la riga sotto ogni corsa in «Your paces»);
   - `RunDayEditor.tsx:55`, `:64` (`growthLine`, «5 · 5.5 · 6 km…»),
     `:128` (il valore dello stepper, col trucco `.replace(" km", "")`),
     `:163` (l'etichetta di VoiceOver);
   - `GymDrawGuide.tsx:321` («Go to the run · 5.5 km»).
2. `RunDayEditor.tsx:25-26`, `:98-102` — lo stepper della corsa si muove di
   500 m; l'unità scritta è «km» (`:128`) e il bottone «km» (`:217-220`).
3. `RunnerStep.tsx:30`, `:63-71`, `:159-181` — «Your long run, today»: lo
   stepper del lungo si muove di 1 km, scrive `long_m / 1000` e «km», il
   bottone «km».
4. `GymPlanWizard.tsx:1308-1312` — `${runner.long_m / 1000} km` nella
   frase di «Your paces».

**Ritmi** (in min/km fissi):

5. `RunnerStep.tsx:105-121` — «Your pace over 10 km»: stepper con
   `unit="/km"`, passo 5 s/km (`:29`).
6. `RunnerStep.tsx:263-272` — «Your paces»: il ritmo di ogni corsa
   (`clock(paceOf(run, runner))`) e la nota «minutes per km».
7. `RunnerStep.tsx:274-279` — «How I work them out»: «+ 1:05», «+ 1:15»,
   «− 0:25» (scarti in s/km, `runPace.ts:39-47`) e «grows 1 km a week».
8. `GymPlanWizard.tsx:1316-1318` — «From your {pace}/km over 10 km and
   your long run of {long}.»
9. `RunDayEditor.tsx:179-183` — «at {pace}/km» sotto lo stepper.
10. `GymDrawGuide.tsx:297-301` — la casella «PACE» della carta di oggi:
    `` `${clock(...)} /km` ``.
11. `GymDrawGuide.tsx:218-222` — la proposta di fine ciclo: «Your runs say
    {pace}/km over 10 km: update the paces?»
12. `runDay.ts:19` — la riga del tipo «more km, slowly» (scelta del tipo
    di corsa nel passo del giorno).

Non cambiano da sole: `timeOf()` (`runPace.ts:73-81`, minuti di una corsa)
e `tenKmTime()` (`RunnerStep.tsx:38-44`) sono tempi, uguali in ogni unità.
Le ripetute (`rep_m`: 200, 400, 800, 1000 m) sono distanze di pista (S3).

## La soluzione proposta

Gli helper ci sono già: `gym/planUnits.ts` (`planDistance`,
`steppedPlanDistance`, da TASK-539 C1), `units/runFormat.ts` (`perUnitS`,
`paceUnit`), `units/format.ts` (`METRES_PER_MILE`); `useUnits()` ridisegna
al cambio di unità.

- **Distanze**: `runAmount(run, units = appUnits())` scrive con
  `planDistance` (al decimo, sotto il km in metri); `runTitle` lo stesso.
  Chi ha già `units` lo passa (`tableOfPlan`, `adapt`); i componenti che
  ora non lo leggono (`RunnerStep`, `RunDayEditor`, `GymDrawGuide`,
  `GymPlanWizard` nei punti dei piani) chiamano `useUnits()`.
- **Stepper delle distanze** in miglia con `steppedPlanDistance` (S3); il
  passo parte dal **numero mostrato**, non dai metri: oggi da 12 000 m
  (7,46 mi, scritto «7.5») il primo «+» darebbe ancora «7.5»
  (`planUnits.ts:57-78`, `floor(7,46 / 0,5) + 1 = 15` → 7,5 mi). Si
  corregge nell'helper (`planUnits.ts` è di TASK-539, chiuso: libero).
- **Ritmi**: un helper nuovo in `runPace.ts`, `paceText(secondsPerKm,
  units)` → «5:30/km», «8:51/mi» (`perUnitS` + `paceUnit`), e lo stepper
  del ritmo in min/mi coi passi di S1, che torna a secondi al km interi.
- **Testi**: le chiavi con «/km» scritto dentro diventano chiavi con
  `{pace}` che porta già la sua unità (S4); in km si leggono come oggi.
- Le notifiche già programmate (`planReminder.ts`) restano col testo del
  momento in cui sono state messe; alla prossima programmazione seguono le
  unità. Nessun lavoro in più.

## Scelte di prodotto

Una alla volta all'utente, ognuna con la sua proposta.

- **S1 — Il ritmo in miglia.** Proposta: con le miglia ogni ritmo è in
  min/mi **al secondo** («8:51/mi»), come già scrivono le schermate della
  corsa. Il ritmo dei 10 km scelto nello stepper si muove di **5 s/mi**
  (8:50, 8:55, 9:00…) e si mostra sui 5 secondi, dove compare (stepper,
  «Your paces», proposta di fine ciclo); si salva come i secondi al km
  interi più vicini (lo scarto è sotto il secondo al miglio). I ritmi
  calcolati (lenta, lungo, ripetute) e la casella «PACE» di oggi restano al
  secondo. *Risposta (utente, 2026-12-05)*: sì, come proposto.
- **S2 — I «10 km» del ritmo di riferimento.** Proposta: restano «10 km»
  come nome della gara, cambia solo l'unità del ritmo. In alternativa:
  scrivere la distanza nelle unità di «Settings». *Risposta (utente,
  2026-12-05)*: **«Scrivere 6.2 mi»**. Quindi con le miglia «Your pace
  over 6.2 mi», «6.2 mi in {time}», «… over 6.2 mi»: i testi prendono
  `{race}` = `planDistance(10000)` («10 km», «6.2 mi», «6,2 mi» con la
  virgola nelle altre lingue); il tempo resta quello dei 10 km. I testi in
  S4.
- **S3 — I passi in miglia.** Proposta: il lungo di oggi (oggi 1 km) e la
  corsa del giorno (oggi 500 m) si muovono di **0,5 mi**; distanze scritte
  al decimo («7.5 mi»). Le ripetute restano **in metri** (200, 400, 800,
  1000 m), come in pista anche negli Stati Uniti. La crescita settimanale
  del piano resta 1 km (contratto): con le miglia si legge al decimo
  («7.5 · 8.1 · 8.7 mi»). *Risposta (utente, 2026-12-05)*: sì, come
  proposto.
- **S4 — I testi nuovi e cambiati** (cinque lingue). Proposta: le chiavi
  vecchie si sostituiscono **al loro posto** nelle tabelle; `{race}` è la
  distanza della gara di riferimento (S2); `{pace}` porta la sua unità
  («5:30/km», «8:51/mi»); gli scarti della spiegazione in miglia sono gli
  stessi convertiti al secondo (+1:45, +2:01, −0:40) e la crescita «0.6
  mi». Con i km si legge come oggi, salvo tre ritocchi voluti per avere
  `{race}`: de «dein 10-km-Tempo» → «dein Tempo auf 10 km», it «il tuo
  ritmo dei 10 km» → «sui 10 km», es «tu ritmo de 10 km» → «en 10 km».

  | en (chiave) | it | de | fr | es |
  |---|---|---|---|---|
  | Your pace over {race} | Il tuo ritmo sui {race} | Dein Tempo auf {race} | Ton allure sur {race} | Tu ritmo en {race} |
  | {race} in {time} | {race} in {time} | {race} in {time} | {race} en {time} | {race} en {time} |
  | Your runs say {pace} over {race}: update the paces? | Le tue corse dicono {pace} sui {race}: aggiorno i ritmi? | Deine Läufe sagen {pace} auf {race}: Tempos aktualisieren? | Tes courses disent {pace} sur {race} : je mets à jour les allures ? | Tus carreras dicen {pace} en {race}: ¿actualizo los ritmos? |
  | From your {pace} over {race} and your long run of {long}. | Dal tuo {pace} sui {race} e dal tuo lungo di {long}. | Aus deinem {pace} auf {race} und deinem langen Lauf von {long}. | D'après ton {pace} sur {race} et ta sortie longue de {long}. | A partir de tu {pace} en {race} y tu tirada larga de {long}. |
  | at {pace} | a {pace} | mit {pace} | à {pace} | a {pace} |
  | Easy: your pace over {race} + {easy}. Long: + {long}. Intervals of 400 m: − {intervals}. The long run starts from yours and grows {step} a week; the easy run is about half of it. | Lenta: il tuo ritmo sui {race} + {easy}. Lungo: + {long}. Ripetute da 400 m: − {intervals}. Il lungo parte dal tuo e cresce di {step} a settimana; la lenta è circa metà del lungo. | Locker: dein Tempo auf {race} + {easy}. Lang: + {long}. Intervalle über 400 m: − {intervals}. Der lange Lauf beginnt bei deinem und wächst {step} pro Woche; der lockere ist etwa halb so lang. | Lente : ton allure sur {race} + {easy}. Longue : + {long}. Fractionné de 400 m : − {intervals}. La sortie longue part de la tienne et grandit de {step} par semaine ; la lente en fait environ la moitié. | Suave: tu ritmo en {race} + {easy}. Larga: + {long}. Series de 400 m: − {intervals}. La tirada larga parte de la tuya y crece {step} por semana; la suave es más o menos la mitad. |
  | **minutes per mile** *(nuova, accanto a «minutes per km»)* | minuti al miglio | Minuten pro Meile | minutes au mile | minutos por milla |
  | **more miles, slowly** *(nuova, accanto a «more km, slowly»)* | più miglia, piano | mehr Meilen, langsam | plus de miles, doucement | más millas, despacio |

  Chiavi sostituite: «Your pace over 10 km», «10 km in {time}», «Your runs
  say {pace}/km over 10 km: update the paces?», «From your {pace}/km over
  10 km and your long run of {long}.», «at {pace}/km», «Easy: your pace
  over 10 km + 1:05. …». Senza chiave: «/km» → «/mi», «km» → «mi» negli
  stepper e nei bottoni «minutes / km» (simboli, uguali in ogni lingua).
  *Risposta (utente, 2026-12-05)*: sì, come in anteprima.
- **S5 — La porta «Running»** (`SportsDoor.tsx:161`, «Toward 5, 10, 21 or
  42 km»; emersa da S2). Proposta: con le miglia una chiave nuova accanto a
  quella in km, col punto in mezzo per non confondere le virgole decimali;
  con i km resta com'è. Le porte a piedi e in bici restano fuori.

  | en (chiave) | it | de | fr | es |
  |---|---|---|---|---|
  | **Toward 3.1 · 6.2 · 13.1 · 26.2 mi** *(nuova)* | Verso 3,1 · 6,2 · 13,1 · 26,2 mi | Richtung 3,1 · 6,2 · 13,1 · 26,2 mi | Vers 3,1 · 6,2 · 13,1 · 26,2 mi | Hacia 3,1 · 6,2 · 13,1 · 26,2 mi |

  *Risposta (utente, 2026-12-05)*: sì, come proposto.

## Cosa fare

Due parti di codice, una PR ciascuna, dopo il via del Coordinatore sulla
lista dei file.

1. **A — Distanze delle corse** (punti 1–4): `runAmount` e `runTitle` con
   le unità, stepper del lungo e della corsa in miglia (S3), «km» → «mi»
   nei bottoni, il `{long}` della frase di «Your paces», la correzione del
   passo in `planUnits.ts`. Nessuna tabella delle lingue: può partire
   subito.
2. **B — Ritmi e testi** (punti 5–12): `paceText` e lo stepper in min/mi
   (S1), la casella «PACE», «Your paces» e la sua nota, la spiegazione, i
   «10 km» come `{race}` (S2), le chiavi di S4, la porta «Running» (S5). Tocca le quattro tabelle: parte al turno i18n del Coordinatore, dopo
   A (B riusa `useUnits()` già messo da A negli stessi file).

## Criteri di accettazione

- [ ] Con le miglia: la carta di oggi dice «Easy run · 3.7 mi», «PACE
      10:36/mi» (5:30/km sui 10 km), «Go to the run · 3.7 mi»; la tabella del piano, «Next
      workout», «Com'è andata?» e il Feed scrivono le corse in mi.
- [ ] Con le miglia, nel passo del corridore: lo stepper del ritmo legge
      «8:50/mi», «8:55/mi» a ogni tocco; quello del lungo «7.5 mi», «8
      mi»; il piano salvato ha `pace_10k_s` intero in s/km e `long_m` in
      metri, nei limiti del server.
- [ ] Con le miglia, «Your paces»: ritmi in min/mi, «minutes per mile», la
      spiegazione con +1:45 / +2:01 / −0:40 e «0.6 mi».
- [ ] Con le miglia: «Your pace over 6.2 mi», «6.2 mi in 55 minutes» (in
      italiano «Il tuo ritmo sui 6,2 mi»); la porta «Running» dice «Toward
      3.1 · 6.2 · 13.1 · 26.2 mi».
- [ ] Con i km ogni schermata è identica a oggi, al carattere (test che lo
      confrontano), salvo i tre ritocchi di S4 in de, it, es.
- [ ] Le ripetute restano in metri con entrambe le unità.
- [ ] Cambiando unità in «Settings» con la guida aperta, la carta di oggi
      si ridisegna (`useUnits`).
- [ ] `tables.test.ts` verde (cinque lingue complete); test toccati e `tsc`
      verdi in locale, suite intera in CI.

## File toccati

**Parte 0** (questo branch): `docs/tasks/TASK-560.md` (nuovo).

**Chiusura** (branch `docs/TASK-560-closing`, senza PR):
`docs/tasks/TASK-560.md`, `docs/archive/COMPLETATI.md`, `docs/STATUS.md`
(una riga in «Prossimo passo»), `docs/UI.md` («Units», «Con le miglia»).

**A — distanze delle corse**:
```
apps/mobile/src/gym/runDay.ts
apps/mobile/src/gym/runDay.test.ts              (nuovo)
apps/mobile/src/gym/planUnits.ts
apps/mobile/src/gym/planUnits.test.tsx
apps/mobile/src/gym/RunnerStep.tsx
apps/mobile/src/gym/RunDayEditor.tsx
apps/mobile/src/gym/RunDayEditor.test.tsx       (nuovo)
apps/mobile/src/gym/GymPlanWizard.tsx
apps/mobile/src/gym/GymDrawGuide.tsx
apps/mobile/src/gym/GymDrawGuideToday.test.tsx
apps/mobile/src/gym/tableOfPlan.ts
apps/mobile/src/gym/tableOfPlan.test.ts
apps/mobile/src/gym/adapt.ts
apps/mobile/src/gym/adapt.test.ts
```

**B — ritmi** (al turno i18n):
```
apps/mobile/src/gym/runPace.ts
apps/mobile/src/gym/runPace.test.ts
apps/mobile/src/gym/runDay.ts                   (la riga «more miles, slowly»)
apps/mobile/src/gym/RunnerStep.tsx
apps/mobile/src/gym/RunnerStep.test.tsx         (nuovo)
apps/mobile/src/gym/RunDayEditor.tsx
apps/mobile/src/gym/RunDayEditor.test.tsx
apps/mobile/src/gym/GymPlanWizard.tsx
apps/mobile/src/gym/GymDrawGuide.tsx
apps/mobile/src/gym/GymDrawGuideToday.test.tsx
apps/mobile/src/gym/SportsDoor.tsx              (S5)
apps/mobile/src/gym/SportsDoor.test.tsx
apps/mobile/src/i18n/it.ts
apps/mobile/src/i18n/de.ts
apps/mobile/src/i18n/fr.ts
apps/mobile/src/i18n/es.ts
```

## Fuori scope

- Cambiare il contratto o i piani salvati (ritmi in s/mi, distanze in
  miglia, crescita di mezzo miglio a settimana): resta in metri e s/km.
- La salita in piedi con le miglia (regola dell'app: resta in metri).
- Le righe delle altre porte di `SportsDoor.tsx` («Toward 10, 15, 20, 30
  km» a piedi, «toward 30–150 km» in bici): non sono piani di corsa
  (scelta S5); eventualmente un seguito a parte.
- La distanza che «Go to the run» passa a «Draw» (`chooseDrawDistance`, in
  metri): «Draw» la mostra già nelle sue unità.
- Le soglie interne dei ritmi (`runPace.ts`: 5 s/km per proporre ritmi
  nuovi, corse sotto 3 km ignorate): non si vedono.

## Diario

- 2026-12-05 — parte 0: nessun lavoro esistente (`gh pr list --search
  TASK-560`, `git worktree list`, branch remoti); 12 punti verificati su
  `5bd9c5b3`; trovato in più il primo «+» muto di `steppedPlanDistance`
  in miglia. Nessuna PR aperta tocca i file di gym; le quattro tabelle
  sono in #2011, #2008, #1982. Ramo mandato al Coordinatore (fork 4).
- 2026-12-05 — scelte S1–S5 all'utente, una alla volta: S1, S3, S4, S5 come
  proposte; S2 «Scrivere 6.2 mi» (i 10 km diventano `{race}`, da cui S5 e i
  testi di S4 col `{race}`). Lista dei file definitiva al Coordinatore; si
  aspetta il suo via.
- 2026-12-05 — Coordinatore: ordine A poi B, nessun ADR; la B chiede prima
  «i18n: tocca a me?». TASK-541 A (accessibilità) ha la precedenza su
  `RunnerStep.tsx`, `RunDayEditor.tsx`, `GymPlanWizard.tsx`: la A di 560 li
  tocca solo dopo il suo «541 A in main»; gli altri file della A possono
  partire prima, col via sulla lista.
- 2026-12-05 — A: via del Coordinatore sulla lista e sì dell'utente («Sì,
  parti ora»). Prima metà in bozza #2022, poi, dopo «541 A in main»
  (#2021), i tre file in comune; #2022 «pronta» 15594ceb, in `main`
  (113d7fde). I 14 file della lista, nessuno in più.
- 2026-12-05 — B: turno i18n dal Coordinatore; #2043 «pronta» a664478e, in
  `main` (bb1bbe8f). I 16 file della lista, nessuno in più; nelle tabelle 6
  chiavi sostituite al loro posto e 3 nuove accanto alle sorelle.

## Esito

Fatto il 2026-12-05 (A #2022, B #2043). Con le miglia in «Settings» i piani
di corsa scrivono le corse in mi al decimo (titoli, carta di oggi, tabella,
«Next workout», «Com'è andata?», notifica, Feed), il lungo e la corsa del
giorno si muovono di mezzo miglio, i ritmi sono in min/mi al secondo, il
ritmo dei 10 km è «sui 6,2 mi» a passi di 5 s/mi, la spiegazione dei ritmi
dice +1:45 / +2:01 / −0:40 e «0,6 mi», la porta «Running» dice «Toward 3.1 ·
6.2 · 13.1 · 26.2 mi». Con i km tutto come prima, salvo i tre ritocchi di S4
(de, it, es). Il piano salvato resta in metri e secondi al km; le ripetute
restano in metri. Nessun ADR (Coordinatore). Corretto anche il primo «+»
muto dello stepper in miglia (`steppedPlanDistance` parte dal numero
mostrato).

**Cosa resta** (l'utente): con l'OTA 37 (la chiede il Coordinatore), sul
telefono con «Units» su «Miles»: un piano con la corsa, il passo del
corridore («Il tuo ritmo sui 6,2 mi», 8:50/mi, il «+» a 8:55, il lungo a
7,5 → 8 mi), «I tuoi ritmi» in min/mi, la carta di oggi in «Draw» («3,4 mi»,
il ritmo in /mi); poi «Units» su «Kilometres» e tutto torna in km.
