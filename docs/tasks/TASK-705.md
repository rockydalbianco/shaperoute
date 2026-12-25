# TASK-705 — Le code di invio tengono ciò che il server non ha rifiutato

**Stato**: In corso
**Fase**: 3 · **Branch**: `fix/TASK-705-queues-wait-for-route` (PR 1), PR 2 dopo la #2552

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

Nessun nuovo tentativo a tempo: ogni coda usa le occasioni che aveva già
(apertura, ritorno in primo piano, «Salva»). Restano i limiti di prima: 20
elementi per conto, o 30 giorni per partite, sonno e attrezzatura.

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

## Esito

