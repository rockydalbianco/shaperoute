# TASK-667 — La pagina Live a due sezioni: video esterno, dati e commenti in tutti gli sport

**Stato**: In corso · parte 0 (soli documenti) **chiusa il 2026-12-22**
(scelte 0–6, 8–11 e 13 dell'utente, ADR-0486; 7 e 12 si chiudono con le
parti); **parte A** (prova del lettore) **chiusa il 2026-12-25**: codice
in `main` (#2439, #2467), provata dall'utente su iPhone; **YouTube dentro
la pagina, Twitch pulsante che apre fuori** (scelta 6 chiusa); Android
non verificato; **parte B** (il video nella pagina Live) **partita il
2026-12-25**: B1 server = PR #2532 (bozza, «pronta» al Coordinatore), B2
app e B3 dopo
**Fase**: 5 · **Branch**: `docs/TASK-667-part-0` (parte 0, senza PR: lo
unisce il Coordinatore nel lotto dei documenti);
`docs/TASK-667-part-a` e `docs/TASK-667-part-a-outcome` (esito della
parte A, senza PR)
**ADR**: ADR-0486, dal Coordinatore (2026-12-22), scritta alla chiusura
delle scelte: dice cosa cambia di ADR-0469 (scelta 2 allargata alle
attività singole; il link mostrato dentro la pagina) e di ADR-0456
(commenti liberi per chi ti segue). Nessuna migrazione riservata: il
numero si chiede con la lista dei file della parte che ne ha bisogno.
**Nativo**: nessun modulo nuovo per quanto provato nella parte A
(`react-native-webview` 13.16.1 è già nell'app), quindi via OTA; da
confermare con la prova su iPhone e Android. Se quella prova chiede un
modulo nativo, quella parte va in coda al taglio nativo.
**Fuori dai tre filoni** fissati dall'utente il 2026-11-26: la parte 0 si
scrive perché l'ha chiesta l'utente; quando parte il codice lo decide lui.

## Da dove viene

Richiesta dell'utente del 2026-12-22: «POSSIBILITà IN TUTTI GLI SPORT DI
FARE UNA DIRETTA VIDEO ANCHE CON TUTTI I DATI DELL'ALLENAMENTO MAGARI CON
DUE SEZIONI TIPO TWITCH TV ANCHE PUOI COMMENTARE IN DIRETTA...».

La richiesta tocca tre scelte dell'8 dicembre (sotto). L'agente le ha
mostrate all'utente coi costi del video ospitato (≈ $0,06 per
ora‑spettatore, TASK-593) e ha chiesto: il video di YouTube/Twitch mostrato
dentro la pagina Live di MuW, oppure il video trasmesso da MuW. L'utente ha
toccato prima «Video dentro MuW» e l'ha corretta subito: **«NO SCUSA IL
LINK»** (2026-12-22). Vale il link (scelta 0).

Numeri 667 e ADR-0486 dal Coordinatore (2026-12-22): task nuovo, non una
parte della 593.

## Obiettivo

Una pagina Live, in tutti gli sport dove oggi c'è «Share live», fatta così:

- **in alto il video**, che resta su YouTube o Twitch e si guarda dentro
  MuW col lettore ufficiale della piattaforma;
- **sotto due sezioni**: i **dati** dell'allenamento (mappa, distanza,
  tempo, passo: quelli che la live ha già) e la **chat** coi commenti in
  diretta.

MuW non riceve, non distribuisce e non conserva video. Fino alle risposte
dell'utente niente è promesso e niente è visibile nell'app.

## Cosa cambia rispetto alle scelte dell'8 dicembre

| Scelta di allora | Cosa diceva | Cosa diventa |
|---|---|---|
| ADR-0469, scelta 2 | il video solo per le partite, non per le attività singole | anche le attività singole, in tutti gli sport (richiesta dell'utente del 2026-12-22) |
| ADR-0469, scelta 3 | un pulsante «Watch live» che porta fuori da MuW | resta un link a una diretta esterna, ma il video si guarda **dentro** la pagina Live; il pulsante che apre fuori resta come riserva |
| ADR-0469, punti 4 e 5 | MuW non riceve né conserva video; nessun video trasmesso da MuW prima della società | **invariati** |
| ADR-0456 (592), «solo tifi pronti» | durante l'attività solo tifi a un tocco, niente testo libero | chi ti segue può scrivere commenti liberi nella chat della live (scelta 1, 2026-12-22); per gli sconosciuti **invariato**: solo i quattro tifi pronti |

## Cosa esiste già

- **La live** (TASK-424, ADR-0352; TASK-468, ADR-0381), in produzione:
  `LiveViewScreen` con mappa, distanza, tempo e passo, riletta ogni 10 s
  (`LIVE_VIEW_EVERY_S`); la pagina web `site/live` per chi ha il link. Chi
  può aprire una live lo decide `live_shares.py` (destinatari, chi ti
  seguiva prima della partenza, chi ha il link).
- **Mappa Live e tifo** (TASK-592, ADR-0456): in `main`, spenta
  (`LIVE_MAP_ON = false`). Gli sconosciuti vedono una cella di 500 m, in
  ritardo di 5 minuti, e possono mandare solo i quattro tifi pronti.
- **Il link «Watch live» sulle partite** (TASK-593 parte A): deciso, non
  costruito; aspetta la 579 E.
- **Blocco e segnalazione** (`moderation.py`, TASK-121, ADR-0228): il
  blocco separa due persone nei due sensi; `POST /reports` vale per
  disegni, commenti, persone, uscite di gruppo, messaggi privati; ogni
  segnalazione arriva per email a chi gestisce l'app con un link che
  nasconde la cosa. Non c'è ancora: il commento di una live e il link
  video di una live.
- **Chat**: la chat di gruppo (495 E) rilegge ogni 5 s
  (`READ_EVERY_MS`), senza connessione sempre aperta.
- **Server**: un Hetzner CAX21. In questo task non ci passa nessun video.

## I punti che decidono fattibilità e costo

### (a) Mostrare il video esterno dentro l'app

Regole lette il 2026-12-22 sulle pagine ufficiali (in fondo, «Fonti»).

**YouTube**

- Solo il lettore incorporato ufficiale, grande almeno 200×200 px
  (consigliato 480×270 in 16:9).
- **Niente davanti al lettore**, nemmeno in parte, e nessun tocco sul
  lettore che faccia partire azioni nostre. Conseguenza: dati e chat
  stanno **sotto** il video, mai sopra; nessun punteggio o numero di MuW
  sovrimpresso al video.
- La riproduzione automatica parte solo col lettore visibile per più di
  metà; un solo lettore automatico per schermo.
- Dentro un'app il lettore deve sapere chi lo incorpora (intestazione
  Referer, che in una WebView è vuota): la pagina va caricata con un
  indirizzo di base o col Referer impostato. La pagina ufficiale non dice
  se basta una pagina https del nostro dominio aperta nella WebView:
  **da provare sul telefono**.
- `playsinline=1` e la WebView con la riproduzione in linea, altrimenti su
  iPhone il video va a tutto schermo e le due sezioni spariscono.
- Chi possiede il video può vietare l'incorporamento: in quel caso resta
  il pulsante che apre YouTube (non verificato per le dirette: da provare).

**Twitch**

- Parametro `parent` obbligatorio col dominio che incorpora, e dominio con
  certificato: il lettore deve stare in una pagina https nostra (per
  esempio su `getmuw.app`) aperta nella WebView.
- Lettore grande almeno **400×300 px**: molti iPhone in verticale sono
  larghi meno di 400 punti. In verticale la misura minima non si rispetta
  senza rimpicciolire la pagina: da provare, e da decidere (scelta 6).
