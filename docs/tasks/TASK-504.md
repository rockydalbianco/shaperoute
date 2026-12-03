# TASK-504 — La corsa senza ridisegnare tutta l'app

**Stato**: Done (2026-12-02) — parte 0 #1806, A #1813, B #1861; `MuW`
non si ridisegna più durante la corsa (vedi «Esito»)
**Fase**: 5 · **Branch**: `docs/TASK-504-part-0` (parte 0)
**ADR**: nessuno nuovo (il disegno non cambia scelte scritte) · assegnata
dal Coordinatore (fork 3), 2026-12-02

## Obiettivo

Durante una corsa un punto GPS, o una lettura della bussola, ridisegna
solo ciò che li mostra (mappa, pannello, striscia in alto, freccia) e non
la radice dell'app. I numeri che crescono con la corsa (salita, tempo
dell'ultimo km, parziali) si aggiornano per somma, senza ripassare tutta
la traccia a ogni punto.

## Da dove viene

La lettura del codice del 2026-11-23 (O1–O15, tutte approvate
dall'utente), **O3** in `out/prova-app-2026-11-23/PROPOSTE.md`: «lo stato
della corsa vive in `App.tsx`: ogni punto, e la bussola fino a 4 volte al
secondo, ridisegna tutto e ricopia l'intero elenco dei punti». Proposta:
lo stato della corsa in un deposito a parte, letto solo dal pannello e
dalla mappa; salita e distanza aggiornate per somma.

## Contesto da leggere

- `apps/mobile/App.tsx`, funzione `MuW`: righe ~893–1040 (gli hook della
  corsa) e ~1655–1965 (dove lo stato arriva a banner, freccia, mappa,
  pannelli).
- `src/navigation/useFreeRun.ts`, `src/navigation/useNavigation.ts`,
  `src/map/useHeadingUpMap.ts`, `src/navigation/useCompass.ts`.
- `src/navigation/trackRecorder.ts` (`addFix`), `runMetrics.ts`
  (`climbM`, `unitTimesMs`, `splits`), `runStats.ts` (`lastKmS`).
- `src/screens/RunPanel.tsx` (`useRunNumbers`),
  `src/screens/RunDashboard.tsx` (`RunCard`, i parziali).
- `src/map/MapView.tsx` righe ~460–550: la linea della corsa già mandata
  alla pagina della mappa a pezzi (TASK-496, `grownFrom`/`extendTrack`).
- `docs/tasks/TASK-496.md` e l'aggiunta ad ADR-0264 (il file e il diario
  della corsa: questo task non li tocca).

## Verificato su `main` (`0eec8619`, 2026-12-02)

Il codice è cambiato dal 23-11: lo stato non è più scritto a mano in
`App.tsx`, ma sta in tre hook **chiamati dentro `MuW`**, la radice
dell'app (sotto `ProfileLayer`). Ogni loro `setState` ridisegna `MuW` e,
con essa, tutto ciò che `MuW` disegna.

- **Corsa libera**: `useFreeRun` fa `setState({ status: "running", track,
  position })` a ogni punto (`useFreeRun.ts:153`); in `MuW`
  `freeLine = freeTrack.fixes.map(...)` (`App.tsx:916`) e
  `heading = headingDeg(runTrack)` (`App.tsx:970`).
- **Corsa su un percorso**: `useNavigation` fa lo stesso a ogni punto
  (`useNavigation.ts:219–300`).
- **Bussola**: `useHeadingUpMap` (`App.tsx:1036`) usa `useCompass`, che
  tiene una lettura al massimo ogni 250 ms quando l'ago si sposta di 2°
  (`COMPASS_EVERY_MS`, `COMPASS_STEP_DEG`), sulle pagine «Compass» e
  «Map» della corsa (non in tasca). Più `latest` e `facing` (una svolta
  al massimo ogni 400 ms). E su «Compass» la mappa che gira chiama
  `onTurned`, che in `useTurnedMap` è `setShown`: un ridisegno di `MuW` a
  ogni passo del giro. Misurato: 34 ridisegni al secondo (sotto).
