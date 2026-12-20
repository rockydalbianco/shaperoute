# TASK-598 — Le attività dell'orologio in MuW senza registrarle due volte (Garmin, Coros, Suunto)

**Stato**: A e B accese · OTA 42 (2026-12-10); scheda corretta (parte F) · OTA 43 (2026-12-12); C e D al taglio nativo, E dopo la società
**ADR**: ADR-0464 (Accettata)
**Branch**: `docs/TASK-598-part-0` (solo documenti, nessuna PR: la raccoglie
il lotto documenti del giorno)

## Obiettivo

Chi corre o pedala con un orologio Garmin, Coros o Suunto vede le sue
attività arrivare in MuW senza registrarle una seconda volta col telefono.

## Da dove viene

`out/analisi-mercato-2026-12-07/ANALISI.md` §4b, proposta 6 («Import
automatico da Garmin, Coros e Suunto, API partner o Salute come ponte»).
L'utente ha detto «Sì, tutti e 5» a quelle proposte. Numero e ADR dal
Coordinatore («Coordinatore (fork 6)», 2026-12-08).

## Parte 0 — lo studio (2026-12-08)

Solo documenti, nessun codice, nessun account aperto, nessun termine
accettato.

### 1. Cosa c'è già

| Cosa | Dove | Stato |
| --- | --- | --- |
| **File GPX, TCX, FIT, IGC** da «Add past activity» e dal «+» del Feed | TASK-312 A–B, ADR-0272, `apps/mobile/src/imports/` (lettori scritti da noi, anche il FIT) | in produzione; segnati «Imported», fuori dal gioco (`runs.source = 'file'`) |
| **Scrivere** l'attività in Apple Salute | TASK-321, ADR-0281 | iPhone in produzione; Android (Health Connect) al prossimo taglio nativo (321 C) |
| **Leggere** da Salute battito, sonno, energia, allenamenti di altre app | 467 C, 489 (`health/energyReader.ts` legge già `HKWorkoutTypeIdentifier`) | iPhone in produzione |
| **Leggere la traccia** degli allenamenti di altre app («From Apple Health») | TASK-312 D, studio e scelte dell'utente del 2026-11-23 | **scelto, mai scritto**; 312 è «Fermo — in attesa» |
| Collegamenti diretti ai provider | TASK-312 E, scelte del 2026-11-23 | **rimandati**: Strava no (resta il file), Polar dopo D, Garmin/Suunto/Coros/Komoot «quando c'è l'azienda» |
| «Send to Strava» con la firma di MuW | ADR-0156, TASK-547 | MuW scrive su Strava; non legge |

Una novità che cambia il conto: **il testo del permesso di lettura di Salute
è già nell'app dalla 1.2.0** (`NSHealthShareUsageDescription` in
`apps/mobile/app.json`: «… your workouts from other apps with their
routes …»), e la libreria HealthKit è già collegata. Quindi su iPhone
«From Apple Health» (312 D) **non aspetta più una build nativa**: entra con
un OTA. La chiave della lettura della traccia
(`HKWorkoutRouteTypeIdentifier`) si chiede a runtime, senza toccare
`app.json`. Da ricontrollare prima del codice: `getWorkoutRoutes()` nella
16.2.0 di `@kingstinct/react-native-healthkit`.

### 2. Le strade, marca per marca

Fonti in fondo, lette il 2026-12-08. **[U]** = fonte ufficiale del
provider; **[T]** = terzi (blog, forum), da confermare.

