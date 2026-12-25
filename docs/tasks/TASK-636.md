# TASK-636 — Scheda esercizio più ricca: omino zoomabile, consigli, spalle ai cavi

**Stato**: In corso · parte 0 chiusa il 2026-12-22 (testi tutti
approvati); **A (zoom) e B (testi) in main dal 2026-12-23, spente**
(#2412, #2461); prossime: foto dal simulatore di A + B, poi C (4 esercizi
nuovi)
**Fase**: 5 · **Branch**: `docs/TASK-636-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi un branch `feat/` per
parte
**ADR**: nessuna per ora. Nessuna migrazione. **Server sì, solo per C**:
`gym_catalog.py` rifiuta le chiavi che non conosce → passo sul server
PRIMA dell'OTA, come TASK-618 B. A e B sono solo app.
**Dipende da**: C aspetta il «turno catalogo» dal Coordinatore.

## Da dove viene

Richiesta dell'utente del 2026-12-21, con tre schermate della scheda
esercizio di un'altra app (video in alto, poi Instructions / Tips /
Modifications / Benefits): «animazione di come si fa l'esercizio fatta
meglio, magari poter zoomare, aggiungi informazioni; aggiungi possibilità
spalle con cavi». Proposta in tre parti, l'utente: «Sì, parti». Numero 636
dal Coordinatore (2026-12-21).

## Obiettivo

Chi apre la guida di un esercizio in palestra (`gym/ExerciseGuide.tsx`)
vede meglio il movimento e trova più aiuto: l'omino a tutto schermo con
zoom, due consigli e una variante più facile per ogni esercizio, e quattro
esercizi nuovi per le spalle ai cavi.

## Scelte di prodotto dell'utente (2026-12-21)

1. **Resta l'omino disegnato nell'app** (scelta del 2026-11-07, TASK-411
   E): niente video di persone vere. L'alternativa «Voglio video veri» era
   offerta e non è stata scelta.
2. La guida guadagna due sezioni: «Tips» (2 consigli) e «Make it easier»
   (1 variante). I muscoli lavorati ci sono già (TASK-465) e restano.
3. Esercizi nuovi spalle ai cavi. Proposti 5, **restano 4**: la rotazione
   esterna ai cavi passa a TASK-634 «Prevenzione» (decisione del
   Coordinatore, 2026-12-21), a cui vanno anche nome e guida già approvati.
4. Nomi dei 5 esercizi in cinque lingue: «Sì, approvo» (2026-12-21).
5. Guide dei 5 esercizi (tre passi + avvertenza) in cinque lingue: «Sì,
   approvo» (2026-12-21).
6. Testi «Tips» / «Make it easier»: l'utente li approva **in chiaro, a
   lotti per gruppo muscolare**. Spalle e i due titoli: «Sì, approvo»
   (2026-12-21). Petto: «Sì, approvo» (2026-12-22). Schiena: «Sì, approvo»
   (2026-12-22). Gambe: «Sì, approvo» (2026-12-22). Braccia e core: «Sì,
   approvo» (2026-12-22). Corpo intero e cardio: «Sì, approvo» (2026-12-22).
   **Tutti i 110 esercizi hanno i testi approvati** (106 del catalogo + i
   4 nuovi).

I testi approvati sono in
[`TASK-636-texts.md`](TASK-636-texts.md).

## Parti

### Parte 0 — documenti e testi (questa)

Task file, nomi, guide, testi a lotti. Nessun codice.

### Parte A — omino a tutto schermo con zoom (solo app)

- Tocco sull'omino della guida → schermo intero: zoom a due dita, pausa,
  rallentatore.
- File: `gym/ExerciseGuide.tsx` (+ test), nuovo `gym/FigureZoom.tsx`
  (+ test); i18n per le etichette dei comandi (a turno).
- Niente dipendenze nuove: se lo zoom a due dita non si fa bene con quello
  che c'è, ci si ferma e si chiede.
- Interruttore spento fino alle foto dal simulatore e al sì dell'utente.

### Parte B — «Tips» e «Make it easier» (solo app)

- Nuovi `gym/tips/{en,it,de,fr,es}.ts` + `types.ts` + `index.ts`: per
  chiave d'esercizio `[tip, tip, easier]`; test che ogni chiave del
  catalogo abbia i suoi testi in tutte le lingue.
- `gym/ExerciseGuide.tsx`: le due sezioni sotto «Watch out»; i18n per i due
  titoli (a turno).
- Entrano solo i gruppi già approvati dall'utente; la sezione non si vede
  per un esercizio senza testi.
- Interruttore spento fino alle foto e al sì.

### Parte C — quattro esercizi spalle ai cavi (app + server)

`cable_front_raise`, `cable_rear_delt_fly`, `cable_shoulder_press`,
`cable_upright_row`.

- File a turno («turno catalogo», uno alla volta, si chiede al
  Coordinatore): `gym/catalog.ts`, `gym/moves.ts`, `gym/muscles.ts`,
  `gym/guides/*.ts`, `gym_catalog.py` + fixture + test,
  `docs/sports/gym.md` (la tabella è letta da `test_gym_catalog`, quindi
  sta nella PR di codice).
- Ordine di uscita: main → passo sul server → OTA (sì dell'utente per
  ciascuno).
- Coordinatore, 2026-12-22: TASK-634 aggiunge due esercizi (rotazione
  interna ed esterna, dopo `face_pull`; conteggi dei test 106→108) nella
  PR #2403, che entra in main solo subito prima del passo 54. La parte C
  parte da `feat/TASK-634-a-shoulder-rotations` (o da main dopo #2403),
  mai dal main di prima; il turno catalogo si chiede prima di toccare i
  file; anche la PR di C si unisce solo subito prima di un passo server.

## Criteri di accettazione

- [x] A: dalla guida l'omino si apre grande, si ingrandisce con due dita,
      si mette in pausa e va al rallentatore; test deterministici.
      (#2412, in main 0700ffa7, interruttore spento.)
- [x] B: ogni esercizio dei gruppi approvati mostra due consigli e una
      variante, nelle cinque lingue; test di completezza verde.
      (#2461, in main 7eafb37d, interruttore spento.)
- [ ] C: i quattro esercizi si scelgono, si registrano e hanno omino sulla
      macchina, guida e muscoli; l'API li accetta.
- [ ] Foto dal simulatore viste dall'utente prima di accendere A e B.

## File toccati

Parte 0: `docs/tasks/TASK-636.md`, `docs/tasks/TASK-636-texts.md`.
Parte A (#2412): nuovi `apps/mobile/src/gym/FigureZoom.tsx` (+ test) e
`gym/guideFlags.ts`; `gym/ExerciseGuide.tsx` (+ test),
`gym/ExerciseFigure.tsx`, `i18n/{it,de,fr,es}.ts`.
Parte B (#2461): nuovi `apps/mobile/src/gym/tips/{en,it,de,fr,es}.ts`,
`tips/types.ts`, `tips/index.ts`, `tips/tips.test.ts`; `gym/guideFlags.ts`,
`gym/ExerciseGuide.tsx` (+ test), `i18n/{it,de,fr,es}.ts`.
Parte C: elenco sopra; la lista definitiva va al Coordinatore prima del
codice.

## Dove si riparte

2026-12-22: **parte 0 chiusa sui testi**. Approvati dall'utente: nomi e
guide dei 4 esercizi nuovi, i due titoli, «Tips» e «Make it easier» di
tutti i gruppi, e le due etichette nuove della parte A («Sì, approvo»,
2026-12-22): Slow motion | Rallentatore | Zeitlupe | Ralenti | Cámara
lenta; Enlarge | Ingrandisci | Vergrößern | Agrandir | Ampliar. «Pause»,
«Resume» e «Close» esistono già nelle tabelle i18n.

Prossimo: parte A (zoom), solo app, da main; lista file mandata al
Coordinatore il 2026-12-22, si aspetta il suo ok e il turno i18n. Poi B
(i testi si copiano da `TASK-636-texts.md`), poi C con le regole scritte
sopra. Le due rotazioni di TASK-634 non hanno ancora «Tips»: li scrive
la parte B di 636, dopo #2403 in main, con i testi approvati in chiaro
dall'utente (deciso dal Coordinatore, 2026-12-22).

2026-12-23: **parte A in main, spenta** (#2412, merge 0700ffa7).
Interruttore `FIGURE_ZOOM_ON` in `gym/guideFlags.ts` (la parte B può
aggiungere lì il suo). Com'è fatta, deciso dall'agente su delega
dell'utente:

- nessuna dipendenza nuova: nell'app non ci sono `react-native-gesture-handler`
  né `react-native-reanimated`, lo zoom è `PanResponder` + `Animated`
  (`ZoomGesture` in `FigureZoom.tsx`): due dita fino a 4× attorno al punto
  tra le dita, un dito sposta l'omino ingrandito, doppio tocco 2× o torna;
- `ExerciseFigure` ha due prop facoltative, `paused` e `speed` (file in più
  rispetto alla lista, approvato dal Coordinatore): senza, gira come prima,
  e un test lo blocca; «Slow motion» è metà velocità;
- con «Reduce Motion» l'omino è fermo come ovunque: restano zoom e
  «Close», niente «Pause» né «Slow motion»;
- le due chiavi i18n stanno nel blocco «TASK-636 A», subito dopo
  `// end of TASK-637`.

Resta per A: foto dal simulatore con lo zoom acceso (tema scuro; in coda
dal Coordinatore, si aspetta «turno tuo»; l'interruttore si accende solo in
locale, senza commit), poi il sì dell'utente, la PR di accensione e l'OTA
(sì dell'utente per ciascuno, via Coordinatore). Lo zoom non è ancora stato
visto in esecuzione, né nel simulatore né sul telefono.

Prossimo: parte B, lista dei file al Coordinatore prima del codice (ok a
partire dato il 2026-12-23). C resta dopo #2403.

2026-12-23: **parte B in main, spenta** (#2461, merge 7eafb37d).
Interruttore `GUIDE_TIPS_ON` in `gym/guideFlags.ts`. Com'è fatta, deciso
dall'agente su delega dell'utente:

- `gym/tips/` ha la forma di `gym/guides/`: per chiave `[tip, tip, easier]`,
  `tipsOf(key, language)`; i cinque file sono generati da uno script da
  `TASK-636-texts.md`, nessun testo riscritto. 106 esercizi;
- restano fuori i quattro esercizi ai cavi (i loro testi, già approvati,
  entrano con la parte C) e le due rotazioni di TASK-634 (#2403), che non
  hanno ancora testi: `tips.test.ts` le elenca in `NOT_WRITTEN_YET` e regge
  con 106 e con 108 chiavi; la loro guida non mostra le due sezioni. Chi
  scrive i loro testi (parte C o 634, con il sì dell'utente in chiaro) le
  toglie da quell'elenco;
- nella guida: «Tips» con due righe a punto elenco, poi «Make it easier»,
  sotto «Watch out» e sopra la riga dello storico; un esercizio senza testi
  non mostra nessuna delle due;
- le due chiavi i18n stanno nel blocco «TASK-636 B», subito dopo
  `// end of TASK-636 A`.

Resta per A e B insieme: un solo turno simulatore (lo fa la sessione della
parte B; in coda dopo 624, 675, 634, 666; si aspetta «simulatore tuo»), con i
due interruttori accesi solo in locale, senza commit. Foto chieste dal
Coordinatore: guida con lo zoom, «Tips», «Make it easier», tema chiaro e
scuro, una con caratteri grandi, una in tedesco, un esercizio con testi
lunghi; i controlli dello zoom sono negli appunti della parte A qui sopra.
Poi una sola domanda all'utente per l'accensione, la PR di accensione e
l'OTA (sì dell'utente per ciascuno, via Coordinatore). Le due sezioni non
sono ancora state viste in esecuzione.

Prossimo dopo le foto: parte C, dopo #2403, con il turno catalogo.
