# TASK-619 — Sagoma muscoli più divisa: la schiena in cinque, una forma per muscolo

**Stato**: Done
**Fase**: app · **Branch**: `feat/TASK-619-muscle-body-split` · **ADR**: ADR-0475 · **PR**: #2312 (A), #2344 (B)

## Obiettivo

La sagoma accanto all'omino della palestra distingue davvero i muscoli: la
schiena in cinque zone (alta, interna, esterna, bassa, deltoidi
posteriori) e ogni muscolo con una forma sua, così trazioni, pulley,
scrollate e stacco non accendono più la stessa zona.

## Contesto

- Richiesta dell'utente 2026-12-16: «Più suddivisione muscoli nella
  schiena, ad esempio alta bassa interna esterna… deve differenziarsi per
  ogni muscolo».
- Proposta A accettata dall'utente lo stesso giorno («Sì, A»).
- Parte da TASK-465 (ADR-0376): sagoma fatta di `View`, tabella esercizio
  → muscoli nell'app, nomi in cinque lingue in `muscles.ts`.
- La scheda «Questa settimana» (TASK-490 B) disegna le stesse zone.

## Cosa fare

1. `muscles.ts`: da 17 a 22 muscoli. Nuovi `upper_chest`, `front_delts`,
   `mid_back`, `hip_flexors`, `soleus`; `shoulders` diventa i deltoidi
   laterali, `traps` i trapezi superiori. Nomi in cinque lingue.
2. Tabella esercizio → muscoli rifatta sulle zone nuove (es. pulley =
   schiena centrale, lat machine = dorsali, scrollate = trapezi
   superiori, panca inclinata = petto alto, calf raise seduto = soleo).
3. `MuscleMap.tsx`: ogni zona con una forma propria; `Shape` con una
   rotazione facoltativa; `both()` e `placeShape()` esportati.
4. `WeekBodyCard.tsx` usa `both()`/`placeShape()` di `MuscleMap`.
5. Screenshot e nomi nuovi all'utente in cinque colonne prima della PR
   «pronta».

## Criteri di accettazione

- [ ] Ogni esercizio del catalogo ha almeno un muscolo principale e nessun
      muscolo sconosciuto (`muscles.test.ts`).
- [ ] Ogni muscolo è il principale di almeno un esercizio e ha il suo lato.
- [ ] Le cinque zone della schiena sono il primo muscolo di esercizi
      diversi (lat machine, pulley, scrollate, hyperextension, alzate
      posteriori).
- [ ] Ogni zona sta dentro il riquadro del corpo.
- [ ] Nessun colore scritto a mano.
- [x] Nomi nuovi approvati dall'utente nelle cinque lingue («approvo», 2026-12-16).
- [ ] Un allenamento salvato prima si legge con le zone nuove (le 17 chiavi restano).

## File toccati

```
apps/mobile/src/gym/muscles.ts
apps/mobile/src/gym/muscles.test.ts
apps/mobile/src/gym/MuscleMap.tsx
apps/mobile/src/gym/MuscleMap.test.tsx
apps/mobile/src/trainingmode/WeekBodyCard.tsx
apps/mobile/src/trainingmode/WeekBodyCard.test.tsx
apps/mobile/src/trainingmode/weekBody.test.ts
```

## Fuori scope

- `moves.ts`, `ExerciseFigure.tsx`: appartengono a TASK-618.
- Dentato anteriore: escluso, non è il principale di nessun esercizio.
- Gluteo medio come zona a sé: lo copre già «Abduttori».

## Note

- La % di corpo allenato della scheda settimanale ora è la media su 22
  muscoli invece di 17: a parità di serie scende un po'.
- Solo app, nessuna dipendenza nuova: esce con un OTA.

## Parte B — un'animazione per ogni esercizio (2026-12-16)

Richiesta dell'utente: «sì, poi fai le animazioni doppie»; pagina di prova
approvata: «Sì, vanno bene». Branch `feat/TASK-619-b-move-variants`, PR
#2344, in main il 2026-12-21 (0563555b).

- 18 mosse proprie in `gym/moveVariants.ts`; le 11 macchine di TASK-618
  (#2316) restano sue; la prima di ogni famiglia tiene `MOVES`.
- `bend()` e `BONES` in `gym/bend.ts`, riesportati da `moves.ts` (evita un
  giro di import). `overhead_press` col bilanciere.
- Test: nessun esercizio senza mossa, nessuna coppia di esercizi con la
  stessa mossa.

File toccati (parte B):

```
apps/mobile/src/gym/bend.ts               (nuovo)
apps/mobile/src/gym/moveVariants.ts       (nuovo)
apps/mobile/src/gym/moveVariants.test.ts  (nuovo)
apps/mobile/src/gym/moves.ts
```

## Esito

Fatto. A (#2312): 22 muscoli, la schiena in cinque, una forma per
muscolo; uscita con l'OTA 45. B (#2344, 0563555b, 2026-12-21): 18 esercizi
con la mossa loro, foto e video al simulatore visti dall'utente («Sì, vai»,
`out/TASK-619/b/`). Resta: la prova sul telefono dell'utente dopo l'OTA
che porta B (Coordinatore, col sì dell'utente).