- Il lettore non va coperto da altri elementi.
- Le pagine ufficiali **non dicono** se l'incorporamento dentro un'app è
  ammesso o no: nessuna promessa su Twitch prima della prova.
- La chat di Twitch è un incorporamento a parte: non si usa, la chat è
  quella di MuW.

**Ritardo.** Il video esterno arriva più tardi della realtà (dipende dalla
piattaforma e da come trasmette chi filma; cifra da misurare nella prova,
non letta oggi), mentre i dati di MuW si aggiornano ogni 10 s: video e
numeri non sono allineati al secondo. Va detto a chi guarda.

**Modulo nativo.** Non previsto: la WebView c'è già. La prova della parte A
lo conferma o lo smentisce prima di qualsiasi promessa.

### (b) Chi trasmette, in pratica

- Chi trasmette avvia la diretta su YouTube o Twitch (con l'app della
  piattaforma o una videocamera) e incolla il link in MuW quando condivide
  la live.
- Funziona bene col telefono fermo su un cavalletto (palestra, yoga,
  campo, bordo vasca), con un secondo telefono o una action cam. Col
  telefono in tasca mentre si corre non c'è niente da filmare.
- Lo stesso telefono che registra con MuW e trasmette con un'altra app:
  da provare (batteria, calore, dati mobili).
- **Quando MuW usa la camera** (il campo filmato, TASK-663 parte A: video
  e punteggio dal watch) lo stesso telefono non può anche trasmettere con
  l'app di YouTube o Twitch: la camera serve a un'app sola. Segnalato
  dalla sessione della 663 il 2026-12-22. Le strade: (1) un secondo
  telefono per la diretta; (2) si sceglie tra registrare in MuW e
  trasmettere; (3) MuW manda lui il video a YouTube dal telefono, senza
  passare da un server nostro. La (3) non è un video ospitato né un
  servizio a pagamento, ma è «video trasmesso da MuW»: ADR-0469 punto 5
  non la nomina, quindi la decide l'utente (scelta 13). Chiede un modulo
  nativo nuovo e l'accesso al canale YouTube di chi trasmette (condizioni
  di Google non lette oggi).
- Le piattaforme mettono condizioni loro a chi trasmette dal telefono
  (verifica dell'account, età minima, altro): **non lette oggi**, da
  rileggere prima di scrivere le istruzioni nell'app.

### (c) I commenti in diretta

- Oggi: solo tifi pronti, uno a persona ogni 5 minuti, che arrivano a chi
  fa sport come riga e vibrazione (ADR-0456).
- Il testo libero in diretta è contenuto degli utenti: Apple (linea guida
  1.2) chiede un filtro per il materiale offensivo, la segnalazione con
  risposta rapida, il blocco di chi abusa e un contatto pubblicato. Per
  post e messaggi c'è; va esteso al commento di una live: «Segnala» sul
  commento, chi è bloccato non scrive e non legge, chi ha la live può
  cancellare un commento e spegnere la chat. Un filtro di parole nel
  server non l'ho trovato (cercato in `moderation.py` e per nome): da
  verificare nella parte C e da decidere se serve.
- **Chi scrive** è la scelta 1. Chi apre la pagina web col link non ha un
  account: lì la chat non si scrive.
- **Chi fa sport** non legge mentre si allena: proposta, i commenti non
  vibrano (vibrano solo i tifi, come oggi) e si leggono alla fine.
- **Carico sul server**: nessuna connessione sempre aperta; rilettura ogni
  5–10 s solo con la sezione chat aperta, un limite di frequenza e di
  lunghezza per commento. Serve una tabella nuova (migrazione, numero dal
  Coordinatore con la parte C).
- **Privacy**: i commenti sono dati personali: copia dei dati (574),
  cancellazione con l'account, riga nuova nella privacy (5 lingue).

### (d) Chi vede

- Il video mostra **dove sei, adesso**. Agli sconosciuti la mappa Live dà
  apposta una cella di 500 m in ritardo di 5 minuti: un video annullerebbe
  quella protezione. Proposta: **gli sconosciuti non vedono mai né il video
  né la chat**; restano ai tifi pronti.
- Per gli altri il video segue chi può già aprire la live (scelta 2).

### (e) Il link

- Solo domini ammessi (YouTube, Twitch). Il server ricava dal link
  l'identificativo del video o del canale; l'app costruisce da lì
  l'indirizzo del lettore e **non apre mai un indirizzo qualsiasi** nella
  WebView.
- «Segnala» sul video, con lo stesso giro delle altre segnalazioni (email
  e link che lo nasconde).
- Quello che si vede nel video sta sotto le regole della piattaforma
  esterna; MuW modera il link.

### (f) Costi

- Video: zero per MuW.
- Chat: solo carico sul server attuale; nessun servizio a pagamento nuovo.
- Store: risposte sui contenuti degli utenti e fascia d'età da rileggere
  prima dell'accensione.

## Proposta di parti (nessuna approvata)

- **A — Prova sul telefono** (niente di visibile agli utenti): una pagina
  di prova che mostra una diretta YouTube e una Twitch nella WebView coi
  lettori ufficiali, su iPhone e Android. L'esito dice: YouTube sì o no,
  Twitch sì o no (anche sugli schermi stretti), come si passa il Referer,
  se serve un modulo nativo, quanto ritardo c'è. Come la prova di
  TASK-627: nessuna promessa prima dell'esito.
- **B — Il video sulla live** (server e app, dietro un interruttore
  spento): il campo del link quando si condivide la live, il lettore in
  alto in `LiveViewScreen`, i dati sotto, «Segnala» sul video, il pulsante
  di riserva che apre fuori.
- **C — La chat** (server e app, dietro un suo interruttore): tabella dei
  commenti, regole delle scelte 1 e 3–5, segnalazione, blocco,
  cancellazione, spegnimento; la sezione «Chat» accanto ai dati.
- **D — La pagina web** `site/live`: il lettore anche lì (file condivisi
  con la 597: turno dal Coordinatore).
- **E — Accensione**: testi della privacy, risposte agli store, foto, sì
  dell'utente.
- **Fuori**: il video trasmesso da MuW (dopo la società, ADR-0469 punto
  5). Le pagine delle partite (593 A) e il campo filmato (663 D) citano
  ADR-0486 per «dove vive il video».

## Scelte di prodotto (dell'utente, una per volta)

Le «proposte» sono previsioni: nessun codice parte da una previsione.

| # | Scelta | Proposta | Risposta |
|---|--------|----------|----------|
| 0 | Video trasmesso da MuW, o link esterno mostrato nella pagina Live | link esterno | **«NO SCUSA IL LINK»** (2026-12-22; prima «Video dentro MuW», corretta subito): vale il link |
| 1 | Chi può scrivere commenti liberi | solo chi ti segue, con «Segnala» e blocco; gli sconosciuti restano ai quattro tifi pronti | **«Sì, solo follower»** (2026-12-22): commenti liberi solo da chi ti segue, con «Segnala» e blocco; gli sconosciuti restano ai quattro tifi pronti. Scartata «Tutti possono scrivere». Da precisare con la parte C: chi ha ricevuto la live da te ma non ti segue |
| 2 | Chi vede il video | chi può già aprire la tua live (chi ti segue, i destinatari, chi ha il link); mai gli sconosciuti della mappa | **«Sì, così»** (2026-12-22): il video lo vede chi può già aprire la tua live; mai gli sconosciuti della mappa. Scartata «Anche gli sconosciuti» |
| 3 | I commenti arrivano a chi fa sport durante l'attività | no: vibrano solo i tifi; i commenti si leggono alla fine | **«Sì, tutte»** (2026-12-22, conferma delle proposte 3, 4, 5, 8 e 9 mostrate in chiaro): i commenti non vibrano, vibrano solo i tifi; si leggono alla fine |
| 4 | Quanto restano i commenti | 7 giorni, come i tifi | **«Sì, tutte»** (2026-12-22): 7 giorni, come i tifi |
| 5 | Chi ha la live può cancellare un commento e spegnere la chat | sì | **«Sì, tutte»** (2026-12-22): sì, tutte e due le cose |
| 6 | Piattaforme | YouTube dentro la pagina; Twitch dentro la pagina solo se la prova passa, altrimenti pulsante che apre fuori | **«Sì, così»** (2026-12-22): YouTube dentro la pagina; Twitch dentro la pagina solo se la prova sul telefono passa, altrimenti un pulsante che lo apre fuori da MuW. Scartata «Solo YouTube». **Chiusa il 2026-12-25, dopo la prova sul telefono: «Sì, pulsante»** alla domanda «Twitch resta il pulsante che apre fuori da MuW, su tutti i telefoni?». YouTube dentro la pagina; Twitch pulsante, uguale su ogni telefono (i motivi in «Esito della parte A») |
| 7 | Forma della pagina | video in alto, sotto due schede «Data» e «Chat»; bozza disegnata prima del codice | **«Sì, va bene»** (2026-12-22, alla bozza disegnata mostrata in chat): in alto il nome col pallino della diretta e «Close», poi il video; sotto due schede, «Data» (mappa, numeri, «Updated…», il tasto del tifo) e «Chat» (i commenti, ognuno con la bandierina per segnalarlo, e il campo per scrivere). Niente sopra il video. È la forma: colori e stile si vedono con le foto della parte B. **Precisata il 2026-12-25: «Sì, senza schede»** alla domanda «finché non c'è la parte C, la pagina Live resta senza la riga delle schede (niente scheda «Chat» vuota)?»: nella parte B sotto il video ci sono direttamente i dati; la riga «Data» \| «Chat» arriva con la parte C |
| 8 | Pagina web del link (`site/live`) | video sì, chat no | **«Sì, tutte»** (2026-12-22): video sì, chat no |
| 9 | Avviso a chi trasmette («mostri dove sei, adesso; chiedi a chi riprendi») | sì, una volta, prima di incollare il primo link | **«Sì, tutte»** (2026-12-22): sì, una volta, prima del primo link. Il testo esatto (5 lingue) resta da approvare prima del codice (scelta 12) |
| 10 | Minori in video e in chat | domanda aperta, senza un «sì» di partenza. Punto di partenza dell'agente: per il video valgono le regole della piattaforma esterna, e la chat è solo tra chi si segue | **«Sì, serve 18+»** (2026-12-22, alla domanda «Per aggiungere un video serve la conferma "18 anni o più", come sulla mappa?»): per aggiungere un video alla live serve la stessa conferma «I am 18 or older» della mappa Live (ADR-0456); la chat non ha regole in più. Scartata «No, tutti». Limiti detti all'utente: è una dichiarazione, MuW non verifica l'età; MuW non può impedire che un adulto riprenda dei minori (valgono le regole della piattaforma, l'avviso della scelta 9 e «Segnala») |
| 11 | Ordine delle parti | A (prova) → B (video) → C (chat) → D (web) → E | **«Sì, quest'ordine»** (2026-12-22): A (prova sul telefono) → B (video) → C (chat) → D (pagina web) → E (accensione). Scartata «Prima la chat». L'ordine non è il via al codice: quello parte sulla parola dell'utente e con la lista dei file al Coordinatore |
| 12 | Testi (5 lingue) e riga della privacy | mostrati in chiaro prima del codice che li usa | Testi della parte B (il video): **«Sì, approvo»** (2026-12-22), tabella «Testi della parte B». Testi della chat (parte C): **«Sì, approvo»** (2026-12-22), tabella «Testi della parte C». Riga della privacy: da mostrare prima dell'accensione, quando B e C hanno fissato i fatti |
| 13 | Quando MuW usa la camera (campo filmato): come si fa la diretta | secondo telefono, oppure si sceglie tra registrare e trasmettere; MuW che manda il video a YouTube dal telefono non adesso: una parte sua, più avanti, dopo uno studio | **«Sì, per ora così»** (2026-12-22): secondo telefono (o action cam), oppure si sceglie tra registrare in MuW e trasmettere. MuW che manda lui il video a YouTube dal telefono non adesso: una parte sua, più avanti, dopo uno studio. Scartata per ora «MuW manda a YouTube» |

