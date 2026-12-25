# TASK-686 — «My pregnancy»: la gravidanza e il rientro dopo il parto

**Stato**: Parte 0 chiusa il 2026-12-25 (solo documenti): dieci scelte
dell'utente, 173 testi in cinque lingue e cinque righe di privacy
approvati; due richieste di parere pronte, da mandare dall'utente; lista
dei pezzi A–H proposta al Coordinatore. Nessun codice.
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

### Terzo gruppo — allenarsi: avviso, segnali, intensità (approvato dall'utente il 2026-12-23, «Sì, approvo»)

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

### Quarto gruppo — sport, esercizi da evitare, routine (approvato dall'utente il 2026-12-25, «Sì, approvo»)

Contenuto di salute: spento fino al parere (scelta 10). La pagina degli
sport (66–79), gli esercizi da evitare (80–87), le tre routine (88–96).
I nomi dei singoli sport sono quelli che l'app ha già. Sotto ogni
blocco la riga della fonte (60). Due righe in più rispetto alle scelte
5 e 6, dette all'utente: le attività che l'ACOG indica come le più
adatte (78) e l'inizio graduale per chi non si allenava (79). In
italiano la pagina si chiama «Esercizi da evitare» e non «da saltare»,
perché «saltare» vuol dire anche fare un salto. Il motivo «a testa in
giù» (86–87) non è nominato da una fonte letta: la riga lo dice, e va
nella richiesta di parere. I nomi delle routine (90, 92, 94) compaiono
solo dentro la sezione: la sessione salvata non porta né il nome né un
identificativo della routine (condizione tecnica della scelta 6).

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 66 | Sports and activities | Sport e attività | Sport und Aktivitäten | Sports et activités | Deportes y actividades |
| 67 | MuW does not block any sport and does not tell you what is right for you. Here is what the sources say: decide with your midwife or doctor. | MuW non blocca nessuno sport e non ti dice che cosa va bene per te. Qui trovi che cosa dicono le fonti: decidi con l'ostetrica o il medico che ti segue. | MuW sperrt keine Sportart und sagt dir nicht, was für dich richtig ist. Hier steht, was die Quellen sagen: Entscheide mit deiner Hebamme, deiner Ärztin oder deinem Arzt. | MuW ne bloque aucun sport et ne te dit pas ce qui te convient. Voici ce que disent les sources : décide avec ta sage-femme ou ton médecin. | MuW no bloquea ningún deporte y no te dice qué te conviene. Aquí tienes lo que dicen las fuentes: decide con tu matrona o tu médico. |
| 68 | Contact sports | Sport di contatto | Kontaktsportarten | Sports de contact | Deportes de contacto |
| 69 | ACOG lists them among the activities to avoid, because of the risk of a blow to the abdomen. It names ice hockey, boxing, soccer and basketball. | L'ACOG li mette fra le attività da evitare, per il rischio di un colpo alla pancia. Nomina hockey su ghiaccio, pugilato, calcio e pallacanestro. | ACOG zählt sie zu den Aktivitäten, die man meiden sollte, wegen des Risikos eines Schlags auf den Bauch. Genannt werden Eishockey, Boxen, Fußball und Basketball. | L'ACOG les place parmi les activités à éviter, à cause du risque de coup à l'abdomen. Il cite le hockey sur glace, la boxe, le football et le basket-ball. | El ACOG los incluye entre las actividades que conviene evitar, por el riesgo de un golpe en el abdomen. Nombra el hockey sobre hielo, el boxeo, el fútbol y el baloncesto. |
| 70 | Activities with a risk of falling | Attività con rischio di caduta | Aktivitäten mit Sturzrisiko | Activités avec un risque de chute | Actividades con riesgo de caída |
| 71 | ACOG lists them among the activities to avoid. It names downhill skiing, water skiing, surfing, off-road cycling, gymnastics and horseback riding. | L'ACOG le mette fra le attività da evitare. Nomina sci di discesa, sci nautico, surf, bici fuoristrada, ginnastica artistica ed equitazione. | ACOG zählt sie zu den Aktivitäten, die man meiden sollte. Genannt werden Abfahrtsski, Wasserski, Surfen, Radfahren im Gelände, Turnen und Reiten. | L'ACOG les place parmi les activités à éviter. Il cite le ski alpin, le ski nautique, le surf, le vélo tout-terrain, la gymnastique et l'équitation. | El ACOG las incluye entre las actividades que conviene evitar. Nombra el esquí alpino, el esquí acuático, el surf, el ciclismo de montaña, la gimnasia y la equitación. |
| 72 | The sources MuW read do not name these. They are here because a fall is possible in them too: talk about them with your midwife or doctor. | Le fonti lette da MuW non nominano questi sport. Sono qui perché anche in questi si può cadere: parlane con l'ostetrica o il medico che ti segue. | Die Quellen, die MuW gelesen hat, nennen diese Sportarten nicht. Sie stehen hier, weil man auch dabei stürzen kann: Sprich darüber mit deiner Hebamme, deiner Ärztin oder deinem Arzt. | Les sources lues par MuW ne citent pas ces sports. Ils sont ici parce qu'on peut aussi y chuter : parles-en à ta sage-femme ou à ton médecin. | Las fuentes que MuW ha leído no nombran estos deportes. Están aquí porque en ellos también es posible caerse: háblalo con tu matrona o tu médico. |
| 73 | Racquet sports | Sport con la racchetta | Schlägersportarten | Sports de raquette | Deportes de raqueta |
| 74 | The sources differ. ACOG says that if you are an experienced player you may be able to continue, after talking to your doctor. The NHS's Best Start in Life lists tennis and squash among the sports to avoid. | Le fonti non concordano. Per l'ACOG chi gioca già da tempo può forse continuare, dopo averne parlato con il medico. «Best Start in Life» dell'NHS mette tennis e squash fra gli sport da evitare. | Die Quellen sind sich nicht einig. Wer schon lange spielt, kann laut ACOG möglicherweise weitermachen, nach Rücksprache mit der Ärztin oder dem Arzt. «Best Start in Life» des NHS zählt Tennis und Squash zu den Sportarten, die man meiden sollte. | Les sources ne sont pas d'accord. Pour l'ACOG, si tu joues depuis longtemps, tu peux peut-être continuer, après en avoir parlé à ton médecin. «Best Start in Life» du NHS place le tennis et le squash parmi les sports à éviter. | Las fuentes no coinciden. Según el ACOG, si ya juegas desde hace tiempo quizá puedas seguir, tras hablarlo con tu médico. «Best Start in Life» del NHS incluye el tenis y el squash entre los deportes que conviene evitar. |
| 75 | At altitude | In quota | In der Höhe | En altitude | En altitud |
| 76 | ACOG lists activity above 6,000 feet (about 1,800 m) among those to avoid, if you do not already live at altitude. The NHS's Best Start in Life says not to exercise above 2,500 m until your body has got used to the altitude. | L'ACOG mette fra le attività da evitare quelle sopra i 6.000 piedi (circa 1.800 m), se non vivi già in quota. «Best Start in Life» dell'NHS dice di non fare esercizio sopra i 2.500 m finché il corpo non si è abituato alla quota. | ACOG zählt Aktivitäten oberhalb von 6.000 Fuß (etwa 1.800 m) zu denen, die man meiden sollte, wenn du nicht ohnehin in der Höhe lebst. «Best Start in Life» des NHS sagt, oberhalb von 2.500 m nicht zu trainieren, bis sich dein Körper an die Höhe gewöhnt hat. | L'ACOG place parmi les activités à éviter celles pratiquées au-dessus de 6 000 pieds (environ 1 800 m), si tu ne vis pas déjà en altitude. «Best Start in Life» du NHS dit de ne pas faire d'exercice au-dessus de 2 500 m tant que ton corps ne s'est pas habitué à l'altitude. | El ACOG incluye entre las actividades que conviene evitar las que se hacen por encima de 6000 pies (unos 1800 m), si no vives ya en altitud. «Best Start in Life» del NHS dice que no hagas ejercicio por encima de 2500 m hasta que tu cuerpo se haya acostumbrado a la altitud. |
| 77 | ACOG's list also has: skydiving, scuba diving, hot yoga and hot Pilates. | Nell'elenco dell'ACOG ci sono anche: paracadutismo, immersioni con le bombole, yoga e Pilates «caldi». | Auf der Liste von ACOG stehen außerdem: Fallschirmspringen, Gerätetauchen, Hot Yoga und Hot Pilates. | La liste de l'ACOG comprend aussi : le parachutisme, la plongée sous-marine, le yoga et le Pilates « chauds ». | La lista del ACOG incluye también: paracaidismo, buceo, yoga y Pilates «calientes». |
| 78 | Activities ACOG names as well suited to pregnancy: walking, swimming and water workouts, stationary cycling, modified yoga and modified Pilates. | Le attività che l'ACOG indica come le più adatte in gravidanza: camminata, nuoto e ginnastica in acqua, cyclette, yoga e Pilates adattati. | Aktivitäten, die ACOG als besonders geeignet in der Schwangerschaft nennt: Gehen, Schwimmen und Wassergymnastik, Heimtrainer, angepasstes Yoga und angepasstes Pilates. | Les activités que l'ACOG indique comme les mieux adaptées à la grossesse : la marche, la natation et la gym aquatique, le vélo d'appartement, le yoga et le Pilates adaptés. | Las actividades que el ACOG indica como las más adecuadas en el embarazo: caminar, nadar y hacer ejercicio en el agua, bicicleta estática, yoga y Pilates adaptados. |
| 79 | If you were not active before, ACOG suggests starting with as little as 5 minutes a day and adding 5 minutes each week. | Se prima non ti allenavi, l'ACOG indica di cominciare anche con 5 minuti al giorno e di aggiungerne 5 ogni settimana. | Wenn du vorher nicht aktiv warst, nennt ACOG einen Einstieg mit nur 5 Minuten am Tag und jede Woche 5 Minuten mehr. | Si tu ne faisais pas de sport avant, l'ACOG indique de commencer par 5 minutes par jour et d'en ajouter 5 chaque semaine. | Si antes no hacías ejercicio, el ACOG indica empezar con tan solo 5 minutos al día y añadir 5 cada semana. |
| 80 | Exercises to skip | Esercizi da evitare | Übungen zum Auslassen | Exercices à éviter | Ejercicios a evitar |
| 81 | MuW's exercises that go against what the sources say, by reason. MuW put this list together and it may miss something: ask your midwife or doctor about any exercise you are unsure of. | Gli esercizi di MuW che vanno contro quello che dicono le fonti, divisi per motivo. L'elenco l'ha preparato MuW e può mancare qualcosa: chiedi all'ostetrica o al medico che ti segue per ogni esercizio su cui hai un dubbio. | Übungen aus MuW, die dem widersprechen, was die Quellen sagen, nach Grund geordnet. MuW hat diese Liste zusammengestellt, und es kann etwas fehlen: Frag deine Hebamme, deine Ärztin oder deinen Arzt bei jeder Übung, bei der du unsicher bist. | Les exercices de MuW qui vont à l'encontre de ce que disent les sources, classés par raison. MuW a préparé cette liste et il peut en manquer : demande à ta sage-femme ou à ton médecin pour tout exercice qui te fait hésiter. | Los ejercicios de MuW que van en contra de lo que dicen las fuentes, por motivo. MuW ha preparado esta lista y puede faltar alguno: pregunta a tu matrona o a tu médico por cualquier ejercicio que te genere dudas. |
| 82 | Lying flat on your back | Sdraiarsi sulla schiena | Flach auf dem Rücken liegen | S'allonger sur le dos | Tumbarse boca arriba |
| 83 | ACOG says to avoid it as much as possible. The NHS's Best Start in Life says after 16 weeks; nhs.uk says in later pregnancy, for more than a few minutes. The sources do not give the same week. | Per l'ACOG è da evitare il più possibile. Per «Best Start in Life» dell'NHS dopo le 16 settimane; per nhs.uk nella gravidanza avanzata, per più di qualche minuto. Le fonti non danno la stessa settimana. | Laut ACOG möglichst vermeiden. Laut «Best Start in Life» des NHS nach 16 Wochen; laut nhs.uk in der späteren Schwangerschaft, länger als ein paar Minuten. Die Quellen nennen nicht dieselbe Woche. | Pour l'ACOG, à éviter autant que possible. Pour «Best Start in Life» du NHS, après 16 semaines ; pour nhs.uk, à un stade avancé de la grossesse, plus de quelques minutes. Les sources ne donnent pas la même semaine. | Según el ACOG, conviene evitarlo en lo posible. Según «Best Start in Life» del NHS, después de las 16 semanas; según nhs.uk, en el embarazo avanzado, durante más de unos minutos. Las fuentes no dan la misma semana. |
| 84 | Jumps and hard impacts | Salti e impatti forti | Sprünge und harte Stöße | Sauts et impacts forts | Saltos e impactos fuertes |
| 85 | ACOG says joints are looser in pregnancy and advises against jerky, bouncy or high-impact movements. | L'ACOG dice che in gravidanza le articolazioni sono più lasse e sconsiglia movimenti a scatti, rimbalzi e impatti forti. | ACOG sagt, dass die Gelenke in der Schwangerschaft lockerer sind, und rät von ruckartigen, federnden oder stoßintensiven Bewegungen ab. | L'ACOG dit que les articulations sont plus lâches pendant la grossesse et déconseille les mouvements brusques, les rebonds et les impacts forts. | El ACOG dice que en el embarazo las articulaciones están más laxas y desaconseja los movimientos bruscos, los rebotes y los impactos fuertes. |
| 86 | Upside down | A testa in giù | Kopfüber | Tête en bas | Cabeza abajo |
| 87 | ACOG says balance changes in pregnancy and a fall is more likely. The sources MuW read do not name single positions: MuW put here the ones where you are upside down. | L'ACOG dice che in gravidanza l'equilibrio cambia e cadere è più facile. Le fonti lette da MuW non nominano le singole posizioni: MuW ha messo qui quelle a testa in giù. | ACOG sagt, dass sich das Gleichgewicht in der Schwangerschaft verändert und ein Sturz wahrscheinlicher ist. Die Quellen, die MuW gelesen hat, nennen keine einzelnen Positionen: MuW hat hier die Kopfüber-Positionen eingeordnet. | L'ACOG dit que l'équilibre change pendant la grossesse et qu'une chute est plus probable. Les sources lues par MuW ne citent pas de positions précises : MuW a placé ici celles où tu as la tête en bas. | El ACOG dice que en el embarazo el equilibrio cambia y es más fácil caerse. Las fuentes que MuW ha leído no nombran posturas concretas: MuW ha puesto aquí aquellas en las que estás cabeza abajo. |
| 88 | Three gentle routines | Tre routine tranquille | Drei ruhige Routinen | Trois routines douces | Tres rutinas suaves |
| 89 | Made with exercises MuW already has: none lying on your back for long, no jumps, nothing upside down. They are the same for everyone, not a programme made for you. | Fatte con esercizi che MuW ha già: nessuno a lungo sulla schiena, niente salti, niente a testa in giù. Sono uguali per chiunque, non un programma fatto per te. | Zusammengestellt aus Übungen, die MuW schon hat: keine mit langem Liegen auf dem Rücken, keine Sprünge, nichts kopfüber. Sie sind für alle gleich, kein Programm, das für dich gemacht wurde. | Composées avec des exercices que MuW a déjà : aucun longtemps sur le dos, pas de sauts, rien la tête en bas. Elles sont les mêmes pour tout le monde, pas un programme fait pour toi. | Hechas con ejercicios que MuW ya tiene: ninguno mucho tiempo boca arriba, sin saltos, nada cabeza abajo. Son iguales para todo el mundo, no un programa hecho para ti. |
| 90 | Gentle mobility | Mobilità dolce | Sanfte Mobilität | Mobilité en douceur | Movilidad suave |
| 91 | Standing and on a chair: neck, shoulders, back, hips, calves. | In piedi e sulla sedia: collo, spalle, schiena, anche, polpacci. | Im Stehen und auf dem Stuhl: Nacken, Schultern, Rücken, Hüften, Waden. | Debout et sur une chaise : cou, épaules, dos, hanches, mollets. | De pie y en una silla: cuello, hombros, espalda, caderas, pantorrillas. |
| 92 | Light strength | Forza leggera | Leichte Kraft | Renforcement léger | Fuerza ligera |
| 93 | Bodyweight or with a band. | A corpo libero o con l'elastico. | Mit dem eigenen Körpergewicht oder mit Band. | Au poids du corps ou avec un élastique. | Con el peso del cuerpo o con una goma elástica. |
| 94 | Breathe and relax | Respiro e rilassamento | Atmen und entspannen | Respirer et se détendre | Respirar y relajarse |
| 95 | Seated and on all fours. | Da seduti e a quattro zampe. | Im Sitzen und im Vierfüßlerstand. | En position assise et à quatre pattes. | En posición sentada y a cuatro patas. |
| 96 | When you finish, it is saved like any other stretching or yoga session: nothing in it mentions your pregnancy. | Quando finisci, viene salvata come una qualsiasi sessione di stretching o di yoga: niente, lì, nomina la gravidanza. | Wenn du fertig bist, wird sie wie jede andere Dehn- oder Yoga-Einheit gespeichert: Nichts darin erwähnt deine Schwangerschaft. | Quand tu as terminé, elle est enregistrée comme n'importe quelle séance d'étirements ou de yoga : rien n'y mentionne ta grossesse. | Cuando terminas, se guarda como cualquier otra sesión de estiramientos o de yoga: nada en ella menciona tu embarazo. |

