# TASK-584 — Yoga v2: 52 esercizi nuovi e 8 corsi nuovi

**Stato**: Done · 2026-12-08 (A1 #2187, A2 #2205, A3 #2215, B #2224)
**Fase**: 5 · **Filone**: Allenamento
**Branch**: parte 0 `docs/TASK-584-part-0` (senza PR, nel lotto dei
documenti del Coordinatore); poi una PR per parte
**ADR**: nota ad ADR-0426 (solo contenuto, nessuna decisione nuova);
ADR-0454 riservato dal Coordinatore (fork 5) se ne nasce una
**Dipende da**: TASK-531 (Done: Yoga, corsi, 37 posizioni, sequenze,
ADR-0426), TASK-520 (il motore dello stretching e la figura, ADR-0415)
**Si incrocia con**: le tabelle i18n (ci passano anche #2178, TASK-571 D1,
e #2180, TASK-578: le righe di questo task vanno nel blocco dello yoga,
mai in coda)

## Obiettivo

L'utente il 2026-12-07 (15:56 UTC): «continua con yoga amplia i corsi e
esercizi almeno 50». La proposta dell'agente, 52 esercizi nuovi e 8 corsi
nuovi, è approvata dall'utente lo stesso giorno («Sì, approvo»).

Dopo questo task: da circa 100 esercizi (37 posizioni yoga + quelli dello
stretching) a circa 150; da 9 corsi a 17.

## Le scelte dell'utente (2026-12-07)

- **La lista** qui sotto, così com'è, capovolte comprese (l'altra
  risposta proposta era «Togli le capovolte»).
- Savasana («Corpse») resta fuori, come già deciso il 2026-12-02 in
  TASK-531.

## Allegato A — i 52 esercizi (approvati 2026-12-07)

Livello: dolce · medio · intenso. Nel codice `Exercise.level` ha solo
`gentle` e `intense` (ADR-0415): dolce e medio sono `gentle`, intenso è
`intense`. Il «medio» conta per le pratiche e i corsi in cui l'esercizio
entra, non per il campo.

**In piedi (12)** — Raised arms (Urdhva Hastasana, dolce) · Half forward
fold (Ardha Uttanasana, dolce) · Star (Utthita Tadasana, dolce) · Humble
warrior (Baddha Virabhadrasana, medio) · Revolved chair (Parivrtta
Utkatasana, medio) · Revolved triangle (Parivrtta Trikonasana, medio) ·
Revolved high lunge (Parivrtta Alanasana, medio) · Standing figure four
(Eka Pada Utkatasana, medio) · Revolved side angle (Parivrtta
Parsvakonasana, intenso) · Standing split (Urdhva Prasarita Eka Padasana,
intenso) · Hand to big toe (Utthita Hasta Padangusthasana, intenso) ·
Revolved half moon (Parivrtta Ardha Chandrasana, intenso).

**In ginocchio e a quattro zampe (7)** — Gate (Parighasana, dolce) ·
Tiger (Vyaghrasana, dolce) · Thunderbolt (Vajrasana, dolce) · Half camel
(Ardha Ustrasana, dolce) · Revolved low lunge (Parivrtta Anjaneyasana,
medio) · Rabbit (Sasangasana, medio) · Three-legged dog (Eka Pada Adho
Mukha Svanasana, medio).

**Plank, braccia e addome (8)** — Half side plank (Ardha Vasisthasana,
dolce) · Eight points (Ashtanga Namaskara, dolce) · Forearm plank (Makara
Adho Mukha Svanasana, medio) · Forearm side plank (senza nome sanscrito,
medio) · Upward plank (Purvottanasana, medio) · Half boat (Ardha Navasana,
medio) · Side crow (Parsva Bakasana, intenso) · Wild thing (Camatkarasana,
intenso).

**Piegamenti indietro (5)** — Baby cobra (Ardha Bhujangasana, dolce) ·
Crocodile (Makarasana, dolce) · Supported bridge (Salamba Setu
Bandhasana, dolce) · Supported fish (Salamba Matsyasana, dolce) · Wheel
(Urdhva Dhanurasana, intenso).

