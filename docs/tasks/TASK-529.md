# TASK-529 — La pagina «Poster and video» ripensata: un editor solo, stile Apple

**Stato**: Done · 2026-12-03 · parti 0, A, A0, B1, B2, B3, B4 in `main`
(#1804, #1808, #1821, #1827, #1857, #1869, #1880); restano l'OTA (Coordinatore)
e la prova sul telefono dell'utente
**Fase**: 5 · **Filone**: fuori dai tre filoni del 2026-11-26, chiesto
direttamente dall'utente (task a sé per il Coordinatore, 2026-12-02)
**Branch**: parte 0 `docs/TASK-529-part-0`; poi una PR per parte;
chiusura `docs/TASK-529-closing`
**ADR**: ADR-0425 · numero del task e dell'ADR dal Coordinatore (fork 3)
il 2026-12-02
**Dipende da**: TASK-231 / ADR-0194 (il post), TASK-450 (gli aspetti
Yellow/Night/Day), TASK-408 / ADR-0339 («Edit video»), TASK-301 (la
musica), TASK-525 / ADR-0422 (foto e sticker con la traccia)
**Si incrocia con**: TASK-523 / ADR-0417 (lo stile dell'app e il kit in
`ui/`), TASK-510 (le icone a linea), TASK-528 (anche lui in `tokens.ts`),
TASK-525 C (i post degli amici aprono la foto con la traccia)

## Obiettivo

L'utente il 2026-12-02, guardando le schermate di TASK-525 B: «Rendi
tutta la sezione migliore e dammi dei consigli, sistema i tasti, aggiungi
dei colori stile Apple e dai la possibilità all'utente di poter modificare
più cose sul post». Alla proposta (mockup in chat, revisione della pagina
in `out/TASK-529/AVVIO.md`) ha risposto «Sì, vai».

Alla fine la pagina che si apre da «Share» / «Poster and video» è **un
editor solo**: quattro formati in alto, l'anteprima grande al centro, una
riga di strumenti a icone sotto, un solo pulsante giallo «Share» in fondo.

## La direzione approvata (2026-12-02)

- **Quattro formati a segmenti** in alto: «Poster» · «Photo» ·
  «Sticker» · «Video». «Photo» e «Sticker» sono quelli di TASK-525 B
  (`TrackPhoto.tsx`, `TrackSticker.tsx`): si portano dentro, non si rifanno.
- **Strumenti a icone con etichetta** sotto l'anteprima, come Foto di
  Apple; ognuno apre un pannello piccolo.
- **Otto colori stile Apple**: giallo MuW, arancione, rosa, viola, blu,
  azzurro, verde, bianco; tavolozza nuova in `theme/tokens.ts`.
- **Più cose modificabili**: colore dello sfondo e della linea, spessore
  della linea, quali numeri, titolo sì/no, posizione e dimensione della
  traccia sulla foto.
- **Tipografia e spaziature**: due pesi, numeri grandi con l'etichetta
  piccola sopra (come Fitness), griglia di 8 (`space` dei token).
- **Via** i suggerimenti ovvi («Pick Instagram in the list…»), il titolo
  «Share your run», le etichette grigie da modulo; Strava resta una riga
  in fondo.

## Le scelte dell'utente (parte 0, 2026-12-02)

1. **Il video è il quarto formato** («Quarto formato»): «Export video»,
   «Edit video» e «Music» spariscono come blocchi; sul formato «Video»
   l'anteprima è il video che si muove e gli strumenti sono quelli del
   video.
2. **Un solo pulsante, «Share»** («Solo Share»): niente `expo-media-library`
   né `expo-clipboard`; «Share» apre il foglio di iOS, dove ci sono già
   Instagram, «Save Image» e «Copy». Nessun secondo pulsante. Tutto il
   task va con OTA.
3. **Il dislivello, «Climb», solo se c'è, acceso** («Solo se c'è,
   acceso»): compare fra i numeri solo quando la corsa lo ha; quando c'è
   è acceso all'apertura come distanza, tempo e passo; acceso va anche nel
   testo per Strava.
4. **I testi** («Questi, poi schermate»): quelli qui sotto; li conferma o
   li cambia sulle schermate dal simulatore nella PR della parte B1, prima
   del merge.