### Quinto gruppo — la pagina del cibo (approvato dall'utente il 2026-12-25, «Sì, approvo»)

Contenuto di salute: spento fino al parere (scelta 10). Apertura
(97–99), dove le fonti concordano (100–109), dove non concordano
(110–129: 112–113 le due colonne, poi per ogni cibo il nome e che cosa
dice ciascuna fonte; «To avoid», riga 116, vale per l'ISS su salumi e
pesce affumicato), pochi punti fermi (130–134), fonti e licenze
(135–137). Dette all'utente: gli integratori di vitamina A (107)
sono aggiunti all'elenco perché NHS e ISS concordano; dell'acido folico
(132) la riga dà solo la dose su cui le tre fonti concordano e non la
durata, che non è la stessa; la riga 99 dice da quali Paesi vengono le
fonti, finché per Germania, Francia e Spagna non se ne legge una
nazionale (scelta 7); la riga 136 è la formula della licenza aperta
dell'NHS e resta in inglese in tutte le lingue; la riga dei formaggi
(121–122) riporta due frasi che parlano di formaggi diversi, e la
tabella va riletta sulle due pagine prima dell'accensione. I PDF delle
linee guida dell'ISS portano «© ISS»: i fatti sono ridetti con parole
nostre citando la fonte; la riga 137 vale solo per EpiCentro.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 97 | Food | Cibo | Essen | Alimentation | Alimentación |
| 98 | What some official sources say about food in pregnancy. They do not agree on everything, and guidance changes from country to country: follow your country's and what your midwife or doctor tells you. | Che cosa dicono alcune fonti ufficiali sul cibo in gravidanza. Non concordano su tutto, e le indicazioni cambiano da Paese a Paese: segui quelle del tuo Paese e quello che ti dice l'ostetrica o il medico che ti segue. | Was einige offizielle Quellen über Essen in der Schwangerschaft sagen. Sie sind sich nicht in allem einig, und die Empfehlungen sind von Land zu Land verschieden: Halte dich an die deines Landes und an das, was dir deine Hebamme, deine Ärztin oder dein Arzt sagt. | Ce que disent quelques sources officielles sur l'alimentation pendant la grossesse. Elles ne sont pas d'accord sur tout, et les recommandations changent d'un pays à l'autre : suis celles de ton pays et ce que te dit ta sage-femme ou ton médecin. | Lo que dicen algunas fuentes oficiales sobre la alimentación en el embarazo. No coinciden en todo, y las recomendaciones cambian de un país a otro: sigue las de tu país y lo que te diga tu matrona o tu médico. |
| 99 | This page reports sources from the United Kingdom and Italy, plus EFSA and the WHO. | Questa pagina riporta fonti del Regno Unito e dell'Italia, più l'EFSA e l'OMS. | Diese Seite gibt Quellen aus dem Vereinigten Königreich und aus Italien wieder, dazu die EFSA und die WHO. | Cette page reprend des sources du Royaume-Uni et d'Italie, ainsi que l'EFSA et l'OMS. | Esta página recoge fuentes del Reino Unido y de Italia, además de la EFSA y la OMS. |
| 100 | Where the sources agree | Dove le fonti concordano | Worin sich die Quellen einig sind | Là où les sources sont d'accord | En qué coinciden las fuentes |
| 101 | The NHS and the ISS both say to avoid: | NHS e ISS dicono entrambi di evitare: | NHS und ISS sagen beide, Folgendes zu meiden: | Le NHS et l'ISS disent tous deux d'éviter : | El NHS y el ISS dicen ambos que conviene evitar: |
| 102 | Raw or undercooked meat | Carne cruda o poco cotta | Rohes oder nicht durchgegartes Fleisch | La viande crue ou peu cuite | Carne cruda o poco hecha |
| 103 | Liver | Fegato | Leber | Le foie | Hígado |
| 104 | Raw milk | Latte crudo | Rohmilch | Le lait cru | Leche cruda |
| 105 | Raw fish and raw shellfish | Pesce e frutti di mare crudi | Roher Fisch und rohe Meeresfrüchte | Le poisson et les fruits de mer crus | Pescado y marisco crudos |
| 106 | Swordfish and shark | Pesce spada e squalo | Schwertfisch und Hai | L'espadon et le requin | Pez espada y tiburón |
| 107 | Vitamin A supplements | Integratori di vitamina A | Präparate mit Vitamin A | Les compléments de vitamine A | Suplementos de vitamina A |
| 108 | They also say to wash fruit and vegetables well. | Dicono anche di lavare bene frutta e verdura. | Sie sagen auch, Obst und Gemüse gründlich zu waschen. | Ils disent aussi de bien laver les fruits et les légumes. | También dicen que hay que lavar bien la fruta y la verdura. |
| 109 | Alcohol: the NHS and the ISS say no amount is known to be safe, and that the safest choice is not to drink. | Alcol: per NHS e ISS non c'è una quantità che si possa dire sicura, e la scelta più sicura è non bere. | Alkohol: Laut NHS und ISS ist keine Menge als sicher bekannt, und am sichersten ist es, nicht zu trinken. | Alcool : pour le NHS et l'ISS, aucune quantité n'est connue comme sûre, et le choix le plus sûr est de ne pas boire. | Alcohol: según el NHS y el ISS, no se conoce ninguna cantidad segura, y lo más seguro es no beber. |
| 110 | Where they differ | Dove non concordano | Worin sie sich unterscheiden | Là où elles diffèrent | En qué no coinciden |
| 111 | Each line reports what each source says. MuW does not pick one. | Ogni riga riporta che cosa dice ciascuna fonte. MuW non ne sceglie una. | Jede Zeile gibt wieder, was die jeweilige Quelle sagt. MuW wählt keine aus. | Chaque ligne reprend ce que dit chaque source. MuW n'en choisit aucune. | Cada línea recoge lo que dice cada fuente. MuW no elige ninguna. |
| 112 | NHS (United Kingdom) | NHS (Regno Unito) | NHS (Vereinigtes Königreich) | NHS (Royaume-Uni) | NHS (Reino Unido) |
| 113 | ISS (Italy) | ISS (Italia) | ISS (Italien) | ISS (Italie) | ISS (Italia) |
| 114 | Cured meats | Salumi | Rohwurst und Rohschinken | Charcuterie | Embutidos curados |
| 115 | Only if cooked thoroughly | Solo se ben cotti | Nur gut durchgegart | Seulement bien cuite | Solo si están bien cocinados |
| 116 | To avoid | Da evitare | Meiden | À éviter | Evitar |
| 117 | Eggs | Uova | Eier | Œufs | Huevos |
| 118 | Runny too, if they carry the British Lion mark | Anche poco cotte, se hanno il marchio britannico «British Lion» | Auch weich gekocht, wenn sie das britische «British Lion»-Zeichen tragen | Même peu cuits, s'ils portent la marque britannique «British Lion» | También poco hechos, si llevan la marca británica «British Lion» |
| 119 | Avoid or cut down on raw eggs | Evitare o ridurre quelle crude | Rohe Eier meiden oder einschränken | Éviter ou limiter les œufs crus | Evitar o reducir los crudos |
| 120 | Cheese | Formaggi | Käse | Fromages | Quesos |
| 121 | Hard cheeses are fine, also from raw milk | Sì a quelli duri, anche a latte crudo | Hartkäse ja, auch aus Rohmilch | Oui aux fromages à pâte dure, même au lait cru | Sí a los quesos duros, también de leche cruda |
| 122 | Soft cheeses only if you are sure they are pasteurised | Quelli molli solo se di sicuro pastorizzati | Weichkäse nur, wenn er sicher pasteurisiert ist | Les fromages à pâte molle seulement s'ils sont à coup sûr pasteurisés | Los blandos solo si es seguro que están pasteurizados |
| 123 | Smoked fish | Pesce affumicato | Räucherfisch | Poisson fumé | Pescado ahumado |
| 124 | Only if cooked until steaming hot | Solo se cotto fino a essere bollente | Nur, wenn er dampfend heiß durchgegart ist | Seulement s'il est cuit jusqu'à être brûlant | Solo si se cocina hasta que esté muy caliente |
| 125 | Tuna | Tonno | Thunfisch | Thon | Atún |
| 126 | No more than 4 medium cans or 2 steaks a week | Non più di 4 scatolette medie o 2 tranci la settimana | Höchstens 4 mittelgroße Dosen oder 2 Steaks pro Woche | Pas plus de 4 boîtes moyennes ou 2 steaks par semaine | No más de 4 latas medianas o 2 filetes a la semana |
| 127 | No more than 2 medium cans or 1 steak a week | Non più di 2 scatolette medie o 1 trancio la settimana | Höchstens 2 mittelgroße Dosen oder 1 Steak pro Woche | Pas plus de 2 boîtes moyennes ou 1 steak par semaine | No más de 2 latas medianas o 1 filete a la semana |
| 128 | Caffeine | Caffeina | Koffein | Caféine | Cafeína |
| 129 | The NHS and EFSA say no more than 200 mg a day. The ISS (2011) says no more than 300 mg. The WHO says to cut down if you have more than 300 mg a day. | NHS ed EFSA dicono non più di 200 mg al giorno. L'ISS (2011) dice non più di 300 mg. L'OMS dice di ridurre a chi supera i 300 mg al giorno. | NHS und EFSA nennen höchstens 200 mg am Tag. Das ISS (2011) nennt höchstens 300 mg. Die WHO sagt, man solle reduzieren, wenn man mehr als 300 mg am Tag zu sich nimmt. | Le NHS et l'EFSA disent pas plus de 200 mg par jour. L'ISS (2011) dit pas plus de 300 mg. L'OMS dit de réduire au-delà de 300 mg par jour. | El NHS y la EFSA dicen no más de 200 mg al día. El ISS (2011) dice no más de 300 mg. La OMS dice que hay que reducir si se superan los 300 mg al día. |
| 130 | A few fixed points | Pochi punti fermi | Ein paar feste Punkte | Quelques repères | Unos pocos puntos claros |
| 131 | You do not need to eat for two, and pregnancy is not the time for a diet or for losing weight (NHS). | Non serve mangiare per due, e la gravidanza non è il momento di una dieta né di perdere peso (NHS). | Du musst nicht für zwei essen, und die Schwangerschaft ist nicht die Zeit für eine Diät oder zum Abnehmen (NHS). | Pas besoin de manger pour deux, et la grossesse n'est pas le moment de faire un régime ni de perdre du poids (NHS). | No hace falta comer por dos, y el embarazo no es el momento de hacer dieta ni de perder peso (NHS). |
| 132 | Folic acid: the NHS, the ISS and the WHO all indicate 400 micrograms a day. Ask your midwife or doctor from when and until when. Every other supplement is decided with them. | Acido folico: NHS, ISS e OMS indicano tutti 400 microgrammi al giorno. Chiedi all'ostetrica o al medico che ti segue da quando e fino a quando. Ogni altro integratore si decide con loro. | Folsäure: NHS, ISS und WHO nennen alle 400 Mikrogramm am Tag. Frag deine Hebamme, deine Ärztin oder deinen Arzt, ab wann und bis wann. Jedes andere Präparat entscheidest du mit ihnen. | Acide folique : le NHS, l'ISS et l'OMS indiquent tous 400 microgrammes par jour. Demande à ta sage-femme ou à ton médecin à partir de quand et jusqu'à quand. Tout autre complément se décide avec eux. | Ácido fólico: el NHS, el ISS y la OMS indican todos 400 microgramos al día. Pregunta a tu matrona o a tu médico desde cuándo y hasta cuándo. Cualquier otro suplemento se decide con ellos. |
| 133 | MuW shows no calorie numbers and no weight targets here: the sources do not agree on them. | Qui MuW non mostra numeri di calorie né obiettivi di peso: le fonti non concordano. | MuW zeigt hier keine Kalorienzahlen und keine Gewichtsziele: Die Quellen sind sich darüber nicht einig. | MuW n'affiche ici ni chiffres de calories ni objectifs de poids : les sources ne sont pas d'accord. | MuW no muestra aquí cifras de calorías ni objetivos de peso: las fuentes no coinciden. |
| 134 | Your food diary does not warn you about these foods: this page is the only place where MuW talks about them. | Il diario alimentare non ti avvisa su questi cibi: questa pagina è l'unico posto in cui MuW ne parla. | Dein Ernährungstagebuch warnt dich nicht vor diesen Lebensmitteln: Diese Seite ist der einzige Ort, an dem MuW darüber spricht. | Ton journal alimentaire ne t'avertit pas pour ces aliments : cette page est le seul endroit où MuW en parle. | Tu diario de comidas no te avisa sobre estos alimentos: esta página es el único lugar donde MuW habla de ellos. |
| 135 | Sources: {sources} · read {date} | Fonti: {sources} · lette il {date} | Quellen: {sources} · gelesen am {date} | Sources : {sources} · lues le {date} | Fuentes: {sources} · leídas el {date} |
| 136 | Contains public sector information licensed under the Open Government Licence v3.0. | Contains public sector information licensed under the Open Government Licence v3.0. | Contains public sector information licensed under the Open Government Licence v3.0. | Contains public sector information licensed under the Open Government Licence v3.0. | Contains public sector information licensed under the Open Government Licence v3.0. |
| 137 | Includes information from EpiCentro (ISS), licensed under CC BY 4.0. | Contiene informazioni di EpiCentro (ISS), con licenza CC BY 4.0. | Enthält Informationen von EpiCentro (ISS), lizenziert unter CC BY 4.0. | Contient des informations d'EpiCentro (ISS), sous licence CC BY 4.0. | Contiene información de EpiCentro (ISS), con licencia CC BY 4.0. |