| | Garmin | Suunto | Coros |
| --- | --- | --- | --- |
| **API ufficiale** | Garmin Connect Developer Program. **Riaperto il 21-10-2026** dopo la pausa di quasi tutto l'anno **[T]**; la pagina Garmin mostra tre livelli: Personal, Business «Starter», Enterprise **[U]** | Suunto API Zone / Partner Program **[U]** | Partner API **[U, riassunto di terzi: le pagine di supporto Coros rispondono 403 ai fetch]** |
| **Chi può entrare** | Starter: aziende, con modulo («Request now») **[U]**; «per le aziende, non per progetti personali» **[T]**. Personal: solo i propri dati, non per app con utenti **[U]** | «aziende e organizzazioni» che fanno app per il pubblico; «non per uso personale» **[U]** | «piattaforma avviata con una base di utenti dimostrata» e **azienda registrata** **[U]** |
| **Costo** | Starter e Personal gratis; Enterprise oltre 1 000 utenti: 1 000 $ d'ingresso, poi per utente attivo al mese, fatture dal 1-4-2027 **[T, da DC Rainmaker]**; l'accordo permette costi futuri **[T]** | «non facciamo pagare l'API» **[U]** | non pubblicato |
| **Tempi** | risposta in 2 giorni lavorativi, integrazione 1–4 settimane **[T]** | revisione settimanale, al massimo 2 settimane **[U]** | non pubblicati; domanda a `api@coros.com` |
| **Dati** | Activity API in JSON e FIT; Starter **solo push** (webhook), **niente storico**; storico e pull solo Enterprise **[U]** | FIT con traccia GPS, battito e giri; webhook per ogni allenamento nuovo; OAuth2 per utente **[U]** | FIT e GPX, piani d'allenamento, percorsi; documentazione privata dopo la domanda **[U/T]** |
| **Mostrarla ad altri iscritti** (il Feed) | attribuzione «Garmin [modello]» su schermate, dati esportati e derivati, social **[U]**; passare i dati a terzi vuole il sì scritto di Garmin (clausola 5.2(o)) **[T]**: il Feed **va chiesto a Garmin nella domanda** | nessuna regola trovata; l'accordo arriva con la domanda | nessuna regola trovata; «Terms of Use» privati |
| **Senza azienda** | nessuna strada per un'app con utenti | nessuna | il server MCP di Coros: OAuth2 senza domanda, ma **solo per l'utente che autorizza** e pensato per gli assistenti AI, con limite di ~50 FIT al giorno **[U/T]**: non adatto a un'app |
| **Apple Salute** | scrive l'allenamento **senza traccia** (Garmin stesso, citato da the5krunner, 2025; forum Garmin) | l'app Suunto si collega a Salute **[U, scheda App Store]**; la traccia **non verificata** | l'app Coros scrive in Salute **[U, scheda App Store]**; la traccia **non verificata** |
| **Health Connect** | scrive i riepiloghi; **mappe e tracce no** (pagina di supporto Google) | non trovato | non trovato |
| **File dall'app del telefono** | dal sito «Export Original» (zip, MuW non lo apre) | esporta dal telefono (da verificare) | esporta FIT, GPX, TCX, KML dal telefono (recensione App Store) |

**Cosa ne esce.**

- **Le API ufficiali vogliono tutte un'azienda.** È la stessa conclusione
  del 23-11 (TASK-312 E); la sola novità è che Garmin ha riaperto, quindi
  quando l'azienda c'è si può fare domanda subito.
- **Il vero «automatico»** (l'attività arriva da sola, anche a telefono
  chiuso) c'è solo con le API: webhook sul server, OAuth per utente, token
  salvati. Garmin Starter non dà lo storico: solo le attività dopo il
  collegamento.
- **Senza azienda, oggi**: Salute come ponte (funziona per Apple Watch, e
  probabilmente Coros e Suunto se scrivono la traccia), e il file condiviso
  dall'app dell'orologio verso MuW. **Garmin senza azienda arriva solo
  senza mappa**: in Salute non scrive la traccia.
- **Va verificato sul telefono** quali app scrivono «Workout Routes» in
  Salute (Salute › Profilo › App e servizi): lo dice 312 D, ancora da fare.

### 3. Cosa fa l'utente da sé

Nessuna sessione apre account, accetta termini o compila moduli a nome
dell'utente.

- **Garmin, Suunto, Coros**: la domanda ai programmi la fa **Luca**, a nome
  dell'azienda, quando c'è. Prima il Coordinatore prepara il testo della
  domanda (cosa fa MuW, quanti utenti, la domanda esplicita sul Feed a
  Garmin) e i link; Luca invia.
