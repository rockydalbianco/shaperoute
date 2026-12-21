# TASK-593 — Il video in diretta delle partite e delle attività (studio)

**Stato**: In corso — parte 0 chiusa il 2026-12-08 (scelte 1–3
dell'utente, ADR-0469; 4–6 rinviate al futuro task della strada 2);
prossima la parte A, che aspetta la 579 E, il sì dell'utente e un posto in
coda
**Fase**: 5 · **Filone**: «Campo» (TASK-552, ADR-0436), richiesta diretta
dell'utente fuori dalla regola dei tre filoni del 2026-11-26: la parte 0 è
permessa, il codice aspetta il sì dell'utente e un posto in coda
**Branch**: parte 0 `docs/TASK-593-part-0` (senza PR, la raccoglie il
Coordinatore nel lotto di documenti del giorno)
**ADR**: ADR-0469, dal Coordinatore (fork 6, 2026-12-08), scritto alla
chiusura delle scelte · numero del task dal Coordinatore (fork 6, 2026-12-08)
**Nasce da**: TASK-579, scelta 7 (2026-12-07): l'utente ha risposto
«Studiare subito il video» (ADR-0459, «Dirette»)

## Obiettivo

Capire, prima di promettere qualcosa, che cosa vorrebbe dire «video in
diretta» dentro MuW: chi filma, chi guarda, dove passa il video e quanto
costa all'ora, dove si conserva, come si proteggono i minori e chi modera,
che cosa chiedono App Store e Google Play. Alla fine: due o tre strade con
i costi, una raccomandazione dell'agente e le scelte dell'utente, una alla
volta.

Questa parte **non** scrive codice, **non** tocca il server, **non**
apre account presso servizi video.

## Cosa c'è già (e cosa non è video)

- **TASK-424 / ADR-0352 — «Share live activity»**: un link web
  (`site/live`) che mostra a chi non ha l'app la posizione, il percorso e i
  numeri di un'attività in corso. Solo dati, nessuna immagine.
- **TASK-468 / ADR-0381**: la stessa live in chat e nel Feed.
- **TASK-592 / ADR-0456 — mappa Live e tifo**: chi fa sport adesso su una
  mappa, solo per chi la accende («Nobody» di partenza, «Everyone» con la
  conferma dei 18 anni), il tifo a pulsanti fissi. Solo dati.
- **TASK-579 / ADR-0459 — calcio e calcetto**: tabellino, squadra come
  Gruppo «Team», regola dei minori (sotto i 14 anni fuori dalle rose, 14–17
  mai visibili fuori dalla squadra), parte E = **diretta testuale**
  (risultato ed eventi che si aggiornano, push a chi segue la squadra).
- **TASK-580 pallavolo, 581 basket, 582 golf, 583 tennis**: copiano lo
  stampo della 579; la loro scelta 7 rimanda il video a questo task
  «se il Coordinatore lo allarga» (domanda 1 qui sotto).
- **Media già gestiti**: foto nei messaggi e nel Feed (`message_media.py`,
  con la pulizia periodica). Nessun video caricato dagli utenti oggi, né
  registrato né in diretta.

Quindi oggi MuW non ospita **nessun video degli utenti**. Il video in
diretta sarebbe il primo, ed è il contenuto più difficile da moderare.

## Che cosa vorrebbe dire «video in diretta» in MuW

### Chi filma

- **Partite** (579–583): un telefono a bordo campo, tenuto da un membro
  della squadra (segnapunti, dirigente, un genitore). L'inquadratura prende
  **tutti**: la propria squadra, gli avversari, l'arbitro, il pubblico.
  Gli avversari non hanno accettato niente in MuW.
- **Attività singole** (corsa, bici, sci, parapendio): chi fa lo sport
  filma sé stesso o il paesaggio (telefono sul manubrio, in mano, sul
  casco). Riprende passanti, targhe, case; consuma batteria e dati mentre
  il GPS registra.
- Il telefono che trasmette deve restare acceso e connesso per tutta la
  durata: 90 minuti di diretta a 720p consumano circa 1,5–2 GB di dati
  mobili e molta batteria. Il telefono che registra la partita col GPS
  (552) non può essere lo stesso che filma: servono due telefoni.

### Chi guarda

Tre cerchi possibili, dal più stretto al più largo:

1. **Solo i membri della squadra** (il Gruppo «Team», 579 B) o, per
   un'attività, chi è già invitato alla live di 424.
2. **Chi segue la squadra o la persona** (i follower, come le push della
   diretta testuale 579 E).
3. **Tutti**, anche senza account, da un link o dalla mappa Live di 592.

Più il cerchio è largo, più costano banda e moderazione, e più pesano i
minori ripresi.

### Dove passa il video, e quanto costa all'ora

Il video va dal telefono a un server che lo riceve (RTMPS, SRT o WebRTC),
lo trasforma in un flusso che i telefoni e i browser sanno leggere (HLS o
WebRTC) e lo distribuisce a chi guarda. Il costo grosso **non** è chi
filma ma **chi guarda**: ogni spettatore scarica il video per conto suo.

Ipotesi di calcolo: 720p a circa 2,5 Mbit/s ≈ **1,1 GB per ora per
spettatore**. Prezzi letti il 2026-12-08, in dollari dove il fornitore li
dà in dollari (fonti in fondo).

| Strada | Chi riceve e distribuisce | Costo fisso | Un'ora con 1 spettatore | Una partita (90 min, 30 spettatori) |
|---|---|---|---|---|
| **Link esterno** (YouTube, Twitch, Facebook) | la piattaforma esterna | 0 | 0 | 0 |
| **Cloudflare Stream** | Cloudflare | blocchi prepagati di conservazione da $5 / 1.000 min | ≈ $0,06 (consegna $1 / 1.000 min guardati; ricezione senza costo secondo la pagina ufficiale, una fonte terza dice $0,75 / 1.000 min: da ricontrollare) | ≈ $2,70 |
| **Mux** | Mux | $20 di credito al mese nel piano base (fonte terza) | ricezione ≈ $1,92 all'ora (da $0,032/min a 720p) + consegna ≈ $0,05 (da $0,0008/min, primi 100.000 min al mese gratis) | ≈ $2,90 (consegna ancora nei minuti gratuiti) |
| **Amazon IVS** | AWS | 0 | ricezione da $0,20/h (Basic) a $2,00/h (Standard) + uscita a scaglioni (cifre non lette: da prendere dalla pagina AWS prima di scegliere) | non stimata |
| **LiveKit Cloud** (WebRTC, bassa latenza) | LiveKit | piani con minuti inclusi | da $0,0004–0,0005 per minuto-partecipante oltre i minuti inclusi, più la banda in GB (fonti in parte terze) | ≈ $1,35 di minuti, più banda |
| **Server nostro su Hetzner** (es. MediaMTX, un solo flusso senza transcodifica) | un server nuovo in Germania | server dedicato al video, ordine di €10–20 al mese (prezzo da rileggere, Hetzner ha alzato i listini due volte nel 2026) | ≈ €0 finché si resta nei **20 TB inclusi** (≈ 18.000 ore‑spettatore al mese), poi ≈ €0,001 (€1 per TB) | ≈ €0 |

**Uno scenario di crescita**, per capire l'ordine di grandezza: 50
squadre attive, 2 partite a settimana, 90 minuti, 30 spettatori ciascuna
≈ 430 partite e **≈ 19.000 ore‑spettatore al mese**.

| Strada | Costo al mese nello scenario |
|---|---|
| Link esterno | 0 |
| Cloudflare Stream | ≈ $1.160 di consegna (+ conservazione, sotto) |
| Mux | ≈ $1.240 di ricezione + ≈ $850 di consegna ≈ **$2.100** |
| Hetzner nostro | ≈ €15–25 (server + 1–2 TB oltre i 20 inclusi) |

**Il limite vero del server nostro è il picco, non il mese**: le partite
dilettantistiche si giocano quasi tutte il sabato pomeriggio e la domenica
mattina. 30 partite insieme × 30 spettatori × 2,5 Mbit/s ≈ 2,25 Gbit/s,
oltre la banda di un singolo server cloud. Servirebbero più server o una
rete di distribuzione (CDN), cioè di nuovo un costo che cresce con chi
guarda. E un server video è un secondo server da tenere acceso, aggiornato
e sorvegliato, con un sì dell'utente per ogni passo.

### Conservazione (la registrazione)

- **Senza registrazione**: finita la diretta, il video sparisce. Costo
  zero, niente da cancellare, niente da mettere nella copia dei dati
  (TASK-574).
- **Con registrazione**: Cloudflare Stream $5 ogni 1.000 minuti conservati
  al mese; nello scenario sopra, tenendo ogni partita 30 giorni, ≈ 38.700
  minuti ≈ **$195 al mese**. Su Hetzner ≈ 1,7 GB per partita ≈ 730 GB al
  mese, su uno spazio di archiviazione a parte (prezzo da rileggere).
- Una registrazione è un dato personale di tutti quelli che si vedono: va
  nella privacy, nella copia dei dati (574) di chi l'ha fatta, nella
  cancellazione dell'account, con una durata scritta (per esempio 7 o 30
  giorni) e la pulizia automatica.