## Testi della parte B (il video)

Proposti il 2026-12-22, mostrati all'utente in chiaro nelle cinque lingue.
**Non approvati finché la riga «Esito» non lo dice.** Il francese dà del
«tu» (TASK-590). Si riusano senza cambiarli i testi che l'app ha già:
«Data», «Chat», «Report», «Close», «Got it», «I am 18 or older», «Cheer».

| # | Dove | English | Italiano | Deutsch | Français | Español |
|---|------|---------|----------|---------|----------|---------|
| 1 | tasto nella condivisione della live | Add a video | Aggiungi un video | Video hinzufügen | Ajouter une vidéo | Añadir un vídeo |
| 2 | nome del campo | Video link | Link del video | Video-Link | Lien de la vidéo | Enlace del vídeo |
| 3 | riga sotto il campo | Start a live on YouTube or Twitch, then paste its link here. | Avvia una diretta su YouTube o Twitch, poi incolla qui il link. | Starte einen Livestream auf YouTube oder Twitch und füge den Link hier ein. | Lance un direct sur YouTube ou Twitch, puis colle son lien ici. | Inicia un directo en YouTube o Twitch y pega aquí el enlace. |
| 4 | errore sul link | Use a YouTube or Twitch link. | Usa un link di YouTube o Twitch. | Nutze einen Link von YouTube oder Twitch. | Utilise un lien YouTube ou Twitch. | Usa un enlace de YouTube o Twitch. |
| 5 | avviso, una volta (scelta 9) | Your video shows where you are, right now. Ask the people you film first. | Il video mostra dove sei, adesso. Chiedi prima alle persone che riprendi. | Dein Video zeigt, wo du gerade bist. Frag vorher die Menschen, die du filmst. | Ta vidéo montre où tu es, en ce moment. Demande d'abord aux personnes que tu filmes. | Tu vídeo muestra dónde estás, ahora mismo. Pregunta antes a las personas que grabas. |
| 6 | riga della conferma 18+ (scelta 10) | To add a video, confirm that you are 18 or older. | Per aggiungere un video, conferma di avere almeno 18 anni. | Um ein Video hinzuzufügen, bestätige, dass du 18 oder älter bist. | Pour ajouter une vidéo, confirme que tu as 18 ans ou plus. | Para añadir un vídeo, confirma que tienes 18 años o más. |
| 7 | pulsante di riserva che apre fuori | Watch on {platform} | Guarda su {platform} | Auf {platform} ansehen | Voir sur {platform} | Ver en {platform} |
| 8 | riga sotto il video | The video can be a little behind the numbers. | Il video può essere un po' in ritardo rispetto ai numeri. | Das Video kann etwas hinter den Zahlen liegen. | La vidéo peut avoir un peu de retard sur les chiffres. | El vídeo puede ir un poco por detrás de los números. |
| 9 | segnalazione del video | Report video | Segnala il video | Video melden | Signaler la vidéo | Denunciar el vídeo |
| 10 | chi trasmette toglie il link | Remove video | Togli il video | Video entfernen | Retirer la vidéo | Quitar el vídeo |

**Esito**: **approvati dall'utente il 2026-12-22 («Sì, approvo»)**, tutti e
dieci nelle cinque lingue, così come sono scritti qui.

## Testi della parte C (la chat)

Proposti il 2026-12-22, mostrati all'utente in chiaro nelle cinque lingue.
**Non approvati finché la riga «Esito» non lo dice.** Si riusano senza
cambiarli: «Add a comment…» (il campo), «No comments yet. Be the first.»,
«Send», «Report», «Delete», «Chat».

