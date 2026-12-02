# TASK-531 — Yoga, corsi e nuove posizioni

**Stato**: In corso · parte 0 chiusa il 2026-12-02 (scelte dell'utente
fatte); nessun codice prima del via del Coordinatore sulla lista dei file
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
3. **38 posizioni nuove**, in comune fra Yoga e Stretching (da 65 a 103).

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
3. **Le 38 posizioni** («Sì, approvo») — Allegato B: sette solo nelle
   sessioni intense; Plow, Shoulder stand e Headstand fuori apposta
   (caricano il collo, una figura stilizzata non basta a insegnarle).
4. **I nomi** («Sì, anche sanscrito»): il nome grande è quello comune,
   tradotto come il resto dell'app; il nome sanscrito sta su una riga
   piccola nella sola pagina della posizione, uguale in tutte le lingue,
   mai tradotto. Solo dove esiste: le 38 nuove e le 18 di oggi che lo yoga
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
- [ ] Lista dei file al Coordinatore, parte per parte, prima del codice.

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

## Allegato B — le 38 posizioni nuove (approvate 2026-12-02)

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
- **Sdraiati (4)**: Happy baby · Reclined butterfly · Fish · Corpse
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

**Non ancora approvati**, da mandare all'utente in elenco prima della
parte che li usa: le righe «come si fa» delle 38 posizioni e i nomi
sanscriti (parte A), i titoli dei giorni e le descrizioni dei nove corsi
(parte C).

## Da dove arrivano le immagini

Nessuna foto e nessun video. Come in TASK-520, una posizione è una riga
di angoli per i dodici segmenti della figura, disegnata sul telefono. Le
65 di oggi sono circa 75 KB di sorgente (pose ed esercizi); 38 nuove ne
aggiungono circa 45 KB prima della compressione: sull'OTA non pesano. Le
sole immagini nuove sono poche icone a linea per corsi e pratiche, come
quelle di `assets/ui/icons`, da contare con la lista dei file.

## Ordine delle parti (da confermare col Coordinatore)

- **A — le posizioni**: le 38 come esercizi, il nome sanscrito nella
  pagina della posizione. Solo dati e una riga di testo; file nuovi dove
  si può. Serve subito anche allo Stretching.
- **B — Yoga nel menu sport e la sua modalità**: lo sport nel registro,
  «Oggi» e «Practice» col selettore, le pratiche. Dopo il guscio di
  TASK-526 A; l'ordine con 526 B e 466 E lo decide il Coordinatore.
- **C — i corsi**: l'elenco, la pagina del corso, il progresso; i quattro
  corsi anche in Stretching.
- **D — le sequenze** («flow»): posizioni in catena senza «Get ready» in
  mezzo, un respiro per posizione, e il corso «Sun salutation». È la sola
  parte che cambia lo schermo dello stretching e non solo i dati.

## Da verificare prima del codice

- **Yoga sul server**: lo stretching è un'attività sua
  (`sports/stretching.py`, `activity="stretching"`). Perché Feed e profilo
  dicano «Yoga» serve un'attività `yoga` nel registro; se il database
  vincola i valori serve una migrazione (il numero dal Coordinatore) e un
  passo sul server col sì dell'utente. Senza, una sessione di yoga si
  salverebbe come stretching.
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

**A**: `stretch/posesYoga.ts`, `stretch/posesYogaFront.ts`,
`stretch/exercisesYoga.ts`, `stretch/sanskrit.ts` (nuovi, coi test);
`stretch/allExercises.ts`, `stretch/ExercisePage.tsx`, i18n.

**B**: `sports/yoga.ts`, `yoga/**` (nuovi: le pagine «Oggi» e
«Practice», le pratiche); `settings/sport.ts`,
`settings/sportFamilies.ts`, `packages/shared-types/src/sports/**`,
`services/api/shaperoute_api/sports/yoga.py` (nuovo),
`sportmode/sportMode.ts`, `theme/tokens.ts`, `App.tsx`, i18n.

**C**: `yoga/courses.ts`, `yoga/CoursesPage.tsx`, `yoga/CoursePage.tsx`,
`yoga/courseProgress.ts` (nuovi, coi test); `stretch/StretchHome.tsx` (i
quattro corsi), i18n.

**D**: `stretch/flows.ts` (nuovo), `stretch/StretchScreen.tsx`, il corso
«Sun salutation» in `yoga/courses.ts`, i18n.

## Fuori scope

- Gli sport d'acqua (vela, windsurf, kitesurf, surf) e gli altri sport
  nominati (arrampicata, canottaggio, equitazione, pilates): l'utente non
  li ha avviati; sarebbero un filone nuovo.
- Plow, Shoulder stand, Headstand.
- Foto o video delle posizioni.
- Cambiare le routine e le categorie di stretching di oggi.

## Esito

*(a fine task)*
