# TASK-622 — Il tramonto, prima e durante il volo (parapendio)

**Stato**: Done · 2026-12-21: A, B, B2 e C in `main`, interruttore acceso;
resta l'OTA (Coordinatore, col sì dell'utente), poi la prova in volo
**Fase**: 5 · **Branch**: `docs/TASK-622-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-622-<parte>-…` per ogni parte
**ADR**: nessuna nuova · precisazione di ADR-0388 (vedi `DECISIONS.md`,
«ADR-0388, precisazione (TASK-622)»), confermata dal Coordinatore il
2026-12-18.
Nessuna migrazione, nessun server, nessun nativo, nessuna frase della
privacy.
**Dipende da**: TASK-479 (la modalità volo e la schermata a riquadri, in
`main`), TASK-305 R5b («Ready to fly», in `main`).

## Da dove viene

Proposta 1 dello studio di prodotto del 2026-12-18 (sola lettura, controllo
dei doppioni: nessun calcolo del sole nell'app, l'unico «sunset» è il nome
di un tema di colori in `runTiles/RunTileEditor.tsx` e `theme/tokens.ts`;
nessun task, PR o branch su tramonto o crepuscolo). L'utente: «Sì, tutte e
5», ordine 1 → 3A → 2 → 4 → 5: questa va per prima. Il Coordinatore le ha
dato il numero 622 il 2026-12-18.

## Regole dal Coordinatore (2026-12-18)

- Nessuna ADR nuova: una precisazione di ADR-0388 (se a parte 0 chiusa ne
  serve davvero una, si chiede; la prossima libera è 0478).
- Prima di toccare `FlightPage.tsx`, «Ready to fly» o i18n si chiede il
  turno. `FlightPage.tsx`, `air/Logbook*` e `phoneOwners` sono di 617 A2
  (`feat/TASK-617-a2-logbook-page`): questo task non li tocca.
- La lista dei file di A va al Coordinatore prima del codice.

## Obiettivo

Il pilota vede l'ora del tramonto e della fine del crepuscolo civile del
giorno, dove si trova, in «Ready to fly» prima di decollare; in volo, se
lo mette nella sua schermata, un riquadro col tempo che manca al tramonto.
Solo orari e minuti: nessun consiglio, nessun avviso.

## Cosa c'è già (letto nel codice, `main` b111b78b)

- **«Ready to fly»** (`air/ReadyToFly.tsx`, TASK-305 R5b, TASK-523 G4):
  la scheda col quadrato del parapendio, la riga del GPS
  (`useGpsAccuracy.gpsLine`) e, con la posizione, il vento in quota
  (`WindCard`, che legge `location/useCurrentPosition`).
- **I riquadri del volo** (`air/flightLayout.ts`): `WidgetId`,
  `WIDGET_NAME` (il nome a schermo), `WIDGETS` (il catalogo dell'editor,
  `FlightEditor.tsx`, e il controllo dei profili salvati in
  `flightLayout.ts`); il disegno di ogni riquadro in `air/FlightWidget.tsx`
  (`box(valore, unità, { under })`).
- **L'ora del giorno** (`air/flightUnits.clockText` → `units/timeOfDay`):
  «16:32», «4:32 PM» in inglese. Il «–» per un valore che manca:
  `flightUnits.NO_VALUE`.
- **La posizione in volo**: i punti della traccia (`navigation/trackRecorder`
  `Track.fixes`), già passati alla schermata.
- **Nessun calcolo del sole**: né nel codice né nelle dipendenze.

## Come si calcola (deciso dall'agente su delega dell'utente)

- **La formula**: quella pubblica della NOAA (il foglio «NOAA Solar
  Calculations», da Meeus, *Astronomical Algorithms*): secolo giuliano,
  longitudine e anomalia media del Sole, equazione del centro,
  obliquità, declinazione, equazione del tempo, angolo orario. Un file
  nuovo in TypeScript (`air/sun.ts`), nessuna libreria. Precisione attesa
  entro un minuto alle nostre latitudini.
