# TASK-592 — La mappa Live e il tifo dal vivo

**Stato**: In corso — parte 0 chiusa il 2026-12-08 (solo documenti: scelte,
testi e paragrafo della privacy approvati dall'utente); parti A e B in
main (#2211, #2228), parte C pronta (#2245); parte D in due PR: D1
in main (#2257), D2 pronta (#2264); poi E
**Fase**: 5 · **Branch**: `docs/TASK-592-part-0` (parte 0, senza PR: entra
col lotto di documenti del Coordinatore) · **ADR**: ADR-0456 · numeri dal Coordinatore (fork 5, 2026-12-08)
**Estende**: TASK-424 (ADR-0352, «Share live activity») e TASK-468
(ADR-0381, la live in chat e nel Feed).

## Obiettivo

Chiesto dall'utente il 2026-12-07: «una sezione tipo un nuovo social
network … una mappa dove vedi la gente dove sta facendo lo sport e cosa sta
facendo, apri la mappa vedi quando uno sta correndo … vedi tutta la mappa
con tutte le persone che corrono, camminano e poi … invitare e mandare
messaggi, dare complimenti [in] diretta e mentre uno corre una notifica …
e gli dice grazie, bravo, hai corso».

Alla fine deve essere vero che:

1. **Mappa «Live»**: una mappa mostra chi sta facendo sport adesso, con lo
   sport; il tocco su un punto apre una scheda (nome, sport, km, tempo) con
   «segui la live», «messaggio» e «tifo».
2. **Tifo dal vivo**: chi guarda manda un complimento con un tocco; chi fa
   l'attività lo riceve mentre la fa (telefono e Apple Watch) e a fine
   attività può ringraziare.
3. **«Il tuo amico è partito»**: una notifica quando qualcuno che si segue
   comincia un'attività dal vivo.
4. **Invito**: da chiarire con l'utente (uscire insieme, o farsi seguire).

Niente parte da solo: vale la regola di TASK-468 («decide sempre l'utente»).

## Contesto da leggere

- `docs/tasks/TASK-424.md` (il link dal vivo, i punti ogni 15 s, la
  cancellazione a fine, «Privacy») e ADR-0352.
- `docs/tasks/TASK-468.md` (chi vede una live: `audience`, la fila «Live»
  del Feed, la schermata dal vivo nativa, le push) e ADR-0381.
- `docs/API.md` «Live shares» e «Messages»; `docs/UI.md` «Le pagine e la
  barra di schede» (cinque schede: Feed, Draw, Messages, Explore, profilo).
- `docs/DATABASE.md`, `users`: c'è solo «quando ha detto di avere 16 anni»,
  nessuna data di nascita.

## Parte 0 — Cosa c'è già e cosa manca

### Cosa c'è già

- **La live** (TASK-424): durante la registrazione l'app manda posizione e
  numeri ogni 15 s; i punti si cancellano a fine attività.
- **Chi la vede** (TASK-468): chi ha il link, le persone scelte in chat
  («Send in MuW»), i follower o tutti («Live in the Feed»). La fila «Live»
  del Feed mostra solo le live proprie e di chi si segue, mai quelle di uno
  sconosciuto (scelta 7 di TASK-468): **resta così**.
- **La schermata dal vivo nativa**: mappa, posizione, percorso fatto, dati.
- **Messaggi** a due e di gruppo, follow, blocchi e segnalazioni, push.

### Cosa manca

- Una vista **di tutte le live insieme** su una mappa: oggi si apre una
  live alla volta, da una scheda.
- Una live **visibile sulla mappa senza passare da «Share live»** a ogni
  attività: serve una preferenza che resta («Chi può vedermi sulla mappa»).
- Una posizione **approssimata** per gli sconosciuti: oggi chi vede una
  live vede la posizione esatta.
- Il **tifo**: non esiste nulla che arrivi a chi sta facendo l'attività,
  tranne un messaggio in chat.
- La push «è partito»: oggi c'è solo «Remind me» sulle live programmate e
  la push di «Send in MuW».

## Scelte di prodotto dell'utente (una domanda alla volta)

1. **Chi può comparire sulla mappa dal vivo** — «A, sceglie ognuno»
   (2026-12-08): ogni persona decide fra «Nessuno», «Chi mi segue» e
   «Tutti», **spento di partenza**. Chi segue vede la posizione esatta;
   gli sconosciuti vedono un punto approssimato, senza partenza e arrivo.
   Nella proposta c'era anche «i minori non compaiono mai agli
   sconosciuti»: **così com'è non si può garantire**, vedi «Rischi».
2. **Dove sta la mappa nell'app** — «A, nel Feed» (2026-12-08): accanto
   alla fila «Live» del Feed un pulsante «Map» apre la mappa a tutto
   schermo. Nessuna sesta scheda, non in Explore.
3. **Cosa si può mandare come tifo** — «A, solo tifi pronti»
   (2026-12-08): pulsanti fissi (nella domanda, per esempio, «Bravo!»,
   «Forza!», 👏 e 🔥), mandati con un tocco; nessun testo libero. Chi vuole
   scrivere usa la chat. I testi esatti e le traduzioni si approvano a
   parte.
4. **I 16–17 anni e «Tutti»** — «A, conferma 18 anni» (2026-12-08): per
   scegliere «Everyone» bisogna confermare una volta «ho almeno 18 anni»;
   chi non conferma può usare «Followers». È un'autodichiarazione, come
   quella dei 16 anni: il server tiene quando è stata data e rifiuta
   «Everyone» senza. Sostituisce «i minori mai agli sconosciuti» della
   scelta 1.
### Scelte 5–10 (nate come previsioni, poi confermate dall'utente)

Il 2026-12-08 un'altra sessione («Previsione sito») ha inoltrato parole
dell'utente scritte lì: «Vai avanti tutta la notte … di solito io accetto,
vai avanti con una previsione». Le voci 5–10 sono state scritte così, come
proposta dell'agente presa per risposta prevista. Lo stesso giorno
l'utente le ha confermate in questa sessione: la 5 con «A, uscire
insieme», le 6–10 insieme con «Sì, tutte» alla domanda «Confermi le
previsioni 6–10 di TASK-592 così come sono?». Restano da approvare i testi
(11) e la frase della privacy (12).

5. **Cosa vuol dire «invitare»** — **scelta dell'utente**: «A, uscire
   insieme» (2026-12-08; non è più una previsione): invitare una persona a
   uscire insieme. Dalla scheda sulla mappa «Invite» manda in chat una
   proposta di uscita (sport, giorno, ora, ritrovo) con le uscite che MuW
   ha già (TASK-309, TASK-495 C). Solo verso chi si può già scrivere in
   chat, con le regole di oggi (richieste, blocchi). L'invito in MuW di
   chi non ha l'app (B) resta fuori.
6. **Chi può tifare** — «Sì, tutte» (2026-12-08): chiunque vede la
   persona sulla mappa o nella schermata dal vivo. Un tifo per persona
   ogni 5 minuti sulla stessa attività; un bloccato non tifa e non è
   tifato.
7. **Come arriva il tifo** — «Sì, tutte» (2026-12-08): una riga sullo
   schermo dell'attività e una vibrazione breve; a telefono bloccato una
   notifica; sull'Apple Watch un colpetto e la riga (parte F, nativa).
   Niente voce. Al più un avviso ogni 30 secondi: gli altri si sommano
   («Anna and 3 others cheer you on»). «Mute cheers» li spegne per
   quell'attività; in «Settings» un interruttore li spegne sempre.
8. **Il «grazie»** — «Sì, tutte» (2026-12-08): a fine attività una
   riga «5 people cheered you on» con «Say thanks»: un tocco ringrazia
   tutti, ognuno riceve una notifica. Mai da solo.
9. **«Il tuo amico è partito»** — «Sì, tutte» (2026-12-08): una
   campanella sul profilo di chi si segue («Notify me when they go
   live»), **spenta di partenza**, persona per persona. Parte solo se
   quella persona è visibile ai follower (mappa su «Followers» o
   «Everyone», o una live per i follower). Al più una al giorno per
   persona.
10. **Lo sconosciuto sulla mappa** — «Sì, tutte» (2026-12-08): il
    punto sta al centro di una cella di 500 m e si aggiorna ogni minuto;
    non compare nei primi 500 m dalla partenza e sparisce alla fine senza
    mostrare l'arrivo. La scheda mostra nome utente, foto, sport, distanza
    e tempo; niente percorso fatto, passo, battito. Pulsanti: «Cheer» e
    «Profile». Per chi segue: posizione esatta, schermata dal vivo di
    TASK-468, «Message», «Invite».
11. **I testi** — «Sì, approvo» (2026-12-08): la tabella sotto
    («Testi»), inglese e italiano, così com'è.
12. **Il paragrafo della privacy** — «Sì, approvo» (2026-12-08): il testo
    sotto («Privacy»), inglese e italiano, coi 7 giorni per l'elenco di
    chi ha tifato. Le etichette degli store restano da rivedere e le
    cambia l'utente, col suo sì, prima dell'accensione.
13. **Gli schermi della mappa (bozze)** — «Sì, vanno bene»
    (2026-12-08): quattro bozze disegnate, base per la parte D.
    (1) Feed: pulsante «Map» a destra del titolo «Live», sopra la fila.
    (2) Mappa a tutto schermo: chi segui con la foto sulla posizione
    esatta; toccando esce la scheda in basso con nome, sport, distanza e
    tempo e i pulsanti «Cheer», «Follow live», «Invite», «Message»; in
    alto il tasto indietro e un tasto che apre l'impostazione.
    (3) Lo sconosciuto: puntino grigio dentro un cerchio (la cella di
    500 m); scheda con nome utente, sport, distanza, tempo, la riga
    «Approximate position», i quattro tifi pronti e «Profile».
    (4) Impostazione «Who can see me on the Live map»: Nobody ·
    Followers · Everyone a scelta singola, una riga di spiegazione sotto
    ognuna, «I am 18 or older» sotto «Everyone», l'interruttore «Mute
    cheers». **Conseguenza mostrata e accettata con gli schermi**: chi
    sceglie «Followers» o «Everyone» compare ai suoi follower anche nella
    fila «Live» del Feed. **Restano da approvare** i testi nati con le
    bozze: le tre righe di spiegazione, «Approximate position», il titolo
    «Live map», «Follow live», «Message», «Profile» — vedi sotto
    «Testi degli schermi».
    **Stile, richiesta dell'utente subito dopo** (2026-12-08): «rendili
    un pelo più moderni e futuristici stile Apple magari con più colori».
    Bozza 2 mostrata e **approvata: «Sì, questa»** (2026-12-08): stessi quattro schermi e
    stessa disposizione, ma schede e tasti sulla mappa in vetro (il vetro
    di TASK-561), un colore per sport su anelli, zone e etichette (i
    colori vengono dalla tavolozza che l'app ha già: azzurro `sports`,
    verde `food`/`more`, viola `carbs`), anello che pulsa su chi è
    selezionato, distanza e tempo in due riquadri coi numeri grandi, il
    tifo in rosa e i quattro tifi pronti ognuno col suo colore, icone a
    colori nell'impostazione, in alto la capsula «8 live now» (testo
    nuovo, da approvare). Il giallo resta del percorso. **Per la parte
    D**: un colore usato con un ruolo nuovo (sport sulla mappa, tifo)
    chiede un token suo in `tokens.ts` coi test di contrasto, non un
    colore scritto a mano.
14. **Il volo con «Share live at start»** — «Sì, anche sulla mappa»
    (2026-12-10): chi ha scelto «Followers» o «Everyone» e parte in volo
    con «Share live at start» acceso ha già la sua live col link; quella
    live va **anche sulla mappa**, e il link resta com'è. Parte D2.
15. **Gli sconosciuti vedono dove eri 5 minuti fa** — «Sì, approvo»
    (2026-12-10, dato nella sessione «Controllo del codice nuovo (8–10
    dicembre)» alla sua proposta, riportato qui da quella sessione e
    scritto nelle scelte del giorno; l'ora UTC precisa è nel suo
    transcript, circa 05:4x): chi non ti segue vede la cella di dove eri
    **5 minuti fa**, non di adesso; così gli ultimi 5 minuti di
    un'attività, e con loro l'arrivo, non si vedono mai. Chi ti segue
    resta al punto esatto di adesso. Da fare prima dell'accensione
    (condizione G1-1 sotto).
16. **Chi comincia a seguirti durante un'attività** — «Sì, dalla
    prossima» (2026-12-10T21:18:15Z, alla domanda «Chi inizia a seguirti
    durante un'attività vede la posizione esatta solo dalla prossima?»):
    la posizione esatta e la live le vede solo chi ti seguiva **prima**
    che l'attività cominciasse; chi comincia a seguirti mentre sei fuori
    resta uno sconosciuto fino alla tua prossima attività. Nata dalla
    revisione di #2272 (S3): con «Approve followers» spento bastava un
    tocco su «Follow» per avere il punto esatto. Condizione di
    `LIVE_MAP_ON`. **Conferma della conseguenza sull'app di oggi** — «Sì,
    confermo» (2026-12-12T05:33:01Z, alla domanda «Chi inizia a seguirti
    durante un'attività non la vede in Feed, profilo e live pianificata:
    confermi?», dopo il testo: per una live «per chi ti segue» già
    cominciata, chi inizia a seguirti dopo l'inizio non la trova nella
    riga «Live» del Feed né sul profilo, la gara in calendario aperta gli
    risulta non esistente, la vede se gliela mandi e vede la prossima;
    conta il momento in cui il follow è accettato; cambia anche l'app di
    oggi, non solo la mappa). Vale quindi per **tutte** le live per chi
    segue (TASK-468 compresa), non solo per la mappa.
17. **Chi va piano o resta fermo non compare agli sconosciuti** — «Sì,
    va bene» (2026-12-12T02:47:02Z, alla domanda «Chi va piano o resta
    fermo non compare agli sconosciuti sulla mappa: va bene?»): per chi
    non ti segue nessun punto finché il posto mostrato (quello di 5 minuti
    fa) è a meno di 500 m da dove sei adesso, come già per la partenza.
    Così la cella dell'arrivo non si vede nemmeno per gli sport lenti o
    con la registrazione lasciata accesa, e nemmeno una sosta. Prezzo
    detto all'utente e accettato: chi cammina, arrampica, nuota, fa yoga o
    palestra non compare quasi mai agli sconosciuti; chi segue vede
    sempre. È S1 della revisione di #2272. Condizione di `LIVE_MAP_ON`.
18. **Agli sconosciuti niente distanza e niente tempo** — «Toglili del
    tutto» (2026-12-12T03:19:56Z, alla domanda «Agli sconosciuti distanza
    e tempo arrotondati, e mai «in pausa»: va bene?», dove la proposta era
    arrotondarli e l'alternativa «più severa» toglierli): sulla scheda di
    chi non ti segue non ci sono distanza né tempo. Lo stato «in pausa»:
    la domanda lo metteva nella proposta («mai in pausa, resta sempre in
    corso») e l'alternativa era detta più severa, quindi è letto come
    compreso — per uno sconosciuto lo stato è sempre «in corso». È una
    lettura dell'agente, scritta all'utente nella risposta. Chi ti segue
    vede numeri e pausa come prima. È S2 della revisione di #2272.
    Condizione di `LIVE_MAP_ON`.
19. **Una sosta non si vede nemmeno dopo** — «Sì, 5 minuti dopo»
    (2026-12-12T03:51:34Z, alla domanda «Dopo una sosta ricompari agli
    sconosciuti circa 5 minuti più tardi: va bene?», col caso della corsa
    fino a casa di qualcuno lasciata poi in macchina e il prezzo detto):
    per chi non ti segue nessun punto finché il posto di 5 minuti fa è a
    meno di 500 m da dove eri altri 5 minuti prima; un posto si mostra
    solo se ci stavi passando. Prezzo accettato: dopo ogni sosta si
    ricompare agli sconosciuti circa 5 minuti più tardi. È F1 della
    revisione di #2291. Condizione di `LIVE_MAP_ON`.
20. **Ogni sosta di 2 minuti o più nascosta agli sconosciuti** — «Sì,
    nascondile» (2026-12-12T05:39:19Z, risposta data al Coordinatore
    nella sua sessione e riferita da lui), alla domanda
    «Mappa Live: nascondo agli sconosciuti ogni sosta di 2 minuti o
    più?», dopo la spiegazione: oggi chi si ferma meno di 6–8 minuti e
    riparte in fretta può comparire agli sconosciuti vicino alla sosta (a
    piedi un minuto o due, in bici fino a ~4 minuti, in auto fino a
    ~4,5); il rimedio nasconde ogni sosta di 2 minuti o più; prezzo: chi
    va sotto i 6 km/h per un minuto (per esempio tornanti in salita)
    sparisce agli sconosciuti per un minuto o due; chi ti segue vede
    sempre tutto. Regola: per chi non ti segue nessun punto se il posto di
    un minuto prima o di un minuto dopo quello di 5 minuti fa è entro
    100 m da esso (`earlier` resta). È S1b della revisione di #2291: PR
    piccola da main dopo #2291. Condizione di `LIVE_MAP_ON`, con N1.
    (Le scelte 21 e 22 sono scritte in «Avanzamento».)
23. **Chi vede l'uscita di «Invite»** — «no tutti i followers»
    (2026-12-21T23:05Z), alla domanda: l'uscita proposta da «Invite»
    (parte E4) la vedono solo tu e gli invitati, oppure è un'uscita
    normale per i follower col suo link in chat? Scelta: **un'uscita
    normale con visibilità «Followers»** (quella che MuW ha già,
    TASK-309), che arriva in chat alla persona invitata; niente
    visibilità nuova «solo gli invitati». Precisa la scelta 5.
24. **L'uscita di «Invite» è senza percorso** — «si va bene»
    (2026-12-22T20:47Z), alla proposta: come le uscite dei gruppi, con
    sport, giorno e ora, punto di ritrovo sulla mappa e una meta
    facoltativa a parole. Chi vuole un percorso preciso usa la corsa di
    gruppo che c'è già (TASK-309), da un percorso disegnato. Oggi il
    server accetta un'uscita senza percorso solo dentro un gruppo
    (`GroupOutingRequest.group_id`): E4 ha quindi una parte sul server.
25. **Chi è invitato vede sempre l'uscita** — «Sì, la vede sempre»
    (2026-12-22T21:10Z), alla domanda: chi inviti vede sempre l'uscita,
    anche se non ti segue? Precisa la scelta 23: l'uscita la vedono i
    follower e in più la persona invitata. In chat arriva una scheda da
    toccare, come per una live: oggi un'uscita non ha un link.
26. **«Invite» solo con chi ha già una chat aperta** — «Sì, solo chat
    aperta» (2026-12-22T21:13Z), alla domanda: «Invita» compare solo con
    chi hai già una chat aperta? È lo stato `open` di «Messages»
    (API.md): l'altro segue chi scrive, o ha accettato, risposto o
    scritto per primo. Con gli altri «Invite» non si vede e resta
    «Message», dove c'è già. Le regole della chat non cambiano.
27. **«Not going» toglie l'uscita dal Feed di chi è invitato** — «Sì,
    sparisce» (2026-12-22T22:40Z), alla domanda: chi è invitato e tocca «Not going» non
    vede più l'uscita nel suo Feed? Detto con la domanda: l'invito resta
    nella chat, così può ripensarci. Quindi l'uscita si apre ancora dalla
    scheda (scelta 25) e «I'm going» la rimette nel Feed.
28. **«Nobody» durante un'attività toglie anche dal Feed** — «Sì, anche
    dal Feed» (2026-12-25T04:26Z circa), alla domanda: scegliendo
    «Nobody» durante un'attività vuoi sparire anche dal Feed o solo dalla
    mappa? Detto con la domanda: si ferma la live che la mappa ha avviato
    da sola; una avviata a mano con «Share live» resta com'è.
29. **L'elenco di chi è sulla mappa, per tutti** — «Sì, va bene»
    (2026-12-25T07:12Z circa), alla domanda: l'elenco che si apre toccando
    «4 dal vivo ora» va bene per tutti, o solo con VoiceOver? Senza testi,
    bottoni o dati nuovi; prima chi segui; per gli altri solo «Approximate
    position», mai distanza né tempo (scelta 18). Disegno sotto, a G1-7b.
30. **Una live programmata al posto di quella accesa: due frasi** — «Sì,
    tutte e due» (2026-12-26T21:14Z), alla domanda: vanno bene le due frasi
    per quando avvii una live programmata sopra un'altra già accesa?
    Approvate nelle cinque lingue, scritte in #2501.
    - Nella domanda «Start live “{title}”?»: en «This stops the live you're
      sharing now.» · it «Così si ferma la live che stai condividendo
      adesso.» · de «Damit endet das Live, das du gerade teilst.» · fr «Cela
      arrête le live que tu partages en ce moment.» · es «Esto detiene el
      directo que estás compartiendo ahora.»
    - Se quella programmata non parte: en «The planned live didn't start. The
      one you're sharing now goes on.» · it «La live programmata non è
      partita. Quella che stai condividendo adesso va avanti.» · de «Das
      geplante Live ist nicht gestartet. Das Live, das du gerade teilst,
      läuft weiter.» · fr «Le live programmé n'a pas démarré. Celui que tu
      partages en ce moment continue.» · es «El directo programado no ha
      empezado. El que estás compartiendo ahora continúa.»

### Gli orari dei turni dell'utente (UTC)

Dalla trascrizione di questa sessione (`ae695357-4feb-4720-9ad0-71b1c817f6a1`).
Le date scritte in questo file sono quelle locali del Mac (UTC+7): le
risposte del «2026-12-08» sono della sera del 2026-12-07 in UTC.

| UTC | Turno dell'utente |
|---|---|
| 2026-12-07 16:54:00 | la richiesta («una sezione tipo un nuovo social network …») |
| 2026-12-07 17:03:34 | scelta 1: «A, sceglie ognuno» |
| 2026-12-07 17:04:53 | scelta 2: «A, nel Feed» |
| 2026-12-07 17:08:27 | scelta 3: «A, solo tifi pronti» |
| 2026-12-07 17:09:54 | scelta 4: «A, conferma 18 anni» |
| 2026-12-07 17:13:10 | scelta 5: «A, uscire insieme» |
| 2026-12-07 17:13:52 | scelte 6–10: «Sì, tutte» |
| 2026-12-07 17:22:13 | i testi en/it: «Sì, approvo» |
| 2026-12-07 17:24:20 | il paragrafo della privacy «Live map»: «Sì, approvo» |
| 2026-12-08 15:37:09 | scelta 13, le bozze degli schermi: «Sì, vanno bene» |
| 2026-12-08 15:37:41 | lo stile: «rendili un pelo più moderni e futuristici stile apple magari con più colori» |
| 2026-12-08 15:40:48 | la bozza 2 (vetro, un colore per sport): «Sì, questa» |
| 2026-12-08 15:41:53 | i cinque testi nuovi degli schermi: «Sì, approvo» |
| 2026-12-08 15:44:10 | il via alla parte B: «Vai avanti con la parte del tifo» |
| 2026-12-08 18:09:57 | i testi delle notifiche del tifo (en/it/de/fr/es): «Sì, approvo» |
| 2026-12-10 04:43:20 | i testi della notifica «ha iniziato» (en/it/de/fr/es, riga di riserva, due punti nell'inglese): «Sì, approvo» |
| 2026-12-10 05:23:19 | scelta 14, il volo con «Share live at start»: «Sì, anche sulla mappa» |
| 2026-12-10 05:43:29 | i testi degli schermi in de/fr/es e il testo nuovo «{count}+ live now»: «Sì, approvo» |

## Proposta

### Come funziona (per l'utente)

- In «Settings» (e la prima volta che si apre la mappa) «Who can see me on
  the Live map»: Nobody · Followers · Everyone. Parte da «Nobody».
- Con «Followers» o «Everyone», ogni attività registrata col GPS compare
  sulla mappa finché dura; a fine attività il punto sparisce e i punti si
  cancellano come oggi. Un'attività si può sempre tenere fuori dalla mappa.
- Nel Feed, accanto alla fila «Live», «Map»: la mappa a tutto schermo coi
  punti di chi si segue (posizione esatta) e, più tenui, quelli di chi ha
  scelto «Everyone» (posizione approssimata).
- Il tocco su un punto apre la scheda; da lì la schermata dal vivo di
  TASK-468 (per chi ne ha il diritto), il messaggio, il tifo.

### La tecnica (proposta, da decidere in ADR-0456)

- **L'approssimazione la fa il server**: a chi non segue non arriva mai la
  coordinata esatta, né il percorso fatto. Il telefono non riceve dati che
  poi nasconde.
- La mappa chiede le live **dentro il riquadro visibile**, con un tetto di
  punti e raggruppamento a zoom basso; aggiornamento a intervalli, come la
  schermata dal vivo (nessuna connessione sempre aperta in più).
- Blocchi e «nascosti» valgono nei due versi, come in TASK-468: `404`, mai
  `403`.
- Un interruttore dell'app **spento di partenza** (`LIVE_MAP_ON`): il
  codice entra in `main` senza comparire, si accende col sì dell'utente
  dopo privacy online ed etichette aggiornate.
- Server prima dell'app, come per TASK-468.

### Le parti (una PR ciascuna; liste previste, da mandare al Coordinatore prima del codice)

I file nuovi sono preferiti a quelli esistenti (un file nuovo non ha
padroni). I nomi vengono da `main` al 2026-12-08 (`9b7f2531`), letti per
nome e non riga per riga: ogni lista si rilegge sul codice prima di
mandarla.

- **A — Server, la preferenza e la mappa** (lista riletta sul codice di
  `main` `14ed39da` il 2026-12-08, mandata al Coordinatore).

  **Come.** Due tabelle nuove, nessuna colonna su `users` né su
  `live_shares`: `live_map_prefs` (una riga per persona: `audience`
  `nobody` / `followers` / `everyone`, `adult_confirmed_at`) e
  `live_map_shares` (la live che sta sulla mappa; FK su `live_shares` con
  `ON DELETE CASCADE`, così sparisce con la live). La live della mappa è
  una `live_share` normale, senza link, che l'app apre all'avvio
  dell'attività (parte D) con `audience_feed = 'followers'`: chi segue
  apre la schermata dal vivo con la regola di oggi (`MAY_SEE_SQL`) e
  **`live_shares.py` non si tocca**. Agli sconosciuti risponde solo
  `GET /live-map`, col centro della cella.

  **Endpoint** (tutti con l'account): `GET` e `PUT /me/live-map` (la
  preferenza; `everyone` senza conferma è rifiutato), `PUT` e `DELETE
  /me/live-shares/{id}/map`, `GET /live-map?south=&west=&north=&east=`
  (tetto di punti, limite di richieste per persona).

  ```
  services/api/shaperoute_api/live_map.py            (nuovo: tabelle, regole, endpoint, install_live_map)
  services/api/migrations/NNNN_live_map.sql          (nuovo; numero dal Coordinatore)
  services/api/tests/test_live_map.py                (nuovo)
  packages/shared-types/src/liveMap.ts               (nuovo)
  packages/shared-types/test/liveMap.test.ts         (nuovo)
  packages/shared-types/fixtures/live-map-*.json     (nuovi)
  packages/shared-types/src/index.ts                 (una riga di export)
  services/api/shaperoute_api/app.py                 (due righe: import e install_live_map; a turno)
  services/api/shaperoute_api/data_copy.py           (le due tabelle nel registro della copia dei dati; TASK-574)
  deploy/backup.sh                                   (--exclude-table-data=live_map_shares; file del Coordinatore)
  docs/API.md, docs/DATABASE.md
  ```

  **Occupati, non toccati da A**: `services/api/shaperoute_api/live_shares.py`
  e `site/live/**` (TASK-597, il controllo di sicurezza sul link dal
  vivo). A legge `live_shares` e `live_share_points` solo in SQL e importa
  `apart_sql` e `follows_sql` (`follows.py`).

  **Conseguenza da mostrare all'utente**: con la preferenza accesa, chi
  segue vede l'attività anche nella fila «Live» del Feed (stessa regola
  dei follower).

- **B — Server, il tifo e il «grazie»**. Mandare un tifo a una live,
  limiti, blocchi, push a chi fa l'attività; il «grazie» a fine.

  ```
  services/api/shaperoute_api/live_cheers.py         (nuovo)
  services/api/migrations/NNNN_live_cheers.sql       (nuovo)
  services/api/tests/test_live_cheers.py             (nuovo)
  packages/shared-types/src/liveCheer.ts             (nuovo, con test e fixture)
  services/api/shaperoute_api/push.py                (due push nuove; TASK-495 E e TASK-567 toccano le push)
  services/api/shaperoute_api/notification_list.py   (se il tifo entra nell'elenco delle notifiche)
  services/api/shaperoute_api/app.py                 (a turno)
  docs/API.md, docs/DATABASE.md
  ```

- **C — Server, «è partito»**. La campanella per persona e la push ai
  follower che l'hanno accesa.

  ```
  services/api/shaperoute_api/live_bells.py          (nuovo)
  services/api/migrations/NNNN_live_bells.sql        (nuovo)
  services/api/tests/test_live_bells.py              (nuovo)
  services/api/shaperoute_api/push.py, app.py        (a turno)
  ```

- **D — App, la mappa**. Il pulsante «Map» accanto alla fila «Live», la
  mappa, la scheda, la preferenza e la conferma dei 18 anni.

  ```
  apps/mobile/src/liveMap/**                         (nuovo: schermata, pagina MapLibre, scheda, api, test)
  apps/mobile/src/settings/LiveMapSetting.tsx        (nuovo)
  apps/mobile/src/liveShare/LivesRow.tsx             (il pulsante «Map»)
  apps/mobile/src/screens/FeedScreen.tsx             (aprire la mappa)
  apps/mobile/App.tsx                                (a turno, dal Coordinatore)
  apps/mobile/src/i18n/{it,de,fr,es}.ts              (in fondo alle tabelle)
  docs/UI.md
  ```

- **E — App, il tifo**. I pulsanti nella scheda e nella schermata dal
  vivo, l'arrivo durante l'attività, «Mute cheers», il «grazie» a fine, la
  campanella sul profilo.

  ```
  apps/mobile/src/cheers/**                          (nuovo)
  apps/mobile/src/liveShare/LiveViewScreen.tsx       (i pulsanti del tifo)
  apps/mobile/src/screens/RunDashboard.tsx           (la riga del tifo durante l'attività; da rileggere)
  apps/mobile/src/notifications/notificationTap.ts, openTarget.ts   (di TASK-574 C2, #2183, fino al merge)
  apps/mobile/src/settings/NotificationsSetting.tsx  (l'interruttore del tifo)
  apps/mobile/src/i18n/{it,de,fr,es}.ts
  docs/UI.md
  ```

- **F — Orologio** (nativo, cambia l'impronta iOS): il colpetto e la riga
  del tifo sull'Apple Watch. `apps/mobile/targets/watch/**`,
  `apps/mobile/src/watch/**`: oggi di TASK-585/586/587. Bozza fino al
  prossimo taglio nativo.
- **G — Privacy e accensione**. `apps/mobile/src/about/content/{en,it,de,es,fr}.ts`,
  `site/privacy/**` (rigenerato), i loro test; a turno dal Coordinatore.
  Poi le etichette degli store (l'utente) e l'interruttore `LIVE_MAP_ON`.

**Ordine**: A → D (la mappa senza tifo si può già provare), poi B → E, C
con E, F al taglio nativo, G prima dell'accensione. Server prima dell'app;
ogni passo sul server e ogni OTA col sì dell'utente, dal Coordinatore.

### Criteri di accettazione (da coprire coi test, parti A e B)

- [ ] Con `nobody` la persona non compare a nessuno, nemmeno a chi la segue.
- [ ] A chi non segue non arriva mai la coordinata esatta né il percorso:
      solo il centro della cella, e nulla nei primi 500 m.
- [ ] `everyone` è rifiutato senza la conferma dei 18 anni.
- [ ] Bloccati e nascosti non si vedono nei due versi: `404`, mai `403`.
- [ ] Un follow tolto a metà attività toglie la posizione esatta.
- [ ] A fine attività il punto sparisce e i punti si cancellano come oggi.
- [ ] Un tifo oltre il limite è rifiutato; un bloccato non tifa.
- [ ] Nessuna coordinata nei log.

### Testi — **approvati dall'utente il 2026-12-08** («Sì, approvo»)

In inglese nell'app, qui con l'italiano; de/fr/es nelle parti D ed E.

| en | it |
|---|---|
| Map | Mappa |
| Who can see me on the Live map | Chi può vedermi sulla mappa Live |
| Nobody · Followers · Everyone | Nessuno · Chi mi segue · Tutti |
| ~~Followers see where you are while you are active.~~ (sostituita il 2026-12-08, vedi «Testi degli schermi») | ~~Chi ti segue vede dove sei mentre fai sport.~~ |
| Everyone else sees an approximate dot, never your start or finish. | Gli altri vedono un punto approssimato, mai la partenza né l'arrivo. |
| I am 18 or older | Ho almeno 18 anni |
| Nobody is out right now | Nessuno è fuori in questo momento |
| Cheer | Tifa |
| Bravo! · Go! · 👏 · 🔥 | Bravo! · Forza! · 👏 · 🔥 |
| {name} cheers you on: {cheer} | {name} fa il tifo per te: {cheer} |
| {name} and {count} others cheer you on | {name} e altri {count} fanno il tifo per te |
| Mute cheers | Silenzia il tifo |
| {count} people cheered you on | {count} persone hanno fatto il tifo per te |
| Say thanks | Ringrazia |
| {name} says thanks for the cheer | {name} ti ringrazia per il tifo |
| Notify me when they go live | Avvisami quando parte |
| {name} started {sport} | {name} ha iniziato: {sport} |
| Invite | Invita |

### Testi degli schermi — **approvati dall'utente il 2026-12-08** («Sì, approvo»)

Nati con le bozze degli schermi (scelta 13). Riletti sull'app
(`apps/mobile/src/i18n/it.ts`, main `9c4481ba`): cinque esistono già e si
riusano così come sono, senza chiedere — «Watch live» / «Guarda dal
vivo» (al posto di «Follow live» delle bozze), «Message» / «Messaggio»,
«Profile» / «Profilo», «Distance» / «Distanza», «Time» / «Tempo». La riga
di «Everyone» resta quella approvata sopra. Nuovi, approvati così come
sono (la riga di «Followers» qui sotto **sostituisce** quella della
tabella sopra); de/fr/es nella parte D:

| en | it | Dove |
|---|---|---|
| Live map | Mappa Live | titolo dello schermo e dell'impostazione |
| You are not on the map. | Non sei sulla mappa. | sotto «Nobody» |
| Followers see where you are while you are active, on the map and in their Feed. | Chi ti segue vede dove sei mentre fai sport, sulla mappa e nel suo Feed. | sotto «Followers»: **cambia** la riga già approvata, aggiunge il Feed |
| Approximate position | Posizione approssimata | scheda di uno sconosciuto |
| {count} live now | {count} dal vivo ora | capsula in alto sulla mappa |

**In tedesco, francese e spagnolo, e un testo nuovo — approvati
dall'utente il 2026-12-10** («Sì, approvo», 05:43:29 UTC), mostrati con
gli schermi della parte D2:

| en | de | fr | es |
|---|---|---|---|
| Live map | Live-Karte | Carte en direct | Mapa en directo |
| Who can see me on the Live map | Wer mich auf der Live-Karte sehen kann | Qui peut me voir sur la carte en direct | Quién puede verme en el mapa en directo |
| Nobody | Niemand | Personne | Nadie |
| Followers | Follower | Abonnés | Seguidores |
| You are not on the map. | Du bist nicht auf der Karte. | Tu n'es pas sur la carte. | No estás en el mapa. |
| Followers see where you are while you are active, on the map and in their Feed. | Deine Follower sehen, wo du bist, solange du aktiv bist: auf der Karte und in ihrem Feed. | Tes abonnés voient où tu es pendant ton activité, sur la carte et dans leur fil. | Tus seguidores ven dónde estás mientras haces deporte, en el mapa y en su feed. |
| Everyone else sees an approximate dot, never your start or finish. | Alle anderen sehen einen ungefähren Punkt, nie deinen Start oder dein Ziel. | Les autres voient un point approximatif, jamais ton départ ni ton arrivée. | Los demás ven un punto aproximado, nunca tu salida ni tu llegada. |
| I am 18 or older | Ich bin 18 oder älter | J'ai 18 ans ou plus | Tengo 18 años o más |
| Nobody is out right now | Gerade ist niemand unterwegs | Personne n'est dehors en ce moment | Nadie está fuera ahora mismo |
| Approximate position | Ungefähre Position | Position approximative | Posición aproximada |
| {count} live now | {count} jetzt live | {count} en direct maintenant | {count} en directo ahora |
| {count}+ live now (nuovo; it «{count}+ dal vivo ora») | {count}+ jetzt live | {count}+ en direct maintenant | {count}+ en directo ahora |

«{count}+ live now» è la capsula quando il server ha più persone di
quante ne manda. Senza rete la capsula riusa «No connection. Try again
when you are online.», che l'app ha già. «Followers» della mappa ha una
chiave sua (`Followers@@live map`): in italiano è «Chi mi segue», non
«Follower».

### Cosa tocca di condiviso (dal Coordinatore, 2026-12-08)

- `App.tsx`, le tabelle `i18n`, `notifications/`, i file della privacy
  (app e sito), il target dell'orologio.
- `notifications/` e `ProfileLayer` sono di TASK-574 C2 (#2183) fino al
  merge; l'orologio è di TASK-585/586/587; TASK-495 E (chat di gruppo) e
  TASK-567 toccano le push.

### Privacy

- È la prima volta che MuW mostra la posizione dal vivo di una persona **a
  chi non ha scelto lei, uno per uno**: va detto chiaro dove si accende, con
  cosa vede un follower e cosa vede uno sconosciuto.
- Riga per la privacy dell'app e del sito (sezione «Sharing live»): con
  «Followers» chi ti segue vede sulla mappa dove sei mentre fai sport; con
  «Everyone» anche gli altri vedono un punto approssimato, senza partenza
  né arrivo; si spegne quando vuoi e i punti si cancellano a fine attività.
  «Everyone» chiede di confermare di avere almeno 18 anni: MuW tiene
  quando l'hai confermato, non verifica l'età. Chi ti vede può mandarti un
  tifo; MuW tiene chi ha tifato fino al «grazie», poi lo cancella coi
  punti (durata da fissare nell'ADR).
- **Testo approvato dall'utente il 2026-12-08** («Sì, approvo», coi 7
  giorni per l'elenco di chi ha tifato), un paragrafo nuovo «Live map» nella sezione «Sharing live»:

  > **Live map.** It is off until you turn it on in «Who can see me on the
  > Live map». With «Followers», the people who follow you see on a map
  > where you are while you record an activity, with your sport, distance
  > and time. With «Everyone», other people also see you, but only as an
  > approximate dot (within about 500 m) that never shows your start or
  > finish, with your username, photo, sport, distance and time. To choose
  > «Everyone» you confirm that you are 18 or older: MuW keeps the day you
  > confirmed and does not check your age. You can turn it off at any
  > time; the positions are deleted when the activity ends. People who see
  > you can send you a cheer. MuW keeps who cheered you for 7 days, so you
  > can thank them, then deletes it. A follower who turned on the bell on
  > your profile gets a notification when you start.

  > **Mappa Live.** È spenta finché non la accendi in «Chi può vedermi
  > sulla mappa Live». Con «Chi mi segue», chi ti segue vede su una mappa
  > dove sei mentre registri un'attività, con sport, distanza e tempo. Con
  > «Tutti» ti vedono anche gli altri, ma solo come un punto approssimato
  > (entro circa 500 m) che non mostra mai la partenza né l'arrivo, con
  > nome utente, foto, sport, distanza e tempo. Per scegliere «Tutti»
  > confermi di avere almeno 18 anni: MuW tiene il giorno della conferma e
  > non verifica la tua età. Puoi spegnerla quando vuoi; le posizioni si
  > cancellano a fine attività. Chi ti vede può mandarti un tifo. MuW tiene
  > chi ha tifato per te per 7 giorni, così puoi ringraziare, poi lo
  > cancella. Chi ti segue e ha acceso la campanella sul tuo profilo riceve
  > una notifica quando parti.
- **App Privacy / Data safety**: «Precise Location» è già dichiarata; da
  rivedere col Coordinatore se la posizione mostrata ad altri utenti senza
  un invio a persone scelte cambia la riga «condivisa» di Google
  (`DEPLOY.md` G.7). Le etichette le aggiorna l'utente, col suo sì, prima
  dell'accensione.

## Rischi

- **Sicurezza delle persone**: una posizione dal vivo vista da sconosciuti
  si presta a molestie. Per questo: spento di partenza, approssimazione
  fatta dal server, niente partenza e arrivo, blocchi nei due versi,
  segnalazione dalla scheda.
- **I minori**: MuW chiede solo la conferma dei 16 anni e non conosce
  l'età. «I minori mai agli sconosciuti» non si può quindi garantire: chi
  ha 16 o 17 anni non si distingue dagli altri. Deciso con la scelta 4:
  una conferma «ho almeno 18 anni» per scegliere «Everyone». Non verifica
  nulla: va detto così anche nella privacy.
- **Mappa vuota**: con poche persone attive nello stesso momento la mappa
  sembra deserta; gli amici vanno in primo piano e la mappa deve reggere
  anche con zero punti.
- **Tifo molesto**: tanti tifi, o tifi da sconosciuti, a chi sta correndo.
  Limiti per persona e per minuto, spegnimento con un tocco.
- **Carico**: la mappa non deve chiedere tutte le live del mondo; riquadro,
  tetto e intervallo.

## File toccati

Parte 0:

```
docs/tasks/TASK-592.md   (nuovo)
docs/DECISIONS.md        (ADR-0456: voce e riga dell'indice)
docs/STATUS.md           (la voce del task)
docs/INDEX.md            (una riga)
```

Le liste delle parti A–G sono sopra («Le parti»): ognuna si rilegge sul
codice e va al Coordinatore prima del codice.

## Fuori scope

- La fila «Live» del Feed e le sue regole (TASK-468, scelta 7).
- Il link web di TASK-424.
- Le uscite e la chat di gruppo (TASK-495, TASK-309).
- Classifiche, sfide, segmenti.
- Qualunque codice, migrazione o prova in questa parte.

### Testi delle notifiche del tifo — **approvati dall'utente il 2026-12-08** («Sì, approvo», 18:09:57 UTC)

Parte B (`push.py`, PR #2228). Mostrati in una domanda sola, nelle cinque
lingue, con la forma per «un solo altro» (nuova: evita «1 others» /
«altri 1»). Solo push: il tifo e il grazie non entrano nella campanella
né nelle email.

| Cosa | en | it | de | fr | es |
|---|---|---|---|---|---|
| Un tifo (`live_cheer`) | {name} cheers you on: {cheer} | {name} fa il tifo per te: {cheer} | {name} feuert dich an: {cheer} | {name} t'encourage : {cheer} | {name} te anima: {cheer} |
| Più tifi (`live_cheer_many`) | {name} and {n} others cheer you on | {name} e altri {n} fanno il tifo per te | {name} und {n} weitere feuern dich an | {name} et {n} autres t'encouragent | {name} y {n} más te animan |
| Un solo altro (`live_cheer_many_one`) | {name} and 1 other cheer you on | {name} e un'altra persona fanno il tifo per te | {name} und 1 weitere Person feuern dich an | {name} et 1 autre personne t'encouragent | {name} y 1 persona más te animan |
| Il grazie (`live_cheer_thanks`) | {name} says thanks for the cheer | {name} ti ringrazia per il tifo | {name} bedankt sich fürs Anfeuern | {name} te remercie pour tes encouragements | {name} te da las gracias por los ánimos |

Le parole del tifo dentro `{cheer}`: «Bravo!» (es «¡Bravo!», fr
«Bravo !»); «Go!» / «Forza!» / «Los!» / «Allez !» / «¡Vamos!»; 👏; 🔥.

### Testi della parte E (il tifo nell'app) — **approvati dall'utente il 2026-12-20** («Sì, approvo», 22:10 UTC)

Mostrati in una domanda sola, nelle cinque lingue. Le righe segnate (già)
erano approvate in en/it il 2026-12-08; qui si aggiungono de/fr/es. La
riga del tifo durante l'attività riusa i testi delle push (sopra, già
approvati nelle cinque lingue).

| en | it | de | fr | es |
|---|---|---|---|---|
| Cheer | Tifa (già) | Anfeuern | Encourager | Animar |
| Cheer sent | Tifo inviato | Anfeuerung gesendet | Encouragement envoyé | Ánimo enviado |
| You can cheer again in {minutes} min | Puoi rifare il tifo tra {minutes} min | In {minutes} Min. kannst du wieder anfeuern | Tu pourras encourager à nouveau dans {minutes} min | Podrás volver a animar en {minutes} min |
| Mute cheers | Silenzia il tifo (già) | Anfeuern stummschalten | Couper les encouragements | Silenciar ánimos |
| Unmute cheers | Riattiva il tifo | Anfeuern wieder einschalten | Réactiver les encouragements | Reactivar ánimos |
| {count} people cheered you on | {count} persone hanno fatto il tifo per te (già) | {count} Personen haben dich angefeuert | {count} personnes t'ont envoyé des encouragements | {count} personas te han animado |
| 1 person cheered you on | Una persona ha fatto il tifo per te | 1 Person hat dich angefeuert | 1 personne t'a envoyé des encouragements | 1 persona te ha animado |
| Say thanks | Ringrazia (già) | Danke sagen | Dire merci | Dar las gracias |
| Thanks sent | Ringraziamento inviato | Dank gesendet | Merci envoyé | Agradecimiento enviado |
| Notify me when they go live | Avvisami quando parte (già) | Benachrichtige mich, wenn die Person live geht | Me prévenir quand la personne est en direct | Avisarme cuando empiece en directo |
| No alerts while you are active. At the end you see how many cheered you on. | Niente avvisi mentre fai sport. A fine attività vedi quanti hanno fatto il tifo per te. | Keine Hinweise, während du aktiv bist. Am Ende siehst du, wie viele dich angefeuert haben. | Aucune alerte pendant ton activité. À la fin, tu vois combien de personnes t'ont encouragé. | Sin avisos mientras haces deporte. Al final ves cuántas personas te han animado. |

L'ultima riga sta sotto l'interruttore «Mute cheers» della mappa Live.
Parte E in quattro PR: E1 il tifo da chi guarda (scheda della mappa,
schermata dal vivo; «Watch live» non più tagliato in italiano, visto nella
demo del 2026-12-18), E2 chi fa sport (riga, vibrazione, «Mute cheers»,
«Say thanks»), E3 la campanella sul profilo, E4 «Invite» a parte.

### Testi della notifica «ha iniziato» — **approvati dall'utente il 2026-12-10** («Sì, approvo», 04:43:20 UTC)

Parte C (`push.py`, PR #2245). Mostrati in una domanda sola. `{sport}` è lo
sport come lo chiama l'app nelle cinque lingue (`sport_words.py`, copiato
dalle tabelle dell'app: «Run» / «Corsa» / «Lauf» / «Course» / «Carrera»).
L'inglese **cambia** rispetto alla tabella dei testi del 2026-12-08: prende
i due punti come l'italiano, perché i nomi degli sport dell'app sono
sostantivi («luca started Run» si legge male). La riga di riserva è nuova:
vale per uno sport di cui il server non ha il nome.

| | Con lo sport (`live_started`) | Senza il nome dello sport (`live_started_plain`) |
|---|---|---|
| en | {name} started: {sport} | {name} started an activity |
| it | {name} ha iniziato: {sport} | {name} ha iniziato un'attività |
| de | {name} ist gestartet: {sport} | {name} hat eine Aktivität gestartet |
| fr | {name} a commencé : {sport} | {name} a commencé une activité |
| es | {name} ha empezado: {sport} | {name} ha empezado una actividad |

## Avanzamento

- 2026-12-08: numeri dal Coordinatore; scelte 1–4 prese dall'utente;
  scelta 5 chiesta. Poi, sulle parole dell'utente inoltrate da un'altra
  sessione, voci 5–12 scritte come previsioni dell'agente, con parti, file
  previsti, criteri e testi in bozza. La 5 confermata dall'utente lo stesso
  giorno («A, uscire insieme»), le 6–10 con «Sì, tutte». Testi e paragrafo della
  privacy approvati («Sì, approvo»): la parte 0 non ha più domande aperte.
  ADR-0456, voce in `STATUS.md` e riga in `INDEX.md` scritti; branch e
  commit mandati al Coordinatore per il lotto di documenti.
- 2026-12-08: orari UTC dei turni dell'utente e lista della parte A
  riletta sul codice, mandata al Coordinatore (fork 6) con la richiesta
  del numero di migrazione. Incrocio nuovo: TASK-597 su `live_shares.py`
  e `site/live/**`.
- 2026-12-08 (sera): parte A scritta, PR #2211 (migrazione 0113,
  `live_map.py`, 28 test, tipi condivisi, dietro `LIVE_MAP_ON`); un test
  dell'app rosso (`fixtureContract.test.ts`: i fixture `live-map` e
  `live-map-pref` non li legge ancora nessuno) chiuso con due voci in
  `NOT_READ_BY_THE_APP`, 15° file approvato dal Coordinatore — **escono
  nella parte D**, quando un test dell'app legge i due fixture. Bozze
  degli schermi mostrate all'utente e approvate (scelta 13).
- 2026-12-08: parte A in main (#2211, merge `2949b395`, 15:57 UTC).
- 2026-12-08: parte B scritta, PR #2228 (`f9c4b6b1`, 19 file della lista
  approvata dal Coordinatore): migrazione `0117_live_cheers.sql`,
  `live_cheers.py`, 21 test, tipi condivisi `liveCheer.ts`, tre tipi di
  push. Il tifo va a una **persona** (`POST /users/{public_id}/live-cheers`),
  non a una live: uno sconosciuto non riceve mai l'id della live. Scelte
  tecniche dell'agente, dette all'utente: «Mute cheers» = niente push e
  niente righe, ma il tifo si conta lo stesso; tifo e grazie solo push (la
  campanella tiene 90 giorni, il tifo 7); pulizia dei 7 giorni fatta dalle
  richieste al modulo, al più ogni 10 minuti, senza thread; avvisi al
  telefono al più uno ogni 30 secondi per attività, tenuti in memoria. In
  `fixtureContract.test.ts` tre voci `live-cheer*` in `NOT_READ_BY_THE_APP`:
  **escono nella parte E**. Testi delle push approvati dall'utente (tabella
  sopra); CI verde; «#2228 pronta» mandato al Coordinatore, che unisce.
- 2026-12-08: parte B in main (#2228, merge `285b4cee`, 19:00 UTC).
- 2026-12-08 / 12-10: parte C scritta, PR #2245 (15 file della lista
  approvata dal Coordinatore): migrazione `0118_live_bells.sql`,
  `live_bells.py`, `sport_words.py`, 18 test, tipi condivisi `liveBell.ts`,
  push `live_started`. `GET` / `PUT` / `DELETE /users/{public_id}/live-bell`,
  solo su chi si segue. Scelte tecniche dell'agente, dette all'utente:
  l'avviso parte da **un giro ogni 30 secondi** che legge le live cominciate
  negli ultimi 10 minuti, così `live_shares.py` (TASK-597) non si tocca;
  chi può essere avvisato si richiede all'invio (follow accettato, nessun
  blocco); «una al giorno» con una riga presa in una sola istruzione, mai
  due volte con due processi; solo push, fuori dalla campanella dell'app e
  dall'email; chi ha chiesto «Remind me» di una live programmata non è
  avvisato due volte; la campanella rimasta dopo la fine del follow si
  cancella. In `fixtureContract.test.ts` la voce `live-bell` in
  `NOT_READ_BY_THE_APP`: **esce nella parte E**. Testi approvati
  dall'utente (tabella sopra); «#2245 pronta» mandato al Coordinatore, che
  unisce.
- **Passi sul server** (del Coordinatore, col sì dell'utente): 0113 fatta
  col passo 49 (2026-12-08); 0117 fatta col passo 50 (2026-12-10 05:07
  UTC, server a `b0ecb2c8`, tabelle del tifo vuote); 0118 col passo 51,
  dopo la #2245. Tutto dietro `LIVE_MAP_ON` spento.
- 2026-12-10: **parte D in due PR** (via del Coordinatore, fork 6).
  **D1 = PR #2257, bozza** (`feat/TASK-592-d1-live-map-client`): solo file
  nuovi in `apps/mobile/src/liveMap/` — `liveMapOn.ts` (`LIVE_MAP_ON =
  false`), `liveMapApi.ts`, `useLiveMap.ts`, `liveMapPage.ts`,
  `sportColour.ts`, `useLiveMapAtStart.ts`, con le prove — più
  `api/fixtureContract.test.ts` (escono `live-map` e `live-map-pref`).
  Nessun file dell'app li importa, nessun testo. Scelte tecniche
  dell'agente:
  - da spento non si chiede nulla al server e niente parte da solo;
  - **la partenza automatica**: a fine conto alla rovescia l'app legge la
    scelta dal server (mai tenuta sul telefono); non letta, «Nobody» o
    «Everyone» senza i 18 anni → non apre nulla; altrimenti apre una live
    senza link per i follower e la mette sulla mappa; se la mappa non la
    prende (rete dopo due tentativi, o il server dice no) **la live viene
    fermata subito**; una live già accesa resta com'è (anche quella di
    «Share live at start» di un volo, che così non va sulla mappa: da
    rivedere in D2/E);
  - il giro della mappa usa `LIVE_MAP_VIEW_EVERY_S` (30 s) del contratto;
    una mappa che si muove chiede al più ogni 2,5 s; dopo due richieste
    fallite di fila i punti spariscono; niente su disco, niente nei log;
  - **la zona di chi non si segue** è disegnata fino all'angolo della
    cella di 500 m (raggio ≈ 354 m): così la persona è sempre dentro la
    zona; il centro è quello mandato dal server, senza ritocchi. Sta
    dentro quello che l'utente ha approvato (privacy: «entro circa
    500 m»). **Nessun numero sullo schermo**: il testo approvato è solo
    «Approximate position»; se in D2 comparisse un numero in un testo, è
    una domanda all'utente;
  - i colori: un colore per «tipo di sport» (le famiglie del menu degli
    sport, con l'aria a parte); la pagina li riceve da chi la disegna, i
    ruoli in `tokens.ts` arrivano con D2.
  Prove in locale non lanciate (Mac sovraccarico): fatte dalla CI, tutte
  verdi su `e6fb1aa6`; «#2257 pronta» al Coordinatore il 2026-12-10.
- 2026-12-10: **#2245 letta da un revisore indipendente** (rapporto del
  Coordinatore, `out/coordinatore/review-2245.md`): «non blocca». Dentro
  la PR, un commit di sole prove (`9c48a2b1`): l'account nascosto
  (`users.hidden_at`) non fa suonare la campanella e per chi lo seguiva
  `GET`/`PUT`/`DELETE` rispondono `404` (era l'unico caso coperto solo da
  `apart_sql`, mai provato); una live finita nei primi minuti; una live
  «everyone»; le push spente; la campanella «spenta» subito dopo la fine
  del follow, prima del giro. 23 prove, verdi in locale col database.
- **Condizioni per accendere `LIVE_MAP_ON`** (dal revisore, da fare prima
  dell'accensione; nessuna blocca la #2245):
  - **S2** — fino a 500 push per giro passano dall'unico thread delle push
    di tutta l'API (messaggi, tifo e follow aspettano dietro): mandare a
    Expo a lotti di 100, oppure un mittente proprio del giro, oppure un
    `MAX_TOLD` più basso;
  - **N1** — il lato server è **vivo appena è sul server** (il giro ogni
    30 s, i tre endpoint raggiungibili con account e chiave anche senza
    lo schermo nell'app): va scritto nella nota del passo sul server
    della 0118;
  - **N2** — correggere il commento di `live_bells.py` (righe 65-67):
    `told_at` si spende prima della push, quindi «al più una volta» può
    voler dire «mai» per 24 ore (riavvio, Expo che non risponde);
  - **N4** — chi ha chiesto «Remind me» di una live programmata non
    spende il giorno della campanella: lo stesso giorno può avere due «è
    partito» della stessa persona. Per restare alla scelta 9 («al più una
    al giorno») basta segnare `told_at` anche alle campanelle saltate per
    il promemoria: una riga e una prova, da fare insieme a S2;
  - **N7** — una riga di log quando un giro arriva a `MAX_TOLD`.
- 2026-12-10: **condizioni prima di accendere `LIVE_MAP_ON`, dalla
  scansione del codice del 12-10 (gruppo G1, smistato dal Coordinatore)**.
  Note intere: `out/scan-2026-12-10/lettura/597-592-live.md` (worktree
  `distracted-curie-55d5a0`; copia nelle note di Pompo). Non ripetono
  `review-2245.md`. Prima del codice la lista dei file va al Coordinatore.
  «Riletto» = l'ho controllato io sul codice di main; gli altri punti sono
  come li riporta la scansione.
  - **G1-1 (alta) — l'arrivo per gli sconosciuti.** Riletto:
    `live_map.py`, `_dot` nasconde chi non è `near` solo finché la
    posizione di un minuto fa (`slow`) è entro `HIDDEN_START_M` dalla
    prima; poi la cella di 500 m lo segue fino alla fine, quindi su un
    giro di sola andata fino alla cella di casa. Il testo approvato dice
    «never your start or finish». Rimedio = scelta 15: per gli
    sconosciuti la posizione di 5 minuti fa (la logica di `slow` con
    un'altra soglia), e una prova che l'ultimo tratto non compaia mai.
    Tocca `live_map.py` e le sue prove; `docs/API.md` e il paragrafo della
    privacy se nominano il minuto.
  - **G1-2 (bassa, da valutare) — la partenza su più attività.** Le celle
    dove uno compare la prima volta, su tante attività, disegnano l'anello
    dei 500 m attorno a casa; i 5 minuti non lo risolvono. Se serve una
    regola nuova (un raggio più largo, una zona nascosta scelta
    dall'utente) è una scelta di prodotto: una domanda all'utente, non una
    decisione mia.
  - **G1-3 (media) — uno sport che la build non conosce.** Riletto:
    `liveMapApi.ts`, `isLiveMapView` usa `isArrayOf(isLiveMapDot)` e
    `isLiveMapDot` chiede uno sport di `RUN_ACTIVITIES`: un punto con uno
    sport nuovo fa cadere tutta la risposta, e le app vecchie vedono la
    mappa vuota. Rimedio: scartare il singolo punto. Tocca
    `liveMapApi.ts` e la sua prova.
  - **G1-4 (bassa) — il costo di una lettura.** `live_map.py:181-218`:
    ogni lettura legge tutte le condivisioni sulla mappa con tre `LATERAL`
    prima del filtro per riquadro; le righe di `live_map_shares` restano
    fino a un giorno. Da misurare prima dell'accensione.
  - **G1-5 (bassa) — la copia dei dati.** `data_copy.py:136-137`: la copia
    di chi ha fatto il tifo contiene `share_id` (che il modulo promette di
    non far sapere) e `alerted_at` (dice se il proprietario ha
    silenziato). File di TASK-574: prima chiedere al Coordinatore.
  - **G1-6 (bassa) — i timer del tifo.** `live_cheers.py:141-175`: un
    `threading.Timer` per ogni condivisione in attesa; `:308-312` contro
    `:357-373`: un tifo che arriva mentre parte il riassunto può dare una
    seconda push. Da fare insieme a S2.
  - **G1-7 — sulla parte D2 (non entra in #2264, che è armata):**
    (a) riletto: `useLiveMap.ts` non legge `Retry-After` sul 429 (oggi sta
    sotto il limite da solo: una richiesta ogni 2,5 s al più; va onorato
    lo stesso); (b) i punti di MapLibre non si raggiungono con VoiceOver e
    TalkBack: serve un'alternativa a lista di chi è sulla mappa — è una
    cosa che l'utente vede, quindi bozza e sì dell'utente prima; (c) la
    pagina del sito per i link `#c.<token>` è una condizione d'accensione
    (parte G).
  - **G1-8 — prove che mancano:** l'account nascosto (`hidden_at`) nel
    tifo, l'arrivo per gli sconosciuti (con G1-1), il grazie a chi è
    stato bloccato dopo il tifo.
- 2026-12-10: **G1 (a) = PR #2272** (`fix/TASK-592-g1-stranger-delay`),
  in bozza. `live_map.py`: `STRANGER_DELAY` di 5 minuti (scelta 15) — chi
  non segue ha la cella di dove la persona era 5 minuti prima dell'inizio
  del minuto; gli ultimi 5 minuti e l'arrivo non si mostrano mai, nemmeno
  dopo; un'attività più corta non compare; alla fine il punto sparisce
  subito. **Trovato scrivendo**: il riquadro di `GET /live-map` si
  confrontava con l'ultimo punto anche per gli sconosciuti, quindi
  spostando il riquadro si capiva dov'è la persona adesso; ora si
  confronta col posto che chi guarda riceve. G1-5 era una riga
  (`SECRET_COLUMNS`: `share_id` e `alerted_at` di un tifo fuori dalla
  copia dei dati). Manca l'ok del Coordinatore su
  `tests/test_live_cheers.py` (gli orari di una prova). Alla «pronta» va
  al revisore indipendente. Va sul server col passo 52.
  **Aggiornamento, stesso giorno: «#2272 pronta 3117782c»** mandata al
  Coordinatore (ok suo a `tests/test_live_cheers.py`, solo gli orari di
  una prova). Dentro anche l'orologio: i 5 minuti contano sull'ora del
  server, senza migrazione — di quanto l'ultimo punto era indietro quando
  è arrivato il suo aggiornamento (`last.at - s.updated_at`), di tanto lo
  sconosciuto vede più indietro (orologio del telefono indietro, punti in
  coda senza rete, pausa senza punti).
  Restano aperti, per il revisore e per l'accensione:
  - `distance_m`, `duration_s` e `state` di uno sconosciuto sono quelli di
    adesso;
  - **domanda di prodotto all'utente (fatta il 2026-12-10)**: chi arriva e
    lascia la live aperta più di 5 minuti mostra la cella dell'arrivo.
    Proposta: per gli sconosciuti il punto sparisce quando la persona è
    ferma da 5 minuti (meno di 150 m fra dove era 5 minuti fa e dove è
    adesso). Si decide dopo la sua risposta; vale anche per G1-2.
    **Condizione di `LIVE_MAP_ON` finché non risponde.** In pausa (niente
    punti) il caso è già coperto dalla regola dell'orologio; resta chi è
    fermo con la registrazione che va.
- 2026-12-10: **revisore indipendente su #2272** (rapporto in
  `out/coordinatore/review-2245.md`, «PR #2272 … at 3117782c»): bloccava
  su **B1** — una live che ammutolisce senza «finito» (batteria, niente
  rete, app chiusa) mostrava agli sconosciuti i suoi ultimi 5 minuti e poi
  la cella dell'arrivo. Corretto in **a520b02d** («#2272 pronta a520b02d»
  al Coordinatore, secondo giro del revisore): lo sconosciuto non vede mai
  più tardi di 5 minuti prima dell'ultima volta che il server ha sentito
  il telefono. Aggiunta la prova del telefono che salta avanti (N2);
  `API.md` non promette più che l'arrivo non si vede mai.
  **Condizioni di `LIVE_MAP_ON` nate dalla revisione — scelte
  dell'utente, una per volta (S3 per prima):**
  - **S3 — chi segue al volo vede il punto esatto** (in main dalla parte
    A). Uno sconosciuto vede la cella, tocca «Follow»; con «Approve
    followers» spento (è il default) il follow vale subito e al giro dopo
    ha il punto esatto, e dalla riga «Live» del Feed anche il percorso
    (`GET /live-shares/{id}`, la live della mappa è per chi segue).
    Proposta: posizione esatta e live solo a chi seguiva **prima**
    dell'inizio dell'attività; chi comincia a seguire durante resta uno
    sconosciuto fino alla prossima. Tocca `live_map.py` e chi apre la
    live (`live_shares.py`/follows, 597): lista al Coordinatore prima del
    codice. **Risposta dell'utente, 2026-12-10T21:18:15Z: «Sì, dalla
    prossima» = scelta 16.** Disegno (senza migrazione: `follows` ha già
    `accepted_at`): «segue» per una live vuol dire follow accettato **entro
    l'inizio della live** (`accepted_at <= s.created_at`). Vale in
    `live_map.py` (punto esatto; con «Followers» chi segue dopo non vede
    nulla, con «Everyone» vede la cella come uno sconosciuto), in
    `live_shares.MAY_SEE_SQL` (chi apre la live per chi segue; di riflesso
    il tifo e la live in chat) e nella riga «Live» del Feed per le live in
    corso (`planned_lives.py`). Non cambia: una live mandata a una persona
    (`live_share_recipients`), una live del Feed per «everyone», i contatti
    del check-in. Conseguenza detta all'utente: chi comincia a seguire
    durante una gara la vede dalla prossima, a meno che gli si mandi la
    live. Lista al Coordinatore il 2026-12-12. **PR #2292, in bozza**
    (2026-12-12): `follows.followed_by_sql`, il ramo «followers» di
    `MAY_SEE_SQL`, e in `planned_lives.py` sia `seen_sql` (la live
    pianificata aperta, il profilo) sia `mine_or_followed_sql` (la riga
    «Live» del Feed); una live pianificata senza share, o con la share
    fermata, conta come non iniziata. Conta l'ora in cui il follow è
    **accettato**: una richiesta chiesta prima e accettata durante, e chi
    smette e ricomincia a seguire durante, sono «di dopo». **Cambia l'app
    di oggi** (TASK-468), non è dietro `LIVE_MAP_ON`: per questo resta in
    bozza finché l'utente non conferma a parole la conseguenza su riga
    «Live» del Feed, profilo e live pianificata aperta (scritta dopo il
    suo sì); poi `live_map.py` + prove + `API.md` dopo il merge di #2291,
    e la rilettura indipendente, obbligatoria.
    2026-12-17/18: aggiunta la parte della mappa (`_FOLLOWER_SQL`), main
    unito dopo 0121, #2343 e #2348; «pronta e5ea4c24». La rilettura
    indipendente del Coordinatore ha **bloccato** per una cosa: la
    campanella «started» (`live_bells.DUE_SQL`) usava ancora «segue
    adesso», e avvisava della live (e del suo sport) anche chi aveva
    cominciato a seguire dopo l'inizio. Corretta con l'ok del Coordinatore
    (`live_bells.py` e `test_live_bells.py` fuori dalla lista di prima):
    per una live dei follower suona solo a chi seguiva prima, per
    «everyone» a chi segue. Più lo stato del PATCH in `test_planned_lives`
    (N4). Restano dalla rilettura, non bloccanti:
    - **N1** (c'era già): la live pianificata guarda `pl.audience_feed`,
      non quella della share avviata; se la share passa da «everyone» a
      «followers» durante la live, la riga del Feed resta ad altri con i
      numeri (la live risponde 404). Rimedio proposto:
      `COALESCE(CASE WHEN s.stopped_at IS NULL THEN s.audience_feed END,
      pl.audience_feed)`, in una PR a parte.
    - **N2** (prodotto): una live pianificata fermata e fatta ripartire
      conta come una live nuova, quindi chi ha cominciato a seguire fra le
      due partenze vede la seconda. **Risposta dell'utente,
      2026-12-18T07:28Z: «Sì, va bene» = scelta 22**; il codice di #2292
      fa già così.
    - **N3**: prove che mancano: il tifo di chi segue da dopo (404),
      `shown_share` del profilo, «Remind me» su una live già avviata, un
      blocco durante la live.
    - **N5**: `mine_or_followed_sql` legge `follows` due volte per la
      stessa coppia; giusto, si può raccogliere in una sola condizione.
  - **S1 — l'arrivo per chi è lento o resta fermo.** I 5 minuti
    nascondono l'arrivo solo a chi va veloce e chiude subito: a 5 km/h in
    5 minuti si fanno 400 m, meno di una cella; e chi resta all'arrivo con
    la registrazione accesa (non in pausa) dopo 5 minuti mostra quella
    cella. Regola minima del revisore: per uno sconosciuto nessun punto
    finché il posto mostrato è entro 500 m dall'ultimo posto (una riga in
    `_dot`); prezzo: chi cammina, arrampica, nuota, fa yoga o palestra è
    quasi sempre invisibile agli sconosciuti. Sostituisce la domanda
    «fermo da 5 minuti» fatta prima (senza risposta). **Risposta
    dell'utente, 2026-12-12T02:47:02Z: «Sì, va bene» = scelta 17**, con la
    regola minima del revisore. Codice: una riga in `live_map._dot` +
    prove (fermo coi punti che arrivano; arrivo a 5 km/h) + `API.md`;
    lista al Coordinatore il 2026-12-12. **PR #2291** (`HIDDEN_NOW_M`;
    anche `tests/test_live_cheers.py`, una prova, con l'ok del
    Coordinatore), «pronta» a 12be77c0 il 2026-12-12, dal revisore
    indipendente. **Esito del revisore (2026-12-12): «non blocca»**, la
    scelta 17 tiene su ogni porta di uno sconosciuto; tre ritocchi nella
    stessa PR (rapporto: `out/coordinatore/review-2245.md`, sezione
    «PR #2291»):
    - **F3, fatto (298b2d16)**: i 500 m, dalla partenza e da adesso, si
      misurano anche dal centro della cella mostrata (poteva essere a
      146 m dalla persona, nella sua stessa cella).
    - **F2, fatto (298b2d16)**: fermi o in pausa l'app non manda punti, e
      il posto di 5 minuti prima dell'ultimo punto restava sulla mappa per
      tutta la sosta (750–900 m prima della porta a 9 km/h). Ora per uno
      sconosciuto nessun punto in pausa, né quando l'ultimo punto è più
      vecchio di 2 minuti rispetto all'ultimo aggiornamento
      (`STILL_AFTER`). È dentro la scelta 17 («chi resta fermo non
      compare»), senza domanda nuova. **Limite, accettato dal Coordinatore
      perché chiude e non apre**: l'età dell'ultimo punto si legge
      dall'orologio del telefono contro quello del server, quindi un
      telefono indietro di 2 minuti o più agli sconosciuti non compare
      mai. **Condizione di `LIVE_MAP_ON`: prima dell'accensione serve N1**
      (ora d'arrivo dei punti sul server, migrazione 0121), o una parte
      dei telefoni sparirebbe dalla mappa senza che nessuno capisca
      perché.
    - **F1, fatto (34e85af7) dopo il sì dell'utente = scelta 19**:
      ripartiti da una sosta, appena a 500 m il punto ricompariva sulla
      cella **della sosta**. Ora un secondo sguardo indietro di altri 5
      minuti (`earlier`): nessun punto finché fra quel posto e quello di 5
      minuti fa ci sono meno di 500 m. **Limite noto, trovato dopo**: i due
      sguardi sono a 5 minuti, quindi una sosta più corta di ~6–8 minuti
      (chi corre o pedala), lasciata in fretta, può ancora mostrarsi per un
      minuto o due (prova a mano: 9 km/h, 4 minuti fermo, poi in macchina →
      la cella dell'arrivo per 2 minuti). Detto al Coordinatore: chiuderlo
      chiede di guardare tutta la traccia fra i due sguardi, o uno sguardo
      più lungo (scelta dell'utente).
    - **#2291 «pronta» a 5ae707d7** (main unito) il 2026-12-12, delta al
      revisore: **«non blocca»** (F1–F3 verificati: NULL, pochi punti,
      primi 10 minuti, orologio indietro e avanti, pausa accesa e spenta,
      ripresa senza punto). Due ritocchi nella stessa PR: le misure vere
      del limite delle soste brevi in API.md e due prove (il limite com'è
      oggi; la metà «centro della cella» della regola di partenza) →
      **«pronta» a b2974e1b**.
    - **Condizioni di `LIVE_MAP_ON` nate da questa revisione**:
      - **S1b — le soste brevi.** Con due sguardi a 5 minuti, una sosta
        corta lasciata in fretta si vede ancora dopo la ripartenza: di
        corsa fino a ~1,7 minuti, in bici e poi in macchina fino a ~3,8,
        registrando in macchina fino a ~4,5 (misure in API.md, fissate da
        `test_a_short_stop_left_fast_can_still_show`). Rimedio del
        revisore, economico: due sguardi in più, un minuto prima e un
        minuto dopo il posto di 5 minuti fa; nessun punto se uno dei due è
        entro 100 m. Nasconde ogni sosta di 2 minuti e più; resta aperto
        solo chi si ferma meno di ~1,2 minuti, per qualche decina di
        secondi. Prezzo per l'utente: chi va sotto i 6 km/h per un minuto
        (tornanti in salita, un incrocio) sparisce agli sconosciuti per un
        minuto o due. È una scelta di prezzo: chiesta dal Coordinatore,
        **risposta «Sì, nascondile» = scelta 20**; poi una PR piccola S1b.
      - **N1 (migrazione 0121) con un indice `(share_id, at)`**: oltre
        all'ora d'arrivo dei punti (per `STILL_AFTER`), un telefono avanti
        fino a un giorno (`CLOCK_AHEAD`) fa leggere a `slow` ed `earlier`
        tutta la condivisione, fino a 20.000 punti, a ogni richiesta
        della mappa. Il risultato è giusto (non si mostra niente), ma
        lento.
      - **Le righe nascoste contano nel `LIMIT 400`** (n2 sopra), ora
        anche quelle in pausa o ferme.
      - **Il momento in cui il punto sparisce dice «si è appena fermato»**
        (subito in pausa, 2 minuti dopo senza punti nuovi), circa cinque
        minuti di strada oltre l'ultimo punto mostrato. Inerente a ogni
        regola che guarda l'ultimo punto; meglio del punto fermo di prima.
      - **Per gli sconosciuti lo stato è sempre «live»** (in pausa non
        compaiono): chiude la metà «stato» di S2; distanza e tempo li
        toglie la PR di S2 (scelta 18).
    - Note chiuse nello stesso giro: i testi (API.md, mappa e tifo, e i
      commenti) nominano tutti i casi in cui la mappa nasconde;
      un'asserzione sul tifo; **limite noto (n2)**: le regole di `_dot`
      si applicano in Python dopo `LIMIT 400` della query, quindi in un
      riquadro con più di 400 persone attive punti che andrebbero mostrati
      possono mancare e `more` può essere falso (nessuna fuga: le righe
      nascoste non si contano mai). Ai numeri di oggi non conta; quando
      conterà, le due distanze vanno in SQL o si alza il limite.
    - **S1b = PR #2317** (2026-12-16, da main d210abaa; lista: live_map.py,
      test_live_map.py, API.md, più test_live_cheers.py e live_shares.py
      aggiunti dal Coordinatore): i due sguardi a un minuto, `STILL_M` =
      100 m. Rilettura indipendente (`out/coordinatore/review-2317.md`):
      **«non blocca»**, strettamente meglio di main. Nella stessa PR: le
      misure vere del limite (una sosta di D minuti si vede ancora se
      D < 2 − 100/v_arrivo − 100/v_partenza, v in m/min: ~0,7 minuti di
      corsa, ~1,7 in bici e via in macchina, ~1,8 in macchina, e per un
      minuto intero); la prova del salto d'orologio controlla il punto che
      torna; una prova al confine (sosta di 1 e di 2 minuti in macchina,
      un punto ogni 15 s). **Deciso dall'agente su delega dell'utente
      (S4a)**: un punto più di 2 minuti nel futuro (`LIVE_CLOCK_AHEAD`) si
      tiene con l'ora del server invece di essere rifiutato: il revisore
      proponeva di rifiutarlo, ma l'app butta un aggiornamento rifiutato
      (`liveShareApi.ts`, `rejected`), e un telefono con l'orologio avanti
      di qualche minuto perderebbe tutta la live, anche per chi lo segue.
      Oltre un giorno resta `422`.
    - **Condizioni di `LIVE_MAP_ON` nate dalla revisione di #2317**:
      - **S2 — la cella accanto al buco.** Per una sosta di 2–5 minuti
        lasciata in fretta la sosta non si mostra, ma l'ultimo punto prima
        del buco o il primo dopo è a ~100–300 m, spesso nella cella della
        sosta (simulazione: 24–64% delle soste). Scelta di prodotto,
        chiesta all'utente con la proposta: «nascondi anche la cella: uno
        sguardo che trova il posto prima del buco più lungo in ±5 minuti e
        nasconde entro 500 m». **Risposta dell'utente,
        2026-12-16T10:46:44Z: «No, va bene così» = scelta 21**: la cella
        accanto al buco resta visibile; non è più una condizione di
        accensione. La riga di API.md che la chiama così si corregge nella
        PR di S2 (scelta 18), che tocca lo stesso paragrafo.
      - **S3 — GPS che tremola da fermo, al chiuso**: il telefono manda
        ogni spostamento di 5 m con precisione fino a 40 m, quindi da
        fermo può mandare punti a 60–150 m e la sosta si rivede (13–31%
        delle soste di 2–4 minuti). Rimedio lato app (con S2/S3 di app):
        nessun punto a registrazione ferma o in pausa automatica, o sotto
        ~1 m/s.
      - **S4b — indice `(share_id, at, id)` nella 0121** (con N1), e le
        quattro ricerche a ritroso come `ORDER BY at DESC, id DESC LIMIT
        1`: oggi ognuna legge ~300 righe per condivisione a ogni richiesta.
  - **S2 — distanza, tempo e stato sono di adesso** accanto a un posto di
    5 minuti fa: chi guarda ogni 30 s ricava quanta strada c'è fra la
    cella e la persona, e alla fine quanta fra l'ultima cella e l'arrivo.
    Proposta: per gli sconosciuti distanza arrotondata al km, tempo a 5
    minuti, stato sempre «live» (la scheda approvata resta); oppure
    toglierli. **Risposta dell'utente, 2026-12-12T03:19:56Z: «Toglili del
    tutto» = scelta 18.** Codice, dopo #2291 (stessa funzione): in
    `live_map._dot` per chi non è `near` `distance_m` e `duration_s`
    assenti e stato sempre `live`; l'app non cambia (la scheda già non
    mostra ciò che manca), ma l'esempio `fixtures/live-map.json` ha uno
    sconosciuto in pausa coi numeri, e due prove dell'app lo leggono.
    Lista al Coordinatore il 2026-12-12.
  - **N1** (nota, non scelta): un orologio del telefono indietro e poi
    corretto a metà attività mostra per 5 minuti un posto di pochi secondi
    prima. Si chiude con un'ora di arrivo del server sui punti
    (`received_at` su `live_share_points`, una migrazione): PR a parte,
    migrazione **0121** (data dal Coordinatore il 2026-12-10), lista a lui
    prima.
  Secondo giro del revisore su a520b02d: «non blocca» (B1 chiuso nelle
  due query, N2 fissato); **#2272 in main** (merge 2026-12-10 21:16 UTC)
  e **#2274 in main** (06:29 UTC); sul server col passo 52. Da fare alla prossima PR che tocca
  `tests/test_live_map.py`: nella prova del silenzio guardare anche alle
  07:20:00 esatte (oggi 07:19:30 e 07:20:30).
- 2026-12-10: **G1 (b) = PR #2274**, «pronta 02feabc7» (app, da main
  dopo #2264; quattro file, la lista approvata): `liveMapApi.ts` lascia
  fuori il solo punto con uno sport sconosciuto (un punto sbagliato in
  altro modo resta risposta non valida); `useLiveMap.ts` su `429` con
  `Retry-After` non chiede più nulla fino alla fine dell'attesa (tagliata
  a 5 minuti; più lunga di un giro, i punti spariscono subito).
- 2026-12-10: D1 in main (#2257, merge `00c4ca09`, 05:16 UTC). La
  domanda sul volo è fatta: scelta 14, «Sì, anche sulla mappa» → in D2
  `useLiveMapAtStart` mette sulla mappa anche la live col link che il volo
  ha già aperto, senza fermarla se la mappa non la prende (è dell'utente).
- 2026-12-10: **D2 = PR #2264** (`feat/TASK-592-d2-live-map-screens`),
  pronta. Dentro: `LiveMapScreen` (la mappa sopra l'app, la capsula, il
  pannello della scelta), `LiveMapCard`, `LiveMapButton`,
  `settings/LiveMapSetting`, le due entrate (`LivesRow.tsx`,
  `SettingsPage.tsx`), la riga di `useLiveMapAtStart()` in `MuW()` di
  `App.tsx` (turno dato dal Coordinatore), i ruoli `liveMap.*` in coda a
  `tokens.ts` con `liveMapContrast.test.ts`, i18n ×4, `docs/UI.md`. Tre
  file di D1 ritoccati, detti al Coordinatore: `liveMapPage.ts` (l'anello
  che pulsa attorno a chi è scelto, fermo con «Riduci movimento»),
  `useLiveMap.ts` (`answered`: «Nobody is out right now» solo dopo una
  risposta), `useLiveMapAtStart.ts` (scelta 14: una live già aperta va
  sulla mappa così com'è; l'unica richiesta è `PUT …/map`, link e
  pubblico del Feed non cambiano, e se la mappa rifiuta resta aperta).
  Scelte tecniche: «Profile» e «Message» chiudono la mappa prima di
  aprirsi (stanno sopra l'app, sotto il `Modal`); la mappa parte
  dall'ultimo posto noto senza chiedere il permesso (`knownPoint`); la
  scheda di chi non si segue non ha «Watch live» né «Message». Non
  toccati `liveShareApi.ts`, `liveSharer.ts`, `liveShareStore.ts`.
  Non provato su un telefono: tutto è spento, la prova vera è
  all'accensione.
- **Da dove riparte**: **E** (il tifo e la campanella nell'app; «Invite»;
  togliere `live-cheer*` e `live-bell` da `NOT_READ_BY_THE_APP`): lista
  dei file al Coordinatore prima del codice. Poi F (Watch, al taglio
  nativo), G (pagine della privacy, etichette dello store). Prima
  dell'accensione le condizioni S2, N1, N2, N4, N7 qui sopra; l'accensione
  di `LIVE_MAP_ON` = PR di una riga dopo G e i passi sul server (0118 col
  passo 51), col sì dell'utente al Coordinatore.

- 2026-12-21T23:05Z: **scelta 23** (vedi sopra): l'uscita di «Invite»
  è un'uscita «Followers» normale, col link in chat. E2 #2396 in main
  (ae7349e0); E3 = bozza #2430 (i18n fatto), nel treno dopo #2427.

- 2026-12-22T20:47Z: **scelta 24** (vedi sopra): l'uscita di «Invite» è senza
  percorso.

- 2026-12-22T21:10Z: **scelta 25** (vedi sopra): chi è invitato vede sempre
  l'uscita, anche se non segue chi invita.

- 2026-12-22T21:13Z: **scelta 26** (vedi sopra): «Invite» solo con chi ha già
  una chat aperta.

- 2026-12-22T21:22Z: **testi della parte E4 («Invite») approvati** in cinque
  lingue («Sì, approvo»):

  | Dove | en | it | de | fr | es |
  |---|---|---|---|---|---|
  | push a chi è invitato | {name} invites you on an outing | {name} ti invita a un'uscita | {name} lädt dich zu einem Ausflug ein | {name} t'invite à une sortie | {name} te invita a una salida |
  | lista delle chat | 📍 Outing | 📍 Uscita | 📍 Ausflug | 📍 Sortie | 📍 Salida |
  | modulo | Your followers and {name} will see this outing. | I tuoi follower e {name} vedranno questa uscita. | Deine Follower und {name} sehen diesen Ausflug. | Tes abonnés et {name} verront cette sortie. | Tus seguidores y {name} verán esta salida. |
  | pulsante del modulo | Send invite | Invia l'invito | Einladung senden | Envoyer l'invitation | Enviar la invitación |
  | scheda, uscita sparita | This outing is no longer available. | Questa uscita non è più disponibile. | Dieser Ausflug ist nicht mehr verfügbar. | Cette sortie n'est plus disponible. | Esta salida ya no está disponible. |

  Un'app di prima legge «[Outing]», come «[Live]». Gli altri testi ci
  sono già («Invite», «New outing», «Meeting point», «I'm going»,
  «Cancelled»).

- 2026-12-22T21:24Z: **disegno della parte E4**, in due PR (deciso dall'agente
  su delega dell'utente; niente codice prima del via del Coordinatore):
  - **E4a, il server**. Una migrazione (numero dal Coordinatore):
    `group_runs_route_check` di 0090 accetta un'uscita senza percorso
    anche **senza gruppo**, e lì la meta può mancare; tabella
    `group_run_invites` (uscita, invitato, quando); `messages` prende il
    tipo `outing` e l'id dell'uscita, senza chiave esterna come la live
    (0077). `POST /group-runs` con l'invitato crea in **una sola
    transazione** l'uscita «Followers», l'invito e il messaggio: mai
    un'uscita pubblicata con l'invito perso. Chat non `open`: `409`, e non
    si crea niente. `seen_sql` lascia vedere l'uscita anche all'invitato;
    blocchi e iscritti nascosti restano come oggi.
  - **Le app già installate**: `isGroupRunDetail` vuole una meta scritta
    in un'uscita senza percorso, e una lista con un `null` fallirebbe
    intera. Senza meta l'API risponde quindi `""`. Un'app che non dice di
    leggere le uscite in chat riceve «[Outing]».
  - **E4b, l'app**, dopo E3 e dopo il passo server: «Invite» sulla scheda
    della mappa quando la chat è `open` (lo `state` che
    `GET /conversations/{public_id}/messages` dà già), il modulo uscita
    senza percorso, la scheda in chat che apre l'uscita. Il ritrovo non
    parte **mai** dalla posizione dell'altra persona. Tutto dietro
    `LIVE_MAP_ON`; la scheda in chat si legge sempre.

- 2026-12-22T21:56Z: **E4a = bozza #2471** (a4e3f2f3), in revisione indipendente.
  Decisi dall'agente su delega dell'utente: un **blocco cancella l'invito
  e sbloccare non lo rimette**, come per i follow e la conversazione; lo
  stesso invito mandato due volte è uno; al più 20 inviti al giorno, 5
  alla stessa persona (detto all'utente); la rotta è `POST
  /users/{public_id}/outing-invites`; i controlli della 0134 sono `NOT
  VALID` senza `VALIDATE`. **E3 = #2430** (327068e7), fuori dalla bozza.

- 2026-12-22T22:15Z: **E3 in main** (#2430, fade82b3). **Revisione di #2471**: niente di
  bloccante, correzioni fatte. Deciso dall'agente su delega dell'utente:
  nascondere da una segnalazione un messaggio con un invito **nasconde
  anche l'uscita**, e «Undo» rimette tutti e due. Se si torna al codice di
  prima: `out/TASK-592/rollback-0134.sql` nel checkout principale (provato).
  **Per E4b**: la riga «Meet in a public place…» (EVENTI.md §10) nel foglio
  d'invito; il `429` degli inviti può chiedere di aspettare quasi un giorno,
  quindi il suo testo non è quello dei messaggi. Domanda aperta (scelta 27):
  chi è invitato e tocca «Not going» continua a vedere l'uscita nel Feed;
  proposta: sparisce dal suo Feed. Oggi «Not going» toglie solo chi andava,
  quindi serve una colonna in `group_run_invites` (migrazione sua).

- 2026-12-22T22:40Z: **scelta 27** (vedi sopra). Parte server **E4c**, PR sua, da main
  dopo #2471: migrazione **0136** (numero del Coordinatore), colonna
  `declined_at` su `group_run_invites`; la mette `DELETE /group-runs/{id}/
  going`, la toglie `PUT`; la guarda solo la fila del Feed, mai `seen_sql`.
  **Per E4b**: oggi `GroupRunPage.tsx` mostra «Not going» solo a chi ha
  già detto «I'm going»; chi è invitato e non ha risposto deve avere tutti
  e due i pulsanti. Per saperlo il dettaglio porta `my_invite`
  (`waiting` / `not_going` / `null`).

- 2026-12-22T23:27Z: **#2471 (E4a) in main** (1b7c20f1), passo server 54. **E4c = #2497**
  (fdd96663), pronta e armata dal Coordinatore. **E4b**: lista dei file
  mandata al Coordinatore; file nuovi in `apps/mobile/src/outingInvites/`.
  Trovato leggendo l'app: «Edit» di un'uscita pretende la meta
  (`GroupRunForm.tsx`), la meta vuota lascia una riga vuota (`GroupRunPage`,
  `GroupRunsRow`, `ProfileGroupRuns`), e al limite di 20 inviti
  `tooManyTries` direbbe «Wait 1380 minutes»: serve un testo suo, da
  approvare in cinque lingue. `GET /conversations/{id}/messages` dà lo
  `state` senza segnare i messaggi come letti.

- 2026-12-23T13:00Z: **#2497 (E4c) in main** (bfd7b810). **E4b = bozza #2501**
  (12a461db), ramo `feat/TASK-592-e4b-invite-app`. «Invite» chiede la chat
  una volta sola, all'apertura della card, e dopo 2 secondi rinuncia. Una
  prova ha trovato che «Cheer» e «Invite» avevano la stessa chiave nella
  card e la richiesta partiva due volte: corretto. **Due testi da approvare
  in cinque lingue**: il limite degli inviti e «Can't go» («Non posso»), per
  chi è invitato e non ha ancora risposto, perché «Not going» in italiano è
  «Non vado più». Mancano: simulatore (foto di scheda, due pulsanti, modulo;
  chiusura insieme di modulo e mappa), prova col server vero (passo 54), il
  sì dell'utente sulle foto.

- 2026-12-25T03:45Z: **due testi di E4b approvati dall'utente** («Sì, approvo»):

  | en | it | de | fr | es |
  |---|---|---|---|---|
  | Can't go | Non posso | Ich kann nicht | Je ne peux pas | No puedo |
  | You've sent too many invites in a day. Try again later. | Hai mandato troppi inviti in un giorno. Riprova più tardi. | Du hast an einem Tag zu viele Einladungen gesendet. Versuche es später erneut. | Tu as envoyé trop d'invitations en une journée. Réessaie plus tard. | Has enviado demasiadas invitaciones en un día. Inténtalo más tarde. |

  #2501 (2f9adfd3): CI verde, ancora bozza. Restano il giro del simulatore
  (pronto, `out/TASK-592/demo-e4/`), il sì dell'utente sulle foto e il
  passo server 54.

- 2026-12-25: **cosa manca per accendere `LIVE_MAP_ON`**, riletto sul codice
  di main (5819058d). Sostituisce gli elenchi sparsi qui sopra.
  - **Chiuse**: scelte 15–21 (ritardo, soste, numeri tolti agli
    sconosciuti, chi segue da prima), N1 e indice (0121), GPS che tremola
    (#2333), G1-3 e `Retry-After` (#2274), G1-5 (la copia dei dati non dà
    più `share_id` né `alerted_at`).
  - **Aperte, server, senza domande** (proposta: una PR piccola,
    `live_bells.py` e le sue prove): **S2** `MAX_TOLD` è ancora 500 e
    `notify_all` passa dall'unico thread delle push, un evento per volta →
    50 per giro; **N4** chi ha «Remind me» non spende il giorno della
    campanella; **N2** il commento sull'«al più una volta»; **N7** nessuna
    riga di log quando un giro è pieno. Con lei la prova che manca di
    **G1-8**: l'account nascosto nel tifo.
  - **Aperte, server, da misurare**: **G1-4** (costo di una lettura della
    mappa), **G1-6** (un tifo che arriva mentre parte il riassunto).
  - **App, sì dell'utente (scelta 29), scritto in #2501** (db70ecb8):
    **G1-7b**, un elenco di chi è sulla mappa per VoiceOver e TalkBack: la
    mappa è un solo elemento e i punti non si raggiungono.
  - **Aperta, sito**: **G1-7c**, la pagina per i link `#c.<token>` dei
    contatti (TASK-597): `site/live/view.js` accetta solo i 22 caratteri
    della live. Di chi è, lo dice il Coordinatore.
  - **Parte G**: nelle pagine della privacy non c'è ancora il paragrafo
    «Live map», e **quello approvato l'8-12 non è più vero**: dice che gli
    sconosciuti vedono distanza e tempo (tolti con la scelta 18) e non
    dice che vedono il punto di circa 5 minuti prima (scelta 15), né che
    vede il punto esatto solo chi seguiva da prima della partenza (scelta
    16). Va riscritto e riapprovato in cinque lingue. Poi le etichette
    degli store.
  - **Parte F** (orologio): nativa, al prossimo taglio; non blocca
    l'accensione.
  - E la prova su un telefono vero, il passo 54, l'OTA.

- 2026-12-25: **condizione d'accensione nuova = scelta 28** (scritta in
  #2517, in fondo): chi
  sceglie «Nobody» **durante** un'attività esce dalla mappa
  (`live_map.py`, `choose`), ma la live che la mappa ha creato da sola
  (`useLiveMapAtStart`, senza link, per chi segue) va avanti: chi segue la
  vede ancora nel Feed, fino a «Stop sharing» o alla fine.
  Disegno, sul server, così vale da ogni telefono e dal web: una colonna
  nuova di `live_map_shares` (migrazione, numero dal Coordinatore) dice se
  la live è nata per la mappa (lo dice l'app: revisione, sotto). In `choose`, con `nobody`, quelle si fermano (`_stop`, i
  punti si cancellano), anche se finite da meno di un'ora; se intanto la
  persona ne ha fatto un link o l'ha mandata in chat, la live resta per
  quelli e lascia solo il Feed (`audience_feed` a `none`). Il telefono che
  registra riceve 410 e smette da solo: nell'app non cambia niente.

- 2026-12-25: **Privacy «Live map», bozza nuova, NON approvata.**
  Sostituisce il testo approvato l'8-12, non più vero. Si chiede
  all'utente al via del Coordinatore (turno: 597, 656, poi questo).
  Riletta su `live_map.py`, `live_shares.py`, `live_cheers.py`,
  `live_bells.py` di main. Cambia: chi segue conta da prima della partenza
  (scelta 16) e vede anche il percorso fatto; gli altri vedono dov'eri
  circa 5 minuti prima (15), non da fermo né piano (17, 19, 20), senza
  distanza né tempo (18); le posizioni non si cancellano «a fine
  attività» ma circa un'ora dopo (`AFTER_FINISH`). «You can turn it off at
  any time» è vera del tutto solo con la condizione qui sopra.

  > **EN — Live map.** It is off until you turn it on in «Who can see me on
  > the Live map». With «Followers», the people who already followed you
  > when you started see, on the map and in their Feed, where you are while
  > you record an activity, the way you have come and its numbers, such as
  > distance and time. With «Everyone», other people signed in to MuW see
  > your username, your photo, your sport and an approximate dot (within
  > about 500 m) of where you were about 5 minutes earlier: never your start
  > or finish, never your distance or time, and no dot while you stand still
  > or move slowly. Whoever you blocked, or who blocked you, sees nothing.
  > To choose «Everyone» you confirm that you are 18 or older: MuW keeps the
  > day you confirmed and does not check your age. You can turn it off at
  > any time. The dot leaves the map when the activity ends; the positions
  > are deleted about one hour later, at most 24 hours after the start, or
  > as soon as you stop sharing. People who see you can send you a cheer:
  > MuW keeps who cheered you for 7 days, so you can thank them, then
  > deletes it. A follower who turned on the bell on your profile gets a
  > notification with your sport when you start, at most once a day.

  > **IT — Mappa Live.** È spenta finché non la accendi in «Chi può vedermi
  > sulla mappa Live». Con «Chi mi segue», chi ti seguiva già quando sei
  > partito vede, sulla mappa e nel suo Feed, dove sei mentre registri
  > un'attività, la strada che hai fatto e i suoi numeri, come distanza e
  > tempo. Con «Tutti», le altre persone con un account MuW vedono il tuo
  > nome utente, la tua foto, il tuo sport e un punto approssimato (entro
  > circa 500 m) di dove eri circa 5 minuti prima: mai la partenza né
  > l'arrivo, mai la distanza né il tempo, e nessun punto mentre stai fermo
  > o vai piano. Chi hai bloccato, o ti ha bloccato, non vede niente. Per
  > scegliere «Tutti» confermi di avere almeno 18 anni: MuW tiene il giorno
  > della conferma e non verifica la tua età. Puoi spegnerla quando vuoi. Il
  > punto lascia la mappa quando l'attività finisce; le posizioni si
  > cancellano circa un'ora dopo, al massimo 24 ore dopo la partenza, o
  > appena smetti di condividere. Chi ti vede può mandarti un tifo: MuW
  > tiene chi ha tifato per te per 7 giorni, così puoi ringraziare, poi lo
  > cancella. Chi ti segue e ha acceso la campanella sul tuo profilo riceve
  > una notifica con il tuo sport quando parti, al massimo una al giorno.

  > **DE — Live-Karte.** Sie ist aus, bis du sie unter «Wer mich auf der
  > Live-Karte sehen kann» einschaltest. Mit «Follower» sehen alle, die dir
  > beim Start schon gefolgt sind, auf der Karte und in ihrem Feed, wo du
  > bist, während du eine Aktivität aufzeichnest, deinen bisherigen Weg und
  > die Werte der Aktivität, zum Beispiel Distanz und Zeit. Mit «Alle» sehen
  > andere bei MuW angemeldete Personen deinen Benutzernamen, dein Foto,
  > deine Sportart und einen ungefähren Punkt (auf etwa 500 m genau), wo du
  > vor etwa 5 Minuten warst: nie deinen Start oder dein Ziel, nie deine
  > Distanz oder Zeit, und keinen Punkt, während du stehst oder langsam
  > unterwegs bist. Wen du blockiert hast oder wer dich blockiert hat, sieht
  > nichts. Für «Alle» bestätigst du, dass du 18 oder älter bist: MuW
  > speichert den Tag der Bestätigung und prüft dein Alter nicht. Du kannst
  > sie jederzeit ausschalten. Der Punkt verschwindet von der Karte, wenn
  > die Aktivität endet; die Positionen werden etwa eine Stunde später
  > gelöscht, spätestens 24 Stunden nach dem Start, oder sobald du das
  > Teilen beendest. Wer dich sieht, kann dich anfeuern: MuW speichert 7
  > Tage lang, wer dich angefeuert hat, damit du dich bedanken kannst, und
  > löscht es dann. Wer dir folgt und die Glocke auf deinem Profil
  > eingeschaltet hat, bekommt beim Start eine Mitteilung mit deiner
  > Sportart, höchstens einmal am Tag.

  > **FR — Carte en direct.** Elle est désactivée tant que tu ne l'actives
  > pas dans «Qui peut me voir sur la carte en direct». Avec «Abonnés», les
  > personnes qui te suivaient déjà à ton départ voient, sur la carte et
  > dans leur Feed, où tu es pendant que tu enregistres une activité, le
  > chemin parcouru et ses chiffres, comme la distance et le temps. Avec
  > «Tout le monde», les autres personnes connectées à MuW voient ton nom
  > d'utilisateur, ta photo, ton sport et un point approximatif (à environ
  > 500 m près) de l'endroit où tu étais environ 5 minutes plus tôt : jamais
  > ton départ ni ton arrivée, jamais ta distance ni ton temps, et aucun
  > point quand tu es à l'arrêt ou que tu avances lentement. Les personnes
  > que tu as bloquées, ou qui t'ont bloqué, ne voient rien. Pour choisir
  > «Tout le monde», tu confirmes avoir 18 ans ou plus : MuW garde le jour
  > de la confirmation et ne vérifie pas ton âge. Tu peux la désactiver à
  > tout moment. Le point quitte la carte à la fin de l'activité ; les
  > positions sont supprimées environ une heure après, au plus tard 24
  > heures après le départ, ou dès que tu arrêtes le partage. Les personnes
  > qui te voient peuvent t'encourager : MuW garde pendant 7 jours qui t'a
  > encouragé, pour que tu puisses dire merci, puis le supprime. Un abonné
  > qui a activé la cloche sur ton profil reçoit une notification avec ton
  > sport quand tu pars, au plus une fois par jour.

  > **ES — Mapa en directo.** Está desactivado hasta que lo activas en
  > «Quién puede verme en el mapa en directo». Con «Seguidores», quienes ya
  > te seguían cuando empezaste ven, en el mapa y en su Feed, dónde estás
  > mientras grabas una actividad, el camino que has hecho y sus datos, como
  > la distancia y el tiempo. Con «Todos», otras personas con sesión
  > iniciada en MuW ven tu nombre de usuario, tu foto, tu deporte y un punto
  > aproximado (a unos 500 m) de dónde estabas unos 5 minutos antes: nunca
  > tu salida ni tu llegada, nunca tu distancia ni tu tiempo, y ningún punto
  > mientras estás parado o vas despacio. Quien has bloqueado, o te ha
  > bloqueado, no ve nada. Para elegir «Todos» confirmas que tienes 18 años
  > o más: MuW guarda el día de la confirmación y no comprueba tu edad.
  > Puedes desactivarlo cuando quieras. El punto sale del mapa cuando
  > termina la actividad; las posiciones se borran alrededor de una hora
  > después, como mucho 24 horas después de la salida, o en cuanto dejas de
  > compartir. Quien te ve puede enviarte un ánimo: MuW guarda durante 7
  > días quién te animó, para que puedas dar las gracias, y luego lo borra.
  > Un seguidor que activó la campana en tu perfil recibe una notificación
  > con tu deporte cuando sales, como mucho una vez al día.

- 2026-12-25: **PR #2517 in BOZZA** (`fix/TASK-592-bells-switch-on`,
  2636f343; lista approvata dal Coordinatore): S2, N2, N4, N7 in
  `live_bells.py` e la prova G1-8 dell'account nascosto nel tifo. Si
  unisce dopo il passo 54, va nel 55. In locale girate solo in parte: il
  Mac era a carico oltre 300 e il database non rispondeva; le prove intere
  sono della CI. Con l'ok del Coordinatore ci sono anche i due punti della
  campanella in `docs/API.md`.

- 2026-12-25: **G1-6, riletto: la svista c'è** (`live_cheers.py`, `send` e
  `sum_up`). Il primo tifo suona subito; quelli dei 30 secondi dopo
  aspettano un `threading.Timer` che li somma. Se il timer parte in
  ritardo (server carico), un tifo che arriva allora trova l'ultimo avviso
  più vecchio di 30 secondi, si crede il primo e suona da solo; subito
  dopo parte il riassunto degli altri: due notifiche di fila, contro la
  scelta 7. Le due transazioni non si aspettano: `send` prende la riga
  del proprietario, `sum_up` no. Rimedio proposto: `sum_up` prende la
  stessa riga, e un tifo che ne trova altri in attesa si unisce a loro
  invece di suonare da solo. Prova senza thread: un tifo dopo i 30 secondi
  e prima del timer → una notifica sola, con tutti. File:
  `live_cheers.py`, `tests/test_live_cheers.py`. **G1-4** resta da
  misurare, quando il Mac è libero.

- 2026-12-25: **#2517 ora tiene anche la scelta 28 e G1-6** (2b1f8e38, sempre
  BOZZA; liste approvate dal Coordinatore, migrazione 0138). Una PR sola per
  il passo server 55.
  - **La regola**: «Nobody» riprende solo quello che la mappa ha dato da
    sola. La live fatta dall'app per la mappa esce dal Feed di chi segue e
    si ferma. Continua, ma fuori da quel Feed, se intanto qualcosa conta su
    di lei: un link, qualcuno a cui è stata mandata, un **controllo di
    sicurezza ancora aperto** (597: `armed`, `asking`, `alerted`). Se la
    persona l'ha aperta a tutti nel Feed, lì resta.
  - **597 non copriva il caso** (chiesto dal Coordinatore): in
    `safety_checkins.py`, `_step`, una live fermata chiude il controllo
    senza dirlo. Nessun allarme falso, ma chi è fuori crede di essere
    seguito e i contatti già avvisati perdono il posto.
  - **Chi apre la live nascosta** (chiesto dal Coordinatore, provato in
    `test_live_map_nobody.py`): i contatti **avvisati** come prima, nell'app
    e dal link della loro lettera, col posto di adesso. **Chiuso il
    controllo, nessuno** fino alla fine dell'attività e nell'ora dopo: né chi
    segue, né i contatti, né quel link.
  - `live_map_shares.made_for_map` si scrive al primo `PUT …/map`, come dice
    l'app (revisione, sotto).
  - **I blocchi**: `choose` e `put` prendono la riga dell'account con
    `FOR NO KEY UPDATE`, poi le live. Con `FOR UPDATE` «Nobody» e una live
    mandata in chat nello stesso istante si aspettavano a vicenda. La prova
    lancia le due cose insieme, nei due ordini.
  - **Limiti noti**: chiuso il controllo di sicurezza, la live tenuta solo
    per lui va avanti senza che la veda nessuno, fino a fine attività. Una
    live tolta dalla mappa con `DELETE` (l'app non lo fa) è della persona:
    «Nobody» non la tocca.
  - **G1-6**: un tifo che trova altri in attesa si unisce a loro; un
    riassunto a meno di 30 secondi dall'ultimo avviso aspetta ancora; e
    prende la riga del proprietario come `send`.
  - La CI di 4299ee0c aveva una prova rossa («ricordamelo» di una live
    programmata): l'orologio della prova tornava indietro, prima che chi
    segue avesse cominciato a seguire. Corretta la prova.

- 2026-12-25: **revisione indipendente di #2517** (su 2b1f8e38): la regola
  tiene, niente di bloccante. Tre correzioni, in 6c5efdc5.
  - **Un controllo finito dopo l'avviso**, senza «Sto bene», tiene la live:
    nell'ora dopo la fine il link della lettera dice ancora «finito». Prima,
    dopo «Nobody», rispondeva come un link ignoto.
  - **Quale live è della mappa lo dice l'app** (`made_for_map`, facoltativo,
    nel corpo di `PUT …/map`; assente vale `false`), il server non guarda più
    com'è fatta. Indovinare sbagliava nei due versi: col link preso mentre il
    `PUT` è in viaggio sembrava della persona, e chi segue la trovava ancora
    nel Feed dopo «Nobody»; una avviata a mano e uguale veniva fermata. L'app
    lo manda da #2501 (c3cdade3), solo per la live che ha appena creato lei.
    Un server senza #2517 lo ignora.
  - **Due blocchi**: `FOR UPDATE` → `FOR NO KEY UPDATE` sulla riga
    dell'account in `live_shares.insert_share` e nel tifo. Una live nuova
    mentre la vecchia parte in chat, o il tifo di chi in quell'istante riceve
    la live in chat, potevano finire in un 500.
  - **Un rosso della CI su 6c5efdc5, corretto in 15d7ba43**: la prova «il
    tifo di un contatto mentre parte il suo avviso» aspettava che il tifo si
    fermasse sulla live tenuta dall'avviso. Il tifo la live non la tocca mai:
    `live_cheers.share_id` non ha chiave esterna, apposta (0117: la riga
    della live va via dopo un giorno, il tifo resta 7). Finiva subito, e la
    prova aspettava per 10 secondi un blocco che non arriva. Sbagliata la
    prova e la ragione scritta nel codice, non il blocco: quello serve per la
    live mandata in chat a chi sta tifando. Il messaggio scrive prima chi
    riceve e poi chi manda, il tifo prende i due account nell'ordine dei
    numeri; con `FOR UPDATE` si aspettavano a vicenda. Ora la prova è questa.
    Nessuna riga che gira è cambiata. Le altre prove del file erano verdi.
  - **Unita con main il 2026-12-26** (f5bc6029, dopo #2539 di 597 e #2532 di
    667): la parte A5 di 597 aveva fatto lo stesso cambio di lucchetto in
    `insert_share`, quindi `live_shares.py` è quello di main e **non è più
    nel diff** di #2517. In `DATABASE.md` restano la 0137 e la 0138.
    L'ordine dei lucchetti, riletto sul codice unito, è uno solo: account,
    live, controllo di sicurezza, contatti. La regola di «Nobody» non cambia.
    Per la parte B2 di 667: una live nata per la mappa a cui la persona
    aggiunge un video si ferma con «Nobody», se nient'altro la tiene (nessuno
    la potrebbe più aprire).
  - **File in più, chiesti dal Coordinatore**: `live_shares.py` (del 597: una
    riga e il suo commento; dal 26-12 non più); `packages/shared-types` (`liveMap.ts`, la sua
    prova, `fixtures/live-map-share-request.json`); in #2501 `liveMapApi.ts`
    e `useLiveMapAtStart.ts` con le loro prove.
  - **Un caso rarissimo, chiuso in #2501** (d7a30577, ok del Coordinatore): la
    mappa non ha avuto la live (rete caduta due volte, o «Nobody» arrivato
    prima) e intanto la persona ha preso il link. La live serve al link e va
    avanti, ma la mappa non la conosce, e un «Nobody» più tardi non
    l'avrebbe tolta dal Feed di chi segue. Ora l'app la toglie subito da quel
    Feed, che era della mappa. Due tentativi, solo finché è ancora quella
    live. Su una live già accesa la partenza può solo togliere: una prova
    elenca tutto quello che può farle.
    Limiti: se falliscono tutti e due i tentativi, resta in quel Feed fino a
    «Stop sharing» o alla fine. (Dal 2026-12-26 la scelta fatta a mano di
    chi la vede nel Feed resta com'è.)
  - **Per la parte app del 597**: `useLiveMapAtStart.ts` ferma la live che ha
    creato se la mappa la rifiuta e nessuno l'ha usata. Un controllo di
    sicurezza armato proprio su quella finirebbe senza dirlo: chi lo arma
    chiama `takeLiveShare()` (`liveShareStore.ts`, dal 2026-12-26), e da lì
    la live è della persona. Oggi non può succedere: nell'app il controllo
    non c'è ancora.

- 2026-12-25: **G1-7b, disegno approvato dall'utente (scelta 29).** La
  pillola «{count} live now» si tocca e apre l'elenco di chi è sulla mappa,
  nel pannello in basso dove oggi c'è la scheda. Prima chi si segue, poi gli
  altri (è già l'ordine del server). Una riga: foto, nome, sport; per chi si
  segue anche distanza e tempo, o «Paused»; per gli altri «Approximate
  position». Toccata una riga si apre la scheda di oggi. Con VoiceOver e
  TalkBack è la strada per arrivare a ognuno, e serve anche a chi vede bene:
  i punti vicini si toccano male.
  Nessun testo nuovo, nessun bottone in più, nessun dato in più: sono le
  persone dei punti già sullo schermo. Con nessuno fuori la pillola non si
  tocca.
  **Scritto in #2501** (db70ecb8), con l'ok del Coordinatore sui file:
  `LiveMapScreen.tsx` con la sua prova, `LiveMapCard.tsx`, `LiveMapList.tsx`
  nuovo con la sua, `docs/UI.md`. Le sue tre condizioni, ognuna con la prova:
  - **Una regola sola** per scheda ed elenco, `shownOf` in `LiveMapCard`: di
    chi non si segue mai un numero né la pausa, qualunque cosa arrivi.
  - **Chi esce dalla mappa esce dall'elenco aperto**: sono gli stessi punti.
  - **VoiceOver sente quello che la riga mostra**, più la parola «Time»
    prima del tempo («18:00» da solo si sente come un'ora). A elenco chiuso
    il nome di nessuno sta da nessuna parte.
  - Dal disegno, ma non era scritto nella domanda: toccata una riga, la mappa
    si sposta con lo stesso zoom, così la persona si vede sopra la scheda. Da
    dire all'utente con le foto.
  - Provato con un corridore leggero senza tipi (25 file) e con 21 errori
    messi apposta, tutti presi; jest, tipi e lint sono della CI. **Mancano**
    le foto dell'elenco, in un turno solo con quelle di «Invite», **dopo il
    passo 55** (Coordinatore, 2026-12-25), e VoiceOver su un telefono vero:
    punto 11 della prova sul telefono, qui sotto.

- 2026-12-25: **la mappa accesa solo nell'app di prova** (deciso col
  Coordinatore): `LIVE_MAP_ON = isPreview()` sta **dentro #2501** (db70ecb8,
  bozza), con la sua riga in `updates/previewOnly.test.ts`, come le
  quattordici funzioni di #2525. Esce **dopo il passo server 55**, così
  «Nessuno» a metà attività toglie davvero anche dal Feed: una prova sola,
  con «Invite» dentro; fino a lì #2501 resta bozza. Il sì all'app di prova
  lo chiede il Coordinatore. Nell'app dello store resta spenta.

  **Da leggere a Luca prima che provi** (riletto sul codice di main e
  dell'app pubblica, OTA 49):
  1. **Chi ti vede.** «Chi mi segue»: chi ti seguiva già prima della
     partenza ti vede nel suo Feed, **anche con l'app dello store**: il posto esatto, la
     strada fatta dalla partenza, distanza e tempo, fino a circa un'ora dopo
     la fine. «Tutti»: in più, chi non ti segue vede sulla mappa una zona di
     500 m di dove eri 5 minuti prima. La mappa però ce l'ha solo l'app di
     prova, quindi oggi nessun altro.
  2. **Se non scegli niente: nessuno.** Si parte da «Nessuno» e nessuna live
     comincia da sola.
  3. **Notifiche.** Quando parti, a nessuno: la campanella «Avvisami quando
     parte» si accende solo dall'app di prova. Il tifo suona a te,
     «Ringrazia» a chi ha tifato: anche questi solo dalla mappa. L'unica cosa
     che può arrivare a chi ha l'app dello store è «Invita»: la persona
     riceve subito il messaggio, e l'uscita va nel Feed di tutti quelli che
     ti seguono.

  **Per smettere** durante un'attività: «Nessuno» sulla mappa (col passo 55
  toglie anche dal Feed di chi segue), o «Condivisione attiva» → «Smetti».

  **Cosa provare sul telefono.** L'app di prova sta solo sull'iPhone di Luca
  (un telefono registrato; prende il posto dell'app dello store). Il secondo
  account va su un altro telefono, con l'app dello store, e segue il primo
  da prima della partenza. I punti 7 e 8 vogliono la mappa anche dall'altra
  parte: il simulatore del Mac con l'app di prova vera (profilo EAS
  `preview-simulator`: una build, col sì dell'utente; in Expo Go la mappa
  resta spenta, perché lì il canale è vuoto). Col simulatore che pedala su
  un percorso del catalogo, i punti 7 e 8 si provano restando in casa.
  1. Feed → «Mappa»: si apre la mappa; con nessuno fuori lo dice in alto.
  2. Il tondo azzurro in alto a destra → «Chi mi segue».
  3. Parti con una corsa o una camminata: compare «Condivisione attiva» e il
     tuo punto sulla mappa, dove sei davvero.
  4. Dal secondo account: nel Feed c'è la tua live, e si apre.
  5. A telefono bloccato per qualche minuto il punto continua a muoversi.
  6. Alla fine il punto sparisce subito dalla mappa.
  7. Con «Tutti» (chiede i 18 anni), sulla mappa di un account che non ti
     segue: prima niente, poi una zona, mai la partenza; da fermo sparisce.
     Calcolato con la regola del server: a 10 km/h dal minuto 10, a 20 km/h
     dal minuto 7–8, **a piedi mai** (prezzo già detto nella scelta 17).
  8. Dalla mappa dell'altro: «Tifa» sulla scheda, chi corre sente un avviso
     e a fine attività ha «Ringrazia»; «Invita», e la scheda arriva in chat.
  9. Solo dopo il passo server 55: «Nessuno» a metà attività toglie il punto
     e la live dal Feed del secondo account; la registrazione va avanti.
  10. «1 dal vivo ora», in alto, si tocca: si apre l'elenco, prima chi segui.
      Toccata una riga, la mappa si sposta e si apre la scheda.
  11. **Con VoiceOver, da guardare con Luca** (chiesto dal Coordinatore il
      2026-12-25; dal simulatore non si può; 3 minuti, con qualcuno fuori).
      «Ehi Siri, attiva VoiceOver». Sulla pillola si sente «1 dal vivo ora»,
      pulsante; due tocchi e si apre l'elenco. Scorrendo verso destra si
      arriva alla riga: nome, sport, distanza, «Tempo» e il tempo. Due tocchi
      sulla riga: si deve sentire **subito il nome**, dalla scheda appena
      aperta. Se si sente altro, il salto al nome non funziona ed è da
      correggere. Poi «Ehi Siri, disattiva VoiceOver».
  12. **Una live programmata** (rilettura del 2026-12-26). Prima di partire,
      nel Feed, «Programma una live» per adesso; si parte con «Chi mi segue»
      e si tocca «Avvia la live». Dal secondo account: nel Feed c'è solo
      quella programmata, e dalla mappa il punto non sparisce.
  13. **Senza rete appena partiti** (facoltativo). Due secondi dopo la
      partenza, modalità aereo per un minuto, poi si toglie: entro un altro
      minuto il punto è sulla mappa. A fine attività sparisce subito.

- 2026-12-25: **etichette degli store, rilette sulle pagine ufficiali**
  (Google, «Data safety»: support.google.com/googleplay/android-developer/answer/10787469;
  Apple: developer.apple.com/app-store/app-privacy-details).
  - **Google**: «condiviso» è un dato passato a un'altra organizzazione, e
    gli altri iscritti non lo sono; un invio scelto dalla persona, che se lo
    aspetta, è comunque escluso. Il punto approssimato (cella di 500 m) resta
    «posizione precisa»: l'«approssimativa» comincia da 3 km².
  - **Apple**: «Precise Location» è già dichiarata, legata all'account, per
    il funzionamento dell'app; lo scopo resta quello.
  - **Proposta**: nessuna riga cambia; in `DEPLOY.md` G.7 si aggiunge «e agli
    altri iscritti, se la persona accende la mappa Live».
  - **Non è una certezza**: nessuna delle due pagine parla di dati mostrati
    agli altri iscritti della stessa app. È la lettura già usata per «Share
    live» (TASK-424, scelta 10). Decide l'utente, con la parte G.

- 2026-12-25: **il passo server 54 è fatto** (1973852f, detto dal
  Coordinatore): `0134` e `0136` applicate, `POST /users/{id}/outing-invites`
  risponde. A #2501 manca il passo 55, con #2517 dentro.

- 2026-12-26: **rilettura indipendente di #2501** (su db70ecb8, voluta dal
  Coordinatore): nessun blocco, la privacy tiene in elenco, scheda e
  VoiceOver. Sei correzioni sue, **in 414f4232**, ognuna con la prova che sul
  codice di prima fallisce. Scelte tecniche decise dall'agente su delega
  dell'utente.
  - **Posizioni vecchie sotto «dal vivo ora»** con la rete muta: conta l'età
    dell'ultima risposta buona. Oltre 75 secondi (60 fino alla seconda
    rilettura) le persone vanno via, al giro dopo (quindi al più 90 secondi)
    e subito quando si torna all'app; `GET /live-map` si taglia a 20 secondi
    invece di 30.
  - **«Avvia la live» di una programmata** non faceva niente con la live
    della mappa già accesa. Ora la live che l'app ha fatto da sola è un
    segnaposto: cede il posto alla prima che la persona chiede, senza
    domande, e quella nuova va sulla mappa come sua (`made_for_map` falso).
    Nessuna viene fermata dal telefono: la chiude il server quando ne nasce
    un'altra, così se la nuova non parte quella di prima va avanti. Toccato
    mentre il segnaposto sta nascendo, aspetta. Con una live **propria** già
    accesa chiede prima: frase nuova, sotto.
  - **Rete persa appena partiti**: la live non si ritira più. Resta, e la
    mappa si richiede quando il server risponde di nuovo a un aggiornamento
    (niente timer: a telefono bloccato gli aggiornamenti vanno col GPS). Si
    ritira solo se il server rifiuta. Contano come guasto, non come rifiuto,
    anche il suo errore interno, «database occupato» e «troppe richieste».
  - **Una live usata non si ferma più**: se la persona l'ha mandata in chat
    o ne ha preso il link mentre la mappa la rifiutava, va avanti fuori dal
    Feed; se ha scelto lei chi la vede nel Feed, resta com'è.
  - **VoiceOver**: il salto al nome parte in un turno a parte; prima partiva
    quando la scheda non era ancora sullo schermo. Resta da sentire su un
    iPhone (punto 11 della prova).
  - **Android**: «indietro» chiude elenco, scheda o «Chi può vedermi», poi la
    mappa. Elenco e scheda rimasti senza persone si chiudono e non si
    riaprono da soli. Chi non si segue sta in ordine di nome: l'ordine del
    server diceva chi era partito dopo. La pausa di chi non si segue non
    arriva più nemmeno alla mappa.
  - **Frase nuova, da approvare**: «Avviare la live «…»?» con «Così si ferma
    la live che stai condividendo adesso.», e i due pulsanti già approvati
    («Non stavolta», «Avvia la live»).
  - **File**, ok del Coordinatore: `useLiveMap.ts`, `liveMapApi.ts`,
    `useLiveMapAtStart.ts`, `liveShareStore.ts`, `usePlannedStart.ts`,
    `LivesRow.tsx` con le loro prove, le quattro lingue, `docs/UI.md`;
    nuovo `mapStandIn.test.tsx` (le due partenze insieme, con lo store vero e
    un server finto). Gli ultimi tre file li tocca anche la C2 di 597
    (#2569): avvisata.
  - **Provato** sul Mac con gli strumenti veri: tipi, lint, 334 test di
    jest; e 38 errori messi apposta, tutti presi. La CI su 414f4232 **non è
    partita**: #2501 è in conflitto con main su una riga di
    `fixtureContract.test.ts` (resta «live-video-state», va via
    «message-outing»). È una bozza in coda: main si unisce una volta sola, al
    «tocca a te» del Coordinatore.
  - **Restano fuori, da sapere**: se si perde la risposta del server mentre
    una live **nasce**, quella resta aperta lì fino a 24 ore senza telefono,
    come oggi per ogni live. Il foglio «Condividi live» aperto mentre parte
    una live propria resta muto (`LiveShareButton.tsx`, ora di 597). Chi ha
    sia la campanella sia «Avvisami» su una programmata può ricevere due
    notifiche in quel primo mezzo minuto.

- 2026-12-26: **seconda rilettura di #2501** (sul delta fino a 414f4232):
  nessun blocco, nessuno vede più di quanto la persona permette. Quattro
  ritocchi, scritti in 32be5f8e dopo l'unione con main (c1cfc6cd); caricati
  il 27-12 con 0e9950a0.
  - **Dopo «Stop sharing» la catena finisce**: una live fatta poi a mano per
    un amico poteva finire sulla mappa, se la richiesta di quella fermata era
    ancora aperta. Lo store conta quante volte non c'era più nessuna live
    (`liveShareOffs`), e la catena va avanti solo se il conto è lo stesso.
  - **Una programmata che non parte si dice**, se quella di prima va avanti:
    prima «Condivisione attiva» restava uguale. Vale per tutti, non solo
    nell'app di prova.
  - **«Nessuno» anche dal telefono** (`leaveMapNow`, da
    `LiveMapSetting.tsx`): quella fatta dall'app si ferma subito, senza
    aspettare il prossimo aggiornamento (un minuto in pausa) né che la mappa
    venga richiesta. Se la persona l'ha usata esce dal Feed di chi segue.
  - **Piccole**: l'età si conta da quando la richiesta è partita, anche con
    l'orologio del telefono spostato indietro; il giro non scavalca una
    richiesta ancora in viaggio; il gesto di uscita di VoiceOver chiude
    elenco o scheda, poi la mappa.
  - **Due frasi, approvate il 27-12** (scelta 30); valgono per l'app di tutti
    dal prossimo aggiornamento: «Così si ferma la live che stai condividendo adesso.» e
    «La live programmata non è partita. Quella che stai condividendo adesso
    va avanti.»
  - 52 errori messi apposta, tutti presi.

- 2026-12-26: **G1-8: una live finisce anche se manca la rete** (chiesta dal
  Coordinatore, lista dei file approvata). **PR #2588**, in main
  il 27-12 (e7b52fec), prima di #2501, per l'uscita pubblica. Prima, per ogni live e
  per tutti: se la rete manca alla fine o su «Smetti», il telefono ci prova
  per meno di un minuto e poi rinuncia. La live resta «LIVE» nel Feed e nel
  link fino a 24 ore, ferma all'ultimo punto arrivato.
  - **Come**: quando una live nasce il telefono ne scrive l'id in un file
    suo, con l'account; lo toglie quando il server ha sentito la fine. Se
    non l'ha sentita la rimanda quando l'app si apre, quando torna davanti, e
    ogni 30 secondi finché è davanti: la fine coi suoi numeri se l'attività è
    finita, lo stop se era «Smetti». Solo con
    lo stesso account dentro. Dopo 24 ore la riga va via: la live è scaduta
    da sola. Sul telefono niente posizioni né battito.
  - **Deciso scrivendolo** (dall'agente su delega dell'utente): ad app aperta
    dieci tentativi, a 30 secondi e poi sempre più radi, poi niente finché
    non torna davanti; più di un'ora dopo la fine la live si ferma invece di
    dirsi «finita» per un'altra ora; una riga per account, perché una live
    nuova fa chiudere al server quelle di prima; **un controllo di sicurezza
    aperto non finisce mai in silenzio**: se l'app si era chiusa a metà, il
    telefono chiede prima al server e in quel caso non tocca la live.
  - **Dopo la rilettura** (27-12, `out/coordinatore/review-2588.md`; decise
    dal Coordinatore): **una live che nessuno ha finito resta com'è finché la
    sua attività va avanti**, in corso o in pausa. Prima della correzione la
    PR la chiudeva alla riapertura: chi segue perdeva l'ultimo punto e
    leggeva «Sharing stopped» con la persona ancora fuori, peggio di oggi. Si
    chiude quando l'attività finisce o viene scartata, all'apertura se non
    c'è niente da riprendere, subito se si accende una live nuova. Vale per
    tutte le registrazioni con «Condividi live»: il file della corsa (corsa,
    bici, volo, acqua, partite all'aperto), palestra, piscina. Partite al
    chiuso, yoga e pilates quel pulsante non ce l'hanno; una prova diventa
    rossa se nasce una schermata nuova che alimenta una live. Inoltre: una
    live respinta dal server a metà (401, 404, 410) non si scrive più come
    «Smetti», così il controllo di sicurezza viene chiesto lo stesso; i
    numeri della fine restano quelli della fine, anche se intanto si apre
    un'altra attività; con l'app solo sospesa oltre un'ora la live si ferma,
    come dal file.
  - 446 test veri sul Mac; 47 errori messi apposta e tutti presi. Da provare su un
    telefono: modalità aereo un minuto prima di finire, poi la rete; e l'app
    chiusa a mano a metà corsa, poi riaperta.
  - **File nuovi**: `liveShare/liveEnds.ts` (la lista),
    `liveShare/useLiveEnds.ts` (quando rimandare) e
    `liveShare/activityGoesOn.ts` (se l'attività va avanti; legge soltanto i
    file di corsa, palestra e piscina), con le loro prove;
    `account/phoneOwnersLiveEnds.test.ts`.
  - **File cambiati**: `liveShare/liveSharer.ts` (dice se la fine è stata
    sentita) e `liveShare/liveShareStore.ts`, con le loro prove;
    `account/phoneOwners.ts` (un account cancellato porta via la sua riga);
    `App.tsx` (una riga, il gancio); `docs/UI.md`.
  - Circa 200 righe più le prove. Solo app: niente server, niente build,
    nessuna frase nuova. `liveShareStore.ts` lo tocca anche la C2 di 597.
  - **Non copre** un telefono spento per sempre, né una live nata mentre la
    risposta del server si perdeva (il telefono non ne sa l'id). Per quelle
    serve una regola del server, a parte: una live muta da N minuti non si
    dice più «LIVE» (`planned_lives.SHARE_ON`). N è una scelta di prodotto.
  - **Una frase che oggi non è vera**: senza rete «Smetti» dice «Nessuno
    potrà più seguirti». Con la G1-8 lo diventa quando torna la rete.
- 2026-12-27: **#2501 caricata sopra main con #2588 e #2592** (0e9950a0):
  un'unione sola, un solo file in conflitto (`liveShareStore.ts`). Resta
  bozza fino al passo 55.
  - **Nuovo nell'unione**: mentre una live ne sostituisce un'altra lo stato è
    «in partenza», ma quella di prima sta ancora trasmettendo. Lo store ora
    ricorda quale (`sentId`): «Smetti» o la fine in quel momento, senza rete,
    valgono anche per lei. L'account di una live nuova è quello di quando è
    stata chiesta, anche se prima aspetta quella della mappa.
  - **«Nessuno» con l'app riaperta a metà corsa**: la live fatta dalla mappa
    la ferma il server (`made_for_map`, #2517); il telefono non ne sa più
    niente e non serve.
  - **Avvisi con più di tre pulsanti** (TASK-720): quelli della #2501 ne hanno
    due, `ui/noLongAlert.test.ts` è verde.
  - **Provato**: 1804 test veri sul Mac, tipi e stile; 102 errori messi apposta, tutti presi.
- 2026-12-27: **rilettura finale di #2501** (su 0e9950a0, due lettori;
  `out/coordinatore/review-2501-final.md`): nessun blocco; con la mappa
  spenta, 528 sequenze a caso identiche a main. Un giro solo di correzioni
  (e2999776):
  - **Per tutti.** Un sì a una programmata dato ad attività finita (la corsa
    chiusa dall'orologio, la domanda ancora lì) non fa più partire niente:
    prima apriva una live che nessuno chiudeva, e ci finivano le posizioni
    dell'attività dopo. Una domanda per volta (due secondi, così una sparita
    senza risposta non blocca niente) e, dopo il sì, si ricontrolla cosa è
    acceso. «Quella che stai condividendo adesso va avanti» si dice solo
    quando il server l'ha detto.
  - **La live senza risposta** (`liveEnds.ts`, `useLiveEnds.ts`): il telefono
    scrive che ne chiede una prima di chiederla. Se la risposta si perde la
    cerca in `GET /lives` fra le proprie: accesa, mai aggiornata (nessun
    telefono la conosce) e non sua. La programmata che la persona aspetta
    ancora si riprende (`takeLostLive`), ogni altra si ferma; vale anche per
    quella fatta dall'app per la mappa, e «Nessuno» la fa cercare subito.
    Niente server. Una col solo link in quella fila non c'è: resta aperta lì
    fino a 24 ore, ma quel link non l'ha mai avuto nessuno.
  - **Mappa e inviti.** Il modulo non si chiude mentre l'invito parte;
    gesto di uscita di VoiceOver nel modulo; una sessione finita esce
    dall'account invece di dire «Nessuna connessione».
  - **Provato**: 554 test veri sul Mac, tipi e stile; 33 errori nuovi messi apposta e i 102 di prima,
    tutti presi.
  - **Lasciati, piccoli** (nessuno mostra più del dovuto):
    - un'attività iniziata entro 45 secondi dalla fine di un'altra senza
      rete non va sulla mappa, e non si offre la programmata;
    - account cambiato con una live ancora accesa: quella resta aperta sul
      server finché l'app non si riapre col primo account, o 24 ore;
    - «Chi mi segue» scelto a mano in «Live nel Feed»: con «Nessuno» il
      server la ferma, il telefono la dice accesa fino al prossimo invio (15
      secondi, un minuto in pausa). Servirebbe una regola sola;
    - una programmata ripresa dopo una risposta persa non va sulla mappa da
      sola, se nel frattempo il telefono ha saputo che quella di prima era
      finita.
  - **Dell'altra sessione**: il gesto di uscita in `LiveViewScreen.tsx` (file
    di #2587, 667 B).
- 2026-12-27: **da decidere (Luca): la live che riparte con la corsa.** Oggi,
  e anche dopo #2588, se il telefono chiude MuW a metà corsa la corsa si
  riapre e va avanti, ma la live resta ferma all'ultimo punto fino alla fine.
  La proposta: riparte la stessa live, con lo stesso link. Rimette in giro la
  posizione senza un tocco della persona, quindi decide Luca; la domanda la
  porta il Coordinatore dopo l'uscita pubblica, col sì **solo se la corsa è
  la stessa ed è stata riaperta entro 10 minuti** (quando va avanti da sola,
  TASK-304). PR a parte.
  - **Come riconosce la corsa**: dall'ora del suo primo punto, che non cambia
    mai ed è uguale quando il file si riapre (lo stesso segno che usa
    `runJournal.ts`). Si scrive accanto all'id della live. Una corsa diversa
    non può mai prendersela: chi ha il link vedrebbe posizioni non sue.
  - **Cosa si scrive in più sul telefono**: quell'ora e il link già dato. Se
    il server ne facesse uno nuovo, il vecchio si spegnerebbe.
  - **Partono solo i punti da lì in avanti**; quelli di prima sono già
    arrivati. In pausa la live riparte in pausa.
  - **Con un controllo di sicurezza aperto** evita un falso allarme: oggi il
    server non sente più il telefono e dopo 20 minuti chiede «Tutto ok?».
  - **Senza percorso** (palestra, piscina) non c'è un primo punto: servirebbe
    la chiave dell'allenamento. Fuori dalla proposta.
  - **Pronto a parte**: ramo `wip/TASK-592-live-goes-on-with-its-run`
    (1d6a2a69, caricato senza PR), copia in `out/TASK-592/ripresa/`. Scritto sulla
    #2588 di prima della rilettura: va riportato, e manca il limite dei 10
    minuti. Da coprire con prove due punti: una live nuova che chiude quella
    lasciata, e l'attesa della corsa che non dura per sempre.

- 2026-12-27: **la live è della registrazione in cui è stata accesa** (PR
  **#2612**, d84f61d8, da main con #2569 dentro). Due registrazioni possono
  andare avanti insieme: un allenamento in palestra rimpicciolito (TASK-633)
  sotto una corsa. Ogni live sa di chi è (`liveRecording.ts`: percorso,
  palestra, piscina): solo quella registrazione le dà numeri e punti, solo la
  sua fine la chiude, solo la sua schermata dice «Sharing live». Con accesa la
  live dell'altra il pulsante non c'è. Riletta
  (`out/coordinatore/review-2612.md`): si può unire, entra a CI verde.
  - **Rimasto aperto, per la #2501**: chi ha scelto «Chi mi segue» o «Tutti»
    e parte a correre con accesa la live della palestra **non compare sulla
    mappa** per quella corsa: sbaglia dal lato sicuro, ma nessuno glielo dice.
    E sulla corsa non può accendere la sua finché va avanti l'altra. Da
    aggiungere lì: «Share live» anche con accesa quella dell'altra, con la
    domanda già approvata (scelta 30: «Così si ferma la live che stai
    condividendo adesso.»), e cosa fa la mappa in quel caso.
- 2026-12-27: **IN PAUSA. Da dove si riprende**, in quest'ordine:
  1. **#2612** (d84f61d8), riletta: la unisce il Coordinatore a CI verde.
  2. **#2501** (bozza, e2999776): i punti 1–6 della rilettura finale sono
     dentro. Va unita a main con #2569 e #2612; i conflitti sono in
     `liveShareStore.ts`, `useLiveEnds.ts`, `usePlannedStart.ts`,
     `useLiveMapAtStart.ts`, `LivesRow.tsx` e nelle loro prove. Da tenere a
     mente:
     - in `begin()` la registrazione della live cambia solo quando quella
       nuova è fatta (`adopt`): fino ad allora trasmette ancora la vecchia; e
       `cancelled` lo mette solo la fine della registrazione nuova;
     - gli avvii passano da `startLiveAsking` e `startPlannedAsking`
       (`safetyCheckin/openCheckinAsk.ts`), che chiedono del controllo
       ancora aperto; il motivo «risposta persa» deve attraversarli;
     - con accesa la live della palestra la mappa non deve prendere quella, né
       chiuderla da sola;
     - «Condividi live» sulla corsa con accesa quella della palestra: ora il
       pulsante non c'è; si può rimettere con la domanda della scelta 30.

     **I punti minori della rilettura di #2612**, da chiudere qui. Serve una
     lettura dello store che dica di quale registrazione è la live accesa.
     - *Presto*: in una partita a tutto schermo e in vasca, con accesa la live
       della palestra, non c'è modo di fermarla da lì, perché la barra
       dell'allenamento sta sotto. Un comando piccolo che apra
       `confirmStopSharing()`, almeno in `PlayRun` e `PoolSwimScreen`.
     - *Prima di accendere il controllo di sicurezza*
       (`SAFETY_CHECKIN_ON`): `shareOneOn` e `arm()` in `LiveShareButton.tsx`
       solo sulla live della propria registrazione, altrimenti il foglio si
       chiude; e `activityGoesOn("track")` in `checkinStore.ts`,
       `activityEnded`, con una prova di un allenamento che va avanti mentre
       la corsa finisce.
     - *Prima della mappa Live* (`LIVE_MAP_ON`): `goOnMapAtStart` e
       `remember()` dei tifi (`useCheersDuring.ts`) solo su una live con un
       percorso; una d'altro genere non va messa sulla mappa, né dà i suoi
       tifi alla fine della corsa.
     - *La programmata accettata dopo la fine della corsa*: il sì è già
       chiuso in e2999776 (`startOwnPlanned`); manca il controllo anche prima
       di fare la domanda, in `usePlannedStart`.
     - *Il volo con «Share live at start» e la programmata* che non partono
       perché è accesa la live dell'altra non lo dicono. Dirlo lì, con il modo
       di fermarla e condividere questa: servono parole, quindi una scelta di
       Luca.
  3. **Una scelta di Luca, già chiesta e senza risposta**: chi parte con
     «Nessuno» e a metà attività sceglie «Chi mi segue» o «Tutti» compare
     subito sulla mappa, o dall'attività dopo? Proposta: subito, senza testi
     nuovi. È pronta e provata nel ramo `wip/TASK-592-join-map-halfway`
     (70268e51), da portare nella #2501 solo col suo sì; col no servono parole
     nuove in cinque lingue.
  4. Il passo 55 del server; poi **un** giro di simulatore (foto di «Invita»,
     dell'elenco e della domanda), l'app di prova e la prova sul telefono.
  5. Dopo: la live che riparte con la corsa (qui sotto, «da decidere»), codice
     nel ramo `wip/TASK-592-live-goes-on-with-its-run` (1d6a2a69). Una live
     scritta senza la sua registrazione non riparte mai.
  - Per 597: `activityEnded` in `checkinStore.ts` è fra i punti qui sopra, da
    chiudere prima di accendere il controllo di sicurezza; lì anche guardare
    se la live accesa è quella del controllo, non solo se ce n'è una.

## Esito

*(a fine task)*
