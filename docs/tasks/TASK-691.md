# TASK-691 — Il registro di crescita del bambino

**Stato**: Parte 0 **chiusa il 2026-12-25** (solo documenti): scelte
1–14, bozzetto, 31 testi e righe di privacy P1–P3 approvati dall'utente;
ADR-0500 scritta; pezzi e file in fondo. Nessun codice ancora: parte dal
pezzo A, in un contesto nuovo, al via del Coordinatore.
**Origine**: richiesta dell'utente. 2026-12-22: «registra anche il bambino
nell'app appuntando quanto cresce: kg, misurazioni corporee, bicipite,
altezza…». 2026-12-23: «apri una task a parte anche per il bambino».
**Nasce da**: TASK-673 (ciclo, gravidanza, bambino), di cui era la parte
C. Da qui in poi il bambino vale in questo file; il ciclo resta 673, la
gravidanza è TASK-686.
**Filone**: Allenamento / Alimentazione (accanto alle misure del corpo).
**ADR**: ADR-0500 (sua; cita ADR-0491 per dove stanno i dati).
**Migrazione**: nessuna. È un vincolo (regola 1).
**Numeri**: dal Coordinatore (fork 7), 2026-12-23.
**Branch**: `docs/TASK-691-part-0` (solo documenti, senza PR: lo
raccoglie il lotto del Coordinatore).
**Coda** (Coordinatore, 2026-12-23): il codice parte solo a parte 0
chiusa e dopo i cinque sport, il taglio nativo 1.3.0 e TASK-673 A;
l'ordine rispetto a TASK-686 lo decide l'utente. Le righe di privacy
dopo quelle di 673. `account/phoneOwners.ts` e `startupModules.ts` a
turno. Tutto esce con la build nativa successiva alla 1.3.0.

## Perché

Un genitore che usa MuW per sé segna già il proprio peso e le proprie
misure. Chiede di poter appuntare, nello stesso posto, quanto cresce suo
figlio: peso, altezza, qualche misura. È la richiesta più lontana dallo
sport: resta piccola, privata, e non trasforma MuW in un'app per
bambini né in uno strumento medico.

## Regole (punto di partenza, da TASK-673; non si riaprono senza l'utente)

1. **Solo sul telefono, per account, fuori dal backup.** Sono dati di un
   minore. File dell'account entrato, nella cartella esclusa dal backup
   che nasce con TASK-673 A5 (pezzo nativo). Nessuna tabella, nessuna
   migrazione, nessun endpoint.
2. **Non escono mai**: non al server, non in una richiesta all'AI, non
   nel Feed, nei post, nel profilo, nelle immagini e nei video
   condivisi, non nelle notifiche mandate dal server, non nei log, non
   in alcuna analisi, non nella pubblicità (anche quando arriverà). Non
   entrano in «Send to my dietitian» (TASK-648) né nella copia dei dati
   dell'account (TASK-574).
3. **Nessuna copia senza un gesto esplicito** di chi usa l'app.
4. **Nessuna AI.** Nessun conto che non sia una regola fissa, fatta sul
   telefono.
5. **Il bambino lo registra un adulto.** La sezione chiede un account,
   quindi almeno 16 anni. L'app non è «per bambini» e non lo diventa:
   niente parole o immagini, nell'app e nelle schede degli store, che
   facciano pensare a un pubblico di bambini.
6. **Contenuti di salute con fonti dichiarate, nessuna promessa, sempre
   «chiedi al pediatra».** MuW non misura, non valuta, non consiglia.
7. **Nessun giudizio sul bambino**: nessuna parola come «troppo»,
   «poco», «basso», «alto», «in ritardo», nessun colore o freccia che
   dica bene o male.
8. **Niente di leggibile sulla schermata bloccata**: nessuna notifica
   nomina lì il bambino o la crescita.
9. **Cancellazione con un tasto**, completa, oltre a quella che arriva
   con l'eliminazione dell'account (`account/phoneOwners.ts`).
10. **Blocco con Face ID** previsto con la frase generica di TASK-673
    («the sections you chose to lock»), che vale anche qui.
11. **Build**: tutto esce con la build nativa successiva alla 1.3.0.

### Vincoli del Coordinatore per la parte 0 (2026-12-23)

Oltre alle regole qui sopra, che conferma:

- **C1 — Dati di un minore, non di chi usa l'app: il minimo
  indispensabile.** Nome facoltativo o soprannome; data di nascita sì
  (serve per l'età); sesso solo se serve alla tabella, e detto perché.
  Mai nel Feed, nel profilo, nei messaggi, nelle ricerche o nelle
  notifiche. Niente foto nella prima versione, salvo scelta
  dell'utente.
- **C2 — Tabelle dell'OMS**: licenza verificata con link e data
  (sotto). Se non si possono usare, si parte senza curve: solo le
  misure e la loro linea.
- **C3 — Niente giudizi**: nessun «basso», «alto», rosso o verde,
  nessun consiglio. Se un giorno ci sono le curve, una frase che dice
  che cosa sono e «parlane col pediatra». **I testi di salute si
  accendono solo dopo un parere professionale chiesto dall'utente**:
  la richiesta si prepara qui, non si manda. Verificato dove finisce
  un diario e dove comincia un dispositivo medico (sotto).
- **C4 — Perdere il telefono**: solo telefono e fuori dal backup vuol
  dire perdere tutto. È una domanda per l'utente; proposta: un file
  da esportare a mano, scelto da chi usa l'app.
- **C5 — Cancellare tutto in un passo**, senza domande; più di un
  bambino; i nati prematuri (età corretta): dirlo o non trattarlo, ma
  non sbagliarlo in silenzio.
- **C6 — Misure in metrico e imperiale**; testi in cinque lingue in
  chat; **bozzetto prima del codice**.

## Fatti verificati (2026-12-23)

Sulle pagine ufficiali, riassunti con parole nostre. Le poche frasi fra
virgolette sono alla lettera. Quello che non si è potuto confermare è
scritto in fondo.

### Tabelle di crescita dell'OMS: la licenza

- **Norma generale** (who.int/about/policies/publishing/open-access):
  dal 12 novembre 2016 le pubblicazioni dell'OMS escono con licenza
  CC BY-NC-SA 3.0 IGO, che permette ogni uso non commerciale senza
  chiedere permesso. Quelle uscite prima del 2017 **non** vengono
  ripubblicate con quella licenza; l'OMS ne «incoraggia» il riuso per
  scopi educativi e di ricerca non commerciali. Le tabelle di crescita
  sono del 2006 e del 2007 (pagine delle due pubblicazioni: copyright
  «World Health Organization», nessuna licenza Creative Commons).
- **Uso commerciale** (…/publishing/copyright e …/permissions): serve un
  permesso, da chiedere con un modulo in rete
  (who.appianportals.com/copyright-request); arriva un numero di
  pratica per email. Tempi e costi: non dichiarati. Senza permesso si
  può riusare solo «for non-commercial use only and outside of a
  commercial environment/context». Le pagine **non definiscono** che
  cosa è «commerciale» e non parlano di app.
- **Dati di riferimento delle tabelle** (condizioni d'uso dello
  strumento dell'OMS «Anthro Survey Analyser», 2018, articoli 4 e 5):
  l'OMS «reserves all rights in the Reference Data», cioè nei numeri
  delle tabelle di crescita, e vieta di usarli «in, or in association
  with, any product marketing, promotional, or commercial activities»,
  pubblicità compresa, e per promuovere un'impresa o i suoi prodotti.
- **Licenza del programma «WHO Anthro»** (2007): si può copiare ma non
  per la vendita né insieme a scopi commerciali o promozionali; chi
  vuole farne un prodotto derivato deve scrivere al Dipartimento di
  Nutrizione dell'OMS.
- **Dati dell'OMS** (…/publishing/data-policy/terms-and-conditions,
  riletto il 2026-12-23 dopo la scelta 1): anche le condizioni per i
  dati dicono che non si usano «for or in conjunction with the
  promotion of a commercial enterprise» e che il diritto d'autore
  resta all'OMS; non nominano le tabelle di crescita. Le pagine degli
  standard e delle singole tabelle non portano nessuna licenza, solo
  «© WHO». Il modulo dei permessi dà un numero di pratica per email;
  i suoi campi non si leggono senza browser; nessun indirizzo a parte
  per le tabelle di crescita.
- **Nome e logo** (…/publishing/copyright): il logo non si usa senza
  autorizzazione scritta; vietato far pensare che l'OMS sostenga un
  prodotto.
- **Conclusione: non è confermato che MuW possa usarle, e la lettera
  dei testi va contro.** Un'app di un privato, distribuita negli
  store, che in futuro avrà pubblicità, sta «in associazione con»
  pubblicità e con un prodotto. L'unica strada è un permesso scritto
  dell'OMS, chiesto col modulo. Finché non c'è, **nessuna curva
  dell'OMS nell'app**, nemmeno ridisegnata da noi dai numeri.
- Misure con uno standard dell'OMS (pagine degli standard): peso,
  lunghezza (0–2 anni) e altezza (2–5 anni), peso per
  lunghezza/altezza, indice di massa corporea, circonferenza della
  testa, tutte da 0 a 5 anni; circonferenza del braccio e plica
  sottoscapolare da 3 mesi a 5 anni. Tabelle separate per bambine e
  bambini. Dai 5 ai 19 anni c'è un «riferimento» a parte (altezza e
  indice di massa corporea 5–19, peso 5–10).