5. **Il pannello «Colour»: sfondo e linea** («Sfondo e linea»): due file
   di cerchi, «Background» = Night, Day e gli otto colori; «Line» = gli
   otto colori e il nero. Scritte e numeri prendono da soli il colore
   leggibile sullo sfondo. All'apertura come oggi: sfondo giallo, linea
   nera.

### I testi dell'interfaccia (inglese; le quattro traduzioni come sempre)

- Segmenti: «Poster», «Photo», «Sticker», «Video».
- Strumenti: «Colour», «Line», «Numbers», «Title», «Emoji»; sul Video
  «Colour», «Style», «Animal», «Music», «Emoji».
- Pannello «Colour»: «Background», «Line»; i nomi dei colori per
  VoiceOver: «Yellow», «Orange», «Pink», «Purple», «Blue», «Light blue»,
  «Green», «White», «Black», «Night», «Day».
- Pannello «Line»: «Thin», «Medium», «Thick».
- Numeri: «Distance», «Time», «Pace», «Climb».
- In fondo: «Share» (giallo); sotto, la riga di Strava com'è.
- In alto: solo la X di chiusura («Close» per VoiceOver), nessun titolo.
- Tolti: «Share your run», «Pick Instagram in the list: Story, Feed or
  Messages.», «Export video», «Edit video», «Photo with track», le
  etichette «Style», «Results», «Add emoji» come intestazioni.

## Deciso dall'agente su delega dell'utente