| # | Dove | English | Italiano | Deutsch | Français | Español |
|---|------|---------|----------|---------|----------|---------|
| 1 | a chi vede la live ma non segue | Only people who follow {name} can comment. | Solo chi segue {name} può commentare. | Nur wer {name} folgt, kann kommentieren. | Seules les personnes qui suivent {name} peuvent commenter. | Solo quien sigue a {name} puede comentar. |
| 2 | chi ha la live spegne la chat | Turn off chat | Spegni la chat | Chat ausschalten | Désactiver le chat | Desactivar el chat |
| 3 | chi ha la live la riaccende | Turn on chat | Accendi la chat | Chat einschalten | Activer le chat | Activar el chat |
| 4 | a chi guarda, con la chat spenta | Chat is off. | La chat è spenta. | Der Chat ist aus. | Le chat est désactivé. | El chat está desactivado. |
| 5 | chi ha la live cancella un commento | Delete comment | Elimina il commento | Kommentar löschen | Supprimer le commentaire | Eliminar el comentario |
| 6 | la bandierina | Report comment | Segnala il commento | Kommentar melden | Signaler le commentaire | Denunciar el comentario |
| 7 | a fine attività, un commento | 1 comment during your activity | 1 commento durante la tua attività | 1 Kommentar während deiner Aktivität | 1 commentaire pendant ton activité | 1 comentario durante tu actividad |
| 8 | a fine attività, più commenti | {count} comments during your activity | {count} commenti durante la tua attività | {count} Kommentare während deiner Aktivität | {count} commentaires pendant ton activité | {count} comentarios durante tu actividad |
| 9 | riga sotto la lista | Comments stay for 7 days. | I commenti restano 7 giorni. | Kommentare bleiben 7 Tage. | Les commentaires restent 7 jours. | Los comentarios se guardan 7 días. |
| 10 | chi scrive troppo in fretta | Wait a moment before your next comment. | Aspetta un momento prima del prossimo commento. | Warte kurz vor deinem nächsten Kommentar. | Attends un instant avant ton prochain commentaire. | Espera un momento antes de tu próximo comentario. |

Il testo 1 chiude anche il punto lasciato aperto dalla scelta 1: chi ha
ricevuto la live ma non segue chi la fa legge la chat e non scrive.

**Esito**: **approvati dall'utente il 2026-12-22 («Sì, approvo»)**, tutti e
dieci nelle cinque lingue, così come sono scritti qui.

La riga della privacy si mostra a parte, prima dell'accensione (parte E):
si scrive quando le parti B e C hanno fissato i fatti che deve dire (cosa
si conserva del link e per quanto, quale lettore di YouTube si usa, dove
finiscono i commenti nella copia dei dati).

## Esito della parte A (la prova del lettore)

**Esito del 2026-12-25** (provvisorio dal 12-23, chiuso per iPhone con la
prova dell'utente). Il codice è in `main` (#2439 `b7be512c`, #2467
`f70c0fe7`). Provato **via rete** (2026-12-22), **nel motore WebKit sul
Mac** (2026-12-23) e **dall'utente sul suo iPhone** (2026-12-25).
**Non provato: Android**, e gli iPhone più stretti di 400 punti per la
sola pagina di Twitch. Nessuna promessa in più di quelle scritte qui.

### La prova dell'utente sul telefono (2026-12-25)

Sul suo iPhone (un iPhone 17 Pro, largo 402 punti), con l'app di prova e
la pagina «Live video (trial)». La #2467 è dentro i due ultimi
aggiornamenti dell'app di prova (`1641344b` e `db8caeba`, controllato dal
Coordinatore con `merge-base`), usciti prima della prova: **con ogni
probabilità** il riquadro isolato (`sandbox`) e i dati privati erano
accesi, come predefiniti. Non è certo: l'app prende un aggiornamento
quando si riapre, e all'utente non è stato chiesto quale avesse.
Cinque passi, mostrati in chiaro:

1. YouTube in diretta: il video resta **dentro la pagina** e si sente
   l'audio.
2. Video normale di YouTube: parte; tutto schermo e ritorno funzionano.
3. Twitch: parte e si vede bene.
4. «Open in YouTube» / «Open in Twitch»: apre fuori da MuW e al ritorno
   la pagina è com'era.
5. Twitch con «400 wide» e con «Screen width»: parte in tutti e due.

Le sue parole: prima **«SI FUNZIONA»**; poi, alla domanda «Segno tutti e
cinque i passi come riusciti, Twitch compreso?», **«Sì, tutti e
cinque»**.

Cosa la prova **non** dice:

- **gli iPhone più stretti di 400 punti** (390, 393, 375): sul suo
  telefono la pagina «400 wide» di Twitch non si rimpicciolisce, quindi
  come si vede rimpicciolita non l'ha visto nessuno su un iPhone vero;
- il tocco su un link **dentro** il lettore («Watch on YouTube»), la
  scelta «Nobody», il confronto «Open» / «Kept», il ritardo misurato con
  l'orologio: non erano tra i cinque passi;
- **Android**: niente.

Il giro al simulatore non c'è stato: era in coda dietro altri task, e la
prova su un iPhone vero ha risposto prima a quello che doveva dire.

### Cosa c'è nell'app

- Pagina di prova **«Live video (trial)»**: Impostazioni → «Help», in
  fondo. Si vede solo sulla build di prova (`isPreview()`), mai sugli
  store. Si incolla un link, si vede il lettore e, **sotto**, i fatti
  (l'ora coi secondi, l'indirizzo del lettore, le misure) e tre scelte da
  provare: l'identità data a YouTube (id dell'app / `getmuw.app` /
  nessuna), il lettore di YouTube (senza cookie / standard), la pagina di
  Twitch (larga 400 / larga quanto lo schermo).
