# TASK-640 — «For reps»: il massimale detto in ripetizioni

**Stato**: codice pronto in #2531, acceso solo nell'app di prova; restano
la prova dell'utente e l'accensione per tutti
**Fase**: A la tabella · B accensione
**Branch**: `feat/TASK-640-rep-table` · questo file su
`docs/delega-2026-12-25`, senza PR (lotto del Coordinatore)
**ADR**: precisazione di ADR-0392 · **Dimensione**: S · **Migrazione,
server, motore, nativo, privacy**: niente

## Da dove viene

Studio del 2026-12-21 bis, voce 5 («Percentages of the max»); utente: «Sì,
tutte e 5». Nota di ripartenza `TASK-640-PARTE-0.md` (note di Pompo). Avviato
il 2026-12-25 su delega dell'utente: la domanda aperta l'ha chiusa l'agente,
l'utente la giudica nell'app di prova.

## Che cosa vede l'utente

Nello storico di un esercizio col peso, sotto il massimale stimato, «For
reps»: sei riquadri con quanto vale quel massimale a 1, 3, 5, 8, 10 e 12
ripetizioni, coi pesi arrotondati a quelli che si caricano davvero. Un tocco
e i riquadri mostrano la percentuale; un altro e tornano i pesi. Sotto:
«Estimated from your sets. Not a test.».

## Scelte (decise dall'agente su delega dell'utente)

| # | Domanda | Scelta |
|---|---|---|
| D1 | Solo il bilanciere o ogni esercizio con un peso | **Ogni esercizio con un peso** (era la domanda aperta) |
| D2 | Quale massimale | Lo stesso numero scritto sopra, l'ultimo stimato: tabella e numero non si contraddicono |
| D3 | Fin dove | 12 ripetizioni, il limite della stima (`MAX_ESTIMATED_REPS`) |
| D4 | Consigli | Nessuno: solo numeri |
| D5 | Il passo dei pesi | Quello dell'utente (2,5 kg o 5 lb); sotto i 40 kg (80 lb) 0,5 kg o 1 lb, altrimenti più righe sarebbero uguali; mai per il bilanciere, che non ha dischi più piccoli |
| D6 | Una ripetizione | È il massimale stesso, non arrotondato: arrotondato potrebbe leggersi più del numero scritto sopra |
| D7 | Se l'ultimo allenamento ha solo serie lunghe | Nessuna tabella: quel punto non è una stima |
| D8 | Il riscaldamento | Le serie di riscaldamento di un allenamento non ancora mandato non fanno più punti né record: come già fa l'API |
| D9 | Le macchine il cui peso aiuta (trazioni e dip assistiti) | Nessuna tabella: lì più ripetizioni chiedono più peso, e si leggerebbe al contrario |

## Testi (dell'agente su delega dell'utente: da confermare nella prova)

| en | it | de | fr | es |
|---|---|---|---|---|
| For reps | Per ripetizioni | Nach Wiederholungen | Par nombre de répétitions | Por repeticiones |
| Estimated from your sets. Not a test. | Stimato dalle tue serie. Non è un test. | Geschätzt aus deinen Sätzen. Kein Test. | Estimé à partir de tes séries. Ce n'est pas un test. | Estimado con tus series. No es una prueba. |

## File toccati

`gym/repTable.ts`, `gym/RepTableCard.tsx`, `gym/repTableOn.ts` (nuovi),
`gym/ExerciseHistoryPage.tsx` (una riga), `gym/exerciseHistory.ts` (il
riscaldamento fuori dai conti), i18n.

## Prove

`gym/repTable.test.ts`: la serie che ha fatto il massimale torna alle sue
ripetizioni, con ogni peso fino a 200 kg e 400 lb; nessun peso sopra il
massimale, nessuno che cresce con le ripetizioni. `gym/RepTableCard.test.tsx`,
`gym/repTableOn.test.ts`, `gym/exerciseHistory.test.ts`. Non girate su questo Mac (memoria finita quel giorno): le fa la CI.

## Seconda lettura

Il 2026-12-25, col codice già in `main` e la CI verde, un lettore indipendente
ha riletto la funzione. Corretto in #2573, in `main` dal 2026-12-26:

- sulle macchine il cui peso aiuta la tabella si leggeva al contrario: non
  c'è più (`gym/weightHelps.ts`, le stesse due che non hanno classifica);
- i riquadri erano stretti e la parola tedesca «Wiederholungen» si spezzava:
  ora sono larghi come quelli dei record, due per riga;
- nella stessa correzione, **per tutti** e non dietro un interruttore: «Try …»
  sotto «Last time» consigliava più aiuto a chi aveva fatto tutte le
  ripetizioni su quelle due macchine (ora ne toglie un passo), e il Coach un
  peso più alto (ora lì non ne dà).

## Da provare nell'app di prova

In palestra, un esercizio col peso fatto almeno una volta → «Storico» → sotto
il grafico «Per ripetizioni»; toccare un riquadro.
