# TASK-600 — I piani a forme: un piano 5K/10K dove ogni corsa è una forma

**Stato**: In corso (0, A, B, C in `main`; D in bozza #2251, aspetta la prova e il sì dell'utente) · **ADR**: ADR-0466 (accettata)
**Fase**: 5 · **Branch della parte 0**: `docs/TASK-600-part-0` (senza PR)
**Numeri**: dal Coordinatore (fork 6) il 2026-12-08, dopo il «Sì, tutti e
5» dell'utente ai suggerimenti medi dell'analisi di mercato (§4b punto 8);
avvio «Sì, avvia la 597 e la 600» (2026-12-08).

## Obiettivo

Un piano di corsa verso i **5 km** o i **10 km** in cui ogni uscita ha una
forma da disegnare: le prime settimane cerchi e cuori, poi stelle, animali e
parole, il giorno della gara un trofeo. Le **distanze restano quelle del
piano** (la scala prudente che c'è già); la forma cambia solo il percorso.
Serve a dare a chi comincia a correre un motivo per uscire che i piani
classici (Runna, €120/anno) non hanno, e a farlo con MuW, che le forme le
disegna davvero sulle strade.

**Il principio resta**: nessuna AI nel piano. Le forme della settimana
vengono da una tabella fissa dell'app; il percorso lo decide il motore, come
per ogni altra forma.

## Contesto da leggere

- `out/analisi-mercato-2026-12-07/ANALISI.md` §4b punto 8 e §2 «Runna»,
  «Runvas» (nella copia principale, fuori da git).
- `docs/sports/gym.md` «Le schede guidate» e «Il pianificatore completo».
- ADR-0371 (il piano verso una distanza), ADR-0369 (i ritmi della corsa),
  ADR-0396 (la scheda che si adatta): in `docs/archive/`, con grep.
- `docs/API.md` «Gym» (`GymProgramBody`).

## Chi tiene i piani oggi (controllato il 2026-12-08)

- **Piani di corsa**: TASK-560 (miglia) Done il 2026-12-05; TASK-541
  (accessibilità di `RunnerStep.tsx`, `RunDayEditor.tsx`,
  `GymPlanWizard.tsx`) Done il 2026-12-05; TASK-571 (difetti di
  allenamento e attrezzatura) Done il 2026-12-07; TASK-461 (il piano verso
  una distanza) e TASK-490 (la modalità Allenamento) Done.
- **Piani della palestra**: TASK-385 «Gym» è ancora aperta in `STATUS.md`,
  ma con «File: —» (restano la prova sul telefono e la parte H nativa).
- **PR aperte** il 2026-12-08: #2210, #2203, #2117, #2092, #1798. Nessuna
  tocca `apps/mobile/src/gym/**`, `services/api/shaperoute_api/gym_plans.py`
  o `packages/shared-types/src/gym.ts`.
- **Vicini**: TASK-595 (forme di stagione) tocca `explore/` e `App.tsx` a
  turno; TASK-592 (mappa Live) e TASK-597 tengono `App.tsx` e le tabelle
  `i18n` a turno. **Nessun file è occupato oggi** per questa task;
  `App.tsx` e `src/i18n/*.ts` si prendono a turno dal Coordinatore.

## Cosa c'è oggi (letto dal codice il 2026-12-08)

- **Il piano verso una distanza esiste già** (TASK-461, ADR-0371): nella
  guida di «Gym» si sceglie «Run», poi «Dove vuoi arrivare?» coi chip
  5 km, 10 km, 21,1 km, 42,2 km (`gym/TargetSteps.tsx` `GOAL_CHIPS_M`),
  «Dove sei oggi?» o «Comincio da zero», «Per quando?» e i giorni.
- **La scala è già prudente** (`gym/targetWeeks.ts`): il lungo cresce di un
  decimo a settimana (`TARGET_STEP = 1.1`), ogni 4ª settimana è più
  leggera (×0,8), l'ultimo giorno è la gara; da zero si parte da 2 km
  (`FROM_ZERO_M.run`) e dal «cammina-corri» (8 × 1′). Un piano dura da 4 a
  24 settimane; se la data è troppo vicina la guida lo dice («Per 10 km
  servono 8 settimane, ne hai 5»).
- **I giorni di corsa** sono `easy`, `intervals`, `long`
  (`GymPlanRun`, `packages/shared-types/src/gym.ts`); con 3 giorni:
  facile, qualità, lungo.
- **Dal piano a «Draw»**: `goToRun(run)` (`gym/runDay.ts`) mette lo sport
  «run» e la distanza del giorno (`chooseDrawDistance`); la forma la sceglie
  chi corre. Gli intervalli e le corse a tempo non danno distanza.
- **La forma di «Draw»** è uno stato di `App.tsx` (`shapeText`, `kind`,
  `wordText`), non un modulo: ogni «disegnala» (Explore, Feed, «Surprise»)
  passa da una funzione di `App.tsx` o da `DrawAgainContext`
  (`feed/drawAgainDoor.ts`). Non c'è un equivalente di
  `chooseDrawDistance` per la forma.
- **La richiesta** va al motore sul telefono (a piedi fino a 8 km) o
  all'API (`POST /route-jobs`): `{start, shape | word, distance_m,
  activity}`. Il motore tiene la distanza entro il **10 %**
  (`optimizer.py` `DISTANCE_TOLERANCE = 0.10`).
- **Quando la forma non entra**: `shape_not_drawable`, a volte con
  `suggested_distance_m` → «It fits at about {km} km» e «Try N km»;
  altrimenti «Try another shape, or another start» con le forme proposte
  (`route/problems.ts`). Nessun ripiego automatico su una forma più
  semplice.
- **Il giorno fatto**: qualsiasi corsa di quel giorno lo segna fatto, sul
  server (`gym_calendar.py`); nessun legame col percorso o con la forma.
- **Il piano sta in `gym_plans.program`** (JSON, migrazione 0066), con
  `extra="forbid"` in `GymProgramBody`: un campo nuovo vuole l'API.
- **Le forme**: 66 nel catalogo (`SHAPES`), senza livelli di difficoltà;
  le parole solo con le 26 maiuscole (niente cifre: «5K» non si scrive) e
  una distanza minima per lettera (`route/wordInput.ts` `wordDistanceM`).

## La proposta tecnica (da confermare con l'ADR-0466)

1. **Un interruttore nella guida**, non un piano nuovo: al passo del
   traguardo, se lo sport è la corsa e il traguardo è **5 km, 10 km o la mezza**,
   compare «A shape every run» (anche 21,1 km, risposta 1). Le settimane, i giorni e i ritmi restano
   quelli di TASK-461: la forma non tocca il carico.
2. **Il programma ricorda solo la tabella**: un campo nuovo
   `shapes: "v1"` in `GymProgram` (assente = senza forme). Le forme di ogni
   giorno le calcola il telefono da una tabella fissa e versionata
   (`gym/shapePlan.ts`): un OTA che cambia la tabella scrive `"v2"` e i
   piani già fatti restano come erano.
3. **La forma del giorno** dipende dalla settimana e dal tipo di giorno
   (domanda 2): i giorni facili la forma della settimana, il lungo quella più
   difficile, gli intervalli nessuna forma.
4. **Dal giorno a «Draw»**: un modulo nuovo `route/drawShapeDoor.ts`, come
   `chooseDrawDistance`, che `App.tsx` ascolta per mettere forma o parola;
   «Today» e «Next workout» dicono «Draw the heart · 3 km».
5. **Una parola solo se ci sta**: se la distanza del giorno è sotto il
   minimo della parola (`wordDistanceM`), quel giorno prende la forma
   semplice della settimana.
6. **Il motore non cambia** e **nessuna AI**: la forma viene dalla tabella,
   il percorso dal motore come oggi.
7. **Mai più lungo del piano**: «Try N km» non si offre se N supera la
   distanza del giorno di oltre il 10 %; più corto sì.

## Server, motore, migrazioni

- **Server**: sì, **un passo** (l'API con il campo `shapes` in
  `GymProgramBody` e in `GymProgramPostedBody`), senza dati da spostare.
- **Migrazione**: **nessuna** (il programma è già JSON, migrazione 0066);
  numero chiesto comunque al Coordinatore il 2026-12-08.
- **Motore**: nessuna modifica, nessun `engine.zip` nuovo.
- **AI**: nessuna.
- **Nativo**: nessuno; tutto via OTA, dopo il passo del server.
- **Privacy**: nessun dato nuovo (una parola fissa in un piano che c'è già).

## Le parti

- **0 — Documenti** (questa): task file, bozza ADR-0466, riga in
  `INDEX.md`; le domande all'utente una per volta.
- **A — API**: `shapes` in `GymProgramBody` (`Literal["v1"] | None`),
  ammesso solo con un `target` di corsa da 5 km, 10 km o 21,1 km; test in
  `test_gym_plans.py`; `shared-types` e fixture; `API.md`. Poi un passo del
  server (dal Coordinatore, col sì dell'utente).
- **B — La tabella e la guida**: `gym/shapePlan.ts` (la tabella, la forma
  di un giorno, la regola delle parole) con test; l'interruttore in
  `TargetSteps.tsx` / `GymPlanWizard.tsx`; la forma nella tabella di «My
  plans» (`tableOfPlan.ts`). Spento finché A non è sul server
  (`SHAPE_PLANS_ON`).
- **C — Dal giorno a «Draw»**: `route/drawShapeDoor.ts`, le poche righe in
  `App.tsx` (a turno), `runDay.ts` `goToRun` con la forma, «Today» e
  «Next workout»; il ripiego quando la forma non entra (domanda 3) in
  `route/problems.ts`; la nota sulla sicurezza (domanda 5).
- **D — Testi e accensione**: i testi nelle 5 lingue (turno `i18n`),
  `sports/gym.md`, l'interruttore acceso dopo la prova dell'utente.

## Le domande all'utente (una per volta, con proposta)

1. **Quali piani**: proposta — solo 5 km e 10 km, dall'interruttore
   nella guida di oggi; il livello viene da «Dove sei oggi?» /
   «Comincio da zero» come oggi.
   **Risposta dell'utente (2026-12-08): «Anche la mezza»** → 5 km, 10 km
   e **mezza maratona (21,1 km)**; la maratona resta senza forme. I lunghi
   oltre gli 8 km vanno al motore del server (`POST /route-jobs`), come
   oggi; «Draw» di corsa arriva a 50 km (`RUNNING.distanceM`).
2. **Quali forme**: proposta — blocchi di 4 settimane: (1) cerchio,
   cuore, stella, luna nella settimana leggera; (2) animali semplici:
   pesce, tartaruga, lumaca, smile nella leggera; (3) parole corte: RUN,
   GO, MUW, smile nella leggera; (4) cose: sole, fiore, foglia, luna; poi si
   ricomincia. Il giorno della gara: **trofeo**. Gli intervalli senza forma.
   **Risposta dell'utente (2026-12-08): «Sì, questa»** → la tabella così:
   blocchi da 4 settimane ripetuti nei piani lunghi; le corse facili la
   forma della settimana, il lungo la più difficile; una parola solo se la
   distanza basta, altrimenti la forma base della settimana. In
   `shapes: "v1"`: blocco 1 `circle`, `heart`, `star` / `moon`; blocco 2
   `fish`, `turtle`, `snail` / `smiley`; blocco 3 parole `RUN`, `GO`, `MUW`
   / `smiley`; blocco 4 `sun`, `flower`, `leaf` / `moon`; gara `trophy`.
3. **Quando la forma non entra**: proposta — prima «Try the circle» (un
   tocco, il cerchio entra quasi sempre), poi «Record freely» con quanto
   manca alla distanza del giorno; il giorno conta fatto con qualsiasi corsa.
   Mai una distanza più lunga del giorno di oltre il 10 %.
   **Risposta dell'utente (2026-12-08): «Sì, così»** → «Try the circle»
   alla stessa distanza, poi «Record freely» con quanto manca; il giorno
   conta fatto con qualsiasi corsa; nei piani a forme «Try N km» solo se N
   non supera la distanza del giorno di oltre il 10 % (più corta sì).
4. **I testi** in en/it/de/fr/es: dopo le risposte 1–3.
   **Risposta dell'utente (2026-12-08): «Sì, approvati»** — i 6 testi
   così (`{shape}` è il nome della forma già tradotto, francese col «tu»;
   «Record freely · {amount}» si riusa com'è):

   | # | en | it | de | fr | es |
   |---|---|---|---|---|---|
   | 1 | A shape every run | Una forma per ogni corsa | Eine Form für jeden Lauf | Une forme à chaque course | Una forma en cada carrera |
   | 2 | Circles and hearts first, then animals and words. The distances stay the plan's. | Prima cerchi e cuori, poi animali e parole. Le distanze restano quelle del piano. | Zuerst Kreise und Herzen, dann Tiere und Wörter. Die Distanzen bleiben die des Plans. | D'abord des cercles et des cœurs, puis des animaux et des mots. Les distances restent celles du plan. | Primero círculos y corazones, luego animales y palabras. Las distancias siguen siendo las del plan. |
   | 3 | Draw: {shape} · {distance} | Disegna: {shape} · {distance} | Zeichnen: {shape} · {distance} | Dessiner : {shape} · {distance} | Dibujar: {shape} · {distance} |
   | 4 | Draw the word {word} · {distance} | Disegna la parola {word} · {distance} | Zeichne das Wort {word} · {distance} | Dessine le mot {word} · {distance} | Dibuja la palabra {word} · {distance} |
   | 5 | Intervals: no shape today, just the pace. | Intervalli: oggi niente forma, solo il ritmo. | Intervalle: heute keine Form, nur das Tempo. | Fractionné : pas de forme aujourd'hui, juste le rythme. | Series: hoy sin forma, solo el ritmo. |
   | 6a | This shape does not fit the roads here. The circle almost always does. | Questa forma non entra nelle strade qui. Il cerchio entra quasi sempre. | Diese Form passt hier nicht auf die Straßen. Der Kreis passt fast immer. | Cette forme ne rentre pas dans les rues ici. Le cercle rentre presque toujours. | Esta forma no cabe en las calles de aquí. El círculo cabe casi siempre. |
   | 6b | Try the circle | Prova il cerchio | Kreis probieren | Essaie le cercle | Prueba el círculo |
5. **La nota sulla sicurezza**: proposta — una riga fissa sotto
   l'interruttore e alla prima apertura: «The shape changes the route, not
   the plan: each run is the plan's distance, within 10%. If something
   hurts, stop and rest. This plan does not replace a doctor or a coach.»
   **Risposta dell'utente (2026-12-08): «Sì, approvata»** — sotto
   l'interruttore e alla prima apertura di un piano a forme:

   - it: «La forma cambia il percorso, non il piano: ogni corsa è la
     distanza del piano, entro il 10%. Se qualcosa fa male, fermati e
     riposa. Questo piano non sostituisce un medico o un allenatore.»
   - de: «Die Form ändert die Strecke, nicht den Plan: Jeder Lauf hat die
     Distanz des Plans, auf 10 % genau. Wenn etwas wehtut, hör auf und ruh
     dich aus. Dieser Plan ersetzt keinen Arzt und keinen Trainer.»
   - fr: «La forme change le parcours, pas le plan : chaque course fait la
     distance du plan, à 10 % près. Si quelque chose te fait mal,
     arrête-toi et repose-toi. Ce plan ne remplace ni un médecin ni un
     coach.»
   - es: «La forma cambia el recorrido, no el plan: cada carrera tiene la
     distancia del plan, con un margen del 10 %. Si algo te duele, para y
     descansa. Este plan no sustituye a un médico ni a un entrenador.»

**Parte 0 chiusa il 2026-12-08**: le 5 scelte dell'utente sono qui sopra,
ADR-0466 accettata. Prossimo passo: la parte A dopo il via del Coordinatore
sul suo elenco di file.

**Parte A** (2026-12-08, via del Coordinatore): PR #2226
(`feat/TASK-600-a-shapes-api`, 75d14d99), `shapes` in `GymProgramBody`;
`API.md` aggiornato qui. Dopo il merge: il passo del server (Coordinatore,
col sì dell'utente), poi la parte B.

**Esito A** (2026-12-08): #2226 in `main` 13a68c81. Resta il passo del
server (Coordinatore, col sì dell'utente): finché non c'è, l'interruttore
resta spento.

**Parte B** (2026-12-08/09): #2233 in `main` d1c97406. `gym/shapePlan.ts`
(la tabella `v1`), `gym/shapePlansOn.ts` (`SHAPE_PLANS_ON = false`),
l'interruttore con la riga e la nota in `TargetSteps.tsx`, la forma sotto i
km in «My plans»; i 3 testi nelle 4 tabelle (blocco «TASK-600 part B»).
Spento, l'app è uguale a prima (provato dai test). Regole tecniche decise
qui: le corse facili la forma della settimana, il lungo la più difficile
del blocco (stella, lumaca, la parola della settimana, foglia); una parola
vuole 3 km a lettera (RUN 9 km, GO 6 km), altrimenti la forma base del
blocco (cerchio, pesce, cuore, sole); una tabella sconosciuta (di un'app
più nuova) lascia il piano senza forme. Prossima: C.

**Passo del server per A** (Coordinatore, passo 49, 12-08 18:25Z): server a
042eca81, accetta i piani con le forme.

**Parte C** (2026-12-09): PR #2247 (`feat/TASK-600-c-draw-door`, 3a65c181)
«pronta», turno su `App.tsx` restituito al Coordinatore. Sempre dietro
`SHAPE_PLANS_ON = false`:
- nella scheda di oggi, «Draw: Circle · 4 km» o «Draw the word RUN · 9 km»
  al posto di «Go to the run · 4 km». Gli intervalli dicono «Intervals: no
  shape today, just the pace.»;
- il tasto apre «Draw» con la forma o la parola già scritta
  (`route/drawShapeDoor.ts`, come `chooseDrawDistance`) e tiene il giorno
  della corsa fino a mezzanotte;
- una forma che non entra nelle strade (`route/planDayProblem.ts`) offre
  prima «Try the circle», poi «Record freely». Mai una distanza oltre il
  10% di quella del giorno, nemmeno quella suggerita dal motore;
- il prossimo allenamento dice «Easy run · Heart».

Regole tecniche decise qui: il nome della forma comincia con la maiuscola
nella riga («Circle»). Il ripiego vale solo se la richiesta è ancora la
corsa del piano (corsa, al massimo il 10% sopra il giorno): un'altra
distanza scelta a mano torna alle parole di sempre. Il blocco i18n
«TASK-600 part C» porta i 5 testi approvati il 12-08 (era previsto in D,
ma serviva qui per i test delle tabelle). `problems.ts` non è stato
toccato. Test nuovi, nessun test esistente cambiato.

**Esito C**: #2247 in `main` 0a30f409.

**Parte D** (2026-12-09): PR **in bozza** #2251 (`feat/TASK-600-d-switch-on`,
c7585f19), con il via del Coordinatore:
- `SHAPE_PLANS_ON = true`;
- la nota di sicurezza alla prima apertura: una volta sopra la scheda di
  oggi di un piano a forme, finché non si tocca «OK» (`gym/shapeNoteSeen.ts`,
  `GymDrawGuide.tsx`). Sta nella stessa PR dell'accensione, come chiesto dal
  Coordinatore.

Il «visto» è del telefono, non dell'account, come l'avviso dell'acqua: il
cambio di account e «Delete account» non lo cancellano. Nessun testo nuovo.
`docs/sports/gym.md` è aggiornato su questo branch.

**Passaggio di consegne** (la sessione del task si chiude qui; si riparte da
questo file):
1. L'utente prova la #2251 sul telefono (build di prova o simulatore, nel
   turno del Coordinatore). Cosa provare:
   - una guida «Toward 10 km» con «A shape every run»;
   - la nota una volta sola;
   - «Draw: Circle · 4 km» apre «Draw» con il cerchio;
   - una forma che non entra offre «Try the circle» e «Record freely».
2. L'utente dice sì al Coordinatore → la #2251 esce dalla bozza, si unisce
   main e si manda «#2251 pronta <sha>».
3. Al merge, il Coordinatore pubblica l'OTA (col sì dell'utente). Poi la
   chiusura: STATUS → COMPLETATI, questo file a `Done`, la riga d'esito
   sotto.

## File toccati

Parte 0 (solo documenti):

```
docs/tasks/TASK-600.md          (nuovo)
docs/DECISIONS.md               (riga d'indice + voce ADR-0466)
docs/INDEX.md                   (una riga)
```

Parte A (previsti):

```
services/api/shaperoute_api/gym_plans.py
services/api/tests/test_gym_plans.py
packages/shared-types/src/gym.ts
packages/shared-types/fixtures/gym-plans.json
docs/API.md                     (batch documenti)
```

Parte B (previsti):

```
apps/mobile/src/gym/shapePlan.ts          (nuovo)
apps/mobile/src/gym/shapePlan.test.ts     (nuovo)
apps/mobile/src/gym/TargetSteps.tsx
apps/mobile/src/gym/GymPlanWizard.tsx
apps/mobile/src/gym/targetPlan.ts
apps/mobile/src/gym/tableOfPlan.ts
apps/mobile/src/gym/PlanTable.tsx
apps/mobile/src/gym/*.test.ts(x) dei file sopra
```

Parte C (fatti, #2247):

```
apps/mobile/src/route/drawShapeDoor.ts          (nuovo)
apps/mobile/src/route/drawShapeDoor.test.ts     (nuovo)
apps/mobile/src/route/planDayProblem.ts         (nuovo)
apps/mobile/src/route/planDayProblem.test.ts    (nuovo)
apps/mobile/src/route/RoutePlanDay.test.tsx     (nuovo)
apps/mobile/src/gym/ShapeRunToday.test.tsx      (nuovo)
apps/mobile/App.tsx                             (poche righe, a turno)
apps/mobile/src/gym/runDay.ts
apps/mobile/src/gym/GymDrawGuide.tsx
apps/mobile/src/gym/NextWorkout.tsx
apps/mobile/src/gym/plans.ts
apps/mobile/src/gym/shapePlan.ts
apps/mobile/src/route/RoutePanel.tsx
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts (blocco «TASK-600 part C»)
```

Parte D (fatti, #2251 in bozza):

```
apps/mobile/src/gym/shapePlansOn.ts           (l'interruttore)
apps/mobile/src/gym/shapeNoteSeen.ts          (nuovo)
apps/mobile/src/gym/shapeNoteSeen.test.ts     (nuovo)
apps/mobile/src/gym/GymDrawGuide.tsx
apps/mobile/src/gym/ShapeRunToday.test.tsx
docs/sports/gym.md                            (branch documenti)
```

## Fuori scope

- La maratona, la bici, nuoto e gli altri sport (dopo, se piace).
- Piani adattivi nuovi: resta «La scheda si adatta» di TASK-488.
- Forme nuove nel catalogo o difficoltà calcolate dal motore.
- Qualsiasi AI nel piano; qualsiasi modifica al motore.
- Premi, classifiche, badge del piano (eventualmente un task a parte).
- La forma mandata all'orologio (TASK-599).

## Esito

*(si compila a fine task)*