**Seduti: anche e torsioni (10)** — Seated side bend (Parsva Sukhasana,
dolce) · Seated cat-cow (senza nome sanscrito, dolce) · Lion (Simhasana,
dolce) · Seated wide-angle fold (Upavistha Konasana, medio) · Revolved
head to knee (Parivrtta Janu Sirsasana, medio) · Fire log
(Agnistambhasana, medio) · Half lotus (Ardha Padmasana, medio) · Sage
twist (Marichyasana III, medio) · Garland twist (Parivrtta Malasana,
medio) · Reclined hero (Supta Virasana, medio).

**Capovolte (3)** — Supported shoulderstand (Salamba Sarvangasana) · Plow
(Halasana) · Headstand prep (Salamba Sirsasana, preparazione). Tutte
intense, solo nel corso «Arms and upside down» e nella pratica intensa;
l'avviso («non con problemi al collo, pressione alta o in gravidanza»)
sta nel loro «come si fa», senza campi nuovi.

**Respiro (5)** — Ocean breath (Ujjayi) · Alternate nostril breath (Nadi
Shodhana) · Bee breath (Bhramari) · Box breath (Sama Vritti) · Cooling
breath (Sitali). Tutti dolci; la figura è quella seduta di «Easy seat»,
con il torace che si muove sul respiro (`breath`), nessuno schermo nuovo.

**Chiusura (2)** — Reclined eagle twist (Supta Garudasana, dolce) · Body
scan (Yoga Nidra breve, dolce).

I nomi italiani della proposta (`out/yoga-corsi/v2/PROPOSTA.md` nel
checkout principale) sono di lavoro: le traduzioni vere passano
dall'utente con i testi di ogni parte.

## Allegato B — gli 8 corsi nuovi (approvati 2026-12-07)

| Corso | Giorni | Minuti | Livello | Cosa porta |
|---|---|---|---|---|
| Core strength | 14 | 10 | medio | dai plank sulle ginocchia a barca e plank laterale |
| Balance | 10 | 8 | medio | albero → spaccata in piedi, mano all'alluce, mezza luna |
| Open heart | 14 | 10 | medio → intenso | piccolo cobra → cammello → ruota, un passo per volta |
| Breathe | 7 | 5 | dolce | un respiro nuovo al giorno, seduti |
| Twists | 7 | 8 | medio | torsioni in piedi, seduti e sdraiati |
| Arms and upside down | 21 | 15 | intenso | corvo, corvo laterale, candela, aratro, preparazione verticale |
| Yoga for cyclists | 7 | 8 | dolce | anche, quadricipiti, schiena e collo dopo la bici |
| 30-day journey | 30 | 10–20 | medio | tutto il catalogo, ogni settimana un tema |

Stesso motore dei 9 di oggi (`yoga/courses.ts`: tappe, giorni, minuti per
tappa, `intense`, `breaths`); nessuno va anche in Stretching
(`alsoStretching: false`), salvo una scelta diversa dell'utente.

## Come si fa (deciso dall'agente su delega dell'utente)

- **File nuovi invece di allungare quelli di TASK-531**: le 52 posizioni
  in `yoga/posesYogaMore.ts` (di lato) e `yoga/posesYogaMoreFront.ts`
  (di fronte), gli esercizi in `yoga/exercisesYogaMore.ts`
  (`YOGA_MORE_EXERCISES`). Una riga in `stretch/allExercises.ts` li mette
  in coda alla lista, dopo `YOGA_EXERCISES`: le chiavi di prima non
  cambiano posto.
- **Ogni esercizio in almeno una pratica** (`stretch/goodFor.test.ts`
  vuole ogni esercizio di `ALL_EXERCISES` in almeno una categoria): le
  chiavi nuove entrano nelle liste delle pratiche di `yoga/practices.ts`
  che ci stanno (equilibrio, forza, schiena, sera, intensa…), senza
  pratiche nuove.
- **Nessuna foto**: come in TASK-531, una posizione è una riga di angoli
  per i dodici segmenti della figura. Circa 65 KB di sorgente in più, che
  sull'OTA non pesano.
- **Il sanscrito** in `yoga/sanskrit.ts`, come le 55 di oggi; due senza
  nome (Forearm side plank, Seated cat-cow) non hanno riga.
