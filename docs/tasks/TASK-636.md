# TASK-636 — Scheda esercizio più ricca: omino zoomabile, consigli, spalle ai cavi

**Stato**: In corso · parte 0 chiusa il 2026-12-22 (testi tutti
approvati); **A (zoom) e B (testi) accese in main dal 2026-12-25**
(#2412, #2461, accensione #2522, omino centrato #2524); prossime: prova
dell'utente sull'app di prova, OTA 50 (suo sì), poi C (4 esercizi nuovi)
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
- [x] Foto dal simulatore viste dall'utente prima di accendere A e B.
      (2026-12-25, «Accendi tutti e due».)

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

2026-12-25: **A e B accese in main** (#2522, merge di `guideFlags.ts` con i
due interruttori a `true`), dopo le foto dal simulatore e il «Accendi tutti
e due» dell'utente. Nello stesso giorno #2524 (merge 432f5204): nello zoom
l'omino a 1× è centrato su quello che è disegnato, non sul suo riquadro.

Turno simulatore (iPhone 17, Expo Go, main 5819058d, interruttori accesi
solo in locale). Foto e un video in `out/TASK-636/photos/` del worktree
`recursing-galileo-13869f` (11 foto + `zoom.mov`; la cartella `out/` non è
nel repository). Visto funzionare:

- B: i due titoli, i due punti, la variante; tono chiaro, scuro, testo
  grande; «Panca con manubri» (testi lunghi) e «Alzate laterali ai cavi»;
- A: apertura al tocco, doppio tocco a 2× (nitido, tagliato al bordo
  dell'area), «Pausa» (due scatti identici) e «Riprendi», «Rallentatore»,
  «Chiudi»; con «Riduci movimento» niente «Pausa» né «Rallentatore».

Difetto trovato e corretto, deciso dall'agente su delega dell'utente:
l'omino sta in piedi sul pavimento del suo riquadro 80 × 80, quindi nello
zoom uno sdraiato sulla panca stava in basso e uno ai cavi a destra.
`gym/figureBounds.ts` calcola il rettangolo di tutto quello che un
movimento disegna (da `partsOf`: figura, carico, panca, macchina) e
`FigureZoom` sposta l'omino di `centreShift` dentro la vista ingrandita,
così i conti del gesto non cambiano. L'omino piccolo della guida e delle
tessere non è toccato. La correzione è coperta dai test, **non è stata
vista nel simulatore**.

Non provati nel simulatore, passati all'utente per il telefono (passi in
`out/coordinatore/prova-app-prossima.md`): due dita, trascinamento a un
dito, ritorno a 1× col doppio tocco, salto alla ripresa dalla pausa
(c'è solo il video), VoiceOver. Nessuna foto in tedesco.

Fuori task, visto con testo grande: il testo di «Aggiungi all'allenamento»
riempie il pulsante a filo (`gymStyles.button`, stile condiviso): non
toccato, segnalato al Coordinatore.

Note per chi rifà un turno simulatore: il tono dell'app sta in `tone.json`
nei documenti di Expo Go, non nell'aspetto del simulatore; il primo bundle
di Metro si scarica con curl a simulatore spento; l'accensione del
simulatore da sola porta il carico del Mac oltre 400 per qualche minuto.

Resta: prova dell'utente sull'app di prova, poi OTA 50 (sì dell'utente,
lo chiede il Coordinatore). Poi parte C, dopo #2403, con il turno
catalogo: la avvia il Coordinatore, in una sessione nuova. Con C entrano
i consigli dei quattro esercizi ai cavi (già approvati, in
`TASK-636-texts.md`); quelli delle due rotazioni di TASK-634 vanno prima
approvati in chiaro dall'utente, poi tolti da `NOT_WRITTEN_YET` in
`gym/tips/tips.test.ts`.
