# TASK-686 — «My pregnancy»: la gravidanza e il rientro dopo il parto

**Stato**: Parte 0 aperta il 2026-12-23 (solo documenti). Nessun codice e
nessuna lista di file prima che la parte 0 sia chiusa.
**Origine**: richiesta dell'utente. 2026-12-22: «gravidanza: allenamenti
appositi per gravidanza, tips, food, qualcosa di utile». 2026-12-23: «fai
anche delle animazioni della donna incinta in base alla settimana, fai
tracking, consigli, appunta in calendario le varie visite e poi fai delle
animazioni mostrando alla donna a che punto è l'utero, il bambino in base
alla settimana». 2026-12-23: «apri una task per la gravidanza a parte».
**Nasce da**: TASK-673 (ciclo, gravidanza, bambino), di cui era la parte
B. Da qui in poi la gravidanza vale in questo file; il ciclo resta 673 A,
il bambino 673 C.
**Filone**: Allenamento.
**ADR**: ADR-0496 (sua, cita ADR-0491: dati e rischi diversi dal ciclo).
**Migrazione**: nessuna. È un vincolo (regola 1).
**Numeri**: dal Coordinatore (fork 7), 2026-12-23.
**Branch**: `docs/TASK-686-part-0` (solo documenti, senza PR: lo
raccoglie il lotto del Coordinatore).
**Coda**: il codice parte solo dopo i cinque sport, il taglio nativo
1.3.0, il passo 54 del server e TASK-673 A.

## Perché

In gravidanza e dopo il parto serve l'opposto di quello che MuW spinge di
solito: record, deficit di calorie, peso che scende, carichi che
salgono. Oggi l'app non lo sa, e dice soltanto, in due punti di
Alimentazione, «se sei in gravidanza questo numero non fa per te». Chi
aspetta un bambino e vuole continuare a muoversi deve trovare un'app che
smette di spingere, che sa a che settimana è, che tiene le visite e che
dice, con le fonti, che cosa di solito si può fare e quando fermarsi.

## Regole (punto di partenza, da TASK-673 e dal Coordinatore; non si riaprono senza l'utente)

1. **Solo sul telefono, per account, fuori dal backup.** Sono dati sulla
   salute. File dell'account entrato, nella cartella esclusa dal backup
   che nasce con TASK-673 A5. Nessuna tabella, nessuna migrazione,
   nessun endpoint.
2. **Non escono mai**: non al server, non in una richiesta all'AI, non
   nel Feed, nei post, nelle immagini e nei video condivisi, non nelle
   statistiche, non nei messaggi mandati in automatico, non nelle
   notifiche mandate dal server, non nei log, non in alcuna analisi, non
   nella pubblicità. Non entrano in «Send to my dietitian» (TASK-648)
   né nella copia dei dati dell'account (TASK-574). Nessuna copia o
   esportazione senza un gesto esplicito di chi usa l'app. Se una
   funzione chiede altro, è una domanda per l'utente.
3. **Nessuna AI.** La settimana è un conto con regole fisse, fatto sul
   telefono.
4. **Sono stime e si chiamano stime.** La data del parto è «presunta»;
   la settimana viene dalla data scritta da chi usa l'app. Niente
   diagnosi, niente previsioni mediche.
5. **L'ingresso non dipende dal sesso.** MuW non lo chiede: la sezione
   la accende chi vuole, dalle Impostazioni. Le parole valgono per
   chiunque e non danno per scontato il genere.
6. **In gravidanza MuW smette di spingere.** Obiettivo di peso,
   traguardi e complimenti per il peso che scende (489 K), linea
   «Trend» (TASK-652), obiettivi di calorie e secondo obiettivo dei
   giorni di allenamento (489, TASK-647), record e «New best» si fermano
   o cambiano. *Come* è una scelta dell'utente (sotto).
7. **MuW non dà consigli medici e non dice «sicuro».** Solo indicazioni
   prese da fonti ufficiali, citate con la data in cui sono state
   lette; «parla con chi ti segue» prima di cominciare; i segnali per
   cui fermarsi ben visibili; nessuna promessa.
8. **I testi di salute si accendono solo dopo un parere professionale.**
   Lo chiede l'utente; questa sessione prepara la richiesta e non la
   manda (come per la fascia dei giorni fertili di 673).
9. **Perdita o interruzione.** Si deve poter chiudere o cancellare tutto
   con un tocco, senza domande, senza motivi, e da quel momento senza
   più promemoria né conteggi. Si decide all'inizio, non alla fine.
10. **Notifiche** spente di partenza; testo neutro sulla schermata
    bloccata, che non nomina la gravidanza.
11. **Cancellazione con un tasto**, completa, oltre a quella che arriva
    con l'eliminazione dell'account (`account/phoneOwners.ts`).
12. **Blocco con Face ID o codice**: quello di 673 (scelta 8), con la
    frase generica già approvata («the sections you chose to lock»).
13. **Serve un account**, quindi almeno 16 anni, come «My cycle».
14. **Build**: esce con la build nativa successiva alla 1.3.0, non
    prima del ciclo.

## Fatti verificati

Da TASK-673 («Fatti verificati» e «Verifiche del 2026-12-23»), non
richiesti di nuovo all'utente:

- I dati trattati solo sul dispositivo non vanno dichiarati nelle
  etichette privacy di Apple né nel modulo «Sicurezza dei dati» di
  Google. Se un giorno uscissero, per Apple la gravidanza è «Health» e
  anche «Sensitive Info».
- Apple 1.4.1: l'app deve ricordare di sentire un medico prima di
  decidere. Nessuna regola obbliga a citare le fonti: è una regola
  nostra (7).
- Google Play: la dichiarazione «Health apps» la compila ogni
  sviluppatore; la scheda dello store deve dire che l'app non è un
  dispositivo medico.
- Scrivere nel calendario del telefono passa da TASK-635 (calendario
  «MuW», a senso unico; `expo-calendar`, nativo). Se il telefono tiene
  i calendari su iCloud o Google, quello che MuW ci scrive va lì.
- Nel codice (`origin/main` 6fe24266): la parola «pregnant» c'è oggi in
  due avvisi di Alimentazione (`nutrition/EstimateBox.tsx`,
  `nutrition/NutritionNotice.tsx`), nell'informativa e in quattro testi
  dello yoga («Not with neck pain, high blood pressure or pregnancy»).
  Le figure dell'app sono disegnate dal codice (`stretch/Figure.tsx`,
  `gym/ExerciseFigure.tsx`, pose come dati): nessuna immagine presa da
  altri.

### Verifiche del 2026-12-23 (questo task)

Lette sulle pagine ufficiali il 2026-12-23, riassunte con parole
nostre. «Non confermato» vuol dire che la pagina non lo dice.

#### Store e regole

**Google Play — dichiarazione «Health apps»**
(support.google.com/googleplay/android-developer, answer 14738291 e
13996367; pagine senza data)
- Le voci di oggi. *Health and fitness*: Activity and Fitness; Nutrition
  and Weight Management; Period Tracking; Sleep Management; Stress
  Management, Relaxation, Mental Acuity. *Medical*: Diseases and
  Conditions Management; Clinical Decision Support; Disease Prevention
  and Public Health; Emergency and First Aid; Healthcare Services and
  Management; Mental and Behavioral Health; Medical Reference and
  Education; Medication and Treatment Management; Physical Therapy and
  Rehabilitation; Reproductive and Sexual Health. Poi *Medical Device
  Apps*, la ricerca su persone e «nessuna funzione di salute».
- **La gravidanza non è nominata in nessuna voce.** «Reproductive and
  Sexual Health» parla di problemi di salute riproduttiva, trattamenti
  di fertilità, educazione sessuale; «Healthcare Services and
  Management» nomina appuntamenti medici e promemoria; «Medical
  Reference and Education» le risorse educative per i pazienti.
