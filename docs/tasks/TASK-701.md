# TASK-701 — attività con più di 20.000 punti che non si salvano

**Stato**: Done — PR #2560 in `main` (718e4184, 2026-12-26)
**Fase**: 5 · numero dal Coordinatore il 2026-12-25

## Obiettivo

Voce 4 della rilettura del codice del 2026-12-25
(`out/scan-2026-12-25-codice/PROPOSTE.md`; l'utente: «Sì, passalo»).
Un'attività registrata con più di 20.000 punti GPS (bici oltre le 5–6 ore,
un volo lungo) non si salvava mai: l'API ne accetta 20.000
(`schemas.MAX_TRACK_FIXES`), «Save» era rifiutato e «Try again» rimandava
la stessa richiesta. Restava solo «Discard».

## Cosa fa

- `activities/recordedRun.ts`, `sentRequest`: all'invio, una traccia oltre
  20.000 punti ne tiene 20.000. Restano sempre il primo, l'ultimo e il punto
  da ogni lato di ogni pausa; gli altri si prendono a passo regolare, come
  già fanno i file importati e l'orologio.
- Nella stessa funzione, il tetto delle pause dell'API (1.000,
  `activities.MAX_PAUSES`). Prima escono le pause di durata zero, che l'API
  ignora già. Se ne restano più di 1.000, si tengono tutte quelle fatte a
  mano e della penna, poi le automatiche più lunghe, in ordine di tempo,
  come `pausesOf` in `imports/importFile.ts`. I punti si scelgono con tutte
  le pause, poi si taglia.
- `activities/activitiesDoor.ts`: l'unico punto che manda le attività passa
  `sentRequest(run.request)`. Il file sul telefono resta intero. Così
  ripartono, con «Try again», anche le attività già rifiutate.
- Sotto i limiti la richiesta parte uguale, lo stesso oggetto.
- Nessun testo nuovo, nessuna modifica al server: basta un OTA.

## Scelte tecniche (decise dall'agente su delega dell'utente)

- Lo sfoltimento si fa all'invio, non quando si salva sul telefono:
  statistiche, partite e golf continuano a leggere la traccia intera.
- Nessuna costante è condivisa con l'API: il 20.000 e il 1.000 sono scritti
  nell'app come in `importFile.ts` e `watchTrack.ts`, e una prova controlla
  che le copie coincidano. Metterli in `contract.json` sarebbe un lavoro a
  parte.
- Nulla nella richiesta indica un punto per posizione: le pause sono per
  orario, le `walks` indicizzano la rotta (`points`), che parte intera.
- Nessun rinvio automatico delle attività già rifiutate: pubblicherebbe come
  nuovi post di settimane prima (Coordinatore, 2026-12-25). Resta «Try
  again».

## Misure

`out/TASK-701/measure.py` e `misure.md` (checkout principale): la funzione
vera del server, `recorded()`, su giri sintetici registrati come fa il
telefono (un fix al secondo, almeno 5 m fra due fix, rumore GPS di circa
3 m). Durata identica. Distanza −0,31% a 8 h, −0,65% a 10 h, −1,11% a 14 h,
verso la strada vera: la traccia intera la sovrastima dell'1,6–1,8% per il
rumore. Il Coordinatore ha accettato così. La salita può spostarsi di più con
altezze rumorose (rilettura: fino al −17/−40% con 1,5 m di rumore per
punto), sempre verso la salita vera.

Con il tetto alle pause, il tempo delle pause automatiche tolte torna nella
durata in movimento (nella camminata della rilettura, 14 dei 139 minuti in
pausa). Prima quell'attività non si salvava proprio.

## Lavoro a parte (non in questo task)

- **Pausa vuota ogni 10 secondi** con l'orologio del telefono avanti rispetto
  al GPS (rilettura del 2026-12-25). Su Android un punto porta l'ora della
  posizione, mentre il controllo del «fermo» usa `Date.now()`
  (`navigation/runControl.ts`, `navigation/trackRecorder.ts`). Con l'orologio
  8–12 s avanti, ogni punto sembra vecchio: il registratore apre una pausa
  automatica e il punto dopo la chiude subito, a durata zero. In 4 ore sono
  1.440 pause. Questo task le toglie all'invio, ma il registratore resta da
  correggere in un task suo.

## Esito

Fatto: le attività oltre 20.000 punti o 1.000 pause partono sfoltite all'invio, anche quelle già rifiutate con «Try again». Esce con il prossimo OTA; resta da fare il lavoro a parte sopra (pausa vuota ogni 10 s).
