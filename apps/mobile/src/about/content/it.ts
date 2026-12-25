import type { AboutContent, AboutDocument } from "../documents";

/**
 * «Help», «Terms» and «Privacy» in Italian (TASK-184, ADR-0205): the same
 * sections as `en.ts`, in the same order (a test compares them). The names
 * of pages and buttons are the ones the app shows in Italian, the pages'
 * as TASK-210 G names them: «Feed», «Disegna», «Esplora».
 */

/** «Terms» redated for the recipes users publish: your own, nothing copied, not checked by MuW (TASK-564 B0). */
const UPDATED = "5 dicembre 2026";
/** «Privacy» is final since the user approved it (TASK-237 D; without ads, TASK-267 B); dated the day Apple Health and Health Connect entered (TASK-321 B); redated for the whole drawing (TASK-390). Redated for the MuW app on Apple Watch (TASK-370). Redated for the prizes of the game shown on the profile (TASK-423 E2b). Redated for the posts of photos only (TASK-312 C2). Redated for following at once with «Approve followers» off (TASK-459 C). The photo of a meal read on our server for «Add from a photo» (TASK-489 M4). A stretching routine posted in the Feed (TASK-466 E). A recipe you publish: what goes to our server, who sees it, the day of the accepted rules (TASK-564 B0). The distance of a match indoors from Apple Health (TASK-552 B6b). The workouts read with «From Apple Health» (TASK-598 A). A group shape drawn together, a piece each (TASK-602). Redated for «Ready today?», which reads workouts, sleep, the food diary and how one feels on the phone only (TASK-603). A shape stays with the group when who started it deletes the account (TASK-602). Redated for the golf courses, holes and greens asked of OpenStreetMap at the start of a round (TASK-552 C2). */
const PRIVACY_UPDATED = "23 dicembre 2026";

const help: AboutDocument = {
  title: "Come funziona MuW",
  draft: false,
  updated: null,
  sections: [
    {
      heading: "Che cos'è MuW",
      blocks: [
        "MuW disegna percorsi veri che sulla mappa tracciano una forma. Scegli la forma, la distanza e da dove partire: ottieni un percorso su strade vere, con il suo file GPX.",
        "In basso ci sono cinque schede: «Feed», «Disegna», «Messaggi», «Esplora» e il tuo profilo, il cerchio con la tua foto. Tocca una scheda per andarci, toccala di nuovo per tornare in cima. Le «Impostazioni» sono sotto l'ingranaggio in alto a destra del tuo profilo.",
      ],
    },
    {
      heading: "Disegnare un percorso",
      blocks: [
        {
          bullets: [
            "Scegli una forma: un cuore, una stella, un gatto e altre, una parola dalla A alla Z, o il contorno di una tua foto.",
            "Scegli la distanza: fino a 21 km a piedi, partendo da dove sei o da un luogo che cerchi.",
            "Tocca «Disegna il percorso». MuW disegna fino a tre percorsi su strade vere, A, B e C: tieni quello che ti piace.",
            "«Esporta GPX» ti dà il file per l'orologio o per un'altra app.",
          ],
        },
        "Un percorso di solito arriva in pochi secondi; i più lunghi possono chiedere fino a un minuto.",
      ],
    },
    {
      heading: "Esplora",
      blocks: [
        "Percorsi già disegnati nella tua città, pronti da correre: niente attesa, basta sceglierne uno.",
        "Scegli «Vicino a me», un paese vicino o cerca una città, poi tocca un percorso per vederlo sulla mappa.",
      ],
    },
    {
      heading: "Correre un percorso",
      blocks: [
        {
          bullets: [
            "«Parti» fa partire la corsa dopo un breve conto alla rovescia.",
            "Una voce ti dice ogni svolta in anticipo. La mappa mostra il tratto già corso e quello ancora davanti.",
            "«Pausa» ferma il tempo e «Riprendi» lo fa ripartire.",
            "Per finire la corsa tieni premuto il pulsante di stop: un tocco breve non la chiude.",
          ],
        },
        "«Corri senza percorso» registra lo stesso la tua corsa, senza una forma da seguire.",
        "In «Dati», scorrendo a sinistra dalla mappa, ogni numero della corsa è un riquadro colorato:",
        {
          bullets: [
            "Tieni premuto un riquadro, o tocca «Modifica riquadri», per cambiare la pagina.",
            "Trascina un riquadro per spostarlo. Toccalo per renderlo piccolo, medio o grande e cambiarne il colore; «−» lo toglie.",
            "«Aggiungi» riporta un riquadro tolto; «Azzera» rimette la pagina com'era.",
            "Un tema colora tutti i riquadri insieme: Aurora, Tramonto, Oceano, Lime o Mono. Ogni sport tiene la sua pagina, sul telefono.",
          ],
        },
        "Un percorso è un suggerimento calcolato dai dati della mappa: tieni gli occhi sulla strada e rispetta il codice della strada.",
      ],
    },
    {
      heading: "Tenere corse e percorsi",
      blocks: [
        "Con un account, «Salva» a fine corsa la tiene in «Le mie attività», in «Profilo»; «Scarta» la butta via. Senza rete la corsa aspetta sul telefono e parte dopo.",
        "Il cuore su un percorso sulla mappa lo tiene fra i «Preferiti».",
      ],
    },
    {
      heading: "Pubblicare e condividere",
      blocks: [
        "Una corsa salvata è privata: la vedi solo tu. Gli altri iscritti vedono sul tuo profilo i totali di tutte le tue corse salvate, distanza e dislivello, e i tuoi record (il 5K, il 10K e le altre distanze più veloci, a piedi e in bici) con il tempo e la data. Una corsa privata resta chiusa anche quando contiene un record. Scegli «Tutti» o «Follower» sotto «Chi può vederla», a fine corsa o su una corsa di «Le mie attività», e la vedono come disegno sul tuo profilo, intera. La prossima corsa che finisci parte dall'ultima scelta che hai salvato: la vedi prima di «Salva» e puoi cambiarla. Un'attività aggiunta da un file in «Le mie attività» parte da «Solo io»; una aggiunta da un file, o un allenamento in palestra scritto a mano, col «+» del Feed parte da «Tutti», e puoi cambiarlo prima di «Salva».",
        "Una corsa che pubblichi può avere fino a 9 foto e il disegno. Tienine premuta una e trascinala per cambiare l'ordine: la prima è quella che si vede nel Feed. Scegli un layout per mettere il disegno su una foto.",
        "Su una foto che pubblichi puoi segnare quello che indossi: cos'è, la marca e, se vuoi, il modello e il link al negozio. Gli altri toccano la foto per vedere i capi e aprire il negozio. Sotto il tuo post solo tu vedi quante volte sono stati aperti.",
        "«Condividi» crea un'immagine della tua corsa da mandare dove vuoi.",
      ],
    },
    {
      heading: "Feed e amici",
      blocks: [
        "«Feed» mostra disegni da cui prendere idee: toccane uno per aprire il suo percorso e correrlo.",
        "La ricerca in cima a «Esplora» trova gli altri iscritti per nome. Su un profilo puoi toccare «Segui»; le richieste, chi ti segue e chi segui sono in «Profilo».",
        "Sul disegno pubblico di un iscritto puoi reagire con un'emoji, mandare un super like e scrivere un commento. I commenti negativi non sono accettati.",
      ],
    },
    {
      heading: "Messaggi",
      blocks: [
        "«Messaggio» sul profilo di un iscritto gli scrive. Se ti segue, il messaggio arriva nei suoi «Messaggi»; se no, arriva come richiesta, e puoi mandare un solo messaggio finché non la accetta.",
        "Le tue conversazioni sono in «Messaggi», la scheda con l'aereo di carta, con «Richieste di messaggio» in cima. Accetta una richiesta per scrivervi, eliminala (chi ha scritto non lo sa) o blocca chi ha scritto.",
        "Tieni premuto un messaggio per eliminare il tuo, per tutti e due, o per segnalarne uno che hai ricevuto. Nessuno vede se hai letto un messaggio. Con le push accese, MuW ti avvisa di ogni messaggio e di ogni richiesta.",
        "In una conversazione tocca + per inviare una foto, un video fino a 60 secondi o un disegno, oppure tocca Invia agli amici su un percorso o un disegno. Puoi inviarli quando l'altra persona ha accettato il tuo messaggio. I video restano 30 giorni, o meno quando il nostro spazio per i video è pieno: i più vecchi vanno via per primi. Tocca un disegno per aprirlo sulla mappa, partire, esportarne il GPX o tenerlo nei preferiti.",
      ],
    },
    {
      heading: "Corsa, bici, canoa",
      blocks: [
        "Scegli lo sport con il pulsante in alto a destra, o in «Impostazioni».",
        {
          bullets: [
            "Corsa: fino a 21 km su strade vere, con la voce svolta per svolta.",
            "Bici: da 10 a 30 km, su ciclabili e strade aperte alle bici. Le svolte sono dette in anticipo e lo schermo mostra la velocità.",
            "Canoa: da 1 a 5 km su laghi e mare, vicino alla riva, in canoa, kayak o SUP. Segui la linea sulla mappa.",
          ],
        },
        "Sull'acqua leggi l'avviso di sicurezza prima di partire: indossa il giubbotto salvagente, controlla il meteo e il vento, rispetta le regole del posto. Il percorso resta entro 1 km dalla riva: questo non lo rende sicuro né permesso.",
      ],
    },
    {
      heading: "Impostazioni",
      blocks: [
        {
          bullets: [
            "Foto del profilo, email e numero di telefono. Il numero è facoltativo e lo vedi solo tu.",
            "Lingua: English, Deutsch, Italiano, Español o Français. La voce la segue.",
            "Mappe offline: il telefono tiene le mappe intorno a te e disegna i percorsi da solo; «Elimina» libera lo spazio.",
            "Unità di misura: quelle del telefono, chilometri o miglia. Con le miglia cambiano le distanze, il passo e la voce: un annuncio a ogni miglio, le svolte in piedi.",
            "Notifiche: tre interruttori. «Notifiche email» e «Notifiche push» sono spenti finché non li accendi; «Email quando sono via» è acceso finché non lo spegni. Con le push accese, e quando il telefono le consente, MuW ti avvisa subito di richieste di follow, richieste accettate, nuovi follower, reazioni, commenti e tag; toccandone una si apre il post o il profilo. Con le email accese, le stesse novità arrivano in una email al giorno al massimo. «Email quando sono via»: se non apri MuW per 2 settimane, una email con le novità.",
          ],
        },
      ],
    },
    {
      heading: "Il tuo account",
      blocks: [
        "Ti iscrivi con un'email, un nome utente e una password. Devi avere almeno 16 anni.",
        "Non c'è ancora un modo per recuperare una password dimenticata: conserva bene la tua.",
        "«Esci» ed «Elimina account» sono in fondo a «Impostazioni». Eliminare l'account elimina tutto quello che è tuo, subito, e non si può annullare.",
      ],
    },
    {
      heading: "Domande",
      blocks: ["Scrivi a [contact email]."],
    },
  ],
};