- **Non confermato: sotto quale voce cade una sezione gravidanza.** Si
  decide all'accensione, col Coordinatore; la dichiarazione la fa
  l'utente nella Play Console.
- Non c'è un'esenzione scritta per i dati che restano sul telefono: le
  funzioni di salute si dichiarano comunque.

**Google Play — «Health Content and Services»** (answer 16679511)
- Un'app che non è un dispositivo medico lo dice nella descrizione dello
  store, e dice che non diagnostica, non tratta, non cura e non previene
  alcuna condizione; l'app ricorda di rivolgersi a un professionista.
  Vale anche per un'app che non è «di salute» ma ha funzioni di salute.
- Gravidanza e fertilità non sono nominate. C'è un divieto di
  «Health Misinformation»: affermazioni contro il consenso medico.

**Google Play — «Sicurezza dei dati»** (answer 10787469)
- Confermato: i dati trattati solo sul dispositivo non sono «raccolti».
  Attenzione: passare un dato a un'altra app del telefono conta come
  «condivisione». Vale per le visite scritte nel calendario (TASK-635):
  da rileggere con la sessione di 635 prima dell'accensione.

**App Store — linee guida** (developer.apple.com/app-store/review/
guidelines, «Last Updated: October 16, 2026»)
- 1.4.1 e 5.1.3 come in TASK-673: ricordare di sentire un medico; dati
  di salute mai per pubblicità; niente dati di salute personali in
  iCloud; niente dati falsi in HealthKit. La parola gravidanza non c'è.

**App Store — etichette di privacy** (developer.apple.com/app-store/
app-privacy-details)
- Confermato: quello che resta sul dispositivo non è «raccolto». La
  gravidanza è nominata nel tipo «Sensitive Info».

**Apple HealthKit** (developer.apple.com/documentation/healthkit)
- Esistono i tipi «pregnancy» e «lactation» (da iOS 14.3) e i sintomi
  «bleedingDuringPregnancy» e «bleedingAfterPregnancy» (da iOS 18).
  Leggerli chiederebbe una frase nuova nel plist: non è previsto.

**Unione Europea — dispositivi medici**
- Regolamento 2017/745, articolo 2(1) (eur-lex.europa.eu/eli/reg/
  2017/745/oj): è dispositivo medico anche il software che il
  fabbricante destina a scopi medici (diagnosi, prevenzione,
  monitoraggio, previsione, prognosi, trattamento; studio di uno stato
  fisiologico). Sono dispositivi anche quelli per il controllo o il
  sostegno del concepimento. **La gravidanza non è nominata.** Il
  considerando 19 dice che il software per stile di vita e benessere non
  è un dispositivo medico.
- MDCG 2019-11 rev. 1 (giugno 2025, health.ec.europa.eu): le app di
  benessere e fitness e i percorsi generici non rivolti al singolo
  paziente non sono dispositivi; il software che calcola informazioni
  mediche può esserlo se lo scopo è medico. Gli esempi parlano di
  contraccezione e di sostegno al concepimento. **Nessun esempio su
  settimana di gravidanza, data presunta del parto, conta dei movimenti
  o timer delle contrazioni.**
- «Manual on borderline and classification» (v5, aprile 2026): nessuna
  voce su gravidanza.
- **Non confermato: se una sezione che conta la settimana da una data
  scritta a mano e mostra informazioni generali resti fuori dalla regola.**
  Conta la destinazione d'uso dichiarata. Entra nella richiesta di
  parere (regola 8). Conta dei movimenti e timer delle contrazioni sono
  più vicini al «monitoraggio»: fuori dalla prima versione.

#### Salute

Avvertenza sulle letture: le pagine di acog.org e di salute.gov.it hanno
rifiutato la lettura automatica; dove è scritto «solo dal riassunto del
motore di ricerca» il fatto **non è confermato sulla pagina** e va
riletto a mano (o confermato dal parere professionale) prima di entrare
in un testo dell'app.

**Data presunta del parto e settimane**
- La gravidanza si conta dal primo giorno dell'ultima mestruazione (NHS,
  guida settimana per settimana, letto). Il calcolatore dell'NHS chiede
  quel giorno e la durata del ciclo (28 di base); la formula non è
  scritta sulla pagina (nhs.uk/pregnancy/finding-out/due-date-calculator).
- 280 giorni dal primo giorno dell'ultima mestruazione, con un ciclo di
  28 giorni: ACOG, Committee Opinion 700 — *solo dal riassunto del motore
  di ricerca*.
- **L'ecografia del primo trimestre è più affidabile della data contata
  dall'ultima mestruazione**: NICE NG201, 1.2.14 (ecografia fra 11+2 e
  14+1 per stabilire l'età gestazionale, letto); ISSalute, «Gravidanza»
  (letto); NHS, «12-week scan» (letto). Conseguenza: la data la scrive
  lei e la può correggere quando chi la segue gliene dà un'altra; MuW
  non la «ricalcola».
- Come si scrivono le settimane: NICE usa settimane + giorni («11+2»);
  la guida dell'NHS usa settimane intere («Week 4» … «Week 41»).
- **I trimestri non sono uguali dappertutto**: per l'NHS il secondo va
  dalla settimana 13 alla 27 (letto); per ACOG e per il Ministero della
  Salute comincia a 14+0 (*solo dal riassunto del motore di ricerca*).
  Il terzo comincia a 28 per tutti.
- **Il termine non è un giorno**: una gravidanza dura di norma fra 37 e
  42 settimane (NHS, ISSalute, letti). NICE NG207, 1.2.2 (letto): dei
  travagli cominciati da soli, circa metà entro 39+6, 83 % entro 40+6,
  99 % entro 41+6. Conseguenza: il conto non si ferma a 40+0 e non dice
  mai «in ritardo».

**Descrizioni settimana per settimana, e diritti**
- L'NHS ha una pagina per settimana (dalla 4 alla 41: corpo, sintomi,
  lunghezza del bambino, cose da fare), ma quelle pagine stanno sul sito
  «Best Start in Life», **escluso** dalla licenza aperta dell'NHS:
  diritti riservati, nessun uso commerciale senza licenza, link solo
  alla pagina iniziale (nhs.uk/best-start-in-life/terms-and-conditions,
  letto). Non si copiano, non si adattano e non si collegano una per
  una.
- Il resto di nhs.uk è sotto Open Government Licence v3: si può copiare
  e adattare anche per uso commerciale, con la riga di licenza; un
  testo adattato o tradotto porta solo «Contains public sector
  information licensed under the Open Government Licence v3.0», senza
  far pensare a un'approvazione dell'NHS; esclusi loghi e immagini
  (nhs.uk/our-policies/terms-and-conditions, letto).
- ACOG: niente riproduzione senza consenso scritto — *solo dal riassunto
  del motore di ricerca*.
- ISSalute e Ministero della Salute non hanno descrizioni settimana per
  settimana (ISSalute letto; il Ministero ha pagine per trimestre,
  *solo dal riassunto*).
- Nessuna di queste pagine dice se si possono ridire i fatti con parole
  proprie citando la fonte: è la prassi, ma non è scritto.

**Dove sta l'utero, settimana per settimana**
- **Non confermato.** Non è stata trovata una pagina ufficiale che dia
  le tappe (quando esce dal bacino, quando arriva all'ombelico, i
  centimetri). NICE NG201, 1.2.30 e la linea guida dell'ISS dicono solo
  che la distanza sinfisi-fondo si misura a ogni visita da 24 settimane.
  La figura dell'utero ha quindi bisogno di una fonte che oggi non
  abbiamo: la deve indicare o confermare chi dà il parere (regola 8).

