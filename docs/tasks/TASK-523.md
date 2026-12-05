# TASK-523 — Lo stile di Alimentazione e Stretching in tutta l'app

**Stato**: In lavorazione · parte 0 chiusa il 2026-11-27; parte A: A1 (i
colori di sezione, #1700), A2 (il kit, #1707) e A3 (i colori più vivi nel
tono chiaro, #1728) in `main`; parte B (Accesso, #1734) in `main`; parte
C1 (Impostazioni, #1755) in `main`; C2 (il resto delle Impostazioni,
#1916) approvata dall'utente sulle foto, la unisce il Coordinatore; parte E (Profilo «come iPhone» e
colorato): E0 (#1778) ed E (#1770) in `main`. Parte D (Disegno): D1
(#1803) approvata dall'utente sulle foto, la unisce il Coordinatore; D2 (il
riquadro collegato in `App.tsx`) è pronta in locale e parte quando il
Coordinatore dà il turno su `App.tsx`. La parte T è stata tolta
dall'utente: la barra delle schede resta com'è. Parte F (Feed, Explore,
Messaggi): parte 0 chiusa il 2026-12-02 (tre tavole approvate, lista dei
file al Coordinatore); il codice nell'ordine che dà il Coordinatore: F1
(Explore, #1834) in `main`; F2 (Feed, #1852), F3a (Messaggi, #1868) e
F3b (l'elenco dei Messaggi, #1875) approvate dall'utente sulle foto, le
unisce il Coordinatore. Parte G
(fine attività e pagine degli sport): parte 0 chiusa il 2026-12-02 (cinque
tavole e i colori per sport approvati, lista dei file al Coordinatore); G1
(strada, #1871) approvata dall'utente sulle foto, la unisce il
Coordinatore; G2 (neve, #1876) approvata dall'utente sulle foto, la unisce
il Coordinatore; G3
(vasca, #1879) approvata dall'utente sulle foto («Sì, unisci 1879»,
2026-12-03), la unisce il Coordinatore subito dopo G2 (#1876); G5 (modalità sci, #1898) approvata dall'utente sulle foto
(«Sì, vanno bene», 2026-12-03), la unisce il Coordinatore.
**Fase**: 5 · **Branch**: uno per parte (`feat/TASK-523-a1-section-colours`,
`feat/TASK-523-a2-kit`, …)
**Dipende da**: TASK-489 parte H (la pagina animata di Alimentazione, in
`main`), TASK-520 (lo schizzo v2 dello Stretching, approvato, non ancora
codice), TASK-469 (il vetro «Capsula» di barre, tab e fogli)
**ADR**: ADR-0417 · numeri dal Coordinatore (fork 3) il 2026-11-27, su
richiesta diretta dell'utente

## Obiettivo

Parole dell'utente, 2026-11-27: «copia lo stile che abbiamo appena creato
dell'alimentazione e dello stretching per copiarlo in tutta l'app, dalla
registrazione alle impostazioni alla sezione disegno…».

Alla fine ogni pagina dell'app ha lo stesso aspetto di Alimentazione e del
nuovo Stretching: un riquadro grande in alto, card con angoli morbidi,
anelli che si riempiono, numeri che contano, righe che entrano a cascata e
un colore per sezione. Cambia solo l'aspetto: nessuna funzione nuova,
nessun dato nuovo, nessuna chiamata nuova al server.

## Che cos'è «lo stile»

Da Alimentazione (489 H, in `main`): card con intestazione, `Ring` ed
`EnergyRings`, `CountUp`, `ui/Cascade`, `WeekStrip`.
Dallo schizzo v2 dello Stretching (520): un colore per gruppo su card col
velo tinto, riquadro in alto con anelli, griglie a due colonne.

## Scelte dell'utente (2026-11-27)

Una domanda alla volta, con la proposta dell'agente; le parole sono sue.

1. «Va bene l'approccio: prima un kit condiviso, poi una schermata alla
   volta, nell'ordine Accesso → Impostazioni → Disegno → resto?» →
   **«Sì, approvo»**. Il vetro di 469 resta su barre, tab e fogli; il nuovo
   stile vale per il contenuto delle pagine.
2. «Un colore per sezione con le liste neutre, oppure un solo accento?» →
   **«Sì, uno per sezione»**. Il colore solo dove dà carattere (riquadro in
   alto, anelli, icone delle card); le liste lunghe restano neutre. Nelle
   Impostazioni ogni gruppo ha la sua icona quadrata colorata.
3. Lo schizzo di Accesso, Impostazioni e Disegno, in quattro giri:
   - «Cambio qualcosa»: «sotto l'isola deve rimanere con lo stile che
     stavamo facendo liquid glass con le iconone di prima magari però
     colorate» e «Più colore e animazioni»;
   - a lavoro in corso: «il logo muw sempre stile giallo però» e «magari
     evita i colori rosellini e più elegante»;
   - «Cambio ancora»: «nella prima tieni solo il cuore e stile sempre
     giallo un po ma poco più scuro»;
   - sulla quarta versione: **«Sì, approvo»**.
4. La barra delle schede (dopo le misure, vedi «La barra delle schede»):
   «Va bene la capsula colorata sulla scheda aperta?» → «Sì, la capsula».
   **Cambiata lo stesso giorno, viste le foto del simulatore**: vedi la
   scelta 6.
5. I valori veri dei cinque colori, su una tavola in chiaro e in scuro col
   viola accanto a quello dei carboidrati e l'albicocca accanto al corallo
   degli avvisi: «Vanno bene i cinque colori, in chiaro e in scuro?» →
   **«Sì, vanno bene»**.
6. La barra delle schede, sulle foto del simulatore in chiaro e in scuro:
   «Va bene la barra delle schede com'è nelle foto?» → «Cambio qualcosa»:
   **«manca il liquid glass della versione precedente forse meglio tenere senza i colori le icone del feed disegna ma teniamo solamente il liquid glass con le animazioni trasparenti»**. Quindi la barra resta quella di 469,
   il vetro con la sua capsula trasparente e le sue animazioni, **senza
   colore di sezione**. Ha anche chiesto di rivedere i colori nel tono
   chiaro: vedi la scelta 7.
7. I colori nel tono chiaro, su una tavola con quelli di allora accanto a
   una proposta più accesa (nomi dei gruppi in nero, colore solo su forme,
   anelli e icone): «Va bene la proposta più viva?» → **«Sì, più vivi»**.
   I valori entrati (A3) sono il 4–11% più scuri di quelli della tavola:
   quelli esatti scendevano sotto 3:1 sulla traccia dell'anello (2,34),
   sul velo (2,97) e sull'alone (2,57). Detto all'utente, con le tre
   colonne a confronto, e tavola aggiornata.
8. L'Accesso rifatto (parte B), sulle foto prima/dopo del simulatore, in
   chiaro e in scuro, «Sign up» e «Log in» (2026-11-28): «Va bene il nuovo
   Accesso com'è nelle foto?» → **«Sì, va bene»**. Del giallo più scuro gli
   è stato detto che si può fare a parte: non l'ha chiesto.
9. I colori dei nomi dei gruppi delle Impostazioni (parte C1, 2026-11-29):
   ACCOUNT azzurro, NOTIFICATIONS sabbia, FEEDBACK verde, PREFERENCES e
   ABOUT grigi; il colore solo nel tono scuro → **«Sì, così»**.
10. Le Impostazioni, sulle prime foto (nomi colorati e cascata, una
    capsula per riga come prima): «Cambio qualcosa» →
    **«alcune versioni fa avevano uno stile tipo apple il profilo vorrei
    così anche le impostazioni e anche il profilo sì»**. Su una bozza
    («ogni gruppo una sola card con le righe dentro, separate da linee
    sottili») → **«Sì, gruppi come iPhone»**. Sulle foto nuove, in chiaro e
    in scuro (2026-12-01): **«Sì, va bene»**. Il Profilo allo stesso modo
    è la parte E.
11. Il Profilo (parte E, 2026-12-01), su una bozza: «Favorites e My
    activities diventano due righe in una card sola … gli altri blocchi
    restano card a sé come oggi ed entrano a cascata. Va bene?» →
    **«Sì, così»**.
12. Poi: **«ok continua ma una settimana fa mi avevi fatto una versione
    colorata bellissima»** (lo schizzo delle Impostazioni del 27
    novembre). Su una bozza B (riquadro viola in alto, contatori velati,
    quadratini pieni di colore con il segno scuro sopra) → **«Sì, la B
    colorata»**.
13. E: **«poi aggiungi anche altri colori stile apple»**. Su una bozza
    coi cinque colori dell'app → «Anche colori nuovi»; su una con tre
    tinte nuove → **«Sì, rosso arancio blu»**: il cuore di Favorites rosso,
    Requests arancio, Followers blu, Following verde, il riquadro e My
    activities viola. Niente rosa.
14. Il Profilo colorato, sulle foto prima/dopo del simulatore in chiaro e
    in scuro: «Va bene il Profilo colorato com'è nelle foto?» → **«Sì, va
    bene»**.
15. Il Disegno (parte D, 2026-12-02), il riquadro in alto. Lo schizzo
    aveva il cuore, il percorso giallo e l'anello «Roads follow your
    drawing: 92%»; prima di disegnare però percorso e numero non esistono.
    Proposta: un riquadro albicocca dove si disegna da solo ciò che è
    scelto, con le misure, ridisegnato quando la scelta cambia; l'anello col
    numero vero sotto il percorso al posto della riga di oggi → **«Sì,
    così»**.
16. «WHAT YOU DRAW»: quattro card due per riga (Freehand, Shape, Word,
    Image) con il quadratino albicocca, la scelta col bordo e il
    quadratino pieno, al posto della pillola → **«Sì, quattro card»**.
17. Il pulsante: nello schizzo albicocca col riflesso; proposta: resta
    giallo (il colore del percorso e del logo) con le parole di oggi, più
    il riflesso quando è acceso → **«Sì, giallo + riflesso»**.
18. Il Disegno rifatto, sulle foto prima/dopo del simulatore in chiaro e in
    scuro (la versione finale, col riquadro collegato in locale): «Va bene
    il nuovo Disegno com'è nelle foto?» → **«Sì, va bene»**.
19. Explore (parte F, 2026-12-02), sulla tavola «Explore» in scuro e in
    chiaro: in cima un riquadro ciano con «Explore» e i due numeri del
    sottotitolo che contano, tre forme gialle che si tracciano; «CITY» su
    una card, la città scelta piena di ciano; la percentuale delle card dei
    percorsi diventa un piccolo anello ciano che si riempie; «Ask for a
    route» col quadratino ciano; liste neutre → **«Sì, così»**.
20. Il Feed, sulla tavola «Feed»: il «+» pieno di sabbia; «Plan a live» una
    riga in card col quadratino sabbia; le uscite di gruppo col velo sabbia,
    quella a cui vai bordata; i post restano card neutre, solo i tre numeri
    (distanza, tempo, passo) col velo sabbia e il cuore di «Like» rosso
    pieno con un battito; «Edit & run» resta giallo → **«Sì, così»**.
    Nel codice (parte F2) è emerso che l'app non ha una reazione «cuore»
    semplice (il cuore MuW è il «super like»); domanda del 2026-12-02 →
    **«Cuore sempre rosso»**: il cuore di «Like» è rosso su ogni post, la
    propria reazione prende il suo posto col battito.
21. I Messaggi, sulla tavola «Messaggi» (lista e conversazione): «New
    message» verde pieno con la matita; «Message requests» una riga col
    quadratino arancio, come Requests nel Profilo; le conversazioni in una
    card sola «come iPhone», i numeri dei non letti rossi come oggi; nella
    conversazione le proprie bolle passano dal giallo al verde dei
    Messaggi (il giallo resta del percorso e del logo), quelle degli altri
    neutre. Alternativa offerta: tenere il giallo → **«Sì, verde»**.
22. Il perimetro di G (parte G, 2026-12-02): ora le fini attività (corsa e
    sport su strada, neve, scialpinismo, vasca, volo, la striscia piegata,
    le righe del sonno e di Apple Salute) e le pagine degli sport (la vasca
    mentre si nuota, la modalità sci, la pagina del volo); dopo, quando si
    liberano, il modulo sotto la corsa (489), la fine della palestra (489,
    511) e le pagine delle uscite (526). Lo Stretching resta il modello, le
    pagine della palestra le fanno i loro task → **«Sì, così»**.
23. Il colore, sulle tavole «Parte G»: la proposta era l'albicocca del
    Disegno per tutte (ogni attività parte da lì) → **«Un colore per
    sport»**. Sulla tavola «Un colore per sport»: strada, camminata, bici
    e acque libere restano albicocca; neve (sci, fondo, ciaspole,
    scialpinismo e modalità sci) blu ghiaccio; vasca turchese; volo indaco
    → **«Sì, vanno bene»**. Sono tre token nuovi (vedi le parti).
24. Gli anelli: la proposta era un anello solo dove una quota c'è già (il
    punteggio del sonno) e le zone del cuore della vasca come barre della
    loro durata → **«Anche altri anelli»**: anche i km sciati sul totale
    della giornata, il tempo in salita sul tempo dello scialpinismo e, nel
    volo in gara, il tempo in aria sul totale. Sono quote fra numeri che
    l'app mostra già, non dati nuovi.
25. L'unico testo nuovo, sotto l'anello dello sci: EN «Skied», IT
    «Sciati», FR «Skié», ES «Esquiado», DE «Gefahren» (dalla frase «Skied:
    {distance}» che c'è già); ai lettori di schermo «Skied: 59%» →
    **«Sì, va bene»**.
26. Lo schizzo intero di G (riquadro in alto nel colore dello sport col
    quadratino dell'icona, il numero che conta e l'anello dove c'è; i
    numeri in riquadri col velo; «Share» e «Keep running» neutri; «Save» e
    «Record your day» gialli; le calorie rosse; i giorni volati
    nell'indaco invece che nel giallo) → **«Sì, approvo»**.
27. Le Impostazioni, parte C2 (2026-12-04), sulle foto prima/dopo del
    simulatore in scuro e in chiaro (SPORT, Gear e Strava in una card;
    NOTIFICATIONS e ABOUT una card ciascuno con le linee da bordo a bordo):
    «Settings as in the photos, with no «STRAVA» label inside the SPORT
    card: OK?» (proposta: togliere l'etichetta, il pulsante dice già
    Strava) → **«Sì, va bene»**.

Lo schizzo approvato: https://claude.ai/artifact/Lv6FnzHFoF3RkAswzwE2Cn
(sorgenti nel checkout principale, `out/stile-app/canvas/project/`).

### Che cosa dice lo schizzo approvato

- **Accesso**: tutto in giallo, appena più scuro del giallo dell'app. Nel
  riquadro in alto solo il cuore che si disegna da solo e il logo MuW vero
  (`docs/brand/muw-logo.svg`). Selettore «Create account / Sign in», campi
  coi testi di oggi, spunta dei 16 anni, pulsante giallo.
- **Impostazioni**: card del profilo in alto, tre scorciatoie (Sport, Tone,
  Language), poi i gruppi di oggi (ACCOUNT, PREFERENCES, NOTIFICATIONS,
  FEEDBACK, ABOUT) con un'icona quadrata colorata per riga; righe neutre;
  «Log out» in fondo.
- **Disegno**: riquadro in alto col segno dell'utente e poi il percorso
  giallo sulle strade, l'anello «Roads follow your drawing»; «WHAT YOU
  DRAW» in quattro card a due colonne; la distanza con − e +; «Draw route».
- **La barra delle schede** (nelle parole dell'utente «l'isola»; nell'app
  l'isola è la capsula della corsa in registrazione): resta la capsula di
  vetro di 469 con le icone grandi di oggi (casa, lente, matita,
  aeroplanino, foto del profilo). Lo schizzo approvato le mostrava ognuna
  col colore della sua sezione: le misure hanno detto di no, vedi «La barra
  delle schede».
- **In tutte**: righe a cascata, numeri che contano, anelli che si
  riempiono; con «Riduci movimento» tutto è fermo e già al suo posto.

### La tavolozza dello schizzo

| Sezione | Colore | Nello schizzo |
|---|---|---|
| Accesso, logo, percorso | giallo | `#F0BF22` (Accesso), `accent` `#FFD02B` (percorso) |
| Disegno | albicocca | `#F5A066` |
| Profilo | viola | `#A99BFF` |
| Explore, Account | ciano | `#4DD2FF` |
| Feed, Notifiche | sabbia | `#E3C596` |
| Messaggi, Feedback | verde | `#4FD08A` |

Niente rosa e niente sfumature tra due colori diversi. Il rosa del gruppo
«Intimacy» dello Stretching (520) è un'altra decisione e qui non si tocca.

I valori veri (`color.section`: parte A1, e A3 per il tono chiaro al
gradino più luminoso), dal più scuro al più chiaro gradino di ogni tono;
approvati dall'utente sulle tavole:

| Token | Tono scuro | Tono chiaro | Tinta |
|---|---|---|---|
| `draw` | `#F5A066` → `#FFBC8F` | `#7A3A08` → `#BA5B16` | albicocca, nuova |
| `profile` | `#A99BFF` → `#C4BAFF` | `#3F2FA3` → `#7563E6` | viola (in scuro quello di `stretch.moments`) |
| `explore` | `#4DD2FF` → `#6EDBFF` | `#005370` → `#007DAB` | ciano (in scuro quello di `stretch.sports`) |
| `feed` | `#E3C596` → `#EED9B5` | `#5E4712` → `#9A6F21` | sabbia, nuova |
| `messages` | `#4FD08A` → `#7BE3AA` | `#095428` → `#168649` | verde (in scuro quello di `food`) |

Nel tono scuro i colori tengono il 4,5:1 delle scritte: il nome di un
gruppo è nel suo colore. Nel tono chiaro al gradino più luminoso sono più
vivi e tengono il 3:1 delle forme (fondo, card, `border`, velo, alone) ma
non il 4,5:1 sulle card: lì il nome del gruppo e il titolo della card sono
nel colore del testo. Lo decide `inkOn` in `ui/tint.ts`, per tutte le
sezioni insieme: una pagina non ha mai un nome colorato e uno no.

Il peso (489 K1) non ha un colore: l'utente ha scelto il colore del testo,
perché il viola era troppo vicino a quello dei carboidrati (`carbs`).

## La barra delle schede: resta il vetro, senza colore (parte T tolta)

Scelta dell'utente del 2026-11-27, sulle foto del simulatore (scelta 6):
la barra delle schede non prende il colore di sezione. Resta com'è in
`main`: il vetro di 469, la capsula trasparente (`glass.selected`) e le
sue animazioni. `tabs/TabBar.tsx`, `App.tsx` e `theme/tokens.ts` non
vengono toccati per questo; il token `onSection` non esiste.

Come ci si è arrivati, perché non si rifaccia la strada:
- **Icone colorate** (lo schizzo approvato): non reggono. Coi conti di
  `theme/glass.test.ts`, sul vetro vero il fondo è la tinta del tono
  (60–68%) sopra la foto; in tono scuro con foto bianca serve un colore
  con L ≥ 0,893, in chiaro con foto nera L ≤ 0,012. I colori dello schizzo
  in scuro su foto bianca: sabbia 3,03, ciano 2,86, verde 2,56, albicocca
  2,41, viola 2,10.
- **Capsula piena del colore, icona sopra** (scelta 4, d'accordo la
  sessione di 469): scritta e provata nel simulatore, non pubblicata. Le
  misure passavano (icona sulla capsula 9,5–12:1 in scuro, 6,1–7,5:1 in
  chiaro, uguali con «Aumenta contrasto»), ma la capsula piena copre
  proprio il vetro della scheda aperta: all'utente è mancato il Liquid
  Glass, e l'ha tolta.

Il colore di sezione resta nel contenuto delle pagine.

## Le pagine e il vetro (da 469, per le parti B–G)

- Niente di proprio nella fascia della barra o dell'header: la velatura è
  del vetro. In fondo `useTabBarRoom()`, sotto l'header `useUnderHeader()`.
- I colori del contenuto possono passare sotto il vetro.
- Fogli: `useGlassSheet()`, `{glassBack}` primo figlio, nessun
  `backgroundColor` dopo `glassSheet`; sul vetro solo `color.text` e
  `color.textMuted`.
- Mai un genitore con l'opacità che parte da 0 sopra del vetro vero (le
  entrate a cascata).
- `expo-glass-effect` solo via `ui/NativeGlass.tsx`. Tutto in `docs/UI.md`.

## Che cosa non è deciso (si chiede all'utente nella parte che lo tocca)

- Il giallo «appena più scuro» dell'Accesso: la parte B usa `accent` com'è,
  e così l'utente l'ha approvata. Se lo chiede, è un token nuovo in una PR
  sua, con le sue foto.
- La riga di benvenuto sotto il logo: è un testo nuovo (cinque lingue).
  Nella parte B non c'è; senza un sì non si aggiunge.
- «Profile 78% complete» nella card delle Impostazioni: nello schizzo è
  solo un esempio. Sarebbe una funzione nuova: non è promessa e non si fa
  senza una scelta dell'utente.
- Il tono chiaro: lo schizzo è solo scuro. Ogni parte mostra anche il
  chiaro prima del sì.
- Le schermate dopo le prime tre (Profilo, Feed, Explore, Messaggi, fine
  attività, sport): ognuna ha il suo schizzo o le sue foto prima del codice.

## Parti

Ogni parte: lista dei file al Coordinatore **prima** del codice; foto del
simulatore prima/dopo, chiaro e scuro, e il sì dell'utente prima del merge.

- **A — il kit condiviso**, in due PR.
  - **A1, i colori** (#1700, in `main`): `theme/tokens.ts` (solo aggiunte:
    il gruppo `section`), `theme/palettes.test.ts`,
    `theme/sectionContrast.test.ts` (nuovo).
  - **A2, i pezzi** (#1707): solo file nuovi in `apps/mobile/src/ui/`,
    ognuno col suo test: `tint.ts`, `SectionHeader.tsx`, `SectionCard.tsx`,
    `IconSquare.tsx`, `HeroCard.tsx`, `Tile.tsx`, `RingStat.tsx`.
    `nutrition/Ring.tsx` e `CountUp.tsx` restano di 489: `RingStat` li
    importa, non li sposta.
- **B — Accesso** (#1734): `screens/SignInHero.tsx` col suo test (nuovi:
  il riquadro giallo pieno col cuore del logo che si disegna una volta,
  scuro sul giallo, uguale in ogni tono) e `screens/SignInScreen.tsx` (il
  riquadro in cima, i campi su una `SectionCard`, quattro pezzi a cascata).
  Testi, campi, comportamento, selettore e pulsante giallo come prima;
  nessun testo nuovo, nessun token. L'Accesso sta dentro la scheda Profilo
  sotto l'intestazione, che ha già il logo MuW: nel riquadro c'è solo il
  cuore. Il riquadro è basso (104 punti) perché con «Sign up» il pulsante
  resti sullo schermo sopra la barra delle schede.
- **C1 — Impostazioni** (#1755): `profile/SettingsPage.tsx`,
  `settings/settingsGroup.ts` e i loro test (`SettingsPage.test.tsx`,
  `SettingsGroup.test.tsx`); file approvati dal Coordinatore. I nomi dei
  gruppi sono `SectionHeader` nel colore della scelta 9; i blocchi della
  pagina entrano con `Cascade`; ACCOUNT (sotto la card del nome) e
  PREFERENCES sono una card sola ciascuno, «come iPhone» (scelta 10).
  Nessun file di riga toccato: `useSettingsGroup()` legge il contesto
  `InSettingsGroup` e dentro una card dà alla riga `settingsRowFace`
  (trasparente, senza bordo, una linea sottile in alto); fuori da una card
  è come prima. La card ha il volto dei gruppi di 469; una vista interna
  con gli stessi angoli taglia le righe e nasconde la prima linea. Le
  preferenze finiscono con una nota: la card ha `space.md` sotto.
  Restano fuori: le linee delle card nuove vanno da bordo a bordo (quelle
  di NOTIFICATIONS e ABOUT sono rientrate: servirebbero i file delle
  righe); SPORT, Gear e Strava restano capsule a sé (componenti di altri
  task); il rientro di 4 punti di `SectionHeader` rispetto all'etichetta
  «SPORT», che è dentro `SportSetting`. Le icone quadrate dello schizzo
  sono di TASK-510 parte E (dopo 459 B su `SettingsPage.tsx`); «Profile
  78% complete» e le tre scorciatoie non sono promesse.
- **C2 — Impostazioni, il resto** (#1916): `profile/SettingsPage.tsx`,
  `settings/NotificationsSetting.tsx`, `about/AboutRows.tsx`,
  `settings/SportSetting.tsx`, `strava/StravaSetting.tsx` e i loro test
  (`SettingsPage.test.tsx`, `NotificationsSetting.test.tsx`,
  `AboutRows.test.tsx`, `SportSetting.test.tsx`, `StravaParts.test.tsx`);
  file approvati dal Coordinatore, `gear/GearSetting.tsx` non è servito.
  SPORT, Gear e Strava sono una `GroupCard` sotto un `SectionHeader`
  «SPORT» grigio; NOTIFICATIONS (con la riga «Push notifications are
  off…» e la nota, dentro la card come le note di PREFERENCES) e ABOUT
  sono una `GroupCard` ciascuno. Dentro una card (`InSettingsGroup`) le
  linee interne di NotificationsSetting, AboutRows e StravaSetting sono
  `Hairline` da bordo a bordo (non `contactStyles.divider`, che resta di
  ACCOUNT); SportSetting e StravaSetting non mettono la loro etichetta
  (scelta 27), quindi il rientro di 4 punti non c'è più; «Connect with
  Strava» e la sua riga hanno `space.md` dai bordi. Fuori da una card ogni
  componente è come prima. Nessun testo, token o comportamento nuovo. Le
  foto: Strava non collegato (API locale con un client finto); lo stato
  «collegato» è provato solo nei test.
- **D — Disegno**, in due PR per il turno su `App.tsx` (Coordinatore);
  file approvati dal Coordinatore.
  - **D1** (#1803): nuovi `route/DrawHero.tsx` (il riquadro: `HeroCard`
    albicocca, il disegno tracciato segmento per segmento in
    `HERO_DRAW_MS`, nome e `≈ l × a km`; una parola nelle sue lettere,
    un'immagine col suo contorno; senza scelta il cuore) e
    `route/DrawKinds.tsx` (le quattro card, icone Lucide; per «Word» la
    nuova `assets/ui/icons/type.png` @1x/2x/3x, perché una «Aa» scritta
    cambiava il nome letto della card), coi loro test, e
    `route/DrawButtonSheen.test.tsx`, `screens/ChooseScreenHero.test.tsx`.
    Cambiati: `route/RoutePanel.tsx` (card al posto della pillola, passi
    nel colore, riflesso di `DrawButton`, anello `RingStat` del disegno
    agganciato alle strade), `route/ShapeGrid.tsx` (forma scelta col bordo
    e il velo albicocca), `route/DistanceDial.tsx` (una card, − e +
    albicocca), `screens/StepTitle.tsx` (`colour` facoltativo; senza,
    com'era: la piscina), `screens/ChooseScreen.tsx` (posto `hero` sopra
    «1 START» e card START come quelle del kit; solo il ramo del disegno).
    Il nome nelle card sta sotto il quadratino, centrato, così «A mano
    libera» su due righe resta in mezzo (TASK-508). `DrawOnMap.tsx` non è
    toccato ma usa `DrawButton`: ha anche lui il riflesso (d'accordo il
    Coordinatore). `route/NearYou.tsx` (anche di Explore) non è toccato.
  - **D2**: dodici righe in `App.tsx` che danno a `ChooseScreen` il
    riquadro, dopo 526 A3 sullo stesso file.
- **E0 — tre colori nuovi** (#1778): `theme/tokens.ts` (solo aggiunte: il
  gruppo `hue` con `red`, `orange`, `blue`), `theme/palettes.test.ts`,
  `theme/hueContrast.test.ts` (nuovo). Valori, dal gradino più scuro al
  più chiaro: rosso `#FF6961` → `#FFA8A3` in scuro, `#8E1A14` → `#D42A20`
  in chiaro; arancio `#FFA640` → `#FFC27A`, `#7A3D00` → `#B85400`; blu
  `#5AA9FF` → `#9CCBFF`, `#0A3F8A` → `#0062CC`. Le stesse regole delle
  sezioni: 3:1 su fondo, card, `border` e sul loro velo in ogni tono e
  gradino; nel tono scuro anche il 4,5:1 delle scritte. Nessuno è una
  sezione, il giallo, un avviso, un errore o il rosso delle calorie.
- **E — Profilo** (#1770): `profile/ProfileHome.tsx` e il suo test,
  `social/FollowLists.tsx` (solo gli stili dei tre contatori),
  `social/FollowListsColours.test.tsx` (nuovo); file approvati dal
  Coordinatore. Foto, nome e «Edit profile» su una `HeroCard` viola
  («Edit profile» sul viola dell'alone). Favorites e My activities sono
  due righe in una card sola col volto dei gruppi delle Impostazioni
  (`useSettingsGroup`, righe `settingsRowFace`): un quadratino pieno del
  suo colore (rosso, viola) col segno nel colore del fondo, il nome, il
  numero in grigio (nessuno zero), «›». I contatori: il velo del loro
  colore (arancio, blu, verde), quello aperto più forte e bordato del
  colore stesso, il numero nel colore dove il tono lo regge come scritta
  (`inkOn`). I blocchi entrano con `Cascade`. Badge, uscite, gruppi,
  attrezzatura, disegni, record, VO₂ max, sonno, bilancio e palestra
  restano com'erano: i loro file non sono toccati.
- **T — la barra delle schede**: tolta dall'utente il 2026-11-27. La
  barra resta di 469, senza colore. Vedi «La barra delle schede».
- **F — Feed, Explore, Messaggi** (scelte 19–21). Lo schizzo: tavole
  «Feed», «Explore», «Messaggi» del canvas (versione 18), ognuna in scuro
  e in chiaro. Nessun testo nuovo, nessun token nuovo. Lista dei file per
  il Coordinatore: `out/stile-app/LISTA-FILE-PARTE-F.md` nel checkout
  principale; l'ordine e la divisione in PR li decide lui. Proposta:
  - **F1 — Explore** (#1834): nuovi `explore/ExploreHero.tsx` (il
    riquadro ciano: `HeroCard`, i due numeri con `CountUp` dentro la frase
    tradotta, tre figure gialle — cuore, stella, onda — che la penna
    traccia una dopo l'altra con `game/ShapeOutline`; nel tono chiaro il
    giallo non regge 3:1 sul velo e sta su una linea `onAccent`), il suo
    test e `explore/ExploreColours.test.ts` (i contrasti in ogni tono e
    gradino). Cambiati `explore/ExploreScreen.tsx` (il riquadro in testa
    alla lista al posto di titolo e sottotitolo fissi; «NEAR YOU» e «NEAR
    {city}» con `SectionHeader`; `Cascade`), `ExploreTools.tsx` («CITY»
    con `SectionHeader`, la città scelta piena di ciano col segno
    `inkOnFilled`), `RouteCard.tsx` (l'anellino ciano di `nutrition/Ring`
    dentro la capsula di vetro di 469, prima del «%»; `MatchRing.tsx` non
    è servito), `AskLine.tsx` (quadratino pieno ciano, freccia nel cerchio
    ciano), `ExploreSearch.tsx` (la lente ciano) e, solo per l'etichetta,
    `NearbyTowns.tsx`, `RecommendedRow.tsx`, `FartherAway.tsx`,
    `CityExamples.tsx`, `CityWords.tsx`, `AskForRoute.tsx`,
    `groups/ExploreGroups.tsx`. In più, col via del Coordinatore,
    `ui/glassRaise.test.tsx` (di 469: solo il colore atteso di «Near me»
    scelto). `route/NearYou.tsx` (del Disegno) non è toccato.
  - **F2 — Feed** (#1852): cambiati `feed/AddToFeed.tsx` (il «+» pieno
    di sabbia, il segno nel colore della pagina), `liveShare/LivesRow.tsx`
    («Plan a live» è una riga in una card sua, la faccia di un gruppo delle
    Impostazioni, col quadratino sabbia e il calendario a linea, poi il nome
    e «›»), `groupRuns/GroupRunsRow.tsx` («Group runs» è un
    `SectionHeader` sabbia; le card col velo sabbia, quella a cui si va
    bordata di sabbia invece che di giallo, «You're going» in sabbia dove si
    legge, altrimenti nel colore del testo; la stessa card c'è nella pagina
    di un gruppo, `groups/GroupOutings.tsx` non toccato),
    `feed/SummaryBoxes.tsx` (i numeri del post ognuno in un riquadro col
    velo sabbia, anche nella pagina del post; le calorie restano rosse),
    `feed/PostActions.tsx` (il cuore di «Like» rosso, `color.hue.red`, su
    ogni post; la propria reazione arriva al suo posto con un battito
    1 → 1,18 → 1, non quando la card arriva con una reazione già lasciata,
    mai con «Riduci movimento»; le altre reazioni restano la loro immagine,
    TASK-454) e `screens/FeedScreen.tsx` (i blocchi della testa entrano con
    `Cascade`; un blocco che non c'è non lascia spazio). Nuovo
    `feed/FeedColours.test.ts` (segno sulla sabbia 3:1, sabbia 3:1 su
    pagina, card e velo, parole 4,5:1 sul velo, cuore rosso 3:1, in ogni
    tono e gradino) e i test dei file toccati. `feed/FeedPost.tsx`,
    `RouteMap.tsx` e `feedPosts.ts` non toccati.
  - **F3 — Messaggi**, in due pezzi. F3a (#1868, fatta così):
    `tabs/MessagesPage.tsx` («New message» pieno di `section.messages`, con
    la matita a linea di Lucide e la scritta nel colore della pagina; la
    matita è nascosta ai lettori di schermo), `messages/ConversationScreen.tsx`
    (le proprie bolle piene di verde, parole e ora in `color.background`;
    quello che una bolla porta resta su una piastra neutra; le bolle
    dell'altro non cambiano; «Send» pieno dello stesso verde). Nuovi
    `messages/BubbleColours.test.tsx` (`background` sul verde 4,5:1, il
    verde sulla pagina 3:1, in ogni tono e gradino) e
    `tabs/MessagesPage.test.tsx`; `messages/ChatMinor.test.tsx`, fuori lista,
    approvato dal Coordinatore (si aspettava la bolla gialla). F3b (#1875,
    dopo 495 E2, fatta così): `messages/ConversationList.tsx` («Message
    requests» è una riga in una card sua col volto di `settingsGroup`, il
    quadratino pieno di `hue.orange` col segno a linea `mail-clock` nel
    colore della pagina, poi il numero rosso e «›»; le conversazioni e le
    chat dei gruppi in una card sola, una linea sottile fra due righe, anche
    nella pagina delle richieste; nessuna card vuota quando non c'è niente).
    Nuovo `messages/ConversationListStyle.test.tsx`. `GroupChatRow.tsx` e
    `messagesDoor.ts` (495) non toccati.
- **G — fine attività e pagine degli sport** (parte 0 chiusa il
  2026-12-02, scelte 22–26; tavole «Parte G» sul canvas, versione 22; lista
  dei file `out/stile-app/LISTA-FILE-PARTE-G.md`, l'ordine lo dà il
  Coordinatore). Proposta:
  - **G0**, i colori per sport: in `theme/tokens.ts` un gruppo nuovo
    `sport` (`snow`, `pool`, `air`), al turno del Coordinatore; scuro
    `#6CB4FF`, `#3DD6C3`, `#8F8CFF`, chiaro (gradino più luminoso)
    `#1A70D6`, `#00877A`, `#6A62EC`; test nuovo `sportContrast.test.ts`.
  - **G1**, strada (albicocca, `section.draw`, #1871): nuovo
    `activities/EndHero.tsx` col suo test (il riquadro di ogni fine:
    `HeroCard`, il segno dello sport in un quadratino pieno `EndSquare` —
    il velo di `IconSquare` sparirebbe sul velo del riquadro —, il numero
    con `CountUp`, `RingStat` facoltativo con la sua parola; e
    `distanceCount`, `endColourOf`: strada albicocca, neve e volo nessun
    colore finché G2 e G4 non portano i loro); `FreeRunScreen.tsx`
    (`RunFinishCard`), `FinishScreen.tsx` (la distanza grande con due
    decimali come la fine libera, il tempo sotto), `RunPanel.tsx` (`veil`
    facoltativo su `Tile` e `RunGrid`, senza è com'è oggi),
    `EndFoldedStrip.tsx` (il velo di `endColourOf`),
    `health/SleepRunEnd.tsx` (l'anello del sonno, 0–100) e
    `health/HealthRunEnd.tsx` (il quadratino del cuore), coi test nuovi;
    entrambi prendono `colour` e senza restano neutri: nessun chiamante lo
    passa ancora (`RunEnd.tsx` di 489, `GymEnd`, `PoolSwimEnd`). Col via
    del Coordinatore, solo le ricerche della distanza in
    `__tests__/AppFreeRun.test.tsx` e `__tests__/AppStretch.test.tsx`.
  - **G2**, neve (azzurro ghiaccio, `sport.snow`, #1876):
    `SnowFinishCard.tsx` (l'`EndHero` con la distanza; anello «Skied» solo
    per lo sci di pista: la parte sciata della traccia, «Skied: 67%»;
    fondo e ciaspole senza anello), `SkiTourFinishCard.tsx` (l'`EndHero`
    col dislivello, anello «Time up»: il tempo in salita sul tempo totale,
    nessun anello senza quote; le fasi con un `EndSquare` al posto
    dell'orologio, le salite nel colore), `skimode/SkiDaySections.tsx`
    (la scheda scelta piena del colore), `ski/DayChoices.tsx` (`colour`
    facoltativo: la neve scelta piena del colore, un segno in ogni neve,
    un'animazione per neve), `endColourOf` in `activities/EndHero.tsx` (le
    quattro attività sulla neve azzurre), i18n della parola «Skied» in
    it/fr/es/de; nuovi `ski/SnowBurst.tsx` (le animazioni) e
    `ski/SnowSign.tsx` (i segni) coi test, due PNG nuove in
    `assets/ui/icons/` (`groomed-lines`, `snow-clumps`, a 1x/2x/3x). Col
    via del Coordinatore, `activities/EndFoldedStrip.test.tsx` (G1): lo sci
    ora ha il velo azzurro.
  - **G3**, vasca (turchese, `sport.pool`, #1879): `PoolSwimEnd.tsx` (il
    segno della vasca in un `EndSquare` turchese accanto a «Pool swim ·
    25 m»; − vasche + in un `HeroCard`, il numero grande come le altre
    fini, il bordo rosso solo se non valido; Distance, Time, Pace /100 m,
    Calories in riquadri col velo, due per riga: il riquadro «Lengths»
    esce, il numero è nel riquadro in alto; `HealthRunEnd` e `SleepRunEnd`
    ricevono il colore; «Save» resta giallo), `PoolHeartLines.tsx`
    (`colour` facoltativo: la frequenza in una card col cuore nel
    quadratino, ogni zona nome e tempo su una riga e sotto la barra del
    suo tempo, la più lunga a tutta larghezza, che cresce sulla molla
    `smooth` e sta ferma con «Riduci movimento»; ai lettori di schermo la
    riga di prima, «Zone 3 Tempo · 12:05»; senza colore, la palestra, com'è
    oggi), `PoolSwimScreen.tsx` (cronometro, vasche e calorie in un
    `HeroCard` turchese; «Pause» e «Stop» come prima); test nuovo
    `PoolHeartLines.test.tsx`, `PoolHeart.test.tsx` e
    `PoolSwimHost.test.tsx` adeguati. Scostamento dallo schizzo, deciso
    dall'agente: nome e tempo della zona sopra la barra (come `MacroBars`)
    invece di nome | barra | tempo in fila, perché i nomi lunghi in
    italiano e tedesco non si taglino.
  - **G4**, volo (dopo G0): `FlightFinishCard.tsx` (anello «In the air»
    in gara; dopo 479 F3c se la tocca), `FlightPage.tsx`,
    `ReadyToFly.tsx`, `FlightsMonth.tsx` (giorni volati indaco),
    `FlightBests.tsx`, `takeoffs/TakeoffsButton.tsx`.
  - **G5**, modalità sci (blu ghiaccio, `sport.snow`, #1898):
    `SkiTodayPage.tsx` (la stazione, `DayResort` com'è, in un `HeroCard`
    col segno dello sci in un `EndSquare`; «Record your day» resta
    giallo), `SkiDaysPage.tsx` (i giorni in una card sola col volto di
    `settingsGroup`, un quadratino pieno di blu ghiaccio e «›» per riga,
    la prima linea sotto il bordo come nei Messaggi; «Your days» nel
    colore dove il tono lo legge come parola, `inkOn`), `SkiSeason.tsx`
    (un `HeroCard` col quadratino, «Season 2026/27», i metri che contano
    con `CountUp`, fermi con «Riduci movimento», e sotto «Vertical this
    season»; i sei numeri in riquadri col velo; ai lettori di schermo i
    metri una volta, interi), `SkiDayPage.tsx` (come la fine sci di G2:
    i km sciati in `EndHero` con l'anello «Skied», sciati sul totale del
    giorno; i numeri in riquadri col velo; «Summary · Map · Runs» con la
    scheda scelta piena del colore; un giorno salvato prima delle parti
    ha la distanza nel riquadro in alto e il tempo in un riquadro col
    velo); i loro test. Nessun testo nuovo; `ski/DayResort.tsx` e
    `SkiResortsPage.tsx` non toccati.
  - Dopo, quando si liberano: `activities/RunEnd.tsx` (489),
    `gym/GymEnd.tsx` (489, 511 B), `sportmode/*` (526).

## Ordine (dal Coordinatore, 2026-11-27)

`tokens.ts`: prima #1562 e #1621 di 469 (taglio nativo), poi 489 L e 520
parte A (chi è pronto prima), **poi la parte A di questo task**: il kit
dipende da quei colori. Le parti B–G vengono dopo A, una alla volta.

## Decisioni tecniche per l'ADR-0417

Decise dall'agente su delega dell'utente, salvo dove è scritto «utente».

1. **Vetro e contenuto** (utente, d'accordo il Coordinatore): il vetro di
   469 è di barre, tab e fogli; lo stile di questo task è del contenuto
   delle pagine. Dove si toccano (intestazioni, fogli, barra delle schede)
   decide 469.
2. **Un colore per sezione** (utente): token nuovi in `tokens.ts`, in
   chiaro e in scuro, ognuno col suo test di contrasto (testo 4,5:1 sul
   velo tinto; icone e anelli 3:1). Nessun colore scritto a mano.
3. **Il giallo** resta del percorso, del logo e dell'Accesso; rosso e verde
   di mangiato/consumato non cambiano significato.
4. **Kit di soli file nuovi** in `ui/`: nessun file di un altro task viene
   spostato o riscritto per farlo.
5. **Animazioni** con `Animated` e le molle di `ui/motion.ts`, come oggi:
   nessuna dipendenza nuova. Con «Riduci movimento» ogni pezzo del kit è
   fermo e completo (`ui/useReduceMotion`).
6. **Una schermata per PR**, ognuna dietro il sì dell'utente sulle foto.

## Criteri di accettazione

- [ ] Parte A: il kit in `ui/` coi test (A2, #1707, fatto); i token nuovi
      coi test di contrasto in chiaro e in scuro, nessun valore esistente
      cambiato (A1, #1700, fatto).
- [ ] Ogni schermata rifatta usa solo il kit e i token (nessun colore a
      mano) e passa i suoi test.
- [ ] «Riduci movimento»: nessuna animazione, contenuto completo.
- [ ] Bersagli di tocco ≥ 44 punti; etichette di accessibilità invariate.
- [ ] Per ogni parte: foto prima/dopo in chiaro e scuro e il sì dell'utente.
- [ ] Nessun testo nuovo senza il sì dell'utente e le cinque lingue.

## File toccati

Parte 0: `docs/tasks/TASK-523.md`. Parte A: vedi «Parti» (A1 tre file in
`theme/`, A2 quattordici file nuovi in `ui/`); documenti:
`docs/tasks/TASK-523.md`, `docs/DECISIONS.md`, `docs/UI.md`. Parte C1:
`profile/SettingsPage.tsx`, `profile/SettingsPage.test.tsx`,
`settings/settingsGroup.ts`, `settings/SettingsGroup.test.tsx`; documenti:
`docs/tasks/TASK-523.md`, `docs/UI.md`. Parte C2: vedi «Parti» (cinque
file con i loro test); documenti: `docs/tasks/TASK-523.md`, `docs/UI.md`.
Parte E0: `theme/tokens.ts`,
`theme/palettes.test.ts`, `theme/hueContrast.test.ts`. Parte E:
`profile/ProfileHome.tsx`, `profile/ProfileHome.test.tsx`,
`social/FollowLists.tsx`, `social/FollowListsColours.test.tsx`; documenti:
`docs/tasks/TASK-523.md`, `docs/UI.md`. Parte D: vedi «Parti» (D1 nove file
in `route/` e `screens/` più le tre PNG di `type`, D2 `App.tsx`); documenti:
`docs/tasks/TASK-523.md`, `docs/UI.md`. Parte 0 di F:
`docs/tasks/TASK-523.md`; il codice di F: vedi «Parti», con l'ordine del
Coordinatore. Parte F1: vedi «Parti»; documenti: `docs/tasks/TASK-523.md`,
`docs/UI.md`. Parte F2: vedi «Parti»; documenti: `docs/tasks/TASK-523.md`,
`docs/UI.md`. Parte F3a: vedi «Parti» (con `messages/ChatMinor.test.tsx`,
approvato dal Coordinatore); documenti: `docs/tasks/TASK-523.md`,
`docs/UI.md`. Parte F3b: vedi «Parti»; documenti: `docs/tasks/TASK-523.md`,
`docs/UI.md`. Parte G1: vedi «Parti» (più i test toccati delle fini:
`FinishScreen`, `FreeRunScreen`, `RunPanel`, `RunMiles`, `RunFreeRide`,
`EndFoldedStrip`); documenti: `docs/tasks/TASK-523.md`, `docs/UI.md`.
Parte G2: vedi «Parti» (più `EndHero.test.tsx`, `EndFoldedStrip.test.tsx`
e i test di `SnowFinishCard`, `SkiTourFinishCard`, `SkiDaySections`,
`DayChoices`); documenti: `docs/tasks/TASK-523.md`, `docs/UI.md`.
Parte G4 (#1905, lista `out/stile-app/LISTA-FILE-PARTE-G4.md` approvata dal
Coordinatore): `activities/EndHero.tsx` (`endColourOf` del volo) col suo
test ed `EndFoldedStrip.test.tsx`, `air/FlightFinishCard.tsx`,
`air/FlightPage.tsx`, `air/ReadyToFly.tsx`, `air/FlightsMonth.tsx`,
`air/FlightBests.tsx`, `takeoffs/TakeoffsButton.tsx`, nuovo
`air/flightIcons.ts`, i test `air/FlightPage.test.tsx`,
`air/FlightRace.test.tsx`, `takeoffs/TakeoffsButton.test.tsx`; documenti:
`docs/tasks/TASK-523.md`, `docs/UI.md`. Le
altre parti: la lista esatta va al Coordinatore prima di
ognuna.

## Registro

- 2026-11-27 — parte 0: tre domande, quattro giri di schizzo, «Sì,
  approvo». Numeri TASK-523 / ADR-0417 dal Coordinatore. Nessun codice.
- 2026-11-27 — barra delle schede: misure sul vetro, risposta di 469,
  schizzo aggiornato, «Sì, la capsula».
- 2026-11-27 — parte A: elenco dei file approvato dal Coordinatore; tavola
  dei colori, «Sì, vanno bene»; A1 #1700 e A2 #1707 in `main`; ADR-0417
  scritto (#1708).
- 2026-11-27 — parte T: capsula colorata scritta in locale e fotografata
  nel simulatore (chiaro, scuro, «Aumenta contrasto»); sulle foto l'utente
  l'ha tolta: la barra resta il vetro di 469. Nessuna PR di codice.
  Documenti corretti in #1724.
- 2026-11-27 — parte A3 (#1728): colori di sezione più vivi nel tono
  chiaro, «Sì, più vivi»; `inkOn` nel kit; file: `theme/tokens.ts`,
  `theme/sectionContrast.test.ts`, `ui/tint.ts`, `ui/SectionHeader.tsx`,
  `ui/SectionCard.tsx` coi loro test. Documenti in #1731.
- 2026-11-28 — parte B (#1734): Accesso rifatto; foto prima/dopo nel
  simulatore in chiaro e in scuro; «Sì, va bene». Provato su un solo
  modello di iPhone; il cuore che si disegna e la cascata verificati solo
  nei test.
- 2026-11-29 / 12-01 — parte C1 (#1755): Impostazioni coi nomi dei gruppi
  del kit, la cascata e i gruppi «come iPhone»; due giri di foto nel
  simulatore in chiaro e in scuro, «Sì, va bene». Provato su un solo
  modello di iPhone, con un account di prova locale; la cascata
  verificata solo nei test.
- 2026-12-01 — parte E (#1778 colori, #1770 Profilo): tre bozze, tre
  scelte («Sì, così», «Sì, la B colorata», «Sì, rosso arancio blu»);
  lista dei file allargata col via del Coordinatore. Foto nel simulatore
  in chiaro e in scuro (`out/stile-app/shots/TASK-523-E-profilo-*.png`):
  «Va bene il Profilo colorato com'è nelle foto?» → «Sì, va bene».
  Provato su un solo modello di iPhone, con un account di prova locale
  (3 follower, 2 seguiti); la cascata verificata solo nei test.
- 2026-12-02 — parte D (#1803, e D2 in locale): tre scelte su proposta
  («Sì, così», «Sì, quattro card», «Sì, giallo + riflesso»); lista dei
  file approvata dal Coordinatore, divisa in due PR per il turno su
  `App.tsx`. Foto nel simulatore in chiaro e in scuro, partenza in Piazza
  del Duomo (`out/stile-app/shots/TASK-523-D-*.jpg`): «Sì, va bene».
  Provato su un solo modello di iPhone, senza account; l'anello sotto il
  percorso e il riflesso sulla mappa del disegno a mano verificati solo
  nei test.
- 2026-12-02 — parte 0 di F: inventario delle tre schede su `main`
  (5c4e90fc); tavole Feed, Explore e Messaggi sul canvas, scuro e chiaro;
  tre domande, tre sì («Sì, così», «Sì, così», «Sì, verde»). Lista dei
  file al Coordinatore (`out/stile-app/LISTA-FILE-PARTE-F.md`). Nessun
  codice. Lo schizzo è disegnato a mano sui colori veri dei token, non è
  una foto dell'app.
- 2026-12-02 — parte F1 (#1834): file approvati dal Coordinatore, una PR
  sola (`glassRaise.test.tsx` in più col suo via). Foto nel simulatore in
  chiaro e in scuro, partenza in Piazza del Duomo, catalogo di prova
  (`out/stile-app/shots/TASK-523-F1-explore-{scuro,chiaro}.jpg`): «Va bene
  Explore com'è nelle foto?» → «Sì, va bene». Provato su un solo modello di
  iPhone, senza account e senza la ricerca delle città (nessuna chiave sul
  Mac): «Ask for a route» e le etichette più in basso, le figure che si
  tracciano e i numeri che contano verificati solo nei test.
- 2026-12-02 — parte F2 (#1852): una PR sola coi file della lista. Una
  domanda sul cuore di «Like» (nessuna reazione «cuore» semplice) →
  «Cuore sempre rosso». Foto nel simulatore in chiaro e in scuro con due
  account di prova su un'API locale: la testa del Feed, un post, la pagina
  di un gruppo con due uscite, e la propria reazione al posto del cuore
  (`out/stile-app/TASK-523-F2-feed-{scuro,chiaro}.jpg`): «Va bene il Feed
  com'è nelle foto?» → «Sì, va bene». Nel tono chiaro il vecchio «You're
  going» giallo sulle card delle uscite si leggeva poco; ora si legge.
  Provato su un solo modello di iPhone; il battito verificato solo nei
  test.
- 2026-12-02 — parte 0 di G: censimento delle schermate su `main`
  (2285c705); cinque tavole «Parte G» sul canvas (versioni 20–22), scuro e
  chiaro, e la tavola «Un colore per sport». Cinque domande: «Sì, così»
  (perimetro), «Un colore per sport» e poi «Sì, vanno bene» (i quattro
  colori), «Anche altri anelli», «Sì, va bene» (la parola «Skied»), «Sì,
  approvo» (lo schizzo). Lista dei file al Coordinatore
  (`out/stile-app/LISTA-FILE-PARTE-G.md`). Nessun codice. I valori dei tre
  colori nuovi sono conti di contrasto sullo schizzo (`out/stile-app/canvas/
  gen/contrast-g.py`), da rifare nel test di G0.
- 2026-12-02 — parte F3a (#1868): i due file della lista, due test nuovi e
  un test fuori lista (`messages/ChatMinor.test.tsx`, approvato dal
  Coordinatore). Foto nel simulatore in chiaro e in scuro con quattro
  account di prova su un'API locale: la scheda Messaggi, una conversazione e
  «Send» con del testo (`out/stile-app/TASK-523-F3a-messaggi-{scuro,chiaro}.jpg`):
  «Va bene Messaggi com'è nelle foto?» → «Sì, va bene». A campo vuoto
  «Send» resta verde ma spento, come prima restava grigio. Provato su un
  solo modello di iPhone.
- 2026-12-02 — parte F3b (#1875), dopo 495 E2 (#1860): il file della lista
  e un test nuovo. Foto nel simulatore in chiaro e in scuro con account di
  prova su un'API locale, con una chat di gruppo e una richiesta in attesa:
  la scheda Messaggi e la pagina delle richieste
  (`out/stile-app/TASK-523-F3b-elenco-{scuro,chiaro}.jpg`): «Va bene
  l'elenco dei Messaggi com'è nelle foto?» → «Sì, va bene». Nelle foto
  «New message» è ancora quello di prima: F3a non era in `main` quando è
  partito il ramo. Provato su un solo modello di iPhone.
- 2026-12-02 — parte G1 (#1871): file approvati dal Coordinatore, una PR
  sola (le due ricerche nei test di `App` col suo via). Foto nel simulatore
  in chiaro e in scuro, prima e dopo, su un banco di prova provvisorio con
  una corsa finta di 4 km sul foglio della fine, senza mappa
  (`out/TASK-523-g1/G1-{fine-libera,percorso}-{scuro,chiaro}.jpg` nel
  checkout principale): «Approvi l'aspetto di G1 nelle foto?» → «Sì,
  approvo». Sonno e Apple Salute restano neutri alla fine della corsa finché
  `RunEnd.tsx` (489) non passa il colore. Il numero che conta e l'anello che
  si riempie verificati solo nei test.
- 2026-12-03 — parte G2 (#1876): i file della lista più un test di G1
  (`EndFoldedStrip.test.tsx`, segnalato al Coordinatore: aspettava lo sci
  senza colore). Tre richieste dell'utente durante il lavoro, ognuna con una
  proposta: le animazioni sul tipo di neve → «Una per neve» (powder una
  nuvola di fiocchi, groomed le righe del gatto, icy i luccichii, spring le
  gocce, heavy le palle che cadono); «Animazioni più grandi»; un segno
  dentro ogni bottone → «Un segno in ogni neve» (fiocco, righe, scintille,
  sole, palle di neve; il segno si muove a modo suo quando la neve si
  sceglie). «Time up» resta il tempo in salita sul tempo totale. Foto e
  video nel simulatore in chiaro e in scuro, prima e dopo, su un banco di
  prova provvisorio con giornate finte di sci, fondo e scialpinismo, senza
  mappa (`out/TASK-523-g2/G2-*.jpg` e `G2-*.mp4` nel checkout principale):
  «Sì, approvo». Provato su un solo modello di iPhone; con «Riduci
  movimento» niente animazioni, verificato solo nei test.
- 2026-12-03 — parte G4 (#1905): il sì dell'utente all'avvio e il via del
  Coordinatore il 2026-12-03, lista dei file approvata (in più rispetto alla
  lista di partenza `activities/EndHero.tsx`: il volo prende
  `color.sport.air` come la neve in G2). Nessun testo nuovo: l'anello «In
  the air» ai lettori di schermo è composto come «Time up: 76%» di G2. Le
  icone dello schizzo (mirino, orologio, tachimetro) non sono nell'app: al
  loro posto le Lucide che ci sono (montagna, cronologia, righello, vento,
  segnaposto, curva), via del Coordinatore, nominate all'utente con le
  foto. Foto nel simulatore in chiaro e in scuro, prima e dopo, su un banco
  di prova provvisorio con una gara finta (54 min a piedi, 2 h 14 in volo),
  un volo semplice e la pagina del volo con un mese e quattro migliori
  finti (`out/TASK-523-g4/G4-{pagina-volo,fine-gara,fine-volo}-scuro-chiaro.jpg`
  nel checkout principale). Durante le foto la card della gara, che aveva il
  fondo del foglio, ha preso un bordo sottile e «Flight analysis» il fondo
  rialzato. «Approvi l'aspetto del volo in indaco nelle foto di G4?» →
  «Sì, approvo». Il vento in quota non c'era nel banco (senza rete); la
  cascata, il numero che conta e l'anello che si riempie verificati solo
  nei test. Provato su un solo modello di iPhone.
- 2026-12-04 — parte C2 (#1916): i file della lista del Coordinatore
  (`out/stile-app/LISTA-FILE-PARTE-C2.md`), una PR; `main` unito dopo
  #1914 (531 B4, `SportSetting.test.tsx`). Foto nel simulatore prima e dopo,
  in scuro e in chiaro, con un account di prova su un'API locale
  (`out/stile-app/shots/TASK-523-C2-impostazioni-{scuro,chiaro}.png` nel
  checkout principale): «Settings as in the photos, with no «STRAVA» label
  inside the SPORT card: OK?» → «Sì, va bene». Durante le foto il carico
  del Mac è salito a 302 per qualche minuto: lavoro fermo finché non è
  sceso. Provato su un solo modello di iPhone.