- **Strumenti per formato**:
  - Poster: Colour (sfondo + linea), Line, Numbers, Title, Emoji.
  - Photo: Colour (solo «Line»: lo sfondo è la foto), Line, Numbers; la
    traccia si sposta trascinandola e si ridimensiona con due dita sulla
    foto (`PanResponder`, niente dipendenze), dentro i margini del
    riquadro; tocco doppio la rimette al centro. Il primo tocco
    sull'anteprima vuota sceglie la foto, come in 525 B.
  - Sticker: Colour (solo «Line»), Line, Numbers.
  - Video: Colour (linea del video), Style (stile + le scene di oggi:
    apertura, stacco, camera, finale, insieme), Animal, Music, Emoji (della
    strada e della fine).
  - «@nome» resta sempre su foto e sticker (scelta dell'utente in 525);
    il titolo e le emoji solo su poster e video.
- **La tavolozza**: un oggetto nuovo `shareColour` in `tokens.ts` con gli
  otto colori, i fondi Night e Day (quelli di `videoStyle`) e il nero
  della linea; i cinque colori di `videoLine` diventano un sottoinsieme
  degli otto (stessi valori dove ci sono già), così la linea del video
  usa la stessa tavolozza. Valori vivi stile Apple, controllati sul fondo
  scuro e chiaro.
- **Contrasti** (come ADR-0417): un test nuovo controlla 4,5:1 delle
  scritte sul fondo per ogni fondo, e 3:1 della linea sul fondo; una
  linea sotto 3:1 su quel fondo non si può scegliere (cerchio spento, con
  «Not available on this background» per VoiceOver), non solo quella
  dello stesso colore. Se si cambia il fondo e la linea scelta non regge
  più, torna al nero o al bianco, quello che regge.
- **Il colore delle scritte** viene dal fondo (`inkOn` di `ui/tint`, già
  usato dai colori di sezione).
- **Spessore**: tre misure, «Medium» è quello di oggi; sulla foto il
  minimo di 525 B resta.
- **Cosa si tiene col post** (oggi: titolo, numeri, emoji, ADR-0194 /
  TASK-258): resta così, più «climb» fra i numeri. Colori, spessore,
  titolo sì/no, formato e posizione sulla foto non si tengono, come oggi
  l'aspetto e lo stile del video: il post si riapre giallo.
- **«Climb» sul server**: oggi l'API accetta solo `distance`, `time`,
  `pace` fra i numeri del post (`PostResult` in
  `services/api/shaperoute_api/activities.py`, al massimo 3). Serve una
  parte server piccola (A0) che aggiunge `climb` (al massimo 4); il campo
  è JSON, nessuna migrazione. L'OTA che manda «climb» esce **dopo** il
  passo del server; un'app vecchia che legge un post con «climb» lo
  ignora (filtra sui suoi numeri). Il dislivello di una corsa salvata è
  `climb_m` che l'API manda già (TASK-324); di una corsa appena finita,
  `climbM(track)` di `navigation/runMetrics.ts`. In piedi e in montagna
  (`↑ 120 m`, in piedi le unità dell'app), mai per il nuoto in piscina e
  la palestra (non hanno numeri).
- **Gym e piscina**: il loro riquadro da solo come oggi, senza formati né
  strumenti; solo «Share».
- **«Share»** è il `PostButton` giallo del kit, uno per formato: poster e
  sticker come PNG, foto come PNG, video come MP4, tutti col foglio di
  `expo-sharing` di oggi. Mentre il video si prepara, il pulsante mostra
  l'avanzamento di oggi.
- **Icone**: come le altre a linea dell'app (TASK-444, TASK-510), PNG
  bianche di Lucide in `apps/mobile/assets/ui/icons/` (ISC, con la sua
  licenza lì), tinte con `tintColor`; nessuna dipendenza. Le nuove
  (`palette`, `spline`, `hash`, `type`, `smile-plus`, `music`, `film`,
  `rabbit`, `sparkles`, `x`, ciascuna in 1x/2x/3x) sono file nuovi; `camera`
  e `images` ci sono già.
- **Accessibilità**: i segmenti come `tab`, gli strumenti come pulsanti
  con etichetta, i cerchi come `radio`; spostare e ridimensionare la
  traccia sulla foto hanno le azioni di VoiceOver «Move up/down/left/
  right», «Larger», «Smaller», «Center».
- **TASK-525 C**: i post degli amici aprono `TrackPhotoSheet` da soli;
  quel foglio resta usabile fuori dall'editor (l'editor riusa
  `TrackPhoto` e `TrackSticker`, non il foglio). *Superato da B4: il
  foglio è tolto e anche i post degli amici aprono l'editor.*

## Parte A0 — «climb» fra i numeri del post (server)

Piccola, separata, si può fare subito. File:

```
services/api/shaperoute_api/activities.py   (PostResult + "climb", max_length 4)
services/api/tests/test_activity_post*.py   (il numero nuovo accettato, uno ripetuto rifiutato)
packages/shared-types/fixtures/run-post-request.json (se il test di contratto lo chiede)
```

Poi un passo del server, del Coordinatore col sì dell'utente.

## Parte A — tavolozza e disegno del poster (app, senza cambi visibili)

Dopo il turno di `tokens.ts` (oggi lo tiene TASK-528). File:

```
apps/mobile/src/theme/tokens.ts               (shareColour; videoLine dentro la tavolozza)
apps/mobile/src/theme/shareContrast.test.ts   (nuovo: 4,5:1 scritte, 3:1 linea)
apps/mobile/src/share/postStyle.ts            (nuovo: fondo, linea, spessore, titolo; le coppie possibili)
apps/mobile/src/share/postStyle.test.ts       (nuovo)
apps/mobile/src/share/PostImage.tsx           (disegna con postStyle; all'apertura uguale a oggi)
apps/mobile/src/share/PostImageLook.test.tsx  (lo stile nuovo)
apps/mobile/src/share/postLook.ts             (Yellow/Night/Day come stili di postStyle)
apps/mobile/src/share/videoEdit.ts            (i colori della linea del video dalla tavolozza)
```

## Parte B1 — l'editor con Poster (dopo il merge di 525 B, #1783)

```
apps/mobile/src/share/SharePost.tsx           (rifatta: segmenti, anteprima, strumenti, Share)
apps/mobile/src/share/editor/FormatTabs.tsx   (nuovo)
apps/mobile/src/share/editor/ToolBar.tsx      (nuovo)
apps/mobile/src/share/editor/ColourPanel.tsx  (nuovo)
apps/mobile/src/share/editor/LinePanel.tsx    (nuovo)
apps/mobile/src/share/editor/NumbersPanel.tsx (nuovo)
apps/mobile/src/share/editor/EmojiPanel.tsx   (nuovo: le emoji di oggi)
apps/mobile/src/share/editor/*.test.tsx       (nuovi)
apps/mobile/src/share/postRun.ts              ("climb", climbM; il testo per Strava)
apps/mobile/src/share/postRun.test.ts
apps/mobile/src/api/activities.ts             (climb_m letto dalla risposta)
apps/mobile/src/share/SharePost.test.tsx      (la pagina nuova)
apps/mobile/src/share/PostLookRow.tsx         (tolto: sostituito da ColourPanel)
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts (le parole nuove)
apps/mobile/assets/ui/icons/*.png             (nuove: le icone degli strumenti)
```

Le schermate dal simulatore servono un turno dal Coordinatore; i testi li
conferma l'utente lì.

## Parte B2 — Photo e Sticker dentro l'editor

```
apps/mobile/src/share/SharePost.tsx
apps/mobile/src/share/TrackPhoto.tsx          (colore, spessore, numeri, posizione)
apps/mobile/src/share/TrackSticker.tsx        (colore, spessore, numeri)
apps/mobile/src/share/trackPhotoFrame.ts      (posizione e dimensione della traccia)
apps/mobile/src/share/editor/TrackPlacement.tsx (nuovo: trascina e due dita)
apps/mobile/src/share/*.test.ts(x)            (quelli di questi file)
apps/mobile/src/share/SharePostTrackPhoto.test.tsx
```

## Parte B3 — Video come quarto formato

```
apps/mobile/src/share/SharePost.tsx
apps/mobile/src/share/editor/VideoPanels.tsx  (nuovo: Style con le scene, Animal, Music, Emoji)
apps/mobile/src/share/EditVideoSheet.tsx      (tolto o ridotto: le righe passano nei pannelli)
apps/mobile/src/share/StyleRow.tsx, CharacterRow.tsx, MusicRow.tsx, LineColourRow.tsx, ScenesRows.tsx (dentro i pannelli)
apps/mobile/src/share/SharePostVideo.test.tsx, EditVideoSheet.test.tsx
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts
```

## Parte B4 — «Photo with track» del Feed nell'editor

Aggiunta il 2026-12-03 col sì dell'utente («si continua», alla domanda di
«Cosa resta») e la lista approvata dal Coordinatore; PR #1880.