### Curve dei CDC degli Stati Uniti (alternativa)

- (cdc.gov/growthcharts, cdc.gov/other/agencymaterials.html) I
  materiali dei CDC sono in gran parte di pubblico dominio: si usano
  senza permesso, citando la fonte, dicendo che l'uso non vuol dire
  sostegno dei CDC e che il materiale è gratuito sul loro sito; niente
  logo. I numeri per calcolare i percentili si scaricano.
- Ma: descrivono i bambini **degli Stati Uniti**, e i CDC stessi
  indicano le tabelle dell'OMS da 0 a 2 anni e le proprie solo dai 2
  anni. Per un genitore in Europa nei primi due anni non sono la
  misura giusta: restano un'alternativa per dopo, non per la prima
  versione. La pagina non dice in modo esplicito «anche in prodotti
  commerciali».

### Store

- **Apple 5.1.4, alla lettera**: i doveri sui dati dei minori valgono
  per le app della categoria Kids o che «collect, transmit, or have the
  capability to share personal information … from a minor». Le app
  fuori dalla categoria Kids non possono avere in nome, sottotitolo,
  icona, schermate o descrizione parole che facciano pensare che il
  pubblico principale siano i bambini. Con il registro solo sul
  telefono MuW non raccoglie nulla; la regola 5 resta.
- **Apple 1.4.1, alla lettera**: l'app deve ricordare di sentire un
  medico prima di prendere decisioni; chi dichiara l'accuratezza di
  una misura di salute deve dimostrarla. MuW non misura nulla: scrive
  quello che il genitore digita.
- **Apple 5.1.3 (ii)**: niente dati di salute personali in iCloud (da
  qui il «fuori dal backup», già deciso in ADR-0491).
- **Apple non dice nulla** sui dati *di* un bambino scritti da un
  genitore in un'app per adulti.
- **Google Play, Famiglie** (answer 9893335 e 9867159): le norme
  scattano se i bambini sono tra il pubblico dichiarato. Immagini e
  parole «che potrebbero essere considerate rivolte ai bambini» possono
  cambiare la valutazione di Google; una scheda con animazioni o
  personaggi infantili può essere respinta.
- **Google Play, dichiarazione «Health apps»** (answer 14738291 e
  13996367): nessuna voce nomina neonati, bambini, genitori o
  crescita. La voce più vicina è «Activity and Fitness» (che comprende
  peso e composizione corporea), già di MuW. Quale voce valga per un
  registro di crescita: non dichiarato.
- **Google Play, Sicurezza dei dati** (answer 10787469): «raccogliere»
  vuol dire mandare il dato fuori dal dispositivo; quello che è
  trattato solo sul dispositivo non va dichiarato.

### Diario o dispositivo medico

- **Regolamento UE 2017/745, articolo 2(1) e (12)** (eur-lex.europa.eu,
  CELEX 32017R0745): è dispositivo medico anche il software che chi lo
  produce destina a uno scopo medico (diagnosi, prevenzione,
  monitoraggio, previsione, prognosi, cura di una malattia…). Lo scopo
  è quello dichiarato in etichetta, istruzioni e materiale
  promozionale. Considerando 19: il software per stile di vita e
  benessere non è un dispositivo medico. Peso, crescita e percentili
  non sono nominati.
- **Guida MDCG 2019-11 rev. 1, giugno 2025** (health.ec.europa.eu,
  letta per intero; non è vincolante): non è software medico quello
  che fa solo «storage, archival, communication, simple search»
  (passo 3 della figura 1), né le app di benessere e fitness (3.1).
  Può esserlo quello che elabora, calcola o interpreta dati di una
  persona per uno scopo medico; i moduli che aggiungono informazioni
  utili a diagnosi e cura, come gli allarmi, lo sono. Il rischio non
  conta: conta lo scopo dichiarato. Per i risultati di laboratorio la
  guida dice che metterli in grafico nel tempo e convertire le unità
  non fa un dispositivo (allegato I, f.1). **Nessun esempio parla di
  peso o di crescita di un bambino.**
- **Lettura nostra, da far confermare col parere**: la prima versione
  (numeri scritti dal genitore, il loro grafico nel tempo, la
  conversione delle unità) sta dalla parte del diario, a patto che
  l'app e le schede degli store non dichiarino mai uno scopo medico
  («controlla la salute», «scopri problemi di crescita»). Il confronto
  con le curve, il percentile calcolato per quel bambino, l'età
  corretta dei prematuri e soprattutto un avviso («sotto la curva,
  senti il medico») sono calcoli e interpretazioni sul singolo
  bambino: spostano verso il dispositivo medico. È un secondo motivo,
  oltre alla licenza, per partire senza curve.
- **Apple** (developer.apple.com/help/app-store-connect, «Declare
  regulated medical device status», *letta in riassunto*): le app
  delle categorie Health & Fitness o Medical disponibili in UE, Regno
  Unito e Stati Uniti dichiarano se sono un dispositivo medico
  regolato; Apple non definisce quando lo sono. Per MuW la risposta
  resta «no»: è un passo del Coordinatore.
- **Google Play, Health Content and Services** (answer 12261419, alla
  lettera): le app di salute che non sono dispositivi medici scrivono
  nella descrizione che l'app è «not a medical device and does not
  diagnose, treat, cure, or prevent any medical condition» e ricordano
  di sentire un professionista. Le app regolate come dispositivi
  vanno dichiarate, con la prova a richiesta.

### Non confermato

- Dove passa di preciso il confine per un registro di crescita: la
  legge e la guida non lo dicono. Lo conferma il parere (C3).
- Se l'OMS darebbe il permesso a un'app gratuita con pubblicità futura,
  in quanto tempo e a che costo: lo sa solo l'OMS.
- Come e ogni quanto misurare un bambino (lunghezza da sdraiato o
  altezza in piedi, cadenza delle pesate): il modulo del corso
  dell'OMS che lo spiega non si è potuto leggere. **Quindi l'app non
  lo dice**: come e quando misurare lo indica il pediatra.
- Le pagine «termini d'uso» e «domande frequenti» dell'OMS sulle
  tabelle di crescita non rispondevano (errore del sito).

## Proposta di ordine (da confermare con l'utente, scelta per scelta)

**Prima versione** (con la build nativa dopo la 1.3.0):
- una riga nelle Impostazioni, spenta per tutti; la accende un adulto
  con un account;
