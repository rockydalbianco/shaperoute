# TASK-666 — Il rinnovo grafico «nero e giallo»: il giallo colore dell'app, sezioni con l'alone, numeri in grassetto, pulsanti a pillola

**Stato**: In corso · parte 0 aperta il 2026-12-22: la direzione è
approvata dall'utente («Sì, vai avanti»); le domande rimaste sono sotto,
una alla volta, ognuna quando arriva la sua parte. Parti **A** (PR #2423)
e **B** (PR #2432) in `main` il 2026-12-22, con l'interruttore spento:
nell'app non cambia niente. Parte **C1** (la scheda del Feed, PR #2440)
in `main` b996962b, spenta. Parti **C2** (le schede «All / Following» e
l'alone del Feed, PR #2448), **C3** (la pagina del post, PR #2453) ed
**E** (il Profilo, PR #2454) in `main` il 2026-12-23, spente. Parte **F**
(la barra delle schede) in `main` il 2026-12-23, spenta: **F1** = PR
#2458 (7b66d4d3), **F2** = PR #2460 (9f4ab8a3). **Giro di foto**
preparato, niente avviato: al «simulatore tuo» del Coordinatore dopo 552
N1, **senza aspettare H** (vedi «Il giro di foto»). Parte **H** (il
selettore del Profilo, scelte 2 e 6 dell'utente): **PR #2477 in `main`
20006c46** il 2026-12-23, spenta, con «Week» nelle quattro lingue (sì
dell'utente); le foto di A–F2 hanno il «Sì, mi piace» dell'utente
(2026-12-23); **le foto di H e il giro di G fatti** al simulatore il
2026-12-23 (10:14–10:27), mandati all'utente in quattro tavole. **G1**
(il campo e le zone di gioco tengono l'arancione) = **PR #2499 in
`main`** il 2026-12-23, spenta. Parte **D** («Save» giallo e «Discard»
rosso alla fine di una corsa) = **PR #2503 in `main`**, spenta. **G3**
(il bordo scuro del giallo di `gymStyles.primary` nel tono chiaro) =
**PR #2508 in `main`**, spenta. **Scelta 9: «Sì, gialle»** (2026-12-25).
**G2**, prima metà (la prop `pageTabs` di `Segmented`) = **PR #2513 in
`main`** il 2026-12-25, spenta, nessuna pagina la usa ancora; la riga nel
Cibo è di TASK-694 (avvisata: sì dell'utente e nome della prop); la
barra della registrazione aspetta #1798. **Copia per le foto pronta** su
`main` c0a5fd98. **G4** (la «%» leggibile sulle zone calde di
`CourtHeat`, non dietro l'interruttore) = **PR #2538 in `main`** il
2026-12-25. **Piano del Coordinatore (2026-12-25)**: niente turno al
simulatore adesso; l'aspetto entra acceso con `isPreview()` nell'app di
prova dopo la prossima, così l'utente lo giudica usandolo, e il secondo
giro di foto si fa subito prima. **Z1** (l'accensione nella sola app di
prova) = **PR #2543**, non più bozza dal 2026-12-26: via del Coordinatore,
**il secondo giro di foto al simulatore è saltato** (l'utente giudica sul
telefono, acceso solo nell'app di prova; tono chiaro e testo grande sui
Mac di GitHub con TASK-698). **In `main` il 2026-12-26 (c5f595fe)**:
l'aspetto arriva sull'app di prova col prossimo aggiornamento, che
chiede il Coordinatore; poi la prova dell'utente sul telefono, le sue
osservazioni, le correzioni, e solo allora l'unica domanda
sull'accensione per tutti. La riga del Cibo è già in
`main` (694 A1). Dal giro sono
uscite cose che stonano (vedi G): per questo **la domanda
sull'accensione non è stata fatta**; prima G2 intera e il secondo turno
al simulatore. **Accensione solo col sì dell'utente a tutte le foto, H
compresa.**
**Fase**: 5 · **Branch**: `docs/TASK-666-part-0` (spinto senza PR, nel
lotto del Coordinatore); il codice in `feat/TASK-666-a-…`, una PR per parte
**ADR**: ADR-0485 (numero dal Coordinatore, fork 7): modifica esplicita
della regola 1 di «Il tema» in `UI.md`, di ADR-0293 (titoli leggeri) e di
ADR-0417 con la sua precisazione sulla barra delle schede
**Dimensione**: L, in parti piccole · **Migrazione**: nessuna · **Server,
motore, nativo, privacy**: nessuno · **Esce con**: OTA; tutto dietro un
interruttore spento, l'accensione alla fine col sì dell'utente sulle foto

## Obiettivo

Dare a tutta l'app un aspetto solo, **nero e giallo**: il giallo di MuW
non è più soltanto il percorso, è il colore dell'app. In cima alle sezioni
un alone giallo sul nero; i numeri che contano grandi e in grassetto, con
l'etichetta piccola sopra; schede nere piene; una sola famiglia di pulsanti
a pillola in cui il giallo pieno dice qual è la cosa da fare («Save»,
«Start», «Draw route»). Si rifanno il Feed e la pagina del post, la fine
di un'attività, il Profilo e, attraverso i token, le altre sezioni.

## Da dove viene

Richiesta dell'utente del 2026-12-22 (sessione «Grafica app con colori nero
e giallo»), con quattro schermate di Strava come spunto (dettaglio di
un'attività, profilo, Progress): «migliora la grafica dell'app tenendo i ns
colori ma prendi spunto da queste foto… aggiungi colori sezioni alla ns
stile sempre nero e giallo, fai il Feed e tutte le altre sezioni, magari
migliora tutti i pulsanti dell'app come salva un'attività».

La proposta, cinque tavole (Feed, pagina dell'attività, Profilo, fine
attività con «Save», i pulsanti) e le note con ciò che cambia, sta sul
canvas privato https://claude.ai/artifact/LoMEFjjJ9CW5a1i3Q3961d. I numeri
delle tavole sono d'esempio.

## Paletti (non si discutono)

- **Da Strava si prende lo spunto, non l'aspetto**: gerarchia, densità,
  ordine delle informazioni. Niente arancione, niente icone, nomi o
  disposizioni riconoscibili come loro (Coordinatore, 2026-12-22). Per
  questo sulla tavola del Profilo la striscia «Progress / Activities / … /
  More» con l'icona sopra la parola è stata tolta la sera stessa.
- **Nessun colore scritto a mano**: tutto da `src/theme/tokens.ts`; un
  colore nuovo è un token nuovo, con la sua prova di contrasto.
- **Sul giallo il testo è scuro** (`onAccent`); i minimi restano: 4,5:1 le
  scritte, 3:1 le forme, in tutti e due i toni e a ogni passo di luminosità.
- **Restano i colori dei dati e degli sport**: calorie rosse (`energy`),
  cibo verde (`food`), proteine, carboidrati e grassi, i colori di
  «Readiness», del meteo e dello stretching, la neve, la vasca e il volo
  (`sport.*`), «Start here» ciano, chi corre blu, il cuore di «Like» rosso.
  Sono scelte dell'utente già prese; il rinnovo non le tocca.
- **Il vetro resta**: barre, schede e fogli di «Capsula» (TASK-469,
  ADR-0383) e il vetro dei tasti (TASK-561, ADR-0441) sono la base; qui
  cambiano colore e gerarchia, non il materiale.
- **Mai il solo colore**: una scelta fatta, una scheda aperta, il parziale
  più veloce hanno anche peso, forma o parola. Con «Riduci movimento»
  niente animazioni nuove; VoiceOver e TalkBack leggono come oggi.
- **Nessun testo nuovo senza le cinque colonne approvate.** Le frasi delle
  tavole («Well done.», «Four down, one to go.», «Your run, up close») sono
  segnaposto: non entrano nell'app finché l'utente non le approva.
- **Niente a metà in mano agli utenti**: ogni parte entra in `main` dietro
  l'interruttore spento; con l'interruttore spento l'app è identica a oggi.

## Cosa c'è oggi (letto su `origin/main` fb6b331f, 2026-12-22)

- `theme/tokens.ts`: `accent` `#FFD02B`, che per regola «significa una cosa
  sola» (il percorso e il comando che lo produce, più le eccezioni scelte
  dall'utente); due toni, scuro e chiaro, in cinque passi (`SHADES`,
  `paletteOf`); i colori di sezione `section.draw/profile/explore/feed/
  messages` (albicocca, viola, ciano, sabbia, verde) e i tre in più
  `hue.red/orange/blue`; la scala `font` con titoli grandi e **leggeri**
  (`display` 300, `title` 400).
- I colori di sezione sono usati da 34 file dell'app e nominati da 33 file
  di test; `font.title` e `font.display` da 48 file; `HeroCard` da 12.
- `src/ui/`: il kit delle pagine di TASK-523 (`HeroCard` con velo e alone
  del colore di sezione, `SectionCard`, `SectionHeader`, `IconSquare`,
  `Tile`, `RingStat`, `tintOver` e `inkOn` in `tint.ts`) e il vetro
  (`Glass`, `buttonGlass.ts` con i tre volti `plain`, `round`, `primary`,
  usato da 25 file).
- Il Feed (`feed/FeedPost.tsx`, `SummaryBoxes.tsx`, `PostActions.tsx`,
  `PostPage.tsx`): post su card neutre, i numeri in riquadri col velo
  sabbia, il «+» pieno di sabbia.
- La fine di un'attività (`activities/RunEnd.tsx`, `EndHero.tsx`): riquadro
  albicocca con la distanza che conta da zero; «Share», «Keep running»,
  «Done» e «Save» neutri, «Discard» in fondo.
- Il Profilo (`screens/ProfileScreen.tsx`): `HeroCard` viola, righe con
  quadratini pieni, contatori col velo del loro colore.
- La barra delle schede (`tabs/TabBar.tsx`): capsula di vetro, la scheda
  aperta su una capsula del testo al 12%, senza colore (scelta dell'utente
  del 2026-11-27, dopo aver visto nel simulatore la capsula colorata).
- Nessuna PR, branch, worktree o sessione «TASK-666» prima di questa
  (controllo del 2026-12-22).

## Le scelte dell'utente

1. **La direzione** (2026-12-22). Domanda: «Approvi questa direzione, col
   giallo al posto dei colori di sezione?», con i quattro punti scritti in
   chiaro e sul canvas. **Risposta: «Sì, vai avanti».** L'altra risposta
   offerta era «Tieni i colori sezione». I quattro punti:
   - **a. Il giallo**: oltre al percorso è l'azione principale di ogni
     pagina e l'alone in cima alle sezioni (cambia la regola 1 di «Il
     tema»).
   - **b. I colori di sezione** (sabbia, viola, ciano, albicocca, verde)
     lasciano il posto al giallo (cambia ADR-0417); dati e sport restano.
   - **c. Titoli e numeri in grassetto** (cambia la regola 1 di ADR-0293).
   - **d. Nella barra in basso la scheda aperta è gialla** (cambia la
     precisazione di ADR-0417 del 2026-11-27). Detto all'utente che allora
     aveva scelto la barra senza colore; da rivedere nel simulatore prima
     dell'accensione, come allora.

2. **Il selettore del Profilo** (2026-12-23; «Week / Activities /
   Drawings / Badges» sulla tavola 3: una struttura nuova della pagina,
   non solo un colore). Domanda: «Rimando anche il selettore del Profilo
   a una parte sua?», con la proposta di farlo dopo. **Risposta: «Fallo
   ora».** L'altra risposta offerta era «Sì, dopo». È la parte **H**, con
   le sue voci decise insieme, una domanda alla volta.
6. **Cosa sta sotto le quattro voci** (2026-12-23, parte H). Domanda: «Va
   bene questa divisione delle quattro voci del Profilo?», con la
   divisione scritta in chiaro: sempre in cima la scheda con «Edit
   profile» e chi segue; **Week** = la pagina di oggi meno ciò che prende
   una voce sua; **Activities** = la lista di «My activities» sul posto,
   al posto della riga che apre la sua pagina; **Drawings** = la
   galleria; **Badges** = i badge; solo sul proprio profilo; fuori da
   questa parte la scheda «This week» con la barra, «By sport» e il conto
   dei badge della tavola. **Risposta: «Sì, così».** L'altra risposta
   offerta era «La cambio io».
5. **«Share profile»** (2026-12-23; il tasto della tavola 3, che nell'app
   non esiste: una funzione nuova con una parola nuova in cinque lingue).
   Domanda: «Rimando «Share profile» a dopo il nuovo aspetto, come lavoro
   a sé?». **Risposta: «Sì, rimanda».** L'altra risposta offerta era
   «Fallo adesso». Non entra in TASK-666: è un task suo dopo l'accensione
   (vedi «Dopo»).
7. **Il selettore sul profilo degli altri** (2026-12-23; la parte H lo
   mette solo sul proprio profilo, quello degli altri ha una pagina
   diversa con meno blocchi). Domanda: «Rimando il selettore sul profilo
   degli altri a dopo l'accensione?». **Risposta: «Sì, dopo».** L'altra
   risposta offerta era «Fallo adesso». Si decide dopo aver visto il
   proprio acceso (vedi «Dopo»).
8. **Le foto di A–F2** (2026-12-23). Domanda: «Ti piace così il nuovo
   aspetto nelle sette immagini?». **Risposta: «Sì, mi piace».** Non è il
   sì all'accensione (vedi «Il giro di foto»).

9. **La voce aperta dei selettori e della barra della registrazione**
   (2026-12-23, dal giro di G). Oggi con l'aspetto acceso: Profilo = voce
   aperta gialla (H), Feed = riga gialla, Esplora = chip scelto giallo;
   Cibo («Diary / My plan / Recipes») e le scelte dentro i moduli (la
   partenza in Draw, «Who can see it») hanno la voce aperta grigia; la
   barra «Compass / Map / Data» della registrazione ha la voce aperta
   **blu** (`color.you`, TASK-431 / ADR-0359: è una scelta dell'utente di
   allora). Domanda: «Porto al giallo la voce aperta in Cibo e nella barra
   della registrazione, lasciando grigie le scelte dentro i moduli?».
   Proposta: sì — giallo dove si cambia pagina, grigio dove si compila
   una scelta, così il giallo resta navigazione e azione principale.
   **Risposta (2026-12-25): «Sì, gialle».** Vale per il Cibo e per la
   barra della registrazione; gli altri usi di `Segmented` (accesso,
   galleria della sfida, fasi del volo, Draw…) non sono stati chiesti e
   restano grigi.

Ancora da chiedere, una alla volta, ognuna quando arriva la sua parte:

3. **Le frasi in cima alle sezioni** (i titoli sull'alone). Proposta: nella
   prima uscita nessuna frase nuova, l'alone porta i titoli che le pagine
   hanno già; le frasi nuove, se le si vuole, in cinque colonne.
4. **L'accensione**: con le foto dal simulatore di ogni pagina, nei due
   toni. È il sì che accende l'interruttore; poi un OTA del Coordinatore.

## Decise dall'agente su delega dell'utente (tecniche)

1. **Un interruttore solo**, `theme/blackYellow.ts`: `BLACK_YELLOW_ON =
   false`. Tutto il rinnovo lo legge; spento, l'app è quella di oggi al
   pixel.
2. **Il cambio passa dai token, non dalle pagine.** Con l'interruttore
   acceso `paletteOf` dà alle cinque `section.*`, a `hue.orange` e a
   `hue.blue` il giallo dell'app: i 34 file che oggi chiedono un colore di
   sezione diventano gialli senza essere toccati. `hue.red` resta rosso
   (il cuore). Le pagine si toccano solo dove cambia la disposizione
   (numeri del post, fine attività, Profilo, barra).
3. **Il tono chiaro resta.** Sul bianco il giallo `#FFD02B` vale 1,5:1 e
   non regge né come scritta né come forma: nel tono chiaro il colore di
   sezione è un'ocra dello stesso giallo che tiene 3:1 come forma, e i nomi
   restano nel colore del testo con `inkOn`, come già fa ADR-0417
   (precisazione 2). Il pulsante pieno resta giallo col testo scuro in
   tutti e due i toni, col bordo scuro nel chiaro come la linea del
   percorso. I valori esatti escono dalle prove di contrasto della parte A.
   *Usciti dalla parte A*: nel tono scuro il giallo del marchio a ogni
   passo (almeno 6,1:1 su pagina e schede, 4,7:1 sul binario degli anelli);
   nel tono chiaro l'ocra `#604600` al passo più scuro → `#946C00` al più
   chiaro (`sectionYellow`), almeno 3,8:1 su pagina e schede e 3,2:1 sul
   binario. Altre quattro coppie provate cadevano sotto 3:1 sul binario.
   *Il bordo scuro del tasto pieno nel tono chiaro* non è nella parte B
   (lì il tasto è come «Draw route» oggi, senza bordo): arriva con C1.
   Fatto in C1: `pillColours("primary")` dà il bordo del colore delle
   parole (`onAccent`) dove il giallo non arriva a 3:1 su pagina e schede,
   cioè in tutto il tono chiaro; nel tono scuro il bordo resta giallo.
4. **Il grassetto è nella scala `font`**: con l'interruttore acceso
   `display`, `title`, `heading` e `cardTitle` salgono di peso (700, 700,
   700, 600); i 48 file che li spandono seguono da soli. I corpi non
   cambiano; `noHandFontSize` resta com'è.
5. **L'alone** è un token (`glow`: quanta parte di giallo, quanto largo) e
   vive in `HeroCard`, che l'alone lo ha già: acceso, è più largo e giallo
   in ogni sezione. Nessun gradiente scritto nelle pagine.
   *Cambiato nella parte B (2026-12-22, d'accordo col Coordinatore)*:
   `HeroCard.tsx` non si tocca. La scheda grande prende già il colore di
   sezione, quindi il suo alone diventa giallo da solo coi token; e
   TASK-669 (condivisione della palestra) ne importa `HERO_HALO_SHARE` e
   `tintOver`. L'alone in cima a una pagina è un pezzo suo, `ui/Glow.tsx`
   (decisione 11); niente token `glow`.
6. **Una famiglia di quattro pulsanti**, in un file nuovo `ui/PillButton.tsx`
   sopra `buttonGlass`: `primary` (giallo pieno, testo scuro in grassetto,
   uno per pagina), `secondary` (contorno e testo gialli nel tono scuro),
   `neutral` (com'è oggi il tasto grigio col bordo `borderStrong`),
   `danger` (testo rosso, bordo neutro, mai pieno). Alti almeno
   `MIN_TAP_SIZE`. I tasti esistenti passano alla famiglia una pagina alla
   volta, dentro la parte della loro pagina.
7. **I numeri**: un pezzo nuovo `ui/StatBlock.tsx` (etichetta `detail` in
   `textMuted` sopra, numero in grassetto con `tabular-nums`), usato da
   post, pagina del post, fine attività e Profilo.
8. **File nuovi dove si può**, per non entrare nei file di altri task; i
   file occupati (elenco del Coordinatore del 2026-12-22, da richiedere
   ogni volta) si toccano solo dopo il loro task: `activities/RunEnd.tsx` e
   `screens/RunDashboard.tsx` (592 E2), `profile/UserProfilePage.tsx` (592
   E3), `gym/WorkoutScreen.tsx` (613 B → 623 B2 → 630 B), `gym/GymEnd.tsx`
   (638 A, 664), `nutrition/TargetSheet.tsx` e `DiaryView` (647, 629),
   `air/Logbook*` (645 B), `trainingmode/TrainingWorkoutsPage.tsx` (634 B),
   `groupRuns/**` (610 B2), `about/**` (624).
9. **Le prove**: ogni parte ha i suoi test deterministici; i contrasti del
   giallo come colore di sezione, nei due toni e a ogni passo, in file di
   test nuovi accanto a `sectionContrast.test.ts`. Niente simulatore, Metro
   o jest senza il «turno tuo» del Coordinatore.
10. **I nomi della parte A** (PR #2423): `paletteIn(choice, acceso)` è la
    tavolozza con l'aspetto acceso o spento; `paletteOf(choice)` resta a un
    argomento (è passata a `map` in più punti) e legge l'interruttore;
    `fontOf(acceso)` la scala dei caratteri, `font` legge l'interruttore.
    «Spento = identico» è provato voce per voce contro
    `theme/blackYellowBefore.json`, la fotografia di ciò che `tokens.ts`
    dava su `main` fb6b331f, scritta da una prova usa-e-getta prima di
    toccare il file (un quinto file, accettato dal Coordinatore). Si toglie
    con l'interruttore.
11. **L'alone di pagina** (`ui/Glow.tsx`, parte B): otto dischi di colore
    pieno uno dentro l'altro, perché l'app non ha una libreria di
    sfumature; al centro il 20 % del colore sopra la pagina, meno del 24 %
    della scheda grande, così il titolo (almeno 7,6:1) e la riga secondaria
    (almeno 4,7:1) si leggono anche scritti sopra, in ogni tono e passo. Al
    24 % la riga secondaria scendeva a 4,2:1.
12. **Il tasto spento** si attenua tutto, giallo compreso, al 40 %: lo fa
    una cornice attorno al `Tap`, perché `Tap` tiene per sé l'opacità del
    tasto (come già dice `route/SurprisePill.tsx`).
13. **I tasti leggono l'aspetto, non l'interruttore**: `PillButton` prende
    i colori da `paletteIn(tone, true)`, perché nessuna pagina lo mostra a
    interruttore spento. Le parole del `secondary` passano da `inkOn`:
    gialle nel tono scuro, del colore del testo nei passi più chiari del
    tono chiaro, dove l'ocra non regge 4,5:1. Il `danger` sta sulla pagina
    o su una scheda, non su un fondo rialzato: lì il rosso scende sotto
    4,5:1 in tre passi.
14. **La parte C in tre PR** (decisione 8, file nuovi dove si può): la
    variante nuova di un pezzo va in un file nuovo e il file esistente
    sceglie con l'interruttore in poche righe. Le prove nuove accendono
    l'interruttore con un mock di `theme/blackYellow`; quelle di oggi
    restano verdi senza essere toccate.
15. **I numeri della scheda del Feed a 17 punti, non a 20** (C1):
    `StatBlock` ha una misura `small` (17, in grassetto) ed è quella della
    scheda, perché una riga di quattro — una corsa con le calorie — deve
    avere i numeri grandi come una riga di tre (TASK-474), e a 20 quattro
    numeri con l'unità non ci stanno senza rimpicciolirsi. **È una
    differenza dalla tavola approvata dall'utente (20): si mostra nelle
    foto prima dell'accensione**, vedi la parte Z; se l'utente vuole il 20,
    la riga di quattro va ripensata (due righe, o l'unità più piccola).
    Il numero non ha interlinea fissa (la lezione di TASK-474 scritta in
    `SummaryBoxes`): due punti di margine tengono l'altezza che aveva. Un
    numero troppo lungo si restringe fino al 75 %, mai sotto il suo nome.
16. **L'aggancio in `feed/PostActions.tsx`** (C1; il file è della bozza
    #2347, TASK-482 E3): +12 −1, concordato col Coordinatore prima del
    commit. La funzione interna `Action` diventa l'unico ramo — accesa
    `LookAction` di `feed/PostActionsLook.tsx`, spenta quella di oggi, che
    cambia solo nome in `PlainAction` — e riceve un `count` facoltativo per
    «Like» e «Comment». Così le quattro chiamate restano dove sono e la
    condizione che decide se «Share» c'è resta una sola, che è ciò che
    #2347 cambia. Spenta, `count` non arriva a nessun elemento.
17. **Le schede a riga** (C2, `feed/FeedTabsLine.tsx`): i nomi sulla
    pagina a 15 punti, quello aperto in grassetto nel colore del testo con
    una riga di 3 punti del colore del Feed sotto, larga quanto il nome;
    gli altri in `textMuted`, come nella tavola (in un `Segmented` il
    grigio sembrava «spento», TASK-361: qui a dire dove si è c'è la riga).
    Ai lettori di schermo dicono ciò che dice il `Segmented` di oggi:
    ogni scheda un **button** con lo stato **selected** (non tab/tablist),
    così le prove di oggi valgono anche accese. Nessuna animazione della
    riga in questa prima uscita. I colori da `paletteIn(tone, true)`, come
    i tasti (decisione 13). Contrasti provati in ogni tono e passo, sulla
    pagina e sull'alone al suo massimo: nomi almeno 4,5:1, riga almeno
    3:1. **La riga sottile sotto tutta la fila, che la tavola aveva, non
    c'è**: nella barra vera in fondo c'è il «+» e si fermerebbe a metà; si
    mostra nelle foto (parte Z). L'alone del Feed è il primo figlio della
    pagina, fuori dal flusso e senza tocchi; c'è anche senza account.
    `FeedScreenLook.test.tsx` accende e spegne l'interruttore nello stesso
    file con un mock a lettura viva (`turnLook`).
18. **I totali del Profilo non sono uno `StatBlock`** (E,
    `profile/ProfileTotalsLook.tsx`): lo `StatBlock` si stringe fino a
    0,75 e poi taglia, giusto in una riga di una scheda; un totale sta in
    un terzo di pagina e «12345 km» con i caratteri grandi non ci
    starebbe. Nome e numero sono una riga che si stringe quanto serve
    (come i totali di oggi), senza altezza di riga né altezza fissa: è la
    condizione del Coordinatore («non si tagliano, con una prova»). Il
    numero in grassetto **sotto** il nome, l'unità piccola e grigia dopo
    come oggi, i tre riquadri di oggi, la stessa frase ai lettori di
    schermo («Distance, 42.3 km»).
19. **«Edit profile» resta sulla scheda in cima** (E): accesa è il tasto
    `neutral` del kit al posto della pillola colorata della scheda. Il
    suo bordo sul velo giallo della scheda tiene 3:1 in ogni tono e passo
    (minimo 3,05), le parole 8,2:1; sull'alone nell'angolo, dove può
    passare sotto l'estremità destra del tasto in una scheda bassa, il
    bordo scende a 2,2:1 (come la pillola di oggi): si guarda nelle foto.
    La cima del Profilo **resta la scheda di oggi**, non l'intestazione
    aperta della tavola 3.
20. **La capsula della scheda aperta ha i colori del tasto giallo** (F1,
    `tabs/tabLook.tsx`, da `pillColours("primary")`): fondo giallo, bordo
    di 1 punto, segno scuro (13,5:1 sul giallo). Nel tono scuro il giallo
    si trova da solo (almeno 6,1:1 su ogni fondo); nel tono chiaro no
    (1,1–1,5:1) e la trova il bordo scuro, come per i tasti (decisione 3).
    Il colore del testo sul giallo nel tono scuro vale 1,3:1: per questo
    **ogni** segno aperto diventa scuro. Posto, misure, aree di tocco,
    ruoli e gesti della barra non cambiano. Il numero rosso dei messaggi
    non si tocca: il rosso sul giallo vale 3,1:1 in ogni tono e passo, il
    numero sul rosso 4,6:1 (prova in `TabBarLook.test.tsx`).
21. **Il segno segue la capsula, non la pagina** (F1, condizione del
    Coordinatore): quanto un segno è scuro dipende da quanta capsula ha
    sotto (`useTabCovers`): tutta finché il segno è dentro la capsula,
    niente quando il bordo l'ha lasciato, in proporzione in mezzo, e di
    nuovo a un giro di barra. Vale per lo scatto e per il dito che
    trascina le pagine: mai un segno scuro sulla barra scura né uno
    chiaro sul giallo. Con «Riduci movimento» niente scorre: la capsula
    appare in dissolvenza dove va e il segno si scurisce con quella
    stessa dissolvenza.
22. **Le facce proprie di una scheda sono disegnate due volte** (F1,
    `LookFace`): spenta e accesa una sull'altra, mostrate dalla stessa
    copertura, come già le icone della barra. Alla faccia accesa il
    colore lo dice la barra con un contesto che di suo vale il colore del
    testo: fuori dalla barra accesa (interruttore spento, la barra del
    browser di TASK-594, una prova) ogni faccia resta com'era. Lo leggono
    la foto del profilo (`useTabSignLit`, l'anello) e le icone delle
    modalità (`useTabSign`, F2).
23. **Le icone delle modalità prendono il colore dalla barra** (F2): i
    nove `*TabIcon.tsx` avevano la stessa riga e hanno lo stesso cambio
    (`useTabSign(selected, useTabIconBright())`). Una prova di guardia
    (`tabs/tabIconsUseSign.test.ts`) trova da sola ogni `*TabIcon.tsx`
    dell'app e fallisce se uno non usa `useTabSign`: l'icona della
    prossima modalità non resta chiara sul giallo.

## Testi

Nessuno nella parte A e nella parte B. Dove una parte ha bisogno di una
parola nuova, la tabella in cinque colonne viene qui prima del codice,
approvata dall'utente in chat.

## Le parti

Una PR per parte, ognuna con la sua lista file approvata dal Coordinatore
prima del codice, tutte spente finché Z non accende.

### A — i token e l'interruttore (una PR, solo app, niente che si veda)

Lista prevista, da rileggere su `main` del giorno:

```
apps/mobile/src/theme/blackYellow.ts               (nuovo: interruttore spento)
apps/mobile/src/theme/tokens.ts                    (sezioni e hue gialli, ocra del tono chiaro, glow, pesi di font, se acceso)
apps/mobile/src/theme/blackYellow.test.ts          (nuovo: spento = oggi, acceso = giallo)
apps/mobile/src/theme/blackYellowContrast.test.ts  (nuovo: 4,5:1 e 3:1 nei due toni, a ogni passo)
```

Criteri: con l'interruttore spento ogni valore che esce da `tokens.ts` è
uguale a prima (provato confrontando `paletteOf` e `font` spenti con i
valori di oggi); acceso, sezioni e `hue.orange/blue` sono il giallo (ocra
nel chiaro) e i contrasti tengono in ogni tono e passo; le prove di guardia
dell'app (`noHandFontSize`, `palettes`, `sectionContrast`, `hueContrast`)
restano verdi senza essere toccate.

**Fatta**: PR #2423, in `main` 2d896e6b il 2026-12-22. Cinque file: i
quattro qui sopra più `theme/blackYellowBefore.json` (decisione 10). Niente
token `glow` (decisione 5). In locale 235 prove del tema e 258 di guardia
verdi, poi la CI.

### B — il kit: alone, pulsanti, numeri (una PR, spenta)

`ui/HeroCard.tsx` (l'alone dal token), `ui/PillButton.tsx` e
`ui/StatBlock.tsx` nuovi coi loro test, `ui/tint.ts` se l'ocra chiede una
riga a `inkOn`. Nessuna pagina cambiata.

**Fatta**: PR #2432, in `main` 86c8e2e2 il 2026-12-22. Sei file, tutti
nuovi: `ui/PillButton.tsx`, `ui/StatBlock.tsx`, `ui/Glow.tsx` e i loro
test. `HeroCard.tsx` e `tint.ts` non toccati (decisioni 5, 11, 13). Nessuna
pagina importa ancora i tre pezzi. Prima prova fatta dalla CI (il Mac era
occupato dal taglio nativo): 13 controlli su 13.

### C — il Feed e la pagina del post (tre PR, spente)

`feed/FeedPost.tsx`, `SummaryBoxes.tsx`, `PostActions.tsx`, `PostPage.tsx`,
`FeedTabs.tsx`, il «+» del Feed: numeri con `StatBlock`, «Edit & run»
`secondary`, la scheda aperta con la riga gialla sotto; nella pagina del
post la sezione con l'alone e le schede di parziali, zone del cuore,
dislivello e meteo che l'app ha già.

Divisa in tre (decisione 14), ognuna con la sua lista al Coordinatore:

- **C1 — la scheda del Feed: numeri e azioni.** `feed/SummaryStats.tsx` e
  `feed/PostActionsLook.tsx` nuovi coi loro test; poche righe in
  `feed/SummaryBoxes.tsx` e `feed/PostActions.tsx` per scegliere con
  l'interruttore; `ui/StatBlock.tsx` (niente interlinea fissa sul numero
  che si restringe, la lezione di TASK-474; colore del numero a scelta per
  le calorie, che restano rosse; ai lettori di schermo «Distance: 5.20 km»
  come oggi) e `ui/PillButton.tsx` (il bordo scuro del tasto pieno dove il
  giallo non stacca dalla pagina, decisione 3). A vista «Like» e «Comment»
  diventano icona più numero, come nella tavola approvata; le parole di
  oggi restano per i lettori di schermo. `feed/FeedPost.tsx` non si tocca:
  titolo e nome passano al grassetto coi token. Il «+» del Feed è già del
  colore di sezione: diventa giallo da solo.

  **Scritta**: PR #2440 (ramo `feat/TASK-666-c1-feed-card`, 6b37b528), il
  2026-12-22, dieci file, tre commit con `feed/PostActions.tsx` per ultimo
  (decisione 16). Prove locali: 8 file, 114 prove verdi (le quattro nuove
  o cambiate più `SummaryBoxes`, `PostActions`, `PostActionsFeedCounts`,
  `energyRed` non toccate), eslint e prettier puliti; `tsc` e le guardie
  alla CI. Chi entra secondo fra questa e #2347 unisce `main`.
  **Fatta**: in `main` b996962b (2026-12-22, CI verde al primo giro).
- **C2 — le schede «All / Following» e l'alone del Feed.**
  `feed/FeedTabs.tsx` e `screens/FeedScreen.tsx`.

  **Scritta**: PR #2448 (ramo `feat/TASK-666-c2-feed-tabs`, 986a6f61), il
  2026-12-23, cinque file: `feed/FeedTabsLine.tsx` col suo test e
  `screens/FeedScreenLook.test.tsx` nuovi; +6 righe in `feed/FeedTabs.tsx`
  e +4 in `screens/FeedScreen.tsx` (due import e un ramo ciascuno, nel
  commit per ultimo). Decisione 17. Prove locali prima di riportare il
  ramo su `main`: 5 file, 48 prove verdi (le due nuove più `FeedTabs`,
  `FeedScreenTabs`, `FeedScreen` non toccate); eslint, `tsc` e le guardie
  alla CI.
- **C3 — la pagina del post.** `feed/PostPage.tsx`, dopo aver chiarito col
  Coordinatore l'incastro con TASK-671 (il visore dei post).

  **Scritta**: PR #2453 (ramo `feat/TASK-666-c3-post-page`, 186c4116), il
  2026-12-23; il Coordinatore l'ha liberata perché 671 B (#2449) non tocca
  il file. Due file: +4 righe in `feed/PostPage.tsx` (due import e l'alone
  come primo figlio della pagina; il file è anche della bozza #2356,
  TASK-621 A: chi entra secondo unisce `main`) e
  `feed/PostPageLook.test.tsx` nuovo. Alla pagina serviva solo l'alone:
  titolo e numeri delle schede sono `font.heading`, già in grassetto coi
  token, coi numeri già sotto il loro nome; le azioni in fondo sono quelle
  di C1. Prima prova alla CI (sul Mac c'era un simulatore acceso).

La testata della tavola 1 (titolo «Feed», cerca, notifiche) era un
bozzetto: la testata vera resta quella di oggi, schede più «+».

### D — la fine di un'attività e «Save» (una PR, spenta)

`activities/EndHero.tsx` e, **dopo 592 E2**, `activities/RunEnd.tsx`:
distanza in grassetto, riquadri con `StatBlock`, in fondo «Discard»
`danger` e «Save» `primary`. La fine della palestra (`gym/GymEnd.tsx`)
dopo 638 A e 664, in una parte D2.

**Com'è stata fatta (2026-12-23, PR #2503, bozza, spenta)** — il
Coordinatore ha dato il via senza aspettare #2422, con la lista «i tre
file di fine attività e le loro prove». Letto il codice su `main`
bb58a26a, il lavoro vero è uno solo:

- `activities/RunEnd.tsx`: alla fine di una corsa i due pulsanti erano
  entrambi neutri («il giallo è del percorso», la vecchia regola 1 di
  «Il tema»). Con l'aspetto acceso «Save» è la pillola `primary` del
  kit, «Discard» la `danger`; nella domanda di conferma «Keep it» è
  `neutral` e «Discard run» `danger`. Spento, le due righe di prima
  restano intatte nel loro ramo;
- `ui/PillButton.tsx`: una prop facoltativa `accessibilityLabel`, perché
  «Save» resti «Save to My activities» per i lettori di schermo (quindici
  prove lo cercano con quel nome). **Fuori dalla lista di D**: detto al
  Coordinatore, «pronta» solo col suo sì;
- prove: `activities/RunEndLook.test.tsx` (nuova) e una prova in
  `ui/PillButton.test.tsx`.

**Non toccati, e perché:**

- `gym/GymEnd.tsx` (D2): con almeno una serie «Save» è già giallo; con
  **zero serie** il giallo è su «+ Exercise» e «Save» è grigio **per
  scelta dell'utente del 2026-11-26** (TASK-511, aggiunta ad ADR-0327,
  «Giallo su "+ Exercise"»). Un solo giallo per pagina c'è già. Far
  «scendere di grado» «+ Exercise» ribalterebbe quella scelta: è una
  domanda all'utente, non una decisione tecnica. **D2 chiusa senza
  codice**;
- `match/IndoorMatchEnd.tsx`, `match/CourtIndoorEnd.tsx`,
  `pool/PoolSwimEnd.tsx`, `gym/GymByHand.tsx`: «Save» già giallo
  (`gymStyles.primary`). Resta per G: quel giallo non ha il bordo scuro
  che la pillola del kit ha nel tono chiaro;
- `activities/EndHero.tsx`: il numero è già in grassetto e la scheda
  prende il colore della sezione (il giallo, con l'aspetto);
- `activities/EndFoldedStrip.tsx` (592 E2): nessuna pagina lo mostra
  ancora; il suo «Save» segue quando verrà collegato;
- `imports/AddPastActivity.tsx` (mostra `RunEnd`): prende le pillole da
  solo. Riletto il 2026-12-26 dopo #2422 in `main`: l'unico pulsante suo,
  «Add past activity», è grigio neutro (apre l'elenco delle scelte, non
  è l'azione della pagina) e le scelte sono schede: **niente da cambiare,
  chiuso senza codice**.

### E — il Profilo (una PR, spenta)

La pagina è `profile/ProfileHome.tsx` (non `screens/ProfileScreen.tsx`,
che è solo il guscio). Accesa, quasi tutto segue da solo dai token della
parte A: la scheda in cima col suo alone, il quadratino di «My
activities» e i tre contatori di `social/FollowLists.tsx` (non toccato)
sono gialli; il cuore di «Favorites» resta rosso. Restavano due cose: i
**totali** (l'unico numero sottile rimasto nell'app) e **«Edit
profile»**. «Share profile» **non esiste nell'app**: è una funzione nuova
con una parola nuova in cinque lingue, quindi una scelta dell'utente,
non in questa parte: l'utente l'ha rimandata a dopo il nuovo aspetto
(scelta 5, 2026-12-23).

**Scritta**: PR #2454 (ramo `feat/TASK-666-e-profile`, 68535b24), il
2026-12-23, lista approvata dal Coordinatore. Cinque file: nuovi
`profile/ProfileTotalsLook.tsx`, `profile/ProfileTotalsLook.test.tsx`,
`profile/ProfileHomeLook.test.tsx`; esistenti, due import e un ramo
ciascuno nell'ultimo commit, `profile/ProfileStats.tsx` (+8 −1) e
`profile/ProfileHome.tsx` (+15 −7, le righe del tasto di oggi solo
rientrate). Decisioni 18 e 19. Da spenta le prove di oggi
(`ProfileHome*.test.tsx`, `ProfileStats.test.tsx`) non sono toccate.
Prima prova alla CI (carico alto e un simulatore acceso sul Mac).

### F — la barra delle schede (due PR, spente)

La scheda aperta gialla col segno scuro (scelta (d) dell'utente); sul
vetro vero di iOS 26 da provare con una foto bianca e una nera dietro,
come chiede `UI.md`. Liste approvate dal Coordinatore il 2026-12-23, senza
l'alternativa del solo bordo.

**F1 — PR #2458** (`feat/TASK-666-f1-tab-bar`, da `main` ec84d4e4; in
`main` 7b66d4d3 il 2026-12-23). `tabs/TabBar.tsx` non esporta nomi nuovi:
una prova di #2433 (TASK-594) vuole che `TabBar.web.tsx` riesporti gli
stessi nomi. Nuovi:
`tabs/tabLook.tsx` (approvato come `tabLook.ts`: contiene il piccolo
componente che sovrappone i due disegni di una faccia),
`tabs/TabBarLook.test.tsx`, `screens/ProfileFaceLook.test.tsx` (una prova
in più della lista). Esistenti, nell'ultimo commit: `tabs/TabBar.tsx`
(+49 −6, nessun blocco rientrato) e `screens/ProfileLayer.tsx` (+10 −1,
solo `ProfileFace`). Decisioni 20, 21, 22. La barra usa `Tap` ma non
passa mai `disabled`: TASK-675 (`ui/Tap.tsx`) non la incontra. Da spenta
le prove di oggi (`TabBarGlass`, `TabBarMotion`, `TabBarRoom`,
`TabBarStill`, `TabFacesBright`, `TabShell*`) non sono toccate.

**F2 — PR #2460** (`feat/TASK-666-f2-tab-icons`; scritta sopra F1, poi
`main` 7b66d4d3 unito: testa 912d2c57, undici file; in `main` 9f4ab8a3
il 2026-12-23). Esistenti, +5 −6 ciascuno:
`skimode/SkiTabIcon.tsx`, `trainingmode/TrainingTabIcon.tsx`,
`sportmode/SportTabIcon.tsx`, `sportmode/FlightTabIcon.tsx`,
`spots/SpotsTabIcon.tsx`, `yoga/YogaTabIcon.tsx`,
`stretch/StretchTabIcon.tsx`, `golf/GolfTabIcon.tsx`,
`match/MatchesTabIcon.tsx`. Nuovi: `tabs/TabFacesLook.test.tsx` e la
guardia `tabs/tabIconsUseSign.test.ts`. Decisione 23.

Prima prova di tutte e due alla CI (carico alto e un simulatore acceso
sul Mac). Dopo F2, il giro di foto del Coordinatore: Feed, post, Profilo
e barra (normale e una modalità), chiaro e scuro; H ha poi le sue foto.

### G — il giro delle altre sezioni (più PR piccole, spente)

Draw, Explore, Messages, Settings, Training, Nutrition e gli sport: per la
gran parte seguono i token; si guardano una per una nel simulatore e si
tocca solo ciò che stona (un tasto fuori dalla famiglia, un colore di
sezione usato come dato).

**Cercato nel codice** su `main` 5eb559e8 il 2026-12-23 (senza
simulatore; elenchi in `out/TASK-666/g/` del checkout principale):

- `hue.orange` / `hue.blue` fuori dai token: `social/FollowLists.tsx`
  (richieste, follower) e `messages/ConversationList.tsx` (il quadratino
  delle richieste) sono decorazione, gialli come deciso;
  **`match/pitchCornersMapPage.ts`** (riempimento e bordo del campo sulla
  mappa), **`match/CourtHeat.tsx`** e **`match/PitchHeat.tsx`** (le zone
  di «dove hai giocato») lo usano come **dato**;
- i colori di sezione: 66 righe in 37 file, un colore solo per file
  (`profile/SettingsPage.tsx` ne usa tre, per i quadratini): decorazione.

**G1 — il campo e le zone tengono l'arancione** (lista approvata dal
Coordinatore il 2026-12-23; **PR #2499**, ramo
`feat/TASK-666-g1-heat-keeps-orange`; **va in `main` prima
dell'accensione**): acceso, nel tono scuro `hue.orange` è proprio
`color.accent`, quindi il campo uscirebbe nel giallo del percorso e
`match/pitchCornersMapPage.test.ts` («never the route's yellow»)
fallirebbe. Sei file: nuovo `theme/matchHeat.ts` (`matchHeatOf(choice)`
= l'arancione del tono ad aspetto spento, e `matchHeat` nel tono
dell'app), nuovo `theme/matchHeat.test.ts`, una riga più l'import in
`match/CourtHeat.tsx` e `match/PitchHeat.tsx`, due in
`match/pitchCornersMapPage.ts`, una nel suo test. **`theme/tokens.ts`
non si tocca** (la lista proposta lo aveva): `blackYellow.test.ts`
inchioda ogni export e ogni foglia della tavolozza a com'erano, un
colore nuovo lì avrebbe voluto cambiare anche quella prova; un file
nuovo dà lo stesso risultato. Spenta = oggi valore per valore
(`matchHeat === color.hue.orange`). La prova nuova tiene anche fermo che
nessun file di `match/` prenda `hue.orange` o `hue.blue`.

Chiesto dal Coordinatore e controllato su `main` a5498675: l'aspetto
cambia sette foglie della tavolozza e nient'altro (`section.*` cinque,
`hue.orange`, `hue.blue`); fuori da `theme/` le usano solo explore,
route, screens, feed, profile, messages, ui, tabs, social, liveShare,
imports, groups, groupRuns, activities (decorazione). **Nessun uso** in
air (vento, termiche), health, readiness (sonno), nutrition (macro), gym,
body, ski, snow, pool, swim, paddle, water, golf e, dopo G1, match:
battito, sonno, macro, vento, termiche e i colori degli sport restano
quelli di oggi. Il numero % sulla zona più piena di `CourtHeat` aveva
2,59:1 nel tono scuro (difetto già di oggi): corretto con **G4**, qui
sotto, senza aspettare l'accensione.

**G4 — la «%» di `CourtHeat` (PR #2538, 2026-12-25; sì del Coordinatore
ai file).** Due file: `match/CourtHeat.tsx` e `match/CourtHeat.test.tsx`;
`match/PitchHeat.tsx` non scrive percentuali sulle zone e non è toccato.
**Non è dietro `BLACK_YELLOW_ON`**: è un difetto di leggibilità dell'app
di oggi, si vede per tutti dalla prossima OTA. Decisa dall'agente su
delega dell'utente: `shareInkOn(strength)` calcola il colore vero della
zona (l'arancione steso sul fondo del campo alla forza della zona, con
`tintOver`) e tiene il colore del testo dove ha 4,5:1; dove non li ha
sceglie il migliore tra `onAccent` (lo scuro delle scritte su un colore)
e `onBadge` (il bianco). Nessun colore nuovo. Sullo schermo: scuro
sull'arancione acceso nel tono scuro, bianco sull'arancione scuro nel
tono chiaro, solo sulle zone con più tempo; le zone pallide e vuote sono
identiche a prima. Misurato in ogni tono e passo, su ogni forza
possibile: il minimo passa da 1,98–2,59 (tono scuro) e 3,38–4,37 (tono
chiaro, passi 0–2) a **4,45**; la zona più calda ha sempre 4,5:1 o più
(6,89–9,01 nel tono scuro). Il 4,45 e non 4,5 è in una fascia stretta a
metà tra i due inchiostri: bianco e scuro dell'app distano 19,9:1 e sul
colore di mezzo nessuno dei due tiene più della radice; la prova fissa
4,4. Scartato: una targhetta dietro al numero o un numero più grande
(cambiano il disegno, non solo l'inchiostro). Prove locali non girate
(lavori pesanti in pausa sul Mac): prima corsa in CI.

**Il giro al simulatore** (2026-12-23, 10:14–10:27, aspetto acceso, tono
scuro, italiano; copia a `main` a5498675 senza G1; 24 foto in
`out/TASK-666/photos/shots/` `g-*` e `h-*`, tavole `pairs/8`–`11`):
Allenamenti, Cibo, Messaggi, Impostazioni, scelta dello sport, Draw,
Esplora, la mappa di un'attività col percorso, una partita di calcio,
la palestra (scelta dell'esercizio, allenamento, stretching, fine
attività, «Discard»).

Bene: sulla mappa il giallo del percorso resta riconoscibile (la pagina
non ha altro giallo); il rosso di «Discard» e dei cartellini resta
rosso; i colori dei dati nel Cibo e la figura dei muscoli restano quelli
di oggi; in Impostazioni sono gialli solo i titoli dei gruppi che hanno
una sezione (ADR-0417), gli altri grigi: è il disegno di prima, ora con
un colore solo.

Stona, da correggere prima dell'accensione:

1. **la barra «Compass / Map / Data» della registrazione**
   (`screens/RunDashboard.tsx`, `PageTabs`): la voce aperta è blu
   (`color.you`), l'unico blu di navigazione rimasto → scelta 9;
2. **la fine di una corsa**: «Save» è una pillola neutra. È la parte D
   (PR #2503): il pulsante che l'utente ha nominato nella richiesta.
   *Corretto il 2026-12-23*: la foto della palestra mostrava «Save»
   grigio e «+ Exercise» giallo, ma era il caso **zero serie**, voluto
   dall'utente il 2026-11-26 (TASK-511); in palestra non c'è niente da
   correggere;
3. **i selettori**: gialli in Profilo, Feed ed Esplora, grigi in Cibo e
   nelle scelte dentro i moduli → scelta 9;
4. minore: «Remember to stretch» ha due pillole neutre e nessuna azione
   gialla.

**G2, prima metà — fatta il 2026-12-25 (PR #2513, bozza, spenta)**:
`screens/Segmented.tsx` ha la prop facoltativa **`pageTabs`**. Con la
prop e l'aspetto acceso la pillola sotto la voce aperta è quella gialla
del kit (bordo scuro nel tono chiaro) e le parole sopra sono scure: ogni
voce è scritta due volte, nel colore del testo e nell'inchiostro del
giallo, e le due si incrociano per opacità mentre la pillola scorre
(come la barra delle schede, F1/F2), così si legge sempre; con «Riduci
movimento» scuriscono mentre la pillola compare. I lettori di schermo
sentono ogni voce una volta. Senza la prop, o spento, `Segmented`
disegna quello che disegnava (la prova confronta i due alberi). Nessuna
pagina passa ancora la prop. `Segmented` non può importare
`ui/PillButton` (il vetro del kit viene da `Segmented`: un giro), quindi
la regola del bordo è scritta anche lì e la prova
`screens/SegmentedPageTabs.test.tsx` tiene uguali le due in ogni tono.
**Non girata in locale** (sul Mac c'era una compilazione di un altro
progetto): il primo giro è la CI.

**G2** (dopo la scelta 9, lista al Coordinatore): la voce aperta gialla
nella barra della registrazione (`screens/RunDashboard.tsx`, `PageTabs`,
con la sua prova; **occupato** dalla PR aperta #1798: quando lo dice il
Coordinatore) e nel selettore del Cibo (`screens/Segmented.tsx` con una
prop per «voce di pagina», spenta = identico, più
`nutrition/NutritionPage.tsx`; `Segmented` è usato in dodici pagine, le
altre restano com'erano).

**G3 — il bordo del giallo nel tono chiaro (2026-12-23, PR #2508,
bozza, spenta)**: il pulsante giallo che 24 pagine condividono
(`gymStyles.primary`: palestra, cibo, Feed, partita, coach, piscina) ha
riempimento e bordo gialli; nel tono chiaro il giallo sulla pagina sta a
1,05–1,47:1 e la forma si perde. Con l'aspetto acceso prende il bordo
della pillola gialla del kit (`pillColours("primary", …).edge`): scuro
nel tono chiaro (10,9:1 o più), giallo nel tono scuro come oggi. Due
file, approvati dal Coordinatore: `gym/gymStyles.ts` e
`gym/gymStylesLook.test.ts`. Prove in locale verdi (40/40). **Lasciati
fuori**: `gymStyles.chipOn` (da guardare nelle foto in tono chiaro) e
gli altri gialli pieni scritti a mano (107 file): sono così già oggi,
non bloccano l'accensione, restano a dopo.

**Accordi per G2 (Coordinatore, 2026-12-23)**: la barra della
registrazione dopo #1798 in `main` e prima di 690 B, lo scrive il
Coordinatore; `screens/Segmented.tsx` è di questo task dopo il sì
dell'utente alla scelta 9; la riga in `nutrition/NutritionPage.tsx`
**la mette TASK-694** (sessione «Sezione nutrizione») rifacendo la
pagina: questo task quel file non lo tocca. Accordo del 2026-12-23,
scritto anche in `docs/tasks/TASK-694.md` (`docs/TASK-694-part-0`): nel
ridisegno il selettore «Diary / My plan / Recipes» resta dov'è, sempre
`Segmented` con `oneLine`; la riga va nella sua A1 se per allora c'è il
sì dell'utente e la prop è in `main`, altrimenti nella PR dopo. **Da
fare qui**: dopo il sì dell'utente, la prop in `screens/Segmented.tsx`
(nome previsto `pageTabs`), poi un messaggio a 694 con la risposta
dell'utente e il nome definitivo della prop quando è in `main`. La
bozza di 694 che l'utente ha visto ha la voce aperta grigia, ma del
colore non si è parlato: **non vale come risposta alla scelta 9**.

**Prossimo turno al simulatore** (in coda quando D è in `main` e la
copia è pronta): schermata di gioco nuova (`COURT_PLAY_ON` vero nella
copia), campo sulla mappa e zone arancioni, un avviso rosso, sezioni in
tono chiaro (con `chipOn` e i gialli di G3), fine corsa con «Save»
giallo, fine palestra con una serie, **visore dei post in tono scuro**
(chiesto dal Coordinatore per TASK-671). Aggiunte il 2026-12-25: il
**Cibo col selettore giallo** (`pageTabs` acceso solo nella copia), la
**fine della partita** nella schermata di gioco nuova, i **pulsanti di
registrazione** di TASK-690 A se #2491 è in `main` quel giorno, la **«%»
di `CourtHeat`** sulla zona più calda nei due toni (per vedere G4 dal
vero). **La copia è pronta dal 2026-12-25** (riallineata a `main`
c0a5fd98, aspetto acceso): passi in `out/TASK-666/photos/README.md`.
**Quando**: non adesso; subito prima dell'app di prova in cui l'aspetto
entra acceso con `isPreview()` (lo scrive il Coordinatore).

I titoli dei gruppi in Impostazioni (alcuni gialli, altri grigi) **non
sono un difetto**: prendono il colore della sezione a cui appartengono
(ADR-0417), quelli senza sezione sono grigi; con l'aspetto è lo stesso
disegno con un colore solo.

Non visto, per il prossimo turno al simulatore: la **schermata di gioco
nuova** di TASK-552 N (#2476, #2480) è dietro `COURT_PLAY_ON = false` in
`match/play/courtPlayOn.ts` (accesa solo nell'anteprima dei tester):
nella copia va messa a `true`; il **campo sulla mappa e le zone** con G1
nella copia; un avviso rosso d'errore; le sezioni nel tono chiaro.

### Il giro di foto (dopo F2, prima di H)

Chiesto dal Coordinatore il 2026-12-23: Feed, pagina del post, Profilo
com'è, barra in basso, una modalità sport, chiaro e scuro, 8–10 immagini,
affiancate prima e dopo dove si può. Poi **una sola domanda** all'utente,
«Ti piace così?», senza ancora chiedere l'accensione.

Preparato senza avviare niente: la copia
`/Volumes/T9/Progetti/tmp/TASK-666-shots` (`main` 9f4ab8a3, pacchetti
clonati, l'interruttore a `true` solo lì) e, nella cartella `out/` del
checkout principale, `out/TASK-666/photos/` con `README.md` (i passi e
l'elenco delle schermate), `tools/seed.py` (due account e quattro post di
prova su un'API usa e getta), `tools/photos666.tsx.txt` (apre l'app con
la sessione e il tono senza tocchi) e `tools/pairs.swift` (affianca due
schermate). Si parte solo al «simulatore tuo»; alla fine si spengono
simulatore, Metro, API e il proprio contenitore (mai colima).

**Fatto il 2026-12-23** (turno al simulatore di dieci minuti, iPhone 17,
Expo Go): 14 schermate in `out/TASK-666/photos/shots/` (`on-`/`off-`,
`dark`/`light`: Feed, pagina del post, Profilo, modalità Palestra) e
sette coppie «Oggi / Nuovo» in `out/TASK-666/photos/pairs/`, mandate
all'utente con la domanda «Ti piace così?». Come: due copie su
`T9/tmp` (`TASK-666-shots` accesa, `TASK-666-shots-off` spenta), un
Metro per copia (8166, 8167), un'API usa e getta sulla 8066 col suo
postgis, e una prima pagina che sceglie il tono (`DevSettings.reload()`
in Expo Go perde i moduli nativi: dopo il tocco si chiude e si riapre
l'app). Viste nelle foto, da dire all'utente: nel tono chiaro il «+» del
Feed, l'icona di «Programma una live» e la linea sotto la scheda aperta
sono oro scuro (come il «+» di oggi), non giallo pieno; «Edit profile» è
una pillola neutra, non gialla. Tutto spento alla fine; in Expo Go
restano la sessione di prova e il tono scuro.

**Risposta dell'utente** (2026-12-23) alla domanda «Ti piace così il
nuovo aspetto nelle sette immagini?», con le due cose qui sopra dette in
chiaro: **«Sì, mi piace»** (l'altra risposta offerta era «Cambierei
qualcosa»). Vale per Feed, pagina del post, Profilo com'è e modalità
Palestra, in chiaro e in scuro; **non è il sì all'accensione**, che si
chiede dopo le foto di H.

### H — il selettore del Profilo (parte 0 aperta il 2026-12-23)

Scelta 2 dell'utente: «Fallo ora». Spenta come il resto, dietro lo stesso
interruttore; si vede nel giro di foto.

**La tavola 3** (`project/Profilo.dc.html` del canvas): sotto «Edit
profile» una pista a quattro posti con la pillola gialla su quello aperto
(«Week»), e sotto «Week» una scheda «This week» (barra dei giorni,
allenamenti 4/5, distanza, tempo), «By sport», il conto dei badge e la
scheda di «Favorites» e «My activities». La scheda «This week» con la
barra, «By sport» e il conto dei badge **non esistono nell'app** (dati e
parole nuove): non sono in questa parte.

**La pagina di oggi** (`profile/ProfileHome.tsx`, `main` 69629cb7), tutta
in colonna: la scheda in cima con «Edit profile»; i totali, la settimana
col calendario (`WeekStrip`), i record personali, VO₂ max, sonno, bilancio
calorie, livelli in palestra; chi segue; la scheda di «Favorites» e «My
activities»; i badge; le uscite di gruppo, i gruppi, l'attrezzatura; la
galleria (disegni e foto).

**Fatti letti**: `activities/ActivitiesList.tsx` è un pezzo senza
proprietà, disegnato già oggi dentro lo scorrimento del Profilo
(`screens/ProfileScreen.tsx`): si può mostrare sotto una voce senza
toccarlo. Le parole «Activities», «Drawings», «Badges» esistono già nelle
cinque lingue; **«Week» da sola no** (c'è «This week», troppo lunga per
un quarto di riga): è una parola nuova, da approvare in cinque colonne.

**Divisione approvata dall'utente** (scelta 6, «Sì, così»): sempre in cima la scheda con «Edit profile» e chi segue; sotto, le
quattro voci, aperta «Week»:

- **Week**: la pagina di oggi meno quello che prende una voce sua
  (totali, settimana e calendario, record, VO₂ max, sonno, bilancio,
  palestra, «Favorites», uscite di gruppo, gruppi, attrezzatura);
- **Activities**: la lista di «My activities» lì sul posto, al posto
  della riga che oggi apre la sua pagina;
- **Drawings**: la galleria, disegni e foto;
- **Badges**: i badge con come si guadagnano.

Solo sul proprio profilo; quello degli altri resta com'è in questa
parte. Niente sparisce dall'app: cambia solo dove sta.

**Poi, una alla volta**: la parola «Week» nelle cinque lingue (chiesta
il 2026-12-23: Week / Settimana / Woche / Semaine / Semana); se il
profilo degli altri prende lo stesso selettore (proposta: dopo).

**In `main` 20006c46** (PR #2477, spenta, 2026-12-23; CI verde alla
prima prova, 13 controlli): ramo
`feat/TASK-666-h-profile-tabs` da `main` 7eafb37d, con `main` 519f6aa9
unito; commit 2d28c1cf (il file nuovo), b994d885 (ganci e prove),
d0098412 (le tre condizioni aggiunte dal Coordinatore) e la riga di
«Week» nei quattro file i18n, blocco «TASK-666 H» dopo `// end of
TASK-605 A2`; testa c34414f6, otto file. **Testo approvato dall'utente**
(«Sì, approvo», 2026-12-23): `Week` = Settimana / Woche / Semaine /
Semana; le altre tre voci c'erano già. Mai provata in locale (carico
oltre 30 e simulatore acceso): la CI è stata la prima prova. Foto
preparate (copia accesa a `main` a4a592f9, passi in
`out/TASK-666/photos/README.md`). Cosa c'è:

- `profile/ProfileTabsLook.tsx` (nuovo): la pista a quattro posti con la
  pillola gialla (colori del tasto giallo, il bordo scuro la trova nel
  tono chiaro); la voce aperta tenuta **fuori dalla pagina e per
  account** (`openProfileTab(voce, account)`, `useProfileTab(account)`,
  con `User.id`), così resta tornando indietro, un altro account trova
  la prima voce (e anche il primo quando rientra), e un link può aprire
  la voce giusta prima di mostrare il Profilo (oggi nessuna notifica
  porta a una voce: `notifications/openTarget.ts` apre il disegno
  stesso); `ProfilePane`, che da spenta non c'è (i blocchi stanno sulla
  pagina come oggi) e da accesa **costruisce i blocchi la prima volta
  che la loro voce si apre** (una voce mai guardata non chiede niente
  all'API: all'apertura del Profilo partono meno richieste di oggi) e
  poi li **nasconde senza toglierli**: tornare su una voce non richiede
  niente (`ActivitiesList` chiede all'API quando è costruita). Nascosti
  non occupano spazio, non prendono tocchi e non sono letti da VoiceOver
  (`display: none`, `pointerEvents: none`, `accessibilityElementsHidden`,
  `importantForAccessibility`). Nei blocchi sotto le voci non ci sono
  timer, animazioni continue né richieste a intervalli (cercati
  `setInterval`, `Animated.loop`, `withRepeat`, `AppState`): un blocco
  nascosto già aperto rilegge solo se cambiano i suoi dati, come oggi la
  pagina intera. Con i caratteri grandi (oltre 1,2) le voci stanno
  due per riga; ogni nome su una riga, si stringe fino al 70 %. Nessuno
  scorrimento orizzontale: `TabSwipeOwners.test.ts` non è toccato.
- `profile/ProfileHome.tsx`: +115 −82, di cui **33 righe vere** e il
  resto solo rientrato (`git diff -w`): due import, chi segue e la pista
  sotto la scheda in cima, i `ProfilePane` attorno ai blocchi, la riga
  «My activities» e il `Cascade` di chi segue solo da spenta.
- `profile/ProfileTabsLook.test.tsx` (nuovo) e, **in più della lista**,
  `profile/ProfileHomeLook.test.tsx` (la prova della parte E): accesa, la
  riga «My activities» non è più sulla scheda.

Contrasti in ogni tono e passo (calcolati fuori da jest): i nomi sulla
pista almeno 5,96:1, il nome sulla pillola 13,5:1, la pillola o il suo
bordo sulla pista almeno 8,3:1.

Da guardare nelle foto di H: che i blocchi nascosti non lascino spazi
vuoti (jest non misura il layout); le quattro voci in tedesco e col
testo più grande; il numero delle attività, che stava nella riga e ora
non si vede più (la voce «Activities» ha la lista).

**Tecnica** (decisa dall'agente): la pista della tavola in un file nuovo;
in `profile/ProfileHome.tsx` un gancio per blocco (ogni blocco chiede se
la sua voce è aperta; da spenta la risposta è sempre sì e la pagina è
quella di oggi).

**Lista approvata dal Coordinatore** (2026-12-23, spenta; se le risposte
dell'utente la cambiano va rimandata): nuovi `profile/ProfileTabsLook.tsx`
e la sua prova; esistenti `profile/ProfileHome.tsx` (libero: nessuna PR
aperta lo tocca) e, per «Week», una riga nei quattro file i18n in un
blocco «TASK-666 H» subito dopo `// end of TASK-605 A2` (it/de/fr/es).
`activities/ActivitiesList.tsx` non si tocca (#2425 di TASK-670 ci
lavora). Prima le risposte dell'utente, poi il codice. Condizioni:

- spenta, identica a oggi;
- chi apre un link o una notifica verso i badge o un disegno arriva
  sulla voce giusta;
- la voce scelta resta tornando indietro;
- la lista di «Activities» non ricarica tutto a ogni cambio di voce;
- i quattro posti leggibili con i caratteri grandi e nel tedesco;
- `TabSwipeOwners.test.ts` se si aggiunge uno scorrimento orizzontale.

Aggiunte dal Coordinatore con l'approvazione della lista aggiornata (il
file in più, `profile/ProfileHomeLook.test.tsx`, va bene), da controllare
prima di «pronta»: le voci nascoste non sono lette da VoiceOver né
prendono tocchi; una voce nascosta non fa richieste e non tiene
animazioni in corso; al cambio di account la voce torna alla prima.

**Le foto di H** (2026-12-23, nel turno del giro di G): le quattro voci
aperte una per una nel tono scuro (`h-dark-week|activities|drawings|
badges.png`), il tedesco nel tono chiaro su una riga
(`h-light-de-week.png`), il testo più grande del telefono
(`accessibility-extra-extra-extra-large`, app riaperta con la misura già
messa): selettore su due righe, le quattro voci leggibili, il cambio di
voce funziona, nessun vuoto dai pannelli nascosti
(`h-light-de-xxxl-*.png`). La voce aperta resta tornando da «Settings».
Cambiare la misura del testo ad app aperta lascia le caselle della
misura vecchia finché non la si riapre: è così in tutta l'app, non è di
H. Mandate all'utente nelle tavole `pairs/8` e `9`.

### Z — accensione

**Z1 — prima, nell'app di prova (piano del Coordinatore, 2026-12-25;
bozza #2543)**: l'aspetto si accende con `isPreview()` nell'app di prova
dopo la prossima, così l'utente lo giudica usandolo sul telefono; il
secondo giro di foto al simulatore si fa subito prima. La PR è di questo
task (sì del Coordinatore), tre file: `theme/blackYellow.ts`
(`BLACK_YELLOW_ON: boolean = isPreview()`, letto una volta al caricamento
come gli altri interruttori di prova), `theme/blackYellow.test.ts` (sul
canale `preview` i token si caricano con l'aspetto acceso, su
`production` e senza canale come prima) e `updates/previewOnly.test.ts`
(la voce dell'aspetto). **Non aspetta la barra della registrazione**
(sta dietro a #1798 e alla build nativa); la riga del Cibo è già in
`main`. Si unisce dopo il passo 54 del server e dopo il secondo giro di
foto: lo scrive il Coordinatore. Sullo store, in Expo Go, nelle build di
sviluppo e nel browser (canale nullo) non cambia niente. **Acceso per
tutti resta il sì dell'utente.**

Le prove che passavano solo da spento: **una**, trovata dalla prima
corsa di CI (2133 suite verdi su 2134): `ui/GlassDock.test.tsx` di
TASK-690 mockava `expo-updates` con un getter su un oggetto non ancora
assegnato mentre si caricano gli import; ora che il tema legge il canale
al caricamento la suite non partiva. Corretta in Z1 (quarto file, tre
righe: il canale in una variabile semplice, come
`feed/postViewerOn.test.tsx`); quello che la prova controlla non cambia.
**Regola che ne esce**: una prova che mocka `expo-updates` con un getter
deve reggere una lettura fatta durante gli import. Per il resto, sotto
jest il canale è «mock», quindi l'interruttore vero è spento; le prove delle parti accendono l'aspetto mockando
`theme/blackYellow` e non caricano mai il file vero; gli undici file di
prova che toccano il canale o `updates/channel` caricano i token su
`production`, «mock» o con `isPreview` falso. Restano da rivedere
all'accensione per tutti (`= true`), non adesso.

**Controllo «da spento l'app pubblica resta identica»** (chiesto dal
Coordinatore col via, 2026-12-26, sull'albero unito a `main` af8be628):
l'unica riga dell'app che cambia è l'interruttore, falso su `production`
e senza canale (`eas.json`: store = `production`); lo leggono solo i file
di questo task (`RunEnd`, `FeedTabs`, `PostActions`, `PostPage`,
`SummaryBoxes`, `gymStyles`, `ProfileHome`, `ProfileStats`,
`ProfileTabsLook`, `FeedScreen`, `Segmented`, `tabLook`, `tokens`), tutti
un sì/no secco col disegno di prima sul «no»; nessuna pagina nuova lo
legge. La nutrizione nuova di TASK-694 ha un giallo suo
(`nutrition/day/dayLook.ts`) dietro il suo interruttore. Controllo sul
codice e nelle prove «da spento, valore per valore»; **non guardato a
schermo** (niente simulatore).

**Passi per l'utente sul telefono (app di prova, dopo l'OTA con Z1):**

0. **La barra in alto durante una registrazione («Bussola / Mappa /
   Dati») è ancora blu**: diventa gialla con la prossima build nativa
   (#1798). Non è da giudicare adesso. (Riga da togliere se #1798 è
   entrata prima della prova.)
1. Apri l'app di prova, chiudila e riaprila due volte perché prenda
   l'aggiornamento.
2. **Feed**: le schede in alto sono nomi con la riga gialla, c'è l'alone
   giallo in cima, i numeri dei post sono in grassetto. Apri un post.
3. **Barra in basso**: la scheda aperta è gialla col segno scuro. Entra
   in due modalità (per esempio allenamento e sci) e guarda la barra.
4. **Profilo**: i totali in grassetto, «Edit profile» a pillola, il
   selettore a quattro voci («Week» compresa).
5. **Cibo**: il selettore in cima è giallo con la scritta scura; passa
   da una voce all'altra.
6. **Fine di una corsa** (anche di prova, pochi secondi): «Save» giallo
   pieno, «Discard» rosso. **Fine di un allenamento in palestra**: con
   zero serie il giallo è su «+ Exercise», come scelto il 2026-11-26.
7. **Una partita di tennis o basket** già salvata: le zone restano
   arancioni (non gialle) e la percentuale si legge anche sulla zona più
   calda (G4).
8. **Tono chiaro** (Impostazioni → aspetto): riguarda Feed, Profilo e
   palestra; i gialli hanno il bordo scuro.
9. Dimmi cosa stona, pagina per pagina: quello che non piace si corregge
   prima di chiedere l'accensione per tutti.

Foto dal simulatore di ogni pagina nei due toni → il sì dell'utente →
`BLACK_YELLOW_ON = true` → OTA del Coordinatore. Nella stessa parte
`docs/UI.md` («Il tema», «Il look premium», «Il kit delle pagine», la
barra) è riscritto sulle regole nuove.

Vincoli prima di accendere:

- **G1 in `main` prima dell'accensione**: senza, il campo sulla mappa
  prende il giallo del percorso e un test di 552 fallisce (vedi G);
- **F2 in `main` prima dell'accensione** (condizione del Coordinatore):
  con la sola F1 le icone delle modalità (sci, allenamento, sport, volo,
  spot, yoga, stretching, golf, partite) resterebbero chiare sulla
  capsula gialla;
- **la barra del browser** (`tabs/TabBar.web.tsx`, TASK-594, bozza #2433)
  non prende l'aspetto con F: tiene la sua capsula e i suoi segni
  (decisione 22). Va portata sul giallo in una parte sua, d'accordo con
  TASK-594, prima che la versione web si accenda col nuovo aspetto.

Da mostrare all'utente nelle foto, perché sono differenze dalle tavole
che ha approvato o cose che le tavole non dicevano:

- la scheda del Feed **con tre numeri e con quattro** (una corsa con le
  calorie): i numeri sono a 17 punti in grassetto, non a 20 come nella
  tavola (decisione 15). La scelta fra 17 e 20 è sua;
- la riga delle azioni senza parole (icona e numero) con «Edit & run» a
  pillola in fondo, su un post proprio e su uno altrui, con e senza
  «Edit & run»;
- il tasto giallo pieno nel tono chiaro, col suo bordo scuro (decisione 3);
- la cima del Feed: l'alone giallo dietro la barra e le prime schede, e le
  schede «All / Following» a riga **senza** la riga sottile sotto tutta la
  fila che la tavola aveva (decisione 17), con due e con tre schede
  («Style»), nei due toni;
- la pagina del post con l'alone giallo in cima (C3);
- il Profilo: i totali in grassetto sotto il nome, **anche col testo più
  grande del telefono e con numeri lunghi** (jest prova il meccanismo, la
  foto prova che non si tagliano); «Edit profile» grigio sulla scheda
  gialla, anche in una scheda bassa dove l'alone gli passa sotto
  (decisione 19); la cima che resta una scheda, senza «Share profile» e
  senza il selettore della tavola 3;
- la barra delle schede: la capsula gialla **opaca** sul vetro vero di
  iOS 26, con una foto bianca e una nera dietro; nel tono chiaro la
  capsula col suo bordo scuro; il numero rosso dei messaggi sopra la
  capsula gialla (con «Messages» aperta); la foto del profilo con
  l'anello scuro; una modalità (le sue icone scure sulla capsula); lo
  scatto fra due schede lontane, che il segno non resti mai scuro sul
  nero.

Da fare nella stessa PR dell'accensione, perché oggi passano solo a
interruttore spento: riscrivere in `theme/sectionContrast.test.ts` «no
section is another one» e «no section takes the accent» (accese, le
sezioni sono proprio il giallo) e in `theme/blackYellow.test.ts` «the look
is off». `theme/blackYellowBefore.json` e la prova «spento = identico» si
tolgono quando si toglie l'interruttore.

## Legami con altri task

- **TASK-669** (condivisione della palestra, 2026-12-22): la sua scheda
  condivisa è sempre sulla tavolozza scura (`NIGHT` di
  `share/videoStyle.ts`), giallo da `NIGHT.accent`, colori dei dati
  invariati, caratteri da `font`; per l'alone importa `HERO_HALO_SHARE` e
  `tintOver`. Se quella quota cambia valore, nome o file, avvisare prima
  la sua sessione. `gym/GymFeedSummary.tsx` non è nei suoi file.
- Con l'aspetto acceso diventano gialli solo `section.*`, `hue.orange` e
  `hue.blue`: i colori dei dati (`readiness.*`, `energy`, `sport.*`,
  `hue.red`, `warning`, `error`) restano quelli di oggi.

## Dopo

- Le immagini dell'App Store e di Google Play mostrano l'aspetto di oggi:
  dopo l'accensione vanno rifatte con le schermate nuove (un task a sé,
  numero dal Coordinatore).
- I token `section.*` e `hue.orange/blue`, una volta acceso e passato un
  rilascio, si possono togliere (un task di pulizia a sé).
- **«Share profile»** (scelta 5 dell'utente, 2026-12-23): un lavoro a sé
  dopo l'accensione, col suo task (numero dal Coordinatore) e la sua
  parte 0: cosa si condivide (il link al profilo pubblico, una scheda
  immagine), dove sta il tasto, la parola nelle cinque lingue.
- **Il selettore sul profilo degli altri** (scelta 7 dell'utente,
  2026-12-23): dopo l'accensione si chiede all'utente se lo vuole e con
  quali voci (la pagina degli altri non ha gli stessi blocchi); è una
  parte sua, con la sua lista di file.

## Esito

—
