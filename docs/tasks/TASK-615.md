# TASK-615 — «Sono atterrato»: il punto per il recupero

**Stato**: In corso · parte 0 chiusa il 2026-12-16 (tre scelte
dell'utente); A = PR #2327 «pronta» 8bcc5e3b (2026-12-17, interruttore
spento); poi l'accensione col sì dell'utente e l'OTA
**Fase**: 5 · **Branch**: `docs/TASK-615-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-615-a-landing-spot`
**ADR**: nessuna nuova · precisazione di ADR-0388 (vedi `DECISIONS.md`,
«ADR-0388, precisazione (TASK-615)»).
**Dipende da**: TASK-305 R2 (la fine del volo, `air/FlightFinishCard.tsx`)
e TASK-479 F (la fine del volo con analisi ed export), in `main`.

## Da dove viene

Voce 3 della scansione del 2026-12-12, secondo giro (filone Parapendio),
scelta dall'utente il 2026-12-12 con «Sì, tutte e 4». Numero dal
Coordinatore (fork 7), 2026-12-16.

## Obiettivo

A fine volo, **un tocco** manda il punto dove il pilota è atterrato a chi
il pilota sceglie (chi viene a prenderlo, la chat del gruppo): si apre la
condivisione del telefono con un messaggio pronto («Atterraggio alle
15:42, sono qui») e il link al punto sulle mappe. Dopo un cross si atterra
lontano, e il link dal vivo finisce col volo: il recupero è la prima cosa
da organizzare.

## Cosa c'è già

- `air/FlightFinishCard.tsx` (TASK-305 R2, TASK-479 F3b, TASK-523 G4): la
  fine del volo, solo per `paragliding` (`screens/FreeRunScreen.tsx`
  sceglie la scheda e **non si tocca**). Sotto i numeri: «Flight analysis»,
  «Export IGC», «Export GPX», poi «Share», «Keep running», «Done».
- `air/liveAtStart.ts` e `liveShare/LiveShareButton.tsx`: il link dal vivo
  aperto con `Share.share({ message })` di React Native, la condivisione del
  telefono. Stesso modo qui; **nessun** file di `liveShare/` si tocca.
- `air/flightParts.ts`: riconosce l'atterraggio (un minuto sotto 9 km/h e
  ±0,7 m/s). Non serve qui: il punto è l'ultimo della traccia (sotto).
- `units/timeOfDay.ts` (TASK-576): l'ora del giorno, «2:05 PM» in inglese,
  «14:05» nelle altre lingue.
- **Non c'entra** il «Sono arrivato» di TASK-597 (il controllo di
  sicurezza): resta di 597, non manda il punto e non si chiude da qui.

## Il piano

Una parte sola di codice, **A**, solo app (nessun server, nessuna
migrazione, nessun nativo, nessuna dipendenza nuova). Poi l'OTA.

1. File nuovo `air/landingSpot.ts`, funzioni pure:
   - il punto: l'**ultimo punto della traccia** e la sua ora. Chi atterra
     e ferma dopo aver piegato la vela è ancora lì; in un volo «a piedi e in
     aria» l'ultimo punto è dove il pilota è adesso, che è dove lo vengono a
     prendere. Nessuna nuova richiesta al GPS: funziona subito e anche
     senza segnale. Deciso dall'agente.
   - le coordinate scritte a mano, 5 decimali (~1 m), `lat, lon` in
     quest'ordine, col punto decimale in ogni lingua (si incollano nei
     navigatori), senza `toFixed` scritto nei testi (guardia `noToFixed`).
     Deciso dall'agente.
   - il link a Google Maps (scelta 2) e il messaggio (testi approvati).
2. File nuovo `air/LandingSpotButton.tsx`: la riga col tasto (scelta 1),
   che apre `Share.share({ message })`. Senza punti nella traccia non c'è.
   Un errore della condivisione non dice nulla (come «Share live»).
3. `air/FlightFinishCard.tsx`: una riga che monta il tasto, dietro
   l'interruttore nuovo `LANDING_SPOT_ON = false` in
   `air/landingSpotSwitch.ts`. L'accensione è una PR a sé col sì
   dell'utente, poi l'OTA dal Coordinatore.
