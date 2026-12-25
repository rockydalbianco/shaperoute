# TASK-634 — «Prevenzione»: routine per zona e consigli per evitare infortuni

**Stato**: Parte 0 chiusa il 2026-12-21; A (le due rotazioni nel catalogo) in PR dal 2026-12-22, entra in main subito prima del passo sul server; poi B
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
| D7 | I testi in cinque lingue (nomi, consigli, post, privacy) | Tre blocchi, sotto | **«Sì, approvo»** tre volte (utente, 2026-12-21) |
| D8 | Rotazione esterna: elastico (qui) o cavi (TASK-636) | Un solo esercizio per rotazione, nome generico, guida «elastico o cavo» | **«Sì, uno solo»** (utente, 2026-12-21) |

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
| Ginocchio | Sedia al muro (wall sit) · Ponte glutei · Discesa dal gradino su una gamba · Estensione finale del ginocchio con elastico · Conchiglia (clamshell) · Equilibrio su una gamba |
| Schiena bassa | Gatto-mucca · Bird dog · Dead bug · Ponte glutei · Plank laterale · Posizione del bambino |
| Caviglia | Sollevamenti sui polpacci · Equilibrio su una gamba · Cerchi con la caviglia · Flessione del piede con elastico · Camminata su talloni e punte · Allungamento del polpaccio |
| Anca | Conchiglia (clamshell) · Cambio 90/90 · Allungamento del flessore dell'anca · Passi laterali con elastico · Fire hydrant · Ponte glutei su una gamba |

Esistono già come figure: wall sit, plank laterale, sollevamenti sui
polpacci. Quasi tutti gli altri chiedono una figura nuova: è la parte più
lunga della B.

## Testi — blocco 1: la sezione e i consigli (approvati dall'utente il 2026-12-21: «Sì, approvo»)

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


## Testi — blocco 2: i nomi degli esercizi e le due guide del catalogo (approvati dall'utente il 2026-12-21: «Sì, approvo»)

Già tradotti e riusati così come sono: «Glute bridge», «Wall sit» (it
«Sedia al muro»), «Side plank», «Standing calf raise» (catalogo palestra);
«Calf stretch», «Hip flexor stretch», «Child's pose» (stretching). N1 e N2
sono anche i nomi nel catalogo della palestra (parte A). Le righe «come si
fa» degli altri esercizi arrivano con le schermate della parte B.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| N1 | Shoulder internal rotation | Rotazione interna della spalla | Schulter-Innenrotation | Rotation interne de l'épaule | Rotación interna de hombro |
| N2 | Shoulder external rotation | Rotazione esterna della spalla | Schulter-Außenrotation | Rotation externe de l'épaule | Rotación externa de hombro |
| N3 | Band pull-apart | Aperture con elastico | Band Pull-Apart | Écarté à l'élastique | Aperturas con banda |
| N4 | Wall slide | Scivolamenti al muro | Wall Slides | Glissés au mur | Deslizamientos en la pared |
| N5 | Prone Y-T-W | Y-T-W a pancia in giù | Y-T-W in Bauchlage | Y-T-W sur le ventre | Y-T-W boca abajo |
| N6 | Cross-body shoulder stretch | Allungamento della spalla al petto | Schulterdehnung vor der Brust | Étirement de l'épaule bras croisé | Estiramiento de hombro cruzado |
| N7 | Single-leg step-down | Discesa dal gradino su una gamba | Einbeiniger Step-Down | Descente de marche sur une jambe | Descenso de escalón a una pierna |
| N8 | Terminal knee extension | Estensione finale del ginocchio | Terminale Kniestreckung | Extension terminale du genou | Extensión terminal de rodilla |
| N9 | Clamshell | Conchiglia | Muschel | Clamshell | Almeja |
| N10 | Single-leg balance | Equilibrio su una gamba | Einbeinstand | Équilibre sur une jambe | Equilibrio a una pierna |
| N11 | Cat-cow | Gatto-mucca | Katze-Kuh | Chat-vache | Gato-vaca |
| N12 | Bird dog | Bird dog | Bird Dog | Bird dog | Bird dog |
| N13 | Dead bug | Dead bug | Dead Bug | Dead bug | Dead bug |
| N14 | Ankle circles | Cerchi con la caviglia | Fußkreisen | Cercles de cheville | Círculos de tobillo |
| N15 | Band ankle dorsiflexion | Flessione del piede con elastico | Fußheben mit Band | Flexion du pied à l'élastique | Flexión dorsal del tobillo con banda |
| N16 | Heel and toe walk | Camminata su talloni e punte | Fersen- und Zehengang | Marche sur talons et pointes | Caminar de talones y de puntas |
| N17 | 90/90 hip switch | Cambio 90/90 | 90/90-Hüftwechsel | Rotation de hanches 90/90 | Cambio de cadera 90/90 |
| N18 | Lateral band walk | Passi laterali con elastico | Seitwärtsschritte mit Band | Pas latéraux à l'élastique | Pasos laterales con banda |
| N19 | Fire hydrant | Fire hydrant | Fire Hydrant | Fire hydrant | Hidrante |
| N20 | Single-leg glute bridge | Ponte glutei su una gamba | Einbeinige Glute Bridge | Pont fessier sur une jambe | Puente de glúteos a una pierna |
| G1 | Fix a band at elbow height and stand side-on, working arm nearest to it, elbow bent 90° at your side. | Fissa un elastico all'altezza del gomito e mettiti di fianco, il braccio che lavora dal lato dell'elastico, gomito a 90° contro il fianco. | Befestige ein Band auf Ellbogenhöhe und stell dich seitlich, der arbeitende Arm am Band, Ellbogen 90° am Körper. | Fixe un élastique à hauteur du coude et place-toi de profil, le bras qui travaille côté élastique, coude à 90° contre le flanc. | Fija una banda a la altura del codo y ponte de lado, el brazo que trabaja junto a la banda, codo a 90° pegado al costado. |
| G2 | Pull your hand in across your belly, elbow glued to your side. | Porta la mano verso la pancia, il gomito resta incollato al fianco. | Zieh die Hand vor den Bauch, der Ellbogen bleibt am Körper. | Ramène la main vers le ventre, le coude reste collé au flanc. | Lleva la mano hacia el abdomen, el codo sigue pegado al costado. |
| G3 | Let it go back slowly. | Torna indietro piano. | Geh langsam zurück. | Reviens lentement. | Vuelve despacio. |
| G4 | Light resistance: your body must not twist. | Resistenza leggera: il busto non deve ruotare. | Leichter Widerstand: Der Oberkörper dreht nicht mit. | Résistance légère : le buste ne doit pas tourner. | Resistencia ligera: el tronco no debe girar. |
| G5 | Fix a band at elbow height and stand side-on, working arm farthest from it, elbow bent 90° at your side. | Fissa un elastico all'altezza del gomito e mettiti di fianco, il braccio che lavora dal lato opposto, gomito a 90° contro il fianco. | Befestige ein Band auf Ellbogenhöhe und stell dich seitlich, der arbeitende Arm vom Band abgewandt, Ellbogen 90° am Körper. | Fixe un élastique à hauteur du coude et place-toi de profil, le bras qui travaille du côté opposé, coude à 90° contre le flanc. | Fija una banda a la altura del codo y ponte de lado, el brazo que trabaja en el lado opuesto, codo a 90° pegado al costado. |
| G6 | Turn your hand outward, away from your belly, elbow glued to your side. | Ruota la mano verso l'esterno, lontano dalla pancia, il gomito resta incollato al fianco. | Dreh die Hand nach außen, weg vom Bauch, der Ellbogen bleibt am Körper. | Tourne la main vers l'extérieur, loin du ventre, le coude reste collé au flanc. | Gira la mano hacia fuera, lejos del abdomen, el codo sigue pegado al costado. |
| G7 | Come back slowly. | Torna indietro piano. | Geh langsam zurück. | Reviens lentement. | Vuelve despacio. |
| G8 | Light resistance: stop if your shoulder pinches. | Resistenza leggera: fermati se la spalla pizzica. | Leichter Widerstand: Hör auf, wenn es in der Schulter zwickt. | Résistance légère : arrête si l'épaule pince. | Resistencia ligera: para si el hombro pellizca. |

