# TASK-526 — Una modalità per ogni sport senza «Disegna»

**Stato**: Done · 2026-12-05 · parte 0 chiusa il 2026-11-29; **parte A
fatta il 2026-12-02** (A1 #1760, A2 #1767, A3 #1828, accensione #1841: la
modalità «Uscite» è accesa in `main`); **parte B fatta il 2026-12-05**
(B1 #2060, B2 #2087, accensione B3 #2096: la modalità Stretching accesa);
**parte C fatta il 2026-12-05** (C1 #1948, C2 #1990, accensione C3 #2009:
la modalità parapendio accesa, foto approvate dall'utente il 2026-12-05)
**Fase**: 5 · **Filone**: Allenamento (tocca anche Parapendio)
**Branch**: parte 0 `docs/TASK-526-part-0`; poi una PR per parte
**ADR**: ADR-0421 · numero del task e dell'ADR dal Coordinatore (fork 3)
il 2026-11-28
**Dipende da**: TASK-490 (la modalità Allenamento della palestra,
ADR-0398: il modello), TASK-429 (la modalità sci, ADR-0357), TASK-520 (la
home dello stretching, ADR-0415)
**Si incrocia con**: TASK-466 E (`apps/mobile/src/stretch/**`, non
iniziata: le sue liste di file passano dal Coordinatore), TASK-479 F (il
parapendio dopo il volo: F3 «Flight analysis» in corso, F4 Feed dopo),
TASK-523 (il restyle: C1 Settings è il prossimo), TASK-510 (le icone),
`App.tsx` e i gusci `trainingmode/` e `skimode/` (i turni di `App.tsx` li
dà il Coordinatore)

## Obiettivo

L'utente il 2026-11-28: «La schermata dello stretching deve essere rivista
prendendo spunto da quella della palestra, deve essere personalizzata;
fai lo stesso anche per tutti gli altri sport nei quali non si usa la
modalità disegno, però Explore tienilo e la Home anche».

Come la palestra (ADR-0398) e lo sci (ADR-0357), ogni sport che non
disegna percorsi diventa, scelto nel pannello degli sport, un'app sua con
la sua barra in basso; scegliendo un altro sport torna l'app di sempre.

Sport senza «Disegna» in `main` (9e084617, nessun `drawKm` nel profilo):
**Stretching**, **Sci di fondo** (`xc_ski`), **Scialpinismo** (`skimo`),
**Parapendio**, **Alpinismo**. Sci e Palestra hanno già la loro modalità
e restano come sono.

## Le scelte dell'utente

1. **La barra** (2026-11-28, «Sì, così»): **Home · Oggi · [pagina dello
   sport] · Explore · Profilo**; Messaggi dal pulsante in alto, come in
   Palestra e Sci. A differenza di Palestra e Sci, Explore resta e Home
   (il Feed) resta per prima. Le pagine dello sport proposte:
   Stretching «Routine», Parapendio «Decolli», Fondo / Scialpinismo /
   Alpinismo «Uscite».
2. **Stretching, Oggi e Routine** (2026-11-29, «Oggi = adesso»): come la
   Palestra, «Oggi» è quello che si fa adesso: la settimana, la routine
   consigliata con «Inizia», le mie routine (TASK-466 E), l'ultima
   sessione. «Routine» è tutto il resto: le categorie Corpo (12), Momenti
   (7), Sport (14, Prima/Dopo) della home di TASK-520.
3. **Parapendio, Oggi e Decolli** (2026-11-29, «Decolli = mappa»): «Oggi»
   ha «Registra il volo», «Pronto al volo», l'ultimo volo, i voli del mese
   e i migliori voli (quello che oggi è `FlightPage` sotto il pulsante);
   «Decolli» è la mappa dei decolli col vento a pagina intera (TASK-493),
   un tocco apre la scheda del decollo.
4. **Fondo, Scialpinismo, Alpinismo** (2026-11-29, «Stessa struttura»):
   una struttura comune con i numeri di ogni sport. «Oggi»: «Registra»,
   l'ultima uscita, la settimana. «Uscite»: i totali della stagione, il
   calendario del mese, le migliori, lo storico; km e passo per il fondo,
   dislivello e quota massima per scialpinismo e alpinismo.

## Parte 0 — senza codice (una domanda per volta all'utente)

- [x] La barra — scelta 1.
- [x] Cosa mostra «Oggi» e la pagina dello sport nello Stretching (la home
      di TASK-520 divisa tra le due) — scelta 2.
- [x] Cosa mostrano «Oggi» e «Decolli» nel Parapendio — scelta 3.
- [x] Cosa mostrano «Oggi» e «Uscite» in Fondo, Scialpinismo, Alpinismo
      (una pagina comune o una per sport) — scelta 4.
- [x] Bozza delle schermate (canvas) — **approvata dall'utente il
      2026-11-29 («Sì, approvo»)** — bozza:
      https://claude.ai/artifact/PHJxEQKc72CFBXqxvCsu37 (sorgenti in
      `out/TASK-526/canvas/` nel checkout principale).
- [x] Testi in inglese dei tab e delle pagine — Allegato A, **approvati
      dall'utente il 2026-11-29 («Sì, approvo»)**.
- [x] Ordine delle parti e lista dei file al Coordinatore (2026-11-29).

## Allegato A — testi nuovi in inglese (approvati 2026-11-29)

I tab non hanno testo (scelta di TASK-490 E): il nome serve al lettore di
schermo e al titolo della pagina. Già nell'app e riusati: «Today»,
«Takeoffs», «This week», «Your flights», «Your best flights», «Ready to
fly», «Record your flight»; «My routines» arriva con TASK-466 E. La pagina
«Takeoffs» è la mappa di TASK-493 così com'è (ricerca e filtri suoi).

| Inglese | Italiano | Dove |
|---|---|---|
| Routines | Routine | tab e titolo, Stretching |
| Right now | Adesso | Oggi, Stretching |
| Last session | Ultima sessione | Oggi, Stretching |
| Last flight | Ultimo volo | Oggi, Parapendio |
| Outings | Uscite | tab e titolo, Fondo/Scialpinismo/Alpinismo |
| Record your outing | Registra l'uscita | Oggi |
| Last outing | Ultima uscita | Oggi |
| Season {years} | Stagione {years} | Uscite |
| Your best | I tuoi record | Uscite |
| Most climb | Più dislivello | Uscite |
| Highest top | Quota più alta | Uscite |
| Longest outing | Uscita più lunga | Uscite |
| Farthest | Più lontana | Uscite, Fondo |
| All outings | Tutte le uscite | Uscite |

Tedesco, francese e spagnolo con ogni parte di codice, col sì
dell'utente (come TASK-520).

## Ordine delle parti (proposto al Coordinatore il 2026-11-29)

Ogni sport entra nella sua modalità solo con la parte che disegna le sue
pagine: fino ad allora resta com'è oggi (un elenco in `sportmode/sportMode.ts`).

- **A — il guscio e le «Uscite»** (Fondo, Scialpinismo, Alpinismo): i modi
  nuovi in `trainingmode/trainingMode.ts`, la barra con Explore, le pagine
  «Oggi» e «Uscite». Nessun file occupato noto oltre ad `App.tsx` (turno
  dal Coordinatore). Si può fare subito.
- **B — Stretching**: dopo TASK-466 E, perché divide
  `stretch/StretchHome.tsx` in «Oggi» e «Routine» e ospita «My routines».
- **C — Parapendio**: dopo TASK-479 F (F3 «Flight analysis», F4 Feed),
  perché tocca `air/FlightPage.tsx` («Last flight», il pulsante dei decolli
  che lascia il posto al tab).
- Le icone dei tab nuovi seguono le linee di TASK-510; se 510 cambia le
  icone dei tab prima, A si adegua.

## Parte A — fatta il 2026-12-02

- **A1 (server)**: `GET /me/sport-outings`, PR #1760, in `main` il
  2026-12-01; al server con un passo del Coordinatore (sì dell'utente).
- **A2 (app)**, PR #1767, in `main` il 2026-12-02: il client
  (`api/sportOutings.ts`), «Oggi» (`OutingsToday`) e «Uscite»
  (`OutingsPage`), le icone dei tab (`SportTabIcon`), il modo `"outings"`
  in `trainingMode.ts`, la riga del modo in `SportMenu`, i testi in
  it/de/fr/es. Spento (`OUTINGS_ON = false` in `sportmode/outingsOn.ts`).
- **A3 (`App.tsx`)**, PR #1828, in `main` il 2026-12-02 al turno del
  Coordinatore: lo schermo `"outings"`, le pagine «Oggi» e «Uscite» fra
  quelle dei modi, `"outings"` in `BarPage`; ancora spento. Test nuovo
  `sportmode/outingsModeShell.test.tsx` (l'app vera col modo acceso).
- **Accensione**, PR #1841, in `main` il 2026-12-02: `OUTINGS_ON = true`,
  una riga, separata da A3 per poterla spegnere da sola (scelta del
  Coordinatore). Foto dal simulatore approvate dall'utente il 2026-12-02
  («Sì, approvo»), in `out/TASK-526/shots-on/` nel checkout principale:
  scialpinismo «Oggi» e «Uscite», il pannello degli sport con «Modalità
  uscite», la Corsa con la barra di sempre, lo sci di fondo con km e
  passo.
- **Testi** (2026-12-01, «Sì, approvo»): i quattro nuovi «Outings mode» /
  «Modalità uscite», «Turns MuW into your outings app» / «Trasforma MuW
  nella tua app per le uscite», «{count} outing(s)» / «{count}
  uscita/uscite»; tedesco «Touren», francese «Sorties», spagnolo
  «Salidas» per tutti i testi di A. «Farthest» esisteva già («Distanza
  massima»): la chiave nuova è «Farthest@@outing» = «Più lontana».
  «Routines», «Right now», «Last session», «Last flight» entrano con B e C
  (il test delle traduzioni rifiuta i testi non mostrati).
- **Scelte dell'agente su delega dell'utente** (in ADR-0421, aggiunta A): l'icona di «Uscite» è il
  calendario di «Giornate» dello sci, quella di «Oggi» il segno dello
  sport (TASK-510); «Oggi» chiede l'ultimo anno fino a domani (l'API
  conta i giorni in UTC), «Uscite» la stagione; `BarPage` resta senza
  `"outings"` (tipo `ModeBarPage`) finché `App.tsx` non ha lo schermo,
  e `barPagesOf` dà la barra dell'app per il modo spento; tolti con A3.
- **Foto dal simulatore** (2026-12-01, dati di prova da un'API locale):
  approvate dall'utente («Sì, approvo»), in `out/TASK-526/shots/` nel
  checkout principale. Con le foto anche «Top» (`Top@@outing`: «Quota
  max», «Max. Höhe», «Alt. max», «Cota máx.») al posto di «Max altitude»,
  che nel riquadro di «Ultima uscita» veniva tagliato.
- **Resta**: l'OTA (del Coordinatore) e la prova dell'utente sul
  telefono. `screens/ChooseScreen.tsx`, nella lista, non è servito:
  «Oggi» è una pagina sua.

## Parte C — parte 0 (2026-12-04)

Data dal Coordinatore (fork 4) il 2026-12-04: TASK-479 F è finita. La
533 C (sessione `local_c966f0ee`, «Today» degli sport d'acqua) lavora
sulla stessa shell e ha la precedenza sui file comuni.

**Cosa si vede** (scelta 3 dell'utente, schizzo approvato l'11-29):

- **«Oggi»** (`sportmode/FlightToday.tsx`, nuovo): il titolo «Today»,
  «Record your flight» (il pulsante che la «Draw» del parapendio ha già,
  `RecordDay` di `ChooseScreen`), poi il contenuto di `air/FlightPage.tsx`
  così com'è («Ready to fly», «Your flights» del mese, «Your best
  flights»), con due differenze date da due prop nuove di `FlightPage`:
  «Last flight» sotto «Ready to fly», e niente pulsante «Takeoffs» (il
  tab lo sostituisce). La «Draw» del parapendio fuori dal modo resta
  com'è.
- **«Last flight»** (`sportmode/LastFlight.tsx`, nuovo):
  il giorno, il tempo, la distanza e il posto, come nello schizzo; un
  tocco apre il volo (`activities.open`). Senza dati nuovi: viene dal
  calendario dei voli che `useFlightData` chiede già (GET
  /me/activity-calendar?sport=paragliding); se nel mese non c'è un volo,
  dal mese più recente con voli fra i dodici di `trend`, con una
  richiesta in più. La quota massima dello schizzo **non** c'è: il
  calendario non la dà e chiederla vorrebbe dire aprire il volo intero
  (lasciata fuori, deciso dall'agente).
- **«Decolli»** (`sportmode/TakeoffsTabPage.tsx`, nuovo): la mappa di
  TASK-493/544 (`takeoffs/TakeoffsMap.tsx`) a pagina intera, così com'è
  (Allegato A): siti per riquadro, la scheda del decollo col vento
  (TakeoffSheet), «Missing a takeoff?». Per stare in un tab la pagina
  interna di `TakeoffsMap` esce come export, senza ✕ (`onClose`
  facoltativo) e col posto della barra in basso; il `Modal` di sempre
  resta per il pulsante.
- **Icone dei tab** (`sportmode/FlightTabIcon.tsx`, nuovo): «Oggi» il
  segno del parapendio (TASK-510), «Decolli» l'icona del pulsante dei
  decolli (`FLIGHT_ICONS.takeoffs`). Un file nuovo invece di allargare
  `SportTabIcon`, che vuole un'attività delle uscite.
- **Un interruttore**: `FLIGHT_MODE_ON` in `sportmode/flightModeOn.ts`,
  spento finché la PR di una riga non lo accende (come `OUTINGS_ON`).

**Come nel codice** (deciso dall'agente su delega dell'utente): un modo
suo `"flight"` accanto a `"outings"` e `"yoga"` in
`trainingmode/trainingMode.ts` (`isFlightMode`, `FLIGHT_PAGES` = feed,
choose, takeoffs, explore, profile; `BarPage` += `"takeoffs"`;
`OWN_PAGES.flight`; `ModePages.flight?`), non dentro «Uscite»: le pagine
e i dati sono altri. `sportmode/sportMode.ts` non cambia. Nessuna
migrazione, nessun dato nuovo sul server.

**Testi**: «Last flight» / «Ultimo volo» è nell'Allegato A; servono il
tedesco, il francese e lo spagnolo, col sì dell'utente. Nuovi, da chiedere
all'utente: il nome del modo nel pannello degli sport e la riga per il
lettore di schermo, come gli altri modi («Paragliding mode» / «Modalità
parapendio», «Turns MuW into your paragliding app» / «Trasforma MuW nella
tua app per il parapendio», proposti; non «Modalità volo», che sul
telefono è la modalità aereo). Tutti gli altri ci sono già.

**Le PR** (una per pezzo, codice solo dopo il via di fork 4 sulla lista):

- **C1 — le pagine, spente** (niente si vede): solo file nuovi più
  `air/FlightPage.tsx`, `takeoffs/TakeoffsMap.tsx` e i18n. Nessun file
  della shell. Via di fork 4 il 2026-12-04; **PR #1948**. Il de/fr/es di
  «Last flight» aspetta il sì dell'utente prima della «pronta».
- **C2 — la shell** (al turno di fork 4 su `App.tsx`, dopo la 533 C):
  `trainingMode.ts` e il suo test, `settings/SportMenu.tsx` (nome e riga
  del modo), `App.tsx` (le due pagine fra quelle dei modi, `"takeoffs"`
  in `ShellPage`), un test della shell nuovo. Ancora spento.
- **C3 — l'accensione**: `FLIGHT_MODE_ON = true`, una riga, coi test che
  contano i modi; foto dal simulatore al turno di fork 4, sì
  dell'utente sulle foto prima del merge.

**File in comune con la 533 C** (lista sua: `sportmode/sportMode.ts`,
`sportmode/WaterToday.tsx`, `trainingmode/trainingMode.ts`, `App.tsx`,
i18n): `trainingmode/trainingMode.ts` e `App.tsx` (entrambi in C2, dopo
di lei) e i quattro file i18n (in C1: righe in coda, conflitto solo di
posizione). `sportMode.ts` non lo tocco.

### Parte C — esito (2026-12-05)

- **C1 #1948** (unita 6d548394): pagine spente dietro `FLIGHT_MODE_ON`.
  `lastFlight.ts` è confluito in `LastFlight.tsx`: sul disco del Mac, che
  non distingue maiuscole, i due nomi erano lo stesso file (sì di fork 4).
  «Ultimo volo» viene dal calendario dei voli che l'API dà già; la quota
  massima dello schizzo non c'è, perché il calendario non la dà.
- **C2 #1990** (unita 1a96c086): modo `"flight"` dopo yoga e prima di
  «Uscite», barra Feed · Oggi · Decolli · Explore · Profilo, nome e riga
  nel pannello sport (testi approvati dall'utente il 2026-12-05).
  Il blocco i18n della parte C è stato spostato dalla coda dei quattro
  file a subito dopo quello della parte A: in coda faceva andare in
  conflitto le PR degli altri.
- **C3 #2009**: `FLIGHT_MODE_ON = true`. Foto dal simulatore (Expo Go,
  senza account né API) in `out/TASK-526/c3-foto/`, nel checkout
  principale: «Oggi», pannello sport, «Decolli»; sì dell'utente il
  2026-12-05.
- **Restano**: l'OTA (la C1 è nell'OTA 35) e la prova sul telefono con un
  account vero (ultimo volo e decolli caricati).

### Note dalla parte C per la parte B (2026-12-05)

Per chi fa lo Stretching (B). Quello che dice il codice si verifica lì;
qui c'è quello che il codice non dice.

- **Tre PR, come A e C**: pagine spente dietro un interruttore in un file
  a sé (`sportmode/<x>On.ts`), poi la shell ancora spenta (`trainingMode.ts`,
  `SportMenu.tsx`, `App.tsx`), poi l'accensione di una riga coi test.
- **`trainingMode.ts`**: un modo nuovo tocca `AppMode`, `modeOf` (l'ordine
  oggi: sci, allenamento, yoga, parapendio, uscite/acqua), `BarPage`, la
  lista delle pagine e il suo `case` in `pagesOfMode`, `OWN_PAGES`,
  `ModePages` e un parametro in più di `shellPagesOf` e `modeOf`. Anche
  altri task toccano questo file e il suo test (552 B4b ha aggiunto un
  modo): prima della PR unire `main`.
- **Test che contano i modi**: oggi `modeOf("stretch", …)` dà `"app"` in
  più punti di `trainingMode.test.ts`. Con B acceso cambiano: passare
  l'interruttore esplicito (`false`) dove il test vuole il modo spento.
- **Test della shell e del pannello**: `sportmode/flightModeShell.test.tsx`
  e `settings/SportMenuFlight.test.tsx` sono il modello. L'interruttore si
  finge acceso con `jest.mock` del suo file e un getter.
- **i18n**: i testi nuovi vanno nel blocco di TASK-526 subito dopo quelli
  della parte A, non in coda ai file. In coda ogni PR degli altri andava
  in conflitto.
- **Nomi di file**: il disco del Mac non distingue le maiuscole. Due file
  che differiscono solo per una maiuscola (`lastFlight.ts` e
  `LastFlight.tsx`) sono lo stesso file.
- **Foto senza tocchi** (Expo Go, iPhone 17, 8 minuti):
  - modifiche temporanee mai committate: lo sport iniziale in
    `settings/useSport.ts`, un `setTimeout` su `setScreen` in `App.tsx`,
    un `setTimeout(openMenu)` in `settings/SportButton.tsx`;
  - Metro con `--clear` a ogni variante, perché sul T9 non vede le
    modifiche;
  - prima di aprire, il bundle scaricato una volta con `curl`;
  - una foto ogni 5 secondi, poi si scelgono quelle giuste.

## Parte B — parte 0 (2026-12-05)

Data dal Coordinatore (fork 4) il 2026-12-05 alla sessione della 531 C,
che l'ha passata a questa. Solo la parte 0: **nessun codice prima del via
di fork 4**, e il codice comunque solo dopo «466 EC in `main`». In `main`
ci sono già TASK-466 EA, EB1, EB2 («My routines», le routine nel Feed) e
TASK-531 C (i quattro corsi di yoga che sono anche stretching, in fondo
alla home dello stretching). Nessuna PR aperta tocca `stretch/`,
`stretchSport/`, `trainingmode/`, `sportmode/` o `App.tsx` (controllato
il 2026-12-05); la 466 EC (sessione `local_16fb8c5c`) tocca solo
`social/`.

**Cosa si vede** (scelta 2 dell'utente del 2026-11-29, schizzo approvato
lo stesso giorno; *in corsivo* quello che è nuovo rispetto allo schizzo,
chiesto all'utente il 2026-12-05):

- **La barra**: Feed · Oggi · Routine · Explore · Profilo, come gli altri
  modi; Messaggi dal pulsante in alto.
- **«Oggi»** (`stretch/StretchToday.tsx`, nuovo): sopra «Stretching» e il
  titolo «Today», come «Oggi» dello Yoga; poi la settimana
  (`StretchWeek`), la routine consigliata con «Start» (la `TodayCard` di
  sempre), «My routines» (TASK-466 E: le routine fatte da sé, «New
  routine», «Post»), l'ultima sessione («Last session», il giorno e i
  minuti, come nello Yoga: `lastSession` di `useStretchWeek` c'è già).
  *Nuovo dallo schizzo*: il corso di stretching in corso («Your course»,
  come nello Yoga), sopra la routine consigliata, solo se uno dei quattro
  corsi è iniziato e non finito. — **sì dell'utente il 2026-12-05 («Sì,
  così»)**.
- **«Routine»** (`stretch/StretchRoutinesPage.tsx`, nuovo): il resto della
  home di TASK-520 così com'è: la fila delle scorciatoie ai gruppi, poi
  Corpo, Momenti, Sport (Prima/Dopo), Intimità e Altro, ognuno col suo
  colore; un tocco apre la pagina della categoria. *Nuovo dallo schizzo*:
  in fondo i quattro corsi (TASK-531 C), dove oggi sono nella home, e
  «Stop if it hurts.». — nello stesso sì del 2026-12-05.
- **Icone dei tab** (`stretch/StretchTabIcon.tsx`, nuovo): «Oggi» il segno
  dello stretching (TASK-510, `sportIconOf`), «Routine» l'elenco
  `assets/ui/tabs/list.png` che c'è già (nessuna icona nuova).
- **La «Draw» dello stretching fuori dal modo** resta com'è (la home
  intera), finché l'interruttore è spento; acceso, lo stretching non ha
  più «Draw»: «Oggi» ne prende il posto, come negli altri modi.
- **Un interruttore**: `STRETCH_MODE_ON` in `sportmode/stretchModeOn.ts`,
  spento finché la PR di una riga non lo accende.

**Come nel codice** (deciso dall'agente su delega dell'utente):

- La home non si copia: `StretchHome` prende una prop `part`
  (`"all"` di default, la «Draw» di oggi; `"today"`; `"routines"`) e
  disegna solo la sua parte; le due pagine nuove sono il guscio della
  pagina di un tab (lo `ScrollView` con `useHeaderScroll`,
  `useUnderHeader`, `useTabBarRoom`, come `YogaToday`). «Routine» dà il
  suo `ScrollView` a `TourScrollContext`, così le scorciatoie ai gruppi
  scorrono la pagina come oggi scorrono la «Draw».
- Un modo suo `"stretch"` in `trainingmode/trainingMode.ts`
  (`isStretchMode`, `STRETCH_PAGES` = feed, choose, stretchRoutines,
  explore, profile; `BarPage` += `"stretchRoutines"`;
  `OWN_PAGES.stretch`; `ModePages.stretch?`; un parametro in più di
  `modeOf` e `shellPagesOf`). In `modeOf` dopo lo yoga e prima del
  parapendio. `isTrainingMode` resta solo la palestra: «Stretching resta
  uno sport come gli altri» (scelta del 2026-11-22) vale ancora per tutto
  il resto (registrazione, Feed, profilo).
- `sportmode/sportMode.ts` non cambia (lo stretching non è un'uscita);
  la lista provvisoria dell'11-29 lo nominava, non serve.
- Nessuna migrazione, nessun dato nuovo sul server: la settimana, l'ultima
  sessione e le routine si leggono come oggi.

**Testi** (Allegato A, approvati l'11-29: «Routines» / «Routine»; «Last
session» c'è già con lo Yoga, in cinque lingue). «Right now» / «Adesso»
dell'Allegato A **non serve più**: la `TodayCard` ha già il suo titolo
«Today», e «Oggi» dello Yoga, approvato dopo, non ha un «Adesso». Nuovi,
come per gli altri modi: il nome del modo nel pannello degli sport e la
riga per il lettore di schermo. **Approvati dall'utente il 2026-12-05
(«Sì, approvo»)**, in cinque lingue, insieme al togliere «Right now»:

| Inglese | Italiano | Tedesco | Francese | Spagnolo |
|---|---|---|---|---|
| Routines | Routine | Routinen | Routines | Rutinas |
| Stretching mode | Modalità stretching | Dehn-Modus | Mode étirements | Modo estiramientos |
| Turns MuW into your stretching app | Trasforma MuW nella tua app per lo stretching | Macht MuW zu deiner Dehn-App | Fait de MuW ton appli d'étirements | Convierte MuW en tu app de estiramientos |

(Il tedesco, il francese e lo spagnolo seguono le parole che l'app usa già
per lo stretching: «Dehnen», «Étirements», «Estiramientos».)

**Le foto** (sì dell'utente il 2026-12-05): come in A e C, dal
simulatore all'accensione (B3: «Oggi», «Routine», il pannello degli
sport), al turno di fork 4; sì dell'utente sulle foto prima del merge
della B3. Lo schizzo dell'11-29 vale come bozza, non si rifà.

**Le PR** (una per pezzo, codice solo dopo il via di fork 4 sulla lista e
dopo «466 EC in `main`»):

- **B1 — le pagine, spente** (niente si vede): i file nuovi di `stretch/`
  e `sportmode/stretchModeOn.ts`, `StretchHome.tsx` (la prop `part`) e il
  suo test, i18n (blocco di TASK-526, subito dopo la parte C). Nessun
  file della shell.
- **B2 — la shell**, al turno di fork 4 su `App.tsx`: `trainingMode.ts` e
  il suo test (i test che oggi vogliono `modeOf("stretch") = "app"`
  passano l'interruttore spento), `settings/SportMenu.tsx` (nome e riga
  del modo), `App.tsx` (le due pagine fra quelle dei modi,
  `"stretchRoutines"` in `ShellPage`), due test nuovi sul modello della C.
  Ancora spento.
- **B3 — l'accensione**: `STRETCH_MODE_ON = true`, una riga, coi test che
  contano i modi; foto dal simulatore, sì dell'utente prima del merge.

### Parte B — esito (2026-12-05)

- **B1 #2060** (unita decae881): le pagine spente dietro
  `STRETCH_MODE_ON`. `StretchHome` ha la prop `part` e due spazi per
  «Oggi»: `over` (sopra la routine: «Your course») e `under(week)` (dopo
  «My routines»: «Last session»). La home è divisa dentro il file in
  `TodayPart` e `GroupsPart`, così «Routine» non chiede la settimana
  all'API. «Routine» scorre in un `TourScrollView`: le scorciatoie ai
  gruppi scorrono la pagina come nella «Draw», e un secondo tocco sul tab
  torna in cima. `lastSessionLine` viene da `yoga/useYogaWeek.ts` senza
  spostarla (lo stretching importava già dallo yoga).
- **B2 #2087** (unita 7468970e): il modo `"stretch"` dopo lo yoga, barra
  Feed · Oggi · Routine · Explore · Profilo, nome e riga nel pannello
  degli sport, le due pagine in `App.tsx`. Alla lista approvata si sono
  aggiunti i quattro file i18n (sì di fork 4), perché il test delle
  traduzioni rifiuta i testi non mostrati: «Stretching mode» e la riga del
  lettore di schermo potevano entrare solo con il pannello.
- **B3 #2096** (unita 8f1765ff): `STRETCH_MODE_ON = true`; nei test che contano i modi i
  casi spenti passano l'interruttore `false`. Il sì all'accensione è
  dell'utente («accendi lo Stretching», 2026-12-05, nella sessione «Sport
  tennis e paddle», riferito dal Coordinatore); le foto sono andate
  all'utente per informazione.
- **Foto dal simulatore** (Expo Go, iPhone 17, `main` 8bfe68aa con
  l'interruttore acceso solo in locale) in `out/TASK-526/b3/` nel
  checkout principale: «Oggi», «Routine», il pannello degli sport con
  «Modalità stretching». Senza account: niente settimana, «My routines» e
  ultima sessione, come previsto.
- **«Oggi» ripetuto**: il titolo della pagina «Oggi» e l'etichetta «OGGI»
  della scheda della routine si ripetevano. L'utente ha chiesto di togliere
  l'etichetta (2026-12-05): #2105 (unita fd6a66f7), prop `titled` di
  `TodayCard`, spenta solo in «Oggi» della modalità; la «Draw» a modalità
  spenta la tiene.
- **Restano**: l'OTA 38 (del Coordinatore) e la prova sul telefono con un
  account vero (settimana, «Le mie routine», ultima sessione, «Il tuo
  corso»).

### Note per chi fa le foto dal simulatore

- Un clone `--shared` in `/Volumes/T9/Progetti/tmp/` con i
  `node_modules` di `tmp/cut-build` copiati con `cp -c -R` (stesse
  dipendenze di `main`, c'è anche `expo-glass-effect`, che manca nei
  `node_modules` del checkout principale).
- `xcrun simctl io … screenshot` non può scrivere in `out/` del checkout
  principale (permesso negato): foto nello scratchpad, poi `cp`.

## File toccati

**A** (lista al Coordinatore prima del codice):

```
apps/mobile/src/api/sportOutings.ts                   (nuovo)
apps/mobile/src/api/sportOutings.test.ts              (nuovo)
apps/mobile/src/sportmode/sportMode.ts                (nuovo)
apps/mobile/src/sportmode/sportMode.test.ts           (nuovo)
apps/mobile/src/sportmode/SportTabIcon.tsx            (nuovo)
apps/mobile/src/sportmode/SportTabIcon.test.tsx       (nuovo)
apps/mobile/src/sportmode/OutingsToday.tsx            (nuovo)
apps/mobile/src/sportmode/OutingsToday.test.tsx       (nuovo)
apps/mobile/src/sportmode/OutingsPage.tsx             (nuovo)
apps/mobile/src/sportmode/OutingsPage.test.tsx        (nuovo)
apps/mobile/src/sportmode/outingStats.ts              (nuovo)
apps/mobile/src/sportmode/outingStats.test.ts         (nuovo)
apps/mobile/src/sportmode/outingText.ts               (nuovo)
apps/mobile/src/sportmode/outingsOn.ts                (nuovo)
apps/mobile/src/sportmode/useSportOutings.ts          (nuovo)
apps/mobile/src/sportmode/testing.tsx                 (nuovo, per i test)
apps/mobile/src/settings/SportMenuOutings.test.tsx    (nuovo)
apps/mobile/src/sportmode/outingsModeShell.test.tsx   (nuovo, A3)
apps/mobile/src/trainingmode/trainingMode.ts
apps/mobile/src/trainingmode/trainingMode.test.ts
apps/mobile/src/settings/SportMenu.tsx                (l'accessibilityHint del modo)
apps/mobile/src/screens/ChooseScreen.tsx              («Oggi» sotto «Record»)
apps/mobile/App.tsx                                   (le pagine nuove, al suo turno)
apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts
```

**B** (lista a fork 4 il 2026-12-05, prima del codice; sostituisce la
lista provvisoria dell'11-29):

```
B1 — le pagine, spente (dopo «466 EC in main»)
apps/mobile/src/sportmode/stretchModeOn.ts            (nuovo)
apps/mobile/src/stretch/StretchToday.tsx              (nuovo)
apps/mobile/src/stretch/StretchToday.test.tsx         (nuovo)
apps/mobile/src/stretch/StretchRoutinesPage.tsx       (nuovo)
apps/mobile/src/stretch/StretchRoutinesPage.test.tsx  (nuovo)
apps/mobile/src/stretch/StretchTabIcon.tsx            (nuovo)
apps/mobile/src/stretch/StretchTabIcon.test.tsx       (nuovo)
apps/mobile/src/stretch/StretchHome.tsx               (prop `part`: all / today / routines)
apps/mobile/src/stretch/StretchHome.test.tsx
apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts       (blocco di TASK-526, dopo la parte C)

B2 — la shell, al turno di fork 4 su App.tsx
apps/mobile/src/trainingmode/trainingMode.ts
apps/mobile/src/trainingmode/trainingMode.test.ts
apps/mobile/src/settings/SportMenu.tsx                (nome e riga del modo)
apps/mobile/src/settings/SportMenuStretch.test.tsx    (nuovo)
apps/mobile/App.tsx
apps/mobile/src/stretch/stretchModeShell.test.tsx     (nuovo)

B3 — l'accensione
apps/mobile/src/sportmode/stretchModeOn.ts            (una riga)
```

Letti e non toccati: `yoga/YogaToday.tsx`, `yoga/courseProgress.ts`,
`yoga/courses.ts` («Your course»), `stretch/useStretchWeek.ts`,
`stretch/MyRoutines.tsx`, `stretch/TodayCard.tsx`,
`yoga/useYogaWeek.ts` (`lastSessionLine`). Se `lastSessionLine` va
spostata per non far importare lo yoga allo stretching, si chiede prima.

**C** (lista a fork 4 il 2026-12-04, prima del codice; sostituisce la
lista provvisoria dell'11-29):

```
C1 — le pagine, spente
apps/mobile/src/sportmode/flightModeOn.ts             (nuovo)
apps/mobile/src/sportmode/FlightToday.tsx             (nuovo)
apps/mobile/src/sportmode/FlightToday.test.tsx        (nuovo)
apps/mobile/src/sportmode/LastFlight.tsx              (nuovo; dentro anche la logica: lastFlight.ts e LastFlight.tsx sul disco del Mac sono un file solo)
apps/mobile/src/sportmode/lastFlight.test.ts          (nuovo)
apps/mobile/src/sportmode/TakeoffsTabPage.tsx         (nuovo)
apps/mobile/src/sportmode/TakeoffsTabPage.test.tsx    (nuovo)
apps/mobile/src/sportmode/FlightTabIcon.tsx           (nuovo)
apps/mobile/src/sportmode/FlightTabIcon.test.tsx      (nuovo)
apps/mobile/src/air/FlightPage.tsx                    (prop: «Last flight», niente «Takeoffs»)
apps/mobile/src/air/FlightPage.test.tsx
apps/mobile/src/takeoffs/TakeoffsMap.tsx              (la pagina esce come export, ✕ facoltativa)
apps/mobile/src/takeoffs/TakeoffsMap.test.tsx
apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts       (in comune con 533 C: righe in coda)

C2 — la shell, al turno di fork 4, dopo la 533 C
apps/mobile/src/trainingmode/trainingMode.ts          (in comune con 533 C)
apps/mobile/src/trainingmode/trainingMode.test.ts
apps/mobile/src/settings/SportMenu.tsx                (nome e riga del modo)
apps/mobile/src/settings/SportMenuFlight.test.tsx     (nuovo)
apps/mobile/App.tsx                                   (in comune con 533 C)
apps/mobile/src/sportmode/flightModeShell.test.tsx    (nuovo)

C3 — l'accensione
apps/mobile/src/sportmode/flightModeOn.ts             (una riga)
```

Parte 0: `docs/tasks/TASK-526.md`, `docs/STATUS.md`, `docs/DECISIONS.md`
(ADR-0421), `docs/INDEX.md`.

## Fuori scope

- Cambiare le modalità Sci e Palestra.
- Dare «Disegna» a uno di questi sport.
- Nuove misure o nuovi dati sul server (migrazione libera: 0092, se mai
  servisse, col sì del Coordinatore).

## Esito

Fatto il 2026-12-05: Stretching, Sci di fondo, Scialpinismo, Alpinismo e
Parapendio hanno ognuno la sua modalità, con Explore e Home. Restano gli
OTA (A e C già usciti, B con il 38) e la prova sul telefono.