### Sesto gruppo — le due figure e le nove tappe (approvato dall'utente il 2026-12-25, «Sì, approvo»)

Contenuto di salute: spento fino al parere (scelta 10). La pagina
(138–146) e le nove tappe, tre righe ciascuna (147–173): 147–149 le
settimane 1–8, 150–152 le 9–12, 153–155 le 13–16, 156–158 le 17–20,
159–161 le 21–24, 162–164 le 25–28, 165–167 le 29–32, 168–170 le 33–36,
171–173 dalla 37. Sotto ogni tappa la riga della fonte (60).

Fonte: ACOG, «How Your Fetus Grows During Pregnancy» (aggiornata a
gennaio 2024, rivista a marzo 2026), riletta nel browser il 2026-12-25.
In fondo alla pagina c'è scritto «Copyright 2026 by the American
College of Obstetricians & Gynecologists. All rights reserved» (letto):
le righe non copiano la pagina, ne scelgono tre fatti per tappa e li
ridicono con parole nostre, citando la fonte. Se questo basti è una
domanda per la richiesta di parere sulle regole.

Scelte dette all'utente: nessuna riga dice «il tuo bambino»; nessuna
riga parla di maschi o femmine (la pagina ne ha due, lasciate fuori);
l'ultima tappa si intitola «From week 37» e non «Weeks 37–40», perché
il conto non si ferma a 40 (scelta 2); niente centimetri, grammi o
paragoni (scelta 8).

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 138 | Week by week | Settimana per settimana | Woche für Woche | Semaine après semaine | Semana a semana |
| 139 | An illustration, not a measurement: every body changes in its own way. | È un'illustrazione, non una misura: ogni corpo cambia a modo suo. | Eine Illustration, keine Messung: Jeder Körper verändert sich auf seine Weise. | Une illustration, pas une mesure : chaque corps change à sa façon. | Es una ilustración, no una medida: cada cuerpo cambia a su manera. |
| 140 | Show the drawing of the uterus and the baby | Mostra il disegno dell'utero e del bambino | Zeichnung von Gebärmutter und Baby anzeigen | Afficher le dessin de l'utérus et du bébé | Mostrar el dibujo del útero y del bebé |
| 141 | A simple drawing, not a picture of your pregnancy: sizes and positions are not to scale. | Un disegno semplice, non un'immagine della tua gravidanza: misure e posizioni non sono in scala. | Eine einfache Zeichnung, kein Bild deiner Schwangerschaft: Größen und Positionen sind nicht maßstabsgetreu. | Un dessin simple, pas une image de ta grossesse : les tailles et les positions ne sont pas à l'échelle. | Un dibujo sencillo, no una imagen de tu embarazo: los tamaños y las posiciones no están a escala. |
| 142 | Week {n} | Settimana {n} | Woche {n} | Semaine {n} | Semana {n} |
| 143 | Weeks {from}–{to} | Settimane {from}–{to} | Wochen {from}–{to} | Semaines {from} à {to} | Semanas {from}–{to} |
| 144 | From week {n} | Dalla settimana {n} | Ab Woche {n} | À partir de la semaine {n} | Desde la semana {n} |
| 145 | In these weeks, usually: | In queste settimane, di solito: | In diesen Wochen, in der Regel: | Pendant ces semaines, en général : | En estas semanas, por lo general: |
| 146 | Every pregnancy has its own pace: what you see here is general information, not a check on yours. | Ogni gravidanza ha i suoi tempi: quello che vedi qui è un'informazione generale, non un controllo sulla tua. | Jede Schwangerschaft hat ihr eigenes Tempo: Was du hier siehst, ist eine allgemeine Information, keine Kontrolle deiner Schwangerschaft. | Chaque grossesse a son rythme : ce que tu vois ici est une information générale, pas un contrôle de la tienne. | Cada embarazo tiene su ritmo: lo que ves aquí es información general, no un control del tuyo. |
| 147 | The brain and the spinal column start to take shape. | Il cervello e la colonna vertebrale cominciano a prendere forma. | Gehirn und Wirbelsäule beginnen, Form anzunehmen. | Le cerveau et la colonne vertébrale commencent à prendre forme. | El cerebro y la columna vertebral empiezan a tomar forma. |
| 148 | The tissue of the heart begins to develop. | Il tessuto del cuore comincia a svilupparsi. | Das Herzgewebe beginnt sich zu entwickeln. | Le tissu du cœur commence à se développer. | El tejido del corazón empieza a desarrollarse. |
| 149 | Hands and feet appear, with fingers and toes still joined. | Compaiono mani e piedi, con le dita ancora unite. | Hände und Füße erscheinen, Finger und Zehen sind noch verbunden. | Les mains et les pieds apparaissent, avec des doigts encore reliés entre eux. | Aparecen las manos y los pies, con los dedos todavía unidos. |
| 150 | Arms, legs, hands and feet have a soft frame of cartilage: bone comes later. | Braccia, gambe, mani e piedi hanno una struttura morbida di cartilagine: l'osso arriva dopo. | Arme, Beine, Hände und Füße haben ein weiches Gerüst aus Knorpel: Knochen kommt später. | Les bras, les jambes, les mains et les pieds ont une structure souple en cartilage : l'os vient plus tard. | Brazos, piernas, manos y pies tienen una estructura blanda de cartílago: el hueso llega después. |
| 151 | The eyelids form and stay shut. | Si formano le palpebre, che restano chiuse. | Die Augenlider bilden sich und bleiben geschlossen. | Les paupières se forment et restent fermées. | Se forman los párpados, que permanecen cerrados. |
| 152 | The kidneys start to work and the fingernails appear. | I reni cominciano a lavorare e compaiono le unghie delle mani. | Die Nieren nehmen ihre Arbeit auf, und die Fingernägel erscheinen. | Les reins commencent à fonctionner et les ongles des mains apparaissent. | Los riñones empiezan a funcionar y aparecen las uñas de las manos. |
| 153 | The bones get harder, above all the long ones. | Le ossa si induriscono, soprattutto quelle lunghe. | Die Knochen werden härter, vor allem die langen. | Les os durcissent, surtout les os longs. | Los huesos se endurecen, sobre todo los largos. |
| 154 | The skin is still very thin: you can see through it. | La pelle è ancora molto sottile: ci si vede attraverso. | Die Haut ist noch sehr dünn und durchscheinend. | La peau est encore très fine : on voit à travers. | La piel es todavía muy fina: se ve a través de ella. |
| 155 | Hearing begins to develop. | L'udito comincia a svilupparsi. | Das Gehör beginnt sich zu entwickeln. | L'ouïe commence à se développer. | El oído empieza a desarrollarse. |
| 156 | The digestive system is at work. | L'apparato digerente funziona. | Das Verdauungssystem arbeitet. | Le système digestif fonctionne. | El aparato digestivo funciona. |
| 157 | On a scan, ears, nose and lips can be told apart. | In un'ecografia si riconoscono orecchie, naso e labbra. | Im Ultraschall sind Ohren, Nase und Lippen zu erkennen. | À l'échographie, on reconnaît les oreilles, le nez et les lèvres. | En una ecografía se reconocen las orejas, la nariz y los labios. |
| 158 | A fine down, called lanugo, starts to cover the body. | Una peluria sottile, la lanugine, comincia a coprire il corpo. | Ein feiner Flaum, das Lanugohaar, beginnt den Körper zu bedecken. | Un fin duvet, le lanugo, commence à recouvrir le corps. | Un vello fino, el lanugo, empieza a cubrir el cuerpo. |
| 159 | Kicks and turns get stronger. | Calci e giravolte si fanno più forti. | Tritte und Drehungen werden kräftiger. | Les coups de pied et les retournements deviennent plus forts. | Las patadas y los giros son más fuertes. |
| 160 | The sucking reflex develops. | Si sviluppa il riflesso di suzione. | Der Saugreflex entwickelt sich. | Le réflexe de succion se développe. | Se desarrolla el reflejo de succión. |
| 161 | The lines that will become fingerprints and footprints form. | Si formano le linee che diventeranno le impronte di mani e piedi. | Es bilden sich die Linien, aus denen Finger- und Fußabdrücke werden. | Les lignes qui deviendront les empreintes des mains et des pieds se forment. | Se forman las líneas que serán las huellas de manos y pies. |
| 162 | A loud sound can cause a startled movement. | Un rumore forte può provocare un movimento di sorpresa. | Ein lautes Geräusch kann eine Schreckbewegung auslösen. | Un bruit fort peut provoquer un sursaut. | Un ruido fuerte puede provocar un sobresalto. |
| 163 | The eyelids can open and close. | Le palpebre possono aprirsi e chiudersi. | Die Augenlider können sich öffnen und schließen. | Les paupières peuvent s'ouvrir et se fermer. | Los párpados pueden abrirse y cerrarse. |
| 164 | The lungs are formed but not yet ready to work outside the uterus. | I polmoni sono formati, ma non ancora pronti a funzionare fuori dall'utero. | Die Lunge ist ausgebildet, aber noch nicht bereit, außerhalb der Gebärmutter zu arbeiten. | Les poumons sont formés, mais pas encore prêts à fonctionner hors de l'utérus. | Los pulmones están formados, pero aún no están listos para funcionar fuera del útero. |
| 165 | Stretching, kicking and grasping movements are possible. | Sono possibili movimenti come stirarsi, scalciare e afferrare. | Bewegungen wie Strecken, Treten und Greifen sind möglich. | Des mouvements comme s'étirer, donner des coups de pied et saisir sont possibles. | Son posibles movimientos como estirarse, dar patadas y agarrar. |
| 166 | The eyes sense changes in light. | Gli occhi avvertono i cambiamenti di luce. | Die Augen nehmen Veränderungen des Lichts wahr. | Les yeux perçoivent les changements de lumière. | Los ojos perciben los cambios de luz. |
| 167 | The lanugo starts to go away. | La lanugine comincia a sparire. | Das Lanugohaar beginnt zu verschwinden. | Le lanugo commence à disparaître. | El lanugo empieza a desaparecer. |
| 168 | The bones harden, while the skull stays soft and flexible. | Le ossa si induriscono, mentre il cranio resta morbido e flessibile. | Die Knochen härten aus, der Schädel bleibt weich und beweglich. | Les os durcissent, tandis que le crâne reste souple et flexible. | Los huesos se endurecen, mientras que el cráneo sigue blando y flexible. |
| 169 | The fingernails reach the fingertips. | Le unghie arrivano alla punta delle dita. | Die Fingernägel reichen bis zu den Fingerspitzen. | Les ongles atteignent le bout des doigts. | Las uñas llegan a la punta de los dedos. |
| 170 | A turn to the head-down position, ready for birth, may happen. | Può avvenire la girata a testa in giù, in posizione per la nascita. | Die Drehung in die Kopflage für die Geburt kann stattfinden. | Le retournement tête en bas, en position pour la naissance, peut avoir lieu. | Puede producirse el giro a la posición cabeza abajo, de cara al nacimiento. |
| 171 | Circulation, muscles and bones have finished developing. | Circolazione, muscoli e ossa hanno completato lo sviluppo. | Kreislauf, Muskeln und Knochen sind fertig entwickelt. | La circulation, les muscles et les os ont terminé leur développement. | La circulación, los músculos y los huesos han completado su desarrollo. |
| 172 | Lungs, brain and nervous system are completing their development. | Polmoni, cervello e sistema nervoso stanno completando lo sviluppo. | Lunge, Gehirn und Nervensystem schließen ihre Entwicklung ab. | Les poumons, le cerveau et le système nerveux achèvent leur développement. | Los pulmones, el cerebro y el sistema nervioso están terminando su desarrollo. |
| 173 | Fat keeps building up under the skin, to keep warm after birth. | Il grasso continua ad accumularsi sotto la pelle, per tenere caldo dopo la nascita. | Unter der Haut lagert sich weiter Fett an, das nach der Geburt warm hält. | La graisse continue de s'accumuler sous la peau, pour tenir chaud après la naissance. | La grasa sigue acumulándose bajo la piel, para mantener el calor después del nacimiento. |

