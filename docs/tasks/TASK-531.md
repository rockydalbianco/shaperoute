# TASK-531 — Yoga, corsi e nuove posizioni

**Stato**: Done (2026-12-05) · parti 0, A, B, C, D in `main` (D #1966,
`f1b3b1de`); restano l'OTA e la prova sul telefono, passi in «Esito»
**Fase**: 5 · **Filone**: Allenamento
**Branch**: parte 0 `docs/TASK-531-part-0`; poi una PR per parte
**ADR**: ADR-0426 · numero del task e dell'ADR dal Coordinatore (fork 3)
il 2026-12-02
**Dipende da**: TASK-520 (la home dello stretching e la figura, ADR-0415),
TASK-475 (lo stretching come sport, ADR-0386), TASK-526 (la modalità degli
sport senza «Disegna», ADR-0421: la barra e il guscio)
**Si incrocia con**: TASK-466 E (`apps/mobile/src/stretch/**`, ancora
aperta), TASK-526 B (la modalità Stretching), il registro degli sport
(`settings/sport.ts`, `settings/sportFamilies.ts`, TASK-376), `App.tsx`
(i turni li dà il Coordinatore)

## Obiettivo

L'utente il 2026-12-02: aggiungere altri sport («surf, barca a vela… yoga
magari»), «più corsi… e posizioni». Sulla proposta dell'agente ha scelto
di cominciare dallo yoga («Sì, parti dallo yoga»).

Tre cose, tutte sopra il motore dello stretching (la figura a dodici
segmenti, le routine, il risveglio):

1. **Yoga** come sport a sé, con la sua modalità.
2. **Corsi**: programmi a giorni, una sessione al giorno, col progresso.
3. **37 posizioni nuove**, in comune fra Yoga e Stretching (da 65 a 102;
   erano 38: «Corpse» è stata tolta, vedi l'Allegato B).

## Le scelte dell'utente (2026-12-02)

1. **Yoga è una voce a sé nel menu sport** («Sì, voce a sé»), accanto a
   Stretching, non un gruppo dentro Stretching. Gli esercizi sono in
   comune: una posizione nuova serve a tutti e due.
2. **I nove corsi e le regole dei giorni** («Sì, approvo») — Allegato A.
   Un giorno alla volta: il giorno dopo si apre quando quello prima è
   fatto. Un giorno saltato non azzera niente. Un corso finito si può
   rifare. Nessuna promessa medica nei testi. «Sun salutation» esce per
   ultimo (chiede le sequenze, parte D). Touch your toes, Splits, Desk
   posture e Mobility for runners si mostrano anche dentro Stretching.
3. **Le posizioni** («Sì, approvo» su 38, poi 37 — Allegato B): sette
   solo nelle sessioni intense; Plow, Shoulder stand e Headstand fuori apposta
   (caricano il collo, una figura stilizzata non basta a insegnarle).
4. **I nomi** («Sì, anche sanscrito»): il nome grande è quello comune,
   tradotto come il resto dell'app; il nome sanscrito sta su una riga
   piccola nella sola pagina della posizione, uguale in tutte le lingue,
   mai tradotto. Solo dove esiste: le 37 nuove e le 18 di oggi che lo yoga
   usa già.
5. **Lo schizzo delle schermate** («Sì, approvo»):
   https://claude.ai/artifact/VpXyRQtHFsMT7XLAq3EBBH (sorgenti in
   `out/yoga-corsi/canvas/project/` nel checkout principale). La barra
   resta a cinque schede come le altre modalità (ADR-0421): **Home · Oggi
   · Pratica · Explore · Profilo**. I Corsi non hanno una scheda loro:
   stanno dentro «Practice», nel selettore **Practices · Courses · Poses**;
   il corso in corso compare in «Oggi». Le pratiche sono raccolte per
   Goals (Flexibility, Strength, Balancing, Relax, Energy, Back care), Time
   of day (Morning, Midday, Evening) e Level (Gentle, Moderate, Intense).
6. **I testi nuovi in inglese** («Sì, approvo») — Allegato C.

## Parte 0 — senza codice (una domanda per volta all'utente)

- [x] Yoga voce a sé o dentro Stretching — scelta 1.
- [x] I corsi e le regole dei giorni — scelta 2.
- [x] Le posizioni nuove — scelta 3.
- [x] I nomi sanscriti — scelta 4.
- [x] Schizzo delle schermate (canvas) — scelta 5.
- [x] Testi in inglese — scelta 6.
- [x] Lista dei file al Coordinatore per la parte A (approvata il
  2026-12-02). Per B, C e D va mandata prima del loro codice.

## Allegato A — i corsi (approvati 2026-12-02)

| Corso | Giorni | Minuti al giorno | Anche in Stretching |
|---|---|---|---|
| Yoga for beginners | 14 | 10 | |
| Sun salutation | 7 | 5–10 | |
| Touch your toes | 30 | 5 | sì |
| Splits | 30 | 10 | sì |
| Open hips | 21 | 8 | |
| Healthy back | 14 | 8 | |
| Desk posture | 10 | 5 | sì |
| Mobility for runners | 14 | 8 | sì |
| Better sleep | 7 | 10 | |

## Allegato B — le 37 posizioni nuove (approvate 2026-12-02)

«Fronte» = serve la vista di fronte (11). «Intensa» = solo nelle sessioni
chieste intense (7).

- **In piedi (16)**: Mountain · Chair · Warrior I · Warrior II (fronte) ·
  Warrior III · Reverse warrior (fronte) · Triangle (fronte) · Extended
  side angle (fronte) · Pyramid · Low lunge · High lunge · Goddess
  (fronte) · Tree (fronte) · Eagle (fronte) · Half moon (fronte, intensa)
  · Dancer (intensa)
