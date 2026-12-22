# TASK-673 — Il ciclo, la gravidanza e la crescita del bambino

**Stato**: Parte 0 aperta (2026-12-22) — solo documenti, domande
all'utente una alla volta. Nessun codice, nessuna lista di file.
**Origine**: richiesta diretta dell'utente, 2026-12-22: «aggiungi anche la
sezione track my cycle nell'app per le ragazze, dammi tu idee, e anche
gravidanza: allenamenti appositi per gravidanza, tips, food, qualcosa di
utile; registra anche il bambino nell'app appuntando quanto cresce (kg,
misurazioni corporee, bicipite, altezza…)».
**Filone**: Allenamento / Alimentazione.
**ADR**: ADR-0491, riservata. Si scrive quando la parte 0 ha fissato dove
stanno i dati e come si cancellano.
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
- **B — Gravidanza** e rientro dopo il parto.
- **C — Bambino**: il registro di crescita, compilato da un genitore.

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

### Testi della parte A — primo gruppo (proposta, in attesa del sì)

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

### Richiesta dell'utente per la parte B (2026-12-23)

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

Privacy: righe nuove nell'informativa prima di ogni accensione; il turno
lo dà il Coordinatore (coda al 2026-12-22: 635 → 648 → 656).

## Cosa resta

- PR «nativa» in bozza di questa sessione: la frase di Salute
  (approvata) e `expo-local-authentication` con la frase di Face ID
  (cinque lingue, da approvare); bozza fino al taglio dopo la 1.3.0.
- Testi e privacy in cinque lingue, da far approvare.
- Prima di accendere la fascia dei giorni fertili: la risposta del
  consulente alla richiesta di parere (la manda l'utente).
- I fatti da verificare 1, 2, 5 e 6, poi ADR-0491 e la lista dei file di A
  al Coordinatore.
- Nessun codice prima di allora.
