# TASK-673 — Il ciclo, la gravidanza e la crescita del bambino

**Stato**: Parte 0 chiusa per la parte A il 2026-12-23 (scelte 1–12, 59
testi e righe di privacy approvati dall'utente; lista dei file A1–A6
approvata dal Coordinatore). **A1 è fatta: in `main` dal 2026-12-23
(PR #2492, merge `9272aecf`), tutto spento.** **A2 (la pagina) è in `main` dal
2026-12-25 (PR #2526, merge `074677e1`): accesa solo nell'app di prova
col sì dell'utente, spenta per tutti gli altri; l'utente la guarda sul
telefono e lì dice sì o cosa cambiare** (vedi «Parte A2 — dove
siamo»). La prossima è A3, in una sessione nuova. **La gravidanza
(ex parte B) è uscita da questo task il 2026-12-23: è TASK-686 /
ADR-0496.** **Anche il bambino (ex
parte C) è uscito lo stesso giorno: è TASK-691 / ADR-0500.** Questo
task resta solo «My cycle» (parte A).
**Origine**: richiesta diretta dell'utente, 2026-12-22: «aggiungi anche la
sezione track my cycle nell'app per le ragazze, dammi tu idee, e anche
gravidanza: allenamenti appositi per gravidanza, tips, food, qualcosa di
utile; registra anche il bambino nell'app appuntando quanto cresce (kg,
misurazioni corporee, bicipite, altezza…)».
**Filone**: Allenamento / Alimentazione.
**ADR**: ADR-0491, scritta il 2026-12-23 per la parte A (`DECISIONS.md`).
La gravidanza ha ADR-0496 (TASK-686), il bambino ADR-0500 (TASK-691).
**Migrazione**: nessuna. È un vincolo, non una comodità (vedi «Regole»).
**Numero**: dal Coordinatore (fork 7), 2026-12-22.

## Perché

Chi ha il ciclo si allena con un corpo che cambia di settimana in
settimana, e oggi MuW non lo sa: il Coach e «Can I train today?» ragionano
come se ogni giorno fosse uguale. In gravidanza e dopo il parto serve
l'opposto di quello che l'app spinge di solito (record, deficit, peso che
scende). Il registro del bambino è la richiesta più lontana dallo sport:
resta piccolo e arriva per ultimo.

## Forma

Un task, tre parti, ognuna col suo interruttore spento e la sua
accensione (col sì dell'utente, dopo le righe di privacy online):

- **A — Ciclo** («My cycle»).
- **B — Gravidanza** e rientro dopo il parto: **uscita da questo task
  il 2026-12-23**, su richiesta dell'utente («apri una task per la
  gravidanza a parte»). È TASK-686 / ADR-0496, numeri del Coordinatore.
  Le regole 6 e 7 e le sezioni su B qui sotto restano come punto di
  partenza per 686: da qui in poi valgono i documenti di 686, e queste
  non si aggiornano più.
- **C — Bambino**: il registro di crescita, compilato da un genitore:
  **uscito da questo task il 2026-12-23**, su richiesta dell'utente
  («apri una task a parte anche per il bambino»). È TASK-691 / ADR-0500,
  numeri del Coordinatore. La regola 8 e la sezione «Da chiedere quando
  tocca alla parte C» restano come punto di partenza per 691 e non si
  aggiornano più qui.

Dal 2026-12-23 questo task è la sola parte A.

## Regole (fissate prima delle scelte, senza domanda)

1. **Solo sul telefono.** I dati di A e B sono dati sulla salute
   (categoria particolare), quelli di C sono dati di un minore. Stanno in
   file dell'account entrato, come le pesate (TASK-489 K1) e le misure
   (TASK-624). Nessuna tabella, nessuna migrazione, nessun endpoint.
2. **Non escono mai**: non al server, non in una richiesta all'AI, non nel
   Feed, nei post, nelle immagini e nei video condivisi, non nelle
   notifiche mandate dal server, non nei log, non in alcuna analisi, non
   nella pubblicità (anche quando la pubblicità arriverà). Non entrano in
   «Send to my dietitian» (TASK-648) né nella copia dei dati dell'account
   (TASK-574), che contiene solo quello che sta sul server.
3. **Nessuna AI.** Le stime (prossimo ciclo, fase, settimana di
   gravidanza) sono conti con regole fisse, fatti sul telefono.
4. **Sono stime e si chiamano stime.** Niente «giorni sicuri», niente uso
   come contraccettivo, niente diagnosi, niente previsioni mediche. Come
   chiamare ogni stima è una scelta dell'utente.
5. **L'ingresso non dipende dal sesso.** MuW non lo chiede (nei file di
   profilo e alimentazione non c'è un campo «sesso»): la sezione la
   accende chi vuole.
6. **In gravidanza MuW smette di spingere.** Con la parte B accesa:
   obiettivo di peso, traguardi e complimenti per il peso che scende
   (489 K), linea «Trend» (TASK-652), obiettivi di calorie e secondo
   obiettivo dei giorni di allenamento (489, TASK-647), record e «New
   best» vanno fermati o cambiati. *Come* (nascosti, o sostituiti) è una
   domanda della parte B; che non restino com'erano è già deciso.
7. **Indicazioni di salute con fonte.** Allenamenti, consigli e cibo in
   gravidanza: fonti dichiarate nella pagina, avviso «chiedi al medico o
   all'ostetrica», nessuna promessa. Nessuna accensione di B senza la
   lettura di una persona del mestiere (chi: domanda all'utente).
8. **Il bambino lo registra un adulto.** L'app non è «per bambini» e non
   lo diventa: niente parole o immagini, nell'app e nelle schede degli
   store, che facciano pensare a un pubblico di bambini.
9. **Apple Health: sola lettura, nella prima versione.** Così ha scelto
   l'utente (scelta 9), cambiando la regola di partenza, che lo teneva
   fuori. Leggere il ciclo da Salute chiede una frase nuova nel plist:
   è nativo, e per questo la prima versione esce con la build nativa
   dopo la 1.3.0. MuW non scrive in Salute.
10. **Cancellazione con un tasto**, completa, per ogni parte, oltre a
    quella che arriva con l'eliminazione dell'account
    (`account/phoneOwners.ts`).

Condizioni aggiunte dal Coordinatore il 2026-12-23:

11. **Nessuna copia senza un gesto esplicito.** I dati non entrano in
    alcuna copia o esportazione se non è l'utente a farla, di sua mano.
12. **Niente di leggibile sulla schermata bloccata**: nessuna notifica
    mostra lì il ciclo, la gravidanza o il bambino (scelta 7).
13. **Niente ciclo sotto i 16 anni** finché l'informativa non lo
    prevede. Verificato: gli account di MuW sono già solo per chi ha
    almeno 16 anni (`account/fields.ts`, termini e privacy), e i dati
    sono dell'account entrato: la sezione chiede quindi di essere
    entrati, e senza account non si apre.
14. **La fascia dei giorni fertili resta spenta** finché non è chiarita
    la questione dei dispositivi medici (fatto da verificare 6), e non è
    mai presentata come contraccettivo.

## Fatti verificati (2026-12-22)

Sulle pagine ufficiali, riassunti con parole nostre. Dove la lettura non
è stata alla lettera è scritto.

**App Store — etichette di privacy**
(developer.apple.com/app-store/app-privacy-details)
- «Raccogliere» vuol dire mandare il dato fuori dal dispositivo: quello
  che è trattato solo sul dispositivo non va dichiarato.
- Se un giorno uscissero: il ciclo è «Health»; la gravidanza è anche
  «Sensitive Info» (che nomina gravidanza e parto); per peso e altezza di
  un bambino non c'è un tipo apposta.

**App Store — linee guida** (developer.apple.com/app-store/review/guidelines)
- 1.4.1: le app con informazioni mediche possono essere esaminate con più
  attenzione; l'app deve ricordare di sentire un medico prima di decidere.
- **Non** c'è una regola che obblighi a citare le fonti (sezioni 1 e 2
  lette alla lettera; il resto in riassunto). Le fonti restano una regola
  nostra (regola 7).
- 5.1.3, *letta in riassunto, da rileggere alla lettera in parte A*: i
  dati di salute non si usano per pubblicità; niente dati di salute
  personali in iCloud; niente dati falsi in HealthKit.
- 1.3 e 5.1.4: la categoria Kids è una scelta di chi pubblica. Chi ne sta
  fuori non deve far pensare, con nome, icona, immagini o descrizione,
  che il pubblico siano i bambini (5.1.4 in riassunto).

**Google Play — Sicurezza dei dati** (support.google.com, answer 10787469)
- Stessa definizione: dato trattato solo sul dispositivo, non dichiarato.
  Il modulo resta da tenere aggiornato per tutto il resto.

**Google Play — dichiarazione delle app di salute**
(answer 14738291 e 13996367)
- La compila ogni sviluppatore. Tra le voci c'è «Period Tracking»; ci
  sono anche «Nutrition and Weight Management» e «Activity and Fitness».
  Gravidanza e bambino non hanno una voce loro («Reproductive and Sexual
  Health» è tra le voci mediche e non nomina la gravidanza).
- Conseguenza: all'accensione di A la dichiarazione va rivista
  (passo del Coordinatore, col sì dell'utente).

**Google Play — norme sui contenuti di salute** (answer 16679511)
- La descrizione dell'app deve dire, con la frase che Google indica, che
  non è un dispositivo medico; l'app deve ricordare di rivolgersi a un
  professionista. La frase si copia dalla pagina quando si scrive la
  scheda: è un testo di store, quindi col sì dell'utente.

**Google Play — Famiglie** (answer 9893335)
- Conta il pubblico dichiarato, non di chi sono i dati. Immagini e parole
  «da bambini» possono far cambiare a Google la sua valutazione: da qui
  la regola 8.

**Curve di crescita dell'OMS** (who.int/tools/child-growth-standards,
who.int/about/policies/publishing/copyright)
- **Non è confermato che siano libere per MuW.** Le pubblicazioni
  dell'OMS hanno di norma una licenza che permette l'uso non commerciale;
  per l'uso commerciale serve un permesso scritto, da chiedere con un
  modulo. Vietati il logo e ogni frase che faccia pensare a un sostegno
  dell'OMS.
- Le pagine non dicono se le tabelle delle curve rientrano in quella
  licenza, né se un'app gratuita (con pubblicità in futuro) è «uso
  commerciale». Lettura fatta attraverso un riassunto: da rifare alla
  lettera prima della parte C.
- Misure con uno standard: peso, lunghezza/altezza, circonferenza della
  testa, indice di massa corporea; la circonferenza del braccio solo da
  3 mesi a 5 anni.

**Nel codice** (`main` 5a9f2f3c)
- Dati solo sul telefono, per account: `storage/ownedKept`, come
  `body/weighIns.ts` e `body/measurements.ts`; i file da dimenticare
  stanno in `account/phoneOwners.ts`.
- In `apps/mobile/package.json` non c'è alcuna libreria di analisi o di
  segnalazione degli errori. C'è `react-native-google-mobile-ads`
  (pubblicità spenta): vale la regola 2.
- Promemoria locali già in uso (`expo-notifications`:
  `gym/planReminder.ts`, `readiness/morningReady.ts`): un promemoria del
  ciclo non passa dal server.
- `expo-local-authentication` non c'è: il blocco con Face ID è una
  dipendenza nativa nuova (da chiedere, e arriva con una build).

### Verifiche del 2026-12-23

- **Backup del telefono.** I file solo-telefono stanno in
  `Paths.document` (`account/currentOwner.ts`, `storage/keptValue.ts`):
  la cartella Documenti dell'app, che il backup del telefono porta con
  sé (iCloud; su Android da confermare sul manifest generato). Nel
  progetto non c'è alcuna esclusione. Vale già oggi per pesate e
  misure. Quindi «solo sul telefono» oggi vuol dire: mai ai server di
  MuW, ma dentro il backup del telefono se l'utente ne ha uno.
- **Apple 5.1.3 (ii), alla lettera**: le app non possono tenere dati di
  salute personali in iCloud. La pagina non distingue tra un'app che
  scrive in iCloud e il backup del telefono fatto dall'utente.
- **Apple 5.1.4, alla lettera**: i doveri sui dati dei minori valgono
  per le app che raccolgono, trasmettono o possono condividere dati
  personali di un minore. Con il registro solo sul telefono MuW non ne
  raccoglie; la regola 8 resta.
- **Coach e «Can I train today?»**: `coach/coachData.ts`,
  `coach/useCoach.ts`, `coach/useNextTime.ts` e
  `readiness/readinessData.ts` leggono dal server e non vi scrivono: il
  conto si fa sul telefono, quindi sintomi e fase possono entrarci
  senza uscire.

## Fatti ancora da verificare (prima di ogni lista di file)

1. **Backup del telefono** — verificato (sopra). Resta la decisione:
   escludere i file dal backup (nativo; al cambio di telefono si
   perdono, e va detto) o lasciarli. È la scelta 10 dell'utente, poi
   ADR-0491.
2. 5.1.3 e 5.1.4 di Apple alla lettera — fatto (sopra).
3. OMS: licenza delle tabelle, modulo del permesso, tempi. Alternativa da
   valutare: il grafico con la sola linea del bambino, senza curve.
4. Fonti per i testi di B: quali (OMS, Ministero della Salute, Istituto
   Superiore di Sanità, linee guida dei ginecologi) e con quali diritti
   di citazione.
5. Che cosa manda al server oggi il Coach (TASK-491) e «Can I train
   today?» (TASK-603) — verificato (sopra): leggono soltanto.
6. **Condizione dell'accensione di A**, con ovulazione e giorni fertili
   mostrati (scelte 5 e 5b). Nell'Unione Europea il software destinato a
   sostenere o controllare il concepimento rientra tra i dispositivi
   medici (regolamento 2017/745, articolo 2: da rileggere alla lettera).
   Conta la destinazione d'uso dichiarata: i testi dell'app e delle
   schede degli store non devono presentare la funzione come aiuto per
   concepire o per non concepire. Va fatto confermare da una persona
   competente prima dell'accensione; se la conferma non arriva, la
   fascia dei giorni fertili resta spenta. Da rileggere anche le voci
   della dichiarazione di Google Play (basta «Period Tracking», o serve
   «Reproductive and Sexual Health»?).

## Scelte dell'utente

1. **Ordine delle parti** — proposta: ciclo, poi gravidanza, poi bambino
   (il ciclo ha il legame più forte con l'allenamento e serve a più
   persone). **«Sì, va bene»** (2026-12-22).
2. **Dove stanno i dati del ciclo**: solo sul telefono, dell'account
   entrato; mai al server, mai nel Feed né nel profilo; cancellati con un
   tasto e con l'account; togliendo l'app si perdono (cosa succede al
   cambio di telefono si scrive dopo il fatto da verificare 1).
   **«Sì, solo telefono»** (2026-12-23).
3. **Chi la vede**: una voce «My cycle» nelle impostazioni, spenta per
   tutti; chi la accende trova la sezione in Allenamento; MuW non chiede
   il sesso a nessuno. Scartato l'invito mostrato una volta a tutti
   («Vuoi seguire il tuo ciclo?»): arriverebbe anche a chi non interessa.
   **«Sì, dalle impostazioni»** (2026-12-23).
4. **Cosa si registra**: inizio e fine del ciclo, con un tocco ciascuno;
   il flusso in tre livelli (leggero, medio, forte), giorno per giorno;
   i sintomi da un elenco di otto, anche più di uno al giorno — crampi,
   mal di testa, stanchezza, gonfiore, mal di schiena, seno dolente,
   umore giù, sonno cattivo; una nota libera al giorno. Tutto
   facoltativo tranne il giorno d'inizio, che serve per le stime.
   L'elenco resta corto apposta: sono i sintomi che cambiano come ci si
   allena, non un diario medico. **«Sì, così»** (2026-12-23).
5. **Le stime**: il prossimo ciclo, dalla media dei suoi ultimi cicli
   (fino a sei; 28 giorni finché non ne ha registrati due interi), con
   un intervallo di giorni al posto della data quando i cicli variano;
   la fase; e **l'ovulazione stimata**. La proposta era senza ovulazione
   né giorni fertili; l'utente: **«Voglio l'ovulazione»** (2026-12-23).
   Ogni stima porta la parola «Estimated». Resta la regola 4: nessun
   «giorno sicuro», nessun uso come contraccettivo.
5b. **Come si mostrano ovulazione e giorni fertili**: un giorno segnato,
   «Estimated ovulation», 14 giorni prima del prossimo ciclo stimato (un
   intervallo se i cicli variano); le fasi sono quattro (ciclo,
   follicolare, ovulazione, luteale); **e la fascia dei giorni fertili**,
   «Estimated fertile days»: i cinque giorni prima dell'ovulazione
   stimata e quel giorno. La proposta era senza fascia; l'utente:
   **«Anche giorni fertili»** (2026-12-23). Sotto, sempre, una frase
   fissa: è una stima dalle date, MuW non misura nulla, non va usata per
   evitare o cercare una gravidanza. Conseguenza: il fatto da verificare
   6 diventa una condizione dell'accensione di A.
5c. **L'avviso alla prima accensione**: una schermata, una volta sola,
   con la stessa frase e il tasto «I understand»; senza quel tocco
   ovulazione e giorni fertili non si mostrano. La frase fissa sotto il
   calendario resta comunque. **«Sì, con l'avviso»** (2026-12-23).
6. **Il legame con l'allenamento**: in «Today» una riga con giorno e
   fase («Day 3 · Period», «Day 16 · Luteal phase (estimated)»); in «Can
   I train today?» (TASK-603) i sintomi segnati oggi contano verso «Go
   easy», come il «come ti senti», mentre **la fase da sola non cambia
   il verdetto**; nello storico, accanto a ogni allenamento, la fase di
   quel giorno. Niente di questo nel Feed, nei post o nelle immagini
   condivise. Motivo: le prove che una fase faccia rendere meglio o
   peggio sono deboli e cambiano da persona a persona; MuW mostra i
   suoi dati, non dice come dovrebbe sentirsi. **«Sì, così»**
   (2026-12-23).
7. **Promemoria**: una notifica sola, due giorni prima del ciclo
   stimato; spenta per tutti, la accende lei dalla pagina «My cycle»;
   parte dal telefono, non dal server; sullo schermo bloccato il testo
   non nomina il ciclo (per esempio «MuW · A note for you»), il
   contenuto si vede aprendo l'app. **«Sì, così»** (2026-12-23).
8. **Blocco con Face ID o codice**: la prima versione esce senza; il
   blocco arriva alla prossima build nativa (parte A2): chi lo accende
   passa da Face ID o dal codice del telefono per aprire «My cycle», e
   poi gravidanza e bambino. Serve una dipendenza nativa nuova,
   `expo-local-authentication`: **approvata dall'utente** con questa
   scelta. Detto all'utente: fino ad allora chi ha il telefono sbloccato
   può aprire la sezione. **«Sì, alla prossima build»** (2026-12-23).
9. **Apple Health**: in sola lettura, **nella prima versione**: MuW
   importa i giorni di ciclo già presenti in Salute; quello che legge
   segue le regole del resto (mai al server); non scrive in Salute;
   Health Connect su Android più avanti. L'utente aveva detto «Sì, più
   avanti», poi ha corretto: **«no, ora»**, **«falla ora»**
   (2026-12-23). Cosa comporta: vedi sotto.

### Apple Health nella prima versione: cosa comporta (2026-12-23)

- L'app legge già Salute con `@kingstinct/react-native-healthkit`
  (battito, sonno, allenamenti). I tipi da leggere si chiedono dal
  codice; `health/appleSleep.ts` è il modello: lettura chiesta a parte,
  solo al tocco dell'utente. Aggiungere il ciclo è codice JS.
- La frase dei permessi (`NSHealthShareUsageDescription`: `app.json` e
  `locales/{en,it,de,fr,es}.json`, ripetuta in
  `health/nativeConfig.test.ts`, `watch/watchTexts.ts` e
  `targets/watch/`) oggi nomina battito, sonno e allenamenti «nei tuoi
  post». Non copre il ciclo: serve una frase in più, e quella entra
  solo con una build nativa.
- Quindi nella build nativa deve entrare **solo la frase**; il codice
  di lettura può arrivare dopo, con un aggiornamento su quella build.
  Chiesto al Coordinatore se la frase entra nel taglio 1.3.0.
- **Risposta del Coordinatore (2026-12-23): non nella 1.3.0**, né la
  frase né il blocco. La frase direbbe a tutti che MuW legge il ciclo
  quando nell'app non c'è ancora nulla del genere, e il taglio ha
  testi, privacy e impronte già chiusi. Frase e blocco con Face ID
  entrano insieme nella **build nativa successiva alla 1.3.0**: la
  prima versione del ciclo esce lì, completa (lettura da Salute e
  blocco), con una sola frase e una sola dipendenza nuova. Si scrive
  tutto prima, spento, e si accende con quella build. La «parte A2»
  delle scelte 8 e 9 coincide quindi con la prima versione.
- **Chi tocca i file**: questa sessione, con una PR «nativa» in bozza
  (la frase nei file elencati sopra e `expo-local-authentication` con
  `NSFaceIDUsageDescription` in cinque lingue, da far approvare), che
  resta bozza fino a quel taglio.
- Il permesso del ciclo si chiede **a parte** da battito e sonno, e
  solo quando l'utente apre la sezione.
- Android: nel manifest dell'app non c'è oggi alcun permesso di Health
  Connect (solo nel target Wear): lì la lettura è un lavoro nativo a
  parte, più avanti (scelta 9).

Frase da aggiungere in coda a quella di oggi — **approvata dall'utente
il 2026-12-23, nelle cinque lingue («Sì, approvo»)**:

| en | it | de | fr | es |
|---|---|---|---|---|
| If you choose to track your cycle in MuW, it also reads your period days from Apple Health: only you see them, MuW never sends them to its servers and they never appear in a post. | Se scegli di seguire il tuo ciclo in MuW, l'app legge da Apple Salute anche i giorni del ciclo: li vedi solo tu, MuW non li manda mai ai suoi server e non compaiono mai in un post. | Wenn du deinen Zyklus in MuW verfolgst, liest die App auch deine Periodentage aus Apple Health: Nur du siehst sie, MuW sendet sie nie an seine Server und sie erscheinen nie in einem Beitrag. | Si tu choisis de suivre ton cycle dans MuW, l'app lit aussi tes jours de règles dans Apple Santé : ils ne sont visibles que par toi, MuW ne les envoie jamais à ses serveurs et ils n'apparaissent jamais dans une publication. | Si eliges seguir tu ciclo en MuW, la app también lee de Apple Salud tus días de regla: solo los ves tú, MuW nunca los envía a sus servidores y nunca aparecen en una publicación. |

### Scelta 10 — cambio di telefono e backup

10. **Fuori dal backup del telefono**: i file del ciclo (e poi di
    gravidanza e bambino) sono esclusi dal backup di iCloud e di Google
    e restano solo su quel telefono. Al cambio di telefono si perdono,
    e la pagina lo dice chiaro; i giorni di ciclo tornano da Apple
    Health se sono lì, sintomi e note no. Più avanti, un file di
    esportazione fatto da lei, da ricaricare sul telefono nuovo (regola
    11). Detto all'utente il prezzo: chi perde o rompe il telefono
    perde lo storico di sintomi e note. **«Sì, fuori dal backup»**
    (2026-12-23). L'esclusione è, con ogni probabilità, un pezzo nativo
    (iOS: file segnati come esclusi dal backup; Android: regole di
    backup dell'app): entra nella PR «nativa» in bozza, e come farla si
    verifica lì. Pesate e misure di oggi non cambiano con questo task.

### Scelta 11 — chi conferma la condizione sui giorni fertili

11. Questa sessione prepara una **richiesta di parere** scritta (una
    pagina: cosa fa la funzione, come è presentata, i dati, sei
    domande); la manda **l'utente** a un consulente scelto da lui;
    nessun messaggio parte da qui. Fino alla risposta la fascia dei
    giorni fertili resta spenta dietro un suo interruttore, e il resto
    del ciclo esce lo stesso. Scartato: togliere la fascia dal
    progetto. **«Sì, preparala»** (2026-12-23). La bozza è in
    `out/TASK-673/richiesta-parere-giorni-fertili.md` (cartella
    principale, fuori da git).

Le scelte della parte A sono chiuse. Restano i testi (cinque lingue, in
chiaro: quelli dell'app e la frase di Face ID) e le righe di privacy.

### Testi della parte A — primo gruppo (approvati dall'utente il 2026-12-23, «Sì, approvo»)

Nome, avviso, registro, stime, «Today» e «Can I train today?». Il
secondo gruppo (promemoria, Apple Health, blocco, cancellazione, frase
di Face ID, righe di privacy) segue.

Riusati senza cambiarli: I understand, Today, Save, Delete, Cancel,
Edit, Note. Le chiavi con `@@` hanno un contesto perché la parola
esiste già con un altro senso («Light» è il tema chiaro, «Tired» è
«Stanco», «Estimated» è «Stimato»). In italiano «ciclo» è il ciclo
intero e «mestruazioni» sono i giorni; i sintomi sono nomi, così non
hanno genere.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | My cycle | Il mio ciclo | Mein Zyklus | Mon cycle | Mi ciclo |
| 2 | Log your period and see it next to your training. | Segna le mestruazioni e vedile accanto ai tuoi allenamenti. | Trag deine Periode ein und sieh sie neben deinem Training. | Note tes règles et vois-les à côté de tes entraînements. | Anota tu regla y mírala junto a tus entrenamientos. |
| 3 | Before you start | Prima di iniziare | Bevor du beginnst | Avant de commencer | Antes de empezar |
| 4 | MuW works out its estimates from the dates you log. It measures nothing, so they can be several days off. Do not use them to avoid or to plan a pregnancy. | MuW ricava le stime dalle date che segni. Non misura nulla, quindi possono sbagliare di parecchi giorni. Non usarle per evitare o cercare una gravidanza. | MuW berechnet die Schätzungen aus den Daten, die du einträgst. Es misst nichts, deshalb können sie um mehrere Tage danebenliegen. Verwende sie nicht, um eine Schwangerschaft zu verhüten oder zu planen. | MuW calcule ses estimations à partir des dates que tu notes. L'app ne mesure rien : elles peuvent se tromper de plusieurs jours. Ne les utilise pas pour éviter ou pour prévoir une grossesse. | MuW calcula sus estimaciones a partir de las fechas que anotas. No mide nada, así que pueden fallar por varios días. No las uses para evitar ni para buscar un embarazo. |
| 5 | Your cycle data stays on this phone: MuW never sends it to its servers and it is not in your phone's backup. Change phone or delete the app and it is gone. | I dati del tuo ciclo restano su questo telefono: MuW non li manda mai ai suoi server e non sono nel backup del telefono. Se cambi telefono o elimini l'app, li perdi. | Deine Zyklusdaten bleiben auf diesem Telefon: MuW sendet sie nie an seine Server, und sie sind nicht im Backup deines Telefons. Wechselst du das Telefon oder löschst die App, sind sie weg. | Les données de ton cycle restent sur ce téléphone : MuW ne les envoie jamais à ses serveurs et elles ne sont pas dans la sauvegarde du téléphone. Si tu changes de téléphone ou supprimes l'app, elles sont perdues. | Los datos de tu ciclo se quedan en este teléfono: MuW nunca los envía a sus servidores y no están en la copia de seguridad del teléfono. Si cambias de teléfono o eliminas la app, se pierden. |
| 6 | Period started | Inizio mestruazioni | Periode beginnt | Début des règles | Inicio de la regla |
| 7 | Period ended | Fine mestruazioni | Periode endet | Fin des règles | Fin de la regla |
| 8 | Flow | Flusso | Stärke | Flux | Flujo |
| 9 | Light@@flow | Leggero | Leicht | Léger | Ligero |
| 10 | Medium@@flow | Medio | Mittel | Moyen | Medio |
| 11 | Heavy@@flow | Abbondante | Stark | Abondant | Abundante |
| 12 | Symptoms | Sintomi | Symptome | Symptômes | Síntomas |
| 13 | Cramps | Crampi | Krämpfe | Crampes | Cólicos |
| 14 | Headache | Mal di testa | Kopfschmerzen | Mal de tête | Dolor de cabeza |
| 15 | Tired@@cycle | Stanchezza | Müdigkeit | Fatigue | Cansancio |
| 16 | Bloating | Gonfiore | Blähbauch | Ballonnements | Hinchazón |
| 17 | Back pain | Mal di schiena | Rückenschmerzen | Mal de dos | Dolor de espalda |
| 18 | Sore breasts | Seno dolente | Empfindliche Brüste | Seins sensibles | Pechos sensibles |
| 19 | Low mood | Umore giù | Gedrückte Stimmung | Moral en baisse | Ánimo bajo |
| 20 | Poor sleep | Sonno disturbato | Schlechter Schlaf | Mauvais sommeil | Dormir mal |
| 21 | Add a note | Aggiungi una nota | Notiz hinzufügen | Ajouter une note | Añadir una nota |
| 22 | Next period | Prossime mestruazioni | Nächste Periode | Prochaines règles | Próxima regla |
| 23 | Estimated@@cycle | Stima | Geschätzt | Estimation | Estimación |
| 24 | Around {date} | Intorno al {date} | Um den {date} | Vers le {date} | Hacia el {date} |
| 25 | Between {from} and {to} | Tra il {from} e il {to} | Zwischen {from} und {to} | Entre le {from} et le {to} | Entre el {from} y el {to} |
| 26 | Period@@phase | Mestruazioni | Periode | Règles | Regla |
| 27 | Follicular phase | Fase follicolare | Follikelphase | Phase folliculaire | Fase folicular |
| 28 | Ovulation | Ovulazione | Eisprung | Ovulation | Ovulación |
| 29 | Luteal phase | Fase luteale | Lutealphase | Phase lutéale | Fase lútea |
| 30 | Estimated ovulation | Ovulazione stimata | Geschätzter Eisprung | Ovulation estimée | Ovulación estimada |
| 31 | Estimated fertile days | Giorni fertili stimati | Geschätzte fruchtbare Tage | Jours fertiles estimés | Días fértiles estimados |
| 32 | Estimates from your dates. MuW measures nothing: do not use them to avoid or to plan a pregnancy. | Stime ricavate dalle tue date. MuW non misura nulla: non usarle per evitare o cercare una gravidanza. | Schätzungen aus deinen Daten. MuW misst nichts: Verwende sie nicht, um eine Schwangerschaft zu verhüten oder zu planen. | Estimations à partir de tes dates. MuW ne mesure rien : ne les utilise pas pour éviter ou pour prévoir une grossesse. | Estimaciones a partir de tus fechas. MuW no mide nada: no las uses para evitar ni para buscar un embarazo. |
| 33 | Log the first day of your period to start. | Segna il primo giorno delle mestruazioni per iniziare. | Trag den ersten Tag deiner Periode ein, um zu beginnen. | Note le premier jour de tes règles pour commencer. | Anota el primer día de tu regla para empezar. |
| 34 | MuW counts 28 days until you have logged two full cycles. | MuW conta 28 giorni finché non hai segnato due cicli interi. | MuW rechnet mit 28 Tagen, bis du zwei ganze Zyklen eingetragen hast. | MuW compte 28 jours tant que tu n'as pas noté deux cycles complets. | MuW cuenta 28 días hasta que hayas anotado dos ciclos completos. |
| 35 | Day {n} · {phase} | Giorno {n} · {phase} | Tag {n} · {phase} | Jour {n} · {phase} | Día {n} · {phase} |
| 36 | {phase} (estimated) | {phase} (stima) | {phase} (geschätzt) | {phase} (estimation) | {phase} (estimación) |
| 37 | You logged these symptoms today: {list}. | Oggi hai segnato questi sintomi: {list}. | Heute hast du diese Symptome eingetragen: {list}. | Tu as noté ces symptômes aujourd'hui : {list}. | Hoy has anotado estos síntomas: {list}. |

Dove vanno: 1–2 riga nelle impostazioni e titolo della pagina; 3–5 la
schermata della prima accensione (con «I understand»); 6–21 il
registro; 22–34 il calendario e le stime (32 è la frase fissa sotto);
35–36 la riga in «Today» e l'etichetta nello storico; 37 il motivo in
«Can I train today?».

### Testi della parte A — secondo gruppo (approvati dall'utente il 2026-12-23, «Sì, approvo»)

Promemoria, Apple Health, blocco, spegnere e cancellare, medico, e la
frase nativa di Face ID (riga 49, `NSFaceIDUsageDescription`).

Riusati senza cambiarli: From Apple Health, Lock, Delete, Cancel.
Nota: la funzione chiamata in questo documento «Can I train today?»
(TASK-603) nell'app si chiama **«Ready today?»** («Pronto oggi?»): la
riga 37 è il motivo mostrato lì.

Scelte dentro questi testi, dette all'utente: spegnere la sezione non
cancella i dati (cancellare è un tasto a parte, riga 52); la notifica
dice solo «A note for you»; la frase di Face ID non nomina il ciclo,
così vale anche per gravidanza e bambino.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 38 | Remind me before my period | Avvisami prima delle mestruazioni | Vor meiner Periode erinnern | Me prévenir avant mes règles | Avísame antes de la regla |
| 39 | Two days before the estimated date. The notification does not mention your cycle. | Due giorni prima della data stimata. La notifica non nomina il ciclo. | Zwei Tage vor dem geschätzten Datum. Die Mitteilung erwähnt deinen Zyklus nicht. | Deux jours avant la date estimée. La notification ne mentionne pas ton cycle. | Dos días antes de la fecha estimada. La notificación no menciona tu ciclo. |
| 40 | A note for you | Una nota per te | Eine Notiz für dich | Une note pour toi | Una nota para ti |
| 41 | Read my period days from Apple Health | Leggi i giorni di mestruazioni da Apple Salute | Meine Periodentage aus Apple Health lesen | Lire mes jours de règles depuis Apple Santé | Leer mis días de regla de Apple Salud |
| 42 | MuW reads them on this phone and keeps them here. It writes nothing to Apple Health. | MuW li legge su questo telefono e li tiene qui. Non scrive nulla in Apple Salute. | MuW liest sie auf diesem Telefon und behält sie hier. Es schreibt nichts in Apple Health. | MuW les lit sur ce téléphone et les garde ici. L'app n'écrit rien dans Apple Santé. | MuW los lee en este teléfono y los guarda aquí. No escribe nada en Apple Salud. |
| 43 | No period days found in Apple Health. If you have some there, allow MuW to read them in the Health app: your profile › Apps › MuW. | Nessun giorno di mestruazioni trovato in Apple Salute. Se ce ne sono, consenti a MuW di leggerli nell'app Salute: il tuo profilo › App › MuW. | Keine Periodentage in Apple Health gefunden. Wenn dort welche sind, erlaube MuW in der Health-App, sie zu lesen: dein Profil › Apps › MuW. | Aucun jour de règles trouvé dans Apple Santé. S'il y en a, autorise MuW à les lire dans l'app Santé : ton profil › Apps › MuW. | No hay días de regla en Apple Salud. Si los tienes allí, permite que MuW los lea en la app Salud: tu perfil › Apps › MuW. |
| 44 | Lock this section | Blocca questa sezione | Diesen Bereich sperren | Verrouiller cette section | Bloquear esta sección |
| 45 | It opens only with your face, your fingerprint or your phone's passcode. | Si apre solo con il volto, l'impronta o il codice del telefono. | Er lässt sich nur mit deinem Gesicht, deinem Fingerabdruck oder dem Code deines Telefons öffnen. | Elle ne s'ouvre qu'avec ton visage, ton empreinte ou le code du téléphone. | Solo se abre con tu cara, tu huella o el código del teléfono. |
| 46 | Unlock «My cycle» | Sblocca «Il mio ciclo» | «Mein Zyklus» entsperren | Déverrouiller «Mon cycle» | Desbloquear «Mi ciclo» |
| 47 | Unlock | Sblocca | Entsperren | Déverrouiller | Desbloquear |
| 48 | Set a passcode on your phone to lock this section. | Imposta un codice sul telefono per bloccare questa sezione. | Richte auf deinem Telefon einen Code ein, um diesen Bereich zu sperren. | Définis un code sur ton téléphone pour verrouiller cette section. | Pon un código en tu teléfono para bloquear esta sección. |
| 49 | MuW uses Face ID to open the sections you chose to lock. | MuW usa Face ID per aprire le sezioni che hai scelto di bloccare. | MuW verwendet Face ID, um die Bereiche zu öffnen, die du gesperrt hast. | MuW utilise Face ID pour ouvrir les sections que tu as choisi de verrouiller. | MuW usa Face ID para abrir las secciones que has elegido bloquear. |
| 50 | Turn off «My cycle» | Spegni «Il mio ciclo» | «Mein Zyklus» ausschalten | Désactiver «Mon cycle» | Desactivar «Mi ciclo» |
| 51 | It disappears from «Today» and from your workouts. Your data stays on this phone until you delete it. | Sparisce da «Oggi» e dai tuoi allenamenti. I dati restano su questo telefono finché non li elimini. | Er verschwindet aus «Heute» und aus deinen Trainings. Deine Daten bleiben auf diesem Telefon, bis du sie löschst. | Elle disparaît de «Aujourd’hui» et de tes entraînements. Tes données restent sur ce téléphone jusqu'à ce que tu les supprimes. | Desaparece de «Hoy» y de tus entrenamientos. Tus datos se quedan en este teléfono hasta que los elimines. |
| 52 | Delete all my cycle data | Elimina tutti i dati del mio ciclo | Alle meine Zyklusdaten löschen | Supprimer toutes les données de mon cycle | Eliminar todos los datos de mi ciclo |
| 53 | Delete all your cycle data? Days, symptoms and notes are removed from this phone. It cannot be undone. | Eliminare tutti i dati del tuo ciclo? Giorni, sintomi e note vengono tolti da questo telefono. Non si può annullare. | Alle deine Zyklusdaten löschen? Tage, Symptome und Notizen werden von diesem Telefon entfernt. Das kann nicht rückgängig gemacht werden. | Supprimer toutes les données de ton cycle ? Les jours, les symptômes et les notes sont retirés de ce téléphone. C'est irréversible. | ¿Eliminar todos los datos de tu ciclo? Los días, los síntomas y las notas se quitan de este teléfono. No se puede deshacer. |
| 54 | General information, not medical advice. If your period is very painful, very irregular or stops, talk to your doctor. | Informazioni generali, non un parere medico. Se le mestruazioni sono molto dolorose, molto irregolari o si interrompono, parlane con il tuo medico. | Allgemeine Informationen, kein medizinischer Rat. Wenn deine Periode sehr schmerzhaft oder sehr unregelmäßig ist oder ausbleibt, sprich mit deiner Ärztin oder deinem Arzt. | Informations générales, pas un avis médical. Si tes règles sont très douloureuses, très irrégulières ou s'arrêtent, parles-en à ton médecin. | Información general, no un consejo médico. Si tu regla es muy dolorosa, muy irregular o se interrumpe, habla con tu médico. |

Dove vanno: 38–39 l'interruttore del promemoria, 40 il testo della
notifica; 41–43 Apple Health (43 quando non trova nulla); 44–48 il
blocco (46 è il motivo mostrato dal telefono, 48 se il telefono non ha
un codice); 49 la frase nativa di Face ID; 50–53 in fondo alla pagina;
54 in fondo alla pagina, sotto le stime.

### Righe di privacy della parte A (approvate dall'utente il 2026-12-23, «Sì, approvo»)

Una sezione nuova «My cycle» nell'informativa
(`apps/mobile/src/about/content/{en,it,de,fr,es}.ts`), più sei parole
nella frase di «Ready today?». Si scrivono nei file al turno «privacy
tuo» del Coordinatore, con la data dell'informativa.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| P1 | «My cycle» is a section you turn on yourself in «Settings». The days of your period, the flow, the symptoms and the notes you write there, and the estimates MuW works out from them on your phone (the next period, the phase of the cycle, the estimated ovulation and the estimated fertile days), are kept on your phone only: they never reach our server, they are never in a post, in a shared picture or on your profile, and nobody else can see them. None of it reaches any advertising, and no artificial intelligence reads it. | «Il mio ciclo» è una sezione che accendi tu in «Impostazioni». I giorni di mestruazioni, il flusso, i sintomi e le note che scrivi lì, e le stime che MuW ne ricava sul tuo telefono (le prossime mestruazioni, la fase del ciclo, l'ovulazione stimata e i giorni fertili stimati), restano solo sul tuo telefono: non arrivano mai al nostro server, non compaiono mai in un post, in un'immagine condivisa o sul tuo profilo, e nessun altro può vederli. Niente di tutto questo arriva alla pubblicità, e nessuna intelligenza artificiale lo legge. | «Mein Zyklus» ist ein Bereich, den du selbst in «Einstellungen» einschaltest. Die Tage deiner Periode, die Stärke, die Symptome und die Notizen, die du dort einträgst, und die Schätzungen, die MuW daraus auf deinem Telefon berechnet (die nächste Periode, die Zyklusphase, der geschätzte Eisprung und die geschätzten fruchtbaren Tage), bleiben nur auf deinem Telefon: Sie erreichen nie unseren Server, erscheinen nie in einem Beitrag, in einem geteilten Bild oder auf deinem Profil, und niemand sonst kann sie sehen. Nichts davon gelangt in die Werbung, und keine künstliche Intelligenz liest es. | «Mon cycle» est une section que tu actives toi-même dans «Réglages». Les jours de tes règles, le flux, les symptômes et les notes que tu y écris, ainsi que les estimations que MuW en tire sur ton téléphone (les prochaines règles, la phase du cycle, l'ovulation estimée et les jours fertiles estimés), restent uniquement sur ton téléphone : ils n'arrivent jamais sur notre serveur, n'apparaissent jamais dans une publication, dans une image partagée ou sur ton profil, et personne d'autre ne peut les voir. Rien de tout cela n'arrive à la publicité, et aucune intelligence artificielle ne le lit. | «Mi ciclo» es una sección que activas tú en «Ajustes». Los días de tu regla, el flujo, los síntomas y las notas que escribes allí, y las estimaciones que MuW calcula con ellos en tu teléfono (la próxima regla, la fase del ciclo, la ovulación estimada y los días fértiles estimados), se quedan solo en tu teléfono: nunca llegan a nuestro servidor, nunca aparecen en una publicación, en una imagen compartida ni en tu perfil, y nadie más puede verlos. Nada de esto llega a la publicidad, y ninguna inteligencia artificial lo lee. |
| P2 | MuW keeps this data out of your phone's backup, so it exists only on this phone: if you change phone, lose it or delete the app, the data is gone. It belongs to the account signed in on the phone: another account on the same phone does not see it. It is deleted from this phone when you tap «Delete all my cycle data» or when you delete the account in the app. | MuW tiene questi dati fuori dal backup del telefono, quindi esistono solo su questo telefono: se cambi telefono, lo perdi o elimini l'app, i dati si perdono. Appartengono all'account entrato sul telefono: un altro account sullo stesso telefono non li vede. Vengono eliminati da questo telefono quando tocchi «Elimina tutti i dati del mio ciclo» o quando elimini l'account nell'app. | MuW hält diese Daten aus dem Backup deines Telefons heraus, es gibt sie also nur auf diesem Telefon: Wenn du das Telefon wechselst, es verlierst oder die App löschst, sind die Daten weg. Sie gehören zu dem Konto, das auf dem Telefon angemeldet ist: Ein anderes Konto auf demselben Telefon sieht sie nicht. Sie werden von diesem Telefon gelöscht, wenn du auf «Alle meine Zyklusdaten löschen» tippst oder das Konto in der App löschst. | MuW garde ces données hors de la sauvegarde de ton téléphone : elles n'existent donc que sur ce téléphone. Si tu changes de téléphone, le perds ou supprimes l'app, elles sont perdues. Elles appartiennent au compte connecté sur le téléphone : un autre compte sur le même téléphone ne les voit pas. Elles sont supprimées de ce téléphone quand tu touches «Supprimer toutes les données de mon cycle» ou quand tu supprimes le compte dans l'app. | MuW mantiene estos datos fuera de la copia de seguridad de tu teléfono, así que solo existen en este teléfono: si cambias de teléfono, lo pierdes o eliminas la app, se pierden. Pertenecen a la cuenta con la sesión iniciada en el teléfono: otra cuenta en el mismo teléfono no los ve. Se eliminan de este teléfono cuando tocas «Eliminar todos los datos de mi ciclo» o cuando eliminas la cuenta en la app. |
| P3 | If you turn on «Read my period days from Apple Health», MuW reads from Apple Health, on your phone, the days of your period and nothing else; it keeps them like the days you write and writes nothing to Apple Health. If you turn on «Remind me before my period», the reminder is set by your phone, not by our server, and its text does not mention your cycle. If you turn on «Lock this section», it is your phone that checks your face, your fingerprint or your passcode: MuW never receives them. | Se accendi «Leggi i giorni di mestruazioni da Apple Salute», MuW legge da Apple Salute, sul tuo telefono, i giorni di mestruazioni e nient'altro; li tiene come i giorni che scrivi tu e non scrive nulla in Apple Salute. Se accendi «Avvisami prima delle mestruazioni», il promemoria lo imposta il tuo telefono, non il nostro server, e il suo testo non nomina il ciclo. Se accendi «Blocca questa sezione», è il tuo telefono a controllare il volto, l'impronta o il codice: MuW non li riceve mai. | Wenn du «Meine Periodentage aus Apple Health lesen» einschaltest, liest MuW auf deinem Telefon aus Apple Health die Tage deiner Periode und sonst nichts; es behält sie wie die Tage, die du selbst einträgst, und schreibt nichts in Apple Health. Wenn du «Vor meiner Periode erinnern» einschaltest, stellt dein Telefon die Erinnerung, nicht unser Server, und ihr Text erwähnt deinen Zyklus nicht. Wenn du «Diesen Bereich sperren» einschaltest, prüft dein Telefon dein Gesicht, deinen Fingerabdruck oder deinen Code: MuW erhält sie nie. | Si tu actives «Lire mes jours de règles depuis Apple Santé», MuW lit dans Apple Santé, sur ton téléphone, les jours de tes règles et rien d'autre ; il les garde comme les jours que tu notes et n'écrit rien dans Apple Santé. Si tu actives «Me prévenir avant mes règles», le rappel est programmé par ton téléphone, pas par notre serveur, et son texte ne mentionne pas ton cycle. Si tu actives «Verrouiller cette section», c'est ton téléphone qui vérifie ton visage, ton empreinte ou ton code : MuW ne les reçoit jamais. | Si activas «Leer mis días de regla de Apple Salud», MuW lee de Apple Salud, en tu teléfono, los días de tu regla y nada más; los guarda como los días que anotas tú y no escribe nada en Apple Salud. Si activas «Avísame antes de la regla», el aviso lo programa tu teléfono, no nuestro servidor, y su texto no menciona tu ciclo. Si activas «Bloquear esta sección», es tu teléfono el que comprueba tu cara, tu huella o tu código: MuW nunca los recibe. |
| P4 | The estimates come from dates alone: MuW measures nothing, they are not medical advice and they must not be used to avoid or to plan a pregnancy. «Ready today?» reads on your phone the symptoms you logged today, and your workouts show the phase of that day to you alone. «My cycle» needs an account, so it is for people who are at least 16. | Le stime vengono solo dalle date: MuW non misura nulla, non sono un parere medico e non vanno usate per evitare o cercare una gravidanza. «Pronto oggi?» legge sul tuo telefono i sintomi che hai segnato oggi, e i tuoi allenamenti mostrano la fase di quel giorno solo a te. «Il mio ciclo» richiede un account, quindi è per chi ha almeno 16 anni. | Die Schätzungen beruhen allein auf den eingetragenen Tagen: MuW misst nichts, sie sind kein medizinischer Rat und dürfen nicht verwendet werden, um eine Schwangerschaft zu verhüten oder zu planen. «Bereit für heute?» liest auf deinem Telefon die Symptome, die du heute eingetragen hast, und deine Trainings zeigen die Phase jenes Tages nur dir. «Mein Zyklus» braucht ein Konto und ist daher für Personen ab 16 Jahren. | Les estimations viennent uniquement des dates : MuW ne mesure rien, ce ne sont pas des avis médicaux et elles ne doivent pas servir à éviter ou à prévoir une grossesse. «Prêt aujourd'hui ?» lit sur ton téléphone les symptômes que tu as notés aujourd'hui, et tes entraînements n'affichent la phase de ce jour-là qu'à toi. «Mon cycle» demande un compte : la section est donc réservée aux personnes d'au moins 16 ans. | Las estimaciones salen solo de las fechas: MuW no mide nada, no son un consejo médico y no deben usarse para evitar ni para buscar un embarazo. «¿Listo hoy?» lee en tu teléfono los síntomas que has anotado hoy, y tus entrenamientos muestran la fase de ese día solo a ti. «Mi ciclo» necesita una cuenta, así que es para quien tiene al menos 16 años. |
| P5 | (added to the «Ready today?» sentence, after «how you feel in the morning») …, the symptoms you log in «My cycle» | …, i sintomi che segni in «Il mio ciclo» | …, die Symptome, die du in «Mein Zyklus» einträgst | …, les symptômes que tu notes dans «Mon cycle» | …, los síntomas que anotas en «Mi ciclo» |

### Richiesta dell'utente per la parte B (2026-12-23)

> Passata a TASK-686 il 2026-12-23. Questa sezione e «Da chiedere
> quando tocca alla parte B» restano qui come origine e non si
> aggiornano più.

Parole dell'utente: «fai anche delle animazioni della donna incinta in
base alla settimana, fai tracking, consigli, appunta in calendario le
varie visite, e poi fai delle animazioni mostrando alla donna a che punto
è l'utero, il bambino, in base alla settimana».

Entra nella parte B; diventa scelte, una alla volta, quando tocca a lei:

- **La figura della donna** che cambia con la settimana, animata, nello
  stile degli omini dell'app.
- **La figura dell'utero e del bambino** alla settimana in corso. È un
  contenuto di salute (regola 7): fonte medica dichiarata per ogni
  tappa, rilettura di una persona del mestiere, e parole che non
  promettono («a questa settimana di solito…», mai «il tuo bambino è
  così»). I disegni si fanno da zero: nessuna immagine presa da altri.
- **Quante figure**: quaranta settimane sono tante. Proposta da portare
  all'utente: partire per tappe (per esempio una ogni quattro
  settimane) e infittire dopo.