- **A terra (10)**: Plank · Low plank (intensa) · Side plank (fronte,
  intensa) · Cobra · Upward dog · Locust · Bow (intensa) · Camel (intensa)
  · Dolphin · Puppy pose
- **Seduti (7)**: Easy seat · Staff · Boat · Head to knee · Cow face
  (fronte) · Hero · Reverse table
- **Sdraiati (3)**: Happy baby · Reclined butterfly (fronte, dall'alto) ·
  Fish

«Corpse» (Savasana) è stata tolta il 2026-12-02 («Sì, approvo» su
`out/yoga-corsi/POSIZIONI.md`): è la stessa posizione di «Resting breath»,
che c'è già e prende il nome sanscrito Savasana. L'elenco approvato segnava
dieci viste di fronte e ne contava undici: l'undicesima è Reclined
butterfly, vista dall'alto (deciso dall'agente su delega dell'utente).
- **Sulle braccia (1)**: Crow (intensa)

Le 18 di oggi che lo yoga usa già, e che prendono il nome sanscrito:
Downward dog, Child's pose, Cat–cow, Sphinx, Pigeon, Bridge, Butterfly,
Lizard lunge, Deep squat, Forward fold, Seated forward fold, Wide-leg
forward fold, Seated twist, Lying twist, Half split, Frog, Legs up the
wall, Resting breath.

## Allegato C — testi nuovi in inglese (approvati 2026-12-02)

28 testi; italiano, tedesco, francese e spagnolo con ogni parte.

| Dove | Testi |
|---|---|
| Menu e titoli | Yoga · Practice · Practices · Courses · Course · Poses |
| Oggi | Your course · Day {day} of {days} · Suggested · Last session |
| Corsi | All courses · {days} days · {minutes} min a day |
| Pagina del corso | {done} of {days} days · A missed day resets nothing · Opens after the day before · Start day {day} |
| Pratica | Goals · Time of day · Flexibility · Strength · Balancing · Relax · Moderate · Midday · Evening |
| Pagina della posizione | In these courses · Try it |

Riusati, già nell'app: Today, This week, Continue, Start, Yesterday, In
progress, Soon, Level, Gentle, Intense, Morning, Energy, Back care, Done,
Floor, Hold, How to, Good for.

Un testo inglese ha una sola traduzione: «Balance» è già «Bilancio» e
«Back» è già «Indietro», per questo l'equilibrio è «Balancing» e la
schiena riusa «Back care».

**Approvati dopo, il 2026-12-02**: i nomi, i nomi sanscriti e le righe
«come si fa» delle 37 posizioni («Sì, approvo» su
`out/yoga-corsi/POSIZIONI.md`; nel codice li tengono
`yoga/exercisesYoga.test.ts` e `yoga/sanskrit.test.ts`, parola per parola)
e le loro traduzioni in italiano, tedesco, francese e spagnolo («Sì,
approvo» su `out/yoga-corsi/TRADUZIONI.md`).

**Non ancora approvati**, da mandare all'utente in elenco prima della
parte che li usa: i titoli dei giorni e le descrizioni dei nove corsi
(parte C).

## Da dove arrivano le immagini

Nessuna foto e nessun video. Come in TASK-520, una posizione è una riga
di angoli per i dodici segmenti della figura, disegnata sul telefono. Le
65 di oggi sono circa 75 KB di sorgente (pose ed esercizi); 37 nuove ne
aggiungono circa 45 KB prima della compressione: sull'OTA non pesano. Le
sole immagini nuove sono poche icone a linea per corsi e pratiche, come
quelle di `assets/ui/icons`, da contare con la lista dei file.

## Ordine delle parti (da confermare col Coordinatore)

- **A — le posizioni** (fatta, vedi «Parte A»): le 37 come esercizi in
  `src/yoga/`, in una lista loro (`YOGA_EXERCISES`), e il nome sanscrito
  nella pagina della posizione. Solo dati e una riga di testo, in file
  nuovi. Le posizioni nuove non si vedono ancora: entrano in
  `stretch/allExercises.ts` con la parte che dà loro una pratica, un corso
  o una categoria (`stretch/goodFor.test.ts` vuole ogni esercizio di
  `ALL_EXERCISES` in almeno una categoria). Subito si vede solo il nome
  sanscrito sulle 18 posizioni di oggi.
- **B — Yoga nel menu sport e la sua modalità**: lo sport nel registro,
  «Oggi» e «Practice» col selettore, le pratiche. Dopo il guscio di
  TASK-526 A; l'ordine con 526 B e 466 E lo decide il Coordinatore.
- **C — i corsi**: l'elenco, la pagina del corso, il progresso; i quattro
  corsi anche in Stretching.
- **D — le sequenze** («flow»): posizioni in catena senza «Get ready» in
  mezzo, un respiro per posizione, e il corso «Sun salutation». È la sola
  parte che cambia lo schermo dello stretching e non solo i dati.

## Da verificare prima del codice

- **Yoga sul server** — verificato il 2026-12-02 sul codice di `main`:
  la migrazione **serve**. `runs_activity_check` è un vincolo CHECK con
  l'elenco delle attività e `runs_track_check` elenca quelle senza traccia
  (`0079_stretching.sql` mostra come si allargano). Servono anche
  `activities.py`, `reads.py`, `sports/yoga.py`, `stretch_sessions.py`
  (oggi accetta solo `stretching`), i tipi condivisi e le fixture. È della
  parte B: numero della migrazione dal Coordinatore, passo sul server col
  sì dell'utente.
- **Il progresso dei corsi**: il server salva già il nome della routine
  di ogni sessione (`ROUTINE_PATTERN`, lettere, cifre e trattini bassi, 40
  al massimo). Un nome come `course_beginners_d03` ci sta: da verificare
  se basta, senza tabelle nuove.
- **Salute / Health**: lo stretching va come `flexibility`. Se scrivere
  «yoga» chiede di toccare il modulo nativo, quella riga aspetta il taglio
  nativo e fino ad allora lo yoga va come lo stretching.
- **I colori**: un colore di sezione per Yoga va in `theme/tokens.ts` con
  i test di contrasto (ADR-0417).

## File toccati

Parte 0: `docs/tasks/TASK-531.md`, `docs/STATUS.md`, `docs/DECISIONS.md`
(ADR-0426), `docs/INDEX.md`.

Le liste delle parti A–D sono **provvisorie**: vanno al Coordinatore, che
decide l'ordine, prima di qualsiasi codice.

**A** (lista definitiva, approvata dal Coordinatore il 2026-12-02) —
A1: `apps/mobile/src/yoga/posesYoga.ts`, `posesYogaFront.ts`,
`exercisesYoga.ts`, `sanskrit.ts` (nuovi, coi test) e
`apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts`. A2:
`apps/mobile/src/stretch/ExercisePage.tsx` e il suo test.
`stretch/allExercises.ts` non si tocca nella parte A.

**B** (lista definitiva, approvata dal Coordinatore il 2026-12-03, in
quattro PR; il dettaglio in «Parte B — dove siamo»):

- **B1, il server**: `services/api/migrations/0096_yoga.sql`,
  `shaperoute_api/sports/yoga.py`, `tests/test_yoga_api.py` (nuovi);
  `sports/__init__.py`, `activities.py`, `reads.py`,
  `stretch_sessions.py`; i test che tengono le liste
  (`test_sport_registry_api.py`, `test_stretching_api.py`,
  `test_water_sports_api.py`, `test_walking_api.py`, gli «sport arrivati
  dopo» di `test_alpinism_api.py`, `test_paragliding_api.py`,
  `test_ski_touring_api.py`, `test_wheelchair_api.py`, e, dopo la merge di
  #1877, `in_the_contract` per il solo yoga in quei quattro e in
  `test_gravel_mtb_api.py`, `test_inline_skating_api.py`,
  `test_snowshoeing_api.py`, `test_reads.py`, `test_record_only.py`: la B2
  lo toglie);
  `docs/DATABASE.md`, `docs/API.md`;
  `apps/mobile/assets/engine/engine.zip` per ultimo.
- **B2, contratto e registro dell'app, Yoga spento**:
  `packages/shared-types` (`src/sports/yoga.ts` nuovo, `src/sports/index.ts`,
  `src/stretchSession.ts`, le fixture `run-activities.json` e `reads.json`,
  i test del registro); `apps/mobile/src/sports/yoga.ts` (nuovo) e
  `sports/index.ts`; `settings/sport.ts`, `settings/sportFamilies.ts` e i
  test «di prima» di `settings/`; `sportSigns/sportIcons.ts` e il segno
  (tre PNG nuovi); `watch/watchSports.ts` con `sports.json` e i cinque
  `Localizable.strings` dell'orologio (dagli script);
  `groupRuns/recordDoor.ts`; `api/accounts.test.ts`; i18n;
  `services/api/tests/test_sport_registry_api.py` (yoga esce da
  `SERVER_FIRST`) e i dieci test che leggevano le liste con
  `in_the_contract`. File nuovi aggiunti in corso d'opera, approvati dal
  Coordinatore il 2026-12-03: `packages/shared-types/fixtures/yoga-session.json`,
  `packages/shared-types/test/yoga.test.ts`,
  `apps/mobile/src/sports/yogaProfile.test.ts`.
- **B3, la modalità e le pagine, dietro `YOGA_ON = false`**: file nuovi in
  `apps/mobile/src/yoga/` (`yogaOn.ts`, `practices.ts`, `practiceText.ts`,
  `YogaToday.tsx`, `YogaPractice.tsx`, `PracticePage.tsx`,
  `YogaTabIcon.tsx`, `useYogaWeek.ts`, coi test) e l'icona della scheda;
  `trainingmode/trainingMode.ts`, `App.tsx`;
  `stretchSport/StretchSessionHost.tsx`, `stretchOutbox.ts`,
  `useStretchOutbox.ts` (l'attività della sessione); in `stretch/` solo
  `allExercises.ts`, `goodFor.ts`, `categoryText.ts`, `useStretchWeek.ts`;
  `yoga/exercisesYoga.test.ts`; i18n. `theme/tokens.ts` non si tocca: le
  pratiche riusano `color.stretch.body / moments / sports`, che sono i
  colori dello schizzo. Aggiunti in corso d'opera, approvati dal
  Coordinatore il 2026-12-03: i test di quei file in `stretch/` e
  `stretchSport/`, `stretch/categories.test.ts`, `yoga/sanskrit.test.ts`,
  `trainingmode/trainingMode.test.ts`, `yoga/yogaModeShell.test.tsx`
  (nuovo).
- **B4, l'accensione**: `settings/sport.ts`, `yoga/yogaOn.ts`.

**C** (lista proposta al Coordinatore il 2026-12-04, in due PR; il
dettaglio in «Parte C — parte 0»):

- **C1, i corsi senza porta** (niente si vede): `yoga/courses.ts`,
  `yoga/courseText.ts`, `yoga/courseProgress.ts`, `yoga/CoursesPage.tsx`,
  `yoga/CoursePage.tsx` (nuovi, coi test);
  `stretchSport/StretchSessionHost.tsx` e il suo test (il giorno fatto);
  i18n (`it.ts`, `de.ts`, `fr.ts`, `es.ts`).
- **C2, le porte**: `yoga/YogaPractice.tsx` (la voce «Courses» al posto
  di «Soon»), `yoga/YogaToday.tsx` («Your course»), coi loro test, dopo
  che la PR di TASK-548 B è in `main`; `stretch/StretchHome.tsx` e il suo
  test (i quattro corsi), dopo #1921 (TASK-540 A, che tocca i test della
  home); `yoga/CoursePage.tsx` e il suo test (il `CloseButton` della
  TASK-540, aggiunto dal Coordinatore il 2026-12-04). Ordine del
  Coordinatore: dopo #1927 e #1921. `StretchHome.tsx` lo tocca anche la
  466 EB1 (una riga per `MyRoutines`): chi apre la PR per secondo unisce
  `main` e tiene tutte e due le righe.

**D** (lista approvata dal Coordinatore il 2026-12-04): `stretch/flows.ts`
e il suo test (nuovi), `stretch/StretchScreen.tsx` e il suo test, il corso
«Sun salutation» in `yoga/courses.ts` e `yoga/courseText.ts` coi loro test,
le righe «Soon» di `yoga/CoursesPage.test.tsx`, `yoga/CoursePage.test.tsx`
e `yoga/courseProgress.test.ts`, i18n. Proposto in più:
`yoga/CoursePage.tsx` (le posizioni del mezzo saluto una volta sola).

## Parte A — fatta (2026-12-02)

A1 = PR #1819, in `main` dal 2026-12-02 (sì dell'utente alla merge:
«Sì, unisci 1819»). A2 = PR #1873, pronta lo stesso giorno: la riga
sanscrita si vede, quindi la sua merge aspetta il sì dell'utente. Scelte
tecniche, decise dall'agente su delega dell'utente:

