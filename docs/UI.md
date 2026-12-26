# UI — Interfaccia mobile

> Scritto con TASK-021 (mappa, posizione, ricerca del luogo) e TASK-023
> (forma, distanza, percorso); la distanza libera con TASK-026, il
> riquadro della forma con TASK-033, le parole lette dall'AI con TASK-030,
> il tema con TASK-045. Le domande ancora aperte stanno in fondo.

## Cosa è deciso

- React Native + Expo + TypeScript; si prova con Expo Go (ADR-0028).
- La mappa è una pagina MapLibre GL JS dentro una WebView, con le tile di
  OpenFreeMap (ADR-0029). Non MapLibre React Native: in Expo Go non gira.
- I percorsi li chiede all'API sul PC (ADR-0030, ADR-0031); mappa e
  ricerca del luogo chiamano direttamente due servizi esterni (ADR-0029).
- Testi scritti in inglese, come il codice, e mostrati nella lingua scelta
  in «Settings» (TASK-210, ADR-0172): inglese, tedesco, italiano, spagnolo,
  francese; senza scelta, quella del telefono se è una delle cinque,
  altrimenti l'inglese. Ogni testo passa da `t()` (`src/i18n/`); un testo
  senza traduzione si mostra in inglese. Tradotti a pezzi: con la parte A
  «Settings», «Profile», l'accesso, «My activities», i preferiti, i
  disegni, il feed, Strava e la ricerca del luogo; i testi della canoa con
  TASK-191 C; «Draw», «Explore», la corsa, i nomi delle forme, la mappa e «Help» con le parti B–G, gli ultimi testi con la parte H (2026-10-25): l'app è tutta nella lingua scelta, tranne i testi che manda il server. Le traduzioni le ha riviste l'agente su
  delega dell'utente («controlla te, mi fido», 2026-10-03); chi parla
  tedesco, spagnolo o francese può ancora migliorarle in `src/i18n/`.

## Il tema

Scuro, con il nome «MuW» (ADR-0046; «Sgrava» fino a ADR-0224), e dal TASK-263 anche chiaro, ognuno in cinque passi di luminosità (sotto, «Il tono e la luminosità»). Tutti i valori stanno in
`apps/mobile/src/theme/tokens.ts`: colori, spaziature a passi di 4, raggi,
corpi del testo, la linea del percorso (gialla, larga 5) e `MIN_TAP_SIZE`,
44, l'altezza minima di ogni cosa da toccare. **Nessun colore scritto a
mano fuori da lì**: lo stile della mappa e le schermate leggono gli stessi
token, e un colore nuovo è un token nuovo. Applicato all'app con TASK-046:
mappa scura, percorso giallo, pannelli scuri, tastiere scure, barra di
stato chiara. «Draw route» è il comando giallo, con il testo scuro (e
«Run without a route», per scelta dell'utente: TASK-220); gli
altri («My position», «Search», «Cancel», «Export GPX», le forme da
toccare) sono neutri, su `surfaceRaised`, con il bordo `borderStrong`:
schiariti con TASK-086 (ADR-0081) perché sul fondo nero non si vedevano. Il segnaposto della partenza è
chiaro (`text`): quello di MapLibre è un azzurro che si confonde con il
ciano di «Start here».

| Token | Colore | Per cosa |
|---|---|---|
| `accent` | `#FFD02B` | il percorso e il comando che lo produce, «Draw route» |
| `onAccent` | `#0B0A08` | testo e icone sul giallo |
| `background` | `#0B0A08` | il fondo dell'app, nero caldo (dal TASK-339; era `#0A0A0B`, neutro) |
| `surface`, `surfaceRaised` | `#161411`, `#2C2924` | campi, schede, il pannello sopra la mappa; una superficie sopra un'altra |
| `border`, `borderStrong` | `#3D3934`, `#7B746B` | divisioni a 1 pt (dove non c'è ancora `Hairline`); bordi dei comandi (4,3:1 sul fondo, TASK-086) |
| `hairline` | `#F6F3EC33` | il testo al 20 %: le divisioni a filo di `Hairline` (TASK-339); l'unico colore traslucido, la mappa non lo usa |
| `text` | `#F6F3EC` | il testo |
| `textMuted` | `#A49D93` | etichette e righe secondarie (7,4:1 sul fondo) |
| `textFaint` | `#908980` | il testo più tenue ancora leggibile (5,7:1), non per il corpo; i nomi delle altre pagine in alto |
| `warning` | `#FF7A59` | ciò che chiede attenzione senza essere un errore (la bozza, «Sharing live», l'email da confermare…); **non** gli avvisi sul percorso, che hanno un segno a linea (TASK-444) |
| `error` | `#FF6B6B` | una richiesta fallita |
| `badge`, `onBadge` | `#E02D2D`, `#FFFFFF` | qualcuno aspetta una risposta: il numero delle richieste di follow sul pulsante di «Profile» e il pallino di «Requests» (TASK-239, rosso per scelta dell'utente); il numero è bianco, 4,6:1 |
| `energy` | `#FF6363` (scuro, fino a `#FFA3A3` al passo più chiaro); `#8F1216`–`#B71C1C` nel tono chiaro | le calorie, ovunque si vedano: riquadri della corsa e della neve, piscina, palestra, la riga del post e dell'attività, i riquadri e le righe della pagina del post (TASK-424 parte C3, scelta dell'utente del 2026-11-10: «segnate con colore rosso in tutte»); almeno 4,5:1 su `background`, `surface` e `surfaceRaised` a ogni passo. Sul giallo della palestra `energyOnAccent` `#8F1216` (6,3:1), sopra una foto `energyOnScrim` `#FF6363` (6,8:1 sul velo) |
| `food` | `#4FD08A` (scuro, fino a `#7BE3AA` al passo più chiaro); `#095428`–`#0F6B35` nel tono chiaro | quello che si è mangiato, in «Nutrition»: il suo anello, le sue colonne della settimana e il puntino accanto al suo numero, vicino al rosso di `energy` per quello che si è consumato (TASK-489 parte H, scelta dell'utente del 2026-11-26: «rosso e verde»); almeno 4,5:1 su `background`, `surface` e `surfaceRaised` a ogni passo e 3:1 su `border`, la traccia dell'anello (`theme/foodContrast.test.ts`). Mai l'unico segno: ogni anello ha la sua etichetta e il suo numero |
| `protein`, `carbs`, `fat` | `#6FA8FF`, `#B892FF`, `#FF8AC4` nel tono scuro; `#0F3F8F`–`#1A4FA8`, `#4B2696`–`#5A2FB0`, `#86174F`–`#9E1C5E` nel tono chiaro | proteine, carboidrati e grassi in «Nutrition»: gli anelli di una ricetta e le barre del diario (TASK-489 parte L, scelta dell'utente del 2026-11-27: «Sì, stessi colori»). Non sono il giallo del percorso né il rosso e il verde di consumate e mangiate; almeno 4,5:1 su `background`, `surface` e `surfaceRaised` e 3:1 su `border` a ogni passo (`theme/macroContrast.test.ts`). Mai l'unico segno: ogni anello e ogni barra ha nome e numero |
| `dish.amber`, `.tomato`, `.leaf`, `.sea`, `.plum`, `.sand` | scuro `#8A5A00`, `#A8321F`, `#2E6B2A`, `#1F5F7A`, `#6A3585`, `#6B5A3A`; chiaro `#F5C453`, `#F59A80`, `#A3D683`, `#84C8E6`, `#CDA3E8`, `#DDC59A` (un po' più chiare al passo più luminoso) | le tinte delle schede e delle copertine delle ricette (TASK-489 parte L; rese più vive il 2026-12-02 su richiesta dell'utente). Il testo ci sta sopra nel suo colore (`text`) con almeno 4,5:1 su ognuna, in ogni tono e a ogni passo (`theme/macroContrast.test.ts`); le etichette sulla tinta hanno sotto un velo del colore della pagina, che il contrasto lo aumenta soltanto |
| `scrim`, `onScrim` | `#0B0A08`, `#FFFFFF` | il buio del tour (TASK-266) e il velo sotto le parole sulle foto (`Scrim`, TASK-339); il bordo della luce |
| `startHere` | `#4DD2FF` | il segnaposto «Start here» (ADR-0040) |
| `you` | `#3D9BFF` | chi corre sulla mappa: l'anello della freccia e il suo cono su «Compass» e «Map» (TASK-519); il disegno e la linea della pagina aperta della corsa (TASK-431); nel tono chiaro `#1565C0` |
| `north` | `#FF5B4F` | la punta della freccia del nord (TASK-431); nel tono chiaro `#C42F24` |
| `strava`, `onStrava` | `#FC5200`, `#FFFFFF` | nessuno dal TASK-218: «Connect with Strava» (TASK-187) ora è l'immagine ufficiale di Strava, con i suoi colori dentro (ADR-0181); da togliere quando `tokens.ts` è libero |
| `map.*` | dal `#100F0C` al `#3F3B34` | fondo, acqua, verde, costruito, edifici, quattro livelli di strade, nomi dei luoghi |

I grigi sono quelli del TASK-339 (ADR-0293): gli stessi di prima spostati
di poco verso il giallo, nei due toni, con gli stessi minimi di contrasto
(sotto, «Il look premium»).

Quattro regole:

1. **Il giallo significa una cosa sola**: il percorso, il comando che lo
   produce e la barra che lo mostra mentre si disegna. Ciò che chiede attenzione usa `warning`, arancio: un avviso giallo
   renderebbe il colore muto. **Un'eccezione**, scelta dall'utente
   (TASK-220, ADR-0183): «Run without a route» in cima a «Draw» è giallo,
   con il testo scuro. **Un'altra**, scelta dall'utente il 2026-11-24
   (TASK-508, ADR-0409): il pulsante in fondo a «Sign up» e «Log in»,
   giallo con il testo scuro; grigio, l'unico comando della pagina si
   leggeva come secondario. Le proprie bolle nei messaggi sono di
   ADR-0403. Per tutto il resto la regola vale.
2. **Sul giallo il testo è scuro** (`onAccent`, 13,5:1). Il bianco si ferma
   a 1,5:1, sotto il minimo, e in pieno sole, dove l'app si usa, non si
   legge.
3. **«Start here» è ciano**, non più verde: su una mappa scura il verde è
   spento, e il ciano non si scambia per il percorso.
4. **Lo stile della mappa è dell'app** (`src/map/mapStyle.ts`), non si
   scarica più da OpenFreeMap: le tile e i font sono gli stessi
   (OpenMapTiles, «Noto Sans Regular»), i colori li decidono i token.
   Prima era un file altrui, che poteva cambiare sotto di noi. La mappa
   mostra fondo, acqua, verde, edifici, strade e i nomi di città, paesi e
   villaggi; non i nomi delle vie, i numeri civici e i punti d'interesse.
   Nessuno strato della mappa usa il giallo.

### Il tono e la luminosità (TASK-263, ADR-0231)

In «Settings», sezione «PREFERENCES», la riga «Tone» dopo «Units» dice
il tono dell'app («Dark» o «Light») e si apre come «Units»: i due toni,
«Brightness» con cinque passi da «Darker» a «Brighter», un'anteprima e
«Apply». Ogni tono ricorda il suo passo: scuro parte dal passo 1, i colori
della tabella sopra; chiaro dal passo 5, il bianco. L'anteprima disegna
nel tono provato il fondo, una scheda con i suoi testi, un comando neutro
e quello giallo, e un angolo di mappa con acqua, verde, due strade e il
percorso. «Apply» compare solo se l'app cambierebbe aspetto; salva la
scelta e riapre l'app, che si ricarica nel tono nuovo («MuW opens again
in the new tone.»). Chiudendo la riga senza «Apply» la prova si perde.

I colori dei due toni a ogni passo stanno in `tokens.ts` (`SHADES`, i due
estremi di ogni tono, mescolati per i passi in mezzo); il giallo, il testo
sul giallo, il rosso dei numeri e i colori di Strava sono gli stessi in
tutti. Nel tono chiaro:

- avvisi, errori e «Start here» sono più scuri (arancio bruciato, rosso
  scuro, blu petrolio), per leggersi sul chiaro;
- **il percorso ha un bordo scuro** sotto la linea gialla, il nero del
  testo sul giallo: sulla mappa chiara il giallo da solo non si vede;
- la barra di stato è scura;
- restano scure le tastiere e bianco il logo «Compatible with Strava»
  (parte B).

### Il look premium (TASK-339, ADR-0293)

Richiesta dell'utente del 2026-10-29: un'app «curata da uno studio di
design, non un template», senza stravolgere lo stile. La proposta, 16
tavole prima/dopo e le schede interne, sta sul canvas
https://claude.ai/artifact/XRMFiZ9BWbWnKkdJ9Udtjf. Sei regole, tutte in
`tokens.ts` e in `src/ui/`; niente di nativo, niente dipendenze.

1. **La scala del testo** (`font`), dal font di sistema. Una schermata
   spande uno stile e aggiunge il colore:

   | Stile | Corpo | Peso | Tracking | Interlinea | Dove |
   |---|---|---|---|---|---|
   | `display` | 44 | light (300) | −1 | 50 | la distanza sul risultato, i numeri del profilo e di fine corsa, con `fontVariant: ["tabular-nums"]` |
   | `title` | 30 | regular | −0,6 | 36 | i tre nomi in alto, il titolo di una sotto-pagina |
   | `heading` | 20 | medium | −0,3 | 26 | il titolo sopra una foto, la prima riga di una pagina vuota |
   | `cardTitle` | 17 | medium | −0,2 | 22 | il titolo di una scheda |
   | `body` | 15 | regular | 0 | 22 | il corpo |
   | `small` | 13 | regular | 0 | 18 | le righe secondarie |
   | `detail` | 12 | regular | 0 | 16 | i dettagli |
   | `label` | 11 | semibold | +1,2 | 14 | le etichette di sezione, maiuscole dove sono scritte |

   Il grassetto resta ai comandi gialli («Draw route», «Start») e agli
   88 px della corsa, letti a braccio teso. `fontSize.title` resta 25
   finché ogni schermata non passa a `font.title`, una parte alla volta.
2. **Un accento, grigi caldi.** La tabella sopra: i grigi hanno una punta
   di giallo in tutti e due i toni (un grigio senza tinta legge freddo
   accanto al giallo); il giallo è il percorso e il comando che lo
   produce, una volta per scheda; il rosso i numeri che aspettano una
   risposta. L'acqua della mappa non cambia.
3. **Immagini protagoniste.** Le schede con una foto o un disegno hanno
   il raggio `xl` (20) e nessun bordo. Sulle foto le parole stanno sopra,
   su `Scrim`: un'immagine di una colonna di 128 pixel, trasparente in
   cima e `scrim` all'82 % in fondo lungo una curva dolce, stirata sulla
   scheda (`assets/ui/scrim.png`, disegnata da `tools/ui_scrim.py`); le
   parole sopra sono chiare in tutti e due i toni. Sui disegni le parole
   restano sotto, per non coprire la figura. **Aggiornato da TASK-469 A4c
   (ADR-0383):** nel Feed le parole sopra una foto stanno su una capsula
   di vetro dentro la foto, non più su `Scrim`; le card hanno il raggio 28.
   **TASK-558 A1 e A1b (#2030, #2070):** `ui/Scrim.tsx`, `assets/ui/scrim.png`
   e `tools/ui_scrim.py` non ci sono più (nessuno li usava dalla 469); la
   stessa curva, `scrim` all'82 % lungo t² (3 − 2t), resta nel video
   (`share/videoPage.ts`).
4. **Il movimento** (`motion`): un comando toccato scende a 0,97 e
   all'85 % in 120 ms e torna in 180 (`Tap`, un Pressable animato sul
   driver nativo: al posto dell'opacità 0,6 di prima); ciò che compare
   arriva in dissolvenza in 220 ms salendo di 6 pt; i fogli salgono in
   280 ms e rallentano alla fine. Niente rimbalzi. La vibrazione al tocco
   vuole `expo-haptics`, nativo: con una build e il sì dell'utente.
   **Aggiornato da TASK-388 (ADR-0329):** ciò che si muove si assesta su una
   molla di `motion.spring` (`snappy`, `smooth`, `island`), appena oltre il
   segno e mai elastica; `Tap` scende ancora in 120 ms e torna con
   `snappy`. La vibrazione c'è dove la build ha `expo-haptics` (TASK-361),
   altrimenti niente. Con «Riduci movimento» solo dissolvenze brevi.
5. **I due toni disegnati**, non invertiti: la scala dei grigi è pensata
   due volte; `Scrim` è scuro in tutti e due; la linea gialla tiene il
   bordo scuro sul chiaro. Un tono «di sistema» che segue il telefono
   non c'è: è una scelta di prodotto ancora da chiedere.
6. **I dettagli.** Le divisioni sono `Hairline`: un pixel fisico di
   `hairline`, il testo al 20 %; i comandi tengono il bordo a 1 pt
   `borderStrong`, per trovarsi al sole (TASK-086). Una pagina vuota è
   `EmptyState`: una sagoma del catalogo in `border` che la penna
   ripassa in giallo una volta sola (1,4 s) e lascia intera — intera
   subito con «Riduci movimento» — un titolo `heading` quando la pagina
   non ha già il suo nome in alto, una frase `body` in `textMuted` e al
   più un'azione; niente scatole né punti esclamativi (TASK-509,
   precisazione ad ADR-0293: i pochi tratti gialli fermi di prima
   sembravano un caricamento bloccato). Il cuore (per «Favorites») sta in
   `src/ui/outlines.ts`; le altre sagome vengono dal catalogo.
   Le pagine vuote con un pulsante (TASK-509): il Feed «All» senza post
   ha «Record now», senza account «Log in» (apre «Profile»); il Coach
   senza allenamenti non mostra la scheda del corpo né «Based on your
   last 4 weeks» e ha «Go to your workouts» (torna a «Today»); la sua
   riga su «Today» dice allora «Tips come after your next workout»
   (TASK-535 E), e in «Workouts» sotto il titolo «This month» la riga dice
   solo «0 times» / «1 time» / «N times»; «Explore»
   senza partenza ha «My position», che chiede la posizione come «Draw»,
   e nasconde il sottotitolo finché la partenza non c'è.
   Nel foglio «Add to Feed» ogni voce ha a sinistra un'icona a linea
   bianca (TASK-509): `circle-dot` «Record now», `history` «Already
   recorded», `images` «Photos only», `file-up` «From a file», `moon`
   «Sleep», `dumbbell` «Gym workout», `clipboard-list` «Workout plan».

Arriva in parti, una PR ciascuna (`tasks/TASK-339.md`): A le fondamenta
e i tre nomi in alto (in `main` dal 2026-10-30); B Feed ed Explore (in `main` dal
2026-10-30: `FeedPost`, `RouteCard`, `ThemedCard`, `ExploredCard` e
`DrawingCard` col raggio `xl` e senza bordo, le parole di «Feed» sulla
foto su `Scrim` in `heading`, sotto i disegni in `cardTitle`, i nomi
medium, `Tap` al posto dell'opacità, `Hairline` prima delle azioni, la
distanza delle schede di «Explore» in `display`); C stati vuoti (C1, coi
testi approvati il 2026-11-23: «Favorites», «My activities» e i
«Messages» in arrivo hanno `EmptyState` col cuore, un titolo e una frase,
senza pulsante, come il «Feed»; le liste follower/seguiti/richieste e «No
message requests.» restano righe brevi, perché stanno in un riquadro
piccolo) e divisioni e tocco (C2, in PR dal 2026-10-30: nei file liberi
`Hairline` al posto delle divisioni in `border`, i bordi di riga a un pixel
di `hairline`, ogni comando con un aspetto alla pressione su `Tap`, che
prende anche un `ref`); D Profile, Settings e i fogli; E «Draw» e il risultato.

## Il logo e l'icona (TASK-159, ADR-0129; «MuW» da TASK-260, ADR-0224)

Il segno è **il cuore dell'avvio su giallo**: il percorso a cuore di
Milano, nero `onAccent` su `accent`, con il punto di partenza (lo stesso
cuore del badge in cima a «Draw», sotto). Il logo intero è il cuore con
sotto la parola «MuW», disegnata con un tratto solo di spessore costante
e gli angoli arrotondati, come il vecchio «SGRAVA»: M e W maiuscole, la u
all'altezza delle minuscole. Fino a TASK-260 il segno era una S fatta come
un percorso, con «GRAVA» accanto. I vettoriali stanno in `docs/brand/`
(`muw-mark.svg`, `muw-logo.svg`); i PNG li genera `docs/brand/make_brand.py`
(Pillow, a mano) dai punti del cuore e dai colori dell'app.

Sotto l'icona il nome è «MuW» (`name` in `app.json`). L'icona dell'app
è il cuore nero su giallo (`assets/icon.png`, 1024 × 1024, senza
trasparenza), con il tratto più sottile del badge perché il percorso si
legga. Su Android il cuore sta nel cerchio sicuro dell'icona adattiva, il
fondo è giallo e l'icona a un colore è il cuore bianco. In Expo Go sulla
schermata di casa resta l'icona di Expo Go: la nostra si vede con una
build propria. Dentro l'app il nome nell'header resta un testo, con a
sinistra il cuore su giallo (sotto; fino a TASK-392 stava in cima a «Draw»).

**La schermata di avvio** (TASK-165, ADR-0134; gialla da TASK-181): fondo
giallo `accent`, il logo nero al centro. Su iOS la parola «MuW», larga 260
punti (`assets/splash-logo-dark.png`); su Android il cuore da solo
(`assets/splash-icon-dark.png`), perché il sistema ritaglia l'immagine in
un cerchio. La genera il plugin `expo-splash-screen` da `app.json`, dove il
giallo è scritto (`#FFD02B`: `app.json` non legge i token). Nessun codice la
tiene aperta, sparisce quando l'app è pronta. Come l'icona, si vede solo in
una build propria.

**L'animazione all'avvio** (TASK-179, ADR-0147; TASK-181): dopo la
schermata di avvio, e in Expo Go al suo posto, lo schermo è giallo `accent`
dal primo fotogramma, senza nero in mezzo, e una penna disegna un cuore,
nero `onAccent`: è il percorso a cuore di Milano da 10 km, quello del
video. Sotto, il logo intero, nero (la stessa immagine della schermata di
avvio). Tempi: 0,35 s la penna aspetta sul punto di partenza, 1,6 s il
disegno, 0,45 s fermo, 0,3 s di dissolvenza sull'app; il giallo si vede
almeno 2,4 secondi. Il cuore finito resta sempre i suoi 0,45 s: se il
telefono è lento e il disegno finisce tardi, la dissolvenza aspetta.
L'app parte sotto e si carica intanto; l'animazione prende i tocchi finché
c'è e si vede una volta a ogni apertura. Sta in
`src/intro/`, sopra `App` (`index.ts`). Al lettore di schermo dice
«MuW».

**Intera una volta per versione, poi corta** (TASK-505, ADR-0405): i
tempi qui sopra sono dell'animazione intera, che si vede alla prima
apertura e alla prima dopo una versione nuova dello store (`version` di
`app.json`, non gli OTA). Le altre volte lo stesso cuore dura 1,0 s: la
penna parte subito, 0,6 s il disegno, 0,15 s fermo, 0,25 s di
dissolvenza. **Un tocco la chiude**, intera o corta: sfuma in 0,25 s da
dov'è, senza pulsanti né testi; vale anche il doppio tocco del lettore di
schermo, e il tocco resta dell'animazione, non arriva all'app sotto. Il
telefono ricorda la versione vista in `intro-seen.json`
(`intro/introSeen.ts`), letto prima del primo fotogramma; senza file, o
con un file che non si legge, l'intera.

**Il cuore su giallo** (TASK-221, ADR-0184): lo stesso cuore, fermo e
piccolo, come un logo. Un quadrato giallo `accent` con gli angoli
arrotondati (22% del lato), dentro il cuore nero `onAccent` largo il 68%
del lato, con il punto di partenza; il tratto è 1/16 del lato, più spesso
di quello dell'avvio, perché il cuore si legga alla misura di una parola.
In cima a «Draw» stava a sinistra di «MuW», 32 punti, alto quanto il
titolo; da TASK-392 sta così nell'header delle pagine della barra, e
«Draw» non ha più il logo. È solo un'immagine: il lettore di schermo legge il nome accanto.
Un componente solo, `src/intro/HeartBadge.tsx` (`size`), per ogni posto
dove il cuore su giallo compare. In «Explore» stava anche accanto al
titolo (TASK-222): da quando l'header lo ha su ogni pagina erano due, uno
sopra l'altro, e quello di «Explore» è tolto (TASK-508, scelta
dell'utente del 2026-11-24).

**Il tour della prima apertura** (TASK-266, ADR-0235): finita
l'animazione, la prima volta, il resto dello schermo si scurisce
(`scrim`, opacità 0,82, in entrambi i toni) e una parte vera dell'app
resta nella luce, con un bordo `onScrim` di 2 punti; sotto o sopra, in una
scheda `surface`, un titolo, una o due righe e in fondo otto puntini,
«Skip» e «Next» (chiaro su scuro, mai giallo). Otto passi: benvenuto (senza
luce, la scheda al centro), «START», le forme (con «Paddle» un testo suo),
la distanza, il fondo di «Draw» con «Draw route», sport e «Profile», poi
il tour va su «Explore» e su «Feed», che restano nella luce sopra la
scheda, e finisce su «Draw» con «Let's go». Una parte sotto il bordo viene
portata in vista scorrendo, e alla fine «Draw» torna in cima. «Skip» per i
primi 5 secondi del tour non si tocca e dice i secondi che mancano,
«Skip (5)»; il conto si ferma mentre il telefono chiede la posizione. I
tocchi sull'app aspettano la fine del tour. Il tour non torna, salvo
«Watch the tour» nella guida (qui «Skip» si tocca subito).

**«Guide»** (TASK-266): senza account è l'ultima riga di «Profile»,
sotto il modulo, come le righe di «ABOUT», con l'icona a linea
`circle-help` di Lucide in `textMuted` (TASK-444). Apre «How MuW works» con
il nome «Guide» e sopra il testo «Watch the tour», che chiude «Profile» e
rifà il tour; «←» torna a «Profile». **Con un account la riga non c'è più**
(TASK-457, scelta dell'utente del 2026-11-12: «Guide» e «Help» aprivano la
stessa pagina): resta **«Help» in «Settings»**, sotto «ABOUT», con lo
stesso testo e lo stesso pulsante.

## Le due schermate

Due, senza librerie di navigazione (TASK-051, scelta dell'utente). La
prima ed «Explore» sono due delle tre pagine affiancate (sotto, «Le
pagine»):

1. **«What to draw»**, all'apertura: la pagina «Draw». Dall'alto: il nome
   «MuW», con a sinistra il cuore su giallo (TASK-221, sopra), e il
   pulsante «🏃 Run without a route» (TASK-149, sotto; «🚴 Ride
   without a route» con «Bike», TASK-190), col bordo e senza giallo dal
   TASK-361 (ADR-0307): il giallo pieno è solo di «Draw route». Tre passi
   numerati (TASK-361): **«1 START»**, la
   scheda che dice da dove partirà il percorso («📍 Via Roma, Levico
   Terme» col GPS),
   con, quando servono, il rimando alle Impostazioni e la ricerca del
   luogo; l'errore della mappa; **«2 WHAT YOU DRAW»**, le forme del
   catalogo in una griglia di due righe con «See all» (quella scelta ha il
   bordo chiaro; ogni forma è il suo contorno vero a linea, nel colore del
   testo, non un'emoji: `ShapeGlyph`, TASK-444, dal catalogo del motore
   come la forma in scala, a penna alzata dove il catalogo l'ha — gli occhi
   di una faccia senza la riga che li raggiunge), «Type another shape» per un'altra parola e la forma sulla
   mappa vera attorno alla partenza (TASK-449; in scala senza
   partenza); **«3 DISTANCE»**, grande, fra − e + di mezzo km, col tempo
   stimato sotto; subito sotto la
   distanza, mentre il server ha il gioco, la riga «PLAY» (TASK-327, sotto
   «“Play”: la collezione delle forme»); poi, con la corsa, «NEAR YOU»
   (TASK-306, sotto «Le forme pronte vicino a te»). Le due righe «CITY
   TOURS» e «PICTURES» di TASK-280 non ci sono più (TASK-329, ADR-0287): le
   idee stanno in «Ask for a route» di «Explore». In fondo, fermo mentre
   il resto scorre, «Draw route», che dice cosa disegna («Draw a 7.8 km
   circle», TASK-361); la pagina finisce sotto di lui, così l'ultima
   scheda non resta coperta. Sopra, solo mentre il telefono scarica
   le sue prime mappe (TASK-214, parte C), una riga piccola e grigia:
   «Downloading the maps of your area (10 MB) so routes work without
   signal.», con il peso vero; finito il download, sparisce.
2. **La mappa**, che si apre con «Draw route» e chiede il percorso. La
   mappa va da bordo a bordo, con «←» in alto a sinistra; sotto, una
   scheda con l'attesa, il risultato o il problema. All'apertura la mappa
   mostra l'Italia intera, poi la partenza con un segnaposto, a zoom 15
   (qualche via attorno); con un percorso, la linea e la mappa inquadrata
   su di lui. Si sposta e si ingrandisce con le dita: i pulsanti + e − non
   ci sono più (TASK-175, chiesto dall'utente). L'attribuzione dei dati è
   sempre visibile in basso, per intero, coi colori del tema (`surface`,
   `textMuted`, link `text`; TASK-443); i suoi link si aprono nel browser
   del telefono.

   **L'inquadratura** (TASK-443): il percorso entra sempre tutto, sotto la
   barra di stato e sopra l'attribuzione, con 16 px di respiro, e mai sotto
   un pulsante: se toccherebbe «←», il tipo di mappa o la freccia del nord
   scende sotto la loro riga. Con lui entra la sagoma tratteggiata della
   forma chiesta (TASK-442). Quando la scheda sotto cambia altezza la mappa
   si inquadra di nuovo, se l'utente non l'ha mossa. Una corsa senza
   percorso finita, o riaperta, si inquadra allo stesso modo sulla sua
   traccia, risalite dello sci comprese (TASK-478). Mentre si registra mai:
   la mappa segue chi corre. Dove il motore ha
   spostato l'inizio c'è una bandierina in un tondo ciano (non una goccia,
   che è la partenza chiesta) con «Start here» nei colori di un controllo:
   sopra la bandierina, o sotto quando sopra finirebbe nella barra di stato
   o sotto un pulsante.

   **Il tipo di mappa** (TASK-264, ADR-0232, chiesto dall'utente): in alto
   a destra, di fronte a «←», un pulsante tondo con due fogli; mentre si
   corre sta sotto la barra delle svolte. Toccato, sotto compaiono
   «Standard», «Satellite» e «3D», con la spunta su quello mostrato.
   **Standard** è la mappa scura di sempre. **Satellite** sono le foto
   aeree di Esri, con i nomi dei paesi in chiaro sopra e il credito
   «Powered by Esri». **3D** è la mappa scura inclinata a 55° con il
   rilievo vero e la sua ombreggiatura, come in Strava e komoot; niente
   edifici in piedi, che coprivano il percorso. Il cambio non ricarica la
   mappa: percorso, segni e inquadratura restano, e un percorso inquadrato
   si inquadra di nuovo con la nuova inclinazione. La scelta resta per la
   volta dopo. Le mappe piccole di «Feed» ed «Explore» restano standard.

3. **«Explore»** (TASK-126, variante C di TASK-092), la pagina a destra
   di «Draw» (TASK-154): «Best near you», i percorsi
   migliori che partono entro 5 km dalla partenza scelta, tutti, i migliori
   per primi. **I percorsi sono schede, due per riga**
   (TASK-167, ADR-0135, scelto dall'utente): in alto il disegno, largo
   quanto la scheda, giallo su fondo scuro, con la somiglianza in un angolo
   («97%»); sotto, forma e km («Star · 5.1 km») e città e distanza dalla
   partenza («Trento · 450 m away»). **Sotto la linea c'è la mappa** della
   zona, con i nomi dei paesi (TASK-174, ADR-0142, chiesto dall'utente): è
   la foto di «Feed» (TASK-162), fatta dalla stessa pagina nascosta; finché
   non arriva la scheda è la linea sul fondo scuro, e senza rete resta
   così. Il credito della mappa non è su ogni foto, che è larga mezzo
   telefono: sta una volta sola sopra le schede, «Maps: OpenFreeMap ©
   OpenMapTiles · Data from OpenStreetMap». **Un percorso inclinato ha la
   scheda girata** (TASK-232 parte B2, ADR-0195): la linea e la foto della
   mappa sotto sono girate dall'altra parte, così il disegno si legge
   dritto già nell'elenco, come poi sulla mappa; i nomi dei paesi restano
   dritti. Una scheda che non dice l'inclinazione resta col nord in alto.
   **Niente filtri** (TASK-176,
   ADR-0144, chiesto dall'utente: «toglimi i filtri, non mi piacciono»):
   fino a TASK-167 sopra le schede c'erano «Shape» e «Distance». Toccata
   una scheda, il percorso si apre sulla
   mappa con «Export GPX» e «Back to the list»; «←» torna all'elenco. Da
   TASK-145 ha anche «Start» (sotto). **Un dito che scorre sopra una scheda
   non la apre** (TASK-196, come in «Feed» da TASK-188): «Explore» è
   l'ultima pagina, uno swipe verso sinistra non fa scorrere niente e il
   dito alzato sopra una scheda contava come un tocco. La scheda ricorda
   dove il dito è sceso e ignora un dito che si è mosso più di 12 punti;
   vale per ogni scheda di questo tipo: i percorsi di «Best near you», gli
   esempi di una città, i preferiti in «Profile».

   **«RECOMMENDED»** (TASK-092, ADR-0229): sopra le schede dei percorsi
   vicini, con un account, una riga che scorre di lato con al più 10
   percorsi consigliati dall'API (`GET /recommended`): prima i disegni
   venuti meglio, a pari percento i più apprezzati (reazioni ai disegni
   pubblicati) e poi i più corsi e tenuti fra i preferiti. Le schede sono
   quelle di «Best near you», larghe come quelle di «NEARBY TOWNS» (due e
   il bordo della terza); un tocco apre il percorso sulla mappa come le
   altre, con «Start». Etichetta grigia in maiuscolo come «NEARBY TOWNS»
   (it «CONSIGLIATI», de «EMPFOHLEN», es «RECOMENDADAS», fr
   «RECOMMANDÉS»). **Senza account, senza percorsi vicini, senza rete o
   con un'API che non la conosce la riga non c'è**, e la pagina è come
   prima. Il token si legge dal portachiavi a ogni nuovo punto: chi entra
   con la pagina già aperta vede la riga al punto o alla città dopo.

   Sopra l'elenco (TASK-129): **«City»**, il campo «Search a city» per
   qualsiasi città del mondo (l'elenco e la richiesta partono dal suo
   centro, «Change» torna alla partenza). **In fondo alla pagina**, sotto
   gli esempi della città e l'elenco (TASK-157, chiesto dall'utente), e
   **sempre aperto** da TASK-329 (prima era una riga discreta da toccare):
   **«Ask for a route»**, con in cima le nostre idee (sotto, «Le idee
   dall'Europa»), poi le categorie e una
   richiesta in parole («a romantic heart», «famous places in Paris,
   15 km») e «Make my route», giallo come «Draw route». Il percorso si
   apre sulla mappa coi luoghi: pallini chiari col nome quelli da cui
   passa, più tenui quelli trovati e non raggiunti (token `stop`). Sotto,
   km, forma, città, somiglianza, «Passes by N of the M … found» coi nomi,
   «Export GPX» e «Back to Explore». Se i luoghi verificati sono troppo
   pochi, la scheda lo dice.

   **Da TASK-134** il percorso è: città → categoria → percorso, due tocchi.
   «City» mostra in alto le città recenti (↺, le ultime 5, salvate sul
   telefono) e una fila di città di tutto il mondo (New York, London,
   Paris, Tokyo, Rome, Milan, Torino, Barcelona, Dubai…): un tocco la
   sceglie, il centro viene dall'API, mai scritto nell'app. **I nomi della
   fila sono nella lingua dell'app** (TASK-508, scelta dell'utente del
   2026-11-24): «Londra», «Mailand», «Nueva York»; all'API si chiede
   sempre il nome inglese, e con quello il telefono tiene la città. Sotto, «Type a
   city» suggerisce le città mentre si scrive (da 2 lettere, pausa 250 ms).
   **La prima voce della fila è «Near me»** (TASK-176, ADR-0144), con
   il segno della posizione, un anello col suo centro: è accesa finché non
   si sceglie una città, e da una città riporta ai percorsi vicini alla
   partenza. La città scelta è la voce accesa della fila, e il suo nome
   intero sta sotto il titolo della pagina. Prima c'era un pulsante «My
   start» accanto al nome della città: l'utente non lo trovava chiaro.
   «Ask for a route» ha le categorie come
   pulsanti, Food per prima (Famous Places, Romantic, Best Views, Shopping,
   Culture, Nightlife, Hidden Gems, Running, Walking, Family, Photography,
   Local Experience), ognuna con «in <città>» sotto: un tocco chiede
   «Food in New York». Il campo libero resta, con un esempio per la città.
   Ciò che si tocca si attenua (opacità), niente si sposta.

   **Da TASK-138** il campo è «Type a city or a place»: a metà parola
   suggerisce città e luoghi (monumenti, piazze, quartieri, vie), al più 6,
   nell'ordine del servizio. Ogni voce ha due righe: il nome, e sotto
   «City centre · Veneto, Italy» per una città o la sua città per un luogo
   («Verona, Italy»). Invio sceglie il primo suggerimento. Scelto un luogo,
   le categorie dicono «near Verona Arena» e chiedono il tema dal suo punto
   (le parole sono solo «Food»); l'esempio del campo libero non nomina
   città.

   **Da TASK-143** «Ask for a route» mostra due categorie, Food e Famous
   Places, e una terza tessera «More…» («11 more») che apre tutte le 13;
   tre tessere per riga. **Da TASK-329** le categorie in vista sono
   quattro, quelle delle idee: Famous Places, Best Views, Hidden Gems,
   Photography; «More…» («9 more») apre le altre, Food per prima. Scelta una città senza percorsi consigliati entro
   5 km, sotto «City» compare **«EXAMPLES IN VERCELLI»**: cuore, cerchio e
   stella da 5 km dal centro, chiesti da soli, uno alla volta, il cuore per
   primo. Sono schede come quelle di «Best near you», due per riga
   (TASK-167): una scheda dice «Drawing…» o «Next» e nel posto del
   disegno ha la sagoma della forma in grigio (`borderStrong`, il
   contorno del catalogo; TASK-509 — lo stesso per «Not drawn», per la
   forma in arrivo fra le schede di una città, per «NEAR YOU» in «Draw» e
   per l'«Explore» della pagaia; le parole restano col posto vuoto), poi
   ha il disegno, i km e la somiglianza, il nome del
   paese sotto («Vercelli») e la mappa sotto la linea come in «Best near
   you» (TASK-174), con il credito della mappa una volta sotto le schede;
   un tocco apre il
   percorso sulla mappa con «Export GPX» e «Back to Explore». Se la mappa
   della zona
   non si scarica, un messaggio solo e «Try again». Gli esempi pronti
   restano sul telefono (ultime 8 città): la volta dopo sono subito lì.
   Restano anche sull'API (TASK-168, ADR-0136): in una città che qualcuno ha
   già aperto, o disegnata prima con `draw_examples`, le tre schede hanno
   il disegno appena scelta la città, senza «Drawing…».

   **Da TASK-176** (ADR-0144, chiesto dall'utente: le prime tre il più
   in fretta possibile, e intanto altre mentre si sceglie): dopo cuore,
   cerchio e stella l'app continua da sola con **luna, cavallo, lumaca,
   testa di cane e testa di coniglio**, le forme del catalogo che a 5 km
   dal centro vengono meglio, sempre una alla volta. Ognuna diventa una
   scheda quando tocca a lei («Moon», «Drawing…») e poi ha il disegno, in
   coda alle prime tre; quelle ancora in attesa non si annunciano, e una
   che non riesce non compare, senza messaggi. Finché ne arrivano la nota
   sotto il titolo finisce con «Three first, more while you choose.».
   La prima scheda resta il cuore, ma **il primo a essere chiesto è il
   cerchio**: la sua zona contiene quella di tutte le altre forme, così una
   città nuova per l'API scarica una mappa sola (col cuore per primo ne
   scaricava due). Per questo all'inizio il cuore dice «Next» e il cerchio
   «Drawing…».
   **Una città con percorsi consigliati** mostra quelli, senza la sezione
   degli esempi, e in più fa disegnare le forme che non ha fra quelle otto:
   si aggiungono in coda alle sue schede, uguali alle altre («Moon ·
   5.3 km», «Milano · 20 m away», con la mappa sotto la linea), con la
   scheda «Drawing…» per quella in corso. La città vi è chiamata come sulle
   schede del catalogo («Milano», non il «Milan» della ricerca). Senza una
   città scelta («Near me») non si disegna niente.

   **Da TASK-192** (ADR-0155, chiesto dall'utente: «premo su Caldonazzo e
   mi vengono fuori Levico … bisogna lavorare anche sul paese
   selezionato»): un percorso è **del luogo scelto** solo se parte entro
   1,5 km dal suo punto; gli altri, entro i 5 km, sono **dei vicini**. Un
   paese o una frazione accanto a una città con percorsi (Caldonazzo o
   Barco accanto a Levico) è come una città senza percorsi consigliati:
   prima la sezione «EXAMPLES IN CALDONAZZO» con cuore, cerchio e stella
   dal suo centro e poi le altre forme; sotto, l'etichetta **«NEAR
   CALDONAZZO»** e le schede dei vicini («Levico · 3.3 km away»), già lì
   mentre gli esempi si disegnano. In quel caso i disegni del feed
   nell'attesa non compaiono, e il credito della mappa resta uno solo. Una
   città con percorsi suoi mostra quelli e le forme aggiunte, poi, se ce
   ne sono, i vicini sotto la stessa etichetta. Con «Near me» resta una
   lista sola, senza etichetta.

   **Da TASK-236** (ADR-0200, chiesto dall'utente: «favorisci la sezione
   Near me con una sottocategoria con le città vicine a me … massimo
   quattro»): con «Near me», sotto la fila delle città c'è **«NEARBY
   TOWNS»**, una fila di schede da scorrere, fino a sei posti intorno
   alla partenza, dal più vicino: quattro paesi (i più grandi entro 20 km,
   o fino a 50 dove sono pochi) e i due posti più vicini di tutti, anche
   piccoli (da Caldonazzo: Tenna, Calceranica, Levico, Pergine, Trento,
   Borgo). Una scheda è larga il 42% della pagina: due intere e l'orlo
   della terza. Dice il nome e la distanza («Levico Terme», «2.9 km
   away»; da 10 km in su senza decimali) e mostra un campione disegnato
   nel paese, sulla sua mappa: il cuore, o il cerchio finché il cuore non
   c'è; prima, «2.9 km away · Drawing…» e il riquadro vuoto. Un tocco apre
   il paese come città scelta, e va fra le città recenti. Mentre la
   sezione è sulla pagina l'app fa disegnare al server cerchio, cuore e
   stella di ogni paese, uno alla volta: il paese si apre con le prime tre
   schede pronte. Il credito delle mappe resta uno: quello della pagina
   quando ha percorsi, altrimenti sotto la fila. Senza paesi intorno, o se
   l'API non risponde, la sezione non c'è. I testi, nelle cinque lingue:
   «NEARBY TOWNS», «{km} km away», «{town}, {km} km away» (VoiceOver).

   **Da TASK-283** (ADR-0243, chiesto dall'utente: «aggiungere foto delle
   città»; le scelte sono sue, l'ordine è cambiato con **TASK-350**,
   ADR-0302): la scheda di un paese che ha una foto mostra **prima il
   disegno sulla mappa**, e con uno swipe la foto; due pallini in alto
   dicono quale si vede. Dall'ultima pagina lo swipe passa alla fila. Finché
   il disegno non c'è, la scheda è vuota con «Drawing…»; un paese il cui
   disegno fallisce mostra la sola foto. In basso a destra sulla foto, in
   piccolo, bianco su una fascia scura in tutti e due i toni, il credito
   che la licenza chiede: «© LBM1948 · CC BY-SA 4.0»; su una scheda
   stretta si accorcia l'autore, mai la licenza. Una foto di pubblico
   dominio o CC0 non ha scritte. Un paese **senza foto**, o la cui foto non
   si carica, ha solo la pagina con mappa e campione. Il credito delle mappe
   sotto la fila c'è solo se una scheda mostra una mappa. Nessun testo
   nuovo: autori e licenze sono quelli di Wikimedia
   Commons.

   **Da TASK-163**, chiesto dall'utente: finché uno dei primi tre esempi è
   «Next» o «Drawing…», sotto «EXAMPLES IN …» c'è **«MEANWHILE, FROM THE FEED»**,
   con una riga che dice perché si aspetta (la prima volta in una città la
   mappa si scarica: fino a un minuto) e 5 disegni del feed d'esempio
   (TASK-156), uguali a come sono in «Feed». Partono da un punto del feed
   che dipende dalla città: città diverse, disegni diversi per primi.
   Arrivato l'ultimo esempio i disegni restano, e la riga dice «The shapes
   of this city are ready above.»; spariscono cambiando città. Una città
   con gli esempi già sul telefono non li mostra. «Ask for a route» resta
   in fondo, sotto i disegni.

   Le città in evidenza nella fila (New York, London, Paris, Tokyo, Rome,
   Milan, Torino, Barcelona, Dubai, Amsterdam, Lisbon, Sydney, San
   Francisco) hanno cuore, cerchio e stella da 5 km già nel catalogo
   (TASK-163): toccata la città, sono subito righe di «Best near you»,
   senza «Drawing…». Berlin non ancora: li disegna al tocco, come una città
   cercata.

   **Da TASK-279** parte A (aggiunta ad ADR-0144; chiesto dall'utente il
   2026-10-11, «in Explore frasi con l'alzata di penna», per ora parole;
   parole e distanze scelte da lui il 2026-10-13): dopo le otto forme una
   città scelta scrive **sei parole** dal suo centro, lettere tonde e la
   penna alzata fra una lettera e l'altra: **CIAO, LOVE, AMORE, RUN, HELLO,
   MUW**. Ognuna alla distanza minima che il motore accetta, 3 km a
   lettera: RUN e MUW 9 km, CIAO e LOVE 12, AMORE e HELLO 15 (a 5 km come
   le forme l'API le rifiuta). Sotto gli esempi della città, o sotto le
   sue schede se ha percorsi consigliati, c'è la riga **«WORDS»**
   («PAROLE», «WÖRTER», «PALABRAS», «MOTS»), etichetta grigia in
   maiuscolo come «NEARBY TOWNS», con schede larghe come le sue (due
   intere e l'orlo della terza) da scorrere: la parola e i km («RUN ·
   9.6 km»), la città, la somiglianza, la mappa sotto il disegno; i tratti
   a piedi fra le lettere non si disegnano. Le parole si chiedono una
   alla volta come le forme in più, la più lunga per prima: una diventa
   scheda quando tocca a lei («Drawing…»), una che non riesce non
   compare, e senza parole la riga non c'è. Una città che ha già una
   parola fra i suoi percorsi (CIAO nel catalogo) non la riscrive.
   Restano sul telefono con gli esempi e sull'API: una seconda apertura
   le mostra subito, senza chiederle. Un tocco apre la parola sulla mappa
   come gli esempi, con i tratti a piedi, «Start», «Export GPX» e, sotto
   il titolo, «9.0 km of letters + 0.6 km walking between them» come in
   «Draw». Con «Paddle» niente parole.

   **Da TASK-145** ogni percorso di «Explore» aperto sulla mappa
   (consigliato, esempio, a tema) ha «Start», giallo, sopra «Export GPX».
   Questi percorsi arrivano senza indicazioni: al tocco l'app le chiede
   all'API (`POST /route-directions`) e il pulsante dice «Getting
   directions…»; poi la navigazione parte come per un percorso disegnato
   (sotto, «La navigazione»), lungo la linea di «Explore». «Stop» e la fine
   della corsa tornano alla sua scheda. Le indicazioni avute restano finché
   la scheda è aperta: un secondo «Start» non aspetta. Se non arrivano, la
   scheda dice perché in rosso e «Start» riprova; «Back to the list» o «←»
   lasciano perdere l'attesa.

   **Da TASK-151** un esempio di città aperto sulla mappa ha le tessere
   «A · B · C» (sotto, «Il risultato»), sopra «Start», quando l'API ha
   mandato delle alternative: A è il percorso del motore. Una tessera
   toccata diventa il percorso: km e somiglianza della scheda, la linea
   sulla mappa, «Start» e «Export GPX» sono i suoi. Mentre si aspettano le
   indicazioni la scelta resta ferma. Da TASK-155 gli altri percorsi sono
   linee grigie sulla mappa, sotto quello scelto, e spariscono durante la
   corsa. Un percorso consigliato o a tema è uno
   solo: niente tessere. Gli esempi salvati prima si ridisegnano una volta.

Passare da una schermata all'altra:

- «←» torna alla scelta con forma e distanza di prima. Se il percorso è
  ancora in calcolo, lo abbandona, come «Cancel».
- «Cancel» torna alla scelta. Una forma toccata dopo un problema anche.
- «Try N km» ridisegna restando sulla mappa.
- «Draw route» con forma, distanza e partenza di un percorso già disegnato
  lo mostra di nuovo, senza chiederlo di nuovo all'API.

La mappa resta caricata anche sotto la prima schermata: andare e tornare
non la ricarica. La scheda sta sotto la mappa, non sopra, così non copre
l'attribuzione; i margini seguono la tacca e la barra in basso di ogni
telefono.

## Le pagine e la barra di schede (TASK-367, ADR-0311; lo swipe TASK-379, ADR-0323; prima TASK-154, ADR-0124, e TASK-278)

Con TASK-367 parte A (scelta dell'utente) le pagine non stanno
più affiancate: **una barra di schede in basso**, come Instagram, cinque
icone senza parole sopra l'home indicator: **casa** «Feed», **matita**
«Draw», **aereo di carta** «Messages», **lente** «Explore», **la propria
foto** (o l'iniziale, o una figura) il profilo. Le icone sono di Lucide (ISC,
`assets/ui/tabs/LICENSE-lucide.txt`), PNG bianche colorate dai token: la
scheda sullo schermo ha il tratto più spesso e il colore del testo, le altre
il tratto sottile e `textFaint`; la foto del profilo attivo ha un bordo
sottile del colore del testo. Niente giallo: è del percorso. Su «Messages»
un numero rosso con le conversazioni nuove e le richieste; sul profilo
quello delle richieste di follow. VoiceOver legge ogni scheda col suo nome
(«Messages, 3 waiting») e quella sullo schermo come selezionata.

**Il vetro della barra** (TASK-469 A1, ADR-0383, «Capsula»; prima era
`background` al 95% attaccata in basso): la barra è una capsula di vetro
che galleggia, staccata di `space.lg` dai lati e alzata sopra l'indicatore
home (a 8 pt dal bordo dove non c'è). Il vetro è il fondo del tono velato
all'88% (`glass` in `tokens.ts`, `src/ui/Glass.tsx`), con un filo di luce
in cima, un bordo sottile e un'ombra morbida: senza blur si riconosce da
questi, non dalla trasparenza, ed è il prezzo dei 4,5:1 sopra una foto
bianca o nera. La capsula della scheda attiva è il testo al 12%; le icone
spente sono `textMuted`. Con «Riduci trasparenza» la barra è `surface`
opaca, con «Aumenta contrasto» opaca col bordo `borderStrong`. La fascia
sotto la barra resta alta quanto prima: le pagine non ci passano sotto.

**La barra in vetro vero** (TASK-469 B2, scelta dell'utente del
2026-11-26; in `main` dal 2026-11-27 con #1562, arriva con la build
nativa di quel taglio): dove il
telefono disegna il vetro vero (iOS 26 e seguenti, un'app costruita con
`expo-glass-effect`) la capsula è il vetro di iOS e **la barra galleggia
sopra le pagine**, che le passano sotto fino al bordo; la sfocatura tiene
leggibili le icone sopra quello che passa dietro. Su ogni altro telefono
la barra è quella descritta sopra: col vetro velato non galleggia, perché
senza sfocatura il testo di un post si leggerebbe dietro le icone. Con
«Riduci trasparenza» e «Aumenta contrasto» la barra galleggia opaca.

**Cosa si disegna sul vetro vero** (misurato il 2026-11-26 e il 27): il
vetro di iOS si schiarisce e si scurisce con quello che ha dietro, e un
colore fisso sopra non lo segue. Quindi il vetro vero è sempre velato col
fondo del tono, mai giallo. Su barra e header (`glass.realTint`, il 60 %
o poco più) quello che ci sta sopra è nel colore pieno del testo, mai nel
secondario. Un foglio prende un decimo in più (`glass.realSheetTint`) e
lì tiene 4,5:1 anche il testo secondario. Una superficie nuova in vetro
vero si prova con una foto bianca dietro nel tono scuro e una nera nel
chiaro, e si misura, prima di chiedere un sì.

**Il vetro vero e l'opacità**: sotto un genitore la cui opacità parte da
0 il telefono non disegna mai il vetro, nemmeno quando l'opacità arriva a
1. Una superficie che entra con una dissolvenza — ogni foglio con
«Riduci movimento» — resta quindi opaca (`useGlassSheet()` lo fa da
sé), oppure accende il vetro col suo interruttore, `glassEffectStyle`,
come la fascia dell'header.

Due regole che valgono già oggi. **Una pagina nuova della barra delle
schede** chiede la stanza con `useTabBarRoom()` (`src/tabs/tabBarRoom.ts`)
e la aggiunge alla fine del suo scorrimento e sotto quello che tiene in
basso; poi si mette nella lista di `src/tabs/TabBarRoom.test.tsx`. La
stanza è 0 finché la barra non galleggia. **`expo-glass-effect` non si
importa mai direttamente**: sempre attraverso `src/ui/NativeGlass.tsx`,
che lo carica solo dove c'è e altrove disegna il vetro velato.

Una terza, per quando il pacchetto sarà in `main`: **nei test il vetro
vero c'è**, perché il finto modulo di jest-expo risponde di sì. Un test
che monta lo shell delle schede senza dire altro vede la barra e l'header
che galleggiano. Chi prova il vetro velato lo dichiara, sostituendo
`requireOptionalNativeModule("ExpoGlassEffect")` di `expo` con `null`.

**Il movimento della barra** (TASK-388, ADR-0329): dietro la scheda attiva
una capsula morbida (`surfaceRaised`) che scivola alla nuova con la molla
`glide`, smorzata criticamente: parte al tocco, prima che la pagina sia
costruita, e si ferma sulla scheda senza superarla (A2, 2026-11-05); con lo
swipe segue il dito, e dal profilo al Feed fa il giro uscendo a destra ed
entrando da sinistra. L'icona premuta scende a 0,9 e torna con la stessa
molla; quella che prende la scheda sale di 1,5 pt e passa dal contorno al
pieno in dissolvenza. Una vibrazione leggera solo quando un tocco cambia scheda. Con
«Riduci movimento» la capsula compare in dissolvenza dove va, le icone
solo sfumano.

**I segmenti che scivolano** (TASK-469 A2, `src/screens/Segmented.tsx`):
la scelta fra due o tre (la partenza, forma o parola) è una pillola sola,
`surfaceRaised` col bordo `borderStrong`, che scivola sotto la nuova con la
stessa molla `glide` della barra e si ferma senza superarla; un tocco
mentre viaggia la manda avanti da dov'è. Le parole stanno sopra e restano
leggibili; quelle lunghe vanno a capo. Con «Riduci movimento» la pillola
compare in dissolvenza dove va.

**La pista di vetro** (TASK-469 A3): la pista dei segmenti è una capsula di
vetro posata nella pagina, non sospesa: il fondo velato col filo di luce
in cima e un bordo sottile, senza ombra portata (`segmentTrackFace`). La
pillola esce dalla pista: una luce in cima e un'ombra corta, il bordo
`borderStrong` resta (`segmentPillFace`). Chi passa un suo fondo (le
schede del Feed, il pannello del percorso, Play su `surface`) lo tiene, e
bordo e luce si aggiungono. Con «Riduci trasparenza» la pista è il fondo
opaco col bordo `border`, con «Aumenta contrasto» col bordo
`borderStrong`; la pillola resta piatta. Le schede di Play (`PlayTabs`)
hanno lo stesso aspetto, con la loro molla e il loro tick.

**I chip in rilievo** (TASK-469 A4a, `src/ui/glassRaise.ts`): i chip delle
città in Explore e quelli della ricerca (`FilterChip`) escono dalla pagina
come la pillola dei segmenti: un filo di luce in cima e un'ombra corta. Non
aggiunge colore: ognuno tiene il suo, il giallo del chip scelto compreso.
Con «Riduci trasparenza» e «Aumenta contrasto» restano piatti. Lo hanno
anche (A7c-1) i chip di «Share your run», del post di sole foto e del
composer, di «Tag people» e di chi può vedere, dei tag dell'outfit, di
«Style», del sonno, del calendario e «Share live», e (A7c-2) quelli
dell'obiettivo in palestra, dei posti della pagaia, della lunghezza della
vasca e della giornata sulla neve, e (A7c-3) i chip condivisi della
palestra (`gymStyles.chip`): il riposo, la scelta dell'esercizio, la
guida e la storia dell'esercizio, «l'ultima volta», Coach e il post
della scheda, e (A7c-4) i chip delle opzioni della schermata del volo.
Lì il rilievo è nel vetro dell'aspetto del volo («Dark» o «Sunlight»),
che può non essere il tono dell'app: una pagina con un aspetto suo passa
il suo vetro a `glassRaise`, non usa quello dell'app.

**Le card di Explore** (TASK-469 A4b, `src/explore/RouteCard.tsx`): il
raggio delle card del vetro, 28 (`radius.card`), e un bordo di vetro
disegnato sopra la card perché disegno e foto non lo coprano (`cardEdge`:
filo e luce in cima; con «Aumenta contrasto» il bordo `borderStrong`, con
«Riduci trasparenza» niente, come prima). La percentuale in alto a destra
è una capsula di vetro posata (`segmentTrackFace`), mai gialla. Le parole
restano sotto il disegno.

**Le card del Feed** (TASK-469 A4c, `src/feed/FeedPost.tsx`): raggio 28.
Sopra una foto titolo e numeri stanno su una capsula di vetro posata
dentro la foto, a 8 pt dal bordo, coi lati corti tutti tondi (scelta
dell'utente), al posto della sfumatura `Scrim`: il titolo in `text`, i
numeri in `textMuted`, le calorie nel loro rosso, tutti a 4,5:1 sul vetro
sopra una foto bianca o nera. Il contatore delle foto è una capsula di
vetro. Con «Riduci trasparenza» e «Aumenta contrasto» la capsula è opaca.
Sotto il disegno le parole restano come prima.

**L'header di vetro** (TASK-469 A5 e A5b, `src/tabs/AppHeader.tsx`,
`src/tabs/headerScroll.tsx`): la campanella e lo sport sono due cerchi di
vetro in rilievo, col bordo forte dei comandi (`headerGlass`); il numero
rosso resta sulla campanella. In cima a una pagina l'header ha il colore
della pagina e nessuna linea sotto; quando la pagina scorre di più di 4 pt
prende una fascia di vetro con il filo di luce in basso e un'ombra corta
sul contenuto, in 200 ms (subito con «Riduci movimento»), e la lascia
quando la pagina torna in cima. Conta la pagina sullo schermo: cambiando
scheda l'header segue quella nuova. Ogni pagina lo dice con
`useHeaderScroll()` sul suo scroller principale (Disegna, Explore,
Explore sull'acqua, Messaggi, Profilo, «Today» e «Days» dello sci, A5c;
«All» e «Following» del Feed, A5c-2, dove parla solo la scheda sullo
schermo e una scheda nascosta rimette l'header a riposo);
una pagina che non lo dice tiene l'header a riposo, e una che se ne va
lontana dalla cima lo rimette a riposo. Con «Riduci trasparenza» la fascia è opaca
con la linea sottile, con «Aumenta contrasto» opaca col bordo forte. Il
contenuto non passa sotto l'header: per quello serve la parte B. L'header
sta sopra le pagine delle schede con uno `zIndex`, e resta dentro lo
shell: la radice di `TabShell` è tenuta con `collapsable={false}`, così
non esce sopra le pagine aperte sopra l'app (una conversazione, «Message
requests»).

**I gruppi di Impostazioni** (TASK-469 A6, `src/settings/settingsGroup.ts`):
ogni gruppo di righe di Impostazioni ha gli angoli a 24 (`radius.group`) e i
bordi del vetro posato dei segmenti: il filo di luce intorno e quello in
cima. La faccia resta `surface`, così le parole tengono il contrasto. Con
«Riduci trasparenza» il bordo è la linea sottile di prima, con «Aumenta
contrasto» il bordo forte. Ogni gruppo lo prende con `useSettingsGroup()`;
anche la scheda dell'account e la riga «Blocked people» (A6b). Il riquadro
prima di «Delete account» prende solo gli angoli e tiene il bordo rosso:
è un avviso, non vetro.

**L'isola** (TASK-388 B, `src/ui/Island.tsx`): una capsula scura in alto al
centro per una parola breve dopo un gesto, come la Dynamic Island. Nasce
piccola, si allarga, poi si alza; le parole compaiono quando è aperta,
restano un attimo, poi va via nello stesso modo. Non prende i tocchi. Con
«Riduci movimento» compare e sparisce solo in dissolvenza. La usano «Sent
to {name}.» di «Send to a friend» e «Thanks for telling us. We will look at
it.» dopo ogni segnalazione (post, profilo, messaggio, commento): il foglio
si chiude e il grazie arriva nell'isola. Altri punti li decide l'utente.
Sul vetro (TASK-469 A7b) l'isola ha il filo di luce del vetro scuro in
ogni tono e un'ombra corta; con «Riduci trasparenza» e «Aumenta
contrasto» resta come prima.

**I fogli di vetro** (TASK-469 A7a, `src/ui/sheetFace.ts`): ogni foglio
dal basso prende `useSheetFace()` dopo il suo stile: angoli in alto a 28,
il filo di luce del vetro al posto della linea in cima e un'ombra
morbida verso l'alto; la faccia resta `surface`. Con «Riduci
trasparenza» la linea sottile di prima, con «Aumenta contrasto» il
bordo forte.

**Fogli e liste** (TASK-388 C): i fogli dal basso (il «+» dei messaggi, il
foglio di un messaggio, i filtri della ricerca, il super like, «Tag
people», i commenti, il «…», il prodotto di un post Style) salgono su una molla che rallenta fino al
posto e scendono allo stesso modo; un tocco a metà li riporta indietro da
dove sono. Le liste che arrivano (conversazioni, campanella, commenti,
risultati della ricerca) entrano una riga dopo l'altra, in dissolvenza e
salendo di poco, solo le prime sei. Con «Riduci movimento» i fogli solo
sfumano e le righe ci sono subito. Dietro i filtri della ricerca lo schermo
si scurisce sul posto mentre il foglio sale, invece di salire con lui
(C2).

**Un header uguale su tutte le pagine**: il logo a sinistra, cioè il
cuore su giallo da 32 punti e «MuW» in `fontSize.title` grassetto (da
TASK-392; prima il cuore pieno di Lucide), il pulsante dello sport a destra; nessun nome di pagina in alto
(lo dice la barra). **La campanella** (parte C) sta a destra, prima dello
sport: l'icona di Lucide, con il numero rosso delle righe non lette come le
schede; VoiceOver la legge «Notifications, 3 new». C'è solo con un account e
un server che ha la lista: senza, niente campanella e nessun errore. Un tocco
apre la lista sopra l'app, come «Messages»: «←» e «Notifications», poi le
righe, le più nuove prima, ognuna con la foto di chi ha agito, il testo della
push e quando; quella non letta più marcata e con un pallino rosso. Aperta, è
letta fino alla più nuova. Una riga chiude la lista e apre quello che apre la
sua push; vuota dice «No notifications yet. Reactions, comments, follows and
tags will show up here.».

- Un tocco su una scheda mostra la sua pagina **subito**, senza scorrere
  sopra quelle in mezzo. Ogni pagina resta costruita dopo la prima visita:
  scroll, campi e scelte restano come erano. «Explore», «Messages» e il
  profilo si costruiscono la prima volta che ci si arriva.
- **Lo swipe** (TASK-379, scelte dell'utente): uno swipe a sinistra o a
  destra porta alla scheda accanto, e la pagina segue il dito con quella
  accanto che entra; la barra cambia quando la pagina si ferma. **In giro
  continuo**: dopo il profilo viene «Feed», prima di «Feed» il profilo. Vale
  su tutte e cinque le schede. Senza account lo swipe che si ferma su
  «Messages» mostra subito il profilo, come il tocco.
- Un dito che parte su una fila che scorre di lato (le città, le schede di
  «Explore», «NEAR YOU», le foto di un post) resta alla fila, anche alla sua
  fine, dove rimbalza; la scheda con il disegno e poi la foto passa alla sua
  fila (TASK-350). Una seconda scivolata veloce mentre una fila rimbalza
  alla fine passa invece alla pagina accanto: lo decide iOS. Dentro le
  pagine non ci sono mappe da trascinare: sono immagini.
- Con VoiceOver o TalkBack acceso lo swipe fra le pagine è spento: si va
  con le schede, come prima. Lo swipe chiude la tastiera.
- **Il tocco sulla scheda già attiva** riporta la pagina in cima (Feed,
  Draw, Explore, Messages) o alla sua prima vista (il profilo).
- Su Android il tasto indietro torna alla scheda di prima, poi esce.
- **Indietro** (TASK-470): una pagina aperta sopra le schede (una
  conversazione, la campanella, un profilo, un concorso, le pagine di
  «Profile», «Play», una località o un giorno di sci, la mappa con la sua
  «←») si chiude col tasto indietro di Android come con la sua «←», prima
  che il tasto cambi scheda. Su iOS si chiude anche **dal bordo sinistro**
  (ADR-0384): la pagina segue il dito e sotto si vede l'app un po' scurita;
  lasciata oltre un terzo dello schermo, o con un colpo veloce, se ne va,
  altrimenti torna. La tastiera si chiude quando il dito la prende. Con
  «Riduci movimento» la pagina sfuma. Non sulle schede né sulle pagine dentro
  una scheda (località e giorno di sci), sulla mappa, sui fogli e sulla
  pagina di un post.
- **«Messages»** è la lista delle conversazioni con «Message requests» in
  cima (TASK-319); una conversazione e le richieste si aprono sopra come
  prima, e «←» torna alla scheda. Si rilegge ogni volta che torna sullo
  schermo. Senza account la scheda porta al profilo, a «Sign up» e «Log in».
  «Message» su un profilo e le notifiche aprono la conversazione come prima.
- **Il profilo**: le **«Settings» sono sotto l'ingranaggio in alto a destra**;
  la riga «Messages» non c'è più (c'è la scheda), la riga «Settings» neanche.
- Barra e header non ci sono su mappa, corsa, corsa senza percorso, «Play»,
  corsa interrotta riaperta: lì la schermata è intera, come prima.

Quello che segue descrive le pagine; dove parla di nomi in alto vale la
barra qui sopra, e lo swipe è quello qui sopra.

- L'app si apre su «Draw». Forma, parola, distanza e partenza restano come
  erano dopo un giro sulle altre pagine.
- **«Feed»** è la pagina dei disegni che gli iscritti pubblicano
  (TASK-118, ADR-0227). Con un account ha **due schede** in alto, ferme mentre
  la lista scorre (TASK-362, ADR-0308; la lente accanto fino a TASK-367 B): **«All»**, i
  disegni per tutti, e **«Following»**, i propri e quelli di chi si segue; in
  entrambe dal più recente, senza gruppi e senza posizione. Ogni scheda ha la
  sua lista, la sua posizione e le sue pagine: cambiare scheda non rilegge, e
  l'ultima scelta si riapre al prossimo avvio (un file sul telefono, mai al
  server). Tirando in giù si rilegge la scheda aperta, arrivati in fondo si
  caricano altri venti disegni. In «Following»: chi non segue nessuno legge
  «Follow people to see their drawings here.» e il pulsante «Find people to
  follow», che apre «Find friends», sopra i propri disegni se ne ha; chi segue
  qualcuno senza disegni ha il suo messaggio; gli esempi qui non compaiono mai.
  Con dei post di **MuW Style** sul server (TASK-384, ADR-0326) c'è una terza
  scheda, **«Style»** (senza account: «All» e «Style»), con i soli post Style,
  i filtri per tema e genere e le pagine; in «All» una riga su 8 al massimo è
  uno di loro, dopo il 7° disegno, mai in «Following». La card ha il logo di
  MuW, la foto fatta con l'AI, un puntino per prodotto e sotto, sempre,
  «AI-generated» e «Ad · Affiliate links»; il puntino apre una scheda con
  prezzo o «See price», le due righe fisse e «Shop on {store}», che apre il
  browser. «Style posts in the Feed» in «Settings» li toglie da «All».
  **Spenti dal 2026-11-10** (TASK-430, ADR-0358, scelta dell'utente «Solo il
  Feed»): i percorsi di MuW non compaiono più nel Feed e l'app non chiede
  `GET /muw-routes`; si riaccendono con `MUW_ROUTES_IN_FEED = true`
  (`src/feed/muwInFeed.ts`) e tornano come scritto qui sotto. La fila «RIDE
  IT YOURSELF» di «Explore» resta.
  Con i **percorsi di MuW** sul server (`GET /muw-routes`, TASK-365,
  ADR-0310) una riga su 6 di «All» al massimo è uno di loro: il primo dopo il
  3° disegno, poi uno ogni 5 disegni, mai in «Following», anche senza account
  fra gli esempi (scelte dell'utente del 2026-11-05: «1 ogni 6», «Sì, fra gli
  esempi»). Un posto di una pubblicità o di un post Style scende di un
  disegno: due nostre card non stanno mai affiancate. Escono nell'ordine
  dell'API, finiti quelli non ne compaiono altri. La card ha il logo e il nome
  di MuW, sempre l'etichetta («Route created by MuW – ride it yourself», «–
  run it yourself», «– paddle it yourself»), la figura, il titolo, la città,
  sport, distanza e dislivello stimato; niente persona, data, tempo, reazioni
  o commenti. Un tocco apre il percorso sulla mappa come una card di
  «Explore», e «←» torna a «Feed». Senza i percorsi (un server che non li
  ha), il Feed di sempre.
  Se una lettura non arriva, «Couldn't load the Feed.» con «Try again», al posto
  degli esempi. Con un'API che non conosce ancora le schede (la pagina non dice
  la sua scheda) le schede spariscono e resta il feed che l'API manda. Senza account non ci sono schede: solo «All» con gli esempi
  (ADR-0127), che con un account restano solo a «All» vuoto. La scheda è quella degli esempi: nome di chi ha corso e luogo
  (senza luogo, solo il nome), la linea gialla sulla mappa, il titolo o,
  senza titolo, il giorno della corsa, e «Star · 4.0 km · 19 min»; una
  parola o il titolo del percorso al posto della forma, niente per una
  corsa senza percorso; in bici «Bike · …», in canoa «Paddle · …». Ogni
  sport finisce con le calorie, contate come nella schermata della corsa:
  «… · 4:45 /km · 280 kcal» (TASK-345, ADR-0298; ogni sport con la sua
  formula e, per i propri post, il corpo di «Settings»: TASK-374, ADR-0318).
  **Un
  tocco apre il disegno intero sulla mappa**, con foto, racconto, tag,
  reazioni e commenti, come dal profilo (TASK-117, 119, 120); «←» torna
  a «Feed» com'era, senza rileggere, e «Profile» resta chiuso; se nel
  frattempo è sparito, sopra l'elenco: «This drawing is no longer
  public.». Mentre la prima pagina arriva, la sagoma di due schede (il
  cerchio e le righe del nome, la mappa, la riga delle azioni) nei grigi
  delle superfici, e niente altro: una pagina riletta tiene le schede che
  aveva (TASK-355 B, al posto della rotella).
  **La scheda di un iscritto** (TASK-355 A, ADR-0306, scelte dell'utente
  del 2026-10-30): sotto il nome il luogo e quando è stata corsa, con le
  parole dell'età dei commenti, «Caldonazzo · 2 h fa» («1 g fa», dopo una
  settimana il giorno); un titolo solo, perché la riga dei numeri non
  ripete la forma quando il titolo la dice già («Horse», poi «19.2 km ·
  …»); sulla linea un pallino a un capo e una bandierina all'altro, nel
  colore del testo con il bordo scuro, distinti dalla forma e non dal
  colore: sono gli estremi della traccia già tagliata, mai la partenza o
  l'arrivo veri, e nessun testo li chiama così; il credito della mappa in
  una riga a 10 pt, nel margine dove la linea non entra; sulle foto la
  figura piccola in un angolo. Sotto la scheda, oltre un filo: «Comments»
  e «Reactions» aprono il disegno (i conteggi arrivano con la parte B),
  «Share» solo sui propri disegni (il post della corsa, dalla traccia già
  tagliata, che il post taglia ancora; non tenuto come post di una
  corsa), e in giallo «Draw it near me», la stessa forma o parola in
  «Draw» con lo sport di «Draw», solo quando «Draw» la sa disegnare
  (TASK-313). Il «…» e i pulsanti stanno fuori dal pulsante della scheda,
  dove VoiceOver li raggiunge; la data si sente anche nell'etichetta.
  Gli esempi non hanno né segni né pulsanti. Sotto i nomi delle pagine un
  filo (`Hairline`). Le azioni sotto un post («Like», «Comment», «Share»,
  «Edit & run», `feed/PostActions.tsx`) hanno sopra la parola un'icona a
  linea di Lucide come quelle della barra (`assets/ui/icons/`: `heart`,
  `message-circle`, `share`, `pencil`; PNG bianche colorate dai token,
  gialla solo quella di «Edit & run»), non più emoji (TASK-444); il
  lettore di schermo legge la parola. I numeri di «Like» e «Comment» e la
  propria reazione arrivano con la pagina del Feed (TASK-355 B): la scheda
  non chiede altro finché non si apre la lista dei commenti o non parte una
  propria reazione; da un'API di prima, dalla ricerca e dalle sfide li
  chiede come prima. Nel cerchio del nome la foto dell'autore quando c'è,
  letta col token dal suo indirizzo sull'API; senza, l'iniziale in grigio.
  Subito dopo il nome, l'**emoji dello sport** del post (TASK-550, chiesto
  dall'utente il 2026-12-03): quella del registro degli sport, anche per
  la corsa; niente per uno sport che l'app non conosce, per i post di sole
  foto e per quelli del sonno. Un tocco apre il profilo, come il nome; il
  lettore di schermo legge il nome dello sport.
  **Senza account, e finché nessuno ha pubblicato qualcosa che si può
  vedere** (o l'API non risponde, o è di prima del feed), mostra
  **quindici disegni di esempio**
  (TASK-156, ADR-0127, chiesto dall'utente). Niente sulla pagina dice che
  sono esempi: scelta dell'utente. Ogni scheda ha l'iniziale e il nome di
  chi ha corso, la
  città, il disegno in giallo a tutta larghezza, il titolo e una riga
  «Horse · 19.2 km · 1 h 41 min» (con «Miles», «Horse · 11.9 mi · 1 h 41
  min»: TASK-182). **Il punteggio non c'è**, né sopra il
  disegno né in quello che legge VoiceOver (TASK-241, ADR-0207, chiesto
  dall'utente). Sono le
  figure venute meglio nelle sette città del catalogo, due per città e
  nessuna forma più di due volte; corridori, titoli, tempi e punteggi sono
  inventati.
  **Fra i quindici ci sono quattro disegni fatti sull'acqua** (TASK-228,
  ADR-0190, chiesto dall'utente): sempre, qualunque sia lo sport scelto,
  il 3º, l'8º, il 13º e il 18º dei 19. Uno per luogo d'acqua di «Explore»
  con «Paddle», ognuno con la sua forma da 2 km: `greta_kayak` un cuore sul
  Lago di Garda, `leo.sup` una stella sul Lago di Como, `irene_onwater` una
  luna a Jesolo, `ale.paddle` una testa di cane a Riccione, con gli occhi
  staccati. La scheda è quella degli altri, con il luogo al posto della
  città e la mappa del lago o del mare sotto la linea; la riga dei fatti
  comincia con lo sport, «Paddle · Heart · 2.0 km · 26 min». Nomi, titoli,
  tempi e punteggi sono inventati; i percorsi sono gli esempi che l'app ha
  già per quei luoghi, disegnati dal motore sull'acqua vera. **Un disegno
  che il motore ha inclinato** (TASK-232, parte C) è girato dall'altra
  parte, linea e mappa sotto, così la figura si legge dritta: oggi i
  quattro sull'acqua (gli esempi nell'app dicono l'inclinazione); quelli
  delle corse la diranno quando la dirà il catalogo. Un tocco apre
  il percorso come un esempio di «Explore» con «Paddle», senza chiedere
  niente all'API: «on the water», «Start» con l'avviso della canoa, la
  linea senza indicazioni. Lo sport scelto non cambia.
  **Un tocco su una scheda apre il suo percorso** sulla mappa (TASK-188,
  ADR-0151, chiesto dall'utente), come un percorso di «Explore»: la stessa
  scheda con km, forma e città, «Start» per correrlo, «Export GPX», e il
  cuore dei preferiti in alto a destra. «←» e «Back to the list» tornano a
  «Feed». Il percorso è quello del catalogo da cui il disegno è nato: se
  nel catalogo non c'è più, la scheda dice «The route could not load. Try
  again.» e non mostra un altro percorso al suo posto. Un dito che scorre
  sopra una scheda non la apre. I disegni veri (TASK-118) non aprono un
  percorso: aprono il disegno, con reazioni e commenti; il profilo di chi
  ha corso si raggiunge da «Find friends» o dai nomi taggati. Su un
  disegno vero di un altro, il «…» a destra del nome segnala il disegno o
  blocca chi l'ha corso (TASK-121, sotto in «Profile», «Segnalare e
  bloccare»).
  **La ricerca è in cima a «Explore»** (TASK-367 parte B, ADR-0311): fino
  ad allora era la lente in cima al Feed (TASK-215, TASK-219), che non c'è
  più. In cima a «Explore», anche sull'acqua, sotto l'intestazione, un
  campo largo come la pagina con la lente della barra in basso e il testo
  «Search drawings, people, places»: non si scrive lì, il tocco apre la
  ricerca qui sotto. VoiceOver lo legge «Search». Un «Explore» con il suo
  «←» non ce l'ha.
  **Il campo apre la ricerca** (TASK-344, ADR-0297, scelte dell'utente del
  2026-10-29): una pagina sopra tutta l'app, che arriva dalla lente in
  `motion.sheetMs` (un poco più piccola e più in alto, poi al suo posto;
  ferma con «Reduce Motion»). In alto il campo «Search drawings, people,
  places» con la tastiera già aperta e «✕» per svuotarlo, il bottone dei
  filtri (tre cursori disegnati, col numero dei filtri accesi in un
  badge giallo) e «Cancel». Sotto, le schede a chip **«All · Drawings ·
  People · Routes»**: «Drawings» i disegni dei membri
  (`GET /search/drawings`), poi gli esempi del Feed; «Routes» solo gli
  esempi, che si aprono come percorso; «People» i membri per nome (la
  ricerca di «Find friends»); «All» i primi tre membri sopra i disegni.
  Una categoria scelta si vede come chip giallo con «✕» dopo le schede.
  - **Prima di scrivere**: «Recent searches» (al più 8, sul telefono in
    `recent-searches.json`, ognuna con «✕»), le categorie a chip
    «Animals · Hearts · Words · Symbols · Emoji» (solo quelle che il
    catalogo ha: ogni forma sta in una sola; «Words» sono le parole
    disegnate) e «Featured drawings», una riga che scorre di lato: i più
    amati dei membri, poi gli esempi col punteggio più alto.
  - **Mentre si scrive**: la ricerca parte 300 ms dopo l'ultima lettera o
    l'ultimo filtro; intanto, sei schede grigie che respirano piano (ferme
    con «Reduce Motion»). Maiuscole e accenti non contano; le parole che
    nominano una forma nella lingua dell'app («cuore», «cane») la trovano
    anche dove non sono scritte (ADR-0297, punto 3). Gli esempi si
    cercano sul telefono con le stesse regole del server
    (`search/drawingMatch.ts`).
  - **I risultati**: due per riga, ognuno con il disegno giallo sul fondo
    della mappa, il titolo, chi l'ha disegnato e i km; la pagina dopo
    arriva verso la fine della griglia, con due schede grigie sotto.
    Toccato, la ricerca si chiude e il disegno di un membro si apre sulla
    mappa con il suo autore, come dal Feed; un esempio si apre come
    percorso; un membro apre il suo profilo. La ricerca toccata o mandata
    col tasto «Search» entra fra le recenti.
  - **Niente trovato**: la lente disegnata piano, «No drawings found» e
    «Try other words, or change the filters.»; con filtri accesi, «Reset».
  - **I filtri**, in un foglio dal basso: «Distance» («Up to 10 km»,
    «10–30 km», «30–50 km», «Over 50 km», nelle unità dell'app),
    «Sport» («Run», «Bike», «Paddle»), «Place» (una parte del nome,
    «Town or region»), «Complexity» («Simple», «Medium», «Complex»: la
    linea lunga rispetto al suo riquadro, ADR-0297 punto 5) e «Sort by»
    («Most recent», «Longest», «Most popular»). Ciò che si tocca aspetta
    «Apply», che dice quanti filtri accende («Apply (2)»); «Reset» li
    spegne tutti; toccando fuori il foglio si chiude senza cambiare
    niente.
  - **Senza account**, o con un server prima di TASK-344: solo gli
    esempi; «People» dice «Log in to find your friends.» e, toccato,
    chiude la ricerca e porta alla quarta pagina, come prima la lente.
  La pagina **«Find friends»** si apre da «Find people to follow» (sopra,
  la scheda «Following»), sopra l'app come «Profile»: «←», un campo
  «Name» con la tastiera già aperta e, sotto, gli iscritti trovati, al più
  20, ognuno con la foto (o l'iniziale) e il nome; mai l'email. La ricerca
  parte con 2 lettere, 300 ms dopo l'ultima, o subito con il tasto «cerca»
  della tastiera; sotto le 2 lettere la pagina dice «Type at least 2
  letters of a name.», mentre cerca «Searching…», senza nessuno «Nobody has
  a name like that.». Si cerca fra tutti gli iscritti: la lista dei nomi è
  visibile a chiunque ha un account (TASK-211). Un nome toccato apre il suo
  profilo (sotto, «Il profilo di un altro iscritto») con il titolo
  «Profile»; «←» torna ai nomi trovati, con il campo com'era, e un altro «←»
  a «Feed». Un disegno aperto da quel profilo, chiuso, torna al profilo.
  **Senza account** il tasto porta alla quarta pagina, il profilo, con «Log
  in to find your friends.» sopra «Sign up» (TASK-278 parte B); senza «←»:
  si torna con lo swipe o con «Feed». Un server senza la ricerca (prima della
  migrazione `0011`) fa dire «This server cannot look for members yet.».
  Sul profilo c'è il tasto «Follow» (TASK-211, sotto).
  **Sotto la ricerca per nome, «FROM YOUR CONTACTS»** (TASK-262 C,
  ADR-0226; scelta dell'utente del 2026-10-08): il tasto neutro «Find
  friends in your contacts» e sotto la nota «Only coded phone numbers leave
  the phone, never names. The server compares them with the numbers
  members saved and keeps none.». **Il permesso della rubrica si chiede
  solo a quel tocco**, mai all'apertura. Dato il permesso (anche «limitato»
  di iOS 18), l'app legge solo i numeri dei contatti, li scrive in E.164
  con il prefisso del paese della regione del telefono, ne fa lo SHA-256 e
  li manda a `POST /people/from-contacts` (`API.md`, «People from the
  contacts»), 500 per volta. Mentre cerca: «Looking in your contacts…».
  Trovati: le righe come quelle della ricerca (foto, nome che apre il
  profilo) con a destra il tasto «Follow» / «Requested» / «Following» di
  `FollowButton`; nessuno: «None of your contacts is on MuW yet.»; nessun
  numero leggibile: «No phone numbers in your contacts.», senza chiamare
  l'API. Permesso negato: «MuW cannot see your contacts.» in rosso e il
  tasto resta per riprovare; negato per sempre: al posto del tasto «Open
  Settings» (TASK-259). Un server senza l'endpoint: «This server cannot
  look in your contacts yet.»; un errore di lettura della rubrica: «The
  contacts could not be read.». Senza account non si vede: la ricerca
  sopra dice già «Log in to find your friends.». In un'app costruita senza
  `expo-contacts` (la 1.0 dello store) la sezione non c'è.
  **Sotto la lente, il concorso** (TASK-299, ADR-0260, `CONCORSI.md` §7;
  testi approvati dall'utente nelle cinque lingue, `tasks/TASK-299.md`),
  solo mentre l'API ne ha uno: l'app chiede `GET /contests/current` quando
  «Feed» è sulla pagina (una volta per account finché l'app è aperta) e a
  ogni pull, e tiene l'ultima risposta sul telefono (`contest.json`); un 404
  la cancella. Senza concorso, o su un telefono che non ha mai sentito il
  server, «Feed» è quello di prima. **Mentre corre**, una scheda: «MuW
  contest» e a destra quanto manca, in giorni del calendario del telefono
  («3 days left», «1 day left», «Ends today»; dopo la fine, finché il
  vincitore non è proclamato, «Ended · the winner is coming»); sotto «The
  post with the most reactions wins.»; i primi tre, ognuno con il posto, il
  disegno piccolo (girato come nel Feed), il nome e «14 reactions»: con un
  account un tocco apre il post come un disegno del Feed, senza account non
  sono tasti; un autore bloccato sparisce subito. Poi la riga propria: «Your
  best post: #5, 4 reactions» a chi ha un post nel concorso, «Publish a run
  to take part.» a chi non ne ha (non più dopo la fine), niente senza
  account. In fondo **«How it works»** apre sopra l'app il **regolamento
  ufficiale**: «MuW contest», il titolo «Official rules», chi organizza
  (MuW, Luca Pallaoro) e le date del concorso nella lingua dell'app, chi
  partecipa, come si vince e i pari merito, il premio senza valore, che MuW
  può escludere un post, che Apple e Google non sono sponsor né coinvolte;
  «Close» (o il tasto indietro di Android) torna a «Feed». **Per 7 giorni
  dopo la proclamazione**, al posto della scheda «{name} won the MuW
  contest» con il badge «🏆 Winner» e sotto il post vincitore, disegnato
  come gli altri del Feed (con la sua mappa; un tocco lo apre). Un concorso
  chiuso senza vincitore, o con la corsa vincitrice cancellata, non mostra
  niente. Il disegno vincitore, aperto, ha in cima la fascia «🏆 Winner»
  (per il concorso tenuto sul telefono). Colori neutri: il giallo è del
  percorso, il rosso di chi aspetta una risposta.
  **Sotto ogni linea c'è la mappa** della zona (TASK-162, ADR-0131,
  chiesto dall'utente): strade, acqua, verde e nomi dei paesi, con lo
  stile dell'app. È una foto, non una mappa da muovere: la fa una pagina
  MapLibre che l'elenco copre, una mappa alla volta, inquadrata come la
  linea; finché non arriva la scheda è la linea sul fondo scuro, e senza
  rete resta così. In basso a destra di ogni mappa il credito,
  «OpenFreeMap © OpenMapTiles / Data from OpenStreetMap», in due
  righe. Le foto fatte restano sul telefono fra un'apertura e l'altra
  (TASK-502): riaperta l'app, la mappa arriva con la scheda. Anche la prima
  pagina del Feed resta, per l'account entrato, e si vede subito mentre
  quella nuova arriva; uscendo dall'account se ne vanno.
- **«Explore»** chiede i suoi percorsi all'API la prima volta che ci si
  arriva, non all'apertura dell'app; tornandoci l'elenco è ancora lì. Non
  ha più «←»: per tornare c'è lo swipe, o il nome «Draw».
- La mappa, la corsa e la sua fine prendono tutto lo schermo: lì i nomi e
  lo swipe non ci sono. «←» da un percorso di «Explore» torna sulla pagina
  «Explore», da un disegno di «Feed» su «Feed» (TASK-188), da un percorso
  disegnato su «Draw».
- Uno swipe chiude la tastiera.
- Una pagina fuori dallo schermo non la legge nemmeno VoiceOver.
- **Da provare con il dito**: lo swipe stesso, e le righe che scorrono di
  lato dentro una pagina (le tessere delle forme, le città). L'attesa è
  che la riga scorra lei e che lo swipe fra le pagine parta da fuori; su
  Android non è stato provato niente.

## «Profile» (TASK-115, ADR-0125; TASK-154; TASK-177, ADR-0145; TASK-178, ADR-0146; TASK-116, ADR-0128)

In alto a destra, accanto ai nomi delle pagine, un pulsante tondo porta a
**«Profile»**, l'account: mostra la foto di chi è entrato, o la sua
iniziale se non ne ha messa una, o una figura quando non c'è nessuno. Dal
TASK-278 la prima pagina di «Profile» è **la quarta pagina**, dopo
«Explore» (sopra, «Le pagine»), e il cerchio ha la lineetta quando è lì.
Le pagine che si aprono da lì («Settings», «Favorites», «My activities»,
«Edit profile», «Guide», il profilo di un altro, un disegno) si aprono
sopra l'app come prima, e «←» (o «Back to the profile») torna alla quarta
pagina. Le pagine di «Profile» aperte sopra l'app scorrono fino in cima
allo schermo: una fascia del colore della pagina, alta quanto la barra di
stato, copre quello che ci passa sotto, così il testo non finisce sotto
l'orologio (TASK-508, `src/ui/StatusBarCover.tsx`). Come scheda non c'è:
lì c'è già l'header. **Anche le altre parti dell'app portano alla quarta pagina**
(TASK-278 parte B, scelte dell'utente del 2026-10-13): «People» nella
ricerca della lente di «Feed» senza account (da TASK-344), e il cuore sulla mappa e la riga sotto la fine della corsa
senza account, ognuno con la sua riga sopra «Sign up». Dalla mappa e dalla
fine della corsa, che prendono tutto lo schermo, la pagina ha anche «←» e
il titolo «Profile» finché nessuno entra: «←» torna lì senza tenere niente,
e appena si entra l'app torna lì da sola, con il percorso tenuto o con
«Save» e «Discard» sotto la corsa. Uno swipe o un nome lasciano invece la
mappa o la fine della corsa (la corsa torna alla prossima apertura). **Il
profilo di un altro**, da un nome taggato o da una notifica, si apre sopra
l'app come prima, e «←» mostra l'app com'era (il disegno, la pagina, la
mappa): non apre più «Profile». Il proprio nome taggato porta alla quarta
pagina. Sulla mappa e durante la corsa il pulsante non c'è.

**Lo sport** (TASK-205, ADR-0165, chiesto dall'utente): a sinistra del
profilo un pulsante tondo uguale mostra l'emoji dello sport scelto (🏃‍♂️
«Run», 🚴 «Bike», 🛶 «Paddle» dal TASK-191). Toccato apre sotto di sé un
piccolo menu con gli sport di «Settings»: lo scelto con il «✓»; uno sport
non ancora pronto avrebbe «Soon» e non si toccherebbe.
Un tocco su uno sport lo sceglie e chiude il menu; un tocco fuori lo chiude
senza cambiare niente. È la stessa scelta della sezione «Sport» di
«Settings» (sotto): cambiata in un posto, cambia anche nell'altro, e
«Draw» la segue subito. Dove non c'è il profilo non c'è nemmeno lo sport.
**Dal TASK-512** (ADR-0420, scelte dell'utente): il pannello ha caselle
piccole, **tre per riga** (emoji e nome), divise per famiglia come prima;
la riga «Turns MuW into your ski/training app» di Sci e Palestra non è più
scritta nella casella e resta solo per VoiceOver. Nessuna riga «ultimi
usati». Il pannello è uno solo (`settings/SportMenu.tsx`) e lo apre anche
la riga «Sport» di «Settings».

**«Profile» senza account**: in cima un riquadro giallo pieno col cuore
del logo, scuro, che si disegna da solo una volta (TASK-523 parte B,
ADR-0417; fermo e intero con «Riduci movimento»; è un disegno, i lettori
di schermo lo saltano); sotto «Sign up» e «Log in», due pulsanti
affiancati, e i campi su una card. Riquadro, pulsanti, card e comando
entrano uno dopo l'altro.
«Sign up» chiede email, nome (da 3 a 20 fra lettere, cifre, `_` e `.`),
password (almeno 8 caratteri; nel campo, anche in «Log in», un occhio la
mostra e la nasconde senza perdere il testo, VoiceOver «Show password» /
«Hide password»; a iOS l'email è detta come nome dell'account e la
password nuova con le sue regole: TASK-458) e la casella «I am at least
16» (ADR-0114);
sotto, piccola e grigia, «If you don't open MuW for 2 weeks, we email you
once with what's new.» e la casella **non spuntata** «Don't send me these
emails» (TASK-284, ADR-0244): spuntata, la richiesta manda `away_email:
false`; con o senza, manda la lingua dell'app per le email. «Log in»
email e password. I campi si controllano prima di partire, con le
regole dell'API, e l'errore si dice in parole sotto il pulsante (sotto,
«Quando non va»). Il pulsante in fondo, «Sign up» o «Log in», è giallo
`accent` con le parole `onAccent` (TASK-508, ADR-0409, scelta
dell'utente). Si apre su «Sign up»; dopo «Log out» o una sessione
finita, su «Log in».

**«Forgot password?»** (TASK-300, ADR-0261): sotto «Log in», sottolineato,
solo se il server manda le email (`GET /account-email` risponde 200, chiesto
la prima volta che «Log in» si vede). Apre al posto del modulo «Forgot
password?», la frase «Write the email of your account: we send it a link to
choose a new password.», «EMAIL» con quello che era scritto in «Log in» e
«Send the link» («Sending…»). Mandato: «If an account has this email, a link
is on its way. It works for 1 hour; look in spam too.», la stessa frase che
l'account esista o no. «Back to Log in» torna al modulo com'era. Il link
apre nel browser una pagina dell'API con due campi per la password; salvata,
ogni telefono è uscito e si entra con la nuova.

**«Profile» con l'account** (TASK-177, ADR-0145): in alto un cerchio con
la foto o l'iniziale, il nome, l'email e, se c'è, la bio (TASK-116); poi
il pulsante **«Edit profile»** (sotto). Il cerchio ha in basso a destra un
tondo bianco con il **«+»** scuro, con o senza foto (TASK-207, scelto
dall'utente): un tocco sul cerchio apre sotto la bio, sopra «Edit
profile» e in un riquadro che le separa da lui, le stesse scelte di
«Profile picture» in «Settings» (sotto), e un altro tocco le richiude; lì si leggono anche «Saving…», «Removing…» e
gli errori, e mentre la foto va all'API il cerchio non si tocca. Per
VoiceOver il cerchio si chiama «Profile picture», come la riga: nessun
testo nuovo (ADR-0168, che riusa ADR-0146). Il profilo di un altro non ha
il «+». Sotto, due riquadri affiancati: **«Favorites»**
con un cuore (❤️) e **«My activities»** con l'uomo che corre (🏃‍♂️), ognuno
con il suo numero in grande (un trattino finché l'elenco non è arrivato);
aprono le loro pagine (sotto, «Favorites» e «My activities»). Poi la riga
**«Settings»** (⚙️). Le emoji sono l'unico colore che non viene dai token;
nessun pulsante dell'account è giallo.

**«Drawings»** (TASK-117, ADR-0159, ADR-0166; il codice dei disegni sta
nella cartella nuova `src/social/`), in fondo a «Profile»: le corse che
l'account ha reso pubbliche, come le vedono gli altri, dalla
più recente, tre per riga. Ognuna è la traccia senza i primi e gli ultimi
200 m, piccola e gialla come i disegni di «Feed», **senza punteggio**
(TASK-241 parte E, chiesto dall'utente); venti per volta, poi «Show more».
**Sotto la linea c'è la mappa del posto**, una foto come in «Feed»
(TASK-332, ADR-0131): finché non arriva, la linea sul
fondo scuro di prima. Ogni miniatura la chiede quando entra nello
schermo, non prima: una griglia lunga non le chiede tutte insieme. Sotto
la griglia, una volta, «Maps: OpenFreeMap © OpenMapTiles · Data from
OpenStreetMap», come sotto le schede di «Explore». Vale per il proprio
profilo e per quello di un altro.
Vuota: «No public drawings yet. Make a run public in My activities.».
Non arrivata: il motivo e «Try again». **Un disegno toccato si apre sulla
mappa**, come una corsa di «My activities»: «Profile» si toglie, la mappa
si inquadra sulla linea gialla (nessun segnaposto di partenza, nessuna
linea bianca) e sotto c'è la sua scheda: il titolo (senza titolo, il
giorno), il giorno, l'attività e i km («Run · 4.0 km»), mai il punteggio
né l'ora; poi, da TASK-208, **le foto** (alte 160 punti, da scorrere di
lato, lette dall'API con il token), **com'è andata** (la descrizione) e
**i nomi taggati** in pillole, ognuna delle quali apre il profilo di quella
persona sopra l'app, e «←» torna al disegno (TASK-278 parte B); il proprio
nome chiude il disegno e porta alla quarta pagina, il profilo. Un disegno
di un'API senza questi campi si vede come
prima. **«Back to the profile»** e «←» tornano a «Profile». Se nel
frattempo è tornato privato: «This drawing is no longer public.» sopra la
griglia.

**Correre il disegno, e scaricarlo** (TASK-307, ADR-0267, richiesta
dell'utente del 2026-10-26): nella scheda di un disegno aperto, dal
«Feed» o dal profilo, sotto reazioni e commenti, il giallo **«Start»** e
sotto la riga grigia «This route has no turn directions: follow the line
on the map.», poi il pulsante neutro **«Export GPX»** («Preparing GPX…»
mentre prepara; «The GPX could not be made. Try again.» se il telefono non
può condividere). Senza traccia nessuno dei due. «Start» parte subito
sulla traccia tagliata, senza chiedere le indicazioni: la linea gialla,
la parte fatta e quella da fare, ma nessuna svolta a voce; in bici o in
acqua come il disegno è stato fatto, in acqua prima l'avviso. «Export
GPX» apre il foglio di condivisione con la stessa traccia (`GPX.md`). La
corsa salvata dice ciò che il disegno disegna. A fine corsa, o con Stop
prima di partire, si torna al disegno, e «←» torna dov'era stato aperto.

**La stessa forma vicino a me** (TASK-313, ADR-0273, scelta dell'utente
del 2026-10-27): il pulsante neutro **«Draw it near me»** sta nella scheda
di un percorso di «Explore» aperto sulla mappa (gli esempi delle città, i
consigliati, le parole, i preferiti, gli esempi di «Feed» e di «NEAR YOU»),
subito sotto «Start», e nella scheda di un disegno aperto, dal «Feed» o da
un profilo, dopo «Start» ed «Export GPX» (che restano dove sono) e prima
di «Back to the profile». Il tocco lascia il percorso o il
disegno e porta a **«Draw»** con la stessa forma del catalogo, oppure la
stessa parola con le stesse lettere («Round» o «Square»), già scelte, e la
stessa distanza: quella chiesta per il percorso di «Explore», quella corsa
per un disegno, al decimo di km; una parola mai sotto i 3 km a lettera che
le servono; dentro i limiti dello sport di «Settings», che resta quello
(una corsa di 5 km diventa un giro in bici di 10, un giro in bici si
ridisegna di corsa). La partenza resta quella di «Draw» (la
posizione, «Another place», «Choose on the map») e non si chiede niente
finché non si tocca «Draw route»: il motore decide il percorso nel posto
nuovo. Il pulsante non c'è per ciò che «Draw» non sa scegliere: una foto o
un'immagine (il disegno ne tiene solo il titolo), un percorso a tema di
«Explore» (passa da quei luoghi), una forma che l'app non conosce, una
parola che «Draw» rifiuterebbe (lettere fuori dalla A–Z, due parole,
troppe lettere per lo sport), una parola mentre lo sport è «Paddle».
Da un disegno aperto da un profilo o da «Find friends», «Profile» resta
chiuso.
**I totali e le foto** (TASK-324, ADR-0284, chiesti dall'utente il
2026-10-26; testi **da confermare**). Sotto «Edit profile», e sul profilo
di un altro sotto il tasto «Follow», tre riquadri affiancati: **«Distance»**,
i km (o le miglia, «Units») di tutte le corse salvate, anche private
(scelta dell'utente), con un decimale sotto 100 e interi da lì;
**«Elev. gain»**, i metri saliti, in metri come nella corsa; **«Likes»**,
le reazioni lasciate dagli altri sui disegni che chi guarda vede. Follower,
seguiti e disegni non si ripetono: restano sotto il nome (di un altro) o
negli elenchi (il proprio). Al posto del titolo «Drawings» due schede,
**«Drawings» | «Photos»**: «Drawings» è la griglia di sopra; «Photos» le
foto dei disegni, tre per riga e quadrate, dalla corsa più recente, trenta
per volta con «Show more»; un tocco apre il disegno sulla mappa come dalla
griglia. Le foto si chiedono la prima volta che si tocca «Photos» («Loading…»);
vuota «No photos yet.», sul proprio «No photos yet. Add some to a public
drawing in My activities.»; non arrivate, il motivo e «Try again». Con
un'API senza i totali niente riquadri né schede, come prima.

**Il profilo nuovo** (TASK-457, scelte dell'utente del 2026-11-12; nella
prova dell'11 novembre un profilo appena creato mostrava nove zeri). Il
proprio profilo, dall'alto, a blocchi: chi è (foto, nome, badge presi,
«Edit profile»); cosa ha fatto (totali e settimana, poi record, VO₂ max,
palestra); chi lo segue (Requests, Followers, Following); cosa tiene (le
tessere «Favorites» e «My activities»); **«Badges»**; cosa ha pubblicato
(«Drawings» | «Photos»).

- **Finché non c'è nessuna attività** (zero in «My activities» e i tre
  totali a zero) i totali e la striscia della settimana non ci sono: al
  loro posto **una scheda sola**, la figura del cuore come nelle pagine
  vuote (`EmptyState`), il titolo **«Your first drawing»**, la riga «Start
  from a route that already draws a shape near you.» e il tasto neutro
  **«Find a route near you»**, che porta alla scheda **«Explore»** (nella
  modalità sci, che non ha «Explore», la scheda è senza tasto). Alla prima
  attività la scheda sparisce e tornano totali e settimana. Mentre i numeri
  stanno ancora arrivando non si vede né la scheda né una riga di zeri.
- **Le tessere** «Favorites» e «My activities» con zero elementi mostrano
  solo il nome, senza «0»; da 1 in su il numero, come prima. Il nome sta in
  fondo alla tessera, così accanto a una tessera col numero i due nomi
  restano sulla stessa riga. I contatori di chi segue restano come sono.
- **I badge**: sotto il nome solo quelli **presi** («Winner» e quelli dei
  disegni), sul proprio profilo come su quello di un altro; niente più
  pillole grigie. Più in basso, solo sul proprio, il riquadro **«Badges»**
  elenca i tre badge dei disegni, ognuno con un tondo (la sua emoji se
  preso, il lucchetto 🔒 se no), il nome e la frase che dice come si
  prende: «First drawing» — «Record a run with MuW and publish its
  drawing.»; «10 drawings» — «Publish 10 drawings of runs recorded with
  MuW.»; «30 km drawing» — «Publish the drawing of a run of 30 km or
  more.» (la distanza nelle unità dell'app). VoiceOver legge «Not earned
  yet: {badge}. {frase}» per quelli da prendere: preso o no non lo dice
  solo il segno. Con un'API senza i badge, niente riquadro.
- **«Guide» e «Blocked people» non sono più sul profilo**: «Blocked
  people» è in «Settings», nella sezione «ACCOUNT», una riga come le altre
  (🚫, il nome, «›»); la guida è «Help» in «ABOUT».

**I record personali** (TASK-368, ADR-0312, testi approvati il 2026-11-04).
Sotto i totali, sul proprio profilo e su quello di un altro, un riquadro
**«Personal bests»** («Record personali»): due gruppi, **RUN** e **BIKE**
(«Corsa», «Bici»), solo quelli con almeno un record; in ognuno le distanze
che hanno un record, nell'ordine delle distanze: a piedi coi nomi delle gare
(«5K», «10K», «15K», «Half marathon», «30K», «Marathon», «60K»), in bici
sempre in chilometri («10 km» … «160 km»). Per ogni record il nome e il
giorno a sinistra, il tempo in movimento a destra, grande e con le cifre
allineate. Dove la corsa si apre c'è «›» e il tocco la apre: il disegno per
chi può vederlo, «My activities» sulla mappa per il proprietario; un record
di una corsa che chi guarda non vede si legge e basta. VoiceOver legge
«Half marathon, 1:50:18, Sun 27 Sep 2026». Senza record, o con un'API
precedente, il riquadro non c'è.

**La figura da cambiare** (TASK-320 parte B, ADR-0280, proposte approvate
dall'utente il 2026-10-28; sulla mappa dal TASK-331, ADR-0288): nelle
stesse due schede, dopo «Start», «Draw it near me» ed «Export GPX» (che
restano dove sono) e prima di «Back to the list» o «Back to the profile»,
il pulsante neutro **«Edit the drawing»** mette subito la figura sulla
mappa di «Draw on the map» (sotto, in «Edit the drawing: la figura sulla
mappa»): di un percorso di «Explore» il contorno e i dettagli chiesti, se è
un'immagine; di un disegno senza forma né parola (una foto, un'immagine, un
disegno a mano: il percorso dice solo il titolo) la traccia corsa,
raddrizzata e chiusa come la tiene un preferito. Il percorso o il disegno
si lascia come con «Draw it near me»; la figura è lunga quanto «Draw it
near me» la sceglierebbe (al decimo di km, dentro i limiti dello sport) e
sta nel mezzo della partenza di «Draw»; niente parte dal telefono finché
non si tocca «Draw route». Il pulsante non c'è per una forma del catalogo
(un'emoji, TASK-331), una parola, un percorso a tema, una corsa senza
percorso (libera o importata da un'altra app), un post di sole foto, una
forma che l'app non
conosce, né con «Paddle». Nessun testo nuovo.

**Su un disegno, la traccia dov'è** (TASK-346, ADR-0299, scelta
dell'utente del 2026-10-29, «Traccia dov'è»): sulla scheda di un disegno di
un membro la traccia corsa non va più nel mezzo della partenza di «Draw»:
resta **dove è stata corsa e grande com'è** (dentro le distanze di
«Draw»), e «Draw route» parte dal suo primo punto. Per portarla vicino a
sé c'è «Draw it near me». La scheda di «Explore» resta come sopra.

**I commenti di un disegno** (TASK-120, ADR-0175, scelta dell'utente del
2026-10-03: subito sotto le corse vere, non sugli esempi di «Feed»): nella
scheda di un disegno aperto, fra i numeri e «Back to the profile», un
pulsante neutro dice quanti sono: «Write a comment», «1 comment», «4
comments» («Comments» finché il numero non arriva). Senza account, o con
un'API senza commenti, il pulsante non c'è. Il tocco apre un **foglio dal
basso** sopra la mappa (circa tre quarti dello schermo; un tocco sopra il
foglio o «Close» lo chiude): «Comments», l'elenco **dal più vecchio**
(la foto o l'iniziale di chi ha scritto, il nome, quanto tempo fa, «just
now», «5 min ago», «3 h ago», «yesterday» tra 24 e 48 ore (TASK-444,
scelta dell'utente dell'11 novembre 2026; così anche la data di un post
nel «Feed»), «2 d ago», poi dal settimo giorno il giorno; e il testo), venti
per volta con «Show more comments» in fondo; vuoto «No comments yet. Be
the first.»; mentre arriva «Loading the comments…»; non arrivato il motivo
e «Try again». In fondo, **sopra la tastiera**, il campo «Add a comment…»
(anche su più righe) e **«Post»**, spento finché il campo è vuoto o
supera i 500 caratteri; da 450 compare il conto, «460/500», rosso oltre.
Mandato, il campo si svuota e il commento compare in fondo. Rifiutato, il
campo resta com'è e sopra c'è il motivo dell'API (troppi in un minuto,
vuoto, troppo lungo); senza rete «No connection. Try again when you are
online.». **Tenere premuto** un commento che si può cancellare (il proprio,
o qualsiasi sotto il proprio disegno) chiede «Delete this comment?» con
«Cancel» e «Delete»; per VoiceOver è l'azione «Delete» della riga. **Un
tocco sulla foto di chi ha scritto** chiude il foglio e apre il suo
profilo, come un nome taggato (il proprio porta alla propria pagina); per
VoiceOver è l'azione «{name}'s profile» della riga. Un autore appena
bloccato non apre niente (TASK-338). **Il
testo è sempre solo testo**: un link non si tocca, un tag HTML si legge
com'è scritto, e il commento non entra mai nella WebView della mappa.

**Risposte e reazioni ai commenti** (TASK-454 parte C, ADR-0377, scelte
dell'utente dell'11 novembre 2026), nello stesso foglio, dal Feed, dalla
pagina del post e dal disegno aperto. Sotto le parole di ogni commento una
riga bassa: **«Reply»**, poi il pulsante della propria reazione (senza, il
cuore a linea di «Like»: «React» per VoiceOver; con, l'emoji: «Your
reaction: Fire») e, se ce ne sono, le più usate e **il totale** («3
reactions»). **Le risposte stanno sotto il loro commento, rientrate, a un
livello solo**, dalla più vecchia, con la foto più piccola; ne arrivano
due, le altre con **«View 3 more replies»** («View 1 more reply» per una).
«Reply» su un commento o su una risposta scrive sopra il campo **«Replying
to {name}»** con una ✕ («Cancel») che lo toglie: quello che si manda va
sotto quel commento e compare subito lì; rispondendo a una risposta
davanti al testo c'è **«@nome»** di chi l'ha scritta (lo dà l'API, non è
testo scritto dall'app). Per VoiceOver «Reply» è anche un'azione della
riga. **Le reazioni sono le cinque emoji** 🔥 👏 💪 😂 😮, una a testa su
commenti e risposte: il pulsante trasforma la riga nelle cinque più
«Cancel», la propria col bordo; la riga è alta uguale, niente si sposta.
La propria toccata di nuovo si toglie; si vede subito e, se l'API non la
tiene, torna com'era con «Your reaction wasn't saved. Check the
connection.» sopra il campo. **Il cuore di MuW qui non c'è**: il super like
è del post. Cancellare un commento toglie anche le sue risposte, e il
numero dei commenti scende di tutte. Con un'API di prima delle risposte i
commenti sono com'erano: niente «Reply», niente reazioni.

**Le reazioni di un disegno** (TASK-119, ADR-0193, scelte dell'utente del
2026-10-04): nella scheda di un disegno aperto, **sulla riga del pulsante
dei commenti, alla sua sinistra**, un pulsante tondo neutro con la propria
reazione (senza, il cuore a linea di «Like», l'icona di TASK-444, al posto
della faccina 🙂 spenta di prima: TASK-454; «React» per VoiceOver, poi «Your
reaction: Fire»), poi **le tre più usate** (a pari numero, l'ordine della
barra) e **il totale** («7»; per VoiceOver «7 reactions»); senza reazioni
solo il pulsante. Senza account, con un'API senza reazioni o se non
arrivano, la riga ha solo i commenti, com'era. **Il tocco sul pulsante
apre la barra delle sei** sopra la riga (un altro tocco la chiude): il
cuore di Sgrava sul suo quadrato giallo (`HeartBadge`), 🔥 👏 💪 😂 😮, la
propria con un bordo chiaro; per VoiceOver «Sgrava heart, super like»,
«Fire», «Clap», «Strong», «Laugh», «Wow». **Una a testa**: un'emoji scelta
si vede **subito** e prende il posto della propria; la propria toccata di
nuovo la toglie; una per volta (finché l'API non risponde un'altra scelta
non parte). Se l'API non la tiene (senza rete, troppe in un minuto) **torna
com'era** e sotto la riga c'è «Your reaction wasn't saved. Check the
connection.», che va via alla scelta dopo. **Il cuore di Sgrava è il super
like**: si mette con **un doppio tocco sulla mappa del disegno aperto**, o
dal cuore nella barra (così anche con VoiceOver). Compare **il cuore
grande** (128 pt, sul giallo) sopra il disegno e, dal basso sopra la
tastiera, il foglio **«Super like»**: sotto il titolo la riga «A super like
comes with a comment. Everyone who sees the post can read it.» (TASK-454,
testo dell'utente: il commento è uno dei commenti del post, e chi lo
credeva una nota privata l'ha detto), poi il campo «Write a comment to send
your super like», sotto «At least 2 characters» finché mancano, «Cancel» e
**«Send»**, spento sotto i 2 caratteri (senza gli spazi ai lati) e oltre i
500 (da 450 il conto, come nei commenti). **Non conta prima che l'API lo
tenga** con il suo commento: mandato, il foglio si chiude, il cuore è la
propria reazione e il pulsante dei commenti ne conta uno in più.
«Cancel», o un tocco sopra il foglio, **non lascia niente**. Un commento
negativo: l'avviso di ADR-0176 («You can't write negative comments in this
app. Try another app.»), il foglio resta con le parole da cambiare, niente
super like; senza rete il motivo nel foglio («No connection. Try again when
you are online.»). **Con il super like già messo** il doppio tocco mostra
il cuore grande per un attimo (0,9 s) e non cambia niente; il proprio cuore
toccato nella barra lo toglie, e il commento resta. **Su un disegno aperto
il doppio tocco non fa lo zoom** della mappa (le due dita sì); altrove la
mappa è quella di prima.

**Le reazioni di un post, nel Feed e nella sua pagina** (TASK-454 parte A,
scelte dell'utente del 2026-11-11): lì il pulsante tondo non c'è, e le
reazioni stanno in **«Like»**, il primo dei quattro pulsanti. Un tocco
**appende la barra delle sei sopra la riga**, in sovrimpressione: la card
non cambia altezza e i pulsanti restano dove sono (prima si apriva una
striscia che li spingeva giù). Una scelta, o **un tocco in qualunque altro
punto**, la chiude. **Con una propria reazione** «Like» la mostra al posto
del cuore (l'emoji, o il cuore di MuW sul giallo), la parola è **in
grassetto** e accanto c'è **il totale**, come nei commenti («Like · 4»);
senza reazioni nessun numero. Per VoiceOver «Your reaction: Fire», col
valore «4 reactions». La propria, col suo bordo nella barra, toccata di
nuovo si toglie. Il cuore di MuW nella barra apre lo stesso foglio «Super
like»; mandato, **i commenti del post si rileggono**: il commento c'è
subito e «Comment · N» sale. Una reazione che l'API non tiene torna
com'era, con «Your reaction wasn't saved. Check the connection.» sotto la
riga. Senza account o senza reazioni da leggere «Like» resta e non apre
niente.

**Il doppio tocco sull'immagine di un post è il suo super like** (TASK-454
parte B, scelta dell'utente del 2026-11-11), come sulla mappa del disegno
aperto: **nel Feed** sull'immagine della card (il disegno, la scheda, una
foto), **nella pagina del post** sulla mappa. Si apre il foglio «Super
like» col suo commento, senza passare dalla barra, e **niente conta prima
dell'invio**; mandato, «Like» mostra il cuore di MuW e «Comment · N» sale.
**Col super like già messo** compare il cuore grande per un attimo (0,9 s)
e non cambia niente: il doppio tocco non lo toglie mai. Vale anche su un
post proprio, come il cuore della barra. **Il tocco singolo aspetta 300 ms**
per sapere che è solo, poi fa quello che faceva: apre il post, la foto a
tutto schermo, il disegno sulla mappa. Aspetta solo dove ci sono i quattro
pulsanti: gli esempi rispondono subito, e così il nome dell'autore, «…» e i
pulsanti. Senza account o senza reazioni da leggere il doppio tocco non fa
niente. Con VoiceOver il doppio tocco apre il post, com'è suo, e il super
like si mette dal cuore della barra. **Con «Riduci movimento»** il cuore
grande compare alla sua misura, senza crescere, qui e sul disegno aperto.

**«Settings»**, una pagina di «Profile» («←» torna a «Profile»), a sezioni:

- **«Account»**: nome ed email; poi **«Profile picture»** (TASK-178,
  sotto); poi **«Change email»** e **«Phone number»** (TASK-183, sotto).
- **«Sport»** (TASK-189, ADR-0152): per cosa sono i percorsi. **Dal
  TASK-512** (ADR-0420) è una riga sola, «🏃‍♂️ Sport · Run ›», con lo
  sport scelto in fondo: toccata apre lo stesso pannello del pulsante
  accanto al profilo (sopra), e il resto di «Settings» non scende più di
  una schermata e mezza. Prima, una riga per sport. Tre righe all'inizio:
  «Run» (🏃‍♂️), scelto all'inizio, con un «✓» bianco; «Bike» (🚴), che
  si sceglie dal TASK-190; «Paddle» (🛶: canoa, kayak, SUP, nome scelto
  dall'utente), che si sceglie dal TASK-191 (sotto, «Sull'acqua»). Uno
  sport pronto si sceglie con un tocco, qui o dal pulsante accanto al
  profilo (TASK-205, sopra); la scelta resta sul telefono, non
  nell'account, e vale subito, senza riaprire l'app. **Con «Bike»** cambia
  solo «Draw» (sotto, «Forma e distanza»): percorsi su strade da bici, da
  10 a 30 km. «Explore», «Feed» e la schermata della corsa restano quelli
  della corsa: cosa mostrano con la bici è una scelta dell'utente ancora
  aperta (`tasks/TASK-190.md`, «Domande aperte»). **Con «Paddle»** cambiano
  «Draw», «Start» ed «Explore» (sotto, «Sull'acqua»), e dal TASK-251 i
  numeri della schermata della corsa (sotto, «Velocità e andatura»);
  «Feed» resta quello della corsa. I quattro disegni sull'acqua di
  «Feed» (TASK-228, sopra) ci sono con ogni sport. **«Walk»** (🚶,
  TASK-371, ADR-0315; it «Camminata», de «Gehen», fr «Marche», es
  «Caminata») viene dopo il nuoto e dice «Soon» finché il server non ha la
  parte A con la migrazione 0043. Poi si sceglie, e cambia poco: una corsa
  sulla stessa rete a piedi, 1–30 km (in miglia 1–18). Sotto la distanza il
  tempo è calcolato sul ritmo delle proprie camminate (fra 6:00 e 25:00 al
  km), oppure su 12:00 al km se non ce ne sono. La schermata e la voce danno
  il ritmo in min/km, come per la corsa. Il pulsante dice «🚶 Walk without a
  route». In «Feed» la scheda comincia con «Walk ·». Il modulo per
  pubblicare e i filtri della ricerca offrono «Walk» solo quando lo sport è
  pronto. Apple Salute e Health Connect la ricevono
  come camminata, con le calorie della camminata. «NEAR YOU» resta solo per
  la corsa (scelta dell'utente).
- **«Strava»** (TASK-187), solo se l'API ha Strava: «Connect with
  Strava» (il pulsante ufficiale di Strava, TASK-218, come a fine corsa)
  con «Send the runs you save in Sgrava to your Strava
  profile.»; collegato, «Connected as Ada Lovelace» e «Disconnect Strava»,
  in rosso, che chiede prima: «Disconnect Strava? Runs already sent stay
  on Strava.», con «Keep it» e «Disconnect».
- **«Apps and devices»** (TASK-607, ADR-0472), **accesa** dalla OTA 44
  (2026-12-16, `APPS_DEVICES_ON` in `settings/AppsDevicesSetting.tsx`):
  prende il posto della riga «Strava» qui sopra nel gruppo SPORT: una riga col segno del collegamento e, su iPhone, la
  sottoriga «Connect Strava, Apple Health, your watch or a file». Apre una
  pagina con: **Strava** (un titolo in grassetto «Strava» come gli altri,
  scelta dell'utente «Sì, uniformalo», e sotto le righe del blocco di sopra
  in una card, senza la piccola etichetta «STRAVA»);
  solo su iPhone **Apple Health** («MuW can save your activities there and,
  when you ask it to, read your workouts, heart rate and sleep.», il
  pulsante «From Apple Health» quando la lettura c'è — `HEALTH_ROUTES_ON`,
  TASK-598 — e «Change what MuW can read in the iPhone's Settings.») e
  **Apple Watch** («Install MuW from the Watch app on your iPhone.»);
  **«From a file»** con «GPX, TCX, FIT or IGC from Strava, Garmin,
  Komoot…», dove l'app ha il selettore dei file. I due pulsanti aprono
  «Add past activity» dentro la pagina; «Back» torna alle voci, poi chiude.
  MuW non importa dall'API di Strava: le sue regole non lo permettono
  (ADR-0472).
- **«Preferences»**: **«Language»** (🌐, TASK-210, ADR-0172), con in
  fondo la lingua in cui è l'app; un tocco apre sotto la riga «Phone
  language» (con accanto la lingua del telefono) e «English», «Deutsch»,
  «Italiano», «Español», «Français», ognuna nel suo nome e letta da
  VoiceOver nella sua lingua, con il «✓» bianco sulla scelta. La scelta
  chiude la lista, vale subito per tutta l'app senza chiudere niente e
  resta sul telefono, come lo sport; «Phone language» torna a seguire il
  telefono. Poi **«Offline maps»** (🗺️, TASK-214, ADR-0177): «Offline
  maps: 1.2 GB», lo spazio delle mappe che il telefono tiene per disegnare
  da sé, con «Delete» in fondo alla riga quando ce ne sono; sotto, piccolo
  e grigio, «Maps download on Wi-Fi and mobile data.». «Delete» cancella
  subito, senza chiedere: le mappe tornano alla prossima apertura, con la
  riga sopra «Draw route». Il numero cresce anche da solo: dopo la zona
  intorno, il telefono scarica piano piano quelle dei paesi vicini e
  delle città di «Explore», senza avvisi (TASK-214, parte B2). Poi
  **«Units»** (📏, TASK-182, ADR-0149), con in fondo l'unità in cui è
  l'app («Kilometres» o «Miles»); un tocco apre sotto la riga «Phone
  units» (con accanto l'unità del telefono), «Kilometres» e «Miles», con
  il «✓» bianco sulla scelta, come «Language». La scelta chiude la lista,
  vale subito e resta sul telefono; «Phone units», la partenza di chi non
  ha mai scelto, segue il telefono: miglia dove il telefono misura le
  strade in miglia (Stati Uniti, Regno Unito, o il sistema di misura
  scelto a mano in iOS), km altrove e quando il telefono non lo dice.
  **Con le miglia** tutta l'app scrive e dice miglia: «My activities»
  («2.49 mi · 19:00 · 7:38 /mi»), i preferiti («Star · 3.2 mi»), le
  schede di «Explore» («0.4 mi away», sotto i 1000 piedi «650 ft away»),
  «Draw» e il suo risultato (sotto, «Forma e distanza» e «Il risultato»),
  i post del «Feed», i disegni pubblici, «Explore» con «Paddle», la corsa
  e la sua fine, la voce (sotto, «La navigazione»), il post di «Share»
  («3.23 mi · 28:10 · 8:43 /mi»), i piani di allenamento (pesi in lb e
  distanze in mi, TASK-539; le corse in mi, il lungo e la corsa a mezzo
  miglio, i ritmi in min/mi e il ritmo di riferimento «sui 6,2 mi» a passi
  di 5 s/mi, TASK-560). Restano in km, perché sono limiti del
  motore detti così: «Shapes to paddle, within 1 km of the shore» e
  l'avviso di sicurezza sull'acqua. Con «Kilometres» niente cambia. Il
  GPX, l'API e il motore restano in metri.
  Sotto, **«Body»** (⚖️, TASK-374, ADR-0318), con in fondo il peso
  («72.5 kg», con le miglia «160 lb») o «Not set». Un tocco apre una pagina
  intera, «Back» in alto: «Used only to estimate your calories and heart rate
  zones. It stays on this phone.», poi «Sex» («Male», «Female», «Prefer not to
  say»), «Weight» (kg o lb), «Height» (cm, o ft e in con le miglia), «Year of
  birth», e in fondo, piccolo, «Calories are an estimate. Weight matters
  most.». L'unità sta dentro il riquadro, dopo il numero, e un tocco su di
  essa apre la tastiera (TASK-383). Ogni campo si tiene appena scritto, ha
  «Clear» accanto al nome quando è pieno, e fuori dai limiti dice perché
  («Enter a weight between 30 and 300 kg.») senza tenerlo. Tutto resta sul
  telefono.
  In fondo alla pagina, la riga **«Heart rate zones»** (TASK-374 parte B,
  ADR-0318 §6 e §15) apre un'altra pagina intera, «Back» in alto: «Max heart
  rate» (in bpm, dall'età con sotto «Estimated from your age», o scritta a
  mano con «Set by you» e «Clear» accanto al nome, che torna all'età),
  «Resting heart rate» (facoltativa, con «Clear»), poi la tabella delle cinque
  zone: «Zone 1 Recovery», «Zone 2 Endurance», «Zone 3 Tempo», «Zone 4
  Threshold», «Zone 5 Max», ognuna con «108 –» e il limite alto in una
  casella. Il limite alto delle zone 1–4 si scrive a mano e diventa l'inizio
  della zona dopo; quello della zona 5 è la FC massima. In ogni casella
  «bpm» sta dentro il riquadro, dopo il numero, e un tocco su di esso apre la
  tastiera; il limite della zona 5, che non si scrive, non ha riquadro ma
  tiene «bpm» allo stesso posto (TASK-386). Sotto la tabella, solo
  se un limite è stato cambiato, «Back to calculated zones». Senza anno di
  nascita né FC massima, al posto della tabella: «Add your year of birth or
  your max heart rate to see your zones.». Una FC fuori dai limiti dice
  «Enter a heart rate between 100 and 230 bpm.» (a riposo 30 e 120) e non si
  tiene. Tutto resta sul telefono, in `heart.json`.
  Sotto «Body», **«Morning stretch»** (🌅, TASK-466 parte D, ADR-0378), con
  in fondo «Off» oppure l'ora della sveglia e la durata («7:00 · 5 min»). Un
  tocco apre una pagina intera, «Back» in alto: «MuW can't read your phone's
  alarm. Set here the time it rings: 5 minutes later a reminder opens your
  Morning routine.», l'interruttore «Morning stretch» (spento all'inizio),
  «Alarm time» con «−» e «+» per le ore e per i minuti (di 5 in 5, senza
  tastiera), «Days» coi sette giorni (lunedì–venerdì all'inizio; l'ultimo
  non si toglie), «Length» con «3 min», «5 min», «10 min». Accenderlo
  chiede il permesso delle notifiche; negato, resta spento con «Notifications
  are off for MuW on this phone. Allow them in Settings to turn this on.» e
  «Open Settings». Nei giorni scelti, 5 minuti dopo quell'ora, il telefono
  mostra «Morning stretch» / «5 minutes to wake up your body. Tap to
  start.»: toccata, apre la routine «Morning» di quella durata, senza
  chiedere «How long?»; non durante una corsa. Tutto resta sul telefono.
  **«Notifications»**: «Email
  notifications» e «Push notifications», due interruttori salvati
  nell'account (TASK-185, ADR-0206, sotto). **«Feedback»** (TASK-308,
  ADR-0268), solo quando il server risponde `204` a `GET /feedback` (con
  il server di prima la sezione non c'è): la riga «Send feedback» (💬); un
  tocco apre sotto il modulo,
  come «Change email»: «Ideas, problems, anything that would make MuW
  better: we read every message.», un campo di più righe («Write here…»,
  al più 2000 caratteri), piccolo e grigio «It reaches us with your
  username, your email and the app's version, so we can answer you.», e
  «Send». Mandato, il modulo si chiude e sotto la riga resta «Thank you!
  Your message reached us.»; vuoto, «Write something first.»; al sesto
  del giorno, «You sent a lot of feedback today. Try again tomorrow.», e
  il campo tiene le parole. Chiuso senza mandare, le parole restano.
  **«About»**: «Help»,
  «Terms», «Privacy», tre righe con «›» in fondo: ognuna apre il suo
  testo come pagina (TASK-184, ADR-0205, sotto).
- In fondo **«Log out»** e **«Delete account»**, in rosso, che chiede prima
  sulla schermata stessa: «Delete my account» o «Keep my account».

Nessuna voce di «Settings» dice più «Soon»: le ultime due erano le
notifiche (TASK-185).
Usciti dall'account da «Settings», chi rientra trova
«Profile».

**«Notifications»** (TASK-185, ADR-0206): tre righe in un riquadro, «Email
notifications» (📧), «Push notifications» (🔔) ed «Email when I'm away»
(👋, TASK-284), ognuna con il suo interruttore in fondo, disegnato come
quelli della corsa (una pista con il pomello a destra e bianca quando è
acceso; mai gialla). **Le prime due spente** finché non si accendono
(scelta dell'utente); **«Email when I'm away» accesa** finché non si spegne
(scelta dell'utente del 2026-10-11), anche con un'API che non ne dice
niente. Sotto il riquadro, piccolo e grigio come la nota di «Offline
maps», sempre: «Push notifications tell you at once about follow requests,
reactions, comments and tags. Email notifications sends the same news in
one email a day at most. Email when I'm away: one email if you don't open
MuW for 2 weeks.» (TASK-262 B, TASK-284 B). Le email le manda l'API
quando il server ha Resend.

- **Accendere «Push notifications» chiede il permesso al telefono**, qui
  e in nessun altro posto, mai all'avvio (TASK-262, ADR-0226). Mentre il
  telefono chiede, l'interruttore è già acceso e occupato. Permesso dato:
  la scelta va all'API, e il telefono manda il suo token (una volta, e di
  nuovo solo per un altro account, un altro token o un'altra lingua
  dell'app). Negato, o negato prima: l'interruttore torna spento e sotto
  la nota, in rosso, «Notifications are off for MuW on this phone. Allow
  them in Settings to turn this on.», con «Open Settings» (TASK-259).
  Spegnere, «Email notifications» ed «Email when I'm away» non chiedono
  niente al telefono.
- **Finché «Push notifications» è spento**, fra il riquadro e la nota c'è
  una riga da toccare, sottolineata come «Open Settings»: «Push
  notifications are off. Tap to turn them on.» (TASK-508, testo scelto
  dall'utente il 2026-11-24). Il tocco fa quello che fa l'interruttore.
  Sparisce quando sono accese, e quando sotto c'è scritto perché non si
  sono accese.
- Spento l'interruttore, o usciti dall'account, il telefono riprende il
  suo token dall'API e non riceve più.
- **Toccare una notifica** apre il disegno (una reazione, un commento, un
  tag) sulla mappa, come dal «Feed», o il profilo di chi ha chiesto o
  accettato di seguire, come da «Find friends»; anche quando è la
  notifica ad aprire l'app. Da quel profilo «←» mostra l'app com'era,
  la pagina, la mappa o la corsa (TASK-278 parte B); da quel disegno, se
  era aperta una pagina del profilo, «Back to the profile» torna alla
  quarta pagina. Senza account non apre niente. Con l'app
  aperta una notifica arriva come banner, senza suono.
- **In Expo Go le push non arrivano** (dall'SDK 53): l'interruttore si
  accende, il token non viene e niente lo dice. Si provano con una build
  dell'app.

- Un tocco su una riga gira il suo interruttore **subito** e manda all'API
  solo quello; se l'API rifiuta torna com'era, e sotto la nota, in rosso,
  c'è il motivo. Il tocco dopo toglie il motivo.
- Mentre una risposta è in viaggio un secondo tocco, su una qualunque
  delle tre righe, non manda niente.
- Per VoiceOver ogni riga è un interruttore con il suo nome («Email
  notifications», acceso o spento); l'emoji non si legge.

| Cosa succede | Cosa dice, sotto la nota |
|---|---|
| API di prima di TASK-185 | Notifications are not available on this API yet. |
| senza rete | Cannot reach the API at {url}. Check the connection and try again. |
| sessione finita | Your session has ended. Log in again. (e si esce) |

**«Help», «Terms», «Privacy»** (❓ 📄 🔒, TASK-184, ADR-0205): un tocco
apre il testo sopra «Settings», a tutto schermo: «←», il nome della riga
come titolo, poi il nome del testo e le sue sezioni, ognuna sotto il suo
titolo, con paragrafi ed elenchi a punti. La pagina scorre da sola; «←»
torna a «Settings» **com'era**, nel punto in cui era e con le righe
aperte ancora aperte (resta montata sotto, nascosta anche a VoiceOver).
Per VoiceOver i titoli sono intestazioni.

- **«Help»** è la mini guida, «How Sgrava works»: undici sezioni brevi
  (che cos'è, disegnare un percorso, «Explore», correre, tenere corse e
  percorsi, pubblicare e condividere, «Feed» e amici, i tre sport con
  l'avviso dell'acqua, «Settings», l'account, a chi scrivere). Dice le
  cose con le parole del sito (`site/content.js`).
- **«Terms»** («Terms of use») e **«Privacy»** («Privacy policy») sono
  **bozze**, e lo dicono prima di tutto: un riquadro in cima, bordo e
  scritta arancio (`warning`, non il giallo del percorso), «Draft — not
  final yet.» e sotto, grigio, «Last updated: 5 October 2026». Restano
  bozze finché l'utente non le approva (`draft` in
  `src/about/content/`).
- **Quello che è ancora da riempire è scritto fra parentesi quadre** e
  spicca in arancio: `[name]` (chi gestisce Sgrava), `[contact email]`,
  `[governing law]` in «Terms», le basi giuridiche in «Privacy». Uguali in
  tutte le lingue. Li riempie l'utente; nel codice non c'è nessun nome né
  indirizzo vero.
- **Le lingue**: i testi sono in tutte e cinque le lingue e seguono la
  lingua dell'app, e VoiceOver li legge in quella lingua; tedesco,
  spagnolo e francese sono arrivati con TASK-210 parte F (prima erano in
  inglese), anche per «Terms» e «Privacy», che restano bozze. Nel testo italiano i
  nomi di pagine e pulsanti sono quelli che l'app in italiano mostra oggi.
- «Privacy» dice solo quello che fa l'app oggi («Cosa esce dal telefono»,
  sotto, e `DATABASE.md`): quando cambia cosa l'app manda o tiene, cambia
  anche `src/about/content/`. I punti ancora aperti sono in
  `tasks/TASK-184.md`, «Esito».
- **Dal 2026-10-08 «Privacy» è definitiva** (TASK-237 D, scelte
  dell'utente): niente riquadro della bozza né parentesi quadre; in cima,
  grigio, solo «Last updated: 8 October 2026» (nelle cinque lingue). Il
  titolare è Luca Pallaoro e l'indirizzo muw2610@gmail.com. «Terms»
  resta una bozza come descritto sopra. Lo stesso testo è sul sito,
  `getmuw.app/privacy/` (`SITO.md`).

**«Change email»** (✉️, TASK-183, ADR-0150): un tocco apre sotto la riga
«NEW EMAIL» e «PASSWORD» (la password dell'account, nascosta) e «Save»; un
altro tocco richiude e dimentica quello che era scritto. Salvata, la riga
si chiude e il riquadro del nome in cima mostra il nuovo indirizzo: vale
subito, senza mail di conferma, e da lì in poi si entra con quello. Il
telefono resta dentro. Da un server che manda le email (TASK-300) il nuovo
indirizzo aspetta invece il suo link: sotto la riga, in arancione, «We sent
a link to {email}. Your email changes when you open it.», poi, alle aperture
seguenti, «Waiting for {email}: open the link we sent there.», con «Send
again» e «Cancel change»; il riquadro in cima mostra l'indirizzo di adesso
finché il link non è aperto. Un indirizzo non confermato dice «Email not
confirmed» con «Send the link again»; mandato, «Link sent to {email}. Look
in spam too.». Non blocca niente (scelta dell'utente). Troppe richieste:
«Too many emails asked: wait a few minutes and try again.».

**«Phone number»** (📱, TASK-183): in fondo alla riga il numero
dell'account, come lo tiene l'API («+393331234567»), o «Add». Un tocco
apre sotto la riga «PHONE NUMBER» (con il numero di adesso; l'esempio
grigio è «+39 333 123 4567»), la frase «Only you see your number. Friends
who already have it will be able to find you on Sgrava.», «Save» e, se un
numero c'è, «Remove number» in rosso. Il numero si scrive con il prefisso
del paese, spaziato come si vuole; salvare il campo vuoto lo toglie; lo
stesso numero di prima non chiede niente all'API. La ricerca degli amici
dalla rubrica non c'è ancora (ADR-0150).

| Cosa succede | Cosa dice, sotto «Save» |
|---|---|
| email non valida | Enter an email address, like name@example.com. |
| l'email di adesso | This is already the email of your account. |
| password non scritta | Enter your password. |
| password sbagliata | Wrong password. |
| troppe password sbagliate | Too many tries. Wait {minutes} minutes and try again. |
| email di un altro account | Another account has this email. |
| numero senza prefisso o non valido | Write the number with its country code, like +39 333 123 4567. |
| API di prima di TASK-183 | Changing the email is not available on this API yet. / The phone number is not available on this API yet. |

Con un errore i campi tengono quello che era scritto. Mentre salva il
pulsante dice «Saving…» («Removing…» per «Remove number») e un secondo
tocco non manda niente.

**«Profile picture»** (TASK-178, ADR-0146): una riga con 📷, il nome e, in
fondo, la foto in piccolo (o l'iniziale). Un tocco apre sotto la riga
«Choose a picture» (la libreria del telefono), «Take a photo» (la
fotocamera, che chiede il permesso la prima volta) e, se c'è una foto,
«Remove picture»; un altro tocco li richiude. La foto si ritaglia al
quadrato nell'editor del telefono; l'API la raddrizza, la riduce a 256 px
e ne tiene solo quel quadrato, senza i dati dello scatto (la posizione). Mentre
la manda la riga dice «Saving…» (o «Removing…») e non si tocca; fatto, la
foto è nella riga, nel cerchio di «Profile» e nel pulsante in alto. Riaperta
l'app, la foto si chiede all'API (`GET /me/photo`): per un attimo, o senza
rete, si vede l'iniziale. Gli errori si dicono sotto la riga, e la foto di
prima resta:

| Quando | Cosa dice |
|---|---|
| fotocamera negata | The camera is off for this app. Allow it in Settings, or choose a picture instead. + «Open Settings» (TASK-259) |
| foto oltre 10 MB | This picture is too large. Choose a smaller one. |
| il selettore non si apre | Could not open the picture. Try again. |
| l'API non legge l'immagine | This picture cannot be used. Choose another one. |
| un'API senza le foto (non ancora aggiornata) | Profile pictures are not available on this API yet. |
| API irraggiungibile, sessione finita… | come l'account (sotto) |

Chiuso il selettore senza scegliere non si dice niente.

**«Edit profile»** (TASK-116, ADR-0128; testi **da confermare con
l'utente**): una pagina di «Profile» («←» torna a «Profile» senza salvare)
con due campi, **«USERNAME»** (segnaposto «3 to 20 letters, digits, _ or
.») e **«BIO»** (segnaposto «A few words about you», su più righe, con il
conto «12/160» sotto, rosso oltre 160), e il pulsante **«Save»** («Saving…»
mentre va, e non si tocca). I campi partono dal nome e dalla bio di oggi;
si manda solo quello che cambia, e se non cambia niente «Save» torna
indietro senza chiedere. Salvato, si torna a «Profile», che li mostra
subito, come «Settings» e il pulsante in alto (l'iniziale); riaperta l'app,
ci sono ancora. La foto resta in «Settings». Gli errori si dicono sotto
«Save», e i campi tengono quello che è stato scritto:

| Quando | Cosa dice |
|---|---|
| nome fuori regola (prima di chiedere, e dall'API) | A username is 3 to 20 letters, digits, _ or . (no spaces). |
| bio oltre 160 caratteri | A bio is at most 160 characters. |
| nome di un altro account | This username is taken. Try another one. |
| un'API senza profili (il server di oggi, non ancora aggiornato) | Editing the profile is not available on this API yet. |
| API irraggiungibile, sessione finita… | come l'account (sotto) |

**Il profilo di un altro iscritto**, in sola lettura (TASK-116; testi
**da confermare**): la foto o l'iniziale, il nome, «12 drawings» (i
disegni pubblicati, TASK-117) e la bio; mai l'email. Sotto, **«Drawings»**
come in «Profile» (sopra), vuota «No drawings yet.»; un disegno toccato si
apre sulla mappa. Mentre arriva dice «Loading the profile…»; un profilo che
non c'è, o un'API senza profili, «This profile is not available.»; senza
account «Log in to see the profiles of the others.». **Ci si arriva da
«Find friends»**, la lente in cima a «Feed» (TASK-215, ADR-0178, sopra), e
dagli elenchi di chi segue in «Profile» (sotto); altri
ingressi (un like, un commento) li decide l'utente
(`tasks/TASK-116.md`, «Esito»).

**Il badge «Winner»** (TASK-299, `CONCORSI.md` §7): chi ha vinto un
concorso (`contest_wins` ≥ 1) ha sotto il nome, sul proprio «Profile» e sul
profilo che vedono gli altri, una pillola neutra «🏆 Winner»; VoiceOver la
legge «Winner». Resta per sempre, anche se la corsa vincitrice è
cancellata. Un'API di prima del concorso non manda il numero: nessun
badge.

**Seguire** (TASK-211, ADR-0173 e ADR-0199; testi **da confermare**). La
riga sotto il nome di un altro dice anche chi lo segue: «12 drawings · 3
followers · 5 following». Sotto l'intestazione, un tasto largo:

| Stato | Tasto | Toccato |
|---|---|---|
| non lo segui | **«Follow»**, bianco | manda la richiesta: l'altro accetta o rifiuta |
| hai chiesto | «Requested», neutro | ritira la richiesta, subito |
| lo segui | «Following», neutro | chiede «Stop following {name}?» con «Keep it» e «Unfollow» |

Una richiesta rifiutata rimette «Follow»: niente dice che è stata
rifiutata. Se la richiesta non parte, il tasto resta com'era e sotto dice
perché. Sul proprio profilo il tasto non c'è.

**In «Profile»**, sotto «Edit profile», tre riquadri con un numero:
**«Requests»**, **«Followers»**, **«Following»** (un trattino finché non
arrivano). Uno toccato apre sotto il suo elenco, toccato di nuovo lo
richiude. «Requests» ha un pallino rosso (`badge`) quando qualcuno
aspetta, e in quel caso il suo elenco è **già aperto** quando «Profile»
si apre (TASK-239). Ogni riga ha la foto (o l'iniziale) e il nome, che
toccato apre il profilo di quella persona sopra l'app; «←» torna a
«Profile». Il nome sotto ogni numero è largo quanto il riquadro, centrato,
su una riga: una parola più lunga in un'altra lingua si stringe (fino
all'80%) invece di essere tagliata (TASK-508: «Follower» usciva
«Follow…»).

**Il numero rosso** (TASK-239, ADR-0203; chiesto dall'utente, testi
**confermati** il 2026-10-05). Quando qualcuno chiede di seguirti, il pulsante di
«Profile» in alto a destra nelle pagine ha un tondo rosso col numero
delle richieste in attesa («9+» oltre nove), sopra il suo angolo in alto a
destra; VoiceOver dice «Profile, 2 follow requests». L'app lo chiede
all'apertura, ogni minuto mentre è sullo schermo e quando ci torna: una
richiesta nuova si vede da sola, senza aprire «Profile». Sparisce quando
ogni richiesta ha avuto «Accept» o «Decline»: guardarle non basta. Ad app
chiusa non arriva niente: le notifiche del telefono non ci sono ancora
(TASK-185 salva la scelta in «Settings»; le push partono con TASK-262, l'email con la sua parte B).

| Elenco | Tasti della riga | Vuoto |
|---|---|---|
| «Requests» | «Accept» (bianco), «Decline»; accettata: «Follow back» (bianco) | Nobody is asking to follow you. |
| «Followers» | «Remove», che chiede «Remove {name} from your followers?» con «Keep it» e «Remove» | Nobody follows you yet. |
| «Following» | nessuno: si smette dal profilo | You are not following anyone yet. Find friends from Feed. |

Accettata, la persona passa subito in «Followers» e **resta nella sua
riga** di «Requests» finché «Profile» è aperto (TASK-239): al posto dei due
tasti c'è **«Follow back»**, che manda la tua richiesta e diventa la
scritta «Requested» (o «Following», se l'altro ti aveva già accettato). Se
lo segui già, o hai già chiesto, la riga lo dice subito e il tasto non
c'è. Venti per volta, poi «Show more». Con un server senza gli elenchi i tre riquadri non ci sono.

**Segnalare e bloccare** (TASK-121, ADR-0228; testi **confermati dall'utente** il 2026-10-09).
Sulla scheda di un disegno di un altro in «Feed», a destra del nome, e sul
profilo di un altro, a destra sotto «Follow», un **«…»** grigio (VoiceOver:
«More», «Report or block»). Non c'è sui propri disegni, sul proprio
profilo, sugli esempi né senza account. Toccato, apre in basso un
foglio con due tasti e «Cancel»:

| Tasto | Cosa fa |
|---|---|
| «Report» | chiede «Why are you reporting this?» con cinque tasti: «Spam», «Offensive or hateful», «Harassment or bullying», «Nudity or sexual content», «Something else»; toccato uno, «Sending…», poi «Thanks for telling us. We will look at it.» e «Close». Dal feed segnala il disegno, dal profilo la persona |
| «Block {name}», rosso | chiede «Block {name}?» con «You will not see each other's drawings, comments, messages or profile, any follow between you ends and your conversation is deleted. They are not told.», il tasto rosso «Block» e «Cancel» |

Bloccato, il foglio si chiude da solo: **le schede di quella persona
spariscono subito da «Feed»**, e alla lettura dopo l'API non le manda più;
il suo profilo dice «You blocked {name}. Unblock them from Blocked people in
Settings.» (TASK-457; prima «…in your profile.»); gli elenchi di chi segue in «Profile» si rileggono (il
blocco chiude ogni follow). Se la richiesta non va, il foglio dice perché
(«This is not available any more.» per un'API di prima o una persona
sparita). In «Settings», nella sezione «ACCOUNT» sotto il numero di
telefono (TASK-457; prima era una riga della prima pagina di «Profile»),
la riga **«Blocked people»**: toccata apre sotto l'elenco dei bloccati, l'ultimo per primo, con foto e
nome e il tasto **«Unblock»** (VoiceOver: «Unblock {name}»); vuoto, «You
have not blocked anyone.»; venti per volta, poi «Show more». Sbloccato,
esce dall'elenco e torna in «Feed» alla lettura dopo; il follow non
torna. Un profilo bloccato non si apre dall'elenco.

**«Safety contacts»** (TASK-597 parte C1, ADR-0463; testi approvati
dall'utente il 2026-12-25; spento, `SAFETY_CHECKIN_ON`). In «Settings»,
sotto «Blocked people», una riga che apre una pagina a tutto schermo
(`src/safetyCheckin/`). Dall'alto: chi chiede all'account di fargli da
contatto, con «If {name} isn't back in time, MuW notifies you and shows you
their last position.» e i tasti «Decline» e «Accept»; i propri contatti, al
massimo dieci, ognuno con «Remove» (chiede «Remove this contact?»); **«Add a
contact»**, un indirizzo e-mail oppure «From MuW» (le persone con cui si
scrive, poi quelle che si seguono; mai la rubrica del telefono); infine
«You're a safety contact for», con «Stop being a contact», che prima dice
cosa cambia. Un contatto su cui oggi non si può contare ha il nome in
grigio e una riga sotto: «Waiting for a yes», «No longer gets MuW emails»,
«No longer your contact». Chi ha detto no resta «Waiting for a yes»: la
pagina non lo rivela mai. Solo un indirizzo in attesa ha «Send the invite
again», che diventa «Invite sent». La notifica «{name} asks you to be a
safety contact» toccata, anche dalla campanella, apre «Settings» e questa
pagina; l'avviso ai contatti e il «sta bene» aprono la vista dal vivo.

**I messaggi privati** (TASK-319, ADR-0279; testi **da approvare**
dall'utente). In «Profile», sopra «Settings», la riga **«✉️ Messages»** con
un numero rosso (le conversazioni con novità più le richieste in attesa;
VoiceOver «Messages, {count} waiting»); sul profilo di un altro, sotto
«Follow», il tasto neutro **«Message»** (VoiceOver «Message {name}»). Con
un'API senza messaggi non c'è né l'una né l'altro. Tutto si apre sopra
l'app, come «Find friends»:

- **«Messages»**: in cima la riga «Message requests» con il loro numero;
  sotto le conversazioni, l'ultimo messaggio per prima, con foto, nome,
  l'ultimo messaggio su una riga («You: …» se è proprio), a destra quando è
  stato scritto («08:12», «Yesterday», «2 Oct» o, di un altro anno, la data
  intera) e sotto il numero rosso dei messaggi nuovi, fino a «9+» (TASK-353).
  Con un server che non dà il numero, un pallino rosso. Vuota: «No messages yet. Open
  someone's profile and tap Message to write to them.»; le richieste vuote:
  «No message requests.». Venti per volta, poi «Show more».
- **La conversazione**: titolo con foto e nome e il «…» di «Report or
  block» della persona; i messaggi dal basso, i propri a destra **sul
  giallo dell'app** (`accent`, parole e orario `onAccent`: scelta
  dell'utente, TASK-458, ADR-0403; quello che portano — disegno, post,
  live, foto — su una piastra `surfaceRaised` dentro il giallo), quelli
  dell'altro a sinistra su `surface` con il bordo, ognuno con il suo
  orario in basso a
  destra e sopra il primo di ogni giorno il titolo «Today», «Yesterday» o la
  data intera («Fri 2 Oct 2026»), sull'orologio del telefono (TASK-353). I
  vecchi arrivano scorrendo verso l'alto, con «Loading…»; «Show earlier
  messages» resta per quando il caricamento fallisce. Sotto,
  secondo lo `state` dell'API: la casella «Write a message…» con «Send»
  («Sending…»); per il primo messaggio a chi non ci segue, sopra la
  casella «{name} gets this as a message request. You can send one message
  until they accept it.»; dopo, al posto della casella, «Message request
  sent. You can write again when {name} accepts it.»; per una richiesta
  ricevuta, «{name} wants to send you a message.» e i tre tasti «Accept»,
  «Delete», «Block» (rosso; chiede prima, con il testo del blocco).
  «Delete» chiude la conversazione. Mentre è aperta chiede **solo i
  messaggi nuovi** (TASK-498, scelta dell'utente del 2026-11-26): ogni 5
  secondi finché ci si scrive; dopo un minuto senza messaggi ogni 15
  secondi, dopo cinque minuti ogni 30; torna a 5 secondi quando arriva un
  messaggio, quando se ne manda uno e quando l'app torna sullo schermo. La
  pagina intera si rilegge all'apertura, al ritorno nell'app e una volta
  al minuto: è lei a portare un messaggio cancellato dall'altro, il suo
  nome e la sua foto, una scheda cambiata. Una risposta che non cambia
  niente non ridisegna la schermata. Con l'app dietro non chiede; l'altro
  che scrive la segna letta (nessuna conferma all'altro).
- **Una conversazione senza messaggi** (TASK-458, scelta dell'utente): al
  centro la foto e il nome, «Say hi to {name}.» e tre spunti a capsula —
  «Hi {name}!», «I like your drawings», «Shall we run together?» — che
  scrivono il testo nella casella senza inviarlo (VoiceOver: «Writes it in
  the box. Nothing is sent yet.»). In una richiesta, sotto la riga «{name}
  gets this as a message request…», la riga «Photos, videos and drawings
  come after that.»: il «+» arriva quando l'altro accetta.
- **«New message»** (TASK-458): un tasto neutro a capsula accanto al titolo
  della scheda «Messages» apre una pagina sua, col titolo «New message»,
  «Close» e la casella «Search people»: prima chi si sente già, poi chi si
  segue, ognuno una volta; un nome scritto cerca fra tutti («Nobody has a
  name like that.»). Senza nessuno: «Search someone by name to write to
  them.». Un tocco chiude la pagina e apre la conversazione; da lì non
  parte niente.
- **Un tocco lungo su un messaggio** (VoiceOver: «Touch and hold to delete
  it» / «… to report it») apre il foglio: il proprio, «Delete this message
  for both of you?» e «Delete»; dell'altro, «Report this message», poi i
  cinque motivi di «Report» e il grazie.
- **Gli errori** in parole sotto i messaggi: «You can't send negative
  messages in this app.» (il filtro sul primo messaggio di una richiesta),
  «Too many messages in a minute. Wait a moment and try again.», «This
  conversation is not available.» (un blocco, una persona sparita).
- **Una push** di un messaggio o di una richiesta, toccata, apre la
  conversazione; «←» chiude e lascia l'app com'era. Il numero di «Messages»
  si chiede ogni minuto mentre l'app è aperta, come quello delle richieste
  di follow.
- **Foto e video** (TASK-333 parte B, ADR-0289; testi approvati
  dall'utente il 2026-10-29). In una conversazione aperta, a sinistra della
  casella, il tasto tondo **«+»** (VoiceOver «Add a photo, a video or a
  drawing»), solo se la pagina dell'API dice cosa si può allegare
  (`attachments`): non in una richiesta, non con un server di prima. Apre
  un foglio come quello di un messaggio con «Photo», «Video» (manca col
  server pieno) e «Cancel». Si sceglie dalla galleria, senza permessi; la
  fotocamera arriva con la build 1.0.1. Un video più lungo di 60 s o più
  pesante di 40 MB si ferma subito: «This video is longer than 60 seconds.
  Choose a shorter one.», «This video is too large: at most 40 MB. Choose a
  shorter one.». Scelto il file, al posto della casella: la miniatura (il
  video come «▶ 0:24»), «Add a message…» con il testo già scritto, «Cancel»
  e «Send» («Sending…»); un invio fallito resta, con «Couldn't send. Tap to
  try again.» in rosso, e le parole dell'API quando dice di più («Too many
  videos today. Try again tomorrow.», «Videos can't be sent right now. Try
  again later.»).
- **Nella conversazione** la foto o il primo fotogramma del video, al più
  220 punti di lato, sopra il testo; un video senza locandina è un
  riquadro scuro con ▶ e la durata; uno scaduto dice «This video has
  expired.». Un disegno, finché non c'è la parte C, è la riga «🗺️ Drawing».
  Un tocco apre la foto o il video **a tutto schermo** su fondo scuro, con
  «Share» (il foglio del telefono, da cui si salva) e «Close»; il video si
  scarica nella cache e si guarda con i comandi del telefono, in una
  WebView. VoiceOver legge «Photo», «Video, 0:24», «Drawing: {title},
  {distance}», con il testo dopo. Nella lista l'ultimo messaggio dice
  «📷 Photo», «🎬 Video», «🗺️ Drawing», o il segno con il testo.
- **I disegni** (TASK-333 parte C; testi approvati il 2026-10-29, Help
  compreso). Si mandano in due modi. **«Send to a friend»**: sulla mappa
  è il tasto tondo «✉︎» sotto il cuore (VoiceOver «Send to a friend»), per
  il risultato di «Draw», un percorso di «Explore», uno a tema o un
  preferito; sulle schede di «My activities» e di un disegno del Feed o di
  un profilo è una riga come le altre. Apre «Send to…»: chi ti scrive,
  poi chi segui, e «Search people»; un tocco manda il disegno, «Sent to
  {name}.», o «Photos, videos and drawings can be sent once {name} accepts
  your message.» a chi non ha accettato. **Nella conversazione** il «+» ha
  anche «Drawing»: «Send a drawing» con «Favorites» e «My activities»; un
  tocco lo manda subito, con il testo scritto. Una propria corsa parte
  senza i primi e gli ultimi 200 m. Nella conversazione il disegno è la sua
  linea (`RouteThumb`), «🗺️ Drawing» e «Star · 5.1 km»; un tocco lo apre
  sulla mappa come un preferito, con «Start», «Export GPX», il cuore e
  «Draw it near me», e «Back to the list» torna alla conversazione.
- **I post** (TASK-455 parte B, ADR-0382; scelte e testi dell'utente del
  2026-11-12). Il disegno **di un altro** non si copia mai in un messaggio:
  si manda come **post**, un rimando che il server risolve per chi legge.
  Sulla scheda di un disegno altrui «Send to a friend» manda il post (anche
  di un disegno «Followers»; sul proprio resta la copia di sopra); sotto un
  post del Feed lo fa «Share» (sotto, «Share» sui post). «Send to…» è la
  stessa lista; per un post «Followers» di un altro dice prima «Only people
  who follow {user} can open it.». **Nella conversazione** il post è la
  sua scheda (`messages/PostCard.tsx`): la linea, il titolo (o quello che
  disegna) e «by {user} · 4.0 km»; un tocco chiude la conversazione e apre
  il post **come lo apre una notifica**, sulla mappa con la sua scheda
  (foto, commenti, reazioni, «Start», «Draw it near me», «Edit the
  drawing»). Se chi legge non può vederlo, o non c'è più, al posto della
  scheda c'è «This post is no longer available.», che non si tocca: vale
  anche per chi l'ha mandato. **Un piano della palestra o una routine di
  stretching** si mandano allo stesso modo (TASK-562, scelta dell'utente
  del 2026-12-05): la scheda dice in alto «WORKOUT PLAN» o «STRETCHING
  ROUTINE» (su due righe se serve), poi il titolo, o il nome del piano, e
  «by {user}», senza linea né km; un tocco apre il post. Un'app che non
  dice `plans` / `routines` in `X-MuW-Reads` vede «This post is no longer
  available.». I post di sole foto e della notte di sonno non si mandano. Nella lista «🗺️ Post»; VoiceOver legge
  titolo, autore e km. Il «+» della conversazione non ha i post. L'app
  dice `post` in `X-MuW-Reads` solo nelle chiamate dei messaggi
  (`api/messages.ts`).
- **«Share» sui post** (TASK-455 parte B; scelta 2 dell'utente): sotto
  ogni post «Share» apre un foglietto (`feed/PostShareSheet.tsx`) con
  «Send to a friend» e, sui propri, «Poster and video» (quello che «Share»
  apriva prima); «Cancel» lo chiude, e chiudere quello che una voce apre
  chiude anche il foglietto. Senza i messaggi (nessun account, o un'API di
  prima) sui post altrui «Share» non c'è, se il post non ha un link né la
  foto con la traccia.
- **«Photo with track»** (TASK-525, ADR-0422; scelte dell'utente del
  2026-11-29 e 2026-12-02): nel foglietto «Share» sui propri post con una
  linea e su quelli degli altri, «Everyone» o «Followers», finché il
  proprietario lascia acceso «Photos of my activities» (`track_photo`); per
  le proprie attività ci sono anche i formati «Photo» e «Sticker»
  dell'editor di «Poster and video» (TASK-529 B2, vedi «Il post da
  condividere»). La voce del foglietto apre quell'editor su «Photo»
  (TASK-529 B4, sì dell'utente del 2026-12-03; prima apriva
  `TrackPhotoSheet`, tolto): sui propri post l'editor intero, su quelli
  degli altri solo «Photo» e «Sticker», con «@nome» del proprietario e
  senza la riga di Strava. **«Photo»** è una foto scelta o scattata con
  sopra la linea, il nome, i numeri e il marchio MuW (9:16); **«Sticker»**
  la sola linea con nome e numeri su fondo trasparente, da copiare e
  incollare in una Storia di Instagram. La foto non va mai al server. L'interruttore «Photos of my
  activities» sta in «Settings» dopo «Links to my posts».
- **«Share link»** (TASK-455 parte E; testi dell'utente del 2026-11-12):
  nel foglietto, tra «Send to a friend» e «Poster and video», solo sui post
  che l'API dice `linkable` (per «Everyone», con la linea, di un autore che
  tiene «Links to my posts» acceso), propri o altrui. Dà al foglio del
  telefono l'indirizzo `getmuw.app/p/#<id>` e nient'altro, senza parole
  nostre (`feed/postLink.ts`); chiuso quello, si chiude anche il foglietto.
  Un post «Followers» o «Only me», o di un autore con l'interruttore
  spento, non ha la voce, nemmeno per l'autore. Spento l'interruttore, sui
  propri post già a schermo la voce sparisce subito, senza aspettare che il
  Feed sia riletto (`usePostLink`: l'ultimo stato dell'interruttore letto
  o girato in questa sessione). Riacceso mentre l'app è aperta, la voce
  torna subito anche sui propri post letti mentre era spento (correzione
  del 2026-11-21): per quelli l'app guarda da sé quello che l'API chiede
  oltre all'interruttore, cioè che il post sia per «Everyone» e abbia una
  linea. Sui post altrui, e in ogni altro caso, vale solo `linkable`.
- **«Links to my posts»** in «Settings», sotto «Show VO₂ max on my
  profile» (`settings/PostLinksSetting.tsx`): un interruttore tenuto
  dall'API (`GET`/`PUT /me/post-links`), acceso all'inizio, con sotto la
  sua spiegazione: «People who see your «Everyone» posts can share a link
  to them. Anyone with the link sees the drawing on the map, your username,
  the title, the sport and the distance, even without MuW. Turn this off
  and the links stop working.» (titolo e sport, che la pagina del link
  mostra, aggiunti col sì dell'utente il 2026-11-21). Con un'API di prima
  la riga non c'è.

- **Chiusa e riaperta**, l'app è già dentro: la sessione sta nel
  portachiavi del telefono. All'apertura chiede all'API (`GET /me`) se vale
  ancora; senza rete resta dentro.
- **Sessione finita** (90 giorni senza uso, o chiusa altrove), all'apertura
  o a una richiesta: l'app esce da sola, il pulsante di «Profile» ha un
  pallino arancio e «Profile» dice «Your session has ended. Log in
  again.». «Draw» va come prima.
- **«Log out»**, in «Settings», esce subito, anche senza rete, e dice «You
  are logged out on this phone.».
- **«Delete account»**, in «Settings», esce solo con il sì dell'API; se
  l'API non risponde l'account resta e la pagina dice perché. Fatto, dice «Your account and
  everything that was yours have been deleted.» e torna a «Sign up».
- **Senza account** si disegna, si esplora e si corre come prima: il token
  lo vogliono solo l'account, i preferiti e le corse salvate.

## «Play»: la collezione delle forme (TASK-296 parte B, ADR-0255)

La pagina del gioco delle forme (`GIOCO.md`), con due schede
(`Segmented`, in alto): **«Collection»**, la collezione della parte B, e
**«Challenges»**, le squadre e le sfide della parte D (in fondo a questa
sezione). Codice in `apps/mobile/src/game/`.

- **Dove sta** (TASK-327, scelta dell'utente del 2026-10-29): non è più
  una pagina da scorrere con il suo nome in alto dopo «Explore» (così fino
  ad allora, TASK-296 parte B). In «Draw», subito sotto la distanza e
  prima di «NEAR YOU», una riga (`PlayRow`, come «Messages» del profilo):
  «PLAY» piccolo e grigio, sotto «Collect shapes by running», e «›» a
  destra; VoiceOver legge «Play, Collect shapes by running». Un tocco apre
  il gioco **sopra l'app, a tutto schermo** (`PlayOverlay`): in alto «←» e
  «Play», come il titolo di «Messages», sotto le due schede. «←» torna a
  «Draw». In alto restano tre nomi, e il profilo è di nuovo a uno swipe
  da «Explore». La riga c'è con ogni sport: le forme si raccolgono solo
  correndo, ma la collezione è dell'account.
- **Quando c'è**: solo mentre il server ha il gioco. All'avvio l'app
  chiede `GET /game/catalog`, senza aspettarlo per mostrare «Draw», e
  tiene la risposta sul telefono: se risponde 200 la riga compare (anche
  subito, mentre l'app è aperta), se risponde 404 sparisce (e il gioco
  aperto si chiude su «Draw»), senza rete vale l'ultima risposta e non
  compare nessun errore. Un telefono che non ha mai sentito il server non
  la mostra.
- **La griglia**: le forme del catalogo dell'API, due per riga, nell'ordine
  del catalogo. Ogni scheda ha il contorno disegnato con View sottili
  girate (niente SVG, come il disegno della corsa), il nome nella lingua
  dell'app (lo dà il catalogo nelle cinque lingue) e:
  - **sbloccata**: contorno in giallo `accent`, sotto «Unlocked Fri 23 Oct
    2026», il giorno come lo scrive «My activities»;
  - **bloccata**: contorno grigio `textFaint`, il requisito («5 km in
    total», «1 km under 5:00 /km»), la barra con la percentuale dell'API
    (al più 99 %) e, sotto, quanto manca: «14.2 / 20 km» per una distanza,
    «Best 5:22 /km · target 5:00 /km» per un passo già corso su quella
    distanza, altrimenti «Longest run 3.2 km».
  Tutto nelle unità scelte (TASK-182): «3.1 mi in total», «0.6 mi under
  8:03 /mi». Il lettore di schermo legge la scheda in una frase.
- **In alto**, con l'account, «14.2 km counted so far»; mentre l'API
  risponde una rotella; se non risponde, il testo dell'account («No
  connection…», «Your session has ended…») e «Try again». La collezione
  si rilegge ogni volta che la pagina torna sullo schermo, mostrando
  intanto l'ultima risposta.
- **Senza account** le forme sono tutte grigie, con il requisito e senza
  percentuali, e sopra «Sign in to collect shapes.»: un tocco porta alla
  pagina del profilo, dove si entra.
- **La scheda «New shape unlocked»** (`UnlockLayer`, in `Root` sotto il
  logo di «Save»): quando l'API prende una corsa (`activitiesDoor.send`,
  subito o dalla coda), l'app le chiede `GET /game/runs/{key}`; se ha
  sbloccato forme, sopra l'app compare una scheda con «NEW SHAPE
  UNLOCKED», il contorno che **si disegna** in giallo in 1,2 s tratto
  dopo tratto, il nome, «It is in your collection.», «Close» e «See
  collection», che apre «Play». Per una corsa appena salvata la scheda
  aspetta che il logo di TASK-212 sia sparito (1,65 s dal «Save»); per
  una corsa mandata più tardi compare subito. Più forme in una corsa: una
  scheda dopo l'altra. Un tocco fuori chiude. Il lettore di schermo sente
  «New shape unlocked: Triangle».
- **La push `shape_unlocked`** non si mostra con l'app in primo piano
  (`pushDevice.shownWhileOpen`); toccata dal centro notifiche apre «Play»
  (`notificationTap`), mai il profilo che i suoi dati nominano.
- **Da provare sull'iPhone**: la riga «PLAY» sotto la distanza e il gioco
  sopra l'app con «←» (TASK-327), e la scheda dopo un «Save» vero.

**La scheda «Challenges»** (TASK-296 parte D; `ChallengesTab`, `TeamView`,
`ChallengeView`, `NewChallenge`; le regole in `GIOCO.md` §6):

- **Le squadre**: con l'account, «YOUR TEAMS» e una scheda per squadra con
  il nome, quanti iscritti e la sfida più recente («Hexagon · 1 of 3 pieces
  done», o «No challenge yet»); senza squadre, «No team yet. Create one, or
  join one with its code.». Sotto, «Create» con il campo «Team name» e
  «Join» con il campo «Team code» (il codice di 6, in qualunque maiuscola):
  la squadra creata o trovata si apre subito. Un codice che nessuno ha dice
  «No team with this code.»; una squadra piena, troppe squadre o un blocco
  in mezzo dicono tutti «You can't join this team.», senza il perché; un
  nome rifiutato dal filtro «This name is not allowed. Choose another
  one.». Le squadre si rileggono ogni volta che la scheda torna sullo
  schermo e tornando dalla squadra, mostrando intanto l'ultima risposta.
- **Senza account**, «Sign in to play with a team.» porta al profilo. Su
  un **server senza le squadre** (la C non c'è ancora: 404) la scheda dice
  solo «Teams are not on this server yet.», senza modulo e senza errore.
  Senza rete resta l'ultima lista; le parole dell'account e «Try again»
  solo quando non c'è niente da mostrare.
- **La squadra aperta**: «←», il nome, «Code K7PQ2M» e «Share code», che
  apre il foglio di condivisione del telefono con una frase di testo («Join
  my team «Trento runners» on MuW: open Play, Challenges, and enter the
  code K7PQ2M.»); poi la sfida, o «No challenge yet» e «New challenge»;
  «MEMBERS» con foto o iniziale, nome e «Owner» su chi l'ha creata, e per
  il proprietario «Remove» sugli altri; in fondo «Leave team», che chiede
  «Leave this team?» con «Leave team» e «Cancel» prima di uscire.
- **La sfida** (`ChallengeView`): il nome della forma, «3 pieces · 5 km in
  total each», la forma disegnata **pezzo per pezzo** con le View girate
  della collezione: la parte corsa di un pezzo nel colore di chi lo tiene
  (o di chi ci ha corso di più, se è tornato libero), il resto grigio
  `textFaint`. I colori delle persone sono cinque dei token (`startHere`,
  `warning`, `accent`, `error`, `text`), nell'ordine d'ingresso nella
  squadra, e tornano dopo cinque. Sotto, il **conto alla rovescia** («6
  days 3 h left», «2 h 15 min left», «12 min 5 s left», che batte ogni
  minuto sopra l'ora e ogni secondo sotto; «Time is up» dalla scadenza) e
  «1 of 3 pieces done»; «WHO GAVE WHAT», una riga per persona con il suo
  colore e i km («adam.trento 5.0 km», chi più ha dato prima, o «Nobody has
  run yet.»); «PIECES», una riga per pezzo («Piece 2 · 5 km in total») con
  lo stato: «Done by adam.trento», «Yours · 2.4 / 5 km», «Taken by ada ·
  2.4 / 5 km», «Free», e i pulsanti **«Take this piece»** su un pezzo
  libero, mentre non se ne tiene nessuno, e **«Leave»** sul proprio. Un
  rifiuto dell'API («Someone holds this piece already.», «This challenge
  is over.»…) si legge sotto i pezzi, e la sfida si rilegge subito.
  **Completa**: «Complete! Your team drew it together.» con il giorno;
  **scaduta**: «Time ran out: 2 pieces were missing.»; in tutti e due i
  casi niente pulsanti e, nella squadra, «New challenge».
- **La sfida si rilegge ogni 15 s** mentre è sullo schermo e in corso, e
  quando l'app torna in primo piano; l'ultima risposta resta in vista
  intanto (ADR-0255, punto 7). Tutto nelle unità scelte («Yours · 1.5 /
  3.1 mi»).
- **«New challenge»** (`NewChallenge`): la forma dal catalogo (una fila di
  contorni, la scelta in giallo), «Pieces» con − e + (2–12, parte da
  quanti sono gli iscritti), «Each piece» fra «Distance» (− e + per km o
  miglio, 1–50 km) e «Fast» («1 km» o «5 km» e il passo con − e + da 15 s,
  2:30–15:00 /km), «Days» con − e + (1–14, 7), la riga di riepilogo («3
  pieces · 5 km in total each»), «Start the challenge» (giallo) e «Cancel».
  I limiti sono quelli dell'API, che non riceve mai una richiesta fuori
  misura; in miglia il passo si manda in secondi al km interi e il valore
  mostrato è quello che l'API terrà.
- **Le push delle sfide** (`piece_done`, `challenge_done`,
  `challenge_ending`) con l'app aperta si mostrano come banner (non sono
  «quiet» come `shape_unlocked`); toccate aprono «Play» sulla scheda
  «Challenges», sulla sfida che nominano (`challengeDoor`), anche se la
  pagina non era ancora costruita; senza un id buono, la scheda e basta.
- **Da provare sull'iPhone** quando A e C saranno sul server: il foglio di
  condivisione del codice, le due schede con la tastiera aperta sui campi,
  una sfida vera con due telefoni.

## «Favorites» (TASK-171, ADR-0139)

Un percorso che piace si tiene, e si ritrova in «Profile» da ogni telefono
dell'account.

- **Il cuore sulla mappa**: quando sulla mappa c'è un percorso (disegnato in
  «Draw», di «Explore», a tema), in alto a destra, di fronte a «←» e alla
  sua altezza (dal TASK-175 la mappa non ha più i pulsanti dello zoom), c'è un cuore tondo come «←». Vuoto («♡»): il tocco tiene il percorso; pieno
  («♥»): lo toglie. Cambia subito, senza aspettare l'API; se l'API rifiuta
  torna com'era e sotto il cuore c'è il motivo in una riga, che un tocco
  chiude. Non è giallo: il giallo è del percorso. Durante l'attesa, la
  corsa e la fine della corsa il cuore non c'è.
- **Fra tre percorsi (A · B · C)** il cuore è di quello scelto: ognuno è un
  preferito a sé.
- **Senza account** il tocco porta alla quarta pagina, il profilo, con la
  riga «Sign up or log in to keep your favorite routes.» sopra il modulo,
  «←» e il titolo «Profile» (TASK-278 parte B); appena si entra l'app torna
  da sola sulla mappa e il percorso è tenuto. Tornati con «←», o andati
  altrove con uno swipe o un nome, senza entrare, non si tiene niente.
- **La pagina «Favorites»**, da «Profile»: i preferiti come le schede di
  «Explore», due per riga, dal più recente: il disegno, «Star · 5.1 km», la
  somiglianza in un angolo, e sotto la città («Trento») o, per un percorso
  disegnato dal GPS, il giorno («Kept 2 Oct 2026»). Il titolo è la parola,
  o il tema di un percorso a tema, o la forma; un percorso da una foto è
  «Image». Il cuore nell'altro angolo del disegno toglie il preferito
  dall'elenco, subito. **Un preferito dalla forma inclinata** (TASK-232,
  parte C) ha la scheda girata come in «Explore», e si apre con la mappa
  girata e la freccia del nord; quelli tenuti prima restano col nord in
  alto.
- **Una scheda apre il percorso sulla mappa**, con la scheda dei percorsi di
  «Explore»: km, «star · Trento · looks 97% like it» («Favorite» al posto
  della città, quando non c'è), «Start», «Export GPX». «←» e «Back to the
  list» tornano all'elenco dei preferiti, sopra la pagina da cui si era
  partiti.
- **Vuoto**: «No favorites yet. Tap ♡ on a route on the map to keep it
  here.». **Elenco non arrivato**: «Your favorites could not load.» e «Try
  again». L'elenco si chiede all'apertura dell'app, se c'è un account, e
  ogni volta che la pagina si apre.
- **Sessione finita** a una richiesta dei preferiti: l'app esce, come dice
  «Profile», e il cuore torna a chiedere di entrare.
- **Al massimo 200**: oltre, l'API dice di toglierne uno e l'app lo ripete.
- **Una parola con la penna alzata** (TASK-199, ADR-0158): il cuore tiene
  anche i tratti a piedi (`walks`). Riaperto, il preferito è come la
  parola appena disegnata: sulla mappa le lettere gialle e i tratti a piedi
  tratteggiati; «Start» mette in pausa da sola alla fine di ogni lettera,
  con la voce, e riparte 20 m prima della successiva (TASK-198); «Export
  GPX» ha «Pause» e «Resume»; il punteggio che l'API calcola per la corsa
  salvata (l'app non lo mostra, TASK-241) guarda solo le lettere. Nessun testo nuovo. Un preferito tenuto prima di TASK-199, o
  con `walks` che non stanno nella linea, è una linea sola, come prima. Se
  l'API non conosce ancora i `walks` (più vecchia di TASK-199) e rifiuta,
  l'app tiene il preferito senza, come una linea sola, invece di mostrare
  l'errore; tenuto così, resta così.
- **Un percorso in bici** (TASK-200, ADR-0160): il cuore tiene anche
  l'attività con cui il percorso è stato chiesto in «Draw» («Bike» in
  «Settings», `cycling`); i percorsi di «Explore» e quelli a tema sono a
  piedi. Riaperto, il preferito resta in bici qualunque sport sia scelto in
  «Settings»: «Export GPX» lo chiede come percorso in bici. Cosa si vede
  non cambia (stessa scheda, stessi testi), e «Start» fa quello di oggi: la
  navigazione della corsa, con le indicazioni chieste per i soli punti,
  che l'API trova sulla rete a piedi (cosa debba fare «Start» in bici lo
  decide l'utente, TASK-190). Un preferito tenuto prima di TASK-200 è una
  corsa. Se l'API non conosce ancora l'attività (più vecchia di TASK-200) e
  rifiuta, l'app lo tiene come una corsa, senza mostrare l'errore; tenuto
  così, resta così.
- **La bici a mano** (TASK-206, ADR-0167): il cuore tiene anche i tratti
  con la bici a mano (`on_foot`), solo quando ce ne sono e stanno nella
  linea; riaperto, il preferito li segna sulla mappa come appena disegnato
  («Il risultato»), e tenuto di nuovo li tiene. Se l'API non li conosce
  ancora (più vecchia di TASK-206, parte B) e rifiuta, l'app lo manda di
  nuovo senza i tratti, ancora in bici; se rifiuta ancora, come un'app più
  vecchia di TASK-199. Un preferito tenuto prima non ha tratti.

## «My activities» (TASK-172, ADR-0140)

Le corse che chi ha un account salva si ritrovano in «Profile», da ogni
telefono dell'account: con un percorso o senza.

- **«Save» alla fine della corsa** (sotto, «La fine della corsa») mette la
  corsa in «My activities»; «Discard» la butta. Niente si salva da solo
  (scelta dell'utente, 2026-10-02). Va all'API la corsa com'è stata
  registrata, posizione per posizione, con le pause e, se c'era, il
  percorso seguito; km, tempo e punteggio li conta l'API, non il telefono.
- **Senza rete** la corsa salvata resta sul telefono, in un file a parte
  (`activities-outbox.json`, al più 20 corse per account), e parte da sola alla
  prossima apertura dell'app con la rete, o quando si apre «My
  activities»; mandata due volte, è salvata una volta. Una corsa che
  aspetta è dell'account con cui è stata corsa: un altro account sullo
  stesso telefono non la manda. In cima alla pagina, finché aspetta:
  «1 run is on this phone, waiting for a connection.».
- **Una corsa che l'API non prenderà mai** (`422 invalid_request`: meno
  di due posizioni buone, l'orologio del telefono sbagliato, i 2 000
  salvataggi dell'account già pieni) non sparisce (TASK-257, ADR-0221):
  resta nel file, segnata con il motivo, e non viene più mandata. In cima
  a «My activities», bordata di rosso come un problema, una riga per
  corsa con il giorno e l'ora, i km come il telefono li ha registrati e
  «The server could not take this run: {message}» (il messaggio dell'API,
  in inglese com'è arriva); sotto, «Try again» (la manda ancora: utile
  dopo aver cancellato una corsa a lista piena) e «Discard», che chiede
  «Discard this run? It will not be saved.» con «Keep it» e «Discard
  run». La riga «waiting for a connection» non la conta.
- **Il telefono tiene al più 20 corse non mandate per account**, le
  rifiutate comprese; non ne lascia andare nessuna per fare posto. Al
  «Save» della ventunesima la fine della corsa resta com'è (il file della
  corsa in corso non si cancella) e dice «The phone holds 20 runs not sent
  yet. Discard one in My activities first.» se fra quelle c'è una
  rifiutata, altrimenti «The phone holds 20 runs not sent yet. They go
  when there is a connection; then save this one.».
- **Senza account** non si salva niente, com'era: sotto la scheda di fine
  corsa la riga «Sign up or log in to keep your runs and share them as
  drawings.» (TASK-117) porta alla quarta pagina, il profilo, con la
  stessa frase sopra il modulo, «←» e il titolo «Profile» (TASK-278 parte
  B). Chi entra da lì torna da solo alla scheda e trova «Save» e «Discard»
  al posto di «Done»; «←» torna alla scheda senza entrare.
- **La scheda di fine si piega** (TASK-478 parte b, scelta dell'utente del
  2026-11-18; codice in `activities/EndFoldedStrip.tsx` e
  `screens/MapScreen.tsx`): in cima alla scheda c'è la maniglia della corsa
  (TASK-472). Trascinata in giù, o toccata, la scheda diventa una striscia
  sopra la mappa: km e tempo su una riga («3.02 km · 18:00») e, con un
  account, «Save». La striscia toccata, o trascinata in su, riapre la
  scheda. Il modulo resta com'era: foto, «Who can see it» e il resto. Il
  «Save» della striscia è quello del modulo, con tutto quello che fa
  (visibilità, Apple Health, Strava); se la corsa non si tiene, la scheda
  si riapre e dice perché. Alla fine successiva la scheda parte intera.
- **La pagina «My activities»**, da «Profile»: una scheda per corsa, dalla
  più recente. A sinistra il disegno, come a fine corsa: il percorso
  giallo e sopra, sottile e chiara, la linea corsa; una corsa senza
  percorso ha solo la sua linea. A destra, in testa, **il titolo del post
  quando c'è** («My first star», da `GET /me/drawings`) con sotto il giorno
  e l'ora (TASK-456); senza titolo, in testa il giorno e l'ora dell'inizio,
  con l'orologio del telefono («Fri 2 Oct 2026 · 08:12»); poi il luogo e cosa
  disegnava («Trento · Star»; il luogo è il paese da cui si parte, trovato
  dall'API, e manca se non lo trova; senza luogo né percorso, «Run»); «4.01
  km · 19:00 · 4:45 /km», cioè km, tempo senza le pause e passo medio.
  **Il punteggio non c'è** (TASK-241 parte D, chiesto dall'utente), né
  nell'elenco né sulla corsa aperta. Niente è giallo, tranne il percorso
  nel disegno. **Una corsa lungo un percorso inclinato** (TASK-232, parte
  C) ha il disegno girato dall'altra parte, percorso e linea corsa
  insieme, così la forma si legge dritta come sulla mappa; lo stesso nel
  post da condividere (TASK-231) e nel disegno che gli altri vedono nel
  profilo (TASK-117). Le corse salvate prima restano col nord in alto.
- **Venti per volta**: in fondo «Show more» porta le venti successive. Il
  numero in «Profile» le conta tutte.
- **Una scheda apre la corsa sulla mappa**: il percorso giallo e la linea
  corsa, come a fine corsa. **La mappa ha lo spazio principale** (TASK-456,
  scelta dell'utente dell'11 novembre 2026): sotto c'è una scheda corta,
  alta uguale prima e dopo la risposta dell'API. In testa il titolo del
  post quando c'è, e sotto giorno, ora, luogo e disegno; senza titolo, in
  testa giorno e ora e sotto luogo e disegno. Poi km, tempo e passo, la
  legenda («Yellow: the route. White: what you ran.») e una riga con
  **«Share»** e **«Post to Feed»** («Edit post» quando altri vedono già la
  corsa; TASK-546, ADR-0431). In alto a destra **«…»** («More» per il
  lettore di schermo): un foglietto dal basso con «Send to a friend»,
  Strava, «Delete» e «Cancel». «←» torna all'elenco: «Back to the list»
  sulla scheda della corsa non c'è più. Niente cuore e niente «Start»: è
  una corsa, non un percorso.
- **Strava sulla corsa aperta** (TASK-187), nel foglietto di «…» sopra
  «Delete», solo se l'API ha Strava: **«View on Strava»** se la corsa c'è già (apre la sua pagina);
  se no il campo «Name on Strava», con il nome che l'API darebbe come
  suggerimento («Star in Trento»), e **«Send to Strava»**, che manda subito
  («Sending to Strava…»). Strava che sta ancora leggendo la corsa: «Strava
  is still reading this run.» e «Check again». Gli errori in una riga
  rossa sotto («Strava could not read this run.», «No connection. Try
  again when you are online.»). Un atleta che ha tolto l'accesso da Strava
  torna a «Connect with Strava».
- **Il modulo del disegno sulla corsa aperta** (TASK-117, ADR-0159,
  ADR-0166; TASK-208, ADR-0170), nel foglio **«Post to Feed»** finché
  nessun altro vede la corsa, **«Edit post»** quando la vedono (TASK-456;
  TASK-546, ADR-0431: è la strada per pubblicarla nel Feed, e il nome ora
  lo dice; il titolo del foglio resta quello del tocco anche se il modulo
  cambia chi la vede), che
  sale dal basso sopra la mappa scurita e si chiude con «Done» o con un
  tocco sopra il foglio: lo stesso della fine corsa («La fine della
  corsa», più giù), come l'API lo ha: le foto, «Title», «How did it go?»,
  «Tag people», «Activity» e «Who can see it», in un riquadro che scorre
  (al più il 70 % dello schermo; con la tastiera aperta il foglio le sta
  sopra e il riquadro si accorcia). Il titolo scritto lì diventa subito la
  testa della scheda. Il pulsante non c'è finché l'API non risponde, né da
  un'API senza disegni. Una pillola
  («Activity», «Who can see it»), un tag messo o tolto e una foto mandano
  **subito** la scelta intera (`PUT /me/activities/{key}/drawing`); il
  titolo e la descrizione si mandano chiusa la tastiera, se sono cambiati.
  Sotto le pillole, con «Everyone»: «Every member sees it in your profile,
  without the first and last 200 m.»; con «Followers»: «Your followers see
  it in your profile, without the first and last 200 m.». Rifiutata, il
  motivo dell'API in rosso («This run is too short to publish: …») e il
  modulo torna a com'era. **Senza rete** la scelta resta sul telefono
  (`drawings-outbox.json`) e parte con la prossima apertura con la rete:
  «Saved on the phone. Others see it when you are back online.» (o, con
  «Only me», «Saved on the phone. It is sent when you are back online.»).
  **Le foto** (scelta dell'utente, ADR-0170 punto 7): «Add photo» aggiunge
  dal rullino o dalla fotocamera, fino a tre; ogni foto ha la sua «×».
  Mentre altri vedono la corsa, una foto aggiunta va all'API dopo il
  disegno, e una tolta viene svuotata là; con «Only me» restano sul
  telefono, e sotto c'è «Photos of a run only you can see stay on this
  phone. Delete the app or change phone and they are gone.». Tornare a
  «Only me» con delle foto dice «Its photos leave Sgrava and stay only on
  this phone.»: l'API le cancella, il telefono le tiene e le rimanda quando
  la corsa si riapre agli altri. Una foto che il telefono non riesce a
  scrivere: «This photo could not be kept on the phone. Try again.».
- **Una corsa che altri vedono** («Everyone» o «Followers») ha nell'elenco
  il segno **«Public»** sotto i suoi numeri (`GET /me/drawings`, chiesto a
  ogni elenco che arriva). Una corsa che aspetta sul telefono e andrà agli
  altri aggiunge, sotto «1 run is on this phone…», «Saved on the phone.
  Others see it when you are back online.».
- **«Post to Feed» nel «…» della riga** (TASK-546 parte A, ADR-0431; testo
  approvato dall'utente il 2026-12-03, «Pubblica nel Feed»): con un
  account, nel foglietto di «…» di ogni scheda dell'elenco, sopra
  «Delete». Apre lo stesso foglio del modulo senza aprire la corsa sulla
  mappa, col disegno che l'elenco ha già. Su una corsa «Public» la voce
  dice «Edit post». Chiuso il foglio, il foglietto va giù con lui.
- **«Post to Feed» nell'editor di condivisione** (TASK-546 parte B,
  ADR-0431; testi e ordine approvati dall'utente il 2026-12-03): accanto
  a «Share», a sinistra, su «Poster» e «Photo» di una propria corsa
  salvata, con un account (non a fine corsa prima di «Save», non sui post
  degli altri, non su «Sticker» e «Video», non in palestra). L'immagine
  com'è nell'anteprima diventa una foto del post (ADR-0170: tenuta sul
  telefono, mandata all'API mentre altri vedono la corsa) e va **al primo
  posto** del post, prima del disegno e delle altre foto. Su una corsa che
  altri vedono, sotto l'anteprima: «Added to your post.» (senza rete la
  riga di sempre, «Saved on the phone. Others see it when you are back
  online.»). Su una corsa che vede solo chi l'ha corsa si apre il foglio
  «Post to Feed» con la foto già dentro: chi la vede lo si sceglie lì, e
  niente va all'API prima. Con 9 foto: «Your post has {count} photos
  already. Remove one first.»; se non riesce: «Could not add it to your
  post. Try again.». La privacy lo dice dal 3 dicembre 2026 (B0).
- **«Delete»** non è in vista (TASK-456): sta nel foglietto di «…», in
  alto a destra di ogni scheda dell'elenco e della scheda sotto la mappa,
  in rosso sopra «Cancel». Chiede prima, nel foglietto stesso: «Delete
  this run? It cannot be undone.», il nome della corsa, «Delete run» e
  «Keep it». La corsa sparisce subito; se l'API rifiuta torna dov'era, con
  il motivo in cima all'elenco.
- **«Add past activity»** (TASK-312 parte B, ADR-0272,
  `IMPORTAZIONI.md`), in cima alla pagina, neutro come gli altri pulsanti:
  apre **«From a file»**, con sotto «GPX, TCX or FIT from Strava, Garmin,
  Komoot…» e l'aiuto «Export the activity as a file from the other app or
  its website, save it in Files, then pick it here.»; toccato di nuovo si
  chiude. «From a file» apre «File» per un file solo, di ogni tipo (il
  formato lo dice il contenuto); mentre legge dice «Loading…». Un file che
  non va dice perché, in rosso, e «From a file» resta per un altro: «This
  file is not GPX, TCX or FIT.», «This file has no times: it is a route,
  not an activity.», «This file has no positions.», «This file is too big
  (over 25 MB).», «Activities before 2020 cannot be added.», «Already in My
  activities.»; un file che il telefono non legge, «Something went
  wrong.». Un file buono diventa una scheda: il giorno e l'ora del primo
  punto, il disegno della traccia (160 × 160) e sotto il modulo della fine
  della corsa con **«Imported»** in cima e «Imported activities don't count
  for Play or contests.»; lo sport è quello del file (altrimenti
  «Settings»), «Only me» all'inizio, niente «Send to Strava» né «Save to
  Apple Health». «Save» la mette in «My activities» con il logo, come una
  corsa; «Discard» chiede prima, come sempre. **Nell'app dello store il
  pulsante non c'è** finché la build 1.0.1 non porta il selettore di file;
  Expo Go lo mostra. «Photos only» arriva con la parte C.
- **«Imported»** (TASK-312): una corsa aggiunta da un file ha il segno
  «Imported» sotto i numeri, accanto a «Public» se c'è, e sulla corsa
  aperta; lì non c'è Strava. Nel Feed la riga dei fatti comincia con
  «Imported · », e il disegno aperto ha il segno sotto i numeri.
- **Vuoto**: «No activities yet. Save a run when you finish it, and it is
  kept here.». **Elenco non arrivato**: «Your activities could not load.» e «Try
  again». L'elenco si chiede all'apertura dell'app, se c'è un account, e
  ogni volta che la pagina si apre.
- **Sessione finita** a una richiesta delle corse: l'app esce, come dice
  «Profile»; una corsa che aspettava resta sul telefono per quando si
  rientra con lo stesso account.
- **Una corsa su una parola con la penna alzata** (TASK-199, ADR-0158),
  da «Draw» o da un preferito: «Save» manda anche i tratti a piedi del
  percorso (`walks`) e dice quali pause sono della penna (`pen`); per
  ogni altra corsa la richiesta è quella di prima, campo per campo. Il
  punteggio che l'API tiene per la corsa (da TASK-241 «My activities» non
  lo mostra) è quello delle sole lettere, lo stesso
  della fine della corsa, e le pause «penna» tolgono km e tempo come le
  altre. Riaperta, la mappa ha i tratti a piedi tratteggiati, come a fine
  corsa; la linea corsa resta unita sulle pause (spezzarla è una scelta
  dell'utente, non fatta). Le corse salvate prima di TASK-199 non hanno i
  tratti a piedi: una linea sola. Se l'API non conosce ancora i `walks`
  (più vecchia di TASK-199) e rifiuta la corsa, l'app la rimanda subito
  come prima, senza `walks` né `pen`: si salva con il punteggio su tutto
  il percorso, tratti a piedi compresi, invece di perdersi.
- **Le pause di una corsa riaperta** (TASK-200): l'API ora le manda con la
  corsa intera, quelle della penna segnate; l'app le legge e **non mostra
  niente di nuovo**: la linea corsa resta unita (spezzarla sulle pause è
  una scelta dell'utente).

### Il calendario delle attività (TASK-462, ADR-0372)

Tutte le attività salvate, di ogni sport, in un calendario: nel profilo e
in «My activities» (scelta dell'utente «in tutti e due», 2026-11-11). Lo
legge `GET /me/activity-calendar` (`API.md` «Il calendario delle
attività»), con i confini dei mesi nel fuso del telefono.

- **Nel profilo**, sotto i totali, una scheda con l'icona del calendario
  (la Lucide di `assets/ui/tabs/calendar.png`, niente emoji sui tasti),
  «Calendar ›», i sette giorni da lunedì con le icone degli sport fatti
  (al più due per giorno, il numero del giorno se vuoto) e «This week:
  {n} activities · km · tempo». Oggi ha il nome in grassetto; un giorno
  fatto ha il bordo giallo, anche oggi. Un tocco apre il foglio. Finché
  l'API non risponde (o un'API senza calendario) la scheda non c'è.
- **In «My activities»**, se la lista non è vuota, il tasto «Calendar» con
  la stessa icona apre lo stesso foglio.
- **Il foglio**: il mese con «‹ ›», i totali del mese, i chip degli sport
  («All» e quelli fatti, i più frequenti prima; riga che scorre di lato,
  in `TabSwipeOwners.test.ts`), la griglia del mese con **solo le icone**
  (scelta dell'utente «icone nel mese, dati nel giorno»); un giorno
  toccato mostra le sue attività: ora, km, durata, passo e kcal quando ci
  sono. Un'attività con una traccia apre la sua corsa; una nuotata in
  piscina (senza traccia) no.
- **«Last 12 months»**: dodici barre mese per mese (tempo, km, numero)
  per lo sport del filtro, scelta dell'utente «andamento mese per mese»;
  una barra toccata porta a quel mese. Sotto, i record personali di
  quello sport (`personal_bests`, nessun calcolo nuovo).
- Testi in inglese, tradotti in it/de/es/fr: «Calendar», «Last 12
  months», «{count} activity/activities».
- L'alpinismo come sport è un task a parte (TASK-463, ADR-0373).

## La partenza

È un punto `(lat, lon)` con la sua origine, `gps` o `search` (o `map`,
dal TASK-292), e diventa lo `start` del `RouteRequest`.

| Situazione | Riga di stato | Cosa c'è in più |
|---|---|---|
| In attesa del GPS | «Finding your position…» | — |
| GPS riuscito | «Starting from your position.» | — |
| Permesso negato | «Location is off for Sgrava…» | «Open Settings», ricerca |
| GPS spento, errore, nessuna risposta in 15 s | «Your position is not available right now…» | ricerca |
| «Another place», nessun luogo ancora | «Search for a city or street to start from.» | ricerca |
| Luogo scelto dalla ricerca | «Starting from Via Rodolfo Belenzani, Trento.» | ricerca, per cambiarlo |
| Punto scelto sulla mappa (TASK-292) | «Starting from a point on the map.» | ricerca, per cambiarlo |

La partenza si sceglie con due pulsanti affiancati nella scheda «START»
(TASK-054): **«My position»**, il GPS, e **«Another place»**, un luogo
cercato. Con «Another place» c'è la ricerca, e il luogo scelto resta la
partenza anche se il GPS risponde: si può partire da un'altra città con il
GPS acceso. «My position» torna al GPS, lo rilegge e chiede di nuovo il
permesso, se il telefono lo permette ancora; la ricerca sparisce. Senza GPS
(permesso negato, nessuna risposta) la ricerca c'è comunque, e il luogo
cercato fa da partenza finché il GPS non risponde. Ogni nuova partenza, anche nello stesso
punto, ricentra la mappa.

### Scegliere la partenza sulla mappa (TASK-292, ADR-0252)

Scelta dell'utente del 2026-10-18: partire da un punto **senza scrivere
la via**, con il segnaposto fermo al centro della mappa.

- Ovunque ci sia la ricerca (con «Another place», o senza GPS), sotto di
  lei c'è il link **«Choose on the map»**.
- Apre a tutto schermo la mappa di «Draw», con «←» in alto e il tipo di
  mappa come sempre. La mappa si inquadra sulla partenza di adesso, a
  zoom 15 e a nord in su; senza partenza resta dov'è. Il percorso di
  prima sparisce.
- Il segnaposto della partenza, uguale a sempre, **sta fermo al centro**:
  un dito sposta la mappa sotto di lui, due dita fanno lo zoom. Sotto la
  mappa, in grigio: *Move the map to put the pin where you want to
  start.* e il pulsante giallo **«Start here»**, spento finché la mappa
  non dice dov'è il suo centro.
- **«Start here»**: il punto sotto il segnaposto diventa la partenza,
  l'interruttore va su «Another place» e si torna a «Draw». La riga dice
  «Starting from a point on the map.»: il punto non ha nome, e non se ne
  chiede uno in rete. Dove l'app scrive il nome della partenza (i giri
  «near …», la tela di «Draw on the map») un punto della mappa fa come
  il GPS.
- **«←»** torna a «Draw» e lascia la partenza com'era.
- Il punto vale come un luogo cercato: resta se il GPS risponde, e lo
  cambiano un altro luogo cercato, un altro punto o «My position». Vale
  con «Run», «Bike» e «Paddle»; sull'acqua come una via cercata (vedi
  «Another place» di «Paddle»).
- Mentre si sceglie, una risposta del GPS non sposta la mappa.

## Ricerca del luogo

- Compare solo quando la posizione manca. Campo «City or street», pulsante
  «Search» o invio della tastiera.
- I luoghi si suggeriscono **mentre si scrive** (TASK-085, ADR-0080): da 3
  lettere, 300 ms dopo l'ultima (`MIN_SUGGEST_LENGTH`,
  `SUGGEST_DELAY_MS` in `PlaceSearch.tsx`), non a ogni lettera: Photon
  chiede un uso corretto. «Search» e l'invio cercano subito, mai con il
  campo vuoto. I suggerimenti di prima restano finché arrivano i nuovi;
  sotto le 3 lettere spariscono. Una risposta si mostra se è più nuova di
  quella sullo schermo, anche con un'altra ricerca in corso (TASK-089,
  ADR-0083): Photon impiega 2–3 s.
- I luoghi li dà l'API (`GET /places`, Geoapify, TASK-123, ADR-0095); se
  l'API non c'è, non risponde entro 2,5 s o non ha la chiave, Photon come
  prima. Dopo un «non ho la chiave» l'API non si richiede fino al riavvio.
- Toccato un suggerimento, il campo ne prende il nome, la tastiera si
  chiude e l'elenco sparisce; la riga si illumina mentre è premuta.
- Con la posizione GPS nota (o l'ultimo luogo scelto), Photon riceve
  `lat`/`lon` e mette prima i luoghi attorno: «via bel» a Trento trova vie
  del Trentino, non del Brasile.
- Al massimo 5 risultati. Ognuno si legge come nome e prima area più ampia
  diversa dal nome: «Via Rodolfo Belenzani, Trento», «Levico Terme,
  Provincia di Trento». Le etichette uguali si mostrano una volta sola (una
  via spezzata in più tratti OSM torna una volta per tratto).
- Sotto i risultati, «© OpenStreetMap contributors».
- Nessun risultato: «No place found. Try adding the city.» Errore di rete o
  del servizio: «The search failed. Check the connection and try again.»
- Con «Paddle» la ricerca offre anche i laghi e le spiagge che l'app
  conosce, sopra questi risultati (TASK-240, ADR-0204: «Sull'acqua:
  «Paddle»»). Con «Run» e «Bike» è quella descritta qui.

## Forma e distanza

Sopra, un interruttore **«Freehand | Shape | Word | Image»** (TASK-057,
ADR-0053; «Image» dal TASK-073; la «Freehand» del TASK-320, una tavola
bianca, è tolta dal TASK-331; dal TASK-340 «Freehand» è la prima scelta e
apre la mappa per disegnare a mano, sotto in «Disegnare sulla mappa»,
senza che l'interruttore resti su di lei): il percorso disegna una forma
del catalogo, una parola **oppure** il contorno di un'immagine, mai due
insieme, e l'interruttore mostra quale. Di partenza «Shape». Le sue
voci stanno ognuna su una riga: quella che non entra si stringe (fino al
70%) invece di andare a capo fra le altre (TASK-508, `Segmented` con
`oneLine`; gli altri interruttori dell'app vanno a capo come prima).
Passare dall'uno all'altro non cancella quanto scritto o scelto negli altri.

Sulla riga del titolo «2 WHAT YOU DRAW», a destra, c'è la pastiglia
**«Surprise me»** (TASK-448, ADR-0413, `SurprisePill`; scelte dell'utente
del 2026-11-26), per chi non sa cosa disegnare: un dado a linea e il nome,
alta 32 punti con tutta la misura del tocco attorno, in rilievo come le
pastiglie dell'app e mai gialla. Un tocco scrive nella pagina una forma e
una distanza fra quelle già venute bene vicino alla partenza (i percorsi
del catalogo di «Explore» entro 10 km; fuori dalle sue città cuore,
cerchio, stella, luna, smiley, sole o farfalla): la tessera della forma si
accende, la distanza si sposta, il pulsante giallo dice «Draw a 10.0 km
star», e se era scelta «Word» o «Image» l'interruttore torna su «Shape».
Un altro tocco dà un'altra forma; niente si calcola finché non si tocca
«Draw route», e prima la distanza si può cambiare. A piedi la distanza è 5
o 10 km, in bici 20, 25 o 30 km con le otto forme del suo catalogo. Mentre
chiede i percorsi vicini (solo al primo tocco) la pastiglia è attenuata.
Nessun testo promette che la forma verrà bene: il risultato è un percorso
come gli altri, e quello che da una partenza viene sotto il 90% non è più
proposto da lì. C'è con «Run», «Walk» e «Bike»; negli altri sport no. Dove
titolo e pastiglia non stanno sulla stessa riga, la pastiglia va a capo
sotto il titolo.

La forma si sceglie toccando una tessera, che scrive il nome nel campo, o
scrivendo nel campo, che dal TASK-361 sta dietro «Type another shape»
(scelta dell'utente del 2026-10-30): si apre con un tocco, vuoto, o da solo
quando le parole scritte non sono il nome della tessera scelta (una parola
che l'AI legge resta in vista); le tessere dicono già la forma scelta, e
il campo non la ripete. I simboli delle tessere sono caratteri (♥ ★ ◯ ☾ e le
emoji di gatto, pesce, cavallo, farfalla, lumaca, cane, coniglio, zucca,
albero di Natale, e 🙂 👻 🍩 ☀️ per faccina, fantasmino, ciambella e sole,
TASK-223):
disegnare i contorni veri vuole `react-native-svg`, una dipendenza non
ancora chiesta.
Le tessere stanno in una griglia di due righe, quattro per riga (TASK-361,
ADR-0307; prima una riga che scorreva di lato, TASK-088, ADR-0084): sette
forme e l'ottava tessera «See all», che apre tutte e diciassette; «Show
fewer» richiude. La forma scelta è sempre in vista: se non è fra le prime
sette, prende il settimo posto. Toccare una tessera fa vibrare il telefono,
dove l'app è costruita con `expo-haptics`. Sotto il segno la tessera ha il
nome con la maiuscola, «Cuore», come ogni etichetta della pagina
(TASK-508); nel campo va la parola come la scrive una frase, «cuore». Sotto, la forma scelta **sulla
mappa vera** attorno alla partenza (TASK-449, ADR-0412, `LivePreview`): un
riquadro largo quanto la scheda e alto 190 punti con le strade del posto,
e sopra il contorno del catalogo tratteggiato (la sagoma di TASK-442), in
grandezza reale, col primo punto sulla partenza, che è un pallino giallo.
A ogni − e + della distanza la sagoma cresce o si stringe; quando non
entra più la mappa si allontana di uno scatto (√2 volte più larga), e
finché arriva l'immagine nuova resta quella di prima, più piccola, sotto
la sagoma. La mappa è un'immagine, non si tocca: arriva dalla rete un
attimo dopo la sagoma, che intanto sta sul fondo scuro; in un angolo ha il
credito della mappa. Sotto restano «≈ 1.9 × 2.1 km» e la barra di scala
tonda. Con la penna alzata, dove la forma l'offre, la sagoma è nei suoi
pezzi. È la forma ideale dove il motore la prova per prima, non un
percorso: nessuna riga lo dice (scelta dell'utente, 2026-11-26). Senza
partenza, sull'acqua e sulla neve resta la forma **in scala** di TASK-361
(`ShapePreview`): un riquadro con due strade finte, la forma sempre
grande uguale, e la barra di scala e «≈ L × A km» che seguono forma e
distanza.

**La distanza** (TASK-361): − e + di mezzo km (mezzo miglio con «Miles»),
tenuti premuti scorrono sempre più veloci; il numero è un campo, un tocco
lo scrive. Al limite niente si muove e niente vibra. Sotto, per la corsa,
il tempo stimato: «≈ 42 min at 5:20/km» col ritmo delle ultime corse
salvate, o «≈ 47 min at 6:00/km (a usual pace)» senza.

**La parola** ha il segnaposto «Write a word, e.g. CIAO». Le scelte non
prese degli interruttori sono nel colore del testo, più leggere; quella
presa ha la superficie chiara, il bordo e il grassetto.

La **forma** è una parola, in inglese o in italiano (ADR-0036). Le forme
sono quelle del catalogo, le sole che l'utente ha giudicato riconoscibili
sulle strade:

| Forma | Parole |
|---|---|
| `circle` | circle, ring, round · cerchio, anello, tondo |
| `heart` | heart, love · cuore, cuoricino, amore |
| `star` | star · stella, stellina |
| `horse` | horse, pony, stallion · cavallo, cavallino, stallone, puledro |
| `moon` | moon, crescent, crescent moon · luna, mezzaluna, falce di luna |
| `cat` | cat, kitty, kitten · gatto, gatta, gattino, micio |
| `fish` | fish · pesce, pesciolino |
| `butterfly` | butterfly · farfalla, farfallina |
| `snail` | snail · lumaca, lumachina, chiocciola |
| `dog_head` | dog, dog head, doggy, puppy · cane, cagnolino, testa di cane |
| `rabbit_head` | rabbit, rabbit head, bunny · coniglio, coniglietto, testa di coniglio |
| `pumpkin` | pumpkin, halloween pumpkin, jack-o'-lantern · zucca, zucca di halloween |
| `christmas_tree` | christmas tree, xmas tree · albero di natale, alberello di natale |
| `smiley` | smiley, smiley face, smiling face, happy face, smile · faccina, faccina sorridente, sorriso, sorrisino |
| `ghost` | ghost, spook · fantasma, fantasmino, spettro |
| `donut` | donut, doughnut · ciambella, ciambellina |
| `sun` | sun, sunshine · sole, solicello, sole splendente |

- Anche al plurale («stelle», «hearts»), con l'articolo («una stella»,
  «l'amore»), con maiuscole e accenti qualsiasi. La tabella sta in
  `shapeWords.ts`.
- Una parola che non è il nome della forma la conferma sotto il campo:
  «cavallo» mostra «→ horse».
- Le teste si chiamano `dog_head` e `rabbit_head` nel contratto, «dog
  head» e «rabbit head» sullo schermo: nelle tessere, nei messaggi, nel
  campo e nel nome del percorso (ADR-0061). «cane» e «dog» portano alla
  testa di cane, «coniglio» e «bunny» a quella di coniglio: gli animali
  interi non sono nel catalogo.
- «albero» e «tree» da soli **non** sono l'albero di Natale (ADR-0084): un
  albero qualsiasi non è nel catalogo, e resta «nessuna forma». Sullo
  schermo `christmas_tree` si legge «christmas tree».
- Il campo vuoto: «Unknown shape. Try: circle, heart, star, horse, moon,
  cat, fish, butterfly, snail, dog head, rabbit head, pumpkin, christmas
  tree, smiley, ghost, donut or sun.» e «Draw route» resta spento.
- «ring», «round», «anello» e «tondo» restano del cerchio: «ciambella» e
  «donut» sono la ciambella (TASK-223). Nelle cinque lingue i nomi sono
  «Smiley», «Ghost», «Donut», «The sun» (`shapeNames.ts`; «Sun» è già la
  domenica) · «Faccina», «Fantasmino», «Ciambella», «Sole» (**confermati
  dall'utente** il 2026-10-05; tedesco, spagnolo e francese da confermare).
- **Faccina, fantasmino e ciambella** (TASK-223, ADR-0185), e **gatto,
  pesce, testa di cane, testa di coniglio e zucca** con gli occhi staccati
  (scelta dell'utente sui campioni, 2026-10-05; nell'app con TASK-226),
  hanno sotto il campo l'interruttore **«Lift the pen between parts»**, lo
  stesso stato di quello delle parole, acceso all'avvio (confermato
  dall'utente il 2026-10-05): acceso, la richiesta ha `pen_up: true` e la
  forma si disegna un pezzo alla volta, a piedi fra l'uno e l'altro
  (`API.md`, «La penna alzata»). Il sole si disegna con la penna giù,
  scelta sui campioni, e non ha l'interruttore. **Sull'acqua
  l'interruttore non c'è**: lì la penna si alza da sola («Sull'acqua:
  «Paddle»», sotto). Il percorso mostra «6.0 km of drawing + 0.4 km walking
  between the parts» · «6,0 km di disegno + 0,4 km a piedi fra una parte e
  l'altra» («riding» · «in bici» in bici), attraverso `t()`. Testi nuovi:
  «Lift the pen between parts» e le due righe dei km **confermati
  dall'utente** il 2026-10-05; le righe in tedesco, spagnolo e francese da
  confermare.
- Nel campo vuoto il suggerimento è «heart, star, horse…». Il campo
  accetta al massimo 60 caratteri.

Le **parole che la tabella non conosce** («stemma della Ferrari», «Nemo»)
le legge l'AI sul PC (ADR-0012, `AI.md`). La tabella viene sempre prima:
è immediata e non ha bisogno dell'AI.

| Quando | Sotto il campo | «Draw route» |
|---|---|---|
| Mentre si scrive | Press Done and the AI will read it. | spento |
| Dopo «Fine», o toccando fuori dal campo | The AI is reading it… | spento |
| L'AI trova una forma | → horse | acceso |
| L'AI non trova una forma | No shape in the catalogue for “Batman”. Describe what it looks like (“prancing horse”, not “Ferrari badge”), or pick one: (le tessere sono sopra il campo) | spento |
| L'AI non risponde (`ai_unavailable`) | The AI that reads shape words is not running on the PC (Ollama). These words work without it: circle, … | spento |

- Le parole partono quando la scrittura finisce («Fine» sulla tastiera, o
  un tocco fuori dal campo), non a ogni lettera: il modello impiega secondi
  e le parole a metà non servono.
- L'app ricorda le letture finché resta aperta: tornare sulle stesse parole,
  a meno di maiuscole e spazi, non le rimanda. Un errore invece non si
  ricorda: con «Fine» si riprova.
- Se l'API non si raggiunge, i messaggi sono quelli di «Quando non va».

La **parola** (con «Word») si scrive in un campo che va in maiuscole; al
posto delle tessere e del campo della forma. L'app la controlla prima di
mandarla, con le regole dell'API (`API.md`, «Una parola invece di una
forma»), e la manda come `word`, in maiuscole e senza `shape`:

| Quando | Sotto il campo | «Draw route» |
|---|---|---|
| Campo vuoto | Write a word to draw, with the letters A to Z. (grigio) | spento |
| Uno spazio in mezzo | One word only, without spaces. | spento |
| Una lettera fuori da A–Z | No letter “À”: a word can use only the letters A to Z, without accents. | spento |
| Più di 7 lettere | At most 7 letters: each needs 3 km, and the app goes up to 21 km. | spento |
| Con «Bike», più di 8 lettere (TASK-190) | At most 8 letters. (**da confermare con l'utente**) | spento |
| Meno di 3 km a lettera | “CIAO” needs at least 12 km: 3 km for each letter. e il tasto «Use 12 km» | spento |
| La parola va | 4 letters: at least 12 km. A word takes a few minutes to draw. | acceso |

Sotto la nota, **«LETTERS: Round | Square»** (TASK-080, ADR-0075): le
lettere di oggi o quelle squadrate, che nell'API sono `style: "block"`.
«Round» è la scelta all'avvio; con «Square» sotto compare, in grigio,
«Square letters follow the street grid: best for short words.». La scelta
va nella richiesta di ogni parola come `style` e non si salva fra un
avvio e l'altro.

Sotto, l'interruttore **«Lift the pen between letters»** (TASK-198,
ADR-0157), «On» o «Off» come quelli della corsa. Acceso, la richiesta
della parola ha `pen_up: true`: ogni lettera si disegna da sola e fra una e
l'altra si cammina (`API.md`, «La penna alzata»); spento, o con una forma o
un'immagine, il campo non c'è e la richiesta è quella di prima. La stessa
parola con e senza la penna alzata sono due richieste diverse. **Acceso
all'avvio** (TASK-202), scelta dell'utente del 2026-10-02 («sì, acceso di
default»); TASK-198 l'aveva costruito spento finché l'utente non
sceglieva. Un'API più vecchia di TASK-197 rifiuta il campo con
`invalid_request`: con l'interruttore acceso ogni parola chiesta a
un'API così fallisce, quindi l'app va pubblicata solo dopo il server
(`tasks/TASK-202.md`, «Note per il deploy»). Non si salva fra un avvio e
l'altro.

**«Lift the pen» quando la riga non riesce** (TASK-311 B, ADR-0271,
scelta dell'utente del 2026-10-28). Una parola di almeno due lettere
chiesta su una riga, con l'interruttore spento, che non riesce, ha sotto
il percorso (o sotto l'errore) la riga «This word may come out better
with the pen up: each letter on its own.» e il pulsante «Lift the pen».
Non riesce se nel percorso scelto dal motore la somiglianza è sotto 0,90
o la distanza si scosta di più del 10 %, o se la risposta è
`shape_not_drawable`. Il pulsante accende l'interruttore e ridisegna la
stessa parola con `pen_up: true`. Mai con la penna già alzata, per una
lettera sola, per una forma, un'immagine, sull'acqua o per gli altri
errori. La regola sta in `src/route/penUpHint.ts`.

- Le lettere sono `LETTERS` di `shared-types`; il contratto ne ammette 8
  (`MAX_WORD_LETTERS`), ma a 3 km l'una (`LETTER_DISTANCE_M`) l'ottava
  vorrebbe 24 km, oltre i 21 dell'app: il limite dell'app è 7. Con «Bike»,
  fino a 30 km, le 8 del contratto (TASK-190).
- Gli accenti non si tolgono di nascosto: «città» dice quale lettera manca,
  come l'API.
- «Use 12 km» scrive la distanza minima nel campo dei km.
- Il campo accetta 20 caratteri, così oltre il limite si legge perché.
- Le regole stanno in `src/route/wordInput.ts`.

La **distanza** si scrive con il tastierino numerico (ADR-0034):

- interi o un decimale, con la virgola o con il punto: `7`, `7,5`, `7.5`;
  gli spazi attorno non contano. Al motore va in metri interi (7,5 km →
  7500);
- da 1 a **21 km**: il limite lo hanno deciso le misure (`API.md`, «Oltre
  15 km»), e sta in una costante dell'app (`MAX_APP_DISTANCE_KM`). Motore
  e contratto arrivano a 50 km;
- **con «Bike»** (TASK-190): da **10 a 30 km**, i limiti della bici nel
  contratto (`DISTANCE_LIMITS_M.cycling`, scelta dell'utente); messaggio,
  − e + seguono quei limiti. I limiti di ogni sport stanno in
  `APP_DISTANCE_LIMITS_KM` (`src/route/distance.ts`);
- con un valore non valido, anche il campo vuoto, sotto compare «Enter a
  distance between 1 and 21 km.» e «Draw route» resta spento;
- sopra i 15 km, prima della richiesta: «Long routes take longer: up to a
  few minutes.»

Di partenza «heart» e 5 km (10 con «Bike»). L'attività non si mostra:
è `running`, o `cycling` con «Bike» scelto in «Settings» (TASK-190); con
«Run» la richiesta è quella di prima, campo per campo. Uno sport scelto
mentre l'app è aperta porta la distanza nei suoi limiti, come − e +: 5 km
di corsa diventano 10 in bici, 25 in bici diventano 21 a piedi; una
distanza che sta nei due resta com'è. − e + cambiano la distanza di 1 km,
fermi fra 1 e 21 (fra 10 e 30 in bici); un valore fuori dai limiti torna
dentro, un testo che non è un numero riparte dal minimo. Il
tastierino numerico non ha il tasto invio: si chiude toccando «Draw
route»; quello della forma si chiude con «Fine». Mentre una tastiera è
aperta la schermata si accorcia perché non copra i campi.

**Con «Miles»** (TASK-182 parte B, ADR-0149 «aggiornamento»; scelte
dell'utente del 2026-10-05) la distanza si chiede in miglia:

- accanto al campo c'è «mi» (VoiceOver: «Distance in miles»); si scrivono
  miglia intere o con un decimale (`4`, `4,5`, `4.5`), e al motore vanno i
  metri interi (4,5 mi → 7242);
- **− e + cambiano di 1 miglio**; i limiti sono le miglia intere dentro
  quelli in km: **corsa 1–13 mi, bici 7–18 mi, canoa 1–3 mi**
  (`APP_DISTANCE_LIMITS_MI`). Fuori: «Enter a distance between 1 and 13
  mi.»;
- di partenza **3 mi** (i 5 km, al miglio più vicino), 7 mi con «Bike»,
  1 mi con «Paddle» (i 2 km);
- l'avviso dei percorsi lunghi resta a 15 km: compare da 9,4 mi (da 10
  mi con − e +);
- cambiando l'unità in «Settings» la distanza scritta resta la stessa,
  al km o al miglio intero più vicino e dentro i limiti (5 km → 3 mi,
  7,5 km → 5 mi, 21 km → 13 mi; 3 mi → 5 km);
- una parola: «“CIAO” needs at least 7.5 mi: 1.9 mi for each letter.»,
  il tasto «Use 8 mi» (il miglio intero che basta), «4 letters: at least
  7.5 mi. A word takes a few minutes to draw.»; le miglia di una parola
  sono arrotondate **in su**, mai meno di quelle che servono. A piedi le
  lettere sono **al massimo 6** (7 chiedono 21 km, più di 13 mi): «At
  most 6 letters: each needs 1.9 mi, and the app goes up to 13 mi.»;
- un lago piccolo scelto in «Another place» (TASK-240) tiene la sua
  distanza di 1 o 1,5 km anche sotto il miglio: il campo mostra «0.6» o
  «0.9».

Con «Kilometres» tutto è come sopra, alla lettera.

### L'immagine (TASK-073)

Con «Image» due pulsanti: **«Choose picture»**, dalla libreria delle foto,
e **«Take photo»**, con la fotocamera (`expo-image-picker`). La libreria
non chiede permessi su iOS: il selettore di sistema consegna solo la foto
scelta. La fotocamera chiede il suo la prima volta. La foto arriva intera,
senza ritaglio quadrato: il soggetto vuole sfondo tutto intorno. iOS la
consegna in JPEG anche se è HEIC; un PNG trasparente perde la trasparenza.

Prima di scegliere, una riga dice cosa funziona: *One subject on a plain
background works best: a drawing, a logo, an object on a bare table. The
route follows its outside line. Up to 4 separate subjects are joined in one
line.*

La foto va all'API (`POST /image-outlines`, ADR-0069) e mentre il motore
ricava il contorno la riga dice *Tracing the outline…* (meno di 2 s). Poi
l'**anteprima**: la foto attenuata, e sopra il contorno in giallo, il
colore del percorso, perché è quello che il percorso disegnerà. Quello che
non è diventato linea resta visibile sotto: un dettaglio lisciato, una
macchiolina. Con più soggetti staccati, fino a 4 (TASK-084, ADR-0079),
ognuno ha la sua linea gialla, e un trattino giallo lo collega al più
vicino: il percorso lo fa andata e ritorno. Sotto, *The yellow line is what the route
will draw. If it does not look like the subject, the route will not
either: try another picture, or edit the outline. Separate subjects are
joined by a short line, which the route runs there and back.* e un link
«Hide the picture» che lascia solo la linea, come sarà sulla mappa: il
gatto di TASK-072 non si riconosceva già dal contorno, e senza la foto
sotto si vede. Un'immagine alta resta entro 320 punti d'altezza, così la
distanza resta a vista. La linea è fatta di rettangoli sottili ruotati,
senza SVG (`react-native-svg` non è una dipendenza dell'app).

Sotto l'anteprima, con una partenza e una distanza, il contorno tracciato
**sulla mappa vera** (TASK-449 B, ADR-0412): lo stesso riquadro delle
forme, col contorno tratteggiato in grandezza reale dalla partenza, che
segue i km. A penna alzata, dove la foto ha pezzi, è nei suoi pezzi.
Non sull'acqua e sulla neve, né senza partenza.

**Modificare il contorno** (TASK-079, ADR-0074). Sotto l'anteprima,
**«Edit the outline»** apre una **lavagna a tutto schermo**: la foto
attenuata con il contorno, e sotto **«Add a part»**, **«Add a detail»**,
**«Undo»**, e in fondo, largo quanto la riga, **«Save»**: tiene le
modifiche e chiude la lavagna (le modifiche sono già nel contorno, quindi
salvare è chiudere). In alto solo «Fit» quando la foto è ingrandita. Fino
a TASK-229 (ADR-0191) in alto a destra c'era «Done», ma in Expo Go quell'angolo è
coperto dal pulsante di Expo e l'utente non riusciva a uscire.
La lavagna sta fuori dalla pagina che scorre: mentre si disegna lo schermo
resta fermo (nella prima prova sull'iPhone l'anteprima, dentro la pagina,
scorreva col dito). L'anteprima nella pagina mostra soltanto.

- **Due dita** ingrandiscono (fino a 8 volte) e spostano la foto, sempre.
- **Un dito**, con «Add a part» o «Add a detail» acceso (giallo), disegna:
  la linea segue il dito, gialla e più sottile, e quando il dito si alza va
  all'API, che risponde con il contorno nuovo (*Adding the part…*). Se
  durante il tratto si appoggia un secondo dito, il tratto si lascia e si
  ingrandisce. Senza pulsante acceso, un dito sposta la foto ingrandita.
- Le linee restano larghe uguali a ogni ingrandimento; ingranditi si
  disegnano dettagli più fini.

Sopra i pulsanti una riga dice cosa fare:

- nessun pulsante: *Choose what to add. Two fingers zoom and move the
  picture.*
- parte: *Draw a closed shape. Across the yellow line it becomes part of
  the outline; anywhere else it is joined to the nearest yellow line.*
- dettaglio: *Draw a line anywhere: it is joined to the nearest yellow
  line, and the route runs along it and back. Close a loop to make an eye.*

Si disegna dove si vuole, anche dentro l'immagine: ciò che non tocca la
linea gialla il motore lo collega con un trattino nel punto più vicino. Le linee
possono incrociarsi e uscire dal contorno.

I dettagli si vedono gialli come il contorno. «Undo» toglie l'ultima
modifica, fino al contorno ricavato dalla foto; è spento finché non c'è
niente da togliere. «Choose another» riparte da capo. Se l'API rifiuta la
linea, al posto della riga il motivo, con sotto il testo del motore:

| `reason` | Messaggio |
|---|---|
| `short` | This line is too short to add. Draw a longer one. |
| `covers_detail` | This part covers where a detail starts. Undo the detail first, or draw the part elsewhere. |
| `too_many_corners` | That is too much for one route. Undo something, or draw simpler lines. |

«Draw route» si accende solo con un contorno: il percorso si chiede come
per una forma, con la distanza del campo sotto, e manda il contorno
dell'anteprima, con i dettagli disegnati (`POST /image-route-jobs`). «Choose another» sostituisce la
foto; annullare il selettore lascia quella di prima. Sotto la distanza del
risultato si legge «Picture · on roads · target 15 km».

**Con la penna alzata** (TASK-297 C2, ADR-0258). Quando il contorno ha
dei pezzi (`pieces` di `/image-outlines`: gli altri soggetti e i fori di un
logo, `API.md`), sotto l'anteprima c'è l'interruttore **«Lift the pen
between parts»**, lo stesso delle forme in pezzi e lo stesso stato di
quello delle parole, acceso all'avvio: così è proposto acceso. Acceso,
l'anteprima disegna i pezzi gialli come i tratti, senza i trattini che li
collegano, e con i fori; la riga sotto dice *The yellow lines are what the
route will draw: each part on its own, going from one to the next without
drawing. If they do not look like the subject, the route will not either:
try another picture.* (testo nuovo, **approvato dall'utente** nelle
cinque lingue il 2026-10-27); «Edit the outline» non c'è, perché le
modifiche sono della linea con la penna giù (confermato dall'utente il
2026-10-27). La richiesta manda `pieces` e `pen_up: true` al
posto degli `strokes`. Il percorso torna con i `walks` e si mostra come una
forma in pezzi: i tratti a piedi tratteggiati sulla mappa, «6.0 km of
drawing + 0.4 km walking between the parts», la registrazione in pausa sui
tratti a piedi e la voce «the next part», come per le parole (TASK-198,
TASK-223). Spento, tutto come prima, con «Edit the outline». Senza pezzi
(un soggetto senza fori, una foto pronta di «Draw», un contorno modificato,
un'API più vecchia) l'interruttore non c'è. Pezzi che l'app non sa
disegnare (non uno per uno sopra la foto, fuori dalla cornice) si lasciano
fuori, non il contorno.

Se l'immagine è rifiutata, al posto dell'anteprima il motivo in parole
semplici, con sotto il testo del motore:

| `reason` | Messaggio |
|---|---|
| `background` | The background is too busy. Use one subject on a plain background, like a drawing on white paper or an object on a bare table. |
| `no_subject` | Nothing stands out from the background. Use a subject much darker or brighter than what is around it. |
| `scattered` | The picture shows more than 4 separate things. Use a picture with 4 subjects at most. |
| `edge` | The subject touches the edge of the picture. Leave some background all around it. |
| `small` | The subject is too small. Get closer, or use a bigger picture. |
| `jagged` | The outline is too jagged to run on roads. Try a simpler subject. |
| `format` | Only PNG and JPEG pictures work. Choose another one. |
| `unreadable` | This picture could not be read. Choose another one. |
| fotocamera negata | The camera is off for this app. Allow it in Settings, or choose a picture instead. + «Open Settings» (TASK-259) |
| oltre 10 MB | This picture is too large: 12.3 MB, at most 10 MB. Choose a smaller one. |

### I giri e le immagini pronte (TASK-280, ADR-0246)

**Tolte da TASK-329 (ADR-0287)**, scelta dell'utente del 2026-10-29: le
due righe non sono più in fondo a «Draw». Le sedici sagome restano in
«Draw on the map» e in «Change figure»; le idee di percorsi stanno in «Ask
for a route» di «Explore» (sotto, «Le idee dall'Europa»). Quello che
segue è com'era.

Chiesto dall'utente il 2026-10-11 («Sotto draw nella sezione draw
inserisci i tour delle città o immagini varie»); le scelte sono sue, del
2026-10-13. Sotto la distanza, nella parte che scorre, sopra «Draw route»
che resta fermo in fondo, due righe da scorrere di lato, con l'etichetta
grigia in maiuscolo come «NEARBY TOWNS»:

- **«CITY TOURS»**: quattro tessere, le categorie di «Ask for a route»
  (sopra, «Explore»): **Famous Places, Best Views, Hidden Gems, Romantic**.
  Sotto il nome, da dove parte il giro: **«near your start»** con la
  partenza dal GPS, «near Trento» con un luogo cercato (il primo pezzo del
  suo nome). L'app non sa il paese di una posizione GPS e nessuna API lo
  dice (`/nearby-cities` esclude apposta il paese dove si è): per questo
  l'etichetta è «CITY TOURS» da sola, non «CITY TOURS · Trento» come
  proponeva il task, scelta dell'utente. Un tocco chiede il giro come una
  categoria di «Explore» con «Near me»: la categoria da sola, dalla
  partenza (`POST /themed-route-jobs` con `text`, `centre` = la partenza,
  `city` nullo). Si apre la mappa coi luoghi e la scheda di sempre
  (ThemedCard), con «Start» ed «Export GPX»; la via del ritorno è
  **«Back to Draw»** al posto di «Back to Explore», e «←» torna a «Draw».
  Senza una partenza la riga non c'è.
- **«PICTURES»**: sedici sagome disegnate da noi, una figura scura su
  fondo chiaro: **dinosauro, fungo, auto, Torre Eiffel, maglietta, aereo,
  stivale, chitarra, casa, palloncino, paperella, coppa, osso, razzo,
  scarpa da corsa, foglia**, prima le più chiare. Sono quelle il cui
  percorso si riconosce in otto città, a 5 e a 10 km (TASK-290): il motore
  disegna solo il **contorno esterno**, quindi una sagoma va bene se si
  riconosce da quello, con parti larghe. Tolte bici, cuore con freccia,
  ancora e gelato, che in città venivano macchie; razzo, scarpa e foglia
  vengono meglio a 10 km che a 5. Ogni tessera ha la sagoma e il nome
  sotto; quella scelta ha il bordo chiaro, come le forme. Un tocco porta
  l'interruttore su «Image» con quella sagoma già scelta, il suo contorno
  giallo, «Hide the picture» ed «Edit the outline» come per una foto, e la
  pagina torna in cima, dove si vede l'anteprima. Il contorno è già
  nell'app (`samplePictures.json`): niente attesa e niente
  `POST /image-outlines`. «Draw route» manda quel contorno a
  `POST /image-route-jobs`, come per una foto. «Choose picture» o «Take
  photo» la sostituiscono.

Con «Bike» le righe sono uguali; con «Paddle» non ci sono (sull'acqua non
ci sono città né foto). I testi nuovi, nelle cinque lingue:

| en | it | de | es | fr |
|---|---|---|---|---|
| CITY TOURS | GIRI IN CITTÀ | STADTTOUREN | RUTAS POR LA CIUDAD | BALADES EN VILLE |
| PICTURES | IMMAGINI | BILDER | IMÁGENES | IMAGES |
| Back to Draw | Torna a Disegna | Zurück zu Zeichnen | Volver a Dibuja | Retour à Dessiner |
| Dinosaur | Dinosauro | Dinosaurier | Dinosaurio | Dinosaure |
| Mushroom | Fungo | Pilz | Seta | Champignon |
| Car | Auto | Auto | Coche | Voiture |
| Eiffel Tower | Torre Eiffel | Eiffelturm | Torre Eiffel | Tour Eiffel |
| T-shirt | Maglietta | T-Shirt | Camiseta | T-shirt |
| Plane | Aereo | Flugzeug | Avión | Avion |
| Boot | Stivale | Stiefel | Bota | Botte |
| Guitar | Chitarra | Gitarre | Guitarra | Guitare |
| House | Casa | Haus | Casa | Maison |
| Balloon | Palloncino | Luftballon | Globo | Ballon |
| Duck | Paperella | Ente | Pato | Canard |
| Trophy | Coppa | Pokal | Trofeo | Trophée |
| Bone | Osso | Knochen | Hueso | Os |
| Rocket | Razzo | Rakete | Cohete | Fusée |
| Running shoe | Scarpa da corsa | Laufschuh | Zapatilla | Basket |
| Leaf | Foglia | Blatt | Hoja | Feuille |

«Bike», le quattro categorie, «near your start» e «near {place}» c'erano
già.

### Le idee dall'Europa (TASK-329, ADR-0287)

Chiesto dall'utente il 2026-10-29 («dobbiamo dare noi degli esempi e la
gente poi deve prendere spunto»); proposta approvata con «Sì, così». In
cima ad «Ask for a route», sotto la sua etichetta, **«IDEAS FROM EUROPE»**:
una fila da scorrere di lato, con le schede di «Explore» larghe come quelle
di «NEARBY TOWNS» (0,42 della pagina, la seguente si affaccia). Ognuna ha
la linea gialla sulla mappa delle sue strade, il titolo «Roma · Stella» e
sotto «Famous Places · 8,1 km». Sotto la fila, a destra e in piccolo, il
credito delle mappe e «© OpenStreetMap contributors» (posti e strade sono
di OpenStreetMap). La mappa sotto la linea arriva dopo quelle dei percorsi
della pagina, e per le schede oltre la terza quando la fila scorre.
Sono percorsi nostri in otto città, Roma, Parigi, Londra, Barcellona,
Amsterdam, Lisbona, Praga e Berlino, con forme semplici (cuore, stella,
cerchio, luna) di 6–10 km, attraverso i posti di quattro temi: posti
famosi, panorami, angoli nascosti, fotografia. Li calcola una volta
`tools/themed_ideas.py` con la stessa strada di una categoria (job a tema
dell'API e motore) e stanno nell'app: si tengono solo quelli che si
leggono bene a occhio.

Un tocco apre l'idea sulla mappa **subito, senza rete**, come un percorso
chiesto: i posti, la scheda (ThemedCard) con km, forma, città e «Passes by
N of the M … found», «Export GPX», «Back to Explore». **Lontano dalla
partenza** (oltre 20 km dal centro della sua città) il bottone giallo è
**«Make it near me»** al posto di «Start»: manda le stesse parole
dell'idea («Famous Places star 8 km») dalla partenza, e il percorso fatto
lì ha «Start» come ogni altro. Nella sua città, o senza partenza, c'è
«Start». Le foto vere dei posti sono sotto, «Le foto dei posti».

Testi nuovi, nelle cinque lingue (da approvare):

| en | it | de | es | fr |
|---|---|---|---|---|
| IDEAS FROM EUROPE | IDEE DALL'EUROPA | IDEEN AUS EUROPA | IDEAS DE EUROPA | IDÉES D'EUROPE |
| Make it near me | Fallo vicino a me | In meiner Nähe machen | Hazlo cerca de mí | Le faire près de moi |
| Rome | Roma | Rom | Roma | Rome |
| Paris | Parigi | Paris | París | Paris |
| London | Londra | London | Londres | Londres |
| Barcelona | Barcellona | Barcelona | Barcelona | Barcelone |
| Amsterdam | Amsterdam | Amsterdam | Ámsterdam | Amsterdam |
| Lisbon | Lisbona | Lissabon | Lisboa | Lisbonne |
| Prague | Praga | Prag | Praga | Prague |
| Berlin | Berlino | Berlin | Berlín | Berlin |

#### Le foto dei posti (TASK-329 parte B, ADR-0287)

Sotto la mappa di un percorso a tema, un'idea o uno chiesto, al posto
della riga coi nomi dei posti toccati: **una fila di schede da scorrere di
lato**, una per posto toccato, nell'ordine in cui il percorso li incontra,
**«1 Colosseum», «2 Pantheon»…**. Sulla mappa gli stessi posti hanno lo
stesso numero davanti al nome. La scheda (150 punti, due e il bordo della
terza) ha in alto la **foto vera** del posto, dall'elemento Wikidata che
OpenStreetMap gli dà, solo con una licenza libera, e il **credito piccolo
sulla foto**, in basso a destra, come le schede di «NEARBY TOWNS»
(ADR-0243); sotto, numero e nome. Un posto senza foto libera, o la cui
foto non si carica, ha la scheda col **solo nome**. **Un tocco porta la
mappa lì**, vicina come una strada (zoom 16, mai più lontana di com'era),
girata com'è.

Le schede di **«IDEAS FROM EUROPE»** mostrano prima la linea sulla mappa e,
con uno swipe, la foto del primo posto toccato che ha un elemento Wikidata
(TASK-350, ADR-0302). Una scheda senza foto, o la cui foto non si carica,
resta con la sola mappa.

Le foto le dà sempre la nostra API (`/city-photos/{item}.jpg`), mai
Wikimedia: un percorso chiesto le ha nella risposta, le idee le chiedono
all'API coi loro elementi (`GET /place-photos`). Un'API più vecchia non le
ha: i posti col solo nome e le schede con la mappa, come prima. Nessun
testo nuovo: numeri, nomi dei posti, autori e licenze.

### Pedalalo tu (TASK-364, ADR-0309)

Sotto «IDEAS FROM EUROPE», la fila **«RIDE IT YOURSELF»** («PEDALALO TU»), con
le stesse schede: percorsi in bici disegnati da MuW, oggi tre, «Barcellona ·
Fantasma», «Madrid · Pipistrello», «Torino · Zucca», e sotto il titolo «In bici
· 24,4 km». Sotto la fila il credito delle mappe, la nota «Percorsi disegnati da
MuW. Nessuno li ha ancora pedalati.» e «© OpenStreetMap contributors». Un tocco
apre il percorso sulla mappa **subito, senza rete**, in bici, con «Start» ed
«Export GPX» come ogni percorso di «Explore». Nessun tempo, velocità o calorie.

### Le forme pronte vicino a te (TASK-306, ADR-0266)

Chiesto dall'utente il 2026-10-26 («sotto a distanza 5 km metti una
sezione di figure semplici il cuore... di posti vicini all'utente»); le
scelte sono sue, dello stesso giorno. Sotto la distanza, sopra «CITY
TOURS», una riga da scorrere di lato con schede larghe come quelle di
«NEARBY TOWNS» (due e il bordo della terza), la mappa sotto il disegno:

- **«NEAR YOU»**: **cerchio, cuore e stella da 5 km** dalla posizione del
  telefono, sempre 5 km, qualunque sia la distanza sopra. Li disegna il
  telefono, quando ha le mappe intorno (TASK-214), altrimenti il server.
  Mentre si disegna, la scheda ha il nome della forma e «Drawing…»;
  pronta, «Heart · 5.2 km» e il disegno. Restano nel telefono e si
  disegnano di nuovo solo a più di 1 km da dove partono.
- **Quando una forma non viene** (il motore la rifiuta, o non risponde),
  al suo posto la stessa forma, o la più semplice che manca, **già pronta
  in una città in evidenza di «Explore» scelta a caso**, una città per
  scheda, con sotto il nome della città e quanto è lontana dalla
  posizione, «Roma · 480 km away», perché nessuno la prenda per una da
  correre da casa (senza la posizione, il nome soltanto). Senza la
  posizione, o se vicino non viene niente, **sei forme in sei città**,
  dalla più semplice:
  cerchio, cuore, stella, luna, cavallo, lumaca, testa di cane, testa di
  coniglio. Solo forme che l'API ha già (i suoi esempi tenuti): una che
  dovrebbe disegnare adesso si salta. Se tutte le schede sono di altre
  città, l'etichetta è **«SHAPES TO TRY»**.
- Un tocco apre il percorso sulla mappa come un percorso di «Explore»
  (A · B · C, «Start», «Export GPX»); «←» torna a «Draw».

Con «Bike» e «Paddle» la riga non c'è. Il permesso della posizione non lo
chiede la riga: usa quello che l'app ha già.

**«Explore» preparato all'apertura**: con la partenza nota, prima che la
pagina si apra, l'app chiede i percorsi vicini, i paesi vicini e i loro
esempi (questi dietro a tutto il resto nella coda delle richieste);
aperta, la pagina li ha subito. La lista vale dieci minuti, poi la pagina
la chiede di nuovo. Non con «Paddle», che ha i suoi posti sull'acqua
(TASK-246). Riga e preparazione partono solo dopo l'animazione
d'apertura, si fermano durante una corsa, la navigazione e con l'app in
background, e riprendono da dove erano.

I testi nuovi, nelle cinque lingue («Drawing…» c'era già):

| en | it | de | es | fr |
|---|---|---|---|---|
| NEAR YOU | VICINO A TE | IN DEINER NÄHE | CERCA DE TI | PRÈS DE VOUS |
| SHAPES TO TRY | FORME DA PROVARE | FORMEN ZUM AUSPROBIEREN | FORMAS PARA PROBAR | FORMES À ESSAYER |

### Disegnare sulla mappa: «Draw on the map» (TASK-281, ADR-0245)

La prima scelta dell'interruttore di «Draw», **«Freehand»** (TASK-340,
scelta dell'utente del 2026-10-29: «METTILA PER PRUMA TRA FORMA PAROLA
ED IMMAGINE»; prima era il tasto «Draw on the map» sotto l'interruttore,
scelta del 2026-10-13; con «Paddle» non c'è). Un tocco apre a tutto
schermo la mappa della partenza di «Draw»,
inquadrata sul paese intorno (zoom 13): in alto «←», che torna a «Draw»,
e il nome del luogo se la partenza è un luogo cercato; il segnaposto
della partenza resta. Sotto la mappa:

- **«Draw | Line | Erase | Move»** (Erase dal TASK-331, Line dal TASK-331
  parte B) su tutta la larghezza, e sotto **«Undo»**, **«Redo»** e, a
  destra, **«Clear all»** (parte B). Con «Draw» un dito traccia una linea
  gialla; due dita
  spostano la mappa e ne fanno lo zoom (TASK-331; prima non facevano
  niente), anche sopra la figura, che non si muove. Con «Move» un dito che
  parte sulla figura (il suo riquadro, con un margine per il dito) la
  trascina, altrove sposta la mappa; due dita col punto di mezzo sulla
  figura la ingrandiscono o la rimpiccioliscono e la girano (TASK-402,
  sotto «Girare la figura»), altrove fanno lo zoom
  della mappa. Con «Line» e con «Erase» un dito tocca o strofina, e due
  dita spostano la mappa. Sotto, in grigio: *Draw with one
  finger. End where you started to close it. Two fingers move the map.*
  senza figura o su una forma del catalogo; *Each new line joins the
  drawing. Two fingers move the map.* su un disegno o una foto; con
  «Line», «Erase» e «Move» i testi della parte B, sotto (sempre due righe
  di posto, così le tessere non saltano).
- **Una riga di tessere** che scorre di lato: **«+ photo»** (una foto della
  libreria; mentre il motore ne traccia il contorno, *Tracing the
  outline…*, e i suoi rifiuti con le parole di «Image»), le forme del
  catalogo coi loro contorni a linea (TASK-444, come nella griglia di
  «Draw»), e le 16 immagini pronte (TASK-280, TASK-290). La
  prima figura va nel centro della mappa, lunga quanto la distanza di
  «Draw», e la mappa si inquadra su di lei; un'altra tessera la cambia
  dov'è, grande uguale sulla mappa. Dopo una tessera l'interruttore passa
  a «Move».
- **La distanza** che la figura farebbe, «≈ 6.2 km» (in miglia con
  «Miles»), che segue le due dita mentre la ridimensionano, e **«Draw
  route»**, acceso con una figura.

**La linea a dito** (TASK-331, ADR-0288): la prima diventa la figura.
**Si chiude solo se finisce vicino al suo inizio** (entro il 15% della sua
grandezza: l'ultimo punto torna al primo, con un lato corto se serve; una
linea che passa oltre l'inizio si chiude dove si incrocia). **Altrimenti
resta aperta, com'è stata disegnata**: una linea dritta, un arco, una «C»,
una «W»; il percorso la fa andata e ritorno, partendo da dove è partito il
dito, e la distanza è quella di andata e ritorno. Anche una linea che torna
all'inizio ma non si può chiudere (si incrocia in un modo che non si
taglia) resta aperta: nessuna prima linea viene rifiutata. Le linee dopo
la prima sono appese alla figura come «Add a detail» dell'immagine: un
trattino dritto dal punto più vicino (tratteggiato sulla mappa dalla parte
B, quando la linea parte lontano dalla figura), e il percorso le fa andata e
ritorno; una linea che torna su se stessa fa un anello, come un occhio. Una
linea su una **foto o un'immagine pronta** vi si appende allo stesso modo
(la figura diventa un disegno, dov'è e grande uguale); su una **forma del
catalogo** (un'emoji, che non si modifica: scelta dell'utente) ne prende
il posto, come prima. In rosso, al posto della riga grigia: *That is too
much for one route. Undo something, or draw simpler lines.* oltre i
dettagli che un percorso fa.

**La gomma, «Erase»** (TASK-331; a pezzi dalla parte B, scelta
dell'utente del 2026-10-29): il dito che strofina lascia una scia larga e
chiara, e di un disegno o di una foto toglie **solo il pezzo sotto il
dito** (circa 14 px intorno, qualunque sia lo zoom: più vicino, più fine).
Un contorno tagliato diventa una linea aperta, che il percorso fa andata e
ritorno. Un pezzo rimasto staccato **si riattacca al disegno col
collegamento più corto**, tratteggiato sulla mappa, perché il percorso è un
solo giro continuo e quel tratto lo corre; un collegamento non si cancella
da solo. Le briciole troppo corte per vedersi spariscono. Una forma del
catalogo se ne va intera. «Undo» rimette quello che c'era.

**La linea a tocchi, «Line»** (parte B): un tocco dopo l'altro fa segmenti
dritti; un elastico va dall'ultimo punto al dito finché non lo alza, e i
punti tappati restano come pallini gialli, il primo più grande. **Toccare
il primo punto la chiude** (dopo almeno tre punti): è il contorno della
figura se è tutto il disegno e non si incrocia, altrimenti un anello appeso.
**Toccare l'ultimo punto la finisce**, come cambiare strumento. Su un
disegno parte dal disegno se il primo tocco è sulla linea, altrimenti un
collegamento tratteggiato la unisce; su una forma del catalogo ne prende il
posto. «Undo» toglie un punto alla volta.

**La piega** (parte B, con «Move»): un dito tenuto fermo su una linea per
mezzo secondo e poi trascinato la piega: il punto tenuto va dove va il dito
e la linea lo segue sempre meno, per un quinto della grandezza del disegno
da una parte e dall'altra (un poligono si piega solo nel punto tenuto, un
tratto a mano si piega morbido). L'inizio di un dettaglio resta dov'è
appeso, e i dettagli appesi alla linea piegata la seguono. Un contorno che
si incrocerebbe resta com'era, con *The outline cannot cross itself. Bend
it less.* in rosso. Un dito che trascina subito sposta la figura, come
prima; le emoji non si piegano.

**Girare la figura** (TASK-402 parte A, ADR-0336): con «Move» e una
figura sulla mappa, sopra la riga grigia, **«−15°»**, l'angolo della figura
(«0°», «30°», «−45°», da −179° a 180°) e **«+15°»**. I due pulsanti la
girano di 15° in senso antiorario e orario attorno al suo mezzo; un tocco
sull'angolo lo fa scrivere (si accettano «−30», «-30», «30°», «30,5»,
arrotondati al grado; 270 diventa −90). Due dita sulla figura la girano
mentre la ridimensionano, di quanto girano le dita sullo schermo; sotto i
3° non gira, così ridimensionarla non la storce. Ogni giro è un passo di
«Undo»; una tessera cambia la figura e tiene l'angolo, come «Try 8 km».
Girata, una forma del catalogo si chiede come contorno (le sue linee a
penna giù, al più 100 punti); a 0° torna la forma per nome. Il motore
parte da quell'angolo e per trovare le strade può girarla ancora fino a
±45° (TASK-232): l'angolo esatto arriva col disegno ancorato di TASK-347.
VoiceOver legge *Turn left 15 degrees*, *Turn right 15 degrees* e *Angle,
30 degrees. Double tap to type it*.

**La partenza** (TASK-426, ADR-0354): dove parte il percorso, il primo
punto del contorno, è un **pallino ciano** sulla figura, in tutti i modi.
Con «Move» un dito che parte sul pallino lo trascina, senza tenerlo fermo
prima: scorre lungo il contorno, agganciato al punto più vicino al dito, e
dove lo si lascia il contorno ricomincia da lì. La figura resta dov'è; un
angolo entro mezzo dito vince, altrimenti c'è un punto nuovo sul lato
(finché il contorno ha posto sotto i 100 punti). Su una **linea aperta**
va solo alle due estremità: all'altra la linea si corre nel verso opposto.
Non va mai sui dettagli. Con i **pezzi** scorre sul contorno del primo, ed
è fermo mentre è scelto un altro pezzo. Un'**emoji** spostata si chiede col
suo contorno, come girata; a penna alzata il pallino c'è ma non si muove.
**Sull'acqua** (canoa, nuoto) non c'è: il motore parte dalla riva. Ogni
spostamento è un passo di «Undo». Nessun testo nuovo: il suggerimento di
«Move» non nomina il pallino.

**I pezzi** (TASK-402 parte B, ADR-0336): con una figura sulla mappa,
sopra le tessere c'è **«Change | Add»**. Con «Change» la tessera cambia la
figura come prima (o il pezzo scelto, dov'è e grande com'è); con **«Add»**
mette un **pezzo nuovo** nel mezzo della mappa, grande un terzo della
figura, già scelto, e passa a «Move». Le linee disegnate col dito restano
del primo pezzo. Con «Move» e due pezzi o più il suggerimento diventa *Tap
a piece to choose it, then drag, resize or turn it. Tap outside to take
them all.*: un tocco su un pezzo lo **sceglie** (le sue linee in giallo
pieno con un riquadro sottile attorno, girato con lui; gli altri più
chiari), un tocco fuori dai pezzi torna alla figura intera. Il pezzo
scelto si trascina con un dito, si ridimensiona e si gira con due, e
«−15° · angolo · +15°» girano lui; dopo l'angolo c'è **«Delete piece»**,
che lo toglie (tolto il primo, il contorno passa al pezzo dopo). Senza
scelta tutto vale per la figura intera, che gira attorno al mezzo di tutti
i pezzi. Si piegano solo le linee del primo pezzo. Il primo pezzo dà il
contorno; gli altri si appendono al disegno dal punto più vicino, col
collegamento tratteggiato del TASK-331 quando non lo toccano, e si
semplificano come i contorni: «Draw route» chiede **un solo percorso**
come disegno (contorno e dettagli), senza niente di nuovo nel contratto;
con un pezzo solo la richiesta è quella di prima. Al massimo **6 pezzi**
(il settimo dice *Up to 6 pieces in one drawing.* in rosso) e mai oltre i
punti del contratto (*That is too much for one route…*). Un pezzo non
scende sotto un sesto della distanza più corta di «Draw»; insieme restano
dentro i suoi limiti.

**Grandezza**: dentro i limiti di «Draw» per lo sport (1–21 km a piedi,
10–30 in bici): oltre, la figura non cresce e non cala più. Una figura
cresciuta oltre lo schermo fa allontanare la mappa, che la mostra intera.

**«Undo»** toglie l'ultima figura messa o disegnata (torna quella di
prima, dov'era), l'ultimo cambio di tessera, l'ultimo tratto appeso,
l'ultima cancellatura, l'ultimo punto tappato, l'ultima piega o
l'ultima partenza spostata (TASK-426).
**«Redo»** rimette quello che «Undo» ha tolto, finché non si cambia altro.
**«Clear all»** chiede *Clear the whole drawing?* («Cancel» o «Clear all»)
e toglie la figura; «Undo» la rimette.
Spostare e ridimensionare non si annullano; girare sì (TASK-402). Con più
pezzi (parte B) ogni pezzo aggiunto, spostato, ridimensionato, girato o
tolto è un passo, e così spostare la figura intera; «Clear all» li toglie
tutti. Spenti finché non c'è niente.

**«Draw route»** chiede il percorso della figura dov'è, senza niente di
nuovo nel contratto: una forma come in «Draw» (con la penna alzata se
«Draw» la chiede così), un disegno o una foto come un contorno di
«Image»; la partenza è il primo punto della figura (il pallino, che si
sposta lungo il contorno, TASK-426), la distanza la sua,
al decimo («target 5.7 km»). Il motore la mette dove trova le strade e
**può spostarla** di qualche centinaio di metri o più, con «Start here»
(scelta dell'utente «in due passi»; il posto esatto è TASK-282). Il
risultato è quello di «Draw»: tessere «A · B · C», avvisi, «Start»,
«Export GPX», «Try 8 km» (che porta la figura a quella grandezza).
**«←»** e «Cancel» tornano alla mappa con la figura com'era; «Draw route»
sulla stessa figura mostra di nuovo lo stesso percorso. Dal risultato la
figura si cambia anche senza tornare indietro, con la riga sopra «Start»
(TASK-286, sotto in «Il risultato», «Un'altra figura»): allora «←» torna
alla mappa con la figura nuova, e «Undo» rimette quella di prima.

Testi nuovi, **approvati dall'utente** il 2026-10-13 nelle cinque lingue:

| English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|
| Draw on the map | Disegna sulla mappa | Auf der Karte zeichnen | Dibujar en el mapa | Dessiner sur la carte |
| Move | Sposta | Verschieben | Mover | Déplacer |
| Draw with one finger. Lines after the first are joined to it. | Disegna con un dito. Le linee dopo la prima vengono unite a lei. | Zeichne mit einem Finger. Linien nach der ersten werden mit ihr verbunden. | Dibuja con un dedo. Las líneas después de la primera se unen a ella. | Dessine avec un doigt. Les lignes après la première y sont reliées. |
| Drag the figure or the map. Two fingers on the figure resize it. | Trascina la figura o la mappa. Con due dita sulla figura la ingrandisci o la rimpicciolisci. | Ziehe die Figur oder die Karte. Zwei Finger auf der Figur ändern ihre Größe. | Arrastra la figura o el mapa. Dos dedos sobre la figura cambian su tamaño. | Fais glisser la figure ou la carte. Deux doigts sur la figure changent sa taille. |
| This line crosses itself. Draw it again without crossing it. | Questa linea si incrocia. Ridisegnala senza incrociarla. | Diese Linie kreuzt sich selbst. Zeichne sie ohne Kreuzung neu. | Esta línea se cruza consigo misma. Dibújala de nuevo sin cruzarla. | Cette ligne se croise elle-même. Redessine-la sans la croiser. |
| + photo | + foto | + Foto | + foto | + photo |

«Draw», «Undo», «Draw route», *Tracing the outline…* e le parole dei
rifiuti c'erano già. Il TASK-331 ha tolto *Draw with one finger. Lines
after the first are joined to it.* e *This line crosses itself. Draw it
again without crossing it.*, e aggiunto (**approvati dall'utente** il
2026-10-29 nelle quattro lingue):

| English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|
| Draw with one finger. End where you started to close it. Two fingers move the map. | Disegna con un dito. Finisci dove hai iniziato per chiuderla. Con due dita sposti la mappa. | Zeichne mit einem Finger. Ende, wo du begonnen hast, um sie zu schließen. Zwei Finger bewegen die Karte. | Dibuja con un dedo. Termina donde empezaste para cerrarla. Con dos dedos mueves el mapa. | Dessine avec un doigt. Termine là où tu as commencé pour la fermer. Deux doigts déplacent la carte. |
| Each new line joins the drawing. Two fingers move the map. | Ogni nuova linea si unisce al disegno. Con due dita sposti la mappa. | Jede neue Linie wird mit der Zeichnung verbunden. Zwei Finger bewegen die Karte. | Cada línea nueva se une al dibujo. Con dos dedos mueves el mapa. | Chaque nouvelle ligne rejoint le dessin. Deux doigts déplacent la carte. |

Il TASK-402 parte A ha cambiato il testo di «Move» in *Drag the figure or
the map. Hold a line still, then drag to bend it. Two fingers resize and
turn it.* e aggiunto le voci per VoiceOver dei comandi del giro
(**approvati dall'utente** il 2026-11-05, in inglese; le traduzioni
dall'agente):

| English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|
| Drag the figure or the map. Hold a line still, then drag to bend it. Two fingers resize and turn it. | Trascina la figura o la mappa. Tieni fermo il dito su una linea, poi trascina per piegarla. Con due dita la ridimensioni e la ruoti. | Ziehe die Figur oder die Karte. Halte eine Linie still und ziehe dann, um sie zu biegen. Zwei Finger ändern die Größe und drehen sie. | Arrastra la figura o el mapa. Mantén el dedo quieto en una línea y arrastra para doblarla. Con dos dedos cambias el tamaño y la giras. | Fais glisser la figure ou la carte. Garde le doigt immobile sur une ligne, puis fais glisser pour la plier. Deux doigts changent la taille et la font tourner. |
| Turn left 15 degrees | Ruota a sinistra di 15 gradi | Um 15 Grad nach links drehen | Girar 15 grados a la izquierda | Tourner de 15 degrés vers la gauche |
| Turn right 15 degrees | Ruota a destra di 15 gradi | Um 15 Grad nach rechts drehen | Girar 15 grados a la derecha | Tourner de 15 degrés vers la droite |
| Angle, {deg} degrees. Double tap to type it | Angolo, {deg} gradi. Tocca due volte per scriverlo | Winkel, {deg} Grad. Zum Eingeben doppeltippen | Ángulo, {deg} grados. Toca dos veces para escribirlo | Angle, {deg} degrés. Touchez deux fois pour le saisir |

La parte B del TASK-402 ha aggiunto (**approvati dall'utente** il
2026-11-05, in inglese; le traduzioni dall'agente). «Change» qui è scritto
`Change@@piece` nel codice: il «Change» dei chilometri della corsa in italiano
è «Differenza», e `@@` distingue i due (`i18n/translate.ts`). «Add»
c'era già.

| English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|
| Change | Cambia | Ändern | Cambiar | Changer |
| Tap a piece to choose it, then drag, resize or turn it. Tap outside to take them all. | Tocca un pezzo per sceglierlo, poi trascinalo, ridimensionalo o ruotalo. Tocca fuori per prenderli tutti. | Tippe auf ein Teil, um es auszuwählen, dann zieh, vergrößere oder drehe es. Tippe daneben, um alle zu nehmen. | Toca una pieza para elegirla y luego arrástrala, cambia su tamaño o gírala. Toca fuera para tomarlas todas. | Touche une pièce pour la choisir, puis fais-la glisser, redimensionne-la ou tourne-la. Touche à côté pour les prendre toutes. |
| Delete piece | Elimina pezzo | Teil löschen | Eliminar pieza | Supprimer la pièce |
| Up to 6 pieces in one drawing. | Al massimo 6 pezzi in un disegno. | Höchstens 6 Teile in einer Zeichnung. | Como máximo 6 piezas en un dibujo. | Au plus 6 pièces dans un dessin. |

«Erase» e *Tap a line to erase it. The outline takes its details with it.*
vengono dalla tavola del TASK-320, già approvati.

La parte B del TASK-331 ha tolto *Drag the figure or the map. Two fingers
on the figure resize it.* e *Tap a line to erase it. The outline takes its
details with it.*, e aggiunto (**approvati dall'utente** il 2026-10-29
nelle quattro lingue):

| English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|
| Line | Linea | Linie | Línea | Ligne |
| Redo | Ripeti | Wiederholen | Rehacer | Rétablir |
| Clear all | Cancella tutto | Alles löschen | Borrar todo | Tout effacer |
| Clear the whole drawing? | Cancellare tutto il disegno? | Die ganze Zeichnung löschen? | ¿Borrar todo el dibujo? | Effacer tout le dessin ? |
| Tap point after point. Tap the first point to close it, the last one to finish. | Tocca un punto dopo l'altro. Tocca il primo punto per chiuderla, l'ultimo per finire. | Tippe Punkt für Punkt. Tippe auf den ersten Punkt, um sie zu schließen, auf den letzten, um fertig zu sein. | Toca punto tras punto. Toca el primer punto para cerrarla, el último para terminar. | Touche point après point. Touche le premier point pour la fermer, le dernier pour terminer. |
| Rub a line to erase that piece. A piece cut off joins the drawing with a dash. | Passa il dito su una linea per cancellarne il pezzo. Un pezzo staccato si unisce al disegno con un tratteggio. | Fahre über eine Linie, um das Stück zu radieren. Ein abgetrenntes Stück wird gestrichelt mit der Zeichnung verbunden. | Pasa el dedo por una línea para borrar ese trozo. Un trozo separado se une al dibujo con una línea discontinua. | Frotte une ligne pour en effacer le morceau. Un morceau coupé rejoint le dessin par un pointillé. |
| Drag the figure or the map. Hold a line still, then drag to bend it. Two fingers resize. | Trascina la figura o la mappa. Tieni fermo il dito su una linea, poi trascina per piegarla. Con due dita la ridimensioni. | Ziehe die Figur oder die Karte. Halte eine Linie still und ziehe dann, um sie zu biegen. Zwei Finger ändern die Größe. | Arrastra la figura o el mapa. Mantén el dedo quieto en una línea y arrastra para doblarla. Con dos dedos cambias el tamaño. | Fais glisser la figure ou la carte. Garde le doigt immobile sur une ligne, puis fais glisser pour la plier. Deux doigts changent la taille. |
| The outline cannot cross itself. Bend it less. | Il contorno non può incrociarsi. Piegalo di meno. | Der Umriss darf sich nicht kreuzen. Biege ihn weniger. | El contorno no puede cruzarse. Dóblalo menos. | Le contour ne peut pas se croiser. Plie-le moins. |

«Cancel» c'era già.

Il TASK-340 ha tolto *Draw on the map* (il tasto non c'è più) e rimesso
**«Freehand»** con le traduzioni approvate per il TASK-320 il 2026-10-28:
A mano libera, Freihand, A mano alzada, À main levée.

### «Edit the drawing»: la figura sulla mappa (TASK-320, TASK-331, ADR-0288)

Dal TASK-331 la tavola bianca di «Draw» non c'è più: **«Edit the
drawing»** mette la figura sulla mappa di «Draw on the map», come un
disegno a cui aggiungere linee, nel mezzo della partenza di «Draw» e lunga
quanto il percorso (sulle schede, la distanza di «Draw it near me»); la
mappa si inquadra su di lei, l'interruttore è su «Draw», e «Undo» la
toglie. «←» torna a «Draw». Niente parte dal telefono prima di «Draw
route», che la chiede come ogni disegno della mappa (la partenza è il suo
primo punto). Il tasto c'è solo **sulle schede** di un disegno senza forma
né parola (sopra, in «La figura da cambiare»): dal TASK-340 non c'è più
sotto il risultato di «Draw» (scelta dell'utente del 2026-10-29: «TOGLI LA
FUNZIONE MODIFICA IL DISEGNO IN DRAW»); dal risultato della mappa «←»
torna alla figura com'era. **Non c'è mai per una forma del catalogo**
(un'emoji: sotto la forma scelta in «Draw», sul suo risultato, sulle
schede), scelta dell'utente del 2026-10-29: «non la modifica delle emoji
perché non serve a nulla»; né per una parola, né sull'acqua. Il percorso di
un disegno sulla mappa si chiama «Drawing» («Disegno»), come quello della
tavola.

Dal TASK-346 (ADR-0299) la scheda di un disegno di un membro mette la sua
traccia sulla mappa dove è stata corsa e alla sua grandezza, non nel mezzo
della partenza di «Draw»: l'utente il 2026-10-29, «devo poter modificare la
traccia sulla mappa, non il disegno in sé».

**Su ogni disegno, dal TASK-369** (ADR-0313, scelte dell'utente del
2026-11-03 e 2026-11-04): «Edit the drawing» c'è su ogni scheda con una
linea sulla mappa e mette **la traccia, o la linea del percorso, dov'è e
grande com'è**, mai la figura chiesta: la scheda di un disegno di un membro
(anche un'emoji, una parola, una corsa libera, una importata da un'altra
app), la scheda di «Explore» (un esempio, una ricerca, un preferito, un
disegno ricevuto in un messaggio, un esempio del Feed, una forma di «NEAR
YOU»: la linea del risultato) e la scheda di un percorso a tema, dopo
«Export GPX» e prima di «Back to Explore» (i luoghi del tema non restano).
Quello che sopra dice «non c'è mai per una forma del catalogo, né per una
parola» e «nel mezzo della partenza di "Draw"» per le schede non vale più.
Una traccia che finisce lontano dalla partenza si chiude con un lato dritto
fino alla partenza (TASK-425, ADR-0353): il percorso la fa una volta e
torna. Se così chiusa non fa un contorno (si incrocia da sola, o il lato di
ritorno la attraversa) diventa un anello appeso alla partenza, con lo stesso
lato dritto (TASK-428, ADR-0356): il percorso la fa ancora una volta e
torna, e sulla mappa si vede chiusa allo stesso modo. Lo stesso anello vale
per un percorso che torna alla partenza e si incrocia da solo, come una
parola o una farfalla di «Explore» (TASK-432): prima non faceva un disegno e
la scheda non aveva il tasto. Solo se nemmeno così
fa un disegno resta una linea aperta, come la prima linea disegnata sulla
mappa (TASK-331), e il percorso la fa andata e ritorno. Il tasto non c'è per un
post di sole foto e sotto il risultato di «Draw» (TASK-340). Dalla parte
B c'è anche sull'acqua: con lo sport «Paddle» «Draw route» chiede il disegno
in canoa, e la canoa lo pagaia dove ci sta vicino alla partenza, non
esattamente dov'era. Un disegno di un altro si modifica
sempre in una copia propria: il suo post non cambia, e la copia non dice da
chi viene.

**Sotto A, B e C, dal TASK-403** (ADR-0337, scelta dell'utente del
2026-11-05: «Sì, rimettilo»): sotto il risultato di «Draw», dopo «Another
figure» e sopra «Start», «Edit the drawing» c'è di nuovo e mette la **linea
dell'opzione scelta** (A, B o C) sulla mappa, dov'è e grande com'è, come
sulle schede: anche per un'emoji, una parola e il risultato di un disegno a
mano, e sull'acqua. Quello che sopra dice «non c'è più sotto il risultato di
"Draw"» (TASK-340) non vale più; «←» dal risultato della mappa torna ancora
alla figura com'era.

Quello che segue è la tavola del TASK-320, tolta dal TASK-331: resta come
storia delle scelte approvate allora.

### Disegnare a mano: «Freehand» ed «Edit the drawing» (TASK-320, ADR-0280)

La quarta scelta dell'interruttore, **«Freehand»** (con «Paddle» non c'è,
come «Word» e «Image»: sull'acqua solo forme). Sotto, **il riquadro della
figura disegnata**: un quadrato come l'anteprima di un'immagine, senza
foto, con la linea gialla del percorso, e sotto **«Edit the drawing»**;
senza figura, un tasto **«Draw with your finger»**. Tutti e due aprono la
tavola. «Draw route» si accende con una figura e chiede il percorso come
per una foto (`POST /image-route-jobs`, il contorno e i dettagli in
[-1, 1]), con la partenza e la distanza di «Draw»: per le stesse linee è la
richiesta che manda «Draw on the map». Il motore sul telefono non la
disegna: va al server come una foto, anche con la mappa offline. Sotto la
distanza del risultato si legge «Drawing · on roads · target 5 km», e nei
preferiti e in «My activities» il percorso si chiama «Drawing» («Disegno»)
dove quello di una foto si chiama «Image». Una foto scelta in «Image» resta
scelta passando a «Freehand» e tornando, e il disegno resta passando a
«Image».

**La tavola**, titolo «Edit the drawing»: a tutto schermo, fuori dalla
pagina che scorre, con un **quadrato** da riempire (la figura vive in quote
del quadrato). Niente rete finché non si preme «Draw route».

- **Un dito disegna.** La **prima linea è il contorno**, chiuso dall'app:
  una linea che finisce vicino all'inizio vi si unisce, una che passa oltre
  l'inizio si chiude dove si incrocia (si tiene l'anello più grande), e gli
  angoli si raddrizzano all'1% come il motore fa coi contorni, al più 100.
  In rosso al posto della riga grigia: *This line encloses nothing. Draw a
  closed shape.* per una linea dritta o un puntino (un tocco solo non dice
  niente); *This line crosses itself. Draw it again without crossing it.*
  quando non si può chiudere.
- **Le linee dopo sono dettagli** appesi al contorno, come «Add a detail»
  dell'immagine e le linee dopo la prima di «Draw on the map»: partono dal
  punto più vicino della figura (se cominciano lontano, un trattino dritto
  li collega), il percorso le fa andata e ritorno, una linea che torna su un
  suo punto fa un anello, come un occhio. Un tratto troppo corto non
  aggiunge niente; oltre i dettagli che un percorso fa: *That is too much
  for one route. Undo something, or draw simpler lines.*
- **Due dita** ingrandiscono (fino a 8 volte) e spostano il quadrato; le
  linee restano larghe uguali, e ingranditi si disegna più fino. «Fit» in
  alto a destra rimette il quadrato intero.
- **«Erase»** (giallo quando è acceso, spento senza figura): un tocco su una
  linea la toglie. Un dettaglio porta via i dettagli appesi a lui; il
  contorno porta via tutto, e la linea dopo è il contorno nuovo («Erase» si
  spegne da solo). Con «Erase» acceso un dito che si muove sposta il quadrato
  ingrandito, non disegna.
- **«Undo»** toglie l'ultima linea disegnata o rimette l'ultima cancellata;
  spento finché non c'è niente.
- **«Save»** in fondo, largo quanto la riga: le modifiche sono già nella
  figura, salvare è chiudere (ADR-0191).

Sopra i pulsanti una riga dice cosa fare: *Draw the outline with one
finger: it closes by itself.* senza figura; *Draw with one finger. Lines
after the first are joined to it.* con una figura; *Tap a line to erase it.
The outline takes its details with it.* con «Erase» acceso.

**«Edit the drawing» sotto la forma scelta** (con «Shape», non sull'acqua):
apre la tavola con le linee della forma come il motore la disegna con la
penna giù: il contorno, e come dettagli gli occhi, i raggi del sole, la
chiocciola della lumaca, il tronco dell'albero, che il motore corre come
andate e ritorni dentro la linea (l'app li smonta, `figureLines.ts`). Il
cavallo, 148 angoli, viene raddrizzato ai 100 di un contorno. Con «Save» la
scelta passa a «Freehand» con quelle linee: la forma non è più «heart», è
un disegno, e il percorso si chiede come per un'immagine.

**Sul risultato**: sotto la riga delle figure (TASK-286, «Il risultato»,
«Un'altra figura») il tasto **«Edit the drawing»** apre la tavola con la
figura chiesta: una forma del catalogo (le sue linee come sopra), una foto
o un'immagine pronta (il contorno tracciato e i dettagli), un disegno a
mano. Non per una parola, né sull'acqua. «Save» torna a «Draw» con
«Freehand» e la figura, alla distanza del percorso e dalla partenza di
«Draw» (anche dal risultato di «Draw on the map»); «Draw route» chiede il
percorso della figura nuova. Sulle schede di «Explore» e del «Feed»
(parte B di TASK-320) lo stesso tasto è descritto con «Draw it near me»,
in «La figura da cambiare».

Testi nuovi, **approvati dall'utente** il 2026-10-28 nelle cinque lingue:

| English | Italiano | Deutsch | Español | Français |
|---|---|---|---|---|
| Freehand | A mano libera | Freihand | A mano alzada | À main levée |
| Edit the drawing | Modifica il disegno | Zeichnung bearbeiten | Editar el dibujo | Modifier le dessin |
| Draw with your finger | Disegna col dito | Mit dem Finger zeichnen | Dibuja con el dedo | Dessine avec le doigt |
| Erase | Cancella | Radieren | Borrar | Effacer |
| Drawing | Disegno | Zeichnung | Dibujo | Dessin |
| Draw the outline with one finger: it closes by itself. | Disegna il contorno con un dito: si chiude da solo. | Zeichne den Umriss mit einem Finger: er schließt sich von selbst. | Dibuja el contorno con un dedo: se cierra solo. | Dessine le contour avec un doigt : il se ferme tout seul. |
| Tap a line to erase it. The outline takes its details with it. | Tocca una linea per cancellarla. Il contorno porta via i suoi dettagli. | Tippe auf eine Linie, um sie zu löschen. Der Umriss nimmt seine Details mit. | Toca una línea para borrarla. El contorno se lleva sus detalles. | Touche une ligne pour l'effacer. Le contour emporte ses détails. |
| This line encloses nothing. Draw a closed shape. | Questa linea non racchiude niente. Disegna una figura chiusa. | Diese Linie umschließt nichts. Zeichne eine geschlossene Form. | Esta línea no encierra nada. Dibuja una figura cerrada. | Cette ligne n'entoure rien. Dessine une figure fermée. |

«Edit the drawing», «Undo», «Save», «Fit», «Draw route», le due righe della
linea che si incrocia e dei troppi dettagli e *Draw with one finger. Lines
after the first are joined to it.* c'erano già. In «Privacy», «Routes you
ask for», una riga in più dopo quella della foto, approvata dall'utente lo
stesso giorno: *A figure you draw with your finger, or the outline of your
photo, goes to our server once, as the route you ask for: the server does
not keep it.*

## Chiedere un percorso

«Draw route» è spento finché non c'è una partenza, e sopra di lui una riga
piccola dice perché (TASK-508, testi scelti dall'utente il 2026-11-24):
«Choose a start first»; con la partenza e niente da disegnare (campo
della forma vuoto, nessuna parola, nessuna immagine), «Choose what to draw
first». Una parola che l'AI sta leggendo o che non si può scrivere ha già
la sua nota sotto il campo, e la riga non c'è. Toccato, la richiesta va
all'API in due tempi (ADR-0032): l'API la accetta subito, poi l'app chiede
a che punto è: ogni mezzo secondo nei primi 6 s, ogni secondo fino a 20 s,
poi ogni 2 s (ADR-0136). La scheda dice cosa sta succedendo e offre «Cancel»;
sotto, una barra gialla che avanza (TASK-055, ADR-0050). L'API dice la fase,
non una percentuale, quindi la barra è una stima: ogni fase ha il suo
tratto (in coda fino all'8%, download della zona fino al 45%, calcolo fino
al 95%) e lo percorre al ritmo dei tempi misurati qui sotto, rallentando
verso la fine senza superarlo. Non torna mai indietro, e si riempie solo
quando arriva il percorso. Se una fase dura più del doppio del solito
(anche la prima risposta dell'API, che di solito arriva in pochi secondi),
la barra pulsa: si sta ancora aspettando (TASK-058, ADR-0055).

La stessa barra, con la stessa regola, compare anche nelle altre attese:
sotto «The AI is reading it…» mentre l'AI legge le parole (di solito 20 s,
fino a 50 s se deve caricare il modello), e al centro della mappa mentre MapLibre e
le prime tessere si caricano (di solito 5 s): solo la prima volta, finché la
pagina non dice `loaded`; se la mappa non si carica, al suo posto l'errore.

| Stato dell'API | Il pannello dice |
|---|---|
| richiesta partita, o in coda | «Warming up: heart…», per una parola «Warming up: “CIAO”…», per un'immagine «Warming up: the picture…» (TASK-317) |
| zona da scaricare | «Downloading map data for this area…» |
| calcolo | «Drawing a 15 km heart…», per una parola «Drawing “CIAO”, 12 km…» |

Forma e distanza non si cambiano durante l'attesa.

Dopo 3 s di attesa, sotto la barra compare «MEANWHILE, FROM THE FEED»
(TASK-317, ADR-0277): una fila da scorrere di lato con sei disegni di
esempio del Feed, quelli sull'acqua con «Paddle» e quelli di corsa
altrimenti. Ogni scheda ha la linea, il titolo e i dati («Moon · 4.9 km ·
27 min»). Sotto la linea c'è la foto della mappa del posto (TASK-335,
ADR-0291), scattata da una pagina nascosta sotto la fila, una scheda dopo
l'altra. Finché la foto non arriva, la linea è su fondo mappa. Senza rete
le foto non arrivano, e dopo due la fila non ne chiede altre. Sotto la fila
c'è «Maps: …», come in «Explore». Le schede non si toccano, e la fila
sparisce con la scheda dell'attesa.

**La sagoma nell'attesa** (TASK-442): mentre il percorso si calcola, al
centro della mappa c'è il contorno della forma chiesta, chiaro e sottile
(`shapeGhost` nei token), che respira fra due opacità mentre un punto giallo
lo percorre come una penna. È a schermo, **non in un posto della mappa**: il
motore non l'ha ancora messa. Il contorno è quello che l'app ha già: per una
forma del catalogo lo stesso dell'anteprima di «Draw», per un'immagine o un
disegno quello della richiesta; per una parola l'app non ha le lettere e
l'attesa resta senza sagoma. Con «Riduci movimento» sta ferma e senza
punto. Non prende tocchi e non dice nulla a VoiceOver: lo dice già la barra.

- Fino a 10 km il percorso di solito arriva in 5–35 s, da 15 a 21 km in
  30–50 s; una zona nuova aggiunge il suo download, circa 105 s per un
  21 km (`API.md`, «Tempi»).
- Dopo 5 minuti l'app smette di aspettare e dice all'API di lasciar
  perdere.
- **In bici** (TASK-190) fuori dalle zone della bici scaricate prima il
  server scarica 23–26 km di mappa da Overpass: può passare i 5 minuti, e
  allora si legge il messaggio di sempre («The API took more than 5
  minutes…»). I tempi veri in bici non sono ancora misurati (ADR-0153).
- Due errori di rete di fila durante l'attesa si perdonano; al terzo l'app
  dice che l'API non si raggiunge.
- Una parola chiede più tempo di una forma: 40–140 s per «CIAO» a 15 km,
  fino a 258 s per «BELLO» (`API.md`). Per una parola la barra stima il
  calcolo dalle lettere, circa 20 s l'una, mai meno di una forma della
  stessa distanza (TASK-069, ADR-0064); pulsa oltre il doppio di quella
  stima (ADR-0055), per «CIAO» dopo 160 s.
- «Cancel» interrompe l'attesa e dice all'API di lasciar perdere: una
  richiesta in coda non parte, una in download si ferma prima di calcolare.
- Una partenza, una forma, una parola o una distanza nuove tolgono il percorso e
  l'esito di prima.

## Il risultato

Sulla mappa la linea del percorso, inquadrata. Sotto, la distanza in grande
(«4.0 km») e, dopo il nome del percorso, «heart · on roads · target 5 km»
o «“CIAO” · on roads · target 12 km» (TASK-057); poi gli avvisi del motore, uno per
riga, e «Export GPX» largo (sotto, «Export del GPX»).

**Con «Miles»** (TASK-182 parte B) tutto questo è in miglia, subito:
«3.2 mi», «heart · on roads · target 3 mi», l'attesa «Drawing a 3 mi
heart…», le tessere «3.2 mi · 91%», la riga della penna alzata («6.0 mi of
letters + 0.1 mi walking between them»), gli avvisi del motore in piedi
sotto i 1000 piedi e in miglia sopra («There are 400 ft of steps along the
way.», «The route starts 0.7 mi north of your start…», «Includes 0.7 mi
walking the bike.»). «This shape comes out better at about 5 mi.» e «Try
5 mi» propongono il **miglio intero più vicino** dentro i limiti, e il
tasto chiede quelle miglia (in metri interi); se la richiesta è già a quel
miglio la riga non c'è. Così «It fits at about 4 mi.» / «Try 4 mi» quando
la forma non ci sta; se il miglio intero è quello appena chiesto, il
decimo più vicino («Try 3.1 mi»), e senza un'altra distanza le forme del
catalogo. Sull'acqua il miglio è arrotondato **in giù** (la distanza
dell'API è il massimo che ci sta).

**Più percorsi fra cui scegliere** (TASK-093, ADR-0087, scelte
dell'utente): quando l'API manda delle alternative, sotto il nome ci sono
fino a tre tessere «A · B · C», con km e somiglianza in percento
(«4.0 km · 91%»); A è il percorso scelto dal motore ed è selezionata. Sulla
mappa il percorso selezionato è giallo, gli altri sono linee sottili grigie
sotto (`otherRoute` nei token); una tessera toccata diventa il percorso:
distanza, avvisi, «Start» e «Export GPX» sono i suoi. Durante la corsa le
linee grigie spariscono. Un nuovo risultato riparte da A. Con un percorso
solo, niente tessere, come prima.

**La forma ideale sotto il percorso** (TASK-442): nel risultato di «Draw»,
sotto il percorso e sotto le linee grigie, c'è la forma chiesta come il
motore l'ha messa (`placed_outline` del risultato, TASK-347): una linea
chiara, sottile e tratteggiata (`shapeGhost`), mai gialla, per vedere a
occhio quanto il percorso le somiglia. Ogni tessera ha la sua, girata e
grande come il suo percorso. Non muove la mappa. Non c'è mentre si corre,
in «Explore» e sui percorsi a tema; sull'acqua e con un'API che non manda
`placed_outline` non si disegna niente.

**Il primo percorso subito** (TASK-435, ADR-0361, scelte dell'utente):
quando il server ha pronto il percorso dalla partenza dell'utente prima
della risposta intera, l'app lo mostra subito, con distanza, avvisi,
«Start» ed «Export GPX», e sotto una riga grigia «Looking for other
routes…» finché gli altri non arrivano. **Il primo resta A**: quando
arrivano, gli altri percorsi si aggiungono come B e C, dal migliore, con
la loro percentuale; una B che somiglia di più si vede dal numero, e il
percorso sullo schermo non cambia sotto gli occhi. Tre tessere in tutto:
se il motore non aveva tenuto il primo, esce l'ultima alternativa. Se dopo
il primo il calcolo fallisce o la rete cade, il primo resta, da solo, e la
riga sparisce. Vale per «Draw route» verso il server; gli esempi di
«Explore», l'acqua e il motore sul telefono danno la risposta intera, come
prima (`api/routes.ts` `onFirst`, `route/useRouteRequest.ts` `more`,
`route/choices.ts` `withFirst`). Il primo percorso ha già la sua forma
ideale sotto (TASK-442).

**Il calcolo anticipato** (TASK-446, ADR-0367, scelte dell'utente): dopo
che l'utente ha cambiato forma, distanza o partenza in Crea e per 1,5 s
non cambia altro, il percorso si chiede già, senza mostrare niente. Al
tocco di «Draw» è pronto, o l'attesa continua da dove era arrivata. Un
cambio annulla il calcolo in corso; gli ultimi 3 percorsi restano finché
si è in Crea. Al massimo 5 per visita, uno alla volta.

**Dove la forma viene meglio** (TASK-234, ADR-0197, scelta dell'utente):
quando l'API manda `better_distance_m`, sotto le tessere c'è un riquadro
grigio come quello di un avviso, «This shape comes out better at about 8
km.» («This word…» per una parola, «This outline…» per un'immagine), con
il pulsante «Try 8 km», che scrive la distanza e ridisegna come quello di
ADR-0041. La riga è della richiesta: resta con qualunque tessera
selezionata. Non c'è sull'acqua, né per una distanza fuori da quelle di
«Draw» (oltre 21 km a piedi, fuori da 10–30 in bici) o uguale a quella
chiesta; e dopo un «Try» non propone di tornare alla distanza appena
lasciata, per lo stesso disegno dalla stessa partenza. «This shape» e non
«This heart»: il nome della forma cambierebbe genere nelle altre lingue
(«Questa forma viene meglio a circa 8 km.»). Testi nelle cinque lingue
(`src/route/betterDistance.ts`). Il tocco su «Try» si conta
(`hint_taken` con `better_distance`, TASK-234 C) e, come ogni nuovo
disegno, lascia subito il posto al pannello dell'attesa con la barra e
«Cancel»: è il segno che il percorso nuovo si sta calcolando.

**Un'altra figura** (TASK-286, aggiunta ad ADR-0245; scelta dell'utente
del 2026-10-15, «sì, dai la possibilità di cambiare figura dalla mappa»).
Sotto un percorso disegnato, da «Draw route» di «Draw» o di «Draw on the
map», quando è arrivato: **sopra «Start»**, dopo le tessere «A · B · C»,
«Try 8 km» e gli avvisi, la stessa riga di tessere della tela di «Draw on
the map» (`src/mapdraw/FigureTiles.tsx`): le forme del catalogo coi
loro contorni a linea (TASK-444) e le 16 immagini pronte, senza «+ photo». La figura del
percorso ha il bordo; un percorso di una parola o di una foto non ne segna
nessuna. Con «Paddle» solo le forme, come in «Draw». Non c'è durante
l'attesa, sotto un errore, sugli esempi di «Explore», sui giri, sul
«Feed» e nei preferiti. Nessun testo nuovo: per VoiceOver le tessere hanno
i nomi già tradotti.

Un tocco chiede subito il percorso della figura nuova, con la barra e
«Cancel» come ogni nuovo disegno; la tessera già segnata non fa niente.

- **Da «Draw»**: stessa partenza, stessa distanza, stesso sport; una forma
  con la penna alzata se «Draw» la chiede così. La scelta diventa quella
  di «Draw» (una forma: «Shape» e il suo nome nel campo; un'immagine:
  «Image», come una tessera di «PICTURES»), così «←» torna a «Draw» con
  lei e «Draw route» mostra lo stesso percorso senza chiederlo di nuovo.
  Sull'acqua una forma spostata con «Move the shape» resta dov'era: la
  forma nuova si chiede con lo stesso `near`.
- **Da «Draw on the map»**: la figura nuova prende il posto di quella
  sulla mappa, con lo stesso centro e **la distanza del percorso** (una
  tessera sulla tela tiene invece la grandezza): la partenza è il primo
  punto della figura nuova. «←» torna alla mappa con lei; «Undo» rimette
  la figura di prima, dov'era e grande com'era.

**La figura nella tavola** (TASK-320, ADR-0280): sotto la riga delle
tessere, **«Edit the drawing»** apre la figura chiesta nella tavola a mano
(«Forma e distanza», «Disegnare a mano»): una forma, una foto, un'immagine
pronta o un disegno, non una parola, non sull'acqua. «Save» torna a «Draw»
con «Freehand» e la figura cambiata, stessa distanza, partenza di «Draw».

**La mappa girata e la freccia del nord** (TASK-232 parte B, ADR-0195;
la mappa girata, la freccia e i suoi due tocchi sono scelte dell'utente
del 2026-10-05). Il motore può inclinare una forma fino a 45° per seguire
meglio le strade, e il risultato dice di quanto (`rotation_deg`). Quando
il percorso disegnato è inclinato, **la mappa gira dall'altra parte** e lo
inquadra così: il disegno si legge dritto, le vie e i nomi sono girati.
Ogni tessera «A · B · C» ha la sua inclinazione, e la mappa gira con la
tessera scelta. Un percorso che non lo dice (il cerchio, un'API di prima)
resta col nord in alto, come sempre.

Con la mappa girata c'è **la freccia del nord**: un tondo come quello del
«←», a destra, sotto la riga del «←» (l'angolo in alto a destra è del
tondo del profilo, e in corsa del riquadro della svolta); dentro, una
punta e una «N» che indicano dov'è il nord. **Un tocco rimette il nord in
alto** (e il disegno torna inclinato), **un secondo tocco rigira la mappa
come il disegno**. Se la mappa è ancora inquadrata sul percorso il tocco
lo inquadra di nuovo, girato; se l'utente l'ha spostata o ingrandita, gira
dov'è. La freccia segue la mappa vera: anche girata con due dita compare,
e un tocco rimette il nord in alto (senza un percorso inclinato, a quel
punto sparisce). Per VoiceOver è «North arrow», con «Turns the map north
up» o «Turns the map like the drawing»; nelle cinque lingue
(`src/map/NorthArrow.tsx`, `turnedMap.ts`). Posto, aspetto e testi
confermati dall'utente il 2026-10-06, sulle schermate del simulatore.

Sull'acqua, «Move the shape» con la mappa girata sposta la forma dove va
il dito sullo schermo; durante l'attesa la forma lasciata resta girata
com'era.

**Anche gli esempi di «Explore»** (TASK-232 parte B2): un esempio che il
motore ha inclinato si apre con la mappa girata e la freccia del nord,
ogni tessera «A · B · C» con la sua inclinazione, e resta girato mentre lo
si corre e a fine corsa; spostato con «Move the shape», prende
l'inclinazione del percorso nuovo. Vale per gli esempi disegnati per un
posto (le città, i paesi vicini, l'acqua), che portano `rotation_deg`. Non
lo dicono, e restano col nord in alto: i percorsi del catalogo dell'API,
gli esempi tenuti sul telefono da prima (finché non vengono ridisegnati),
gli esempi sull'acqua che arrivano con l'app, i preferiti. Le corse
salvate, il «Feed» e il post restano col nord in alto fino alla parte C di
TASK-232.

Gli avvisi sono **in parole semplici** (TASK-054, ADR-0048): l'app
riconosce i testi che il motore scrive e li riscrive brevi, con una
segno a linea accanto al testo: un triangolo per quelli a cui fare
attenzione (scale, strade principali, gallerie, forma poco fedele, pochi
tratti di strada) e una «i» cerchiata, più tenue, per quelli da sapere
(partenza spostata, distanza diversa da quella chiesta, strade
ripercorse); prima quelli a cui fare attenzione, e la stessa frase una
volta sola. **Nessun colore** dice la differenza, la dice la forma del
segno (TASK-444, scelta dell'utente del 12 novembre 2026 sulle schermate):
prima c'era una striscia `warning`, e sul tema scuro `warning` sta accanto
a `error`, così le scale lungo la strada sembravano un errore. Il segno è
nascosto al lettore di schermo, che legge la frase. La riga è
`route/NoteRow.tsx`, la stessa sotto un percorso a nuoto («Within 150 m of
the shore. Never swim alone.», col triangolo). Se ne vedono **due alla volta** (TASK-337,
richiesta dell'utente: di più spingevano la mappa fuori dallo schermo):
sotto, una riga grigia «Show more» apre gli altri; un altro percorso, o
l'altro fra A e B, riparte da due. Quelli di sicurezza (scale, strade
principali, gallerie, bici a mano) si vedono sempre, anche se sono più di
due. Restano fuori dal conto la riga della
forma spostata («The shape does not fit there…») e quelle con un pulsante.
Un testo che l'app non conosce resta com'è,
in inglese. La somiglianza non si mostra come
numero, tranne nelle tessere dei percorsi alternativi, dove serve a
confrontarli (TASK-093, scelta dell'utente): la forma la giudica l'occhio
(`PRODUCT.md`), e sotto 0,90 il motore aggiunge già un avviso. Il segnaposto resta sulla partenza chiesta.
Se il percorso comincia a più di 50 m da lì, perché il motore ha spostato la
forma dove ci sta (fino a 2 km, ADR-0040), un secondo segnaposto ciano con
l'etichetta «Start here» segna dove andare, e la mappa inquadra tutti e due;
l'avviso dice di quanto e in che direzione.

**Una parola con la penna alzata** (TASK-198, ADR-0157). Sulla mappa, qui
e durante la corsa, le lettere sono gialle come ogni percorso e i tratti a
piedi fra una lettera e l'altra sono tratteggiati, sotto, grigi e più
sottili: il token `walk` (`textMuted`, largo 3, opacità 0,9, trattini di 2
larghezze e spazi di 1,5, estremi dritti). Grigi e non gialli perché il
giallo è il disegno: così la parola si legge. Sotto il nome del percorso
una riga in più, «15.4 km of letters + 4.2 km walking between them»
(testo confermato dall'utente il 2026-10-03): i km delle lettere sono quelli che
la corsa registra e quelli a cui va la distanza chiesta; a parità di km le
lettere vengono 1,7 volte più alte e i tratti a piedi aggiungono il 20–30%.
La distanza in grande e quella delle tessere «A · B · C» restano di tutto
il percorso, tratti a piedi compresi (`distance_m`). **In bici**
(TASK-216, testo scelto dall'utente) fra le lettere si pedala: «15.4 km of
letters + 4.2 km riding between them» · «15,4 km di lettere + 4,2 km in
bici fra una lettera e l'altra» (attraverso `t()`; tedesco, spagnolo e
francese da confermare). Un risultato senza
`walks` (un'API più vecchia di TASK-197) o con `walks` che non stanno nei
`points` (l'app non si fida: `src/route/walks.ts`) si disegna come prima,
una linea sola, con lo stesso messaggio alla mappa di prima. Il percorso
con i `walks` non è chiuso: va dalla prima lettera all'ultima. Da
TASK-199 un preferito tiene anche i `walks`, e riaperto si mostra e si
corre come appena disegnato («Favorites»); uno tenuto prima è una linea
sola.

**La bici a mano** (TASK-206, ADR-0167). Un percorso in bici può avere
brevi tratti con la bici portata a mano (marciapiedi, sentieri, l'altro
senso di un senso unico): l'API li manda in `on_foot`. Sulla mappa, qui e
durante la corsa, la linea gialla resta **intera**, perché i tratti sono
parte del disegno, e sopra di loro corrono **trattini scuri**: il token
`onFoot` (`onAccent`, largo 2, opacità 0,9, trattini e spazi di 1,5
larghezze, estremi dritti), sopra il percorso e sotto i luoghi di un
percorso a tema e la corsa. Scelta dell'utente del 2026-10-03; scartati il
blu delle pagine di confronto (spezza la forma) e il giallo tratteggiato.
Con una parola a penna alzata in bici, la parte di un tratto che cade fra
una lettera e l'altra non si segna: lì la linea è già grigia. Nella scheda
l'avviso del motore «923 m of the route with the bike on foot» diventa una
riga grigia, da sapere: **«Includes 920 m walking the bike.»** (in
italiano «Di cui 920 m con la bici a mano.», approvati dall'utente, come
il tedesco, lo spagnolo e il francese il 2026-10-03), i metri arrotondati a 10,
da 1 km «1.1 km». Ogni tessera «A · B · C» ha i suoi. La distanza resta di
tutto il percorso, tratti a mano compresi, e la corsa li registra senza
pause. Un risultato senza `on_foot` (un'API più vecchia di TASK-206) o con
tratti che non stanno nei `points` (`src/route/onFoot.ts`, gli stessi
controlli dei `walks`) si disegna come prima, con lo stesso messaggio alla
mappa di prima.

## La navigazione

Sotto il risultato, «Start» giallo, quando il percorso ha le indicazioni di
svolta (TASK-049, ADR-0052). Anche sotto un percorso di «Explore», che le
chiede all'API al tocco (TASK-145). Si resta sulla schermata della mappa: al posto
di «←» un banner con la prossima svolta (freccia gialla, distanza dal GPS
dal vivo, «Turn left onto Via Roma», e una seconda riga per le svolte a
pochi metri da leggere insieme); sotto la mappa la scheda della corsa, con
pochi numeri e «Pause» (vedi «La corsa», qui sotto). La mappa segue la
posizione, vicina (zoom 17), e a fine corsa inquadra di nuovo il percorso.
Senza il permesso della posizione, o con la posizione del telefono spenta,
il banner dice «Location is off» e «Allow it for Sgrava in Settings to
follow the route.», con «Open Settings» che apre la pagina dell'app nelle
impostazioni del telefono (TASK-259).

**La corsa: tre pagine, il conto alla rovescia, la pausa** (TASK-169,
ADR-0137; la terza pagina, «Compass», da TASK-422, ADR-0350), chiesta
dall'utente con una registrazione di Nike Run Club come riferimento.
Uguale con un percorso e senza; sostituisce il pannello di TASK-164, di
cui tiene i numeri.

- **Il conto alla rovescia.** Una corsa nuova parte con «3», «2», «1» a
  tutto schermo, gialli su nero, e «Get ready». In quei tre secondi il GPS
  cerca la posizione e la mappa la segue, ma metri e tempo non contano
  ancora: la corsa parte dal punto in cui si è quando il conto finisce, in
  quell'istante, anche da fermi. Una corsa ripresa («Keep running»)
  riparte subito, senza conto.
- **Tre pagine, una accanto all'altra**: «Compass» a sinistra, «Map» al
  centro, «Data» a destra (TASK-422; prima erano due). Si passa con uno
  swipe, una pagina alla volta (verso sinistra per quella a destra, verso
  destra per quella a sinistra; oltre i bordi niente) o toccando i tre
  pulsanti in fondo; la corsa si apre su «Map». Lo swipe parte dalla
  scheda, non dalla mappa: lì un dito sposta la mappa. I tre pulsanti si
  dividono la larghezza della scheda e sono alti 56 punti, più del tocco
  minimo: si prendono col pollice correndo (TASK-186). Ognuno ha **il suo
  disegno sopra il nome** (TASK-431, ADR-0359, scelta dell'utente del
  2026-11-10): un quadrante con l'ago per «Compass», una mappa piegata in tre
  per «Map», tre barre che salgono per «Data»; disegni fatti di View, nascosti
  a VoiceOver (il pulsante dice il suo nome). La pagina aperta ha la
  superficie più chiara, il disegno azzurro (`you`) e sotto il nome una
  linea azzurra larga metà del pulsante; le altre sono grigie (`textMuted`).
  Il giallo resta del percorso. Vale per tutti gli sport che registrano con
  la stessa scheda (corsa, bici, canoa, nuoto, free run).
- **«Compass»** (TASK-422, ADR-0350; chiesta dall'utente il 2026-11-08):
  solo la mappa, grande. Sotto restano i pulsanti della corsa («Pocket»,
  «Pause», «Music»; in pausa «Stop» da tenere e «Resume»; all'arrivo
  «Finish») e i tre nomi; sopra i pulsanti **una riga sola, piccola**:
  quanta strada e quanto tempo («2.34 km · 12:05», nelle unità della corsa;
  TASK-518 A, scelta dell'utente del 2026-11-24, al posto di «niente
  numeri»); niente passo, barra del percorso, riga del gioco né battito. Sopra la mappa il banner resta (la svolta, o la partenza).
  **La mappa gira dove punta il telefono**: la direzione verso cui si è
  rivolti sta in alto (heading-up). Da fermi comanda la bussola del
  telefono; correndo la bussola finché è calibrata (media o alta), e quando
  è inaffidabile la direzione della traccia GPS degli ultimi 10 m, come la
  freccia di direzione. La mappa gira per cambi di almeno 4° e non più di
  una volta ogni 400 ms, per non tremare in mano. **La freccia del nord**
  c'è sempre su questa pagina, nel suo posto: un tocco mette il nord in
  alto e lo tiene (la bussola si spegne), un secondo tocco rimette la mappa
  dove punta il telefono; per VoiceOver «Turns the map north up» e «Turns
  the map where you face». Lasciando la pagina, o a fine corsa, la mappa
  torna com'era: girata come il disegno, o col nord in alto. La bussola è
  accesa solo con «Compass» aperta. **La freccia della posizione** (TASK-431)
  qui segue la mappa: punta dove la mappa ha girato l'ultima volta, cioè
  sempre in alto, anche da fermi, e davanti apre **un cono azzurro** che
  sfuma in avanti: dove punta il telefono. Col nord in alto (un tocco) il
  cono si chiude e la freccia torna a seguire la traccia. La punta della
  freccia del nord è rossa (`north`), la «N» chiara. Sotto la freccia del
  nord, solo su questa pagina, **la direzione scritta**: «NE · 42°», il più
  vicino degli otto punti nella lingua dell'app (le sigle della voce, «SO»,
  «O» in italiano) e i gradi interi da nord, che cambiano con la mappa; col
  nord in alto niente, la freccia dice già N (TASK-518 B, scelte
  dell'utente del 2026-11-24, «1 e 2» e «Niente etichetta»).
- **«Map»**: la mappa con sopra il banner (la svolta, o la partenza senza
  percorso) e sotto tre numeri soli: «Distance» («2.34», km), «Pace now»
  (il passo degli ultimi 200 m) e «Time». Con un percorso, sotto, la barra
  gialla del percorso fatto, «3.2 km to go» e «about 17 min».
  **La scheda ripiegata** (TASK-472, scelta dell'utente del 2026-11-12;
  codice in `screens/RunFoldedStrip.tsx`): correndo, in cima alla scheda
  c'è una maniglia. Trascinata in giù (almeno 32 pt, più in verticale che
  di lato), o la maniglia toccata, la scheda diventa una striscia: i tre
  numeri su una riga e un «Pause» piccolo; la mappa prende il resto.
  Trascinata in su, o toccata, torna intera. In pausa è sempre intera
  («Stop», «Resume»); ripartiti torna piegata. Prima del primo fix, su
  «Compass» e su «Data» niente maniglia.
- **«Data»**: nessuna mappa. In alto quello che dice il banner (la svolta
  resta leggibile anche qui), poi **i riquadri** (TASK-528, ADR-0424):
  vetro scuro tinto del colore del riquadro, il numero in bianco e il nome
  e l'unità nel colore. Piccolo = mezza riga, medio = riga intera, grande =
  riga intera e alto. Senza modifiche ogni sport ha i numeri di prima, nello
  stesso ordine e nel tema Aurora: «Distance» grande («2.34», «kilometres»),
  «Route» (quanto manca e la barra, solo lungo un percorso), «Pace now»,
  «Avg pace», «Time», «Last km», «Elev. gain» (in canoa «Avg /500 m» e
  «Last 500 m», a nuoto «/100 m»), «Calories» (sempre rosse, TASK-424 C3) e
  «Heart rate» con la zona («Heart rate · zone 2», solo con un orologio). Un
  riquadro senza numero (il percorso senza percorso, il battito senza
  orologio) non si vede, ma in modifica sì.
  **Modifica**: tenendo premuto un riquadro (o con «Edit tiles» sotto la
  griglia) i riquadri tremano come le icone di iOS, ognuno con un «−» per
  toglierlo; trascinato, un riquadro prende il posto di quello dove lo si
  lascia (lo scorrimento della pagina si ferma solo mentre si trascina).
  In alto «Edit tiles», «Reset» (la pagina di prima), «Done», i cinque temi
  (Aurora, Sunset, Ocean, Lime, Mono, su due righe) e, toccato un riquadro,
  la sua dimensione («Small tile», «Medium tile», «Large tile»), 16 colori
  e «Remove»; sotto, «Add» coi riquadri tolti. Ogni riquadro ha il colore
  del tema per il suo tipo, non per il posto: spostato, tiene il suo. Un
  tema scelto ricolora tutti, anche quelli col colore proprio. Ogni gesto ha
  la sua azione di VoiceOver («Move up», «Move down», «Size», «Color»,
  «Remove»); con «Reduce Motion» niente tremolio. La disposizione è una per
  sport, sul telefono (`run-tiles.json`), mai sul server.
  **La prima volta** che si apre «Data», sopra i riquadri, tre consigli
  («1 of 3»…: «Your page, your numbers», «Move and color», «Themes») con
  «Skip», «Next tip» e «Got it»; saltati o visti, non tornano
  (`run-tiles-guide.json`). «How MuW works» lo dice in «Run a route».
  Sotto i riquadri, i km uno per uno («Km · Pace · Change»: «2 · 5:14 ·
  -0:06», l'ultimo in cima; prima del primo km «Your first kilometre will
  show here.»), poi i due interruttori della corsa, «Auto-pause» e «Voice».
- **La riga del gioco** (TASK-296 parte E, ADR-0255; `GIOCO.md` §9,
  «Durante la corsa»; codice in `src/game/RunGameStrip.tsx` e
  `runStripData.ts`): su una corsa a piedi, con l'account e il gioco sul
  telefono (il catalogo di «Play»), sotto i numeri c'è una riga sola di
  testo piccolo e grigio: su «Map» sotto i tre numeri (in pausa sotto i
  riquadri), su «Data» sotto i sei riquadri, prima dei km uno per uno. Dice
  la **prossima forma per distanza** non ancora sbloccata, con i km contati
  dal server più quelli di questa corsa, sommati sul telefono: «Hexagon
  14.2 / 20 km», che cresce mentre si corre, nelle unità scelte («Hexagon
  8.8 / 12.4 mi»). Passata la soglia passa alla forma dopo («Circle 20.0 /
  42 km») e **non dice mai «unlocked»**: lo dice il server dopo «Save», con
  la scheda «New shape unlocked»; raggiunte tutte le forme per distanza,
  niente riga. Con un **pezzo veloce in mano** in una sfida della squadra,
  al suo posto il passo dell'ultimo km intero contro l'obiettivo: «Last km
  5:12 · target 5:00 /km» («–» prima del primo km; con le miglia «Last mi
  8:22 · target 8:03 /mi»). Il server si chiede **una volta sola,
  all'inizio della corsa** (`GET /game/me` e `GET /game/teams` insieme,
  appena la scheda compare), mai durante: la riga segue la traccia che la
  scheda ha già. Senza account, senza rete, su un server senza il gioco, in
  bici e in canoa la riga non c'è e non compare nessun errore; la voce non
  cambia. **Da provare su preview**: il posto della riga lo conferma
  l'utente quando la vede.
- **«Share live»** (TASK-424 parte B1, ADR-0352; codice in
  `src/liveShare/`): su «Map» sopra i pulsanti della corsa, su «Data» sotto
  la riga del gioco, un pulsante a pillola «Share live»; su «Compass» niente.
  Senza account al suo posto «Sign in to share live», grigio e senza
  tocco; dopo l'arrivo di un percorso niente (un link già acceso resta,
  per poterlo fermare). **Il tocco** apre un foglio dal basso, «Share this
  activity live», con i due testi approvati (cosa vede chi ha il link,
  battito compreso; quando smette di funzionare) e «Not now» · «Share
  link». Il foglio torna a ogni link nuovo: è il consenso, e ogni link è
  nuovo. «Share link» fa il link (`POST /me/live-shares`) col foglio
  aperto; se non riesce, nel foglio «Couldn't create the link. Try
  again.». Fatto il link, il foglio scende e solo dopo si apre il foglio di
  condivisione del telefono con «Follow my activity live on MuW: {url}»
  (su iOS si aspetta che il nostro sia sparito, come in TASK-358). Chiuso
  senza mandare, il link resta acceso. **Mentre condivide**, al posto del
  pulsante l'etichetta «Sharing live» con un pallino arancio (`warning`);
  un tocco chiede «Stop sharing?» / «The link stops working now.» con
  «Keep sharing» · «Stop sharing», e lo stop spegne subito l'etichetta e
  manda il `DELETE`. Un `410` dal server la spegne da solo. **Gli invii**
  partono dal task della posizione, anche a telefono bloccato: ogni 15 s
  in movimento (i punti nuovi, uno ogni 5 s al più, 200 per invio, e
  distanza, tempo senza pause, dislivello, calorie, battito
  dall'orologio), subito a pausa e ripresa, ogni 60 s in pausa; senza rete
  fino a 500 punti in coda. Alla fine dell'attività (la scheda della corsa
  se ne va) `finished`, riprovato fino a quattro volte; il link vale
  ancora un'ora. Partono solo i punti da quando c'è il link: il server non
  ne prende di più vecchi di 5 minuti. «Keep running» dopo la fine vuole
  un link nuovo. Mai acceso da solo.
  **Senza rete alla fine, o a «Stop sharing»** (TASK-592 parte G1-8), la
  live resterebbe aperta sul server fino a 24 ore, ferma all'ultimo punto
  arrivato. Il telefono la tiene scritta finché il server non ne ha sentito
  la fine (`liveEnds.ts`: l'id, l'account, due orari e gli ultimi numeri
  senza il battito; mai una posizione) e la rimanda quando l'app si apre e
  quando torna davanti; finché è aperta ci riprova da sola, sempre più di
  rado, dieci volte in tutto (`useLiveEnds.ts`). Entro un'ora dalla fine
  manda `finished` coi numeri di allora, più tardi ferma la live: com'è
  adesso se la rete ci fosse stata. Solo con dentro l'account che l'ha
  fatta, e per un giorno al più. Non si vede niente e non c'è nessun
  testo. Il telefono non sa quando la rete torna: ad app chiusa la fine
  parte solo alla prossima apertura.
  **Una live che nessuno ha finito** (l'app chiusa a metà attività, o la
  live respinta dal server) resta com'è finché l'attività va avanti, in
  corso o in pausa: chi segue tiene l'ultimo punto visto. Si ferma quando
  l'attività finisce, o all'apertura se non c'è niente da riprendere
  (`activityGoesOn.ts`: la corsa entro le sue 2 ore, l'allenamento in
  palestra, la nuotata in piscina); subito, se si accende una live nuova.
  Prima il telefono chiede se ha un controllo di sicurezza ancora aperto,
  che finirebbe con lei: allora non la tocca. La live non riparte da sola
  con l'attività ripresa.
  **Una live chiesta e rimasta senza risposta**: il server può averla fatta
  lo stesso, e starebbe «LIVE» nel Feed fino a 24 ore con nessuno che la
  manda. Il telefono scrive che ne chiede una prima di chiederla; se la
  risposta si perde la cerca fra le proprie nella fila del Feed: è quella
  che non ha mai avuto un aggiornamento e che lui non conosce. Una
  programmata che la persona aspetta ancora la riprende, come se la
  risposta fosse arrivata allora; ogni altra la ferma. Una col solo link
  nella fila non c'è: resta sul server, ma quel link non ce l'ha nessuno.
- **«Share live» in piscina e in palestra** (TASK-424 parte B2): lo
  stesso pulsante, lo stesso foglio e la stessa etichetta, sotto
  l'orologio (piscina: sotto la vasca e il tempo; palestra: sotto tempo,
  calorie e scheda). Il primo testo del foglio dice cosa mostra la loro
  pagina, senza mappa (testo approvato il 2026-11-10: «Anyone with the
  link can follow you on a web page, without the app: time, lengths or
  exercise, calories and your heart rate when a watch sends it.»); il
  secondo è quello di B1. Il link della piscina porta la vasca. Gli invii
  non hanno punti: il tempo senza pause, in piscina le vasche stimate dal
  passo (nessuna prima di mezza vasca) e le loro calorie, in palestra
  l'esercizio in corso e le calorie dello schermo; il battito quando un
  orologio lo manderà (oggi nessuno segue piscina e palestra: vuoto).
  Ogni 15 s, subito a pausa e ripresa, `finished` quando lo schermo se ne
  va (fine, «Still training?» senza risposta).
- **La live in chat** (TASK-468 parte B1, ADR-0381; testi approvati il
  2026-11-12). Il foglio di «Share live» ha in più «Show my heart rate»
  (un interruttore, **spento di partenza**, con «Off: nobody sees your heart
  rate. On: they see it when a watch sends it.»: vale per chi guarda
  dall'app; il link lo mostra come prima) e, sotto «Not now» · «Share
  link», il pulsante largo «Send in MuW». «Send in MuW» fa la condivisione
  **senza link** (`link: false`) e, sceso il foglio, apre «Choose who gets
  your live»: chi si scrive, poi chi ci segue (una richiesta di messaggio
  non porta allegati), con una spunta per persona, al più 20, e il
  pulsante «Send ({count})» (`POST /me/live-shares/{id}/send`). **Mentre
  condivide**, il tocco su «Sharing live» apre un menu: «Send in MuW»,
  «Share link» (per una condivisione nata per la chat fa il link allora,
  `POST …/link`), «Stop sharing» (poi la domanda di prima) e «Keep
  sharing». **In chat** il messaggio ha la scheda: un pallino rosso e
  «LIVE · {sport} · {distance}» mentre va; «Finished · {distance} ·
  {time}» a fine attività; «Live ended» in grigio quando non c'è più. Nella
  lista delle conversazioni «🔴 Live». Il tocco, finché la live si vede,
  apre **la schermata dal vivo** (`src/liveShare/LiveViewScreen.tsx`): il
  nome, la mappa col percorso fatto e la posizione seguita, distanza,
  tempo, passo e il battito solo se il proprietario l'ha acceso; sotto
  «Updated {seconds} s ago», «No update since {time}» dopo un minuto senza
  notizie, «Finished · …» o «Live ended». Chiede `GET
  /live-shares/{id}?after=` ogni 10 s, solo i punti nuovi, e smette a
  live finita. L'app dice `live` in `X-MuW-Reads`: le app di prima leggono
  «[Live]». La schermata dal vivo è un `Modal` a tutto schermo come
  `MediaViewer`: lo scorrimento fra le schede non parte sotto di lei e il
  gesto dal bordo sinistro (ADR-0384) non fa nulla; si chiude con «Close».
- **La fila «Live» del Feed e «Live in the Feed»** (TASK-468 parte B2a,
  ADR-0381; testi approvati il 2026-11-12). In «All», sotto la scheda del
  concorso, con un account: al più 5 schede una sopra l'altra (una fila che
  scorre di lato litigherebbe con lo scorrimento fra le schede del Feed),
  solo le proprie live e quelle di chi si segue (scelta 7), prima quelle in
  corso. Una live in corso: il nome con un pallino rosso e «LIVE · {sport} ·
  {distance}» (o «Finished · …» nell'ora del riepilogo); il tocco apre la
  schermata dal vivo. Una programmata: «Live · {day} {time} · {title}» e,
  se non è propria, «Remind me» (pieno quando chiesto; «We'll notify you
  when it starts.» per VoiceOver). Si rilegge ogni minuto (`GET /lives`).
  Nel foglio di «Share live», sotto «Send in MuW», «Live in the Feed»: un
  avviso «Who can follow» con «Followers» · «Everyone» · «Not now», poi la
  condivisione senza link per il Feed (nessun foglio delle persone). Lo
  stesso nel menu di «Sharing live», che cambia chi la vede (`PATCH`).
  Fermare una condivisione senza link chiede «Stop sharing?» con «Nobody
  can follow you any more.» (scelta 8); con un link resta «The link stops
  working now.».
- **«Plan a live», la partenza e il tocco della push** (TASK-468 parte
  B2b1, ADR-0381). In cima alla fila «Live», con un account, la riga «Plan
  a live ›» (scelta 9) apre un foglio a tutto schermo: lo sport di
  «Settings», «Name (e.g. Milano Marathon)», «Day and time» (giorno e ora
  coi pulsanti − e +, a passi di 15 minuti, da adesso a 60 giorni; prima
  domani alle 9:00), «Who can follow» (Followers · Everyone), «Show my
  heart rate» spento, «Not now» · «Plan». Quando una registrazione parte
  (fine del conto alla rovescia) e c'è una propria live programmata nelle
  sue ore, l'avviso «Start live "{title}"?» con «Your followers can follow
  you now.» o «Everyone can follow you now.», «Not this time» · «Start
  live» (scelta 3); mai da sola. Mentre si registra, la propria scheda
  programmata nella fila ha «Start live». Ne va avanti una sola: quella che
  l'app ha acceso da sola per la mappa Live le lascia il posto senza
  domande; con una propria già accesa lo stesso avviso dice «This stops the
  live you're sharing now.» Se poi quella programmata non parte, quella di
  prima va avanti e un avviso lo dice: «The planned live didn't start. The
  one you're sharing now goes on.» (TASK-592); se si è persa la risposta,
  solo quando il server ha detto che va avanti davvero. Un sì dato ad
  attività già finita (dall'orologio, con la domanda ancora lì) non fa
  partire niente. La push «… is live» toccata apre
  la schermata dal vivo, col nome di chi la fa letto dalla programmata.
- **La mappa Live** (TASK-592 parte D, ADR-0456; scelte 1, 2, 4, 6, 7 e
  14, testi e aspetto approvati l'8-12-2026). Tutto dietro `LIVE_MAP_ON`
  (acceso solo nell'app di prova, per la prova dell'utente sul telefono):
  da spento non c'è né la riga, né l'impostazione, né una
  richiesta. Prima di «Plan a live», la riga «Map ›» in una card sua, col
  quadratino azzurro e dentro un punto nel suo anello (per VoiceOver «Live
  map»). Apre la mappa a tutto schermo sopra l'app (`liveMap/LiveMapScreen`):
  chi è fuori adesso nel riquadro che la mappa mostra, chiesto quando la
  mappa si ferma (non più di una volta ogni 2,5 s) e ogni 30 s; mai con
  l'app dietro un'altra. Chi si segue è un punto pieno col nome sotto (da
  vicino); gli altri una zona attorno al centro della cella che manda il
  server, con un anello in mezzo: l'app non sa niente di più fine. Punto,
  zona e anello hanno **un colore per tipo di sport** (`liveMap.*` in
  `tokens.ts`: a piedi arancio, ruote verde, acqua azzurro, campo verde
  acqua, neve blu ghiaccio, aria indaco, il resto viola; mai il giallo, che
  è del percorso; il rosa resta al tifo); chi è in pausa è più tenue; il
  proprio punto ha il bordo del colore del testo. In alto tre vetri:
  «✕» (Close), la capsula «{count} live now» col puntino rosso («{count}+
  live now» se il server ne ha di più; «Nobody is out right now» se non
  c'è nessuno; «No connection. Try again when you are online.» senza
  rete, non con la sessione finita, che esce dall'account come altrove;
  niente prima della prima risposta). Se da più di 75 secondi non c'è
  una risposta buona le persone vanno via, dalla mappa e dall'elenco (se ne
  accorge al giro, quindi al più dopo 90); tornando all'app dopo tanto si
  riparte da niente, finché il server non risponde. Una richiesta senza
  risposta si taglia dopo 20 secondi.
  Il terzo vetro è il pulsante col segno della mappa, che apre «Who can see
  me on the Live map» in un pannello in basso. Con qualcuno fuori la capsula
  ha una freccetta e si tocca: apre in basso l'**elenco di chi è sulla
  mappa** (scelta 29, del 25-12-2026), che scorre e prende al più metà schermo. Sono le persone dei punti, prima chi
  si segue, poi gli altri per nome (l'ordine del server direbbe chi è
  partito dopo), e chi esce dalla mappa esce anche dall'elenco aperto: foto,
  nome e sport col pallino del suo colore; per chi si segue anche distanza e
  tempo, o «Paused» e la distanza; per gli altri «Approximate position», mai
  un numero né la pausa. È la stessa regola della card, scritta in un posto
  solo (`shownOf` in `LiveMapCard`). Per VoiceOver e TalkBack la mappa è un
  elemento solo: l'elenco è la loro strada per arrivare a ognuno, e sentono
  quello che la riga mostra. Un tocco su una riga apre la card di quella
  persona, e la mappa si sposta, senza cambiare zoom, per farla vedere sopra
  la card; un altro tocco sulla capsula, o uno sulla mappa, chiude l'elenco.
  Elenco, card e «Who can see me on the Live map» stanno aperti uno alla
  volta; «indietro» di Android e il gesto di uscita di VoiceOver chiudono
  quello, poi la mappa. Quando la
  persona della card, o l'ultima dell'elenco, non c'è più si chiudono, e non
  si riaprono da soli se torna.
  Un tocco su una persona apre la sua **card di vetro**: foto, nome, lo
  sport col pallino del suo colore («· Paused» in pausa),
  «Distance» e «Time» in due riquadri coi numeri grandi; chi si segue ha
  «Watch live» (apre la schermata dal vivo sopra la mappa), «Message» e
  «Profile»; gli altri «Approximate position» e «Profile» soltanto; la
  propria card non ha pulsanti. Attorno alla persona scelta un anello del
  suo colore si allarga e svanisce, di continuo (fermo con «Riduci
  movimento»). «Profile» e «Message» chiudono prima la mappa. Un tocco
  fuori chiude la card. La mappa parte dove il telefono era l'ultima
  volta, se l'app può già leggerlo: non lo chiede mai, e al server va
  solo il riquadro.
  In «Settings», fra le preferenze, la riga «Live map» col valore scelto;
  aperta mostra «Who can see me on the Live map» e le tre scelte con la
  loro spiegazione: «Nobody» («You are not on the map.»), «Followers»
  («Followers see where you are while you are active, on the map and in
  their Feed.»), «Everyone» («Everyone else sees an approximate dot, never
  your start or finish.»). «Everyone» chiede la prima volta «I am 18 or
  older» (lo tiene l'API). Con «Followers» o «Everyone», alla fine del
  conto alla rovescia di un'attività l'app apre da sola una live senza
  link per chi segue e la mette sulla mappa. Se cade la rete la tiene, e
  richiede la mappa quando il server risponde di nuovo: chiusa senza rete
  resterebbe aperta sul server. Se la mappa la rifiuta la chiude subito; ma
  se intanto la persona l'ha usata (link preso, o mandata in chat) resta
  accesa ed esce solo dal Feed di chi segue, e se ha scelto lei chi la vede
  nel Feed resta com'è. Una live programmata avviata dopo prende il suo
  posto, anche sulla mappa; una avviata dopo «Stop sharing» no. «Nobody»
  scelto durante l'attività fa le stesse cose subito, anche dal telefono,
  senza aspettare che il server lo dica. «Followers» o «Everyone» scelti
  al posto di «Nobody» a metà attività mettono subito sulla mappa, da lì in
  poi (scelta 31). Una live già aperta (il volo con «Share live at
  start») va sulla mappa così com'è, col suo link, e non viene mai chiusa
  da qui (scelta 14). Il tifo, la campanella e «Invite» arrivano con la
  parte E.
  **Il tifo da chi guarda** (parte E1; scelte 6 e 11, testi approvati il
  2026-12-08 e, in de/fr/es, il 2026-12-20). Nella card di chiunque tranne
  la propria, sopra i pulsanti, «Cheer»: un tocco apre i quattro tifi pronti
  in una fila («Bravo!» · «Go!» · 👏 · 🔥), mai un testo; un tocco su uno lo
  manda alla persona (non alla live). Poi «Cheer sent» e sotto «You can
  cheer again in {minutes} min», coi minuti che dice il server (un tifo per
  persona ogni 5 minuti sulla stessa attività); se il server dice che è
  troppo presto, solo la seconda riga. Se il server non trova nessuno da
  tifare (la persona ha finito o non si vede più) il pulsante sparisce,
  senza parole; senza rete «No connection. Try again when you are
  online.» e il pulsante resta. Lo stesso «Cheer» sta nella schermata dal
  vivo aperta dalla mappa, sotto i numeri, finché la live va avanti (anche
  in pausa). I pulsanti della card sono larghi quanto la loro parola:
  quando non ci stanno vanno su una seconda riga, mai una parola tagliata
  («Guarda dal vivo» in italiano).
  **Il tifo per chi fa sport** (parte E2; scelte 7 e 8). Durante
  un'attività con la live accesa e l'app davanti, l'app legge i tifi
  arrivati ogni 30 secondi, il ritmo degli avvisi del server. Quelli nuovi
  fanno una riga sotto «Sharing live», con le parole della notifica
  («{name} cheers you on: {cheer}», «{name} and 1 other cheer you on»,
  «{name} and {n} others cheer you on», col nome dell'ultimo), e una
  vibrazione breve; la riga va via dopo 10 secondi. I tifi arrivati prima
  che la schermata si aprisse non fanno né riga né vibrazione. Accanto alla
  riga «Mute cheers»: spegne il tifo di quell'attività (niente righe e
  niente notifiche, il server li conta lo stesso); poi resta solo «Unmute
  cheers», per tornare indietro. Col telefono bloccato o l'app dietro
  avvisa la notifica del server. Con la scheda ripiegata la riga non si
  vede, la vibrazione sì.
  Alla fine, nel modulo di «Save», sopra il sonno: «{count} people cheered
  you on» («1 person cheered you on» per uno; contano anche i tifi
  silenziati) e «Say thanks»: un tocco manda una notifica a ognuno, una
  volta; poi «Thanks sent». Mai da solo. Niente se nessuno ha tifato o
  l'attività non aveva la live; senza rete l'errore dell'account e il
  pulsante resta. Il tocco sulla notifica del grazie apre il profilo di
  chi ringrazia; quella del tifo apre l'app com'è.
  In «Settings», nella riga «Live map» aperta, sotto le tre scelte,
  l'interruttore «Mute cheers» (spento di partenza) con sotto «No alerts
  while you are active. At the end you see how many cheered you on.»:
  il tifo muto per ogni attività.
  **La campanella «è partito»** (parte E3; scelta 9). Sul profilo di chi
  si segue, sotto «Following», l'interruttore «Notify me when they go
  live», spento di partenza, persona per persona. Non c'è su chi non si
  segue né su una richiesta ancora da accettare, e non si chiede nulla al
  server; non c'è prima che il server risponda. Se il server non la tiene
  resta com'era, con l'errore dell'account. Il server avvisa al più una
  volta al giorno, solo mentre quella persona si fa vedere da chi la segue.
  Il tocco sulla notifica «{name} started: {sport}» apre la sua schermata
  dal vivo, come quella di una live programmata.
  **«Invite»** (parte E4; scelte 5 e 23–27). Nella card di chi si segue,
  su una riga sua sopra «Cheer», solo se con quella persona la
  conversazione è già aperta: chiesto una volta, all'apertura della card;
  senza risposta entro 2 secondi, o con un errore, il pulsante non c'è e
  nessuno lo dice. Apre a tutto schermo «New outing»: «Your followers and
  {name} will see this outing.», lo sport (parte da quello che sta facendo),
  «Title», giorno e ora, «Meeting point» sulla mappa, «Where exactly»,
  «Destination» (si può lasciare vuota) e «Notes»; «Meet in a public
  place…» resta fissa sopra i pulsanti. La mappa parte da dove era questo
  telefono l'ultima volta o, se non si sa, da una città cercata: mai da dove
  è l'altra persona. «Send invite» chiude la mappa e apre la chat, dove c'è
  l'invito. Mentre parte il modulo resta aperto («Not now», «indietro» di
  Android e il gesto di uscita di VoiceOver aspettano): l'invito
  arriverebbe lo stesso, e la chat si aprirebbe dopo, sopra altro.
  In chat l'invito è una scheda: «📍» e titolo, sport, giorno e ora,
  «You're going» se si va; un tocco apre la pagina dell'uscita. Annullata o
  non più visibile: «This outing is no longer available.», senza tocco.
  Nell'elenco delle chat «📍 Outing». Sulla pagina, chi è invitato e non ha
  ancora risposto ha «Can't go» e «I'm going»; dopo un no resta «I'm
  going». Un'uscita senza «Destination» non ha la sua riga vuota, e chi la
  organizza può cambiarla lasciandola vuota; in un gruppo resta
  obbligatoria. La scheda in chat, i due pulsanti e le righe vuote non
  stanno dietro `LIVE_MAP_ON`.
- **La live diventa il post** (TASK-468 parte B2b2, scelta 5; testi
  approvati il 2026-11-12). Se la registrazione è partita da una live
  programmata («Start live»), alla fine il modulo di «Save» chiede una volta
  «Post it in the Feed?» con «Your live becomes the post of this
  activity.», «Don't post» · «Post». «Post» mette nel modulo chi vede il
  post come il pubblico della live (Everyone o Followers) e, se non c'è,
  il titolo della gara (il modulo si ridisegna per mostrarlo); il resto
  come sempre, decide «Save». Quando il post
  è sull'API e altri lo vedono, l'app lo lega alla programmata (`PUT
  /me/planned-lives/{id}/post`) e nel Feed la scheda della live lascia il
  posto al post. «Don't post», o un post «Only me», non lega niente.
- **La piscina mentre nuoti** (TASK-424 parte C1): sotto l'orologio due
  numeri, «Lengths» (le vasche stimate dal passo delle nuotate prima, 2:00
  /100 m senza nessuna; 0 prima di mezza vasca) e «Calories» («85 kcal»,
  «–» finché sono zero), gli stessi che manda «Share live». Si aggiornano
  ogni secondo; in pausa si fermano. A fine nuotata «How many lengths?»
  chiede le vasche vere.
- **«Pause»**, un pulsante tondo e chiaro in mezzo, su tutte e due le
  pagine; da una parte «Pocket», dall'altra «Music». In pausa il tempo si ferma, le posizioni non
  entrano nella traccia e «Pace now» è «–»; la mappa continua a seguire, e
  con un percorso le svolte si dicono ancora. Su «Map» la scheda si alza
  e mostra i km e i sei riquadri, come su «Data»: la mappa sopra, i numeri
  sotto. Al posto di «Pause» ci sono **«Stop»** e **«Resume»** (giallo:
  è l'azione principale di una corsa ferma), con «Paused» sopra.
- **«Stop» si tiene premuto** un secondo: il pulsante si riempie di
  arancio e la corsa finisce. Un tocco non fa niente, e sotto compare «Hold
  to stop». Finché la corsa non ha la prima posizione (o senza permesso)
  c'è il vecchio «Stop» da toccare: non c'è niente da perdere. All'arrivo
  di un percorso resta solo «Finish».
- **La pausa da sola** («Auto-pause», accesa): dieci secondi senza una
  posizione nuova (fermi a un semaforo) mettono la corsa in pausa, «Paused:
  you stopped moving», e la voce dice «Paused.»; la prima posizione che si
  sposta la fa ripartire, «Resumed.». «Resume» funziona anche qui. Spenta,
  il tempo conta anche le soste.
- **«Voice»** (accesa): spenta, l'app non dice più niente, né svolte né
  km; la vibrazione delle svolte resta. Sotto, la lingua e la voce con cui
  parla, e «Listen» (TASK-209: «La voce della corsa», più giù).
- **«Music»** (TASK-173, ADR-0141): mentre si corre, di fronte a «Pocket»,
  su tutte e due le pagine. Apre Spotify, dove lo si era lasciato; a Sgrava
  si torna da soli (su iPhone, «◀» in alto a sinistra). Sgrava non suona
  niente e non sa cosa suona. La corsa non va in pausa, ma finché Sgrava
  sta dietro a Spotify non riceve posizioni. Su un telefono senza Spotify
  si apre la sua pagina nello store. In pausa, prima della prima posizione
  e all'arrivo il pulsante non c'è.
- **Dopo «Resume»** la prima posizione non si unisce all'ultima di prima:
  i metri fatti in pausa non sono della corsa. Lo stesso dopo «Keep
  running»: il tempo fra «Stop» e la ripresa è una pausa.
- **La penna alzata** (TASK-198; chiesta e confermata dall'utente il
  2026-10-02: «pausa automatica con avviso a voce»). Su una parola con i
  `walks`, quando il navigatore porta chi corre al primo punto di un tratto
  a piedi, la fine di una lettera, la corsa va in pausa da sola: una pausa
  di tipo nuovo, **«penna»** (`pen` nel file e nei controlli della corsa,
  accanto ad `auto`), che non si confonde con quella da fermi né con quella
  chiesta a mano. Riparte quando il navigatore porta chi corre a **20 m**
  dall'ultimo punto del tratto, l'inizio della lettera successiva
  (`PEN_DOWN_M`, metà di `POOR_FIX_M`, in `src/navigation/penUp.ts`). La
  voce, con una vibrazione, dice «Letter done. Walk to the U: the drawing is
  paused.» alla fine della lettera e «Pen down: draw the U.» all'inizio
  della successiva, una volta sola ciascuno e prima delle svolte della
  stessa posizione (testi confermati dall'utente il 2026-10-03; se la
  parola non ha una lettera più dei tratti, «the next letter»). Sulla scheda è una
  pausa come le altre: «Paused», «Resume» e «Stop». **Una forma a pezzi**
  (TASK-223), un percorso con i tratti a piedi e senza parola: «Part done.
  Walk to the next part: the drawing is paused.» e «Pen down: draw the next
  part.» · «Parte finita. Cammina fino alla parte successiva: il disegno è
  in pausa.» e «Giù la penna: disegna la parte successiva.»; in bici «Ride
  to the next part» · «Pedala fino alla parte successiva». Inglese e
  italiano **confermati dall'utente** il 2026-10-05; tedesco, spagnolo e
  francese da confermare (`src/voice/`). **In canoa** (TASK-226) «Part
  done. Paddle to the next part: the drawing is paused.» · «Parte finita.
  Pagaia fino alla parte successiva: il disegno è in pausa.», e la penna
  scende 5 m prima della parte invece di 20 (`PEN_DOWN_ON_WATER_M`):
  sull'acqua i tratti a penna alzata sono di poche decine di metri, e
  quello che si registra prima della parte è proprio il collegamento da
  non disegnare. La frase della canoa è **da confermare con l'utente**, in
  tutte e cinque le lingue.
  - **Perché 20 m, e lungo il percorso**: una posizione che la corsa tiene
    sbaglia fino a 40 m (`POOR_FIX_M`), in città 10–20 m. Ripartendo 20 m
    prima della lettera, anche una posizione in ritardo fa partire la
    registrazione sulla lettera; i metri di tratto a piedi che entrano così
    sono su un tratto a piedi, che il punteggio non guarda, e alla distanza
    aggiungono al più 20 m per lettera, più il passo fra due posizioni. Una
    posizione con un errore dichiarato oltre 40 m non muove la penna. Conta
    solo dove il navigatore mette chi corre lungo il percorso, mai la
    distanza in linea d'aria dall'inizio della lettera: la strada più breve
    può passare a pochi metri da una lettera dall'altra parte di un fiume e
    arrivarci dopo un ponte.
  - **Chi va per un'altra strada** durante un tratto a piedi esce dal
    percorso («Off the route») e la penna non si abbassa da sola finché il
    navigatore non lo ritrova: il percorso non si ricalcola (ADR-0052).
    «Resume» a mano riprende la registrazione.
  - **Una pausa chiesta a mano resta sua**: messa prima della fine di una
    lettera, o durante il tratto a piedi dopo un «Resume», l'inizio della
    lettera successiva non la toglie (la voce lo dice lo stesso). La
    ripartenza da sola toglie solo una pausa «penna»; «Resume» toglie
    qualsiasi pausa, anche quella. Una pausa da fermi alla fine di una
    lettera diventa «penna», così riprendere a camminare non la chiude, e
    durante una pausa «penna» la pausa da fermi non scatta.
  - Le **indicazioni di svolta** continuano anche a piedi: il percorso da
    seguire è uno solo, con i tratti a piedi. Tempo e distanza della corsa
    non contano i tratti a piedi, perché sono pause, e la prima posizione di
    ogni lettera non si unisce all'ultima della lettera prima.
  - Solo nell'app: con il GPX sull'orologio la pausa si mette a mano, ai
    waypoint «Pause» e «Resume» (TASK-197, `GPX.md`).
- **La bici a mano** (TASK-206, ADR-0167; frasi scelte dall'utente il
  2026-10-03). Su un percorso in bici con tratti a mano (`on_foot`) la
  voce, con una vibrazione, dice il tratto **100 m prima**
  (`ON_FOOT_AHEAD_M`, come una svolta in bici: TASK-216, ADR-0179; prima
  50 m): «In 100 metres, get off and walk the bike for 200 metres.» · «Tra
  100 metri, scendi e porta la bici a mano per 200 metri.»,
  con i metri che mancano e la lunghezza del tratto arrotondati a 10; e
  alla sua fine «Back on the bike.» · «Risali in bici.», tranne quando il
  tratto finisce all'arrivo. Se la prima posizione è già sul tratto, la
  frase senza «Tra … metri», con i metri che restano. Due tratti a meno di
  30 m si dicono come uno; sotto i 25 m un tratto non si dice (sulla mappa
  c'è). Una volta sola ciascuna, dopo le svolte della stessa posizione. La
  registrazione **non** va in pausa: il tratto a mano è disegno, e conta
  nel tempo e nel punteggio. `src/navigation/onFootVoice.ts`.

**In bici** (TASK-216, ADR-0179; scelte dell'utente del 2026-10-03).
«Start» su un percorso in bici apre una navigazione da bici. L'attività è
quella del percorso, non quella di «Settings»: da «Draw» quella con cui è
stato chiesto, da un preferito quella con cui è stato tenuto, da «Explore»
quella dell'esempio (oggi sempre la corsa). Solo `cycling` cambia: la
corsa, e un percorso senza attività, restano come prima, parola per parola.

- **La velocità al posto del passo**: su «Map» «Speed now» (km/h, sugli
  ultimi 200 m, come «Pace now»); su «Data» e in pausa «Speed now», «Avg
  speed», «Last km» (la velocità dell'ultimo km intero), «Elev. gain» e
  «Calories» (con la formula della bici: TASK-374, ADR-0318); i km uno per uno
  sono «Km · Speed · Change», con la velocità
  a un decimale («24.0») e la differenza col km prima in km/h («-4.0» più
  lento, «+1.5» più veloce). In italiano «Vel. ora», «Vel. media», «Ultimo
  km», «Velocità» (approvati dall'utente; tedesco, spagnolo e francese da
  confermare); i numeri col punto, come gli altri della schermata.
- **La voce dei km ogni 10 km**, a 10, 20 e 30: «10 kilometres. Time: 25
  minutes 10 seconds. Average speed: 24 kilometres per hour.» · «10
  chilometri. Tempo: 25 minuti e 10 secondi. Velocità media: 24 chilometri
  orari.», la velocità a numero intero, detta a parole (la voce del telefono
  può leggere male «km/h»). Le pause non contano, e una pedalata che
  riprende non ridice i 10 km già detti. L'incitamento dopo i primi 5 km
  in bici non c'è.
- **Il confronto ogni 10 km** (TASK-217, ADR-0180; scelta dell'utente del
  2026-10-03), subito dopo la frase dei km, a 20 e a 30 km (a 10 non c'è
  niente prima): gli ultimi 10 km contro i 10 precedenti, in velocità e
  **senza numeri**. «The last 10 kilometres were faster than the 10
  before.» / «… slower …» · «Ultimi 10 chilometri più veloci dei 10
  precedenti.» / «… più lenti …». Entro 0,5 km/h (compresi): «The last 10
  kilometres were at the same speed as the 10 before.» · «Ultimi 10
  chilometri alla stessa velocità dei 10 precedenti.» (proposta
  dell'agente, frase e soglia **confermate dall'utente** il 2026-10-05). «km» è detto
  per intero, come nella frase dei km. Le pause non contano.
- **Le svolte 100 m prima** (`RIDE_ANNOUNCE_M`), con la distanza detta
  («In 100 metres, turn left onto Via Roma»), e così i tratti con la bici a
  mano. Perché 100 m: a 20 km/h la svolta arriva in mediana 16 s dopo
  l'inizio della frase, come a 5:30 /km con 50 m; oltre non si guadagna,
  perché in bici le svolte distano in mediana 99 m (ADR-0179, misurato su
  Trento).
- **La penna alzata in bici**: alla fine di una lettera «Letter done. Ride
  to the U: the drawing is paused.» · «Lettera finita. Pedala fino alla U:
  il disegno è in pausa.» («the next letter» · «la lettera successiva»
  quando la parola non dice quale); «Pen down: draw the U.» come a piedi.
  La pausa «penna» è la stessa.
- **Come nella corsa**, per ora: la fine della corsa (il riepilogo col
  passo), la corsa senza percorso. Le calorie hanno la formula della bici
  (TASK-374).

**L'aspetto della corsa** (TASK-204, ADR-0163; chiesto dall'utente il
2026-10-03: «migliora la parte grafica», e confermato lo stesso giorno,
«Pause» sotto il pulsante compreso). Stessi numeri, comandi e testi;
cambia come si leggono:

- **I numeri**: il valore grande con l'unità accanto, piccola («5:11 /km»),
  e il nome sotto, piccolo, maiuscolo e spaziato («PACE NOW»). Su «Map» i
  tre numeri non hanno riquadri: la distanza per prima e più grande
  (40 punti contro 25), separati da una riga sottile. I sei riquadri di
  «Data» e della pausa restano, nello stesso ordine.
- **I pulsanti tondi**: «Pocket» (un telefono disegnato) e «Music» (una
  nota) sono tondi, di 56 punti, accanto a «Pause» di 72, alla stessa
  altezza; ognuno ha il nome sotto, anche «Pause», come «Stop» e «Resume».
- **«Paused»** sta in una pillola chiara con il segno della pausa, sopra
  «Stop» e «Resume».
- **I km di «Data»**: accanto a ogni km una barra, lunga quanto il km è
  stato veloce fra quelli corsi (il più veloce intero, il più lento a
  0,35); la più veloce è chiara, le altre grigie, mai gialle. Con un km
  solo, o tutti uguali, le barre sono intere e grigie.
- **Gli interruttori** «Auto-pause» e «Voice» sono disegnati: acceso, la
  pista chiara e il pallino scuro a destra; spento, la pista scura e il
  pallino grigio a sinistra.
- **I banner**: la freccia della svolta (gialla) o della partenza (ciano)
  sta in un disco scuro di 56 punti. La barra del percorso fatto è alta
  8 punti.
- **Il conto alla rovescia**: ogni numero entra rimpicciolendo, mentre un
  anello giallo si allarga e svanisce in poco meno di mezzo secondo;
  «GET READY» sotto, maiuscolo.

Le icone sono disegnate con le `View`, come la pausa e il «play»: nessuna
libreria di icone. Il riquadro di fine corsa senza percorso usa gli stessi
sei riquadri e ne prende l'aspetto.

I passi compaiono dopo 100 m, prima c'è «–»; «Pace now» torna «–» anche da
fermi (più lenti di 20:00 /km). «Elev. gain» è «–» se il telefono non dà
la quota; conta le salite di almeno 3 m, perché la quota del GPS oscilla.
«Calories» è una stima dell'energia attiva, con la formula di ogni sport e
il corpo di «Settings» → «Body» (TASK-374, ADR-0318): senza dati, 70 kg, circa
una kilocaloria per kg e per km di corsa in piano, di più in salita; in bici e
in canoa dalla velocità media. **Ogni attività ha le sue** (TASK-424 parte
C2, scelta dell'utente del 2026-11-10: «le calorie devono essere calcolate
per ogni attività»), sempre meno quello che il corpo spende a riposo nello
stesso tempo, mai sotto zero; sono le stesse dal vivo, a fine attività, in
Apple Salute e Health Connect, sulla pagina del post e nel Feed:

| Attività | Formula (`src/sports/`, `body/energy.ts`) |
|---|---|
| Corsa | ACSM corsa: 0,2 ml/kg per metro, 0,9 per metro di salita |
| Walk, hike | ACSM cammino: 0,1 ml/kg per metro, 1,8 per metro di salita |
| Bici, gravel, MTB, roller, canoa | MET del Compendium 2024 per la velocità media |
| Nuoto in acque libere | MET per passo della piscina (`pool/poolKcal.ts`): 5,8 sopra 2:18 /100 m, 8,0 fino a 1:45, 10,5 fino a 1:13, 14,5 più veloce |
| Nuoto in piscina | lo stesso MET sulle vasche (`poolKcal`), dal vivo sulle vasche stimate |
| Sci alpino | MET 5,3 (discesa, sforzo moderato, solo tempo attivo) sui soli metri e secondi delle discese di `snowDay`: le risalite e il tempo fra una discesa e l'altra non contano; senza quota, tutta la giornata |
| Sci di fondo | MET per velocità media: 6,8 sotto 4 mph, 9,0 fino a 5, 12,5 fino a 8, 15,0 oltre |
| Scialpinismo | ACSM cammino, come l'hike: conta soprattutto la salita |
| Palestra | le sue serie (`gym/gymKcal.ts`) |

Nel Feed un giorno di sci alpino non ha ancora calorie: il post ha il tempo
di tutta la giornata, risalite comprese. Le avrà quando l'API terrà il
tempo delle discese (TASK-424 parte C2b). Il battito non c'è: il telefono non lo
misura, e un sensore si collega solo in una build propria (seguiti in
`tasks/TASK-169.md`). Sotto il banner della svolta restano le due
etichette piccole di TASK-164: «42% drawn» e il punto cardinale («NE»).
Con un percorso la voce dice anche ogni km, come senza («1 kilometre.
Time: … Average pace: …»), dopo la svolta se cadono insieme, e dal secondo
km il confronto col km precedente (TASK-217: «Correre senza percorso»,
più giù).

**La freccia di direzione** (TASK-164; ridisegnata da TASK-431, ADR-0359,
variante «B» scelta dall'utente il 2026-11-10). Mentre si corre il
segnaposto sulla mappa è una freccia chiara e grande (42 punti), con un
bordo scuro per leggersi sul giallo, dentro un anello azzurro (`you`, pieno
al 22 %), girata dove si sta andando; su «Compass» e su «Map» (TASK-519) punta dove
punta il telefono e davanti ha il cono azzurro (sopra). Il riquadro della freccia lascia passare le dita: chi tocca
il cono sposta la mappa. La mappa resta col
nord in alto, o **girata come il disegno** quando il percorso è inclinato
(TASK-232, scelta dell'utente: chi corre vede la forma dritta come l'ha
scelta). La freccia segna sempre dove si va davvero: è girata con la
mappa. Il fatto e il da fare sono linee della mappa e girano con lei. La
freccia del nord c'è anche qui, sotto il riquadro della svolta, con gli
stessi due tocchi; la scelta vale fino alla fine della corsa. Su «Map» la direzione è quella della
bussola, anche da fermi, mentre la mappa non gira (TASK-519, aggiunta ad
ADR-0359); correndo con la bussola poco calibrata, o senza bussola, viene
dalla traccia degli ultimi 10 m. Su «Data» e in tasca la bussola è spenta.
A fine corsa torna il segnaposto.

**Il fatto e il da fare** (TASK-224, ADR-0186; chiesto dall'utente il
2026-10-03, stile approvato su un'anteprima). Mentre si corre un percorso,
la parte già corsa resta la linea gialla piena di sempre; la parte ancora
da fare è **gialla, tratteggiata e lampeggia**: 0,7 s accesa, 0,7 s
attenuata (opacità 0,3, mai spenta, così la strada si legge sempre), a
scatti e senza dissolvenza, così la mappa si ridisegna due volte ogni
1,4 s e non a ogni fotogramma (`routeAhead` nei token). Il taglio è dove il
navigatore mette chi corre (`alongM`), a passi di 5 m; dopo «You have
arrived» tutto il percorso è pieno, e a fine corsa torna intero.
- **Fermo**, sempre acceso: con «Pocket» (lo schermo nero, dove nessuno
  lo vede) e con «Riduci movimento» del telefono.
- **Con la penna alzata** si tagliano solo le lettere: i tratti a piedi fra
  una lettera e l'altra restano grigi, tratteggiati e fermi.
- **Con la bici a mano** i trattini scuri restano sopra, sia sul fatto sia
  sul da fare.

Ogni svolta si dice a voce 50 m prima («In 50 metres, turn left onto Via
Roma, then turn right onto the footpath»; in bici 100 m, «In bici» qui
sopra), con una vibrazione, nella lingua
della voce: in inglese finché non se ne sceglie un'altra («La voce della
corsa», sotto). Una via senza nome è «the footpath», «the
path», «the road»: mai un nome inventato. Se accanto corre una via con nome
(dedotta dall'API, ADR-0057), la si dice con «beside»: «Turn left onto the
footpath beside Via Roma», sul banner e a voce (ADR-0058). Oltre 40 m dal percorso per almeno
tre posizioni di fila e 8 secondi il banner diventa arancio, «Off the
route», e la voce lo dice una volta, con una vibrazione; il percorso non si
ricalcola. Il marciapiede opposto e un GPS che sbaglia per qualche secondo
non bastano, e una posizione con un errore dichiarato oltre 40 m non conta;
una via parallela sbagliata sì (ADR-0070). Dopo due posizioni di fila sul
percorso, «Back on the route». Alla fine, «You have arrived», alla seconda
posizione di fila entro 25 m dalla fine (TASK-253, ADR-0217): una sola, o
una con un errore dichiarato oltre 40 m, non basta, perché l'arrivo chiude
la registrazione. Dove il percorso ripassa dallo stesso punto entro 300 m
(un baffo, un incrocio) la posizione resta sul passaggio più vicino a dove
si era: andare avanti lungo il percorso costa un quarto di metro al metro,
andare indietro un metro al metro, e fra i punti del percorso entro 40 m
vince il più economico (ADR-0217). Dopo «Stop» e «Keep running», o dopo
l'app chiusa a metà corsa e riaperta (in pausa, TASK-272: «La corsa
interrotta si riapre in pausa», sotto), il navigatore riparte da dove la traccia era
arrivata, ripassando in silenzio le posizioni registrate: la prossima
svolta detta è quella davanti, le lettere già disegnate restano disegnate,
e «Head out on …» non si ripete. **Lo schermo resta acceso da solo per
tutta la corsa** (TASK-255, ADR-0219: scelta dell'utente del 2026-10-06),
con o senza la modalità tasca. **Nell'app costruita (non in Expo Go) la
corsa registra anche a telefono bloccato** o con un'altra app davanti
(il telefono bloccato a mano, una telefonata, «Music» che apre Spotify):
TASK-261, ADR-0225, con il solo permesso «While using». iOS mostra in
alto la pillola blu, che riporta a MuW; la linea, i metri, i km e la
pausa automatica vanno avanti come con l'app davanti, e la voce parla
solo se iOS la lascia parlare (a schermo bloccato no: un task suo). Se
iOS congela comunque l'app, il GPS si ferma con lei: tornata entro **10
minuti** la linea continua con un tratto dritto e quel tempo conta
(TASK-304, ADR-0264: scelta dell'utente del 2026-10-26, «una foto mentre
corre»; prima erano 60 secondi); oltre, quel tempo è una pausa e la linea
riparte da dove si è, senza riga dritta. In Expo Go (e su Android) il GPS
si ferma ogni volta che l'app va in secondo piano, con la stessa regola
dei 10 minuti. Mentre la corsa è in background la mappa non c'è, così
MuW chiede meno al telefono e iOS la chiude meno volentieri; al rientro
torna com'era, con percorso e traccia. Il file della corsa si scrive
appena l'app va dietro, e a ogni posizione finché ci resta. La finestra del permesso di
posizione ha un testo suo nelle cinque lingue, nella lingua del telefono.
La posizione non esce dal telefono.

**La voce della corsa** (TASK-209, ADR-0171; chiesto dall'utente il
2026-10-03: «scegliere la voce e la lingua della voce»). In «Data», sotto
«Auto-pause» e «Voice», una riga dice chi parla e in che lingua («English ·
Default», «Italiano · Alice»), con «›»; accanto, un tondo con il segno del
play, **«Listen»**, che dice una svolta d'esempio («In 50 metres, turn left
onto Via Roma», nella lingua scelta). Toccata la riga, dal basso sale un
foglio con due elenchi: **«Language»**, prima «App language» (con sotto la
lingua dell'app di adesso) e poi le cinque lingue, ognuna nel suo nome
(English, Deutsch, Italiano, Español, Français, l'ordine dell'utente); e
**«Voice»**, prima «Default» (la voce del telefono per quella lingua) e poi
le voci installate sul telefono per quella lingua, di ogni paese («Daniel»,
«en-GB · Enhanced»), per nome. Un tocco sceglie e resta; «Done» o un tocco
fuori chiude. Con «Voice» spenta la riga resta e si può cambiare, ma
«Listen» è spento e non parla nessuno.

- **Prima di ogni scelta** la voce segue la lingua dell'app (TASK-210),
  con la voce di sistema: oggi, in inglese, esattamente le frasi di prima
  (`en-US`). Scelta una lingua solo per la voce, lo schermo non cambia: il
  banner segue la lingua dell'app.
- **Ricordata sul telefono** (`voice.json` nei documenti, come lo sport):
  la lingua (o «App language») e una voce per ogni lingua, così tornando a
  una lingua torna la sua voce. Vale dalla frase successiva, anche a metà
  corsa.
- **Una voce sparita** dal telefono: parla la voce di sistema della stessa
  lingua, senza errore. **Una lingua senza nessuna voce** sul telefono: la
  voce parla inglese, e il foglio lo dice («This phone has no Français
  voice: the voice speaks English.»). Finché il telefono non ha detto
  quali voci ha, nessuna voce si chiede per nome (iOS, per una voce che
  non trova, non dice niente); lo si aspetta al massimo 3 secondi, e se
  non risponde il foglio ha solo «Default», con «This phone did not list
  its voices: its own voice speaks.» (nel simulatore iOS 27 l'elenco è
  arrivato dopo minuti: riaprendo il foglio le voci compaiono).
- **Cosa dice**, in ogni lingua: le svolte con la distanza e il «poi», la
  partenza, le vie senza nome per tipo (mai un nome inventato; i nomi
  delle vie mai tradotti), «beside», fuori e di nuovo sul percorso,
  l'arrivo, la pausa da fermi e la ripresa, la penna alzata, ogni km con
  tempo e passo e il confronto col km precedente (TASK-217), la bici a mano (TASK-206), in bici i km ogni 10 con la velocità media e la penna alzata
  pedalando (TASK-216: tedesco, spagnolo e francese da confermare). Il
  numero uno detto a parole dove si accorda («Un chilometro», «un'ora»,
  «eine Minute»). Le frasi sono in `src/voice/`, una tabella per lingua;
  quelle in inglese sono le stesse di prima, parola per parola.
- **Dopo i primi 5 km**, una volta sola e subito dopo l'annuncio del
  quinto km, la voce incita: **«Daje, avanti tutta!»** (chiesto
  dall'utente il 2026-10-03). Nelle altre lingue: «Come on, full speed
  ahead!», «Los, volle Kraft voraus!», «¡Vamos, a toda máquina!», «Allez,
  en avant toute !».
- **Testi**: le frasi italiane sono **confermate dall'utente** (2026-10-03),
  e lo sono anche le spagnole, francesi e tedesche: l'utente le ha
  ascoltate e approvate lo stesso giorno. Lo stesso giorno ha confermato
  anche quelle della bici a mano (TASK-206) in tedesco, spagnolo e francese,
  con «Includes … walking the bike.», e i testi della penna alzata
  (TASK-198). Restano da confermare le frasi nuove della bici (TASK-216) in
  tedesco, spagnolo e francese, e quelle dei pezzi di una forma (TASK-223)
  in tedesco, spagnolo e francese (inglese e italiano confermati il
  2026-10-05). Quelle del confronto dei km (TASK-217), con «stessa
  velocità» in bici, sono **confermate dall'utente** il 2026-10-05 in tutte
  e cinque le lingue. Le parole del foglio («App
  language», «Language», «Voice», «Default», «Listen», «Done») sono in
  inglese come il resto dello schermo: le traduce TASK-210.

| | Italiano (confermato dall'utente il 2026-10-03) |
|---|---|
| Svolta | «Tra 50 metri, svolta a sinistra su Via Roma, poi svolta a destra sul sentiero» |
| Partenza | «Parti lungo Via Roma» |
| Accanto | «Svolta a sinistra sul percorso pedonale accanto a Via Rosmini» |
| Fuori, di nuovo, arrivo | «Sei fuori percorso. Torna sul percorso.» · «Di nuovo sul percorso.» · «Hai raggiunto l'arrivo.» |
| Dove riprende, una volta dopo «fuori» (TASK-303, ADR-0263; testi da approvare) | «Il percorso riprende a 120 metri verso nord-est.»; in miglia «… a 400 piedi …» |
| Pausa, ripresa | «In pausa.» · «Si riparte.» |
| Penna alzata | «Lettera finita. Cammina fino alla A: il disegno è in pausa.» · «Giù la penna: disegna la A.» |
| Km | «Un chilometro. Tempo: 5 minuti e 42 secondi. Passo medio: 5 minuti e 42 secondi al chilometro.» |
| Dopo 5 km | «5 chilometri. Tempo: 25 minuti. Passo medio: 5 minuti al chilometro. Daje, avanti tutta!» |
| Bici a mano (TASK-206) | «Tra 100 metri, scendi e porta la bici a mano per 200 metri.» · «Risali in bici.» |
| Penna alzata in bici (TASK-216) | «Lettera finita. Pedala fino alla U: il disegno è in pausa.» |
| Km in bici, ogni 10 (TASK-216) | «10 chilometri. Tempo: 25 minuti e 10 secondi. Velocità media: 24 chilometri orari.» |
| Km sull'acqua (TASK-251) | «Un chilometro. Tempo: 12 minuti. Passo medio: 6 minuti ogni 500 metri.» |

**Modalità tasca** (TASK-070, ADR-0066). Accanto a «Pause», «Pocket»: lo
schermo diventa nero, la luminosità va al minimo e resta acceso, e i tocchi
non fanno niente; voce, vibrazione e GPS vanno avanti come prima. Si esce
tenendo premuto lo schermo 2 secondi: in basso, fioca, «Hold for 2 seconds
to leave pocket mode», e «Keep holding…» mentre si preme. La prima volta
per avvio dell'app un avviso, «Pocket mode», con «Cancel» e «Go dark»: «The
screen goes dark but stays on, so directions go on. Do not lock the phone:
if you press the side button, directions stop. To come back, hold the
screen for 2 seconds.» La luminosità torna com'era all'uscita, all'arrivo
(che toglie anche il pulsante), con «Stop» e quando l'app esce dal primo
piano. Sotto lo schermo nero la mappa non riceve niente della corsa e
l'orologio dei numeri non scatta; uscendo la mappa riceve una volta i
punti che mancano e la posizione, e l'orologio si legge subito (TASK-496).
In vista, a ogni posizione vanno alla mappa solo i punti nuovi, e la mappa
segue chi corre in 250 ms.

**La traccia della corsa** (TASK-112, ADR-0091). Durante la navigazione
l'app tiene la linea di quello che si è corso: ogni posizione del GPS,
tranne quelle con errore oltre 40 m e quelle a meno di 5 m dalla
precedente, con distanza e durata. Anche in modalità tasca. La traccia sta
in un file nei documenti dell'app (`current-run.json`), insieme al percorso
pianificato: si scrive alla prima posizione, poi al più ogni 15 secondi, a
«Stop» e all'arrivo, e resta lì se l'app viene chiusa. Con l'app dietro
un'altra o il telefono bloccato ogni posizione tenuta si scrive subito
(TASK-304), ma solo lei: una riga in coda al diario `current-run.journal`,
accanto al file; il file intero si riscrive uscendo dal primo piano, a una
pausa, alla fine e ogni 300 righe, e la corsa riaperta è il file con il
diario dopo (TASK-496, aggiunta ad ADR-0264). Una corsa per volta:
«Start» sullo stesso percorso entro 30 minuti continua la traccia, un altro
percorso la sostituisce alla prima posizione. La traccia non esce dal
telefono: la usano i numeri della corsa e la schermata di fine corsa
(TASK-113). Da TASK-169 nel file ci sono anche le pause (da quando a
quando, e se sono venute da sole), scritte subito, la quota di ogni
posizione quando il telefono la dà, e il segno sulla prima posizione dopo
una pausa; la durata è il tempo senza le pause. Un file di prima si legge
come sempre. Da TASK-198 una pausa «penna» ha `pen: true`, e il file di
una parola a penna alzata ha anche i `walks` del percorso, per il
punteggio; quello di ogni altro percorso è come prima. Da TASK-272 il file
tiene anche quello che serve alla voce, quando il percorso ce l'ha: le
indicazioni (`directions`), la parola (`word`) e i tratti con la bici a
mano (`on_foot`).

**La corsa interrotta si riapre in pausa** (TASK-272, ADR-0240; scelta
dell'utente del 2026-10-10). Se l'app si chiude durante la corsa (chiusa a
mano, o fermata da iOS), riaprendo MuW entro **2 ore** dall'ultima
posizione si apre la schermata della corsa, **in pausa**: lo stesso
percorso sulla mappa, con la parte corsa e la prossima svolta, i numeri
della traccia fin lì, «Paused», «Resume» e «Stop» da tenere premuto.
Niente conto alla rovescia e niente «Head out on …». Il tempo con l'app
chiusa, e quello in pausa dopo, è una pausa: non conta nella durata, e la
prima posizione dopo «Resume» non si unisce alla linea di prima; se nel
frattempo si è andati avanti, il navigatore ritrova chi corre più avanti
sul percorso (TASK-270). Chiusa durante una pausa della penna, fra due
lettere, la lettera dopo la chiude da sé come sempre. «Stop» tenuto apre
la fine della corsa come sempre, e poi si torna alla prima schermata. Una
corsa interrotta da più di 2 ore apre invece la sua fine, da salvare o da
lasciare, come prima. Nessun testo nuovo. Lo stesso per la corsa senza
percorso («Correre senza percorso», sotto). **Da TASK-304** (ADR-0264,
scelta dell'utente del 2026-10-26): riaperta entro **10 minuti**
dall'ultima posizione (iOS ha chiuso MuW dietro la fotocamera) la corsa
non è in pausa ma va avanti da sola: la prima posizione si unisce alla
linea con un tratto dritto e il tempo con l'app chiusa conta, come
un'assenza breve; la pausa da fermi conta da quando si è tornati. Chiusa
mentre si stava fermi, il primo passo la fa ripartire. Oltre 10 minuti,
in pausa come sopra.

**Fuori percorso, e il rientro più avanti** (TASK-303, ADR-0263; dalla
prova sul campo dell'utente a Trento del 2026-10-25). Chi esce dal
percorso, per una strada chiusa o per un'altra via, vede dove riprende: sulla
mappa una **linea a puntini** dalla sua posizione al punto del percorso più
vicino in linea d'aria, più avanti di dove è uscito; nel banner «Off the
route», la distanza col punto cardinale («120 m NE») e «Follow the dotted
line back to the route.»; a voce, una volta, dopo «Sei fuori percorso. Torna
sul percorso.», «Il percorso riprende a 120 metri verso nord-est.». Linea e
banner si aggiornano a ogni posizione. Rientrando più avanti, dopo 20 m nel
verso del percorso, la voce dice «Di nuovo sul percorso» e riprende dalla
svolta successiva: quelle del tratto saltato non si dicono. Attraversare il
percorso di traverso non è rientrare. Su una forma che ripassa la stessa
strada più avanti, il punto e il rientro restano nel tratto appena lasciato
(fino a 300 m più 2 m per ogni metro corso fuori), non su un giro dopo. La
distanza e il tempo della deviazione contano nella corsa. Lo stesso in bici
e in canoa. Testi in inglese e italiano qui sopra, le altre tre lingue in
`src/voice/` e `src/i18n/`, **da approvare dall'utente**.

**La strada per tornare, sulle vie** (TASK-314 parte B, ADR-0274). Fuori
percorso, a piedi o in bici, l'app chiede al motore la strada per tornarci
sulle vie: prima al telefono, poi al server; con il telefono bloccato
subito al server. Quando c'è:

- **Mappa**: i puntini vanno dal runner lungo le vie fino al percorso, al
  posto della linea dritta.
- **Banner**: sotto «Off the route», la prossima svolta della strada come
  quella del percorso (freccia, metri, «Turn right onto Via Est», «Then …»).
- **Voce**: appena trovata, la sua prossima svolta con i metri («In 30
  metres, turn right onto Via Est»); poi ogni svolta a 50 m, come sul
  percorso; a schermo bloccato anche nella notifica.

La strada resta finché il runner ci sta sopra. Se la lascia, se ne chiede
un'altra, al più ogni 15 s; una nuova si dice subito al più una volta al
minuto. Senza strada (offline, server vecchio, troppe richieste, nessuna
strada) resta tutto come sopra. Il rientro lo decidono sempre le
posizioni. Nessun testo nuovo nell'app; la Privacy dice che la posizione
esatta e il tratto davanti vanno al server per questo, e non si tengono.

**Con le miglia** (TASK-182 parte C, ADR-0149 «aggiornamento (parte C)»;
scelta dell'utente del 2026-10-03, «come fa Strava»). Con «Miles» in
«Settings» la corsa si mostra e si dice in miglia, subito, anche a corsa
iniziata; con «Kilometres» ogni scritta e ogni frase è quella di prima.

- **Il banner della svolta**: la distanza in piedi, ai cinquanta («350
  ft», mai «0 ft»), e da 1000 piedi in miglia con un decimale («0.6 mi»).
- **I numeri** (sotto la mappa, in pausa e su «Data»): la distanza in
  miglia con due decimali e «mi» accanto («2.30 mi»; su «Data», sotto il
  numero grande, «miles»); «Pace now» e «Avg pace» in «/mi» («8:03 /mi»);
  al posto di «Last km», **«Last mi»**, l'ultimo miglio intero; lungo un
  percorso «2.0 mi to go», sotto i 1000 piedi «400 ft to go». «Elev.
  gain» resta in metri e «Calories» in kcal.
- **I parziali di «Data»** sono un miglio ciascuno: la colonna «Mi» al
  posto di «Km», una riga per ogni miglio intero con il suo passo e il
  cambio sul miglio prima («Mile 2: 9:39, +1:37» per chi ascolta lo
  schermo); prima del primo miglio «Your first mile will show here.». Li
  calcola il telefono dalla traccia, che resta in metri: quello che avanza
  dopo l'ultimo miglio intero non è una riga, le pause sono escluse come
  nei km.
- **In bici** la velocità è in **mph** («Speed now», «Avg speed», «Last
  mi»: «12.4 mph»), e i parziali dicono la velocità di ogni miglio («Mile
  2: 12.4 mph, -2.5»).
- **La voce** dice ogni miglio al posto di ogni km, con il tempo e il
  passo medio al miglio, e dal secondo il confronto col miglio prima
  (stesse soglie: entro 2 secondi, compresi, è lo stesso passo).
  L'incitamento arriva dopo il **terzo miglio** (4,8 km: il più vicino ai
  5 km). In bici la voce parla **ogni 5 miglia** (8 km) al posto di ogni
  10 km, con la velocità media in miglia orarie intere, e dal decimo
  confronta le ultime 5 con le 5 prima, senza numeri (entro 0,5 km/h,
  compresi, è la stessa velocità). **Le svolte e i tratti con la bici a
  mano si dicono in piedi**, ai cinquanta: i punti in cui la voce parla
  restano quelli di prima (50 m a piedi, 100 m in bici), cambiano solo le
  parole («In 150 feet…», «In 350 feet…»). Le frasi della penna, della
  pausa, del fuori percorso e dell'arrivo non hanno distanze: restano
  quelle. «Listen», sotto «Voice», fa sentire la svolta in piedi.
- Se l'unità cambia a corsa iniziata, la voce non ridice quello che è già
  passato: dice il prossimo miglio (o km) intero.

Le frasi nuove, in inglese e in italiano (**scritte dall'agente, da
confermare con l'utente**; tedesco, spagnolo e francese in
`src/voice/{de,es,fr}.ts`, anche quelle da confermare):

| Caso | Inglese | Italiano |
|---|---|---|
| ogni miglio | «1 mile. Time: 8 minutes 3 seconds. Average pace: 8 minutes 3 seconds per mile.» / «2 miles. …» | «Un miglio. Tempo: 8 minuti e 3 secondi. Passo medio: 8 minuti e 3 secondi al miglio.» / «2 miglia. …» |
| miglio più veloce | «12 seconds faster than the last mile.» | «Questo miglio: 12 secondi meglio del precedente.» |
| miglio più lento | «8 seconds slower than the last mile.» | «Questo miglio: 8 secondi peggio del precedente.» |
| stesso passo | «Same pace as the last mile.» | «Stesso passo del miglio precedente.» |
| bici, ogni 5 miglia | «5 miles. Time: 20 minutes. Average speed: 15 miles per hour.» | «5 miglia. Tempo: 20 minuti. Velocità media: 15 miglia orarie.» |
| bici, più veloce | «The last 5 miles were faster than the 5 before.» | «Ultime 5 miglia più veloci delle 5 precedenti.» |
| bici, più lento | «The last 5 miles were slower than the 5 before.» | «Ultime 5 miglia più lente delle 5 precedenti.» |
| bici, stessa velocità | «The last 5 miles were at the same speed as the 5 before.» | «Ultime 5 miglia alla stessa velocità delle 5 precedenti.» |
| una svolta | «In 150 feet, turn left onto Via Roma» | «Tra 150 piedi, svolta a sinistra su Via Roma» |
| la bici a mano | «In 350 feet, get off and walk the bike for 650 feet.» | «Tra 350 piedi, scendi e porta la bici a mano per 650 piedi.» |

## La fine della corsa

«Stop» tenuto premuto, dalla pausa (TASK-169), o «Finish» all'arrivo,
chiude la corsa e apre la schermata di fine corsa (TASK-113, ADR-0093), se
la traccia ha almeno due posizioni; se no si torna al risultato come
prima. Sulla mappa il percorso giallo e, sopra, più sottile e chiara
(`track` nei token), la linea di quello che si è corso. In alto «Your run»
con la legenda «Yellow: the route. White: what you ran.». Sotto, una
riga sola: «4.0 km · 32 min», distanza e durata della corsa. **Niente
punteggio** (TASK-241 parte E, ADR-0207, scelta dell'utente: «solo km e
tempo»): l'app non lo mostra e a fine corsa **non chiede più `POST
/track-scores`**, quindi non ci sono né un'attesa né «Try again». Il
punteggio lo calcola ancora l'API da sé per le corse salvate, e non si
vede da nessuna parte.
Con le miglia (TASK-182 parte C) la riga dice la distanza in miglia: «2.5
mi · 32 min» (sotto i 1000 piedi, in piedi); quello che «Save» tiene resta
in metri.

Con una parola a penna alzata (TASK-198) la mappa ha i tratti a piedi
tratteggiati. Con «Save» le pause «penna» vanno in «My
activities» con le altre, come pause di chi corre (`auto: false`), e da
TASK-199 con `pen: true` e i `walks` del percorso: il punteggio che l'API
di «My activities» calcola da sé è delle sole lettere, come qui, e la
corsa riaperta da lì ha i tratti a piedi tratteggiati («My activities»).
Il GPX per Strava (TASK-187) apre un segmento nuovo a ogni pausa: Strava
mostra le lettere unite da linee dritte sulla base.

- **«Remember to stretch»** prima di tutto (TASK-285 parte A, ADR-0247;
  chiesto dall'utente il 2026-10-13): appena la corsa finisce, con o
  senza percorso, al posto della scheda c'è il promemoria con **«Skip»**
  e **«Stretch»**, e la voce lo dice una volta nella sua lingua («Remember
  to stretch.»; niente con «Voice» spento). «Skip» mostra la scheda di
  sotto com'è; «Stretch» apre gli esercizi (parte B; finché non c'è,
  chiude come «Skip»). Nessuno dei due è giallo. Non si chiede per uno
  «Stop» prima della prima posizione né per la corsa riaperta dopo due
  ore (TASK-272).
- **Lo stretching** (TASK-285 parte B, ADR-0247; chiesto dall'utente il
  2026-10-13, «come sull'app bEND»): «Stretch» apre una schermata a tutto
  schermo, sopra «Your run», con cinque esercizi uno dopo l'altro:
  quadricipite, posteriore della coscia, polpaccio, flessori dell'anca,
  gluteo (`src/stretch/exercises.ts`). In alto «1 of 5», il nome
  («Quad stretch») e una riga su come si fa; al centro una **figura
  stilizzata** vista di lato, fatta di segmenti sottili come il cuore
  dell'avvio, che dalla posizione in piedi entra in quella dell'esercizio
  in 0,8 s e la tiene; sotto il conto alla rovescia («0:20»), una barra
  gialla che si svuota, **«Pause»/«Resume»** e **«Skip»** (**«Done»**
  nell'ultimo), e in fondo, piccolo, «Stop if it hurts.». Ogni esercizio
  si tiene **20 s per lato**: a metà un suono breve
  (`assets/stretch/ding.wav`, nostro), «Left side» al posto di «Right
  side», la figura si rialza, si gira e torna giù; finito il lato
  sinistro, il suono e l'esercizio seguente da sé. In tutto 3 min 20 s.
  «Skip» e «Done» portano a «Your run» com'è, con «Save» e «Discard»;
  anche la fine del quinto. Lo schermo resta acceso. Al lettore di
  schermo: il nome dell'esercizio a ogni cambio, «Switch sides», e i
  secondi che restano ogni dieci; la figura non è un elemento. Nessuna
  dipendenza nuova; disegni, nomi e testi sono nostri, non di bEND.
  Uscendo dall'app (una telefonata, un'altra app, il telefono bloccato)
  la schermata va in pausa e il tempo fuori è una pausa della sessione;
  tornando aspetta «Resume» (TASK-535 C). Tick e campanella, anche quella
  del recupero in palestra, si sentono col tasto silenzioso, mescolati
  alla musica senza abbassarla; durante una corsa tacciono.
- **La home dello stretching** (TASK-520 parti D1, D2 e G, ADR-0415; schizzo
  approvato dall'utente il 2026-11-27): in «Draw», con lo sport
  «Stretching», al posto delle tre routine di prima
  (`src/stretch/StretchHome.tsx`). Dall'alto:
  - **«This week»**, solo con un account: i sette giorni da lunedì, quelli
    con una sessione di stretching pieni e con la spunta, oggi col bordo
    chiaro, e «3 sessions · 24 min». Letto dal calendario delle attività
    (`GET /me/activity-calendar`); se l'API non risponde non si mostra.
  - **«Today»**: una scheda con la routine di questo momento, la figura
    che fa il primo esercizio dentro due anelli che pulsano piano, tre
    etichette (minuti, esercizi, «Gentle» o «Intense»), il pulsante giallo
    **«Start»** e sotto «See the N exercises», che apre la pagina della
    categoria. Cosa propone: l'«After» di uno sport finito nelle ultime tre
    ore («After your activity today»); «Bedtime» dalle 21 alle 4; «Morning»
    dalle 4 alle 10; «Desk break» nei giorni feriali fino alle 18;
    altrimenti «Full body». Il giallo sta solo su «Start».
  - **Le scorciatoie ai gruppi** (parte G, 2026-12-02; posto scelto
    dall'utente: sotto «Today»): una fila di cinque pastiglie che scorre di
    lato, Body · Moments · Sports · Intimacy · More, ognuna col pallino del
    colore del suo gruppo e il suo nome. Un tocco fa scorrere la pagina di
    «Draw» fino al titolo di quel gruppo; con «Reduce Motion» ci va subito.
    L'ultimo gruppo, «More», si ferma alla fine della pagina.
  - **I cinque gruppi**, ognuno col suo colore (`color.stretch`) nel titolo
    e in un alone dietro la figura: **Body** («12 areas») e **More**
    («Goals and gentle starts») a tre colonne; **Moments** («7 moments») in
    una fila che scorre di lato; **Sports** («Before and after») a due
    colonne, una tessera per sport; **Intimacy** una scheda larga. Ogni
    tessera ha la figura in una posa tipica, il nome e le durate («3 · 5 ·
    10 min», «3–20 min» quando sono più di tre) o «Before · After»; i
    momenti e gli sport hanno anche un'icona Lucide nell'angolo (i «Racket
    sports» no: Lucide non ha una racchetta). L'icona e il colore non sono
    mai l'unico segno: ogni tessera ha il suo nome.
  - in fondo «Stop if it hurts.».
  Le parti entrano una dopo l'altra; con «Reduce Motion» ci sono subito e
  gli anelli stanno fermi. Tra «Today» e i gruppi c'è lo spazio per «My
  routines» di TASK-466 parte E.
- **La pagina di una categoria** (TASK-520 parte D1;
  `src/stretch/CategoryPage.tsx`): a tutto schermo, con ✕ in alto a destra
  e, in alto a sinistra, la pastiglia **«Export video»** (parte F, sotto).
  Il nome; per uno sport e per «Intimacy» l'interruttore **«Before» /
  «After»**; **«Length»** con le durate della categoria; **«Gentle» /
  «Intense»**; **«Standing only» / «Standing + floor»**. Una scelta che la
  categoria non ha con le altre fatte è spenta. Sotto, il riepilogo
  («5 min · 6 exercises», «Held stretches» o «Moving warm-up», una barra
  con la parte di tempo di ogni esercizio), poi gli esercizi numerati
  lungo una linea, ognuno col suo tempo («25 s», «25 s each side»). Nelle
  due categorie della schiena la riga «This is not medical advice. If your
  back hurts, see a doctor.». In fondo **«Start»**: ricorda la scelta per
  la prossima volta, chiude la pagina e apre la schermata dello stretching
  su quella routine; la sessione finita va in «My activities» come le
  altre, col nome della categoria.
- **La pagina di un esercizio** (TASK-520 parte E;
  `src/stretch/ExercisePage.tsx`): si apre toccando un esercizio nella
  lista di una categoria, a tutto schermo, con ✕ in alto a destra, ferma:
  la figura già nella posa e il tempo pieno, finché non si tocca ▶
  (TASK-535 B). Il nome; la figura che ripete l'esercizio dentro un **anello di 48
  puntini** del colore del gruppo, che si spengono coi secondi (l'ultimo
  acceso è più grande); il tempo in grande con il tasto pausa («Pause» /
  «Play» al lettore di schermo); sotto, il lato («Right side», «Left
  side») e **«Breathe in» / «Breathe out»**, quattro secondi l'uno. Un
  movimento ha il suo ritmo e non ha la riga del respiro. A fine tempo
  ricomincia, sull'altro lato se ne ha due. Poi tre riquadri — **Hold**
  (i secondi che ha nella routine da cui è stato aperto), **Sides**
  («Both» o «One»), **Position** («Standing», «Chair», «Floor») —,
  **«How to»** e **«Good for»**, con tutte le categorie che hanno
  quell'esercizio. In fondo il pulsante giallo **«Try it · 1 min»**: apre
  la schermata dello stretching su quel solo esercizio per un minuto
  (mezzo minuto per lato se ne ha due) e non salva nessuna sessione.
  L'anello è una decorazione: il tempo è scritto accanto e il lettore di
  schermo non trova i puntini.
- **Il video di una routine** (TASK-520 parte F, ADR-0415 aggiunta F;
  `src/stretch/routineVideo.ts`, `src/stretch/RoutineVideoButton.tsx`):
  nella pagina di una categoria la pastiglia **«Export video»**, piccola
  in fondo accanto a «Start», che resta il pulsante principale (TASK-535
  B; prima era in alto accanto alla ✕), fa un
  video verticale (1080 × 1920, 16–28 secondi, senza musica) della routine
  com'è scelta in quel momento e apre il foglio di condivisione del
  telefono. Mentre lo fa la pastiglia dice «Making the video… 42%» e non
  si può premere di nuovo; se non riesce, sopra la riga in fondo compare la riga del video
  della corsa («The video could not be made. Try again.», «This phone
  cannot make the video.», «This phone cannot open the share sheet.»).
  Il video: in apertura la figura in piedi vista di fronte, «Stretching ·
  5 min · 6 exercises» nel colore del gruppo e il nome della categoria;
  poi ogni esercizio una volta, tre secondi l'uno (meno quando sono
  tanti), con la figura che lo fa dentro un cerchio tenue del colore del
  gruppo, il suo tempo («35 s», «35 s each side») e il suo nome; in alto
  il logo MuW e una barra che si riempie, tagliata a ogni esercizio; in
  chiusura il logo MuW grande. Il quinto in basso resta vuoto, per i
  comandi di chi lo pubblica. Il video non entra nel Feed e non passa dal
  server. Nessun testo nuovo: sono quelli del video della corsa e dello
  stretching.
- **Senza rete o senza API** la schermata è la stessa: non chiede niente
  a nessuno.
- **«Keep running»**, dopo uno «Stop» e con il percorso ancora sullo
  schermo: torna alla navigazione, e la traccia continua (ADR-0091).
- **«Save & redo»** (TASK-451, ADR-0419; scelte e testi dell'utente del
  2026-11-27): nella stessa riga di «Share» e «Keep running» (la riga va a
  capo se non ci stanno), solo se la corsa ha lasciato il percorso:
  almeno **200 m** del percorso, prima del punto dove ci si è fermati,
  rimasti a più di **40 m** dalla traccia. Smettere prima della fine non
  conta. Solo per un percorso fatto da una forma del catalogo o da una
  parola (da «Draw», da «Explore», da un preferito), mai foto e disegni a
  mano, e solo negli sport su strade e sentieri (non canoa e nuoto). Con un
  account il tocco fa ciò che fa «Save» (modulo e visibilità come sono) e
  poi apre «Draw» con la stessa forma o parola, gli stessi km e la stessa
  partenza come posto scelto sulla mappa; se la corsa non si tiene, si
  resta qui. Senza account il pulsante si chiama **«Redo»** e la corsa
  lascia il telefono come con «Done». Al lettore di schermo: «Save the run
  and draw the same shape again» (senza account «Draw the same shape
  again»). Non è giallo. «Draw route» chiede il percorso al motore come
  sempre.
- **«Done»**: torna al risultato, o alla prima schermata se il percorso
  non c'è più, e la traccia si cancella dal file della corsa. «Done» c'è
  solo senza account.
- **Con un account, «Save» e «Discard»** al posto di «Done», sotto la
  scheda, larghi mezza riga l'uno (TASK-172, chiesto dall'utente il
  2026-10-02: prima di salvare, una schermata che lo chiede). **«Save»**
  mette la corsa in «My activities» (sopra) e torna dove tornava «Done»;
  la corsa lascia il file, e l'API la giudica da sé. **«Discard»**, in rosso, chiede prima sulla scheda stessa:
  «Discard this run? It will not be saved.», con «Keep it» e «Discard
  run»; poi la corsa sparisce dal telefono e non va da nessuna parte.
  Finché non si tocca né l'uno né l'altro niente è salvato; «Keep running»
  resta nella scheda. Se il telefono non riesce a scrivere la corsa: «This
  run could not be kept on the phone. Try again.», e si resta lì. Nessuno
  dei due è giallo.
- **Il logo dopo «Save»** (TASK-212, ADR-0174; chiesto dall'utente il
  2026-10-03): tenuta la corsa, sopra l'app sale il giallo `accent`
  dell'avvio con il logo intero, che cresce un poco; resta 1,1 s e si
  dissolve sulla schermata dove «Save» porta (in tutto 1,65 s). Un tocco
  lo chiude prima. Anche senza rete, con la corsa che aspetta sul telefono
  (scelta dell'utente); mai se il telefono non tiene la corsa, né a
  «Discard». Al lettore di schermo: «Saved to My activities». Sta in
  `src/intro/SavedLogo.tsx`, in `Root` sotto l'animazione d'avvio.
- **Il modulo del disegno, come su Strava** (TASK-117, ADR-0159,
  ADR-0166; TASK-208, ADR-0170; le scelte dell'utente del 2026-10-03 e le
  sei proposte confermate il 2026-10-06), sopra Strava, solo con un
  account, in un riquadro che scorre (al più metà schermo, così la mappa e
  «Save» restano in vista). Nell'ordine scelto dall'utente:
  1. **le foto**: «Add photo» chiede «Choose a picture» o «Take a photo»
     («Cancel» chiude), fino a tre, ognuna con la sua «×»; il telefono le
     riduce a 1080 px sul lato lungo (JPEG, senza EXIF) e le tiene con la
     corsa. Fotocamera negata: la riga rossa di sempre e «Open Settings»;
  2. **«Title»** («Give it a name», al più 60 caratteri): **un solo
     campo** (scelta dell'utente) che dà il nome al disegno e, con «Send to
     Strava» acceso, alla corsa su Strava;
  3. **«How did it go?»**: la descrizione, vuota, su più righe, al più 500
     caratteri; va anche su Strava, mai filtrata (scelta dell'utente);
  4. **«Tag people»**: le persone taggate in pillole, con la «×»; il tasto
     apre un foglio dal basso con la ricerca per nome di «Find friends»
     (TASK-215): un nome toccato lo tagga e chiude il foglio. Al più 10;
  5. **«Activity»**: «Run», «Bike», «Paddle», **scelta in partenza dallo
     sport di «Settings»**; va anche a Strava come tipo (`Run`, `Ride`,
     `StandUpPaddling`); non cambia il punteggio;
  6. **«Who can see it»**: «Everyone», «Followers», «Only me». **Parte da
     «Only me» finché l'account non salva un'altra scelta, poi dall'ultima
     salvata** (scelta dell'utente, ADR-0304; una per account, sul telefono;
     le attività da file partono sempre da «Only me» e non la cambiano). Se
     parte da «Everyone» o «Followers», le parole della scelta stanno anche
     sopra «Save», perché il modulo scorre; sotto,
     con «Everyone», «Every member sees it in your profile, without the
     first and last 200 m.», con «Followers» «Your followers see it in
     your profile, without the first and last 200 m.»; con «Only me» e
     delle foto, «Photos of a run only you can see stay on this phone.
     Delete the app or change phone and they are gone.» (ADR-0170, punto
     7: le foto delle corse private sono del telefono).

  Con **«Save»** la corsa va all'API e, appena l'API l'ha, la scelta
  intera (`PUT /me/activities/{key}/drawing`) e poi le foto, **solo con
  «Everyone» o «Followers»**; con niente di scelto (né titolo, né
  descrizione, né tag, corsa a piedi, «Only me») non va niente in più, e
  le foto restano sul telefono. Il disegno va **prima di Strava**, che ne
  prende descrizione e tipo. Senza rete aspettano con la corsa e partono
  dopo di lei; un'API che rifiuta di pubblicare una corsa troppo corta
  tiene il resto della scelta, per il solo proprietario. Cambiare idea
  dopo si fa dalla corsa in «My activities», con lo stesso modulo.
- **«Send to Strava»** (TASK-187, ADR-0156), sopra «Save» e «Discard», solo
  se l'API ha Strava (`GET /me/strava` dice `available`; un'API senza
  Strava, o più vecchia, e niente si vede). Atleta non collegato:
  **«Connect with Strava»**, il pulsante ufficiale di Strava così com'è
  (TASK-218, ADR-0181: l'immagine arancione del suo pacchetto, 237 × 48
  pt, scritta in inglese in ogni lingua; VoiceOver lo legge nella lingua
  dell'app), e sotto «Connect Strava, and Save sends your runs there
  too.»; il tocco apre la pagina di Strava nel browser (o nell'app
  Strava), e tornati in Sgrava la riga si aggiorna da sola. Mentre si apre
  il pulsante resta uguale e accanto gira una rotellina.
  Collegato: l'interruttore **«Send to Strava»**, acceso la prima volta e
  poi come lo si è lasciato (scelta dell'utente, sul telefono, in
  `strava.json`), con sotto le parole il logo ufficiale **«Compatible
  with Strava»**, bianco, alto 16 pt (TASK-218; VoiceOver legge solo
  l'interruttore); acceso, sotto, «To Ada Lovelace's Strava, with Save.».
  Il nome su Strava è il **«Title»** sopra (TASK-117: prima era un campo
  «Name on Strava» suo): vuoto, l'API dà «Heart in Trento», o per una
  corsa libera il nome di Strava. Con l'interruttore acceso **«Save»**
  salva la corsa e poi la manda a Strava, con il titolo scritto (scelta
  dell'utente: modificabile prima di «Save»); spento, o con «Discard», a
  Strava non va niente. Senza rete la
  corsa aspetta sul telefono con la sua scelta, va all'API e poi a Strava
  alla prossima apertura con la rete, una volta sola (sotto, «Cosa esce dal
  telefono»).
- **Senza account**, sotto la scheda, la riga «Sign up or log in to keep
  your runs and share them as drawings.» (TASK-117), che porta alla quarta
  pagina, il profilo (TASK-278 parte B).

Niente nella scheda è giallo: il giallo resta del percorso e dell'azione
principale.

### Il sonno della notte prima: «Sleep last night» (TASK-467 parte B2, ADR-0379 e ADR-0380)

**Spento in ogni build di oggi** (`SLEEP_POSTS_ON = false` in
`health/sleepModules.ts`, e nessun lettore di Salute): si accende con la
parte C, dopo la build nativa che viene dopo la 1.1.0, la frase della
privacy e la scheda «App Privacy». Quello che segue è com'è quando è
acceso. Testi approvati dall'utente l'11 novembre 2026.

- **A fine attività**, sotto «Save to Apple Health» e in vista sopra
  «Save» (`health/SleepRunEnd.tsx`): l'interruttore **«Sleep last night»**,
  la riga «82 · Very good · 7 h 40 min» (punteggio di MuW, una delle cinque
  parole, ore dormite) e, finché è acceso, «Shown in this post. Turn it off
  to keep it to yourself.». **Parte acceso** (scelta dell'utente,
  `SLEEP_SHOWN_DEFAULT`). Compare solo se: l'utente ha detto sì a leggere
  il sonno (dalla scheda «Sleep» del profilo, parte B3: qui il permesso non
  si chiede mai), c'è una notte, e il post lo vedono altri («Everyone» o
  «Followers»): con «Only me» non c'è niente da mostrare a nessuno e la
  riga non compare. Mai per un'attività aggiunta da un file. Senza notte
  non compare niente (la frase «No sleep data…» è della scheda del
  profilo).
- **Quale notte**: quella da cui ci si è svegliati il giorno dell'attività
  (i campioni dalle 18 della sera prima alle 18 di quel giorno, fino
  all'inizio dell'attività); per un'attività prima delle 6 senza aver
  ancora dormito, quella del giorno prima. Un pisolino non è la notte.
- **Nel Feed** (`health/SleepLine.tsx`), una riga sotto i numeri del post:
  «Sleep score 82 · Very good · 7 h 40 min». **Nella pagina del post**
  (`health/SleepCard.tsx`), una scheda dopo quelle della corsa: «Sleep
  score», «82 · Very good», «7 h 40 min», le fasi «Awake», «REM», «Light»
  (il «Core» di Salute), «Deep» quando un orologio le ha dette, e sotto
  «Worked out by MuW from Apple Health data. It can differ from the score
  in the Health app.». Mai l'ora in cui si è andati a letto o ci si è
  svegliati, mai la data della notte, mai un consiglio; non si chiama mai
  «di Apple».
- **Dopo la pubblicazione**, nelle impostazioni del proprio post («Post
  settings», `health/SleepPostSwitch.tsx`): lo stesso interruttore, che va
  all'API subito (non aspetta «Save»); la scheda e la riga seguono
  all'istante.
- **Anche a fine allenamento in palestra e a fine nuoto in vasca** (parte
  B2b, `gym/GymEnd.tsx` e `pool/PoolSwimEnd.tsx`): lo stesso interruttore,
  sotto il form del post e «Save to Apple Health», sopra «Save»; la notte è
  quella prima dell'inizio dell'allenamento o del nuoto. Stesse regole:
  parte acceso, solo con un post che altri vedono, mai una richiesta di
  permesso. Con la costante spenta le due schermate sono com'erano.

### La scheda Sleep del profilo (TASK-467 parte B3, ADR-0380)

**Spenta in ogni build di oggi**, come «Sleep last night»: stessa costante
(`SLEEP_POSTS_ON`), nessun lettore di Salute. Quello che segue è com'è
quando è accesa. Testi approvati dall'utente (11 e 12 novembre 2026).

- **Sul proprio «Profile»**, sotto il VO₂ max (`profile/OwnSleep.tsx`):
  - *prima del sì*: il pulsante **«Show my sleep from Apple Health»** e
    sotto «MuW works out a sleep score from your Apple Health sleep
    data.». Il tocco è il sì a leggere il sonno: apre il foglio del
    telefono, e da lì anche «Sleep last night» a fine attività legge la
    notte. È l'unico punto in cui il permesso si chiede;
  - *la notte*: «Sleep score» con accanto il giorno («12 Nov»), «82 · Very
    good», «7 h 40 min», le fasi «Awake», «REM», «Light», «Deep» quando un
    orologio le ha dette, e «Worked out by MuW from Apple Health data. It
    can differ from the score in the Health app.». La notte è quella da
    cui ci si è svegliati oggi, riletta dal telefono a ogni apertura del
    profilo. Senza: «No sleep data for last night in Apple Health.». Se
    il telefono non può leggere: «MuW can't read your sleep. Allow it in
    the Health app: your profile › Apps › MuW.»;
  - *chi la vede*: **«Only you see this»** e il pulsante **«Share»**. Il
    primo «Share» chiede «Share your sleep?» — «Your score, hours slept
    and sleep stages show on your profile, to everyone who can see it.»
    («Cancel» / «Share»), una volta sola per telefono. Condivisa: **«On
    your profile»** e **«Stop sharing»**, che toglie il sonno dal profilo
    al tocco, senza conferma;
  - *una notte più vecchia ancora sul profilo*: sotto quella di oggi, «On
    your profile · 11 Nov» con «Stop sharing». Ogni notte si condivide col
    suo «Share»: niente passa sul profilo da solo.
- **Sul profilo di un altro**, sotto il VO₂ max (`profile/UserSleep.tsx`):
  l'ultima notte che ha condiviso, nello stesso riquadro, col suo giorno;
  sola lettura. Una notte non condivisa per gli altri non esiste: nessun
  riquadro.
- Mai l'ora in cui si è andati a letto o ci si è svegliati, mai un
  consiglio; non si chiama mai «di Apple». Nessuna voce nel Feed: il post
  della notte da sola arriva con TASK-312 C.

### Il post del sonno nel Feed (TASK-467 parte E, ADR-0380 precisazione E)

**Spento in ogni build di oggi**, dalla stessa costante `SLEEP_POSTS_ON`:
spenta, l'app non dice `sleep` in `X-MuW-Reads` (`api/reads.ts`), quindi
il server non le manda nessun post del sonno e niente di qui si vede.
Acceso, la notte pubblicata da sola è un post come gli altri, senza corsa:

- **Nel Feed** (`feed/SleepFeedPost.tsx`): chi l'ha pubblicata e da
  quanto; dove una corsa ha la mappa, la notte (`feed/SleepPostCard.tsx`):
  «Sleep score», «82 · Very good», «7 h 40 min» e le fasi quando un
  orologio le ha dette; sotto, le azioni di ogni post **senza «Share»**
  (non ha linea né link, e non si manda in chat). Un tocco sulla notte
  apre la pagina, due sono il super like; «…» sul post di un altro.
- **La pagina del post** (`feed/SleepPostDetailPage.tsx`): autore e
  giorno, la notte con sotto «Worked out by MuW from Apple Health data. It
  can differ from the score in the Health app.», la barra di ogni post.
  Sul proprio, sotto la barra, **«Remove post»**: lo toglie dal Feed al
  tocco, senza conferma (si ripubblica dal «+»), e le schede rileggono.
- **Nella griglia di un profilo** (`feed/SleepTile.tsx`): al posto della
  linea il punteggio sopra «Sleep». Aperto da lì, sulla scheda del
  disegno c'è la notte al posto dei numeri della corsa; niente «Imported»,
  niente «Send to a friend», niente GPX.
- **Pubblicarlo**: la pagina «Sleep» (`feed/SleepPostPage.tsx`: la notte
  come sul profilo, «Everyone» / «Followers», «Publish», «Your score,
  hours slept and sleep stages go in the Feed.»; già pubblicata: «Already
  in the Feed» e «Remove post») si apre dalla voce **«Sleep»** del «+» del
  Feed (TASK-481), la quarta, dopo «From a file», con sotto «Last night's
  sleep score, from Apple Health». Si apre nello stesso foglio, sotto il
  titolo «Sleep» del foglio e con «‹» per tornare alla lista; «Publish»
  chiude il foglio e le schede del Feed rileggono. La voce c'è solo con
  l'interruttore acceso **e** un telefono che sa leggere il sonno: in
  nessuna build fino alla parte C.
- Mai l'ora in cui si è andati a letto o ci si è svegliati.

## Il post da condividere (TASK-231, ADR-0194; TASK-529, ADR-0425)

«Share» sta sulla scheda di fine corsa (con un percorso e senza) e sulla
scheda di una corsa in «My activities»; dal Feed, sui propri post, è
«Poster and video» nel foglietto «Share», e «Photo with track» apre lo
stesso editor su «Photo» (sui post degli altri solo «Photo» e «Sticker»,
TASK-529 B4). Apre a tutto schermo **un editor
solo** (TASK-529, direzione approvata dall'utente il 2026-12-02), senza
titolo:

- **In alto** la X («Close» per VoiceOver) e i formati a segmenti:
  «Poster» · «Photo» · «Sticker» · «Video». «Photo» e «Sticker» ci sono
  quando si può fare la foto con la traccia (TASK-525: un account e la
  linea); senza, solo «Poster» e «Video». All'apertura «Poster».
- **Al centro** l'anteprima grande del formato; **sotto** una riga di
  strumenti, un'icona a linea (Lucide) col nome, come Foto di Apple: un
  tocco apre il suo pannello piccolo sotto la riga, un altro tocco lo
  chiude, aprirne un altro chiude il primo. Lo strumento aperto, o un
  interruttore acceso, ha il nome chiaro su un tondo rialzato; gli altri
  sono più tenui. Mai nel giallo, che è del percorso.
- **In fondo** un solo pulsante giallo, «Share», per ogni formato: fa
  l'immagine o il video e apre il foglio di iOS (Instagram, «Save Image» o
  «Save Video», «Copy»). Mentre lavora dice «Making the picture…» o
  «Making the video… 42%». Errori: «This phone cannot open the share
  sheet.», «The picture could not be made. Try again.», «This phone cannot
  make the video.», «The video could not be made. Try again.». Strava è
  una riga sotto gli strumenti.
- **Palestra e piscina** condividono il loro riquadro da solo, senza
  formati né strumenti, con lo stesso «Share» (prima «Instagram»).

### «Poster»

- **Il post**: 9:16. Il cuore del logo su un quadrato giallo e «MuW», il
  titolo (quello del post scritto in «Edit post», o del percorso, o «luogo
  · forma»; dal Feed quello del post; nessuno a fine corsa) con sotto,
  piccolo, il giorno della corsa («Sat 21 Nov 2026»), il disegno della
  corsa **senza i primi e gli ultimi 200 m**, e in basso i numeri accesi,
  due per riga, l'etichetta piccola sopra il numero grande. Nella pagina
  attorno al post c'è un filo (`hairline`) che non entra nell'immagine.
  **Il punteggio non c'è** (TASK-241 parte C).
- **«Colour»**: due file di cerchi. «Background»: «Night», «Day» e sette
  colori stile Apple di `shareColour` (giallo MuW, arancione, rosa, viola,
  blu, azzurro, verde: niente bianco, perché «Day» è bianco). «Line»: gli
  otto colori (col bianco) e il nero. All'apertura sfondo giallo e linea
  nera, come prima. Ogni colore ha un tono vivo e uno scuro: la linea
  prende quello che regge sul fondo. Una linea sotto 3:1 su quel fondo
  ha il cerchio spento e non si sceglie («Not available on this
  background» per VoiceOver); cambiando il fondo, una linea che non regge
  più diventa nera o bianca. Le scritte sono nere o bianche, quella che
  si legge meglio sul fondo (almeno 4,5:1); il quadrato del logo resta
  giallo. I nomi dei cerchi per VoiceOver: «Yellow», «Orange», «Pink»,
  «Purple», «Blue», «Light blue», «Green», «White», «Black», «Night»,
  «Day».
- **«Line»**: «Thin», «Medium» (all'apertura, lo spessore di prima),
  «Thick», ognuno col suo campione.
- **«Numbers»**: una tessera per numero, col suo valore: «Distance»,
  «Time», «Pace» (non sotto i 100 m) e **«Climb»** (`↑ 84 m`) solo quando
  la corsa ha il dislivello, mai per piscina e palestra. All'apertura tutti
  accesi; spento, un numero sparisce dal post e dal testo per Strava.
- **«Title»**: un interruttore (acceso all'apertura) che toglie o rimette
  titolo e giorno.
- **«Emoji»**: 🔥 ❤️ 💪 🏃 🎉 😅 🥵 😎 ⚡ 🏆 ☀️ 🌧️. Un tocco mette l'emoji
  sul post, in un posto libero attorno al disegno; si trascina dove si
  vuole e un tocco la toglie («Drag the emoji to move them. Tap one to take
  it off.»). Al più cinque: «Up to 5 emoji: tap one on the post to take it
  off.». Con VoiceOver l'emoji è un pulsante con il suo nome, e il doppio
  tocco la toglie. Le emoji del poster vanno anche nel video.

### «Photo» e «Sticker» (TASK-525, ADR-0422; dentro l'editor da TASK-529 B2)

- **«Photo»**: una foto con sopra la linea, «@nome» del proprietario, i
  numeri scelti e il marchio MuW (9:16). Senza foto il riquadro ha
  «Choose a photo» e «Take a photo»; scelta la foto, sotto c'è «Drag the
  shape where you want it, then let go.». Un dito sposta la forma, due la
  ingrandiscono o la rimpiccioliscono (dalla metà a 1,6 volte), dentro il
  riquadro. Con VoiceOver la forma è un elemento solo, «Move the shape»,
  che dice la sua misura («100%»): su e giù la cambiano, le azioni
  «Bigger shape», «Smaller shape», «Move up», «Move down», «Move left»,
  «Move right» la muovono di un passo. Strumenti: «Colour» (solo «Line»:
  gli otto colori, giallo all'apertura), «Line» (i tre spessori), «Numbers»
  (distanza e tempo all'apertura, poi anche passo e salita), «Change
  photo». Errori della foto: «The camera is off for this app. Allow it in
  Settings, or choose a picture instead.», «This picture is too large.
  Choose a smaller one.», «Could not open the picture. Try again.».
  «Share» si tocca quando la foto è disegnata.
- **«Sticker»**: la sola linea con «@nome» e i numeri, su fondo
  trasparente (nella pagina su un fondo rialzato che non entra nel PNG).
  Sotto: «Tap Copy, then paste it on your photo in an Instagram Story.».
  Strumenti: «Colour», «Line», «Numbers», come sulla foto, con le stesse
  scelte.
- La foto non va mai al server; foto e sticker non si tengono col post.
  Passando da un formato all'altro la foto, i colori e la posizione
  restano finché la pagina è aperta.

### «Video» (TASK-295, TASK-351, TASK-408; strumenti da TASK-529 B3)

- **L'anteprima** è il video che si muove, con sotto il tempo («0:03 /
  0:12»). Mentre «Share» fa il video l'anteprima si ferma dov'è e riparte
  quando il video è pronto o annullato (TASK-538, scelta dell'utente del
  2026-12-04). «Share» fa un video di 12 s, 9:16, della corsa **sulla sua
  mappa** (ADR-0254, ADR-0303): la mappa dell'app nello stile scelto (con
  i nomi nella lingua dell'app) entra in dissolvenza col logo e il titolo;
  la linea si disegna da sola con la punta della penna mentre distanza e
  tempo salgono (le etichette in `font.label`, i numeri in `font.display`,
  su un velo che sale dal basso); alla fine il disegno intero, i numeri
  accesi e le emoji del post; in fondo, piccolo, «© OpenStreetMap
  contributors · OpenFreeMap». Le estremità restano fuori (200 m). Se la
  mappa non arriva entro 15 s il video esce sul giallo del post, senza
  avvisi. Nel «3D» la mappa è inclinata di 55° con le colline (Terrain
  Tiles, anche nel credito) e la linea posata sulle colline; la camera
  gira attorno alla corsa se il telefono ce la fa, altrimenti lo scatto
  si avvicina piano.
- **Gli strumenti** sono le scelte del vecchio foglio «Edit video»
  (TASK-408, tolto in TASK-529 B3), ognuna col suo pannello:
  - **«Colour»**: «Line colour», i cinque colori della linea del video
    (giallo all'apertura, azzurro, rosa, verde, bianco).
  - **«Style»**: «Style» con le tessere «2D», «Night» (all'apertura),
    «Day», «3D», alte come il video, col disegno nei colori dello stile;
    «Together» quando il post ha compagni di corsa (TASK-417); «Scenes»
    (apertura, il percorso, finale: accese, spente e spostabili, almeno una
    resta accesa); le scelte dell'apertura e della camera nel «3D»; «Ending»
    («Numbers», «Whole drawing», «Heart», «All three») col finale acceso.
  - **«Character»**: «No animal» (all'apertura), «My image» (la propria
    immagine, che resta sul telefono e parte solo nel video) e gli animali.
  - **«Music»** (TASK-301, ADR-0262): «None» (all'apertura) e dieci brani
    nostri, «Energy», «Chill», «Epic», «Sprint», «Rock», «Funk», «Sunny»,
    «Trap», «Retro», «Fiesta». Sotto: «Tap a track to hear it.». Un tocco
    su un brano lo suona da capo (12 s), «None» lo ferma; si ferma anche
    facendo il video e chiudendo la pagina. Il brano acceso va nel video,
    che con «None» resta muto.
  - **«Emoji»**: «Along the way» e «At the end», una fila di emoji
    ciascuna, nessuna all'apertura.
  Ogni scelta vale subito nell'anteprima; nessuna si tiene col post.

### Il resto della pagina

- **Strava**, sotto, solo se l'API ha Strava: «Connect with Strava» se
  l'atleta non è collegato; a fine corsa, prima di «Save»: «To send this
  post to Strava, save the run, then share it from «My activities».». Su
  una corsa salvata: «Send to Strava» manda la corsa con il testo del post
  (emoji e risultati accesi) in cima alla descrizione; poi «View on
  Strava». Una corsa già su Strava: «Update on Strava» (solo se il post ha
  qualcosa da dire) mette il testo del post in cima a quello che c'è là,
  poi «The activity on Strava has this post's text now.»; se Strava non lo
  lascia fare, «Strava did not let Sgrava change this activity. Change its
  text on Strava.»; e «View on Strava». Sotto, sempre: «Strava takes no
  pictures from other apps: keep this one in Photos with «Save Image» and
  add it there.» (TASK-231 B).
- **Il post resta sul server** (TASK-258, ADR-0222; scelte dell'utente):
  su una corsa salvata, quando il poster o il video è stato condiviso o
  la corsa è andata a Strava, l'app manda all'API gli emoji con la loro
  posizione, i numeri accesi (anche «climb», TASK-529 A0) e il titolo —
  mai l'immagine; foto e sticker non mandano niente. Colori, spessore,
  titolo sì/no e le scelte del video non si tengono. Niente
  cambia sullo schermo e niente si dice se non arriva. Riaprendo «Share»
  da «My activities» il post torna com'era: stessi emoji nelle stesse
  posizioni, stessi risultati accesi (un risultato che la corsa non ha
  più non compare). A fine corsa, prima di «Save», il post si condivide
  come prima e non resta.

## Sull'acqua: «Paddle» (TASK-191, ADR-0169)

Con «Paddle» scelto (in «Settings» o dal pulsante dello sport) i percorsi
sono forme disegnate **sull'acqua** di un lago o del mare, entro 1 km dalla
riva, con partenza e arrivo sulla riva (il motore: ADR-0154, ADR-0161;
l'API: ADR-0164). Con «Run» e «Bike» niente di quanto segue cambia.

- **«Draw»**: niente interruttore «Shape | Word | Image», solo le forme
  del catalogo, con la riga «On the water, a shape of the catalogue.» al
  suo posto: sull'acqua parole e foto non si disegnano. Una parola o una
  foto scelte prima restano lì, e tornano con un altro sport. Distanze da
  1 a 5 km (scelta dell'utente), anche col mezzo km («2,5»); il campo parte
  da **2 km**, dove le forme ci stanno anche al mare, 200 m oltre la riva,
  e torna a 2 km ogni volta che si sceglie «Paddle». La richiesta ha
  `activity: "paddling"`. Il pulsante della corsa libera dice «Paddle
  without a route».
- **«Another place»** (TASK-240, ADR-0204): la ricerca della partenza
  offre anche i laghi e le spiagge dell'elenco di «Explore» (`WATER_SPOTS`:
  211 laghi d'Italia, Lago di Garda, Lago di Como, Jesolo, Riccione e, dal
  TASK-245, altri 29 posti di mare), mai
  un lago preso da Photon o da Geoapify: solo di quelli il server ha
  l'acqua.
  - Il campo dice «Lake, beach, city or street».
  - I laghi compaiono **subito**, da 3 lettere, senza aspettare la rete, e
    stanno **sopra** le vie e i paesi trovati; al massimo tre
    (`SPOT_PLACES_SHOWN`), il più vicino alla posizione per primo. Un
    luogo trovato con lo stesso nome di un lago mostrato non si ripete.
    Con un lago mostrato non si dice «No place found».
  - Il testo si legge come un indirizzo (`findSpots` in
    `src/paddle/placeSpots.ts`): le parole che non sono nel nome di nessun
    lago si ignorano («Terme», «via», «spiaggia»); le parole comuni, quelle
    in più del 2% dei nomi («lago», «di», «del», «san»), non contano quando
    un'altra parola dice il lago. «lago di Levico Terme» trova «Lago di
    Levico», «spiaggia di Riccione» trova «Riccione». Con sole parole
    comuni devono esserci tutte nel nome, come in «Explore»: «lago» trova
    ogni lago, «via al lago» nessuno. **Solo l'ultima parola scritta vale
    come inizio di una parola del nome**, perché la si sta ancora
    scrivendo; quelle prima devono essere parole intere (TASK-245,
    ADR-0210): «via» da sola propone «Viareggio», «via Roma» no; «lago di
    lev» trova «Lago di Levico», «lev terme» niente. **Una parola comune
    scritta sceglie fra i nomi trovati** (TASK-245 parte B, ADR-0210,
    aggiornamento): se qualche nome trovato ha tutte le parole scritte
    che l'elenco conosce, restano solo quelli. «lago lev» propone solo
    «Lago di Levico», non «Sestri Levante»; «lev» da sola tutti e due;
    «lungomare di Viareggio» trova la sua spiaggia.
  - Scelto un lago, la partenza è il suo punto della riva più vicino alla
    posizione (un lago lungo ne ha molti), e la riga dice «Starting from
    Lago di Levico.».
  - Un lago piccolo, le cui forme stanno a 1,5 o 1 km (TASK-233), porta il
    campo della distanza a quella, se era più lunga (`distanceOnSpot`); un
    lago da 2 km e una via la lasciano com'è.
  - Le vie e i paesi restano quelli della ricerca di sempre: una partenza
    su un lungomare che non è nell'elenco funziona solo dove il server ha
    o riesce a scaricare l'acqua.
  - La regola delle parole, il mare (solo Jesolo e Riccione), la distanza
    sui laghi piccoli e il testo del campo sono **confermati dall'utente**
    il 2026-10-05 (`tasks/TASK-240.md`).
- **Il risultato**: «heart · on the water · target 2 km». Il percorso
  parte dalla riva, dove si arriva a piedi: se è a più di 50 m dalla
  partenza chiesta, il segnaposto ciano «Start here» la segna, come per una
  forma spostata. Niente tessere «A · B · C» né avvisi del motore (l'API
  non ne manda sull'acqua). La linea gialla sull'acqua (`color.map.water`)
  ha contrasto 11,5:1, più che su una strada principale (7,4:1); il ciano
  di «Start here» 9,6:1 (`src/theme/waterContrast.test.ts`): nessun token
  nuovo. Si vede poco, invece, dove finisce l'acqua: acqua e terra della
  mappa scura sono a 1,15:1.
- **«Start»** c'è anche senza indicazioni di svolta: sull'acqua non ce ne
  sono e l'app non le chiede (`/route-directions`), né per un percorso
  disegnato né per uno di «Explore» o dei preferiti. Si segue la linea:
  il banner dice «Follow the route to the end.», la barra e i km mancanti
  sono quelli della corsa, la voce dice solo i km.
- **Velocità e andatura** (TASK-251, ADR-0215; unità scelte dall'utente il
  2026-10-06: km/h e minuti ogni 500 m). Lungo un percorso sull'acqua, e
  senza percorso con «Paddle» in «Settings» («Paddle without a route»):
  sotto la mappa «Speed now» in km/h; su «Data» e in pausa «Speed now»,
  «Avg speed», «Time», poi «Avg /500 m» (l'andatura media, «5:37»: l'unità
  è nel nome, perché accanto al numero lo rimpiccioliva), «Last 500 m» (il
  tempo degli ultimi 500 m interi), e «Calories» (TASK-374). «Last km» ed
  «Elev. gain» non ci sono. I parziali sono **ogni 500 m**: «m · /500 m ·
  Change», le righe «500», «1000», … col loro tempo e la differenza dal
  precedente; prima, «Your first 500 metres will show here.» Con le miglia
  la distanza è in miglia e la velocità in mph; andatura e parziali restano
  ogni 500 m. La voce dice ogni km (con le miglia ogni miglio) col passo
  medio ogni 500 metri: «1 kilometre. Time: 12 minutes. Average pace: 6
  minutes per 500 metres.» · «Un chilometro. Tempo: 12 minuti. Passo
  medio: 6 minuti ogni 500 metri.»; il confronto col km prima è quello
  della corsa. Il post di fine uscita scrive l'andatura in `/500 m`. In
  italiano «Med. /500 m», «Ultimi 500 m», «I tuoi primi 500 metri
  appariranno qui.» (dell'agente, **da confermare**, come tedesco, spagnolo
  e francese). «My activities» mostra ancora il passo al km (parte B).
  `src/navigation/paddle.ts`.
  In bici senza percorso la velocità è quella di un percorso in bici
  (TASK-251 parte C, «Correre senza percorso»).
- **«Move the shape»** (TASK-238, ADR-0202; trascinare col dito è una
  scelta dell'utente del 2026-10-05): sotto «Start», quando il percorso
  disegnato è sull'acqua e la risposta dice dov'è la forma (`centre`; con
  un'API di prima il pulsante non c'è). Toccato, il pannello diventa «Move
  the shape», «Drag the shape where you want it, then let go.», «It stays
  on the water, off the shore, where it fits.» e «Cancel»; sulla mappa
  **un dito trascina il percorso invece della mappa** (due dita fanno lo
  zoom come sempre, e rimettono la forma dov'era). Al rilascio l'app
  richiede lo stesso percorso con `near`, il centro di prima più lo
  spostamento, e la stessa partenza: il posto lo decide il motore, il più
  vicino in cui la forma ci sta. Mentre il motore lavora la forma resta
  sulla mappa **dove il dito l'ha lasciata**, con la barra d'attesa sotto;
  poi arriva il percorso vero, con la sua partenza dalla riva. Se è finita
  a più di 80 m da dove è stata lasciata (`NOT_THERE_M`: sulla terra,
  troppo al largo, troppo vicina alla riva) una riga lo dice: «The shape
  does not fit there: this is the nearest place.». Si può spostare ancora,
  ogni volta da dov'è. Un dito che si muove meno di 8 px non sposta niente;
  «Cancel» lascia tutto com'era. Vale per il percorso di «Draw» e per gli
  esempi di «Explore» (qui sotto); i preferiti non si spostano (non hanno
  `centre`). Nella
  pagina della mappa sono i messaggi `setMove` e `moved`
  (`src/map/messages.ts`, `mapPage.ts`); la logica è in
  `src/paddle/shapeMove.ts` e `useMoveShape.ts`. Testi in cinque lingue.
- **«Move the shape» su un esempio di «Explore»** (TASK-244; che il
  percorso spostato resti di «Explore» è una scelta dell'utente del
  2026-10-05): nella scheda di un esempio sull'acqua aperto da «Explore»,
  sotto «Start», quando l'esempio dice dov'è la sua forma (i 32 che
  vengono con l'app, e quelli dei laghi chiesti al server da questo task
  in poi; uno tenuto sul telefono da prima no, finché non è ridisegnato).
  Stesso pannello, stesso dito sulla mappa, stessa riga se la forma non ci
  sta. Al rilascio l'app richiede **l'esempio com'era stato chiesto**
  (forma, distanza, la partenza del luogo) con `near`; mentre il motore
  lavora la forma resta dove il dito l'ha lasciata e la scheda dice
  «Drawing a 2 km heart…», senza «Start» né «Export GPX», con «Back to the
  list» che lascia perdere. Poi la scheda è **ancora quella di «Explore»**,
  con i km del percorso nuovo, «Start», «Move the shape» per spostarlo
  ancora, il GPX e il cuore dei preferiti. Se la richiesta fallisce torna
  il percorso di prima, con il perché in rosso. La lista tiene l'esempio
  com'era: riaperto, è al suo posto. Lo stesso esempio aperto dal «Feed»,
  un preferito e gli esempi della corsa non si spostano. La logica è in
  `src/paddle/useMoveExample.ts`; `exampleRoutes.ts` tiene `centre` e la
  richiesta di ogni esempio. Nessun testo nuovo.
- **L'avviso di sicurezza**, al **primo** «Start» sull'acqua su questo
  telefono (scelta dell'utente), a tutto schermo prima del conto alla
  rovescia: 🛶, «Before you paddle», quattro righe («Wear a life
  jacket.», «Check the weather and the wind before you go out.», «Follow
  the local rules: swimming areas, boat lanes, harbours. Sgrava does not
  know them.», «The route stays within 1 km of the shore. That does not
  make it safe or allowed.»), poi «I understand», giallo, che parte, e «Not
  now», che torna al percorso e lo richiederà al prossimo «Start». Il
  telefono lo ricorda in `paddle-notice.json`; uno che non può scrivere lo
  ricorda finché l'app è aperta.
- **Quando non va**, nelle parole dell'acqua: lontano dall'acqua «There is
  no lake or sea near this start. Start from the shore, within 2 km of the
  water.»; una forma troppo grande «This shape does not fit on the water
  here at this distance. It fits at about 2.5 km.» con «Try 2.5 km» (la
  distanza dell'API, per difetto al mezzo km); una che non ci sta fra 1 e
  5 km «This shape does not fit on the water here. Try a shorter distance,
  another shape, or another start:» con le forme. Senza i dati dell'acqua
  (Overpass che rifiuta) il testo è quello della mappa, «The map service
  is busy, so this area could not be loaded. Try again in a few minutes.»
  (TASK-471).
- **«Explore»** (scelta dell'utente; come la corsa dal TASK-233, ADR-0196):
  al posto di città, esempi di corsa e percorsi consigliati, la pagina «On
  the water», «Shapes to paddle, within 1 km of the shore», con il cuore di
  Sgrava in alto a destra e la sezione «LAKES AND SEA». Con «Miles»
  (TASK-182 parte B) le schede dicono «Heart · 1.2 mi» («Heart, 1.2 mi, on
  the water» per VoiceOver) e il lago «0.6 mi away»; «within 1 km of the
  shore» resta in km, come nell'avviso di sicurezza: è il limite del
  motore, e in miglia tonde non sarebbe vero. Senza acqua vicina: «…Start
  from the shore, within 1 mile of the water.» (il motore cerca entro 2
  km).
  - **«Near me»** è il primo della riga, con il segno della posizione, ed è
    **acceso da subito** quando c'è una partenza, come nella corsa. Mostra
    il luogo dell'elenco più vicino entro 30 km, con il nome e la distanza:
    «LAGO DI LEVICO · 1.2 KM AWAY». Più lontano di così disegna dalla
    partenza di «Draw», sotto «NEAR YOUR START», come prima. La partenza è
    quella di quando «Near me» si è acceso: se si sposta, le forme non si
    ridisegnano. Senza partenza: «Choose a start in Draw first: the shapes
    start from the shore nearest to it.».
  - **I luoghi da toccare**, in una riga che scorre: gli otto più vicini
    alla partenza dopo quello di «Near me»; senza partenza i quattro scelti
    a mano («Lago di Garda», «Lago di Como», «Jesolo», «Riccione») e la
    frase «Choose a lake or a beach: eight shapes on its water, from the
    shore.», senza chiedere niente.
  - **«Type a lake or a beach»**: da due lettere, fino a sei nomi che hanno
    ogni parola scritta all'inizio di una loro parola, senza badare agli
    accenti («lev», «ca selva»), il più vicino per primo, con la distanza.
    Un nome toccato è scelto e diventa il primo della riga. Niente:
    «No lake or beach matches “zzz”.». La ricerca è nel telefono.
  - **L'elenco** (`src/paddle/lakes.json`, scritto da `python -m
    shaperoute_api.lake_catalog`): i laghi di OpenStreetMap su cui una
    forma ci sta, ognuno con i punti della riva da cui partono gli esempi
    (uno ogni 4 km su una riva lunga: l'app prende il più vicino) e la
    distanza delle forme: **2 km, oppure 1,5 o 1 km su un lago piccolo**.
    L'Italia intera: 211 laghi, 758 punti (`tasks/TASK-233.md`).
  - **Le spiagge** (TASK-245, ADR-0210; `src/paddle/beaches.json`, scritto
    da `python -m shaperoute_api.beach_catalog`): 29 posti di mare scelti
    dall'utente, su tutte le coste d'Italia, oltre a Jesolo e Riccione:
    Lignano Sabbiadoro, Bibione, Caorle, Cavallino, Sottomarina,
    Cesenatico, Rimini, Cattolica, Senigallia, San Benedetto del Tronto,
    Pescara, Vieste, Gallipoli, Otranto, Tropea, Cefalù, Mondello, San
    Vito lo Capo, Alghero, Villasimius, San Teodoro, Viareggio, Forte dei
    Marmi, Castiglione della Pescaia, Ostia, Sperlonga, Alassio, Sanremo,
    Sestri Levante. Ognuno ha **un punto solo**, sulla riva vicino al
    paese, dove si arriva a piedi, e le forme a 2 km. Si trovano come i
    laghi: «Near me» entro 30 km, fra gli otto luoghi più vicini, per nome
    in «Type a lake or a beach» e in «Another place». Le loro forme sono
    chieste all'API, come quelle dei laghi: niente esempi dentro l'app.
    Stanno 200 m oltre la riva, come a Jesolo e a Riccione.
  - Un luogo ha **le otto forme della corsa** in canoa (TASK-227, scelta
    dell'utente): cuore, cerchio, stella, luna, cavallo, lumaca, testa di
    cane, testa di coniglio. Quelle dei quattro luoghi scelti a mano
    **vengono con l'app** (`src/paddle/paddleExamples.json`, ADR-0189),
    sotto «LAGO DI GARDA · FROM RIVA DEL GARDA»: pronte subito, anche senza
    rete, e niente chiesto all'API. Quelle degli altri laghi sono chieste
    all'API una alla volta, il cerchio per primo, le cinque dopo le prime
    tre solo quando arrivano, e restano sul telefono come gli esempi delle
    città. Ogni scheda «Heart · 2.0 km», «On the water», si apre sulla
    mappa come un percorso di «Explore», con «Start», «Export GPX» e il
    cuore dei preferiti, che la tiene come canoa. La scelta resta quando si
    torna dalla mappa.
  - **Le forme dei tre posti più vicini sono già sul telefono** (TASK-246,
    ADR-0211; richiesta e scelta dell'utente): a ogni apertura dell'app,
    dopo le mappe della zona, il telefono chiede all'API le otto forme dei
    tre posti più vicini entro 30 km che non ha ancora, con qualunque
    sport di «Settings», senza avvisi, anche con i dati mobili. La pagina
    le mostra subito, come quelle venute con l'app; quello che manca
    ancora lo chiede lei come prima.
  - **Vicino a dove si vive, con un filtro** (TASK-269, ADR-0239; richiesta
    dell'utente del 2026-10-09, il come deciso dall'agente su delega
    dell'utente):
    - **La zona di casa**, calcolata sul telefono: il centro della zona
      (10 km) da cui partono più attività fra le 20 più recenti di «My
      activities», qualunque sport; a pari merito la più recente. Senza
      attività, la partenza da cui è partito «Near me». Resta in
      `Documents/home-area.json`: niente permessi nuovi, niente indirizzo,
      niente di nuovo all'API o sull'account. Se ne va al logout, a
      sessione finita, con l'account cancellato e con una lista vuota.
    - **I posti da toccare** sono quelli più vicini alla zona di casa, otto
      alla volta; in fondo alla fila «Show more» ne aggiunge altri otto.
      Sotto la fila una riga dice da dove: «Suggested near Trento» (il
      paese più frequente che l'API ha dato alle attività della zona),
      «Suggested near where you usually start» senza paese, «Suggested
      near your start» senza attività; senza partenza né attività nessuna
      riga, e i quattro posti scelti a mano come prima. **«Near me»** resta
      com'era: il lago più vicino alla partenza, anche in viaggio.
    - **«Lakes» e «Sea»**, due chip a destra di «LAKES AND SEA», accesi
      tutti e due. Toccarne uno mostra solo quel tipo, toccarlo di nuovo li
      riaccende, toccare l'altro passa all'altro; la scelta resta sul
      telefono (`Documents/water-filter.json`). Vale per la fila, non per
      «Near me» né per «Type a lake or a beach». Lago o mare lo dice
      l'elenco da cui viene il posto (`lakes.json`, `beaches.json`; Garda e
      Como laghi, Jesolo e Riccione mare).
    - **Le forme già sul telefono** (sopra) sono quelle dei tre posti più
      vicini alla zona di casa, quando c'è.
    - Testi **confermati dall'utente** il 2026-10-10, nelle cinque lingue
      (`tasks/TASK-269.md`): «Lakes», «Sea», «Suggested near …», e la
      frase della privacy sulla zona di casa.
- **I pezzi staccati sull'acqua** (TASK-226, ADR-0188; scelta dell'utente
  sui campioni): con «Paddle» gatto, pesce, testa di cane, testa di
  coniglio, zucca, faccina, fantasmino e ciambella si chiedono **sempre**
  con `pen_up: true`, senza interruttore; il sole e le forme in una linea
  come prima.
  - **Il percorso**: lascia il contorno vicino ai pezzi, li disegna uno
    per volta e torna. Sulla mappa i tratti a penna alzata sono
    tratteggiati, come fra le lettere. Sotto il percorso: «1.9 km of
    drawing + 0.1 km paddling between the parts» · «1,9 km di disegno +
    0,1 km pagaiando fra una parte e l'altra».
  - **Correndo**: a ogni tratto il disegno va in pausa da solo e riprende
    alla parte successiva, con la voce («La navigazione», «La penna
    alzata»).
  - **In «Explore»**: le teste di cane e di coniglio hanno gli occhi
    staccati, anche nei quattro luoghi dentro l'app, e la scheda non
    disegna i tratti a penna alzata. Un esempio di «Near me» tenuto prima,
    in una linea sola, si ridisegna.
  - Testi nuovi **da confermare con l'utente**: la frase della voce e la
    riga dei km, in inglese e in italiano; tedesco, spagnolo e francese da
    confermare.
- **I laghi sul server**: il server ha l'acqua dei quattro luoghi
  (TASK-225) e, dal 2026-10-05, di ogni lago dell'elenco (TASK-233: 210
  file in `data/cache/water/`). Le spiagge di TASK-245 hanno altri 27
  file (22,6 MB, sul server dal 2026-10-05), uno a paese: tengono ogni
  partenza entro 3 km dal paese.
  Altrove, per esempio al mare lontano dai posti dell'elenco,
  la scarica da Overpass, se risponde, e la prima volta
  ci mette minuti, altrimenti «The map service is busy, so this area
  could not be loaded.». **Un elenco nuovo vuole prima la sua acqua sul server**
  (`MAPS.md`, «I laghi di Explore»).
- Testi nuovi **da confermare con l'utente**: «On the water, a shape of the
  catalogue.», «on the water», «Paddle without a route», i testi d'errore
  qui sopra e quelli di «Explore» («On the water», «Shapes to paddle,
  within 1 km of the shore», «LAKES AND SEA», «Near me», l'avviso senza
  partenza). I testi di TASK-233 sono **confermati dall'utente** il
  2026-10-05, in inglese e in italiano: «Choose a lake or a beach: eight
  shapes on its water, from the shore.», «Type a lake or a beach», «No lake
  or beach matches “…”.» e «… km away». Il
  testo dell'avviso di sicurezza è approvato. Tutti questi testi sono anche
  in tedesco, italiano, spagnolo e francese (ADR-0169, «Aggiunta»).

## Correre senza percorso (TASK-149, ADR-0122)

**«Run without a route»**, in alto nella pagina «Draw» accanto a «Sgrava»,
giallo con il testo scuro (TASK-220, scelta dell'utente: l'eccezione alla
regola 1 dei colori), fa partire una corsa senza disegnare niente: niente forma, niente percorso,
niente API. Con «Bike» scelto in «Settings» il pulsante dice **«Ride without
a route»** (TASK-190, **da confermare con l'utente**); la schermata che apre
resta quella della corsa (domanda 2 di `tasks/TASK-190.md`). La scritta è per intero (TASK-158, chiesto dall'utente): «Run» da
solo si leggeva come correre il percorso scelto sotto. Si apre la mappa, che segue la posizione come in navigazione (zoom
17) e disegna la linea corsa fin lì, sottile e chiara (`track`), con la
freccia di direzione della navigazione. Senza percorso non ci sono svolte
da dire: al posto di «←» un banner con il punto di partenza (TASK-164,
ADR-0133), cioè una freccia azzurra, il colore della partenza, la distanza
in grande («1.2 km») e «Your start, in a straight line»; sotto, «Heading
north-east». La freccia è come la vede chi corre: in su vuol dire davanti,
in giù alle spalle. A meno di 30 m dalla partenza, «You are at your start»
senza freccia. Prima della prima posizione, «Finding your position…»; senza
permesso, «Location is off», «Allow it for Sgrava in Settings to record
your track.» e «Open Settings» (TASK-259). Sotto la mappa la scheda della corsa, la stessa della navigazione
(«La corsa», sopra): il conto alla rovescia, le pagine «Map» e «Data»,
«Pause», «Pocket», «Stop» da tenere premuto; su «Data», al posto della
svolta, c'è la partenza. A ogni km la voce, in
inglese come il resto,
dice il tempo e il passo medio: «1 kilometre. Time: 5 minutes 42 seconds.
Average pace: 5 minutes 42 seconds per kilometre.» (oltre l'ora, ore e
minuti). Anche in modalità tasca; niente vibrazione, che in navigazione
vuol dire una svolta. «Keep running» non ripete i km già detti.

**In bici senza percorso** («Ride without a route», TASK-251 parte C,
ADR-0215; scelta dell'utente del 2026-10-08) la scheda e la fine della
corsa mostrano i numeri di un percorso in bici («In bici», sopra), con lo
stesso componente: sotto la mappa «Speed now» in km/h; su «Data», in pausa
e a fine corsa «Speed now», «Avg speed», «Time», «Last km» (in km/h),
«Elev. gain», «Calories» (TASK-374); i km uno per uno in km/h con la
differenza. Con le miglia mph. Lo sport è quello di «Settings» alla
partenza, tenuto nel file della corsa. La voce resta quella della corsa
senza percorso (ogni km, col passo medio), il post scrive il passo al km
come una pedalata con un percorso, e «My activities» come prima (il passo
al km: lì solo «Paddle» ha numeri suoi). Una corsa senza percorso e
«Paddle without a route» restano come prima.

**Il confronto col km precedente** (TASK-217, ADR-0180; chiesto e scelto
dall'utente il 2026-10-03: «ad ogni km di' anche se ha fatto meglio o
peggio rispetto al km precedente»). Dal secondo km, subito dopo la frase
del km, con un percorso e senza:

| Caso | Inglese | Italiano |
|---|---|---|
| più veloce | «12 seconds faster than the last kilometre.» | «Questo chilometro: 12 secondi meglio del precedente.» |
| più lento | «8 seconds slower than the last kilometre.» | «Questo chilometro: 8 secondi peggio del precedente.» |
| entro 2 s, compresi | «Same pace as the last kilometre.» | «Stesso passo del chilometro precedente.» |

Al primo km niente. I secondi sono quelli della colonna «Change» di «Data»
e della fine corsa (`splits`), interi e con le pause escluse; da un minuto
in su detti come un tempo («1 minute 15 seconds faster…»). Una corsa che
riprende non ridice i confronti già detti. Al quinto km viene dopo
l'incitamento, che chiude la frase del km. Tedesco, spagnolo e francese
scritti dall'agente e **confermati dall'utente** il 2026-10-05: «12 Sekunden schneller als der
letzte Kilometer.» / «… langsamer …» / «Gleiches Tempo wie der letzte
Kilometer.»; «Este kilómetro: 12 segundos más rápido que el anterior.» /
«… más lento …» / «Mismo ritmo que el kilómetro anterior.»; «Ce
kilomètre : 12 secondes plus rapide que le précédent.» / «… plus lent …»
/ «Même allure que le kilomètre précédent.». In bici il confronto è ogni
10 km («La navigazione», la bici). Con le miglia (TASK-182 parte C) la
voce dice ogni miglio e lo confronta col miglio prima («1 mile. Time: …
Average pace: … per mile.», «12 seconds faster than the last mile.»): le
frasi sono in «La navigazione», «Con le miglia»; il banner della partenza
dice la distanza in piedi («650 ft») e da 1000 piedi in miglia («1.2
mi»).

La traccia è quella della navigazione (ADR-0091), con le stesse regole,
nello stesso file `current-run.json`, con il percorso vuoto: resta se
l'app si chiude, e una corsa per volta (una nuova sostituisce quella nel
file alla prima posizione).

**«Stop»** (in pausa, tenuto premuto) apre la fine della corsa: in alto
«Your run» e «White: what you ran.»; sotto i km in grande e i sei riquadri
di «Data» (tempo senza le pause, passo medio, ultimo km, salita,
calorie). Con le miglia (TASK-182 parte C) le miglia in grande («2.62
mi»), il passo medio al miglio («9:33 /mi») e l'ultimo miglio («Last
mi»). Senza forma non c'è
punteggio, e niente va a `POST /track-scores`. **«Keep running»** torna
alla corsa, con la stessa traccia; **«Done»**, senza account, torna alla
prima schermata e toglie la corsa dal file: si perde, com'era, e sotto la
scheda c'è la riga che invita a entrare. Con un account al posto di
«Done» ci sono **«Save»** e **«Discard»** («La fine della corsa», sopra):
salvata, la corsa va in «My activities» senza punteggio (TASK-172). Uno «Stop» prima della prima posizione torna subito alla
prima schermata. Se l'app si chiude durante la corsa, alla riapertura entro
2 ore si riapre la corsa, in pausa, con «Resume» (TASK-272, ADR-0240, come
lungo un percorso: «La corsa interrotta si riapre in pausa», sopra); più
tardi si apre questa schermata, senza «Keep running». Dopo uno «Stop»,
«Keep running» c'è solo se l'ultima posizione è di meno di 30 minuti
prima.

### Il volo: «Paragliding» (TASK-305 parte R2, ADR-0375)

Con «Paragliding» 🪂 in «Settings» (pronto anche nelle build per lo store)
«Draw» mostra solo **«Record your flight»**, con sotto «No shapes in the air
yet: MuW records your flight.»: nessuna forma, nessun percorso. Il volo si registra come una corsa senza percorso e si salva come
`paragliding`.

- **L'avviso**, la prima volta su quel telefono, all'apertura della
  schermata: «Before you fly» — «MuW is not a flight instrument: it records
  your flight and shares it. Fly with your own instrument, licence and
  judgement.», un solo bottone «Got it». Letto, non torna più (il file
  `flight-notice.json`).
- **In volo**, sopra i numeri della registrazione (tempo, km, velocità in
  km/h come una bici), due per riga: «Altitude» (m), «Vario» (m/s col
  segno, + sale, − scende), «Max altitude» e «Elev. gain». La quota è quella del GPS: niente barometro.
  Il variometro è la salita degli ultimi 10 s (almeno 5 s), la velocità
  del momento quella degli ultimi 5 s (almeno 2 s); un fix più vecchio di
  20 s li spegne («–»). Le calorie col MET del volo libero (3,5).
- **«Share live»** manda anche `alt_m`, `max_alt_m`, `vario_mps` e
  `speed_mps` (API.md, «Live shares»); la pagina del link li mostra
  (SITO.md). Il battito c'è solo con l'orologio, che oggi non ha il volo.
- **La fine**: «Your flight» e «White: where you flew.»; sotto la distanza
  in grande e, due per riga, «Flight time», «Max altitude», «Elev. gain»,
  «Top speed», poi «Calories». Provato nel simulatore il 2026-11-12. Nel Feed il volo è un post senza percorso, come una giornata
  sulla neve, con la velocità al posto del passo.

#### Sotto «Record your flight» (TASK-305 parte R5b)

Le scelte dell'utente del 2026-11-12, nei testi che ha approvato
(TASK-305.md, «Testi di R5»). Sotto il bottone, tre schede (`FlightPage`):

- **«Ready to fly»**, la prima, perché è quella che serve prima di partire.
  - La precisione del GPS del telefono, letta una volta al secondo finché
    «Draw» è aperto. La posizione non esce dal telefono; si mostra solo
    l'errore.
  - Fino a 10 m: «GPS ready · ±5 m», col punto giallo. Oltre: «Weak GPS ·
    ±25 m: wait in the open». Prima del primo fix: «Waiting for GPS…».
  - Senza permesso della posizione la riga non c'è.
  - Con un account c'è l'interruttore **«Share live at start»**, con sotto
    «When the countdown ends, MuW makes the link and opens the share
    sheet.». Parte spento e poi resta com'era al volo prima (il file
    `flight-live-at-start.json`).
  - Acceso, alla fine del conto alla rovescia di un volo l'app crea il link
    dal vivo e apre il foglio di condivisione, come «Share live» a mano. Non
    succede per un volo ripreso dopo la chiusura dell'app, né per gli altri
    sport.
  - Crea solo il link (ADR-0352, precisazione), e in volo resta «Sharing
    live». Se il link non si crea l'app non dice niente: «Share live» è lì
    come sempre.
- **«Your flights»**, solo con un account.
  - Il mese, con i giorni volati in giallo, e sotto «2 flights · 2:30:00»
    (o «No flights this month»).
  - Viene da `GET /me/activity-calendar?sport=paragliding` e si aggiorna
    quando cambiano le attività dell'account.
  - Toccato, apre il calendario delle attività (TASK-462) già filtrato sui
    voli.
- **«Your best flights»**, solo con un account e almeno un record.
  - Quattro righe, solo quelle che ci sono: «Max altitude» (m), «Longest
    flight», «Farthest flight», «Top speed». Ognuna ha il giorno e apre il
    suo volo.
  - Vengono da `GET /me/flight-bests` (API.md, «I numeri di un volo»).
  - A fine volo il telefono manda `max_alt_m` e `top_speed_mps` con i
    numeri del post. Se un server senza R5a li rifiuta, li rimanda senza,
    come fa con i tratti dello sci.

#### A piedi e in volo, hike & fly (TASK-305 parte R6b)

Nelle gare si corre e si vola nella stessa attività. È la scelta
dell'utente del 2026-11-12, «Dentro Paragliding»; i testi sono in
TASK-305.md, «Testi di R6».

- **La divisione** (`src/air/flightParts.ts`). Viene solo dal GPS:
  - decollo: per almeno 15 s si sale o si scende più di 1,5 m/s, oppure per
    almeno 20 s si va oltre 25 km/h;
  - atterraggio: per almeno 60 s si va sotto 9 km/h e si sale o si scende
    meno di 0,7 m/s;
  - un tratto più corto di un minuto si unisce a quello vicino.
- **Durante la registrazione** sopra i riquadri del volo c'è «On foot | In
  the air» (il controllo a pillola dell'app), con sotto «MuW switches by
  itself; touch to correct it.».
  - Un tocco imposta la fase da quel momento. Se arriva entro 5 minuti da un
    cambio visto dal GPS, annulla quel cambio da quando è avvenuto (la
    navetta del recupero letta come volo).
  - Le correzioni restano sul telefono legate al volo
    (`flight-phase-marks.json`), anche se l'app si chiude.
  - A piedi i riquadri sono distanza del tratto, dislivello, quota e passo
    medio; in aria quelli di sempre.
- **La fine**: sotto la distanza un riquadro con «Total» (il tempo), poi
  «On foot» (tempo · km · +dislivello) e «In the air» (tempo · km · quota
  massima).
  - Le calorie si contano tratto per tratto: a piedi come corsa sotto i
    7:30 /km, altrimenti come camminata in montagna; in aria col MET del
    volo.
  - Sotto le righe restano solo «Max altitude», «Top speed» (dei soli
    tratti in aria: la navetta non conta) e le calorie. Tempo e dislivello
    sono già nelle righe, e con un riquadro in meno «Save» e «Discard»
    restano sullo schermo (provato nel simulatore il 2026-11-12).
  - Un volo senza tratti a piedi finisce come prima.
- **Il salvataggio** manda `flight_parts` (API.md, «A piedi e in volo»),
  coi tempi arrotondati al millisecondo: i fix del telefono hanno i
  decimali e il server vuole interi. Se il server non li prende ancora
  (422), li rimanda senza.
- **Il Feed**: sotto il titolo del post «On foot 1:58:40 · In the air
  1:43:30», anche sulla foto e in quello che legge VoiceOver. Nella pagina
  del post il riepilogo ha due righe in più dopo il tempo, «On foot» e «In
  the air».
- **La mappa a due colori** (TASK-305 parte R6c), alla fine della gara.
  - La linea dei tratti a piedi è il bianco della corsa; i voli sono sopra,
    nel giallo del percorso, pieni (non tratteggiati come le risalite dello
    sci).
  - Il banner dice «White: on foot. Yellow: in the air.» al posto di
    «White: where you flew.». Un volo senza tratti a piedi resta tutto
    bianco, come prima.
  - I tratti si calcolano sul telefono dalla traccia e dalle correzioni a
    mano (`src/air/flightLegs.ts`), come quelli della fine.
  - **La gara riaperta da «My activities»** (parte R6d): la stessa mappa a
    due colori, coi tratti che arrivano dal server (`flight` di
    `GET /me/activities/{key}`), perché la traccia dell'API non ha gli
    orari. Sotto km, tempo e passo, la riga «On foot 1:58:40 · In the air
    1:43:30» come nel Feed, e la legenda «White: on foot. Yellow: in the
    air.». Un'API di prima, o un `flight` che non sta sulla traccia: la
    gara come una corsa, tutta bianca.
  - **Il post della gara aperto dal Feed o da un profilo** (parte R6e): la
    mappa del post ha gli stessi due colori, coi tratti dal `flight` di
    `GET /drawings/{id}`, la mappa inquadrata sulla linea. Un'API di prima,
    o una linea del post con punti diversi da quelli della corsa: il post
    come oggi, tutto giallo.
- **Un volo nelle liste** (TASK-305, 2026-11-22): in «My activities», nella
  scheda sotto la mappa e nella riga del Feed un volo ha la velocità media
  («15.1 km/h», come la pagina del post) al posto del passo per km; senza
  luogo né disegno si chiama «Paragliding» (IT «Parapendio») invece di
  «Run». Gli altri sport restano come sono.

### La mappa dei decolli (TASK-493 parte C, ADR-0400)

Accesa dal 2026-11-27; l'interruttore `TAKEOFFS_ON` è stato tolto da
TASK-576 (D1, scelta dell'utente del 2026-12-05 «Tutti subito»): il
bottone c'è sempre.

- **Dove si apre:** il bottone «Takeoffs» sotto «Ready to fly», nella
  pagina del volo (`TakeoffsButton.tsx`, una riga in `air/FlightPage.tsx`).
  Apre la mappa a tutto schermo, con «✕» per chiudere.
- **La mappa** (`takeoffsMapPage.ts`, una pagina MapLibre sua, come quella
  del volo): parte dall'ultima posizione del telefono se l'app può già
  leggerla, senza chiedere il permesso, altrimenti dalle Alpi. Si sposta
  col dito; quando si ferma, l'app chiede al server i siti del riquadro.
  Un decollo è un pallino pieno nel colore del testo, un atterraggio un
  cerchio vuoto nel colore attenuato: mai il giallo, che è del percorso.
  I nomi compaiono da vicino. L'attribuzione di OpenStreetMap è sempre
  aperta.
- **I riquadri:** più largo di 5° per lato, l'app non chiede niente e dice
  «Zoom in to see the takeoffs.»; con più di 1000 siti, «Zoom in to see all
  the takeoffs.». In basso, «Missing a takeoff? Add it on OpenStreetMap.»
  apre openstreetmap.org.
- **La scheda del sito** (`TakeoffSheet.tsx`), toccando un pallino: nome
  (o «Unnamed takeoff»), tipo, quota e «Official site»; «Faces» coi punti
  cardinali nelle lettere della lingua (O per ovest in italiano, francese
  e spagnolo, O per est in tedesco); gli atterraggi vicini di un decollo
  (i decolli sopra un atterraggio) con distanza e dislivello quando le due
  quote ci sono.
- **Lo storico di un decollo:** voli e piloti, oggi, gli ultimi 12 mesi
  come barre; sotto i 3 piloti solo «Few flights from here yet.».
  «In the air now» col numero, e «Watch live» per ogni volo condiviso con
  tutti nel Feed. I record (volo più lungo, più alto, più lontano) aprono
  il post. Nessun testo giudica le condizioni.

### L'alpinismo: «Mountaineering» (TASK-463 parte B, ADR-0373)

«Mountaineering» 🧗 (IT «Alpinismo») sta in «Settings» e nel menu degli
sport nella famiglia «On snow», dopo «Ski touring». Fino all'accensione,
che è una PR a parte col sì dell'utente sulle schermate, dice «Soon» e nelle
build per lo store non c'è. Acceso, «Draw» mostra solo **«Record your
day»** 🧗, senza forme né percorsi. La giornata si registra come una corsa
senza percorso, coi numeri di un'escursione (km, tempo, salita), e si
salva come `alpinism`.

- **L'avviso**, la prima volta su quel telefono, all'apertura della
  schermata: «Before you climb» — «MuW records your climb and shares it:
  it does not guide you. Go with your own gear, skills and judgement, and
  check the conditions before you set off.», un solo bottone «Got it». Una
  volta letto non torna più (il file `climb-notice.json`). Testi approvati
  dall'utente il 2026-11-12, nelle cinque lingue in `tasks/TASK-463.md`.
- Le calorie si contano come per un'escursione. In Apple Salute va come
  «Climbing».
- Nel modulo del post non è un giorno sulla neve: resta alpinismo. Sull'orologio non
  c'è, finché una sua build non lo conosce.

## Il contacalorie: «Nutrition» (TASK-489 parti B, C1, D, D2, G, C2, H, I e J, ADR-0397)

**Spenta in ogni build di oggi** dalla costante `NUTRITION_ON`
(`nutrition/nutritionOn.ts`): si accende con la build nativa che legge
allenamenti ed energia attiva da Apple Salute. Quello che segue è com'è
quando è accesa. Schermate e testi approvati dall'utente il 2026-11-23,
nelle cinque lingue in `tasks/TASK-489.md`. Niente di quello che si scrive
qui esce dal telefono.

- **L'ingresso**: in fondo al pannello degli sport, una famiglia a sé,
  «Food», con la tessera **«Nutrition»** 🥗 (`nutrition/NutritionTile.tsx`).
  Non è uno sport: il tocco apre la pagina sopra il pannello e lo sport
  scelto non cambia; la ✕ riporta al pannello. Nella modalità allenamento la
  stessa pagina è la tab «Food» (TASK-490 D).
- **La porta della prima volta** su quel telefono (parte J,
  `nutrition/NutritionWelcome.tsx`), quattro passi; prima della fine non
  si può scrivere niente, dopo non torna più da sola:
  1. cosa fa: «Your food diary: what you eat, what you use, and the
     balance.», i due anelli con numeri finti e la scritta «Example»
     («Eaten 1850 kcal», «Used (est.) 2300 kcal», ognuna col puntino
     dell'anello come nel Diario, TASK-538), tre
     righe («Write your plan», «Log what you eat», «See your balance») e
     «Next»;
  2. **l'avviso** «Before you start» — «MuW does not provide diets, meal
     plans or medical advice. The plan here is the one you write: your
     own, or the one your dietitian gave you.», «Every number is an
     estimate, from food composition tables and from formulas for the
     energy you use.», «If you have a medical condition, are pregnant or
     have a history of eating disorders, talk to a doctor or a dietitian
     before counting calories.», un solo pulsante «I understand»;
  3. «What brings you here?» con quattro scelte («Keep track of what I
     eat», «Lose weight», «Gain weight», «Follow my dietitian's plan») e
     «Skip»: la risposta resta sul telefono;
  4. il punto di partenza: «You use about {kcal} kcal a day (est.)», il
     campo di «My daily target» (con «kcal» accanto, TASK-538) sotto «Best: write your own number, or your
     dietitian's.», e chiuso, in secondo piano, **«See MuW's estimate
     (demo)»**. Aperto: il numero, «A rough estimate from a public formula,
     only a demonstration. MuW is not made by health professionals: this is
     not medical advice.», l'avviso per gravidanza, allattamento, malattie
     e disturbi alimentari, «Use this number» e «I'll write my own». La
     stima è il consumo di un giorno solito (la media degli ultimi sette
     giorni interi) per chi tiene il conto o non ha risposto; per «Lose
     weight» 600 kcal al giorno in meno, solo con un indice di massa
     corporea di 25 o più e mai sotto 1400 kcal per le donne e 1900 per
     gli uomini (NHS, fonti lette il 2026-11-24); per «Gain weight» nessun
     numero, e accanto al piano del dietista il collegamento non c'è.
     Servono i dati del corpo («To estimate, MuW needs your weight, height,
     year of birth and sex. They stay on your phone.»). Sotto i 18 anni «MuW suggests no calorie number to people
     under 18.», negli altri casi in cui non propone «From your data MuW
     suggests no number for this. Talk to your doctor or a dietitian.»; MuW
     conosce solo l'anno di nascita, quindi anche chi compie 18 anni
     nell'anno in corso non riceve un numero. La stessa stima si apre dal
     foglio di «My daily target». Poi «Start».

  In fondo alla pagina «How it works» riapre il primo passo.
- **Due viste**, «Diary» | «My plan», e sotto sempre «Estimates only. MuW
  does not provide diets or medical advice.» col collegamento **«How we
  calculate»**.
- **«Diary»** (`nutrition/DiaryView.tsx`): il giorno in cima, «Today»,
  «Yesterday» o la data, con le frecce; dopo oggi non si va. **Due anelli**
  (parte H, `nutrition/EnergyRings.tsx`) e accanto tre numeri che contano
  fino al valore: «Eaten», «Used (est.)» e «Balance». Fuori l'anello di
  «Used (est.)», nel rosso delle calorie (`energy`); dentro quello di
  «Eaten», in verde (`food`); lo stesso colore è nel puntino davanti
  all'etichetta, così il colore non è mai l'unico segno (scelta
  dell'utente del 2026-11-26, «rosso e verde»). Una scala sola: il più
  grande tra mangiato, consumato e l'obiettivo dell'utente fa il giro
  intero, e l'obiettivo è una tacca sull'anello di dentro. Con «Riduci
  movimento» tutto è al suo posto subito. «Used (est.)» è il riposo più le
  attività della lista privata partite quel giorno; **oggi il riposo è
  contato fino a adesso**, e sotto i numeri c'è «Today the energy at rest
  is counted up to now.». «Balance» è mangiate meno consumate, col segno e
  sotto «Surplus» o «Deficit» («−660», «Deficit»); senza niente di
  mangiato scritto è «—». **Ogni numero di energia ha accanto una «kcal»
  piccola e grigia** (TASK-538, scelta dell'utente del 2026-12-04), mai
  dopo «—», e VoiceOver la dice («Eaten, 284 kcal»); anche l'obiettivo e
  quello che resta («My daily target 2000 kcal (set by you)», «Left
  1716 kcal»). «kcal» si scrive uguale in ogni lingua. Sotto, **«My daily target»**: un numero
  di kcal che scrive l'utente, e quante ne restano; MuW ne propone uno solo
  come stima «demo», a chi la chiede (la porta della prima volta, passo 4).
  Poi i quattro pasti, «Breakfast», «Lunch», «Dinner», «Snacks»,
  ognuno coi suoi cibi (nome, grammi, kcal), il totale e «Add food»; i cibi
  entrano in cascata. Un pasto vuoto mostra «—», non zero.
- **«Protein, carbs and fat (est.)»** (parte H, `nutrition/MacroBars.tsx`),
  sotto i pasti: tre barre, «Protein», «Carbs», «Fat», coi grammi e
  «{percent}% of the energy» (4, 4 e 9 kcal al grammo). Nessun obiettivo e
  nessun giudizio. Le barre hanno i tre colori di `protein`, `carbs` e
  `fat` (parte L, #1686: gli stessi degli anelli delle ricette, scelta
  dell'utente del 2026-11-27; nella parte H erano nel colore del testo),
  mai come unico segno: ogni barra ha etichetta e numero. Se un cibo del giorno non ha
  questi numeri: «Counted only for the foods that have these numbers.»; se
  nessuno li ha: «No protein, carbs or fat to count for this day.».
- **«This week»** (parte H, `nutrition/WeekStrip.tsx`), in fondo: sette
  coppie di colonne da lunedì a domenica, verde il mangiato e rosso il
  consumato, sulla stessa scala; il giorno aperto ha il bordo, i giorni
  dopo oggi sono spenti. Un tocco porta la pagina a quel giorno.
- **«Eaten as planned»**: copia nel giorno il piano di quel giorno della
  settimana. C'è **solo finché il giorno è vuoto** e il piano ha quel
  giorno: non scrive mai sopra quello che è stato segnato a mano (scelta
  dell'utente, 2026-11-23).
- **«Energy you use»** (`nutrition/EnergySheet.tsx`), toccando «Used
  (est.)»: la riga «At rest» e, sotto «Activities», ogni attività del
  giorno con sport, quantità, ora e calorie («Run · 4.01 km», «07:10»,
  «280 kcal»), poi il totale. Senza attività: «No activities on this
  day.». Senza account: «Log in to count your activities.». Se la lista
  non arriva: «Your activities could not be loaded. Only the energy at
  rest is counted.». Mentre arriva, «Used (est.)» è «—».
- **Scrivere il proprio numero**: toccando «At rest» si apre «Energy at
  rest» (kcal al giorno, per esempio quelle misurate dal dietista);
  toccando un'attività «Calories of this activity», con «Your number
  stays on this phone. Your post and Apple Health keep theirs.». Il campo
  parte vuoto, «MuW's estimate: 1764 kcal» resta in vista, «Back to the
  estimate» toglie il numero scritto. Un numero scritto a mano lo dice:
  «(set by you)» sul riposo, «edited» sull'attività. La palestra è stimata
  dal solo tempo e un'escursione senza la salita: la lista non dice di più.
- **Nella lista privata** («My activities»): ogni attività chiude la riga
  dei numeri con le calorie che il bilancio conta, «7.2 km · 38:12 · 412
  kcal»; «250 kcal (edited)» se corrette a mano.
- **«Calorie balance» nel proprio profilo** (`nutrition/OwnBalance.tsx`),
  sotto il sonno, con «Only you see this»: la settimana da lunedì a
  domenica, una riga al giorno con «Eaten», «Used» e «Balance» col segno,
  e una sola «kcal» sopra le tre colonne (TASK-538);
  le frecce portano alle settimane prima («16 Nov – 22 Nov»), mai oltre
  «This week». Oggi è «Thu 26 · so far» e non entra in «Week total» finché
  il giorno non è finito («Today is not in the total until the day is
  over.»); un giorno senza diario è «—» e non entra nel totale. Sotto il
  totale «Surplus» o «Deficit», nello stesso colore. Il riquadro compare
  solo dopo l'avviso letto; sul profilo degli altri non esiste, e niente
  va all'API. In fondo «Open Nutrition» apre la pagina. Chi non ha ancora
  letto l'avviso vede al suo posto una riga «Nutrition» con «Write what
  you eat and see your calorie balance.», che apre la stessa pagina
  (parte D2).
- **Alla fine di un'attività** (parte I, `nutrition/NutritionInvite.tsx`),
  in fondo a «Your run» e alla fine di un allenamento in palestra, mai
  durante. Chi non ha mai aperto «Nutrition» vede l'invito: due anelli
  piccoli, «Count what you eat too», «Write your own diet and what you
  eat: MuW estimates the calories you eat and the ones you use, this
  activity included.», «Open Nutrition» e «Not now». «Not now» lo toglie
  per sempre; senza, si vede tre volte al massimo. Chi la usa vede «This
  activity: {kcal} kcal (est.)», quando la schermata le conosce, e «Add
  what you ate», che apre il diario di oggi.
- **Aggiungere un cibo** (`nutrition/AddFoodSheet.tsx`): si cerca per nome
  fra i cibi propri e i 314 della tabella (USDA FoodData Central, SR
  Legacy), nella lingua dell'app; si scrivono i grammi e si vede la stima
  prima di «Add». Toccando un cibo già segnato si cambiano i grammi o lo si
  toglie con «Remove».
- **«My own food»**, da «Add my own food» nella ricerca: nome e
  «Calories in 100 g (kcal)», da copiare
  dall'etichetta o dal foglio del dietista. Si corregge e si elimina con
  «Edit» dal passo dei grammi; un cibo eliminato resta nei giorni già
  segnati.
- **«My plan»** (`nutrition/PlanView.tsx`): i sette giorni della settimana
  («Mon» … «Sun»), aperto su quello di oggi; per ogni giorno gli stessi
  quattro pasti e il totale. **«Copy this day to…»** scrive un giorno sopra
  un altro. Sotto: «This is the plan you write. MuW never changes it.». Non
  c'è nessun piano finché l'utente non lo scrive.
- **«How we calculate»**: da dove vengono i numeri dei cibi (la tabella e
  la sua edizione), come si stima l'energia usata (Mifflin-St Jeor per il
  riposo, le attività), che sono stime, e «Only you see this page. What
  you write here stays on your phone; a barcode you look up goes to Open
  Food Facts.». Per i prodotti trovati col codice a barre nomina Open Food
  Facts e la Open Database License, col collegamento a openfoodfacts.org.
  Con la parte J un capoverso in più, «MuW's estimate of a daily target
  (demo)»: da dove viene la stima, le soglie, «To gain weight MuW suggests
  no number.», la data in cui le fonti sono state lette e i collegamenti
  alle due pagine dell'NHS.
- **Un cibo dal codice a barre** (parte G, `nutrition/BarcodeStep.tsx`):
  nella ricerca, sotto «Add my own food», «Type the code» apre il campo
  «Barcode» con «Only the barcode goes to Open Food Facts, to find the
  product.» e «Look up» (attivo solo con un codice di 8, 12, 13 o 14
  cifre). Il prodotto trovato: nome, «from Open Food Facts», kcal per
  100 g, il codice, «Check the numbers against the label: you can correct
  them.», poi «Use this food», «Edit», «Cancel». Non trovato: «This
  product is not on Open Food Facts.»; senza calorie: «Open Food Facts has
  no calories for this product.»; in tutti e due i casi «Add my own food»
  tiene il codice. Senza rete: «The product could not be looked up. Check
  your connection and try again.» con «Try again». Il lettore con la
  fotocamera («Scan a barcode») arriva con la build nativa.
- **Con Salute di Apple** (parte C2, spenta fino alla build nativa): in
  «Energy you use», prima del sì, il pulsante **«Use Apple Health»** e
  sotto «MuW reads your active energy and the workouts other apps
  recorded, to count the energy you use. They are read on your phone and
  stay there.». Dopo il sì: in un giorno che ha l'energia attiva di Salute
  la riga «Active energy» col segno «from Apple Health» conta da sola, le
  attività restano in elenco in grigio e sotto c'è «Your activities are
  already inside Apple Health's active energy: they are not added again.»;
  in un giorno senza, «Apple Health has nothing for this day: your
  activities are counted.» e gli allenamenti delle altre app stanno
  nell'elenco con «from Apple Health». In fondo «Stop using Apple Health».
  Mentre Salute risponde «Used (est.)» è «—». Gli allenamenti delle altre
  app non entrano in «My activities».
- **Le ricette** (parte L, ADR-0397 precisazione 7): la terza vista,
  «Diary | My plan | **Recipes**». Dodici piatti di casa scritti da MuW, in
  tre gruppi («Breakfast», «Lunch and dinner», «Snacks»), a schede su due
  colonne (la prima di un gruppo dispari è larga). Ogni scheda ha la tinta
  del suo piatto (`dish`), la sua figura su un piattino tondo (una figura
  come quelle dei pasti: niente foto), il nome, le **kcal a porzione in
  grande** con sotto «Per serving (est.)», e due etichette: «2 servings» e
  «20 min». Le schede entrano in cascata. In fondo: «Home recipes written
  by MuW, not by a chef.», le due frasi per chef e per supermercati e
  negozi di spesa online, e un solo tasto **«Write to MuW»**, che apre la
  posta del telefono verso `hello@getmuw.app` con l'oggetto «Working with
  MuW»: MuW non manda niente da sola e le frasi non promettono niente.
- **La scheda di una ricetta**: copertina nella tinta del piatto con la
  figura grande, il nome e i tempi in etichette («Preparation: 5 min»,
  «Cooking: 15 min»; un piatto non cotto ha solo la prima); scorre via
  col resto della scheda. Sotto, in un
  riquadro, «Per serving (est.)» con le kcal che contano fino al valore e
  **tre anelli** (carboidrati, grassi, proteine nei colori `carbs`, `fat`,
  `protein`), ognuno con la sua percentuale dell'energia, il nome e i
  grammi: il colore non è mai l'unico segno. Poi «Servings» con − e +
  (da 1 a 12; dicono solo per quanti si legge l'elenco), «Ingredients»,
  «How to make it» con un passo per scheda, la riga su sale, erbe e
  spezie e quella sulle allergie. **«Add to diary»** chiede «Which meal?»
  e scrive nel giorno di oggi; **«Add to my plan»** chiede anche «Which
  day?». Tutti e due scrivono gli ingredienti di **una porzione**, uno per
  riga, come cibi normali, e poi dicono «Added».
- **Cambiare la ricetta**: ogni ingrediente ha − e + sui grammi (un grammo
  sotto i 20, cinque sotto i 100, dieci sopra); toccando il nome si apre
  il campo «Grams» con «Save» e «Remove» (l'ultimo ingrediente non si
  toglie). «Add an ingredient» apre il foglio dei cibi del diario, col suo
  titolo. Ogni modifica è salvata subito sul telefono: compare «Changed by
  you» e sotto l'elenco «Back to MuW's recipe». È la versione cambiata che
  va nel diario e nel piano. **«Cook step by step»** mostra un passo alla
  volta a tutto schermo, «Step 1 of 4», con «Back», «Next» e alla fine
  «Done».
- Un tasto che non si può premere si vede spento nella scritta, non nel
  bordo: `Tap` mette la sua opacità sopra quella del tasto.
- I pulsanti sono quelli neutri dell'app, mai gialli; i numeri non hanno il
  separatore delle migliaia.

## Cosa sentono VoiceOver e TalkBack (TASK-541)

Regole fisse, dalla scansione del 2026-12-03 (O25); a vista niente cambia.

- Un pulsante radio dice di essere scelto con `accessibilityState.checked`,
  mai `selected` (TalkBack non dice niente per un radio «selected»).
  `selected` resta per schede e bottoni. Lo controlla
  `src/a11y/radioChecked.test.ts` su tutto `src/`.
- Una risposta che con un tocco va avanti è un bottone, non un radio.
- Un numero da regolare a passi («−» / «+») è, per il lettore di schermo, un
  solo elemento `adjustable` con etichetta e valore: si sposta scorrendo su
  e giù; i due tasti non si leggono (l'ora delle uscite di gruppo).
- Niente abbreviazioni né segni letti come sono: il giorno intero
  («martedì», non «Mar»), «per 100 g» e non «/ 100 g», niente «›»; il giorno
  in parole viene da `toLocaleDateString(appLanguage(), …)`.
- Quello che si trascina col dito si sposta anche con le azioni di
  VoiceOver «Move up / down / left / right», a passi di un ventesimo (le
  emoji del poster, come la foto con la traccia).
- Il recupero della palestra dice solo la fine, «Rest over — next set»
  (scelta dell'utente «Solo alla fine»): nessun conto alla rovescia.

## Export del GPX

«Export GPX» chiede il file all'API e apre il foglio di condivisione di
iOS: File, AirDrop, Mail, le app di corsa (`GPX.md`, «Dal telefono»).
Mentre l'API prepara il file il pulsante dice «Preparing GPX…». Se
l'utente chiude il foglio senza scegliere, non succede niente. Un errore
compare sotto il pulsante, con i messaggi di «Quando non va»; in più:

| Caso | Messaggio |
|---|---|
| Il telefono non ha il foglio di condivisione | This phone cannot open the share sheet. |
| Il file non si salva sul telefono | The GPX could not be saved on the phone. Try again. |

Un percorso nuovo toglie l'errore dell'export di prima. Una parola a
penna alzata manda all'API la richiesta con `pen_up` e il risultato con i
suoi `walks`, come sono arrivati (TASK-198): il file ha i waypoint «Pause»
e «Resume» (`GPX.md`).

## Quando non va

Un messaggio per caso, scritto per chi corre: cosa è successo e cosa può
fare (TASK-256, ADR-0220). Nessun testo mostrato nomina indirizzi, file,
comandi, l'AI sul PC o «bug»: il dettaglio tecnico (l'indirizzo cercato,
lo stato HTTP, il codice e il testo dell'API) compare sotto in grigio
**solo nelle build di sviluppo** (`__DEV__`). Dove la stessa richiesta può
andare bene la seconda volta (rete assente, risposta inattesa, motore
fallito, dati OSM non scaricati, cinque minuti passati, richiesta persa) c'è
un pulsante **«Try again»** che la rimanda uguale; una forma che non ci sta
o una chiave rifiutata non lo hanno. Un componente che va in errore mentre
disegna non lascia più lo schermo bianco: al suo posto il giallo della
partenza con il logo, «Something went wrong.» e «Try again», che riavvia
l'app (la corsa in corso è nel suo file e torna da sola); in sviluppo sotto
c'è anche l'errore.

| Caso | Messaggio |
|---|---|
| Forma che non ci sta, con una distanza che ci sta (`shape_not_drawable`, ADR-0041) | This shape does not fit the roads here at this distance. It fits at about 4 km. e un pulsante «Try 4 km» che scrive la distanza e ridisegna |
| Forma che non ci sta, senza distanza (somiglianza bassa, o distanza fuori da quelle di «Draw»: oltre 21 km, in bici fuori da 10–30) | This shape does not fit the roads here. Try another shape, or another start: e le forme del catalogo come pulsanti |
| Contorno di un'immagine che non ci sta (TASK-073) | come per la forma, con «This image…»; senza distanza: This outline does not fit the roads here. Try another distance, another start, or a simpler picture. (niente forme da toccare) |
| Parola che non ci sta (TASK-057) | come per la forma, con «This word…»; senza distanza: This word does not fit the roads here. Try a shorter word, or another start. (niente forme da toccare) |
| Dati OSM non scaricabili (`map_data_unavailable`) | The map service is busy, so this area could not be loaded. Try again in a few minutes. (TASK-471: dice che è temporaneo e non dipende da chi usa l'app) |
| Errore del motore (`engine_error`) | The route could not be drawn. Try again, or try another start. e «Try again» |
| L'AI non risponde (`ai_unavailable`) | This word cannot be read right now. Try one of these: circle, heart, star, horse, moon, cat, fish, butterfly, snail, dog head, rabbit head, pumpkin, christmas tree, smiley, ghost, donut or sun. |
| `invalid_request`, `http_error`, risposta illeggibile | Something went wrong on our side. Try again in a moment. e «Try again» (anche un percorso in bici chiesto a un'API più vecchia di TASK-190, parte B, che conosce solo `running`; il codice e il testo dell'API sotto, solo nelle build di sviluppo) |
| API non raggiungibile | No connection. Check the network and try again. e «Try again» (l'indirizzo cercato sotto, solo nelle build di sviluppo) |
| Nessun risultato in 5 minuti | Drawing this route is taking too long. Try again later, or a shorter distance. e «Try again» |
| L'API non conosce più la richiesta (riavviata) | This request was lost. Try again. e «Try again» |
| Chiave dell'app rifiutata (`unauthorized`, TASK-081) | This version of the app is no longer allowed in. Update the app. |
| Indirizzo dell'API sconosciuto (build senza indirizzo) | The app cannot reach the service. Update the app. |
| Account: email già usata (`email_taken`, TASK-115) | This email already has an account. Log in instead. |
| Account: nome già usato (`username_taken`) | This username is taken. Try another one. |
| Account: email o password sbagliate (`wrong_credentials`) | Wrong email or password. |
| Account: troppi tentativi (`too_many_requests`, con `Retry-After`) | Too many tries. Wait 10 minutes and try again. (al minuto intero; sotto il minuto, «Wait a minute») |
| Account: sessione scaduta o chiusa (`session_expired`, `not_signed_in`) | Your session has ended. Log in again. |
| Account: l'API non ha un database (`accounts_unavailable`) | Accounts are not available right now. Try again later. |
| Account: API non raggiungibile | No connection. Check the network and try again. |
| Account: chiave dell'app rifiutata, o risposta fuori dal contratto | This version of the app is no longer allowed in. Update the app. · Something went wrong on our side. Try again in a moment. |
| Account: un campo che l'API rifiuterebbe | il primo che non va: Enter an email address, like name@example.com. · A username is 3 to 20 letters, digits, _ or . (no spaces). · A password is at least 8 characters. · You must be at least 16 to sign up. |

## Cosa esce dal telefono

- **La partenza**: va all'API sul PC, in rete locale, con forma e
  distanza. Se la zona non è in cache, il PC la scarica da Overpass, che
  vede quale area si chiede. Il log dell'API non la scrive (TASK-091,
  ADR-0092: prima il motore scriveva le partenze vicine provate); dice
  solo quale zona in cache ha letto, un riquadro largo chilometri. Resta
  scritta solo nel **registro delle richieste**, e solo se chi avvia l'API
  lo accende (`--request-log`, spento per default; TASK-090, ADR-0085): un
  file sul computer dell'API, `data/requests/requests.jsonl`, con partenza,
  distanza, forma, parola o contorno dell'immagine di ogni richiesta, per
  poterla rifare (`API.md`). Mai la foto, mai la chiave. Non entra nel
  repository, non torna al telefono, non va a nessun servizio; al massimo
  10 MB, poi le righe vecchie si perdono. Per cancellarlo basta cancellare
  il file.
- **Le parole della forma** che la tabella non conosce: vanno all'API sul
  PC, e da lì al modello in Ollama, sullo stesso PC. Non escono dalla rete
  di casa; il log dell'API le scrive, con la forma scelta.
- **La foto scelta per «Image»** (TASK-073): va all'API sul PC, in rete
  locale, una volta; l'API non la salva e non la scrive nel log. Poi viaggia
  solo il contorno. Non va a nessun servizio esterno né all'AI.
- **Le tile**: il provider vede quale zona si guarda, come con ogni mappa.
  Da TASK-162 anche le zone dei disegni di «Feed», a ogni apertura
  dell'app: sono le città degli esempi, uguali per tutti, non la posizione
  di chi guarda.
  Da TASK-174 anche le zone dei percorsi mostrati in «Explore», quando si
  apre la pagina o si sceglie una città: sono attorno alla partenza o alla
  città scelta, come la mappa grande quando si apre un percorso.
  Da TASK-264, con «Satellite» le foto vengono da Esri e con «3D» le
  altezze dalle Terrain Tiles di AWS: anche loro vedono la zona guardata,
  e solo con quel tipo scelto.
- **La ricerca**: il testo cercato e la posizione (per mettere prima i
  luoghi vicini) vanno all'API, che li gira a Geoapify (TASK-123); senza
  API o senza chiave, a Photon (komoot). Il log dell'API scrive solo
  `GET /places`, né testo né posizione (TASK-124, ADR-0096).
- **La libreria**: MapLibre GL JS arriva da unpkg a ogni avvio a freddo.
- **L'account** (TASK-115): email, nome e password vanno all'API solo con
  «Sign up» e «Log in». Il telefono tiene la sessione, cioè il token e
  l'utente (numero, email, nome, ruolo), nel portachiavi
  (`expo-secure-store`, ADR-0125); mai la password. Il token va all'API
  solo con le richieste dell'account (`GET /me`, `DELETE /session`,
  `DELETE /me`), dei preferiti e delle corse, in `Authorization`.
- **Le notifiche** (TASK-185): i due interruttori di «Settings» vanno
  all'API quando si toccano e restano nell'account, letti solo dal suo
  proprietario. Non parte nessuna notifica, il telefono non chiede il
  permesso delle push e non manda nessun identificativo per riceverle.
- **I preferiti** (TASK-171): un percorso tenuto va all'API intero, con la
  sua linea, e resta nel database legato all'account finché non lo si
  toglie o si cancella l'account. La linea di un percorso disegnato parte
  da dove si è scelto di partire: spesso vicino a casa. Lo vede solo il suo
  account.
- **Le corse** (TASK-172): con un account, con «Save» a fine corsa la
  corsa va all'API **intera**: ogni posizione con il suo orario, le pause e il percorso
  seguito. Resta nel database legata all'account finché non la si cancella
  da «My activities» o si cancella l'account; la vede solo il suo account
  (niente è pubblico: «Public» e la traccia tagliata sono di TASK-117).
  Una corsa parte e finisce spesso davanti a casa: è il dato più personale
  che l'app manda. Per il nome del luogo l'API chiede a Geoapify il paese
  intorno alla partenza **arrotondata a circa un chilometre** (due
  decimali), come per la ricerca dei luoghi: il servizio non vede mai la
  porta da cui si parte, né la corsa, né chi è. Il log dell'API non scrive
  posizioni (ADR-0092). Senza rete la corsa aspetta in un file del
  telefono, che non esce da lì finché non parte per l'API. Senza account,
  o con «Discard», non va niente.
- **Strava** (TASK-187): una corsa va a Strava **solo quando l'utente lo
  chiede**, con l'interruttore acceso a «Save» o con «Send to Strava» su
  una corsa aperta, e solo dopo aver collegato il suo atleta. Il telefono
  manda all'API la chiave della corsa e, se scritto, il nome; l'API manda a
  Strava la traccia con gli orari, il nome e una riga di descrizione
  («Drawn with MuW · https://getmuw.app», o «Recorded with MuW ·
  https://getmuw.app» per una corsa libera; l'indirizzo da TASK-547).
  Nel menu «…» di una corsa di «My activities» che è già su Strava, sotto
  «View on Strava», una riga dice come portarci il poster (TASK-547):
  «Strava takes no pictures from other apps: make your poster with «Share»,
  keep it in Photos and add it there.».
  Su Strava l'attività segue le impostazioni di privacy dell'atleta, non
  quelle di Sgrava. Il telefono non vede mai un token di Strava; il
  collegamento passa dal browser. Senza rete la corsa aspetta in
  `strava-outbox.json` (chiave e nome, al più 20), poi parte una volta.
- **Il post** (TASK-231): l'immagine si fa sul telefono ed esce solo
  dal foglio di condivisione, dove la manda l'utente (Instagram, Foto,
  Messaggi…). Non mostra i primi e gli ultimi 200 m della corsa, né la
  mappa sotto. A Strava, con «Send to Strava» o «Update on Strava» dal
  post, va in più il testo del post (emoji e risultati scelti), che
  sull'attività già là sostituisce il testo di prima. **Il video del
  post** (TASK-295) si fa anch'esso sul telefono, senza rete, ed esce
  solo dal foglio di condivisione; nella cache resta l'ultimo,
  `MuW-run.mp4`.
- **Un disegno che altri vedono** (TASK-117, TASK-208): una corsa diventa
  visibile agli altri iscritti **solo con «Everyone» o «Followers»**
  scelto dall'utente, a fine corsa o su una corsa aperta; a fine corsa
  parte da «Only me», poi dall'ultima scelta salvata (ADR-0304). Il telefono manda all'API la chiave della corsa, il titolo, la
  descrizione, l'attività, i `public_id` dei taggati e «Who can see it»;
  la traccia la taglia l'API (mai i primi e gli ultimi 200 m, mai il
  percorso pianificato né gli orari, ADR-0159). Senza rete la scelta
  aspetta in `drawings-outbox.json` (chiave e scelta intera, l'ultima per
  corsa, al più 20). **Le foto** stanno sul telefono, in un file per foto
  (`drawing-photo-{account}-{chiave}-{posto}.b64`, già ridotte a 1080 px e
  senza EXIF) con `drawing-photos.json` che dice quali l'API ha; vanno
  all'API **solo mentre altri vedono la corsa**, e tornate a «Only me»
  l'API le cancella (ADR-0170, punto 7: scelta dell'utente). Una corsa
  cancellata le cancella anche dal telefono. Le foto di una corsa privata
  non passano mai da un telefono all'altro, e si perdono con l'app.
- **Il sonno della notte prima** (TASK-467, spento fino alla parte C): i
  campioni di Salute non lasciano mai il telefono, e nemmeno l'ora in cui
  si è andati a letto o ci si è svegliati. All'API va solo il riassunto
  (giorno del risveglio, punteggio, minuti dormiti e svegli, minuti per
  fase), **solo con «Sleep last night» acceso e un post che altri
  vedono**: spento, o con «Only me», non parte niente e niente si tiene.
  Finché l'API non ha l'attività il riassunto aspetta in
  `sleep-outbox.json` (al più 30 giorni, poi si butta); una notte che
  l'API rifiuta si butta, non si rimanda. Vale lo stesso per un
  allenamento in palestra e un nuoto in vasca, che aspettano nelle loro
  code (`gym-outbox.json`, `pool-outbox.json`): la notte parte dopo di loro. Il sì a leggere il sonno sta in
  `sleep-health.json`. **Dalla scheda «Sleep» del profilo** (parte B3) la
  notte va all'API solo al tocco di «Share» (lo stesso riassunto, col
  giorno); «Stop sharing» la toglie dal profilo, e dal server se nessun
  post la porta. Che il primo «Share» è stato confermato sta in
  `sleep-share.json`.

## Quando la mappa non si carica

La pagina avvisa l'app se lo script di MapLibre non arriva (anche con un
hash SRI che non torna), se lo stile non è valido, o se non arriva la
descrizione delle tile di OpenFreeMap (la TileJSON): lo stile è nella
pagina, ma senza di lei la mappa resta vuota. Una tile mancante, dopo, non
è un errore. Sulla mappa, al posto della barra di caricamento, l'app
scrive «The map could not be loaded. Check the network.» con un pulsante
**«Retry»** che ricarica la pagina (TASK-256); la ricarica anche da sola
quando l'app torna in primo piano con la mappa in errore. Appena la mappa
carica, il testo sparisce e la schermata viene avvisata che l'errore non
c'è più (`onError(null)`), così la riga rossa sotto la ricerca
(`ChooseScreen`) se ne va. In «Draw» la mappa è sotto la schermata e il suo
«Retry» non si vede: la riga rossa dice le stesse parole della mappa, senza
il motivo tecnico (resta per il log), con un suo **«Retry»** che monta di
nuovo la mappa (TASK-259); se non carica ancora, la riga torna. Se iOS chiude la
pagina per liberare memoria, la WebView la ricarica da sola.

## Domande ancora aperte

- Cosa proporre quando l'AI non trova una forma: TASK-031.
- Forme nuove nel catalogo: si disegnano, si provano e si giudicano prima
  di entrare (ADR-0036).
- Distanze oltre i 21 km: aspettano un download delle zone più veloce
  (ADR-0009). In bici arrivano a 30 km (TASK-190).
- Con «Bike» scelto, cosa mostrano «Explore», «Feed» e la schermata della
  corsa: due domande per l'utente in `tasks/TASK-190.md`.
- Miglia al posto dei km.
- Avvisi in parole semplici: oggi l'app riconosce i testi del motore
  (ADR-0048); la strada pulita sono i codici negli avvisi del contratto.
- Rigenerare altri percorsi oltre a quelli proposti (scegliere fra quelli
  calcolati c'è da TASK-093).
- Contorni disegnati delle forme e cursore della distanza: vogliono
  dipendenze (TASK-051).

## Le corse di gruppo (TASK-309 parte B1, ADR-0269)

- **Sul percorso**: sotto il cuore, «Send to a friend» e «Send to watch», un
  bottone tondo ⚑ «Create group run», solo con un account. Apre «New group
  run» a tutto schermo: «Title» (il nome del percorso per cominciare),
  «Day and time» con due righe «−» / «+» (un giorno, 15 minuti), «Where
  exactly» («e.g. MUSE entrance»), «Notes» («Pace, what to bring…»), «Who
  can see it» («Everyone» o «Followers»), l'avviso di sicurezza in piccolo,
  poi «Not now» e «Publish». Un rifiuto dell'API si legge sotto, con le sue
  parole.
- **La pagina** sopra l'app, con «←»: «Group runs» in alto e «…» per
  segnalarla (non sulla propria); il titolo; «Cancelled» o «Over» in rosso
  quando vale; il giorno e l'ora del telefono, «Where exactly», la
  distanza, le note; «Organiser» con il nome, «{n} going» e i nomi, ognuno
  apre il profilo. Finché non è finita: «Start» giallo e, per chi non
  organizza, «I'm going» o «Not going» (con «You're going» sotto).
  L'organizzatore, prima dell'inizio, ha «Edit» (lo stesso modulo, senza
  «Who can see it») e «Cancel group run», con la domanda «Cancel this group
  run? Everyone going gets a notice.».
- **Nel profilo**, proprio e degli altri, sotto il resto: «Group runs» con
  quelle in arrivo e poi «Past», una scheda a testa (titolo, giorno e ora,
  quanti vanno). Niente senza corse di gruppo, niente da un'API di prima.
- **Le notifiche** e le righe della campanella delle corse di gruppo aprono
  la pagina.

## Il disegno a mano agganciato alle strade (TASK-347 parte C, ADR-0300)

In «Draw on the map» un disegno a mano (la figura «drawing», da sola, senza
altri pezzi) si aggancia alle strade mentre lo disegni, tratto per tratto,
300 ms dopo che il dito si alza: prima sul telefono, poi sul server
(`engine/matchOnPhone.ts`, parte B).

- **Sulla mappa**: il disegno come l'ha fatto il dito resta come
  **fantasma**, lo stesso giallo, sottile (2 pt) e semitrasparente (0,45).
  Sopra c'è il **percorso agganciato** in giallo pieno, come un percorso.
  Dove la strada passa a più di 40 m dal dito (`FAR_M`), quel tratto del
  percorso prende il colore `warning`. Le linee agganciate arrivano alla
  pagina con un messaggio a parte (`setAnchored`), così non cancellano mai
  la linea che il dito sta disegnando.
- **Sotto la mappa**, sopra la distanza: «Snapping to roads…» mentre un
  tratto si aggancia, poi «Roads follow your drawing: 87%». Il numero è la
  quota dei punti disegnati con una strada entro 40 m; dopo «Draw route»
  sarà la somiglianza del motore (parte C3). Non va nei post. Il numero si
  legge con VoiceOver (regione «polite»), quindi il colore non è l'unico
  segnale.
- **Fuori strada**: se un tratto è in campagna resta fantasma e la nota
  dice «No roads here: this line stays as you drew it.» nel colore
  `warning`.
- **Senza risposta** (niente rete e niente zona, o un server vecchio): il
  tratto resta fantasma senza avvisi e si riprova al tratto dopo.
- **Undo e Redo**: le risposte restano in memoria (200), quindi un Undo e
  poi un Redo ridisegnano subito l'aggancio di prima.
- La **linea a tocchi** («Line», parte D) si aggancia come il disegno a
  mano ma senza lisciatura: ogni tocco resta un angolo netto e un punto
  di passaggio (`mapdraw/tapped.ts`). Una linea a tocchi piegata o
  cancellata in parte torna una linea a mano.
- Forme, immagini pronte e pezzi non si agganciano mentre li metti: si
  ancorano con «Draw route» (parte D, sotto). Le foto arrivano nella
  parte E.
- **«Draw route» ancorato** (parte C3): un disegno a mano si chiede con
  `placement: "anchored"`, senza magnete (quello del motore). Il percorso
  resta dove e come l'hai disegnato: non viene girato, spostato né
  ingrandito, e sotto c'è il fantasma (`placed_outline`), nello stesso posto.
  Si chiede così solo a un server che risponde alla sonda
  (`GET /stroke-matches`); con un server vecchio, o senza risposta, il
  disegno va libero come prima. Se sulle strade il disegno viene più lungo
  o più corto di oltre il 10%, una nota lo dice: «On the roads your drawing
  is 53% longer: 7.6 km. It stays where you drew it, at the same size.»
- **Il punteggio dopo «Draw route»** (parte C3b): sotto il percorso di un
  disegno ancorato torna «Roads follow your drawing: N%», con la
  somiglianza del motore del percorso sullo schermo (stesso testo, già
  tradotto). Solo con un percorso: con più percorsi le tessere A, B, C
  dicono già ognuna la sua.
- **Forme, immagini pronte e pezzi ancorati** (parte D, scelte
  dell'utente del 2026-12-04): con «Draw route» una forma del catalogo
  (per nome; girata, per contorno), un'immagine pronta di «Draw» e più
  pezzi messi insieme restano dove e come sono sulla mappa
  (`placement: "anchored"`), con il fantasma e il punteggio sotto il
  percorso come il disegno a mano. Non si agganciano dal vivo: la sonda
  parte 300 ms dopo che la figura è sulla mappa, una volta per server. Un
  pezzo che sia una foto lascia tutti i pezzi liberi. Mai sull'acqua o
  sulla neve, dove il motore mette la forma da sé: lì tutto resta libero,
  anche il disegno a mano.
- **Niente «Try N km»** sotto una figura ancorata (parte D): né come
  distanza migliore sotto il percorso né sotto un errore. La riscalerebbe
  sulla mappa; la sua misura la decidi con due dita, e la nota della
  distanza dice già di quanto viene più lunga.
- **Il magnete** (parte E1): «Magnete: Fedele / Normale / Strade» sotto la
  mappa (`fit` 0,3 / 0,6 / 1,0, «Strade» di partenza); cambiarlo
  riaggancia tutto il disegno.
- **Spostare un angolo** (parte E2): con «Sposta», il dito fermo su un
  angolo di una linea a tocchi sposta solo quell'angolo; la linea resta a
  tocchi.
- **«Ricalca una foto»** (parte E3): una foto della libreria
  semitrasparente sotto il disegno, da ricalcare con «Disegna» o «Linea».
  «Sposta la foto» (un dito la trascina, due la ridimensionano) poi
  «Fatto»; «Leggera / Media / Forte»; «Togli la foto». Resta sul telefono:
  «Disegna il percorso» la toglie prima di chiedere. Se la foto non si apre:
  «Quella foto non si è potuta aprire.»

## Il kit delle pagine (TASK-523, ADR-0417)

I pezzi con cui si rifanno le pagine perché abbiano l'aspetto di
«Nutrition» e del nuovo stretching. Stanno in `apps/mobile/src/ui/`; il
vetro di barre, tab e fogli resta quello di «Capsula» (TASK-469), questo è
per il contenuto.

**I colori di sezione** (`color.section`): `draw` albicocca, `profile`
viola, `explore` ciano (anche l'account), `feed` sabbia (anche le
notifiche), `messages` verde (anche il feedback). Si usano sul riquadro in
alto, sugli anelli e sulle icone delle card; le liste lunghe restano
neutre. Ognuno tiene 3:1 su fondo, card e `border`, in chiaro e in scuro:
quanto serve a una forma. Nel tono scuro tengono anche il 4,5:1 delle
scritte, e il nome di un gruppo è nel suo colore; nel tono chiaro sono più
vivi (scelta dell'utente del 2026-11-27) e il nome del gruppo è nel colore
del testo (`inkOn` in `ui/tint.ts`: tutte le sezioni insieme, mai una sì e
una no). Il giallo resta del percorso, del logo e dell'Accesso.

| Pezzo | Che cosa fa |
|---|---|
| `tintOver` (`tint.ts`) | il «velo»: il colore di sezione steso su una card, reso come colore pieno. Al 12% (`TINT_SHARE`) testo, testo secondario e il colore stesso si leggono sul velo. |
| `SectionHeader` | l'etichetta sopra un gruppo («ACCOUNT»), intestazione per i lettori di schermo; nel colore della sezione se il gruppo ne ha una e il tono lo regge come scritta (tono scuro), altrimenti nel grigio delle etichette. |
| `SectionCard` | la card: angoli `radius.card`, titolo facoltativo, velo facoltativo. Il titolo è nel colore della sezione nel tono scuro, nel colore del testo nel chiaro. Sempre opaca. |
| `IconSquare` | il quadrato col velo dietro un'icona (36 punti); è un disegno, i lettori di schermo lo saltano. |
| `HeroCard` | il riquadro grande in cima alla pagina: il velo e un alone più forte nell'angolo, a colori pieni. Titolo e anello possono passarci sopra; il testo secondario sta sul velo. |
| `Tile` | la card piccola da toccare delle griglie a due colonne, alta almeno 88 punti. Quella scelta ha velo, bordo e nome più marcato, e lo dice ai lettori di schermo: mai il solo colore. |
| `RingStat` | un anello che si riempie col numero che conta in mezzo (l'anello e il contatore di «Nutrition»); ai lettori di schermo dice una frase sola. |

Regole per chi rifà una pagina:
- nessun colore scritto a mano: token e `tintOver`;
- le righe entrano con `ui/Cascade`; con «Riduci movimento» tutto è fermo
  e già al suo posto;
- niente di proprio nella fascia della barra o dell'header; in fondo
  `useTabBarRoom()`, sotto l'header `useUnderHeader()` (vedi «La barra in
  vetro vero»);
- sul vetro di un foglio solo `color.text` e `color.textMuted`: le card
  del kit non si posano sul vetro;
- mai un genitore con l'opacità che parte da 0 sopra del vetro vero (vedi
  «Il vetro vero e l'opacità»).

La barra delle schede non prende il colore di sezione: resta il vetro di
«Capsula» con la sua capsula trasparente (scelta dell'utente del
2026-11-27, ADR-0417 precisazione).

**Le Impostazioni** (parte C1): i nomi dei gruppi sono `SectionHeader`,
ACCOUNT nel colore dell'account (`explore`), NOTIFICATIONS in quello delle
notifiche (`feed`), FEEDBACK in quello del feedback (`messages`),
PREFERENCES e ABOUT grigi. Ogni gruppo è una card sola con le righe dentro,
separate da linee sottili, come nelle Impostazioni dell'iPhone (scelta
dell'utente del 2026-11-29, «Sì, gruppi come iPhone»); la card del nome e
dell'email resta a sé, sopra. Una riga di Impostazioni non sa se è in una
card: chiede il suo volto a `useSettingsGroup()`
(`settings/settingsGroup.ts`), che dentro il contesto `InSettingsGroup` dà
`settingsRowFace` (trasparente, una linea `hairline` in alto) e fuori dà
il gruppo di «Capsula» come prima. Una riga nuova si mette dentro la card
del suo gruppo e non deve fare altro. Dalla parte C2 (2026-12-04) ogni
gruppo è una card, anche SPORT (Sport, Gear e Strava) e NOTIFICATIONS con
la sua nota dentro. Un componente con più righe proprie, dentro una card
(`useContext(InSettingsGroup)`), le divide con `Hairline` da bordo a bordo,
non rientrate; uno con un'etichetta propria («SPORT», «STRAVA») la toglie,
perché il nome lo dà il `SectionHeader` del gruppo. Fuori da una card resta
com'era.

**I tre colori in più** (`color.hue`, parte E0): `red`, `orange`, `blue`,
come le icone delle Impostazioni dell'iPhone (scelta dell'utente del
2026-12-01, «Sì, rosso arancio blu»). Valgono le regole dei colori di
sezione: 3:1 su fondo, card, `border` e sul loro velo in ogni tono, il
4,5:1 delle scritte solo nel tono scuro (`theme/hueContrast.test.ts`).
Vanno dove andrebbe un colore di sezione: un quadratino pieno, un
contatore velato. Il rosso non è quello degli errori né delle calorie.

**Il Profilo** (parte E): foto, nome e «Edit profile» su una `HeroCard`
viola (`profile`). Favorites e My activities sono righe di una card sola,
col volto dei gruppi delle Impostazioni (`useSettingsGroup` e
`settingsRowFace`); ogni riga ha un quadratino pieno del suo colore (il
cuore `hue.red`, lo sport `profile`) col segno nel colore del fondo, che
regge 3:1 su ogni colore di sezione e su ogni `hue`. I tre contatori di
`social/FollowLists.tsx` hanno il velo del loro colore (Requests
`hue.orange`, Followers `hue.blue`, Following `messages`); quello aperto è
più forte e bordato del colore stesso, non solo più tinto. Il numero è nel
suo colore dove `inkOn` lo regge come scritta. I blocchi della pagina
entrano con `Cascade`; gli altri (badge, gruppi, disegni…) restano card a
sé, coi loro titoli.

**Il Disegno** (parte D, scelte dell'utente del 2026-12-02): in cima,
sopra «1 START», una `HeroCard` albicocca (`draw`, `route/DrawHero.tsx`)
dove la penna disegna ciò che è scelto, come lo disegna una corsa: una
forma del catalogo col nome e le misure (`≈ 1.6 × 1.4 km`, letta come
l'anteprima in scala), una parola nelle sue lettere grandi (il telefono
non ha la geometria delle lettere), un'immagine col suo contorno e i
dettagli; senza scelta il cuore, come all'Accesso. Si ridisegna quando
cambia la scelta, non la distanza. Nessun percorso giallo e nessun
punteggio prima del percorso. La scheda START è una card del kit; i
numeri dei passi sono pieni d'albicocca (`StepTitle` con `colour`, il
numero scuro o chiaro dove si legge meglio, ≥ 4,5:1). «WHAT YOU DRAW» è
fatto di card due per riga (`route/DrawKinds.tsx`): il quadratino col
velo e l'icona a linea albicocca (matita, cuore, «T», immagini), il nome
sotto; quella scelta ha il bordo albicocca, il velo e il quadratino pieno.
Restano bottoni col loro nome, detti scelti come le pillole di prima. La
forma scelta della griglia ha il bordo e il velo albicocca; la distanza
sta in una card con − e + albicocca sul velo. «Draw route» resta giallo
(il percorso), con un riflesso che lo attraversa ogni tanto mentre è
acceso: non quando è spento, non con «Riduci movimento»; lo stesso
pulsante di «Draw on the map» ce l'ha uguale. Sotto il percorso di un
disegno agganciato alle strade, «Roads follow your drawing: N%» ha
accanto un anello albicocca (`RingStat`) che si riempie fino al numero
del motore; si legge una volta sola.

**L'Esplora** (parte F1, scelta dell'utente del 2026-12-02): il titolo e
il sottotitolo fissi lasciano il posto a una `HeroCard` ciano (`explore`,
`explore/ExploreHero.tsx`) in testa alla lista, che scorre via con lei:
«Explore», la riga dei numeri del catalogo che contano da zero dentro la
stessa frase di prima (ai lettori di schermo la frase intera, una volta),
e in alto a destra tre figure gialle del percorso — cuore, stella, onda —
che la penna traccia una dopo l'altra. Nel tono chiaro il giallo non
regge 3:1 sul velo ciano e le figure stanno su una linea scura
(`onAccent`), come una traccia su una mappa chiara. Con «Riduci movimento»
figure intere e numeri subito; le figure sono un disegno, i lettori di
schermo le saltano. Senza catalogo resta «Starting within…». Le etichette
dei gruppi («NEAR YOU», «NEAR {city}», «CITY», «RECOMMENDED», «NEARBY
TOWNS», «FARTHER AWAY», «EXAMPLES IN {city}», «WORDS», «ASK FOR A ROUTE»,
«OR IN YOUR WORDS», «GROUPS NEAR YOU») sono `SectionHeader` del ciano. La
città scelta (anche «Near me») è piena di ciano col segno nel colore
scuro o chiaro che si legge meglio (`inkOnFilled`, ≥ 4,5:1 in ogni tono e
gradino). Sulle card dei percorsi la capsula di vetro della somiglianza
(TASK-469) ha davanti al «%» un anellino ciano che si riempie quanto la
somiglianza, sulla linea `border` (≥ 3:1). «Ask for a route» ha un
quadratino pieno di ciano col fumetto e la freccia nel cerchio ciano; la
lente della ricerca è ciano. Card e righe restano neutre.

**Il Feed** (parte F2, scelta dell'utente del 2026-12-02): il colore è la
sabbia di `section.feed`. Il «+» è pieno di sabbia col segno nel colore
della pagina. «Plan a live» è una riga in una card sua, come un gruppo
delle Impostazioni, col quadratino sabbia e il calendario a linea, poi
«›». «Group runs» è un `SectionHeader` sabbia; le card delle uscite stanno
su un velo sabbia (`tintOver` sulla card) e quella a cui si va ha il bordo
sabbia, con «You're going» in sabbia dove si legge, altrimenti nel colore
del testo; lo stesso nelle uscite della pagina di un gruppo. I post restano
card neutre: solo i numeri sotto il titolo (distanza, tempo, passo,
calorie) stanno ognuno in un riquadro col velo sabbia, anche nella pagina
del post, e le calorie restano rosse. Il cuore di «Like» è rosso pieno
(`hue.red`) su ogni post; la propria reazione prende il suo posto con un
battito (1 → 1,18 → 1), non quando la card arriva già con una reazione e
mai con «Riduci movimento». «Edit & run» resta giallo. I blocchi in testa al
Feed (gara, live, uscite) entrano uno dopo l'altro (`Cascade`). I contrasti
(segno sulla sabbia e sabbia su pagina, card e velo 3:1, parole sul velo
4,5:1, cuore rosso 3:1) valgono in ogni tono e gradino
(`feed/FeedColours.test.ts`).

**I Messaggi** (parte F3a, scelta 21 dell'utente del 2026-12-02): il colore è
il verde di `section.messages`; il giallo resta del percorso e del logo.
«New message» è pieno di verde, con la matita a linea e la scritta nel
colore della pagina. Nella conversazione le proprie bolle sono piene di
verde, con parole e ora nel colore della pagina; quello che una bolla porta
(un disegno, un post, una live) resta su una piastra neutra; le bolle
dell'altro restano neutre. «Send» è pieno dello stesso verde, spento finché
il campo è vuoto. Il colore della pagina sul verde vale 4,5:1 e il verde
sulla pagina 3:1, in ogni tono e gradino (`messages/BubbleColours.test.tsx`).
Nell'elenco, come le Impostazioni dell'iPhone (parte F3b), «Message requests»
è una riga in una card sua col volto di un gruppo delle Impostazioni: un
quadratino pieno dell'arancione delle richieste del Profilo (`hue.orange`)
con la busta a linea nel colore della pagina, poi il numero rosso e «›». Le
conversazioni e le chat dei gruppi stanno in una card sola, una linea sottile
fra due righe, anche nella pagina delle richieste; i numeri dei non letti
restano rossi e, senza niente da mostrare, non c'è una card vuota.

**La fine di una corsa** (parte G1, scelte dell'utente del 2026-12-02): in
cima alla fine di una corsa e degli sport su strada (a piedi, in bici,
sull'acqua) un `EndHero` albicocca (`draw`, `activities/EndHero.tsx`): il
segno dello sport in un quadratino pieno d'albicocca col segno nel colore
del fondo (`EndSquare`, come le righe del Profilo: il velo di `IconSquare`
non si vedrebbe sul velo del riquadro), la distanza grande che conta da
zero in metri e si ferma sul numero esatto («4.01 km», anche alla fine su
un percorso, dove prima era «4.0 km · 23 min»: ora il tempo sta sotto),
l'anello facoltativo con la sua parola per le fini che ne hanno uno (G2,
G4). Ai lettori di schermo «Distance: 4.01 km», una volta. I riquadri dei
numeri stanno sul velo del colore steso sul colore della pagina (`veil` di
`Tile` e `RunGrid`); le calorie restano rosse (≥ 4,5:1 sul velo in ogni
tono e gradino, `EndHero.test.tsx`). La striscia della fine piegata ha lo
stesso velo. Il colore di una fine lo dice `endColourOf`: albicocca, salvo
neve e volo, che hanno il loro. «Sleep last night» ha accanto l'anello del
punteggio (0–100), un disegno della riga che lo dice, e «Save to Apple
Health» il quadratino col cuore: nel colore dello sport quando chi li
mostra lo passa (`colour`), altrimenti neutri (anello nel colore del
testo, quadratino rialzato), come ora alla fine della corsa, della
palestra e della vasca. Share, Keep running, Done e Save restano neutri.

**La fine di una giornata sulla neve** (parte G2, scelte dell'utente del
2026-12-02 e 2026-12-03): sci di pista, fondo, scialpinismo e ciaspole
finiscono nell'azzurro ghiaccio (`sport.snow`, `endColourOf`). In cima
l'`EndHero`: la distanza per sci, fondo e ciaspole, il dislivello per lo
scialpinismo. Lo sci di pista ha l'anello «Skied» (la parte della traccia
sciata, non sugli impianti: «Skied: 67%» ai lettori di schermo), lo
scialpinismo l'anello «Time up» (il tempo in salita sul tempo totale;
nessun anello senza quote); fondo e ciaspole nessun anello. I riquadri
stanno sul velo azzurro; nelle fasi dello scialpinismo un quadratino pieno
al posto dell'orologio, azzurro per le salite, neutro per discese, impianti
e cambi. Nelle sezioni della giornata la scheda scelta è piena d'azzurro.
In «How was the snow?» ogni neve ha il suo segno accanto alla parola
(fiocco, righe del gatto, scintille, sole, palle di neve; bianchi, tinti
come la parola), la neve scelta è piena d'azzurro col testo e il segno nel
colore della pagina, e mentre la si sceglie il segno si muove a modo suo
(gira, scorre, luccica, ruota, rimbalza) e attorno al bottone parte la sua
animazione, circa un secondo: fiocchi che salgono, le righe del gatto che
scorrono sotto, luccichii agli angoli, gocce e palle di neve che cadono.
Nessuna animazione con «Riduci movimento»; segni e animazioni sono nascosti
ai lettori di schermo (la parola basta). Senza `colour`, `DayChoices` resta
com'era (la neve di un giorno, di un comprensorio).
**La vasca** (parte G3, scelte dell'utente del 2026-12-02): la nuotata in
vasca è turchese (`sport.pool`). Mentre si nuota, accanto a «Pool swim ·
25 m» il segno della vasca in un quadratino pieno di turchese
(`EndSquare`), e il cronometro, grande, con le vasche e le calorie (rosse)
in un `HeroCard` turchese; «Paused», «Share live», «Pause» e «Stop» come
prima. Alla fine, lo stesso quadratino sopra «How many lengths?»; − il
numero delle vasche + nel `HeroCard`, il numero grande come quello delle
altre fini, senza riquadro suo salvo il bordo rosso quando non è valido;
Distance, Time, Pace /100 m e Calories in riquadri col velo del turchese,
due per riga (le vasche non si ripetono: sono il numero in alto). La
frequenza cardiaca sta in una card: il cuore nel quadratino turchese,
«Time in zones» con un punto turchese, ogni zona col nome e il tempo e
sotto una barra turchese del suo tempo, la più lunga a tutta larghezza; le
barre crescono da sinistra, ferme con «Riduci movimento»; ai lettori di
schermo ogni zona come prima («Zone 3 Tempo · 12:05»). Il quadratino di
«Save to Apple Health» e l'anello del sonno sono turchesi; «Discard» come
prima, «Save» giallo. Alla fine della palestra la frequenza resta com'era.

**Il volo** (parte G4, scelte 22–26 del 2026-12-02): l'indaco dell'aria
(`color.sport.air`). Alla fine di un volo l'`EndHero` indaco con la
distanza; in una gara a piedi e in volo l'anello «In the air», il tempo in
volo sul tempo a piedi più quello in volo («In the air: 71%» ai lettori di
schermo), e Total / On foot / In the air in una card sola con una linea
sottile fra due righe, a piedi un quadratino neutro, in volo uno indaco; i
riquadri sul velo; la card della gara ha un bordo sottile (sta su un foglio
del suo stesso colore); «Flight analysis» una riga col quadratino, sul fondo
rialzato. Export, Share,
Keep running e Done restano come prima, neutri. Nella pagina del volo
«Ready to fly» è un `HeroCard` indaco col quadratino del parapendio e il
punto del GPS pronto indaco (non più giallo); «Takeoffs» e ogni riga di
«Your best flights» hanno il loro quadratino indaco con «›»; i giorni volati
del mese sono pieni d'indaco, il numero nel colore che si legge meglio
(`inkOnFilled`). Le icone sono le Lucide che l'app ha già (`air/flightIcons.ts`:
montagna, cronologia, righello, vento, segnaposto, curva). La striscia della
fine piegata di un volo ha il velo indaco. I blocchi entrano uno dopo l'altro
(`Cascade`); un blocco senza niente da mostrare non prende posto.

**La modalità sci** (parte G5, scelte dell'utente del 2026-12-02): le
quattro pagine della modalità sci sono nel blu ghiaccio della neve
(`sport.snow`). «Today»: la stazione del giorno col suo meteo e «Change»
in un `HeroCard` blu ghiaccio, a sinistra il segno dello sci in un
quadratino pieno del colore (`EndSquare`); «Record your day» resta giallo.
«Days»: la stagione in un `HeroCard` (il quadratino, «Season 2026/27», i
metri scesi grandi che contano da zero, fermi con «Riduci movimento», e
sotto «Vertical this season»), poi Days, Distance, Descents, Lifts, Top
speed e On snow in riquadri col velo del blu, tre per riga; «Your days»
nel colore dove il tono lo legge come parola, e i giorni in una card
sola come i gruppi delle Impostazioni, ogni riga col quadratino dello
sci, il giorno e la stazione, km e tempo sotto, e «›». Il giorno aperto è
come la fine dello sci: «Summary · Map · Runs» con la scheda scelta piena
di blu, i km sciati grandi nel `HeroCard` con l'anello «Skied» (sciati sul
totale del giorno), Descents, Vertical, Top speed, Lifts, Time e Total in
riquadri col velo; un giorno salvato prima delle parti ha la distanza in
alto e il tempo in un riquadro col velo.
