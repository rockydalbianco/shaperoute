# TASK-502 — Feed all'apertura e foto delle mappe

**Stato**: In lavorazione — parte 0 (misura e domande); nessun codice
**Fase**: 5 · **Branch**: `docs/TASK-502-part-0`, poi `feat/TASK-502-...`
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

## Parte 0 — misura (in corso)

Strumenti, fuori dal repository: patch di misura e note in
`/Volumes/T9/Progetti/tmp/task502/t502-misure/` (copia staccata di
`origin/main`, mai committata). Nel simulatore il Feed è finto e risponde
senza rete (15 disegni di `sampleFeed.json`): si misura la parte dell'app,
la rete a parte.

Scenari: apertura a freddo del Feed (scheletro → prima scheda → prima
mappa), scorrimento di ~30 schede, Explore ~50 disegni (memoria), riapertura.

- 2026-11-30, primo turno di simulatore: fallito, carico del Mac fino a 300
  dopo il boot; spento tutto. Nuovo turno quando il carico è sotto 10.

## Proposta tecnica (da confermare coi numeri)

- Prima pagina di ogni scheda del Feed salvata su disco per account,
  mostrata subito, sostituita quando arriva quella nuova (se l'utente dice
  sì, domanda 1).
- Foto delle mappe in file JPEG nella cache (`Paths.cache`); in memoria solo
  gli indirizzi, con tetto a numero e a byte (le meno usate escono).
- Pagina che scatta tenuta viva 30 s dopo l'ultima foto.
- Coda in ordine di schermo: una scheda smontata prima dello scatto esce
  dalla coda.

## Domande di prodotto

1. Feed salvato e mostrato subito all'apertura, per l'account entrato e
   cancellato all'uscita o al cambio d'account (per un attimo può
   comparire un post appena cancellato o nascosto). — *in attesa*

## File toccati

Da mandare al Coordinatore prima del codice. Bozza:
`feed/useFeed.ts`, `feed/FeedMaps.tsx` (+ test), file nuovi in `feed/`;
`account/phoneOwners.ts` se il Feed salvato si cancella con i dati
dell'account.

## Criteri di accettazione

- [ ] Parte 0: numeri di prima (simulatore) scritti qui.
- [ ] Riaperta l'app, le foto delle mappe già fatte non si rifanno.
- [ ] Le foto in memoria e su disco hanno un tetto, coperto da test.
- [ ] La pagina che scatta non si ricrea fra due ondate entro 30 s.
- [ ] Numeri di dopo nel simulatore, stessi scenari.
- [ ] Test deterministici dei file toccati verdi, `tsc` pulito.
