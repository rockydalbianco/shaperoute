# TASK-691 — Il registro di crescita del bambino

**Stato**: Parte 0 aperta il 2026-12-23 (solo documenti). Nessun codice e
nessuna lista di file prima che la parte 0 sia chiusa.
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
**Coda**: il codice parte solo a parte 0 chiusa e al via del
Coordinatore; tutto esce con la build nativa successiva alla 1.3.0.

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

### Non confermato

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
- uno o più bambini, ognuno con un nome o soprannome scelto dal
  genitore e, se vuole, la data di nascita;
- le misure scritte dal genitore: peso, lunghezza o altezza,
  circonferenza della testa; a scelta braccio, torace e vita;
- una nota breve per ogni misura (per esempio «visita dal pediatra»);
- il grafico nel tempo di ogni misura, con la sola linea del bambino:
  nessuna curva, nessun percentile, nessun giudizio;
- una copia fatta a mano dal genitore, da cui ripartire su un telefono
  nuovo (i dati sono fuori dal backup);
- spegnere tiene i dati; un tasto li cancella;
- il blocco con Face ID, insieme a quello del ciclo.

**Dopo**:
- il confronto con le curve, solo con un permesso scritto dell'OMS (o
  con un'altra fonte libera e adatta): allora servono sesso e data di
  nascita;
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

Poi i testi in cinque lingue e le righe di privacy.

*(Le risposte si scrivono qui sotto, man mano.)*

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

Parte 0 aperta. Prima domanda all'utente: le curve dell'OMS.