### Minori

- La regola della 579 (sotto i 14 anni fuori dalle rose, 14–17 mai
  visibili fuori dalla squadra) **non basta per il video**: la telecamera
  riprende anche gli avversari, che possono essere bambini, e nessuno di
  loro è in MuW.
- Il Garante: le riprese dei genitori restano lecite se restano in
  famiglia; **la diffusione** di immagini di minori vuole di regola il
  consenso informato di chi ha la responsabilità genitoriale, e chi non
  l'ha dato va reso non riconoscibile. Un consenso generico non basta
  (sanzione di €2.000 a una scuola per un video promozionale). Sotto i 14
  anni, il consenso online è dei genitori.
- Oscurare in diretta i volti di chi non ha dato il consenso non è
  realistico per un'app come la nostra. In pratica: **video solo per le
  categorie adulte** (tutti i giocatori in campo maggiorenni), oppure
  pubblico ristretto alla sola squadra e alle famiglie con un consenso
  raccolto dalla società, fuori da MuW.
- Prima di accendere qualunque video ospitato da MuW: la rilettura di un
  legale (già prevista dalla 579 per le rose).

### Moderazione

- Una diretta **non si può filtrare prima**: va fermata mentre succede.
  Servono almeno: «Segnala» sulla diretta, «Blocca» chi trasmette, un
  interruttore per spegnere subito una diretta (lato server), chi
  trasmette con età confermata 18+ e un ruolo nella squadra, e qualcuno
  che risponde alle segnalazioni **entro 24 ore** (è quello che i
  rifiuti di Apple citano). Oggi quel qualcuno è solo l'utente.