- **Dove stanno**: `src/yoga/`, non `src/stretch/`. `YOGA_EXERCISES` usa il
  tipo `Exercise` dello stretching; le chiavi sono lettere e cifre
  (`chairPose` per «Chair», perché `chair` è già una posizione).
- **Le viste**: 26 di lato e 11 di fronte (le dieci dell'elenco più
  Reclined butterfly dall'alto). Di fronte, `pose` resta la figura in
  piedi, come nel quarto blocco di TASK-520.
- **Le mani a terra**: la figura disegna le braccia un po' sotto il collo,
  mentre il pavimento si calcola dal collo; una mano a terra è messa a metà
  fra i due, così l'errore resta sotto mezzo spessore di linea.
- **Secondi e posizione**: 20 s dove serve forza o equilibrio (e per tutte
  le intense), 60 s per Easy seat e Reclined butterfly, 30 s le altre.
  Low lunge è `floor` (un ginocchio a terra, come lo stretching del
  flessore dell'anca), anche se l'elenco la tiene fra quelle in piedi.
- **I testi**: 69 voci nuove per lingua e non 74, perché Mountain, Chair,
  Dolphin, Boat e Fish c'erano già nelle tabelle con la parola giusta.
- **Il nome sanscrito**: `yoga/sanskrit.ts`, per chiave d'esercizio, mai
  dentro `t`/`tLater`; nella pagina è in corsivo, `fontSize.small`,
  `color.textMuted`, come nello schizzo.

Da sapere per la parte B:

- Mettere `YOGA_EXERCISES` in `ALL_EXERCISES` chiede una categoria o una
  pratica per ognuna, e `yoga/exercisesYoga.test.ts` oggi controlla che
  **non** ci siano: quella prova va girata.
- La riga «come si fa» di Fish è lunga 107 caratteri; i test degli
  esercizi di TASK-520 tengono le righe sotto i 90. Nella pagina della
  posizione sta su due righe (foto del 2026-12-02); va guardata sullo
  schermo dello stretching.
- «Good for» è vuoto sulle posizioni nuove finché non hanno categorie.
- Lo strumento che calcola e disegna le pose (`design.mjs`) e le foto sono
  nella cartella delle note condivise delle sessioni
  (`task-531-a-design/`); non sono nel repository.

Non verificato: le posizioni nuove su un telefono vero e sullo schermo
dello stretching (nessuno schermo le apre prima della parte B); la pagina
della posizione è stata vista solo nel simulatore, da un harness di prova.

## Parte B — dove siamo (2026-12-03)

La parte B è divisa in quattro PR, nell'ordine dato dal Coordinatore il
2026-12-03. Scelte tecniche decise dall'agente su delega dell'utente.

**B1 — il server prima del contratto** (PR #1881, come TASK-533 A):

- **Una sessione di yoga è una sessione di stretching con un'altra
  attività.** Stessa tabella `stretch_sessions`, stesso
  `PUT /me/stretch-sessions/{key}`: la richiesta porta `activity`
  (`"yoga"`; se manca è `"stretching"`, come la mandano le app di oggi), la
  risposta la ridà sempre. Nessuna tabella e nessun endpoint nuovi.
- **Migrazione `0096_yoga.sql`** (numero del Coordinatore): allarga
  `runs_activity_check` e `runs_track_check`, come la `0079`. I vincoli
  delle uscite di gruppo, dei preferiti e dei record restano com'erano.
- **Chi la legge**: solo un'app che dice `yoga` e `trackless` in
  `X-MuW-Reads`. Nessuna app di oggi la manda né la riceve.
- **Un'app che manda `activity` a un server senza la B1 prende `422`**
  (la richiesta rifiuta i campi che non conosce): lo yoga si accende solo
  dopo il passo sul server con la `0096`.
- Non misurata a parte: sono le stesse due istruzioni della `0079`.
- Trovato e lasciato com'è: fra due attività senza traccia il modulo per
  pubblicare non distingue (`drawings.py`, `NOT_TRACKLESS`), quindi una
  sessione di yoga si può pubblicare come stretching e viceversa, come già
  fra palestra e stretching.

**B2 — contratto e registro dell'app, Yoga «Soon»** (PR #1885, in `main`
il 2026-12-03, `98002bd2`, col sì dell'utente alle foto dato al
Coordinatore):

- **Il contratto** ha lo yoga: `sports/yoga.ts`, l'ultimo di
  `RUN_ACTIVITIES`; `activity?` in `StretchSessionRequest` e
  `StretchSession`; l'esempio `fixtures/yoga-session.json`. I test dell'API
  non hanno più `SERVER_FIRST` né `in_the_contract`.
- **L'app** ha il profilo (`sports/yoga.ts`: Apple `.yoga` 57, Health
  Connect 83, senza codice nativo; 2,5 MET), la riga in «Settings» con
  `ready = false`, il segno a linea, l'orologio (fuori dall'orologio, al
  chiuso), «Yoga» nelle quattro lingue. Non manda ancora `activity`:
  `stretchSport/` è della B3.
