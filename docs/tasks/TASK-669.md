# TASK-669 — La palestra condivisa come il post di MuW: immagine «Post» e «Story», video animato

**Stato**: In corso · parte 0 chiusa il 2026-12-22 (le scelte e i testi
approvati dall'utente, qui sotto; la 8 e la 9 sono arrivate dalla parte
A1); A1 = PR #2450 «pronta» il 2026-12-23 (94f9737c, spenta, il merge è
del Coordinatore); poi la lista di A2 e le foto di A3
**Fase**: 5 · **Filone**: Allenamento, chiesto direttamente dall'utente il
2026-12-22
**Branch**: `docs/TASK-669-part-0` (spinto senza PR, nel lotto del
Coordinatore); il codice in `feat/TASK-669-a1-gym-share-card`, poi una PR
per parte
**ADR**: ADR-0487 · numeri dal Coordinatore (fork 7) il 2026-12-22
**Dimensione**: M (parte A) + M (parte B) · **Migrazione**: nessuna ·
**Server, motore, nativo, privacy**: nessuno · **Esce con**: un OTA per
accensione
**Dipende da**: niente per A1; il rinnovo grafico di TASK-666 (ADR-0485)
si segue dai token, senza aspettarlo

## Obiettivo

Chi condivide un proprio allenamento in palestra manda fuori da MuW la
scheda che si vede nel Feed, come immagine per un post o una storia di
Instagram, e un video animato. Non più il solo riquadro giallo.

## Le parole dell'utente (2026-12-22)

«Quando condivido un mio post ad esempio della palestra non è bellissimo
diciamo, dev'essere come da post di MuW, non un poster giallo e basta;
vorrei metterlo su Instagram con tutte le varie animazioni».

## Cosa c'è oggi (letto su `origin/main` fb6b331f, 2026-12-22)

- `share/SharePost.tsx`: un'attività senza traccia (palestra, piscina,
  partita) condivide il suo riquadro e basta. `formatsOf({ tileOnly })` in
  `share/editor/shareEditor.ts` non dà né formati né strumenti.
- `gym/GymSharePicture.tsx` disegna `GymTile`: il riquadro giallo di
  TASK-385 D («Prima foto, se no riquadro», 2026-11-04) con il manubrio,
  «Gym», il tempo, le kcal e gli esercizi principali, in 9:16
  (`POST_RATIO`). Chiede gli esercizi all'API come proprietario.
- TASK-620 (ADR-0474) ha rifatto la scheda del Feed
  (`gym/GymFeedSummary.tsx`): i muscoli allenati, tempo, energia, chili
  sollevati e battito in numeri grandi, i livelli nuovi sul giallo, ogni
  esercizio con il suo omino e le serie, la migliore segnata. Ha lasciato
  fuori l'immagine condivisa, «eventualmente un task a parte»: è questo.
- Una corsa ha quattro formati («Poster», «Photo», «Sticker», «Video»).
  Il video nasce in `share/RunVideo.tsx`: una pagina nascosta
  (`share/videoPage.ts`) disegna i fotogrammi di una `VideoScene`
  (`share/videoScene.ts`: 1080 × 1920, 30 fps, 12 s) e l'app li mette in
  un MP4, che esce dal foglio di condivisione del telefono.
- Un video senza corsa esiste già: `stretch/routineVideo.ts` (TASK-520 F,
  ADR-0415) costruisce una `VideoScene` con le sole operazioni `line`,
  `dot`, `rect` e `text`, senza toccare la pagina e senza niente di
  nativo.
