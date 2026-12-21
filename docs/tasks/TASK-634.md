# TASK-634 — «Prevenzione»: routine per zona e consigli per evitare infortuni

**Stato**: Parte 0 in corso (2026-12-21): D0–D6 risposte, i testi (D7) aspettano l'utente
**Fase**: 0 documenti · A due esercizi nel catalogo · B la sezione nell'app (spenta) · C server (post nuovo) · D il post nell'app + privacy · E accensione
**Branch**: documenti su `docs/TASK-634-part-0` (senza PR: lotto docs del
Coordinatore) · numeri dal Coordinatore (fork 7), 2026-12-21:
**TASK-634, ADR-0481, migrazione 0131**

## Obiettivo

Nella modalità Allenamento c'è una sezione «Prevenzione»: cinque routine
brevi e guidate, una per zona del corpo, e una scheda di consigli per
evitare infortuni. Nel catalogo della palestra ci sono la rotazione interna
e quella esterna della spalla. Una routine finita si può pubblicare nel
Feed.

## Da dove viene

Idea dettata dall'utente il 2026-12-21: «Esercizio rotazione interna
spalla. Esercizi in una sezione di riabilitazione, come evitare infortuni
e tips». Filone Training/Nutrition.

## Cosa c'è oggi

- Il catalogo (`gym/catalog.ts`, `gym_catalog.py`, fixture
  `gym-exercises.json`) non ha né la rotazione interna né quella esterna
  della spalla; per la cuffia dei rotatori c'è solo `face_pull`.
- Nessuna sezione di prevenzione o riabilitazione, in nessun documento.
- Lo stretching (TASK-466, ADR-0378) ha già il motore delle routine
  guidate: figura animata, secondi o ripetizioni, «Skip», routine salvate
  (`apps/mobile/src/stretch/`). Fatto da solo, oggi non si salva.
- La modalità Allenamento (TASK-490, ADR-0398) ha la pagina «Workouts».

## Già deciso dai documenti (non si chiede)

- Interruttore spento finché l'utente non dice sì; nessuna dipendenza
  nuova; nessun motore di percorso toccato.
- `gym_catalog.py` è server: il passo sul server viene **prima** dell'OTA
  che porta gli esercizi nuovi (regola di TASK-618 B).
- Il testo dei consigli è prudente, senza diagnosi, con la riga «senti un
  professionista»; ogni testo si approva in chiaro nelle cinque lingue.
- Un tipo di post nuovo tocca `shared-types` (`index.ts`, `reads.ts`,
  `fixtureContract`) e i file del Feed: tutti a turno dal Coordinatore.
  Privacy a turno, dopo il testo approvato.

## Le scelte della parte 0 (una alla volta, con una proposta)

| # | Domanda | Proposta | Risposta |
|---|---|---|---|
| D0 | Il nome | «Prevenzione», non «Riabilitazione» (la riabilitazione la prescrive un fisioterapista; rischio con la revisione di Apple) | **«Sì, vai con Prevenzione»** (utente, 2026-12-21) |
| D1 | Le zone della prima versione | Spalla, ginocchio, schiena bassa, caviglia, anca; una routine per zona, 5–6 esercizi, circa 8 minuti, corpo libero o elastico | **«Sì, queste 5»** (utente, 2026-12-21) |
| D2 | Dove si entra e come è una routine | Una riga «Prevenzione» nella pagina «Workouts» della modalità Allenamento; dentro, le cinque zone e sotto la scheda dei consigli; routine guidate come lo stretching | **«Sì, così»** (utente, 2026-12-21) |
| D3 | Cosa resta di una routine finita | Proposta: solo sul telefono («Fatta 3 giorni fa») | **«Anche nel Feed»** (utente, 2026-12-21): serve server, migrazione, ADR, privacy |
| D4 | Come si pubblica | Interruttore «Post to Feed» a fine routine; proposta: spento di partenza | **«Acceso di partenza»** (utente, 2026-12-21); la privacy lo deve dire |
| D5 | La scheda dei consigli | Sei consigli fissi + riga finale (sotto) | **«Sì, questi sei»** (utente, 2026-12-21) |
| D6 | Gli esercizi delle cinque routine | Tabella sotto | **«Sì, vanno bene»** (utente, 2026-12-21) |
| D7 | I testi in cinque lingue (nomi, consigli, post, privacy) | Tabella da portare all'utente, in chiaro | *da fare dopo D6* |

### I sei consigli (D5, senso approvato; testi finali in D7)

1. Scaldati prima: 5–10 minuti leggeri prima di caricare.
2. Aumenta poco alla volta: carico o chilometri non più del 10 % circa a
   settimana.
3. La tecnica prima del peso: se il movimento si sporca, togli carico.
4. Riposa: almeno un giorno fra due sedute pesanti sulla stessa zona, e
   dormi.