- uno o più bambini, ognuno con la data di nascita (serve per l'età) e,
  se il genitore vuole, un nome o un soprannome; il sesso non si
  chiede (servirebbe solo alle curve);
- le misure scritte dal genitore: peso, lunghezza o altezza,
  circonferenza della testa; a scelta braccio, torace e vita; in
  chili e centimetri o in libbre e pollici, come il resto dell'app;
- l'età è quella di calendario dalla data di nascita: senza curve non
  c'è nulla da correggere per i nati prematuri, e l'app non confronta
  l'età con niente;
- una nota breve per ogni misura (per esempio «visita dal pediatra»);
- il grafico nel tempo di ogni misura, con la sola linea del bambino:
  nessuna curva, nessun percentile, nessun giudizio;
- una copia fatta a mano dal genitore, da cui ripartire su un telefono
  nuovo (i dati sono fuori dal backup);
- spegnere tiene i dati; un tasto li cancella;
- il blocco con Face ID, insieme a quello del ciclo.

**Le curve** (scelte 1 e 1b: volute dall'utente, fanno parte del
task): si costruiscono dietro un interruttore loro e si accendono
quando ci sono un permesso scritto dell'OMS (o un'altra fonte libera e
adatta) **e** il parere sul confine col dispositivo medico. Allora
serve il sesso (detto perché), e per i nati prematuri o si chiede la
settimana di nascita o si dice chiaro che il confronto per loro non
vale. Il registro esce prima, senza aspettarle.

**Dopo**:
- un promemoria scelto dal genitore, se non entra già nella prima;
- il foglio da portare al pediatra (un file leggibile);
- le foto, le tappe (primi passi…): fuori, salvo scelta diversa.

