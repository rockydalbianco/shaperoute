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
   capi taggati e l'iscrizione alla sfida del mese. Una corsa da nascondere
   parte per prima. La scelta che il server ha già preso non si rimanda: nel
   file resta il segno, e si mandano solo le foto, l'ordine o l'iscrizione che
   mancano. Così non annulla una modifica fatta dopo da un altro telefono; se
   lì la corsa è stata nascosta o cancellata, la scelta esce dalla coda e le
   foto restano sul telefono. Dalla rilettura della #2581 (2026-12-26), una
   corsa nascosta non torna pubblica:
   - ogni giro rilegge il file prima di ogni invio;
   - «Solo io» non si perde mai: né per una risposta che non è un no, né per
     un 422 (riparte senza tag, poi senza testi), né per il tetto di 20;
   - una scelta o una foto finita in ritardo non prende il posto di quella
     fatta intanto;
   - il modulo chiede al server una scelta che il server ha già;
   - partono prima le corse da nascondere, poi quelle ai soli follower, poi le
     foto da togliere, poi il resto;
   - dopo due errori di fila le foto di quella corsa aspettano il giro dopo.

   Dalla seconda rilettura (ec83cc04, 2026-12-26):
   - se per la corsa aspetta già qualcosa, la scelta nuova ne prende il posto
     nel file prima di partire (non sempre: con 20 in attesa ne cadrebbe una);
   - solo l'ultima scelta fatta su una corsa scrive o svuota il file;
   - a sessione finita resta nel file quella che vedono in meno, e un «Solo io»
     che aspetta non cade per un titolo rifiutato;
   - una foto tolta lascia sempre il segno da svuotare sul server;
   - se una corsa ha una scelta nuova, le sue foto non partono più.

   `social/drawingsHidden.test.tsx` gioca 100 partite a caso con un seme fisso:
   nessuna corsa finisce vista da più persone di quelle scelte per ultime.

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

PR D, in `apps/mobile/src`, con le prove accanto:

```
activities/activitiesDoor.ts
activities/activitiesDoorRemove.test.tsx (nuovo)
api/drawings.ts
match/useCourtIndoorOutbox.ts
social/drawingOutbox.ts
social/drawingsDoor.ts
```

PR B, con le prove accanto:

```
apps/mobile/src/api/photoPosts.ts
apps/mobile/src/feed/PhotoPostSettings.tsx
apps/mobile/src/social/photoPostOutbox.ts
apps/mobile/src/social/drawingOrder.ts
apps/mobile/src/social/drawingOutbox.ts
apps/mobile/src/social/drawingPhotos.ts
apps/mobile/src/social/drawingsDoor.ts
apps/mobile/src/social/outfit/outfitKept.ts
apps/mobile/src/api/useSendOnReturn.test.tsx
services/api/tests/test_missing_route_words.py
```

PR 2:

