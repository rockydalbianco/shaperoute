# TASK-502 — Feed all'apertura e foto delle mappe

**Stato**: Done (2026-12-02) — parte 0 (#1762, #1768, #1775), parte A
(#1771) e parte B (#1782) in `main`, uscite con l'OTA 28; resta la prova
sull'iPhone, vedi «Esito»
**Fase**: 5 · **Branch**: `docs/TASK-502-part-0` (#1762),
`docs/TASK-502-part-0-numbers` (#1768), `docs/TASK-502-answer-1` (#1775),
`feat/TASK-502-a-map-picture-files` (#1771), `feat/TASK-502-b-saved-feed`
(#1782), `docs/TASK-502-closing`
**ADR**: aggiunta ad ADR-0131 (nessun numero nuovo) · assegnata dal
Coordinatore (fork 3), 2026-11-29

## Obiettivo

Aprendo l'app, «Feed» e le mappe sotto i disegni arrivano prima e costano
meno memoria: la prima pagina del Feed e le foto delle mappe restano sul
telefono fra un'apertura e l'altra, la memoria delle foto ha un tetto, la
pagina che le scatta non viene ricreata a ogni ondata.

## Da dove viene

La lettura del codice del 2026-11-23 (O1–O15, tutte approvate
dall'utente), **O12**: «Feed non salvato sul telefono; foto delle mappe
rifatte a ogni apertura, pagina che scatta distrutta e ricreata, memoria
senza tetto». ADR-0131 diceva già «serve un tetto alle foto in memoria».

## Contesto da leggere

- ADR-0131 (`grep -n "## ADR-0131 —" docs/archive/DECISIONS-fino-al-2026-11.md`)
  e la sua riga per TASK-332 (foto anche nella griglia del profilo).
- ADR-0406 (TASK-507): i dati del telefono per account,
  `account/phoneOwners.ts`.
- `apps/mobile/src/feed/useFeed.ts`, `feed/FeedMaps.tsx`,
  `feed/feedMapPage.ts`, `screens/FeedScreen.tsx`, `storage/keptList.ts`.

## Verificato su `main` (`758d78a3`, 2026-11-30)

- `useFeed.ts:52-54`: le pagine lette stanno in una `Map` in memoria per
  scheda; a ogni apertura a freddo la scheda mostra `FeedSkeleton`
  (`FeedScreen.tsx:492-494`) finché `GET /feed` non risponde. La lista
  parte con `initialNumToRender={2}`, `windowSize={5}`.
- `FeedMaps.tsx:25`: le foto sono data URL JPEG (0,85, alla densità della
  WebView: ~1083×672 px per una scheda del Feed su un iPhone a 3×) in una
  `Map` senza tetto, perse a ogni apertura. La chiave contiene misura,
  rotazione e lingua. Le chiedono Feed (`RouteMap`), profilo
  (`DrawingsGrid`), Explore (`RouteCard`, ~4800 disegni), `WhileRouting`,
  `LivePreview` (una foto per ogni contorno provato).
- `FeedMapShooter` (`FeedMaps.tsx:137-146`) smonta la pagina appena la coda
  è vuota: ogni ondata ricarica MapLibre, stile e contesto WebGL. La coda
  segue l'ordine di richiesta, non lo schermo.
- Per scrivere su disco c'è già `storage/keptList.ts` (`expo-file-system`):
  nessuna dipendenza nuova.
- Rete verso la produzione, dal Mac sotto carico, richiesta senza chiave:
  prima risposta a 0,62–0,79 s su una connessione nuova. È il minimo che lo
  scheletro aspetta prima del lavoro del server.

## Parte 0 — misura (fatta; resta la domanda 1)

Strumenti, fuori dal repository: patch di misura e note in
`/Volumes/T9/Progetti/tmp/task502/t502-misure/` (copia staccata di
`origin/main`, mai committata). Nel simulatore il Feed è finto e risponde
senza rete (15 disegni di `sampleFeed.json`): si misura la parte dell'app,
la rete a parte.

Scenari: apertura a freddo del Feed (scheletro → prima scheda → prima
mappa), scorrimento di ~30 schede, Explore ~50 disegni (memoria), riapertura.

- 2026-11-30, primo turno di simulatore: fallito, carico del Mac fino a 300
  dopo il boot; spento tutto. Nuovo turno quando il carico è sotto 10.
- 2026-12-01, secondo turno (12:01–15:29, iPhone 17e simulato, Expo Go 57,
  `--no-dev --minify`, carico del Mac 9–30): **3 aperture a freddo valide**
  e **1 con 30 schede montate insieme** (al posto dello scorrimento: lo
  stesso numero di foto chieste). La copia apre su «Feed» (in `App.tsx`
  della copia) con lo sport «run»; il device è stato rimesso com'era.
  Explore non misurato a parte: le sue foto passano dalla stessa pagina, con
  lo stesso costo per foto.

### Numeri di prima (ms dal caricamento del JavaScript)

| Apertura | Scheletro | Prima scheda | Pagina mappe pronta | Prima mappa | Foto |
|---|---|---|---|---|---|
| a freddo, prova | 1912 | 2425 | 4830 | 5631 | 5 |
| a freddo, 1 | 1669 | 2043 | 5538 | 6071 | 5 |
| 30 schede | 2474 | 2938 | 10232 | 10681 | 30 |

- **La pagina che scatta impiega 2,3–3,6 s solo per essere pronta**
  (montata → `ready`: MapLibre, stile, WebGL), e si smonta appena arrivata
  l'ultima foto: ogni nuova ondata ripaga questo tempo.
- **La prima mappa arriva 3,2–4,0 s dopo la prima scheda** (7,7 s con 30
  schede montate), a ogni apertura, anche per foto già fatte la volta prima.
- Una foto, a pagina pronta: 120–800 ms quando le tile vanno scaricate,
  30–50 ms quando sono già nella cache della pagina (i 15 disegni ripetuti
  nella prova da 30).
- **Peso**: 81–196 mila caratteri di data URL a foto (media ~160 mila);
  30 foto = 4,9 milioni di caratteri in memoria, senza tetto. Con Explore
  (~4800 disegni) e il profilo la `Map` cresce finché l'app vive.
- La RSS di Expo Go (620–650 MB) non separa le foto dal resto: non usata.
- Rete (2026-11-30, dal Mac, senza chiave → 401): prima risposta a
  0,62–0,79 s su una connessione nuova. Il Feed vero aspetta questo più il
  lavoro del server; nella misura il Feed finto risponde in ~0,1 s.

### Numeri di dopo (2026-12-02, stessa build del codice dell'OTA 28)

Copia staccata a `3e722ffd` (uguale a `601160d9` nei file del Feed), Expo
Go `--no-dev --minify`, iPhone 17e simulato, carico 3–33. Il confronto
giusto è sulla stessa build, coi file salvati e senza (tolti a mano dalla
cache prima dell'apertura): la copia di prima si apriva in un altro modo e
i suoi tempi assoluti non si sommano a questi. Feed finto senza rete in
entrambi i casi.

| Apertura (ms) | Prima scheda | Prima mappa | Pagina mappe | Foto fatte |
|---|---|---|---|---|
| senza file, 1 | 591 (dopo lo scheletro) | 2500 | aperta | 5 |
| senza file, 2 | 552 (dopo lo scheletro) | 2395 | aperta | 5 |
| coi file, 1 | 431 (Feed salvato a 382) | 431 | mai aperta | 0 |
| coi file, 2 | 406 (Feed salvato a 358) | 406 | mai aperta | 0 |
| coi file, 3 | 385 (Feed salvato a 339) | 385 | mai aperta | 0 |
| 30 schede, senza file | 676 | 4132 (l'ultima a 7273) | aperta | 30 |
| 30 schede, coi file | 460 | 460, tutte | mai aperta | 0 |

- Riaperta l'app, **la prima mappa arriva con la prima scheda** (0,39–0,43
  s invece di 2,4–2,5 s) e **nessuna foto si rifà**: la pagina delle mappe
  non si apre neanche.
- **Il Feed salvato si vede prima della risposta**, senza scheletro; sul
  telefono vero la risposta aspetta anche la rete (0,6–0,8 s misurati il
  2026-11-30), che con la pagina salvata non si vede più.
- 30 foto erano 4,9 milioni di caratteri in memoria; ora sono file nella
  cache, al massimo 300 o 30 MB.

## Proposta tecnica (confermata dai numeri)

Due parti di codice, una PR ciascuna:

- **A — foto delle mappe** (non cambia cosa si vede, solo quando: nessuna
  domanda di prodotto): ogni foto scritta come file JPEG nella cache
  (`Paths.cache`), per chiave; in memoria solo l'indirizzo del file, con un
  tetto a numero di foto e a byte su disco (escono le meno usate). Riaperta
  l'app, una foto già fatta arriva dal file senza pagina. Pagina che scatta
  tenuta viva 30 s dopo l'ultima foto. Coda in ordine di schermo: una
  scheda smontata prima dello scatto esce dalla coda. Le foto si cancellano
  coi dati dell'account (mostrano dove corre chi si segue).
- **B — Feed salvato** (sì dell'utente alla domanda 1, 2026-12-01): prima
  pagina di ogni scheda («All», «Following») nella cache per l'account
  entrato, mostrata subito all'apertura e sostituita quando arriva quella
  nuova. Finché è quella salvata non legge la pagina dopo (il cursore può
  essere vecchio); se la pagina nuova non arriva resta quella salvata, come
  per un «tira giù» che non arriva. Cancellata quando l'account esce
  (`useFeed` vede la sessione finire), quando entra un altro account, e coi
  dati dell'account (`forgetPhoneDataOf`, ADR-0406). Deciso dall'agente su
  delega dell'utente: i dettagli dopo il sì.

## Domande di prodotto

1. Feed salvato e mostrato subito all'apertura, per l'account entrato e
   cancellato all'uscita o al cambio d'account (per un attimo può
   comparire un post appena cancellato o nascosto). — **Sì, come
   proposto** (utente, 2026-12-01).

## File toccati

- Parte A (#1771, via del Coordinatore): `feed/FeedMaps.tsx`,
  `feed/FeedMaps.test.tsx`, `feed/mapPictureFiles.ts` (+ test, nuovi),
  `account/phoneOwners.ts` (+ test); in più, solo test e col via del
  Coordinatore, `route/WhileRouting.test.tsx` e `tabs/TabShellMaps.test.tsx`
  (la pagina resta 30 s: i timer finti avanzano di `KEEP_PAGE_MS`).
- Parte B (lista mandata al Coordinatore, in attesa del via):
  `feed/useFeed.ts`, `feed/useFeed.test.tsx`, `feed/savedFeed.ts` (+ test,
  nuovi), `account/phoneOwners.ts` (+ test), dopo il merge di A.

## Criteri di accettazione

- [x] Parte 0: numeri di prima (simulatore) scritti qui (2026-12-01).
- [x] Riaperta l'app, le foto delle mappe già fatte non si rifanno.
- [x] Le foto in memoria e su disco hanno un tetto, coperto da test.
- [x] La pagina che scatta non si ricrea fra due ondate entro 30 s.
- [x] Numeri di dopo nel simulatore, stessi scenari (2026-12-02).
- [x] Test deterministici dei file toccati verdi, `tsc` pulito.

## Scelte prese dall'agente su delega dell'utente

- **Privacy: nessuna riga nuova** (d'accordo col Coordinatore, 2026-12-01):
  il Feed salvato e le foto delle mappe sono una cache locale di ciò che
  l'utente vede già, che non esce dal telefono e si cancella all'uscita,
  al cambio d'account e coi dati dell'account.
- Tetto delle foto a 300 e 30 MB (~120 KB l'una), 20 in memoria quando il
  telefono non scrive; pagina tenuta 30 s; foto nella cache (il telefono
  può vuotarla: si rifanno).

## Esito

Fatto. Le foto delle mappe sono file nella cache con un tetto, la pagina
che le scatta resta 30 s, e il Feed mostra subito la prima pagina salvata
dell'account (sì dell'utente alla domanda 1). **OTA 28** da `601160d9`
(con #1771 e #1782, sì dell'utente al Coordinatore): produzione iOS
`8deabf25-47d3-4a37-96d5-2df12f16d4e3` (runtime 8abaeb92), Android
`ec59e2fb-a480-4b45-be1d-a08468b8d47e` (3e94d1b9). **Resta**: la prova
sull'iPhone vero (riaprire l'app con rete lenta: Feed e mappe subito;
uscire dall'account: niente Feed salvato al rientro di un altro).