- `apps/mobile/src/liveVideo/`: `liveVideoLink.ts` (dal link alla
  piattaforma e all'id; solo `youtube.com`, `youtu.be`, `twitch.tv`),
  `playerHtml.ts` (la pagina col lettore ufficiale e il filtro
  `loadChoice`), `LiveVideoPlayer.tsx` (la WebView),
  `liveVideoOn.ts` (l'interruttore delle parti B–E, spento).
- File toccati: 11 file nuovi in `apps/mobile/src/liveVideo/` e 3 righe in
  `apps/mobile/src/about/AboutScreen.tsx`. Nessuna dipendenza nuova.

### Come si è provato

1. **Rete** (curl, 2026-12-22): le pagine dei lettori chieste con e senza
   l'intestazione Referer.
2. **WebKit sul Mac** (2026-12-23): un programma di prova fuori dal
   repository apre una `WKWebView` e le dà **la stessa pagina** che
   costruisce `playerPage` (codice di `main`), con lo stesso indirizzo di
   base e lo stesso filtro di `loadChoice`, lo user agent di un iPhone, un
   deposito dei dati non persistente e il video muto. È il motore
   dell'iPhone, **ma non è un iPhone**: non dice se su iOS il video resta
   in linea, e ignora la riga `viewport` (la pagina di Twitch
   rimpicciolita non si può vedere lì).

Registri e immagini: `out/task-667/wk/` nel checkout principale (fuori da
git). Video usati: una diretta di un canale di notizie su YouTube, una
replica di una partita su un canale Twitch acceso, un video normale e un
video il cui proprietario vieta l'incorporamento.

### Risposte

| Domanda | Esito | Provato dove |
|---------|-------|--------------|
| YouTube si vede dentro la WebView? | **Sì**: video normale e diretta partono dentro la pagina, 393 × 221 punti (il minimo è 200 × 200) | WebKit sul Mac |
| …in linea su iPhone, senza andare a tutto schermo? | **Sì.** Il video resta dentro la pagina, con l'audio; tutto schermo e ritorno funzionano. Il codice fa quello che chiedono le pagine ufficiali (`playsinline=1` e riproduzione in linea della WebView) | iPhone dell'utente, 2026-12-25 |
| …su Android? | **Non verificato** (sul Mac non c'è un emulatore) | — |
| Come passa l'identità dell'app (Referer)? | La pagina è HTML scritto da noi con **indirizzo di base `https://<id dell'app>`** (`com.lppl1316.sgrava` su iPhone, `app.getmuw.android` su Android): il lettore riceve quell'indirizzo come Referer e parte. **Senza** indirizzo di base: «Video player configuration error — Error 153». Con `https://getmuw.app` parte lo stesso, ma la strada scritta da YouTube è l'id dell'app: resta quella | rete e WebKit sul Mac |
| Il lettore «senza cookie» (`youtube-nocookie.com`) va uguale? | **Sì**, stessa riproduzione. In mezzo minuto non lascia nessun cookie; quello standard ne lascia uno di `youtube.com`. Resta il predefinito | WebKit sul Mac |
| Twitch parte col parametro `parent`? | **Sì**: con `parent=getmuw.app` e la pagina data con indirizzo di base `https://getmuw.app` la diretta parte (dopo il tasto «play» del lettore). Con un altro indirizzo di base il lettore resta vuoto: i due devono coincidere | rete e WebKit sul Mac |
| Il minimo 400 × 300 di Twitch sugli schermi stretti? | **No, in punti veri non si rispetta.** Gli iPhone in verticale sono larghi tra 375 e 440 punti: molti modelli stanno sotto 400 (375, 390, 393), i Pro recenti e i più grandi sopra (402, 430, 440). Il lettore **parte lo stesso** anche a 375 e a 320 di larghezza: il minimo è una regola scritta («must»), non un blocco tecnico. La pagina larga 400 e rimpicciolita sullo schermo dà al lettore 400 × 300 «suoi», ma sul vetro sono 393 × 295. Sul telefono dell'utente (402 punti) il minimo è rispettato e Twitch parte, con «400 wide» e con «Screen width» | WebKit sul Mac; iPhone dell'utente (402 punti), 2026-12-25. La pagina rimpicciolita su un iPhone più stretto: non vista |
| Serve un modulo nativo nuovo? | **No**: basta `react-native-webview` 13.16.1, già nell'app. Confermato su iPhone; Android non verificato | iPhone dell'utente, 2026-12-25 |
| Quanto ritardo c'è? | **YouTube: 16–21 secondi**, dichiarati dal lettore stesso («Live Latency» nelle sue statistiche) su quattro dirette, tutte impostate a «latenza normale»; le impostazioni a latenza più bassa non sono state misurate. **Twitch: non misurato.** La misura con l'orologio filmato resta per la prova sul telefono. I dati di MuW arrivano ogni 10 s: video e numeri non sono allineati al secondo, e va detto a chi guarda | WebKit sul Mac |
| Un video che vieta l'incorporamento? | Il lettore mostra «Video unavailable — This video contains content from …, who has blocked it from display on this website or application» e il link «Watch on YouTube». Il link chiede una finestra nuova verso `https://www.youtube.com/watch?v=…`: la libreria la riporta nella WebView e il filtro la apre **fuori** da MuW (letto nel sorgente e chiesto a `loadChoice`; il tocco vero è da vedere sul telefono). Sotto resta in ogni caso il nostro «Open in YouTube». Provato con un video normale vietato: una **diretta** vietata non l'ho trovata | WebKit sul Mac |
| L'identità di Android (`https://app.getmuw.android`)? | YouTube la accetta e la diretta parte; la WebView di Android in sé resta da provare | WebKit sul Mac |

**In due righe.** **YouTube: sì**, dentro la pagina, confermato
dall'utente sul suo iPhone (in linea, con l'audio). **Twitch: il
pulsante che lo apre fuori da MuW, su tutti i telefoni**: scelta
dell'utente del 2026-12-25 («Sì, pulsante»), anche se sul suo telefono
il lettore parte.

**Twitch, in chiaro.** Il lettore parte, anche sul telefono dell'utente.
Quello che parla contro il metterlo dentro la pagina non è tecnico:

1. la regola dei 400 × 300 non si può rispettare in punti veri sugli
   iPhone più stretti di 400 punti (390, 393, 375: la maggior parte di
   quelli in giro); sul telefono dell'utente, largo 402, sì;
2. le pagine ufficiali di Twitch non dicono che l'incorporamento dentro
   un'app sia ammesso;
3. dentro il lettore di Twitch si caricano anche un servizio di
   pubblicità di Amazon (`s.amazon-adsystem.com`) e un controllo
   anti-robot (`k.twitchcdn.net`): col pulsante niente di questo entra in
   MuW, e la riga della privacy (parte E) resta più corta.

La scelta 6 dell'utente dice «dentro la pagina solo se la prova passa,
altrimenti un pulsante che lo apre fuori». La prova sul suo telefono è
passata; i tre punti qui sopra restano. Detti all'utente tutti e tre,
con la proposta «Twitch resta il pulsante che apre fuori, su tutti i
telefoni» e le due alternative (dentro la pagina solo dove lo schermo è
largo almeno 400 punti; dentro la pagina ovunque, rimpicciolito sui più
stretti).

**Scelta dell'utente, 2026-12-25**: alla domanda «Twitch resta il
pulsante che apre fuori da MuW, su tutti i telefoni?» ha risposto **«Sì,
pulsante»**. La scelta 6 è chiusa così. La parte B costruisce il lettore
di YouTube nella pagina Live e, per un link di Twitch, solo il pulsante
«Watch on Twitch»: nessun lettore di Twitch nella pagina che va agli
utenti. La pagina di prova lo tiene, finché esiste. Cambiarlo è di nuovo
una scelta dell'utente.

### I tre punti rimandati dalla revisione

- **N1 — `sandbox` sul riquadro del lettore.** Serve perché su Android,
  se l'app non risponde entro 250 ms, la libreria lascia caricare
  l'indirizzo chiesto. Con `sandbox="allow-scripts allow-same-origin
  allow-presentation allow-popups"` **YouTube e Twitch partono lo
  stesso** e «Watch on YouTube» continua a chiedere l'apertura fuori.
  Mancano apposta `allow-top-navigation` (anche nella forma «by user
  activation»): il lettore non può spostare la pagina che lo contiene; e
  `allow-popups-to-escape-sandbox`: una finestra chiesta dal lettore
  resta tenuta come lui (condizione del Coordinatore). Provato su WebKit
  del Mac; su iPhone e Android da provare.
- **N3 — deposito privato (`incognito`).** Su iPhone `incognito` è il
  deposito non persistente di WebKit, quello usato in tutta la prova sul
  Mac: **i lettori partono lo stesso** e, per come è fatto quel deposito,
  alla chiusura della pagina non resta niente. Su Android la stessa proprietà fa altro (letto nel
  sorgente della libreria): cancella **tutti** i cookie delle WebView
  dell'app e spegne la cache. Quindi solo su iPhone.
- **N4 — Android: le navigazioni dentro il riquadro possono arrivare al
  filtro come «pagina intera».** Non verificato: serve un telefono
  Android.

**Nel codice** (PR #2467, lista dei file approvata dal Coordinatore il
2026-12-23: `playerHtml.ts`, `LiveVideoPlayer.tsx`, `LiveVideoTrial.tsx` e
i loro tre test): `sandbox` sul riquadro e `incognito` su iPhone sono i
predefiniti, con due scelte in più nella pagina di prova, «Player: frame»
(Sandboxed / Open) e, solo su iPhone, «Player: cookies and data»
(Private / Kept), così la prova sul telefono li confronta accesi e
spenti. Una prova legge l'elenco esatto dei permessi del `sandbox`;
un'altra che su Android `incognito` non si chiede mai. Corretto insieme
un difetto della pagina di prova: girando una scelta che cambia la pagina
ma non il suo indirizzo (Twitch «400 wide / Screen width») la WebView
teneva la pagina di prima; ora ogni scelta fa una WebView nuova.

### Cosa resta sul telefono (serve alla riga della privacy, parte E)

Misurato su WebKit del Mac, mezzo minuto di video, senza accesso a un
account e toccando solo «play»:

| Lettore | Cookie | Altri dati tenuti dalla WebView |
|---------|--------|---------------------------------|
| YouTube senza cookie (`youtube-nocookie.com`) | nessuno | dati locali del lettore (LocalStorage, IndexedDB, cache) |
| YouTube standard (`youtube.com`) | uno, `__Secure-ROLLOUT_TOKEN` | gli stessi dati locali |
| Twitch (`twitch.tv`) | nessuno | LocalStorage e SessionStorage |

- Stanno nel deposito delle WebView dell'app, non in Safari; una parte
  WebKit la tiene sotto l'indirizzo della pagina che contiene il lettore.
  Col deposito privato (iPhone) spariscono alla chiusura della pagina.
- MuW non legge e non riceve niente di questo: nella pagina non c'è
  nessuno script nostro e nessun dato dell'utente.
- Il lettore parla coi server della piattaforma (che vedono l'indirizzo
  IP e il tipo di telefono, come per ogni video incorporato). YouTube
  riceve anche l'identità dell'app (`https://com.lppl1316.sgrava`), come
  chiedono le sue regole. Dentro il lettore di Twitch si caricano anche
  la pubblicità di Amazon e il controllo anti-robot detti sopra.

### Per la prova sul telefono (dell'utente, dopo l'OTA di preview)

Impostazioni → «Help» → «Live video (trial)», con una diretta di YouTube
e un canale Twitch acceso:

1. YouTube: toccando «play» il video resta **dentro la pagina** o va a
   tutto schermo? L'audio parte?
2. YouTube con «Nobody» come identità: compare l'errore 153? (atteso: sì)
3. Twitch con «400 wide»: parte? Come si vede il lettore rimpicciolito?
4. Un tocco su un link dentro il lettore (il titolo, «Watch on YouTube»):
   apre YouTube fuori da MuW e la pagina di prova resta com'era?
5. Il ritardo: filmare con un secondo telefono in diretta l'orologio della
   pagina di prova e leggere lo scarto.
6. Con l'aggiornamento che contiene la #2467: con «Open» e «Kept» il video
   parte uguale a «Sandboxed» e «Private»? (atteso: sì, nessuna
   differenza a vista)
7. Su un telefono Android: le stesse cose.

**Fatti dall'utente il 2026-12-25** (su iPhone 17 Pro): il punto 1 (sì,
dentro la pagina, con l'audio) e il punto 3 per la parte «parte?» (sì;
rimpicciolito non si è visto, il suo schermo è largo 402). In più, fuori
da questa lista: video normale con tutto schermo e ritorno, il pulsante
«Open in …», Twitch con «Screen width». **Non fatti**: 2, 4, 5, 6 e 7.
Il 6 con ogni probabilità è coperto per la sua metà che conta (coi
predefiniti «Sandboxed» e «Private» tutto è partito). Il 4 è provato
solo su WebKit del Mac e dalle prove di `loadChoice`: va rifatto sul
telefono dentro la parte B, quando il lettore sta nella pagina Live.

### Per la parte B (note tecniche, niente di approvato)

- Se la WebView perde il suo processo (`onContentProcessDidTerminate`) va
  **rimontata**: un ricaricamento è rifiutato dalla regola «la pagina si
  dà una volta sola» e lascerebbe il lettore vuoto.
- Niente davanti al lettore e nessun tocco nostro sul lettore: la pagina
  di prova lo rispetta già (tutto sta sotto).
- Il pulsante «Open in YouTube / Twitch» sotto il lettore resta sempre: è
  la riserva di ADR-0486 punto 3.

### Criteri di accettazione (parte A)

- [x] PR con la pagina di prova nascosta, test verdi, lista dei file
      rispettata, «pronta» al Coordinatore: #2439, in `main`.
- [x] Esito scritto per quanto si può provare senza telefono (rete e
      WebKit sul Mac) e detto all'utente, con quello che manca.
- [x] #2467 (`sandbox` e deposito privato, con le due scelte nella pagina
      di prova) in `main`: `f70c0fe7`, 2026-12-23.