const terms: AboutDocument = {
  title: "Condizioni d'uso",
  draft: true,
  updated: UPDATED,
  sections: [
    {
      heading: "Chi offre MuW",
      blocks: [
        "MuW è offerta da [name] («noi»). Puoi scriverci a [contact email].",
        "Queste condizioni sono l'accordo fra te e noi per l'uso dell'app MuW. Creando un account o usando l'app le accetti.",
      ],
    },
    {
      heading: "Che cos'è MuW",
      blocks: [
        "MuW disegna percorsi che sulla mappa tracciano una forma, da fare di corsa, in bici o in canoa; registra la tua attività mentre li segui; e permette agli iscritti di pubblicare i loro disegni, seguirsi, reagire e commentare.",
      ],
    },
    {
      heading: "Chi può usarla",
      blocks: [
        "Per creare un account devi avere almeno 16 anni. Per disegnare un percorso l'account non serve.",
      ],
    },
    {
      heading: "Il tuo account",
      blocks: [
        {
          bullets: [
            "Ti iscrivi con un indirizzo email, un nome utente e una password. L'account è solo tuo: non usare l'account di un'altra persona e non farti passare per qualcun altro.",
            "Tieni segreta la password. Sei responsabile di ciò che viene fatto con il tuo account. Non c'è ancora un modo per recuperare una password dimenticata.",
            "Se aggiungi un numero di telefono, aggiungi solo un numero che è tuo.",
            "Puoi uscire o eliminare l'account in ogni momento da «Impostazioni».",
          ],
        },
      ],
    },
    {
      heading: "Come usare MuW",
      blocks: [
        "Usa l'app nel rispetto della legge e degli altri iscritti. In particolare, non:",
        {
          bullets: [
            "pubblicare contenuti offensivi, d'odio, minacciosi o molesti, nel nome utente, nella bio, nella foto, nei titoli o nei commenti;",
            "pubblicare contenuti che non hai il diritto di pubblicare, o dati personali di altre persone senza il loro permesso;",
            "usare i capi che segni per spam, per link a cose diverse da quello che indossi, per link affiliati tuoi o per pubblicità che non dichiari;",
            "cercare di guastare, sovraccaricare o aggirare il servizio, o raccogliere dati sugli iscritti con mezzi automatici.",
          ],
        },
      ],
    },
    {
      heading: "Quello che pubblichi",
      blocks: [
        "Le tue corse, i tuoi disegni, i loro titoli, il tuo profilo e i tuoi commenti restano tuoi. I capi che segni sulle tue foto, con i loro link, sono parte di quello che pubblichi.",
        "Pubblicandoli ci permetti di conservarli e di mostrarli nell'app agli altri iscritti, solo per far funzionare il servizio: un permesso gratuito e non esclusivo, che finisce quando elimini il contenuto o l'account.",
        "L'app non accetta commenti con parole offensive: un filtro automatico di parole li rifiuta. Possiamo togliere i contenuti contrari a queste condizioni. Per segnalarci un contenuto che non dovrebbe esserci, scrivi a [contact email].",
        "Una ricetta che pubblichi, con le sue foto, deve essere tua: niente copiato da siti o libri. Niente contenuti offensivi e niente promesse di salute o di dieta. Accetti queste regole nell'app la prima volta che pubblichi una ricetta. Il filtro di parole legge anche il nome della ricetta, gli ingredienti scritti a mano e i passi. MuW non controlla le ricette degli utenti prima che escano, né i loro ingredienti, le quantità o i tempi; le calorie che l'app mostra sono una stima, calcolata solo sugli ingredienti scelti dall'elenco dei cibi. Possiamo nascondere una ricetta segnalata. Se hai un'allergia o un'intolleranza, controlla tu gli ingredienti.",
      ],
    },
    {
      heading: "Sicurezza",
      blocks: [
        "Un percorso è un suggerimento calcolato dai dati della mappa. Nessuno lo ha percorso per te, e la mappa può essere incompleta o non aggiornata: una strada può essere chiusa, privata, senza marciapiede o pericolosa.",
        {
          bullets: [
            "Sei tu responsabile di dove vai. Rispetta il codice della strada e la segnaletica, anche quando il percorso o la voce dicono altro.",
            "Controlla le condizioni prima e durante l'attività: traffico, luce, meteo, fondo, la tua salute e il tuo allenamento.",
            "Non guardare il telefono mentre ti muovi nel traffico.",
            "Sull'acqua serve ancora più attenzione: indossa il giubbotto salvagente, controlla il meteo e il vento, rispetta le regole del posto (zone di balneazione, corridoi di lancio, porti). MuW non le conosce. Un percorso vicino alla riva non è, per questo, sicuro né permesso.",
          ],
        },
        "Distanze, tempi e velocità vengono dal GPS del telefono e sono stime.",
      ],
    },
    {
      heading: "Alimentazione",
      blocks: [
        "«Alimentazione» è un diario e una calcolatrice, non un servizio sanitario. MuW non è fatta da medici, dietisti o altri professionisti della salute.",
        "Le calorie dei cibi, l'energia che consumi e, se la chiedi, la stima di un obiettivo del giorno vengono da tabelle e formule pubbliche. Sono stime, solo a scopo informativo: non sono un consiglio medico né dietetico e non sostituiscono un professionista che ti conosce. MuW non ti lascia scrivere un peso obiettivo sotto un indice di massa corporea di 18,5, né prima dei 18 anni: questo limite viene da soglie pubbliche e non dice se un obiettivo è giusto per te.",
        "Se hai meno di 18 anni, sei in gravidanza o allatti, hai una malattia, o hai o hai avuto un disturbo alimentare, parla con il tuo medico prima di contare le calorie, di scegliere un obiettivo di peso o di cambiare quello che mangi.",
        "I cibi e i grammi proposti da una foto sono stime di un modello di AI e possono essere sbagliati: controllali, e non fidarti mai di loro per allergie o intolleranze.",
      ],
    },
    {
      heading: "Nessuna garanzia, e i limiti della nostra responsabilità",
      blocks: [
        "Lavoriamo perché MuW funzioni e i suoi percorsi siano buoni, ma l'app è offerta così com'è: non promettiamo che sia sempre disponibile o senza errori, che un percorso si possa completare, o che le sue misure siano esatte.",
        "Nei limiti in cui la legge lo permette, non rispondiamo dei danni che derivano dall'uso dell'app o dei suoi percorsi. Niente in queste condizioni limita una responsabilità che la legge non permette di limitare, né i diritti che hai come consumatore.",
      ],
    },
    {
      heading: "Pubblicità",
      blocks: [
        "MuW mostra dei post suoi, segnati «Pubblicità · Link affiliati», con i link ai negozi (MuW Style). Se compri da uno di questi link, il negozio paga a MuW una commissione; per te il prezzo non cambia. La vendita è fra te e il negozio: MuW non vende questi prodotti e non risponde di prezzo, disponibilità, consegna o resi. Le foto di questi post sono fatte con l'AI e lo dicono: le persone che vedi non esistono, e i capi sono simili ai prodotti, non sono i prodotti. Puoi togliere questi post dal Feed in «Impostazioni». MuW non mostra altra pubblicità.",
        "I link che gli iscritti mettono sui capi dei loro post sono loro: MuW non ci guadagna e non risponde dei prodotti né dei negozi. Se un marchio ti paga o ti regala quello che segni, dillo nella descrizione del post.",
      ],
    },
    {
      heading: "Servizi di altri",
      blocks: [
        {
          bullets: [
            "Le mappe vengono da OpenFreeMap e dai dati di OpenStreetMap (© contributori di OpenStreetMap).",
            'Gli animali 3D del video vengono da Quaternius (CC0); l\'elefante è "Elephant Anim" di Shivoahm e SahuAvdhesh su Sketchfab (CC BY 4.0), animato e adattato da MuW.',
            "I luoghi si cercano con Geoapify.",
            "Il meteo dei post e delle stazioni sciistiche viene da MET Norway (CC BY 4.0).",
            "Se colleghi Strava, le corse che mandi là seguono le condizioni e le impostazioni di privacy di Strava.",
            "Un'immagine che condividi esce dal foglio di condivisione del telefono: l'app che la riceve ha le sue condizioni.",
            "Il link di un capo segnato apre il sito del negozio nel tuo browser: il negozio ha le sue condizioni.",
          ],
        },
      ],
    },
    {
      heading: "Modifiche",
      blocks: [
        "Possiamo cambiare l'app, e aggiungere o togliere ciò che fa. Quando cambiamo queste condizioni cambiamo la data in cima; se una modifica è importante la faremo sapere prima che valga.",
      ],
    },
    {
      heading: "Chiudere l'account",
      blocks: [
        "Puoi smettere di usare MuW ed eliminare l'account in ogni momento: «Privacy» dice che cosa si cancella e quando. Possiamo sospendere o chiudere un account contrario a queste condizioni.",
      ],
    },
    {
      heading: "Legge applicabile",
      blocks: [
        "Queste condizioni sono regolate da [governing law]. Se sei un consumatore, conservi le tutele che la legge del paese in cui vivi non permette di escludere.",
      ],
    },
    {
      heading: "Contatti",
      blocks: ["[name] · [contact email]"],
    },
  ],
};