**Non qui**: «con passeggino» su camminate e corse è un'altra cosa
(allenamento dell'adulto): se l'utente la vuole, è un task a parte.

## Scelte dell'utente

Una domanda alla volta, con la proposta pronta. Elenco delle domande:

1. Le curve dell'OMS: prima versione senza, e intanto la richiesta di
   permesso (la manda l'utente).
2. L'ordine: che cosa entra nella prima versione e che cosa dopo.
3. Come si accende e chi lo compila.
4. Uno o più bambini.
5. Che cosa si scrive del bambino e che cosa non si chiede.
6. Quali misure, e la nota.
7. Il grafico e il «nessun giudizio» (anche la differenza dalla misura
   prima).
8. Il promemoria.
9. Il cambio di telefono: la copia fatta a mano.
10. Spegnere e cancellare, con parole delicate.
11. Come resta chiaro che MuW non è un'app per bambini (app e store).
12. Il nome della sezione.
13. Il parere professionale sui testi di salute (C3): a chi chiederlo;
    la richiesta si prepara qui e la manda l'utente.
14. L'ordine rispetto a TASK-686 (gravidanza): lo decide l'utente.

Poi il bozzetto (prima del codice, C6), i testi in cinque lingue e le
righe di privacy.

### Risposte

1. **Le curve** — proposta: prima versione senza curve, col solo
   grafico del bambino. L'utente: **«Voglio le curve»** (2026-12-23).
   Il confronto con le curve fa quindi parte del task, non è un «dopo»
   facoltativo. Che cosa ne viene, da portare all'utente una domanda
   alla volta:
   - le curve hanno due condizioni che non dipendono da noi: un
     diritto d'uso (il permesso scritto dell'OMS, o un'altra fonte
     libera e adatta) e il parere sul confine col dispositivo medico
     («Fatti verificati»). Finché mancano, le curve non si mostrano a
     nessuno: stanno dietro un interruttore loro, come la fascia dei
     giorni fertili di TASK-673;
   - servono il sesso del bambino (C1: solo perché lo chiede la
     tabella, e detto) e una regola per i nati prematuri (C5);
   - come si mostrano senza giudizio (C3) è una scelta a parte:
     proposta da portare, solo le linee di riferimento dietro la linea
     del bambino, nessun percentile calcolato per lui, nessun avviso.
   Domande che ne nascono: **1b** l'interruttore a parte e le due
   richieste (OMS, parere) preparate qui e mandate dall'utente; **1c**
   quale fonte (OMS col permesso; i CDC sono liberi ma americani);
   **1d** come si mostrano; il sesso e i prematuri entrano nella
   domanda 5.
   **1b — Aspettare o uscire** — proposta: il registro esce intanto
   col solo grafico del bambino, e le curve si accendono quando
   arrivano il permesso e il parere. L'utente: **«Sì, esce intanto»**
   (2026-12-23). Quindi: le curve stanno dietro un interruttore loro,
   spento; il resto del registro non le aspetta.
   **1c — La fonte**: si chiede l'OMS. I CDC restano una riserva da
   portare all'utente solo se l'OMS dice no o non risponde: non è una
   domanda di adesso.
   **1d — Come si mostrano**: entra nella domanda 7.
2. **L'ordine** — proposta: la «Proposta di ordine» qui sopra (prima
   versione: riga nelle Impostazioni spenta per tutti, uno o più
   bambini con data di nascita e nome facoltativo, misure a mano con
   nota, grafico con la sola linea del bambino, copia a mano, spegnere
   tiene i dati e un tasto li cancella, blocco con Face ID; dopo: le
   curve appena si possono mostrare, il promemoria, il foglio per il
   pediatra; fuori: foto e tappe). L'utente: **«Sì, va bene»**
   (2026-12-23). Con questo sono decise anche la domanda 4 (uno o più
   bambini: sì) e, nella sostanza, la 9 (la copia a mano c'è) e la 8
   (il promemoria viene dopo). Restano i dettagli: 3, 5, 6, 7, 10, 11,
   12, 13, 14.

3. **Come si accende e da dove si apre** — proposta: una riga nelle
   Impostazioni, spenta per tutti, visibile solo a chi è entrato con
   un account; alla prima accensione una schermata sola, una volta,
   «Before you start» con «I understand» (come TASK-673, scelta 5c),
   che dice due cose: è un diario — le misure le scrive il genitore,
   MuW non le confronta e non le giudica, per le domande sulla crescita
   c'è il pediatra — e i dati restano su questo telefono, fuori dal
   backup; poi la pagina si apre da una riga nella pagina del peso,
   sotto «Measurements» (TASK-624), e da nessun'altra parte: non in
   «Today», non nel Feed, non nel profilo. Lo compila solo chi ha quel
   telefono: l'altro genitore non lo vede, a meno che riceva la copia
   salvata a mano. Scartato: aprirlo da Allenamento accanto a «My
   cycle» (il bambino non c'entra con l'allenamento). L'utente:
   **«Sì, così»** (2026-12-25).
   Nota tecnica: la pagina del peso è `nutrition/WeightPage.tsx`, file
   di TASK-489 toccato anche da 624 e 674: l'aggancio si chiede a
   turno al Coordinatore, con la lista dei file.

5. **Che cosa si scrive del bambino** — proposta: la data di nascita,
   obbligatoria (serve per l'età accanto a ogni misura), e un nome o
   un soprannome, facoltativo; nient'altro: niente cognome, foto,
   luogo di nascita, dati di salute. Solo quando si accendono le
   curve: il sesso, facoltativo, con una frase che dice perché (le
   tabelle sono diverse per bambine e bambini; senza, quel bambino
   non ha le curve), e una domanda sì/no «nato prematuro»: se sì, per
   quel bambino niente curve e una frase che lo spiega; l'app non
   calcola nessuna «età corretta» (C5: non sbagliare in silenzio).
   L'utente: **«Sì, solo questo»** (2026-12-25).
   Da verificare su una pagina ufficiale prima dei testi delle curve:
   su quali bambini sono costruiti gli standard dell'OMS e la soglia
   di «prematuro». Detto all'utente.

6. **Le misure** — proposta: sempre in vista peso, lunghezza o
   altezza e circonferenza della testa; a scelta del genitore le
   stesse cinque dell'adulto (vita, fianchi, torace, braccio, coscia:
   il braccio è il «bicipite» nominato dall'utente); ogni volta una
   data, anche passata (per ricopiare il libretto del pediatra), una
   o più misure e una nota breve; unità dell'app, chili e centimetri
   oppure libbre con once e pollici; nessuna frequenza consigliata,
   l'app non dice mai «è ora di misurare» (non c'è una pagina
   ufficiale che dica ogni quanto: «Non confermato»); nessun limite
   di età. L'utente: **«Sì, queste»** (2026-12-25).
   Conseguenze: la richiesta all'OMS chiede anche il riferimento
   5–19 anni (tolte le parentesi quadre); «lunghezza o altezza» è una
   misura sola nel registro, e quando arrivano le curve va deciso
   come trattare la differenza tra le due (le tabelle dell'OMS usano
   la lunghezza fino a 2 anni e l'altezza dopo).

7. **Il grafico e il «nessun giudizio»** (con la 1d) — proposta: un
   grafico per ogni misura, con la sola linea del bambino e l'età in
   basso; toccando un punto si leggono valore, data, età e nota; la
   differenza dalla misura prima come numero col segno («+350 g»), in
   grigio, senza frecce, senza colori e senza parole come «cresciuto»
   o «calato». Quando si accendono le curve: solo le linee di
   riferimento, grigie, dietro la linea del bambino, ognuna col suo
   numero; nessun percentile calcolato per lui, nessuna fascia
   colorata, nessun avviso; sotto, una frase fissa che dice che cosa
   sono e «parlane col pediatra» (C3). Scartato: togliere anche la
   differenza. L'utente: **«Sì, così»** (2026-12-25).

9. e 10. **Che cosa succede ai dati: copia, spegnere, cancellare** —
   proposta. *La copia a mano*: «Save a copy» crea un solo file con i
   registri di tutti i bambini, e il genitore decide dove metterlo;
   «Restore from a copy» lo rilegge sul telefono nuovo, o su quello
   dell'altro genitore; il file non ha password (una password
   dimenticata vorrebbe dire perdere tutto) e la pagina dice chiaro
   che chi ha il file può leggerlo. *Spegnere*: la riga sparisce
   dalla pagina del peso, i dati restano sul telefono e tornano
   riaccendendo; nessuna domanda. *Cancellare*: il registro di un
   solo bambino, oppure tutto; un tocco e una sola conferma, che dice
   che cosa viene tolto e che non si può annullare; nessun «perché»,
   nessuna frase in più (chi cancella può avere un motivo doloroso);
   i dati spariscono anche con l'eliminazione dell'account.
   L'utente: **«Sì, così»** (2026-12-25).
   La copia è l'unica uscita dei dati, e solo per mano del genitore
   (regola 3; TASK-673 regola 11). Scelte tecniche, da registrare
   nell'ADR: il formato del file e che cosa fa il ripristino quando
   sul telefono ci sono già dei registri (unire senza doppioni).

11. **Non è un'app per bambini** — proposta. *Nell'app*: la sezione
   parla al genitore, mai al bambino; stesso aspetto del resto di
   MuW, nessun disegno, mascotte, gioco, adesivo, badge o suono.
   *Negli store*: al massimo una riga che la presenta come uno
   strumento per i genitori; nessuna immagine di bambini o
   giocattoli; pubblico, età e categoria restano quelli di oggi.
   *Pubblicità*: nessuna pubblicità nelle schermate del registro,
   mai, anche quando MuW avrà la pubblicità — promessa nuova, che va
   nelle righe di privacy. L'utente: **«Sì, così»** (2026-12-25).
   Conseguenza: la bozza della richiesta all'OMS non ha più parti tra
   parentesi quadre (restano solo nome ed email dell'utente).

12. **Il nome** — proposta: «My children's growth» · «La crescita dei
   miei figli» · «Das Wachstum meiner Kinder» · «La croissance de mes
   enfants» · «El crecimiento de mis hijos» (segue «My cycle» e «My
   pregnancy»; al plurale perché vale per uno o più figli e in
   italiano non sceglie tra «figlio» e «figlia»). Scartato «Growth
   log»: in un'app di sport si legge come crescita dei muscoli.
   L'utente: **«Sì, questo nome»** (2026-12-25).

13. **Il parere professionale** (C3) — proposta: una sola richiesta
   scritta, preparata qui e mandata dall'utente allo stesso consulente
   a cui manda quella del ciclo (TASK-673, scelta 11), con due domande
   principali: se il registro senza curve è un diario e non un
   dispositivo medico; a quali condizioni si possono mostrare le
   curve come nella scelta 7. Aspettano la risposta solo le curve; la
   prima versione no (non ha contenuti di salute: solo la frase che
   manda dal pediatra). Se la risposta sul diario fosse contraria, ci
   si ferma prima dell'accensione, che è comunque dopo la 1.3.0. I
   testi che spiegano le curve li rilegge un pediatra scelto
   dall'utente, quando toccherà alle curve. Detto all'utente: che la
   prima versione sia un diario è una lettura nostra, non un fatto
   confermato. L'utente: **«Sì, preparala»** (2026-12-25).
   La bozza è in `out/TASK-691/richiesta-parere-crescita.md`
   (cartella principale, fuori da git): sei domande, le stesse forme
   di quella del ciclo. Nessun messaggio parte da qui.

14. **L'ordine rispetto alla gravidanza (TASK-686)** — proposta: resta
   l'ordine scelto il 2026-12-22 per TASK-673 (ciclo, gravidanza,
   bambino); ma se la gravidanza resta ferma ad aspettare i suoi
   pareri, il registro del bambino passa avanti, perché la sua prima
   versione non aspetta nessun parere. L'utente: **«Sì, così»**
   (2026-12-25). Chi decide che la gravidanza «è ferma» è il
   Coordinatore, che tiene la coda.

Le scelte della parte 0 sono chiuse. Restano il bozzetto, i testi
(cinque lingue, in chiaro) e le righe di privacy.

   *(Nota alla scelta 1.)*
   **Richiesta di permesso all'OMS**: bozza in inglese in
   `out/TASK-691/richiesta-permesso-oms.md` (cartella fuori da git,
   nel checkout principale, come la richiesta di parere di TASK-673).
   La manda l'utente col modulo dell'OMS; da qui non parte niente. Le
   bozza è completa dalla scelta 11 (2026-12-25): restano da
   scrivere solo nome ed email dell'utente.

### Bozzetto (mostrato all'utente in chat il 2026-12-25)

Nove schermate, con i testi inglesi di prova; i numeri sono esempi.

1. **Impostazioni**: la riga «My children's growth» con
   l'interruttore e una riga di spiegazione, sotto «My cycle».
2. **La prima volta**: «Before you start», due capoversi (è un
   diario, per le domande c'è il pediatra; tutto resta sul telefono,
   salva una copia), tasto «I understand».
3. **Pagina del peso**: sotto le misure dell'adulto, la riga «My
   children's growth»; non compare altrove.
4. **Elenco dei figli**: una riga per figlio (nome ed età), «Add a
   child», poi «Save a copy», «Restore from a copy», «Lock this
   section», «Delete all logs».
5. **Un figlio**: nome, data di nascita ed età; una riga per misura
   con l'ultimo valore, la data e la differenza in grigio; «More
   measures»; tasto «Add measurements».
6. **Grafico di una misura**: la sola linea del bambino, l'età in
   basso; del punto toccato valore, data, età, differenza dalla
   misura prima e nota.
7. **Aggiungere le misure**: data, peso, lunghezza o altezza,
   circonferenza della testa, «More measures», nota, «Save».
8. **Con le curve** (spente per ora): le stesse cose, con cinque
   linee grigie di riferimento dietro la linea del bambino, ognuna
   col suo numero, e la frase fissa sotto.
9. **Cancellare**: una conferma sola («Delete Anna's log?», che cosa
   viene tolto, non si può annullare), «Delete» e «Cancel».

Non c'è ancora nel bozzetto, e segue le stesse forme: aggiungere un
figlio (data di nascita, nome facoltativo), le domande su sesso e
«nato prematuro» all'accensione delle curve, lo sblocco con Face ID.

### Bozzetto 2 (2026-12-25): la richiesta dell'utente sull'aspetto

Visto il primo bozzetto, l'utente: **«fallo piu bello esteticamente
dai con grafici colori animazioni»** (2026-12-25). È una direzione
per l'aspetto della sezione, non solo per il disegno di prova.

Rifatto come pagina di design, privata all'utente:
<https://claude.ai/artifact/UPwEcRffKoNusTeD91Y1oe> («La crescita dei
miei figli — bozzetto»); i sorgenti sono anche in
`out/TASK-691/bozzetto/` (cartella principale, fuori da git). Sei
schermate, collegate tra loro e provabili: la prima volta, l'elenco
dei figli, un figlio, il grafico di una misura, aggiungere le misure,
il grafico con le curve (spente).