- **La prova sul telefono**: in Salute, quali fonti hanno «Workout Routes»
  (serve un orologio Coros o Suunto, o un amico che lo usa).
- **Privacy e store**: i testi e le etichette sono scelte di Luca (§4).

### 4. Dati personali e privacy

- Parti A–C: **niente esce dal telefono** finché l'utente non salva.
  Valgono la riga della privacy di 312 D già approvata il 2026-11-23 («If
  you add a past activity «From Apple Health» …») e la regola Apple 5.1.3:
  i dati di Salute mai per la pubblicità, pubblicati solo col gesto
  esplicito di chi li pubblica.
- Etichette dell'App Store: «Health & Fitness» è già dichiarato; nessuna
  voce nuova per A–C.
- Parte E (API): MuW **terrebbe sul server token OAuth** di account
  esterni e riceverebbe attività che l'utente non ha ancora scelto di
  pubblicare. Vuole: una riga della privacy per provider, il «Disconnect»
  che cancella token e attività non salvate, il server in Germania come
  oggi, e su Google Play la sezione «Data safety» aggiornata. Tutto col sì
  di Luca, al momento della parte E.

### 5. Le parti

Proposta dell'agente, da confermare con le scelte (§6). Il numero di
migrazione non serve per A–D (vedi la scelta tecnica 1).

**Parte A — «From Apple Health» su iPhone (è il codice di TASK-312 D)**,
OTA, solo app. Le scelte dell'utente del 23-11 valgono come sono: elenco
degli allenamenti con traccia, quelli senza in grigio con «No route in
Apple Health», gli allenamenti scritti da MuW saltati, la chiave della
corsa dall'UUID dell'allenamento. File:

```
apps/mobile/src/health/workoutRoutes.ts          (nuovo)
apps/mobile/src/health/workoutRoutes.test.ts     (nuovo)
apps/mobile/src/imports/HealthWorkoutList.tsx    (nuovo)
apps/mobile/src/imports/HealthWorkoutList.test.tsx (nuovo)
apps/mobile/src/imports/AddPastActivity.tsx      (la voce «From Apple Health»)
apps/mobile/src/imports/AddPastActivity.test.tsx
apps/mobile/src/feed/addToFeedEntries.ts         (la voce nel «+» del Feed)
apps/mobile/src/feed/addToFeedEntries.test.ts
apps/mobile/src/feed/AddToFeed.tsx               (apre l'elenco della voce)
apps/mobile/src/feed/AddToFeed.test.tsx
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts   (l'inglese sta nei componenti)
```

**Parte B — «New from your watch»: la proposta automatica** (scelta 2),
OTA, solo app. All'apertura di MuW (in primo piano) si cercano in Salute
gli allenamenti con traccia dopo l'ultimo controllo, non ancora in MuW; una
scheda in cima al Feed li propone, un tocco li apre nel modulo di «Add past
activity». Niente lettura in background (vorrebbe l'entitlement
`healthkit.background-delivery` e una build nativa). File:

```
apps/mobile/src/health/newWorkouts.ts            (nuovo)
apps/mobile/src/health/newWorkouts.test.ts       (nuovo)
apps/mobile/src/imports/NewWorkoutsCard.tsx      (nuovo)
apps/mobile/src/imports/NewWorkoutsCard.test.tsx (nuovo)
apps/mobile/src/screens/FeedScreen.tsx           (solo l'aggancio della scheda)
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts   (l'inglese sta nei componenti)
```