- **Tramonto** con il Sole a 90,833° dallo zenit (il bordo superiore
  all'orizzonte, con la rifrazione: la definizione delle app del meteo);
  **fine del crepuscolo civile** a 96°.
- **Il giorno** è la data del telefono; il risultato è un istante (ms),
  scritto con l'ora del telefono (`clockText`). Una seconda iterazione
  ricalcola sull'istante trovato invece che sul mezzogiorno.
- **Dove**: in «Ready to fly» la posizione del telefono già letta per il
  vento (`useCurrentPosition`); in volo il primo punto della traccia (il
  decollo): in un volo di 100 km l'ora cambia di pochi minuti al massimo,
  e il numero non salta da un punto all'altro.
- **Nessun tramonto** (estate o inverno oltre il circolo polare, o un
  crepuscolo che non finisce, come a giugno sopra ~60° N): «–».
- **Niente al server**: tutto sul telefono, nessuna richiesta nuova;
  nessuna frase nuova della privacy.

## Domande all'utente (una alla volta, con la proposta)

1. **Dove compaiono gli orari.** Proposta: in «Ready to fly» una riga
   sotto il GPS, dalla posizione del telefono (quando c'è); in volo un
   riquadro «To sunset» nel catalogo, che il pilota aggiunge dove vuole;
   i profili già fatti restano come sono.
2. **Quale ora.** Proposta: il tramonto vero, non la fine del crepuscolo
   civile.
3. **Un avviso vicino al tramonto.** Proposta: nessuno — niente suono,
   niente colore che cambia, niente «atterra».
4. **Cosa mostra il riquadro e dopo il tramonto.** Proposta: in grande il
   tempo al tramonto («0:35», ore:minuti), sotto «Civil dusk 17:07»; dopo
   il tramonto «–» e sotto i due orari; in «Ready to fly» la riga «Sunset
   16:32 · Civil dusk 17:07»; niente alba.
5. **I testi** nelle cinque lingue.

### Risposte dell'utente

1. **Dove** (2026-12-18): «Sì, così» — la riga in «Ready to fly» sotto il
   GPS, dalla posizione del telefono; il riquadro «To sunset» solo nel
   catalogo, nessun profilo o preset cambiato da solo.
2. **Quale ora** (2026-12-18): «Tutti e due» — il tramonto vero in
   grande, la fine del crepuscolo civile in piccolo sotto. «To sunset»
   conta fino al tramonto vero.
3. **Avviso** (2026-12-18): «Nessun avviso» — solo orari e minuti, come
   il resto della schermata di volo (ADR-0388: numeri, mai giudizi).
4. **Il riquadro e dopo il tramonto** (2026-12-18): «Sì, così» — «0:35»
   e sotto «Civil dusk 17:07»; dopo il tramonto «–» e sotto «Sunset
   16:32 · Civil dusk 17:07»; in «Ready to fly» «Sunset 16:32 · Civil
   dusk 17:07»; niente alba.
   **Cambiata il 2026-12-21** sulle foto dal simulatore: dopo il
   tramonto i due orari non stavano in un riquadro largo metà schermo
   («Sunset 4:31 PM · Civil…»); l'utente: «Sì, solo crepuscolo» — sotto
   il «–» solo «Civil dusk 17:06» (parte B2).
5. **I testi** (2026-12-18): «Sì, approvo» — i 3 testi della tabella
   sotto, scritti per intero nella domanda.

## Testi (approvati dall'utente il 2026-12-18, cinque lingue)

`{time}` è l'ora del telefono («16:32», «4:32 PM» in inglese).

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Sunset {time} | Tramonto {time} | Sonnenuntergang {time} | Coucher du soleil {time} | Puesta de sol {time} |
| 2 | Civil dusk {time} | Fine crepuscolo {time} | Dämmerungsende {time} | Fin du crépuscule {time} | Fin del crepúsculo {time} |
| 3 | To sunset | Al tramonto | Bis Sonnenuntergang | Jusqu'au coucher | Hasta la puesta |

Il conto «0:35» non è un testo; il «–» è `NO_VALUE`, già usato.

## Le parti (PR piccole, una alla volta, ognuna «#NNNN pronta <sha>»)

- **A — il calcolo e la riga in «Ready to fly»**: `air/sun.ts` (tramonto
  e fine del crepuscolo civile per un punto e un giorno, il conto
  ore:minuti), `air/sunsetSwitch.ts` (`SUNSET_ON = false`),
  `air/SunsetLine.tsx` (la riga, dalla posizione del telefono); in
  `ReadyToFly.tsx` un import e un blocco dietro l'interruttore; testi 1–2
  al turno i18n del Coordinatore; test deterministici (vedi sotto).
- **B — il riquadro «To sunset»**: `toSunset` in `WidgetId` e
  `WIDGET_NAME`, tolto da `WIDGETS` finché l'interruttore è spento
  (`flightLayout.ts`); il suo `case` in `FlightWidget.tsx` (il conto dal
  primo punto della traccia, «Civil dusk» sotto); testo 3 al turno i18n;
  foto dal simulatore al turno del Coordinatore, poi all'utente.
- **C — l'accensione**: `SUNSET_ON = true` col sì dell'utente; l'OTA col
  sì dell'utente dato al Coordinatore.

## File toccati

Parte 0 (`docs/TASK-622-part-0`): `docs/tasks/TASK-622.md` (nuovo),
`docs/STATUS.md` (la voce di 622), `docs/INDEX.md` (una riga),
`docs/DECISIONS.md` (la precisazione di ADR-0388 e la sua riga).

Codice (lista mandata al Coordinatore prima del codice):

- nuovi: `apps/mobile/src/air/sun.ts`, `sun.test.ts`, `sunsetSwitch.ts`,
  `SunsetLine.tsx`, `SunsetLine.test.tsx`, `sunsetWidget.test.tsx` (B);
- modificati: `apps/mobile/src/air/ReadyToFly.tsx` (A, un import e un
  blocco); `apps/mobile/src/air/flightLayout.ts` e
  `apps/mobile/src/air/FlightWidget.tsx` (B); `apps/mobile/src/i18n/it.ts`,
  `de.ts`, `fr.ts`, `es.ts` (un blocco «TASK-622» in fondo, al turno del
  Coordinatore);
- solo letti e importati, **non modificati**: `location/useCurrentPosition`,
  `air/flightUnits.ts`, `units/timeOfDay.ts`, `air/FlightEditor.tsx`,
  `navigation/trackRecorder`.

## Test

- `sun.test.ts`: tramonto e fine del crepuscolo civile a Trento (46,07 N,
  11,12 E) e Levico Terme il 21 dicembre, il 20 marzo e il 21 giugno 2026,
  confrontati coi valori del calcolatore NOAA, entro un minuto; un punto
  dell'emisfero sud e uno a ovest di Greenwich (il giorno UTC che passa);
  nessun tramonto oltre il circolo polare («–»); il conto «0:35»,
  «1:05», «–» dopo il tramonto. Fuso fissato nel test (`TZ`), nessuna
  dipendenza dall'orologio della macchina.
- `SunsetLine.test.tsx`: la riga con la posizione, nessuna riga senza;
  `ReadyToFly` uguale a prima con l'interruttore spento.
- B: il riquadro col conto e la riga sotto; «–» dopo il tramonto; con
  l'interruttore spento «toSunset» non è nel catalogo.

## Criteri di accettazione

- [x] Con l'interruttore spento l'app è uguale a prima.
- [x] In «Ready to fly», con la posizione, la riga «Sunset 16:32 · Civil
      dusk 17:07» (a Trento il 21 dicembre).
- [x] In volo, il riquadro «To sunset» nel catalogo; nessun profilo
      cambiato da solo; «–» dopo il tramonto.
- [x] Nessun suono, nessun colore, nessuna frase di consiglio.
- [x] Il calcolo entro un minuto dai valori NOAA nei test; nessuna
      libreria nuova; nessuna richiesta al server.
- [x] Testi approvati dall'utente nelle cinque lingue.

## Fuori scope

- L'alba.
- Il tramonto sulla scheda del decollo (`takeoffs/`, di TASK-609 finché
  non si accende): dopo, se l'utente lo vuole.
- Un avviso o un suono vicino al tramonto.
- Il tramonto «in quota» (più tardi che al suolo) o dietro le montagne:
  si mostra il tramonto all'orizzonte vero, come le app del meteo.
- Apple Watch.

## Esito

2026-12-21 · Done. Tutto solo nell'app, nessun server, nessuna libreria
nuova, nessuna frase della privacy.

- **A** #2368 (`6b5c9af8`): `air/sun.ts` (formula NOAA; nei test entro
  90 s da timeanddate.com a Trento, Levico Terme, Sydney, Los Angeles;
  «–» a Tromsø nel sole di mezzanotte e nella notte polare),
  `SunsetLine.tsx`, la riga in `ReadyToFly.tsx`, testi 1–2. Condizioni
  del Coordinatore: la posizione si legge solo con l'interruttore acceso e
  la riga visibile; nulla salvato né mandato (test).
- **B** #2370: il riquadro «To sunset» (`sunsetWidget.ts`, `toSunset` in
  `flightLayout.ts` e `FlightWidget.tsx`), testo 3. Un profilo salvato con
  «toSunset» e l'interruttore spento perde solo quella casella (condizione
  del Coordinatore; un'app di prima di 622 lo vede non valido e torna ai
  profili di partenza, senza bloccarsi). «Oggi» è il giorno dell'ora solare
  del punto, non del fuso del telefono: il test l'ha trovato su un Mac a
  UTC+11 (un pomeriggio a Levico contava al tramonto del giorno dopo).
- **Foto dal simulatore** (2026-12-21, iPhone 17, Expo Go con l'ora di
  Roma, posizione Levico; `out/TASK-622/shots` nella copia principale):
  «Pronto al decollo» con «Tramonto 16:31 · Fine crepuscolo 17:06», il
  riquadro prima e dopo il tramonto, il catalogo con «Al tramonto».
- **B2** #2379 (`229560f5`): dopo il tramonto solo «Civil dusk» sotto il «–» (risposta
  4 cambiata).
- **C** #2380 (`24878696`): `SUNSET_ON = true` col sì dell'utente («Sì, accendi»,
  2026-12-21).

Resta: l'OTA (Coordinatore, col sì dell'utente nella sua sessione); la
prova dell'utente in volo (riga in «Pronto al decollo» e riquadro «Al
tramonto» aggiunto a un profilo).
