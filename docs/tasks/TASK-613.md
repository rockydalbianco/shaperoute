# TASK-613 — Superserie e circuiti nelle schede della palestra

**Stato**: Parte 0 chiusa il 2026-12-21 (domande e testi approvati, ADR-0483); A = #2397 in `main` (dc28c4ad, 2026-12-22), sul server col passo 54
**Fase**: contratto delle schede + app (JS, OTA) · **Branch**: documenti su
`docs/TASK-613-part-0`; codice dopo #2251 (TASK-600 D) in `main` · ADR-0483
(dal Coordinatore, 2026-12-21) · nessuna
migrazione (le schede stanno in JSONB) · filone Training

## Obiettivo

In una scheda della palestra si legano due o più esercizi in **superserie**
o in **circuito**; durante l'allenamento l'app passa dall'uno all'altro e il
recupero parte **solo alla fine del giro**.

## Da dove viene

Studio del 2026-12-12 (Pompo, local_bc1a9101), voce 4 («Allenamento —
superserie e circuiti in palestra»), scelta dall'utente il 2026-12-12 («Sì,
le 5 dei filoni»); numero dal Coordinatore. Tenuta dietro #2251 (TASK-600 D,
accensione dei piani a forme, aspetta la prova dell'utente); ora blocca
623 B, 630 B, 631 e 633: la parte 0 si fa prima.

## Paletti (dallo studio, non si discutono)

- Solo app + contratto delle schede: nessun motore, nessun nativo, niente
  privacy nuova.
- Nessuna dipendenza nuova; colori solo da `theme/tokens.ts`.
- Dietro un interruttore spento fino al sì dell'utente.

## Cosa c'è oggi (letto su `origin/main` 60716a78, 2026-12-21)

- **Le schede**: `GymPlanItem` (`shared-types/src/gym.ts`) = un esercizio
  con `sets` (1–20) e i valori obiettivo; l'ordine è l'ordine della lista.
  Sul server `GymPlanItemBody` (`gym_plans.py`) ha `extra="forbid"`: un campo
  nuovo mandato a un server di oggi dà **422**. Le voci stanno nella colonna
  JSONB `gym_plans.items` (e in `program`, anch'esso JSONB): **nessuna
  migrazione**, ma il server va aggiornato **prima** che l'app mandi il campo.
  Le schede guidate (`GymProgram.sessions[].items`, `custom[]`) e il piano
  pubblicato nel Feed (TASK-485) usano lo stesso `GymPlanItem`.
- **L'editor delle voci** è uno solo: `gym/SessionEditor.tsx` (schede a mano,
  giorni della guida, «Gym workout» scritto a mano di TASK-484), con «Swap»,
  sposta su/giù, togli.
- **L'allenamento da scheda** (`gym/workout.ts`): `nextPlanItem`, `planStep`
  («Set 2 of 4 · Then: …»), `followPlan` (finite le serie di un esercizio
  passa al successivo). Dopo ogni «Log set» parte il recupero
  (`restSecondsFor`: l'ultimo scelto per quell'esercizio, `DEFAULT_REST_S`
  90 s, o il `restS` della guida). Il recupero suona e vibra con
  `gym/restAlert.ts`; si cambia di ±15 s nel `RestPanel.tsx`.
- **Le serie inviate** (`GymSet`, tabella `gym_sets` a colonne): esercizio,
  valori, `at_s`, `live`. Nessun segno di gruppo: per segnarlo servirebbe
  una migrazione.
- **L'orologio** registra la palestra come tempo + battito, senza serie:
  niente da legare.
- Nessun «superset»/«circuit» in `gym/`, `shared-types`, DECISIONS, PR o
  branch (i «circuit» di 582/583 sono golf e tennis).

## I task che aspettano 613 (cosa il formato deve reggere)

- **623 B** (serie di riscaldamento): un segno sulla serie. In un gruppo
  il riscaldamento viene **prima** del giro e non conta come giro.