### Righe di privacy (approvate dall'utente il 2026-12-25, «Sì, approvo»)

Una sezione nuova «My pregnancy» nell'informativa
(`apps/mobile/src/about/content/{en,it,de,fr,es}.ts`), dopo quella di
«My cycle». Si scrivono nei file al turno «privacy tuo» del
Coordinatore (dopo 656, 597 e 673), con la data dell'informativa, e
vanno online prima di ogni accensione. La seconda frase di P5 (le
pagine su allenamento, cibo e settimane) entra con l'accensione del
contenuto di salute. I nomi delle cose messe in pausa (P4) sono detti
con parole comuni, non con i nomi delle schermate. La frase di «Ready
today?» già nell'informativa non cambia.

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| P1 | «My pregnancy» is a section you turn on yourself in «Settings». The date you enter there, the week MuW counts from it on your phone, your visits and the notes you write are kept on your phone only: they never reach our server, they are never in a post, in a shared picture or on your profile, and nobody else can see them. None of it reaches any advertising, and no artificial intelligence reads it. | «La mia gravidanza» è una sezione che accendi tu in «Impostazioni». La data che scrivi lì, la settimana che MuW ne ricava sul tuo telefono, le tue visite e le note che scrivi restano solo sul tuo telefono: non arrivano mai al nostro server, non compaiono mai in un post, in un'immagine condivisa o sul tuo profilo, e nessun altro può vederle. Niente di tutto questo arriva alla pubblicità, e nessuna intelligenza artificiale lo legge. | «Meine Schwangerschaft» ist ein Bereich, den du selbst in «Einstellungen» einschaltest. Das Datum, das du dort einträgst, die Woche, die MuW daraus auf deinem Telefon berechnet, deine Termine und die Notizen, die du schreibst, bleiben nur auf deinem Telefon: Sie erreichen nie unseren Server, erscheinen nie in einem Beitrag, in einem geteilten Bild oder auf deinem Profil, und niemand sonst kann sie sehen. Nichts davon gelangt in die Werbung, und keine künstliche Intelligenz liest es. | «Ma grossesse» est une section que tu actives toi-même dans «Réglages». La date que tu y saisis, la semaine que MuW en tire sur ton téléphone, tes rendez-vous et les notes que tu écris restent uniquement sur ton téléphone : ils n'arrivent jamais sur notre serveur, n'apparaissent jamais dans une publication, dans une image partagée ou sur ton profil, et personne d'autre ne peut les voir. Rien de tout cela n'arrive à la publicité, et aucune intelligence artificielle ne le lit. | «Mi embarazo» es una sección que activas tú en «Ajustes». La fecha que escribes allí, la semana que MuW calcula con ella en tu teléfono, tus citas y las notas que escribes se quedan solo en tu teléfono: nunca llegan a nuestro servidor, nunca aparecen en una publicación, en una imagen compartida ni en tu perfil, y nadie más puede verlos. Nada de esto llega a la publicidad, y ninguna inteligencia artificial lo lee. |
| P2 | MuW keeps this data out of your phone's backup, so it exists only on this phone: if you change phone, lose it or delete the app, the data is gone. It belongs to the account signed in on the phone: another account on the same phone does not see it. «Close this section» stops the count and every reminder and keeps your visits and notes on this phone; «Close it and delete everything» removes all of it from this phone at once, and so does deleting the account in the app. MuW asks no reason and sends nothing about it to our server. | MuW tiene questi dati fuori dal backup del telefono, quindi esistono solo su questo telefono: se cambi telefono, lo perdi o elimini l'app, i dati si perdono. Appartengono all'account entrato sul telefono: un altro account sullo stesso telefono non li vede. «Chiudi questa sezione» ferma il conto e ogni promemoria e lascia su questo telefono le visite e le note; «Chiudila e cancella tutto» toglie tutto da questo telefono in un tocco, e lo stesso accade quando elimini l'account nell'app. MuW non chiede il motivo e non manda nulla al nostro server. | MuW hält diese Daten aus dem Backup deines Telefons heraus, es gibt sie also nur auf diesem Telefon: Wenn du das Telefon wechselst, es verlierst oder die App löschst, sind die Daten weg. Sie gehören zu dem Konto, das auf dem Telefon angemeldet ist: Ein anderes Konto auf demselben Telefon sieht sie nicht. «Diesen Bereich schließen» beendet die Zählung und jede Erinnerung und lässt deine Termine und Notizen auf diesem Telefon; «Schließen und alles löschen» entfernt alles sofort von diesem Telefon, ebenso das Löschen des Kontos in der App. MuW fragt nicht nach dem Grund und sendet nichts darüber an unseren Server. | MuW garde ces données hors de la sauvegarde de ton téléphone : elles n'existent donc que sur ce téléphone. Si tu changes de téléphone, le perds ou supprimes l'app, elles sont perdues. Elles appartiennent au compte connecté sur le téléphone : un autre compte sur le même téléphone ne les voit pas. «Fermer cette section» arrête le calcul et tous les rappels et laisse tes rendez-vous et tes notes sur ce téléphone ; «La fermer et tout supprimer» retire tout de ce téléphone en un geste, tout comme la suppression du compte dans l'app. MuW ne demande pas la raison et n'envoie rien à ce sujet à notre serveur. | MuW mantiene estos datos fuera de la copia de seguridad de tu teléfono, así que solo existen en este teléfono: si cambias de teléfono, lo pierdes o eliminas la app, se pierden. Pertenecen a la cuenta con la sesión iniciada en el teléfono: otra cuenta en el mismo teléfono no los ve. «Cerrar esta sección» detiene la cuenta y todos los avisos y deja tus citas y tus notas en este teléfono; «Cerrarla y eliminar todo» lo quita todo de este teléfono con un toque, igual que cuando eliminas la cuenta en la app. MuW no pregunta el motivo y no envía nada sobre ello a nuestro servidor. |
| P3 | If you turn on «Remind me the day before» for a visit, the reminder is set by your phone, not by our server, and its text says only «A note for you». If you tap «Add to my phone's calendar» on a visit, MuW writes in your phone's calendar the title you choose, the date and the time, never your note. It is the only data of this section that leaves MuW: your phone's calendar may be synced with iCloud or Google or shared with other people, and there MuW no longer controls who sees it. When you change or delete that visit in MuW, MuW changes or removes the event it wrote; when you close the section, it removes the ones still to come. If you turn on «Lock this section», it is your phone that checks your face, your fingerprint or your passcode: MuW never receives them. | Se accendi «Avvisami il giorno prima» per una visita, il promemoria lo imposta il tuo telefono, non il nostro server, e il suo testo dice solo «Una nota per te». Se tocchi «Aggiungi al calendario del telefono» su una visita, MuW scrive nel calendario del telefono il titolo che scegli, la data e l'ora, mai la tua nota. È l'unico dato di questa sezione che esce da MuW: il calendario del telefono può essere sincronizzato con iCloud o Google o condiviso con altre persone, e lì MuW non controlla più chi lo vede. Quando cambi o elimini quella visita in MuW, MuW cambia o toglie l'evento che ha scritto; quando chiudi la sezione, toglie quelli ancora da venire. Se accendi «Blocca questa sezione», è il tuo telefono a controllare il volto, l'impronta o il codice: MuW non li riceve mai. | Wenn du für einen Termin «Am Vortag erinnern» einschaltest, stellt dein Telefon die Erinnerung, nicht unser Server, und ihr Text lautet nur «Eine Notiz für dich». Wenn du bei einem Termin auf «Zum Kalender meines Telefons hinzufügen» tippst, schreibt MuW den Titel, den du wählst, das Datum und die Uhrzeit in den Kalender deines Telefons, nie deine Notiz. Das sind die einzigen Daten dieses Bereichs, die MuW verlassen: Der Kalender deines Telefons kann mit iCloud oder Google synchronisiert oder mit anderen geteilt sein, und dort hat MuW keinen Einfluss mehr darauf, wer sie sieht. Wenn du diesen Termin in MuW änderst oder löschst, ändert oder entfernt MuW den Eintrag, den es geschrieben hat; wenn du den Bereich schließt, entfernt es die noch bevorstehenden. Wenn du «Diesen Bereich sperren» einschaltest, prüft dein Telefon dein Gesicht, deinen Fingerabdruck oder deinen Code: MuW erhält sie nie. | Si tu actives «Me prévenir la veille» pour un rendez-vous, le rappel est programmé par ton téléphone, pas par notre serveur, et son texte dit seulement «Une note pour toi». Si tu touches «Ajouter au calendrier de mon téléphone» sur un rendez-vous, MuW inscrit dans le calendrier de ton téléphone le titre que tu choisis, la date et l'heure, jamais ta note. Ce sont les seules données de cette section qui sortent de MuW : le calendrier de ton téléphone peut être synchronisé avec iCloud ou Google ou partagé avec d'autres personnes, et là MuW ne contrôle plus qui les voit. Quand tu modifies ou supprimes ce rendez-vous dans MuW, MuW modifie ou retire l'événement qu'il a inscrit ; quand tu fermes la section, il retire ceux qui sont encore à venir. Si tu actives «Verrouiller cette section», c'est ton téléphone qui vérifie ton visage, ton empreinte ou ton code : MuW ne les reçoit jamais. | Si activas «Avísame el día antes» en una cita, el aviso lo programa tu teléfono, no nuestro servidor, y su texto solo dice «Una nota para ti». Si tocas «Añadir al calendario de mi teléfono» en una cita, MuW escribe en el calendario de tu teléfono el título que elijas, la fecha y la hora, nunca tu nota. Son los únicos datos de esta sección que salen de MuW: el calendario de tu teléfono puede estar sincronizado con iCloud o Google o compartido con otras personas, y allí MuW ya no controla quién los ve. Cuando cambias o eliminas esa cita en MuW, MuW cambia o quita el evento que escribió; cuando cierras la sección, quita los que aún están por llegar. Si activas «Bloquear esta sección», es tu teléfono el que comprueba tu cara, tu huella o tu código: MuW nunca los recibe. |
| P4 | While the section is on, MuW stops pushing: on your phone it pauses your weight goal and its trend, your calorie targets, the notices of a new best, the suggestions to do more, «Ready today?», the reminders about streaks and measurements, and the estimates of «My cycle». These pauses happen on your phone only: nothing about them is sent to our server. A routine you finish in the section is saved like any other stretching or yoga session, with nothing that mentions the section. | Finché la sezione è accesa, MuW smette di spingere: sul tuo telefono mette in pausa l'obiettivo di peso e il suo andamento, gli obiettivi di calorie, gli avvisi di un nuovo record, i suggerimenti a fare di più, «Pronto oggi?», i promemoria delle serie e delle misure, e le stime di «Il mio ciclo». Queste pause avvengono solo sul tuo telefono: al nostro server non viene mandato nulla che le riguardi. Una routine che finisci nella sezione viene salvata come una qualsiasi sessione di stretching o di yoga, senza niente che nomini la sezione. | Solange der Bereich eingeschaltet ist, drängt MuW nicht mehr: Auf deinem Telefon pausiert es dein Gewichtsziel und dessen Verlauf, deine Kalorienziele, die Hinweise auf eine neue Bestleistung, die Vorschläge, mehr zu machen, «Bereit für heute?», die Erinnerungen an Serien und Messungen sowie die Schätzungen von «Mein Zyklus». Diese Pausen geschehen nur auf deinem Telefon: An unseren Server wird nichts darüber gesendet. Eine Routine, die du in dem Bereich beendest, wird wie jede andere Dehn- oder Yoga-Einheit gespeichert, ohne etwas, das den Bereich erwähnt. | Tant que la section est active, MuW cesse de te pousser : sur ton téléphone, il met en pause ton objectif de poids et sa tendance, tes objectifs de calories, les annonces d'un nouveau record, les suggestions d'en faire plus, «Prêt aujourd'hui ?», les rappels de séries et de mesures, ainsi que les estimations de «Mon cycle». Ces pauses ont lieu uniquement sur ton téléphone : rien à leur sujet n'est envoyé à notre serveur. Une routine que tu termines dans la section est enregistrée comme n'importe quelle séance d'étirements ou de yoga, sans rien qui mentionne la section. | Mientras la sección está activada, MuW deja de empujarte: en tu teléfono pone en pausa tu objetivo de peso y su tendencia, tus objetivos de calorías, los avisos de un nuevo récord, las sugerencias de hacer más, «¿Listo hoy?», los avisos de rachas y de medidas, y las estimaciones de «Mi ciclo». Estas pausas ocurren solo en tu teléfono: no se envía nada sobre ellas a nuestro servidor. Una rutina que terminas en la sección se guarda como cualquier otra sesión de estiramientos o de yoga, sin nada que mencione la sección. |
| P5 | The week is a count from the date you enter: MuW measures nothing and checks nothing about your pregnancy. The pages about training, food and the weeks report general information from the sources named on each page; they are not medical advice and do not replace your midwife or doctor. «My pregnancy» needs an account, so it is for people who are at least 16. | La settimana è un conto dalla data che scrivi: MuW non misura nulla e non controlla nulla della tua gravidanza. Le pagine su allenamento, cibo e settimane riportano informazioni generali prese dalle fonti indicate in ogni pagina; non sono un parere medico e non sostituiscono l'ostetrica o il medico che ti segue. «La mia gravidanza» richiede un account, quindi è per chi ha almeno 16 anni. | Die Woche ist eine Zählung ab dem Datum, das du einträgst: MuW misst nichts und prüft nichts an deiner Schwangerschaft. Die Seiten zu Training, Essen und den Wochen geben allgemeine Informationen aus den Quellen wieder, die auf jeder Seite genannt sind; sie sind kein medizinischer Rat und ersetzen weder deine Hebamme noch deine Ärztin oder deinen Arzt. «Meine Schwangerschaft» braucht ein Konto und ist daher für Personen ab 16 Jahren. | La semaine est un calcul à partir de la date que tu saisis : MuW ne mesure rien et ne contrôle rien de ta grossesse. Les pages sur l'entraînement, l'alimentation et les semaines reprennent des informations générales tirées des sources indiquées sur chaque page ; ce ne sont pas des avis médicaux et elles ne remplacent ni ta sage-femme ni ton médecin. «Ma grossesse» demande un compte : la section est donc réservée aux personnes d'au moins 16 ans. | La semana es una cuenta a partir de la fecha que escribes: MuW no mide nada y no comprueba nada de tu embarazo. Las páginas sobre entrenamiento, alimentación y semanas recogen información general tomada de las fuentes indicadas en cada página; no son un consejo médico y no sustituyen a tu matrona ni a tu médico. «Mi embarazo» necesita una cuenta, así que es para quien tiene al menos 16 años. |