**Parte C — MuW nel foglio «Condividi»** per i file `.fit`, `.gpx`,
`.tcx` (dall'app Coros, Suunto, da «File»): al prossimo taglio nativo.
iPhone: `CFBundleDocumentTypes` e il tipo FIT in
`UTImportedTypeDeclarations`; Android: un `intentFilter` per i file. Il
file aperto entra nel flusso di «From a file» che c'è già. File:

```
apps/mobile/app.json                             (documenti e intent filter)
apps/mobile/src/imports/openedFile.ts            (nuovo)
apps/mobile/src/imports/openedFile.test.ts       (nuovo)
apps/mobile/src/links/useIncomingFile.ts         (nuovo, accanto a useIncomingPostLink)
apps/mobile/src/screens/ProfileLayer.tsx         (solo l'aggancio, come per i link ai post)
```

**Parte D — Health Connect su Android**: A e B anche su Android, con
`READ_EXERCISE` e `READ_EXERCISE_ROUTES` (e la cronologia, scelta di 312 D),
al taglio nativo Android insieme a 321 C. Stessi file di A e B più
`health/healthConnectRoutes.ts` (nuovo) e `app.json` (permessi).

**Parte E — Le API ufficiali, dopo l'azienda**: prima Garmin (il più
diffuso; Starter gratis), poi Suunto (gratis, revisione ≤ 2 settimane),
poi Coros (se la «base di utenti dimostrata» basta). Server: OAuth per
provider, token cifrati, webhook, una migrazione (tabella dei collegamenti
e valori nuovi di `runs.source`, numero dal Coordinatore quando parte),
attribuzione «Garmin [modello]» nel post. Ognuna col suo part 0 di
dettaglio dopo aver letto l'accordo vero ricevuto con la domanda.

### 6. Le scelte dell'utente (una per volta, con la proposta)

1. **La strada.** Le API di Garmin, Suunto e Coros vogliono l'azienda
   (come deciso il 23-11). *Proposta: restano dopo l'azienda (parte E);
   adesso A e B con Salute (OTA), poi C e D col taglio nativo.*
2. **«Automatico» vuol dire**: MuW **propone** gli allenamenti nuovi con una
   scheda nel Feed e l'utente li aggiunge con un tocco, oppure li pubblica
   da solo. *Proposta: propone, non pubblica mai da solo* (Apple 5.1.3:
   pubblicare dati di Salute vuole il gesto di chi li pubblica).
3. **Contano per il gioco?** Oggi un'attività importata è «Imported» e non
   conta per Play, livelli, badge (ADR-0272). Con l'orologio sarà la strada
   di tutti i giorni. *Proposta: restano fuori, come oggi* (Salute accetta
   dati da qualunque app: non è una prova).
4. **I testi della parte B** (titolo e riga della scheda), in inglese, poi
   le traduzioni. *Proposta*: «New from your watch» · «2 workouts with a
   route in Apple Health. Add them to MuW?» · pulsanti «Add» e «Not now».

**Le risposte dell'utente (2026-12-08)**, una per volta:

1. «Sì, così»: le API di Garmin, Suunto e Coros dopo la società (parte
   E); adesso A e B con Apple Salute via OTA, poi C e D col taglio nativo.
2. «Sì, propone»: la scheda nel Feed propone gli allenamenti nuovi con
   traccia; l'utente li aggiunge con un tocco. MuW non pubblica mai da
   sola.
3. «Sì, fuori»: le attività arrivate dall'orologio sono «Imported» e non
   contano per Play, livelli e badge, come gli import di oggi (ADR-0272).
4. «Approvo»: i testi della scheda come proposti, al singolare «1 workout
   with a route in Apple Health. Add it to MuW?»; «Not now» la nasconde
   finché non arriva un allenamento nuovo. Traduzioni col codice.

### 7. Incroci con altri task

- **598 A = ex 312 D**: la parte A è il codice di TASK-312 D («From Apple
  Health»). Deciso dal Coordinatore (fork 6) il 2026-12-08: lo fa 598; il
  rimando in `tasks/TASK-312.md` lo scrive lui nel lotto documenti.
- **TASK-489 C2 / 467 C**: leggono già da Salute (`health/energyReader.ts`,
  `sleep*`): A usa le stesse interfacce, non tocca i loro file.
