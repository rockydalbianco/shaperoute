# TASK-500 — L'app si apre prima: meno codice eseguito all'avvio

**Stato**: Done (richiuso il 2026-12-22 con la prova dell'utente sull'iPhone; vedi in fondo) · prima: Done (2026-11-29) — parte 0 (#1745, #1749) e parte A (#1751) in
`main`; restano l'OTA sulla 1.2.0 e la prova sull'iPhone, vedi «Cosa resta»
**OTA**: uscito. Tutto il codice del task è dentro l'OTA 28 di produzione (2026-12-01, da `601160d9`, sulla 1.2.0; visto su EAS il 2026-12-02): dove più sotto si legge che l'OTA resta da fare, vale questa riga.
**Fase**: 5 · **Branch**: `docs/TASK-500-part-0` (#1745), `docs/TASK-500-part-0-numbers`,
poi `feat/TASK-500-a-inline-requires`
**ADR**: ADR-0404 · numeri dal Coordinatore (fork 3), 2026-11-23

## Obiettivo

Dal tocco sull'icona al primo schermo usabile passa meno tempo, e
l'animazione del cuore non si blocca mentre l'app si carica sotto.

## Da dove viene

La lettura del codice del 2026-11-23 (O1–O15, tutte approvate dall'utente):
**O4** (tutto il codice si carica all'apertura) e **O5** (Pyodide parte
mentre gira l'animazione). Indicazione del Coordinatore: prima la misura,
poi il controllo dell'impronta con `metro.config.js`; se cambia, va col
taglio nativo.

## Contesto da leggere

- ADR-0177 (`grep -n "## ADR-0177 —" docs/archive/DECISIONS-fino-al-2026-11.md`):
  il motore sul telefono; tra gli scartati, un `metro.config.js` per i tipi
  di asset.
- ADR-0248 punto 4: Python parte appena una zona copre la posizione.
- ADR-0339 prec. B punto 5: «un `metro.config.js` entra nell'impronta iOS»
  (da verificare, vedi sotto).
- ADR-0405 (TASK-505): l'animazione corta dalla seconda apertura.
- `apps/mobile/index.ts`, `src/intro/Root.tsx`, `src/intro/firstPage.ts`,
  `src/engine/usePhoneZones.ts`, `src/engine/page.ts`,
  `src/engine/phoneEngine.ts`, `src/i18n/translate.ts`.

## Verificato su `main` (`feaa5bc6`, 2026-11-28)

- Né `metro.config.js` né `babel.config.js`: Expo 57.0.24,
  `inlineRequires: false`. Tutti i moduli vengono eseguiti prima del primo
  disegno; nessun `React.lazy` nell'app.
- Bundle iOS di produzione: bytecode Hermes 8,2 MB, 2371 file (1276
  dell'app). Le quattro tabelle delle lingue 871 KB (ne serve una), i testi
  legali in cinque lingue 300 KB, `air/egm96Grid.ts` 170 KB,
  `explore/themedIdeas.json` 286 KB, `react-native-google-mobile-ads`
  382 KB caricato dalla prima pagina (`FeedScreen`).
- Il motore: `engine.warmUp()` parte appena una zona salvata copre la
  posizione, senza aspettare `markFirstPage()`. `bootMs` si misura ma non
  si mostra né si scrive da nessuna parte.
- `@expo/fingerprint` 0.20.13 non legge `metro.config.js` (conta i file che
  carica `app.config.ts`). **Misurato** su copia pulita: `8abaeb92` (runtime
  1.2.0) con e senza un `metro.config.js` con `inlineRequires`.

Dettagli e metodo: `out/TASK-500/PARTE-0.md` nel checkout principale.

## Numeri della parte 0 (2026-11-28)

iPhone 17e simulato, Expo Go 57 con `--no-dev --minify`, una patch di sola
misura mai committata (`out/TASK-500/misura.patch`), 5 aperture a freddo
per condizione (3 per «inline, intera»). Mediane in ms dall'inizio del
nostro JavaScript; il carico del Mac è a fianco.

| Condizione | carico | primo disegno | thread JS libero | fine animazione | motore pronto · `bootMs` |
|---|---|---|---|---|---|
| `main`, corta | 6 | 585 | ~1350 | 1756 | — |
| `main`, intera | 15 | 670 | ~1450 | 3479 | — |
| `main` + motore subito, corta | 21 | 660 | ~1460 | 1879 | 8098 · 6123 |
| `main` + motore subito, intera | 7 | 682 | ~1470 | 3467 | 4892 · 3023 |
| `inlineRequires`, corta | 9 | 166 | ~1030 | 1375 | — |
| `inlineRequires`, intera | 6 | 187 | ~1040 | 2968 | — |

- Su `main` ~0,5 s se ne vanno a eseguire i moduli e ~0,75 s in lavoro di
  `App` dopo il primo disegno.
- Il motore non allunga i blocchi del thread JS. Nei video ci sono fermi di
  ~0,23 s all'inizio del cuore **con e senza** motore; il blocco di ~1 s
  della TASK-505 era a carico 100.
- I numeri assoluti sono del simulatore, non di un iPhone; i confronti
  valgono.

## Parti

- **0 — Misura** (solo documenti; #1745, #1749). Fatta.
- **A — `inlineRequires` (O4)** (#1751, in `main` il 2026-11-29,
  `13a0d8e3`). Fatta. `apps/mobile/metro.config.js` (nuovo),
  `apps/mobile/src/startupModules.ts` (nuovo: `navigation/runPosition`, che
  definisce il compito della corsa in background, e `gym/gymIntro`, che
  ascolta lo sport dall'apertura), una riga in `apps/mobile/index.ts`,
  `apps/mobile/__tests__/metroConfig.test.ts`. Le altre chiamate al primo
  livello di `src/` sono `onOwnerChange` che azzerano cache: caricate dopo,
  non perdono niente.
- **B — Caricamento su richiesta**: non fatta. Dopo A il primo disegno è a
  0,18 s; il blocco che resta (~0,85 s dopo il primo disegno) è il lavoro
  di `App` (disegni ed effetti), non il caricamento dei moduli. Se serve,
  un task a parte che lo misuri dentro `App`.
- **O5 (il motore dopo il primo schermo)**: non si fa (ADR-0404 punto 2);
  si riapre se la prova su iPhone mostra il cuore fermo.

## Numeri della parte A (2026-11-29)

Stesso metodo, sul branch della #1751 (`4bfe8edf`), ogni apertura con il
carico del Mac sotto 12; mediane di 5 aperture.

| | `main` | parte A |
|---|---|---|
| Primo disegno | 585 | **179** |
| Fine animazione corta | 1756 | **1365** |
| Fine animazione intera | 3479 | **2958** |
| Thread JS libero | ~1350 | ~950 |

Prove nel simulatore: il compito della corsa è definito al primo disegno
(10 aperture su 10); la scheda di «Gym» si apre al primo tocco; Draw,
Feed, Explore (con «Ask for a route»), Profilo, Settings, Workouts e
Nutrition (accesa solo nella copia) si aprono senza errori.

## Cosa resta

- **OTA**: la preview porta la parte A sulla prova dell'utente (1.2.0); la
  produzione con un OTA sulla 1.2.0 dopo App Review, col sì dell'utente al
  Coordinatore.
- **Da controllare sull'iPhone**: una corsa vera col telefono bloccato (in
  Expo Go la corsa in background non si può provare); e il blocco del
  thread JS di ~1,7 s dopo la fine dell'animazione intera, visto in 2
  aperture su 5 nel simulatore e non nella prova del giorno prima.

## File toccati

- Parte 0: `docs/tasks/TASK-500.md`; con i numeri anche la voce in
  `docs/STATUS.md` e ADR-0404 in `docs/DECISIONS.md`.
- Parte A: `apps/mobile/metro.config.js` (nuovo), un test nuovo; altri file
  solo col via del Coordinatore.
- Parte B: da chiedere al Coordinatore (`i18n/`, `about/`, `explore/`,
  `feed/` sono condivisi).

## Criteri di accettazione

- Numeri di partenza e dopo, con lo stesso metodo, scritti qui.
- Impronta iOS misurata; se cambia, il cambio è nel taglio nativo.
- Test deterministici per ogni modulo caricato su richiesta; `tsc` verde.
- Nessuna dipendenza nuova; motore Python e server non toccati.

**Esito**: l'app disegna il primo schermo ~0,4 s prima e l'animazione
finisce 0,4–0,5 s prima (simulatore), senza build nativa; il motore resta
dov'era.

## Riaperto il 2026-12-22

Riaperto su scelta dell'utente («riapri le task chiuse ma non finite»). Lavoro rimasto, da «Cosa resta»: il blocco del thread JS di ~1,7 s dopo la fine dell'animazione intera (2 aperture su 5 nel simulatore) non è mai stato controllato sull'iPhone. Da misurare sulla build di oggi (dopo TASK-536 l'avvio è cambiato): se non si vede più, si richiude con la misura; se c'è, una parte nuova col via del Coordinatore sui file.

**Richiuso il 2026-12-22** — prova dell'utente sull'iPhone con l'app
dell'App Store: app chiusa del tutto, riaperta, un tocco su un'altra scheda
appena finita l'animazione, più volte. Esito: «No, risponde subito». Il
blocco di ~1,7 s visto nel simulatore non si vede sul telefono. Non è
detto con quale animazione (lunga o corta) l'ha provata; la corsa vera col
telefono bloccato non era in questa prova. Nessun lavoro rimasto qui.
