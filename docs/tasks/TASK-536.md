# TASK-536 — L'avvio dell'app, seguito della TASK-500: meno lavoro dopo il primo schermo

**Stato**: Done (2026-12-05) — esito: il thread JS sotto l'animazione d'apertura passa da ~1,14 s a ~0,75 s (B1, #2016); la parte A (#1939) resta per scelta dell'utente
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

Turno al simulatore del 2026-12-04, 00:55–01:31, carico del Mac 5–12.
Mediana (minimo–massimo), in ms da quando parte il JavaScript dell'app.
Dati grezzi in `out/TASK-536/runs/`, riassunto in `out/TASK-536/summary-all.txt`
(checkout principale).

| | `main`, animazione intera (10) | `main`, corta (10) | mappa dopo `markFirstPage()`, corta (5) |
|---|---|---|---|
| primo disegno (M3) | 314 (259–927) | 410 (336–1046) | 252 (237–547) |
| fine animazione (M4) | 3206 (3053–4420) | 2848 (2449–3984) | 1994 (1845–2537) |
| thread JS occupato nei primi 3 s | 1940 (1447–2250) | 2358 (1952–2643) | 1550 (1395–1826) |

Cosa dicono:

1. **Un solo blocco**: il thread JS resta fermo in un unico pezzo da ~0,2 s a
   ~2 s (1,5–2,4 s di fila). Non sono tanti lavori piccoli.
2. **Il blocco è il primo disegno di `MuW`**, il componente che contiene
   tutta l'app in `App.tsx`: parte a ~0,33 s e arriva al suo
   `useLayoutEffect` dopo 1,03–1,19 s. Dentro c'è `MapScreen` con la mappa
   (0,21–0,36 s solo per la sua parte).
3. **L'animazione corta finisce tardi per colpa del blocco**: nella
   TASK-500 finiva a ~1,4 s, qui a ~2,8 s. La sua fine (`onDone`) è JavaScript
   e aspetta che il blocco finisca. L'utente vede quindi il blocco come
   un'animazione più lunga, non come un tocco che non risponde.
4. **Le tabelle non pesano**: `themedIdeas.ts` non si carica mai nei primi
   15 s (con `inlineRequires` arriva solo con le idee a tema), e il catalogo
   delle forme in `figure.ts` si legge in meno di 1 ms. Si tolgono dalla
   parte A.
5. **Mappa dopo `markFirstPage()`** (una riga in `MapScreen.tsx`: la mappa si
   disegna se la pagina è attiva o se la prima pagina si è vista): fine
   animazione da 2,85 s a 1,99 s, thread JS occupato da 2,36 s a 1,55 s.
   **Prudenza**: questa serie è venuta dopo un riavvio di Metro, e anche
   l'ingresso nel JavaScript era più veloce (155 ms contro 268 ms). Una parte
   della differenza viene dal Mac, non dal cambio. La parte A la rimisura
   alternando `main` e il cambio nella stessa sessione di Metro.
6. **Metodo**: il Metro di Expo non vede le modifiche ai file sul disco T9.
   Tra una variante e l'altra va riavviato con `--clear`, e si controlla che
   il bundle servito contenga la variante (`curl` del bundle e `grep`). Il
   dump arriva 28–47 s dopo l'apertura: lo script aspetta fino a 90 s.

## Rimisura della parte A e misura A6 (2026-12-05)

Turno al simulatore del 2026-12-05, 10:11–10:41. Due copie con gli stessi
segni: `main` prima della #1939 (`67a42177`) e dopo (`bff227bf`), ciascuna
con il suo Metro (porte 8164 e 8165). Aperture alternate prima/dopo, con
l'app su «Disegna» e la mappa dietro la scheda. Carico a 1 minuto sotto 8;
le aperture finite sopra 8 sono state ripetute. Dati in
`out/TASK-536/runs2/`, riassunto in `out/TASK-536/summary-remeasure.txt`.

| | prima, corta (5) | dopo, corta (5) | prima, intera (3) | dopo, intera (3) |
|---|---|---|---|---|
| primo disegno (M3) | 264 (209–434) | 351 (215–657) | 214 (208–221) | 245 (233–319) |
| fine animazione (M4) | 1980 (1567–3751) | 2294 (1563–3085) | 3019 (3010–3040) | 3060 (3042–3110) |
| thread JS occupato nei primi 3 s | 1496 (1079–2466) | 1799 (1074–2479) | 1131 (1106–1237) | 1105 (1036–1788) |
| quattro tabelle delle lingue (A6) | 44 (30–68) | 65 (33–76) | 32 (30–32) | 33 (31–43) |

Cosa dicono:

1. **La parte A non dà un guadagno misurabile.** Con l'animazione intera, dove
   le aperture sono pulite, il blocco è lo stesso (1131 contro 1105 ms).
   Le serie corte hanno troppo rumore, e la differenza va nell'altro verso.
2. **La mappa costa solo ~40 ms di JS.** Dopo la parte A il suo disegno si
   vede a fine animazione: 55–80 ms invece di 18–46 ms. Il guadagno visto
   nella parte 0 (punto 5 dei numeri) veniva dal Mac, come temuto.
3. **Il blocco sotto l'animazione è il resto del primo disegno di `MuW`**:
   ~0,8 s nelle aperture pulite, mappa esclusa. È la parte B.
4. **A6**: le quattro tabelle delle lingue costano ~32 ms nelle aperture
   pulite (30–76 in tutto), sotto la soglia di 50 ms. Non diventa una parte.
5. Rispetto alla parte 0 il blocco è più corto (1,1 s contro 1,9 s con
   l'animazione intera). Nel frattempo `main` è cambiato e la prima pagina
   è un'altra: i numeri delle due giornate non si confrontano tra loro.

## Domande all'utente

Si fanno con i numeri in mano, una alla volta, ognuna con la sua proposta.

1. (2026-12-04, **risposta dell'utente: «Sì, accetto»**) Con la parte A l'animazione finisce prima, ma la
   mappa comincia a caricarsi solo dopo. Chi apre l'app e va subito su
   «Disegna» può vedere la mappa arrivare circa mezzo secondo dopo, invece
   che già pronta. Proposta: accettarlo, perché l'animazione più corta lo
   vede chiunque apra l'app, la mappa in ritardo solo chi va su «Disegna»
   nel primo secondo.

2. (2026-12-05, risposta: la parte A **resta**) La rimisura dice che la
   parte A non accorcia il blocco: la mappa più tarda resta, senza guadagno.
   Proposta: togliere la parte A con una PR piccola. L'utente ha risposto
   prima «Sì toglila» (PR di ritiro #1994 aperta), poi al Coordinatore
   «No lasciala»: la #1994 è chiusa senza merge, la parte A resta in main.


## Numeri della parte B0 (2026-12-05)

Turno al simulatore del 2026-12-05, 07:42–07:52Z (dopo l'OTA 35), carico
2–6. Due copie di `main` (`f1b3b1de`) con un segno prima e dopo ogni pezzo
del primo disegno di `MuW` (`out/TASK-536/variant3.py`) e un segno a ogni
istruzione degli hook (`variant4.py`): `main` così com'è e `main` con il
Feed rimandato (`lazy: true`), aperture alternate. Dati in
`out/TASK-536/runs3/`, riassunti `summary-b0.txt` e `summary-b0-hooks.txt`.

| ms, animazione intera (4 coppie) | `main` | Feed rimandato |
|---|---|---|
| thread JS occupato nei primi 3 s | 1114 (1100–1121) | 1056 (996–1073) |
| hook di `MuW` (prima del JSX) | 548 (530–566) | 538 (525–585) |
| `TabShell` intera | 130 (125–145) | 102 (101–104) |
| — pagina Feed | 31 (28–35) | — |
| — pagina «Disegna» | 54 (53–60) | 56 (55–60) |
| `MapScreen` con i figli, strati, avvisi | ~11 | ~11 |
| `MuW` fino al suo `useLayoutEffect` | 716 (701–748) | 682 (667–734) |

Con l'animazione corta (3 coppie) i numeri sono gli stessi entro 30 ms.

Cosa dicono:

1. **Il Feed rimandato toglie solo ~30–60 ms**: sotto la soglia di 150 ms.
   Non diventa una parte.
2. **Metà del blocco sta in tre righe all'inizio di `MuW`**:
   `useState(leftRunning)`, `leftRun()` e `leftFreeRun()`, ~165 ms ciascuna,
   ~490 ms in tutto. Il resto degli hook pesa ~60 ms.
3. **La causa è `moveRuns()` in `trackStore.ts`** (TASK-507). Ognuna delle
   tre righe chiama `loadRun()`. Con un account connesso e senza corsa nel
   file, `moveRuns()` cerca una corsa messa da parte provando i numeri da 1
   a `MAX_ASIDE` (100): per ognuno crea due `File` e chiede `.exists`, una
   chiamata nativa sincrona. Sono 100 chiamate per lettura, 300 all'apertura.
4. **Controprova** (solo misura, `MAX_ASIDE = 1`, 3 aperture): hook di
   `MuW` 548 → 63 ms, thread JS occupato 1114 → 566 ms.
5. Senza account connesso `moveRuns()` esce subito: il costo lo paga chi è
   connesso, cioè quasi tutti.

## Rimisura dopo la parte B1 (2026-12-05)

Turno al simulatore del 2026-12-05, 08:28–08:35Z (prima un carico fino a 92
per lavori di altre sessioni: le aperture aspettano il carico sotto 8).
Due copie con gli stessi segni di B0: `main` prima di B1 e la stessa con il
solo `trackStore.ts` di `995a2cb9` (il diff della #2016), aperture alternate,
5 coppie, carico 3–8. Dati in `out/TASK-536/runs4/`, riassunto
`summary-b1.txt`.

| ms | prima, intera (3) | dopo, intera (3) | prima, corta (2) | dopo, corta (2) |
|---|---|---|---|---|
| hook di `MuW` | 548 (533–705) | 144 (133–159) | 553 (533–573) | 132 (132–133) |
| `MuW` fino al suo `useLayoutEffect` | 737 (719–1004) | 332 (320–431) | 730 (705–755) | 309 (306–312) |
| thread JS occupato nei primi 3 s | 1138 (1080–1574) | 750 (680–924) | 1198 (1197–1198) | 698 (674–721) |
| fine animazione (M4) | 3027 | 3012 | 1630 | 1308 |

Cosa dicono:

1. **B1 toglie ~400–500 ms di JS sotto l'animazione**, come previsto da B0.
2. **L'animazione corta finisce ~0,3 s prima**: la sua fine aspettava il
   blocco. Quella intera ha una durata sua e non cambia.
3. Rispetto alla controprova con `MAX_ASIDE = 1` (63 ms) restano ~80 ms:
   sono le tre letture della cartella, ~25 ms l'una. Sotto la soglia di
   50 ms per lettura: nessuna parte nuova.

## Parti

- **A — La mappa dopo il primo schermo** — **fatta** il 2026-12-05,
  PR #1939, merge `bff227bf`. In `MapScreen` la mappa si
  disegna quando la pagina è attiva o dopo `markFirstPage()`; una volta
  disegnata resta. Aspetta solo se l'animazione è partita davvero
  (`introStarts()` in `Root`, `useMapWaits()` in `firstPage.ts`): i test di
  `App`, che montano l'app senza `Root`, vedono la mappa come prima (la prima
  versione li rompeva, 37 suite). Solo app (OTA). Le tabelle sono escluse
  (punto 4 dei numeri). Esito sul telefono e nuova misura: da fare.
- **B — Il resto del primo disegno di `MuW`** (~0,8 s senza la mappa): da
  misurare pagina per pagina prima di proporre qualcosa. Tocca `App.tsx`,
  quindi si fa solo con il turno del Coordinatore e dopo la parte A.
  Turno su `App.tsx` dato dal Coordinatore il 2026-12-05.
  - **B0 — misura per pezzi** (nessun file di codice; patch di sola misura
    in `out/TASK-536/`, numeri qui). All'apertura la prima pagina è
    «Disegna» (`screen` parte da `"choose"`), ma la `TabShell` costruisce
    subito anche il **Feed**: solo Messaggi, Esplora e Profilo hanno
    `lazy: true`. Si misura il tempo di disegno di: corpo di `MuW` (gli
    hook), `TabShell` con la testata, pagina Feed, pagina «Disegna»
    (`ChooseScreen` con `RouteChoice`, `DrawHero`, `NearYou`), `MapScreen`
    senza la mappa e gli strati sopra (`MorningStretchLayer`,
    `FavoriteHeart`). Stesso metodo della rimisura: aperture alternate,
    animazione intera, carico sotto 8, con il «via simulatore».
  - **B0 fatta** il 2026-12-05 (numeri sopra): il Feed rimandato non
    serve; il costo sta in `moveRuns()`.
  - **B1 — una sola lettura della cartella** — **fatta** il 2026-12-05,
    PR #2016, merge `995a2cb9`: `moveRuns()` legge una volta la lista di
    `Paths.document` e crea i `File` solo per il numero scelto; se la lista
    non si legge torna alla ricerca di prima. Comportamento della TASK-507
    fissato da `trackStoreAsideList.test.ts`. Rimisura qui sopra.

## File toccati (parte B1, lista mandata al Coordinatore dopo B0)

- `apps/mobile/src/navigation/trackStore.ts` (`moveRuns()`)
- un test nuovo `apps/mobile/src/navigation/trackStoreAsideList.test.ts`
- `docs/tasks/TASK-536.md` (sul ramo docs, non nella PR di codice)

## File toccati (parte A, approvati dal Coordinatore)

- `apps/mobile/src/screens/MapScreen.tsx`
- `apps/mobile/src/screens/MapScreenFirstPage.test.tsx` (nuovo)
- `apps/mobile/src/intro/firstPage.ts`, `apps/mobile/src/intro/firstPage.test.ts`
- `apps/mobile/src/intro/Root.tsx` (l'inizializzatore di `useState` che
  chiama `introStarts()`)
- `docs/tasks/TASK-536.md` (sul ramo docs, non nella PR di codice)

## Criteri di accettazione

1. La misura della parte 0 su `main` è scritta qui sopra, con mediane e
   intervallo, e lo stesso metodo misura la parte A.
2. Con la parte A il thread JS si libera prima rispetto a `main`, nella
   stessa misura (mediana di 5 aperture, animazione corta e intera); il
   primo disegno e la fine dell'animazione non peggiorano.
3. Test deterministici: la mappa non si monta prima di `markFirstPage()`,
   si monta appena dopo e si monta subito se la pagina è attiva.
4. Nessuna differenza visibile all'apertura; le eventuali differenze
   (mappa più tarda se si tocca subito «Disegna») sono quelle approvate
   dall'utente.
5. L'impronta iOS non cambia (solo app, OTA).

## Cosa resta

- OTA: la parte A è uscita con l'OTA 35; B1 esce con il prossimo
  (Coordinatore).
- Prova sul telefono dell'apertura (utente).
