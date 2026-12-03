# TASK-534 — Volo e batteria: mappa 3D, calcoli della traccia, GPS di «Pronto al volo», tasca al decollo

**Stato**: Done · 2026-12-03 · A #1887, B #1902, C #1917; restano l'OTA
e la prova dell'utente in volo (sotto, «Esito»)
**Fase**: 5 · **Filone**: Parapendio (filoni del 2026-11-26)
**Branch**: parte 0 `docs/TASK-534-part-0` (senza PR, la raccoglie il
Coordinatore); poi una PR per parte: `feat/TASK-534-a-gps-pocket`,
`feat/TASK-534-b-flight-map`, `feat/TASK-534-c-flight-sums`
**ADR**: ADR-0435 (dal Coordinatore, fork 3, il 2026-12-03)
**Dipende da**: TASK-479 (lo schermo del volo, ADR-0388), TASK-305 R5b
(«Ready to fly»), TASK-496 (lo stesso lavoro fatto sulla mappa della
corsa: `FOLLOW_MS = 250`, niente invii in tasca, `useRunSeen`)
**Si incrocia con**: TASK-523 G4 (il restyle delle pagine del volo:
`FlightFinishCard.tsx`, `FlightPage.tsx`, `ReadyToFly.tsx`,
`FlightsMonth.tsx`, `FlightBests.tsx`, `takeoffs/TakeoffsButton.tsx` —
**questo task non li tocca**), TASK-528 B (bozza #1798, tiene
`RunDashboard.tsx`: **non si tocca**, l'uscita dalla tasca passa da un
file nuovo), TASK-526 C (la modalità parapendio, non partita)

## Obiettivo

Le «Migliorie 12-03» (`out/prova-app-2026-12-03/PROPOSTE.md`, gruppo A:
O1, O2, O3 + U8, O4; righe complete in
`out/prova-app-2026-12-03/lettura/attivita-batteria-wear.md`, punti 1–3 e
14; schermata `shots/s31-parapendio-gps-acceso-subito.png`). In un volo di
ore lo schermo resta acceso: oggi la mappa 3D anima quasi sempre, la
traccia intera si riscorre 2–3 volte al secondo anche in tasca, e il GPS
più preciso gira appena si apre la scheda «Disegna» col parapendio, anche
mentre si legge il Feed.

Alla fine: la mappa del volo disegna solo quando si vede e si muove con
passi corti; lo schermo del volo fa calcoli che non crescono con la durata
del volo e non calcola nulla quando non si vede (i suoni del vario restano);
il GPS di «Pronto al volo» gira solo con la pagina a schermo e l'app
davanti; al decollo con la tasca accesa si esce dalla tasca e si apre lo
schermo del volo. Solo app (OTA). Nessun numero mostrato cambia.

## Contesto da leggere

- `out/prova-app-2026-12-03/PROPOSTE.md` sezione A (O1–O4) e U8.
- `out/prova-app-2026-12-03/lettura/attivita-batteria-wear.md` punti 1, 2,
  3, 14.
- `tasks/TASK-496.md` (la stessa cura sulla mappa della corsa) e
  `apps/mobile/src/navigation/runSeen.ts`, `navigation/pocketOn.ts`.
- `tasks/TASK-479.md` parti B1 (lo schermo che si apre da solo), C (vario),
  E2 (spazi aerei).

## La scelta dell'utente (2026-12-03)

**O4 — lo schermo del volo e la modalità tasca** («Sì, esci dalla
tasca»): al decollo, se la modalità tasca è accesa, si esce dalla tasca
(torna la luminosità, si spegne lo schermo nero) e si apre lo schermo del
volo, come oggi senza tasca. Scartata: «Resta in tasca» (lo schermo del
volo non si apre da solo finché la tasca è accesa).

## Parti

### A — GPS di «Pronto al volo», «Non disponibile», tasca al decollo (O3, U8, O4)