- **Consigli e cose da seguire**, settimana per settimana.
- **Le visite appuntate**: un elenco dentro l'app. Scriverle anche nel
  calendario dell'iPhone passa da TASK-635 (nativo) e fa uscire il dato
  dall'app: il calendario può essere sincronizzato o condiviso fuori dal
  telefono. Va deciso con l'utente se MuW ci scrive, e con quale titolo
  (proposta: solo su suo gesto, titolo scelto da lei).

### Da chiedere quando tocca alla parte B

Come si accende (data presunta del parto o ultimo ciclo) e come si
chiama quella data · cosa si ferma e cosa cambia (regola 6) · quali
sezioni hanno allenamenti per trimestre (Palestra, Yoga, Stretching,
Prevenzione TASK-634) e come si segnano gli esercizi non adatti (lo yoga
ha già gli avvisi, TASK-584) · chi scrive e chi rilegge i testi · il
cibo: elenco di cosa evitare o limitare e nutrienti, dentro
Alimentazione, senza obiettivi di calorie · gli extra (note delle
visite, lista della borsa; conta-calci e timer delle contrazioni sono
più vicini all'uso medico: proposta, dopo) · il rientro allo sport dopo
il parto.

### Da chiedere quando tocca alla parte C

> Passata a TASK-691 il 2026-12-23. Questa sezione resta qui come
> origine e non si aggiorna più.

Chi compila (un adulto) e cosa si scrive del bambino (nome o
soprannome, data di nascita, sesso solo se servono le curve; più figli)
· le misure: peso, lunghezza/altezza, circonferenza della testa; braccio
facoltativo · curve dell'OMS o sola linea del bambino (fatto 3) · tappe
e note delle visite · il foglio per il pediatra: un file fatto sul
telefono e condiviso dal genitore, unica uscita dei dati e solo per sua
mano · «con passeggino» su camminate e corse (forse un task a parte).

## Legami

TASK-489 (alimentazione, pesate), 624 (misure), 652 (trend del peso),
647 (obiettivo nei giorni di allenamento), 634 (prevenzione), 603 («Can
I train today?»), 584 (avvisi dello yoga), 648 e 574 (esportazioni: i
dati di questo task non ci entrano).

**TASK-686 (gravidanza)**: nata da questo task il 2026-12-23. Parte
dalle regole di qui (dati solo sul telefono e fuori dal backup, nessuna
AI, blocco con la frase generica di Face ID, fonti dichiarate).

**TASK-691 (bambino)**: nato da questo task il 2026-12-23, con le
stesse regole di partenza; in più la regola 8 (lo compila un adulto,
l'app non è «per bambini») e la licenza delle tabelle dell'OMS, ancora
da confermare.

**TASK-674 (misure una volta al mese)**: la sua scelta 7 ferma richiami
e analisi finché è segnata una gravidanza, con una sola funzione
(`measuresPaused`) che lo chiede a questo task. Con la gravidanza in
686, la risposta «è segnata una gravidanza» la dà 686: quel gancio
resta uno solo, usabile da 673 e da 686 (indicazione del Coordinatore,
2026-12-23). Per A1 non cambia nulla.

Privacy: righe nuove nell'informativa prima di ogni accensione; il turno
lo dà il Coordinatore (coda al 2026-12-22: 635 → 648 → 656).

## Parte A — pezzi e file toccati (proposta al Coordinatore, 2026-12-23)

Tutto dietro `CYCLE_ON = false`; la fascia dei giorni fertili dietro un
secondo interruttore, `FERTILE_DAYS_ON = false`. I file nuovi stanno
sotto `apps/mobile/src/cycle/` salvo dove detto, e i loro nomi sono
indicativi. I file esistenti si toccano solo al turno che dà il
Coordinatore.

- **A1 — registro e stime, senza schermo.** Nuovi:
  `cycle/cycleSwitch.ts`, `cycle/cycleLog.ts` (giorni, flusso, sintomi,
  nota; `ownedFile`), `cycle/cycleSettings.ts`, `cycle/estimates.ts`
  (funzioni pure) e i loro test. Esistenti: `account/phoneOwners.ts`
  (+ test).
- **A2 — la pagina.** Nuovi: `cycle/CyclePage.tsx`,
  `cycle/CycleFirstTime.tsx`, `cycle/CycleCalendar.tsx`,
  `cycle/DayLogSheet.tsx`, `cycle/cycleTexts.ts`,
  `settings/CycleSetting.tsx`, la rotta in `apps/mobile/app/`.
  Esistenti: `profile/SettingsPage.tsx` (coda delle voci delle
  impostazioni), `i18n/{it,de,fr,es}.ts` (righe 1–34 e 50–54).
  *Com'è andata (2026-12-25): le righe sono 1–34 e 50–58, e una rotta
  in `app/` non esiste in questa app; i nomi veri sono in «Parte A2 —
  dove siamo».*
- **A3 — i legami con l'allenamento.** Esistenti:
  `trainingmode/TrainingTodayPage.tsx` (riga «Day n · phase»);
  `readiness/readinessScore.ts`, `readinessData.ts`, `useReadiness.ts`,
  `readinessTexts.ts` (+ test) per i sintomi di oggi;
  `activities/ActivityRow.tsx` (etichetta della fase; dopo #2425 di
  TASK-670); `i18n/*` (righe 35–37).
- **A4 — il promemoria.** Nuovo: `cycle/periodReminder.ts` (modello
  `readiness/morningReady.ts`) + test; `i18n/*` (righe 38–40). Se il
  tocco sulla notifica passa da un file condiviso, si chiede prima.
- **A5 — PR «nativa» in bozza**, fino al taglio dopo la 1.3.0.
  `apps/mobile/app.json` e `apps/mobile/locales/{en,it,de,fr,es}.json`
  (frase di Salute, frase di Face ID); `src/health/nativeConfig.test.ts`
  e, solo se quel test le vuole uguali, `src/watch/watchTexts.ts` e
  `targets/watch/`; `apps/mobile/package.json` e il lockfile
  (`expo-local-authentication`); l'esclusione dal backup (un plugin di
  configurazione nuovo; Android: regole di backup). Nuovi in JS:
  `cycle/healthPeriod.ts` (modello `health/appleSleep.ts`),
  `cycle/sectionLock.ts`, `cycle/LockedSection.tsx`; `i18n/*` (righe
  41–48). **L'esclusione dal backup è uscita da qui il 2026-12-26: è
  TASK-714, nel taglio 1.3.0** (Coordinatore). Qui restano la frase di
  Salute e il blocco.
- **A6 — privacy e accensione.** `about/content/{en,it,de,fr,es}.ts` al
  turno privacy (P1–P5, con la data); foto al simulatore → sì
  dell'utente → `CYCLE_ON = true` in una PR a parte, solo sulla build
  nativa che ha A5 e dopo la prova sul telefono che i file restano
  fuori dal backup. `FERTILE_DAYS_ON` solo con la risposta del
  consulente e un altro sì dell'utente.
  **La prova del backup** (Coordinatore, 2026-12-27): un backup vero
  dell'iPhone dell'utente sul Mac, non cifrato, con date inventate e una
  build di prova che ha il modulo di TASK-714. Si guardano solo i nomi
  dei file di MuW, mai il contenuto: deve esserci
  `Documents/engine/zones.json`, e nessun nome sotto
  `Documents/phone-only/`. Poi si cancellano la copia dell'elenco e, se
  l'utente non lo vuole, il backup. I passi uno per uno, col comando,
  sono in `TASK-714.md`, «La prova col backup vero». Finché non è fatta,
  la frase «not in your phone's backup» resta solo nell'app di prova.
  **Se andasse male, il piano di riserva**: Apple chiama quel segno
  un'indicazione, non una garanzia. I file si possono cifrare con una
  chiave del portachiavi che non lascia il telefono
  (`…ThisDeviceOnly`, che `expo-secure-store` offre già): anche in un
  backup non si leggerebbero su un altro telefono. È nativo o una
  dipendenza nuova per la cifratura: un lavoro a parte, col suo sì.

### Risposta del Coordinatore (2026-12-23): lista approvata, A1–A6

Tutto spento. Ramo da `main`, una PR per pezzo. A1 può partire subito,
in un contesto nuovo aperto dall'utente.

**Turni dei file esistenti**
- `account/phoneOwners.ts`: 634 (#2407) → 659 → 655 → questo task. Se A1
  è pronta prima, la bozza si apre senza quella riga e la riga si
  aggiunge al messaggio del Coordinatore: `CYCLE_ON` non si accende
  senza.
- `profile/SettingsPage.tsx`: il turno si chiede con A2.
- `i18n/{it,de,fr,es}.ts`: blocchi «TASK-673 A2», «A3», «A4» subito
  dopo `// end of TASK-622 B`, uno sotto l'altro.
- `activities/ActivityRow.tsx`: dopo «#2425 in main».
- `trainingmode/TrainingTodayPage.tsx` e `readiness/*`: liberi al
  2026-12-23; si richiede prima di A3.
- Privacy: con l'accensione, non prima; il sito si copia col sì
  dell'utente.
- A5: bozza fino alla build nativa dopo la 1.3.0, che è chiusa.

**Condizioni**
1. `estimates.ts`: con cicli irregolari, un solo ciclo, mesi mancanti,
   cambio di fuso o di ora legale, l'app dice che non ci sono
   abbastanza dati invece di dare una data inventata; con le prove.
   Risposta tecnica: i giorni si salvano come date di calendario
   (`YYYY-MM-DD`), mai come istanti, così fuso e ora legale non
   spostano un giorno. Cosa si mostra con pochi dati toccava una scelta
   già approvata (scelta 5, riga 34): l'ha decisa l'utente, **scelta
   12** più sotto.
2. File: scritture sicure (un file rotto non cancella la storia),
   cambio di account sullo stesso telefono, cancellazione completa
   provata sul disco.
3. L'etichetta della fase in `ActivityRow` solo sulle attività proprie:
   mai nel post, nelle immagini condivise, nei video, nel Feed e nella
   vista di un altro; con una prova apposta.
4. Il punteggio di «Ready today?», se esce dal telefono, non deve far
   capire i sintomi. Verificato su `main` 7277a394: lo usano solo
   `readiness/` e `trainingmode/TrainingTodayPage.tsx`, e in
   `readiness/` non c'è alcuna chiamata di rete, all'orologio, a un
   widget o a una condivisione. Si ricontrolla in A3, con una prova, e
   comprende il testo della notifica del mattino.
5. Il ciclo non è nominato in log, errori, titoli delle notifiche e
   nomi di file esportabili.
6. Prima dell'accensione: una revisione indipendente su dove finiscono
   i dati, la prova del backup su iPhone e su Android, la dichiarazione
   «Health apps» di Google Play fatta dall'utente, la risposta del
   consulente per `FERTILE_DAYS_ON`.

### Scelta 12 — cosa si mostra con pochi dati (condizione 1 contro scelta 5)

12. Con meno di due cicli interi l'utente aveva approvato «28 giorni»
    (riga 34); il Coordinatore chiede di non dare date senza dati. Via
    di mezzo proposta e scelta: le prossime mestruazioni restano
    contate a 28 giorni, dichiarati; **ovulazione e giorni fertili
    stimati compaiono solo da due cicli interi**; con cicli molto
    diversi o mesi senza dati, **nessuna stima** e una frase che lo
    dice. Scartata la versione stretta (nessuna stima di alcun tipo
    fino a due cicli interi: due mesi senza date e senza promemoria per
    chi parte da zero). **«Sì, così»** (2026-12-23).

Regole di calcolo che ne vengono (decise dall'agente, in ADR-0491):
- meno di due cicli interi: prossime mestruazioni a 28 giorni dalla
  data d'inizio segnata (riga 34); niente ovulazione, niente giorni
  fertili, niente fasi stimate: in «Today» solo il giorno del ciclo
  (riga 59), e «Period» nei giorni segnati, che è un fatto e non una
  stima;
- «cicli molto diversi»: fra il più corto e il più lungo dei cicli
  usati ci sono più di 9 giorni → nessuna stima (riga 57). Fino a 3
  giorni la data, da 4 a 9 l'intervallo. La soglia di 9 giorni va
  appoggiata in A1 a una fonte dichiarata, riletta sulla pagina
  ufficiale prima di scrivere il codice;
- «mesi senza dati»: dall'ultimo inizio segnato sono passati più di 60
  giorni → nessuna stima (riga 58). Prima di allora la stima resta
  sulla sua data anche se è passata: nessuna parola come «in ritardo»;
- il promemoria parte solo quando c'è una stima.

### Parte A1 — dove siamo (2026-12-23)

**PR #2492** (`feat/TASK-673-a1-cycle-log`), completa dal commit
`3285f43b`: file nuovi in `apps/mobile/src/cycle/`, nessuno schermo,
tutto spento, più **la riga in `account/phoneOwners.ts`** scritta al
turno del Coordinatore (dopo 674 A, #2486, con un solo merge di `main`):
`forgetCycleOf(owner)` dentro `forgetPhoneDataOf`. **Esito: unita in
`main` dal Coordinatore il 2026-12-23, merge `9272aecf`, CI verde.**
Niente server, niente OTA da fare per A1: nessuno schermo la usa e
`CYCLE_ON` è spento.

**L'account** (la riga P2 della privacy approvata): uscendo
dall'account **non si cancella niente**, i dati restano sul telefono
legati a quell'account e un altro account non li vede; si cancellano
solo con «Delete all my cycle data» o cancellando l'account. Prove in
`account/phoneOwnersCycle.test.ts`: esco → niente mostrato, niente
cancellato; entra un altro account → sezione spenta e vuota; rientro →
i giorni ci sono; account cancellato (entrato o no) → i quattro file
(registro, impostazioni, le due copie) via dal disco; un numero che
torna come un'altra persona (`claimPhoneData`) → non trova niente.

**Nessuna riga in `startupModules.ts` per A1** (d'accordo il
Coordinatore): registro e impostazioni ascoltano il cambio di account
solo per buttare ciò che loro stessi hanno letto; non impostano
promemoria e non cancellano niente all'uscita. Prova in
`cycle/cycleLateLoad.test.ts`: moduli caricati solo dopo il cambio di
account, come con gli «inline requires» di Metro.

**Cosa c'è** (i nomi veri):
- `cycleSwitch.ts` — `CYCLE_ON`, `FERTILE_DAYS_ON`, spenti.
- `calendarDay.ts` — i giorni `YYYY-MM-DD` contati sul solo calendario:
  nessuna funzione chiede al telefono fuso o ora.
- `cycleLog.ts` — il registro come valore, senza file: per giorno
  inizio, fine, flusso (`light`, `medium`, `heavy`), sintomi (otto),
  nota (500 caratteri); `withPeriodStart`, `withPeriodEnd`, `withFlow`,
  `withSymptom`, `withNote`; `markedPeriods`, `isMarkedPeriodDay`.
- `phoneOnlyFile.ts` — la cartella **`phone-only/`** dentro Documenti:
  è quella che A5 esclude dal backup. File per account, scritti
  attraverso una copia.
- `cycleStore.ts` (`days.json`), `cycleSettings.ts`
  (`days-settings.json`: `on`, `understood`, `reminder`, `healthRead`,
  `locked`) — letti e scritti solo con un account entrato;
  `cycleShown()` è l'unica domanda da fare prima di mostrare qualcosa.
- `cycleData.ts` — `deleteAllCycleData()` e `forgetCycleOf(owner)`.
- `estimates.ts` — `cycleEstimates(log, today, shown)`,
  `dayOfCycle(log, day, today, shown)`, `periodDays(log)`.

**La soglia dei 9 giorni, con la fonte** (riletta sulla pagina il
2026-12-23): è la differenza più larga fra il ciclo più corto e il più
lungo che FIGO chiama regolare (fino a 9 giorni a 18–25 e 42–45 anni,
fino a 7 a 26–41). Jain V, Munro MG, Critchley HOD, «Contemporary
evaluation of women and girls with abnormal uterine bleeding: FIGO
Systems 1 and 2», Int J Gynaecol Obstet 2023;162(Suppl 2):29–42,
doi:10.1002/ijgo.14946, letto su
pmc.ncbi.nlm.nih.gov/articles/PMC10952771. MuW non chiede l'età: prende
la più larga delle tre. L'articolo del 2018 (doi:10.1002/ijgo.12666)
non si è lasciato leggere (la pagina dell'editore ferma i programmi).

**Le prove delle condizioni del Coordinatore**
- 1 (pochi dati, fusi, ora legale): `estimates.test.ts` e
  `estimatesZones.test.ts`. La seconda legge lo stesso registro in
  sette fusi, ognuno in un Node avviato in quel fuso.
- 2 (file): `cycleFiles.test.ts` — scrittura interrotta sul file o
  sulla copia, file rotto, cartella rifiutata; due account sullo stesso
  telefono; nessuno entrato; cancellazione guardata sul disco, e una
  cancellazione rifiutata non detta come fatta.
- 5 (il ciclo non è nominato): `cycleQuiet.test.ts` — nomi di cartella
  e file, nessun log né errore da un telefono che rifiuta, nessuna
  chiamata di rete e nessun import di API, Feed, post, pubblicità.

**Per chi scrive A2–A5**
- «Oggi» lo dà chi chiama: `localDayOf(new Date())`.
- `cycleEstimates(...).next`: `none`/`noStart` → riga 33;
  `none`/`quiet` → 55 e 58; `none`/`irregular` → 55 e 57; `date` con
  `counted` → 24 con la 34 (e la 56); `date` → 24; `range` → 25.
- `dayOfCycle`: `n` → riga 59 o 35; `phase` nullo → solo «Day n»;
  `estimated` → riga 36.
- Il registro accetta ogni giorno: è la pagina che offre «Period
  started» solo fino a oggi e «Period ended» solo con un ciclo aperto.
- `deleteAllCycleData()` toglie anche le impostazioni: la sezione torna
  spenta e l'avviso da rivedere. Torna `false` se il telefono rifiuta:
  per quel caso non c'è un testo approvato (domanda all'utente in A2).
- A4: il promemoria due giorni prima di `next.day` (o `next.from`). Il
  suo modulo programma notifiche e segue account e lingua: va importato
  in `src/startupModules.ts`, **chiedendo il turno al Coordinatore**, con
  una prova come `__tests__/startupMeasures.test.ts` di 674 A (uscire
  senza aver mai aperto la pagina toglie il promemoria).
- Misure mensili (TASK-674): la domanda «le misure si fermano?» è
  `measuresPaused()` in `body/measureMonthOn.ts`, scritta da 674 A.
  Chi segna una gravidanza (TASK-686) risponde lì: non se ne scrive una
  seconda.
- A5: escludere `phone-only/` (iOS: la cartella segnata come esclusa
  dal backup; Android: `domain="file"`, `path="phone-only/"`). La
  cartella nasce alla prima scrittura. I giorni letti da Salute entrano
  con `withPeriodStart`, `withPeriodEnd`, `withFlow`.

**Casi da sapere** (seguono le regole alla lettera; cambiarli è una
scelta dell'utente):
- cicli tutti sopra i 60 giorni: restano fuori dalla media, quindi si
  torna ai «28 giorni contati», come all'inizio;
- senza «I understand»: niente ovulazione, niente giorni fertili e
  nemmeno le fasi stimate, che direbbero dov'è l'ovulazione;
- con meno di due cicli interi e nessuna fine segnata: «Period» solo
  sul giorno d'inizio e sui giorni con un flusso; gli altri mostrano
  solo «Day n».

### Testi della parte A — terzo gruppo (approvati dall'utente il 2026-12-23, «Sì, approvo»)

Vanno nel blocco i18n di A2 (la 59 in quello di A3).

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 55 | Not enough data yet | Non ci sono ancora abbastanza dati | Noch nicht genug Daten | Pas encore assez de données | Aún no hay suficientes datos |
| 56 | Estimated ovulation and fertile days appear once you have logged two full cycles. | L'ovulazione e i giorni fertili stimati compaiono quando hai segnato due cicli interi. | Der geschätzte Eisprung und die fruchtbaren Tage erscheinen, sobald du zwei ganze Zyklen eingetragen hast. | L'ovulation et les jours fertiles estimés apparaissent dès que tu as noté deux cycles complets. | La ovulación y los días fértiles estimados aparecen cuando hayas anotado dos ciclos completos. |
| 57 | Your recent cycles are too different in length for MuW to estimate a date. | I tuoi ultimi cicli hanno durate troppo diverse perché MuW possa stimare una data. | Deine letzten Zyklen sind zu unterschiedlich lang, als dass MuW ein Datum schätzen könnte. | Tes derniers cycles ont des durées trop différentes pour que MuW estime une date. | Tus últimos ciclos tienen duraciones demasiado distintas para que MuW estime una fecha. |
| 58 | Log your latest period to see the estimates again. | Segna le ultime mestruazioni per rivedere le stime. | Trag deine letzte Periode ein, um die Schätzungen wieder zu sehen. | Note tes dernières règles pour revoir les estimations. | Anota tu última regla para volver a ver las estimaciones. |
| 59 | Day {n} | Giorno {n} | Tag {n} | Jour {n} | Día {n} |

### Parte A2 — dove siamo (2026-12-25)

**Esito: PR #2526 unita in `main` dal Coordinatore il 2026-12-25, merge
`074677e1`, CI verde su `f88c539a` (tutti i job, app compresa).** Resta
il giudizio dell'utente sul telefono, dopo il prossimo aggiornamento
dell'app di prova (lo pubblica il Coordinatore): quello che chiede di
cambiare è un task piccolo a parte o entra in A3.

**PR #2526** (`feat/TASK-673-a2-cycle-page`), al commit `f88c539a`: la
pagina, **accesa solo nell'app di prova** (`CYCLE_ON = isPreview()`),
spenta nell'app degli store; `FERTILE_DAYS_ON` spento ovunque. Sessione
`local_daa719d2`. Il ramo parte da `main` e tocca solo i file elencati
qui sotto (27 file).

**Com'è andata**
1. I due testi in più: approvati dall'utente il 2026-12-25 («Sì,
   approvo», cinque lingue lette in chat).
2. Le foto al simulatore non si sono fatte: il Mac si è riavviato da
   solo per la memoria e il Coordinatore ha tolto i turni al
   simulatore. Al loro posto, la scelta qui sotto.
3. Il controllo dei tipi (`tsc`) e i test dopo l'ultima modifica non
   sono girati in locale (pausa dei lavori pesanti sul Mac): li ha
   fatti la CI, verde.

**Scelta dell'utente del 2026-12-25 — accesa solo nell'app di prova**
- Proposta del Coordinatore: `CYCLE_ON = isPreview()`, PR unita, e
  l'utente guarda la pagina sul telefono invece che in foto.
- La sessione non l'ha fatto da sola: questo file lega ogni accensione
  ad A5, alla privacy online e al sì dell'utente. Detto all'utente il
  prezzo: finché A5 non c'è, quello che si scrive nell'app di prova
  **finisce nel backup del telefono**, e la riga 5 della prima
  schermata («non sono nel backup del telefono») lì non è vera.
- Risposta dell'utente: **«Sì, app di prova»**. La prova si fa con
  date inventate e finisce con «Delete all my cycle data».
- Non cambia niente per tutti gli altri: l'accensione per tutti resta
  quella di A6 (build nativa con A5, prova del backup, privacy online,
  un altro sì dell'utente), e diventa `CYCLE_ON = true` al posto di
  `isPreview()`, togliendo la voce da `updates/previewOnly.test.ts`.
- Nel codice: l'interruttore della sezione è passato in un file suo,
  `cycle/cycleOn.ts`, perché legge il canale degli aggiornamenti;
  `cycle/cycleSwitch.ts` tiene solo `FERTILE_DAYS_ON` e resta senza
  import (lo leggono le stime, e `estimatesZones.test.ts` lo fa girare
  in un Node nudo). `cycleSwitch.test.ts` prova che la fascia dei
  giorni fertili è spenta anche sul canale di prova.

**Passi di prova per l'utente** (da copiare in
`out/coordinatore/prova-app-prossima.md`: dalla worktree della sessione
quel file non si può scrivere)
0. Usa date inventate: in questa app di prova i dati finiscono ancora
   nel backup del telefono, anche se la prima schermata dice di no.
1. Profilo → «Settings» → «PREFERENCES»: c'è la riga «My cycle», col
   cuore. Toccala: «Before you start» con i due avvisi; tocca «I
   understand».
2. Nella scheda di oggi tocca «Period started». Poi dal calendario
   (frecce ‹ ›) apri due giorni passati, circa 28 e 56 giorni fa, e
   segna anche lì l'inizio, con flusso, due sintomi e una nota; «Save».
   Con un solo inizio la pagina dice che conta 28 giorni; con tre
   inizi compaiono la prossima data e l'ovulazione, ognuna con
   «Estimated». I giorni fertili non si vedono: sono spenti.
3. Guarda il calendario: punto pieno = segnato, punto vuoto = prossime
   stimate, rombo = ovulazione, con la legenda sotto. Si legge bene in
   tono chiaro e scuro, e col testo grande? I giorni futuri non si
   toccano.
4. In fondo tocca «Turn off «My cycle»»: la pagina si chiude. Riaprila
   dalla riga: chiede di nuovo «I understand» e i giorni sono ancora
   lì.
5. Alla fine «Delete all my cycle data» → «Delete»: non resta niente e
   la sezione torna spenta. Poi sì o cosa cambiare (ordine delle
   schede, segni del calendario, il cuore nella riga, la scheda del
   giorno).

**File** (i nomi veri)
- Nuovi in `cycle/`: `CyclePage.tsx`, `CycleFirstTime.tsx`,
  `CycleCalendar.tsx`, `DayLogSheet.tsx`, `cycleMonth.ts` (il mese a
  righe da lunedì, i segni di un giorno, `canEndOn`), `cycleTexts.ts`
  (i testi approvati e le frasi delle stime), `useCycle.ts` (registro e
  impostazioni come hook) e i test `cycleMonth`, `cycleTexts`,
  `CycleCalendar`, `DayLogSheet`, `CyclePage`, `cycleDoor`.
- Nuovi fuori: `settings/CycleSetting.tsx` (+ test),
  `profile/SettingsPageCycle.test.tsx`,
  `profile/SettingsPageCycleOn.test.tsx`.
- Esistenti: `profile/SettingsPage.tsx` (tre righe: l'import e
  `<CycleSetting />` dopo `<BodySetting />`); `i18n/{it,de,fr,es}.ts`
  (blocco «TASK-673 A2» subito dopo `// end of TASK-622 B`).
- Per l'app di prova: nuovo `cycle/cycleOn.ts`; di A1 cambiano
  `cycle/cycleSwitch.ts`, `cycle/cycleSwitch.test.ts` e una riga di
  import in `cycle/cycleSettings.ts`; una voce in
  `updates/previewOnly.test.ts` (chiesta dal Coordinatore).
- **Nessuna rotta**: `apps/mobile` non ha una cartella `app/` né un
  router. Le pagine sono finestre a tutto schermo aperte dalla loro
  riga nelle Impostazioni (modello `settings/BodyPage.tsx` con
  `BodySetting.tsx`). «La rotta non esiste a interruttore spento» si
  prova così: la pagina la importa solo `settings/CycleSetting.tsx`, e
  quella riga non rende niente a interruttore spento.

**Com'è fatta la pagina** (scelte dell'agente su delega, dentro le
scelte 1–12; l'utente le vede con le foto e può cambiarle)
- **Prima volta**: la frase della riga 2, la scheda «Before you start»
  con le righe 4 e 5 e il pulsante «I understand». Un solo tocco
  accende la sezione e registra l'avviso (`on` e `understood` insieme).
- **Oggi**: la fase del giorno (righe 26–29, con «· Estimated» quando è
  una stima), «Period started» e «Period ended» a un tocco (un secondo
  tocco lo toglie; «Period ended» c'è solo con un ciclo aperto), quello
  che è segnato oggi e «Edit», che apre la scheda del giorno.
- **Stime**: «Next period» con la data o l'intervallo e l'etichetta
  «Estimated»; sotto, le note delle righe 34, 55–58; ovulazione e
  giorni fertili solo quando A1 li dà (i giorni fertili solo con
  `FERTILE_DAYS_ON`).
- **Calendario**: un mese per volta con `‹ ›`, fino a due mesi avanti.
  I segni stanno sotto il numero e si distinguono per **forma**, non
  solo per colore: punto pieno = mestruazioni segnate, punto vuoto =
  prossime stimate, rombo = ovulazione stimata, lineetta = giorni
  fertili. Sotto c'è la legenda, e ogni giorno ha la sua etichetta per
  VoiceOver. Colori da `color.hue.red` e `color.hue.blue`, già nei
  token. Un giorno fino a oggi si tocca e apre la sua scheda; i giorni
  futuri non si toccano.
- **Scheda del giorno**: una bozza con «Save» e «Cancel», più «Delete»
  quando il giorno ha già qualcosa. Dentro: inizio e fine, flusso (uno
  solo; ritoccarlo lo toglie), gli otto sintomi, la nota (500
  caratteri).
- **In fondo**: la frase fissa della riga 32, la riga 54 sul medico,
  «Turn off «My cycle»» con la riga 51 (spegne, chiude la pagina e
  **tiene i dati**), «Delete all my cycle data», che chiede conferma
  nella pagina stessa (riga 53, «Cancel» / «Delete») e poi cancella
  tutto.
- **Riaccendere**: non c'è un testo approvato «Turn on». Chi ha spento
  e riapre la pagina rivede «Before you start» e tocca di nuovo «I
  understand»; i suoi giorni sono ancora lì.
- **Riga nelle Impostazioni**: titolo «My cycle» con la riga 2 sotto,
  nella scheda delle preferenze dopo il corpo. Il segno è il cuore già
  esistente (`rate`): un segno suo vorrebbe una riga in
  `sportSigns/rowIcons.ts`, file di altri. Con nessuno entrato la riga
  non c'è.

**Testi**
- Blocco i18n: righe 1–34 e 50–58, copiate con uno script dalle
  tabelle di questo file (42 righe).
- Riga 3 «Before you start»: la chiave è `Before you start@@cycle`. La
  chiave semplice esiste già nelle tabelle con un altro tedesco («Bevor
  du anfängst»); quello approvato qui è «Bevor du beginnst».
- Riga 21 «Add a note»: non riscritta, c'era già con le stesse quattro
  traduzioni.
- Righe 35–37 e 59: non sono nel blocco, le mostra A3
  (`i18n/tables.test.ts` rifiuta una riga che nessuno usa).

**Due testi in più, approvati dall'utente il 2026-12-25 («Sì,
approvo»)**: per questi due casi non c'era una riga numerata. Stanno in
fondo al blocco «TASK-673 A2».

| quando | en | it | de | fr | es |
|---|---|---|---|---|---|
| il telefono rifiuta di tenere una modifica | This could not be kept on the phone. Try again. | Non si è potuto tenere sul telefono. Riprova. | Das konnte nicht auf dem Telefon behalten werden. Versuch es noch einmal. | Cela n'a pas pu être gardé sur le téléphone. Réessaie. | No se ha podido guardar en el teléfono. Inténtalo de nuevo. |
| il telefono rifiuta la cancellazione | Your cycle data could not be deleted from this phone. Try again. | Non si sono potuti eliminare da questo telefono i dati del tuo ciclo. Riprova. | Deine Zyklusdaten konnten nicht von diesem Telefon gelöscht werden. Versuch es noch einmal. | Les données de ton cycle n'ont pas pu être supprimées de ce téléphone. Réessaie. | No se han podido eliminar de este teléfono los datos de tu ciclo. Inténtalo de nuevo. |

**Le prove**
- Interruttore spento, com'è in `main`: nessuna riga nelle
  Impostazioni e nessun file della sezione cercato sul telefono
  (`profile/SettingsPageCycle.test.tsx`,
  `settings/CycleSetting.test.tsx`). Interruttore acceso solo nel
  test: la riga è nella scheda delle preferenze
  (`SettingsPageCycleOn.test.tsx`).
- `cycle/cycleDoor.test.ts`, leggendo i sorgenti: la pagina la importa
  solo `settings/CycleSetting.tsx`; la riga la importa solo
  `profile/SettingsPage.tsx`; fuori da `cycle/` importano dalla sezione
  solo `account/phoneOwners.ts` e `settings/CycleSetting.tsx`.
- Niente rete e niente log: `CyclePage.test.tsx` fa una visita intera
  con `fetch` e `console` sorvegliati; `cycleQuiet.test.ts` di A1
  legge anche i file nuovi.
- «Pochi dati», «cicli troppo diversi», «mesi senza segnare»: le righe
  55–58 e nessuna data inventata (`cycleTexts.test.ts`,
  `CyclePage.test.tsx`).
- Spegnere tiene ogni giorno sul telefono; «Delete» toglie ogni file e
  la sezione torna spenta; un telefono che rifiuta di scrivere o di
  cancellare viene detto nella pagina e niente sembra fatto.
- In locale: 19 suite, 159 test verdi (file toccati e test di guardia
  dell'app), ESLint e Prettier puliti.

**Punti aperti, da decidere con l'utente prima dell'accensione (A6)**
- La riga 56 dice «Estimated ovulation and fertile days appear once…»
  anche mentre `FERTILE_DAYS_ON` è spento: promette i giorni fertili a
  chi non li vedrà. Se la sezione si accende prima del parere, serve
  una riga senza «fertile days», da far approvare.
- Il segno della riga nelle Impostazioni (oggi il cuore).

**Per chi scrive A3–A5**
- `cycle/cycleDoor.test.ts` elenca chi può importare da `cycle/`: A3
  aggiunge lì i suoi file e la prova che a interruttore spento non
  leggono niente.
- Il blocco «TASK-673 A3» va subito sotto `// end of TASK-673 A2`, con
  le righe 35–37 e 59.
- `cycleTexts.ts` ha già `PHASE_NAMES`, `dayLine`, `estimatesWords`;
  `useCycle.ts` ha `useCycleLog` e `useCycleSettings`.
- A5: il blocco con Face ID avvolge il contenuto di `CyclePage` (la
  parte dopo «I understand»); i giorni letti da Salute entrano dal
  registro e la pagina li mostra senza altro.

## Dove si riparte

**Aggiornato il 2026-12-25**: A1 è in `main`; A2 è la bozza #2526 e
è in `main` (#2526), accesa solo nell'app di prova: manca il giudizio
dell'utente sul telefono (i passi sono in «Parte A2 — dove siamo»). Si
riparte da A3, in una sessione nuova, da «Per chi scrive A3–A5». A3–A5 dopo, nell'ordine del Coordinatore.

Parte 0 chiusa per A il 2026-12-23, lista approvata dal Coordinatore
lo stesso giorno (qui sopra, con turni e condizioni). Il codice parte
in un contesto nuovo, da questo file: prima A1. I testi approvati sono le tabelle
1–59 e P1–P5 di questo file: si copiano da lì, senza cambiarli. La
gravidanza è TASK-686, il bambino TASK-691: qui non c'è altro da
chiedere per loro.

## Cosa resta

- A1 e A2 fatte (in `main`); A2 è accesa solo nell'app di prova:
  l'utente la guarda sul telefono e dice sì o cosa cambiare. Poi A3–A6.
- L'utente manda la richiesta di parere
  (`out/TASK-673/richiesta-parere-giorni-fertili.md`, cartella
  principale, fuori da git); la risposta decide `FERTILE_DAYS_ON` e può
  chiedere ritocchi alle righe di privacy.
- Prima dell'accensione di A, col Coordinatore: la dichiarazione
  «Health apps» di Google Play (voce «Period Tracking») e la riga «non
  è un dispositivo medico» nella scheda dello store, col testo da far
  approvare all'utente. Le etichette privacy di Apple non cambiano
  (dati solo sul telefono).
- Gravidanza e bambino non sono più qui: TASK-686 e TASK-691.