## Scelte tecniche (dell'agente, su delega; ADR-0496)

- **Dove stanno i dati.** Due file per account nella cartella
  `phone-only` di TASK-673 (`cycle/phoneOnlyFile.ts`: fuori dal backup
  con la regola nativa di 673 A5), con nomi che non dicono che cosa
  contengono (condizione 5 del Coordinatore per 673): uno con la data,
  il suo tipo (data presunta o ultima mestruazione) e lo stato (aperta,
  chiusa, obiettivi ancora in pausa), uno con le visite. Elencati in
  `account/phoneOwners.ts`: se ne vanno con l'account. Nessuna
  migrazione, nessuna rotta, nessuna tabella.
- **Il conto.** La data è un giorno di calendario `YYYY-MM-DD`, senza
  ora e senza fuso. Funzioni pure: data presunta = ultima mestruazione
  + 280 giorni; età = 280 − (data presunta − oggi) giorni, mostrata in
  settimane + giorni; trimestri come li scrive l'ACOG (primo fino a
  13+6, secondo 14+0–27+6, terzo da 28+0; l'NHS fa cominciare il
  secondo a 13: differenza scritta sopra). All'inserimento l'età deve
  stare fra 0 e 44 settimane. Dopo 40+0 il conto continua; niente si
  chiude da solo (sarebbe MuW a decidere che la gravidanza è finita).