- **Cosa si vede**: una build dello store niente (gli sport non pronti non
  li mostra). La build di prova una casella in più, «Yoga · Soon», quarta
  di «Other». Foto dal simulatore in `out/yoga-corsi/shots/b2-*.png`
  (checkout principale), mandate all'utente il 2026-12-03.
- **Da quando l'app dice `yoga` in `X-MuW-Reads`**, un server con la B1
  le manda le sessioni di yoga altrui: le mostra come ogni attività senza
  traccia. Nessuno ne può salvare prima della B4.
- Trovato con le foto: sul simulatore (390 × 844) il pannello degli sport
  scorre già oggi; lo yoga lo allunga di una riga.

**Cosa resta della parte B**:

- **Il passo sul server** con la `0096`: fatto il 2026-12-03 (passo 36
  del Coordinatore, col sì dell'utente).
- **L'OTA di B2**: uscita il 2026-12-03, OTA 31 del Coordinatore (da
  `2cb40924`: produzione iOS `41dbdfc6`, Android `391b3105`; preview
  `92e5ed8b`). Porta nelle build di prova la casella «Yoga · Soon»; in
  quelle dello store non si vede niente.
- **La prova sul telefono dell'utente** (B2): da fare. Nella build di
  prova il pannello degli sport mostra «Yoga · Soon» in fondo a «Other» e
  non si può scegliere; nell'app dello store non cambia niente.