```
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
- Un server senza le sfide del mese (404) fa ancora uscire l'iscrizione, come
  deciso in TASK-343.
- Una scelta, un ordine o una foto che il server non ha ancora ricevuto vale
  quando arriva, anche se un altro telefono ha cambiato la corsa nel
  frattempo: il server non sa quando è stata fatta. Era così già senza rete.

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
   aspettava: poteva rimettere un post cancellato o cambiato da un altro
   dispositivo. **Fatto nella PR B**: ciò che il server ha già resta segnato
   nel file e non si rimanda.
4. **Il ritorno in primo piano** per palestra, piscina, stretching e partite
   al chiuso, che partivano solo all'apertura, all'accesso o a un nuovo
   «Salva». **Fatto nella PR C**; basket, tennis e padel al chiuso
   (`match/useCourtIndoorOutbox.ts`) nella PR D.

Dalle due riletture della #2581 (2026-12-26), anche questi non sono nella PR 2.
Dove non dice «Fatto», resta da decidere.

- **Restringere ai follower con il tag di un conto cancellato**: il server
  diceva di no, la scelta veniva lasciata andare e la corsa restava visibile a
  tutti. **Fatto nella PR D**: riparte senza quel tag, poi «Solo io». Toglie
  però tutti i tag, anche quelli buoni: il server non dice quale manca.
- Una foto cambiata o tolta durante l'ultima richiesta di un giro usciva dalla
  coda con la scelta. **Fatto nella PR B**: la scelta resta finché ha foto o un
  ordine da mandare.
- Una corsa ristretta, o una foto da togliere, aspettava dietro le foto dei
  post per i follower. **Fatto nella PR B**: prima le scelte che nascondono o
  restringono e le foto da togliere, poi le foto da caricare.
- Un «Solo io» scelto di nuovo nello stesso giro aspettava il giro dopo.
  **Fatto nella PR B**, con al massimo sei scelte per corsa in un giro.
- Due foto che il server rifiuta sempre fermavano le altre della stessa corsa.
  **Fatto nella PR B**: la volta dopo vanno per ultime.
- Il tetto di 20 buttava una corsa ristretta ai follower o una foto da
  togliere. **Fatto nella PR B**: escono solo se non c'è altro.
- **«Elimina» senza rete** cancellava le foto dal telefono anche se la corsa
  tornava. **Fatto nella PR D**: le foto, e ciò che aspetta del disegno,
  lasciano il telefono solo quando il server ha cancellato la corsa. Dalla
  rilettura della #2597 (2026-12-27), nella stessa PR:
  - lo stesso file riaggiunto non mostra le foto di prima: se il server dice
    che la corsa non c'è più, lasciano il telefono; senza rete restano, perché
    possono essere l'unica copia (riaggiunta senza rete, partono ancora);
  - una corsa cancellata esce anche dalle code di invio, di ogni sport: se la
    risposta al suo invio si era persa, tornava, e visibile agli altri;
  - una modifica rifiutata non toglie dalla coda il «Followers» che aspetta;
  - un carattere di controllo incollato in titolo o descrizione diventa uno
    spazio, invece di far rifiutare tutta la scelta;
  - riaggiunta mentre «Elimina» è in viaggio, quella nuova resta intera.
- Una corsa nascosta da un altro telefono, o da questo con la risposta persa,
  lasciava segnate «inviate» le foto che il server aveva buttato: riaperta, non
  ripartivano, e i capi taggati si perdevano. **Fatto nella PR B** quando il
  telefono lo viene a sapere: se non aveva niente in coda, non lo sa. I capi
  che il server aveva già ripartono come nuovi, solo dopo il suo 422: i loro
  conteggi si azzerano.
- L'iscrizione alla sfida aspetta le foto della sua corsa: può arrivare a
  sfida chiusa.
- Cambiando conto durante un giro, ciò che aspetta per il conto nuovo parte
  solo al ritorno in primo piano.
- Una corsa nascosta nell'istante in cui la sua scelta di prima è già in
  viaggio può tornare com'era: il server non sa quale delle due è l'ultima.

Dalla rilettura della #2605 (2026-12-27), **fatti nella PR B**:

- le impostazioni di un post di sole foto partono da com'è sul server, non dalla
  copia della pagina: un post ristretto tornava «Everyone» al «Save» dopo;
- ogni scelta nel file ha un timbro: fatta, cambiata e rifatta mentre una
  risposta tarda, non viene presa per la prima;
- finché una corsa ha foto da mandare o da togliere, un ordine o dei capi, resta
  nel file: con l'app chiusa a metà, il giro dopo continua. «Già presa» solo
  dopo il sì del server; prima parte intera, come dice il modulo. Non se il file
  è già pieno. Non si è scelto di mandare un DELETE per ogni segno
  senza corsa nel file: cancellerebbe una foto messa lì da un altro telefono;
- un «Solo io» rifiutato resta in coda, e il giro nasconde la corsa senza tag;
- un post di sole foto parte senza caratteri di controllo e, se rifiutato, senza
  i tag;
- ordine e capi non partono, né risultano inviati, se intanto la scelta cambia;
- l'iscrizione alla sfida di una scelta risposta in ritardo parte lo stesso.

Restano i segni di foto tolte lasciati dalla versione di prima senza niente nel
file: escono al prossimo salvataggio di quella corsa.

Dal delta della #2605 (6600c482), restano da fare, uguali a com'erano:

- due scelte rifiutate di fila mentre aspetta un «Solo io»: la seconda rimette
  la prima rifiutata, e la corsa finisce ai follower. Va rimessa l'ultima non
  rifiutata;
- un rifiuto dei capi taggati che arriva tardi si applica anche a una lista già
  cambiata, o dopo un «Solo io»: il capo corretto esce dal telefono. Va guardato
  se la lista è ancora quella mandata.

## Esito

