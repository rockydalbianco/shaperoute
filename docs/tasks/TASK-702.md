# TASK-702 — L'allenamento dell'orologio si perde fra «Open» e «Save»

**Stato**: In lavorazione — parte A in `main` (#2607, 979028b5, 2026-12-27); parte A2 da `fix/TASK-702-a2-watch-ends`; poi parte B
**Fase**: 5 · numero dal Coordinatore il 2026-12-25

## Obiettivo

Voce 5 della rilettura del codice del 2026-12-25
(`out/scan-2026-12-25-codice/PROPOSTE.md`; l'utente: «Sì, passalo»).
Un allenamento arrivato dall'orologio, aperto con «Open» e non ancora
salvato, si perdeva se iOS chiudeva l'app: per esempio mentre si sceglievano
le foto. Va contro la scelta di TASK-370 B3c: resta finché non lo si salva o
lo si scarta.

## La causa

`openWatchRun` (`watch/watchRuns.ts`) toglieva l'allenamento dal suo file
prima di mostrare la fine corsa. Da lì stava solo nella memoria di `App.tsx`.
Si perdeva anche ad app aperta: lasciata quella fine dalla barra in basso,
la fine di un'altra corsa prendeva il suo posto.

## Cosa fa

- «Open» non toglie niente dal file. `useWatchRuns` dà ad `App.tsx`, con
  l'allenamento, una funzione `letGo`; la chiama solo `onDiscardRun`, cioè
  dopo un «Save» riuscito (la corsa è nella coda del telefono, anche senza
  rete) o dopo «Discard» confermato. Un «Save» che fallisce lo lascia lì.
- App chiusa fra «Save» e la pulizia: all'apertura, prima che la coda parta,
  `watch/watchRunSaved.ts` toglie dagli in attesa quello che la coda ha già:
  stesso account, stessa chiave, stesso numero di punti, stesso primo e
  ultimo punto. Se il telefono non riesce a scrivere la pulizia, un secondo
  «Save» ha la stessa chiave: niente doppione in «My activities».
- Lo stesso allenamento rimandato dall'orologio mentre la sua fine è aperta
  (ADR-0455) se ne va anche lui, sotto il nuovo nome; se ha più punti o più
  tocchi di quello salvato, resta in attesa.
- L'allenamento aperto porta con sé il suo account: se ne entra un altro, la
  fine si nasconde con la regola delle corse del telefono (TASK-507) e la
  scheda torna quando il primo rientra. Prima il secondo poteva salvarlo
  come suo.
- «Done» senza account su un allenamento dell'orologio non cancella più una
  corsa del telefono non salvata; l'allenamento resta in attesa.
- «Open» chiude la pagina «My activities», che nella grafica pubblica sta
  sopra l'app (`ProfileLayer.tsx`): prima la fine corsa si apriva sotto,
  nascosta, e si vedeva solo tornando indietro. Trovato dalla prova sull'app
  intera; il via al file dal Coordinatore il 2026-12-27.
- La partita dell'orologio segue il suo allenamento: riaperto, è la stessa;
  «Save» la porta con sé, «Discard» la toglie, dalla fine e dalla scheda. Se
  una corsa del telefono non salvata ha la stessa partita, la partita resta.
  Con due partite in attesa, quella aperta e lasciata non tiene più fuori i
  tocchi dell'altra.
- Il file degli allenamenti in attesa ha gli stessi campi di prima: le due
  versioni dell'app si leggono a vicenda.
- Nessun testo nuovo, nessuna modifica al server: basta un OTA.

## File toccati

- `apps/mobile/App.tsx`
- `apps/mobile/src/watch/watchRuns.ts`, `watchRuns.test.tsx`
- `apps/mobile/src/watch/watchRunSaved.ts` (nuovo)
- `apps/mobile/src/watch/useWatchRuns.ts`, `watchRun.ts`, `WatchRunCard.tsx`
- `apps/mobile/src/watch/watchRunKept.test.tsx` (nuovo)
- `apps/mobile/src/match/forgetMatchOfRun.ts`
- `apps/mobile/src/screens/ProfileLayer.tsx`
- `apps/mobile/__tests__/AppWatchRunKept.test.tsx` (nuovo)
- `docs/tasks/TASK-702.md`

## Casi noti, lasciati com'erano

- **Senza GPS** (palestra, yoga, stretching): la fine si apre ma «Save» non
  lo può tenere, perché una corsa vuole almeno due punti. Prima spariva con
  «Open»; ora resta in attesa finché non lo si scarta. È la parte B, da
  assegnare: il server accetta già palestra, yoga e stretching senza traccia.
- **Una partita del telefono non ancora salvata**, più recente: aprendo una
  partita dell'orologio, la fine di questa scrive la sua sopra.
- Le modifiche fatte a mano sulla fine di una partita dell'orologio (nomi,
  punteggio) si perdono se la si lascia e se ne apre un'altra dell'orologio:
  la partita riparte dai tocchi del polso.

## Parte A2 — dopo la rilettura di #2607

Rilettura in `out/coordinatore/review-2607.md`: niente perso né doppio in 740
giri con l'app chiusa a ogni scrittura. Da lì, prima della build 1.3.0:

- **Ogni fine corsa ha la sua scheda e il suo modulo** (`key` da
  `navigation/endKey.ts`): «Open» con un'altra fine ancora montata usava il
  modulo di quella, e salvava con il suo sport, il suo titolo e le sue foto.
  Prova sull'app intera: senza le chiavi una partita si salvava come corsa.
- **Oltre i dieci in attesa** se ne vanno prima gli allenamenti senza linea,
  dal più vecchio, poi gli altri: dieci palestre aperte e lasciate non
  spingono fuori una corsa mai vista. Se i dieci hanno tutti la linea e
  arriva una palestra, è lei a non entrare, e non parte la notifica. La
  parte B toglie questa regola, quando anche quelli si salvano.
- **Una partita mai toccata non tiene fuori quella del polso**
  (`watch/watchMatchSeed.ts`): la fa F6 nella #2603 (TASK-552 F6h), che
  cambia già quel file. Deciso dal Coordinatore il 2026-12-27.

File toccati: `apps/mobile/App.tsx`, `apps/mobile/src/navigation/endKey.ts`
(nuovo), `apps/mobile/src/watch/watchRuns.ts`,
`apps/mobile/src/watch/watchRunKept.test.tsx`,
`apps/mobile/__tests__/AppWatchRunKept.test.tsx`, questo file.

## Parte B — gli allenamenti dell'orologio senza GPS (da fare)

**Quando**: dopo che TASK-672 A2 è in `main` (Coordinatore, 2026-12-27), da
una sessione pulita. Misura M.

**Il difetto**, già nella versione pubblica: palestra, yoga e stretching
registrati al polso si aprono ma non si salvano («This activity could not be
kept on the phone. Try again.»). «Save» passa da `PUT /me/activities/{key}`,
che vuole la traccia e fa la chiave dal primo punto; con meno di due punti
`recordedRun` dà null. Il pilates resta fuori: non si accende (deciso il
2026-12-27).

**La strada**
- «Open» porta questi sport a un modulo senza mappa, non alla fine corsa: si
  riusa quello di TASK-672 A2 (`imports/TracklessImport.tsx`,
  `TracklessPostForm.tsx`).
- Palestra: `PUT /me/gym-sessions/{key}` con `source: muw`, senza serie; il
  server lo accetta già. Dall'app passa per `gym/gymOutbox.ts`.
- Yoga e stretching: `PUT /me/stretch-sessions/{key}`. Oggi passano solo come
  `source: file` e `routine: appleHealth`, cioè «Imported».
- Battito: il server vuole media e massimo insieme, l'orologio manda solo la
  media. Il massimo da Apple Salute se si legge; altrimenti si salva senza.
- Si toglie la regola «senza linea via per primi» di `withinLimit`
  (`watch/watchRuns.ts`, parte A2): da lì anche quelli si possono salvare.
- L'allenamento lascia la scheda solo con `letGo`, dopo «Save» o «Discard»,
  come nella parte A. Serve una chiave sempre uguale per lo stesso
  allenamento (sport e inizio), e `watchRunSaved.ts` deve guardare anche le
  code di palestra e stretching.

**Da decidere con Luca** (lo chiede il Coordinatore): conta come registrata
con MuW? Proposta: sì, l'ha registrata MuW.

**Il cambio sul server** (passo 56), solo se la risposta è sì: in
`stretch_sessions.py` una sessione `muw` registrata dall'orologio, senza
routine di MuW: una chiave sua in `routine` (per esempio `watch`), con
`exercises` 0 e il battito ammesso, che oggi `as_added_from_health` accetta
solo con `file`. Per la palestra non serve niente. Da controllare lì: chi
legge `routine` (livelli, calendario, post) con una chiave nuova, anche
nelle app già installate.

## Criteri di accettazione

- [ ] Aperto, app chiusa, riaperta: l'allenamento è ancora offerto.
- [ ] Salvato o scartato: non torna, e in «My activities» è uno solo.
- [ ] Prova sul telefono vero, dopo l'OTA.

## Esito

—