- **La riga per gli insegnanti** (chiesta dall'utente il 2026-12-03, va
  in B3): in fondo a «Practice», come quella dello chef in
  `nutrition/RecipesView.tsx` (un `mailto:`). Testi approvati dall'utente
  il 2026-12-03, fuori dai 28: EN «Are you a yoga teacher? Write to us to
  hold paid online classes in MuW.» · IT «Insegni yoga? Scrivici per
  tenere lezioni online a pagamento su MuW.» · DE «Du unterrichtest Yoga?
  Schreib uns, um bezahlte Online-Stunden in MuW zu geben.» · FR «Tu
  enseignes le yoga ? Écris-nous pour donner des cours en ligne payants
  dans MuW.» · ES «¿Enseñas yoga? Escríbenos para dar clases online de
  pago en MuW.» La sezione delle lezioni a pagamento è TASK-548
  (ADR-0432).
- **B4**: foto dal simulatore (turno del Coordinatore), sì dell'utente,
  poi `ready` e `YOGA_ON`. Con quelle foto l'utente sceglie anche: dove
  sta Yoga nel pannello degli sport (oggi quarta voce di «Other», una riga
  in più), l'emoji dei testi semplici (oggi 🙏, messa dall'agente perché
  🧘 è dello stretching) e conferma il segno a linea.

**B3 — la modalità e le pagine, dietro `YOGA_ON = false`** (2026-12-03,
ramo `feat/TASK-531-b3-yoga-mode`; le scelte tecniche sono nell'aggiunta
B3 di ADR-0426):

- **Cosa c'è**: la modalità `yoga` in `trainingmode/trainingMode.ts`
  (barra Feed · Today · Practice · Explore · Profile); «Today»
  (`yoga/YogaToday.tsx`: la settimana, la pratica consigliata con
  «Start», l'ultima sessione); «Practice» (`yoga/YogaPractice.tsx`: il
  selettore Practices · Courses · Poses, le dodici pratiche, le 55
  posizioni di yoga, la riga per gli insegnanti); la pagina di una
  pratica (`yoga/PracticePage.tsx`); l'icona del loto. Una sessione di
  yoga parte dallo schermo dello stretching e si salva con `activity`
  `"yoga"`.
- **Cosa si vede con `YOGA_ON = false`**: niente. Lo sport non è pronto
  (`ready = false`), quindi nessuno lo può scegliere e la modalità non si
  apre; «Good for» delle posizioni resta quello di oggi.
- **Le scelte dell'utente del 2026-12-03**: sì ai testi nuovi e alle loro
  traduzioni; il selettore a tre voci con «Courses · Soon»; la riga per
  gli insegnanti coi suoi testi.
- **File oltre la lista**, detti al Coordinatore prima di toccarli:
  i test di `stretch/` e `stretchSport/` che tengono i conti
  (`allExercises`, `categories`, `goodFor`, `useStretchWeek`,
  `stretchOutbox`, `StretchSessionHost`), `yoga/sanskrit.test.ts`,
  `trainingmode/trainingMode.test.ts`. `yoga/lastPractice.ts` non è nato.
- **Il campo nuovo della settimana** (`lastSession` in `StretchWeek`) è
  facoltativo nel tipo: chi costruisce una settimana a mano, come
  `stretch/StretchWeek.test.tsx`, resta com'è.