- **O3**: `useGpsAccuracy` legge il GPS solo se `on` **e** la pagina è a
  schermo (`OnScreenContext`, `ui/backLayers.ts:60`) **e** l'app è attiva
  (`AppState` «active»). Precisione `Accuracy.High` ogni 2000 ms (basta per
  mostrare l'errore). Il cancello sta **dentro** `useGpsAccuracy.ts`:
  `FlightPage.tsx` (di 523 G4) resta com'è, con `useGpsAccuracy(true, …)`.
- **U8**: sotto il titolo «Vento in quota» (`WIND_TITLE`) il testo senza
  vento diventa «Non disponibile» (`NO_WIND` = chiave nuova «Not
  available» in it/es/de/fr; la chiave vecchia «Wind aloft not available»
  si toglie se non la usa più nessuno).
- **O4**: un file nuovo `navigation/pocketExit.ts` con `exitPocket()`:
  chiama l'uscita della tasca registrata da `usePocketMode` mentre è
  montato (nessuna se non c'è). `useFlightScreen`, al passaggio
  «foot → air» con la registrazione viva, chiama `exitPocket()` e apre lo
  schermo (sempre dopo l'avviso del primo volo, come oggi).

### B — La mappa del volo (O1)

- `flightMapPage.ts`: `FOLLOW_MS` da 900 a 250 ms (come la corsa); il
  contatore fps (`FPS_EVERY_MS`, `:474-489`) solo in sviluppo (la pagina
  riceve `__DEV__`), in produzione nessun `render` contato né messaggio.
- `FlightMap.tsx`: prop nuova `seen`; con `seen` falso non manda alla
  pagina `setPilot`, `setTrack`, `setAirspace`, `setTask`; tornato visto,
  una volta lo stato attuale. `flightMapFps` resta solo in sviluppo.
- `FlightScreen.tsx`: il widget «map» è montato solo sulla pagina dei
  widget che si vede (`page`); sulle altre pagine un riquadro vuoto della
  stessa misura. `seen` = `useRunSeen(live)` (app davanti, niente tasca).
- La mappa della corsa sotto lo schermo del volo (Android,
  `navigation/LiveRunViews.tsx:40-73`): un file nuovo
  `navigation/mapCovered.ts` (`setMapCovered`/`useMapCovered`, come
  `pocketOn.ts`); lo schermo del volo lo accende mentre è aperto e
  `map/MapView.tsx` lo tratta come la tasca (una riga:
  `const pocket = usePocketOn() || useMapCovered();` più l'import).

### C — I calcoli dello schermo del volo (O2)

- **Un solo orologio**: `FlightScreen` non ha più il suo `useNow`
  (`FlightScreen.tsx:364`), prende `nowMs` da `FlightLive`; `FlightScreen`
  in `React.memo`. L'orologio di `FlightLive` gira solo se visto
  (`useRunSeen`).
- **Il vario tace senza orologio**: `useVarioSound` e `useAirspaceAlert`
  non dipendono più dal tick; il silenzio quando i fix si fermano è un
  `setTimeout` riarmato a ogni fix; `useAirspaceAlert` ricalcola
  `nearAirspaces` solo al cambio di fix (l'ora serve solo ai 60 s di
  ripetizione).
- **`phaseNow`** in `useMemo([track, marks])` (`FlightLive.tsx:65`).
- **Incrementali o dalla fine**: altezza massima in `instrumentNow`
  (`instrument.ts:186-195`) e in `flightNow` (`flight.ts:115-137`) tenuta
  per traccia che cresce (come `navigation/growingTrack.ts`/`walkFixes`);
  `altitudeSeries` e `placeSeries` cercano l'inizio della finestra dalla
  fine (come `lastWindow`, `instrument.ts:82-89`); `profileBands` coi
  riquadri degli spazi aerei in cache (`WeakMap`, come
  `airspaceNear.ts:60-75`); `circlings` incrementale (riprende dal punto
  già visto, come `taskProgress.ts:206-240`).
- **Ogni 5 s, non ogni secondo**: `airspaceFeatures` calcolato quando
  `FlightMap` lo manda (dentro il suo effetto); `nearestLanding` e la
  copia di `allWaypoints` in `useMemo` sul fix.
- **Non visto, niente calcoli**: con `seen` falso lo schermo del volo non
  ricalcola nulla; restano i suoni (vario, spazi aerei, boe).

## Criteri di accettazione (deterministici, jest)

**A**
1. `useGpsAccuracy(true, watch)` con `OnScreenContext` = false non chiama
   `watch`; tornato true lo chiama una volta; tornato false la funzione di
   stop è chiamata.
2. Con `AppState` che passa a «background» (o «inactive») lo stop è
   chiamato; tornata «active» `watch` riparte.
3. `watchAccuracy` chiama `watchPositionAsync` con
   `{ accuracy: Accuracy.High, timeInterval: 2000, distanceInterval: 0 }`
   (mock di `expo-location`).
4. `FlightPage.test.tsx` passa **senza modifiche** (il file non è nel diff).
5. `WindCard` senza vento mostra «Wind aloft» e sotto «Not available»; in
   italiano «Vento in quota» e «Non disponibile»; il testo «Vento in quota
   non disponibile» non compare.
6. `useFlightScreen`: con la tasca accesa (`usePocketMode` montato ed
   entrato) e la fase da «foot» ad «air», dopo l'avviso del primo volo
   `open` è true **e** `usePocketOn()` è false e la luminosità salvata è
   rimessa (mock di `expo-brightness`).
7. Senza tasca accesa il comportamento di oggi non cambia: `exitPocket()`
   senza `usePocketMode` montato non fa nulla e non lancia.
8. `usePocketMode.test.ts` passa; un test nuovo: smontato `usePocketMode`,
   `exitPocket()` non chiama la sua uscita vecchia.

**B**
9. L'HTML di `flightMapPage` ha `FOLLOW_MS` ≤ 250 e, con `dev` falso, non
   contiene `map.on("render"` né il messaggio `fps`; con `dev` vero sì.
10. `FlightMap` con `seen={false}`: zero chiamate `injectJavaScript` per
    `setPilot`/`setTrack`/`setAirspace`/`setTask` su 10 fix nuovi; con
    `seen` che torna true, esattamente una `setPilot` e una `setTrack`.
11. `FlightScreen` con il layout «Thermal» (mappa a pagina 2): a pagina 1
    la mappa non riceve nessuna `setPilot`; dopo lo scorrimento a pagina 2
    ne riceve una. *Cambiato in corso d'opera (deciso dall'agente su delega
    dell'utente, approvato dal Coordinatore il 2026-12-03): la mappa sulle
    altre pagine resta montata ma ferma (`seen` false, nessun messaggio,
    MapLibre non disegna) invece di essere smontata, per non ricaricare
    WebView e tile a ogni scorrimento. Prima diceva: a pagina 1
    `queryByTestId` della mappa è null.*
12. Con lo schermo del volo aperto `useMapCovered()` è true, chiuso è
    false; `MapView` con `mapCovered` acceso non manda il runner né la
    traccia alla pagina (stessa prova del test della tasca della
    TASK-496).

**C**
13. **Stessi numeri**: su tre tracce fisse (volo corto, volo di termiche,
    volo di 3 h sintetico da 10 800 fix) `flightScreenData`, `flightNow`,
    `instrumentNow`, `altitudeSeries`, `placeSeries`, `profileBands`,
    `circlings`, `phaseNow` danno esattamente gli stessi risultati della
    versione di oggi (copia di riferimento nel test, `toEqual`).
14. `circlings` incrementale: aggiungere un fix a una traccia di N fix
    proietta al massimo un numero costante di fix (contatore della
    proiezione nel test), non N.
15. `profileBands` chiamata due volte sullo stesso file di spazi aerei
    calcola i riquadri una volta sola (spia sulla funzione del riquadro).
16. Un render di `FlightScreen` al secondo: con `FlightLive` montato e
    timer finti, in 10 s di fix a 1 Hz i render di `FlightScreen` sono
    ≤ 11 (contatore nel test), oggi ~30.
17. Vario: con i fix fermi, il suono tace dopo lo stesso intervallo di oggi
    anche con l'orologio di `FlightLive` spento (tasca accesa); test con
    timer finti in `useVarioSound.test.ts`.
18. Con `seen` falso, 10 fix nuovi non chiamano `instrumentNow` né
    `profileBands` (spie), e il vario suona ancora.

**Sempre**: `tsc` pulito; test toccati verdi in locale, suite intera in CI.
**Fuori dai test**: prova sul telefono dell'utente dopo l'OTA (un volo, o
una registrazione parapendio simulata a piedi): la mappa segue, i numeri
sono quelli di prima, la tasca al decollo si spegne.

## File toccati

Nessun file di 523 G4 né di #1798. I file `i18n/*.ts` sono solo
aggiunte di chiavi (come ogni task).

**Parte A**
- `apps/mobile/src/air/useGpsAccuracy.ts`
- `apps/mobile/src/air/useGpsAccuracy.test.ts` (nuovo)
- `apps/mobile/src/air/WindCard.tsx`, `apps/mobile/src/air/WindCard.test.tsx`
- `apps/mobile/src/i18n/it.ts`, `es.ts`, `de.ts`, `fr.ts` (chiave «Not
  available»; tolta «Wind aloft not available» se inusata)
- `apps/mobile/src/air/useFlightScreen.ts`
- `apps/mobile/src/air/useFlightScreen.test.ts` (nuovo)
- `apps/mobile/src/navigation/pocketExit.ts` (nuovo)
- `apps/mobile/src/navigation/usePocketMode.ts`,
  `apps/mobile/src/navigation/usePocketMode.test.ts`

**Parte B**
- `apps/mobile/src/air/flightMapPage.ts`, `flightMapPage.test.ts`
- `apps/mobile/src/air/FlightMap.tsx`, `FlightMap.test.tsx`
- `apps/mobile/src/air/FlightScreen.tsx`, `FlightScreen.test.tsx`
- `apps/mobile/src/navigation/mapCovered.ts` (nuovo)
- `apps/mobile/src/map/MapView.tsx` (solo la riga della tasca e l'import)
- `apps/mobile/src/map/MapViewFlightScreen.test.tsx` (nuovo)

**Parte C**
- `apps/mobile/src/air/FlightLive.tsx`
- `apps/mobile/src/air/FlightLive.test.tsx` (nuovo)
- `apps/mobile/src/air/FlightScreen.tsx`, `FlightScreen.test.tsx` (dopo B)
- `apps/mobile/src/air/useFlightScreenData.ts`
- `apps/mobile/src/air/instrument.ts`, `instrument.test.ts`
- `apps/mobile/src/air/flight.ts`, `flight.test.ts`
- `apps/mobile/src/air/airspaceProfile.ts`, `airspaceProfile.test.ts`
- `apps/mobile/src/air/thermal.ts`, `thermal.test.ts`
- `apps/mobile/src/air/useAirspaceAlert.ts`, `useAirspaceAlert.test.ts`
- `apps/mobile/src/air/useVarioSound.ts`, `useVarioSound.test.ts`
- `apps/mobile/src/air/flightSumsSame.test.ts` (nuovo: il criterio 13)

**Docs** (sul branch docs, li raccoglie il Coordinatore): questo file,
la voce in `docs/STATUS.md`, la riga in `docs/INDEX.md`.

## Esito

Fatto il 2026-12-03: il volo consuma meno con gli stessi numeri (ADR-0435).

- Parte A: PR #1887, in main (e8e6f30f). GPS di «Pronto al volo» solo a
  schermo e app davanti, `High` ogni 2 s; «Non disponibile»; al decollo
  la tasca si spegne e si apre lo schermo del volo. Foto e video in
  `out/TASK-534/A/`.
- Parte B: PR #1902, in main (01741ac6). La mappa del volo ferma quando
  non si vede (montata, `seen` falso: il criterio 11 è cambiato, vedi
  sopra), il pilota seguito in 250 ms, la mappa della corsa ferma sotto lo
  schermo del volo. Video `out/TASK-534/B/b1-mappa-del-volo.mp4`, «Sì, va
  bene» dell'utente il 2026-12-03.
- Parte C: PR #1917, in main (3e886384). Un orologio solo legato ai fix, lo
  schermo del volo in `React.memo` e fermo quando non si vede, il vario
  che tace con un timer, i conti che crescono col volo; stessi numeri
  (criteri 13–18). Niente di visibile: armata col sì permanente.

**Resta**: l'OTA (lo pubblica il Coordinatore) e la prova dell'utente in
volo o con un volo simulato sul telefono: con lo schermo del volo aperto
la mappa segue il pilota senza ritardo; in tasca il vario suona e smette
5 s dopo che il GPS si ferma; al decollo la tasca si spegne da sola.