5. Ascolta il dolore: fatica sì, dolore acuto o che resta no: fermati.
6. Un po' di prevenzione ogni settimana: due routine brevi valgono più di
   una lunga ogni tanto.

Riga fissa in fondo: «Se hai dolore, senti un medico o un fisioterapista.
MuW non dà consigli medici.»

### Gli esercizi delle routine (D6, approvati il 2026-12-21)

| Zona | Esercizi |
|---|---|
| Spalla | Rotazione esterna con elastico · Rotazione interna con elastico · Aperture con elastico (pull-apart) · Scivolamenti al muro · Y-T-W a pancia in giù · Allungamento del braccio al petto |
| Ginocchio | Wall sit · Ponte glutei · Discesa dal gradino su una gamba · Estensione finale del ginocchio con elastico · Conchiglia (clamshell) · Equilibrio su una gamba |
| Schiena bassa | Gatto-mucca · Bird dog · Dead bug · Ponte glutei · Plank laterale · Posizione del bambino |
| Caviglia | Sollevamenti sui polpacci · Equilibrio su una gamba · Cerchi con la caviglia · Flessione del piede con elastico · Camminata su talloni e punte · Allungamento del polpaccio |
| Anca | Conchiglia (clamshell) · Cambio 90/90 · Allungamento del flessore dell'anca · Passi laterali con elastico · Fire hydrant · Ponte glutei su una gamba |

Esistono già come figure: wall sit, plank laterale, sollevamenti sui
polpacci. Quasi tutti gli altri chiedono una figura nuova: è la parte più
lunga della B.

## Testi — blocco 1: la sezione e i consigli (proposti il 2026-12-21, in attesa)

| # | en | it | de | fr | es | Dove |
|---|---|---|---|---|---|---|
| T1 | Prevention | Prevenzione | Prävention | Prévention | Prevención | riga in «Workouts», titolo |
| T2 | Short routines to help you stay injury-free | Routine brevi per aiutarti a evitare infortuni | Kurze Routinen, die helfen, Verletzungen vorzubeugen | Des routines courtes pour aider à éviter les blessures | Rutinas cortas para ayudarte a evitar lesiones | sotto il titolo |
| T3 | Shoulder | Spalla | Schulter | Épaule | Hombro | zona |
| T4 | Knee | Ginocchio | Knie | Genou | Rodilla | zona |
| T5 | Lower back | Schiena bassa | Unterer Rücken | Bas du dos | Zona lumbar | zona |
| T6 | Ankle | Caviglia | Sprunggelenk | Cheville | Tobillo | zona |
| T7 | Hip | Anca | Hüfte | Hanche | Cadera | zona |
| T8 | {n} exercises · about {min} min | {n} esercizi · circa {min} min | {n} Übungen · ca. {min} Min. | {n} exercices · environ {min} min | {n} ejercicios · unos {min} min | sul riquadro della zona |
| T9 | Not done yet | Mai fatta | Noch nie gemacht | Pas encore faite | Aún sin hacer | sul riquadro |
| T10 | Done today | Fatta oggi | Heute gemacht | Faite aujourd'hui | Hecha hoy | sul riquadro |
| T11 | Done {n} days ago | Fatta {n} giorni fa | Vor {n} Tagen gemacht | Faite il y a {n} jours | Hecha hace {n} días | sul riquadro (1 giorno: «yesterday / ieri / gestern / hier / ayer») |
| T12 | Start | Inizia | Starten | Commencer | Empezar | il tasto |
| T13 | How to avoid injuries | Come evitare infortuni | Verletzungen vorbeugen | Comment éviter les blessures | Cómo evitar lesiones | titolo della scheda |
| T14 | Warm up first: 5–10 easy minutes before you load. | Scaldati prima: 5–10 minuti leggeri prima di caricare. | Erst aufwärmen: 5–10 lockere Minuten vor der Belastung. | Échauffe-toi d'abord : 5 à 10 minutes faciles avant de charger. | Calienta primero: 5–10 minutos suaves antes de cargar. | consiglio 1 |
| T15 | Build up slowly: add no more than about 10% load or distance a week. | Aumenta poco alla volta: non più del 10 % circa di carico o distanza a settimana. | Langsam steigern: höchstens etwa 10 % mehr Last oder Strecke pro Woche. | Augmente peu à peu : pas plus d'environ 10 % de charge ou de distance par semaine. | Aumenta poco a poco: no más de un 10 % de carga o distancia por semana. | consiglio 2 |
| T16 | Technique before weight: if your form slips, take weight off. | La tecnica prima del peso: se il movimento si sporca, togli carico. | Technik vor Gewicht: Wird die Ausführung unsauber, nimm Gewicht weg. | La technique avant la charge : si le geste se dégrade, enlève du poids. | La técnica antes que el peso: si el gesto se estropea, quita carga. | consiglio 3 |
| T17 | Rest: leave at least a day between two hard sessions on the same area, and sleep well. | Riposa: almeno un giorno fra due sedute pesanti sulla stessa zona, e dormi bene. | Erhol dich: mindestens ein Tag zwischen zwei harten Einheiten für denselben Bereich, und schlaf gut. | Repose-toi : au moins un jour entre deux séances dures sur la même zone, et dors bien. | Descansa: al menos un día entre dos sesiones duras de la misma zona, y duerme bien. | consiglio 4 |
| T18 | Listen to pain: tiredness is fine; sharp pain, or pain that stays, is not. Stop. | Ascolta il dolore: la fatica va bene; un dolore acuto, o che resta, no. Fermati. | Hör auf Schmerzen: Müdigkeit ist in Ordnung; stechender oder bleibender Schmerz nicht. Hör auf. | Écoute la douleur : la fatigue, oui ; une douleur vive, ou qui dure, non. Arrête-toi. | Escucha el dolor: el cansancio está bien; un dolor agudo, o que no se va, no. Para. | consiglio 5 |
| T19 | A little every week: two short routines beat one long one now and then. | Un po' ogni settimana: due routine brevi valgono più di una lunga ogni tanto. | Jede Woche ein wenig: Zwei kurze Routinen sind besser als ab und zu eine lange. | Un peu chaque semaine : deux routines courtes valent mieux qu'une longue de temps en temps. | Un poco cada semana: dos rutinas cortas valen más que una larga de vez en cuando. | consiglio 6 |
| T20 | If you feel pain, see a doctor or a physiotherapist. MuW does not give medical advice. | Se hai dolore, senti un medico o un fisioterapista. MuW non dà consigli medici. | Bei Schmerzen wende dich an eine Ärztin, einen Arzt oder die Physiotherapie. MuW gibt keine medizinischen Ratschläge. | En cas de douleur, consulte un médecin ou un kinésithérapeute. MuW ne donne pas de conseils médicaux. | Si sientes dolor, consulta a un médico o a un fisioterapeuta. MuW no da consejos médicos. | riga fissa, in fondo alla scheda e a ogni routine |


