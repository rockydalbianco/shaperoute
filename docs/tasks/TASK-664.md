# TASK-664 — «New best» e «vs last time» a fine allenamento

**Stato**: codice pronto in #2541, acceso solo nell'app di prova; restano
la prova dell'utente e l'accensione per tutti
**Fase**: A le righe dei record · A2 «vs last {plan}» · B accensione
**Branch**: `feat/TASK-664-new-best` · questo file su
`docs/delega-2026-12-25`, senza PR (lotto del Coordinatore)
**ADR**: precisazione di ADR-0392 · **Dimensione**: S · **Migrazione,
server, motore, nativo, privacy**: niente

## Da dove viene

Studi del 2026-12-22, giro 12-22f voce 1 e giro 12-22g («vs last time», parte
A2; utente: «Sì, aggiungila»). Avviato il 2026-12-25 su delega dell'utente
(«prendi le decisioni», due ore da soli): le scelte aperte della parte 0 le
ha prese l'agente, l'utente le giudica nell'app di prova.

## Che cosa vede l'utente

- A fine allenamento, sopra il riepilogo, un riquadro «🏆 New best» con una
  riga per ogni esercizio in cui ha battuto un suo record: «Bench press ·
  Heaviest 65 kg × 6», «Squat · Estimated max 110 kg», «Overhead press ·
  Most reps at 40 kg ×9». I nomi sono quelli dello storico.
- Se l'allenamento segue una scheda già fatta nelle ultime quattro
  settimane, sotto i totali: «vs last Push: +320 kg · 4 min faster».

## Scelte (decise dall'agente su delega dell'utente)

| # | Domanda | Scelta |
|---|---|---|
| D1 | Quali record contano | Quelli che lo storico ha già: peso più alto, massimale stimato, più ripetizioni a un peso; a corpo libero le ripetizioni, a tempo la durata, cardio la distanza o la durata. **Una riga per esercizio**, la più importante, al più cinque |
| D2 | La prima volta | Non è un record: non si festeggia |
| D3 | Le serie di riscaldamento | Fuori dal conto, oggi e prima (ADR-0484) |
| D4 | Suono, vibrazione, festa | No: una riga |
| D5 | Nel post | No: la riga è per chi si allena |
| D6 | «vs last»: anche il tempo | Sì, kg e minuti; mai rosso, mai «peggio»: solo il numero |
| D7 | Da dove viene l'ultima volta | Da quello che la fine chiede già all'API per «Next time» (ultimi 28 giorni): nessuna richiesta in più |
| D8 | «Più ripetizioni» | Al peso più alto di oggi, non a quelli leggeri; solo se tutto lo storico dell'esercizio è sul telefono |
| D9 | Un valore che si legge uguale | Non è un record |
| D10 | Quale «ultima volta» | L'ultimo allenamento della stessa scheda con **più di metà** degli esercizi in comune: i giorni di un programma hanno una chiave sola, e «Push» non si confronta con «Gambe». Contano anche gli allenamenti ancora sul telefono; se una delle ultime settimane non è arrivata, nessun confronto |
| D11 | Le macchine il cui peso aiuta (trazioni e dip assistiti) | Nessun record: lì più peso è più facile, come in classifica |

## Testi (dell'agente su delega dell'utente: da confermare nella prova)

| en | it | de | fr | es |
|---|---|---|---|---|
| New best / New bests | Nuovo record / Nuovi record | Neue Bestleistung / Neue Bestleistungen | Nouveau record / Nouveaux records | Nuevo récord / Nuevos récords |
| Most reps at {load} | Più ripetizioni a {load} | Meiste Wiederholungen mit {load} | Plus de répétitions à {load} | Más repeticiones con {load} |
| vs last {plan}: {changes} | {plan}, rispetto all'ultima volta: {changes} | {plan}, verglichen mit dem letzten Mal: {changes} | {plan}, par rapport à la dernière fois : {changes} | {plan}, respecto a la última vez: {changes} |
| {count} min faster | {count} min in meno | {count} min schneller | {count} min de moins | {count} min menos |
| {count} min slower | {count} min in più | {count} min langsamer | {count} min de plus | {count} min más |

## File toccati

`gym/newBest.ts`, `gym/NewBestCard.tsx`, `gym/versusLast.ts`,
`gym/newBestOn.ts` (nuovi), `gym/GymEnd.tsx`, `gym/GymEndSummary.tsx`,
`gym/gymHistoryCache.ts`, `coach/useNextTime.ts` (diviso in due, le stesse
richieste di prima), i18n.

## Prove

`gym/newBest.test.ts`, `gym/versusLast.test.ts`, `gym/NewBestCard.test.tsx`
(la fine dell'allenamento, acceso e spento), `gym/GymEndCoach.test.tsx` (una
richiesta sola per «Next time» e «vs last»), `gym/newBestOn.test.ts`. Non girate su questo Mac (memoria finita quel giorno): le fa la CI.

## Seconda lettura

Il 2026-12-25, col codice già in `main` e la CI verde, un lettore indipendente
ha riletto la funzione. Corretto in #2573, in `main` dal 2026-12-26:

- sulle macchine il cui peso aiuta un allenamento più facile era detto
  «New best»;
- con «New best» acceso e «Recent» spento, l'allenamento mandato non entrava
  negli storici tenuti, e lo stesso record si sarebbe detto due volte: ora
  entra con uno dei due interruttori;
- la stessa serie rifatta poteva leggersi come un massimale migliore, per
  l'arrotondamento dell'API (72,57 kg × 8 in libbre);
- «vs last» poteva saltare l'ultimo allenamento, se non era arrivato
  dall'API o se aspettava ancora sul telefono;
- i minuti erano la differenza di due numeri arrotondati: due secondi
  potevano leggersi «1 min faster»;
- due giorni dello stesso programma con metà degli esercizi uguali si
  confrontavano.

Resta: «vs last» riconosce il giorno di un programma dagli esercizi, quindi
dopo un allenamento interrotto a metà può nominare quello di prima.

Sulle due macchine assistite, in #2591: un piano che cresce a chili
toglie aiuto invece di aggiungerne (mai sotto l'ultimo passo), e «History»
mostra solo gli allenamenti, senza massimale, record e frecce. **Per tutti.**

## Da provare nell'app di prova

Un allenamento con un esercizio già fatto e un peso (o una ripetizione) in più:
a fine allenamento il riquadro «Nuovo record». Correggendo la serie la riga
cambia. Con una scheda già fatta nelle ultime quattro settimane, sotto i
totali c'è il confronto con l'ultima volta.
