# TASK-669 — La palestra condivisa come il post di MuW: immagine «Post» e «Story», video animato

**Stato**: In corso · parte 0 chiusa il 2026-12-22 (le scelte e i testi
approvati dall'utente, qui sotto; la 8 e la 9 sono arrivate dalla parte
A1); A1 (#2450, merge 3aa1fb1d), A2 (#2478, merge 197d35a7) e A2b
(#2496, merge 0b179129) in `main` il 2026-12-23; dal 2026-12-25 la
scheda è accesa solo nell'app di prova (`GYM_SHARE_CARD_ON = isPreview()`,
commit 20b68a8a) e spenta per tutti gli altri; B1, la scena del video
(#2528, merge 65bbdedf), in `main` il 2026-12-25, usata da nessuna
pagina; le foto di A3 fermate dal Coordinatore il 2026-12-25 (l'utente
giudica la scheda dal telefono nell'app di prova, il resto si guarda
prima dell'accensione per tutti); B2 data dal Coordinatore alla sessione
di B1 e in `main` il 2026-12-25 (#2546, merge 7ac00945), «Video»
acceso solo nell'app di prova; l'utente ha visto i fotogrammi («Va bene
così», scelta 10); poi la sua prova sul telefono (B3), le domande, il
suo sì e l'accensione per tutti
**Fase**: 5 · **Filone**: Allenamento, chiesto direttamente dall'utente il
2026-12-22
**Branch**: documenti su `docs/TASK-669-part-0` (in `main` col lotto del
Coordinatore) e poi `docs/TASK-669-a2-a2b` (spinto senza PR); il codice
una PR per parte: `feat/TASK-669-a1-gym-share-card` (#2450),
`feat/TASK-669-a2-story-photo` (#2478),
`feat/TASK-669-a2b-story-mockup-feed-key` (#2496)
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

10. **I fotogrammi del video.** Arrivata dalla parte B1 (2026-12-25).
    Alla proposta di una pagina con alcuni fotogrammi del video, da
    guardare prima della prova sul telefono, l'utente ha risposto «SI DOPO
    LE 17.10». La pagina (`out/TASK-669/video/fotogrammi.html` nel
    checkout principale: 29 fotogrammi fermi disegnati dal codice vero
    della pagina del video, 16 della scheda piena e 13 con gli esercizi
    nascosti, in italiano, con dati di esempio) gli è stata mostrata con
    tre punti in evidenza: i corpi a sinistra coi numeri 2 × 2, non i
    quattro in riga del bozzetto (decisione 46); da 2,2 a 7 s la scheda
    occupa solo il terzo in alto dello schermo, finché non arrivano le
    righe degli esercizi; l'apertura col cuore di MuW sopra il titolo e
    la chiusura col cuore, «MuW» e il sito, fermi fino alla fine.
    Domanda: «Il video va bene così, o c'è qualcosa da cambiare prima
    della prova sul telefono?». **Risposta (2026-12-25): «Va bene
    così».** Non copre: il movimento e la musica (si giudicano sul
    telefono, B3), l'accensione del video per tutti, e i numeri della
    scheda in «Post» e «Story», che restano la domanda aperta qui sotto.

Le domande della parte 0 sono finite il 2026-12-22; la 8 e la 9 correggono
il bozzetto della 2, ciascuna su un solo punto; la 10 è sui fotogrammi
del video costruito.

**Aperta, per le foto di A3** (non ancora chiesta all'utente): nella
«Story» con foto, i quattro numeri 2 × 2 accanto alle sagome con 4
esercizi (come la costruisce A2b) oppure in una riga come nel bozzetto
(3 esercizi, etichette a rischio di taglio, peggio in tedesco). È l'unica
differenza di A2b dal bozzetto approvato: l'utente la decide col bozzetto
accanto alla schermata vera.

**Aperta, segnalata da B1** (non ancora chiesta all'utente): in tedesco
l'etichetta «Durchschn. Herzfrequenz» esce tagliata nelle caselle 2 × 2,
sulla scheda e nel video allo stesso modo. Un testo tedesco più corto o
l'etichetta su due righe lo risolvono in entrambi: è una scelta di testo,
dell'utente, da fargli vedere nelle foto di A3. Il Coordinatore
(2026-12-25) la porta all'utente con gli altri testi da confermare prima
della prossima OTA; la sua proposta è «Ø Puls». Letto su `main`
234e7df4: non c'è un testo tedesco corto già approvato; l'app scrive già
le altre medie con «Ø» («Ø Tempo», «Ø Kadenz») e usa «Puls» in più
punti; la chiave `Avg heart rate` è una sola e sta in quattro posti
(`gym/gymShareModel.ts`, `gym/GymFeedSummary.tsx`, `gym/GymTile.tsx`,
`gym/GymDetail.tsx`): il testo nuovo li cambia tutti.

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
    94f9737c i due testi nelle quattro tabelle al turno dei testi), in
    `main` col merge 3aa1fb1d. Interruttore spento. Nessuna prova sul
    simulatore: è di A3.
- **A2 — la foto nella «Story».** La prima foto del post in alto,
  «Change photo» e «Add photo» dal telefono.
  - nuovi: `gym/gymSharePhoto.ts` (da dove viene la prima foto) e
    `gym/gymSharePhoto.test.ts`;
  - esistenti: `gym/GymShareCard.tsx`, `gym/GymSharePicture.tsx`,
    `share/SharePost.tsx`, `share/editor/shareEditor.ts` e le loro prove;
  - in sola lettura: `social/drawingPhotos.ts`,
    `social/pickDrawingPhoto.ts`;
  - in più, chiesto e approvato dal Coordinatore il 2026-12-23:
    `share/editor/ToolBar.tsx` (una prop facoltativa `names`, per
    scrivere e far leggere «Add photo»); in sola lettura anche
    `social/drawingsDoor.ts` e `social/composer/postOrder.ts`;
  - **stato (2026-12-23)**: PR #2478, un commit (ebe95226), in `main` col
    merge 197d35a7. Dieci file, tutti nella lista approvata. Nessun testo
    nuovo. Interruttore spento. Nessuna prova sul simulatore: è di A3. La
    «Story» con foto di questa PR è una fascia in alto (1080 × 570 px)
    con sotto la scheda di «Post»: A2b la ridisegna come nel bozzetto.
- **A2b — la «Story» con foto come nel bozzetto, e la chiave dal Feed.**
  Una PR sola, spenta, prima delle foto di A3. Lista e condizioni
  approvate dal Coordinatore il
  2026-12-23, che ha detto: sessione nuova, la apre l'utente, «dopo i
  cinque sport»; non resta niente da chiedergli, solo «#NNNN pronta
  <sha>» a CI verde. Fa due cose:
  1. **Il disegno.** La «Story» con foto come nel bozzetto approvato
     (scelta 2): la foto alta 290 dei 640 pt in alto che sfuma nella
     scheda, la testa (avatar, nome, MuW) sopra la foto, nessun alone
     giallo, al posto della fascia di A2. Motivo del Coordinatore: alle
     foto di A3 l'utente deve ritrovare quello che ha approvato.
  2. **La chiave dal Feed.** Da «Share» nel Feed sul proprio post la
     pagina arriva con `key: null` (`feed/PostActions.tsx`,
     `postOfDrawing`): lì, già con A1, la scheda ha solo il tempo, e con
     A2 la «Story» non ha la foto del post («Add photo» funziona). Da
     «My activities» e a fine allenamento funziona tutto. A2b dà alla
     pagina la chiave del proprio post.
  - nuovi: `gym/useGymShareKey.ts`, `gym/useGymShareKey.test.tsx`;
    facoltativo un PNG nostro per la sfumatura (proposto
    `apps/mobile/assets/ui/fade-up.png`);
  - esistenti: `share/SharePost.tsx`, `share/SharePostGym.test.tsx`,
    `gym/GymShareCard.tsx` e la sua prova, `gym/GymSharePicture.tsx`,
    `gym/gymSharePhoto.ts` e la sua prova, `gym/gymShareModel.ts` e la
    sua prova (quest'ultimo solo per il numero di esercizi della «Story»
    con foto);
  - in sola lettura: `api/drawings.ts`, `social/followsDoor.ts`,
    `feed/PostSettings.tsx`;
  - non si toccano: `social/drawingsDoor.ts`, `feed/PostActions.tsx` (è
    nella bozza #2347 di TASK-482 E3), i18n, server, dipendenze,
    `STATUS.md`, `DECISIONS.md`, `INDEX.md`.
  - **Condizioni del Coordinatore.** Restano quelle di A2, con le loro
    prove in `share/SharePostGym.test.tsx` e `gym/GymShareCard.test.tsx`
    che non cambiano esito: (1) spento = pagina identica e nessuna
    richiesta in più; (2) la foto del server solo per il proprio post,
    senza rete la «Story» senza foto, «Share» mai bloccato (al massimo
    6 s, `GYM_PHOTO_WAIT_MS`); (3) la foto cambiata nella pagina non
    modifica il post e non va al server; (4) foto verticale, orizzontale,
    già raddrizzata: ritaglio giusto, volto non deformato; (5) due foto
    cambiate in fretta: vince l'ultima; (6) l'immagine esportata contiene
    la foto; (7) i nomi per VoiceOver. Nuove: (8) la «Story» con foto
    come nel bozzetto; (9) nessuna dipendenza nativa nuova: la sfumatura
    con un PNG nostro o con strati sovrapposti, dentro l'immagine
    esportata, provata col telefono in chiaro e in scuro; (10) se il
    bozzetto non ci sta in altezza lo si chiede all'utente con
    un'immagine accanto all'altra (ci sta, decisione 30); (11) la chiave
    solo per i propri post; (12) per `/me/drawings` una richiesta sola
    per pagina aperta, e «Share» non la aspetta (decisione 28).
  - **Confermato dal Coordinatore il 2026-12-23**: sotto il titolo resta
    il blocco di A1 (le sagome accanto ai numeri 2 × 2) con 4 esercizi,
    non i quattro numeri in una riga del bozzetto: la decide l'utente
    alle foto di A3 (vedi «Aperta» nelle scelte). Una sfumatura leggera
    anche in alto, solo con la foto: su una foto chiara il nome e «MuW»,
    bianchi, non si leggerebbero. Il PNG in `assets/ui` non deve muovere
    l'impronta nativa: letto e non calcolato (`fingerprint.config.js` e
    `app.config.ts` non nominano niente sotto `assets/`, e PR solo-app
    hanno già aggiunto PNG lì); la sessione fa girare
    `__tests__/androidFingerprint.test.ts` e
    `__tests__/iosOnlyFingerprint.test.ts` e lo dice nel «pronta».
  - **Prove chieste**: la «Story» con foto (290 pt, sfumatura in basso e
    in alto, nessun alone, testa sopra la foto, 4 esercizi) uguale col
    telefono in chiaro e in scuro; 4 esercizi dai nomi lunghi in tedesco;
    1 solo esercizio; la scheda corta; una foto quasi bianca e una scura,
    coi colori letti da `NIGHT`; «Post» e «Story» senza foto identici a
    oggi (3 e 5 righe); per la chiave: spento → nessuna richiesta, `key`
    presente → nessuna richiesta, trovata → scheda intera e foto del
    post, non trovata o errore → com'è oggi, una sola richiesta anche
    cambiando formato più volte.
  - **stato (2026-12-23)**: PR #2496, un commit (b54d1494), in `main` col
    merge 0b179129. Dodici file, tutti nella lista approvata, compreso
    `apps/mobile/assets/ui/fade-up.png`. Interruttore spento. In locale
    le due prove dell'impronta nativa passano col PNG nuovo; l'impronta
    vera (`npm ci` su una copia pulita) non è stata calcolata: solo se la
    chiede il Coordinatore. Nessuna prova sul simulatore: è di A3.
- **A3 — le foto dell'app e l'accensione.** Le foto delle schermate col
  turno del simulatore dal Coordinatore, il sì dell'utente, poi
  `gym/gymShareOn.ts` acceso e l'OTA del Coordinatore. Da guardare nelle
  foto: la nitidezza dell'immagine su uno schermo a 2 pixel per punto e
  su Android (lì la scheda è scalata dentro la foto, decisione 14) e
  quante righe di esercizi stanno su «Post» (decisione 11). I colori no:
  sono decisi (scelta 9). Dopo A2 e A2b anche: la «Story» con foto
  accanto al bozzetto approvato, con la scelta dell'utente sui numeri
  (se serve, le due disposizioni una accanto all'altra); la foto dentro
  l'immagine esportata, anche quando viene dal server; il ritaglio di
  una foto in verticale; la sfumatura liscia, senza righe, anche su
  Android; la testa della «Story» rispetto al nome e alla barra che
  Instagram mette in cima a una Storia (≈ 250 px): con la foto è a 22 pt
  dal bordo come nel bozzetto, senza foto a 72 px, e l'utente deve
  vederlo dentro Instagram; dal Feed sul proprio post la scheda intera e
  la foto dopo un istante, senza rete la scheda di oggi. Il Coordinatore
  ha messo il turno del simulatore in fondo alla sua coda, dopo
  TASK-667 A, meglio un giro solo per scheda e video. Dalla consegna di
  A2b, ancora da guardare: la sfumatura su Android (256 gradini stirati
  su 160 pt: liscia o a bande); la testa a 66 px dal bordo alto sotto la
  barra di Instagram; su una foto molto chiara il nome e «MuW» si
  leggono, la riga del giorno poco (decisione 35); dal Feed la scheda
  col solo tempo che un istante dopo diventa intera, con la foto del
  post che arriva: va bene così o serve un'attesa, lo dice l'utente; il
  puntino del piccolo logo su un telefono in tono chiaro (decisione 39).
  Segnalato da B1, da guardare: nella «Story» senza foto un allenamento
  di un'ora o più («1 h 05 min» a 20 pt in caselle da ≈ 88 pt) rischia
  il taglio, perché nella scheda il valore non si rimpicciolisce come
  nel video; l'etichetta tedesca del battito tagliata (vedi «Aperta»).
  - **stato (2026-12-25)**: sessione aperta dall'utente. **Nessuna foto
    fatta, nessuna domanda fatta all'utente, nessuna accensione per
    tutti; niente in un ramo.** Il Coordinatore aveva detto sì al turno
    per la sola scheda, senza aspettare il video; il Mac si è riavviato
    durante la preparazione e il Coordinatore ha fermato il giro: «niente
    database, API, Metro né simulatore, neanche dopo le 17:10: tutti
    insieme sono il giro più pesante che abbiamo». La scheda è accesa
    nell'app di prova (commit 20b68a8a, #2525): l'utente la giudica dal
    suo telefono, condivisione compresa. Quello che il telefono non
    mostra (tono chiaro, testo grande, tedesco, nomi lunghi) si guarda
    prima dell'accensione per tutti: con le foto sui Mac di GitHub se la
    prova di TASK-698 riesce, altrimenti con un turno breve senza Docker.
    Non concessi: un secondo dispositivo a 2 pixel per punto (la
    nitidezza dalle misure vere dell'immagine esportata) e Android (su
    questo Mac non c'è un emulatore).
  - **Come guardare la scheda senza server.** Al posto del giro intero
    (Docker, API locale, Metro, simulatore) una scena locale,
    `a3scene.tsx`, mai committata: una prima pagina dell'app che mostra
    la scheda con dati finti, con accesi solo Metro ed Expo Go. L'API è
    una `fetch` dentro il file (GET `/me/gym-sessions/{key}`, GET
    `/me/drawings`); le foto del post vengono dalla porta dei post, data
    lì. «OPEN PAGE» apre la pagina vera di condivisione (`SharePost`),
    da «My activities» (con la chiave) o dal Feed (senza: arriva un
    istante dopo; «NET SLOW» e «NET OFF» per vederlo). «PICTURES» fa
    sedici schede in PNG una dopo l'altra senza tocchi, come «Share», e
    ne scrive gli indirizzi nel log. Cinque allenamenti finti: quello
    del bozzetto con foto, uno sopra l'ora, uno con gli esercizi
    nascosti, uno con un solo esercizio, uno coi nomi lunghi. Tasti per
    tono, lingua (EN / DE / IT) e allenamento. In Expo Go serve
    `GYM_SHARE_CARD_ON = true` in locale (Expo Go non è l'app di prova).
    **Scritta e mai avviata**: controllate solo la sintassi e i percorsi
    degli import. Non mostra la foto letta dall'API vera né
    «My activities» e il Feed stessi, solo la pagina che aprono. Passi,
    elenco delle foto e cosa guardare: `out/TASK-669/a3/TURNO.md` nel
    checkout principale (parte A la scena, parte B il giro intero), con
    `confronto.html` (il bozzetto accanto alle immagini vere, che
    mancano, e un tasto per la fascia di Instagram) e gli strumenti in
    `tools/`.
  - **Le domande per l'utente, nessuna fatta**, una per volta e con la
    proposta pronta: (1) i numeri 2 × 2 con 4 esercizi o in riga come nel
    bozzetto con 3; (2) dal Feed la scheda si completa un istante dopo:
    va bene o serve un'attesa; (3) su una foto molto chiara la riga del
    giorno si legge poco; (4) il testo tedesco del battito, che porta il
    Coordinatore (vedi «Aperta»); (5) se «1 h 05 min» esce tagliato
    nella casella; (6) solo alla fine: «Accendo la scheda per tutti?».
  - **Da dire all'utente quando vede le immagini**: anche nel bozzetto
    approvato, con la fascia di Instagram sopra, la testa (avatar, nome,
    «MuW») sta sotto la fascia. Non è una differenza fra bozzetto e app.
  - **La PR di accensione per tutti**, dopo il sì dell'utente: in `main`
    l'interruttore è `GYM_SHARE_CARD_ON: boolean = isPreview()`; la PR
    cambia quella riga e le prove che fissano «spento fuori dall'app di
    prova». La lista dei file si rifà sul `main` di quel giorno e va al
    Coordinatore prima.
  - **Non verificato**: tutto ciò che è visivo. Nessuna schermata e
    nessun PNG esportato; Android, lo schermo a 2 pixel per punto, dentro
    Instagram vero, la foto letta dall'API dentro l'immagine, il testo
    grande.
- **B1 — la scena del video, spenta.** Un file nuovo di sole funzioni,
  `gym/gymVideo.ts` con `gym/gymVideo.test.ts`: la `VideoScene` di 12 s
  (apertura col cuore e il titolo, i muscoli che si accendono, i numeri
  che salgono, gli esercizi in fila, la chiusura col logo), con e senza
  esercizi.
  - **stato (2026-12-25)**: PR #2528, un commit (dd1531e1), in `main` col
    merge 65bbdedf. Solo i due file nuovi, lista approvata dal
    Coordinatore; `share/videoScene.ts`, `share/videoPage.ts` e
    `stretch/routineVideo.ts` non toccati. CI verde. Nessuna pagina usa
    la scena: nell'app non cambia niente. Nessun MP4, nessuna anteprima
    dei fotogrammi, nessuna prova sul telefono: sono di B2 e B3. Dopo il
    riavvio del Mac del 2026-12-25 le ultime modifiche le ha controllate
    solo la CI, non una corsa in locale.
- **B2 — «Video» nella pagina.** Il formato «Video» per la palestra con
  la scelta della musica, dietro `GYM_SHARE_VIDEO_ON` spento:
  `share/SharePost.tsx`, `share/editor/shareEditor.ts`,
  `gym/gymShareOn.ts` e le loro prove. `share/RunVideo.tsx` e
  `share/videoPage.ts` restano come sono, se «Da verificare» regge.
  - Dalla consegna di B1: la scena si fa con
    `gymVideoScene({ name, day, title, card, durationS })`, dove `card`
    è `gymShareCard({ …, format: GYM_VIDEO_FORMAT })` senza foto, e si
    passa alla pagina nascosta come quella della corsa; il file esce
    `MuW-gym.mp4`. La musica (scelta 5) è di questa parte.
    `gym/gymShareOn.ts` dal 2026-12-25 tiene `GYM_SHARE_CARD_ON` acceso
    nell'app di prova: la lista di B2 al Coordinatore lo dice.
  - **stato (2026-12-25)**: il Coordinatore ha dato B2 alla sessione di
    B1, con `GYM_SHARE_VIDEO_ON` acceso solo nell'app di prova, così
    l'utente lo prova sul telefono e lì si misura quanto ci mette. Lista
    mandata al Coordinatore; PR #2546 aperta lo stesso giorno con gli
    otto file della lista, alle 18:04 non ancora verde (una prova della
    pagina corretta su indicazione del Coordinatore, commit 57ba02c9).
    La consegna della sessione, con le sue scelte e i limiti noti, entra
    in questo file quando la PR è in `main`. I file: esistenti
    `gym/gymShareOn.ts`, `updates/previewOnly.test.ts`,
    `share/editor/shareEditor.ts` con la sua prova, `share/SharePost.tsx`;
    nuovi `gym/useGymVideo.ts` con la sua prova e
    `share/SharePostGymVideo.test.tsx`. Non toccati la pagina nascosta
    del video, l'anteprima, la riga della musica, la scheda; nessun
    testo nuovo. Scelte della sessione, dette al Coordinatore: il video
    c'è solo dove c'è la scheda (il proprio allenamento); «Share»
    aspetta che i dati dell'allenamento siano arrivati, così il video
    non esce col solo tempo; l'unico strumento del video è «Music».
  - **in `main` (2026-12-25)**: PR #2546, merge 7ac00945, CI verde su
    57ba02c9; gli otto file della lista e nient'altro.
    `GYM_SHARE_VIDEO_ON = isPreview()`: «Video» c'è solo nell'app di
    prova, sul proprio allenamento in palestra; per tutti gli altri la
    pagina è quella di prima. La prima versione della prova della pagina
    aveva 7 prove rosse su 10 (difetto della prova, non dell'app: un
    `jest.mock` con `requireActual` dentro un giro di import), trovate e
    corrette dal Coordinatore. Nessuna prova sul telefono ancora.
  - **Limiti noti**, dalla consegna: la scheda e il video chiedono
    l'allenamento ciascuno per conto suo (due richieste; si uniscono
    quando A3 è chiusa); dal Feed, nell'attimo prima che la chiave sia
    trovata, «Share» su «Video» è libero e farebbe il solo tempo (per
    chiuderlo `useGymShareKey` deve dire «sto cercando»); costruire la
    scena ferma il disegno della pagina per un momento, due volte, come
    il video della corsa; quanto ci mette a fare il video sul telefono
    non è misurato.
- **B3 — la prova sul telefono e l'accensione.** Il video sull'iPhone
  dell'utente (Instagram lo accetta), il suo sì, l'accensione e l'OTA.
  I tre passi per l'utente nell'app di prova, mandati al Coordinatore
  per la sua guida: (1) «My activities» → un proprio allenamento in
  palestra → «Share» → «Video»: gira in piccolo, 12 secondi; con gli
  esercizi nascosti solo tempo e battito; (2) «Music», un brano o
  «None», poi «Share»: quanti secondi passano fino al foglio di
  condivisione; (3) il video salvato a tutto schermo (testi tagliati o
  piccoli, la musica) e in una Storia di Instagram.
  Dalla consegna di B1, da guardare: l'impaginazione del video è quella
  della «Story» (corpi a sinistra, numeri 2 × 2), non quella del
  bozzetto coi quattro numeri in riga: è la differenza più visibile e
  l'utente l'ha vista nei fotogrammi il 2026-12-25 («Va bene così»,
  scelta 10; sul telefono restano movimento e musica); la scena di una scheda piena pesa
  ≈ 2,3 milioni di caratteri, il doppio di una routine di stretching, e
  sul telefono non è provata (`injectJavaScript`; la prova mette un
  tetto a 3 milioni); il tempo di costruzione sul telefono non è
  misurato; le zone sicure di Instagram (testa a 72 px dall'alto, sito
  in fondo).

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
- **I tre punti di B1 sono chiusi sul codice** (2026-12-25, decisioni
  43–45): nessuna operazione nuova, la pagina del video non si tocca, i
  colori del Feed restano.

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

Dalla parte A2 (PR #2478, 2026-12-23), prese dalla sessione che l'ha
scritta:

18. **Da dove viene la prima foto.** `PostRun` non porta le foto. La
    pagina di condivisione ha già la porta dei post (`useDrawingsDoor`,
    usata da «Post to Feed»): con la chiave dell'allenamento dà subito le
    foto sul telefono, senza rete (`photosOf(key, [])`), poi quelle che
    ha solo il server (`choiceOf(key)`, il GET
    `/me/activities/{key}/drawing` che esiste già) e l'ordine del post.
    Niente di nuovo al server.
19. **«Prima» è la prima nell'ordine del post** (TASK-348, `itemsOf`),
    non quella col numero di posto più basso.
20. **Si chiede solo quando si apre la «Story»**, una volta, e solo con
    la chiave del proprio allenamento salvato: mai per l'allenamento di
    un altro, mai prima di «Save».
21. **Il ritaglio.** La foto è disegnata nella sua forma e tagliata, mai
    deformata (`photoPlace`): una più larga perde i lati in parti uguali;
    una più alta perde sopra un quarto di quello che si taglia e sotto il
    resto, così un volto nella parte alta di una foto in verticale resta
    dentro. Le foto che l'app tiene e che il server dà sono JPEG già
    raddrizzati e senza EXIF (`shrinkPhoto`).
22. **La foto scelta resta nella pagina**: sta nello stato della pagina,
    mai `keepPhoto`, mai una richiesta; chiusa la pagina è dimenticata.
    Il post non cambia.
23. **«Share» aspetta che la foto sia disegnata**, e mai più di 6 s
    (`GYM_PHOTO_WAIT_MS`): una foto che non arriva o non si apre si
    lascia. Quella del post se ne va in silenzio e la «Story» è quella
    senza; quella scelta dall'utente dice «Could not open the picture.
    Try again.».
24. **Due foto cambiate in fretta: resta l'ultima.** Una scelta
    cominciata prima non prende il posto di una cominciata dopo, e
    «Share» aspetta la foto che è sulla scheda.
25. **Un solo attrezzo, col nome di quello che fa**: la riga degli
    attrezzi dell'editor con «Change photo» / «Add photo», lo stesso nome
    per VoiceOver (la prop `names` di `ToolBar`).
26. **Il disegno di A2** (la fascia 360 × 190 pt in alto e sotto la
    scheda di «Post» con tre esercizi) è sostituito da A2b: il
    Coordinatore ha chiesto il disegno del bozzetto approvato.
27. **Giro di import** `gymShareModel` → `FinishScreen` → `SharePost` →
    `gymSharePhoto`: niente in `gym/gymSharePhoto.ts` si calcola da
    `gymShareModel` al caricamento del file; le costanti sono scritte e
    tenute da una prova. Lo stesso giro c'era già in A1: se una prova
    importa `gymShareModel` per primo, `HALO` di `GymShareCard.tsx` esce
    NaN in quella prova (nell'app l'ordine è l'altro). Non toccato.

Per la parte A2b, dalla sessione di A2 (lette su `main` 6fe24266 e
confermate dal Coordinatore il 2026-12-23):

28. **`/me/drawings` non è a pagine**: `all_mine` in
    `services/api/shaperoute_api/drawings.py` dà tutti i post
    dell'account in una risposta. La chiave si trova come fa già
    `feed/PostSettings.tsx`: `fetchMyDrawings(apiUrl, token)` di
    `api/drawings.ts` e l'id del post. Quindi una richiesta sola per
    pagina aperta, e solo se la scheda è accesa, lo sport è palestra,
    `run.key` è null e c'è `run.drawingId`; «Share» non la aspetta: la
    scheda parte com'è oggi dal Feed e si completa se la chiave arriva.
    Solo i propri post: dal Feed «Poster and video» si apre soltanto sul
    proprio (`PostActions`, prop `mine`) e in `/me/drawings` ci sono solo
    i propri; senza account nessuna richiesta. Per un account con
    moltissimi post la risposta è grande: una lettura «per id» dal server
    è fuori da A2b, eventuale seguito da proporre al Coordinatore.
29. **`useGymShareKey(run, …)`** rende `run.key` quando c'è, altrimenti
    quella trovata fra i propri post. `share/SharePost.tsx` la usa al
    posto di `run.key` per l'allenamento (`GymSharePicture`) e per la
    foto. `apiUrl` e `token` come li prende `PostSettings`
    (`useFollowsDoor`).
30. **Le misure.** La scheda è larga 360 pt, la «Story» alta 640. Con la
    foto alta 290, dal titolo in giù: 36 + 12 + 96 + 12 + 224 (4 righe e
    «+ n more») + 12 + 16 + 16 = 424, quindi il titolo comincia a
    y ≈ 216 (nel bozzetto ≈ 220), sopra la parte già sfumata della foto:
    in altezza non si toglie niente. In larghezza i quattro numeri in una
    riga non ci stanno: caselle da ≈ 77 pt con valori a 20 pt ed
    etichette a 12 pt. L'alternativa fedele alla lettera (numeri in riga
    con cifre più piccole, sagome centrate sotto) regge solo 3 esercizi.
31. **La sfumatura**: un PNG nostro 1 × 256 px, bianco con alfa da 0 a 1,
    disegnato con `resizeMode="stretch"` e `tintColor: NIGHT.background`:
    nessun colore scritto a mano, liscia anche a 1080 px, dentro
    l'immagine esportata. Prima di aggiungerlo si guardano le prove che
    contano i file di `assets/ui` (`route/NoteRow.test.tsx`,
    `sportSigns/sportIcons.test.tsx`). Di riserva, senza file: strati
    sovrapposti a 2 pt di passo che arrivano tutti in fondo alla foto.
32. **Il ritaglio** resta `photoPlace`, con la stanza 360 × 290 al posto
    di 360 × 190. `GYM_STORY_PHOTO_HEIGHT` non è più `story − post`: la
    prova che li teneva uguali si riscrive. La scheda corta (esercizi
    nascosti) e la «Story» senza foto restano come sono in `main`.

Dalla parte A2b (PR #2496, 2026-12-23), prese dalla sessione che l'ha
scritta:

33. **La sfumatura è un'immagine nostra**, `assets/ui/fade-up.png`:
    1 × 256 pixel, bianca, alfa da 0 in alto a 255 in basso, 489 byte,
    stirata sulla foto e disegnata nel colore del fondo con
    `tintColor: NIGHT.background`. Nessuna libreria di sfumature, nessun
    codice nativo. Una prova apre il PNG e lo controlla riga per riga.
34. **La foto e le due sfumature stanno nella stessa stanza ritagliata**
    (360 × 290 pt, `overflow: hidden`): nessuna riga dove finisce la
    foto. La sfumatura in basso va dal 45 % dell'altezza al fondo pieno
    all'ultima riga, come nel bozzetto (`GYM_PHOTO_FADE_FROM = 0.45`).
35. **La sfumatura in alto** è la stessa immagine capovolta, alta 96 pt,
    forza 0,85 in cima e zero in fondo (`GYM_PHOTO_TOP_FADE`). I numeri
    vengono da un criterio tenuto da una prova: su una foto tutta bianca
    il nome tiene 4,1:1 e «MuW» 3,2:1 (`photoGroundAt`, `contrastOf`). La
    riga del giorno sotto il nome, in testo attenuato, su una foto così
    chiara non arriva a 3:1 con nessuna sfumatura leggera: si guarda
    nelle foto di A3.
36. **`fadeDuration={0}`** sulla foto e sulle sfumature: su Android
    un'immagine entra in dissolvenza e la fotografia della scheda
    potrebbe prenderla a metà.
37. **Il titolo sta a 212 pt dall'alto, fisso** (`GYM_STORY_TITLE_TOP`;
    la decisione 30 diceva ≈ 216): titolo, blocco, 4 esercizi,
    «+ n more» e sito prendono 424 dei 428 pt sotto
    (`gymPhotoFaceHeight(4)`, tenuto da una prova), con 4 pt di margine.
    Con un solo esercizio lo spazio che avanza è in fondo alla scheda,
    non fra foto e titolo. La testa è a 22 pt dall'alto
    (`GYM_STORY_HEAD_TOP`), come nel bozzetto.
38. **La scheda corta sotto una foto** (allenamento non ancora letto:
    manubrio, tempo, cuore) tiene il suo contenuto e prende il disegno
    nuovo: la «Story» con foto non è più in nessun caso la fascia di A2.
39. **Il logo nella scheda è disegnato coi colori di `NIGHT`** (`Logo` in
    `GymShareCard.tsx`, con `heartSegments` e `heartLine`).
    `intro/HeartBadge` prende `color.text` del telefono per il puntino di
    partenza, e l'immagine condivisa usciva diversa fra telefono chiaro e
    scuro: un resto di A1, trovato dalla prova «chiaro = scuro».
    `HeartBadge.tsx` non è nella lista: la copia è locale e una prova la
    tiene uguale al distintivo pezzo per pezzo. Si vede anche fuori dalla
    «Story» con foto: su un telefono in tono chiaro il puntino dei due
    piccoli loghi di «Post» e «Story» diventa chiaro, come già su un
    telefono scuro. Seguito più pulito, se serve: una prop di tavolozza
    su `HeartBadge`, con l'OK del Coordinatore.
40. **Quanti esercizi**: `gymShareRows(format, photo)` e `Asked.photo` in
    `gymShareModel.ts`: 4 sulla «Story» con foto
    (`GYM_SHARE_PHOTO_ROWS`); `GYM_SHARE_ROWS` (3 e 5) non toccato.
    `gymCardFace` di A2 non c'è più.
41. **La chiave dal Feed** (`useGymShareKey(run, card)`): tiene la chiave
    trovata insieme all'id del post a cui appartiene, mai la chiave di un
    altro post; una risposta che arriva a pagina chiusa non cambia
    niente; un errore non si richiede. Il resto come nella decisione 28.
42. **Solo la scheda e la foto usano la chiave trovata**
    (`GymSharePicture gymKey`, `storyKey`). «Post to Feed», `keep()` e il
    foglio del post usano ancora `run.key`: dal Feed il post c'è già.

Dalla parte B1 (PR #2528, 2026-12-25), prese dalla sessione che l'ha
scritta. I primi tre chiudono «Da verificare»:

43. **I blocchi girati** si disegnano senza un'operazione nuova: la
    pagina fa le linee con estremi e gomiti tondi. Un blocco tondo
    quanto è largo è una sola linea spessa; un altro blocco girato è la
    linea chiusa attorno al blocco ristretto del suo raggio, ripetuta
    verso il centro finché è pieno; uno vuoto è la linea lungo il bordo.
    Una prova campiona ogni forma di `MUSCLE_ZONES` e del corpo: coperto
    dentro, niente fuori.
44. **I colori del Feed restano, senza toccare la pagina**: la pagina
    prende il colore con `scene.colors[role] || scene.colors.ink`,
    qualunque nome abbia il ruolo. I colori della scheda viaggiano nei
    `colors` della scena (muscoli `muscle`, tempo `readiness.easy`,
    energia `energy`, chili `readiness.train`, battito
    `readiness.heart`, fondi e bordi), tutti letti da `NIGHT`.
    `ColorRole` ne nomina solo otto: c'è un solo cast documentato
    (`paint` in `gymVideo.ts`), strada scelta dal Coordinatore, e una
    prova tiene ferma la riga della pagina su cui regge. Quindi nessun
    ripiego su bianco e giallo e nessuna domanda all'utente.
45. **Gli omini degli esercizi** sono ridisegnati da `partsOf` (tratti →
    linee, dischi → punti, blocchi → capsule) e nel video si muovono. Il
    manubrio è disegnato a linee, perché il segno dell'app è un PNG e la
    pagina non disegna immagini.
46. **L'impaginazione è quella della «Story» di A1**, non del bozzetto:
    corpi a sinistra e numeri 2 × 2 a destra. Quattro numeri in riga
    taglierebbero «1 h 05 min», «412 kcal» e l'etichetta tedesca del
    battito. Da far vedere all'utente in B3.
47. **I tempi** (`GYM_VIDEO_S`): quelli del bozzetto fino ai numeri; i
    numeri salgono in 2,5 s (4,4 → 6,9); le righe da 7,0 a passi di 0,3;
    «+ n more» dopo l'ultima riga; il sito 0,2 s dopo; la scheda esce a
    9,5–9,9; il logo entra a 9,7, è intero a 10,4 e resta fermo fino
    all'ultimo fotogramma, senza dissolvenza finale.
48. **Con gli esercizi nascosti** non c'è corpo né lista da aspettare: i
    numeri arrivano a 2,9 s e salgono fino a 5,5; il manubrio giallo al
    centro sopra i numeri centrati. **Senza esercizi** (allenamento
    salvato vuoto): il manubrio al posto dei corpi, i numeri accanto,
    niente righe.
49. **Larghezze stimate**: una scena non può misurare il testo; dove un
    posto dipende da una larghezza la si stima dalle lettere, abbondando
    (`emsOf`). I valori hanno tutti la stessa grandezza, ridotta se
    serve («1 h 05 min»).
50. **Il titolo d'apertura** è grande come `font.display`; se è lungo
    scende fino a `font.title`, poi va su due righe. Sotto: «nome · Gym ·
    tempo», senza «Gym» due volte se manca il titolo.
51. **I corpi si disegnano da soli** (il bordo percorre ogni blocco); i
    muscoli «scattano» come nel bozzetto; l'alone è piatto come quello
    della scheda. La barretta gialla di avanzamento in fondo al bozzetto
    non è disegnata: era l'orologio del bozzetto, non parte del video.
52. **`GYM_VIDEO_BODY`** è una terza copia dei blocchi del corpo
    (`MuscleMap` tiene i suoi privati): una prova disegna `MuscleMap` e
    tiene uguali le due.
53. **Corpi e muscoli fatti una volta per stato** e condivisi tra i
    fotogrammi: rifarli a ogni fotogramma costava circa sei volte la
    scena di una routine di stretching.
54. `look: "2d"` (fondo notte senza mappa), file `MuW-gym.mp4`,
    `GYM_VIDEO_FORMAT = "story"`, `GYM_VIDEO_POINT = 3`.
55. **Per la CI**: `gymVideo.test.ts` è grande (≈ 45 kB). Se un giorno
    comparisse un «Exceeded timeout of 5000 ms» lì, il rimedio è
    spostare le prove più pesanti (il campionamento dei blocchi, la
    scena uguale a sé stessa) in un file loro, non alzare il limite.

Dalla parte B2 (PR #2546, 2026-12-25), prese dalla sessione che l'ha
scritta; le prime tre con l'ok del Coordinatore:

56. **Il video c'è solo con la scheda accesa**:
    `gymVideo = gymCard && GYM_SHARE_VIDEO_ON`, quindi solo sul proprio
    allenamento in palestra, con account.
57. **«Share» su «Video» aspetta i dati dell'allenamento** (`ready` di
    `gym/useGymVideo.ts`: quel che mostra il post è noto, o non lo sarà
    per chiave, account, rete o errore): il video non esce col solo
    tempo perché l'API era lenta.
58. **Niente domanda «Together» per la palestra.**
59. **L'unico strumento del video è «Music»**: `toolsOf(format, gymCard)`,
    con un secondo argomento nuovo, falso per tutti gli altri.
60. **L'anteprima è quella del video della corsa** (stessa misura, stesso
    tocco per fermarla), con la scena passata così com'è.
61. **L'allenamento si chiede solo quando si apre «Video»**, una volta
    per chiave; la scena si costruisce una volta e resta in memoria
    finché la pagina è aperta.
62. **Il nome del file viaggia col video in corso**, non col formato
    scelto: cambiare formato a metà non lo cambia.
63. **Una sola scena** per `scene` e `fallback` di `RunVideo`: il video
    della palestra non ha mappa.
64. **Nelle prove della pagina la scena è una controfigura** di due
    fotogrammi (le immagini vere sono di `gymVideo.test.ts`); un'ultima
    prova passa la scena vera per «Share». La scena finta è una spia sul
    modulo vero, non una fabbrica di `jest.mock`.
