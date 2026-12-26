# TASK-653 — «Recent» in cima a «+ Exercise»

**Stato**: codice pronto in #2536, acceso solo nell'app di prova; restano
la prova dell'utente e l'accensione per tutti
**Fase**: A la fila · B accensione
**Branch**: `feat/TASK-653-recent-exercises` · questo file su
`docs/delega-2026-12-25`, senza PR (lotto del Coordinatore)
**ADR**: precisazione di ADR-0392 · **Dimensione**: S · **Migrazione,
server, motore, nativo, privacy**: niente

## Da dove viene

Studio del 2026-12-22, giro 12-22c voce 2: chi si allena senza scheda fa
quasi sempre gli stessi 10–15 esercizi e ogni volta li cerca nel catalogo.
Avviato il 2026-12-25 su delega dell'utente: le scelte aperte della parte 0 le
ha prese l'agente, l'utente le giudica nell'app di prova.

## Che cosa vede l'utente

Aprendo «+ Exercise», prima dei gruppi muscolari, una fila «Recent» che
scorre di lato: gli esercizi delle ultime quattro settimane, con la figura; un
tocco e l'esercizio è aggiunto. Scrivendo o aprendo un gruppo la fila non c'è.

## Scelte (decise dall'agente su delega dell'utente)

| # | Domanda | Scelta |
|---|---|---|
| D1 | L'ordine | I più frequenti prima; a parità, il più recente |
| D2 | Quanti e di quando | Al più 12, delle ultime quattro settimane |
| D3 | Gli esercizi scritti dall'utente | Sì, anche quelli |
| D4 | Da dove vengono i dati | Da quello che è già sul telefono: lo storico tenuto e gli allenamenti da mandare; niente server |
| D5 | L'allenamento appena mandato | Entra nello storico tenuto quando l'API lo accetta: senza, l'esercizio fatto ieri per la prima volta non ci sarebbe |
| D6 | Un esercizio mandato senza rete, che il telefono non aveva mai letto | Entra nella fila, ma «History» non lo mostra come storico: sarebbe solo una parte |
| D7 | Le serie di riscaldamento | Da sole non fanno contare l'esercizio |
| D8 | Nella classifica | Solo gli esercizi che ne hanno una |
| D9 | Le figure | Ferme: sotto si muovono già quelle dei gruppi |
| D10 | Un allenamento eliminato | Esce anche dagli storici tenuti sul telefono, quando l'API ha detto sì; gli altri allenamenti restano |

## Testi (dell'agente su delega dell'utente: da confermare nella prova)

| en | it | de | fr | es |
|---|---|---|---|---|
| Recent | Recenti | Zuletzt gemacht | Récents | Recientes |

## File toccati

`gym/recentExercises.ts`, `gym/RecentExercisesRow.tsx`,
`gym/recentExercisesOn.ts` (nuovi), `gym/ExercisePicker.tsx`,
`gym/Leaderboard.tsx`, `gym/gymHistoryCache.ts`, `gym/useGymOutbox.ts`, i18n,
`tabs/TabSwipeOwners.test.ts` (la fila nella lista di quelle che scorrono).

In tedesco la parola del diario è «Zuletzt gegessen» (mangiato): per questo il
testo ha una chiave sua, `Recent@@exercises`.

## Prove

`gym/recentExercises.test.ts`, `gym/gymHistoryCache.test.ts` (l'allenamento
appena mandato, gli storici parziali, il massimo tenuto),
`gym/useGymOutbox.test.tsx` (acceso e spento), `gym/RecentExercisesRow.test.tsx`,
`gym/recentExercisesOn.test.ts`. Non girate su questo Mac (memoria finita quel giorno): le fa la CI.

## Seconda lettura

Il 2026-12-25, col codice già in `main` e la CI verde, un lettore indipendente
ha riletto la funzione. Corretto in #2573, in `main` dal 2026-12-26:

- un allenamento eliminato restava negli storici tenuti: i suoi esercizi in
  «Recent» per quattro settimane, i suoi numeri in «Last time» senza rete
  (`dropWorkout`; questo **per tutti**, non dietro un interruttore);
- un esercizio dell'utente scritto con un altro tipo (prima ripetizioni, poi
  tempo) tornava al tipo di prima una volta mandato;
- i nomi avevano due righe e circa uno su sette era tagliato: ora tre, come
  nella griglia, e il riquadro è un po' più largo.

## Da provare nell'app di prova

In palestra «+ Esercizio»: sopra i gruppi la fila «Recenti»; un tocco
aggiunge. Servono allenamenti delle ultime quattro settimane fatti con questo
telefono; un esercizio nuovo entra nella fila appena salvato l'allenamento.