- **Le schede non sono montate** durante la corsa (`page === -1`,
  `App.tsx:2071`): il costo è `MuW` stessa (≈1.200 righe di hook e conti
  prima del `return`) più mappa, `MapScreen`, banner e pannello.
- **Mappa già a pezzi**: `MapView` manda alla pagina solo i punti nuovi
  della linea (TASK-496). Il problema non è il ponte verso la mappa.
- **La copia dei punti costa poco**: `addFix` ricopia l'elenco
  (`[...track.fixes, fix]`, `trackRecorder.ts:239,243`) ma a 7.200 punti
  sono ~5 µs (sotto). Non vale la pena cambiarla.
- **Il costo che cresce sta nei conti**: a ogni punto, con la traccia
  nuova, `useRunNumbers` rifà `lastKmS` (→ `unitTimesMs`) e `climbM`
  (`RunPanel.tsx:168–169`), e `RunCard` rifà `climbM` e `splits` (→
  `unitTimesMs`, `RunDashboard.tsx:144,801`). Ognuno ripassa tutta la
  traccia, con `stepAt` → `activeBetween` per ogni passo.
- `endRun()` / `endFreeRun()` (`App.tsx:1110,1122`) leggono la corsa dal
  registratore (`trackStore`), non dallo stato di React: `MuW` non ha
  bisogno della traccia per chiudere la corsa.

## Parte 0 — misura

### 1. Il lavoro per punto, in Node (jest, V8)

Un file di prova mai committato (`t504bench.test.ts`), tracce di 600,
3.600 e 7.200 punti (10 min, 1 h, 2 h a un punto al secondo), µs per
chiamata, media di 200:

| punti | `addFix` | `freeLine` (map) | `headingDeg` | `climbM` | `lastKmS` | `splits` |
|------:|---------:|-----------------:|-------------:|---------:|----------:|---------:|
|   600 |        5 |               10 |            5 |       55 |       525 |      530 |
| 3.600 |       10 |               20 |            5 |      315 |     3.280 |    3.270 |
| 7.200 |        5 |               50 |            0 |      655 |     7.470 |    6.905 |

A ogni punto girano `lastKmS` + `splits` + 2 × `climbM`: **~7,5 ms a 1 h,
~15,7 ms a 2 h** in V8 con JIT. Hermes interpreta (niente JIT): sul
telefono il numero è più alto (la misura nel simulatore, sotto).

### 2. I ridisegni nel simulatore (Hermes)

Turno del Coordinatore, 2026-12-02. iPhone 17e, Expo Go, copia staccata
di `main` (`0eec8619`) in `/Volumes/T9/Progetti/tmp/task504/app`, Metro
`--no-dev --minify`. Sonde (`misure/misura.patch`, mai committate):
cronometro render → `useLayoutEffect` su `MuW` (copre tutto ciò che
disegna) e su `RunCard`, contatori di render. Corsa libera camminata con
`simctl location` a 5 m/s (un punto al secondo), 60 s per prova; corsa già
lunga con un `seed` di punti; sport forzato a «run» e file della corsa in
una cartella a parte, solo nella copia (la corsa di sci di fondo del
device non è stata toccata). Bussola finta: una lettura ogni 100 ms, l'ago
gira di 3–7° a lettura (~50°/s, più di quanto giri un telefono in mano).

| prova | ridisegni di `MuW`/s | ms per ridisegno (mediana · p90) | JS in `MuW`, ms/s |
|---|---:|---:|---:|
| corta, pagina «Map» | 1,0 | 7,3 · 11,5 | 7 |
| 3.600 punti (1 h), «Map» | 1,0 | 14,8 · 23,2 | 17 |
| 7.200 punti (2 h), «Map» | 1,0 | 16,6 · 20,7 | 17 |
| 3.600 punti, «Data» | 1,0 | 20,9 · 23,8 | 20 |
| corta, bussola, «Map» (freccia sola) | 5,6 | 4,5 · 6,2 | 29 |
| corta, bussola, «Compass» (mappa che gira) | **34,4** | 6,5 · 8,4 | **248** |

