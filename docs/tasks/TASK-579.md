# TASK-579 — Calcio e calcetto: le squadre e i dati di tutta la partita

**Stato**: In corso · parte 0 (solo docs e domande all'utente) fatta il
2026-12-07: le otto scelte hanno la risposta dell'utente; il codice non è
partito · dal 2026-12-23 la parte A è divisa in **A1** (la formazione) e
**A2** (il tabellino); il codice di A1 parte dopo l'OTA 49
**Fase**: 5 · **Filone**: «Campo» (TASK-552), richiesta diretta
dell'utente fuori dalla regola dei tre filoni del 2026-11-26: le parti 0
sono permesse, il codice di ogni parte aspetta il sì dell'utente e un posto
in coda (Coordinatore, 2026-12-05)
**Branch**: parte 0 `docs/TASK-579-part-0` (senza PR, la raccoglie il
Coordinatore); poi una PR per parte
**ADR**: ADR-0459, dal Coordinatore (fork 5) il 2026-12-07 a scelte fatte
· numero del task dal Coordinatore (fork 4) il 2026-12-05
**Dipende da**: TASK-552 (gli sport di campo, ADR-0436: la partita che c'è
già), TASK-495 (i Gruppi, ADR-0402)
**Task gemelli** (stesso stampo, numeri del 2026-12-05): TASK-580
pallavolo (parte dall'aggiungere lo sport), TASK-581 basket, TASK-582 golf,
TASK-583 tennis (il padel dentro solo se l'utente lo vuole). Le loro
sessioni le apre il Coordinatore col sì dell'utente.

## Obiettivo

Le richieste dell'utente, il 2026-12-05 nella sessione di TASK-552:

- 15:51Z: «aggiungi anche i dati partita amarcatori angoli posizione dei
  giocatori le squadre si possono registarre all app e caricare le loro
  rose e poi piu avanti trasmettiamo le partite magari»;
- poco dopo: «poi metti tutte le categorie del mondo con tutte le squadre
  tutti i giocatori della serie a serie b di tutto il mondo fio alla
  seconda categoria»;
- 15:53Z: «stessa cosa per la pallavolo basket golf tennis apri varie
  task» (da qui i task gemelli 580–583);
- 16:01Z: «metti anche il nome scquadre con storia bilanci...» e
  «presidente dove si trovano».

Alla fine della parte 0: ogni richiesta ha una scelta dell'utente scritta
qui, con le sue parole e la data, e le parti del codice sono elencate in
ordine. Nessun codice in questa parte.

## Cosa c'è già (TASK-552, ADR-0436)

Una partita di calcio o calcetto oggi salva: tempi (1° e 2°), km, velocità
massima, sprint «(stima)», il risultato noi–loro, i **propri** gol, assist e
cartellini segnati a un tocco col minuto (o a fine partita coi contatori),
il ruolo scelto da una lista, la squadra e l'avversario come testo libero
(l'app ricorda i nomi usati), la mappa di calore sul campo disegnato da
OpenStreetMap (all'aperto, col GPS) e, dalla parte B6 (#2142, in `main`
dal 2026-12-05), la partita al chiuso con la distanza letta da Salute.

Quello che **non** c'è: i dati degli altri giocatori, la squadra come cosa
dell'app (era la parte E di TASK-552: «la squadra diventa un Gruppo: rosa
coi ruoli, capitano, partite coi convocati, classifica marcatori… Solo
persone con l'account; l'ospite col soprannome, senza dati suoi»,
scelta 6 del 2026-12-04), campionati, schede di club, dirette.

## Contesto da leggere

- `tasks/TASK-552.md`, «Parte 0» (scelte 4–7) e «Le parti» (E).
- ADR-0436 (gli sport di campo) e ADR-0402 (i Gruppi), per grep in
  `DECISIONS.md`.
- `GRUPPI.md`: chi vede l'elenco dei membri, le uscite, la chat.

## I fatti che pesano (prima delle domande)

Scritti una volta qui, valgono per tutte le domande e per i task gemelli.

**Persone private.** I giocatori dilettanti, i dirigenti e i presidenti
delle squadre dilettantistiche sono persone private: il loro nome legato a
una squadra, a un ruolo, ai gol o all'età è un dato personale (GDPR). Si
può mostrare solo con una base valida, in pratica il loro consenso, e chi
lo chiede deve poterlo togliere. Oggi MuW tiene i dati di chi ha l'account
e ha accettato la privacy; di chi non ha l'account non tiene nulla
(scelta 6 di TASK-552).

**Minori.** Nel calcio dilettantistico molti giocatori sono minorenni
(scuole calcio, Esordienti, Giovanissimi, Allievi, Juniores). In Italia
sotto i 14 anni il consenso ai servizi online lo dà chi ha la
responsabilità genitoriale; le regole cambiano da paese a paese (13–16
anni). L'app conosce l'età solo se l'utente scrive l'anno di nascita.
Ogni scelta sui minori va riletta da un legale prima di accenderla.

**Le fonti dei dati, le licenze, il costo** (cifre indicative, da
ricontrollare prima di spendere):

| Cosa | Fonte | Licenza / costo | Copertura |
| --- | --- | --- | --- |
| Campionati e club professionistici, stadi | Wikidata | CC0, gratis | buona per le prime divisioni, a buchi per le serie minori |
| Storia del club | Wikipedia | CC BY-SA: si cita la fonte e si mette il link | i club noti |
| Rose, calendari, risultati, marcatori di Serie A, B e campionati esteri | fornitori a pagamento (API-Football, football-data.org, Sportradar, Opta/Stats Perform) | da gratis con pochi campionati e poche chiamate, a decine di euro al mese, a migliaia per i dati ufficiali in diretta | professionisti; poco o nulla sotto la Serie C |
| Stemmi, loghi, foto dei giocatori | club, agenzie fotografiche | marchi e diritti d'autore: servono licenze, non si prendono da Wikipedia | — |
| Campionati dilettantistici (Eccellenza … Seconda e Terza Categoria) | comitati regionali LND, siti privati di risultati | nessun archivio pubblico completo e riutilizzabile; i siti privati non si copiano | Italia a pezzi, mondo quasi nulla |
| Campi e palazzetti | OpenStreetMap (già usato da 552) | ODbL, gratis, con attribuzione | buona |
| Bilanci | club professionistici S.p.A.: depositati al Registro Imprese (a pagamento per documento), spesso pubblicati sul sito del club | si può linkare il documento pubblico; ricopiarne i numeri va controllato | i professionisti; le dilettanti (ASD/SSD) di solito non pubblicano |
| Presidente | club professionistici: persona pubblica (Wikidata, sito del club) | — | i professionisti; nelle dilettanti è una persona privata |

In breve: «tutte le squadre e tutti i giocatori del mondo fino alla
Seconda Categoria» non esiste come archivio da comprare o scaricare. Per i
professionisti i dati si comprano; per le dilettanti l'unica fonte vera
sono le squadre stesse che si iscrivono.

**Trasmettere le partite.** Video in diretta vuol dire server video e
banda (costo che cresce con chi guarda), moderazione, minori in campo e i
diritti delle competizioni: le partite dei campionati ufficiali, anche
dilettantistici, hanno regole della lega o della federazione sulle
riprese (da verificare prima di promettere).

## Parte 0 — le scelte dell'utente

Una domanda per volta, ognuna con la proposta già pronta. Le risposte si
scrivono qui con le parole dell'utente e la data.

1. **Il tabellino della partita: quali dati e chi li segna.** Proposta:
   oltre ai propri numeri (552), il tabellino di tutta la partita:
   marcatori di entrambe le squadre col minuto, assist, angoli,
   cartellini e cambi. Lo compila chi registra la partita (o il
   «segnapunti» della squadra, scelta 3). I giocatori sono quelli della
   rosa quando la squadra è su MuW; altrimenti, e per l'avversario, solo
   il numero di maglia (niente nomi di persone senza account). Lo vede
   chi vede la partita.
   **Risposta**: «Sì, così» (2026-12-07, verso le 17:00Z): la proposta com'è. Scartate «Meno dati»
   (solo marcatori e angoli) e «Più dati» (anche tiri, falli, fuorigioco,
   parate).
2. **La posizione dei giocatori.** Proposta: la formazione disegnata sul
   campo prima del fischio (modulo e chi gioca dove, spostabile durante la
   partita), più le mappe di calore dei compagni che hanno registrato la
   stessa partita con MuW e scelgono di condividerle con la squadra. Non
   si tracciano gli altri: il telefono segue solo chi lo porta.
   **Risposta**: «Sì, così» (2026-12-07, verso le 17:00Z): la proposta com'è. Scartate «Solo la
   formazione» e «Solo le mappe di calore».
3. **Le squadre su MuW e le rose.** Proposta: la squadra è un Gruppo di
   tipo «Team» (ADR-0402; è la parte E di TASK-552, che passa qui): un
   admin la crea, sceglie sport, categoria e campo; la rosa sono i membri
   con l'account che accettano l'invito, con ruolo e numero di maglia;
   ruoli di staff (allenatore, dirigente, segnapunti). Resta la regola di
   552: niente schede di persone senza account, l'ospite col soprannome.
   **Risposta**: «Sì, così» (2026-12-07, verso le 17:00Z): la proposta com'è. Scartata «Rosa anche
   senza account» (l'admin che carica nome e numero di chi non ha MuW).
4. **Minori e chi vede cosa.** Proposta: per entrare in una rosa si
   scrive l'anno di nascita; sotto i 14 anni non si entra (le squadre
   giovanili aspettano un consenso dei genitori, in una parte loro più
   avanti); dai 14 ai 17 anni si entra solo col proprio account e il nome
   non esce mai dalla squadra. La rosa, i numeri e i dati di ognuno li
   vedono solo i membri; fuori si vedono nome della squadra, sport,
   categoria, campo e risultati.
   **Risposta**: «Sì, così» (2026-12-07, verso le 17:00Z): la proposta com'è, con la rilettura di un
   legale prima di accenderla. Scartate «Solo maggiorenni» e «Rosa pubblica
   per gli adulti».
5. **Campionati, squadre e giocatori già caricati.** Proposta: nessun
   giocatore caricato da noi. Da Wikidata (gratis) i campionati e i club
   professionistici e semiprofessionistici del mondo, coi loro stadi, come
   schede che il club può «rivendicare»; per tutte le altre (fino alla
   Seconda Categoria e oltre) la lista delle categorie di ogni paese, e la
   squadra si crea da sola scegliendo la sua. Rose e risultati ufficiali
   della Serie A e B da un fornitore a pagamento: no per ora, si rivede
   coi costi veri.
   **Risposta**: «Sì, così» (2026-12-07, verso le 17:00Z): la proposta com'è. Scartate «Anche i dati
   a pagamento» (rose, calendari e risultati dei professionisti da un
   fornitore) e «Niente di caricato».
6. **La pagina della squadra: storia, bilanci, presidente, dove si
   trova.** Proposta: sede e campo sulla mappa (OpenStreetMap o un punto
   scelto dal club); la storia scritta dalla squadra, o per i club da
   Wikidata un estratto di Wikipedia con la fonte e il link; presidente e
   dirigenti solo se hanno l'account e accettano di comparire (per i club
   professionistici il nome pubblico); bilanci solo come link ai documenti
   che il club pubblica, mai numeri ricopiati da noi. Chi gestisce la
   pagina di un club vero lo dimostra (squadra «verificata», in una parte
   sua).
   **Risposta**: «Bilanci coi numeri» (2026-12-07, verso le 17:00Z): tutto il resto della proposta
   (sede e campo sulla mappa, storia, presidente e dirigenti col loro
   consenso, squadra «verificata» in una parte sua), ma per i club
   professionistici sulla pagina vanno **anche i numeri principali** del
   bilancio (ricavi, utile), non solo il link. Prima del codice va
   verificato cosa si può ricopiare e da dove (parte D0). Scartate la
   proposta (solo link) e «Senza bilanci».
7. **Trasmettere le partite.** Proposta: il video non ora. Prima la
   «diretta testuale»: risultato ed eventi del tabellino che si aggiornano
   mentre il segnapunti li segna, con una push a chi segue la squadra. Il
   video in un task suo, dopo aver chiarito diritti, costi e minori.
   **Risposta**: «Studiare subito il video» (2026-12-07, verso le 17:00Z): la diretta testuale come
   proposta (parte E), **e in più** un task di soli documenti aperto già
   ora su costi, diritti e minori del video. Numero e sessione di quel
   task: dal Coordinatore. Scartate la proposta (video più avanti, senza
   studio ora) e «Nessuna diretta per ora».
8. **Le parti e l'ordine.** Proposta: A il tabellino e la formazione
   (scelte 1–2) sulla partita di 552; B la squadra come Gruppo, rosa e
   minori (3–4); C campionati e club da Wikidata, la categoria e la
   rivendicazione (5); D la pagina della squadra (6); E la diretta
   testuale (7). Il codice parte solo col sì dell'utente e un posto in
   coda, dopo i tre filoni.
   **Risposta**: «Sì, così» (2026-12-07, verso le 17:00Z): l'ordine A → B → C → D → E; il codice di
   ogni parte solo col sì dell'utente e un posto in coda, dopo i tre
   filoni. Scartate «Prima le squadre» (B prima di A) e «Parti subito»
   (la A in coda adesso).

## La formazione, scelta del 2026-12-23 (parte A1)

Richiesta dell'utente, a voce: «per il calcio dai la possibiltà di fare e
scrivere la formazione fai un mini campo con le animazioni sposti. i
giocatori fai la rosa 442 o 352 ... stessa cpa per hockey...».

Ha visto una prova in una pagina (`out/formazione/prova.html` nel checkout
principale, fuori dal repository, provata solo nel browser). Alla domanda
«Ti va bene questo mini campo come modello per l'app?», con scritto accanto
che il sì vale anche per il soprannome, ha risposto **«Sì, così»**:

1. **Il modello della formazione è la prova**: il campo visto dall'alto, i
   moduli pronti (4-4-2, 3-5-2, 4-3-3, 4-2-3-1, 3-4-3, 5-3-2), i giocatori
   che scivolano ai nuovi posti quando si cambia modulo, si trascinano, e
   si scambiano lasciandone uno sopra un altro; il cambio dalla panchina;
   la rosa di 16 maglie; «rimetti in ordine».
2. **Il soprannome** si può scrivere anche per chi non ha l'account,
   **salvato solo sul telefono e mai pubblicato**. Precisa le scelte 1 e 3
   (solo numero di maglia per chi non ha l'account), che restano per il
   tabellino e per la rosa della squadra.

L'hockey, chiesto insieme, è **TASK-692** (numero dal Coordinatore il
2026-12-23), partendo dal ghiaccio.

**Impostazione di A1** (Coordinatore, 2026-12-23):

- Solo telefono, senza server. I soprannomi non entrano in post, immagini
  condivise, messaggi, backup di MuW o «copia dei miei dati» senza dirlo
  all'utente. Condividere la formazione come immagine sarebbe una domanda
  nuova: lì i nomi diventano pubblici.
- Calcetto a 5 compreso, coi moduli **1-2-1** (il primo che si apre),
  **2-2**, **3-1** e **2-1-1**: aggiunti alla prova e approvati
  dall'utente, «Sì, questi» (2026-12-23).
- Nessuna dipendenza nuova: trascinamento con `PanResponder` e movimento
  con `Animated`, tutti e due di React Native e già usati nell'app; il
  campo con viste semplici, come `match/PitchHeat.tsx`.
- VoiceOver: un modo per spostare e scambiare senza trascinare. «Riduci
  movimento»: i giocatori cambiano posto senza scivolare.
- Spenta con un interruttore finché l'utente non ha visto le foto; accesa
  nell'anteprima solo dopo averlo detto al Coordinatore.
- Il trascinamento non litiga con lo scorrimento della pagina né con lo
  swipe fra schede: riga in `TabSwipeOwners.test.ts`, approvata.
- Oltre al trascinare, un tocco per scegliere e uno per posare.
- Animazioni col driver nativo.
- Riga in `account/phoneOwners.ts` e, se il modulo ascolta il cambio di
  account all'avvio, in `startupModules.ts`.
- Soprannomi con una lunghezza massima, mai tagliati a 320 punti né coi
  caratteri grandi.
- La pagina dice in una riga che la formazione resta su questo telefono.
- Il codice parte al messaggio del Coordinatore «OTA 49 uscita, tocca a
  te»; la lista dei file è approvata: file nuovi in `match/lineup/`,
  `match/MatchesPage.tsx`, `account/phoneOwners.ts`, `i18n/` (quattro
  lingue).

**Testi di A1**, approvati dall'utente nelle cinque lingue: «Sì, approvo»
(2026-12-23). «Goalkeeper», «Football@@sport», «Five-a-side» e «Move up /
down / left / right» ci sono già e si riusano. Le ultime tre righe le legge
VoiceOver.

| en | it | de | fr | es |
|---|---|---|---|---|
| Lineup | Formazione | Aufstellung | Composition | Alineación |
| Formation | Modulo | Formation | Système | Sistema |
| Squad | Rosa | Kader | Effectif | Plantilla |
| On the pitch | In campo | Auf dem Platz | Sur le terrain | En el campo |
| Bench | Panchina | Bank | Banc | Banquillo |
| Nickname | Soprannome | Spitzname | Surnom | Apodo |
| No. {number} | N. {number} | Nr. {number} | N° {number} | N.º {number} |
| Bring on | Entra | Einwechseln | Faire entrer | Entra |
| Reset positions | Rimetti in ordine | Positionen zurücksetzen | Replacer les joueurs | Recolocar |
| Drag a player, or tap one and then tap a spot. | Trascina un giocatore, o toccalo e poi tocca dove metterlo. | Zieh einen Spieler, oder tippe ihn an und dann auf eine Stelle. | Fais glisser un joueur, ou touche-le puis touche un endroit. | Arrastra a un jugador, o tócalo y luego toca un punto. |
| First tap who goes off. | Prima tocca chi esce. | Tippe zuerst an, wer rausgeht. | Touche d'abord celui qui sort. | Toca primero a quien sale. |
| Your lineup stays on this phone. | La formazione resta su questo telefono. | Deine Aufstellung bleibt auf diesem Handy. | Ta composition reste sur ce téléphone. | Tu alineación se queda en este teléfono. |
| Swap with {name} | Scambia con {name} | Mit {name} tauschen | Échanger avec {name} | Intercambiar con {name} |
| {a} and {b} swapped | Scambiati {a} e {b} | {a} und {b} getauscht | {a} et {b} échangés | {a} y {b} intercambiados |
| {a} on, {b} off | Entra {a}, esce {b} | {a} rein, {b} raus | {a} entre, {b} sort | Entra {a}, sale {b} |

## Le parti (scelta 8, 2026-12-07)

Nessuna è partita. Ognuna aspetta il sì dell'utente e un posto in coda,
dopo i tre filoni; prima del codice la lista dei file al Coordinatore.

- **A** — il tabellino di tutta la partita e la formazione (scelte 1–2),
  sulla partita di TASK-552: marcatori di entrambe le squadre col minuto,
  assist, angoli, cartellini, cambi; l'avversario e chi non è in rosa col
  solo numero di maglia; la formazione disegnata sul campo. Le mappe di
  calore dei compagni messe insieme arrivano con la B (serve la squadra).
  Dal 2026-12-23 divisa in due (proposta della sessione, accettata dal
  Coordinatore; l'utente la può cambiare): **A1** la formazione da sola,
  solo sul telefono, codice dopo l'OTA 49; **A2** il tabellino, dopo.
- **B** — la squadra come Gruppo di tipo «Team» (scelte 3–4): rosa con
  ruolo e numero, staff, segnapunti, anno di nascita, niente sotto i 14
  anni, 14–17 solo dentro la squadra, la rosa visibile ai soli membri. È
  la parte E di TASK-552, che passa qui (da dire al Coordinatore perché
  la riga di 552 lo scriva). **Aspetta**: la rilettura di un legale sui
  minori, i testi della privacy in `main` prima dell'OTA.
- **C** — campionati e club da Wikidata, la lista delle categorie per
  paese, la squadra che sceglie la sua, la «rivendicazione» della scheda
  (scelta 5). Nessun giocatore caricato da noi, nessun dato a pagamento.
- **D0** — soli documenti: cosa si può ricopiare di un bilancio e da dove
  (Registro Imprese, sito del club, rapporti pubblici), con che dicitura
  e ogni quanto si aggiorna (scelta 6). **D** — la pagina della squadra:
  sede e campo sulla mappa, storia, presidente e dirigenti col consenso,
  i numeri del bilancio dei professionisti secondo D0, la squadra
  «verificata».
- **E** — la diretta testuale: risultato ed eventi che si aggiornano
  mentre il segnapunti li segna, push a chi segue la squadra (scelta 7).
- **Il video**: fuori da questo task, in **TASK-593** (soli documenti:
  costi, diritti delle competizioni, minori), che l'utente ha chiesto di
  aprire subito (scelta 7); numero dal Coordinatore il 2026-12-07, la
  sessione parte sulla parola dell'utente.

## La decisione (ADR-0459)

Tutte **scelte dell'utente** del 2026-12-07 (scelte 1–8):

- Il tabellino è di tutta la partita, lo compila chi registra o il
  segnapunti; chi non ha l'account compare col solo numero di maglia.
- La posizione dei giocatori è la formazione disegnata più le mappe di
  calore che i compagni scelgono di condividere: nessuno è tracciato da
  un telefono non suo.
- La squadra è un Gruppo di tipo «Team» (ADR-0402); in rosa solo chi ha
  l'account e accetta l'invito (regola di ADR-0436).
- Minori: sotto i 14 anni fuori dalle rose finché non c'è un consenso dei
  genitori; 14–17 mai visibili fuori dalla squadra; la rosa la vedono
  solo i membri. Rilettura legale prima di accendere.
- Niente giocatori caricati da noi e niente dati a pagamento: club e
  campionati professionistici da Wikidata (CC0), le dilettanti si
  iscrivono da sole scegliendo la categoria.
- La pagina del club: sede e campo, storia (propria o da Wikipedia con
  fonte), presidente col consenso, bilanci dei professionisti coi numeri
  principali, dopo la verifica D0.
- Diretta testuale in questo task; il video studiato a parte, da subito.

## Lo stampo per i task gemelli (580–583)

Ogni task gemello copia questa struttura: richieste dell'utente, cosa c'è
già, i fatti che pesano (la tabella delle fonti rifatta per lo sport), poi
le stesse otto domande adattate. Cosa cambia per sport:

- **580 pallavolo**: lo sport non c'è ancora; prima la parte che lo
  aggiunge come in TASK-552 (registro, migrazione, numeri a set e punti),
  poi questo stampo. Federazione: FIPAV; molte squadre giovanili e
  femminili, quindi la scelta 4 pesa di più.
- **581 basket**: il tabellino è a punti per giocatore, rimbalzi, assist,
  falli; quintetto al posto della formazione. Federazione: FIP.
- **582 golf**: niente squadra in campo; al posto della squadra il
  circolo, al posto della partita la gara; handicap e classifiche dei
  tesserati sono dati personali. Federazione: FIG.
- **583 tennis** (e padel, se l'utente lo vuole): il circolo e il doppio;
  classifiche federali (FITP) sono dati personali dei tesserati; tornei
  invece di campionati.

## Criteri di accettazione

- [x] Parte 0: le scelte 1–8 hanno una risposta dell'utente, scritta qui
      con le sue parole e la data.
- [x] Le parti del codice sono elencate in ordine, con quello che ognuna
      aspetta.
- [x] ADR-0459: voce intera in «Voci nuove» di `DECISIONS.md` e riga
      d'indice, su questo branch (via libera del Coordinatore, 2026-12-07).
- [x] Branch spinto e Coordinatore avvisato.

## File toccati

Parte 0:

```
docs/tasks/TASK-579.md
docs/DECISIONS.md
```

Le parti A–E: la lista si manda al Coordinatore prima del codice.

Documenti di A1 (2026-12-23, branch `docs/TASK-579-part-a`, senza PR):

```
docs/tasks/TASK-579.md
docs/DECISIONS.md
```

## Fuori scope

- Qualsiasi codice, in questa parte.
- I task gemelli 580–583: si scrivono nelle loro sessioni.
- Comprare dati da un fornitore o firmare licenze: scelta e spesa
  dell'utente, a parte.
- Il video in diretta (scelta 7).
- Dati di persone che non hanno l'account (regola di TASK-552).

## Esito

**Parte 0** (2026-12-07): otto domande, otto risposte dell'utente. Sei
proposte accolte com'erano; due cambiate dall'utente: i bilanci dei
professionisti coi numeri (non solo il link) e lo studio del video
aperto subito in un task suo (TASK-593). La decisione è ADR-0459. La
parte E di TASK-552 passa qui come parte B: lo scrive la sessione di 552
nel suo file. Nessun codice: ogni parte aspetta il sì dell'utente e il
posto in coda dal Coordinatore.
