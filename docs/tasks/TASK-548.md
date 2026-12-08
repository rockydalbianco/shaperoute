# TASK-548 — Lezioni di yoga online a pagamento, tenute da insegnanti dentro MuW

**Stato**: In corso · parte 0 chiusa il 2026-12-03 (solo prodotto e
documenti, nessun codice); parte A (server) unita il 2026-12-03 (#1910),
sul server dal passo 38 con zero insegnanti; parte B (contratto e app di
chi prenota, spenta) unita il 2026-12-04 (#1927); parte C (il lato
dell'insegnante, spento) unita il 2026-12-05 (#1969); parte D: la privacy
unita il 2026-12-05 (#1992), l'accensione unita lo stesso giorno (#2008, 4aa8fa9d); parte
D3 (la riga per gli insegnanti in cima a «Classes») in PR; nessun
insegnante acceso sul server
**Fase**: 5 · **Filone**: Allenamento
**Branch**: documenti `docs/TASK-548-part-0`, `docs/TASK-548-part-a`,
`docs/TASK-548-part-b`, `docs/TASK-548-part-c` (senza PR, nel giro dei
documenti del Coordinatore); codice della parte A
`feat/TASK-548-a-yoga-classes-api` (#1910), della parte B
`feat/TASK-548-b-yoga-classes-app` (#1927), della parte C
`feat/TASK-548-c-yoga-classes-teacher` (#1969), della parte D
`feat/TASK-548-d1-privacy` (#1992) e `feat/TASK-548-d2-classes-on`
(#2008), della D3 `feat/TASK-548-d3-teacher-line`; documenti della D su
`docs/TASK-548-part-d`, della D3 su `docs/TASK-548-part-d3`
**ADR**: ADR-0432 · numero del task e dell'ADR dal Coordinatore (fork 3)
il 2026-12-03
**Dipende da**: TASK-531 (Yoga e la sua modalità, ADR-0426: le parti B3 e
B4 danno la pagina «Practice» e il selettore dove entrano le lezioni)
**Si incrocia con**: TASK-531 B3, B4 e C (`apps/mobile/src/yoga/**`, il
selettore di «Practice»), TASK-152 (account Apple da persona,
«non-trader»), `PUBBLICITA.md` («persona adesso, partita IVA dopo»)

## Obiettivo

L'utente il 2026-12-03, nella sessione di TASK-531: «alla sexione yoga
scrivi una frase del tipo che se sei un insegnante di yoga contattaci per
poter fare lezioni di yoga online nel app a pagamento e poi dobbiamo
sviluppare anche questa sezione».

La frase è approvata e la scrive TASK-531 B3 in fondo a «Practice» (EN
«Are you a yoga teacher? Write to us to hold paid online classes in
MuW.», con le quattro traduzioni; `mailto:` a `WRITE_TO`). La sezione è
questo task: insegnanti approvati pubblicano lezioni di yoga dal vivo, gli
utenti le prenotano e, quando si potrà vendere, le pagano dentro l'app.

## Le regole degli store, lette il 2026-12-03

Da ricontrollare sulle pagine prima del codice della parte E: cambiano.

- **Apple, App Review Guidelines 3.1.1**: «If you want to unlock features
  or functionality within your app (…) you must use in-app purchase.»
- **Apple 3.1.3(d)**: «If your app enables the purchase of real-time
  person-to-person services between two individuals (for example tutoring
  students, medical consultations, real estate tours, or fitness
  training), you may use purchase methods other than in-app purchase to
  collect those payments. One-to-few and one-to-many real-time services
  must use in-app purchase.»
- **Apple 3.1.3 e 3.1.1(a)**: fuori dallo storefront degli Stati Uniti
  l'app non può avere pulsanti, link o inviti a pagare in un altro modo.
- **Apple 2.5.14**: chi registra camera, microfono o schermo chiede un
  consenso esplicito e lo segnala in modo chiaro.
- **Commissione Apple**: 30 %; 15 % con lo Small Business Program (ci si
  iscrive; fino a 1 milione di dollari di incassi l'anno prima; «intended
  for small businesses and individual developers»). Nell'Unione Europea,
  dal 2026-10-01: 26 % con l'acquisto in-app di Apple, 15 % per chi è nel
  programma.
- **Google Play, Payments policy**: un pagamento per funzioni o servizi
  dentro l'app usa la fatturazione di Play. La FAQ esenta il servizio a
  pagamento «1:1» fra due persone se «is not available for replay
  afterwards» (esempi: lezioni di musica, personal trainer). Nessuna
  esenzione scritta per le lezioni a più persone.
- **Commissione Google**: 15 % sul primo milione di dollari l'anno, 30 %
  oltre. La tabella nuova per Europa, Regno Unito e Stati Uniti (dal
  2026-06-30) non si è letta bene, e le pagine dei programmi europei non
  sono state lette: **non verificato**.
- **Non verificato**: cosa chiede il Digital Services Act («trader») a chi
  vende; come Apple e Google danno i rimborsi di un acquisto in-app.

In breve: dal vivo a un solo allievo si può incassare fuori dagli store;
dal vivo a gruppi e registrate, solo con l'acquisto in-app.

## Le scelte dell'utente (2026-12-03)

1. **Formato** («Dal vivo, gruppi e a uno»): lezioni dal vivo a un orario
   fissato dall'insegnante, a piccoli gruppi o a un solo allievo. Niente
   lezioni registrate.
2. **Video** («Link dell'insegnante»): l'insegnante usa il suo servizio
   di videochiamata e mette il link nella lezione; MuW lo mostra solo a
   chi è prenotato, da 15 minuti prima. Video e audio non passano da MuW.
3. **Chi incassa** («MuW, tutto in-app»; poi: «sì noi prendiamo solamente
   il pagamento»): ogni lezione, a gruppi o a uno, si compra con
   l'acquisto in-app; MuW incassa e paga agli insegnanti la loro quota
   una volta al mese con bonifico. MuW prende solo il pagamento: la
   lezione e il video sono dell'insegnante.
4. **La quota** («80 % insegnante, 20 % MuW»), su quello che arriva a MuW
   dopo IVA e commissione dello store. Su 10 € pagati in Italia arrivano
   circa 7 €: circa 5,60 € all'insegnante e 1,40 € a MuW.
5. **Prima della società** («Lezioni di prova gratis»): niente si vende.
   Si costruisce la sezione senza pagamento, con pochi insegnanti
   invitati e lezioni gratuite; con la società si aggiunge l'acquisto
   in-app.
6. **Gli insegnanti** («Su invito, li approvi tu»): l'insegnante scrive e
   manda documento d'identità, attestato di formazione da insegnante di
   yoga e assicurazione di responsabilità civile; l'utente guarda e dice
   sì, e solo allora quell'account può pubblicare (un interruttore sul
   server, per account). L'insegnante risponde di come conduce la lezione
   e della sicurezza degli esercizi; MuW di prenotazione, pagamento e
   rimborsi.
7. **Privacy** («Sì, queste quattro regole»): (a) solo maggiorenni,
   allievi e insegnanti; (b) nessuno registra la lezione, né MuW né
   l'insegnante, che lo firma nell'accordo; (c) l'insegnante vede solo
   nome e foto del profilo MuW di chi è prenotato, mai e-mail o telefono;
   (d) documento, attestato e assicurazione arrivano per e-mail e non si
   salvano sul server, dove resta solo «verificato il» con la data.
8. **Disdette** («Credito fino a 12 ore prima»), per quando si venderà:
   chi disdice almeno 12 ore prima riceve un credito per un'altra lezione
   dello stesso prezzo, valido 12 mesi; dopo, o se non si presenta, la
   lezione è persa e l'insegnante è pagato. Se l'insegnante annulla o non
   si presenta, credito pieno, e MuW aiuta a chiedere il rimborso allo
   store. Nelle lezioni di prova la disdetta libera solo il posto.
9. **Il contatto** («hello@getmuw.app»): lo stesso indirizzo della riga
   dello chef (`WRITE_TO`), nessun indirizzo e nessuna pagina nuovi.
10. **La prima versione** («Sì, questa»): l'insegnante approvato crea una
    lezione (titolo, giorno e ora, durata, livello, lingua, posti, link,
    due righe di descrizione); l'utente vede le prossime lezioni, apre la
    pagina (insegnante con foto e due righe, ora nel suo fuso, posti
    rimasti), prenota, disdice e trova il link da 15 minuti prima.
11. **Dove** («“Classes” nel selettore»): una quarta voce in «Practice»,
    Practices · Courses · Classes · Poses; l'insegnante approvato ci trova
    «New class»; la lezione prenotata compare in «Today».
12. **I testi in inglese** («Sì, approvo») — Allegato A.

## Parte 0 — senza codice (una domanda per volta all'utente)

- [x] Formato, video, chi incassa, quota — scelte 1–4.
- [x] Cosa si fa prima della società — scelta 5.
- [x] Chi controlla gli insegnanti e chi risponde — scelta 6.
- [x] Privacy, minori, registrazioni, disdette — scelte 7 e 8.
- [x] Il contatto per gli insegnanti — scelta 9.
- [x] La prima versione, dove sta, i testi — scelte 10–12.
- [ ] Lista dei file al Coordinatore prima di ogni parte di codice (A:
      approvata il 2026-12-03).

## Cosa non si può fare prima della società

- **Vendere una lezione**, con qualsiasi mezzo: oggi l'account Apple è di
  una persona, MuW è «non-trader» per l'Unione Europea (TASK-152, scelta
  del 2026-10-09) e non c'è partita IVA (`PUBBLICITA.md`).
- **Pagare un insegnante**: servono chi fattura e chi riceve la fattura.
- **Promettere una data** per le lezioni a pagamento, nell'app o agli
  insegnanti che scrivono.

Si può fare: la frase per gli insegnanti (già approvata), raccogliere i
contatti, le lezioni di prova gratuite (parti A–D).

## Domande aperte

| Domanda | Chi risponde |
|---|---|
| Società o partita IVA: cosa basta per vendere le lezioni e pagare gli insegnanti | l'utente col commercialista |
| Come si paga un insegnante (fattura, ricevuta, ritenuta; insegnanti all'estero) e se MuW, come piattaforma, deve comunicare al fisco i compensi | l'utente col commercialista |
| IVA sulle vendite in-app: chi la versa, paese per paese | l'utente col commercialista |
| L'accordo con l'insegnante (niente registrazioni, responsabilità, assicurazione, quota, disdette) e i termini per gli allievi | l'utente, con un legale |
| Lo stato «trader» da dichiarare ad Apple e Google quando si vende | l'agente della parte E, sulle pagine di quel giorno; poi il sì dell'utente |
| La tabella delle commissioni di Google per l'Europa e i rimborsi degli acquisti in-app sui due store | l'agente della parte E, prima del codice |
| I prezzi: gli acquisti in-app hanno prezzi fissi, l'insegnante sceglierebbe fra alcuni scaglioni | l'utente, nella parte E |
| Come si controlla la maggiore età (se il profilo ha già l'anno di nascita, o basta la riga «18+») | **risposta della parte A** (2026-12-03): `users` non ha data né anno di nascita, quindi resta la riga «18+» approvata, una dichiarazione e non un controllo; il server non controlla niente. Se l'utente vuole un controllo vero, è una scelta di prodotto a parte |
| La frase approvata dice «paid online classes» mentre l'app non vende ancora: la revisione di Apple può chiedere conto | il Coordinatore, alla prima revisione dopo TASK-531 B4 |

## Ordine delle parti (proposta, da confermare col Coordinatore)

Nessuna è iniziata. Le liste dei file sono provvisorie.

- **A — il server delle lezioni di prova**: l'interruttore «insegnante
  verificato il» per account, le lezioni, le prenotazioni; il link
  restituito solo ai prenotati e solo da 15 minuti prima; una migrazione
  (numero dal Coordinatore), passo sul server col sì dell'utente.
  File: `services/api/shaperoute_api/yoga_classes.py` (nuovo),
  `services/api/migrations/00NN_yoga_classes.sql` (nuovo), i test,
  `docs/API.md`, `docs/DATABASE.md`.
- **B — il contratto e l'app di chi prenota**, dietro
  `YOGA_CLASSES_ON=false`: «Classes» nel selettore, l'elenco, la pagina
  della lezione, «Book» e «Cancel booking», la lezione in «Today». Dopo
  TASK-531 B4 e sul turno del Coordinatore per `yoga/**`.
  File: `packages/shared-types/src/**` (tipi e fixture), nuovi in
  `apps/mobile/src/yoga/classes/**`, il selettore di «Practice» e «Today»
  di TASK-531, i18n.
- **C — il lato dell'insegnante**: «New class», modifica, «Delete class»,
  «{count} booked». File: nuovi in `apps/mobile/src/yoga/classes/**`, i18n.
- **D — l'accensione della prova**: la frase della privacy (prenotazioni
  e profilo pubblico dell'insegnante) col sì dell'utente, le foto dal
  simulatore, i primi insegnanti approvati a mano; OTA e passo sul server
  dal Coordinatore.
- **E — il pagamento, dopo la società**: comincia con una sua parte 0
  (le risposte del commercialista e del legale, lo stato «trader»,
  l'accordo per le app a pagamento e lo Small Business Program, gli
  scaglioni di prezzo, i testi della vendita). Chiede una libreria per
  gli acquisti in-app (**dipendenza nuova, da chiedere prima**) e una
  build nativa; poi crediti, disdette a 12 ore, il conto mensile degli
  insegnanti all'80 %.
- **Dopo, non pianificate**: video dentro MuW, lezioni che si ripetono,
  promemoria, voti e recensioni.

## Allegato A — testi nuovi in inglese (approvati 2026-12-03)

21 testi. Le traduzioni in italiano, tedesco, francese e spagnolo **non
sono ancora approvate**: vanno all'utente in elenco prima della parte che
le usa. I testi della vendita (prezzo, credito, disdetta) arrivano con la
parte E.

| Dove | Testi |
|---|---|
| Selettore ed elenco | Classes · Live classes · No classes yet · Free class · With {name} |
| Pagina della lezione | {left} of {seats} seats left · Class full · Book · Booked · Cancel booking · The link opens 15 minutes before the start · The teacher runs this class on their own video call. MuW does not record it. · Live classes are for adults (18+). · This class was cancelled |
| Today | Your class |
| Insegnante | New class · Day and time · Seats · Link to the video call · {count} booked · Delete class |

Riusati, già nell'app: Today, Title, Description, Duration, Level,
Language, Join, Publish, Cancel, Gentle, Moderate, Intense,
{minutes} min.

Un testo inglese ha una sola traduzione: «Free» è già «Libero» e «Time» è
già «Tempo», per questo la lezione gratuita è «Free class» e l'orario è
«Day and time».

## Parte A — il server delle lezioni di prova (2026-12-03)

Lista dei file approvata dal Coordinatore (fork 3) il 2026-12-03; sessione
avviata sul «Sì, avviala» dell'utente lo stesso giorno. PR #1910, branch
`feat/TASK-548-a-yoga-classes-api`, da `main` `f8eb015b`. Si unisce dal
Coordinatore; non va sul server senza un suo passo e il sì dell'utente.

Cosa fa: tre tabelle (`yoga_teachers`, `yoga_classes`,
`yoga_class_bookings`, migrazione `0098`), dieci endpoint (`API.md`
«Yoga classes») e il comando a mano
`python -m shaperoute_api.yoga_teachers list | on | off`. Spento finché
`yoga_teachers` è vuota: nessuna variabile nuova, `.env.example` non
toccato. Niente pagamento, push, registrazione, lezioni che si ripetono;
nessun controllo dell'età (gli account non hanno la data di nascita: «18+»
resta una riga dell'app). 65 test deterministici in
`test_yoga_classes.py` e `test_yoga_teachers.py`, verdi in locale.

**Scelte tecniche, decise dall'agente su delega dell'utente** (aggiunta ad
ADR-0432):

1. **Una lezione è dell'account, non della riga di insegnante**:
   `yoga_classes.teacher_id` punta a `users`, non a `yoga_teachers`.
   Spegnere un insegnante (`off`) non cancella le lezioni tenute; annulla
   quelle non ancora cominciate, così chi ha prenotato legge «cancelled».
   Riaccenderlo non le riapre.
2. **Il link esce in un campo solo, `link`**, pieno solo per chi ha
   prenotato e per l'insegnante, da 15 minuti prima dell'inizio alla fine
   (`starts_at` + `minutes`), mai per una lezione annullata; altrimenti
   `null` in ogni risposta, anche in quella di chi l'ha appena scritto.
   L'insegnante non rilegge il suo link prima del tempo: il `PUT` senza
   `link` tiene quello salvato. Se la parte C vuole mostrarlo nella pagina
   «modifica», serve un endpoint suo (da mettere nella sua lista).
3. **Link solo `https://`** in minuscolo, con un host, senza spazi né
   caratteri di controllo, al più 500 caratteri; il database lo ricontrolla
   (`CHECK (link LIKE 'https://%')`). Nessuna lista di servizi ammessi
   (Zoom, Meet…): l'insegnante usa il suo.
4. **L'ultimo posto**: `PUT …/booking` blocca la riga della lezione
   (`SELECT … FOR UPDATE`) prima di contare le prenotazioni; due richieste
   per l'ultimo posto ne prendono una, l'altra riceve `409`. Il test lo
   prova tenendo la riga bloccata da fuori finché entrambe le richieste
   aspettano.
5. **403 e 404**: chi non è insegnante riceve `403` su crea, cambia,
   annulla; un insegnante sulla lezione di un altro `404`, come un id che
   non c'è (il modello è `group_runs.py`).
6. **Chi vede una lezione**: tutti tranne chi è separato dall'insegnante da
   un blocco, nei due sensi, o un insegnante nascosto (`apart_sql`): `404`.
   Nell'elenco di chi ha prenotato l'insegnante non vede chi è separato da
   lui da un blocco. Nessuna visibilità «Followers»: le lezioni sono per
   tutti.
7. **Limiti**: titolo 1–80, descrizione ≤ 300, 15–180 minuti, 1–50 posti
   (1 = lezione a uno), da 30 minuti a 60 giorni da adesso, al più 20
   lezioni da tenere per insegnante; titolo e descrizione passano dal
   filtro dei commenti negativi. Le lingue sono le cinque dell'app.
8. **«Today»**: `GET /me/yoga-classes` dà le prenotate non finite, anche
   annullate (chi ha prenotato lo legge lì, senza push), e quelle che
   l'insegnante tiene.
9. **Il comando** prende lo username (mai l'e-mail, che non stampa mai);
   `on` ripetuto lascia il giorno della verifica e cambia solo quello che
   gli si dà (`--about`, `--verified-on`, mai dopo oggi); `off` ripetuto
   non trova niente da fare. Esce con `1` senza scrivere niente se
   l'account non c'è o un dato è sbagliato, con `2` senza database.

Resta: la merge (Coordinatore); il passo sul server con la migrazione
`0098`, dal Coordinatore col sì dell'utente; ogni insegnante acceso con
`yoga_teachers.py on` è un passo a parte, col suo sì. Poi la parte B
(contratto e app, dopo TASK-531 B4).

## Parte B — il contratto e l'app di chi prenota (2026-12-04)

Lista dei file approvata dal Coordinatore (fork 3) il 2026-12-03, così
com'era; i 20 testi nuovi in cinque lingue approvati dall'utente il
2026-12-04 (in francese «Classes» è «En direct», perché «Cours» è già
«Courses»). PR #1927, branch `feat/TASK-548-b-yoga-classes-app`, da
`main` `2525cb19`; le traduzioni entrano dopo la #1920 (TASK-549 E), come
chiesto dal Coordinatore.

Cosa fa, tutto dietro `YOGA_CLASSES_ON = false`
(`apps/mobile/src/yoga/classes/classesOn.ts`):

- **Il contratto**: `packages/shared-types/src/yogaClasses.ts` (tipi e
  limiti), quattro fixture, il loro test; `test_yoga_classes.py` le
  ricontrolla con i corpi del server e confronta i limiti.
- **«Classes»** fra «Courses» e «Poses» nel selettore di «Practice»:
  «Live classes», la riga «18+», le lezioni a venire con «Free class»,
  giorno e ora, «With {name}», durata · livello · lingua, i posti liberi o
  «Class full», «Booked» se prenotata; «No classes yet» senza lezioni (e
  senza account: gli endpoint vogliono il token).
- **La pagina della lezione** (`ClassPage.tsx`): l'insegnante con foto e
  due righe, la descrizione, i posti; «Book», poi «Booked» con «Cancel
  booking» e «The link opens 15 minutes before the start»; da 15 minuti
  prima «Join» apre la videochiamata col telefono; «This class was
  cancelled»; le righe «MuW does not record it» e «18+».
- **«Your class»** in «Today», sopra la pratica suggerita: la più vicina
  fra le prenotate, con «Join» quando il link c'è.

**Scelte tecniche, decise dall'agente su delega dell'utente** (aggiunta ad
ADR-0432):

1. **Una costante, non una variabile d'ambiente**: `YOGA_CLASSES_ON`
   come `NUTRITION_ON`; spenta, «Practice» ha le sue tre parti e «Today»
   non chiede niente al server.
2. **Rileggere dopo ogni azione**: «Book» e «Cancel booking» rispondono
   `204` senza corpo; la pagina rilegge la lezione (posti, stato, link) e
   l'elenco o «Today» prendono la lezione riletta.
3. **«Class full» dal `409`**: l'esito di `ask()` non porta lo stato HTTP;
   il `409` si riconosce dalle sue parole («The class is full.»). Gli
   altri `422` mostrano le parole del server, come le uscite di gruppo.
4. **Solo `https://`**: la guardia dell'app rifiuta una lezione con un
   link diverso; «Join» apre il link con `Linking.openURL`, nessun
   browser dentro MuW.
5. **«Your class»** è `booked[0]` di `/me/yoga-classes` (la più vicina,
   anche annullata). Disdetta dalla pagina, sparisce da «Today» alla
   chiusura, non sotto il dito.
6. **La lezione dell'insegnante** (`mine`) non ha «Book»; il resto del
   suo lato è la parte C.

**Punto aperto per la parte D** (scelta di prodotto, da chiedere
all'utente prima di accendere): senza account «Classes» dice solo «No
classes yet». Una riga «accedi per vedere le lezioni» chiede un testo
nuovo.

Resta: la merge (Coordinatore); poi la parte C (il lato
dell'insegnante, con i suoi 5 testi già tradotti) e la D (accensione).

## Parte C — il lato dell'insegnante (2026-12-05)

Lista dei file approvata dal Coordinatore (fork 4) il 2026-12-04, con la
proposta A per il link (sotto). I 5 testi di C approvati dall'utente il
2026-12-04 con quelli della B; il sesto, «Leave it empty to keep the saved
link.», approvato il 2026-12-04 in cinque lingue (IT «Lascialo vuoto per
tenere il link salvato.»). PR #1969, branch
`feat/TASK-548-c-yoga-classes-teacher`, da `main`; nessun cambio al
server, nessuna migrazione.

Cosa fa, sempre dietro `YOGA_CLASSES_ON = false`:

- **«New class»** in cima a «Classes», solo per chi `GET /me/yoga-teacher`
  dice insegnante (lo chiede dopo l'elenco). Apre il modulo
  (`ClassForm.tsx`): Title, Description, Day and time (giorno dal
  calendario e ora a passi di 15 minuti, da 30 minuti a 60 giorni da
  adesso, con `groupRuns/dayTime.ts` e `DayCalendar.tsx` importati così
  come sono), Duration (15–180, a passi di 15), Level, Language (le cinque
  lingue col loro nome), Seats (1–50), Link to the video call; «Publish».
  La lezione pubblicata entra nell'elenco al suo orario.
- **La lezione dell'insegnante** (`mine`), sulla sua pagina: «{count}
  booked» con nome e foto di chi ha prenotato (`GET …/bookings`), mai
  l'e-mail; prima dell'inizio «Edit» (lo stesso modulo, «Save») e «Delete
  class», che chiede conferma (Alert «Cancel» / «Delete class») e annulla
  la lezione: la pagina la rilegge e mostra «This class was cancelled».
- Gli errori `422` del modulo mostrano le parole del server (venti lezioni
  al massimo, orario troppo vicino…); un titolo rifiutato dal filtro dei
  commenti negativi mostra la riga che esiste già.
- Contratto: due fixture nuove, `yoga-class-request.json` e
  `yoga-class-bookings.json`, provate dal test di `shared-types` e da
  `test_yoga_classes.py` coi corpi del server.

**Scelte tecniche** (aggiunta ad ADR-0432):

1. **Il link nella modifica (proposta A, scelta dal Coordinatore)**: il
   server non dà il link prima di 15 minuti, nemmeno all'insegnante; il
   campo è vuoto e vuoto vuol dire «tieni quello salvato» (il `PUT` senza
   `link`). Nessun endpoint nuovo, nessun passo sul server. Una lezione
   nuova vuole il link (`https://`, senza spazi) prima di «Publish».
2. **L'orario non toccato torna uguale**: nella modifica, se l'insegnante
   non sposta giorno né ora, il `PUT` porta lo stesso `starts_at`
   ricevuto (il server non lo ricontrolla); spostato, va con l'offset del
   telefono, come le uscite di gruppo.
3. **Giorno e ora senza dipendenze**: lo stesso calendario e gli stessi
   passi di 15 minuti delle uscite di gruppo, che hanno la stessa
   finestra (30 minuti–60 giorni).
4. **Chi ha prenotato** si legge una volta all'apertura della pagina; il
   numero viene da `total`, prima della risposta da `booked`.

Unita il 2026-12-05 (#1969).

## Parte D — l'accensione della prova (2026-12-05)

Il sì dell'utente all'avvio: «sì, accendi le lezioni di prova» (12-05,
scritto nella sessione di TASK-531 B, riferito al Coordinatore). Lista dei
file approvata dal Coordinatore (fork 4) lo stesso giorno, in due PR da
`main`:

- **D1 — la privacy** (#1992, unita): la sezione «Live yoga classes»
  dell'informativa, subito dopo «Groups», in cinque lingue, col testo
  approvato dall'utente il 2026-12-05 («Sì, approvo»). Dice: solo
  maggiorenni; i documenti dell'insegnante arrivano per e-mail e non si
  tengono, il server tiene il giorno del controllo e le due righe; chi ha
  l'account vede le lezioni con nome, foto e due righe dell'insegnante;
  l'insegnante vede nome e foto di chi prenota, mai e-mail o telefono; il
  link solo ai prenotati da 15 minuti prima; nessuno registra; si
  cancella tutto con l'account. La data della privacy era già il 5
  dicembre (#1960), non si è spostata. Pagine del sito rigenerate; la
  copia sul sito la fa il Coordinatore una volta sola, col sì
  dell'utente.
- **D2 — l'accensione** (#2008, unita il 2026-12-05 a 4aa8fa9d): `YOGA_CLASSES_ON = true`, quindi
  «Classes» in «Practice» (Practices · Courses · Classes · Poses) e «Your
  class» in «Today». Senza account «Classes» dice «Log in to book a live
  class.» al posto di «No classes yet», che non era vero
  (`GET /yoga-classes` vuole l'account): la riga scelta dall'utente il
  2026-12-05 («Sì, questa riga»), in cinque lingue. Il test dell'app
  intera (`yogaModeShell.test.tsx`, di 531 B3) ora vede quattro voci, col
  sì del Coordinatore.
- **Foto dal simulatore** (iPhone 17e, dati di prova su un'API locale con
  un insegnante acceso solo lì): senza account, l'elenco, la pagina di una
  lezione prenotata, «Your class» in «Today». L'utente: «Sì, approvo
  l'accensione» (12-05, nella sessione della parte 0).

**Scelte tecniche** (aggiunta ad ADR-0432):

1. **Due PR**: la privacy prima e da sola, come le altre privacy (549 G),
   perché tocca file condivisi con un turno; l'accensione dopo.
2. **Senza account nessuna domanda al server**: la riga invita ad
   accedere, nessun endpoint pubblico nuovo.

Resta, ognuno col suo sì: la copia della privacy sul sito (Coordinatore);
il primo insegnante acceso sul server
(`python -m shaperoute_api.yoga_teachers on …`), uno per uno; l'OTA.
Fino al primo insegnante chi ha l'account vede «No classes yet».

## Parte D3 — la riga per gli insegnanti in cima a «Classes» (2026-12-05)

Le parole dell'utente, riferite dalla sessione della parte 0: «pubblica
l'OTA con le lezioni però aggiungi le frasi se sei un maestro
contattaci»; poi la scelta «In cima, frase nuova». Lista dei file al
Coordinatore (fork 4).

- In «Classes», sopra l'elenco, un riquadro che si nota (bordo giallo
  `accent`, testo pieno) con «Are you a yoga teacher? Write to us to hold
  your classes in MuW.» e il bottone giallo «Write to MuW»: la stessa
  e-mail della riga in fondo (`writeToMuwUrl`, oggetto «Working with
  MuW»). Niente «a pagamento»: le lezioni ora sono gratis. Testo in
  cinque lingue approvato dall'utente il 2026-12-05 («Sì, approvo»).
- In «Classes» la vecchia riga in fondo («…paid online classes…») non c'è
  più, per non dire due volte la stessa cosa; in Pratiche e Corsi resta
  com'era.
- Chiamata D3 e non E: la parte E di questo file è quella a pagamento,
  dopo la società.

L'OTA con le lezioni, dopo la merge, è un passo del Coordinatore col sì
dell'utente.

## File toccati

Parte 0: `docs/tasks/TASK-548.md`, `docs/DECISIONS.md` (ADR-0432),
`docs/STATUS.md`.

Parte A (codice, #1910): `services/api/migrations/0098_yoga_classes.sql`,
`services/api/shaperoute_api/yoga_classes.py`,
`services/api/shaperoute_api/yoga_teachers.py`,
`services/api/tests/test_yoga_classes.py`,
`services/api/tests/test_yoga_teachers.py` (nuovi),
`services/api/shaperoute_api/app.py` (due righe). Documenti, su
`docs/TASK-548-part-a`: `docs/API.md`, `docs/DATABASE.md`,
`docs/DECISIONS.md` (aggiunta ad ADR-0432), questo file.

Parte B (codice, #1927): nuovi
`packages/shared-types/src/yogaClasses.ts`,
`packages/shared-types/fixtures/yoga-class.json`, `yoga-classes.json`,
`my-yoga-classes.json`, `yoga-teacher-me.json`,
`packages/shared-types/test/yogaClasses.test.ts`,
`apps/mobile/src/yoga/classes/classesOn.ts`, `classesApi.ts`,
`ClassesList.tsx`, `ClassPage.tsx`, `YourClass.tsx` e i loro test;
modificati `packages/shared-types/src/index.ts` (una riga),
`apps/mobile/src/yoga/YogaPractice.tsx` e il suo test,
`apps/mobile/src/yoga/YogaToday.tsx` e il suo test,
`apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts` (15 testi),
`services/api/tests/test_yoga_classes.py`. Documenti, su
`docs/TASK-548-part-b`: `docs/API.md`, `docs/DECISIONS.md` (aggiunta ad
ADR-0432), questo file.

Parte C (codice, #1969): nuovi
`apps/mobile/src/yoga/classes/ClassForm.tsx` e il suo test,
`packages/shared-types/fixtures/yoga-class-request.json`,
`yoga-class-bookings.json`; modificati
`apps/mobile/src/yoga/classes/classesApi.ts`, `ClassesList.tsx`,
`ClassPage.tsx` e i loro test,
`packages/shared-types/test/yogaClasses.test.ts`,
`services/api/tests/test_yoga_classes.py`,
`apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts` (6 testi).
Documenti, su `docs/TASK-548-part-c`: `docs/DECISIONS.md` (aggiunta ad
ADR-0432), questo file.

Parte D1 (codice, #1992): `apps/mobile/src/about/content/en.ts`,
`it.ts`, `de.ts`, `fr.ts`, `es.ts`, `apps/mobile/src/about/documents.test.ts`
(un commento), `site/privacy/index.html`, `site/privacy/{it,de,fr,es}/index.html`.
Parte D2 (codice, #2008): `apps/mobile/src/yoga/classes/classesOn.ts`,
`ClassesList.tsx` e il suo test, `apps/mobile/src/yoga/yogaModeShell.test.tsx`
(una riga, col sì del Coordinatore), `apps/mobile/src/i18n/it.ts`, `de.ts`,
`fr.ts`, `es.ts` (1 testo). Documenti, su `docs/TASK-548-part-d`:
`docs/DECISIONS.md` (aggiunta ad ADR-0432), questo file.
Parte D3 (codice): `apps/mobile/src/yoga/YogaPractice.tsx` e il suo test,
`apps/mobile/src/i18n/it.ts`, `de.ts`, `fr.ts`, `es.ts` (1 testo).
Documenti, su `docs/TASK-548-part-d3`: `docs/DECISIONS.md` (aggiunta ad
ADR-0432), questo file.

Parte E: lista provvisoria in «Ordine delle parti»; va al Coordinatore
prima di qualsiasi codice, dopo la società.

## Fuori scope

- Lezioni registrate e video da ospitare.
- Video dentro MuW (un servizio video, una dipendenza nativa, i permessi
  di camera e microfono).
- Minori.
- Altri sport e altri tipi di insegnante (pilates, personal trainer).
- Pagamenti fuori dagli store e pagamenti diretti all'insegnante.
- Una pagina sul sito o un indirizzo apposta per gli insegnanti.

## Esito

- **Parte 0** (2026-12-03): dodici scelte dell'utente, ADR-0432, le
  parti A–E proposte in ordine. Nessun codice. Restano aperte le domande
  per commercialista e legale (tabella sopra).
- **Parte A** (2026-12-03): il server delle lezioni di prova nella PR
  #1910, spento finché nessun account è insegnante; 65 test verdi in
  locale. Restano merge, passo sul server e insegnanti accesi, ognuno col
  sì dell'utente.
- **Parte B** (2026-12-04): contratto e app di chi prenota nella PR
  #1927, spenti dietro `YOGA_CLASSES_ON`; test dell'app, di
  `shared-types` e del server verdi in locale. Unita il 2026-12-04.
- **Parte C** (2026-12-05): il lato dell'insegnante nella PR #1969
  («New class», il modulo, chi ha prenotato, «Edit», «Delete class»),
  spento dietro `YOGA_CLASSES_ON`; nessun cambio al server. Unita il
  2026-12-05.
- **Parte D** (2026-12-05): privacy in cinque lingue (#1992, unita) e
  accensione (#2008, unita) con la riga per chi non ha l'account; foto approvate
  dall'utente. Restano la copia del sito, gli insegnanti accesi uno per
  uno e l'OTA, ognuno col sì dell'utente.
- **Parte D3** (2026-12-05): la riga per gli insegnanti in cima a
  «Classes», col testo approvato dall'utente; in «Classes» non più in
  fondo. Test toccato verde in locale.

*(il resto a fine task)*
