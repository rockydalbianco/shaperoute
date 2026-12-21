# TASK-527 — L'app per gli orologi Wear OS

**Stato**: In corso · parte 0 chiusa il 2026-12-01; **codice completo il
2026-12-02** (A1–A3, B1–B3 in `main`, nessun effetto sugli utenti); resta
la build Wear dopo il taglio nativo, col sì dell'utente
**Fase**: 5 · **Filone**: nessuno dei tre del 2026-11-26: entra su
richiesta esplicita dell'utente; il codice esce con una build Android sua,
dopo il prossimo taglio nativo (scelta 3)
**Branch**: parte 0 `docs/TASK-527-wear-os`; una PR per parte (#1781,
#1785, #1790, #1800, #1817, #1830); chiusura del codice
`docs/TASK-527-code-closing`
**ADR**: ADR-0423 · numeri dal Coordinatore (fork 3) il 2026-12-01
**Dipende da**: TASK-370 (l'app per Apple Watch, ADR-0314: il modello, i
messaggi, i fixture), TASK-294 (Google Play), TASK-321 (Salute e Health
Connect)
**Si incrocia con**: il prossimo taglio nativo (489 G2/C2b, 517
postinstall, Google Services di 294: vedi «Build nativa»), che esce
senza l'orologio

## Obiettivo

L'utente il 2026-12-01: «trova un modo per far collegare l'apple watch ed
il garmin all'app e fai si che si possa scaricare l'app anche su questi due
dispositivi e altri orologi che non conosco».

L'Apple Watch ha già la sua app (TASK-370). Alla domanda «Per Garmin e gli
altri orologi, da dove partiamo?» l'utente ha scelto **«App Wear OS»**
(contro «Send to watch», un'app Garmin Connect IQ e il collegamento
all'account Garmin). Garmin e gli altri restano fuori da questo task.

MuW si scarica su un orologio Wear OS (Samsung Galaxy Watch, Google Pixel
Watch, gli altri Wear OS) da Google Play, insieme all'app Android, e parla
con il telefono come l'Apple Watch.

## Le scelte dell'utente

1. **La prima versione** (2026-12-01, «Come l'Apple Watch»): subito anche
   senza telefono, tutti gli sport. Al polso ci sono i percorsi già fatti,
   la guida con freccia, metri e vibrazioni, il GPS e il battito
   dell'orologio; la traccia passa al telefono quando torna vicino (come
   ADR-0314 punto 1). Scartate «Prima col telefono» e «Solo battito e
   comandi».
2. **Le dipendenze nuove** (2026-12-01, «Sì, tutte e quattro»): Kotlin +
   Compose for Wear OS, Health Services, play-services-wearable (anche
   nell'app Android, per il ponte) e Ongoing Activity. Le versioni le fissa
   la parte A1; una libreria in più vuole un'altra domanda.
3. **La build** (2026-12-01, «Una build sua, dopo»): il taglio nativo in
   preparazione esce senza aspettare l'orologio; Wear OS arriva in una
   build Android successiva, quando A e B sono provati.
4. **La mappa al polso** (2026-12-01, «Solo linea e posizione»): il
   percorso giallo, il punto e la parte già fatta su fondo scuro,
   disegnati dall'app con Compose (Canvas), senza tessere, chiavi né
   servizi: funziona senza telefono e senza rete. Scartata Google Maps SDK
   sull'orologio (chiave, una libreria in più, vuota senza rete). Le strade
   eventuali sono un'altra domanda, dopo.
5. **I testi** (2026-12-01, «Sì, così»): gli stessi dell'Apple Watch,
   generati dalla stessa fonte `src/watch/watchTexts.ts`, più i quattro
   nuovi dell'allegato A, tradotti nelle altre quattro lingue come sempre.
6. **Le prove** (2026-12-01): l'utente non ha né un telefono Android né un
   orologio Wear OS: «testiamo con simulatori su mac ok?». Sì: telefono e
   orologio nell'emulatore di Android Studio, accoppiati tra loro; il
   GPS da un percorso caricato nell'emulatore, il battito dai dati finti di
   Health Services. Quello che l'emulatore non prova (GPS vero all'aperto,
   batteria, vibrazioni, un Galaxy Watch vero) resta un rischio scritto:
   prima di mandare l'orologio in revisione su Play (parte C) l'utente
   decide se pubblicarlo provato solo nell'emulatore.

## Fatti che vincolano (verificati il 2026-12-01)

1. **Wear OS si accoppia solo con telefoni Android** (da Wear OS 3 in poi
   niente iPhone). Chi ha un iPhone e un Galaxy Watch non avrà MuW al
   polso. Le prove si fanno nell'emulatore di Android Studio (scelta 6).
2. **Stesso pacchetto e stessa firma**: il Data Layer (play-services-wearable)
   parla solo tra app con lo stesso `applicationId` (`app.getmuw.android`)
   e lo stesso certificato. Con la firma delle app di Play le due AAB
   caricate nella stessa scheda hanno la stessa chiave; le build interne
   vanno firmate con la stessa chiave di caricamento di EAS.
3. **Google Play**: l'app per l'orologio è una AAB a parte nella stessa
   scheda, nella traccia «Wear OS» del formato orologio, con screenshot e
   revisione sue. Dal 31-08-2026 una app Wear OS nuova punta ad Android 15
   (API 35); dal 15-09-2026 deve girare sui dispositivi a 64 bit. Fonti:
   la pagina di Play sul livello API (support.google.com, risposta
   11926878) e il blog Android Developers dell'aprile 2026 sui 64 bit.
4. **Expo non ha una ricetta per Wear OS**: niente guida ufficiale. Il
   modulo dell'orologio entra nel progetto Gradle con un plugin di
   configurazione nostro (come `plugins/watchConfig.js` per watchOS), e EAS
   lo costruisce con un profilo suo (`gradleCommand` sul modulo
   dell'orologio). Da provare nella parte A1 prima di ogni altro codice.
5. **Il telefono è già pronto a metà**: `src/watch/` parla all'Apple Watch
   attraverso un'interfaccia sola (`WatchNative` in `watchLink.ts`: messaggi
   con risposta, contesto, user info, file). Su Android oggi il
   collegamento è `null`. Un modulo Expo locale che dà gli stessi metodi con
   il Data Layer (MessageClient, DataClient, ChannelClient,
   CapabilityClient) lascia il resto di `src/watch/` com'è.

## Proposta tecnica (decisa dall'agente su delega dell'utente, ADR-0423)

- **App nativa Kotlin + Compose for Wear OS**, Wear OS 4+ (API 33+),
  `targetSdk` 35. Allenamento con **Health Services** (`ExerciseClient`:
  GPS, battito, calorie, pausa automatica) e la notifica dell'attività in
  corso (Ongoing Activity).
- **Un nucleo Kotlin puro** (`WearCore`, modulo JVM senza Android) con lo
  stato dell'allenamento, i messaggi versionati e la guida, provato con
  gli **stessi fixture JSON** dell'orologio Apple
  (`targets/watch/Core/Fixtures/`) e di `navigation/fixtures/`: le copie
  della logica diventano tre (TypeScript, Swift, Kotlin) e i fixture le
  tengono uguali.
- **Gli stessi messaggi** di ADR-0314 A1 (`command`, `state`,
  `heartRate`, versione `v`, codici d'errore): il telefono non distingue
  i due orologi.
- **Gli sport dalla stessa tabella** `sports.json` (generata da
  `src/sports/`), con il tipo di esercizio di Health Services al posto di
  `appleWorkout`.
- **La traccia torna al telefono** come file (ChannelClient) e il telefono
  la salva come fa con quella dell'Apple Watch; l'allenamento in Health
  Connect lo scrive il telefono (su Wear OS Health Connect non c'è).
- **La mappa** è un `Canvas` di Compose: linea, punto e parte fatta
  (scelta 4).
- **CI**: un workflow `wear.yml` su ubuntu con JDK che prova solo
  `WearCore` quando cambia `targets/wear/**`, come `watch.yml`.

### Dipendenze nuove (approvate, scelta 2)

Kotlin e Compose for Wear OS (androidx.wear.compose), Health Services
(androidx.health:health-services-client), play-services-wearable
(telefono e orologio), Ongoing Activity (androidx.wear:wear-ongoing).

## Parte 0 — chiusa il 2026-12-01

Le sei domande sono tutte fatte, una alla volta; le risposte sono in «Le
scelte dell'utente». Niente codice.

## Allegato A — testi nuovi in inglese (approvati 2026-12-01)

| Dove | Testo |
|---|---|
| «Routes» vuota (al posto di «…on your iPhone») | «Send a route from MuW on your phone» |
| Spiegazione prima del permesso di Android | «MuW uses your location and heart rate during a workout to guide you along your route and to record it.» |
| Pulsante sotto la spiegazione | «Continue» |
| Notifica obbligatoria durante l'allenamento | «Recording your activity» |

## Le parti del codice (2026-12-01 / 2026-12-02)

Ogni parte con la lista dei file approvata dal Coordinatore prima del
codice, l'impronta misurata su una copia pulita (iOS `8abaeb92`, Android
`5ecefa14`, Android con `GOOGLE_SERVICES_JSON` `3e94d1b9` della 1.2.0:
sempre uguali a `main`) e l'emulatore solo nel turno del Coordinatore.

- **A0** — Gli strumenti sul Mac in `/Volumes/T9/Progetti/tmp/android-sdk`
  (quelli di TASK-294 più, col sì dell'utente, Gradle 9.3.1, la cache Maven
  in `gradle-home`, SDK Platform e Build-Tools 36, l'immagine «Wear OS 5»
  e l'AVD `muwwear34`). `source env.sh` e `GRADLE_USER_HOME` lì.
- **A1** (#1781) — `targets/wear/`: una build Gradle sua (`:wear-core`
  Kotlin puro, `:wear-app` Compose), `plugins/withWearApp.js` (aggiunge i
  due progetti al `settings.gradle` del prebuild, **non registrato**),
  `.github/workflows/wear.yml` (solo sui file dell'orologio e sui fixture
  condivisi).
- **A2** (#1785) — L'allenamento: spiegazione dei permessi, sport da
  `sports.json` dell'Apple Watch, 3-2-1, Health Services, tre pagine,
  servizio in primo piano con Ongoing Activity, riepilogo; testi dalle
  `.lproj` dell'Apple Watch più `targets/wear/texts/`.
- **B1** (#1790) — La guida in WearCore, porto riga per riga dello Swift:
  i 26 tracciati di `Fixtures/guide/` danno gli stessi risultati del
  telefono al centimetro.
- **B2** (#1800) — Pagina della freccia, mappa a `Canvas`, vibrazioni,
  orologio del quadrante fermo in pausa; il giallo generato da `tokens.ts`.
  Testi già dell'Apple Watch; «Sì, unisci» dell'utente il 2026-12-02.
- **A3** (#1817) — Il ponte sul Data Layer: il modulo Expo «WearLink» in
  `targets/wear/phone/` (fuori dall'autolink), `PhoneLink` sull'orologio,
  `watchLink.ts` che su Android prende «WearLink» (senza modulo, come oggi).
- **B3** (#1830) — «Send to watch» e preferiti (`RouteShelf`), traccia al
  telefono (`WatchTrack` sui `tracks.json`), ascolto ad app chiusa sui due
  lati; `useWatch.ts`: `watchSavesWorkout()` solo su iOS.
- **Solo nella build di debug** (`src/debug`, verificato assente dall'APK
  di release in #1800 e #1830): i percorsi di prova, `TRY_FIX` (posizioni
  a mano: il GPS di Health Services nell'emulatore è finto e fermo) e
  `TRY_MESSAGE` (un messaggio come lo manda il telefono).
- **C** — La scheda di Google Play: con la build Wear, sotto.

## Build nativa

Il codice esce solo con una build Android nuova e un rilascio su Play.
Per scelta dell'utente (3) **non** entra nel prossimo taglio nativo, che
porta già (dal Coordinatore, 2026-12-01):

- TASK-489 G2/C2b (passaggio in `out/TASK-489/AVVIO-NATIVE.md`);
- TASK-517, lo script `postinstall` della radice (la toppa dell'orologio,
  in `main`);
- la configurazione Google Services di Android
  (`out/TASK-294/google-services.json`, fuori da git).

L'orologio arriva nella build Android dopo quella, con le parti A e B
provate nell'emulatore (scelta 6). Il codice è in `main` dal 2026-12-02 e
non cambia l'app del telefono: il plugin non è registrato, il modulo del
telefono non è nell'autolink, il ponte resta `null` senza la sua parte
nativa.

**La build Wear** (una parte sua, ogni passo col sì dell'utente):

1. registrare `plugins/withWearApp.js` in `app.config.ts` e mettere
   `targets/wear/phone` nell'autolink di Android (sposta l'impronta
   Android: è la build nuova);
2. in `eas.json` un profilo per l'orologio (`gradleCommand`
   `:wear-app:bundleRelease`, `versionCode` suo), firmato con la stessa
   chiave del telefono (il Data Layer lo vuole);
3. **da provare con quella build**: che il modulo del telefono compili
   (oggi non è mai stato compilato: serve la build Android dell'app); il
   giro completo telefono↔orologio (un emulatore del telefono con il Play
   Store accoppiato all'orologio: un'immagine in più da chiedere); il
   testo «Send a route from MuW on your phone» con la lista vuota;
4. **su un orologio vero** (l'utente non ne ha: scelta 6): le vibrazioni,
   l'orologio del quadrante fermo in pausa, il GPS all'aperto, la
   batteria. Prima della revisione su Play l'utente decide se pubblicare
   provato solo nell'emulatore;
5. la scheda Wear OS su Play (parte C).

Ogni build, passo in store e rilascio vuole il sì dell'utente, attraverso
il Coordinatore.

## File toccati

Parte 0: `docs/tasks/TASK-527.md`, `docs/DECISIONS.md`, `docs/STATUS.md`,
`docs/INDEX.md`.

Codice (in `main`): `apps/mobile/targets/wear/**` (nuovo: `core`, `app`,
`phone`, `texts`), `apps/mobile/plugins/withWearApp.js` (nuovo),
`.github/workflows/wear.yml` (nuovo), `apps/mobile/src/watch/watchLink.ts`
e `useWatch.ts` con i loro test. `modules/wear-link/` del piano non c'è:
il modulo è in `targets/wear/phone/` per l'impronta.

Build Wear (dopo): `apps/mobile/app.config.ts`, `apps/mobile/eas.json`,
l'autolink di Android, la lista va al Coordinatore prima.

Chiusura del codice: `docs/tasks/TASK-527.md`, `docs/DECISIONS.md`
(precisazione di ADR-0423), `docs/STATUS.md` (la voce di TASK-527).

## Fuori scope

- Garmin (Connect IQ, collegamento all'account, «Send to watch»), Coros,
  Suunto, Polar, Zepp/Amazfit, Huawei: altre strade, altri task se
  l'utente li vuole.
- Disegnare percorsi dall'orologio (come ADR-0314 punto 2).
- Wear OS con iPhone: non esiste.

## Esito

Codice completo il 2026-12-02 (sei PR, tutte in `main`). Il task resta
aperto per la build Wear, le prove con essa e su un orologio vero, e la
scheda di Play (vedi «Build nativa»).