- **TASK-321 C** (Health Connect, nativa Android): D va con lei.
- **TASK-599** (la forma mandata all'orologio): anche lei vuole il Garmin
  Developer Program (Courses API). **Una sola domanda a Garmin** per tutte e
  due, alla parte E.
- **TASK-594** (MuW nel browser): Salute non c'è nel browser; le parti A–D
  restano solo app.
- Al 2026-12-08 nessun branch remoto né worktree tocca `imports/` o
  `health/` (`git branch -r`, `git worktree list`), a parte il worktree
  `task-312-c-photo-posts-8cfde6` (staccato, fermo) e una seconda sessione
  «TASK-598 parte 0» aperta per sbaglio, senza commit, segnalata.

### 8. Scelte tecniche (decise dall'agente su delega dell'utente)

1. **A–D senza migrazione**: l'allenamento da Salute si salva con
   `runs.source = 'file'`, come un file: per il server è identico (stessa
   traccia, stesse regole, «Imported»). Un valore nuovo serve solo con E,
   dove l'attribuzione al provider è obbligatoria.
2. **Un solo lettore di traccia**: anche con E, il server può passare al
   telefono il FIT e il telefono lo legge con `imports/fit.ts` di oggi,
   invece di un secondo lettore in Python. Da confermare nel part 0 di E.
3. **Nessun aggregatore a pagamento** (Terra, Rook, Sahha): costano e
   aggiungono un terzo che vede i dati, come già scartato in 312 E.

## Criteri di accettazione (parte 0)

- [x] Cosa esiste già, con i rimandi a 312, 321, 467, 489, 547.
- [x] Una tabella per marca con fonti e date.
- [x] Cosa fa l'utente da sé, privacy, parti con i file, incroci.
- [x] Le scelte 1–4 dell'utente scritte qui.
- [x] ADR-0464 in `docs/DECISIONS.md` («Voci nuove» e indice).
- [ ] Il via del Coordinatore alle liste dei file prima del codice.

## File toccati (parte 0)

```
docs/tasks/TASK-598.md      (nuovo)
docs/DECISIONS.md           (ADR-0464, a scelte chiuse)
```

## Fuori scope

- Strava come fonte (deciso il 23-11: resta il file).
- Gli allenamenti senza traccia (Garmin via Salute) come attività senza
  mappa: oggi restano in grigio (scelta 2 di 312 D); un'idea per dopo.
- Mandare la forma all'orologio: TASK-599.
- Polar e Wahoo: restano come deciso in 312 E.

## Fonti (lette il 2026-12-08)

- Garmin, «Garmin Connect Developer Program — Overview» (livelli Personal,
  Starter, Enterprise; push/pull; storico), developer.garmin.com/gc-developer-program/overview/ **[U]**
- Garmin, «API Brand Guidelines», developer.garmin.com/brand-guidelines/overview/ **[U]**
- Paincave, «Garmin's API Shake-Up» (26-10-2026: riapertura del 21-10,
  costi da DC Rainmaker, clausola 5.2(o)), paincave.io/blog/garmin-api-changes-training-data-2026 **[T]**
- Open Wearables / Momentum, «Garmin Connect Developer Program reopened»
  (ottobre–novembre 2026), openwearables.io/blog/garmin-connect-developer-program-reopened **[T]**
- Terra, «Garmin's Connect Developer Program is paused» (7-9-2026),
  tryterra.co/blog/garmin-connect-developer-program-pause **[T]**
- Rook, «Can You Still Get Garmin Connect API Access in 2026?» (29-9-2026),
  tryrook.io/blog/garmin-connect-api-access/ **[T]**
- the5krunner, «Garmin to add Health Connect support to Apple» (20-6-2025:
  la traccia non va in Apple Salute), the5krunner.com/2025/06/20/… **[T]**
- Forum Garmin, thread 352961 («does not sync workout routes … to Apple
  Health») **[T]**
- Google, «Garmin e Health Connect» (mappe e tracce non condivise),
  support.google.com/googlehealth/answer/14236613 **[U Google]**