**Alimentazione**
Fonti lette: NHS «Foods to avoid in pregnancy» (rivista il 15 giugno
2026), «Pregnancy vitamins and supplements» (3 giugno 2026), «Have a
healthy diet», «Weight gain», «Drinking alcohol while pregnant»; ISS-SNLG
«Gravidanza fisiologica» (2011, pagine 53–66 e 96; aggiornamento 2025,
parte 2, pagine 18–22 e 84); EpiCentro (acido folico, listeria, alcol,
iodio); EFSA «Caffeine»; OMS (caffeina, ferro); CDC (peso). Il Ministero
della Salute e ACOG non sono stati letti sulla pagina.
- **Le liste dei cibi da evitare non sono uguali fra i Paesi.** Tutti:
  carne cruda o poco cotta, fegato, latte crudo, pesce e frutti di mare
  crudi, pesce spada e squalo, frutta e verdura da lavare. Diversi:
  salumi (NHS: sì se ben cotti; ISS: da evitare), uova (NHS: anche poco
  cotte se col marchio britannico; ISS: evitare o ridurre le crude),
  formaggi (NHS: sì a quelli duri anche a latte crudo; ISS: i molli solo
  se di sicuro pastorizzati), pesce affumicato (NHS: cotto; ISS: no),
  tonno (NHS: 4 scatolette o 2 tranci la settimana; ISS: 2 scatolette
  medie o 1 trancio).
- **Caffeina**: 200 mg al giorno per NHS ed EFSA (parere del 2015); 300
  mg per l'ISS del 2011; per l'OMS deve ridurre solo chi supera i 300.
- **Alcol**: nessuna quantità è indicata come sicura; la scelta più
  sicura è non bere (NHS, ISS, EpiCentro).
- **Integratori**: acido folico 400 µg al giorno fino alla fine del
  primo trimestre (NHS, ISS, OMS; da prima del concepimento). Sul resto
  le fonti divergono: vitamina D per tutte nel Regno Unito, non di
  routine in Italia; ferro di routine per l'OMS, non per NHS e ISS.
  Niente integratori di vitamina A né fegato (NHS, ISS).
- **Calorie**: non serve «mangiare per due», e la gravidanza non è il
  momento di una dieta né di perdere peso (NHS). Le calorie in più
  cambiano da fonte a fonte: +200 al giorno negli ultimi tre mesi
  (NHS); 0 / circa 340 / circa 450 per trimestre (CDC); +350 e +460 dal
  secondo (Ministero, *solo dal riassunto*).
- **Aumento di peso**: per l'NHS la maggior parte prende fra 10 e 12,5
  kg, soprattutto dopo la settimana 20, senza obiettivi. L'ISS (2025)
  non offre la pesata a ogni visita a chi parte da un peso nella norma,
  e riporta gli intervalli americani (per fascia di peso di partenza)
  solo come contesto, non come obiettivo.
- **Diritti**: nhs.uk sotto Open Government Licence (sopra); ISS ed
  EpiCentro sotto CC BY 4.0 salvo dove è scritto altro (iss.it/contatti,
  letto; i PDF delle linee guida portano solo «© ISS»); EFSA permette il
  riuso citando la fonte, senza logo.
- **Conseguenze**: MuW non dà numeri di calorie, non dà dosi di
  integratori oltre a quello su cui le fonti lette concordano, non dà
  un obiettivo di aumento di peso; la lista dei cibi dice dove le fonti
  concordano e dove no, e rimanda a chi la segue.

**Letture fatte a mano, dopo il rifiuto alla lettura automatica (ACOG)**
Tre pagine per il pubblico di acog.org lette nel browser il 2026-12-23:
«Exercise During Pregnancy» (aggiornata a settembre 2024, rivista a
novembre 2025), «Exercise After Pregnancy» (settembre 2022, rivista a
ottobre 2024), «How Your Fetus Grows During Pregnancy» (gennaio 2024,
rivista a marzo 2026). Confermano sulla pagina:
- la gravidanza dura circa 40 settimane dal primo giorno dell'ultima
  mestruazione; si scrive in settimane e giorni;
- i trimestri di ACOG: primo fino a 13 settimane e 6 giorni, secondo da
  14+0 a 27+6, terzo da 28+0 a 40+6;
- solo circa una persona su venti partorisce nel giorno della data
  presunta; con la fecondazione in vitro la data viene dal
  trasferimento dell'embrione;
- lo sviluppo è descritto per **nove blocchi di settimane**: 1–8, 9–12,
  13–16, 17–20, 21–24, 25–28, 29–32, 33–36, 37–40; dell'utero dice solo
  che si allarga, senza tappe.
Non lette: le «Committee Opinion» 700 (data del parto) e 804
(esercizio), pagine cliniche.

**Allenamento in gravidanza**
Fonti lette: ACOG (le pagine sopra); NHS «Exercise in pregnancy»
(rivista il 24 settembre 2026) e la pagina di «Best Start in Life»;
linee guida dei Chief Medical Officers del Regno Unito (gov.uk,
aggiornate il 16 luglio 2026); schede dell'OMS sull'attività fisica;
EpiCentro. Le linee guida OMS del 2020 intere e le pagine del Ministero
della Salute non sono state lette sulla pagina.
- **Quanto**: almeno 150 minuti la settimana di attività moderata (ACOG,
  NHS, CMO, OMS), più il rinforzo muscolare due volte la settimana (NHS,
  CMO, OMS). «Moderata» vuol dire riuscire a parlare ma non a cantare
  (ACOG, NHS).
- **Prima di cominciare**: parlarne con chi la segue, alle prime visite
  (ACOG).
- **Chi non era attiva**: comincia piano (5 minuti al giorno e 5 in più
  ogni settimana per ACOG; circa 10 per l'NHS) e non comincia
  un'attività intensa nuova (NHS, CMO). **Chi era molto attiva**: di
  norma può continuare, d'accordo con chi la segue (ACOG, NHS, CMO,
  OMS).
- **Il corpo cambia**: articolazioni più lasse (niente movimenti a
  scatti, rimbalzi, impatti forti), equilibrio più incerto, respiro
  (ACOG).
- **Precauzioni**: bere; non surriscaldarsi, soprattutto nel primo
  trimestre; evitare il più possibile di stare ferma in piedi o
  **sdraiata sulla schiena** (ACOG). Da quando: «il più possibile» per
  la pagina ACOG, dopo 16 settimane per «Best Start in Life», «nella
  gravidanza avanzata, per più di qualche minuto» per l'NHS: **le fonti
  non danno la stessa settimana**.
- **Attività indicate come le più adatte** (ACOG): camminata, nuoto e
  ginnastica in acqua, cyclette (la bici vera è indicata come
  rischiosa per l'equilibrio), yoga e Pilates adattati (senza posizioni
  ferme o sulla schiena a lungo). Chi già corre o gioca con la
  racchetta può forse continuare, parlandone con chi la segue.
- **Attività da evitare**. ACOG: sport di contatto o con rischio di
  colpi alla pancia (hockey su ghiaccio, pugilato, **calcio,
  pallacanestro**); paracadutismo; rischio di caduta (**sci di discesa**,
  sci nautico, **surf**, **bici fuoristrada**, ginnastica artistica,
  equitazione); yoga e Pilates «caldi»; immersioni; attività sopra i
  6.000 piedi (circa 1.800 m) per chi non ci vive già. NHS: rischio di
  caduta o di colpi (hockey, rugby, mountain bike), immersioni; «Best
  Start in Life» aggiunge arti marziali, calcio, rugby, **tennis e
  squash**, equitazione, sci, ginnastica, e i 2.500 m finché non si è
  acclimatati.