Che cosa cambia rispetto al primo bozzetto, e come resta dentro le
scelte già fatte:

- **Colori**: ogni misura ha il suo colore, sempre lo stesso in tutte
  le pagine — azzurro il peso, viola la lunghezza o altezza, rosa la
  circonferenza della testa. Il colore dice *quale* misura è, mai se
  è tanto o poco: niente rosso e verde, e la differenza dalla misura
  prima resta grigia (scelta 7). Il giallo resta al tasto principale
  della pagina, come nel resto di MuW.
- **Grafici**: una linea morbida con l'area sfumata sotto, i punti
  toccabili, l'età in basso; nella pagina del figlio ogni misura ha
  la sua piccola linea accanto al valore; nell'elenco ogni figlio ha
  le sue tre linee.
- **Animazioni**: la linea si disegna all'apertura, i punti compaiono
  uno dopo l'altro, le schede entrano dal basso, il punto scelto si
  ingrandisce. Con «Riduci movimento» attivo sul telefono non si
  muove niente.
- **Resta com'era**: l'aspetto è quello di MuW (fondo scuro, stessi
  caratteri), nessun disegno, mascotte o gioco (scelta 11); le curve
  sono linee grigie senza percentile né avvisi (scelta 7); nel
  bozzetto le linee grigie sono disegnate a mano, non sono i numeri
  dell'OMS.

L'utente sul bozzetto 2: **«Sì, va bene»** (2026-12-25).

