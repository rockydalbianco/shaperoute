# TASK-548 — Lezioni di yoga online a pagamento, tenute da insegnanti dentro MuW

**Stato**: In corso · parte 0 chiusa il 2026-12-03 (solo prodotto e
documenti, nessun codice); le parti di codice aspettano la lista dei file
e il via del Coordinatore
**Fase**: 5 · **Filone**: Allenamento
**Branch**: parte 0 `docs/TASK-548-part-0` (senza PR, nel giro dei
documenti del Coordinatore); poi una PR per parte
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
- [ ] Lista dei file al Coordinatore prima di ogni parte di codice.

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
| Come si controlla la maggiore età (se il profilo ha già l'anno di nascita, o basta la riga «18+») | l'agente della parte A, poi l'utente se cambia cosa si vede |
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

## File toccati

Parte 0: `docs/tasks/TASK-548.md`, `docs/DECISIONS.md` (ADR-0432),
`docs/STATUS.md`.

Parti A–E: liste provvisorie in «Ordine delle parti»; vanno al
Coordinatore prima di qualsiasi codice.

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

*(il resto a fine task)*