- Suunto, API Zone e FAQ (chi può entrare, gratis, ≤ 2 settimane, FIT,
  webhook, OAuth2), apizone.suunto.com e apizone.suunto.com/faq **[U]**
- Coros, «Submit an API Application» (support.coros.com, articolo
  17085887816340; requisiti, `api@coros.com`, MCP self-service): letto dai
  risultati di ricerca, la pagina risponde 403 ai fetch **[U, indiretto]**
- the5krunner, «New COROS MCP» (13-5-2026), the5krunner.com/2026/05/13/coros-mcp-ai-data/ **[T]**
- App Store, schede di Coros (id1277625343) e Suunto (id1230327951):
  sincronizzazione con Salute **[U]**
- TASK-312 «Studio D» e «Studio E» (2026-11-23), con le loro fonti.

## Parte A — «From Apple Health» (2026-12-09)

- **Codice**: PR #2227 (`feat/TASK-598-a-from-apple-health`, 271ad5a4)
  in main, dietro `HEALTH_ROUTES_ON = false`.
- **Testi dell'interfaccia in inglese**: approvati dall'utente il
  2026-12-09 alle 18:09:49Z («Approvo»):
  «Workouts with a route from your watch and other apps» ·
  «No workouts from other apps in Apple Health.» ·
  «Missing a workout? In the Health app, allow MuW to read workouts and
  workout routes.»
- **Le loro traduzioni** (12 righe, `src/i18n/{it,de,es,fr}.ts`):
  approvate dall'utente il 2026-12-09 alle 18:20:43Z («Approvo»).
  - it: «Allenamenti con il percorso dal tuo orologio e da altre app» ·
    «Nessun allenamento di altre app in Apple Salute.» · «Manca un
    allenamento? Nell'app Salute consenti a MuW di leggere gli allenamenti
    e i loro percorsi.»
  - de: «Trainings mit Route von deiner Uhr und anderen Apps» · «Keine
    Trainings anderer Apps in Apple Health.» · «Fehlt ein Training? Erlaube
    MuW in der Health-App, Trainings und ihre Routen zu lesen.»
  - es: «Entrenamientos con ruta de tu reloj y de otras apps» · «No hay
    entrenamientos de otras apps en Apple Salud.» · «¿Falta un
    entrenamiento? En la app Salud, permite que MuW lea los entrenamientos
    y sus rutas.»
  - fr: «Entraînements avec un parcours, de ta montre et d'autres apps» ·
    «Aucun entraînement d'autres apps dans Apple Santé.» · «Il manque un
    entraînement ? Dans l'app Santé, autorise MuW à lire les entraînements
    et leurs parcours.»
- **Privacy**: la frase nelle 5 lingue, la riga del consenso e la data
  (giorno dell'ingresso in main, app e sito insieme) approvate
  dall'utente il 2026-12-09 alle 18:11:51Z; solo iPhone (Android con la
  parte D, frase sua). PR #2238 (`feat/TASK-598-a-privacy`, cd565fd2),
  13 file; il testo esatto è nel corpo della PR. In main; sito copiato
  da main b4493bc4 il 2026-12-08 alle 19:41Z (data «9 December 2026»).
- **Accesa**: vedi «L'accensione» qui sotto.

## Parte B — «New from your watch» (2026-12-10)

- **Codice**: PR #2248 (`feat/TASK-598-b-new-workouts-card`), dietro lo
  stesso `HEALTH_ROUTES_ON`. File: `health/newWorkouts.ts` (+test),
  `imports/NewWorkoutsCard.tsx` (+test), l'aggancio in
  `screens/FeedScreen.tsx`, `i18n/{it,de,es,fr}.ts`.
- **Come funziona**: cerca solo col Feed sullo schermo e quando l'app torna
  in primo piano, mai in background; non chiede mai il permesso di Salute
  (senza permesso, niente scheda). Nuovi = con percorso, dopo l'ultimo
  «Not now» (la prima volta gli ultimi 7 giorni), non già in MuW; al
  massimo 10 percorsi letti per volta.