- **Per la B4**: oltre a `ready` e `YOGA_ON`, guardare che «Good for» di
  una posizione in comune (per esempio «Child's pose») mostri anche gli
  obiettivi di yoga a chi usa lo Stretching: con Yoga acceso succede, ed
  è voluto, ma l'utente non l'ha ancora visto.
- **PR #1903**, «pronta» al Coordinatore il 2026-12-03 (`f0af22ac`, CI
  verde). Foto dal simulatore in italiano e in inglese
  (`out/yoga-corsi/shots/b3-*.jpg` del worktree della sessione B3), con
  il sì dell'utente: «Sì, vanno bene», traduzione di «Courses» compresa
  (Corsi · Kurse · Cours · Cursos). Corrette dalle foto: ogni pratica
  disegna sulla casella una posizione sua (`face`), e le caselle delle
  posizioni di una riga sono alte uguali.
- **Non verificato**: una sessione di yoga salvata davvero sul server (i
  test usano un `fetch` finto); le pagine su un telefono vero.

**B4 — l'accensione** (2026-12-03, PR #1914, ramo
`feat/TASK-531-b4-yoga-on`; scelte nell'aggiunta B4 di ADR-0426):

- **Cosa cambia**: `ready = true` e `YOGA_ON = true`. Yoga si sceglie
  in «Settings» e nel pannello degli sport, e apre la modalità della B3.
- **Le quattro risposte dell'utente**, una per volta sulle foto
  (`out/yoga-corsi/shots/b4-*.jpg` del worktree della sessione B3): Yoga
  in «Other» dopo Stretching; emoji 🪷; segno com'è; «Good for» con gli
  obiettivi di yoga anche nello Stretching.
- **File**: i due dell'accensione, nove test, e per l'emoji
  `sports/yoga.ts`, `sports/sportProfiles.test.ts` e il `sports.json`
  dell'orologio (approvati dal Coordinatore il 2026-12-03).
- **Resta**: l'OTA (Coordinatore) e la prova sul telefono dell'utente
  (scegliere Yoga, fare una pratica, vederla salvata come yoga).

**Per la parte C**: il progresso di un corso può stare nel nome della
routine (`course_beginners_d03`, entro `ROUTINE_PATTERN`): la B1 non
aggiunge colonne, e la sessione di un corso si salva come una pratica, con
`activity` `"yoga"` (o `"stretching"` per i quattro corsi mostrati anche
lì). Da decidere in C.

## Parte C — parte 0 (2026-12-04)

Via del Coordinatore il 2026-12-04 (la sessione B3/B4 ha chiuso la B);
lista di C1 approvata dal Coordinatore lo stesso giorno, il codice parte
col sì dell'utente ai testi. Le scelte sono nell'aggiunta C di ADR-0426.
Scelte tecniche decise dall'agente su delega dell'utente; le scelte già
date dall'utente (scelte 2 e 5) restano come sono e non si richiedono.

**Com'è fatto un corso** (`yoga/courses.ts`):

- Un corso ha i suoi giorni, i minuti al giorno dell'Allegato A, un
  livello e qualche **tappa**: un gruppo di giorni di fila con un titolo
  («Day 4 · Standing strong» dello schizzo) e la sua lista di posizioni,
  le più importanti prima. Nessuno scrive i giorni uno per uno: la
  sessione di un giorno è fatta dalla lista della sua tappa con la regola
  delle pratiche (`stretch/compose.ts`), girata di una posizione per ogni
  giorno della tappa, così due giorni di fila non sono uguali e lo stesso
  giorno è sempre la stessa sessione. Le tappe dopo hanno posizioni più
  impegnative: è il modo in cui un corso cresce.
- **Le tappe proposte** (titoli da approvare, vedi «Testi»): Yoga for
  beginners 3 + 4 + 4 + 3 giorni; Touch your toes, Splits 10 + 10 + 10;
  Open hips 7 + 7 + 7; Healthy back 5 + 5 + 4; Desk posture 5 + 5;
  Mobility for runners 7 + 7; Better sleep 4 + 3. «Sun salutation» ha
  nome e descrizione ma resta «Soon» fino alla parte D.
- **La chiave di un giorno** è la routine con cui si salva sul server:
  `course_<corso>_dNN` (per esempio `course_beginners_d04`), dentro
  `ROUTINE_PATTERN`; comincia con `course_`, quindi non è mai quella di
  una pratica (`yoga_`) né di una categoria dello stretching. Non cambia
  mai.

**Il progresso** (`yoga/courseProgress.ts`):

- Tenuto **su questo telefono**, in un file come le scelte dello
  stretching (`stretch/stretchChoices.ts`, `expo-file-system`, nessuna
  dipendenza nuova): per ogni corso quanti giorni sono fatti e quante volte
  è stato finito. Il server non dà l'elenco delle sessioni per routine e il
  calendario non porta il nome della routine: leggerlo da lì vorrebbe un
  endpoint nuovo. Il nome della routine di ogni giorno resta salvato sul
  server, così un giorno il progresso si potrà ricostruire; non in C.
  Conseguenza: cambiando telefono o reinstallando l'app il corso riparte
  dal giorno 1.
- **Un giorno è fatto** quando la sua sessione è tenuta, con la stessa
  regola del logo «Saved to My activities» (almeno una posizione tenuta
  fino alla fine): `stretchSport/StretchSessionHost.tsx` avvisa il
  progresso con la routine della sessione.
- **Le regole dell'utente**, lette alla lettera: si apre il giorno dopo
  l'ultimo fatto, e solo quello; nessuna data conta, quindi un giorno
  saltato non azzera niente; finito il corso, «Start again» lo riporta al
  giorno 1 e il conto delle volte finite sale. Un giorno già fatto si può
  aprire e rifare senza che il progresso cambi.