### Rotazione esterna: due testi approvati — sciolto da D8, vedi sotto

Il 2026-12-21 l'utente ha approvato anche, in TASK-636, nome e guida di
`cable_external_rotation` («Cable external rotation» / «Extrarotazione ai
cavi», guida alla puleggia; testo in `out/gym-guide-cables/guides.md` del
checkout principale, «Sì, approvo»). TASK-636 ha poi lasciato l'esercizio a
TASK-634 (Coordinatore, 2026-12-21). Qui sopra N2 e G5–G8 sono la versione
con l'elastico, approvata in questa sessione. Quale dei due vale nel
catalogo (o se servono tutti e due) lo sceglie l'utente: domanda dopo il
blocco 3.

### G1 e G5 dopo D8 (approvati dall'utente il 2026-12-21: «Sì, uno solo»)

Sostituiscono G1 e G5 della tabella sopra; G2–G4 e G6–G8 restano. Il nome
«Extrarotazione ai cavi» di TASK-636 non si usa.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| G1 | Fix a band, or set a cable, at elbow height and stand side-on, working arm nearest to it, elbow bent 90° at your side. | Fissa un elastico, o regola un cavo, all'altezza del gomito e mettiti di fianco, il braccio che lavora da quel lato, gomito a 90° contro il fianco. | Befestige ein Band oder stell einen Kabelzug auf Ellbogenhöhe ein und stell dich seitlich, der arbeitende Arm zur Zugseite, Ellbogen 90° am Körper. | Fixe un élastique, ou règle une poulie, à hauteur du coude et place-toi de profil, le bras qui travaille de ce côté, coude à 90° contre le flanc. | Fija una banda, o ajusta una polea, a la altura del codo y ponte de lado, el brazo que trabaja de ese lado, codo a 90° pegado al costado. |
| G5 | Fix a band, or set a cable, at elbow height and stand side-on, working arm farthest from it, elbow bent 90° at your side. | Fissa un elastico, o regola un cavo, all'altezza del gomito e mettiti di fianco, il braccio che lavora dal lato opposto, gomito a 90° contro il fianco. | Befestige ein Band oder stell einen Kabelzug auf Ellbogenhöhe ein und stell dich seitlich, der arbeitende Arm auf der abgewandten Seite, Ellbogen 90° am Körper. | Fixe un élastique, ou règle une poulie, à hauteur du coude et place-toi de profil, le bras qui travaille du côté opposé, coude à 90° contre le flanc. | Fija una banda, o ajusta una polea, a la altura del codo y ponte de lado, el brazo que trabaja en el lado opuesto, codo a 90° pegado al costado. |

### G1 e G5 accorciati (approvati dall'utente il 2026-12-22: «Sì, approvo»)