- **Il file di «Not now»** (`new-workouts.json` sul telefono): solo l'ora
  d'inizio dell'ultimo allenamento rimandato; non va al server, non è
  nella copia dei dati, «Delete account» non lo toglie (come la scheda del
  Feed); è del telefono, non dell'account.
- **Traduzioni della scheda** (it/de/es/fr, 3 testi; «Add» e «Not now»
  c'erano già): approvate dall'utente il 2026-12-10 alle 04:43Z
  («Approvo»); il testo è nel corpo della PR.

## L'accensione (2026-12-10)

Com'è andata, perché le descrizioni delle PR non lo dicono più:

1. **Sì all'accensione di A**: l'utente ha detto «Sì, accendi» al
   Coordinatore il 2026-12-10 verso le 04:4xZ. La domanda era «Accendo
   From Apple Health (598) con una PR di una riga e poi l'OTA 42?».
2. **#2255** (`feat/TASK-598-a-switch-on`, fb3f5556, da main b0ecb2c8)
   mette `HEALTH_ROUTES_ON = true` e aggiorna le prove del lettore da
   acceso: Android, iPhone senza Nitro e iPad senza lettore; permesso
   negato = nessun allenamento. La descrizione dice «without part B»:
   valeva quando è stata scritta.
3. **Sì alla scheda insieme**: il sì di A non nominava la scheda, e con un
   solo interruttore unire B voleva dire accenderla. Il Coordinatore l'ha
   chiesto all'utente, che ha risposto «Accendila insieme» il 2026-12-10
   alle 05:01:11Z, in questa sessione. Le traduzioni della scheda erano
   approvate dalle 04:43:24Z.
4. **#2248** è entrata dopo #2255, con main unito (6f7c5d94), e le sue
   prove sono girate con l'interruttore acceso. La descrizione dice
   «behind `HEALTH_ROUTES_ON = false`»: non è più vero, la scheda è viva.
5. **OTA 42**, da main 19f7443f: produzione il 2026-12-10 alle 05:40Z,
   app di prova alle 05:41Z. Gruppi: iOS
   9d9ca244-52a4-4ec4-bb3f-51ab2d7223cd, Android
   f3ef1150-69ef-4266-85c4-ffcb83a5c20e, preview
   c8904d93-72f0-4229-acb9-61e7a6cb8605. Su Android non cambia niente
   finché non arriva la parte D.

**Resta**:

- **C** (MuW nel foglio «Condividi» per `.fit`/`.gpx`/`.tcx`) e **D**
  (Health Connect su Android) al prossimo taglio nativo.
- **E** (le API di Garmin, Suunto e Coros) dopo la società.
- **Prova sul telefono**, non ancora fatta: con un iPhone e un orologio
  Coros o Suunto, vedere quali app scrivono «Workout Routes» in Salute;
  vedere la scheda dopo un allenamento nuovo e il suo «Not now».

## Parte F — la scheda controlla solo sul telefono (2026-12-10 → 12)

Dalla scansione del codice del 2026-12-10, gruppo G4 (l'utente ha approvato
la parte F verso le 05:4xZ). Note complete della scansione:
`scan-2026-12-10/lettura/598-603-copertura.md`; rapporto del revisore:
`out/coordinatore/review-2270.md`.

**Il difetto di privacy.** Con l'OTA 42 la scheda, per sapere se un
allenamento era già in MuW, usava `alreadyKept` della porta delle attività.
Quando la chiave non era sul telefono, quella chiedeva
`GET /me/activities/{key}`. Così, a ogni apertura del Feed, arrivavano al
server le chiavi di fino a 10 allenamenti che la persona non aveva aggiunto.
La chiave è un hash FNV dell'ora d'inizio e del primo punto a ~1 m. Questo
contraddiceva la frase pubblicata con #2238 («Only the workout you choose
reaches our server, when you save it»). Il log d'accesso dell'API registra
il percorso, ma non l'account, e ruota a 3 × 10 MB. Il Coordinatore ha
contato sul server dall'OTA 42 (05:40Z) alle 06:06Z: **0 richieste**, quindi
nessun telefono ha mandato chiavi prima della correzione.