- **Differenze fra le fonti**: racchette (ACOG: chi è esperta può
  forse continuare; Best Start in Life: da evitare); quota (1.800 m
  contro 2.500 m); schiena (sopra). Sollevare carichi pesanti: nessuna
  pagina letta ne parla — **non confermato**.
- **Segnali per cui fermarsi e chiamare chi la segue** (ACOG, letti):
  perdite di sangue; giramenti di testa o senso di svenimento; fiato
  corto prima di cominciare; dolore al petto; mal di testa; debolezza
  muscolare; dolore o gonfiore al polpaccio; contrazioni regolari e
  dolorose; perdita di liquido. L'NHS non ha un elenco: dice di
  fermarsi se si sta male, si ha troppo caldo o non ci si sente bene.
- **Battito**: nessuna pagina letta dà un battito massimo. Che la
  fatica percepita valga più del battito è in ACOG 804, *solo dal
  riassunto del motore di ricerca*.
- **Quando l'esercizio non va fatto senza il via di un medico**: un
  elenco di condizioni **non è stato confermato** su una pagina letta.
- **Sport di MuW toccati dalle liste**: calcio, calcetto e
  pallacanestro; sci e sci alpinismo; surf (kitesurf e windsurf non
  sono nominati, il rischio di caduta è lo stesso); mountain bike e
  gravel; tennis e padel (fonti in disaccordo); alpinismo ed
  escursioni in quota; parapendio (non nominato: lo è il
  paracadutismo); pattini (solo il Ministero, *dal riassunto*).

**Dopo il parto**
- 150 minuti la settimana anche dopo, più il rinforzo due giorni la
  settimana (ACOG).
- Parto senza complicazioni: si può ricominciare con esercizi leggeri
  dopo pochi giorni, o quando ci si sente pronte (ACOG, NHS). Dopo un
  cesareo o con complicazioni: lo dice chi la segue (ACOG, NHS).
- **Corsa e impatti forti**: prima il controllo delle 6–8 settimane
  (NHS, CMO); ritorno graduale all'attività intensa in almeno tre mesi
  (CMO). All'inizio niente addominali classici, plank e impatti forti;
  medico se a 8 settimane la separazione dei muscoli addominali è
  ancora evidente (NHS «Your post-pregnancy body», rivista il 20 luglio
  2026).
- Nuoto: da 7 giorni dopo la fine delle perdite (NHS). L'esercizio
  moderato non cambia il latte (NHS, CMO).
- **Pavimento pelvico**: cominciare appena possibile, ogni giorno (CMO);
  contrazioni lunghe fino a 10 secondi e contrazioni rapide, fino a 10
  di ciascuna, almeno 3 volte al giorno (NHS). In gravidanza l'NHS dice
  solo di farli entrare nella giornata.

**Visite ed esami: cambiano da Paese a Paese**
- Italia (ISS-SNLG 1/2025, parte 2; Ministero letto nel browser):
  almeno otto bilanci di salute, senza un calendario per settimane; due
  ecografie (11+0–13+6 e 19+0–21+0); tampone per lo streptococco a
  36–37; vaccino contro la pertosse fra 27 e 36.
- Regno Unito (NHS, NICE NG201): 10 appuntamenti alla prima gravidanza,
  7 alle successive, con le settimane indicate; due ecografie; nessun
  tampone di routine; pertosse fra 16 e 32; controllo dopo il parto a
  6–8 settimane.
- Germania (direttiva del G-BA in vigore dal 25 agosto 2026): ogni 4
  settimane, poi due al mese negli ultimi due mesi; tre ecografie.
- Francia (service-public.gouv.fr; ameli.fr non leggibile): 7 visite
  obbligatorie, tre ecografie.
- Spagna (guida del 2014, forse superata): 6–9 visite, due ecografie.
- OMS (2016): otto contatti.
- **Conseguenza**: un elenco di visite già pronto sarebbe sbagliato per
  molte. Le visite le scrive lei.

## Scelte dell'utente