- **Un punto ridisegna tutta `MuW`**: un ridisegno per punto, 7 ms a
  corsa appena partita, che crescono con la corsa (i conti della parte A).
- **Il costo che cresce c'è anche su Hermes**: +7,5 ms a 1 h, +9 ms a 2 h
  sulla pagina «Map»; su «Data» (`splits` in più) 21 ms per punto a 1 h.
  Lì anche ogni scatto dell'orologio del pannello, senza punto nuovo,
  costa 17,4 ms a 3.600 punti (4 ms a corsa corta): con la parte A gli
  stessi conti trovano la cache e tornano subito.
- **La bussola è il caso peggiore**: su «Compass» `MuW` si ridisegna 34
  volte al secondo, un quarto del tempo di JavaScript. Sulla pagina «Map»,
  dove la mappa non gira, 5,6 volte: le circa 28 in più vengono dal giro
  della mappa (`onTurned` → `setShown` di `useTurnedMap`). Per questo
  anche `useTurnedMap` va nel motore della mappa (parte B).
- I figli di `MuW` (`MapScreen`, `MapView`, `FreeRunBanner`,
  `FreeRunCard`, `NorthArrow`) si ridisegnano a ogni ridisegno di `MuW`:
  contatori uguali a quello di `MuW` in tutte le prove.

Dati grezzi e riepilogo: `/Volumes/T9/Progetti/tmp/task504/misure/`
(`runs/*.json`, `riepilogo.txt`).

## Disegno

Due parti indipendenti. La A non tocca `App.tsx` e può andare subito; la
B aspetta il turno di `App.tsx` (coda 526 A3 → 523 D → 446 A → 504 B).

### A — I conti per somma (`runMetrics.ts`)

`climbM` e `unitTimesMs` (e con essa `lastKmS`, `kmTimesMs`, `splits`)
ricordano dove erano arrivati e, se la traccia nuova è la stessa di prima
con punti in più in fondo, ripartono da lì.

- Una cache per corsa: `WeakMap` con chiave **l'oggetto del primo punto**
  (`addFix` ricopia l'elenco ma tiene gli stessi oggetti, quindi il primo
  punto è lo stesso per tutta la corsa; corse diverse hanno primi punti
  diversi). Dentro: l'indice e l'oggetto dell'ultimo punto contato,
  l'elenco `pauses` visto, e lo stato del conto (per `climbM`: `from`,
  `climbed`; per `unitTimesMs`, per ogni `unitM`: `metres`, `ms`,
  `times`).
- Si riparte dalla cache solo se `track.fixes[indice] === ultimo punto`
  e `track.pauses === pauses viste`; altrimenti (pausa nuova o chiusa,
  diario riletto, traccia diversa) il conto si rifà intero, come oggi.
- Le funzioni restano pure per chi le chiama: stesso risultato, stessa
  firma. Nessun chiamante cambia, quindi né `RunPanel.tsx` né
  `RunDashboard.tsx` (che è della bozza #1798 di 528 B).
- Test deterministici: tracce casuali con seme fisso, cresciute punto per
  punto con pause, auto-pause, `gap`; a ogni passo il risultato con la
  cache è identico al conto intero (la funzione di oggi, tenuta nel test
  come riferimento).

La distanza è già per somma (`track.distanceM`, `addFix`).

### B — Lo stato della corsa fuori da `MuW`

Gli hook restano come sono; cambiano **dove sono chiamati** e **chi
legge il loro risultato**.

1. **Deposito** `src/navigation/liveRun.ts` (nuovo): `{ free,
   navigation, mapTurn }` con `publishLiveRun`/`subscribeLiveRun`/
   `liveRun()` e un `useLiveRun(selettore)` su `useSyncExternalStore` di
   React, come già `stretchChoice.ts` (nessuna dipendenza nuova).
2. **Motori** `src/navigation/LiveRunDrivers.tsx` (nuovo): tre componenti
   che disegnano `null` e chiamano gli hook di oggi —
   `<FreeRunDriver active>` → `useFreeRun`, `<NavigationDriver …>` →
   `useNavigation` con gli stessi argomenti di oggi,
   `<MapTurnDriver rotationDeg on navigating>` → `useTurnedMap` e
   `useHeadingUpMap` (prende `trackDeg` e `lastFixMs` dal deposito).
   Anche `useTurnedMap` va nel motore: tiene `shown` (`onTurned:
   setShown`), che sulla pagina «Compass» cambia a ogni giro della mappa;
   `MuW` passa solo l'angolo del disegno (l'argomento di oggi di
   `useTurnedMap`). Ognuno pubblica il risultato nel deposito in un
   `useLayoutEffect`, il motore della mappa solo se un campo è cambiato.
   Il `setState` degli hook ridisegna solo il motore, non `MuW`.
   `useFreeRun.ts`, `useNavigation.ts`, `turnedMap.ts`,
   `useHeadingUpMap.ts`, `useCompass.ts` non cambiano.