`moves.test.ts` vuole ogni riga di guida entro 110 caratteri: la prima riga
approvata dopo D8 era più lunga in tutte le lingue. Questi sono i testi che
valgono nell'app; G2–G4 e G6–G8 restano.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| G1 | Band or cable at elbow height. Stand side-on, working arm next to it, elbow at 90° by your side. | Elastico o cavo ad altezza gomito. Di fianco, il braccio che lavora da quel lato, gomito a 90° al fianco. | Band oder Kabelzug auf Ellbogenhöhe. Seitlich stehen, der arbeitende Arm zur Zugseite, Ellbogen 90° am Körper. | Élastique ou poulie à hauteur du coude. De profil, le bras qui travaille de ce côté, coude à 90° au flanc. | Banda o polea a la altura del codo. De lado, el brazo que trabaja de ese lado, codo a 90° pegado al costado. |
| G5 | Band or cable at elbow height. Stand side-on, working arm away from it, elbow at 90° by your side. | Elastico o cavo ad altezza gomito. Di fianco, il braccio che lavora dal lato opposto, gomito a 90° al fianco. | Band oder Kabelzug auf Ellbogenhöhe. Seitlich stehen, der arbeitende Arm abgewandt, Ellbogen 90° am Körper. | Élastique ou poulie à hauteur du coude. De profil, le bras qui travaille à l'opposé, coude à 90° au flanc. | Banda o polea a la altura del codo. De lado, el brazo que trabaja en el lado opuesto, codo a 90° al costado. |

## Testi — blocco 3: il post e la privacy (approvati dall'utente il 2026-12-21: «Sì, approvo»)

«Post to Feed» è già tradotto (TASK-546) e si riusa. {zone} è uno dei
cinque nomi T3–T7.

| # | en | it | de | fr | es | Dove |
|---|---|---|---|---|---|---|
| P1 | Routine done | Routine finita | Routine geschafft | Routine terminée | Rutina terminada | titolo a fine routine |
| P2 | People who see your posts will see the body area and the exercises. | Chi vede i tuoi post vedrà la zona del corpo e gli esercizi. | Wer deine Beiträge sieht, sieht den Körperbereich und die Übungen. | Les personnes qui voient tes posts verront la zone du corps et les exercices. | Quien ve tus publicaciones verá la zona del cuerpo y los ejercicios. | sotto l'interruttore «Post to Feed» (acceso di partenza) |
| P3 | Prevention · {zone} · {min} min | Prevenzione · {zone} · {min} min | Prävention · {zone} · {min} Min. | Prévention · {zone} · {min} min | Prevención · {zone} · {min} min | riga del post nel Feed |
| P4 | A Prevention routine is posted to the Feed when you finish it, unless you turn «Post to Feed» off. The post shows the body area, the exercises and how long it took to the people who can see your posts. With the switch off, the routine stays on your phone only. | Una routine di Prevenzione viene pubblicata nel Feed quando la finisci, a meno che tu non spenga «Pubblica nel Feed». Il post mostra la zona del corpo, gli esercizi e la durata a chi può vedere i tuoi post. Con l'interruttore spento, la routine resta solo sul tuo telefono. | Eine Präventions-Routine wird im Feed gepostet, wenn du sie beendest, außer du schaltest «Im Feed posten» aus. Der Beitrag zeigt den Körperbereich, die Übungen und die Dauer allen, die deine Beiträge sehen können. Ist der Schalter aus, bleibt die Routine nur auf deinem Handy. | Une routine de Prévention est publiée dans le Feed quand tu la termines, sauf si tu désactives «Publier dans le Feed». Le post montre la zone du corps, les exercices et la durée aux personnes qui peuvent voir tes posts. Si l'interrupteur est désactivé, la routine reste uniquement sur ton téléphone. | Una rutina de Prevención se publica en el Feed cuando la terminas, salvo que apagues «Publicar en el Feed». La publicación muestra la zona del cuerpo, los ejercicios y la duración a quienes pueden ver tus publicaciones. Con el interruptor apagado, la rutina se queda solo en tu teléfono. | pagina della privacy (app e sito), a turno |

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

## Parte B — come si costruisce (2026-12-22)

Deciso dall'agente su delega, dopo aver letto il codice:

- Una routine di Prevenzione gira su `StretchScreen` (prop `exercises`),
  con esercizi del tipo `Exercise` dello stretching (posa + movimento a
  tempo). Tutto in una cartella nuova `apps/mobile/src/prevention/`:
  interruttore, zone, esercizi e pose nuovi, «Fatta N giorni fa» sul
  telefono, pagina e riga.
- **Nove esercizi esistono già nello stretching e si riusano col loro nome
  e la loro riga**: «Shoulder stretch» (per N6), «Bridge» (ponte glutei),
  «Cat–cow», «Child's pose», «Calf raises», «Ankle circles», «Calf
  stretch», «90/90 hips», «Hip flexor stretch». I nomi N6, N11, N14, N17 e
  «Glute bridge» / «Standing calf raise» nelle routine cedono a questi.
- **Diciotto esercizi nuovi** (H1–H18), ognuno con posa e movimento da
  disegnare; la figura dello stretching è di profilo e senza attrezzi
  (niente elastico o muro disegnati).
- File esistenti da toccare: `trainingmode/TrainingWorkoutsPage.tsx` (la
  riga, dietro `PREVENTION_ON`) e le tabelle i18n it/de/fr/es (a turno).

### Testi — blocco 4: «come si fa» dei diciotto esercizi nuovi (approvati dall'utente il 2026-12-22: «Sì, approvo»)