1. **Ordine di uscita.** Prima versione: (1) la base — si accende dalle
   Impostazioni, si scrive la data, si vede la settimana, si chiude o
   si cancella con un tocco; (2) MuW smette di spingere — peso,
   calorie, record, suggerimenti di sforzo; (3) le visite — elenco
   scritto da lei, promemoria con testo neutro, calendario del telefono
   solo con un suo gesto; (4) la figura — il corpo che cambia ogni
   settimana, utero e bambino in nove tappe; (5) allenarsi — segnali
   per cui fermarsi, sport che le fonti sconsigliano, esercizi dell'app
   segnati «non adatto», tre routine dedicate fatte con esercizi già
   nell'app; (6) mangiare — cosa evitare o limitare, senza numeri di
   calorie. I punti 4–6 sono contenuti di salute e restano spenti fino
   al parere professionale; 1–3 possono accendersi prima. Dopo: (7) il
   rientro dopo il parto; (8) consigli settimana per settimana, routine
   nuove per trimestre, sintomi del giorno, lista della borsa. Non
   previsti: conta dei movimenti e timer delle contrazioni (più vicini
   all'uso medico), lettura da Apple Salute. **«Sì, così»**
   (2026-12-23).
2. **Accensione, data e settimana.** Una riga «My pregnancy» nelle
   Impostazioni, spenta per tutti, senza inviti; serve un account. Alla
   prima accensione si scrive una data sola, in uno di due modi:
   «Estimated due date» (la data presunta del parto data da chi segue
   la gravidanza: il modo consigliato, perché l'ecografia del primo
   trimestre è più affidabile del conto) oppure «First day of last
   period» (MuW conta 280 giorni e lo dichiara come stima). La data si
   corregge quando si vuole; MuW non la ricalcola mai da solo. Si vede
   «14 weeks + 3 days», come lo scrivono medici e ostetriche; sotto, il
   trimestre e «Estimated due date: 12 June». **Nessun conto alla
   rovescia dei giorni**: il termine va da 37 a 42 settimane e solo una
   persona su venti partorisce nel giorno previsto. Dopo le 40
   settimane il conto va avanti (41 + 2) e non compare mai «in
   ritardo». Scartati: chiedere la durata del ciclo o la data del
   concepimento; il conto alla rovescia. **«Sì, così»** (2026-12-23).
3. **Chiudere e cancellare** (regola 9). Due tasti in fondo alla
   pagina, sempre visibili, con lo stesso peso: «Chiudi» (ferma il
   conto, la figura, i consigli e i promemoria; visite e note restano
   sul telefono) e «Chiudi e cancella tutto» (lo stesso, e toglie tutto
   dal telefono). Un tocco solo: nessuna domanda sul motivo, nessuna
   finestra di conferma; per dieci secondi resta una riga «Annulla».
   Dopo, MuW non ne parla più: nessuna notifica, nessun messaggio,
   niente nel giorno della data presunta, nessun «congratulazioni» e
   nessun «ci dispiace». Le visite future scritte nel calendario del
   telefono vengono tolte. Obiettivi e record non ripartono da soli:
   restano fermi finché non li riaccende lei, con un interruttore dal
   nome neutro che non nomina la gravidanza. Il rientro dopo il parto
   MuW non lo propone mai da solo: è una riga a parte, che accende lei
   se e quando vuole. Spegnere la riga nelle Impostazioni equivale a
   «Chiudi». Scartati: chiedere com'è andata per scegliere cosa
   mostrare dopo; la finestra di conferma prima di cancellare. **«Sì,
   così»** (2026-12-23).
4. **Cosa cambia nel resto dell'app mentre la sezione è accesa.** Una
   regola: tutto viene **nascosto, non cancellato**, e torna com'era
   quando lei lo riaccende.

   | Dove | Cosa si ferma | Cosa resta |
   |---|---|---|
   | Peso | obiettivo, «ti mancano X kg», linea «Trend», complimenti | le pesate e il grafico, senza giudizi |
   | Alimentazione | obiettivo di calorie, quello dei giorni di allenamento, la stima di MuW, «sopra / sotto» | il diario con i totali |
   | Record | l'annuncio «New best» in corsa, palestra e volo | i record si salvano come sempre |
   | Coach e palestra | «la prossima volta aumenta», i piani che alzano il carico da soli | i piani, usati come li ha scritti |
   | «Ready today?» | punteggio, verdetto e seduta del giorno | niente al suo posto, finché non c'è il parere |
   | Serie di giorni | la scheda della serie e gli avvisi per non perderla | le sfide con gli altri, se vuole |
   | Misure | richiamo del mese e analisi (TASK-674, scelta 7) | scriverle, se vuole |
   | Ciclo | stime e promemoria di «My cycle» | lo storico |

   Dove serve una riga di spiegazione, dice solo «Goals are paused»:
   non nomina la gravidanza. Tutto succede solo sul telefono: al server
   non va e non viene tolto niente, e gli altri vedono il suo profilo
   come sempre. «Ready today?» si ferma del tutto perché usa battito e
   sonno, che in gravidanza cambiano. Scartato: sostituire gli
   obiettivi con obiettivi «da gravidanza» (peso da prendere, calorie
   in più): le fonti danno numeri diversi e l'ISS non li usa come
   obiettivo. **«Sì, così»** (2026-12-23).
5. **Allenarsi — avvisi e sport sconsigliati.** Alla prima accensione
   una schermata, una volta sola, che dice di parlare con chi segue la
   gravidanza prima di iniziare o continuare ad allenarsi, con «I
   understand». I segnali per cui fermarsi (i nove dell'ACOG) in cima
   alla pagina e all'inizio di ogni routine dedicata, con fonte e data
   di lettura. Intensità: «riesci a parlare ma non a cantare»; nessun
   battito massimo. Sport sconsigliati: **MuW avvisa, non blocca**, con
   un elenco che riporta che cosa dice ogni fonte — calcio, calcetto,
   pallacanestro, sci di discesa, surf, mountain bike (nominati
   dall'ACOG); kitesurf, windsurf, parapendio, pattini, sci alpinismo,
   gravel (non nominati: «attività con rischio di caduta»); tennis e
   padel (fonti in disaccordo, e l'elenco lo dice); alpinismo ed
   escursioni (la quota: 1.800 m per l'ACOG, 2.500 m per l'NHS). Mai la
   parola «sicuro». **Avvisi ed elenco stanno solo dentro «My
   pregnancy»** (che si può bloccare): fuori dalla sezione non compare
   niente che nomini la gravidanza, nemmeno all'avvio di uno sport
   sconsigliato. Detto all'utente il prezzo: l'avviso non arriva nel
   momento in cui inizia quello sport. Scartati: la riga all'avvio
   dello sport (la legge chi le sta accanto); bloccare gli sport.
   **«Sì, così»** (2026-12-23).
6. **Allenarsi — esercizi da saltare e routine dedicate.** Tre routine
   dedicate fatte con esercizi che l'app ha già, uguali per tutti i
   trimestri nella prima versione: **Mobilità** (10–12 minuti, in piedi
   e sulla sedia: collo, spalle, schiena, anche, polpacci), **Forza
   leggera** (circa 15 minuti, a corpo libero o con elastico),
   **Respiro e rilassamento** (da seduti e a quattro zampe). Niente
   esercizi sulla schiena a lungo, niente salti, niente capovolte,
   niente livello «intenso». Ognuna si apre con i segnali per cui
   fermarsi e con «riesci a parlare ma non a cantare». Una routine
   finita si salva come una normale sessione di stretching o yoga, con
   un nome che non nomina la gravidanza: al server non arriva niente di
   nuovo. **Esercizi da saltare**: dentro la sezione, una pagina che
   elenca gli esercizi dell'app da saltare, per motivo (sulla schiena a
   lungo, salti e impatti, capovolte); i criteri vengono dalle fonti,
   l'elenco esercizio per esercizio lo prepara l'agente e lo controlla
   chi dà il parere. **I minuti della settimana**: un numero semplice
   («This week: 95 min») con la riga delle fonti sui 150 minuti; nessun
   anello da chiudere, nessun promemoria, nessuna serie. L'elenco sta
   **solo dentro la sezione**; detto all'utente il prezzo: nel suo
   solito corso di yoga sull'esercizio non compare alcun segno.
   Scartati: un segno «Not in pregnancy» sull'esercizio visibile a
   tutti (tocca i cataloghi di palestra, yoga, stretching e prevenzione
   e mostra un testo di salute a tutti); un segno visibile solo a lei
   fuori dalla sezione. **«Sì, così»** (2026-12-23).
7. **La pagina del cibo.** Una pagina «Food» dentro la sezione, in tre
   parti. (1) **Dove le fonti concordano**: carne cruda o poco cotta,
   fegato, latte crudo, pesce e frutti di mare crudi, pesce spada e
   squalo, frutta e verdura da lavare; alcol: nessuna quantità è
   indicata come sicura. (2) **Dove non concordano**: una tabella con
   il nome di ogni fonte e la data di lettura — salumi, uova poco
   cotte, formaggi, pesce affumicato, tonno, caffeina — e la riga
   «segui le indicazioni del tuo Paese e di chi ti segue». (3) **Poche
   righe fisse**: non serve mangiare per due; non è il momento di una
   dieta; l'acido folico, l'unico integratore su cui NHS, ISS e OMS
   concordano; il resto «si decide con chi ti segue». Nessun numero di
   calorie e nessun obiettivo di peso. Il diario alimentare non avvisa
   mai quando lei segna un cibo della lista. Per Germania, Francia e
   Spagna si legge una fonte nazionale ciascuna prima dell'accensione;
   la pagina dichiara su quali fonti si basa. Scartato: un elenco unico
   con l'indicazione sempre più severa (diventerebbe una regola di MuW
   e non più quella di una fonte). **«Sì, così»** (2026-12-23).
8. **Le figure per settimana** (bozzetto della pagina mostrato in chat
   il 2026-12-23: due figure affiancate e un cursore della settimana).
   **Il corpo**: l'omino dell'app di profilo, con la pancia che cresce
   ogni settimana in modo continuo e si anima quando la settimana
   cambia; è un'illustrazione, e sotto c'è scritto che ogni corpo
   cambia a modo suo. **Utero e bambino**: un disegno schematico, non
   realistico, in **nove tappe** — i blocchi in cui l'ACOG descrive lo
   sviluppo (1–8, 9–12, 13–16, 17–20, 21–24, 25–28, 29–32, 33–36,
   37–40) — con tre o quattro righe «In queste settimane, di solito…»,
   fonte e data. Le disegna l'agente nel codice, da zero, nello stile
   delle figure dell'app; ogni tappa passa da chi dà il parere prima
   dell'accensione. Mai «il tuo bambino è così». Limiti detti
   all'utente: nessun punto di riferimento anatomico (ombelico,
   centimetri) nel disegno dell'utero finché chi dà il parere non
   indica una fonte; niente centimetri e grammi del bambino e niente
   paragoni con la frutta (le pagine che li riportano hanno i diritti
   riservati); una tappa per settimana viene dopo, con i consigli
   settimana per settimana. La pagina si apre sul corpo, e il disegno
   di utero e bambino si può nascondere con un interruttore. **«Sì,
   così»** (2026-12-23).
9. **Visite, promemoria, calendario.** **L'elenco** lo scrive lei: data,
   ora se vuole, un titolo libero, una nota. Nessun elenco già pronto
   (il calendario delle visite cambia fra i Paesi). Dopo la visita
   resta in elenco con la sua nota; nessun «com'è andata?».
   **Promemoria**: spento di partenza, lo accende lei visita per visita
   («Avvisami il giorno prima»); parte dal telefono; sulla schermata
   bloccata il testo è «A note for you», lo stesso di TASK-673 (riga
   40). Nessun'altra notifica: niente «sei alla settimana 15», niente
   conti. **Calendario del telefono**: solo con un suo gesto, visita
   per visita («Aggiungi al calendario del telefono»); prima di
   scrivere MuW chiede quale titolo mettere, con una parola neutra già
   pronta («Appointment») che lei può cambiare; nel calendario vanno
   solo titolo, data e ora, la nota mai; la prima volta MuW dice che il
   calendario del telefono può essere sincronizzato con iCloud o
   Google, o condiviso con altri, e che lì MuW non controlla più nulla;
   se la visita cambia o è cancellata in MuW l'evento la segue; alla
   chiusura le visite future vengono tolte (scelta 3). È l'unico punto
   in cui un dato esce dalla sezione, e la riga di privacy lo dice.
   Dipende da TASK-635: finché non è uscito, il tasto non compare.
   Scartato: le visite solo dentro MuW, senza calendario. **«Sì,
   così»** (2026-12-23).
10. **Due pareri, chiesti dall'utente; le condizioni di accensione.**
    Questa sessione prepara le richieste scritte e non manda nulla.
    **Parere di salute**: un'ostetrica o un ginecologo scelti
    dall'utente leggono tutto il contenuto di salute (i testi delle
    nove tappe e le due figure, i segnali per cui fermarsi, l'elenco
    degli sport, gli esercizi da saltare, le tre routine, la pagina del
    cibo) e rispondono su quello che non è stato confermato (la fonte
    per la posizione dell'utero, da quale settimana evitare la schiena,
    i carichi pesanti, le condizioni per cui non allenarsi senza il via
    di un medico). Finché non risponde, figure, allenamento e cibo
    restano spenti dietro un loro interruttore. L'app non scrive
    «controllato da un professionista». **Parere sulle regole**: una
    pagina in più nella richiesta che l'utente manda già al consulente
    per i giorni fertili (TASK-673, scelta 11), con una domanda: contare
    la settimana da una data scritta a mano e mostrare informazioni
    generali fa rientrare l'app fra i dispositivi medici? Finché non
    risponde resta spenta anche la base (settimana, pause, visite).
    **Le altre condizioni**, come per il ciclo: righe di privacy
    online; prova sul telefono che i dati restano fuori dal backup;
    dichiarazione «Health apps» di Google Play fatta dall'utente; riga
    «non è un dispositivo medico» nella scheda dello store. Ogni
    accensione col sì dell'utente. Scartato: accendere la base senza
    aspettare il consulente. **«Sì, preparale»** (2026-12-23).