1. **#2270** (300301ef, in main a de65dbb9). La scheda guarda solo quello
   che il telefono ha dell'account: la lista e le attività in attesa
   dell'account. Non chiama mai l'API. In più:
   - salta lo stesso giro registrato da MuW e dall'orologio, se gli orari
     si sovrappongono per almeno metà del più corto;
   - chiede ad Apple Health solo gli allenamenti dopo il segno «Not now»;
   - legge a pagine oltre gli allenamenti di MuW;
   - un elenco nuovo non svuota più quello aperto sullo schermo.

   La prova fissa che la lista delle richieste è `[]`. Il revisore
   indipendente ha detto «non blocca». Il tampone #2273, che spegneva la
   scheda, è stato chiuso senza entrare. La quota dei punti (punto 4 della
   scansione) è rimasta fuori: va guardato lo schema dell'API.
2. **#2282** (08309264, in main il 2026-12-10 alle 21:42Z) contiene i
   SHOULD-FIX del revisore:
   - la scheda guarda solo a lista `ready`, e di nuovo quando arriva la
     lista o cambia l'account;
   - con `more`, nessuna proposta prima dell'attività più vecchia in lista;
   - prova sulle attività in attesa di due account;
   - ricorda chiavi e intervalli delle attività in attesa già viste (mai le
     tracce), e li dimentica al cambio di account;
   - `MOST_KEPT` = 40;
   - un percorso letto una volta sola mentre l'app è aperta; uno ancora
     senza percorso viene riletto.
3. **#2283** (bc05efb8, in main il 2026-12-10 alle 21:44Z) è la frase della
   privacy sulla scheda: «When you open Feed, MuW also looks on your phone…
   Nothing of them leaves your phone until you add one.». L'utente l'ha
   approvata nelle 5 lingue il 2026-12-10 alle 06:07:32Z. La data è
   rimasta 10 dicembre 2026.
4. **OTA 43**, da main 2a467d00: produzione il 2026-12-12 alle 02:45Z, app
   di prova alle 02:46Z. Gruppi: iOS
   bf70d527-edad-40be-b0e7-9f316480544a, Android
   168f3ff9-5ce7-4b5d-87d7-c6c09e4252c4, preview
   6a4ab303-05a2-426a-9bce-fa578738f58b.
5. **N1 del revisore** (vale anche per la parte A): l'allenamento scelto
   manda la sua chiave al tocco, prima di «Save», mentre la frase pubblicata
   dice «when you save it». L'utente ha scelto il 2026-12-10 alle
   21:18:40Z: «A, cambia la frase». Il codice resta com'è e la frase dice che
   al tocco parte un codice per sapere se l'allenamento è già tra le tue
   attività. È la PR **#2287**, in main a 07b2cd46 il 2026-12-12, con la data
   12 dicembre 2026. Sul sito arriva con la prossima copia, che il
   Coordinatore fa dopo la frase di 602; nell'app con il prossimo OTA.

**Note del revisore che restano**:

- N2: il segno «Not now» è nel backup del telefono.
- N3: il segno è per telefono, non per account.
- N4: l'ordine e il limite della ricerca di Apple Health vanno guardati sul
  telefono al prossimo controllo sul Mac.

## Esito

Parte 0 chiusa il 2026-12-08: API di Garmin, Suunto e Coros dopo la
società; adesso A («From Apple Health») e B (la scheda che propone) via
OTA, poi C e D col taglio nativo; fuori dal gioco; testi approvati.
ADR-0464. Il 2026-12-10 A e B sono accese con l'OTA 42 (#2227, #2238,
#2248, #2255). Il 2026-12-12 l'OTA 43 ha portato la parte F: la scheda
controlla solo sul telefono (#2270, #2282, frase #2283). La frase N1 è in
main (#2287). Prossimo passo: la prova sul telefono; C e D al taglio nativo; E dopo la
società.