- [x] Prova dell'utente sul telefono vero (iPhone 17 Pro), 2026-12-25:
      «Sì, tutti e cinque».
- [x] Simulatore iPhone: **non serve più**, posto in coda lasciato il
      2026-12-25. Il video in linea l'ha detto il telefono vero; la
      pagina di Twitch rimpicciolita non interessa più, perché Twitch è
      il pulsante (scelta 6).
- [ ] Android su un telefono vero (N4 compreso): **non verificato**.
      Prima di accendere il video su Android serve questa prova: resta
      come condizione dell'accensione (parte E), non della parte A.

**Parte A chiusa il 2026-12-25.**

## Parte B (il video nella pagina Live)

Partita il 2026-12-25 sulla parola dell'utente («Sì, fai partire la parte
B»). Tre pezzi, ognuno un ramo e una PR, nell'ordine dato dal Coordinatore:
**B1** server adesso, **B2** app quando B1 è in `main`, **B3** (via la
pagina di prova) dopo che l'utente ha visto il lettore nella pagina Live
dell'app di prova. L'interruttore `LIVE_VIDEO_ON` resta `false` per tutta
la parte B.

### B1 — server (PR #2532, bozza, `feat/TASK-667-b1-live-video-server`)

Cosa c'è (`API.md`, «Il video di una live»; `DATABASE.md`, migrazione
0139):

- tabella `live_share_videos` (una riga per live) e il tipo `live_video`
  nelle segnalazioni: migrazione **0139** (numero del Coordinatore);
- `PUT` / `GET` / `DELETE /me/live-shares/{id}/video`: il server legge il
  link incollato con le stesse regole dell'app e tiene **solo piattaforma
  e id**, mai il link; solo YouTube e Twitch;
- la conferma «I am 18 or older» è quella della mappa Live, detta una
  volta per tutte e due; dirla qui non cambia chi vede l'account sulla
  mappa (le tre prove chieste dal Coordinatore ci sono);