## Parti

- **A — Due esercizi nel catalogo** (S): `shoulder_internal_rotation` e
  `shoulder_external_rotation` (gruppo spalle, con carico: elastico o
  cavo), nomi e guida in cinque lingue, figura, muscolo. App + fixture +
  `gym_catalog.py`; passo sul server prima dell'OTA.
- **B — La sezione nell'app** (L, solo app, OTA, spenta): la riga in
  «Workouts», la pagina con le cinque zone, le routine guidate sul motore
  dello stretching, le figure nuove, la scheda dei consigli, «Fatta N
  giorni fa» sul telefono. Interruttore `PREVENTION_ON = false`.
- **C — Server** (M): il tipo di post della routine finita, migrazione
  0131, contratto in `shared-types`, ADR-0481. Passo sul server col sì
  dell'utente.
- **D — Il post nell'app + privacy** (M): «Post to Feed» acceso di
  partenza a fine routine, la tessera nel Feed, i testi di privacy a turno.
- **E — Accensione**: PR a parte col sì dell'utente, poi OTA.

## Criteri di accettazione (parte 0)

- [ ] D6 e D7 hanno la risposta dell'utente scritta in tabella.
- [ ] ADR-0481 è in «Voci nuove» di `docs/DECISIONS.md` con la sua riga
      nell'«Indice».
- [ ] La lista dei file della parte A è stata mandata al Coordinatore.

## File toccati

Parte 0: `docs/tasks/TASK-634.md` (nuovo); a chiusura, la voce ADR-0481 in
`docs/DECISIONS.md` e la riga in `docs/INDEX.md`.

Parti A–E: lista da mandare al Coordinatore prima del codice. Condivisi
della palestra: `gym/catalog.ts`, `gym/moves.ts`, `gym/muscles.ts`,
`gym/guides/*.ts`, `services/api/shaperoute_api/gym_catalog.py`,
`packages/shared-types/fixtures/gym-exercises.json`.

## Fuori scope

- Programmi di riabilitazione dopo un infortunio, diagnosi, domande sul
  dolore: non è un'app medica.
- Routine di prevenzione create o modificate dall'utente (si vedrà dopo la
  prima versione).
- Promemoria e notifiche per le routine.
- Il Coach che propone una routine di prevenzione (TASK-491).

## Dove si riparte

Dalla tabella dei testi (D7) in chiaro nelle cinque lingue, a blocchi
(1: sezione e consigli; 2: nomi degli esercizi; 3: post e privacy), poi ADR-0481 e il commit finale al Coordinatore.

## Esito

*(a fine task)*