- **Solo OTA**: niente server (il server salva le chiavi degli esercizi
  così come arrivano, `ROUTINE_PATTERN` per i corsi basta già), niente
  build nativa, niente migrazione.

## Le parti

Ogni parte: testi (nome e «come si fa» in inglese e nelle quattro
lingue) all'utente **prima** del codice, foto dal simulatore al turno del
Coordinatore prima della «pronta».

- **A1 — in piedi e in ginocchio (19)**: file nuovi + `allExercises.ts`,
  `practices.ts`, `sanskrit.ts`, i18n.
- **A2 — plank, addome e piegamenti indietro (13)**: stessi file.
- **A3 — seduti, capovolte, respiro e chiusura (20)**: stessi file.
- **B — gli 8 corsi**: `yoga/courses.ts`, `yoga/courseText.ts` (nomi,
  descrizioni, titoli delle tappe), i18n. Dopo A3, perché i corsi usano
  gli esercizi nuovi.

## Due doppioni tolti (scelta dell'utente, 2026-12-07)

«Raised arms» è «Overhead reach» dello stretching, «Standing figure four»
è «Glute stretch»: stessa posizione, stesso disegno. L'utente ha scelto
«Toglili»: non diventano esercizi, e i due dello stretching prendono il
nome sanscrito (Urdhva Hastasana, Eka Pada Utkatasana). Gli esercizi nuovi
sono 50, non 52; A1 ne porta 17. Gli esercizi con un nome sanscrito,
quindi le posizioni della pagina «Poses», passano da 55 a 74.

In francese «Rabbit» si legge «Lapin», non «Lièvre»: la parola inglese è
già quella del coniglio disegnato, con una sola traduzione per lingua.

## Parte A1 — testi approvati (2026-12-07)

I nomi e il «come si fa» dei 19 esercizi in piedi e in ginocchio, in
inglese e nelle quattro lingue, approvati dall'utente il 2026-12-07
(«Sì, approvo»): `out/yoga-corsi/v2/TESTI-A1.md` nel checkout principale.
Nomi tradotti non letterali dove la lingua ha già il suo: «Thunderbolt» è
Fersensitz (de) e Diamant/Diamante (fr/es), «Rabbit» è Lièvre (fr).

## Parte A1 — foto e previsione (notte 2026-12-07/08)

Foto dal simulatore (iPhone Air, turno del Coordinatore): le 17 posizioni
in inglese e in italiano, la pagina «Posizioni» con 74 voci, la pagina di
una posizione (`out/yoga-corsi/v2/shots/a1-*.png` nel checkout
principale). Le figure sono tutte al loro posto.

**Previsione dell'agente, da confermare dall'utente**: per la notte
l'utente ha chiesto di non fermarsi sulle sue risposte («vai avanti con una
previsione»). La previsione è un «sì» alle foto e ai nomi della A1 così
come sono, «Lapin» in francese compreso. #2187 va «pronta» con questa
previsione; il Coordinatore la mette tra le cose da confermare la
mattina. Se l'utente cambia qualcosa, basta una PR piccola. L'OTA resta
legato al suo sì.

Aggiunto alla lista dei file (Coordinatore, 2026-12-08):
`apps/mobile/src/stretch/categories.test.ts`, solo il conteggio
(ok del Coordinatore).

## Parte A2 — testi (previsione, notte 2026-12-08)

I nomi e il «come si fa» dei 13 esercizi di plank, addome e piegamenti
indietro, in inglese e nelle quattro lingue (francese al «tu»):
`out/yoga-corsi/v2/TESTI-A2.md` nel checkout principale. Mandati
all'utente; per la notte vale la sua regola, quindi **previsione
dell'agente, da confermare dall'utente**: un «sì» ai testi così come sono.
«Supported bridge» e «Supported fish» sono le versioni di riposo di
«Bridge» e «Fish»: la figura le disegna diverse, il supporto lo dice il
testo.

## Parte A2 — codice e foto (previsione, mattina 2026-12-08)