3. **Viste collegate** `src/navigation/LiveRunViews.tsx` (nuovo): involucri
   sottili che leggono dal deposito e passano le stesse props di oggi ai
   componenti di oggi: `LiveRunMap` (le props «vive» di `MapView`:
   `track`, `following`, `heading`, `facing`, `progress`, `bearing`,
   `turn`, `onTurned`; le altre arrivano da `MuW` come ora),
   `LiveFreeRunBanner`, `LiveNavigationBanner`, `LiveNorthArrow`,
   `LiveFreeRunCard`, `LiveNavigationCard`. `freeLine` e `headingDeg` si
   calcolano qui, una volta per punto.
4. **`App.tsx`**: al posto delle tre chiamate di hook i tre motori; al
   posto di `MapView`, banner, freccia e pannelli della corsa le viste
   collegate. `MuW` legge dal deposito solo ciò che cambia di rado, con
   un selettore: il primo punto (`freeStart`) e se la mappa ha la
   freccia (`mapTurn.arrow`, per la prop `compass` di `MapScreen`).
   Circa 50 righe cambiate, nessuna aggiunta di schermate.

I file nuovi di B sono già scritti, col via del Coordinatore, sul branch
`feat/TASK-504-b-live-run` (`b76a0425`, 9 test verdi, `tsc` pulito);
`App.tsx` si aggiunge al suo turno.

Risultato atteso: a ogni punto si ridisegnano il motore (vuoto) e le
viste collegate; a ogni lettura della bussola il motore della bussola,
la mappa e la freccia. `MuW` si ridisegna solo all'inizio e alla fine
della corsa, e per ciò che la riguarda (un tocco, un cambio di pagina).

Test: `liveRun.test.ts` (il deposito, il selettore che non ridisegna se
il valore è uguale); `LiveRunDrivers.test.tsx` (un punto della corsa,
con o senza percorso, e una lettura della bussola finta ridisegnano chi
legge il deposito e non il genitore che conta i suoi render; un punto che
non cambia il giro della mappa non ridisegna la freccia; smontati i
motori, il deposito torna a «nessuna corsa»). Le prove dell'app che già esistono (`__tests__/AppFreeRun`,
`AppReopenRun`, `AppRunOwner`, `AppStretch`, `AppEditRun`, … con
`expo-location` finto) restano verdi senza cambiare: sono la rete
che dice che il comportamento è lo stesso.

### Cosa non cambia

Il file e il diario della corsa (ADR-0264 e la sua aggiunta), la voce,
la Live Activity, la mappa nella pagina web, ciò che l'utente vede.
Nessun testo nuovo, nessun colore, nessuna scelta di prodotto.

## Criteri di accettazione

- [x] A: `climbM`, `unitTimesMs`, `lastKmS`, `splits` danno lo stesso
      risultato del conto intero su tracce casuali cresciute punto per
      punto (con pause), in un test deterministico.
- [x] A: a 3.600 punti un punto nuovo costa a `lastKmS` + `splits` +
      `climbM` meno di 0,2 ms in jest (oggi ~7 ms).
- [x] B: in un test, un punto GPS finto non ridisegna `MuW` (contatore di
      render del genitore fermo) e ridisegna mappa e pannello.
- [x] B: le prove `__tests__/App*.test.tsx` che toccano la corsa passano
      senza cambiare.