- I filtri automatici sui video (riconoscimento di nudo e violenza
  fotogramma per fotogramma) sono servizi a pagamento a parte: costo da
  stimare solo se si sceglie il video ospitato.
- Regolamento europeo sui servizi digitali (DSA): chi ospita contenuti
  degli utenti deve avere un canale di segnalazione e motivare le
  rimozioni; le regole sulle piattaforme di condivisione video
  (AVMSD art. 28b) valgono quando il video è la funzione essenziale. Per
  MuW non lo è, ma va fatto confermare dal legale.
- Un contenuto illecito trasmesso in diretta da un'app di una persona
  fisica (MuW non ha ancora una società) ricade sulla persona: è un
  motivo in più per aspettare la società prima di ospitare video.

### Diritti delle competizioni

- Le gare organizzate dalla LND hanno **diritti di diffusione in
  diretta** che si acquistano (per i campionati regionali e provinciali
  tramite i Comitati regionali; per l'interregionale tramite LND Servizi).
  Una società che trasmette le sue partite di campionato deve verificare
  col suo comitato prima di farlo; MuW non può prometterlo per conto suo.
- Per pallavolo (FIPAV), basket (FIP), tennis (FITP) e golf (FIG) le
  regole vanno lette una per una prima del codice: questa parte non le ha
  lette tutte.
- Le amichevoli, le partite tra amici e i tornei non federali non hanno
  questo vincolo.

### App Store e Google Play

- **Apple, linea guida 1.2 (contenuti degli utenti)**: filtro dei
  contenuti discutibili prima della pubblicazione, «Segnala», «Blocca»,
  contatti pubblicati; dal 2026 la linea guida nomina esplicitamente le
  immagini intime senza consenso, da prevenire e rimuovere. MuW ha già
  segnalazioni e blocchi per Feed e messaggi; la diretta video li
  vorrebbe anche lì, con l'intervento entro 24 ore.
- **Apple, classificazione per età** (questionario nuovo del 2025, fasce
  4+, 9+, 13+, 16+, 18+): video e chat dal vivo contano come «Messaging
  and Chat» e contenuti degli utenti; la scheda dello store lo mostra. Il
  video dal vivo può alzare la fascia di MuW: va ricompilato il
  questionario prima dell'uscita.
- **Google Play, politica sui contenuti degli utenti**: termini d'uso
  accettati prima di pubblicare, segnalazione in app, blocco degli utenti
  (funzioni separate e chiare), moderazione «adeguata»; le app senza
  protezioni contro molestie verso i minori vengono tolte. Per le dirette
  una guida di terzi dice che Google si aspetta la rimozione in tempo
  reale: non è testo ufficiale, da verificare nella Play Console.
- **Link esterno** (strada 1): mostrare un link a una diretta su YouTube
  o Twitch è un link come un altro; i controlli sono della piattaforma
  esterna. Resta la segnalazione del link in MuW.

## Le strade, coi costi

### Strada 1 — Il link alla diretta esterna (raccomandata adesso)

Nella pagina della partita (accanto alla diretta testuale 579 E) e nella
live di un'attività (424), un campo «Watch live» dove chi trasmette
incolla il link della sua diretta su YouTube, Twitch o Facebook. MuW
mostra il pulsante e, a scelta, manda la push «la partita è in diretta» a
chi segue la squadra (la stessa della 579 E).

- **Costo**: 0 all'ora, 0 di conservazione.
- **Minori, moderazione, diritti**: della piattaforma esterna e di chi
  trasmette (che ha accettato le sue regole). MuW modera solo il link:
  «Segnala» sul pulsante, spegnimento da parte dell'admin.
- **Store**: nessun cambio di fascia d'età per il solo link.
- **Lavoro**: piccolo, una parte sopra la 579 E; il link visibile con le
  stesse regole di chi vede la diretta testuale.
- **Limite**: chi guarda esce da MuW; niente video dentro l'app.

### Strada 2 — Diretta dentro MuW con un servizio gestito (non prima della società)

Il telefono trasmette a Cloudflare Stream (o Mux); chi guarda vede il
video dentro l'app e nella pagina web della live. Solo staff della
squadra con età confermata 18+, solo categorie adulte, pubblico ristretto
ai membri della squadra (cerchio 1) e, dopo, ai follower; senza
registrazione o con una durata breve.

- **Costo**: ≈ $0,06 per ora‑spettatore (Cloudflare); ≈ $2–3 a partita
  con 30 spettatori; ≈ $1.000–2.000 al mese nello scenario di 430 partite;
  registrazioni ≈ $195 al mese se tenute 30 giorni. Più i filtri
  automatici, se servono.
- **Minori, moderazione, diritti**: tutti nostri. Rilettura legale,
  «Segnala» e spegnimento in diretta, risposta entro 24 ore, fascia
  d'età dello store da rifare, privacy nuova (app e sito), copia dei dati
  e cancellazione.
- **Lavoro**: grande. Un modulo nativo per trasmettere dal telefono
  (nuova dipendenza, quindi un taglio nativo e una build), il lettore,
  l'API per creare e chiudere le dirette, il webhook del servizio, le
  regole di chi vede, la moderazione. Un account a pagamento presso il
  servizio video: spesa e scelta dell'utente.
- **Quando**: dopo la società (responsabilità e contratto col fornitore),
  dopo la 579 B (le squadre) e la 579 E (la diretta testuale).

### Strada 3 — Diretta dentro MuW con un server video nostro

Come la strada 2, ma il video passa da un server nostro su Hetzner
(MediaMTX o simile).

- **Costo**: ≈ €15–25 al mese finché il traffico resta nei 20 TB inclusi;
  oltre ≈ €1 per TB. Molto meno della strada 2 nel mese medio.
- **Ma**: un secondo server da gestire; il picco del sabato pomeriggio
  supera la banda di un server; nessuna rete di distribuzione vicina a chi
  guarda; la qualità adattiva (più versioni del video) vuole molta CPU.
  Minori, moderazione e diritti uguali alla strada 2.
- **Quando**: solo se la strada 2 diventa cara davvero, con numeri veri
  di spettatori.

### Raccomandazione dell'agente

**Strada 1 adesso**, come piccola parte sopra la diretta testuale della
579 E; **strada 2 nessuna promessa**: se ne riparla solo dopo la
società (niente servizi a pagamento prima), in un task suo, con la
rilettura di un legale; **strada 3 no**,
finché i numeri non la giustificano. Il motivo: la strada 1 dà alle
squadre la diretta che chiedono a costo zero, senza mettere su MuW (e su
una persona fisica) minori, moderazione in tempo reale e diritti delle
leghe.

## Parte 0 — le scelte dell'utente

Una domanda per volta, ognuna con la proposta già pronta. Le risposte si
scrivono qui con le parole dell'utente e la data. Le domande 4–6 servono
solo per un futuro task della strada 2, dopo la società: si possono
lasciare aperte. Tutto ciò che riguarda minori in video è una domanda
senza un «sì» di partenza.

1. **Gli sport.** La 580 (pallavolo) e la 581 (basket) chiedono se il
   video di 593 vale anche per loro. Proposta: **sì, 593 vale per tutti
   gli sport di squadra e di circolo** (calcio, calcetto, pallavolo,
   basket, e anche golf e tennis di 582/583); nessun task video per
   sport. Cambiano solo le regole della federazione, da leggere prima del
   codice di ogni sport.
   **Risposta**: «Sì, tutti» (2026-12-08, riferita dalla sessione che ha
   aperto questo task): 593 vale per calcio, calcetto, pallavolo, basket,
   golf e tennis; nessun task video per sport. Scartata «Solo calcio».
2. **Le attività singole.** Anche corsa, bici, sci, parapendio in video?
   Proposta: **no, solo le partite**. Per le attività bastano la live di
   424 e la mappa di 592 (posizione e numeri); il video in diretta
   dall'attività costa batteria e dati a chi fa sport e riprende passanti.
   **Risposta**: «No, solo partite» (2026-12-08, riferita dalla sessione
   che ha aperto questo task): il video riguarda solo le partite; per le
   attività singole restano la live di 424 e la mappa di 592. Scartata
   «Anche le attività».
3. **Come si trasmette.** Proposta: **strada 1, il link a una diretta
   esterna** (YouTube, Twitch, Facebook) nella pagina della partita, con
   la push «in diretta» a chi segue la squadra. Il video dentro MuW
   (strada 2) non si promette: se ne riparla solo dopo la società, in un
   task suo. Alternativa: nessun video per ora, solo la diretta testuale.
   **Risposta**: «Sì, il link» (2026-12-08, scritta dall'utente in questa
   sessione): il pulsante «Watch live» col link a una diretta esterna e la
   push «in diretta» a chi segue la squadra; il video dentro MuW non si
   promette. Scartata «Nessun video per ora».
4. *(solo con la strada 2)* **Chi filma e chi guarda.** Proposta: filma
   solo lo staff della squadra con età confermata 18+; guardano solo i
   membri della squadra, poi i follower; mai sulla mappa Live per tutti.
   **Risposta**: rinviata al futuro task della strada 2 (dopo la società).
5. *(solo con la strada 2)* **I minori.** Domanda aperta, senza un
   «sì» di partenza: minori in video sì o no, e a quali condizioni.
   Proposta dell'agente: nessun minore in video; solo categorie adulte,
   le giovanili fuori finché un legale non dice come raccogliere i
   consensi anche degli avversari.
   **Risposta**: rinviata al futuro task della strada 2, domanda aperta.
6. *(solo con la strada 2)* **La registrazione.** Proposta: nessuna
   registrazione: finita la diretta, il video sparisce.
   **Risposta**: rinviata al futuro task della strada 2.

## Le parti

Dalle scelte 1–3 (ADR-0469). Il codice di ogni parte aspetta il sì
dell'utente e un posto in coda dal Coordinatore, con la lista dei file:

- **A — Il link «Watch live»** sulla partita (sopra la 579 E): il campo
  del link (solo domini ammessi: YouTube, Twitch, Facebook), chi lo vede
  con le regole della diretta testuale, «Segnala», la push «in diretta».
  File e migrazione con la lista al Coordinatore.
- **B — Il link nelle gemelle** 580–583, ognuna dopo la sua 579 E.
- La strada 2 resta fuori: un task nuovo, dopo la società.

## Incroci

- **TASK-592 (mappa Live, sessione `local_d670705d`)**: la mappa non
  mostra video. Se un giorno ci sarà la strada 2, un'icona «in video»
  sulla scheda vale solo per chi può già vedere la squadra, mai per
  «Everyone».
- **TASK-424 (live link)**: la pagina `site/live` è la stessa dove un
  giorno potrebbe stare il lettore; con la strada 1 al massimo il
  pulsante del link. File del sito condivisi: turno dal Coordinatore.
- **TASK-579 E** (diretta testuale) e le gemelle **580–583**: il link sta
  nella stessa pagina e usa la stessa push; ogni parte dopo la sua 579 E.
- **TASK-468** (live in chat e nel Feed), **TASK-574** (copia dei dati,
  solo se si registra), **TASK-594** (MuW nel browser: il lettore web),
  privacy dell'app e del sito (file condivisi, turni dal Coordinatore).

## Criteri di accettazione (parte 0)

- [x] Chi filma, chi guarda, dove passa il video e il costo all'ora,
      conservazione, minori, moderazione, regole degli store: scritti qui
      con le fonti e le date.
- [x] Tre strade coi costi e la raccomandazione dell'agente.
- [x] Le scelte 1–3 con le parole dell'utente; 4–6 rinviate al futuro
      task della strada 2.
- [x] ADR-0469 in `DECISIONS.md` e la lista delle parti.

## Fonti (lette il 2026-12-08)

- Cloudflare Stream, prezzi: <https://developers.cloudflare.com/stream/pricing/>,
  <https://www.cloudflare.com/products/stream/>; la cifra terza sulla
  ricezione: <https://blog.blazingcdn.com/en-us/cloudflare-streaming-pricing-2025-breakdown-live-vod>
- Mux, prezzi: <https://www.mux.com/docs/pricing/video>,
  <https://mux.com/pricing>; riassunto terzo:
  <https://www.withorb.com/pricing-atlas/mux>
- Amazon IVS, prezzi: <https://aws.amazon.com/ivs/pricing/>,
  <https://docs.aws.amazon.com/ivs/latest/LowLatencyUserGuide/costs.html>
- LiveKit Cloud, prezzi: <https://livekit.com/pricing>,
  <https://docs.livekit.io/deploy/admin/billing/>
- Hetzner, traffico incluso e oltre: <https://www.hetzner.com/european-cloud>,
  <https://docs.hetzner.com/cloud/billing/faq/>
- Apple, linee guida: <https://developer.apple.com/app-store/review/guidelines/>;
  novità 1.2: <https://developer.apple.com/news/?id=vvzx6cul>; fasce
  d'età: <https://developer.apple.com/help/app-store-connect/reference/age-ratings>,
  <https://developer.apple.com/news/?id=ks775ehf>
- Google Play, contenuti degli utenti:
  <https://support.google.com/googleplay/android-developer/answer/9876937>,
  <https://support.google.com/googleplay/android-developer/answer/12923286>;
  guida terza sulle dirette: <https://buddyboss.com/docs/google-play-issue-user-generated-content-ugc/>
- LND, diritti di diffusione: <https://piemontevda.lnd.it/cu_02_biella_15_07_2024/circolare-7-lnd-52>
  (circolare 2024, non letta per intero),
  <https://beachsoccer.lnd.it/download/serieD/comunicati/2017-18/CU_008.pdf>
  (2017-18, condizioni forse superate)
- Garante privacy, minori e immagini:
  <https://www.garanteprivacy.it/home/docweb/-/docweb-display/print/9536089>,
  <https://www.garanteprivacy.it/home/docweb/-/docweb-display/docweb/10162731>;
  caso della sanzione da €2.000: <https://www.orizzontescuola.it/video-con-minori-pubblicato-da-un-influencer-sui-social-per-sponsorizzare-la-scuola-manca-il-consenso-dei-genitori-sanzione-di-2000-euro-dal-garante-privacy/>

Le cifre di fonti terze sono segnate come tali; prima di scegliere la
strada 2 si rileggono tutte sulle pagine ufficiali.