- **Un corso, un progresso**: i quattro corsi mostrati anche in
  Stretching hanno lo stesso progresso nelle due modalità. La sessione si
  salva con l'attività della modalità da cui parte: `"yoga"` da Yoga,
  stretching (senza `activity`, come oggi) dallo Stretching.

**Le pagine**: «Courses» di «Practice» (`yoga/CoursesPage.tsx`: «In
progress» coi corsi cominciati, poi «All courses», «Sun salutation» con
«Soon»); la pagina del corso (`yoga/CoursePage.tsx`, sopra la pagina come
quella di una pratica: il nome, «{days} days · {minutes} min a day ·
livello», la descrizione, «{done} of {days} days», «A missed day resets
nothing», i cerchi dei giorni, il giorno aperto con le sue posizioni e
«Start day {day}»); in «Today» la scheda «Your course» col corso mosso per
ultimo; in Stretching una riga «Courses» coi quattro corsi.

**C1 = PR #1931** (2026-12-04, ramo `feat/TASK-531-c1-courses`, «pronta»
al Coordinatore a `f606f7d9`). Precisazioni venute col codice:

- Un giorno conta come fatto se la sessione ha tenuto almeno una
  posizione fino alla fine, **anche senza account** (il logo «Saved»
  invece compare solo a chi è entrato): il progresso è del telefono.
- Se un giro di una posizione dà la stessa sessione del giorno prima
  (una posizione in piedi messa in fondo torna comunque prima), il giorno
  gira di una posizione in più: succedeva in 3 giorni su 147.
- Testi: «Touch your toes» era già una chiave (una categoria dello
  stretching) e tiene le traduzioni di oggi in tedesco, francese e
  spagnolo, leggermente diverse da quelle della tabella; «Your course»
  entra con C2, che la mostra.
- Non visto su simulatore né su telefono: nessuna schermata apre i corsi
  prima di C2, che porterà le foto all'utente.