| # | Esercizio | en | it | de | fr | es |
|---|---|---|---|---|---|---|
| H1 | Shoulder internal rotation | Elbow at your side, bent 90°. Pull the band in across your belly, then return slowly. | Gomito al fianco, piegato a 90°. Tira l'elastico verso la pancia, poi torna piano. | Ellbogen am Körper, 90° gebeugt. Zieh das Band vor den Bauch, dann langsam zurück. | Coude au flanc, plié à 90°. Tire l'élastique vers le ventre, puis reviens lentement. | Codo pegado al costado, a 90°. Tira de la banda hacia el abdomen y vuelve despacio. |
| H2 | Shoulder external rotation | Elbow at your side, bent 90°. Turn your hand outward against the band, then return slowly. | Gomito al fianco, piegato a 90°. Ruota la mano verso l'esterno contro l'elastico, poi torna piano. | Ellbogen am Körper, 90° gebeugt. Dreh die Hand gegen das Band nach außen, dann langsam zurück. | Coude au flanc, plié à 90°. Tourne la main vers l'extérieur contre l'élastique, puis reviens lentement. | Codo pegado al costado, a 90°. Gira la mano hacia fuera contra la banda y vuelve despacio. |
| H3 | Band pull-apart | Hold a band at chest height, arms straight. Pull it apart, squeezing your shoulder blades. | Tieni un elastico all'altezza del petto, braccia tese. Aprilo stringendo le scapole. | Halte ein Band auf Brusthöhe, Arme gestreckt. Zieh es auseinander, Schulterblätter zusammen. | Tiens un élastique à hauteur de poitrine, bras tendus. Écarte-le en serrant les omoplates. | Sujeta una banda a la altura del pecho, brazos rectos. Ábrela juntando los omóplatos. |
| H4 | Wall slide | Back and arms against a wall, elbows bent. Slide your arms up and down, staying in contact. | Schiena e braccia contro il muro, gomiti piegati. Fai scivolare le braccia su e giù senza staccarle. | Rücken und Arme an der Wand, Ellbogen gebeugt. Schieb die Arme hoch und runter, ohne den Kontakt zu lösen. | Dos et bras contre un mur, coudes pliés. Fais glisser les bras de haut en bas sans les décoller. | Espalda y brazos contra la pared, codos doblados. Desliza los brazos arriba y abajo sin despegarlos. |
| H5 | Prone Y-T-W | Lie face down. Lift your arms into a Y, then a T, then a W, thumbs up. | A pancia in giù. Solleva le braccia a Y, poi a T, poi a W, pollici in alto. | Leg dich auf den Bauch. Heb die Arme zum Y, dann zum T, dann zum W, Daumen nach oben. | Allonge-toi sur le ventre. Lève les bras en Y, puis en T, puis en W, pouces vers le haut. | Túmbate boca abajo. Levanta los brazos en Y, luego en T, luego en W, pulgares arriba. |
| H6 | Single-leg step-down | Stand on a step on one leg. Lower the other heel to the floor slowly, knee over your toes. | In piedi su un gradino, su una gamba. Abbassa piano l'altro tallone a terra, ginocchio in linea col piede. | Steh auf einem Bein auf einer Stufe. Senk die andere Ferse langsam zum Boden, Knie über dem Fuß. | Debout sur une marche, sur une jambe. Descends lentement l'autre talon au sol, genou au-dessus du pied. | De pie en un escalón, sobre una pierna. Baja despacio el otro talón al suelo, rodilla sobre el pie. |
| H7 | Terminal knee extension | Band behind one knee, slightly bent. Straighten the knee against the band, then release. | Elastico dietro un ginocchio, appena piegato. Distendi il ginocchio contro l'elastico, poi rilascia. | Band hinter einem Knie, leicht gebeugt. Streck das Knie gegen das Band, dann lösen. | Élastique derrière un genou, légèrement plié. Tends le genou contre l'élastique, puis relâche. | Banda detrás de una rodilla, algo doblada. Estira la rodilla contra la banda y suelta. |
| H8 | Clamshell | Lie on your side, knees bent, feet together. Open the top knee without rolling back. | Sul fianco, ginocchia piegate, piedi uniti. Apri il ginocchio di sopra senza ruotare indietro. | Leg dich auf die Seite, Knie gebeugt, Füße zusammen. Öffne das obere Knie, ohne nach hinten zu rollen. | Sur le côté, genoux pliés, pieds joints. Ouvre le genou du dessus sans basculer en arrière. | De lado, rodillas dobladas, pies juntos. Abre la rodilla de arriba sin rodar hacia atrás. |
| H9 | Single-leg balance | Stand on one leg, knee soft. Keep your hips level. Hold on if you need to. | In piedi su una gamba, ginocchio morbido. Tieni il bacino in piano. Appoggiati se serve. | Steh auf einem Bein, Knie locker. Halte das Becken gerade. Halt dich fest, wenn nötig. | Debout sur une jambe, genou souple. Garde le bassin droit. Tiens-toi si besoin. | De pie sobre una pierna, rodilla suelta. Mantén la cadera nivelada. Apóyate si hace falta. |
| H10 | Bird dog | On all fours, reach one arm and the opposite leg out. Keep your back still, then switch. | A quattro zampe, allunga un braccio e la gamba opposta. Schiena ferma, poi cambia. | Im Vierfüßlerstand einen Arm und das andere Bein strecken. Rücken ruhig halten, dann wechseln. | À quatre pattes, tends un bras et la jambe opposée. Garde le dos immobile, puis change. | A cuatro patas, estira un brazo y la pierna contraria. Espalda quieta, luego cambia. |
| H11 | Dead bug | On your back, arms and knees up. Lower one arm and the opposite leg, lower back down. | Sulla schiena, braccia e ginocchia in alto. Abbassa un braccio e la gamba opposta, schiena a terra. | Auf dem Rücken, Arme und Knie oben. Senk einen Arm und das andere Bein, unterer Rücken am Boden. | Sur le dos, bras et genoux en l'air. Descends un bras et la jambe opposée, bas du dos au sol. | Boca arriba, brazos y rodillas arriba. Baja un brazo y la pierna contraria, lumbares en el suelo. |
| H12 | Side plank | On your side, elbow under your shoulder. Lift your hips into one straight line. | Sul fianco, gomito sotto la spalla. Solleva il bacino fino a fare una linea dritta. | Auf der Seite, Ellbogen unter der Schulter. Heb die Hüfte, bis der Körper eine Linie bildet. | Sur le côté, coude sous l'épaule. Soulève le bassin pour former une ligne droite. | De lado, codo bajo el hombro. Levanta la cadera hasta formar una línea recta. |
| H13 | Wall sit | Back against a wall, slide down until your knees are bent. Hold, feet flat. | Schiena contro il muro, scendi finché le ginocchia sono piegate. Tieni, piedi a terra. | Rücken an die Wand, rutsch nach unten, bis die Knie gebeugt sind. Halten, Füße flach. | Dos contre un mur, descends jusqu'à plier les genoux. Tiens, pieds à plat. | Espalda contra la pared, baja hasta doblar las rodillas. Aguanta, pies planos. |
| H14 | Band ankle dorsiflexion | Sit with a band around your foot. Pull your toes toward you against it, then release. | Seduto, elastico attorno al piede. Tira la punta verso di te contro l'elastico, poi rilascia. | Im Sitzen ein Band um den Fuß. Zieh die Zehen gegen das Band zu dir, dann lösen. | Assis, un élastique autour du pied. Ramène les orteils vers toi contre l'élastique, puis relâche. | Sentado, con una banda en el pie. Lleva los dedos hacia ti contra la banda y suelta. |
| H15 | Heel and toe walk | Walk a few steps on your heels, then a few on your toes. Stay tall. | Fai qualche passo sui talloni, poi qualcuno sulle punte. Resta dritto. | Geh ein paar Schritte auf den Fersen, dann ein paar auf den Zehen. Bleib aufrecht. | Fais quelques pas sur les talons, puis quelques-uns sur les pointes. Reste droit. | Da unos pasos de talones y luego unos de puntas. Mantente erguido. |
| H16 | Lateral band walk | Band around your legs, knees soft. Step sideways, feet apart, without leaning. | Elastico attorno alle gambe, ginocchia morbide. Fai passi di lato, piedi larghi, senza inclinarti. | Band um die Beine, Knie locker. Geh seitwärts, Füße auseinander, ohne dich zu neigen. | Élastique autour des jambes, genoux souples. Fais des pas de côté, pieds écartés, sans pencher. | Banda alrededor de las piernas, rodillas sueltas. Da pasos laterales, pies separados, sin inclinarte. |
| H17 | Fire hydrant | On all fours, lift one bent knee out to the side. Keep your hips square. | A quattro zampe, solleva di lato un ginocchio piegato. Il bacino resta fermo. | Im Vierfüßlerstand ein gebeugtes Knie zur Seite heben. Das Becken bleibt gerade. | À quatre pattes, lève un genou plié sur le côté. Le bassin reste droit. | A cuatro patas, levanta una rodilla doblada hacia un lado. La cadera no se mueve. |
| H18 | Single-leg glute bridge | On your back, one knee bent, the other leg straight. Lift your hips, then lower slowly. | Sulla schiena, un ginocchio piegato, l'altra gamba tesa. Solleva il bacino, poi scendi piano. | Auf dem Rücken, ein Knie gebeugt, das andere Bein gestreckt. Heb die Hüfte, dann langsam senken. | Sur le dos, un genou plié, l'autre jambe tendue. Soulève le bassin, puis redescends lentement. | Boca arriba, una rodilla doblada y la otra pierna estirada. Sube la cadera y baja despacio. |