PR #2205, ramo `feat/TASK-584-a2-poses` da main 4426343d (A1 dentro), con
la stessa lista file di A1. Ci sono 13 esercizi: 10 visti di lato e 3 di
fronte (Half side plank, Forearm side plank, Wild thing). «Forearm side
plank» non ha un nome sanscrito suo, quindi non compare nella pagina
«Posizioni», che passa da 74 a 86. I nomi sanscriti sono quelli della
parte 0. Il Side crow è disegnato come una variante del Crow, visto di
lato.

Foto dal simulatore (iPhone Air, Expo Go): `out/yoga-corsi/v2/shots/a2-*.png`
nel checkout principale, in inglese e in italiano. Ci sono la griglia
delle 13 pose, la pagina «86 posizioni» e la pagina di Wild thing col
nome sanscrito. Sono state mandate all'utente.

Per la regola della notte vale come **previsione dell'agente, da
confermare dall'utente**: un «sì» alle figure così come sono. Da guardare:

- Baby cobra e Crocodile si somigliano molto, perché il petto si alza
  poco: se l'utente vuole, si alza il busto del Baby cobra;
- Wild thing visto di fronte è la figura più strana del gruppo.

## Parte A2 — Baby cobra e merge (2026-12-08)

L'utente ha visto le foto della A2 e ha chiesto di alzare il busto del
Baby cobra («Sì, alzalo»): il torso passa da 112° a 124°, sempre sotto i
136° del Cobra intero. Foto: `out/yoga-corsi/v2/shots/a2-it-2b-babycobra.png`.
PR #2205 unita in main e5dda647. I nomi e i testi delle altre 12 pose
restano una previsione da confermare.

## Parte A3 — testi e una scelta (2026-12-08)

I testi sono in `out/yoga-corsi/v2/TESTI-A3.md` nel checkout principale e
sono stati mandati all'utente.

**Scelta dell'utente («Sì, toglilo»):** «Sage twist» è la stessa posa di
«Seated twist» dello stretching (`seatedTwist`), quindi si toglie.
`seatedTwist` ha già il suo nome sanscrito («Ardha Matsyendrasana»,
TASK-531) e lo tiene: la proposta di dargli «Marichyasana III» partiva da
un errore dell'agente, corretto e detto all'utente. Restano 19 esercizi
nuovi, 49 in tutto. La pagina «Posizioni» passa da 86 a 104: 18 nuove col
nome, perché «Seated cat-cow» non ce l'ha.

Le figure, decise dall'agente su delega dell'utente:

- 9 viste di lato;
- i 5 respiri usano la figura di «Easy seat» con un respiro più ampio;
- 2 viste di fronte (Seated side bend, Revolved head to knee);
- 3 viste dall'alto con `above` (Seated wide-angle fold, Reclined eagle
  twist, Body scan). Body scan, visto dall'alto, così non si confonde con
  «Resting breath», che è visto di lato.

## Parte A3 — codice, foto e sì dell'utente (2026-12-08)

PR #2215, ramo `feat/TASK-584-a3-poses` da main e5dda647, con la stessa
lista file. Sono 19 esercizi: 9 visti di lato, 5 respiri sulla figura di
«Easy seat», 2 di fronte e 3 dall'alto. La pagina «Posizioni» passa da 86
a 104.

Scelte dell'agente: le chiavi A3 stanno solo nelle pratiche per obiettivo
e per livello, non in mattina, mezzogiorno e sera, così «Oggi» resta
uguale. Candela e Aratro sono anche in Forza e Flessibilità, perché ogni
esercizio vuole un obiettivo (`goodFor`); l'avviso resta nel loro testo.

Le foto sono in `out/yoga-corsi/v2/shots/a3-it-*.png` e sono state mostrate
all'utente, insieme ai punti deboli: Body scan visto dall'alto sembra in
piedi, il Wide-angle fold visto dall'alto, i 5 respiri con la stessa figura.

**L'utente approva figure, nomi e testi della A3 così come sono («Sì,
approvo», 2026-12-08).** Non è una previsione.

## Parte B — testi e tappe approvati (2026-12-08)

Gli 8 corsi, con nomi, descrizioni, titoli delle tappe nelle cinque lingue
e le posizioni di ogni tappa, sono in `out/yoga-corsi/v2/TESTI-B.md` nel
checkout principale. **L'utente li approva così come sono («Sì, approvo»,
2026-12-08).**

