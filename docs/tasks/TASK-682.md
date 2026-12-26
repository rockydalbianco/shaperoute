# TASK-682 — Parole sbagliate

**Stato**: codice in `main` (#2529); resta l'OTA col sì dell'utente e la
parola della corsa in pausa (vedi «Resta»)
**Branch**: `fix/TASK-682-wrong-words` · questo file su
`docs/delega-2026-12-25`, senza PR (lotto del Coordinatore)
**ADR**: nessuna (Coordinatore, 2026-12-23) · **Dimensione**: XS ·
**Migrazione, server, motore, nativo, privacy**: niente

## Da dove viene

Difetto D6 dello studio del 2026-12-23; scelta dell'utente: «Sì, mettili in
coda tutti e sei». Avviato il 2026-12-25 su delega dell'utente.

## Che cosa cambia (deciso dall'agente su delega dell'utente)

- **Una frase per tutti gli sport** quando qualcosa non si riesce a tenere
  sul telefono: «This activity could not be kept on the phone. Try again.».
  Prima diceva «This run…» anche dopo la palestra, una partita o il nuoto in
  vasca. Una frase sola, non una per sport: meno testi e mai sbagliata.
- **La pagina del peso**: sopra l'ultima pesata c'è la sua data; «Today» solo
  se è di oggi. Prima diceva «Today» anche per una pesata di dieci giorni fa.

| en | it | de | fr | es |
|---|---|---|---|---|
| This activity could not be kept on the phone. Try again. | Questa attività non si è potuta tenere sul telefono. Riprova. | Diese Aktivität konnte nicht auf dem Telefon behalten werden. Versuch es noch einmal. | Cette activité n'a pas pu être gardée sur le téléphone. Réessaie. | Esta actividad no se ha podido guardar en el teléfono. Inténtalo de nuevo. |

## Resta

`screens/RunDashboard.tsx`: nella corsa in pausa sulla mappa, sotto il numero
grande, c'è «KILOMETRES» in inglese in ogni lingua (la traduzione c'è già).
Il file è della bozza #1798 (taglio nativo): si corregge lì o subito dopo.
Altre frasi dicono ancora «run» su schermate che servono a tutti gli sport:
«Discard this run?…» e «Discard run» a fine attività, «The phone holds
{count} runs not sent yet…», «Delete run» nel menu di «My activities», «This
run is no longer in your activities.», «Sign up or log in to keep your
runs…». Sono da decidere tutte insieme, in un task a parte.

## File toccati

`activities/RunEnd.tsx`, `gym/GymByHand.tsx`, `gym/GymEnd.tsx`,
`match/CourtIndoorEnd.tsx`, `match/IndoorMatchEnd.tsx`, `pool/PoolSwimEnd.tsx`,
`nutrition/WeightPage.tsx`, `nutrition/weightText.ts`, i18n.

## Prove

`activities/NotKept.test.tsx` (la frase a fine corsa, palestra, partita e
nuoto), `nutrition/WeightPage.test.tsx` (la data dell'ultima pesata). CI
verde.

## Da provare sul telefono (dopo l'OTA)

«Weight» con l'ultima pesata di qualche giorno fa: sopra il numero c'è la
data. Dopo una pesata di oggi c'è «Oggi».