## Parte C — come si costruisce (2026-12-22, deciso dall'agente su delega)

Modello: il post della routine di stretching (`routine_posts.py`,
migrazione 0100) e quello della ricetta (0106): **un disegno senza corsa**
che porta i suoi dati in una colonna `jsonb` di `drawings`. Niente tabella
nuova e niente sport nuovo: reazioni, commenti, segnalazioni, blocchi e
«nascondi» valgono come per ogni disegno; non conta per gioco, sfide,
badge e totali del profilo (che partono dalle corse).

- **Migrazione `0131_prevention_posts.sql`**: `drawings.prevention jsonb`
  senza default + check `NOT VALID` (esclusiva con `run_id`,
  `sleep_night_id`, `plan`, `stretch_routine`, `recipe`; pubblicata;
  oggetto).
- **Dato**: `{"zone": shoulder|knee|lowerBack|ankle|hip, "minutes": 1–60,
  "exercises": [chiavi, 1–12, ^[A-Za-z0-9_]{1,40}$]}`. Le chiavi sono
  quelle dell'app (`prevention/zones.ts`): il server non le conosce una per
  una, controlla solo la forma. Nessun campo sul dolore o sulla salute.
- **Rotte** (`prevention_posts.py`, nuovo): `PUT /me/prevention-posts/{key}`
  (la prima volta crea e pubblica; rimandata, cambia solo riga e
  visibilità; 409 se la chiave è di un altro post), `GET` e `DELETE` lo
  stesso indirizzo. Visibilità come gli altri post senza corsa:
  `everyone` o `followers` (l'app nella parte D manda quella dei post
  dell'utente; con «Solo io» non pubblica).
- **Lettura**: `source = "prevention"` e campo `prevention` nel disegno
  (`drawings.py`); tipo di lettura nuovo `prevention` in `reads.py` /
  `fixtures/reads.json`: un'app che non lo dichiara non riceve questi post
  (quindi le app di oggi non li vedono come post vuoti).
- **File esistenti da toccare (a turno)**: `services/api/shaperoute_api/`
  `app.py` (2 righe), `drawings.py` (~8), `photo_posts.py` (2),
  `reads.py` (~10), `tests/test_reads.py`; `packages/shared-types/`
  `src/index.ts`, `fixtures/reads.json`. `schemas.py` non si tocca.
- **File nuovi**: la migrazione, `prevention_posts.py`,
  `tests/test_prevention_posts.py`, `shared-types/src/preventionPosts.ts`,
  `fixtures/prevention-post-request.json`, `my-prevention-post.json`,
  `test/preventionPosts.test.ts`.
- **Docs** (ramo docs): `API.md` «Prevention posts», `DATABASE.md`,
  precisazione ad ADR-0481.
- Passo sul server (migrazione 0131) col sì dell'utente, chiesto dal
  Coordinatore; finché l'app non manda niente (parte D, spenta) le rotte
  restano inusate.

## Parte D — come si costruisce (2026-12-23, deciso dall'agente su delega)

L'utente: «vai avanti con la parte D» (2026-12-23). Ramo
`feat/TASK-634-d-prevention-post-app` da main (worktree
`/Volumes/T9/Progetti/tmp/task634/d`), PR in bozza, tutto dietro
`PREVENTION_ON = false`. Il contratto sta in #2421: la CI della parte D
gira solo dopo «#2421 in main» e un merge.

Modello: il post della routine di stretching (`api/routinePosts.ts`,
`feed/RoutinePostFlow.tsx`: il post si tiene sul telefono e parte quando
c'è rete) e i ganci della ricetta nel Feed (TASK-564 C2).

- **Fine routine** (`prevention/PreventionDone.tsx`, nuovo): quando la
  routine è finita, titolo P1 «Routine done», riga zona · minuti,
  interruttore «Post to Feed» **acceso di partenza**, P2 sotto, «Done».
  Con l'interruttore spento non parte niente e resta «Fatta oggi» sul
  telefono, come nella parte B.
- **Quando si offre il post**: solo se **tutti** gli esercizi della
  routine sono stati tenuti fino in fondo. `StretchDone` dice quanti, non
  quali: con uno «Skip» non si sa cosa scrivere nel post, e il post
  direbbe esercizi non fatti. Con uno «Skip» la routine conta per «Fatta N
  giorni fa» ma non si pubblica.
- **Dato mandato**: zona, minuti (tempo vero meno le pause, arrotondato,
  1–60), chiavi dei sei esercizi nell'ordine. Visibilità: quella dei post
  dell'utente; con «Solo io» non pubblica (l'interruttore non si mostra).
- **Senza rete o senza account**: il post aspetta sul telefono e parte
  alla prima occasione (file di proprietà dell'account →
  `account/phoneOwners.ts`, a turno); nessun testo nuovo: gli errori usano
  le frasi che ci sono già.
- **Nel Feed, nel profilo, in un messaggio**: tessera
  `feed/PreventionPost.tsx` con la riga P3 e l'elenco degli esercizi coi
  nomi già tradotti; una chiave che l'app non conosce si salta senza
  cadere (nota 1 della revisione di C), con la sua prova.
- **Lettura**: `prevention` in `api/reads.ts` e in `this_app` di
  `fixtures/reads.json`.
- **Privacy**: P4 in `about/content/{en,it,de,fr,es}.ts` e sul sito, a
  «privacy tuo».
- **Testi**: solo P1, P2, P3 (approvati il 2026-12-21 nelle cinque
  lingue); blocco i18n dopo `// end of TASK-634 B`.
- **File esistenti da toccare (a turno, chiesti al Coordinatore)**:
  `feed/FeedPost.tsx`, `social/DrawingCard.tsx`, `social/DrawingsGrid.tsx`,
  `messages/messagePost.ts`, `api/reads.ts`, `fixtures/reads.json`,
  `account/phoneOwners.ts`, `prevention/PreventionPage.tsx`, le quattro
  tabelle i18n, le cinque pagine della privacy.
- **Non in D**: limite di frequenza sul PUT (come routine e ricette, non
  c'è); le figure (stile unico, TASK-677); l'accensione (parte E).

## Criteri di accettazione (parte 0)

- [x] D6 e D7 hanno la risposta dell'utente scritta in tabella.
- [x] ADR-0481 è in «Voci nuove» di `docs/DECISIONS.md` con la sua riga
      nell'«Indice».
- [ ] La lista dei file della parte A è stata mandata al Coordinatore.

## File toccati

Parte 0: `docs/tasks/TASK-634.md` (nuovo); a chiusura, la voce ADR-0481 in
`docs/DECISIONS.md` e la riga in `docs/INDEX.md`.

Parti A–E: lista da mandare al Coordinatore prima del codice. Condivisi
della palestra: `gym/catalog.ts`, `gym/moves.ts`, `gym/muscles.ts`,
`gym/guides/*.ts`, `services/api/shaperoute_api/gym_catalog.py`,
`packages/shared-types/fixtures/gym-exercises.json`.

«Turno catalogo» (Coordinatore, 2026-12-21): questi file si toccano uno
alla volta, il turno si chiede quando la parte A è pronta. TASK-636 (scheda
dell'esercizio più ricca + quattro esercizi di spalle ai cavi) lavora sugli
stessi file; le due rotazioni della spalla restano di TASK-634.

## Fuori scope

- Programmi di riabilitazione dopo un infortunio, diagnosi, domande sul
  dolore: non è un'app medica.
- Routine di prevenzione create o modificate dall'utente (si vedrà dopo la
  prima versione).
- Promemoria e notifiche per le routine.
- Il Coach che propone una routine di prevenzione (TASK-491).

## Dove si riparte

**Stato al 2026-12-25, sera.** Tutto spento, anche nell'app di prova.
Si aspetta il passo 54 sul server (sì dell'utente nella sessione del
Coordinatore).

| Pezzo | PR / ramo | Testa | Stato |
|---|---|---|---|
| A palestra (rotazioni) | #2403 | la tiene allineata il Coordinatore | la unisce lui subito prima del passo 54 |
| B sezione | #2407 | in main | spenta |
| C server | #2421 | in main (a0b37dd3) | va sul server col passo 54 (migrazione 0131) |
| D post nell'app | #2490 (bozza) | 19b08966 | CI verde, senza conflitti; «Share» nascosto sul post |
| Privacy P4 | #2494 | in main | sul sito alla prossima copia del Coordinatore |
| E accensione | #2495 (bozza) | 5cc786e1 | CI verde, senza conflitti; ultima della catena, contiene #2490 |
| Copia per le foto | `local/TASK-634-shots` (solo locale, mai spinta) | 6a75c5d5 | vecchia: prima delle foto si rifà da #2495 + #2403 |

**Scelta dell'utente (2026-12-25): «Dopo il passo 54»** — «Prevenzione» si
accende nell'app di prova solo dopo il passo 54, così prova tutto insieme,
post compreso. Scartato: accenderla subito con «Post to Feed» nascosto.
**Perché**: prima del passo il server risponde 404 (`http_error`) a
`PUT /me/prevention-posts/{key}`; `worthAgain` non lo ritenta, quindi il
post resta sul telefono segnato `refused`: non arriva nemmeno dopo il
passo, e nessun avviso lo dice. Non è il sì all'accensione per tutti né a
un OTA.

Passi che restano, nell'ordine:
1. **Passo 54 sul server** (Coordinatore, sì dell'utente). Poi i documenti
   di C (`API.md`, `DATABASE.md`, precisazione ad ADR-0481).
2. **App di prova, dopo il passo 54 e al messaggio del Coordinatore**: in
   #2490 `PREVENTION_ON = isPreview()` (`updates/channel.ts`) e la sua riga
   in `updates/previewOnly.test.ts`; un merge di main se serve; «#2490
   pronta <sha>». Per tutti resta spenta.
3. **«simulatore tuo»** (in coda dopo 676 P, golf e 690 A): foto sulla
   copia locale, con l'API propria sulla propria porta — routine intera
   («Routine done» con l'interruttore), routine con uno «Skip» (nessuna
   schermata finale, zona «Fatta oggi»), il post nel Feed, una con testo
   grande; chiaro e scuro. Foto all'utente.
4. **Sì dell'utente all'accensione** → un merge di main in #2495, caselle
   spuntate, «#2495 pronta <sha>»; OTA col suo sì nella sessione del
   Coordinatore; prova sul telefono.
5. Dopo: figure nello stile unico (TASK-677) con una PR di solo disegno;
   il ramo `feat/TASK-634-figure-full` (97a77fab) resta come materiale.
   Idea non decisa: sorgente `prevention` nel contratto dei messaggi.
6. Chiusura: riga in `docs/archive/COMPLETATI.md`, voce fuori da
   `STATUS.md`, task file a `Done`.

*(2026-12-23)*

**A**: PR #2403 (`feat/TASK-634-a-shoulder-rotations`), verde a 81a7ee72,
«pronta» mandata; il Coordinatore la unisce subito prima del passo 54. Le
due rotazioni in Palestra sono state fotografate (12-22): si leggono bene.

**B**: PR #2407 in bozza (`feat/TASK-634-b-prevention-section`, worktree
`/Volumes/T9/Progetti/tmp/task634/b`). Tutto il codice c'è, interruttore
spento. Spinto: 87cab203 (in conflitto con main sulle code i18n: aspetta
«tocca a te» del Coordinatore, un solo merge di main). **In locale, non
spinto: e3dd5888** — le tre figure a terra ridisegnate dopo le foto del
12-22 e il «migliora un po' l'animazione» dell'utente: Y-T-W e conchiglia
viste dall'alto (`YTW_ABOVE`, `CLAMSHELL_ABOVE` come `front`), dead bug con
due braccia e due gambe distinte. Viste solo in uno schizzo
(`out/TASK-634/shots/07-…`): servono foto nuove dal simulatore (turno dal
Coordinatore; `Harness634.tsx` nella stessa cartella, da rimettere in un
worktree usa e getta), poi il sì dell'utente → «pronta». Non fotografate:
la riga in «Workouts» e il fondo della pagina con la riga del medico.
La chiave «Start» del blocco 1 non è usata (esisteva già con un altro
testo; il riquadro è il pulsante).

**B, figure — deciso 2026-12-23**: l'utente ha prima scelto qui uno stile
«pieno» (schizzo 08), poi nella sessione Pilates ha scelto uno **stile
unico** per palestra, stretching, yoga e «Prevenzione» («Sì, stile unico»,
riferito dal Coordinatore): TASK-677 / ADR-0493 prende il posto di
`look: "full"`. Quindi:
- #2407 entra **com'è, spenta**, con le figure a bastoncino (testa
  bce822e4: main unito dopo #2419, blocco i18n dopo `// end of TASK-630`,
  le tre pose a terra ridisegnate). Niente in `stretch/`.
- Lo stile «pieno» è fuori dalla PR; resta solo nel ramo locale
  `keep/TASK-634-full-look` (97a77fab), come riferimento per 677.
- **Movimenti e disegno sono separati**: pose e movimenti stanno in
  `prevention/posesPrevention.ts` (angoli) ed `exercisesPrevention.ts`;
  `figureBody.tsx` conteneva solo il disegno (spessori, giallo, sagoma,
  tappetino) più una regola derivata dai movimenti: «lavora» ciò che il
  movimento sposta di almeno 14°. Niente da districare.
- Dopo che 676/677 hanno provato il disegno comune: una PR piccola che
  cambia solo il disegno delle figure di «Prevenzione»; poi foto
  all'utente (chiaro e scuro) e accensione col suo sì.
- La precisazione «ADR-0485 (TASK-634)» in `DECISIONS.md` sul giallo
  vale solo se lo stile unico la riprende: lo decide ADR-0493.

**C**: PR #2421 in bozza (`feat/TASK-634-c-prevention-posts`, worktree
`/Volumes/T9/Progetti/tmp/task634/c`, testa bf8c565a con main unito dopo
#2353). Revisione indipendente: 0 bloccanti; fatti il docstring sul totale
del profilo (lo conta qualunque cosa l'app dica di leggere, come per le
ricette) con la sua prova, `lock_timeout` nella 0131, prove su moderazione,
schede del feed, profilo, niente link pubblico (53 prove). Poi: «#2421
pronta <sha>» al verde → il Coordinatore la unisce con #2403 prima del
passo 54 → docs (`API.md`, `DATABASE.md`, precisazione ad ADR-0481) →
passo sul server col sì dell'utente.

**D (2026-12-23)**: PR #2490 in bozza
(`feat/TASK-634-d-prevention-post-app`, worktree
`/Volumes/T9/Progetti/tmp/task634/d`, testa 207d98a7), costruita sopra la
punta di #2421 + main: finché #2421 non è in main il diff mostra anche i
suoi file. Fatto: client e coda sul telefono, «Routine done» con
l'interruttore acceso di partenza, tessera in Feed / post / griglia del
profilo, `prevention` in `reads.ts` e `this_app`, tre chiavi i18n.
`phoneOwners.ts` NON serve (la coda porta il proprietario in ogni voce,
come quelle di routine e piani). Lasciato fuori: riga nel messaggio (il
contratto della tessera dei messaggi non ha la sorgente `prevention`),
privacy P4 (PR sua a «privacy tuo»), limite sul PUT. Poi: dopo «#2421 in
main» un merge di main → CI → «pronta»; mai vista su un dispositivo.

**Privacy (2026-12-23)**: PR #2494 (`docs/TASK-634-privacy-prevention`,
905519f7): P4 nelle cinque lingue dopo il paragrafo delle routine di
stretching, sito rigenerato, data invariata, 23 dicembre. «Pronta» al verde.