- La musica del video: dieci brani fatti da MuW (`tools/video_music.py`,
  TASK-301, ADR-0262, la scelta dell'utente «Originale, fatta da noi»),
  di 12 s ciascuno. Nessuna licenza di terzi, nessun Content ID che tolga
  l'audio su Instagram.
- Il corpo coi muscoli è fatto di blocchi arrotondati (`MUSCLE_ZONES` in
  `gym/MuscleMap.tsx`, TASK-619), alcuni girati di qualche grado.
- «Show exercises» (`gym/ShowExercises.tsx`, TASK-385 D, «Visibili,
  nascondibili»): il proprietario può nascondere gli esercizi del post.
- Nessun task, ADR o PR sulla condivisione della palestra oltre a questi
  (controllo del 2026-12-22).

## Paletti

- **Niente che il post non mostra** (dal Coordinatore, 2026-12-22):
  l'immagine e il video non mostrano dati che il post non mostra a chi lo
  guarda. Con gli esercizi nascosti restano i numeri (scelta 3).
- **Solo il proprio allenamento**: l'allenamento di un altro membro non
  esce da MuW come immagine o video (TASK-355, la scelta dell'utente).
- **Sul telefono**: l'immagine e il video si fanno sul telefono ed escono
  solo dal foglio di condivisione, con «Share». Niente di nuovo al server.
- **Colori e caratteri solo da `src/theme/tokens.ts`**: la scheda segue il
  rinnovo grafico di TASK-666 senza un secondo stile.
- **Musica**: solo i dieci brani di TASK-301.

## Le scelte dell'utente (parte 0, una alla volta)

1. **La direzione.** Proposta: in due parti. A, l'immagine condivisa è la
   scheda del Feed (nome, titolo, prima foto se c'è, corpo coi muscoli
   allenati, esercizi con la serie migliore, numeri, logo), fondo scuro e
   giallo solo come accento, in 4:5 per il post e 9:16 per le Storie. B,
   un video animato in 9:16 (i numeri che salgono, i muscoli che si
   accendono uno alla volta, gli esercizi che entrano in fila, la musica
   del video della corsa). Solo la palestra adesso; piscina e partite
   dopo, con lo stesso stampo. **Risposta (2026-12-22): «Sì, così».**
   Scartata: solo l'immagine.
2. **Il bozzetto.** `out/TASK-669/proposta.html` nel checkout principale:
   il riquadro di oggi, «Post» 4:5, «Story» 9:16 con la foto, il video di
   10 s che si ripete. Fondo scuro, giallo come accento, i quattro
   numeri colorati, «New level» sul giallo, gli esercizi con la serie
   migliore, il cuore del logo che si disegna in apertura e in chiusura.
   **Risposta (2026-12-22): «Sì, questa».**
3. **Esercizi nascosti.** Proposta: come il post. Con «Show exercises»
   spento chi guarda il post vede solo il tempo e il battito (niente
   muscoli, esercizi, chili né kcal: `feed/postEnergy.ts`,
   `GymFeedSummary`); l'immagine e il video fanno lo stesso, una scheda
   più corta col manubrio al posto del corpo. **Risposta (2026-12-22):
   «Sì, come il post».** Scartata: mostrare tutto perché condivide il
   proprietario (un allenamento nascosto in MuW finirebbe in chiaro su
   Instagram).
4. **La foto.** Proposta: in alto nella «Story» la prima foto del post;
   con «Change photo» se ne sceglie un'altra dal telefono, come nel
   formato «Photo» di una corsa, e quella resta sul telefono. Senza foto
   nel post la «Story» è la scheda da sola, e lo stesso tasto ne aggiunge
   una. Il «Post» 4:5 e il video senza foto. **Risposta (2026-12-22):
   «Sì, così».** Scartata: la foto anche nel video, come sfondo
   dell'apertura (la pagina del video non sa mostrare una foto: parte B
   più lunga, e si tocca anche il video della corsa).
5. **La durata del video e la musica.** Proposta: 12 s come il video
   della corsa, non i 10 del bozzetto, con la stessa scelta della musica
   (i dieci brani, o nessuna): i brani sono lunghi 12 s e entrano interi;
   i due secondi in più vanno ai numeri e alla chiusura col logo.
   **Risposta (2026-12-22): «Sì, 12 secondi».** Scartata: 10 s, coi
   brani accorciati o sfumati uno per uno.
6. **Il riquadro giallo.** Non è una domanda: l'ha detto l'utente («non
   un poster giallo e basta») e il bozzetto approvato non lo ha. Sparisce
   dalla condivisione della palestra; nel Feed resta dove c'è oggi.
7. **I testi nuovi.** Proposta: due soli, i nomi dei formati, con le
   parole che Instagram usa in ogni lingua. Il video si chiama «Video»,
   che c'è già.

   | Inglese | Italiano | Tedesco | Francese | Spagnolo |
   |---|---|---|---|---|
   | Post | Post | Beitrag | Publication | Publicación |
   | Story | Storia | Story | Story | Historia |

   Tutto il resto c'è già nell'app e si riusa: «Share», «Video»,
   «Time», «Energy», «Lifted», «Avg heart rate»,
   «+ {n} more», «Change photo», «Add photo», «Music», «None». La riga
   «Made with MuW» del bozzetto si toglie: in fondo resta `getmuw.app`
   col logo, uguale in ogni lingua; sotto il battito «Avg heart rate»
   come nel Feed, non «Heart». **Risposta (2026-12-22): «Sì, approvo».**

8. **«New level».** Arrivata dalla parte A1: il bozzetto della scelta 2
   ha la targhetta gialla «New level», ma lo stesso giorno l'utente l'ha
   tolta dal post della palestra (TASK-620 C, #2418 in `main` a9b561c3:
   «non mi piace vedere i nuovi livelli, toglili dal post»), dopo che
   questo file era stato scritto su fb6b331f. Proposta: toglierla anche
   dalla scheda e dal video, come dal post. **Risposta (2026-12-22):
   «Sì, toglilo».** Scartata: tenerla (una richiesta in più all'API, e la
   scheda mostrerebbe una cosa che il post non mostra).

9. **I colori dei dati.** Arrivata dalla parte A1 (2026-12-23): la scheda
   costruita (#2450) prende i colori dei dati dal Feed, mentre il
   bozzetto della scelta 2 su tre punti non lo seguiva: muscoli allenati
   gialli (nel Feed rosa, token `muscle`), tempo bianco (nel Feed
   arancione, `readiness.easy`), chili gialli (nel Feed verdi,
   `readiness.train`). Energia e battito sono uguali nei due. Proposta:
   tenere i colori del Feed, così il post e l'immagine condivisa restano
   uguali («come da post di MuW»). **Risposta (2026-12-23): «Sì, come il
   Feed».** Scartata: i colori del bozzetto (la scheda sarebbe diversa
   dal post, e lo stesso cambio andrebbe valutato nel Feed con la
   sessione di TASK-666). Il bozzetto ha ora in alto un selettore fra i
   due aspetti, e parte da quello del Feed. Letta dall'agente: vale anche
   per il video della parte B, che è la stessa scheda che si costruisce;
   se la scena non può tenere questi colori, lo si dice all'utente prima.

Le domande della parte 0 sono finite il 2026-12-22; la 8 e la 9 correggono
il bozzetto della 2, ciascuna su un solo punto.

## Le parti

Ogni parte è una PR, e la sua lista dei file va al Coordinatore prima del
codice. I percorsi sono sotto `apps/mobile/src/`.

- **A1 — la scheda, spenta.** I formati «Post» (4:5, 1080 × 1350) e
  «Story» (9:16, 1080 × 1920) per la palestra nella pagina di
  condivisione, la scheda sulla tavolozza scura, la scheda corta con gli
  esercizi nascosti. Senza foto. Dietro `GYM_SHARE_CARD_ON` spento:
  spento, la condivisione è quella di oggi.
  - nuovi: `gym/gymShareOn.ts`, `gym/gymShareModel.ts` (cosa mostra la
    scheda, sole funzioni; nella lista era `gymShareCard.ts`, vedi la
    decisione 15) e `gym/gymShareModel.test.ts`,
    `gym/GymShareCard.tsx` e `gym/GymShareCard.test.tsx`,
    `share/SharePostGym.test.tsx`;
  - esistenti: `gym/GymSharePicture.tsx`, `share/SharePost.tsx`,
    `share/editor/shareEditor.ts`, `share/editor/shareEditor.test.ts`, e
    al turno dei testi `i18n/it.ts`, `i18n/de.ts`, `i18n/fr.ts`,
    `i18n/es.ts` (due chiavi).
  - **stato (2026-12-23)**: PR #2450, due commit (65aa8672 la scheda,
    94f9737c i due testi nelle quattro tabelle al turno dei testi), CI
    verde, «#2450 pronta 94f9737c» mandato al Coordinatore, che fa il
    merge. Interruttore spento. Nessuna prova sul simulatore: è di A3.
- **A2 — la foto nella «Story».** La prima foto del post in alto,
  «Change photo» e «Add photo» dal telefono.
  - nuovi: `gym/gymSharePhoto.ts` (da dove viene la prima foto) e
    `gym/gymSharePhoto.test.ts`;
  - esistenti: `gym/GymShareCard.tsx`, `gym/GymSharePicture.tsx`,
    `share/SharePost.tsx`, `share/editor/shareEditor.ts` e le loro prove;
  - in sola lettura: `social/drawingPhotos.ts`,
    `social/pickDrawingPhoto.ts`.
- **A3 — le foto dell'app e l'accensione.** Le foto delle schermate col
  turno del simulatore dal Coordinatore, il sì dell'utente, poi
  `gym/gymShareOn.ts` acceso e l'OTA del Coordinatore. Da guardare nelle
  foto: la nitidezza dell'immagine su uno schermo a 2 pixel per punto e
  su Android (lì la scheda è scalata dentro la foto, decisione 14) e
  quante righe di esercizi stanno su «Post» (decisione 11). I colori no:
  sono decisi (scelta 9).
- **B1 — la scena del video, spenta.** Un file nuovo di sole funzioni,
  `gym/gymVideo.ts` con `gym/gymVideo.test.ts`: la `VideoScene` di 12 s
  (apertura col cuore e il titolo, i muscoli che si accendono, i numeri
  che salgono, gli esercizi in fila, la chiusura col logo), con e senza
  esercizi.
- **B2 — «Video» nella pagina.** Il formato «Video» per la palestra con
  la scelta della musica, dietro `GYM_SHARE_VIDEO_ON` spento:
  `share/SharePost.tsx`, `share/editor/shareEditor.ts`,
  `gym/gymShareOn.ts` e le loro prove. `share/RunVideo.tsx` e
  `share/videoPage.ts` restano come sono, se «Da verificare» regge.
- **B3 — la prova sul telefono e l'accensione.** Il video sull'iPhone
  dell'utente (Instagram lo accetta), il suo sì, l'accensione e l'OTA.

## Da verificare (tecnico, nella parte che lo tocca)

- A2: la pagina di condivisione ha la chiave dell'allenamento
  (`run.key`) e, dal Feed, `run.drawingId`, non le foto del post.
  `photosOnPhone` di `social/drawingPhotos.ts` dà quelle rimaste sul
  telefono; per le altre serve la foto del post.
- A1: l'immagine a 1080 px di larghezza con `react-native-view-shot`, in
  4:5 e in 9:16, anche su uno schermo stretto.
- B1: `rect` di `VideoOp` non ha un angolo. I blocchi girati dei muscoli
  si disegnano con `line` spesse a estremi tondi, come gli arti dello
  stretching; se non basta serve un'operazione nuova nella pagina, e la
  parte lo dice al Coordinatore prima di toccarla.
- B1: `VideoColors` non ha il rosso dell'energia né il rosa del battito.
  O ruoli nuovi, o nel video i numeri in bianco e giallo: nel secondo
  caso è una differenza dal bozzetto, da dire all'utente.
- B1: gli omini degli esercizi sono View (`gym/ExerciseFigure.tsx`). Nel
  video si ridisegnano dai numeri di `gym/moves.ts`, o le righe restano
  senza omino.

## Fuori scope

- Piscina e partite: dopo, con lo stesso stampo (scelta 1).
- La scheda del Feed e la pagina del post (TASK-620).
- Un video dell'allenamento pubblicato nel Feed (TASK-336).
- L'allenamento di un altro membro (TASK-355).
- Brani nuovi o musica di terzi.

## Criteri di accettazione

Parte A (l'immagine):

- [ ] Con `GYM_SHARE_CARD_ON` spento la condivisione della palestra è
      quella di oggi, e nessuna prova esistente cambia.
- [ ] Acceso, la pagina di condivisione di un proprio allenamento in
      palestra mostra in alto «Post» e «Story», e sotto la scheda: nome,
      giorno, titolo, corpo coi muscoli allenati, tempo, energia, chili,
      battito, gli esercizi con la serie migliore segnata, «+ n more»,
      `getmuw.app` col logo. Nessun «New level» (scelta 8).
- [ ] «Share» manda al foglio del telefono un PNG di 1080 × 1350 da
      «Post» e di 1080 × 1920 da «Story».
- [ ] Con «Show exercises» spento la scheda mostra solo tempo e battito,
      col manubrio al posto del corpo: nessun esercizio, muscolo, chilo
      o kcal.
- [ ] La scheda è la stessa col telefono in chiaro e in scuro.
- [ ] Nella «Story» c'è la prima foto del post; «Change photo» ne mette
      un'altra dal telefono, che non va al server; senza foto la scheda
      da sola, con «Add photo».
- [ ] Gli altri sport senza traccia, la piscina e le partite condividono
      come oggi; l'allenamento di un altro membro non ha i formati.
- [ ] I due testi nuovi nelle cinque lingue come approvati; le guardie del
      tema e dei testi verdi.

Parte B (il video):

- [ ] «Video» fa un MP4 di 1080 × 1920 e 12 s: apertura, muscoli, numeri,
      esercizi, chiusura; con la musica scelta o senza.
- [ ] Con «Show exercises» spento il video mostra solo tempo e battito.
- [ ] Il video della corsa e quello dello stretching escono come prima: le
      loro prove non cambiano.
- [ ] Instagram accetta il video (prova dell'utente sull'iPhone).

## Decise dall'agente su delega dell'utente (tecniche)

Vanno qui e nell'ADR-0487.

1. **Un solo stile con il rinnovo grafico** (accordo con la sessione di
   TASK-666, 2026-12-22; i nomi controllati su `origin/main` fb6b331f):
   - la scheda è **sempre sulla tavolozza scura**, anche col telefono in
     chiaro, come i video («the video is for whoever watches it»): i
     colori da `NIGHT` di `share/videoStyle.ts`, non da `color`, che
     segue il tono del telefono;
   - il giallo da `NIGHT.accent`, il segno sopra da `NIGHT.onAccent`;
     `NIGHT.section.*` no, resta dei colori vecchi finché l'interruttore
     di TASK-666 è spento;
   - i **colori dei dati restano**: `readiness.*` ed `energy` come in
     `GymFeedSummary.tsx`, letti da `NIGHT`. ADR-0485 cambia solo i
     colori di sezione. Numeri gialli e bianchi sarebbero una scelta di
     prodotto nuova, e il bozzetto approvato li ha colorati;
   - i caratteri da `font` di `theme/tokens.ts` con lo spread
     (`...font.title`, `...font.display`), senza riscrivere `fontWeight`:
     all'accensione del rinnovo passano da soli al grassetto;
   - l'alone giallo in cima, se resta, con `tintOver` (`ui/tint.ts`) e
     `HERO_HALO_SHARE` (`ui/HeroCard.tsx`), le stesse della scheda
     dell'app: non è un token, la sessione di TASK-666 avvisa se cambia;
   - le prove confrontano coi token (`NIGHT.accent`,
     `font.title.fontWeight`), mai con valori scritti a mano.
2. `gym/GymFeedSummary.tsx` non entra nei «File toccati» di questo task:
   la scheda condivisa è un file nuovo. Se cambia, lo si dice alla
   sessione di TASK-666 prima della sua lista della parte C. Per questo
   la #2418 (TASK-620 C) non è una dipendenza.
3. **Solo la palestra**: i formati nuovi valgono per `GYM.activity`. Gli
   altri sport di `TRACKLESS_ACTIVITIES`, la piscina e le partite tengono
   il loro riquadro.
4. **Due interruttori** in `gym/gymShareOn.ts`, spenti:
   `GYM_SHARE_CARD_ON` per l'immagine e `GYM_SHARE_VIDEO_ON` per il
   video. Spento vuol dire la condivisione di oggi.
5. Il nome del formato «Post» si scrive `t("Post@@format")`
   (`CONTEXT_MARK` di `i18n/translate.ts`): la chiave `Post` c'è già ed è
   il verbo («Pubblica»).
6. La parte A in due PR: prima la scheda (A1), poi la foto (A2), che deve
   sapere da dove viene la prima foto del post.
7. La scheda disegna gli omini degli esercizi fermi: è un'immagine.
8. Il video è una `VideoScene` fatta in un file di sole funzioni, come
   `stretch/routineVideo.ts`, e dura `VIDEO_SECONDS` (12 s): la pagina
   nascosta e il video della corsa non si toccano.

Dalla parte A1 (PR #2450, 2026-12-23), prese dalla sessione che l'ha
scritta:

9. **Mai più del post**: il battito è sulla scheda solo quando chi l'ha
   fatto lo mostra nel post (`heart_shown`); finché l'API non ha detto
   cosa mostra il post (caricamento, senza rete) la scheda ha il tempo
   soltanto.
10. **L'energia** è il numero del proprietario come glielo dà il Feed
    (`gymPostEnergy`): dal battito quando il corpo lo permette, se no
    dalle serie.
11. **Una riga per esercizio** (il Feed elenca ogni serie): il numero di
    serie e la serie migliore, segnata come nel Feed (non quando la serie
    è una sola). Tre esercizi su «Post», cinque su «Story», poi
    «+ n more». Il bozzetto, tolto «New level», ne mostra quattro su
    «Post»: si guarda nelle foto di A3.
12. **Il titolo** è quello del post; senza titolo la scheda dice «Gym».
    Il «Run» generico che «My activities» passa a un allenamento senza
    titolo né luogo non si mostra.
13. **Immagine fissa**: le parole non crescono con la dimensione del
    testo del telefono.
14. **La misura della foto sta nel layout**: la View fotografata è stesa
    a `1080 / PixelRatio` punti in `gym/GymSharePicture.tsx`, la scheda è
    disegnata larga 360 pt e scalata (scala 1 con tre pixel per punto).
    Esce 1080 × 1350 e 1080 × 1920 su ogni telefono senza toccare
    `share/sharePicture.ts`, che il Coordinatore aveva liberato e che non
    serve più.
15. **Il file del modello** è `gym/gymShareModel.ts`, non
    `gym/gymShareCard.ts`: su un disco che non distingue le maiuscole era
    per jest lo stesso nome di `GymShareCard.tsx`. Rettifica della lista
    approvata dal Coordinatore, come riporta la sessione di A1.
16. **Gli otto blocchi del corpo** sono copiati in `GymShareCard.tsx`:
    `gym/MuscleMap.tsx` non si tocca. Una prova disegna il corpo della
    guida e quello della scheda alla stessa altezza e li tiene uguali
    blocco per blocco. Un `export` in `MuscleMap.tsx` toglierebbe la
    copia: un seguito, se serve.
17. **Senza account sul telefono** non c'è un nome da scrivere: resta il
    riquadro, come prima.
