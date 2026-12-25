# TASK-627 — I sensori di movimento degli AirPods (prova di fattibilità)

**Stato**: In corso · A = bozza #2378 (fino al taglio nativo); B e C1 in
`main`, spenti; **C2a** (calcoli che non dipendono da come giace l'AirPod)
e **A2** (schermata di prova nuova) scritte il 2026-12-25; mancano le
registrazioni dell'utente
**Fase**: 5 · **Branch**: `docs/TASK-627-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti), poi
`feat/TASK-627-a-airpods-motion-trial` (bozza)
**ADR**: nessuna per ora. Se dalla prova esce una scelta tecnica vera (il
modulo nativo, quali dati si tengono) il Coordinatore dà ADR-0479.
Nessuna migrazione, nessun server. **Nativo sì**: un modulo locale nuovo e
la frase `NSMotionUsageDescription` → muove il fingerprint, arriva sul
telefono solo con una build nuova.
**Dipende da**: il prossimo taglio nativo (o una build di prova) per
vedere qualcosa sul telefono.

## Da dove viene

Richiesta dell'utente del 2026-12-21: «mettere l'AirPod nello scarpone da
sci per misurare l'inclinazione della sciata e tutti i dati possibili, e
anche per ciclismo o altri sport». Risposta data: si può provare, ma
l'AirPod nello scarpone è la parte incerta; proposta una parte 0 di sola
prova, l'utente: «sì va bene». Numero 627 dal Coordinatore (2026-12-21).

## Obiettivo

Sapere, con dati registrati sul telefono dell'utente, **se e quanto bene**
i sensori di movimento degli AirPods servono a MuW in tre posizioni:
nell'orecchio, in tasca, nello scarpone da sci. Alla fine della prova
l'utente decide cosa si costruisce davvero (sci, corsa, palestra…). Fino
ad allora niente è promesso a nessuno e niente è visibile nell'app
pubblica.

## Cosa si sa già (da verificare con la prova)

- iOS dà i dati con `CMHeadphoneMotionManager` (CoreMotion): assetto
  (rollio, beccheggio, imbardata), velocità di rotazione, accelerazione
  dell'utente e gravità, circa 25 campioni al secondo, non regolabili.
- Solo AirPods Pro, AirPods 3/4, AirPods Max e alcuni Beats.
- Arriva il flusso di **un solo auricolare**, scelto da iOS
  (`sensorLocation` dice quale): mai destro e sinistro insieme, quindi mai
  i due scarponi insieme.
- Serve la frase di permesso `NSMotionUsageDescription` e il permesso
  «Movimento e fitness».
- **Non noto**: se il flusso continua con l'auricolare fuori dall'orecchio
  (rilevamento automatico dell'orecchio acceso o spento), a schermo spento
  durante una registrazione, col freddo e dentro uno scarpone. È
  esattamente quello che la prova deve dire.
- Android: nessun equivalente; la prova è solo iOS.
- Nel repo c'è già un modulo locale Expo da copiare come forma:
  `apps/mobile/modules/live-activity/` (`expo-module.config.json`,
  `index.ts` con `requireOptionalNativeModule`, `ios/*.swift`, podspec).
  Nessuna `NSMotionUsageDescription` oggi in `app.config.ts`.

## Dove potrebbe servire (idee, nessuna approvata)

Con gli AirPods **nelle orecchie**: sci (curve, inclinazione del corpo,
forza in curva, salti, simmetria destra/sinistra), corsa (cadenza,
oscillazione verticale, simmetria, postura), ciclismo (posizione bassa,
tempo in piedi sui pedali), palestra (conteggio e velocità delle
ripetizioni), yoga (stabilità), canoa (ritmo delle pagaiate), parapendio
(virate, forza in termica). **Nello scarpone**: angolo dello scarpone in
curva, di un piede solo.

## Parti

### Parte 0 — soli documenti (questa)

Questo file, la riga in `STATUS.md`, la riga in `INDEX.md`.

### Parte A — la prova (bozza fino al taglio nativo)

1. Modulo locale `apps/mobile/modules/headphone-motion/` (cartella nuova):
   `isAvailable()`, `start()`, `stop()`, un evento per campione (tempo,
   assetto, rotazione, accelerazione, gravità, quale auricolare), eventi
   «collegato / scollegato». Nullo dove non c'è (Expo Go, Android, test,
   build vecchie), come `live-activity`.
2. Lato app, cartella nuova `apps/mobile/src/headphoneMotion/`:
   - funzioni pure e provate con test: riassunto di una registrazione
     (durata, campioni al secondo veri, buchi nel flusso, inclinazione
     massima a destra e a sinistra, numero di curve/oscillazioni), e la
     scrittura in CSV;
   - una schermata nascosta «AirPods motion (trial)»: stato del
     collegamento, numeri dal vivo, Avvia/Ferma, un'etichetta della
     posizione (ear / pocket / boot), riassunto, «Share CSV». Testi in
     inglese scritti nel file, niente i18n (indicazione del Coordinatore).
3. Come ci si arriva: da decidere con il Coordinatore nella lista dei
   file (un solo punto d'ingresso, solo nell'app di prova, mai in quella
   pubblica).
4. `app.config.ts`: la sola riga `NSMotionUsageDescription`, nella bozza;
   la riga definitiva la dà il Coordinatore al taglio.
5. Prova dell'utente sul telefono: tre registrazioni di qualche minuto
   (orecchio, tasca, scarpone), col rilevamento dell'orecchio acceso e
   spento, a schermo acceso e spento. I CSV vanno in `out/TASK-627/`.

### Parte B — i calcoli per sport (spenti)

Richiesta dell'utente del 2026-12-21: «procedi con lo sviluppo intanto per
tutti gli sport menzionati». **PR #2382**
(`feat/TASK-627-b-sport-metrics`, 52b0640b), da `main`, separata dalla
bozza nativa: solo file nuovi in `apps/mobile/src/headphoneMotion/sports/`,
TypeScript puro, nessuno li importa.

- `signal.ts` strumenti comuni; `sample.ts` il tipo del campione (uguale a
  quello del modulo della parte A).
- `ski.ts` curve, inclinazione, simmetria, forza, salti; `run.ts` passi,
  cadenza, oscillazione verticale (stima), simmetria; `bike.ts` testa
  bassa, in piedi sui pedali, inclinazione in curva; `gym.ts` ripetizioni,
  tempo, velocità di picco, calo di velocità; `yoga.ts` stabilità;
  `paddle.ts` pagaiate; `paraglide.ts` virate, cerchi, forza, inclinazione.
- **Soglie provvisorie** (`SKI`, `RUN`, `BIKE`, `GYM`, `YOGA`, `PADDLE`,
  `PARAGLIDE`): i test girano su dati inventati. Cosa conta come curva,
  passo, ripetizione o pagaiata, e quale segno è «sinistra», si tara sulle
  registrazioni dell'utente (parte C, dopo la build di prova). Nessun
  numero si mostra a qualcuno prima.

### Parte C — tarare le soglie sulle registrazioni

- **C1, gli strumenti: PR #2388 in `main`** (374a3128, 2026-12-21), solo file nuovi in `sports/`, spenti:
  `csvSamples.ts` rilegge il CSV della schermata di prova, `report.ts` dà
  per una registrazione il flusso e i numeri dei sette sport,
  `recordings.test.ts` stampa il rapporto di ogni CSV in
  `sports/__recordings__/` e nella cartella indicata da
  `MUW_RECORDINGS_DIR` (senza file non fa nulla).
- **C2, la taratura**: dopo la build di prova, con i CSV dell'utente.
  Regola del Coordinatore: i CSV veri entrano nel repo solo con l'ok
  dell'utente (detto nella sessione del task e inoltrato), piccoli, senza
  posizione né orari assoluti; quelli grossi restano in `out/TASK-627/` e
  si leggono con `MUW_RECORDINGS_DIR=out/TASK-627`.

- **C2a, i calcoli che non dipendono da come giace l'AirPod**
  (2026-12-25, richiesta dell'utente «continua e migliora»; **PR #2554
  in `main`**, 7d5079fa, lo stesso giorno; solo file di `sports/`, sempre
  spenti e importati da nessuno). Prima i calcoli
  leggevano `rollDeg` / `pitchDeg` / `yawDeg`, cioè gli angoli
  dell'auricolare: infilato in uno scarpone o in una tasca giace come
  capita, e quegli angoli non dicono nulla. Adesso:
  - `vectors.ts`, `mount.ts`: tutto si ricava da **gravità e giroscopio**.
    Girare = rotazione attorno alla verticale; inclinarsi = angolo della
    gravità attorno all'asse su cui l'oggetto si inclina di più (trovato
    dalla registrazione stessa). L'inclinazione viene uguale entro un
    grado comunque sia girato l'auricolare (provato con tre pose, una
    quasi verticale).
  - **Destra e sinistra** non si sanno dalla posa: si ricavano dalla curva
    (ci si inclina dalla parte verso cui si gira). Se nella registrazione
    non si gira mai (scarpone inclinato a mano, da fermi) `sidesKnown` è 0
    e la schermata lo dice: i due lati possono essere scambiati.
  - Il «dritto» dell'inclinazione è preso fra una curva e l'altra, non
    dalla media: 30° a destra e 15° a sinistra restano 28° e 16°, non
    25° e 20°.
  - **Segno corretto**: `userAcceleration` di iOS è l'opposto
    dell'accelerazione vera (in caduta libera vale −gravità). `verticalG`
    aveva il segno sbagliato: toccava passi, ripetizioni e salti. `totalG`
    era giusto. **Da verificare sulla prima registrazione vera** (10 squat:
    la velocità verso l'alto deve venire positiva in salita).
  - In più: `quality.ts` (verdetto del flusso: `good`, `holes`, `broken`,
    `short`, `empty`, con il perché), `activity.ts` (tratti attivi e
    fermi: le curve al minuto dello sci non contano la seggiovia),
    `rhythm.ts` (ritmo per autocorrelazione); sci: curve anche dalla
    direzione, gradi per curva, secondi per curva, regolarità, velocità
    del cambio di lamina, forza in curva; corsa: tempo di volo e di
    contatto, forza all'atterraggio; bici: **cadenza di pedalata** (con
    l'AirPod su gamba o scarpa) e quota di tempo a pedalare; parapendio:
    direzione dal giroscopio attorno alla verticale; pagaia e yoga
    riscritti sugli stessi strumenti. `csvSamples.ts` sa anche scrivere il
    CSV (`motionCsvText`).
  - **Limite accettato**: l'inclinazione è misurata rispetto alla gravità.
    Su un pendio ripido, lungo la massima pendenza, legge circa
    cos(pendenza) in meno dell'angolo attorno allo sci (a 30° di pendio:
    25,5° per 30°).
  - Soglie sempre provvisorie: test su moti inventati
    (`testMotion.ts`: un corpo che gira, si inclina e accelera, visto da
    un sensore girato a piacere).

### Parte A2 — la schermata di prova nuova (2026-12-25)

**PR #2555**, ramo `feat/TASK-627-a2-trial-screen` (154d3b64, con `main`
unito; «pronta» mandata al Coordinatore il 2026-12-25): solo file nuovi in
`apps/mobile/src/headphoneMotion/trial/`, importati da nessuno finché non
si cambia l'aggancio (15 file; usa `quality.ts`, `mount.ts`, `metricsOf`,
`motionCsvText` di C2a). Rifatta
perché la schermata della bozza #2378 ha tre difetti che falsano la prova:

1. **non tiene acceso lo schermo**: il telefono si blocca, iOS ferma l'app
   e nel flusso compare un buco che non è colpa degli AirPods;
2. **perde la registrazione** a un secondo Start o uscendo dalla pagina;
3. mostra dal vivo solo `roll` e `pitch` (inutili nello scarpone) e, alla
   fine, i numeri grezzi di tutti e sette gli sport.

La nuova (`MotionTrial`): scelta dello **sport** (ski, run, bike, gym,
yoga, paddle, paraglide) e del **posto** (ear, pocket, boot, shoe);
schermo acceso mentre registra (`expo-keep-awake`, già dipendenza); Stop
solo **tenendo premuto** (in tasca il telefono tocca da solo);
**«Pocket»**: lo schermo nero della «modalità tasca» della corsa
(`screens/PocketScreen`, solo importato), che ignora i tocchi e si lascia
tenendo premuto 2 secondi, per sciare col telefono in giacca mentre la
registrazione continua; dal vivo:
tempo, campioni nell'ultimo secondo, inclinazione dall'inizio, giro,
forza, e un avviso rosso se non arrivano campioni da 2 secondi; alla
fine il **verdetto in parole** («Good flow», «Flow with holes: 1 hole, the
longest 2.0 s, the first after 20.0 s») e i numeri del solo sport scelto,
in frasi; ogni registrazione è **salvata sul telefono** (cartella
`airpods-trial/` della cache, nome
`airpods-<sport>-<posto>-<data>-<ora>.csv`) anche se si esce dalla pagina,
con l'elenco delle registrazioni tenute, «Share» e «Delete» (due tocchi).
Testi in inglese scritti nei file, niente i18n; nessuna dipendenza nuova;
niente `phoneOwners` (la cache non è un dato dell'utente).

**Aggancio**: due righe in `src/settings/AppsDevicesPage.tsx` sul ramo
della bozza #2378 (`<MotionTrial motion={headphones} />` al posto di
`<HeadphoneMotionTrial …>`; il modulo nativo ha già la forma di
`MotionSource`), più il suo test (`fakeSource`, `testID` `motion-trial`).
Con l'aggancio la schermata vecchia non serve più: dalla bozza escono
`HeadphoneMotionTrial.tsx`, `summary.ts`, `csv.ts`, `testSamples.ts` e i
loro test (mai arrivati in `main`). Si spinge solo quando lo dice il Coordinatore, dopo «A2
in `main`». Sul telefono arriva con un aggiornamento «preview» dal ramo
della bozza: **serve il sì dell'utente**, chiesto dal Coordinatore.

### Dopo la prova

Una pagina di esito in questo file («Cosa dice la prova») e **una domanda
all'utente**: cosa si costruisce per primo. Ogni funzione vera è un task o
una parte nuova, con i suoi testi nelle cinque lingue e la sua frase della
privacy.

## Domande all'utente (una alla volta, con la proposta)

Nessuna prima della prova. Dopo:

1. **Da cosa si parte.** Proposta (se lo scarpone non regge): AirPods
   nelle orecchie, prima lo sci (curve e inclinazione), poi palestra
   (ripetizioni).
2. **Scarpone sì o no.** Solo se i dati arrivano in modo continuo: si
   propone come «esperimento», con l'avviso su freddo e rischio di
   perderlo.

### Risposte dell'utente

- **Il testo del permesso `NSMotionUsageDescription`** (2026-12-21): «sì va
  bene così», nelle cinque lingue, senza la promessa «i dati restano sul
  telefono» (per non dover cambiare la frase se poi le curve vanno in un
  post). Va in `app.json` (`ios.infoPlist`) e nei `locales/*.json` al
  taglio nativo, al turno del Coordinatore.
  - en: MuW reads the motion sensors of your AirPods during an activity,
    to measure how you move: lean, turns and rhythm.
  - it: MuW legge i sensori di movimento dei tuoi AirPods durante
    un'attività, per misurare come ti muovi: inclinazione, curve e ritmo.
  - de: MuW liest während einer Aktivität die Bewegungssensoren deiner
    AirPods, um zu messen, wie du dich bewegst: Neigung, Kurven und
    Rhythmus.
  - fr: MuW lit les capteurs de mouvement de tes AirPods pendant une
    activité, pour mesurer comment tu bouges : inclinaison, virages et
    rythme.
  - es: MuW lee los sensores de movimiento de tus AirPods durante una
    actividad, para medir cómo te mueves: inclinación, giros y ritmo.

## Criteri di accettazione (parte A)

- [ ] Senza il modulo (Expo Go, Android, test) l'app si comporta come
      oggi: nessun errore, la schermata dice «not available».
- [ ] Le funzioni di riassunto e CSV hanno test deterministici su
      campioni finti (flusso regolare, flusso con buchi, nessun campione).
- [ ] La schermata non è raggiungibile nell'app pubblica.
- [ ] Il diff tocca solo i file della lista approvata dal Coordinatore.
- [ ] La PR resta bozza fino al taglio nativo; il fingerprint nuovo è
      scritto nella PR.

## File toccati

Parte 0:

```
docs/tasks/TASK-627.md
docs/STATUS.md   (solo la voce di TASK-627)
docs/INDEX.md    (una riga)
```

Parte A (previsti; la lista definitiva va al Coordinatore prima del
codice):

```
apps/mobile/modules/headphone-motion/**          (nuovo)
apps/mobile/src/headphoneMotion/**               (nuovo)
apps/mobile/app.config.ts                        (una riga, al turno)
+ un solo file esistente per il punto d'ingresso (da concordare)
```

Da non toccare senza il turno del Coordinatore: `app.config.ts`,
`App.tsx`, i18n, `phoneOwners`, `package.json` / `package-lock.json`
(nessuna dipendenza nuova: CoreMotion è di sistema).

## Fuori scope

- Qualsiasi funzione visibile all'utente finale (curve dello sci,
  ripetizioni, cadenza): viene dopo la prova e la scelta dell'utente.
- Dati al server, nel Feed, nei post; frasi della privacy (la prova tiene
  tutto sul telefono).
- Apple Watch, Android, sensori esterni dedicati.
- I sensori dell'iPhone stesso (possibile confronto, ma è un altro task).

## La prova dell'utente (build di prova EAS 7e59e8d8, da 372d12e2)

Build lanciata dal Coordinatore il 2026-12-22 col sì dell'utente (profilo
preview, iOS). Passi dati all'utente:

1. Installare la build; collegare gli AirPods (Pro, 3, 4 o Max) all'iPhone.
2. MuW → Impostazioni → «Apps and devices» → in fondo «AirPods motion
   (trial)». Se la riga non c'è: dirlo (il modulo non risulta disponibile).
3. Al primo Start iOS chiede «Movimento e fitness»: consentire.
4. Tre registrazioni di 2–3 minuti, ognuna: scegliere il posto, Start,
   guardare che i «samples» salgano, Stop, «Share CSV» verso il Mac.
   - **ear**: camminare, inclinare la testa 10 volte a destra e a
     sinistra, 10 squat;
   - **pocket**: un AirPod in tasca (l'altro nella custodia), camminare;
   - **boot**: un AirPod nello scarpone (o in una scarpa), 10 inclinazioni
     del piede a destra e a sinistra, qualche passo.
5. Due prove in più, per pocket e boot: con «Rilevamento automatico
   dell'orecchio» spento (Impostazioni → Bluetooth → AirPods), e a schermo
   bloccato per un minuto durante la registrazione.
6. Per ogni registrazione annotare: «samples a second» (attesi circa 25),
   «Holes», e se in alto dice «Headphones: connected».

I CSV vanno in `out/TASK-627/` sul Mac (non nel repo senza l'ok
dell'utente). Poi parte C2.

**Finché sul telefono c'è la schermata vecchia** (aggiornamento «preview»
del 2026-12-23): tenere lo schermo acceso e l'app aperta mentre registra
(un blocco dello schermo dà un buco che non è degli AirPods; la prova «a
schermo bloccato» del punto 5 misura proprio questo, e va letta così), e
fare «Share CSV» **prima** di un altro Start: la registrazione precedente
si perde.

**Con la schermata nuova (A2)**: scegliere sport e posto, Start, muoversi,
tenere premuto Stop. Il verdetto dice subito se il flusso ha retto; i CSV
restano nell'elenco «Kept on this phone» e si condividono a casa. Cose da
provare in più, perché ora si leggono: 10 squat con «gym» (la velocità
verso l'alto deve essere positiva), una discesa vera con «ski» e l'AirPod
nello scarpone (curve a destra e a sinistra giuste?), 2 minuti in bici con
l'AirPod nella scarpa (cadenza vicina a quella vera?).

Finché dura la prova il Coordinatore pubblica gli aggiornamenti «preview»
dal ramo della bozza unito a `main`: tenere il ramo allineato quando lo
chiede. Taglio nativo chiesto dall'utente il 2026-12-22: #2378 sarà la
prima PR nativa in `main` (dopo OTA 48 e passo 54); resta bozza finché il
Coordinatore non lo scrive.

## Dove si riparte

**2026-12-25**: nessuna registrazione dell'utente ancora sul Mac. Scritte
C2a e A2 (vedi «Parti»), ognuna sul suo ramo, da `main`; la bozza #2378
non è stata toccata (resta a 1641344b). Controlli locali verdi su
c109c576 (jest vero: 30 file, 176 prove, guardie comprese; tipi dei file
AirPods; eslint; prettier). In ordine: (1) PR #2554 di C2a: **in `main`**
(7d5079fa); (2) PR #2555 di A2: `main` unito, «pronta» mandata a
154d3b64, unione al verde; (3)
al «aggancio» del Coordinatore (dopo «A2 in `main`», non prima: l'app di
prova della sera del 25 nasce dal ramo a 1641344b con la schermata
vecchia) l'aggancio sul ramo della bozza: unire `main`, portarci il commit
locale 93c02676 (ramo `local/TASK-627-wiring-prep`, mai spinto), provare
con `out/TASK-627/checks-wiring.sh`, spingere, scrivere «aggancio pronto»;
(4) aggiornamento «preview» col sì dell'utente; (5) le registrazioni, poi
C2 (taratura), «Cosa dice la prova» e la domanda su cosa costruire.
Script dei controlli locali: `out/TASK-627/checks.sh` (jest, tipi dei soli
file AirPods, eslint, prettier), da lanciare con
`PESANTE_NOME=airpods bash out/coordinatore/pesante.sh bash out/TASK-627/checks.sh`.

Parte 0 scritta il 2026-12-21. **Parte A = PR in bozza #2378**
(`feat/TASK-627-a-airpods-motion-trial`, a432a490, 2026-12-21): modulo
locale, riassunto, CSV, schermata di prova, riga in «Apps and devices»
solo con `isPreview()` e modulo presente. Test dei file toccati verdi.

**Stato della bozza #2378 (23394909, 2026-12-21)**: dentro c'è ora anche
il testo del permesso (`app.json` + `locales/*.json`, al turno del
Coordinatore) e, dopo una registrazione, la schermata elenca i numeri di
ogni sport (`sports/report.ts`) con la scritta «provisional thresholds».
Il punto 1 qui sotto è quindi fatto.

**Compilazione Swift fatta il 2026-12-22**: `BUILD SUCCEEDED` del pod
`HeadphoneMotion` (xcodebuild, simulatore arm64, Xcode 27) dalla bozza a
23394909, in `/Volumes/T9/Progetti/tmp/TASK-627-compile`; l'autolinking
prende il modulo da solo. Un avviso innocuo a
`HeadphoneMotionModule.swift:53` (`weak self` dentro una chiusura che lo
tiene già). Compilato il pod, non l'app intera. Il punto 2 qui sotto è
quindi fatto; resta il sì dell'utente alla build EAS di prova, chiesto
dal Coordinatore.

Cosa manca, in ordine:

1. **La frase `NSMotionUsageDescription`**: i testi dei permessi stanno in
   `app.json` (`ios.infoPlist`), non in `app.config.ts`. Non è nella
   bozza: va aggiunta al taglio nativo, al turno del Coordinatore, col
   testo inglese approvato dall'utente. Senza la frase il modulo risponde
   `isAvailable() === false` e la riga non si vede (così iOS non ferma
   mai l'app).
2. **Compilare lo Swift su Mac** (`HeadphoneMotionModule.swift` non è
   ancora stato compilato): turno del simulatore/build dal Coordinatore.
3. Build di prova sul telefono, poi le tre registrazioni dell'utente
   (orecchio, tasca, scarpone); CSV in `out/TASK-627/`.
4. «Cosa dice la prova» qui sotto e la domanda all'utente.

Parte B: PR #2382 in `main` (5e48838c, 2026-12-21), codice spento. Poi **parte C**:
tarare le soglie sui CSV dell'utente (`out/TASK-627/`), e solo dopo la
domanda su cosa mostrare.

File in più rispetto alla lista: `src/headphoneMotion/testSamples.ts`
(nuovo, il finto modulo dei test).

## Esito

*(a fine task)*