- **Due interruttori nel codice**, spenti: `PREGNANCY_ON` (la base:
  pezzi A–D) e `PREGNANCY_HEALTH_ON` (i contenuti di salute: E–G).
  Ognuno si accende in una PR a parte, col sì dell'utente e alle
  condizioni della scelta 10.
- **Una sola domanda per il resto dell'app**: una funzione dice se MuW
  deve smettere di spingere (sezione aperta, oppure chiusa con gli
  obiettivi ancora in pausa). La leggono peso, calorie, record, Coach,
  piani, «Ready today?», serie, le misure di 674 (il gancio
  `measuresPaused` resta uno) e le stime e il promemoria di 673.
- **Le pause nascondono, non cancellano, e stanno solo sul telefono**:
  nessuna scrittura al server, nessun campo nuovo; il server continua a
  calcolare quello che calcolava, e quello che vedono gli altri non
  cambia.
- **Chiudere.** «Close» ferma conto e promemoria, toglie dal
  calendario gli eventi futuri scritti da MuW e tiene visite e note;
  «Close and delete» toglie anche i due file. L'«Undo» di 10 secondi
  rimanda il passo che non si può annullare; se l'app viene chiusa in
  quei secondi, il passo si completa all'avvio dopo (mai annullato in
  silenzio).
