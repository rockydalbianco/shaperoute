# TASK-663 — Il campo filmato (tennis: video, diretta, palle fuori)

**Stato**: In corso · parte 0 (soli documenti) aperta il 2026-12-22;
nessuna parte di codice approvata
**Fase**: 5 · **Branch**: `docs/TASK-663-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti)
**ADR**: **ADR-0488** (2026-12-22, dal Coordinatore): il video resta sul
telefono, `expo-camera` + `expo-video`. Per altre scelte tecniche: Si chiede al Coordinatore quando una scelta
tecnica è presa (prossima libera al 2026-12-22: ADR-0485). Nessuna
migrazione riservata (prossima libera 0133).
**Nativo sì**: camera, registrazione a schermo spento o app in secondo
piano, frasi di permesso → muove il fingerprint, arriva sul telefono solo
con una build nuova, in coda al taglio nativo. Niente di questo task
passa da un OTA.
**Dipende da**: accensione del tennis (552 K, #2353); pulsanti partita
sull'orologio (552 F2b, #2328, in bozza fino alla compilazione sul Mac);
il prossimo taglio nativo.
**Fuori dai tre filoni** fissati dall'utente il 2026-11-26
(Allenamento/Alimentazione, Gruppi, Parapendio): la parte 0 si scrive
perché l'ha chiesta l'utente; quando parte il codice lo decide lui.

## Da dove viene

Richiesta dell'utente del 2026-12-22: «attivami tennis e metti la
possibilità di mettere il telefono dietro il campo a filmare e fare una
diretta e segna i punti, i fuori, riconoscendo se la palla va fuori,
collegandoti all'Apple Watch». Numero 663 dal Coordinatore (2026-12-22),
solo parte 0.

«Attivami tennis» **non è di questo task**: è la parte K di TASK-552
(#2353), il sì lo chiede il Coordinatore nella sua sessione.

## Obiettivo

Decidere, una scelta per volta, **cosa** di questa richiesta si
costruisce, in che ordine e cosa si promette. La richiesta contiene
quattro cose di costo molto diverso:

1. **Filmare** la partita col telefono fermo dietro il campo.
2. **Segnare i punti** dall'Apple Watch mentre il telefono filma, e
   vederli sul video.
3. **Diretta**: altri guardano la partita mentre si gioca.
4. **Riconoscere da solo** punti e palle fuori dal video.

Fino alle risposte dell'utente niente è promesso e niente è visibile
nell'app.

## Cosa esiste già

- **552 H** — partita di tennis/padel nell'app: punteggio a mano (un tocco
  = un game), set, risultato. In main, spento dietro `COURT_MATCHES_ON`.
- **552 J** — campo piccolo: mappa di calore a metà campo dal GPS. J1 in
  main, J2 #2351 in bozza.
- **552 F** — partita dall'orologio: tocchi al polso che arrivano al
  telefono. F1/F2a in main; F2b #2328 (i pulsanti sul watch) in bozza. Il
  watch **non conta i set**, manda i tocchi.
- **552 L** — scheda del risultato nel Feed (#2371, bozza).
- **592** — mappa Live e Tifo (ADR-0456): chi fa sport adesso, tifo in
  diretta. È posizione e testo, **non video**.
- **Video nell'app oggi**: da verificare nella parte A quale libreria di
  camera/video c'è già (i post con foto sono 312). Nessuna dipendenza
  nuova senza chiederlo.
- **Server**: un Hetzner CAX21. Non è dimensionato per ricevere e
  ridistribuire video in diretta.

## I punti che decidono fattibilità e costo

### (a) Riconoscere punti e palle fuori — visione artificiale

- Serve: trovare le righe del campo nell'inquadratura (taratura), seguire
  la palla fotogramma per fotogramma, capire dove tocca terra, confrontare
  con le righe. Poi, per i **punti**, capire anche chi ha vinto lo scambio
  (rete, doppio rimbalzo, doppio fallo): molto più difficile del solo
  «dentro/fuori».
- **Dove gira**. Sul telefono: niente costo di server, il video non lascia
  il telefono, ma serve un modello di visione dentro l'app (dipendenza
  nuova, codice nativo, batteria e calore per un'ora di partita). Sul
  server: serve una macchina con GPU che oggi non c'è, costo per ogni ora
  di video, e il video di altre persone caricato sul nostro server.
  Proposta tecnica: **sul telefono**, e prima ancora **a partita finita**
  (analisi del video registrato), non in tempo reale.
- **Precisione onesta**. Una sola camera, dietro il campo, a 30–60
  fotogrammi al secondo: la palla veloce è una striscia sfocata, la riga
  lontana è larga pochi pixel, la riga di fondo vicina al telefono è vista
  di taglio. Sulle palle a più di qualche decina di centimetri dalla riga
  ci si può aspettare un buon risultato; **sulle palle vicine alla riga
  sbaglierà**, ed è proprio lì che serve. Nessun numero si scrive qui
  prima di una prova su video veri: la precisione è l'esito della prova,
  non una promessa.
- **Cosa si può promettere**: un aiuto («secondo MuW era fuori di
  poco/dentro»), con il replay del rimbalzo da riguardare. Non un arbitro,
  non «decide il punto». La parola nell'app va scelta dall'utente.
- L'AI qui guarda un video: il principio «l'AI interpreta, il Route Engine
  decide il percorso» non è toccato (nessuna geometria di percorso).

### (b) La diretta video

- Serve un servizio di streaming (ricezione dal telefono, transcodifica,
  distribuzione): **dipendenza e costo nuovi**, a consumo per minuto
  trasmesso e per minuto guardato. Il costo vero va chiesto ai fornitori
  nella parte che la progetta: qui non si scrive nessuna cifra.
- Dal campo spesso c'è solo rete mobile: un'ora di video consuma dati
  dell'utente e batteria.
- **Chi la può vedere** è una scelta di prodotto: solo chi ha il link,
  solo chi segui / il gruppo, o tutti dalla mappa Live (592).
- Moderazione: un video in diretta pubblico vuole segnalazione e blocco
  (le regole degli store per i contenuti degli utenti valgono anche qui).
- Alternativa che costa quasi niente: **diretta del punteggio** senza
  video (i tocchi dal watch arrivano già al telefono; la mappa Live esiste).

### (c) Privacy: si filmano altre persone

- Avversario, compagni di doppio, campi vicini, pubblico, **minori**.
- Registrazione che resta sul telefono di chi filma: uso personale, serve
  comunque un avviso chiaro prima di iniziare («chiedi a chi giochi»).
- Pubblicazione o diretta: serve il consenso di chi è ripreso; va deciso
  come l'app lo chiede (dichiarazione di chi filma, o conferma
  dell'avversario se ha MuW) e cosa succede coi minori.
- Riga nuova nella privacy dell'app e del sito (×5 lingue), App Privacy
  sugli store (video come dato dell'utente se sale sul server), frasi di
  permesso camera e microfono. Audio: l'utente ha scelto **con audio**
  (2026-12-22).
- Circoli: molti vietano o regolano le riprese; l'app lo ricorda, non lo
  risolve.

### (d) Parti native

- Camera che registra per un'ora con lo schermo spento o col telefono
  bloccato: da verificare cosa iOS permette davvero (un'app in secondo
  piano non può usare la camera; lo schermo va tenuto acceso e
  oscurato). Verifica nella parte A, prima di promettere.
- Spazio: un'ora di video occupa gigabyte; serve una scelta di qualità e
  un avviso sullo spazio libero.
- Calore e batteria al sole su un treppiede.
- Android: stessa funzione o solo iPhone all'inizio — scelta di prodotto.
- Tutto questo: build nuova, in coda al taglio nativo.

## La diretta video: una regola sola (TASK-667, ADR-0486)

«Dove vive il video in diretta» lo decide **TASK-667** (pagina Live con
video esterno), con ADR-0486 che si scrive a scelte chiuse: la 663 non
scrive una regola sua. Scelta dell'utente del 2026-12-22 nella sessione
della 667: il video in diretta resta su YouTube/Twitch (link incollato da
chi trasmette) e si guarda dentro la pagina Live di MuW; MuW non riceve,
non distribuisce e non conserva video; il video trasmesso da MuW resta a
dopo la società (ADR-0469 punto 5).

Per il campo filmato vuol dire:

- la **parte D** non è un servizio di streaming di MuW: è un link esterno
  mostrato nella pagina Live, senza costo video per MuW. I punti di (b)
  su costo e fornitori valgono solo per «dopo la società»;
- nessun punteggio di MuW **sopra** il video in diretta (regola di
  YouTube sul lettore incorporato): il punteggio in diretta sta sotto il
  video. Sul video registrato della parte A il punteggio sovrimpresso
  resta possibile;
- le scelte 4, 5 e 11 qui sotto rimandano alla 667.

**Il caso «una camera sola»** (un telefono non può registrare in MuW e
trasmettere con l'app di YouTube/Twitch insieme) è chiuso nella 667,
scelta 13, risposta dell'utente del 2026-12-22 «Sì, per ora così»
(ADR-0486 scritta, ramo `docs/TASK-667-part-0` 6cf25012): secondo telefono
o action cam per la diretta, oppure si sceglie tra registrare in MuW e
trasmettere; MuW che manda lui il video a YouTube non adesso, una parte
sua più avanti dopo uno studio. Sempre dalla 667: il video lo vede chi
può già aprire la live, mai gli sconosciuti della mappa; per aggiungere
un video serve la conferma 18+ della mappa Live.

## Proposta di parti (nessuna approvata)

- **A — Filmare con il punteggio** *(primo passo, utile da solo)*: il
  telefono dietro il campo registra; i punti si toccano sul watch (552 F)
  o sul telefono; a fine partita il video ha il punteggio sovrimpresso e
  **i segnalibri di ogni punto** («vai al punto 4-3 del secondo set»). Il
  video resta sul telefono, niente server, niente diretta, niente
  riconoscimento. Nativo.
- **W — Pulsanti partita su Wear OS** (chiesta dall'utente il
  2026-12-22, scelta 13): i tocchi dal polso anche su Android, come 552 F
  sull'Apple Watch. Non blocca la A. Da chiedere al Coordinatore se sta
  qui o in TASK-552 F.
- **B — Diretta del punteggio** (senza video): chi ti segue vede il
  punteggio in tempo reale, sulla mappa Live (592). Poco codice nuovo,
  nessun costo video.
- **C — Prova «palla fuori»** a partita finita, sul telefono, sui video
  della parte A: prova di fattibilità come TASK-627, con video veri
  dell'utente; l'esito dice se e cosa si può promettere.
- **D — Diretta video**: solo dopo le scelte su costo, chi guarda e
  consenso.
- **E — Riconoscere i punti da soli**: solo se C dà un esito buono.

## Parte A — cosa c'è nel codice (letto il 2026-12-22, main 56c0855e)

L'utente ha detto «Sì, parti» il 2026-12-22. Prima di una lista di file
servono quattro risposte, perché il codice di oggi non basta:

1. **Nessuna libreria che registra video.** In `apps/mobile/package.json`
   c'è solo `expo-image-picker` (la foto per il contorno del percorso):
   apre la camera di sistema, non registra un'ora da sola. Non c'è un
   lettore video. Servono **dipendenze nuove**: una per registrare
   (proposta: `expo-camera`, del pacchetto Expo già in uso) e una per
   riguardare con punteggio e segnalibri (proposta: `expo-video`).
   Entrambe native → fingerprint. Da chiedere all'utente.
2. **Il microfono oggi è promesso spento.** `app.json`, plugin
   `expo-audio`: «MuW never records sound: during your activity it only
   speaks the directions.» e `recordAudioAndroid: false`. «Con audio»
   (scelta 8) cambia quella frase in cinque lingue
   (`permissionLocales`), la riga di privacy e la dichiarazione sugli
   store. Il testo nuovo va approvato dall'utente.
3. **Su Android il polso non ha la partita.** `targets/wear/` non ha
   nulla per partite o punteggio; i tocchi dal polso sono solo
   dell'Apple Watch (`targets/watch/.../MatchPad.swift`,
   `src/watch/useWatchLiveMatch.ts`, già usato da `TennisLive.tsx`). Col
   telefono dietro il campo, su Android il punteggio durante la partita
   non si può toccare. Scelta dell'utente: Android filma soltanto e i
   punti si segnano dopo riguardando, oppure prima si fanno i pulsanti
   partita su Wear OS (parte nuova).
4. **Punteggio «sul video».** Scriverlo dentro il file video (per
   mandarlo fuori da MuW col punteggio stampato) vuol dire ricomporre il
   video sul telefono: lavoro nativo a parte. Proposta per A: il file
   resta pulito, MuW lo fa rivedere **dentro l'app** col punteggio sopra e
   i segnalibri dei punti; il video «col punteggio stampato» è una parte
   dopo.

Quello che c'è e si riusa: `src/match/TennisLive.tsx` + `tennisState.ts`
(punteggio, tocchi dal watch), `expo-keep-awake`, `expo-file-system`.

## Parte A — criteri e lista dei file (proposta al Coordinatore, 2026-12-22)

Tutto spento dietro un interruttore nuovo `MATCH_FILM_ON = false`, e
visibile solo dove `COURT_MATCHES_ON` è acceso. Cartella nuova
`apps/mobile/src/matchFilm/`: i file nuovi non hanno padroni; quelli
esistenti sono elencati a parte e aspettano il turno.

**A1 — la logica, senza nativo** (si può unire subito, spenta):
`filmOn.ts`; `filmState.ts` + test (il film di una partita: inizio,
segnalibri = momento del video + punteggio in quel momento, ricavati dai
tocchi; segnare o correggere un punto dopo); `filmStore.ts` + test (cosa
resta sul telefono: dove sta il file, i segnalibri, a quale partita
appartiene; cancellare il video); `filmSpace.ts` + test (spazio che serve
per la durata scelta, avviso se non basta).

**A2 — registrare** (nativo, bozza fino al taglio nativo):
nuovi `FilmSetup.tsx` (avviso «chiedi a chi giochi», inquadratura, spazio),
`FilmRecorder.tsx` (`expo-camera`, video con audio, schermo acceso e
oscurato con `expo-keep-awake`), i loro test, `__mocks__/expo-camera.ts`.
Esistenti: `package.json`, `package-lock.json` (`expo-camera`,
`expo-video`), `app.json` (plugin `expo-camera`; `expo-audio`:
`recordAudioAndroid`), `locales/{en,it,de,fr,es}.json` (le due frasi),
`src/i18n/permissionLocales.test.ts`, `src/match/TennisLive.tsx` (voce
«filma questa partita» e l'ora di ogni tocco), i18n dell'app ×5.

**A3 — riguardare** (nativo per `expo-video`, bozza come A2):
nuovi `FilmReplay.tsx` (video, punteggio sopra, lista dei segnalibri,
segnare i punti dopo), test, `__mocks__/expo-video.ts`. Esistenti:
`src/match/TennisEnd.tsx`, `src/match/TennisPage.tsx` (aprire il video
della partita), i18n dell'app ×5.

**A4 — privacy e accensione**: riga di privacy (app ×5 + sito), App
Privacy sugli store, foto dal telefono, sì dell'utente, `MATCH_FILM_ON`.

**Criteri di accettazione (A)**

- [ ] Con l'interruttore spento l'app è identica a prima.
- [ ] Prima di filmare si vede l'avviso sulle altre persone e lo spazio
      libero; senza spazio non parte.
- [ ] Un tocco dal watch o dal telefono durante la registrazione diventa
      un segnalibro col punteggio di quel momento (test deterministico su
      `filmState`).
- [ ] Riguardando: punteggio sopra il video, salto al segnalibro, punti
      segnati dopo che danno lo stesso punteggio dei tocchi dal vivo.
- [ ] Il video resta sul telefono: nessuna chiamata al server lo porta.
- [ ] Cancellare la partita o il video toglie il file.
- [ ] Registrazione di un'ora provata su iPhone e su Android (calore,
      batteria, spazio) prima dell'accensione.

**Da sapere**: oggi nel tennis **un tocco è un game**, non un punto
(scelta dell'utente del 2026-12-12). I segnalibri della parte A sono
quindi uno per game, finché l'utente non chiede il punto per punto
(scelta 16).

## Frasi dei permessi (approvate il 2026-12-22)

Camera (`NSCameraUsageDescription`, una sola per tutta l'app):

- en: MuW uses the camera to trace the outline of your route from a photo, and to film your match when you ask it to.
- it: MuW usa la fotocamera per ricavare da una foto il contorno del tuo percorso e per filmare la tua partita quando lo chiedi tu.
- de: MuW nutzt die Kamera, um aus einem Foto den Umriss deiner Route zu zeichnen und dein Match zu filmen, wenn du es möchtest.
- fr: MuW utilise l'appareil photo pour tracer le contour de ton parcours à partir d'une photo et pour filmer ton match quand tu le demandes.
- es: MuW usa la cámara para trazar el contorno de tu ruta a partir de una foto y para grabar tu partido cuando tú lo pides.

Microfono (`NSMicrophoneUsageDescription`):

- en: MuW records sound only while it films your match. In every other activity it never listens: it only speaks the directions.
- it: MuW registra l'audio solo mentre filma la tua partita. In tutte le altre attività non ascolta mai: ti dice soltanto le indicazioni.
- de: MuW nimmt Ton nur auf, während es dein Match filmt. Bei allen anderen Aktivitäten hört es nie zu: Es sagt dir nur die Richtung an.
- fr: MuW n'enregistre le son que pendant qu'il filme ton match. Dans toutes les autres activités, il n'écoute jamais : il annonce seulement les indications.
- es: MuW graba el sonido solo mientras filma tu partido. En las demás actividades nunca escucha: solo te dice las indicaciones.

## Avviso prima di filmare (approvato il 2026-12-22, per A2)

Si vede a ogni partita, prima che la camera parta; un tocco sul pulsante
fa partire il film.

- en — **Before you film** · You are about to film other people, with sound. Ask everyone on the court first, and check your club's rules. The video stays on your phone. · [They agree, start filming]
- it — **Prima di filmare** · Stai per filmare altre persone, con l'audio. Chiedi prima a tutti quelli in campo e controlla le regole del tuo circolo. Il video resta sul tuo telefono. · [Sono d'accordo, inizia a filmare]
- de — **Bevor du filmst** · Du filmst gleich andere Personen, mit Ton. Frag vorher alle auf dem Platz und beachte die Regeln deines Clubs. Das Video bleibt auf deinem Handy. · [Alle einverstanden, Aufnahme starten]
- fr — **Avant de filmer** · Tu vas filmer d'autres personnes, avec le son. Demande d'abord à tous ceux qui sont sur le court et vérifie les règles de ton club. La vidéo reste sur ton téléphone. · [Ils sont d'accord, commencer à filmer]
- es — **Antes de grabar** · Vas a grabar a otras personas, con sonido. Pregunta antes a todos los que están en la pista y revisa las normas de tu club. El vídeo se queda en tu teléfono. · [Están de acuerdo, empezar a grabar]

## Scelte di prodotto (dell'utente, una per volta)

Le «proposte» sono previsioni: nessun codice parte da una previsione.

| # | Scelta | Proposta | Risposta |
|---|--------|----------|----------|
| 1 | Ordine delle parti | A → B → C, poi D ed E se ha senso | **«Sì, così»** (2026-12-22): A → B → C |
| 2 | Cosa si promette sulla palla fuori | «aiuto con replay», mai «arbitro» | — |
| 3 | Palla fuori: in tempo reale o a fine partita | a fine partita | — |
| 4 | Diretta: video o solo punteggio all'inizio | solo punteggio | parte B = punteggio; il video segue TASK-667 / ADR-0486 (link esterno) |
| 5 | Chi vede la diretta | chi segui e il gruppo, non tutti | per il video: TASK-667 / ADR-0486; per il punteggio (parte B): da chiedere |
| 6 | Il video registrato si può pubblicare nel Feed | sì, solo spezzoni corti, con la dichiarazione di consenso | — |
| 7 | Consenso di chi è ripreso | avviso prima di filmare + dichiarazione prima di pubblicare | **«Sì, va bene»** (2026-12-22) all'avviso prima di filmare: a ogni partita, un tocco per partire, testi sotto («Avviso prima di filmare»). La parte sulla pubblicazione resta da chiedere con la scelta 6 |
| 8 | Audio | no | **«Con audio»** (2026-12-22): il video si registra con l'audio → permesso microfono, e le voci di altri entrano nella riga di privacy e nel consenso (scelta 7) |
| 9 | Solo tennis o anche padel / basket | tennis e padel | **«Sì, tennis e padel»** (2026-12-22); la prova «palla fuori» (C) parte dal tennis |
| 10 | Android | dopo iPhone | **«Insieme ad Android»** (2026-12-22): la parte A esce su iPhone e Android insieme |
| 11 | Costo della diretta video: gratis, limitata o a pagamento | da decidere quando c'è il preventivo | non serve ora: nessun video trasmesso da MuW (TASK-667 / ADR-0486); torna «dopo la società» |
| 12 | Parte A: dipendenze nuove per registrare e riguardare (`expo-camera`, `expo-video`) | sì | **«Sì, aggiungile»** (2026-12-22): `expo-camera` e `expo-video`, versioni dell'SDK in uso |
| 13 | Parte A su Android, dove il polso non ha la partita | Android filma e i punti si segnano dopo riguardando | **«Entrambe»** (2026-12-22): la parte A segna i punti dopo, riguardando il video (vale per Android e per iPhone senza Apple Watch); **in più** si fanno i pulsanti partita su Wear OS, come parte a sé (W) che non blocca la A (lettura dell'agente, detta all'utente) |
| 14 | Parte A: punteggio dentro l'app o stampato nel file video | dentro l'app; file stampato dopo | **«Sì, dentro MuW»** (2026-12-22): punteggio e segnalibri sopra il video quando si riguarda nell'app; il file resta pulito; il file col punteggio stampato è una parte dopo |
| 15 | Frasi nuove dei permessi **camera e microfono** (cinque lingue): iOS ha una sola frase per tutta l'app, quindi deve dire sia la foto del contorno sia il video della partita | proposte all'utente il 2026-12-22 | **«Sì, vanno bene»** (2026-12-22): testi qui sotto, «Frasi dei permessi» |
| 16 | Segnalibri: uno per game (come il tennis di oggi) o punto per punto | per game nella parte A | **«Sì, per game»** (2026-12-22): un segnalibro per game; il punto per punto, se mai, è un pezzo a parte |

## File toccati (parte 0)

- `docs/tasks/TASK-663.md` (nuovo)
- `docs/DECISIONS.md` (voce ADR-0488 e la sua riga nell'indice)

## Criteri di accettazione (parte 0)

- [x] L'utente ha risposto alle scelte che servono per decidere la prima
      parte (almeno 1, e per A: 8, 9, 10).
- [x] Le risposte sono scritte nella tabella, con la data.
- [ ] Ramo e commit mandati al Coordinatore.

## Dove si riparte

**2026-12-23, sessione chiusa su richiesta dell'utente («se hai finito
archiviati»).** Stato: A1 in main (#2431). #2371 (L2) e #2353 (K,
accensione dei cinque sport) sono **in main**: per
`TennisLive/End/Page` resta solo da chiedere il turno al Coordinatore.
#2378 e #2402 sono ancora bozze aperte: `package.json`, `app.json` e
`locales` restano occupati, quindi **A2/A3 non possono partire** finché
il Coordinatore non scrive «nativi tuoi». Chi riparte: sessione nuova,
da questo file; prima cosa chiedere al Coordinatore turni e stato di
`expo-camera` rispetto a 489 G2. Scelte dell'utente ancora aperte: 2 e 3
(palla fuori, parte C), 6 e la metà «pubblicare» della 7 (Feed).


2026-12-22, parte A: il Coordinatore ha dato il via alla sola **A1**
(logica, file nuovi) e l'ADR-0488. **A1 = PR #2431** (`efac1604`, ramo
`feat/TASK-663-a1-film-state`, worktree `tmp/task-663-a1`): `filmOn`,
`filmState`, `filmStore`, `filmSpace` + 23 test, niente importa ancora
questi file. **Unita in main il 2026-12-21 22:27Z** (CI verde). **A2/A3 non partono**: native, fuori dal
taglio nativo in preparazione; `package.json`, `app.json`, `locales` sono
occupati da #2378 e #2402 → aspettare «nativi tuoi» dal Coordinatore;
`TennisLive/End/Page` dopo #2371 e #2353 in main, poi chiedere il turno.
`expo-camera` la vuole anche 489 G2 (codici a barre): una riga sola e una
frase camera sola per tutti — se G2 arriva prima, chiedere al
Coordinatore prima di toccare la frase. Parte W: non si apre finché 552 F
non è accesa sul polso e non esiste la build Wear OS di 527. Scelta 16
risposta («Sì, per game»): A1 tiene un segnalibro per game. In A2: `forgetFilmsOf` va agganciato in
`account/phoneOwners.ts` come `forgetTennisMatchOf`.


2026-12-22: file scritto; scelta 1 risposta («Sì, così»: A → B → C).
Scelta 8 risposta («Con audio»). Scelta 9 risposta («Sì, tennis e padel»); scelta 10 risposta («Insieme
ad Android»). Le scelte che servono alla parte A (1, 8, 9, 10) sono
chiuse; restano 2, 3, 6, 7 per le parti dopo (la 7 anche per il testo
dell'avviso prima di filmare, che va approvato in cinque lingue).

Da verificare all'inizio della parte A, perché Android è dentro: come si
tocca il punteggio su Android mentre il telefono filma dietro il campo
(552 F è l'Apple Watch; va visto cosa fa oggi l'app Wear OS per la
partita), e la registrazione lunga su entrambi i sistemi.
Prima di qualsiasi codice: lista dei file al Coordinatore e verifica di
quale libreria camera/video c'è già nell'app.