const privacy: AboutDocument = {
  title: "Informativa sulla privacy",
  draft: false,
  updated: PRIVACY_UPDATED,
  sections: [
    {
      heading: "Chi è responsabile dei tuoi dati",
      blocks: [
        "Il titolare del trattamento dei tuoi dati personali è Luca Pallaoro. Per tutto ciò che riguarda i tuoi dati, scrivi a muw2610@gmail.com.",
        "Questo testo dice quali dati tratta MuW, perché, dove stanno e per quanto tempo, e che cosa puoi fare.",
      ],
    },
    {
      heading: "Senza account",
      blocks: [
        "Puoi disegnare percorsi, esplorare e correre senza account. La corsa, allora, non esce dal telefono. Quello che esce lo stesso è in «I percorsi che chiedi», «La tua posizione» e «Chi altro riceve dati».",
      ],
    },
    {
      heading: "Il tuo account",
      blocks: [
        {
          bullets: [
            "Il tuo indirizzo email e il tuo nome utente, per farti entrare e distinguere gli account.",
            "La tua password, conservata solo come hash (Argon2id): la password vera non la conserviamo e non la vediamo mai.",
            "Il giorno in cui ti sei iscritto e quando hai confermato di avere almeno 16 anni.",
            "La sessione di ogni telefono da cui sei entrato: il telefono tiene un token nel suo archivio protetto, il server ne tiene solo l'hash. Una sessione finisce 90 giorni dopo l'ultimo uso, o quando esci.",
            "Le tue tre scelte sulle notifiche in «Impostazioni»: «Notifiche email» e «Notifiche push», spente finché non le accendi, ed «Email quando sono via», accesa finché non la spegni. Con le push accese, il token push del tuo telefono, se è un iPhone o un Android e la lingua dell'app, per mandarti le notifiche attraverso il servizio push di Expo, che le passa ad Apple o a Google. Una notifica dice chi ha fatto cosa, con l'inizio di un commento. Il token se ne va quando spegni le push, esci dall'account o lo cancelli.",
            "La lista della campanella: chi ha fatto cosa, su quale post, sfida o corsa di gruppo, e se l'hai già letta, come te lo dicono le notifiche push, anche con le push spente. La vedi solo tu. Ogni riga resta 90 giorni; quello che non è più vero, come una reazione tolta o un post che non vedi più, non compare.",
            "La lingua dell'app quando ti sei iscritto, per scriverti le nostre email in quella lingua.",
          ],
        },
        "Il tuo indirizzo email non è mai mostrato agli altri iscritti.",
      ],
    },
    {
      heading: "Le email di MuW",
      blocks: [
        {
          bullets: [
            "Con «Notifiche email» accese, al massimo una email al giorno, solo nei giorni con novità: le richieste di follow, le richieste accettate, i nuovi follower, le reazioni, i commenti e i tag del giorno, come li dicono le notifiche push. Finché non parte, il nostro server tiene chi ha fatto cosa e su quale post, per al massimo 7 giorni; quello che non è più vero quando la email si scrive resta fuori.",
            "«Email quando sono via»: se non apri MuW per 2 settimane, una email con quanti disegni nuovi ci sono delle persone che segui, con fino a tre dei loro nomi utente, oppure nel Feed. Una per assenza: la successiva solo dopo che sei tornato e poi di nuovo via. È accesa per ogni iscritto, anche per chi si è iscritto prima di questo testo; puoi dire di no all'iscrizione, in «Impostazioni» o con il link nella email.",
            "Ogni email ha il link «Non mandarmi più queste email», che spegne quella email. Le mandiamo attraverso Resend, da un indirizzo di getmuw.app.",
            "Le email che servono al tuo account, che nessun interruttore spegne: una per confermare il tuo indirizzo quando ti iscrivi o lo cambi, un avviso al vecchio indirizzo quando lo cambi, e un link per una nuova password quando lo chiedi.",
          ],
        },
      ],
    },
    {
      heading: "Il tuo numero di telefono (facoltativo)",
      blocks: [
        "Puoi aggiungere un numero di telefono in «Impostazioni». È facoltativo: l'app funziona allo stesso modo senza.",
        "È privato: lo vedi solo tu. Non compare mai sul tuo profilo, nella ricerca o in un elenco. Serve perché gli amici che hanno il tuo numero nella rubrica del telefono possano trovare il tuo account (vedi «Amici dalla rubrica»).",
        "Non verifichiamo il numero e non gli mandiamo messaggi. Puoi toglierlo in ogni momento da «Impostazioni»; si cancella con l'account.",
      ],
    },
    {
      heading: "Amici dalla rubrica",
      blocks: [
        "In «Feed», «Trova persone da seguire» porta a «Trova amici nella rubrica», che cerca gli iscritti il cui numero è nella rubrica del tuo telefono. L'app chiede la rubrica al telefono solo quando lo tocchi, e ne legge solo i numeri di telefono: mai nomi, email o foto.",
        "Ogni numero esce dal telefono in codice: scritto con il prefisso del paese e trasformato in un hash (SHA-256). Il nostro server confronta i codici con quelli dei numeri aggiunti dagli iscritti, risponde con gli iscritti trovati e non tiene nulla di ciò che ha ricevuto: né nel database né in un registro.",
        "L'hash di un numero di telefono non è un segreto: chi avesse i codici potrebbe ritrovare i numeri provando tutti i numeri possibili. Per questo la vera protezione è che il nostro server non ne tiene nessuno; viaggiano solo sulla connessione cifrata.",
        "I numeri della tua rubrica sono dati di altre persone: si confrontano una volta, per trovare gli account, e si dimenticano. Per impedire a chiunque di provare i numeri uno a uno, il server conta le ricerche di ogni account in un'ora, solo in memoria. Si trova solo chi ha aggiunto il proprio numero, e mai chi hai bloccato o chi ti ha bloccato.",
      ],
    },
    {
      heading: "Il tuo profilo",
      blocks: [
        "Il nome utente, la bio e la foto del profilo sono ciò che gli altri iscritti vedono di te. La foto è conservata come una piccola immagine quadrata, senza i dati che la fotocamera le aggiunge. Chiunque abbia un account può cercare gli iscritti per nome utente.",
      ],
    },
    {
      heading: "Le tue corse e le loro tracce GPS",
      blocks: [
        "Con un account, quando tocchi «Salva» a fine corsa la corsa intera va al nostro server: ogni posizione con il suo orario e la sua altezza, le pause, il percorso seguito, distanza, durata, un punteggio di quanto la traccia segue il percorso (calcolato dal nostro server e non mostrato nell'app) e il nome del luogo. Con «Discard» non parte niente.",
        "Una corsa salvata è privata, se non scegli diversamente: la vede solo il tuo account. Fa eccezione un'attività aggiunta da un file, o un allenamento in palestra scritto a mano, col «+» del Feed: parte da «Tutti», lo vedi prima di «Salva» e puoi cambiarlo. Gli altri iscritti vedono sul tuo profilo i totali di tutte le tue corse salvate, distanza e dislivello, e i tuoi record, a piedi e in bici, con il tempo e la data in cui li hai fatti: anche quelli di una corsa privata, che però non si apre. Resta finché non la elimini da «Le mie attività» o elimini l'account.",
        "Se scegli «Mostralo», gli altri iscritti vedono sul tuo profilo anche il tuo VO₂ max. Finché Apple Salute non arriva con un prossimo aggiornamento, è la nostra stima dai tuoi record di corsa degli ultimi 12 mesi, calcolata dal nostro server. Spegnilo in Impostazioni e sparisce dal tuo profilo.",
        "Un allenamento in palestra si salva con i suoi esercizi, le serie e i pesi. Sul tuo profilo gli altri membri vedono i tuoi traguardi in palestra (la figura, l'esercizio e la tua serie migliore), contati dagli allenamenti che registri con MuW, anche privati, ma mai l'allenamento. Se il post di un allenamento è per tutti e ne mostra gli esercizi, la tua serie migliore del mese di ogni esercizio può comparire, col tuo nome utente, nella classifica mensile di quell'esercizio, che gli altri membri vedono. Nascondi gli esercizi del post, o rendilo privato, e lascia la classifica.",
        "Le tue schede in palestra (nome, giorni, esercizi e valori obiettivo) restano sul telefono e sul tuo account, e si cancellano con l'account. Le vedi solo tu, a meno che tu non ne condivida una nel Feed: il post è una copia della scheda com'era quando l'hai pubblicata, con nome, obiettivo, giorni, settimane, esercizi e pesi. Chi vede il post può copiare la scheda tra le sue. Cambiare o cancellare la tua scheda non cambia il post; cancellare il post lo toglie dal Feed, mentre le copie già fatte restano a chi le ha fatte. Il calendario dei tuoi allenamenti lo vedi solo tu.",
        "Le tue routine di stretching (nome, esercizi e secondi) restano sul telefono e sul tuo account, e si cancellano con l'account. Le vedi solo tu, a meno che tu non ne pubblichi una nel Feed: il post è una copia della routine com'era quando l'hai pubblicata. Chi vede il post può farla o salvarne una copia tra le sue routine. Cambiare o cancellare la tua routine non cambia il post; cancellare il post lo toglie dal Feed, mentre le copie già fatte restano a chi le ha fatte.",
        "Una routine di Prevenzione viene pubblicata nel Feed quando la finisci, a meno che tu non spenga «Pubblica nel Feed». Il post mostra la zona del corpo, gli esercizi e la durata a chi può vedere i tuoi post. Con l'interruttore spento, la routine resta solo sul tuo telefono.",
        "Se aggiungi un'attività passata da un file, ne teniamo la traccia e gli orari come per una corsa registrata con MuW. Il file non lo teniamo.",
        "Se aggiungi un allenamento in palestra scritto a mano, ne teniamo giorno, ora, durata, esercizi, serie e pesi come per un allenamento registrato con MuW.",
        "Una sessione di stretching si salva con la sua routine, la sua durata e quanti esercizi hai fatto, da sola o dentro l'allenamento in palestra che ha seguito.",
        "Un post «Solo foto» non ha traccia, luogo né orari. Le sue foto arrivano al nostro server ridotte, senza i dati che il telefono aggiunge, come dove e quando sono state scattate. Le vedono, con il titolo, la descrizione e le persone che tagghi, «Tutti» o i tuoi «Follower»: non c'è «Solo io». La scelta parte dal tuo ultimo post, o da «Tutti», e la vedi prima di «Pubblica». Il post resta finché non lo cancelli, o cancelli il tuo account.",
        "Una corsa spesso parte e finisce davanti a casa. Per questo diventa visibile agli altri iscritti solo se, quando la salvi, sotto «Chi può vederla» è scelto «Tutti» o «Follower», e allora vedono la traccia intera, partenza e arrivo compresi, con il titolo che le hai dato, e senza orari, pause né il percorso pianificato, tranne in un video «Insieme» (sotto). La tua scelta resta su questo telefono per la corsa successiva: parte dall'ultima che hai salvato, la vedi prima di «Salva» e puoi cambiarla. Un'attività aggiunta da un file in «Le mie attività» parte da «Solo io»; una aggiunta da un file, o un allenamento in palestra scritto a mano, col «+» del Feed parte da «Tutti», e puoi cambiarlo prima di «Salva».",
        "Se qualcuno ti tagga nel post di una corsa e tu hai registrato la stessa corsa nello stesso momento, e la tua corsa è visibile a quella persona, può mettere la tua traccia in un video «Insieme». La tua linea si muove al tuo passo vero, con le tue pause, dalla prima partenza all'ultimo arrivo: chi vede il video vede quanto andavi veloce, ma non l'ora né la data. Metti la tua corsa su «Solo io» e non si può più usare; un video già fatto resta com'è.",
        "Chi può vedere una tua corsa può anche seguirla con «Parti» e salvarne la stessa traccia come file GPX, senza orari.",
        "Un post per «Tutti» si può aprire anche con un link. Tu, o qualunque iscritto che vede il post, potete condividerne il link, e chi ha il link vede su una pagina web il disegno sulla mappa, il tuo nome utente, il titolo, lo sport e la distanza, anche senza MuW: mai le tue foto, i commenti o i tuoi orari. Ai motori di ricerca è chiesto di non elencare queste pagine. Spegni «Link ai miei post» in Impostazioni e nessun link ai tuoi post funziona più. Un post per «Follower» o «Solo io» non ha mai un link.",
        "Se attivi «Galleria pubblica» in Impostazioni e confermi di avere almeno 18 anni, i tuoi post per «Tutti» che disegnano una forma, una parola o un'immagine possono comparire nella galleria di MuW su getmuw.app/gallery, una pagina web pubblica che i motori di ricerca possono elencare. La galleria mostra solo la linea disegnata, senza mappa, senza i primi e gli ultimi 300 metri e senza coordinate, con il tuo nome utente, cosa disegna, lo sport e la distanza: mai il tuo titolo, le foto, la descrizione, i commenti, il luogo, la data o gli orari. La linea mantiene la sua forma reale, quindi chi conosce la zona può riconoscere le strade, e chi segue la galleria può vedere quando un disegno compare per la prima volta. Parole, foto e disegni a mano compaiono solo dopo che chi gestisce MuW li ha guardati. Lo facciamo con il tuo consenso: togli un post con «Togli dalla galleria» nel suo menu «…», oppure spegni l'impostazione, ed esce dalla galleria entro 10 minuti. Un post per «Follower» o «Solo io», un post nascosto o eliminato non compare mai lì. Ai motori di ricerca è chiesto di non tenerne copie, ma possono ancora mostrare un vecchio risultato per un po'.",
        "Qualunque iscritto che può vedere uno dei tuoi post, per «Tutti» o per «Follower», può farne una sua foto con sopra il tuo disegno, il tuo nome utente, la distanza e il tempo, e condividerla fuori da MuW. La foto si fa sul suo telefono e non arriva mai a noi; una volta condivisa, segue le regole dell'app che la riceve. Spegni «Foto delle mie attività» in Impostazioni e nessun altro potrà più farne dai tuoi post; le foto già condivise restano dove sono state mandate.",
        "Una foto che pubblichi può avere dentro l'immagine il disegno della tua corsa. È lo stesso disegno che mostra il Feed.",
        "Per una giornata di sci, il nostro server confronta la traccia salvata con gli impianti e le piste di OpenStreetMap, che tiene da sé, per scrivere quali hai preso e quante volte. I nomi compaiono nel post, per chi può vederlo. Niente va a un altro servizio.",
        "Sulle foto che pubblichi puoi segnare i capi che indossi: cos'è ognuno, la marca e, se vuoi, il modello e il link a un negozio. Li vede chi vede la foto. Se la corsa torna «Solo io», lasciano il nostro server con le sue foto e restano su questo telefono.",
        "Puoi aggiungere la tua attrezzatura: scarpe, una bici, sci, un casco, qualsiasi cosa usi. Per ogni attrezzo teniamo il tipo, la marca, il modello, il nome che gli dai, il mese in cui l'hai comprato, la tua nota e la sua foto. La foto è ridimensionata e senza i dati che il telefono aggiunge, come dove e quando è stata scattata. Le attività che scegli per un attrezzo aggiungono distanza e tempo ai suoi totali, che il nostro server conta dalle tue attività salvate. Gli altri iscritti vedono la tua attrezzatura sul tuo profilo, coi totali, le note e le foto, a meno che tu non accenda «Nascondi dal profilo» per un attrezzo. Gli sport che scegli per un attrezzo e il suo limite li vedi solo tu. La tua attrezzatura si cancella col tuo account.",
        "Un volo in parapendio che salvi conta, senza il tuo nome, nello storico del decollo da cui sei partito, nella mappa dei decolli: quanti voli e quanti piloti diversi, mese per mese e oggi. Il nostro server lo ricava dal punto di decollo del volo salvato, anche quando il volo è privato, e mostra questi numeri solo quando i piloti diversi sono almeno tre. Il tuo nome e il tuo volo compaiono nei record del decollo (il volo più lungo, il più alto, il più lontano) solo se il post del volo è visibile a tutti. Mentre condividi un volo dal vivo, il decollo mostra che c'è qualcuno in volo, senza il tuo nome; il tuo link compare lì solo se condividi già con tutti nel Feed. I decolli e gli atterraggi vengono da OpenStreetMap.",
        "La mappa degli spot di vela, windsurf, kitesurf e surf mostra luoghi di OpenStreetMap. Quando apri uno spot, il nostro server conta quante delle tue uscite sono partite lì vicino; quel numero lo vedi solo tu e non viene conservato.",
        "Quando condividi un volo di parapendio nel Feed, il post porta anche dei numeri calcolati sul tuo telefono: il punteggio XC, la quota massima, la salita migliore e la salita e la discesa lungo il volo, che ne colorano la linea. Li vede chi può vedere il post, come ne vede la distanza e il tempo.",
        "Per una giornata di sci, l'app manda al nostro server la tua posizione arrotondata a circa 1 km per trovare la stazione più vicina; il meteo lo chiede il server a MET Norway con la posizione della stazione, mai la tua. Stazione, neve e attrezzatura che aggiungi si vedono sul post, per chi può vederlo, e la neve conta anche, senza il tuo nome, nella neve del giorno della stazione.",
        "Il voto e l'après-ski che dai a una giornata di sci restano su questo telefono. Accendi «Condividi voto e après-ski» su quella giornata e vanno al nostro server, per contare nella classifica delle serate: vedi te e chi segui, solo nelle giornate di cui puoi vedere il post. Chi ti segue e può vedere il post di quella giornata vede, con il tuo nome utente, le tue serate di après-ski e il tuo voto medio, come totali, mai giornata per giornata. Spegnilo, cancella la giornata o l'account, e il server li dimentica.",
        "Quando salvi un'attività all'aperto entro 3 ore dalla fine, il nostro server manda a MET Norway il suo punto di partenza, arrotondato a circa 1 km, per chiedere il meteo di quell'ora; MET Norway non riceve il tuo nome. Il meteo (temperatura, cielo e vento) si vede sul post, per chi può vederlo.",
        "Quando inizi un giro di golf, il nostro server chiede a OpenStreetMap (Overpass) i campi da golf entro circa un chilometro da dove ti trovi, con buche, par e green, per mostrarti il par e la distanza dal green. A OpenStreetMap arriva solo il riquadro della zona, mai chi sei o il punto esatto; la risposta resta sul nostro server 30 giorni ed è la stessa per chiunque giochi lì. La distanza dal green la calcola il tuo telefono, non il nostro server. Il giro (buche, colpi, putt, il nome del campo) resta salvato con l'attività nel tuo account e se ne va quando la cancelli.",
        "Quando registri una partita di basket o di tennis all'aperto, a fine partita il nostro server chiede a OpenStreetMap (Overpass) i campi di basket, tennis e padel nella zona di circa un chilometro dove hai giocato, per disegnare dove sei stato sul campo. A OpenStreetMap arriva solo il riquadro della zona, mai chi sei o il punto esatto; la risposta resta sul nostro server 30 giorni ed è la stessa per chiunque giochi lì. Se OpenStreetMap non ha il tuo campo, puoi toccarne due angoli sulla mappa. Il campo (i suoi quattro angoli) e il tempo passato in ogni zona restano salvati con la partita nel tuo account, li vede chi può vedere il post, come la traccia, e se ne vanno quando la cancelli.",
      ],
    },
    {
      heading: "Preferiti, commenti, reazioni e follow",
      blocks: [
        {
          bullets: [
            "Un percorso che tieni fra i «Preferiti» è conservato intero, con la sua linea, che spesso parte vicino a casa tua. Lo vede solo il tuo account, finché non lo togli o elimini l'account.",
            "I tuoi commenti, le tue risposte e le tue reazioni sotto un disegno li vedono gli iscritti che vedono quel disegno. Una reazione a un commento agli altri compare solo come numero; chi ha scritto quel commento legge, nella campanella, che la reazione è tua. Puoi eliminare i tuoi commenti e le tue risposte, e togliere una reazione.",
            "Chi segui, chi ti segue e le richieste di follow sono conservati con il tuo account.",
            "Con «Approva chi ti segue» spento, qualunque iscritto può seguirti subito, senza richiesta, e da quel momento vede i tuoi post per i Follower. Accendilo in Impostazioni e ogni nuova richiesta aspetta il tuo sì.",
          ],
        },
      ],
    },
    {
      heading: "Messaggi privati",
      blocks: [
        "I tuoi messaggi privati stanno sul nostro server: chi ha scritto, a chi, il testo e quando, e per ognuno dei due se ha accettato la conversazione, quando l'ha letta l'ultima volta e fino a quando l'ha tolta dalla sua vista. Non sono cifrati end-to-end. Nell'app una conversazione la vedono solo i suoi due iscritti, e nessuno viene avvisato se un messaggio è stato letto. Li teniamo per darti il servizio che chiedi (contratto).",
        "Un messaggio può portare una foto, un video o un disegno. Una foto la teniamo ridotta, senza i dati che il telefono le aggiunge, come dove e quando è stata scattata. Un video lo teniamo come lo manda il telefono, senza il luogo in cui è stato girato, e lo cancelliamo 30 giorni dopo l'invio, o prima, dai più vecchi, quando il nostro spazio per i video è pieno. Un disegno è una copia del percorso e arriva intero, con la sua partenza: sia una corsa che mandi, come nel Feed, sia un percorso che hai pianificato. Foto e video non sono cifrati end-to-end, non sono nelle nostre copie di sicurezza e si cancellano con il loro messaggio, la conversazione o il tuo account. Quando segnali un messaggio, chi gestisce MuW vede anche la sua foto, il video o il disegno.",
        "Un messaggio a chi non ti segue arriva come richiesta; il primo messaggio di una richiesta passa dallo stesso filtro di parole dei commenti.",
        "Puoi eliminare i tuoi messaggi, per tutti e due. Eliminare una conversazione la toglie dalla tua vista; un messaggio che nessuno dei due vede più viene cancellato. Un blocco cancella la conversazione; cancellare l'account cancella tutte le tue conversazioni, con i messaggi di tutti e due.",
        "Quando segnali un messaggio, l'email a chi gestisce MuW contiene solo quel messaggio, mai il resto della conversazione. Con le push accese, la notifica di un messaggio ne porta l'inizio, attraverso il servizio push di Expo e Apple o Google, come per i commenti.",
      ],
    },
    {
      heading: "Segnalazioni",
      blocks: [
        "Quando segnali un disegno, un capo segnato, un attrezzo, un commento, un profilo, una corsa di gruppo o un gruppo, teniamo chi ha segnalato cosa, il motivo e quando. Chi gestisce MuW la riceve per email e può nascondere agli altri iscritti ciò che è stato segnalato. Non si cancella niente, e il suo autore continua a vederlo. La tua segnalazione non è mai mostrata all'autore.",
      ],
    },
    {
      heading: "Corse di gruppo",
      blocks: [
        "Se crei una corsa di gruppo o dici che ci vai, gli iscritti che la vedono vedono il tuo nome, la tua foto e che ci vai. Cancelliamo le tue corse di gruppo e le tue risposte quando cancelli l'account.",
      ],
    },
    {
      heading: "Gruppi",
      blocks: [
        "Se crei un gruppo o ne fai parte, i suoi membri vedono il tuo nome, la tua foto, il tuo ruolo nel gruppo e i tuoi post nei suoi sport che possono già vedere. Chi non è membro vede solo quanti sono i membri. Gli admin del gruppo vedono chi ha chiesto di entrare e chi è stato invitato. I tuoi gruppi sul profilo li vedi solo tu. Quando cancelli l'account cancelliamo i tuoi gruppi, le appartenenze, le richieste e gli inviti; un gruppo che gestisci passa prima a un altro membro.",
        "Se organizzi un'uscita di un gruppo senza percorso, i membri del gruppo vedono il punto di ritrovo esattamente dove lo metti sulla mappa e la «Meta» che scrivi; in un gruppo Public, se scegli «Tutti», li vede chiunque su MuW.",
        "La chat di un gruppo è sul nostro server: chi ha scritto, in quale gruppo, il testo, la foto se c'è e quando, e per ogni membro fin dove ha letto. Non è cifrata end-to-end. La vedono solo i membri del gruppo, e solo i messaggi scritti da quando sono entrati; nessuno sa se un messaggio è stato letto. Due membri separati da un blocco non vedono i messaggi l'uno dell'altro. Ogni testo passa dallo stesso filtro di parole dei commenti. Una foto la teniamo come nei messaggi privati: ridotta, senza i dati che il telefono le aggiunge, e fuori dalle nostre copie di sicurezza. Chi esce dal gruppo, o ne viene tolto, non legge più la chat; i suoi messaggi restano col suo nome.",
        "Puoi eliminare i tuoi messaggi, e gli admin e i co-admin del gruppo possono eliminare quelli di tutti, per tutti. Quando segnali un messaggio, l'email a chi gestisce MuW contiene solo quel messaggio, con la sua foto. Con le push accese, la notifica di un messaggio porta chi l'ha scritto, il gruppo e l'inizio del testo, attraverso il servizio push di Expo e Apple o Google, come per i commenti. Cancelliamo i tuoi messaggi e le loro foto quando cancelli l'account, e tutta la chat quando il gruppo viene cancellato.",
        "Se partecipi a una forma di gruppo, i membri del gruppo vedono il suo percorso e quale pezzo tieni o hai fatto, con il tuo nome e la tua foto. Non vedono mai la traccia registrata, i tuoi tempi o il tuo passo. Se un membro pubblica nel Feed la forma finita, chi è fuori dal gruppo vede la forma e quanti membri l'hanno disegnata, non il tuo nome. Quando cancelli l'account togliamo il tuo nome e la tua foto dai tuoi pezzi: una forma che hai avviato e un pezzo che hai disegnato restano al gruppo, senza il tuo nome. Cancelliamo tutta la forma quando il gruppo viene cancellato.",
        "Se aggiungi una tua attività a un'uscita di gruppo («Chi c'era»), i membri di quel gruppo vedono il tuo nome, la tua foto e lo sport, la distanza e la linea dell'attività sulla mappa dell'uscita, anche se l'attività è privata; mai i tuoi tempi, il tuo passo o il battito. Puoi toglierla quando vuoi. La togliamo quando lasci il gruppo, quando cancelli l'attività e quando cancelli l'account.",
      ],
    },
    {
      heading: "Lezioni di yoga dal vivo",
      blocks: [
        "Le lezioni di yoga dal vivo sono per maggiorenni (18+). Un insegnante che vuole tenerle manda a chi gestisce MuW, per e-mail, un documento d'identità, un attestato da insegnante e la prova dell'assicurazione. Li controlliamo e non li teniamo: il nostro server tiene solo il giorno del controllo e le due righe che l'insegnante scrive su di sé. Chi ha fatto l'accesso a MuW vede le lezioni di un insegnante con il suo nome, la sua foto e quelle due righe.",
        "Se prenoti una lezione, l'insegnante vede il tuo nome e la tua foto, mai la tua e-mail o il tuo numero di telefono. Il link della videochiamata dell'insegnante va solo a chi ha prenotato, da 15 minuti prima dell'inizio. La lezione si tiene sulla videochiamata dell'insegnante, non dentro MuW: né MuW né l'insegnante la registrano, e vale l'informativa sulla privacy di quel servizio di videochiamate. Cancelliamo le tue lezioni e le tue prenotazioni quando cancelli l'account.",
      ],
    },
    {
      heading: "Feedback",
      blocks: [
        "Quando ci scrivi da «Mandaci un feedback» in «Impostazioni», teniamo il tuo messaggio, la versione dell'app, il sistema del telefono (iOS o Android) e quando l'hai mandato. Chi gestisce MuW lo riceve per email con il tuo nome utente e il tuo indirizzo email, per leggerlo e, se serve, risponderti per email. Non è mai mostrato agli altri iscritti. Quando cancelli l'account, i tuoi messaggi sono cancellati con esso dal nostro server.",
      ],
    },
    {
      heading: "Il gioco delle forme",
      blocks: [
        "Con un account, il nostro server calcola dalle tue corse a piedi salvate quanti chilometri contano per il gioco, i tuoi tempi migliori su distanze da 400 m a 50 km e le forme che hai collezionato. Solo tu vedi la tua collezione e i tuoi tempi migliori. I premi del gioco (edizioni, cornici, titoli e badge) li vedi solo tu, finché non scegli di mostrare sul tuo profilo una cornice, un titolo o fino a 3 badge: da quel momento li vede chi può vedere il tuo profilo. Senza la tua scelta non si vede niente, e puoi toglierli quando vuoi. Per le sfide personali l'app manda con ogni corsa anche la differenza fra l'orologio del telefono e l'ora UTC (il fuso orario, per esempio +1 ora), mai il luogo: serve a contare le corse fatte prima delle 8, di sera o nel weekend, e le settimane secondo la tua ora. Le tue sfide personali e la tua streak le vedi solo tu. Se entri in una squadra, i suoi iscritti vedono il tuo nome utente, la tua foto, i pezzi di una sfida che hai preso e i chilometri che hai dato a ognuno, mai le tue tracce, gli orari delle tue corse o dove hai corso. Una squadra si trova solo con il suo codice: non è mai in una ricerca. Eliminare una corsa toglie i suoi chilometri dal conteggio, e le forme che hai già collezionato restano. Quando elimini l'account, i tuoi dati del gioco si cancellano con lui; nelle sfide di una squadra i pezzi che hai corso restano agli altri, senza il tuo nome.",
      ],
    },
    {
      heading: "I percorsi che chiedi",
      blocks: [
        "Per disegnare un percorso l'app manda al nostro server la partenza, la forma o la parola e la distanza. Quando il telefono ha la mappa offline della zona, il percorso lo disegna da solo.",
        "I percorsi che il nostro motore disegna restano sul nostro server senza chi li ha chiesti, per rispondere subito a chi chiede lo stesso disegno vicino e per consigliarli; contiamo quante corse e quanti preferiti seguono ognuno. Un percorso parte da dove è stato chiesto, spesso vicino a casa di qualcuno, ma non dice mai chi l'ha chiesto o corso.",
        "Le mappe offline vengono dal nostro server: quella intorno a te e, in anticipo, quelle dei paesi vicini. Per mettere un tetto a questi download il server li conta, giorno per giorno, con un numero anonimo che l'app crea per il telefono; il conteggio sta solo in memoria.",
        "Le parole che descrivono una forma sono lette sul nostro server e non vanno a un servizio di AI esterno.",
        "Una foto che scegli per un disegno va al nostro server una volta, per trovarne il contorno: il server non la salva e non la scrive nei log.",
        "Una figura disegnata col dito, o il contorno della tua foto, va al nostro server una volta, come il percorso che chiedi: il server non la tiene.",
        "Per migliorare la ricerca teniamo un evento per ogni ricerca e per alcuni usi dell'app (un percorso scelto, un file GPX esportato, una corsa con il punteggio): il testo in minuscolo, al massimo 200 caratteri, con email e numeri lunghi oscurati; le posizioni solo come quadrati di circa 1 km; niente che dica chi sei o quale telefono era. Questi eventi sono conservati senza un limite di tempo.",
      ],
    },
    {
      heading: "La tua posizione",
      blocks: [
        "La posizione del telefono è usata sul telefono, per far partire un percorso da dove sei e per seguire la tua corsa. Va al nostro server esatta come partenza di un percorso che chiedi, come partenza delle forme che l'app ti prepara qui vicino quando il telefono non riesce a disegnarle da solo, e dentro una corsa che salvi. Fuori dal percorso di una corsa, quando il telefono non trova da solo la strada per tornarci, va esatta al nostro server con il tratto di percorso davanti, per trovarla sulle vie: il server non le tiene. Va arrotondata a circa 1 km per trovare la mappa offline intorno a te, gli atterraggi del parapendio vicini, il vento in quota per il volo e il vento sull'acqua, i percorsi consigliati, i paesi, i disegni, le corse di gruppo e i gruppi vicini, e per mettere prima i luoghi vicini a te in una ricerca; così arrotondata non resta legata al tuo account. Il vento lo scarica il nostro server da DWD ed ECMWF per zone intere, mai con la tua posizione. Quando condividi un'attività dal vivo, la tua posizione esatta va al nostro server e a chi ha il link, come spiegato in «Condivisione dal vivo».",
        "Su iPhone, durante una corsa che hai fatto partire, l'app continua a seguire la tua posizione anche a telefono bloccato o con un'altra app aperta, finché non fermi la corsa; l'iPhone lo mostra con un segno blu in cima allo schermo. MuW chiede la posizione solo mentre usi l'app, mai «Sempre».",
        "Come ogni servizio su internet, il nostro server vede l'indirizzo internet (IP) da cui arriva una richiesta mentre le risponde. Il log del server non scrive posizioni, e nel database non ci sono indirizzi IP.",
        "Un registro delle richieste di percorso, con la loro partenza, esiste per riprodurre un difetto. Sul nostro server è spento; acceso, tiene al massimo 10 MB, poi le righe più vecchie si perdono.",
      ],
    },
    {
      heading: "Condivisione dal vivo",
      blocks: [
        "Durante un'attività puoi toccare «Condividi dal vivo» per creare un link. Mentre condividi, il nostro server riceve ogni 15 secondi la tua posizione esatta con l'ora, i numeri dell'attività (distanza, tempo, passo o velocità, dislivello, calorie) e il battito quando un orologio lo manda. Chiunque abbia il link li vede su una pagina di getmuw.app, senza account: scegli tu a chi mandarlo, e chi lo ha può inoltrarlo. Il link è casuale e non si può indovinare; il nostro server ne tiene solo un hash. Smette di funzionare un'ora dopo la fine dell'attività, al massimo 24 ore dopo l'inizio, o appena smetti di condividere; poi le posizioni e il battito vengono cancellati. Il battito è un dato sulla salute: si condivide solo dopo che l'hai letto nella schermata che viene prima del link. La mappa di quella pagina viene da OpenFreeMap, che vede l'indirizzo internet (IP) di chi la apre, ma non il link né la tua posizione. Per condividere serve un account; cancellando l'account si cancellano le sue condivisioni.",
      ],
    },
    {
      heading: "Questo sito",
      blocks: [
        "getmuw.app non usa cookie e non ha statistiche né pubblicità. Come ogni sito, il nostro server vede l'indirizzo internet (IP) di chi apre una pagina, per mandargliela, e non tiene un registro delle visite: solo le righe tecniche degli errori possono contenere un indirizzo, tenute nel registro di sistema del server finché non viene cancellato. Le pagine di una condivisione dal vivo e di un post caricano la mappa da OpenFreeMap, che vede anche lei quell'indirizzo, ma non chi sei.",
      ],
    },
    {
      heading: "Pubblicità",
      blocks: [
        "MuW mostra i suoi post Style con i link ai negozi, segnati «Pubblicità · Link affiliati». MuW non usa reti pubblicitarie, e l'app non chiede mai di tracciarti nelle altre app. Quando apri un prodotto o tocchi «Compra», il nostro server aggiunge solo uno al conteggio di quel giorno per quel prodotto: non sa chi sei né quale telefono era. «Compra» apre il sito del negozio nel tuo browser passando dal link della nostra rete di affiliazione, Awin: da lì Awin e il negozio registrano il clic e l'eventuale acquisto, con i loro cookie e secondo le loro informative, perché MuW riceva la commissione. Da loro MuW riceve solo i totali di clic, vendite e commissioni, mai chi sei.",
        "Lo stesso conteggio, per giorno e senza sapere chi sei, vale per i capi che gli iscritti segnano sui loro post: chi ha segnato un capo vede quante volte è stato aperto e quante volte si è andati al negozio, mai chi. Il link di un iscritto va diritto al negozio, senza Awin: da lì il negozio registra la visita con i suoi cookie, secondo la sua informativa.",
      ],
    },
    {
      heading: "Strava",
      blocks: [
        "Una corsa va a Strava solo quando lo chiedi, e solo dopo che hai collegato il tuo profilo Strava. Finché è collegato, il nostro server tiene il tuo nome su Strava e le chiavi che Strava ci ha dato per il tuo profilo. A Strava mandiamo allora la traccia con gli orari, il nome e una riga di descrizione. A Strava chiediamo solo il permesso di aggiungere attività, mai di leggere le tue. Su Strava l'attività segue le tue impostazioni di privacy di Strava, non quelle di MuW.",
      ],
    },
    {
      heading: "L'app MuW su Apple Watch",
      blocks: [
        "Con l'app MuW su Apple Watch, durante un allenamento che avvii l'orologio registra la tua posizione, il battito e le calorie attive, e salva l'allenamento in Apple Salute sull'orologio.",
        "Il telefono manda all'orologio i percorsi che scegli («Invia all'orologio» e i tuoi preferiti). A fine allenamento l'orologio manda al telefono la traccia, che resta lì finché non la salvi o la scarti: una corsa salvata va al nostro server come descritto in «Le tue corse e le loro tracce GPS».",
        "Durante una corsa l'orologio manda al telefono il battito, per mostrarlo nella schermata della corsa: non arriva al nostro server. L'orologio chiede la posizione solo durante un allenamento.",
      ],
    },
    {
      heading: "Alimentazione",
      blocks: [
        "«Alimentazione» è un diario che tieni per te. I cibi che aggiungi, il tuo piano della settimana, quello che scrivi di aver mangiato ogni giorno, l'acqua che segni, il tuo obiettivo del giorno, il motivo per cui hai detto di usarla, le calorie che correggi a mano, le tue pesate, le tue misure del corpo, il tuo peso obiettivo e le tue tappe restano solo sul tuo telefono: non arrivano al nostro server e nessun altro li vede, a meno che tu non li mandi con «Invia al mio dietista». Il «Bilancio delle calorie» nel tuo profilo è calcolato sul telefono e lo vedi solo tu.",
        "Per stimare l'energia che consumi, MuW conta sul telefono le attività del tuo account e i dati del corpo che hai inserito in «Impostazioni». Se lo chiedi, MuW calcola anche, sul telefono, dagli stessi dati e con una formula pubblica, una stima di un obiettivo di calorie al giorno: solo dimostrativa, e mai mostrata a chi ha meno di 18 anni. Ogni numero è una stima: MuW non è fatta da professionisti della salute e non fornisce diete né consigli medici. L'ultima pesata diventa anche il tuo peso in «Impostazioni». Le pesate, le misure del corpo, il peso obiettivo e le tappe sono dell'account con cui sei entrato sul telefono: un altro account sullo stesso telefono non li vede, e si cancellano da questo telefono quando elimini l'account nell'app. Gli obiettivi di peso non sono mai proposti a chi ha meno di 18 anni.",
        "Questi dati non sono mai stati sul nostro server, quindi uscire dall'account o eliminarlo non li cancella, tranne le pesate, le misure del corpo, il peso obiettivo e le tappe, che si cancellano quando elimini l'account: il resto rimane sul telefono finché non lo togli lì o non disinstalli l'app.",
        "Se aggiungi cibo da una foto, la foto viene mandata al nostro server insieme al tuo account, perché un modello di AI che gira lì proponga i cibi e i grammi che vede. Il server tiene la foto solo mentre la legge: non viene salvata, non entra nelle copie di sicurezza e non serve ad addestrare modelli, e nessun'altra azienda la riceve. La lista dei cibi trovati aspetta nella memoria del server che il tuo telefono la ritiri, al massimo 30 minuti, poi viene cancellata. Per applicare il limite del giorno contiamo le foto che mandi ogni giorno, un conto che riparte ogni giorno; il nostro registro tiene quanto è durata ogni lettura e quanti cibi ha trovato, senza il tuo account: mai la foto né i cibi. Con le push accese, una notifica ti dice che la lista è pronta, attraverso il servizio push di Expo e Apple o Google: non nomina mai i cibi. La foto e i cibi che confermi restano sul tuo telefono, nel tuo diario, finché non li togli.",
        "Una ricetta che scrivi in «Alimentazione» resta sul tuo telefono, con le sue foto, finché non la pubblichi. Quando la pubblichi arriva al nostro server: il nome, la categoria, le porzioni, i tempi, la lingua in cui è scritta, gli ingredienti, i passi e le foto. Le foto sono ridotte e senza i dati che il telefono aggiunge, come dove e quando sono state scattate. La vedono tutti gli iscritti, con il tuo nome utente e la tua foto del profilo: nel Feed, in «Ricette degli utenti», sul tuo profilo e nelle chat in cui qualcuno la manda. Non c'è «Follower» né «Solo io». La prima volta che pubblichi una ricetta accetti le regole delle ricette: teniamo sul tuo account il giorno in cui l'hai fatto. Se cancelli la ricetta o elimini l'account, la ricetta e le sue foto vengono cancellate dal nostro server. Chi vede la tua ricetta può salvarne una copia tra le sue: la copia resta sul suo telefono, con il tuo nome utente, anche dopo che hai cancellato la ricetta.",
      ],
    },
    {
      heading: "Apple Salute e Health Connect",
      blocks: [
        "Quando accendi «Salva in Apple Salute» (iPhone) o «Salva in Health Connect» (Android), ogni attività che salvi viene scritta anche lì, sul telefono: lo sport, quando è iniziata e finita, la distanza, il percorso e, per una corsa, le calorie attive stimate. Se a fine nuotata in piscina o a fine allenamento in palestra tocchi «Aggiungi il battito da Salute», MuW legge il battito che il tuo orologio ha registrato durante quell'attività, e nient'altro; dopo quel primo tocco lo legge alla fine di ogni nuotata e di ogni allenamento. Medio e massimo restano con l'attività sul nostro server e si vedono nel suo post, a meno che tu spenga «Mostra il battito»; il tempo in ogni zona resta sul telefono. Durante una partita al chiuso (calcio, calcetto, basket, tennis o padel con «Al chiuso» acceso), alla fine MuW legge da Apple Salute la distanza a piedi e di corsa che il telefono o l'orologio hanno registrato in quel tempo, solo il totale, e il battito che l'orologio ha registrato in quel tempo, di cui medio e massimo restano come sopra. Resta con la partita sul nostro server come distanza stimata e si vede nel suo post. Senza il permesso, la partita ha solo il tempo. Niente dei tuoi dati di salute arriva a qualche pubblicità. Puoi fermarlo nell'app Salute o in Health Connect. Quello che c'è già resta finché non lo cancelli lì, anche quando cancelli la corsa o il tuo account.",
        "Quando tocchi «Mostra il mio sonno da Apple Salute», MuW legge il tuo sonno da Apple Salute (il tempo dormito e le fasi del sonno) sul telefono e lì calcola un punteggio del sonno. Niente di tutto questo arriva al nostro server finché non lo pubblichi: con «Condividi» sul tuo profilo, con «Pubblica» come post a sé, o con «Il sonno della notte scorsa» nel post di un'attività. Allora il punteggio, le ore dormite, le fasi e il giorno restano sul nostro server e li vede chi può vedere il tuo profilo o quel post, finché non smetti di condividere, togli il post o cancelli l'account. Mai l'ora in cui sei andato a letto o ti sei svegliato.",
        "Se aggiungi un'attività passata «Da Apple Salute», MuW legge sul telefono gli allenamenti che altre app hanno salvato lì, con i loro percorsi. Solo l'allenamento che scegli arriva al nostro server: quando lo tocchi, un codice ricavato dall'ora e dal luogo di partenza, per sapere se è già tra le tue attività; quando lo salvi, il percorso e gli orari, che teniamo come per una corsa registrata con MuW. Niente di tutto questo arriva a qualche pubblicità.",
        "Quando apri il Feed, MuW cerca anche sul telefono gli allenamenti nuovi con un percorso che altre app hanno salvato in Apple Salute, per proporteli. Niente di questi lascia il telefono finché non ne aggiungi uno.",
      ],
    },
    {
      heading: "Il calendario del telefono",
      blocks: [
        "Quando accendi «Aggiungi al calendario», MuW crea sul telefono un calendario chiamato «MuW» e ci scrive i giorni dei tuoi piani e le attività che hai salvato: lo sport, il nome dell'allenamento, quando è iniziato e finito, e la distanza. Al nostro server non va niente di nuovo. MuW usa solo quel calendario: non legge e non cambia gli altri tuoi eventi. Se il telefono tiene i calendari su iCloud, Google o un altro account, anche il calendario «MuW» va lì e segue le regole di quell'account. «Togli tutto dal calendario» cancella il calendario e tutti i suoi eventi.",
      ],
    },
    {
      heading: "Pronto oggi?",
      blocks: [
        "«Pronto oggi?» legge sul tuo telefono i tuoi allenamenti, il tuo sonno, quello che scrivi nel diario del cibo, come ti senti la mattina e la FTP che scrivi per la bici, per darti un suggerimento ogni giorno. Tutto resta sul telefono: MuW non lo manda al suo server.",
      ],
    },
    {
      heading: "Chi altro riceve dati",
      blocks: [
        {
          bullets: [
            "Hetzner ospita il nostro server e le sue copie di sicurezza, in Germania.",
            "Geoapify riceve le ricerche di luoghi, dei paesi vicini e dei posti di un percorso a tema, con la posizione arrotondata a circa 1 km, e, per dare il nome al luogo di una corsa salvata, la sua partenza arrotondata allo stesso modo: mai la tua porta, la corsa o chi sei. Se il nostro server non risponde, la ricerca di un luogo va invece a Photon (komoot).",
            "OpenFreeMap serve la mappa: come ogni servizio di mappe, vede quale zona guardi.",
            "Le colline della mappa 3D, e di un video nello stile «3D», vengono dalle Terrain Tiles tenute su Amazon Web Services: come ogni servizio di mappe, vede quale zona guardi.",
            "Apple su iPhone, o Google su Android, tramite il servizio di indirizzi del telefono, riceve la posizione da cui parte «Disegna», per scrivere il nome della via. MuW non gli manda nient'altro e non conserva il nome.",
            "Wikimedia dà al nostro server le foto dei paesi: vede quale paese, non chi lo chiede.",
            "Con la mappa «Satellite» Esri fornisce le immagini, e con la mappa «3D» Amazon Web Services fornisce le altezze: come ogni servizio di mappe, vedono quale area guardi.",
            "I servizi Overpass dei dati di OpenStreetMap (overpass-api.de e, quando non risponde, overpass.private.coffee) ricevono dal nostro server la richiesta della mappa di una zona che non ha ancora: vedono quale zona, non chi l'ha chiesta.",
            "Per un percorso con le ciaspole il nostro server chiede ad Amazon Web Services le altezze di una zona che non ha ancora: vede quale zona, non chi l'ha chiesta.",
            "unpkg serve la libreria degli animali 3D del video, quando ne crei uno.",
            "Expo serve gli aggiornamenti dell'app.",
            "Google Ireland Limited (Firebase Cloud Messaging), per consegnare le notifiche push ai telefoni Android. Quando accendi le push, l'app chiede a Firebase un token di registrazione per il tuo telefono; il servizio push di Expo passa ogni notifica (chi ha fatto cosa, e l'inizio di un commento) a Google, che la consegna al tuo telefono. Google vede il token e il contenuto di ogni notifica, non il tuo account né la tua posizione. Il token si toglie dal nostro server quando spegni le push, esci dall'account o lo elimini; quello sul telefono se ne va quando disinstalli l'app.",
            "Resend, negli Stati Uniti, manda le email di MuW: il tuo indirizzo email con la email stessa. Per una segnalazione porta a chi gestisce MuW ciò che è stato segnalato, il suo testo, il motivo e i nomi utente di chi l'ha segnalato e di chi l'ha scritto. Per «Mandaci un feedback» porta il tuo messaggio, il tuo nome utente e il tuo indirizzo email.",
            "Google, con il suo servizio Web Risk, riceve dal nostro server pezzi dell'impronta (hash) di alcuni link che gli iscritti mettono sui loro capi, per controllare che non portino a siti pericolosi: mai il link intero, né chi l'ha messo o chi lo apre.",
            "Open Food Facts riceve il codice a barre che leggi o scrivi in «Alimentazione», per trovare il prodotto: vede il codice e, come ogni sito, il tuo indirizzo IP, mai il tuo account né il tuo diario. Il prodotto che rimanda resta sul tuo telefono.",
            "Strava, come detto sopra.",
          ],
        },
        "Un'immagine o un video della tua corsa creati con «Condividi» si fanno sul telefono ed escono solo dal foglio di condivisione, dove li mandi tu. L'unica eccezione è «Pubblica nel Feed» su un'immagine: diventa una foto del tuo post, va al nostro server come le altre foto del post, e la vede chi può vedere il post. Il video mostra la mappa attorno alla corsa, partenza e arrivo compresi.",
      ],
    },
    {
      heading: "Dove stanno i tuoi dati e per quanto",
      blocks: [
        {
          bullets: [
            "Sul nostro server in Germania, finché hai l'account.",
            "Quando elimini l'account, tutto quello che è tuo si cancella subito: profilo, foto, numero di telefono, corse, disegni, preferiti, commenti, reazioni, follow, dati del gioco e le novità in attesa della tua email. I percorsi disegnati dal nostro motore restano: non dicono niente di chi li ha chiesti.",
            "Una copia di sicurezza del database si fa ogni notte e si tiene 13 giorni: un account eliminato è fuori da ogni copia entro 14 giorni.",
            "Sul tuo telefono: la sessione, le tue scelte (lingua, sport, laghi o mare), le mappe offline, le corse che aspettano ancora di partire e, con un account, la zona da cui partono di solito le tue attività, per suggerirti laghi e mare vicini; si cancella quando esci dall'account.",
            "Solo sul tuo telefono, anche dopo che esci dall'account: quello che scrivi in «Alimentazione» (tranne una ricetta che pubblichi) e le foto dei tuoi pasti.",
          ],
        },
        "Il collegamento fra l'app e il nostro server è cifrato (HTTPS).",
      ],
    },
    {
      heading: "Perché possiamo usare i tuoi dati",
      blocks: [
        {
          bullets: [
            "Per darti il servizio che chiedi (contratto): il tuo account, il tuo profilo, i percorsi che chiedi, e le corse, i preferiti, i commenti, le reazioni e i follow che salvi, le email delle notifiche che hai acceso, e il gioco delle forme.",
            "Il nostro legittimo interesse a far funzionare MuW, a tenerla sicura e a migliorarla: i brevi registri del server, i conteggi che limitano gli scaricamenti delle mappe e gli eventi delle ricerche, che non dicono nulla di chi sei; il confronto dei numeri della tua rubrica, che non ne tiene nessuno; la email quando sei via, che puoi rifiutare all'iscrizione, in «Impostazioni» o in ogni email; le email delle segnalazioni, per tenere MuW sicura; l'archivio dei percorsi disegnati, che non dice nulla di chi sei; i messaggi di «Mandaci un feedback», per leggerli e risponderti.",
            "Il tuo consenso: il numero di telefono che scegli di aggiungere, il collegamento a Strava, il salvataggio delle attività in Apple Salute o in Health Connect e la lettura del battito, della distanza e, con «Da Apple Salute», degli allenamenti e dei loro percorsi da Apple Salute. Puoi ritirare un consenso in qualsiasi momento; quello che è stato fatto prima resta lecito.",
            "Un obbligo di legge, quando una legge ci chiede di conservare o di consegnare dei dati.",
          ],
        },
      ],
    },
    {
      heading: "I tuoi diritti",
      blocks: [
        "Puoi, in ogni momento:",
        {
          bullets: [
            "vedere e correggere i tuoi dati: nome utente, bio e foto in «Profilo», email e numero di telefono in «Impostazioni»;",
            "eliminare una corsa da «Le mie attività», un preferito, un commento, o l'intero account da «Impostazioni», «Elimina account»;",
            "scaricare una copia dei tuoi dati da «Impostazioni», «Scarica i miei dati», o chiederci di fermare o limitare un loro uso;",
            "ritirare un consenso che hai dato;",
            "spegnere qualsiasi email in «Impostazioni» o con il suo link;",
            "fare reclamo all'autorità per la protezione dei dati del tuo paese (in Italia, il Garante per la protezione dei dati personali).",
          ],
        },
        "Per tutto ciò che non puoi fare dall'app, scrivi a muw2610@gmail.com.",
      ],
    },
    {
      heading: "Minori",
      blocks: [
        "Gli account di MuW sono per chi ha almeno 16 anni. Se pensi che qualcuno più giovane abbia un account, scrivici e lo elimineremo.",
      ],
    },
    {
      heading: "Modifiche a questo testo",
      blocks: [
        "Quando questo testo cambia, cambiamo la data in cima; se una modifica è importante la faremo sapere prima che valga.",
      ],
    },
    {
      heading: "Contatti",
      blocks: ["Luca Pallaoro · muw2610@gmail.com"],
    },
  ],
};

export const IT: AboutContent = { help, terms, privacy };
