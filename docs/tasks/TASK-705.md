# TASK-705 — Le code di invio tengono ciò che il server non ha rifiutato

**Stato**: In corso
**Fase**: 3 · **Branch**: `fix/TASK-705-queues-wait-for-route` (PR 1, #2564,
in `main` dal 2026-12-26), `fix/TASK-705-send-on-return` (PR C); PR 2 dopo la #2552

## Obiettivo

Quello che aspetta sul telefono esce dalla coda, o viene segnato come
rifiutato, solo quando il server dice davvero di no. Nato da TASK-634: un 404
da un server più vecchio dell'app faceva perdere il post senza dirlo.
Chiesto da Luca il 2026-12-25 («sì, fai un task a parte per le altre code»;
«sì, correggi anche la sessione scaduta in questa PR»).

## Contesto da leggere

- `apps/mobile/src/api/notNow.ts`: la regola, in un posto solo
- `services/api/tests/test_missing_route_words.py`: le parole da cui l'app
  riconosce una rotta che manca

## La regola

Non è un no: nessuna risposta, una risposta che non è dell'API (la pagina di
un Wi-Fi pubblico), 401, 408, 429, 5xx, e 404/405 con le parole di una rotta
che manca. Tutto il resto dell'API è un no, anche un 404 con parole proprie.

- `all_wait`: il giro si ferma, chi sta dietro non andrebbe meglio (rete,
  sessione, 429, database occupato).
- `this_waits`: aspetta solo quell'elemento, il giro passa al successivo.

In un post di sole foto aspetta solo la foto che non è passata: le altre
partono, l'ordine va per ultimo. Le cancellazioni partono prima di tutto.

Nessun timer nuovo: ogni coda usa le occasioni che aveva già. Dalla PR C anche
palestra, piscina, stretching e partite al chiuso partono al ritorno in primo
piano, se in quella coda aspetta qualcosa (`api/useSendOnReturn.ts`). Le giornate di sci riprovano già
ogni minuto con l'app davanti, per 7 giorni al massimo: ora anche con la rotta
che manca. Restano i limiti di prima: 20 elementi per conto (per Strava 20 sul
telefono), o 30 giorni per partite, sonno e attrezzatura.

Limite noto: un campo che il server non conosce ancora dà 422, ed è un no.
Perciò sempre prima il server, poi l'app.

## Cosa fare

1. **PR 1**: `notNow.ts` e le code di palestra, piscina, stretching, partite,
   post di piani, routine e sole foto, sonno, attrezzatura, Strava, giornate
   di sci. Per primo: un post cancellato resta in coda con la sessione scaduta.
   La cancellazione è fatta solo col 204 dell'API.
2. **PR 2**, dopo la #2552: le scelte dei disegni, le loro foto, l'ordine, i
   capi taggati e l'iscrizione alla sfida del mese.

## Criteri di accettazione

- [ ] Per ogni coda, con la rotta mancante l'elemento resta, il successivo
      passa, e il primo parte quando il server risponde.
- [ ] Per ogni coda, un `http_error` con altre parole resta un rifiuto.
- [ ] Un post cancellato con la sessione scaduta viene cancellato sul server
      al rientro.
- [ ] Un post di sole foto cancellato mentre la sua modifica viene rifiutata
      viene cancellato lo stesso, e prima delle foto degli altri.
- [ ] Un allenamento con gli esercizi da nascondere non pubblica il post
      finché il server non li ha nascosti.
- [ ] Palestra, piscina, stretching e partite al chiuso: ciò che aspetta parte
      al ritorno in primo piano, una volta sola.
- [ ] Nessun testo nuovo.

## File toccati

PR 1, con le prove accanto, in `apps/mobile/src`:

```
api/notNow.ts (nuovo)
api/planPosts.ts
api/routinePosts.ts
api/photoPosts.ts
api/sendWaitingRound.ts
api/skiDays.ts
api/skiEveningsBoard.ts
activities/sleepOut.ts
gear/gearOut.ts
gym/useGymOutbox.ts
match/matchOut.ts
match/useIndoorOutbox.ts
pool/usePoolOutbox.test.tsx
social/photoPostOutbox.ts
strava/stravaOutbox.ts
stretchSport/useStretchOutbox.test.tsx
services/api/tests/test_missing_route_words.py (nuovo)
```

PR C, in `apps/mobile/src`:

```
api/useSendOnReturn.ts (nuovo)
api/useSendOnReturn.test.tsx (nuovo)
gym/useGymOutbox.ts
gym/GymByHand.tsx
pool/usePoolOutbox.ts
stretchSport/useStretchOutbox.ts
match/useIndoorOutbox.ts
```

PR 2:

```
api/drawings.ts
contest/sendEntry.ts
social/drawingOrder.ts
social/drawingOutbox.ts
social/drawingPhotos.ts
social/drawingsDoor.ts
social/outfit/outfitKept.ts
```

## Fuori scope

- `api/preventionPosts.ts` (#2490) ha già la sua versione: potrà passare a
  `notNow.ts` dopo il merge, da chi ci lavora.
- `courtOut`, `courtIndoorOut`, `golfOut` tengono già in attesa sul 404.
- «Strava non è attivo qui» (503 con parole sue) fa ancora uscire la corsa,
  come deciso in TASK-187.

## Seguito

Dalla rilettura della #2564 (2026-12-25), tutto dentro TASK-705. Ordine del
Coordinatore, una PR alla volta: PR 2 (disegni, dopo la #2552), PR C (punto 4),
PR B (punto 3), PR A (punti 1 e 2). La C è passata avanti perché la #2552 non
era ancora in `main`.

Scelte di Luca per la PR A (2026-12-25 e 26):

- gli allenamenti fermi per un errore del server ripartono da soli;
- i vecchi post già segnati «rifiutati» non si pubblicano da soli: restano sul
  telefono con «Try again» («sì, lasciali sul telefono con «Try again»») e non
  contano nei 20. Dove si vedono e i testi, nelle cinque lingue, li approva
  Luca prima che si scriva il codice.

1. **Lo stato HTTP dentro `api_error`**: oggi l'app riconosce un 5xx dal
   codice, e uno con un codice che non conosce passa per un no. Con lo stato
   (campo facoltativo) `notNow` tiene in attesa ogni 5xx. «Strava non è attivo
   qui» deve restare un no.
2. **Gli elementi già segnati «rifiutati» dalla versione di oggi** per una
   rotta che mancava o un 5xx non ripartono da soli. Per gli sport il file ha
   codice e parole, quindi si riconoscono. Per i post ha solo il codice: non
   basta ignorare ogni `http_error`, un 409 vero ripartirebbe per sempre.
   Vedere un vecchio post comparire tardi nel Feed è una scelta di prodotto.
3. **Il post di sole foto rimandato intero a ogni giro** finché una sua foto
   aspetta: può rimettere un post cancellato o cambiato da un altro
   dispositivo. Tenere nel file la scelta che il server ha già preso, e non
   rimandarla se è la stessa.
4. **Il ritorno in primo piano** per palestra, piscina, stretching e partite
   al chiuso, che partivano solo all'apertura, all'accesso o a un nuovo
   «Salva». **Fatto nella PR C.**

## Esito