- **630 B** (la nota «My setup» durante l'allenamento): la riga segue
  l'esercizio in corso, che in un gruppo cambia a ogni serie.
- **631** («Busy? Change» / «Do later»): in un gruppo «Do later» sposta il
  **gruppo intero** in fondo; un esercizio cambiato resta nel gruppo.
- **633** (barra dell'allenamento ridotto): mostra esercizio in corso e
  «Set {n}»; in un gruppo {n} è il giro. Se tra due esercizi del giro non
  c'è recupero, alla fine di un giro la barra riapre l'allenamento come per
  ogni recupero.

## Proposta tecnica (decisa dall'agente su delega, da registrare nell'ADR)

- `GymPlanItem.group?: { n: number; kind: "superset" | "circuit";
  change_s?: number; rest_s?: number }` (ADR-0483), uguale su ogni voce
  del gruppo: voci
  **consecutive** con lo stesso `n` formano un gruppo (superserie 2–3,
  circuito 3–10 esercizi); assente = esercizio da solo. In un gruppo tutte
  le voci hanno lo stesso `sets` (= i giri) e lo stesso `kind`; `change_s`
  (0–120 s, solo circuito) e `rest_s` (10–600 s). Il server lo
  valida e lo tiene così com'è; un'app di prima lo ignora e fa gli esercizi
  in ordine.
- La logica del giro in un file nuovo (`gym/supersets.ts`, puro, test
  deterministici); `workout.ts` la chiama solo con l'interruttore acceso
  (`gym/supersetsOn.ts`, `SUPERSETS_ON = false`).
- Le serie inviate non cambiano (nessuna migrazione): domanda 4.

## Domande all'utente (una alla volta, con proposta)

1. **Superserie e circuito**: una cosa sola o due? *Proposta*: una sola,
   il nome viene dal numero. **Risposta dell'utente (2026-12-21): «No, due
   cose»** — superserie e circuito sono due tipi distinti di gruppo
   (nel contratto il gruppo porta il suo tipo).
1b. **Che cosa li distingue** — **approvato dall'utente il 2026-12-21
   («Sì, va bene»)**:

   | | Superserie | Circuito |
   |---|---|---|
   | Esercizi | 2–3 | 3–10 |
   | Tipico | serie di forza (ripetizioni × peso) | «stazioni», anche a tempo |
   | Fra un esercizio e l'altro | nessun recupero, subito al prossimo | cambio breve regolabile, 15 s all'inizio (anche 0) |
   | A fine giro | il recupero di oggi (90 s o quello della scheda) | recupero fra i giri, 2 min all'inizio |
   | Giri | le serie, uguali per tutti | i giri del circuito, uguali per tutti |
   | Durante | «Superset · Round 2 of 4» | «Circuit · Round 2 of 3 · Station 3 of 6» |

   Nel contratto il gruppo ha il suo tipo (`superset` / `circuit`) e il
   circuito i secondi del cambio.
2. **Come si fanno nella scheda**: *proposta*: nell'editor, su ogni
   esercizio «Link with next»; i legati hanno una barra a sinistra col nome
   del gruppo; le serie diventano «Rounds», uguali per tutti; «Unlink» li
   separa. Solo nelle schede (non nell'allenamento libero, non nella guida
   che propone la scheda).
   **Approvato dall'utente il 2026-12-21 («Sì, va bene»)**, nella forma:
   «Link with next» su ogni esercizio dell'editor → foglio «Superset» /
   «Circuit» (oltre 3 esercizi solo «Circuit»); barra colorata a sinistra
   col nome del gruppo; «Rounds» al posto di «Sets», uno per il gruppo; un
   tocco sul nome del gruppo cambia giri, recupero e (circuito) cambio;
   «Unlink» stacca, un gruppo rimasto con un esercizio sparisce. Non
   nell'allenamento libero, non in «Gym workout» scritto a mano, non
   proposti dalla guida.
3. **Il recupero**: *proposta*: niente recupero fra gli esercizi di un
   giro (l'app passa subito al prossimo), il recupero alla fine del giro,
   col tempo della scheda o l'ultimo scelto per quel gruppo, ±15 s come oggi.
   **Approvato dall'utente il 2026-12-21 («Sì, va bene»)**, nella forma:
   superserie — dopo «Log set» subito il prossimo esercizio, nessun conto;
   dopo l'ultimo del giro il recupero di oggi (suono, vibrazione, notifica,
   ±15 s). Circuito — fra le stazioni il conto del cambio («Next: {exercise}
   · 0:15») con una sola vibrazione alla fine, niente suono né notifica;
   cambio 0 = subito; a fine giro il recupero normale. Le stazioni a tempo
   si segnano a mano con «Log set» (nessun avvio o fine automatico).
   «Skip» vale per cambio e recupero; cambiare esercizio resta possibile.
4. **Storico, post, record**: *proposta*: i record, il volume, il Coach e
   «This week» non cambiano (contano le serie); storico e post (620) restano
   per esercizio, senza segno del gruppo (niente migrazione). Il segno si può
   aggiungere dopo.
   **Approvato dall'utente il 2026-12-21 («Sì, senza segno»)**: le serie
   inviate non cambiano, nessuna migrazione; il segno «Circuit · 3 rounds»
   in storico e post è un seguito possibile, con migrazione e passo server.
5. **L'orologio**: *proposta*: no, l'orologio non ha serie.
   Prima risposta «Sì, fuori», **corretta subito dall'utente il 2026-12-21:
   «no scusa dentro l'orologio»** — l'orologio è dentro 613, come parte
   nativa a sé (D), dopo il taglio nativo. Come si comporta: domanda 5b.
5b. **Che cosa fa l'orologio** — proposta «telecomando del telefono»;
   **risposta dell'utente il 2026-12-21: «Anche da solo»**. Quindi due modi:
   - **D1, telecomando**: con l'allenamento in corso sul telefono, il polso
     mostra esercizio, «Superset · Round 2 of 4» / «Circuit · Station 3 of
     6», «Next: …»; «Log set» segna la serie sul telefono coi valori della
     scheda; conto del cambio e del recupero con un tocco al polso alla
     fine; «Skip». Serve il telefono vicino.
   - **D2, da solo**: la scheda di oggi arriva all'orologio quando il
     telefono è vicino e resta lì; «Start workout» sull'orologio segue la
     scheda (esercizi singoli, superserie e circuiti), valori della scheda
     già scritti, ripetizioni e peso si cambiano con la corona prima di
     «Log set»; cambio e recupero al polso. Le serie restano sull'orologio
     e vanno al telefono quando è vicino; il telefono le manda all'API come
     un allenamento normale. Senza scheda di oggi: tempo e battito come
     oggi.
   Oggi l'orologio non ha né serie né recupero né schede (nessun testo
   «Rest», «Set» in `targets/watch/*.lproj`): D2 vuol dire portare le serie
   della palestra sull'orologio. Dimensione: **L**, nativa, al prossimo
   taglio nativo, test in `WatchCore` (Swift, deterministici), bozza fino
   al controllo di compilazione sul Mac.

## Testi (approvati dall'utente il 2026-12-21, «Sì, approvo»)

Riusati, già tradotti: «Next: {exercise}», «Then: {exercise}», «Skip»,
«Set {n} of {total}». Nuovi, undici:

| # | en | it | de | fr | es | Dove |
|---|---|---|---|---|---|---|
| T1 | Superset | Superserie | Supersatz | Supersérie | Superserie | foglio, barra del gruppo, allenamento |
| T2 | Circuit | Circuito | Zirkel | Circuit | Circuito | foglio, barra del gruppo, allenamento |
| T3 | Link with next | Collega al successivo | Mit nächster verbinden | Lier au suivant | Unir con el siguiente | editor, tasto e titolo del foglio |
| T4 | Unlink | Scollega | Trennen | Délier | Separar | editor |
| T5 | Rounds | Giri | Runden | Tours | Rondas | editor, al posto di «Sets» |
| T6 | Round {n} of {total} | Giro {n} di {total} | Runde {n} von {total} | Tour {n} sur {total} | Ronda {n} de {total} | allenamento |
| T7 | Station {n} of {total} | Stazione {n} di {total} | Station {n} von {total} | Atelier {n} sur {total} | Estación {n} de {total} | allenamento, circuito |
| T8 | Next station | Prossima stazione | Nächste Station | Atelier suivant | Siguiente estación | titolo del conto del cambio |
| T9 | Change between stations | Cambio fra le stazioni | Wechsel zwischen Stationen | Transition entre les ateliers | Cambio entre estaciones | editor, circuito |
| T10 | Rest between rounds | Recupero fra i giri | Pause zwischen den Runden | Repos entre les tours | Descanso entre rondas | editor |
| T11 | Only a circuit can have more than 3 exercises. | Solo un circuito può avere più di 3 esercizi. | Nur ein Zirkel kann mehr als 3 Übungen haben. | Seul un circuit peut avoir plus de 3 exercices. | Solo un circuito puede tener más de 3 ejercicios. | foglio, sotto «Superset» spento |

### Testi dell'orologio (`targets/watch/*.lproj`, nuovi lì)

Dove il telefono ha già il testo, l'orologio usa la stessa traduzione.

| # | en | it | de | fr | es | Dove |
|---|---|---|---|---|---|---|
| W1 | Log set | Segna la serie | Satz eintragen | Noter la série | Anotar serie | D1, D2 (come il telefono) |
| W2 | Skip | Salta | Überspringen | Passer | Omitir | cambio, recupero (come il telefono) |
| W3 | Rest | Recupero | Satzpause | Récup | Descanso | recupero (come il telefono) |
| W4 | Reps | Ripetizioni | Wdh. | Répétitions | Repeticiones | D2, corona (come il telefono) |
| W5 | Weight | Peso | Gewicht | Poids | Peso | D2, corona (come il telefono) |
| W6 | Next: {exercise} | Dopo: {exercise} | Als Nächstes: {exercise} | Ensuite : {exercise} | Siguiente: {exercise} | D1, D2 (come il telefono) |
| W7 | Superset | Superserie | Supersatz | Supersérie | Superserie | = T1 |
| W8 | Circuit | Circuito | Zirkel | Circuit | Circuito | = T2 |
| W9 | Round {n} of {total} | Giro {n} di {total} | Runde {n} von {total} | Tour {n} sur {total} | Ronda {n} de {total} | = T6 |
| W10 | Station {n} of {total} | Stazione {n} di {total} | Station {n} von {total} | Atelier {n} sur {total} | Estación {n} de {total} | = T7 |
| W11 | Next station | Prossima stazione | Nächste Station | Atelier suivant | Siguiente estación | = T8 |
| W12 | Today: {plan} | Oggi: {plan} | Heute: {plan} | Aujourd'hui : {plan} | Hoy: {plan} | D2, prima di «Start» |
| W13 | Workout on iPhone | Allenamento su iPhone | Training auf dem iPhone | Séance sur l'iPhone | Entrenamiento en el iPhone | D1, titolo |
| W14 | Sent to iPhone when it's nearby. | Va all'iPhone quando è vicino. | Geht ans iPhone, wenn es in der Nähe ist. | Envoyé à l'iPhone quand il est à proximité. | Se envía al iPhone cuando esté cerca. | D2, fine allenamento |

## Parti

- **0** — questo file: scelte di prodotto e testi approvati.
- **A** — contratto + server: `group` in `shared-types` (`gym.ts`, fixture
  `gym-plans.json`), `gym_plans.py` con i suoi test, `docs/API.md` «Gym».
  Nessuna migrazione. Passo sul server col sì dell'utente (prima della C).
- **B** — app, spenta: `gym/supersets.ts` (nuovo, puro), `supersetsOn.ts`
  (nuovo), `workout.ts` (giro e recupero), `SessionEditor.tsx` (legare),
  `WorkoutScreen.tsx` (riga del giro), i18n al turno. **Dopo #2251 in
  `main`** e la lista approvata dal Coordinatore; `WorkoutScreen.tsx` è
  conteso con 633 A (#2386): ordine dal Coordinatore.
- **C** — accensione col sì dell'utente, dopo la sua prova e il passo del
  server; poi OTA.
- **D** — l'orologio (nativo, `targets/watch/` + il collegamento sul
  telefono): **D1** telecomando, **D2** da solo (domanda 5b). Bozza fino al
  controllo di compilazione sul Mac, poi build e revisione Apple col sì
  dell'utente, al prossimo taglio nativo.

## Criteri di accettazione (parti A–C)

- [ ] Una scheda con un gruppo si salva sul server e torna uguale; un
      gruppo non consecutivo, di 1 o 7+ voci o con `sets` diversi dà 422.
- [ ] Un'app di prima legge la scheda col gruppo e la fa in ordine.
- [ ] Nell'editor «Link with next» lega, «Unlink» separa, i giri sono
      uguali per tutti.
- [ ] Nell'allenamento: A1 → B1 → recupero → A2 → B2 → … ; «Round n of N»
      e «Then: …» giusti; il recupero solo a fine giro.
- [ ] Con l'interruttore spento nessun cambiamento visibile.
- [ ] Test deterministici (`supersets.test.ts`, `workout` con gruppi, API);
      test di guardia dell'app verdi.

## File toccati

Parte 0: `docs/tasks/TASK-613.md` (nuovo).

Parte A (via del Coordinatore 2026-12-21, PR #2397):

```
packages/shared-types/src/gym.ts                  (GymPlanGroup, GymPlanItem.group)
packages/shared-types/fixtures/gym-plans.json     (scheda 8: superserie + circuito)
services/api/shaperoute_api/gym_plans.py          (GymPlanGroupBody, _groups_hold)
services/api/tests/test_gym_plans.py
docs/API.md                                       («Gym», il campo group)
apps/mobile/src/gym/olderAppGroups.test.ts        (nuovo: l'app di oggi legge i gruppi)
```

Parte B (lista approvata dal Coordinatore il 2026-12-22; codice dopo #2251
in `main`):

```
apps/mobile/src/gym/supersets.ts                  (nuovo, puro: giro, stazione, cambio, legare)
apps/mobile/src/gym/supersets.test.ts             (nuovo)
apps/mobile/src/gym/supersetsOn.ts                (nuovo: SUPERSETS_ON = false)
apps/mobile/src/gym/workout.ts                    (ordine coi gruppi, recupero a fine giro)
apps/mobile/src/gym/workout.test.ts
apps/mobile/src/gym/restTimer.ts                  (Rest.change?: true, opzionale)
apps/mobile/src/gym/restAlert.ts                  (cambio: una vibrazione, niente suono né notifica)
apps/mobile/src/gym/restAlert.test.tsx
apps/mobile/src/gym/RestPanel.tsx                 («Next station» per il cambio)
apps/mobile/src/gym/SessionEditor.tsx             («Link with next», foglio, «Unlink», «Rounds»)
apps/mobile/src/gym/SessionEditor.test.ts
apps/mobile/src/gym/WorkoutScreen.tsx             (riga del giro; file a turno, commit a parte)
apps/mobile/src/i18n/{it,de,fr,es}.ts             (T1–T11, al turno i18n, ultimo commit)
```

Condizioni del Coordinatore: prima del codice chiedere «WorkoutScreen?»
(file a turno con 623 B2 e 669); con l'interruttore spento i test di oggi
di `workout`, `restAlert` e `SessionEditor` restano verdi senza toccarne
le attese; il telefono non manda `group` a un server senza la parte A:
accensione (C) dopo il passo 54, scritto nella PR; bozza fino a «i18n
tuo», poi «pronta <sha>» al verde.

## Fuori scope

- L'allenamento libero (senza scheda) e «Gym workout» scritto a mano: le
  voci restano singole (salvo scelta diversa alla domanda 2).
- La guida che propone le schede: non propone gruppi.
- Il segno del gruppo nelle serie inviate (migrazione).

## Dove si riparte

Parte 0 chiusa (domande 1–5b, testi T1–T11 e W1–W14, ADR-0483); A in `main`
(#2397). Il prossimo passo è **B**, in una sessione nuova (quella della
parte 0 e di A è archiviata dal 2026-12-23):

1. controllare che #2251 (TASK-600 D) sia in `main`: il 2026-12-23 è ancora
   una bozza, e prima B non parte;
2. scrivere al Coordinatore «WorkoutScreen?» e aspettare la conferma;
3. seguire la lista dei file approvata e le condizioni in «File toccati».

C dopo il passo 54 sul server, la prova dell'utente e il suo sì; D al
taglio nativo.

## Cronologia

- 2026-12-22: A = #2397 in `main` (dc28c4ad); va sul server col passo 54
  (sì dell'utente chiesto dal Coordinatore); C solo dopo. B dopo #2251 in
  `main`, con la lista dei file al Coordinatore.
- 2026-12-22: lista dei file di B approvata dal Coordinatore (con le sue
  condizioni, in «File toccati»); #2251 ancora bozza.

## Esito

*(a fine task)*
