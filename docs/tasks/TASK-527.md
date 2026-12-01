# TASK-527 — L'app per gli orologi Wear OS

**Stato**: In corso · parte 0 chiusa il 2026-12-01 (sei scelte
dell'utente); A1 aspetta il via del Coordinatore sulla lista dei file
**Fase**: 5 · **Filone**: nessuno dei tre del 2026-11-26: entra su
richiesta esplicita dell'utente; il codice esce con una build Android sua,
dopo il prossimo taglio nativo (scelta 3)
**Branch**: parte 0 `docs/TASK-527-wear-os`; poi una PR per parte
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

## Ordine delle parti (proposta al Coordinatore il 2026-12-01)

- **A0** — Gli strumenti sul Mac: oggi non ci sono né Java né l'SDK di
  Android. JDK 17, gli strumenti da riga di comando dell'SDK e le
  immagini dell'emulatore (telefono e Wear OS) vanno installati, con l'SDK
  sul disco T9 (sul disco interno restano 35 GB). Scaricarli vuole il sì
  dell'utente, chiesto con nomi e dimensioni; l'emulatore gira solo nel
  turno dato dal Coordinatore, uno per volta (il Mac si blocca sotto
  carico).
- **A1** — Il modulo dell'orologio vuoto che compila con `expo prebuild` e
  il profilo EAS, firma uguale al telefono; `WearCore` con stato e
  messaggi sugli stessi fixture; `wear.yml`.
- **A2** — L'app Compose: sport, conto alla rovescia, allenamento con
  Health Services, pausa, fine.
- **A3** — Il ponte sul telefono: `modules/wear-link/` (Android) e
  `watchLink.ts` che lo sceglie su Android.
- **B** — Percorsi all'orologio, guida (frecce, metri, vibrazioni), traccia
  al telefono, preferiti: le parti B di TASK-370 in Kotlin.
- **C** — La scheda di Google Play (formato Wear OS, screenshot) e la
  revisione: ogni passo con il sì dell'utente, attraverso il Coordinatore.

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
provate nell'emulatore (scelta 6). Il codice delle parti A e B può entrare in `main` prima:
il modulo dell'orologio non cambia l'app del telefono finché il plugin non
è acceso (come A-flip di TASK-370), e il ponte resta `null` senza la sua
parte nativa.

Ogni build, passo in store e rilascio vuole il sì dell'utente, attraverso
il Coordinatore.

## File toccati

Parte 0: `docs/tasks/TASK-527.md`, `docs/DECISIONS.md` (ADR-0423 e riga
d'indice), `docs/STATUS.md` (la voce di TASK-527), `docs/INDEX.md` (una
riga).

Parti A–C: la lista va al Coordinatore prima di ogni codice. Previsti:
nuovi `apps/mobile/targets/wear/**`, `apps/mobile/modules/wear-link/**`,
`apps/mobile/plugins/withWearApp.js`, `.github/workflows/wear.yml`;
esistenti `apps/mobile/app.config.ts`, `apps/mobile/eas.json`,
`apps/mobile/package.json`, `apps/mobile/src/watch/watchLink.ts`.

## Fuori scope

- Garmin (Connect IQ, collegamento all'account, «Send to watch»), Coros,
  Suunto, Polar, Zepp/Amazfit, Huawei: altre strade, altri task se
  l'utente li vuole.
- Disegnare percorsi dall'orologio (come ADR-0314 punto 2).
- Wear OS con iPhone: non esiste.

## Esito

—