4. Privacy: **nessuna riga nuova** (d'accordo il Coordinatore, 2026-12-16). Il
   punto non va al server di MuW: parte solo se il pilota lo manda, dalla
   condivisione del telefono, a chi sceglie, come l'export GPX/IGC.
5. Senza rete in valle il messaggio resta nell'app di messaggistica finché
   non c'è segnale: lo dice il telefono, non MuW.
6. Test deterministici (`docs/TESTING.md`): `air/landingSpot.test.ts`
   (ultimo punto, ora nelle lingue, coordinate a 5 decimali e segno
   negativo, link, traccia vuota); `air/LandingSpotButton.test.tsx`
   (`Share.share` finto: messaggio, interruttore spento/acceso nella scheda
   di fine volo, nessun tasto senza punti). In locale solo i test toccati,
   `tsc` e le guardie dei testi; la suite intera in CI.

## Domande all'utente (parte 0, chiuse)

1. **Dove sta il tasto.** Proposta: solo nella scheda di fine volo, in
   cima alle azioni, sopra «Flight analysis», nell'indaco del volo. (In
   alternativa anche sulla schermata del volo appena riconosciuto
   l'atterraggio: tocca `FlightScreen.tsx`, più grande.)
2. **Quale link alle mappe.** Proposta: Google Maps
   (`https://www.google.com/maps/search/?api=1&query=lat,lon`), che si apre
   su iPhone e Android, con l'app o nel browser, più le coordinate scritte
   in chiaro sotto.
3. **I testi** (cinque colonne, sotto).

## Testi (approvati dall'utente il 2026-12-16, cinque colonne)

| # | Dove | en | it | de | fr | es |
|---|---|---|---|---|---|---|
| 1 | Tasto | Send my landing spot | Manda il punto di atterraggio | Landeplatz senden | Envoyer mon point d'atterrissage | Enviar mi punto de aterrizaje |
| 2 | Messaggio | Landed at {time}, I'm here: {link} | Atterraggio alle {time}, sono qui: {link} | Gelandet um {time}, ich bin hier: {link} | Atterrissage à {time}, je suis ici : {link} | Aterrizaje a las {time}, estoy aquí: {link} |

Sotto il messaggio, una riga con le coordinate («46.01234, 11.23456»),
uguale in ogni lingua. «Atterraggio», «Atterrissage», «Aterrizaje» al posto
di «atterrato/a» perché il messaggio non dica il genere di chi lo manda.

## Scelte dell'utente

2026-12-16, una domanda per volta:

1. **A, solo a fine volo**: il tasto sta nella scheda di fine volo, in cima
   alle azioni, sopra «Flight analysis», nell'indaco del volo. Niente tasto
   sulla schermata in volo (`FlightScreen.tsx` non si tocca).
2. **A, Google Maps**: il link
   `https://www.google.com/maps/search/?api=1&query=lat,lon`, più le
   coordinate in chiaro sotto.
3. **Testi approvati** così come sono nella tabella qui sotto («Sì,
   approvo»).

## File toccati

Parte 0 (`docs/TASK-615-part-0`): `docs/tasks/TASK-615.md` (nuovo),
`docs/STATUS.md` (la voce di 615), `docs/INDEX.md` (una riga),
`docs/DECISIONS.md` (la precisazione di ADR-0388 (TASK-615) e la sua riga).

Parte A (lista da mandare al Coordinatore prima del codice):

- nuovi: `apps/mobile/src/air/landingSpot.ts`,
  `apps/mobile/src/air/landingSpot.test.ts`,
  `apps/mobile/src/air/LandingSpotButton.tsx`,
  `apps/mobile/src/air/LandingSpotButton.test.tsx`,
  `apps/mobile/src/air/landingSpotSwitch.ts`;
- modificati: `apps/mobile/src/air/FlightFinishCard.tsx`,
  `apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts` (un blocco
  «TASK-615» in fondo alle tabelle, a turno);
- solo letti e importati, **non modificati**: `units/timeOfDay.ts`,
  `navigation/freeRun.ts`, `theme/tokens.ts`, `activities/EndHero.tsx`.

Fuori: `screens/FreeRunScreen.tsx` (a turno, ora H2b), `liveShare/`, i file
del controllo di sicurezza (597 A3b/A4) e della mappa Live (592 S3), i
file della privacy.

## Dove si riparte

- Parte 0 chiusa (scelte sopra), docs su `docs/TASK-615-part-0`.
- **A** = PR #2327, «pronta» 8bcc5e3b il 2026-12-17 (CI verde): i cinque
  file nuovi in `air/`, `FlightFinishCard.tsx` e il blocco «TASK-615» in
  it/de/fr/es, dietro `LANDING_SPOT_ON = false`. La arma il Coordinatore;
  se entra dopo G4 (#2323) si unisce main tenendo i due blocchi i18n.
- Resta: la PR d'accensione (`LANDING_SPOT_ON = true`, una riga) col sì
  dell'utente; poi l'OTA dal Coordinatore e la prova sul telefono (fine
  volo → «Send my landing spot» → il messaggio con link e coordinate).