- **Promemoria.** Notifica locale (`expo-notifications`), una per
  visita quando lei la accende, alle 18:00 del giorno prima; il testo è
  la riga 40 di TASK-673; il tocco apre la sezione (se è bloccata, lo
  sblocco). Nessun'altra notifica.
- **Calendario.** Passa dal modulo di TASK-635 (calendario «MuW», a
  senso unico): titolo scelto da lei, data, ora (tutto il giorno se
  manca); niente note, luogo o link. L'identificativo dell'evento sta
  nel file delle visite. Finché 635 non è in `main` e nella build, il
  tasto non compare.
- **Routine.** Composte dal motore dello stretching con esercizi già
  in catalogo, da un elenco proprio della sezione; nessun esercizio
  dell'elenco «da evitare», nessun livello «intense». La sessione
  finita si salva come una normale sessione, **senza nome né
  identificativo della routine**: una prova confronta quello che parte
  con quello di una sessione libera. Se non si può senza un segno che
  la distingua, ci si ferma e si chiede.
- **Elenchi.** Sport, esercizi da evitare e fonti sono dati in file
  della sezione (identificativi del registro degli sport e dei
  cataloghi, mai una copia); i cataloghi non si toccano e nessun
  esercizio prende un segno. Prove: ogni identificativo esiste; ogni
  pagina di salute mostra fonte e data.
