# TASK-536 — L'avvio dell'app, seguito della TASK-500: meno lavoro dopo il primo schermo

**Stato**: In lavorazione — parte 0 (misura e domande), nessun codice
**Fase**: 5 · **Branch**: `docs/TASK-536-part-0`
**ADR**: nessuna per ora; se la parte A cambia ADR-0404 (che aveva scartato
`React.lazy` sulle pagine), si chiede un numero al Coordinatore (il prossimo
libero è ADR-0437)
**Numero**: dal Coordinatore (fork 3), 2026-12-03; parte 0 riassegnata
il 2026-12-04 alla sessione «Nuove migliorie 12-03»

## Obiettivo

Dopo il primo disegno l'app resta occupata ancora per quasi un secondo, e
in quel tempo un tocco aspetta. L'obiettivo è che il thread JS si liberi
prima, senza cambiare cosa si vede all'apertura.

## Da dove viene

Il punto **O10** della lettura del 2026-12-03
(`out/prova-app-2026-12-03/PROPOSTE.md`, sezione C), approvato dall'utente
con tutte le migliorie del 12-03. Segue la TASK-500 (ADR-0404): con
`inlineRequires` il primo disegno arriva a ~0,17 s, ma il thread JS resta
occupato fino a ~1,03 s (`docs/tasks/TASK-500.md`, «Numeri della parte 0»).

Cosa monta `App` sotto l'animazione, verificato nel codice il 2026-12-03:

- la **mappa** (WebView MapLibre) è sempre montata, anche se la prima
  pagina è il Feed: `App.tsx` passa `map={<LiveRunMap …/>}` a `MapScreen`,
  che la disegna anche con `active` falso, e la pagina HTML della mappa si
  costruisce in JS (`src/map/MapView.tsx`, `src/map/mapPage.ts`, 95 KB di
  sorgente);
- **Feed e «Disegna»** non sono rimandate: nella `TabShell` solo Messaggi,
  Esplora e Profilo hanno `lazy: true`;
- **0,5 MB di tabelle** lette da `App`: `useMapCanvas` → `src/mapdraw/figure.ts`
  → `catalogueShapes.json` (227 KB), e `src/explore/themedIdeas.ts` (286 KB
  di JSON filtrati all'import), che `App` usa in due punti soli;
- ~70 hook in `App`, ognuno con i suoi effetti.

La memoria della TASK-500 nota anche un blocco di ~1,7 s dopo l'animazione
intera (2 aperture su 5 nel simulatore): si guarda nella stessa misura.

## Metodo (prima la misura, poi la proposta)

Lo stesso della TASK-500 (`docs/tasks/TASK-500.md`, `out/TASK-500/PARTE-0.md`
nel checkout principale), su una copia staccata di `origin/main`
(`/Volumes/T9/Progetti/tmp/task536-misura`), con le dipendenze copiate da
`tmp/cut-build` (uguali al lock di `main`, controllato), senza `npm ci`.

- **Patch di sola misura**, mai committata: `out/TASK-536/misura.patch`. È
  quella della TASK-500 (segni M1–M5, buchi del thread JS > 50 ms) più:
  - `MAP`: quando `MapScreen` è montata;
  - il tempo di ogni disegno di `App` e di `MapScreen` (dall'inizio della
    funzione al suo `useLayoutEffect`). Il `Profiler` di React non serve: in
    JavaScript di produzione non registra niente.
- **Condizioni**: Expo Go sull'iPhone 17e simulato, `--no-dev --minify`,
  API spenta (`http://127.0.0.1:9`, uguale per tutte le condizioni);
  animazione corta e intera; 5 aperture a freddo per condizione, con il
  carico del Mac sotto 12 prima di ognuna. Script: `out/TASK-536/metro_8164.sh`,
  `runs.sh`, `summary.py`.
- **Simulatore solo con il «via simulatore» del Coordinatore**, che lo dà
  con il carico sotto 15 per 5 minuti.

Prima si misura `main` così com'è. Poi, nella stessa copia e sempre senza
commit, una condizione alla volta: mappa montata dopo `markFirstPage()`;
le due tabelle caricate al primo uso; «Disegna» rimandata. Si tiene solo
quello che la misura mostra utile.

## Numeri della parte 0

Da scrivere dopo il turno al simulatore.

## Domande all'utente

Si fanno con i numeri in mano, una alla volta, ognuna con la sua proposta.
Quella attesa: montare la mappa dopo l'animazione può far vedere la mappa
qualche decimo di secondo dopo, se si tocca «Disegna» subito all'apertura.

## Parti (provvisorie, da confermare dopo la misura)

- **A — Lavoro rimandato dopo il primo schermo**: mappa dopo
  `markFirstPage()` (con `useFirstPageShown`, esiste già); tabelle al primo
  uso; «Disegna» rimandata solo se la misura lo giustifica. Solo app (OTA).

## File toccati (provvisori: la lista vera va al Coordinatore prima del codice)

- `apps/mobile/App.tsx` (a turno: lo assegna il Coordinatore)
- `apps/mobile/src/screens/MapScreen.tsx`
- `apps/mobile/src/mapdraw/useMapCanvas.ts`, `apps/mobile/src/mapdraw/figure.ts`
- `apps/mobile/src/explore/themedIdeas.ts`
- i loro test, più un test nuovo che verifica che la mappa non si monta prima
  di `markFirstPage()`
- `docs/tasks/TASK-536.md`

## Criteri di accettazione

1. La misura della parte 0 su `main` è scritta qui sopra, con mediane e
   intervallo, e lo stesso metodo misura la parte A.
2. Con la parte A il thread JS si libera prima rispetto a `main`, nella
   stessa misura (mediana di 5 aperture, animazione corta e intera); il
   primo disegno e la fine dell'animazione non peggiorano.
3. Test deterministici: la mappa non si monta prima di `markFirstPage()`, e
   ci si monta appena dopo; le tabelle non si leggono finché non servono.
4. Nessuna differenza visibile all'apertura; le eventuali differenze
   (mappa più tarda se si tocca subito «Disegna») sono quelle approvate
   dall'utente.
5. L'impronta iOS non cambia (solo app, OTA).

## Cosa resta

- Turno al simulatore per la misura (chiesto al Coordinatore).
- Domande all'utente, una alla volta, dopo la misura.
- Lista dei file al Coordinatore prima del codice.
