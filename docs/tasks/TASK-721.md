# TASK-721 — Le macchine il cui peso aiuta: trazioni e dip assistiti

**Stato**: codice in #2591; aspetta il prossimo OTA
**ADR**: precisazione di ADR-0392 · **Dimensione**: S · **Migrazione,
server, motore, nativo, privacy**: niente

## Che cosa era sbagliato

Su `assisted_pull_up` e `assisted_dip` più peso è più aiuto, quindi più
facile. La #2573 ha corretto i record, «Try …» e il Coach; restavano i piani,
«History», il totale sollevato e la serie migliore.

## Scelte (dell'agente su delega dell'utente, col Coordinatore)

- **Un piano che cresce a chili** toglie aiuto a ogni passo, e si ferma
  all'ultimo: senza aiuto è un altro esercizio. Vale anche per i piani già in
  uso. Il conto sta solo in `gym/program.ts`.
- **«History»**: solo gli allenamenti, senza massimale, grafico, record e
  frecce.
- **Il totale sollevato** non conta l'aiuto; con sole serie assistite la riga
  dei chili non c'è. **La serie migliore** è quella con meno aiuto, poi con
  più ripetizioni.
- L'elenco delle macchine e dei posti è in `gym/weightHelps.ts`.

## Resta

- Server: `gym_history.py` segna ancora come record chi usa più aiuto; l'app
  non lo mostra.
- La didascalia delle settimane nella guida del piano («+2.5 kg») è di tutta
  la scheda.

## Prove

`gym/weightHelps.test.ts`, aggiunte a `gym/program.test.ts` e
`gym/ExerciseHistoryPage.test.tsx`.

## Da provare sul telefono (dopo l'OTA)

Un piano «More weight each week» con trazioni assistite: la seconda settimana
ha meno chili della prima. In «History» di quell'esercizio ci sono solo gli
allenamenti.