**E (2026-12-23)**: l'utente ha scritto «vai avanti con la parte E». PR
#2495 in bozza (`feat/TASK-634-e-switch-on`, 98f53a99, sopra #2490):
una riga, `PREVENTION_ON = true`, e le prove. **Ultima della catena**,
con cinque caselle nel corpo: passo 54 + #2421 e #2403 in main; #2490 in
main; privacy viva (#2494); foto viste dall'utente (routine intera e con
uno «Skip», chiaro e scuro); sì dell'utente e OTA. Aperta con l'utente la
scelta: accendere con le figure di oggi o aspettare lo stile unico (677).
**Scelta dell'utente (2026-12-23): «Sì, figure di oggi»** — si accende con
le figure a bastoncino di oggi, senza aspettare 677; il disegno cambia
quando lo stile unico arriva. Vale per le figure, non è il sì
all'accensione né all'OTA.

**D, da chiudere prima dell'accensione (Coordinatore, 2026-12-23)**:
1. *Post di «Prevenzione» mandato in un messaggio.* Oggi: il server
   (`messages.py`) mette `source` solo per piano, routine e ricetta; per
   questo post la tessera arriva senza sorgente, senza nome, senza linea:
   chi lo riceve — app nuova o vecchia — vede una tessera quasi vuota,
   solo «by {user}», come una corsa senza titolo e senza disegno; aprendola
   l'app nuova mostra il post giusto, la vecchia no (non lo legge). E in
   `feed/PostActions.tsx` «Share» oggi si mostra anche su questo post.
   **Proposta**: in #2490, prima dell'accensione, «Share» non si mostra sul
   post di «Prevenzione» (una condizione in `PostActions.tsx`, come per i
   post di sole foto e le notti di sonno; file da chiedere a turno), con la
   sua prova. Aggiungere la sorgente al contratto dei messaggi è un lavoro
   di server a parte, solo se l'utente vuole poterlo mandare.
2. *Chi salta un esercizio.* Oggi con uno «Skip» non compare nessuna
   schermata «Routine done»: si torna alla pagina, la zona dice «Fatta
   oggi», niente spiega che manca il post. Va tenuto così (positivo,
   nessun «non puoi pubblicare»), e mostrato all'utente nelle foto prima
   dell'accensione: una routine intera e una con uno «Skip».

**D — note dalla revisione di C, da fare lì**: (1) una chiave di esercizio
che l'app non conosce si disegna senza cadere (nome di riserva), con una
prova; (2) il PUT non ha limite di frequenza: valutare se serve; (3) prove
lasciate: notifica di reazione verso un'app che non dice `prevention`, e
invio del post in un messaggio; (4) `prevention` in `this_app` di
`reads.json` e riga privacy P4 (a turno).

## Esito

*(a fine task)*