Per il codice (scelte tecniche, da registrare nell'ADR): i colori
delle misure si prendono da `src/theme/tokens.ts`, non si scrivono a
mano; le animazioni rispettano «Riduci movimento».

## Testi (approvati dall'utente il 2026-12-25: «Sì, approvati»)

Solo i testi **nuovi** della prima versione, senza curve. Le curve hanno
testi loro (la frase sotto le linee, le due domande su sesso e nascita
prematura, la frase per chi è nato prematuro): si scrivono col pezzo
delle curve, dopo il parere e la rilettura di un pediatra (scelta 13).
La riga per gli store (scelta 11) si scrive con la scheda della
versione che la porta.

Inglese britannico per «paediatrician», come «metres» nel resto
dell'app. Ovunque il «tu», come nel resto dell'app.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | My children's growth | La crescita dei miei figli | Das Wachstum meiner Kinder | La croissance de mes enfants | El crecimiento de mis hijos |
| 2 | Log your children's measurements and see how they grow. | Segna le misure dei tuoi figli e guarda come crescono. | Trag die Maße deiner Kinder ein und sieh, wie sie wachsen. | Note les mensurations de tes enfants et vois comment ils grandissent. | Anota las medidas de tus hijos y mira cómo crecen. |
| 3 | This is a diary. You write the measurements: MuW doesn't compare or judge them. For any question about your children's growth, talk to their paediatrician. | Questo è un diario. Le misure le scrivi tu: MuW non le confronta e non le giudica. Per qualsiasi domanda sulla crescita dei tuoi figli, parlane con il pediatra. | Das ist ein Tagebuch. Die Maße trägst du selbst ein: MuW vergleicht und bewertet sie nicht. Bei Fragen zum Wachstum deiner Kinder sprich mit eurer Kinderärztin oder eurem Kinderarzt. | Ceci est un journal. C'est toi qui notes les mensurations : MuW ne les compare pas et ne les juge pas. Pour toute question sur la croissance de tes enfants, parles-en à leur pédiatre. | Esto es un diario. Las medidas las anotas tú: MuW no las compara ni las juzga. Para cualquier duda sobre el crecimiento de tus hijos, habla con su pediatra. |
| 4 | Everything stays on this phone: MuW never sends it to its servers and it is not in your phone's backup. To keep it when you change phone, save a copy. | Tutto resta su questo telefono: MuW non lo manda mai ai suoi server e non è nel backup del telefono. Per non perderlo quando cambi telefono, salva una copia. | Alles bleibt auf diesem Telefon: MuW sendet es nie an seine Server, und es ist nicht im Backup deines Telefons. Damit es beim Telefonwechsel nicht verloren geht, speichere eine Kopie. | Tout reste sur ce téléphone : MuW ne l'envoie jamais à ses serveurs et ce n'est pas dans la sauvegarde du téléphone. Pour ne rien perdre en changeant de téléphone, enregistre une copie. | Todo se queda en este teléfono: MuW nunca lo envía a sus servidores y no está en la copia de seguridad del teléfono. Para no perderlo al cambiar de teléfono, guarda una copia. |
| 5 | Add a child | Aggiungi un figlio o una figlia | Kind hinzufügen | Ajouter un enfant | Añadir un hijo o una hija |
| 6 | Date of birth | Data di nascita | Geburtsdatum | Date de naissance | Fecha de nacimiento |
| 7 | It puts the age on the charts. | Serve a mettere l'età sui grafici. | Damit steht das Alter in den Diagrammen. | Elle sert à afficher l'âge sur les graphiques. | Sirve para poner la edad en los gráficos. |
| 8 | No name | Senza nome | Ohne Namen | Sans nom | Sin nombre |
| 9 | Born {date} | Nascita: {date} | Geboren am {date} | Naissance : {date} | Nacimiento: {date} |
| 10 | Length / height | Lunghezza / altezza | Länge / Größe | Longueur / taille | Longitud / altura |
| 11 | Head circumference | Circonferenza della testa | Kopfumfang | Tour de tête | Perímetro de la cabeza |
| 12 | More measures | Altre misure | Weitere Maße | Autres mensurations | Otras medidas |
| 13 | First measurement | Prima misura | Erste Messung | Première mesure | Primera medida |
| 14 | Earlier | Prima | Früher | Avant | Antes |
| 15 | Later | Dopo | Später | Après | Después |
| 16 | {count} day · {count} month · {count} year · {count} years | {count} giorno · {count} mese · {count} anno · {count} anni | {count} Tag · {count} Monat · {count} Jahr · {count} Jahre | {count} jour · {count} mois · {count} an · {count} ans | {count} día · {count} mes · {count} año · {count} años |
| 17 | Save a copy | Salva una copia | Kopie speichern | Enregistrer une copie | Guardar una copia |
| 18 | The copy is one file with all your children's logs. It has no password: whoever has the file can read it. Keep it where only you can open it. | La copia è un solo file con le schede di tutti i tuoi figli. Non ha password: chi ha il file può leggerlo. Tienilo dove puoi aprirlo solo tu. | Die Kopie ist eine einzige Datei mit den Aufzeichnungen all deiner Kinder. Sie hat kein Passwort: Wer die Datei hat, kann sie lesen. Bewahre sie dort auf, wo nur du sie öffnen kannst. | La copie est un seul fichier avec les fiches de tous tes enfants. Elle n'a pas de mot de passe : toute personne qui a le fichier peut le lire. Garde-le dans un endroit que personne d'autre ne peut ouvrir. | La copia es un solo archivo con las fichas de todos tus hijos. No tiene contraseña: quien tenga el archivo puede leerlo. Guárdalo donde solo tú puedas abrirlo. |
| 19 | Choose where to save it | Scegli dove salvarla | Speicherort wählen | Choisir où l'enregistrer | Elegir dónde guardarla |
| 20 | Restore from a copy | Ripristina da una copia | Aus einer Kopie wiederherstellen | Restaurer depuis une copie | Restaurar desde una copia |
| 21 | Choose a copy you saved. What is in it is added to what is already here: nothing is removed. | Scegli una copia che hai salvato. Quello che contiene si aggiunge a quello che c'è già qui: non viene tolto niente. | Wähle eine Kopie, die du gespeichert hast. Ihr Inhalt wird zu dem hinzugefügt, was hier schon ist: Es wird nichts entfernt. | Choisis une copie que tu as enregistrée. Son contenu s'ajoute à ce qui est déjà ici : rien n'est supprimé. | Elige una copia que hayas guardado. Su contenido se añade a lo que ya hay aquí: no se quita nada. |
| 22 | Choose a copy | Scegli una copia | Kopie auswählen | Choisir une copie | Elegir una copia |
| 23 | Copy restored. | Copia ripristinata. | Kopie wiederhergestellt. | Copie restaurée. | Copia restaurada. |
| 24 | This file is not a copy of «My children's growth». | Questo file non è una copia di «La crescita dei miei figli». | Diese Datei ist keine Kopie von «Das Wachstum meiner Kinder». | Ce fichier n'est pas une copie de «La croissance de mes enfants». | Este archivo no es una copia de «El crecimiento de mis hijos». |
| 25 | Everything here stays on this phone. A copy is the only way to move it. | Tutto qui resta su questo telefono. Una copia è l'unico modo per spostarlo. | Alles hier bleibt auf diesem Telefon. Nur mit einer Kopie kannst du es mitnehmen. | Tout ce qui est ici reste sur ce téléphone. Une copie est le seul moyen de le déplacer. | Todo lo que hay aquí se queda en este teléfono. Una copia es la única forma de llevarlo a otro. |
| 26 | Unlock «My children's growth» | Sblocca «La crescita dei miei figli» | «Das Wachstum meiner Kinder» entsperren | Déverrouiller «La croissance de mes enfants» | Desbloquear «El crecimiento de mis hijos» |
| 27 | When this is off, the section is hidden. Your children's data stays on this phone until you delete it. | Da spenta, la sezione è nascosta. I dati dei tuoi figli restano su questo telefono finché non li elimini. | Ausgeschaltet ist der Bereich ausgeblendet. Die Daten deiner Kinder bleiben auf diesem Telefon, bis du sie löschst. | Désactivée, la section est masquée. Les données de tes enfants restent sur ce téléphone jusqu'à ce que tu les supprimes. | Desactivada, la sección se oculta. Los datos de tus hijos se quedan en este teléfono hasta que los elimines. |
| 28 | Delete this log | Elimina questa scheda | Diese Aufzeichnungen löschen | Supprimer cette fiche | Eliminar esta ficha |
| 29 | Delete this log? The name, the date of birth, the measurements and the notes are removed from this phone. It cannot be undone. | Eliminare questa scheda? Il nome, la data di nascita, le misure e le note vengono tolti da questo telefono. Non si può annullare. | Diese Aufzeichnungen löschen? Name, Geburtsdatum, Maße und Notizen werden von diesem Telefon entfernt. Das kann nicht rückgängig gemacht werden. | Supprimer cette fiche ? Le nom, la date de naissance, les mensurations et les notes sont retirés de ce téléphone. C'est irréversible. | ¿Eliminar esta ficha? El nombre, la fecha de nacimiento, las medidas y las notas se quitan de este teléfono. No se puede deshacer. |
| 30 | Delete all logs | Elimina tutte le schede | Alle Aufzeichnungen löschen | Supprimer toutes les fiches | Eliminar todas las fichas |
| 31 | Delete all logs? The names, the dates of birth, the measurements and the notes of all your children are removed from this phone. It cannot be undone. | Eliminare tutte le schede? I nomi, le date di nascita, le misure e le note di tutti i tuoi figli vengono tolti da questo telefono. Non si può annullare. | Alle Aufzeichnungen löschen? Namen, Geburtsdaten, Maße und Notizen all deiner Kinder werden von diesem Telefon entfernt. Das kann nicht rückgängig gemacht werden. | Supprimer toutes les fiches ? Les noms, les dates de naissance, les mensurations et les notes de tous tes enfants sont retirés de ce téléphone. C'est irréversible. | ¿Eliminar todas las fichas? Los nombres, las fechas de nacimiento, las medidas y las notas de todos tus hijos se quitan de este teléfono. No se puede deshacer. |

Dove vanno: 1–2 riga in Impostazioni (1 anche nella pagina del peso e
come titolo della sezione); 3–4 nella pagina «Before you start»; 5–8
elenco dei figli e scheda «Add a child»; 9–12 pagina di un figlio;
13–16 grafico ed età; 17–25 copia e ripristino; 26 sblocco; 27 sotto
l'interruttore in Impostazioni; 28–31 cancellazione.

Note sulle parole:

- 1 è già approvato (scelta 12).
- 5, italiano e spagnolo: «un figlio o una figlia» / «un hijo o una
  hija», perché la sezione non chiede il sesso e il tasto non deve
  darlo per scontato. Tedesco, francese e inglese hanno già una parola
  sola.
- 9: in italiano, francese e spagnolo «Nascita:» e non «Nato il», per
  lo stesso motivo.
- 28–31: «log» in inglese, «scheda» in italiano, «fiche», «ficha»,
  «Aufzeichnungen»: non si scrive mai «elimina Anna» né «elimina il
  bambino». Il testo non porta il nome, così vale anche per chi non ne
  ha scritto uno.
- 8: quello che si legge al posto del nome quando non è stato scritto;
  sotto c'è la data di nascita, che distingue due figli senza nome.
- 16: l'età si scrive in giorni nelle prime due settimane, poi in
  settimane fino a tre mesi, poi in mesi fino a due anni, poi in anni
  (e mesi nel dettaglio di un punto). Scelta tecnica.

**Riusati senza cambiarli**, già approvati nell'app o con «My cycle»:
Before you start · I understand · Weight · Waist · Hips · Chest · Arm ·
Thigh · Add measurements · No measurements yet · Write only the ones
you want. · Write a measurement between {min} and {max}. · One
measurement so far: the line starts with the next. · All measurements ·
Delete this measurement? · {count} since {date} · {days} days ·
{count} week · {count} weeks · {count} months · Name (optional) ·
Date · Note · Add a note · Save · Edit · Delete · Cancel · Lock this
section · It opens only with your face, your fingerprint or your
phone's passcode. · Unlock · Set a passcode on your phone to lock this
section. · la frase nativa di Face ID («MuW uses Face ID to open the
sections you chose to lock.»).

Da segnalare a TASK-673, senza toccarne il file: in `main` la chiave
«Before you start» ha già il tedesco «Bevor du anfängst», mentre la
riga 3 di TASK-673 approva «Bevor du beginnst».

## Righe di privacy (approvate dall'utente il 2026-12-25: «Sì, approvate»)

Stesso posto e stessa forma delle righe P1–P4 di «My cycle»
(`apps/mobile/src/about/content/{en,it,de,fr,es}.ts` e la pagina della
privacy del sito), subito dopo quelle. Escono con la versione che porta
la sezione, non prima. Le curve avranno una riga loro (il sesso e la
nascita prematura tenuti sul telefono, il credito all'OMS): si scrive
col pezzo delle curve.

L'età minima di 16 anni è quella che la pagina della privacy dell'app
dice già per ogni account (`about/content/en.ts` su `origin/main`,
letto il 2026-12-25).

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| P1 | «My children's growth» is a section you turn on yourself in «Settings». The names, the dates of birth, the measurements and the notes you write there are kept on your phone only: they never reach our server, they are never in a post, in a shared picture, in a message, in a notification or on your profile, and nobody else can see them. None of it reaches any advertising, no artificial intelligence reads it, and the screens of this section never show advertising. | «La crescita dei miei figli» è una sezione che accendi tu in «Impostazioni». I nomi, le date di nascita, le misure e le note che scrivi lì restano solo sul tuo telefono: non arrivano mai al nostro server, non compaiono mai in un post, in un'immagine condivisa, in un messaggio, in una notifica o sul tuo profilo, e nessun altro può vederli. Niente di tutto questo arriva alla pubblicità, nessuna intelligenza artificiale lo legge, e le schermate di questa sezione non mostrano mai pubblicità. | «Das Wachstum meiner Kinder» ist ein Bereich, den du selbst in «Einstellungen» einschaltest. Die Namen, die Geburtsdaten, die Maße und die Notizen, die du dort einträgst, bleiben nur auf deinem Telefon: Sie erreichen nie unseren Server, erscheinen nie in einem Beitrag, in einem geteilten Bild, in einer Nachricht, in einer Mitteilung oder auf deinem Profil, und niemand sonst kann sie sehen. Nichts davon gelangt in die Werbung, keine künstliche Intelligenz liest es, und die Seiten dieses Bereichs zeigen nie Werbung. | «La croissance de mes enfants» est une section que tu actives toi-même dans «Réglages». Les noms, les dates de naissance, les mensurations et les notes que tu y écris restent uniquement sur ton téléphone : ils n'arrivent jamais sur notre serveur, n'apparaissent jamais dans une publication, dans une image partagée, dans un message, dans une notification ou sur ton profil, et personne d'autre ne peut les voir. Rien de tout cela n'arrive à la publicité, aucune intelligence artificielle ne le lit, et les écrans de cette section n'affichent jamais de publicité. | «El crecimiento de mis hijos» es una sección que activas tú en «Ajustes». Los nombres, las fechas de nacimiento, las medidas y las notas que escribes allí se quedan solo en tu teléfono: nunca llegan a nuestro servidor, nunca aparecen en una publicación, en una imagen compartida, en un mensaje, en una notificación ni en tu perfil, y nadie más puede verlos. Nada de esto llega a la publicidad, ninguna inteligencia artificial lo lee, y las pantallas de esta sección nunca muestran publicidad. |
| P2 | MuW keeps this data out of your phone's backup, so it exists only on this phone: if you change phone, lose it or delete the app, the data is gone, unless you saved a copy. «Save a copy» writes one file with all your children's logs where you choose: MuW never receives it, it has no password, and whoever has the file can read it. The data belongs to the account signed in on the phone: another account on the same phone does not see it. It is deleted from this phone when you tap «Delete this log» or «Delete all logs», or when you delete the account in the app; the copies you saved are files of yours, and MuW cannot delete them. | MuW tiene questi dati fuori dal backup del telefono, quindi esistono solo su questo telefono: se cambi telefono, lo perdi o elimini l'app, i dati si perdono, a meno che tu non abbia salvato una copia. «Salva una copia» scrive un solo file con le schede di tutti i tuoi figli dove scegli tu: MuW non lo riceve mai, non ha password, e chi ha il file può leggerlo. I dati appartengono all'account entrato sul telefono: un altro account sullo stesso telefono non li vede. Vengono eliminati da questo telefono quando tocchi «Elimina questa scheda» o «Elimina tutte le schede», o quando elimini l'account nell'app; le copie che hai salvato sono file tuoi, e MuW non può eliminarle. | MuW hält diese Daten aus dem Backup deines Telefons heraus, es gibt sie also nur auf diesem Telefon: Wenn du das Telefon wechselst, es verlierst oder die App löschst, sind die Daten weg, es sei denn, du hast eine Kopie gespeichert. «Kopie speichern» schreibt eine einzige Datei mit den Aufzeichnungen all deiner Kinder dorthin, wo du möchtest: MuW erhält sie nie, sie hat kein Passwort, und wer die Datei hat, kann sie lesen. Die Daten gehören zu dem Konto, das auf dem Telefon angemeldet ist: Ein anderes Konto auf demselben Telefon sieht sie nicht. Sie werden von diesem Telefon gelöscht, wenn du auf «Diese Aufzeichnungen löschen» oder «Alle Aufzeichnungen löschen» tippst oder das Konto in der App löschst; die gespeicherten Kopien sind deine Dateien, und MuW kann sie nicht löschen. | MuW garde ces données hors de la sauvegarde de ton téléphone : elles n'existent donc que sur ce téléphone. Si tu changes de téléphone, le perds ou supprimes l'app, elles sont perdues, sauf si tu as enregistré une copie. «Enregistrer une copie» écrit un seul fichier avec les fiches de tous tes enfants à l'endroit que tu choisis : MuW ne le reçoit jamais, il n'a pas de mot de passe, et toute personne qui a le fichier peut le lire. Les données appartiennent au compte connecté sur le téléphone : un autre compte sur le même téléphone ne les voit pas. Elles sont supprimées de ce téléphone quand tu touches «Supprimer cette fiche» ou «Supprimer toutes les fiches», ou quand tu supprimes le compte dans l'app ; les copies que tu as enregistrées sont tes fichiers, et MuW ne peut pas les supprimer. | MuW mantiene estos datos fuera de la copia de seguridad de tu teléfono, así que solo existen en este teléfono: si cambias de teléfono, lo pierdes o eliminas la app, se pierden, salvo que hayas guardado una copia. «Guardar una copia» escribe un solo archivo con las fichas de todos tus hijos donde tú elijas: MuW nunca lo recibe, no tiene contraseña, y quien tenga el archivo puede leerlo. Los datos pertenecen a la cuenta con la sesión iniciada en el teléfono: otra cuenta en el mismo teléfono no los ve. Se eliminan de este teléfono cuando tocas «Eliminar esta ficha» o «Eliminar todas las fichas», o cuando eliminas la cuenta en la app; las copias que hayas guardado son archivos tuyos, y MuW no puede eliminarlas. |
| P3 | It is a diary kept by an adult: MuW does not compare or judge the measurements, it is not medical advice, and for any question about your children's growth you should talk to their paediatrician. If you turn on «Lock this section», it is your phone that checks your face, your fingerprint or your passcode: MuW never receives them. MuW is not an app for children: the section needs an account, so it is for people who are at least 16. | È un diario tenuto da un adulto: MuW non confronta e non giudica le misure, non è un parere medico, e per qualsiasi domanda sulla crescita dei tuoi figli parlane con il pediatra. Se accendi «Blocca questa sezione», è il tuo telefono a controllare il volto, l'impronta o il codice: MuW non li riceve mai. MuW non è un'app per bambini: la sezione richiede un account, quindi è per chi ha almeno 16 anni. | Es ist ein Tagebuch, das Erwachsene führen: MuW vergleicht und bewertet die Maße nicht, es ist kein medizinischer Rat, und bei Fragen zum Wachstum deiner Kinder sprich mit eurer Kinderärztin oder eurem Kinderarzt. Wenn du «Diesen Bereich sperren» einschaltest, prüft dein Telefon dein Gesicht, deinen Fingerabdruck oder deinen Code: MuW erhält sie nie. MuW ist keine App für Kinder: Der Bereich braucht ein Konto und ist daher für Personen ab 16 Jahren. | C'est un journal tenu par un adulte : MuW ne compare pas et ne juge pas les mensurations, ce n'est pas un avis médical, et pour toute question sur la croissance de tes enfants, parles-en à leur pédiatre. Si tu actives «Verrouiller cette section», c'est ton téléphone qui vérifie ton visage, ton empreinte ou ton code : MuW ne les reçoit jamais. MuW n'est pas une app pour enfants : la section demande un compte, elle est donc réservée aux personnes d'au moins 16 ans. | Es un diario que lleva un adulto: MuW no compara ni juzga las medidas, no es un consejo médico, y para cualquier duda sobre el crecimiento de tus hijos habla con su pediatra. Si activas «Bloquear esta sección», es tu teléfono el que comprueba tu cara, tu huella o tu código: MuW nunca los recibe. MuW no es una app para niños: la sección necesita una cuenta, así que es para quien tiene al menos 16 años. |

Che cosa dice ogni riga: P1 dove stanno i dati e chi non li vede, con
la promessa «nessuna pubblicità sulle schermate di questa sezione»
(scelta 11); P2 il backup, la copia fatta a mano, l'account e la
cancellazione; P3 che è un diario e non un parere, il blocco, e che MuW
non è un'app per bambini.

## Pezzi e file (proposti al Coordinatore il 2026-12-25)

Scritti a parte 0 chiusa. L'ordine e i turni li dà il Coordinatore; ogni
pezzo è una PR sua, in un contesto nuovo che parte da questo file. I
percorsi sono sotto `apps/mobile/src/`, letti su `origin/main` il
2026-12-25. Cartella nuova: `growth/`. Nessuna dipendenza nuova
(`expo-file-system`, `expo-sharing` e `expo-document-picker` sono già
nell'app), nessuna migrazione, niente sul server.

Vale per tutti i pezzi: il file sul telefono sta nella cartella
«phone-only» di `cycle/phoneOnlyFile.ts` (TASK-673 A1, in `main`), che
si usa e non si modifica; il suo nome su disco non dice cosa contiene,
come lì. I due interruttori restano spenti fino al pezzo E.

- **A — I dati (spento).** Il modello (figli, voci, misure in unità
  metriche), il file per account, l'età, le unità, l'interruttore.
  Nuovi: `growth/growthSwitch.ts`, `growth/growthData.ts`,
  `growth/childAge.ts`, `growth/growthUnits.ts`, `growth/useGrowth.ts`,
  coi loro test (anche le prove di fuso per le date).
  Esistenti, a turno: `account/phoneOwners.ts` (una riga: i dati vanno
  via con l'account) e, se serve, `startupModules.ts`.
- **B — Le pagine (spento).** «Before you start», l'elenco dei figli,
  la scheda di un figlio, «Add a child», «Add measurements», il grafico
  (colori per misura, linee che si disegnano, fermo con «Riduci
  movimento»), la riga in Impostazioni e quella nella pagina del peso.
  Nuovi: `growth/BeforeStartPage.tsx`, `growth/ChildrenPage.tsx`,
  `growth/ChildPage.tsx`, `growth/ChildForm.tsx`,
  `growth/GrowthEntryForm.tsx`, `growth/GrowthChart.tsx`,
  `growth/GrowthSparkline.tsx`, `settings/GrowthSetting.tsx`, coi loro
  test.
  Esistenti, a turno: `profile/SettingsPage.tsx` (una riga),
  `nutrition/WeightPage.tsx` o `nutrition/MeasurementsSection.tsx` (una
  riga sotto «Measurements»), `i18n/{it,de,fr,es}.ts` (i 31 testi), il
  file delle rotte dell'app (da individuare a inizio pezzo) e
  `theme/tokens.ts` solo se i tre colori delle misure non ci sono già.
- **C — La copia e il ripristino (spento).** Il formato del file (JSON
  con versione), la scrittura verso il foglio di condivisione, la
  lettura e l'unione senza doppioni.
  Nuovi: `growth/growthCopy.ts`, `growth/GrowthCopyPage.tsx`, coi loro
  test. Nessun file esistente oltre a quelli di B.
- **D — Blocco, backup e privacy.** Dopo TASK-673 A5 (il pezzo nativo:
  esclusione dal backup e blocco), che questo pezzo usa e non rifà: la
  sezione si aggancia al blocco e si prova che il suo file resta fuori
  dal backup. Le righe P1–P3 dopo quelle di «My cycle».
  Esistenti, a turno: `about/content/{en,it,de,fr,es}.ts` e la pagina
  della privacy del sito; i file del blocco di 673 A5 solo dove quel
  task dice di agganciarsi.
- **E — Prova e accensione.** Foto al simulatore al turno del
  Coordinatore, prova sul telefono (anche backup e cambio di telefono
  con la copia), poi il sì dell'utente e l'interruttore acceso con la
  build nativa successiva alla 1.3.0. La riga per gli store (scelta 11)
  si approva qui.
- **F — Le curve (interruttore loro, più avanti).** Parte solo con il
  permesso scritto dell'OMS, o un'altra fonte libera, e con il parere.
  Le tabelle, le due domande (sesso, nato prematuro), le linee grigie;
  i testi, riletti da un pediatra, e la loro riga di privacy si
  approvano allora. Nuovi sotto `growth/curves/`.
- **G — Dopo.** Il promemoria scelto dal genitore (che non nomina il
  figlio sulla schermata di blocco) e il foglio per il pediatra: ognuno
  con le sue domande all'utente prima del codice.

Ordine proposto: A, B, C, D, E; F e G quando si sbloccano. In coda dopo
i cinque sport, il taglio 1.3.0, TASK-673 A e TASK-686, salvo che la
gravidanza resti ferma sui pareri (scelta 14).

**Aspetta l'utente** (niente di questo ferma A–E): mandare la richiesta
di permesso all'OMS (`out/TASK-691/richiesta-permesso-oms.md`, dal
modulo dell'OMS) e la richiesta di parere
(`out/TASK-691/richiesta-parere-crescita.md`). Quando arriva il numero
di pratica dell'OMS si scrive qui.

## Legami

- **TASK-673** (ciclo, ADR-0491): la cartella esclusa dal backup, il
  blocco con Face ID e la frase generica nascono lì (A5). Questo task
  li usa e non li rifà.
- **TASK-686** (gravidanza, ADR-0496): task fratello; nessun dato
  passa dall'uno all'altro.
- **TASK-624 e TASK-674** (misure del corpo dell'adulto,
  `apps/mobile/src/body/measurements*.ts`): il modello da cui prendere
  la forma. Non si toccano.
- **TASK-648 e TASK-574** (esportazioni): i dati di questo task non ci
  entrano.

## Dove si riparte

Parte 0 aperta. Risposta 1 avuta il 2026-12-23: l'utente vuole le
curve; 1b: il registro esce intanto senza, e le curve si accendono
quando arrivano il permesso dell'OMS e il parere. Bozza della
richiesta all'OMS pronta e completa dal 2026-12-25 (la manda lui).
Scelta 2 (2026-12-23): l'ordine proposto va bene. Scelta 3
(2026-12-25): si accende dalle Impostazioni, schermata «Before you
start» una volta, si apre dalla pagina del peso. Scelta 5 (2026-12-25): del
bambino solo data di nascita e nome facoltativo; sesso e «nato
prematuro» solo con le curve. Scelta 6 (2026-12-25): le misure
proposte vanno bene (tre sempre, cinque a scelta, data anche passata,
nota, nessuna frequenza, nessun limite di età). Scelta 7 (2026-12-25): grafico
con la sola linea del bambino, differenza come numero grigio, curve
(quando ci sono) solo linee grigie senza percentile né avvisi.
Scelte 9 e 10 (2026-12-25): copia a mano senza password, spegnere
tiene i dati, cancellare un bambino o tutto con una conferma sola.
Scelta 11 (2026-12-25): parla al genitore, stesso aspetto di MuW,
negli store una riga sola e nessuna immagine di bambini, nessuna
pubblicità nelle schermate del registro. Scelta 12 (2026-12-25): il
nome è «My children's growth» (cinque lingue nella risposta 12).
Scelta 13 (2026-12-25): una sola richiesta di parere, pronta in
`out/TASK-691/richiesta-parere-crescita.md`, la manda l'utente; la
prima versione non aspetta, le curve sì. Scelta 14 (2026-12-25): dopo la
gravidanza, ma il registro passa avanti se quella è ferma sui pareri.
**Le scelte sono chiuse.** 2026-12-25: bozzetto 2 («Sì, va bene»),
31 testi («Sì, approvati») e righe di privacy P1–P3 («Sì, approvate»)
approvati; ADR-0500 in `DECISIONS.md`. **Parte 0 chiusa.**

Si riparte dal pezzo A («Pezzi e file», sopra), in un contesto nuovo,
al via del Coordinatore. Prima del codice: rileggere le regole 1–11 e
i vincoli C1–C6. Restano all'utente le due richieste da mandare (OMS e
parere): fermano solo le curve (pezzo F).