- [x] B: nel simulatore (turno del Coordinatore), con la stessa sonda
      della parte 0, `MuW` scende a 0 ridisegni al secondo durante la
      corsa camminata.

## File toccati

Parte 0 (questa PR): `docs/tasks/TASK-504.md`, `docs/STATUS.md` (la voce
del task), `docs/INDEX.md` (una riga).

Parte A:

```
apps/mobile/src/navigation/runMetrics.ts
apps/mobile/src/navigation/growingTrack.ts        (nuovo)
apps/mobile/src/navigation/growingTrack.test.ts   (nuovo)
```

Parte B (al turno di `App.tsx`):

```
apps/mobile/App.tsx
apps/mobile/src/navigation/liveRun.ts               (nuovo)
apps/mobile/src/navigation/liveRun.test.ts          (nuovo)
apps/mobile/src/navigation/LiveRunDrivers.tsx       (nuovo)
apps/mobile/src/navigation/LiveRunDrivers.test.tsx  (nuovo)
apps/mobile/src/navigation/LiveRunViews.tsx         (nuovo)
apps/mobile/src/tabs/TabSwipeOwners.test.ts         (una riga: la mappa di LiveRunViews
                                                    fra quelle sotto tutto; sì del
                                                    Coordinatore, 2026-12-03)
```

Chiusura (PR docs): `docs/tasks/TASK-504.md`, `docs/STATUS.md` (esce la
voce), `docs/archive/COMPLETATI.md` (una riga).

Non tocca: `useFreeRun.ts`, `RunDashboard.tsx`,
`modules/live-activity/**` (bozza #1798 di 528 B), `useNavigation.ts`,
`useHeadingUpMap.ts`, `useCompass.ts`, `MapView.tsx`, `trackRecorder.ts`,
`trackStore.ts`.

## Fuori scope

- `addFix` che ricopia l'elenco dei punti: costa microsecondi, la
  struttura immutabile della traccia resta.
- La mappa e l'orologio in tasca (TASK-496), il file della corsa.
- `TabShell` che ridisegna le pagine quando `App.tsx` crea le funzioni di
  render ogni volta (rimasto da TASK-503): è fuori dalla corsa, le schede
  non sono montate mentre si corre.
- Spezzare `App.tsx` in più file oltre a ciò che serve qui.

## Esito

Fatto il 2026-12-02: parte 0 #1806, A #1813, B #1861 (più un commit che fa
leggere alla mappa solo `facing`, `turn` e `onTurned` del giro, non
`shown`). A: un punto nuovo costa a `lastKmS` + `splits` + `climbM` circa
5 µs a 3.600 punti (prima ~7 ms).

Rimisura al simulatore (iPhone 17e, Expo Go `--no-dev --minify`, stessa
sonda della parte 0, ultimi 60 s, mediana):

| prova | prima: `MuW` | prima: ms per ridisegno | dopo: `MuW` | dopo: ms per punto |
|---|---:|---:|---:|---:|
| corta, «Map» | 1/s | 7,3 | 0 | 7,3 |
| 1 h, «Map» | 1/s | 14,8 | 0 | 9,7 |
| 2 h, «Map» | 1/s | 16,6 | 0 | 10,1 |
| 1 h, «Data» | 1/s | 20,9 | 0 | 22,0 |
| bussola, «Compass» | 34,4/s · ~248 ms JS/s | 6,5 | 0 | ~50 ms JS/s |

Su «Compass» ora si ridisegnano la freccia (34/s × 0,9 ms), il motore
della bussola (38/s × 0,3 ms) e la mappa (2,8/s); `MuW` 5–6 volte in tutta
la corsa, all'avvio. Dati in `/Volumes/T9/Progetti/tmp/task504/misure`
(`runs-b/`, `riepilogo-b.md`).

**Seguito** (non di questo task): ciò che resta per punto è la scheda dei
numeri, `RunCard` in `RunDashboard.tsx`: ~6–8 ms su «Map», 18,7 ms su
«Data» a 1 h. Il file è della bozza #1798 (528 B); da riprendere quando
#1798 è in `main`.
