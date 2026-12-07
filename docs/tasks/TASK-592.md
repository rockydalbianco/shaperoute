# TASK-592 — La mappa Live e il tifo dal vivo

**Stato**: In corso — parte 0 (solo documenti; scelte di prodotto in corso,
una alla volta)
**Fase**: 5 · **Branch**: `docs/TASK-592-part-0` (parte 0, senza PR: entra
col lotto di documenti del Coordinatore) · **ADR**: ADR-0456 (riservato, si
scrive a scelte finite) · numeri dal Coordinatore (fork 5, 2026-12-08)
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
5. **Cosa vuol dire «invitare»** — chiesto il 2026-12-08, in attesa: A
   invitare una persona a uscire insieme, dalla sua scheda (proposta
   dell'agente), B invitare in MuW chi non ce l'ha.

### Domande ancora da fare

- Chi può tifare (chiunque vede la live, o solo chi è seguito / segue).
- Come arriva il tifo a chi fa l'attività: notifica, vibrazione, voce;
  quanti al minuto; come si spegne.
- Il «grazie» a fine attività: un tocco per tutti, o uno per persona.
- La push «il tuo amico è partito»: spenta o accesa di partenza, e per chi.
- Cosa vuol dire «invitare».
- Quanto è approssimato il punto per gli sconosciuti e cosa mostra la
  scheda di uno sconosciuto (nome e foto, o solo sport e numeri).
- I testi (inglese e italiano, poi de/fr/es), la frase della privacy e la
  scheda App Privacy: ognuno col sì dell'utente.

## Proposta (da completare a scelte finite)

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

### Le parti (provvisorie; la lista dei file di ognuna va al Coordinatore prima del codice)

- **A — Server, la preferenza e la mappa**: la preferenza «chi mi vede»,
  l'elenco delle live nel riquadro con posizione esatta o approssimata
  secondo chi chiede. Migrazione (numero dal Coordinatore con la lista).
- **B — Server, il tifo**: mandare un tifo a una live, limiti, blocchi,
  push a chi fa l'attività; il «grazie». Migrazione.
- **C — Server, «è partito»**: la push ai follower che l'hanno chiesta.
- **D — App, la mappa**: il pulsante «Map» nel Feed, la mappa, la scheda,
  la preferenza in «Settings».
- **E — App, il tifo**: i pulsanti nella schermata dal vivo, l'arrivo
  durante l'attività, il «grazie» a fine.
- **F — Orologio** (nativo): il tifo sull'Apple Watch. Bozza fino al
  prossimo taglio nativo.
- **G — Privacy e accensione**: testi di privacy app e sito, etichette
  degli store, poi l'interruttore.

### Cosa tocca di condiviso (dal Coordinatore, 2026-12-08)

- `App.tsx`, le tabelle `i18n`, `notifications/`, i file della privacy
  (app e sito), il target dell'orologio.
- `notifications/` e `ProfileLayer` sono di TASK-574 C2 (#2183) fino al
  merge; l'orologio è di TASK-585/586/587; TASK-495 E (chat di gruppo) e
  TASK-567 toccano le push.

### Privacy (bozza, ogni testo col sì dell'utente)

- È la prima volta che MuW mostra la posizione dal vivo di una persona **a
  chi non ha scelto lei, uno per uno**: va detto chiaro dove si accende, con
  cosa vede un follower e cosa vede uno sconosciuto.
- Riga per la privacy dell'app e del sito (sezione «Sharing live»): con
  «Followers» chi ti segue vede sulla mappa dove sei mentre fai sport; con
  «Everyone» anche gli altri vedono un punto approssimato, senza partenza
  né arrivo; si spegne quando vuoi e i punti si cancellano a fine attività.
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
```

A fine parte 0, nello stesso branch: la voce in `docs/STATUS.md`, la riga
in `docs/INDEX.md`, ADR-0456 in `docs/DECISIONS.md`. Le liste delle parti
A–G si scrivono qui a scelte finite e vanno al Coordinatore prima del
codice.

## Fuori scope

- La fila «Live» del Feed e le sue regole (TASK-468, scelta 7).
- Il link web di TASK-424.
- Le uscite e la chat di gruppo (TASK-495, TASK-309).
- Classifiche, sfide, segmenti.
- Qualunque codice, migrazione o prova in questa parte.

## Avanzamento

- 2026-12-08: numeri dal Coordinatore; scelte 1–4 prese; scelta 5 chiesta.

## Esito

*(a fine task)*
