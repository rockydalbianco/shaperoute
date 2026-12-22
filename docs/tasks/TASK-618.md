# TASK-618 — Palestra: i macchinari disegnati negli esercizi

**Stato**: Done · 2026-12-22 · A (#2316) e B (#2350) in `main`, sul server (passo 53) e sui telefoni (OTA 48); provato dall'utente sull'iPhone
**Fase**: parte 0 + A · **Branch**: `feat/TASK-618-gym-machines`

## Obiettivo

Gli esercizi alle macchine e ai cavi mostrano l'omino sul suo macchinario
(telaio, sedile, leve, cavi, pacco pesi), le animazioni sono più leggibili
e la pectoral machine compare nei piani proposti per il petto.

Richiesta dell'utente del 2026-12-16: «per il petto manca ancora la
pectoral machine per esempio, migliora le animazioni degli esercizi ed
aggiungi i macchinari».

## Contesto da leggere

- `apps/mobile/src/gym/moves.ts` (TASK-411 parte E, ADR-0341)
- `apps/mobile/src/gym/ExerciseFigure.tsx`
- `apps/mobile/src/gym/proposal.ts` (giorno `CHEST`)

## Cosa si è trovato

- `pec_deck` è nel catalogo dal 2026-11-05 ma non nel giorno «Petto» dei
  piani proposti (`proposal.ts`).
- L'omino faceva tutte le macchine «a vuoto»: oggetti fissi come linee,
  molte macchine con il movimento di un peso libero (shoulder press alla
  macchina = lento in piedi, curl alla macchina = curl con manubri…).

## Cosa fare

1. Parte 0: prototipo prima/dopo in `out/TASK-618/` (pagina
   https://claude.ai/artifact/J99puJPziSSCPAviz6D95g) e sì dell'utente sui
   disegni e sul cambio del giorno «Petto».
2. Parte A (solo app, JS): `MachinePart` e `Move.machine` in `moves.ts`;
   nuovo `figureParts.ts` con le parti da disegnare per ogni fotogramma;
   `ExerciseFigure.tsx` le disegna con le View (niente react-native-svg).
3. `proposal.ts`: nel giorno «Petto» `dumbbell_fly` → `pec_deck` (solo col
   sì dell'utente).
4. Prova nel simulatore (turno dal Coordinatore), poi «pronta».

## Criteri di accettazione

- [ ] Ognuno dei 28 esercizi alle macchine e ai cavi ha il suo macchinario
      (`figureParts.test.ts`).
- [ ] Le parti restano nel riquadro; il pacco pesi sale con lo sforzo e
      torna giù; i cavi seguono la mano.
- [ ] `moves.test.ts` verde (ossa della stessa lunghezza, ogni movimento
      usato).
- [ ] Nessun colore a mano: le tinte vengono da `tokens.ts`.
- [ ] Nessun testo nuovo.

## File toccati

```
apps/mobile/src/gym/moves.ts
apps/mobile/src/gym/figureParts.ts        (nuovo)
apps/mobile/src/gym/figureParts.test.ts   (nuovo)
apps/mobile/src/gym/ExerciseFigure.tsx
apps/mobile/src/gym/proposal.ts
docs/tasks/TASK-618.md
```

## Fuori scope

- Esercizi nuovi nel catalogo (testi in cinque lingue, guide, muscoli,
  fixture dell'API): eventuale task a parte.
- `gym/muscles.ts` e `MuscleMap.tsx`: appartengono a TASK-619.
- Le schede con superserie e circuiti (TASK-613).

## Stato

- 2026-12-16: l'utente approva i disegni e il cambio del giorno «Petto»
  (`dumbbell_fly` → `pec_deck`): «Sì, tutto». Parte A = PR #2316 (bozza),
  aspetta il turno simulatore, poi «pronta».
- 2026-12-16: parte B (PR a parte, dopo 619 B): 11 macchine nuove nel
  catalogo. Nomi approvati dall'utente («Sì, approvo»):
  incline_chest_press_machine, smith_bench_press, assisted_dip (senza
  scala, come le trazioni assistite), pullover_machine,
  back_extension_machine, seated_leg_curl, hip_thrust_machine,
  cable_glute_kickback, lateral_raise_machine, cable_lateral_raise,
  torso_rotation_machine. Testi in `out/TASK-618/B_guides.py`. L'API
  rifiuta chiavi sconosciute: `gym_catalog.py` sul server prima dell'OTA.
- 2026-12-16: l'utente approva le guide delle 11 macchine in cinque lingue
  («Sì, approvo»), testo in `out/TASK-618/B_guides.py`.
- 2026-12-17: quattro turni al simulatore fermati per il carico del Mac
  (fino a 201 all'apertura di Expo Go). Decisione del Coordinatore: #2316
  passa «pronta» senza foto del simulatore, sulla base delle figure approvate
  in galleria (stessi dati di `moves.ts`/`figureParts.ts`); la prova vera la
  fa l'utente sull'app di prova dopo la prossima pubblicazione preview.
  Parte B pronta in locale (`feat/TASK-618-b-new-machines` 55cd0902):
  aspetta 619 B in main.
- 2026-12-17: foto al simulatore fatte (tema scuro, `out/TASK-618/shots/`);
  #2316 (parte A) unita in main. Parte B = PR #2350 (8d4469c0): 11 macchine
  con nomi, guide, figure, muscoli; niente classifica per `assisted_dip`
  (senza scala, come `assisted_pull_up`). Unione di prova con #2344
  (619 B) senza conflitti: entrano in qualsiasi ordine.

## Dove si riparte

1. #2350 in main (il Coordinatore la arma a CI verde).
2. Passo server 53: `gym_catalog.py` sul server (sì dell'utente). Prima del
   passo nessuna OTA con #2350: l'API rifiuta gli esercizi sconosciuti.
3. OTA (sì dell'utente), poi prova sul telefono: griglia Petto/Schiena, guida
   della pectoral machine, una delle 11 nuove salvata in un allenamento.
4. Chiusura: riga in COMPLETATI, task a Done (lotto docs del Coordinatore).

## Esito

Fatto il 2026-12-22. Prova dell'utente sull'iPhone, in modalità palestra:
le figure di «Petto» e «Schiena» mostrano le macchine, la guida della
pectoral machine si muove con la macchina e il pacco pesi, una delle
macchine nuove si aggiunge a un allenamento e l'allenamento si salva.
Risposta: «Sì, tutto ok». Nessun lavoro rimasto.