- il video arriva solo a chi può aprire la live nell'app (`GET
  /live-shares/{id}`, campo `video`); la pagina del sito non lo porta
  ancora (parte D), la mappa Live mai;
- «Report video»: tipo `live_video`, per id della live, solo da chi può
  aprirla; «Hide» dell'email lo nasconde a tutti tranne a chi ha la live,
  e resta nascosto anche se il video viene cambiato o tolto e rimesso
  (togliere il video svuota la riga e la lascia: vale anche un «Hide»
  premuto dopo); chi segnala di nuovo dopo che il video è cambiato fa una
  segnalazione nuova, con la sua email;
- gli stessi 88 casi di link (`fixtures/live-video-links.json`) letti
  dalle prove del server e da quelle dell'app: i due lettori danno la
  stessa risposta su tutti.

File oltre la lista approvata, detti al Coordinatore con «pronta»:
`fixtures/live-video-state.json` e l'endpoint `GET
/me/live-shares/{id}/video` (il foglio di B2 deve sapere il video di
adesso e se i 18 anni sono già stati detti); tre righe in
`tests/test_moderation.py` (la guardia dei tipi legge la migrazione più
nuova, come per ogni tipo aggiunto prima); una riga in `deploy/backup.sh`
(la tabella nuova fuori dalle copie notturne, come tutte quelle che
puntano a una live: senza, una copia non si ripristinerebbe).

Scelte tecniche (decise dall'agente su delega dell'utente, in ADR-0486,
precisazione della parte B1): una riga per live in una tabella sua; il
link non si tiene; segnalazione per id della live; nascosto che
sopravvive al cambio e al togli-e-rimetti; conferma dei 18 anni nella
riga della mappa Live senza toccarne la scelta; nell'ora dopo «finished»
il video c'è ancora; `GET /live` senza video fino alla parte D.

**Cosa non è stato verificato** (da dire così com'è):

- le prove col database (`test_live_videos.py`), `pytest tools`, jest e
  `tsc` **non sono girate in locale** (il Mac aveva la regola «niente
  lavori pesanti», Docker spento): la prima corsa è la CI della PR;
- niente è stato provato su un telefono: B1 è solo server, l'app non
  chiama ancora questi endpoint;
- **Android**: come nella parte A, mai provato.

Passo sul server (del Coordinatore, col sì dell'utente): migrazione 0139,
API e `deploy/backup.sh` dello stesso commit. **Dopo il pull serve `docker
compose restart backup`**: `backup.sh` è montato nel contenitore ma il suo
giro resta in memoria, e senza riavvio le copie notturne continuerebbero
con l'elenco vecchio, cioè con le righe di `live_share_videos` dentro (una
copia così non si ripristina). Lo mette il Coordinatore nello script del
passo.

Revisione indipendente (del Coordinatore, 2026-12-25, su `6873eb47`):
niente di bloccante, cinque punti, chiusi in un solo push: (1) togliere il
video non cancella più la riga, la svuota, così «Hide» premuto dopo trova
la riga e il video rimesso resta nascosto; (2) una segnalazione della
stessa persona dopo che il video è cambiato conta come nuova; (3) il
blocco sulla riga dell'account è `FOR NO KEY UPDATE` (con `FOR UPDATE`,
una live mandata in chat nello stesso istante poteva dare un errore 500);
(4) `/embed/live_stream` e `/embed/videoseries` di YouTube non sono più
presi per id di video, in tutti e due i lettori; (5) il riavvio di
`backup` qui sopra.

### B2 — app (PR #2587, bozza, `feat/TASK-667-b2-live-video-app`)

**Stato al 2026-12-27: IN PAUSA, non finita.** Ultimo commit sul ramo
**`0a90d8d2`** (lavoro incompleto, **mai girato**: né jest né tsc né
eslint); l'ultimo commit coi controlli locali verdi è `601575c2`
(570 prove, tsc ed eslint puliti). Tutto spento (`LIVE_VIDEO_ON` falso):
a `601575c2` la rilettura indipendente ha trovato l'app spenta identica a
`main`. La PR è in conflitto con `main` (da #2569): `main` va riunito.

Cosa c'è (fino a `601575c2`): foglio «Add a video» nel menu «Sharing
live» (avviso della prima volta, conferma dei 18 anni, «Remove video»);
nella pagina Live un riquadro di MuW con ▶ e «YouTube», il lettore si
monta **solo al tocco** (aprire una live non contatta YouTube), sotto
«Watch on {platform}», la riga del ritardo, «Report video», poi mappa e
numeri che scorrono; Twitch solo il pulsante; nessuna riga di schede; il
video si vede solo con la live `live` o `paused`; su Android il lettore
torna al riquadro quando l'app va dietro e i cookie di terzi sono spenti;
i dieci testi approvati; `live-video-state` tolto da
`NOT_READ_BY_THE_APP`. File fuori dalla lista iniziale, col sì del
Coordinatore: `liveShare/liveShareStore.ts`, `liveShare/useLiveEnds.ts` e
il suo test.

Dentro `0a90d8d2`, **scritto ma da far girare** (seconda rilettura,
`out/coordinatore/review-2587-delta.md`):

1. la fine della live non aspetta mai il video: «finished» parte come
   sempre, la rimozione si chiede a parte da `useLiveEnds`
   (`liveVideo/liveVideoEnds.ts`: righe `{id, over}`);
2. risposta del PUT e rilettura perse tutte e due: stato ignoto, quindi
   «Try again» e «Remove video»;
3. «Close» e tasto indietro fermi anche durante il DELETE;
4. app chiusa e riaperta a metà attività: il video della live tenuta si
   toglie da `useLiveEnds`;
5. la mappa resta nello stesso posto dell'albero (con l'interruttore
   acceso i dati stanno sempre nello `ScrollView`);
6. `onAccessibilityEscape` sulla pagina Live (chiesto da TASK-592);
7. pulsanti a pillola che crescono col testo grande; con lo stato ignoto
   il pulsante principale è «Try again» e «Add a video» è spento.

**Cosa manca, in ordine**: (a) far girare jest su `src/liveVideo` e
`src/liveShare`, tsc ed eslint, e correggere quello che esce (le prove
nuove di `useLiveEnds.test.tsx`, `AddVideoSheet.test.tsx`,
`LiveViewScreen.test.tsx` e `liveVideoEnds.test.ts` non sono mai
partite); (b) aspettare che la correzione di TASK-592 su
`liveShareStore.ts`, `liveEnds.ts` e `useLiveEnds.ts` sia in `main`, poi
riunire `main` (conflitti attesi in quei file e in
`LiveShareButton.tsx`); (c) un push, SHA al Coordinatore, che legge il
delta e la unisce spenta; (d) l'accensione nell'app di prova in una PR di
una riga (`isPreview()` + voce in `previewOnly.test.ts`) quando la 0139 è
sul server; (e) il «ti piace?» dell'utente nell'app di prova.

**Foto al simulatore** (iPhone 17, a `601575c2`, 2026-12-27): 15 scene in
`out/TASK-667/b2-foto/` del checkout principale, viste dal Coordinatore
(«pagina pulita, sta bene anche col testo grande»). Fatte con la pagina e
il foglio veri e risposte finte; il lettore aperto carica davvero
YouTube.

**Non verificato**: il tocco sul riquadro (in foto il lettore parte già
avviato), la rotazione, l'audio, lo scorrimento; **Android mai provato**,
né su un telefono né sull'emulatore: audio con l'app dietro, mappa dopo
che il lettore perde il processo (la mappa non ha `onRenderProcessGone`:
passato a TASK-716). Resta anche, non di questa PR: in una partita
«Resume» dall'orologio chiude il foglio aperto (`match/play/PlayRun.tsx`).

### PR piccola del server (PR #2594, bozza, `fix/TASK-667-live-video-nobody`)

Ultimo commit **`8bdcff67`**, per il passo 56 (dopo il 55). Dentro:
l'aggiornamento che porta `finished` **svuota il video** (come il DELETE
di chi ha la live; `docs/API.md` aggiornato); la frase su `FOR NO KEY
UPDATE`; tre prove (video sparito da `finished`; live nata per la mappa +
video fermata da «Nobody»; col link fatto resta col suo video). Nessuna
migrazione. **Prove mai girate sul Mac: le fa la CI**; «pronta» al
Coordinatore solo col verde.

### B3 — via la pagina di prova

`LiveVideoTrial.tsx`, `LiveVideoTrialEntry.tsx`, le loro prove e le righe
in `AboutScreen.tsx`, dopo che l'utente ha visto il lettore nella pagina
Live dell'app di prova.

## Incroci

- **TASK-593 A** (link «Watch live» sulle partite) e **TASK-663 D**
  (diretta del campo filmato, sessione `local_4112f795`): una sola regola
  su «dove vive il video», in ADR-0486; loro la citano.
- **TASK-592** (mappa Live, tifo): `LiveViewScreen`, `cheers/**`; le
  regole degli sconosciuti non si allentano.
- **TASK-597** (check-in di sicurezza): `live_shares.py` e `site/live/**`
  sono suoi finché è aperto: lista dei file e turno dal Coordinatore.
- **TASK-424 / 468** (la live), **TASK-574** (copia dei dati), **TASK-594**
  (MuW nel browser), privacy dell'app e del sito (file condivisi, turni).

## File toccati (parte 0)

- `docs/tasks/TASK-667.md` (nuovo)
- alla chiusura: `docs/DECISIONS.md` (ADR-0486 e la sua riga
  nell'indice), `docs/STATUS.md` (la voce di questo task), `docs/INDEX.md`
  (una riga)

## Criteri di accettazione (parte 0)

- [x] L'utente ha risposto alle scelte che servono per la prima parte
      (almeno 1, 2, 6 e 11): fatto il 2026-12-22.
- [x] Le risposte sono scritte nella tabella, con la data.
- [x] ADR-0486 scritta, con cosa cambia di ADR-0469 e di ADR-0456.
- [x] La sessione della 663 sa che «dove vive il video» lo decide ADR-0486
      (2026-12-22: d'accordo; la 663 la cita sul suo ramo, commit d0a9664f).
- [x] Ramo e commit mandati al Coordinatore (2026-12-22).

## Fonti (lette il 2026-12-22)

- YouTube, Required Minimum Functionality:
  `developers.google.com/youtube/terms/required-minimum-functionality`
- YouTube, IFrame Player API e parametri del lettore:
  `developers.google.com/youtube/iframe_api_reference`,
  `developers.google.com/youtube/player_parameters`
- Twitch, Embedding: `dev.twitch.tv/docs/embed/`,
  `dev.twitch.tv/docs/embed/video-and-clips/`,
  `dev.twitch.tv/docs/embed/everything/`
- Apple, App Review Guidelines, 1.2 «User-Generated Content»:
  `developer.apple.com/app-store/review/guidelines/`
- Costi del video ospitato: `tasks/TASK-593.md` (letti il 2026-12-08).

## Dove si riparte

2026-12-22: **parte 0 chiusa**. Scelte 0–6, 8–11 e 13 dell'utente nella
tabella; ADR-0486 scritta; voce in `STATUS.md` e riga in `INDEX.md`
aggiunte; ramo e commit mandati al Coordinatore.

Prossimo: **parte A, la prova sul telefono**. Parte solo sulla parola
dell'utente (il task è fuori dai tre filoni) e con un posto in coda dal
Coordinatore. Prima del codice: lista dei file al Coordinatore (è una
prova, ma tocca l'app) e una sessione nuova che parte da questo file.

Aggiunte dello stesso giorno, sul ramo `docs/TASK-667-choices-7-12`: la
scelta 7 (forma della pagina, «Sì, va bene» alla bozza) e i testi delle
parti B e C in cinque lingue («Sì, approvo» a tutte e due le tabelle). Chi
ha ricevuto la live ma non segue chi la fa legge la chat e non scrive
(testo 1 della parte C).

Resta dell'utente: la riga della privacy, prima dell'accensione (parte E).

Parte A: partita il 2026-12-22 sulla parola dell'utente, PR #2439
(`feat/TASK-667-a-embed-trial`) **unita in `main`** (`b7be512c`) dopo la
revisione indipendente del Coordinatore (0 bloccanti).

2026-12-23: **esito provvisorio** scritto in «Esito della parte A» (rete e
WebKit sul Mac), sul ramo `docs/TASK-667-part-a`. Lo stesso giorno la PR
piccola **#2467** (`feat/TASK-667-a-trial-sandbox`): `sandbox` sul riquadro
e deposito privato su iPhone, con due scelte in più nella pagina di prova;
in `main` (`f70c0fe7`).

2026-12-25: **parte A chiusa.** L'utente ha fatto la prova sul suo iPhone
(«Sì, tutti e cinque») e ha chiuso la scelta 6 («Sì, pulsante»):
**YouTube dentro la pagina Live, Twitch pulsante che apre fuori, su tutti
i telefoni.** Esito sul ramo `docs/TASK-667-part-a-outcome`. Il giro al
simulatore non serve più.

Resta aperto, e non è della parte A:

- **Android**: niente è stato provato su un telefono Android (né YouTube
  nella WebView, né il punto N4). È una condizione dell'accensione.
- Dentro la parte B, sul telefono: il tocco su un link **dentro** il
  lettore («Watch on YouTube») deve aprire fuori da MuW (oggi provato su
  WebKit del Mac e dalle prove di `loadChoice`).
- La **pagina di prova** «Live video (trial)» e la sua riga sotto «Help»
  (solo app di prova) si tolgono quando la parte B ha il lettore nella
  pagina Live: è un compito della parte B, da mettere nella sua lista dei
  file.

Prossimo: **parte B, il video nella pagina Live.** Parte solo con la
parola dell'utente (il task è fuori dai tre filoni), un posto in coda e
la lista dei file approvata dal Coordinatore, in una sessione nuova che
parte da questo file. Ha già: la forma della pagina (scelta 7), i dieci
testi in cinque lingue, il codice di `apps/mobile/src/liveVideo/`
(`liveVideoLink.ts`, `playerHtml.ts`, `LiveVideoPlayer.tsx`, interruttore
`liveVideoOn.ts` spento) e le note di «Per la parte B».

2026-12-25, **parte B partita**: parola dell'utente «Sì, fai partire la
parte B» (scritta nella sessione della parte A; vale per la sola parte B).
Sessione nuova (`local_f65a0f55`), ramo dei documenti
`docs/TASK-667-part-b`. Piano e liste dei file mandati al Coordinatore: B1
server (una migrazione, numero da lui), B2 app, B3 via la pagina di prova.
Il Coordinatore ha dato il via di massima con tre limiti (spenta per tutti
e accesa solo nell'app di prova con `isPreview()` quando è completa;
niente `package.json` né file nativi; server e migrazione detti subito a
lui); **nessun codice prima della sua risposta alla lista dei file**.

Scelta dell'utente dello stesso giorno, sulla forma della pagina (scelta
7): **«Sì, senza schede»**. Risposta data nella sessione della parte A
(`local_5a06b4d9`) alla domanda «finché non c'è la parte C, la pagina Live
resta senza la riga delle schede (niente scheda «Chat» vuota)?». Nella
parte B la pagina Live non ha la riga delle schede: sotto il video ci sono
direttamente i dati. La riga «Data» | «Chat» arriva con la parte C.

2026-12-25, **B1 (server) scritta**: il Coordinatore ha dato il via («B1
adesso, B2 quando B1 è in `main`, B3 dopo che l'utente ha visto il
lettore nella pagina Live dell'app di prova») e la migrazione **0139**.
PR **#2532**, in bozza: resta bozza finché il Coordinatore non l'ha fatta
rileggere da un revisore indipendente; la unisce lui. Cosa contiene e cosa
non è stato verificato: sopra, in «Parte B», «B1 — server».

Si riparte da qui:

- **B1**: se la revisione chiede correzioni, sul ramo
  `feat/TASK-667-b1-live-video-server` (mai force-push: si unisce `main`).
  Il passo sul server (migrazione 0139, API, `deploy/backup.sh`) lo chiede
  il Coordinatore all'utente.
- **B2**: ramo nuovo `feat/TASK-667-b2-live-video-app` da `main` **dopo**
  B1 in `main`. `isPreview()` nell'interruttore solo quando B2 è completa
  **e** B1 è sul server: prima l'app di prova chiamerebbe endpoint che non
  ci sono.
- **Parte C** (la chat) parte da: la pagina Live di B2 senza riga delle
  schede, i testi della parte C già approvati, e la regola «scrive solo
  chi ti segue» di ADR-0486. La riga «Data» | «Chat» nasce lì.