«Balance» c'è già nell'app come «Bilancio», quindi il corso si chiama
«Better balance». Le chiavi sono `course_core`, `course_balance`,
`course_heart`, `course_breathe`, `course_twists`, `course_upside`,
`course_cyclists` e `course_journey`. Nessuno di questi corsi compare in
Stretching.

File (lista mandata al Coordinatore): `yoga/courses.ts`,
`yoga/courseText.ts`, i18n ×4, `yoga/courses.test.ts`,
`yoga/courseText.test.ts`, `yoga/CoursesPage.test.tsx`; più
`yoga/YogaPractice.test.tsx` (solo il conteggio dei corsi, 9 → 17), tutti
e 10 approvati dal Coordinatore.

## Parte B — codice e foto (2026-12-08)

PR #2224 da main 9f29c88b (dopo la A3): 8 corsi, 22 tappe, 110 giorni;
i testi nel codice sono parola per parola quelli approvati. Test toccati
in locale verdi (yoga, i18n, stretch: 94 suite, 755 test). Foto dal
simulatore in `out/yoga-corsi/v2/shots/b-it-*.png` (pagina dei corsi con
17, gli 8 nuovi, «Percorso di 30 giorni», «Braccia e capovolte»), mandate
all'utente. Va nell'OTA 41 insieme alla A3.

## File toccati

Parte 0: `docs/tasks/TASK-584.md`, `docs/STATUS.md`, `docs/DECISIONS.md`
(nota ad ADR-0426), `docs/INDEX.md`.

Lista delle parti, **da approvare dal Coordinatore** prima del codice:

- **A1, A2, A3**: `apps/mobile/src/yoga/posesYogaMore.ts`,
  `posesYogaMoreFront.ts`, `exercisesYogaMore.ts` (nuovi, coi test
  `posesYogaMore.test.ts`, `posesYogaMoreFront.test.tsx`,
  `exercisesYogaMore.test.ts`); `apps/mobile/src/stretch/allExercises.ts`
  (una riga, solo in A1) e il suo test; `apps/mobile/src/yoga/practices.ts`
  e `practices.test.ts`; `apps/mobile/src/yoga/sanskrit.ts` e
  `sanskrit.test.ts`; `apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`,
  `es.ts`; `apps/mobile/src/yoga/exercisesYoga.test.ts` e
  `YogaPractice.test.tsx`, solo i conteggi (aggiunti dal Coordinatore il
  2026-12-07); `apps/mobile/src/stretch/categories.test.ts`, solo il
  conteggio che lascia fuori anche `YOGA_MORE_EXERCISES` (aggiunto il
  2026-12-08).
- **B**: `apps/mobile/src/yoga/courses.ts`, `courses.test.ts`,
  `courseText.ts`, `courseText.test.ts`, `CoursesPage.test.tsx`,
  `YogaPractice.test.tsx` (conteggio); i18n.

## Fuori scope

- Savasana; pratiche nuove (gli esercizi entrano in quelle che ci sono);
  i corsi anche in Stretching; video o foto delle posizioni.
- Le lezioni con insegnanti (TASK-548).

## Esito

Fatto il 2026-12-08. **50 posizioni nuove** (A1 #2187, A2 #2205, A3 #2215;
raisedArms, standingFigureFour e Sage twist tolti come doppioni), quasi
tutte col nome in sanscrito: la pagina «Posizioni» passa a 104. **8 corsi
nuovi** (B #2224, main 1d2653d9): 17 corsi in tutto, 22 tappe nuove, 110
giorni, testi in 5 lingue approvati dall'utente.

Resta, fuori da questo task:

- **OTA**: A1 e A2 sono nell'OTA 40; A3 e B vanno nell'OTA 41, che il
  Coordinatore chiede all'utente.
- ~~Conferme dell'utente su nomi e figure di A1/A2~~: **l'utente conferma
  i nomi di A1 e A2** («confermo i nomi di A1 e A2», 2026-12-08), e dà il
  sì all'OTA 41 («sì, pubblica l'OTA 41»), girato al Coordinatore.
- Figure deboli già mostrate e accettate: la scansione del corpo e la
  piegatura a gambe larghe viste dall'alto, i 5 respiri sulla stessa
  figura seduta.