```
apps/mobile/src/share/SharePost.tsx           (owner, first)
apps/mobile/src/share/editor/shareEditor.ts   (trackOnly)
apps/mobile/src/feed/PostShareSheet.tsx       (apre SharePost su «Photo»)
apps/mobile/src/share/TrackPhotoSheet.tsx     (tolto, col suo test)
apps/mobile/src/feed/PostShareTrackPhoto.test.tsx, SharePostTrackPhoto.test.tsx, editor/shareEditor.test.ts
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts
```

## Chiusura

PR di documenti: `docs/UI.md` «Il post da condividere» riscritta,
`STATUS.md`, `COMPLETATI.md`, questo file; poi OTA (dopo il passo A0 sul
server) e prova sul telefono dell'utente.

## Criteri di accettazione

- [x] A0: l'API accetta «climb» fra i numeri del post, al massimo 4, ognuno
      una volta (test).
- [x] A: tavolozza in `tokens.ts`, nessun colore scritto a mano; 4,5:1
      delle scritte e 3:1 della linea per ogni coppia offerta (test).
- [x] A: senza toccare niente il poster è uguale a oggi (test).
- [x] B1: quattro segmenti, strumenti a icone, un solo «Share» giallo; via
      i testi tolti; Colour, Line, Numbers, Title, Emoji cambiano il poster.
- [x] B1: «Climb» c'è solo quando la corsa ha il dislivello, acceso
      all'apertura; va nel testo per Strava; il post si riapre coi numeri
      tenuti.
- [x] B1: i testi confermati dall'utente sulle schermate del simulatore.
- [x] B2: foto e sticker di 525 dentro l'editor con colore, spessore,
      numeri; la traccia si sposta e si ridimensiona sulla foto, anche con
      VoiceOver.
- [x] B3: il video come quarto formato, con le scelte di «Edit video» e
      «Music» negli strumenti.
