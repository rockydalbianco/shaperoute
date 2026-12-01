# TASK-527 — L'app per gli orologi Wear OS

**Stato**: In corso · parte 0 (solo documenti) iniziata il 2026-12-01
**Fase**: 5 · **Filone**: nessuno dei tre del 2026-11-26: entra su
richiesta esplicita dell'utente, il codice va col prossimo taglio nativo
(Coordinatore, 2026-12-01)
**Branch**: parte 0 `docs/TASK-527-wear-os`; poi una PR per parte
**ADR**: ADR-0423 · numeri dal Coordinatore (fork 3) il 2026-12-01
**Dipende da**: TASK-370 (l'app per Apple Watch, ADR-0314: il modello, i
messaggi, i fixture), TASK-294 (Google Play), TASK-321 (Salute e Health
Connect)
**Si incrocia con**: il prossimo taglio nativo (489 G2/C2b, 517
postinstall, Google Services di 294: vedi «Build nativa»)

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

## Fatti che vincolano (verificati il 2026-12-01)

1. **Wear OS si accoppia solo con telefoni Android** (da Wear OS 3 in poi
   niente iPhone). Chi ha un iPhone e un Galaxy Watch non avrà MuW al
   polso. Per provare servono un telefono Android e un orologio Wear OS
   veri; per lo sviluppo basta l'emulatore di Android Studio.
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

## Proposta tecnica (decisa dall'agente su delega, da confermare con le scelte)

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
- **CI**: un workflow `wear.yml` su ubuntu con JDK che prova solo
  `WearCore` quando cambia `targets/wear/**`, come `watch.yml`.

### Dipendenze nuove (vanno chieste all'utente, una domanda a parte)

Kotlin e Compose for Wear OS (androidx.wear.compose), Health Services
(androidx.health:health-services-client), play-services-wearable
(telefono e orologio), Ongoing Activity (androidx.wear:wear-ongoing). Se
serve la mappa al polso: una scelta a parte (vedi domanda 4).

## Parte 0 — senza codice (una domanda per volta all'utente)

1. **Fin dove arriva la prima versione** (come per l'Apple Watch: anche
   senza telefono, tutti gli sport / prima col telefono / solo battito e
   comandi).
2. **Le dipendenze nuove** dell'elenco sopra.
3. **Quale build**: col prossimo taglio nativo Android o una build sua
   dopo.
4. **La mappa al polso**: solo la linea del percorso disegnata
   dall'app (nessuna chiave, nessun servizio) o una mappa con le strade
   (un servizio di mappe sull'orologio, chiave e costi).
5. **I testi** dell'orologio: gli stessi dell'Apple Watch dove servono
   (cinque lingue già approvate), i nuovi in un allegato da approvare.
6. **Le prove**: chi ha un telefono Android e un orologio Wear OS per la
   prova al polso.

## Ordine delle parti (proposta, da confermare dopo le scelte)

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
Va nel prossimo taglio nativo insieme a quello che già aspetta (dal
Coordinatore, 2026-12-01):

- TASK-489 G2/C2b (passaggio in `out/TASK-489/AVVIO-NATIVE.md`);
- TASK-517, lo script `postinstall` della radice (la toppa dell'orologio,
  in `main`);
- la configurazione Google Services di Android
  (`out/TASK-294/google-services.json`, fuori da git).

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