**C1 in `main`** il 2026-12-04 (#1931, `19528b82`).

**C2, le porte** = #1942 (ramo `feat/TASK-531-c2-course-doors`, `495fa356`):

- «Practice → Courses» mostra i corsi al posto di «Soon»; in «Today» la
  scheda «Your course» col corso mosso per ultimo, sopra «Suggested»; nella
  home dello Stretching i quattro corsi in fondo, dopo i gruppi e prima di
  «Stop if it hurts.», salvati come stretching; la pagina del corso ha il
  `CloseButton` e il bordo sicuro della TASK-540, come quella di una
  pratica. «Your course» entra nelle quattro tabelle.
- Foto dal simulatore (turno del Coordinatore), in italiano e in inglese:
  `out/yoga-corsi/shots/c2-*.png` del checkout principale. **Sì
  dell'utente il 2026-12-04** («Sì, vanno bene»), con quello che le foto
  mostrano: nella home dello Stretching le categorie «Touch your toes» e
  «Splits» stanno poco sopra i corsi con nomi simili, e i corsi lì non
  hanno un titolo loro («In progress», «All courses»).
- File oltre la lista, approvato dal Coordinatore: `yoga/CoursesPage.test.tsx`
  (solo il mock di `react-native-safe-area-context`).

**Fuori dalla parte C**: la riga «In these courses» nella pagina della
posizione (`stretch/ExercisePage.tsx` è di #1921, TASK-540 A): una parte
piccola dopo, se il Coordinatore e l'utente la vogliono.

**Testi** (approvati dall'utente il 2026-12-04, «Sì, approvo», nelle
cinque lingue e con «Front splits»; tabella in
`out/yoga-corsi/TESTI-C.md` del checkout principale): le traduzioni dei nove nomi dei corsi e dei
dieci testi approvati che C usa; nuovi in inglese, con le traduzioni:
le nove descrizioni, i ventidue titoli delle tappe, «Day {day}», «Course
done», «Start again». Trovato: «Splits» c'è già nell'app e vuol dire
«Parziali» (della corsa); una chiave ha una sola traduzione, quindi il
corso si propone come «Front splits».

## Parte D — parte 0 (2026-12-04)

Lista dei file approvata dal Coordinatore (fork 4) il 2026-12-04. Il
codice è la PR #1966 (`feat/TASK-531-d-sun-salutation`, `e9043ccc`), partita
da `main` dopo il merge della #1942 (C2), con `main` unito dopo la #1965.

**Le foto e lo stile** (2026-12-05): prime foto dal simulatore, l'utente
risponde «Sì ma migliora la qualità stile Apple», poi «Sì tutto subito» ai
quattro punti proposti. Aggiunto il cerchio del respiro
(`BreathCircle.tsx`, file nuovo approvato dal Coordinatore): dietro il
timer, l'accento al 18% di opacità, cresce su «Breathe in» e cala su
«Breathe out», solo nelle sequenze a un respiro per posa; si ferma in
pausa, resta fermo con «Riduci movimento». La figura cede l'altezza che il
cerchio prende in più della riga del timer, così lo schermo ci sta.
«Breathe in/out» più grandi, barra più sottile, «Pause» piena
dell'accento. Il timer aveva già le cifre a larghezza fissa. La «doppia
linea» sul braccio è il braccio lontano sbiadito, come in ogni figura con
le braccia in alto: lasciata com'è. Foto nuove in
`out/yoga-corsi/shots/d2-*.png`, sì dell'utente il 2026-12-05 («Sì va
bene»).

**La sequenza** (sì dell'utente il 2026-12-04, «Sì, solo quelle»): il
Saluto si fa solo con posizioni già approvate, senza figure nuove. Mezzo
saluto: Mountain → Forward fold → Low lunge → Plank → Cobra → Downward
dog → Low lunge → Forward fold → Mountain. Nel primo mezzo va indietro la
gamba destra e torna avanti la stessa. Nel secondo va la sinistra, con la
figura specchiata. Un giro sono i due mezzi. «Braccia in alto» e «otto
punti» restano fuori.

**I sette giorni** (corso già approvato: 7 giorni, 5–10 min):

| Giorni | Tappa | Come |
|---|---|---|
| 1–2 | Piece by piece | 5 min. Le sei posizioni una per volta, col «Get ready», composte come un giorno degli altri corsi (al livello «intense»: Downward dog è una posizione intensa) |
| 3–4 | Slow salutation | 10 min. In catena, tre respiri per posizione (15 s): 2 giri, 8:20 sullo schermo |
| 5–7 | The whole salutation | 10 min. In catena, un respiro per posizione (5 s): 7 giri, 9:30 sullo schermo |

Dove due mezzi saluti si toccano, Mountain si fa una volta sola. I mezzi saluti sono sempre in numero pari, così le due gambe lavorano uguale. Dentro una tappa in catena i giorni sono uguali: in una sequenza ripetere è il
punto, quindi qui la rotazione degli altri corsi non serve.

**Scelte tecniche** (decise dall'agente su delega dell'utente):

- `stretch/flows.ts` costruisce i passi della catena come copie delle
  posizioni approvate, con `sides: false` e i secondi del passo, e li
  segna in un `WeakSet` (`isChained`). La gamba del passo sta in una
  `WeakMap` (`chainSide`). `Exercise`, `exercises.ts` e
  `StretchSessionHost` restano come sono.
- `StretchScreen`: tra due passi in catena niente «Get ready» né «Switch
  sides». Il «Get ready» resta sul primo passo. A ogni cambio di posizione
  suona un tic. I tic degli ultimi secondi e il campanello per ogni
  posizione non ci sono: il campanello suona alla fine della catena. Con
  `chainSide` = 1 la figura è specchiata e si legge «Left side».
- Con un respiro per posizione l'etichetta dice «Breathe in» o «Breathe
  out», a turno: Mountain inspira, Forward fold espira, Low lunge
  inspira, e così via. Sono testi già nell'app. Con tre respiri per
  posizione l'etichetta resta quella di oggi.
- **Il conteggio**: in una sequenza conta un mezzo saluto finito, non ogni
  passo. 10 minuti di tappa 3 sono 108 passi, e il server ne accetta al
  massimo 100 (`MAX_EXERCISES`).
- La pagina del corso, nei giorni in catena, elenca una volta sola le
  posizioni del mezzo saluto (`posesOf` in `flows.ts`). Senza questo, 10
  minuti mostrerebbero 54 righe. **Per questo `yoga/CoursePage.tsx` entra
  nella lista** (una riga, file della 531, nessun'altra PR lo tocca):
  OK del Coordinatore il 2026-12-04.

**Testi nuovi** (approvati dall'utente il 2026-12-04, «Sì, approvo»;
tabella in `out/yoga-corsi/TESTI-D.md` del checkout principale): i tre titoli delle
tappe, nelle cinque lingue. Nient'altro: «Breathe in», «Breathe out» e
«Left side» ci sono già.

## Fuori scope

- Gli sport d'acqua (vela, windsurf, kitesurf, surf) e gli altri sport
  nominati (arrampicata, canottaggio, equitazione, pilates): l'utente non
  li ha avviati; sarebbero un filone nuovo.
- Plow, Shoulder stand, Headstand.
- Foto o video delle posizioni.
- Cambiare le routine e le categorie di stretching di oggi.

## Esito

- **Parte A** (2026-12-02): le 37 posizioni come dati (`src/yoga/`, #1819)
  e il nome sanscrito nella pagina della posizione (#1873). Resta: vedere
  la pagina su un telefono vero; le posizioni nuove si vedono con la
  parte B.
- **Parte C** (2026-12-04): nove corsi giorno per giorno, la pagina del
  corso e il progresso sul telefono (C1 #1931, `19528b82`); le porte da
  Pratica, Oggi e dalla home dello Stretching (C2 #1942, `81bded15`).
  «Sun salutation» resta «Soon» fino alla parte D. Resta: OTA e vederli su
  un telefono vero.
- **Parte B** (2026-12-03): lo yoga come sport con la sua modalità (B1
  server #1881, B2 contratto e registro #1885, B #1914), uscita con l'OTA 33.
- **Parte D** (2026-12-05): il Saluto al sole, sette giorni in tre tappe,
  come sequenza senza «Preparati» fra le posizioni; lato dell'affondo
  detto e figura specchiata nel secondo mezzo; «Inspira/Espira» col
  cerchio del respiro attorno al timer, «Pausa» piena dell'accento (#1966,
  `f1b3b1de`; foto `out/yoga-corsi/shots/d2-*.png`, sì dell'utente).
  Tutti i nove corsi sono aperti.

**Esito del task**: fatto. Yoga come sport, 37 posizioni col nome
sanscrito, nove corsi giorno per giorno col progresso, il Saluto al sole
in sequenza. Restano, fuori dal codice:

1. l'OTA (la pubblica il Coordinatore, col sì dell'utente);
2. la prova dell'utente sul telefono: Yoga → Pratica → Corsi → «Sun
   salutation», giorno 1 avviato; al giorno 3 (dopo i giorni 1 e 2) la
   pagina mostra sei posizioni e «10 min»; nella sessione niente
   «Preparati» fra una posizione e l'altra, il cerchio cresce su
   «Inspira» e cala su «Espira», l'affondo dice «Lato destro» e poi
   «Lato sinistro» con la figura girata; a fine sessione il giorno è
   segnato fatto.