- [x] B4: «Photo with track» del Feed apre l'editor su «Photo»; sui post
      degli altri solo «Photo» e «Sticker», col loro nome e senza Strava.
- [x] Nessuna dipendenza nuova; gym e piscina condividono il riquadro come
      oggi.

## Fuori scope

- `expo-media-library` / `expo-clipboard` (scelta dell'utente: solo
  «Share»).
- Tenere col post colori, spessore e formato.
- La ruota dei colori libera, i caratteri a scelta.
- Il post dentro il Feed (come lo vedono gli altri) e i post degli amici
  (TASK-525 C).

## Come è uscito, dove è cambiato rispetto a sopra

Le precisazioni di chiusura di ADR-0425 (2026-12-02) in breve:

- Ogni colore ha due toni (vivo e scuro), la linea prende quello che regge;
  «Background» è Night, Day e **sette** colori (niente bianco: «Day» è
  bianco), visto dall'utente su B1; le scritte sono nere o bianche per
  contrasto (`inkOf` di `share/postStyle.ts`), non `inkOn`.
- Sul Video lo strumento è **«Character»** («Personaggio», testo che
  c'era), non «Animal»; il foglio «Edit video» è tolto e le sue righe sono
  i pannelli di `share/editor/VideoPanels.tsx`; la linea del video tiene i
  suoi cinque colori (`videoLine`).
- Sulla foto: un dito sposta, due dita ridimensionano (50–160 %), niente
  doppio tocco per il centro; con VoiceOver «Move the shape» con «Bigger
  shape», «Smaller shape», «Move up/down/left/right». Senza foto il
  riquadro ha «Choose a photo» / «Take a photo»; «Change photo» è uno
  strumento. Foto e sticker hanno numeri loro (distanza e tempo
  all'apertura).
- Nel Feed la voce «Photo with track» apre l'editor su «Photo» (B4):
  sui propri post l'editor intero, su quelli degli altri solo «Photo» e
  «Sticker» col nome del proprietario (`owner`) e senza la riga di
  Strava. `TrackPhotoSheet` e il suo test sono tolti, con «Pick Instagram
  in the list: Story, Feed or Messages.» delle quattro traduzioni.
- Il pulsante di palestra e piscina dice «Share» (prima «Instagram»).
- **Icone**: PNG bianche di Lucide (licenza ISC,
  `apps/mobile/assets/ui/icons/LICENSE-lucide.txt`): `palette`, `spline`,
  `hash`, `smile-plus`, `music`, `sparkles`, `x`, `rabbit`, in 1x/2x/3x;
  `type` (di TASK-523) e `images` riusate; `film` non è servita.
- File fuori dalle liste, col sì del Coordinatore: `gym/GymShare.test`,
  `pool/PoolShare.test`, `ui/ChipGlass.test` (B1); `editor/ColourPanel`,
  `ToolBar`, `shareEditor` (B2); `SharePost.test.tsx`,
  `ui/SheetGlass.test`, `ui/SheetFace.test`, `tabs/TabSwipeOwners.test`
  (B3).

## Cosa resta

- **OTA** col tutto (il Coordinatore; «climb» è sul server dal passo 31).
- **La prova sul telefono** dell'utente: aprire «Share» da una corsa
  salvata; sul Poster cambiare fondo, linea, spessore, numeri (con
  «Climb» su una corsa in salita), titolo ed emoji e condividere; su
  Photo scegliere una foto, spostare e ingrandire la forma con le dita e
  condividere; su Sticker copiarlo in una Storia; sul Video scegliere
  colore, stile, un animale, la musica e le emoji, poi condividere il
  video. Riaprendo «Share» il poster torna coi numeri e le emoji tenuti.
- Nel Feed, «Photo with track»: aprire un proprio post e uno di un
  amico, scegliere una foto e condividere (la domanda di prima ha avuto
  il sì dell'utente il 2026-12-03 ed è la parte B4).

## Esito

Done il 2026-12-02: la pagina «Poster and video» è un editor solo con
quattro formati, strumenti a icone e un solo «Share»; testi e schermate
di B1, B2 e B3 confermati dall'utente sul simulatore. Il 2026-12-03 la
parte B4: anche «Photo with track» del Feed apre l'editor.