### Da chiedere quando tocca ai pezzi 7 e 8 (dopo la prima versione)

Il rientro dopo il parto: come si accende la sua riga (mai proposta da
MuW, scelta 3), che cosa mostra (ritorno graduale, pavimento pelvico,
il controllo delle 6–8 settimane prima di corsa e impatti: i fatti sono
in «Dopo il parto»), quando ripartono obiettivi e record · consigli
settimana per settimana e una tappa per settimana nel disegno · routine
nuove per trimestre ed esercizi nuovi · i sintomi del giorno e il loro
peso in «Ready today?» · la lista della borsa · centimetri e grammi del
bambino, con una fonte riusabile (da verificare: le curve di crescita
fetale dell'OMS).

## Testi (cinque lingue; approvati dall'utente in chat, gruppo per gruppo)

Riusati da TASK-673, già approvati, senza cambiarli: «Before you start»
(riga 3), «Add a note» (21), «A note for you» (40), «Lock this section»
(44), la riga 45, «Unlock» (47), la riga 48 e la frase di Face ID (49).
Dove serve una persona a cui rivolgersi, i testi dicono «your midwife or
doctor».

### Primo gruppo — la base (approvato dall'utente il 2026-12-23, «Sì, approvo»)

Riga delle Impostazioni (1–2), prima accensione (3–7), la settimana
(8–17), in fondo alla pagina (18–22), dopo il tocco (23–24), le pause
(25–28), il blocco (29). Il conto si compone come «{weeks} + {days}»
con le righe 8–11.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | My pregnancy | La mia gravidanza | Meine Schwangerschaft | Ma grossesse | Mi embarazo |
| 2 | Your week, your visits and a quieter MuW. On this phone only. | La tua settimana, le tue visite e un MuW più tranquillo. Solo su questo telefono. | Deine Woche, deine Termine und ein ruhigeres MuW. Nur auf diesem Telefon. | Ta semaine, tes rendez-vous et un MuW plus calme. Uniquement sur ce téléphone. | Tu semana, tus citas y un MuW más tranquilo. Solo en este teléfono. |
| 3 | Which date do you have? | Quale data hai? | Welches Datum hast du? | Quelle date as-tu ? | ¿Qué fecha tienes? |
| 4 | Estimated due date | Data presunta del parto | Errechneter Geburtstermin | Date prévue d'accouchement | Fecha probable de parto |
| 5 | The date you were given at a visit or after a scan. Use this one if you have it. | La data che ti hanno dato a una visita o dopo un'ecografia. Usa questa, se ce l'hai. | Das Datum, das du bei einem Termin oder nach einem Ultraschall bekommen hast. Nimm dieses, wenn du es hast. | La date qu'on t'a donnée lors d'une consultation ou après une échographie. Utilise celle-ci si tu l'as. | La fecha que te dieron en una consulta o tras una ecografía. Usa esta si la tienes. |
| 6 | First day of your last period | Primo giorno dell'ultima mestruazione | Erster Tag deiner letzten Periode | Premier jour de tes dernières règles | Primer día de tu última regla |
| 7 | MuW counts 280 days from that day. It is an estimate, until you are given a date. | MuW conta 280 giorni da quel giorno. È una stima, finché non ti danno una data. | MuW zählt 280 Tage ab diesem Tag. Das ist eine Schätzung, bis dir ein Geburtstermin genannt wird. | MuW compte 280 jours à partir de ce jour. C'est une estimation, en attendant qu'on te donne une date. | MuW cuenta 280 días desde ese día. Es una estimación, hasta que te den una fecha. |
| 8 | {n} weeks | {n} settimane | {n} Wochen | {n} semaines | {n} semanas |
| 9 | 1 week | 1 settimana | 1 Woche | 1 semaine | 1 semana |
| 10 | {n} days | {n} giorni | {n} Tage | {n} jours | {n} días |
| 11 | 1 day | 1 giorno | 1 Tag | 1 jour | 1 día |
| 12 | First trimester | Primo trimestre | Erstes Trimester | Premier trimestre | Primer trimestre |
| 13 | Second trimester | Secondo trimestre | Zweites Trimester | Deuxième trimestre | Segundo trimestre |
| 14 | Third trimester | Terzo trimestre | Drittes Trimester | Troisième trimestre | Tercer trimestre |
| 15 | Estimated due date: {date} | Data presunta del parto: {date} | Errechneter Geburtstermin: {date} | Date prévue d'accouchement : {date} | Fecha probable de parto: {date} |
| 16 | A count from the date you entered, not a prediction: most births come before or after that day. | È un conto dalla data che hai scritto, non una previsione: la maggior parte dei parti arriva prima o dopo quel giorno. | Eine Zählung ab dem Datum, das du eingetragen hast, keine Vorhersage: Die meisten Geburten kommen vor oder nach diesem Tag. | C'est un calcul à partir de la date que tu as saisie, pas une prévision : la plupart des naissances arrivent avant ou après ce jour. | Es una cuenta a partir de la fecha que escribiste, no una predicción: la mayoría de los partos llegan antes o después de ese día. |
| 17 | Change the date | Cambia la data | Datum ändern | Modifier la date | Cambiar la fecha |
| 18 | General information, not medical advice. For anything about your pregnancy, talk to your midwife or doctor. | Informazioni generali, non un parere medico. Per ogni dubbio sulla tua gravidanza, parla con l'ostetrica o il medico che ti segue. | Allgemeine Informationen, kein medizinischer Rat. Bei allen Fragen zu deiner Schwangerschaft sprich mit deiner Hebamme, deiner Ärztin oder deinem Arzt. | Informations générales, pas un avis médical. Pour toute question sur ta grossesse, parles-en à ta sage-femme ou à ton médecin. | Información general, no un consejo médico. Para cualquier duda sobre tu embarazo, habla con tu matrona o tu médico. |
| 19 | Everything here stays on this phone: MuW never sends it to its servers and it is not in your phone's backup. Change phone or delete the app and it is gone. | Tutto quello che c'è qui resta su questo telefono: MuW non lo manda mai ai suoi server e non è nel backup del telefono. Se cambi telefono o elimini l'app, lo perdi. | Alles hier bleibt auf diesem Telefon: MuW sendet es nie an seine Server und es ist nicht im Backup deines Telefons. Wenn du das Telefon wechselst oder die App löschst, ist es weg. | Tout ce qui est ici reste sur ce téléphone : MuW ne l'envoie jamais à ses serveurs et ce n'est pas dans la sauvegarde de ton téléphone. Si tu changes de téléphone ou supprimes l'app, c'est perdu. | Todo lo que hay aquí se queda en este teléfono: MuW nunca lo envía a sus servidores y no está en la copia de seguridad de tu teléfono. Si cambias de teléfono o eliminas la app, se pierde. |
| 20 | Close this section | Chiudi questa sezione | Diesen Bereich schließen | Fermer cette section | Cerrar esta sección |
| 21 | Close it and delete everything | Chiudila e cancella tutto | Schließen und alles löschen | La fermer et tout supprimer | Cerrarla y eliminar todo |
| 22 | One tap, no questions. After that MuW won't bring it up again. | Un tocco, nessuna domanda. Dopo, MuW non ne parla più. | Ein Tippen, keine Fragen. Danach spricht MuW es nicht mehr an. | Un seul geste, aucune question. Ensuite, MuW n'en parle plus. | Un toque, sin preguntas. Después, MuW no vuelve a mencionarlo. |
| 23 | Done | Fatto | Erledigt | C'est fait | Hecho |
| 24 | Undo | Annulla | Rückgängig | Annuler | Deshacer |
| 25 | Goals are paused | Obiettivi in pausa | Ziele sind pausiert | Objectifs en pause | Objetivos en pausa |
| 26 | Goals and records | Obiettivi e record | Ziele und Rekorde | Objectifs et records | Objetivos y récords |
| 27 | Paused. They come back when you turn them on. | In pausa. Tornano quando li riaccendi. | Pausiert. Sie kommen zurück, wenn du sie wieder einschaltest. | En pause. Ils reviennent quand tu les réactives. | En pausa. Vuelven cuando los reactives. |
| 28 | Turn back on | Riaccendi | Wieder einschalten | Réactiver | Reactivar |
| 29 | Unlock «My pregnancy» | Sblocca «La mia gravidanza» | «Meine Schwangerschaft» entsperren | Déverrouiller «Ma grossesse» | Desbloquear «Mi embarazo» |

### Secondo gruppo — visite, promemoria, calendario (approvato dall'utente il 2026-12-23, «Sì, approvo»)

Elenco e scheda della visita (30–38, 47), promemoria (39–40),
calendario del telefono (41–46). Riusati: «Add» e il testo del permesso
negato di TASK-635 (righe 7 e 11), «Add a note» di TASK-673.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 30 | Visits | Visite | Termine | Rendez-vous | Citas |
| 31 | Add a visit | Aggiungi una visita | Termin hinzufügen | Ajouter un rendez-vous | Añadir una cita |
| 32 | Title | Titolo | Titel | Titre | Título |
| 33 | Date | Data | Datum | Date | Fecha |
| 34 | Time (optional) | Ora (facoltativa) | Uhrzeit (optional) | Heure (facultative) | Hora (opcional) |
| 35 | Questions to ask, what you were told… | Le domande da fare, cosa ti hanno detto… | Fragen, die du stellen möchtest, was dir gesagt wurde … | Les questions à poser, ce qu'on t'a dit… | Las preguntas que quieres hacer, lo que te dijeron… |
| 36 | Add the visits you have been given. MuW has no ready-made list: visits and tests change from country to country. | Aggiungi le visite che ti hanno dato. MuW non ha un elenco già pronto: visite ed esami cambiano da Paese a Paese. | Trag die Termine ein, die du bekommen hast. MuW hat keine fertige Liste: Termine und Untersuchungen sind von Land zu Land verschieden. | Ajoute les rendez-vous qu'on t'a donnés. MuW n'a pas de liste toute faite : les rendez-vous et les examens changent d'un pays à l'autre. | Añade las citas que te hayan dado. MuW no tiene una lista hecha: las citas y las pruebas cambian de un país a otro. |
| 37 | Upcoming | In arrivo | Anstehend | À venir | Próximas |
| 38 | Past | Passate | Vergangen | Passés | Pasadas |
| 39 | Remind me the day before | Avvisami il giorno prima | Am Vortag erinnern | Me prévenir la veille | Avísame el día antes |
| 40 | The notification says only «A note for you». | La notifica dice solo «Una nota per te». | Die Mitteilung sagt nur «Eine Notiz für dich». | La notification dit seulement «Une note pour toi». | La notificación solo dice «Una nota para ti». |
| 41 | Add to my phone's calendar | Aggiungi al calendario del telefono | Zum Kalender meines Telefons hinzufügen | Ajouter au calendrier de mon téléphone | Añadir al calendario de mi teléfono |
| 42 | Title in the calendar | Titolo nel calendario | Titel im Kalender | Titre dans le calendrier | Título en el calendario |
| 43 | Appointment | Appuntamento | Termin | Rendez-vous | Cita |
| 44 | Your phone's calendar may be synced with iCloud or Google, or shared with other people. Once the visit is there, MuW no longer controls who sees it. Only the title, the date and the time are written: never your note. | Il calendario del telefono può essere sincronizzato con iCloud o Google, o condiviso con altre persone. Una volta lì, MuW non controlla più chi vede la visita. Vengono scritti solo il titolo, la data e l'ora: mai la tua nota. | Der Kalender deines Telefons kann mit iCloud oder Google synchronisiert oder mit anderen geteilt sein. Sobald der Termin dort steht, hat MuW keinen Einfluss mehr darauf, wer ihn sieht. Eingetragen werden nur Titel, Datum und Uhrzeit: nie deine Notiz. | Le calendrier de ton téléphone peut être synchronisé avec iCloud ou Google, ou partagé avec d'autres personnes. Une fois le rendez-vous inscrit, MuW ne contrôle plus qui le voit. Seuls le titre, la date et l'heure sont inscrits : jamais ta note. | El calendario de tu teléfono puede estar sincronizado con iCloud o Google, o compartido con otras personas. Una vez allí, MuW ya no controla quién ve la cita. Solo se escriben el título, la fecha y la hora: nunca tu nota. |
| 45 | In your phone's calendar | Nel calendario del telefono | Im Kalender deines Telefons | Dans le calendrier de ton téléphone | En el calendario de tu teléfono |
| 46 | Remove from the calendar | Togli dal calendario | Aus dem Kalender entfernen | Retirer du calendrier | Quitar del calendario |
| 47 | Delete this visit | Elimina questa visita | Diesen Termin löschen | Supprimer ce rendez-vous | Eliminar esta cita |

### Terzo gruppo — allenarsi: avviso, segnali, intensità (in attesa di approvazione)

Contenuto di salute: resta spento fino al parere (scelta 10), e ogni
cambio chiesto da chi dà il parere torna all'utente. L'avviso della
prima volta (48–49, col titolo «Before you start» di TASK-673), i
segnali per cui fermarsi (50–59, più «Headache» di TASK-673, riga 14),
la riga della fonte (60), l'intensità (61–63), i minuti (64–65). Fonte
dei segnali: ACOG, «Exercise During Pregnancy», letta il 2026-12-23.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 48 | Talk to your midwife or doctor before you start or keep training. What you find here is general information from the sources named on each page: it does not replace them. | Parla con l'ostetrica o il medico che ti segue prima di iniziare o continuare ad allenarti. Quello che trovi qui sono informazioni generali prese dalle fonti indicate in ogni pagina: non li sostituiscono. | Sprich mit deiner Hebamme, deiner Ärztin oder deinem Arzt, bevor du mit dem Training beginnst oder weitermachst. Was du hier findest, sind allgemeine Informationen aus den Quellen, die auf jeder Seite genannt sind: Sie ersetzen sie nicht. | Parle à ta sage-femme ou à ton médecin avant de commencer ou de continuer à t'entraîner. Ce que tu trouves ici, ce sont des informations générales tirées des sources indiquées sur chaque page : elles ne les remplacent pas. | Habla con tu matrona o tu médico antes de empezar o de seguir entrenando. Lo que encuentras aquí es información general tomada de las fuentes indicadas en cada página: no los sustituye. |
| 49 | I understand | Ho capito | Verstanden | J'ai compris | Entendido |
| 50 | When to stop | Quando fermarti | Wann du aufhören solltest | Quand t'arrêter | Cuándo parar |
| 51 | Stop and contact your midwife or doctor if you notice any of these while you exercise: | Fermati e contatta l'ostetrica o il medico che ti segue se durante l'esercizio noti uno di questi segnali: | Hör auf und wende dich an deine Hebamme, deine Ärztin oder deinen Arzt, wenn du beim Training eines dieser Zeichen bemerkst: | Arrête-toi et contacte ta sage-femme ou ton médecin si tu remarques l'un de ces signes pendant l'effort : | Para y contacta con tu matrona o tu médico si notas alguna de estas señales mientras haces ejercicio: |
| 52 | Bleeding from the vagina | Perdite di sangue dalla vagina | Blutungen aus der Scheide | Saignements vaginaux | Sangrado vaginal |
| 53 | Feeling dizzy or faint | Giramenti di testa o senso di svenimento | Schwindel oder das Gefühl, ohnmächtig zu werden | Vertiges ou sensation de malaise | Mareo o sensación de desmayo |
| 54 | Shortness of breath before you start | Fiato corto prima ancora di cominciare | Atemnot schon vor dem Training | Essoufflement avant même de commencer | Falta de aire antes de empezar |
| 55 | Chest pain | Dolore al petto | Schmerzen in der Brust | Douleur dans la poitrine | Dolor en el pecho |
| 56 | Muscle weakness | Debolezza muscolare | Muskelschwäche | Faiblesse musculaire | Debilidad muscular |
| 57 | Calf pain or swelling | Dolore o gonfiore al polpaccio | Schmerzen oder Schwellung in der Wade | Douleur ou gonflement du mollet | Dolor o hinchazón en la pantorrilla |
| 58 | Regular, painful contractions | Contrazioni regolari e dolorose | Regelmäßige, schmerzhafte Wehen | Contractions régulières et douloureuses | Contracciones regulares y dolorosas |
| 59 | Fluid leaking or gushing from the vagina | Perdita di liquido dalla vagina | Flüssigkeit, die aus der Scheide austritt | Perte de liquide par le vagin | Pérdida de líquido por la vagina |
| 60 | Source: {source} · read {date} | Fonte: {source} · letta il {date} | Quelle: {source} · gelesen am {date} | Source : {source} · lue le {date} | Fuente: {source} · leída el {date} |
| 61 | How hard | Quanto forte | Wie intensiv | Quelle intensité | Con qué intensidad |
| 62 | The sources describe moderate effort like this: you can talk, but you could not sing. | Le fonti descrivono così lo sforzo moderato: riesci a parlare, ma non riusciresti a cantare. | Die Quellen beschreiben moderate Anstrengung so: Du kannst sprechen, aber nicht singen. | Les sources décrivent ainsi l'effort modéré : tu peux parler, mais tu ne pourrais pas chanter. | Las fuentes describen así el esfuerzo moderado: puedes hablar, pero no podrías cantar. |
| 63 | MuW shows no maximum heart rate here: none of the sources it read gives one. | Qui MuW non mostra un battito massimo: nessuna delle fonti lette ne indica uno. | MuW zeigt hier keine maximale Herzfrequenz: Keine der gelesenen Quellen nennt eine. | MuW n'affiche ici aucune fréquence cardiaque maximale : aucune des sources lues n'en donne. | MuW no muestra aquí una frecuencia cardíaca máxima: ninguna de las fuentes leídas da una. |
| 64 | This week: {n} min | Questa settimana: {n} min | Diese Woche: {n} Min. | Cette semaine : {n} min | Esta semana: {n} min |
| 65 | ACOG, the NHS, the UK Chief Medical Officers and the WHO suggest at least 150 minutes of moderate activity a week in a pregnancy without complications. Ask your midwife or doctor what fits you. | ACOG, NHS, i Chief Medical Officers del Regno Unito e l'OMS indicano almeno 150 minuti la settimana di attività moderata in una gravidanza senza complicazioni. Chiedi all'ostetrica o al medico che ti segue che cosa va bene per te. | ACOG, NHS, die Chief Medical Officers des Vereinigten Königreichs und die WHO nennen mindestens 150 Minuten moderate Bewegung pro Woche bei einer Schwangerschaft ohne Komplikationen. Frag deine Hebamme, deine Ärztin oder deinen Arzt, was für dich passt. | L'ACOG, le NHS, les Chief Medical Officers du Royaume-Uni et l'OMS indiquent au moins 150 minutes d'activité modérée par semaine pour une grossesse sans complications. Demande à ta sage-femme ou à ton médecin ce qui te convient. | El ACOG, el NHS, los Chief Medical Officers del Reino Unido y la OMS indican al menos 150 minutos semanales de actividad moderada en un embarazo sin complicaciones. Pregunta a tu matrona o a tu médico qué te conviene. |

## Scelte tecniche (dell'agente, su delega; vanno in ADR-0496)

*(in scrittura)*

## Legami

- **TASK-673** (ciclo, ADR-0491): cartella fuori dal backup, blocco,
  promemoria neutro, foglio del giorno. Con una gravidanza segnata le
  stime del ciclo e il suo promemoria si fermano (da concordare con la
  sessione di 673 quando ci sarà il codice).
- **TASK-674** (misure una volta al mese): il gancio `measuresPaused`
  resta uno solo; la risposta «è segnata una gravidanza» la dà questo
  task.
- **TASK-489, 647, 652, 624**: peso, calorie, «Trend», misure (regola 6).
- **TASK-603** («Ready today?»), **491** (Coach), piani di palestra e di
  corsa: suggerimenti di sforzo.
- **TASK-634** (Prevenzione), **531 / 584** (yoga), **466 / 520**
  (stretching), **676** (Pilates): contenuti da segnare o da proporre.
- **TASK-635** (calendario del telefono): le visite.
- **TASK-648, 574**: esportazioni, da cui questi dati restano fuori.

Privacy: righe nuove nell'informativa prima dell'accensione; turno del
Coordinatore dopo 656, 597 e 673.

## Dove si riparte

Parte 0 in corso: le domande all'utente, una alla volta.