- **I minuti della settimana**: somma delle durate delle attività della
  settimana in corso, dall'elenco che il telefono ha già.
- **Figure.** Disegnate nel codice (SVG, come gli omini dell'app): il
  corpo con la pancia funzione continua della settimana; utero e
  bambino in nove tappe come dati. Nessuna immagine presa da altri,
  nessuna dipendenza nuova; rispetta «riduci movimento».
- **Silenzio.** La sezione non chiama l'API e non entra in nessuna
  richiesta all'AI, in nessun registro e in nessuna esportazione: prove
  sugli import, sul modello di `cycle/cycleQuiet.test.ts`.
- **Blocco.** Quello di 673 A5, con la riga 29 come testo.
- **Niente di nativo suo.** La sezione vive di quello che portano 673
  A5 (cartella fuori dal backup, sblocco) e 635 (calendario); per
  questo esce solo su una build che li contiene (regola 14).
- **Niente lettura da Apple Health** (il tipo `pregnancy` esiste, ma
  servirebbe una frase nuova e una scelta dell'utente) e **nessuna AI**.

## Pezzi e file toccati (proposta al Coordinatore, 2026-12-25)

File nuovi sotto `apps/mobile/src/pregnancy/` salvo dove detto; i nomi
sono indicativi. I file esistenti si toccano solo al turno che dà il
Coordinatore. Una PR per pezzo, tutto spento.

- **A — base senza schermo.** Nuovi: `pregnancySwitch.ts`,
  `pregnancyData.ts`, `weeks.ts`, `pushPaused.ts` e le loro prove
  (compresa quella del silenzio). Esistenti: `account/phoneOwners.ts`
  (+ prova). `cycle/phoneOnlyFile.ts` solo importato.
- **B — la pagina e la chiusura.** Nuovi: `PregnancyPage.tsx`,
  `PregnancyFirstTime.tsx`, `WeekCard.tsx`, `CloseButtons.tsx`,
  `pregnancyTexts.ts`, `settings/PregnancySetting.tsx`, la rotta in
  `apps/mobile/app/`. Esistenti: `profile/SettingsPage.tsx` (coda delle
  voci), `i18n/{it,de,fr,es}.ts` (righe 1–29). Il blocco di 673 A5 solo
  importato.
- **C — le pause.** Una lettura in ognuno, in tre PR: **C1** peso e
  calorie (`body/weightGoal.ts`, la linea «Trend»,
  `nutrition/TargetSheet.tsx`, `EstimateBox.tsx`,
  `trainingTargetOn.ts`); **C2** record, Coach, piani, «Ready today?»,
  serie (`profile/PersonalBests.tsx`, `air/FlightBests.tsx`,
  `coach/nextTime.ts`, `gym/adapt.ts`, `gym/AdaptQuestion.tsx`,
  `gym/planReminder.ts`, `readiness/*`, `game/StreakCard.tsx`); **C3**
  i ganci di 674 (`body/measureMonthOn.ts`) e di 673 (stime e
  promemoria). L'elenco preciso si rifà sul `main` del giorno.
- **D — visite e promemoria.** Nuovi: `visits.ts`, `VisitsList.tsx`,
  `VisitSheet.tsx`, `visitReminder.ts` + prove; `i18n/*` (30–40, 47).
  **D2 — calendario**, dopo 635: `visitCalendar.ts`,
  `VisitCalendarSheet.tsx`; `i18n/*` (41–46).
- **E — allenarsi** (interruttore di salute). Nuovi: `sources.ts`,
  `TrainingFirstTime.tsx`, `StopSigns.tsx`, `sportsNotes.ts`,
  `SportsNotesPage.tsx`, `skipList.ts`, `SkipListPage.tsx`,
  `routines.ts`, `RoutinesCard.tsx`, `weekMinutes.ts` + prove; `i18n/*`
  (48–96). L'avvio di una routine dal lettore dello stretching: se
  chiede di toccare `stretch/*`, si chiede prima.
- **F — cibo** (interruttore di salute). Nuovi: `foodNotes.ts`,
  `FoodPage.tsx`; `i18n/*` (97–137).
- **G — figure** (interruttore di salute). Nuovi: `BodyFigure.tsx`,
  `stages.ts`, `StageDrawing.tsx`, `WeekByWeekPage.tsx`; `i18n/*`
  (138–173). Foto al simulatore → chi dà il parere → utente.
- **H — privacy e accensioni.** `about/content/{en,it,de,fr,es}.ts` al
  turno privacy (P1–P5); poi `PREGNANCY_ON = true` e, a parte,
  `PREGNANCY_HEALTH_ON = true`, ognuno col sì dell'utente.

Ordine: A → B → D → C (ai turni) → E, F, G → H; D2 quando 635 è uscito.
Dopo la prima versione: il rientro dopo il parto e i consigli settimana
per settimana, con le loro domande (sopra).

### Risposta del Coordinatore (2026-12-25): lista approvata, A–H

Tutto spento, ordine A → B → D → C → E, F, G → H. Si parte in un
contesto nuovo dopo il taglio 1.3.0, il passo 54 e TASK-673 A.

**Turni dei file esistenti**
- `account/phoneOwners.ts`: dopo TASK-676 C1.
- `profile/SettingsPage.tsx`: dopo TASK-673 A2.
- `i18n/{it,de,fr,es}.ts`: in coda a una riga che il Coordinatore dà
  al via.
- **C2** tocca otto file di altri task: una PR per gruppo, e la lista
  si rilegge sul `main` di quel giorno.
- Privacy P1–P5: dopo 597, 656, 592 e 673.

Le due richieste di parere stanno nella lista del Coordinatore delle
cose che deve mandare l'utente.

## Richieste di parere (pronte, non mandate: le manda l'utente)

Nel checkout principale, fuori da git:
`out/TASK-686/richiesta-parere-salute.md` (per l'ostetrica o il
ginecologo: tredici domande e, in allegato, i testi italiani 48–173) e
`out/TASK-686/richiesta-parere-regole-gravidanza.md` (la pagina in più
per il consulente di TASK-673: sette domande). Le risposte si scrivono
qui sotto; ogni testo che cambia torna all'utente nelle cinque lingue.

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

Parte 0 chiusa il 2026-12-25. Il codice parte in un contesto nuovo, dal
pezzo A, quando il Coordinatore dà il turno (dopo i cinque sport, il
taglio nativo 1.3.0, il passo 54 e TASK-673 A) e ha risposto sulla
lista dei pezzi.

Aspetta l'utente: mandare le due richieste di parere.

Prima di accendere la base (`PREGNANCY_ON`): risposta del consulente
sulle regole; righe di privacy online; prova sul telefono che la
cartella resta fuori dal backup (673 A5); dichiarazione «Health apps»
di Google Play e riga «non è un dispositivo medico» nella scheda; sì
dell'utente.

Prima di accendere i contenuti di salute (`PREGNANCY_HEALTH_ON`):
risposta di chi dà il parere di salute, con i testi cambiati riportati
all'utente; una fonte nazionale sul cibo letta per Germania, Francia e
Spagna; la tabella del cibo riletta sulle pagine di NHS e ISS; l'elenco
degli esercizi da evitare e le nove tappe del disegno controllati; sì
dell'utente.
