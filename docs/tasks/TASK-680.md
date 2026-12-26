# TASK-680 — Messaggi fermi, e liste che senza rete sembrano vuote

**Stato**: codice pronto in #2544; resta l'OTA col sì dell'utente
**Branch**: `fix/TASK-680-lists-stay-fresh` · questo file su
`docs/delega-2026-12-25`, senza PR (lotto del Coordinatore)
**ADR**: nessuna (Coordinatore, 2026-12-23) · **Dimensione**: S ·
**Migrazione, server, motore, nativo, privacy**: niente

## Da dove viene

Difetto D3 dello studio del 2026-12-23 (`scan-2026-12-23/PROPOSTE.md`, note
di Pompo), letto nel codice riga per riga. Scelta dell'utente: «Sì, mettili
in coda tutti e sei». Avviato il 2026-12-25, quando l'utente ha chiesto di
andare avanti da soli per due ore («prendi le decisioni»).

## Che cosa vedeva l'utente

- riapriva MuW già su «Messages»: il numero rosso cresceva, la lista sotto
  restava quella vecchia finché non cambiava scheda;
- con la rete persa un attimo **tutte le conversazioni sparivano** e restava
  una riga di errore, senza «Try again»;
- in una palestra senza segnale «Workouts» sembrava senza allenamenti;
- nella ricerca, «People» prima di scrivere era una pagina bianca.

## Soluzione (decisa dall'agente su delega dell'utente)

- **Al ritorno nell'app** con «Messages» sullo schermo la lista si rilegge
  in silenzio, con le chat dei gruppi. Solo da «background»: il Centro di
  Controllo o l'avviso di una chiamata non chiedono niente in più. Il numero
  rosso si chiedeva già e si chiede ancora una volta sola.
- **Tirata giù**, la lista si rilegge come il Feed; la rotella va via quando
  hanno risposto le conversazioni e le chat, anche se male.
- **Una lettura che non riesce non toglie niente**: la lista resta, con il
  problema in una riga piccola sopra. Senza niente da mostrare: il problema
  e «Try again».
- **Si rileggono tutte le pagine già sullo schermo**, non solo la prima:
  quello che «Show more» aveva portato resta, coi numeri e le conversazioni
  cancellate di adesso. Se una pagina non arriva, resta tutto com'era.
- **«Workouts»** tiene il mese letto, per lo stesso account e lo stesso
  mese; se non ce n'è uno dice perché e offre «Try again»; «Loading…»
  durante la prima lettura. In memoria: sul telefono non si scrive niente di
  nuovo.
- **«People» nella ricerca**: «Type at least 2 letters of a name.» finché
  non ci sono due lettere, poi «Searching…». Frasi che c'erano già: nessun
  testo nuovo.

## File toccati

`messages/ConversationList.tsx`, `tabs/MessagesPage.tsx`,
`groups/GroupChatRow.tsx` (`useGroupChats` dice quando ha finito),
`trainingmode/TrainingWorkoutsPage.tsx`, `search/SearchScreen.tsx`.

## Prove

`tabs/MessagesPageFresh.test.tsx` (ritorno dal secondo piano, Centro di
Controllo, pagina non sullo schermo, tirata giù con e senza rete),
`messages/ConversationListKeeps.test.tsx` (errore sopra una lista e sopra
niente, altro account, pagine dopo una rilettura, una conversazione
cancellata, una pagina persa, «Show more» che incrocia una rilettura),
aggiunte a `trainingmode/TrainingWorkoutsPage.test.tsx` e
`search/SearchScreen.test.tsx`. Non girate su questo Mac (memoria finita
quel giorno): le fa la CI.

## Da provare sul telefono (dopo l'OTA)

1. «Messages» aperta, app in secondo piano, un altro account scrive: al
   ritorno il messaggio è in lista senza cambiare scheda.
2. Modalità aereo con la lista aperta, tirare giù: la lista resta e una riga
   dice che manca la rete.
3. Modalità aereo, modalità Allenamento, «Workouts»: il calendario già letto
   resta; se non c'era niente, «Try again».
4. Ricerca, «People», senza scrivere: la frase «Type at least 2 letters of a
   name.».
