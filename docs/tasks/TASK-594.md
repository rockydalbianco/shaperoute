# TASK-594 — MuW nel browser: la stessa app su web e desktop

**Stato**: In corso — parte 0 fatta; A1–A2a e tutto il lato server in
`main`, spenti; **A2b in bozza, #2433** (22 dicembre 2026): file nuovi
scritti e provati, file condivisi a turno; poi le fette B–E
**Fase**: prodotto · **Branch**: `docs/TASK-594-part-0` (parte 0), poi un
branch per fetta · **ADR**: ADR-0460

## Obiettivo

Chi ha un account MuW apre un indirizzo dal computer, entra e trova la
stessa app del telefono: tutti gli sport, il profilo, il Feed, il disegno
dei percorsi. Oggi l'app esiste solo su iOS e Android, e `site/` è una
vetrina senza accesso.

## Le parole dell'utente (8 dicembre 2026)

- La richiesta: «Fammi anche il sito web che funziona come l'applicazione
  che puoi usare tutti gli sport ti fai il profilo la funzione dell'app da
  web da desktop dobbiamo replicarlo deve essere uguale identica e poi
  mettiamo le pubblicità anche sull'App del desktop così magari la gente la
  usa anche da computer».
- **«Sì, parti così»** alla proposta: stesso codice dell'app compilato
  anche per il browser (**due dipendenze nuove, `react-native-web` e
  `react-dom`: approvate con queste parole**), indirizzo separato (ad
  esempio `app.getmuw.app`), a fette, parti solo-telefono nascoste,
  pubblicità predisposta ma spenta.
- **«Sì, in questi pubblicità inseriamo quando facciamo una società»**:
  vale la scelta del 9 ottobre 2026 (`docs/PUBBLICITA.md`, TASK-153 fermo).
  Nessun annuncio sul web finché non c'è la società.
- **«No, a tutto schermo»** alla domanda «Sul computer parto con le stesse
  schermate in una colonna centrata, larga come un telefono?»: sul computer
  l'app usa tutta la finestra. Le funzioni, i colori e i componenti sono
  quelli dell'app; cambia la disposizione. Vedi «h».
- **«Non serve, vai»** alla domanda «Ti preparo un disegno delle tre
  disposizioni a tutto schermo da approvare?»: la disposizione descritta in
  «h» (schede in una barra a sinistra; forme lista, mappa, scheda) è
  confermata a parole, senza disegno.
- **«Sì, app.getmuw.app»** alla domanda «L'app web sta su app.getmuw.app,
  con la vetrina che resta su getmuw.app?».
- **«Sì, confermo»** alla domanda «Confermi l'elenco di ciò che sul
  computer non c'è, così com'è?»: l'elenco di «e», con l'accesso a sola
  email e password nella prima versione e i dati solo-telefono che sul
  computer non compaiono.

## Previsioni dell'agente, da confermare dall'utente

Chieste o da chiedere una alla volta; finché non c'è la risposta valgono
come previsione e non si costruisce niente che le renda difficili da
cambiare.

1. *(confermata l'8 dicembre: vedi «Le parole dell'utente» e «h»)*
2. *(confermata l'8 dicembre: l'indirizzo è `app.getmuw.app`)*
3. *(confermata l'8 dicembre: nella prima versione si entra solo con
   email e password; Apple e Google sul web dopo, passi dell'utente nei
   suoi account)*
4. *(confermata l'8 dicembre: l'elenco «Nascosto nel browser», «e»)*
5. **Lingue**: le cinque dell'app, con le stesse parole; nessun testo nuovo
   tranne quelli elencati in «Testi nuovi».

## Contesto da leggere

- ADR-0460 (`docs/DECISIONS.md`): le scelte tecniche di questo task.
- `out/web-version-2026-12-08/MISURA.md` nel checkout principale: i numeri
  della misura (non è nel repository).
- ADR-0177 e `apps/mobile/src/engine/page.ts`: il motore dentro una pagina.
- ADR-0115 e `apps/mobile/src/account/sessionStore.ts`: la sessione.
- ADR-0237 e `apps/mobile/react-native.config.js`: gli annunci fuori dalla
  build di produzione.
- `docs/SITO.md`: la vetrina, che questo task non tocca fino alla parte E.
- `docs/DEPLOY.md`: i passi sul server sono del Coordinatore.

## La misura (su `main`, 7 dicembre 2026, solo lettura)

1.622 file sorgente non di test in `apps/mobile/src`. 716 importano
`react-native`, che `react-native-web` copre. I nodi sono cinque.

| Nodo | Quanto | Cosa serve nel browser |
|---|---|---|
| Salvataggi su file | 74 file importano `expo-file-system` (API sincrona `File`/`Paths`), in 30 cartelle | un sostituto web del modulo, uno solo |
| Sessione | `sessionStore.ts` su `expo-secure-store` (portachiavi) | un posto per il token nel browser |
| API | CORS solo in `live_shares.py` e `post_links.py`, per l'origine del sito | CORS per l'indirizzo nuovo; la chiave `X-API-Key` diventa leggibile |
| Mappe e motore | 15 file usano `react-native-webview` | un sostituto web fatto con `<iframe>` |
| Moduli solo-telefono | Salute, orologio, Live Activity, push, GPS in background, rubrica, annunci | nascosti o sostituiti da «niente» |

54 file leggono `Platform.OS` o `Platform.select` e oggi conoscono solo
`ios` e `android`: si rileggono uno a uno nella fetta che li incontra.

**Non misurato**: quali schermate si aprono davvero (serve la prova di
compilazione della parte A), il peso del pacchetto JavaScript, i tempi di
apertura, tastiera e mouse, il tasto «indietro» del browser.

## Cosa decide l'ordine

### a. Le dipendenze e l'impronta nativa

`react-native-web` e `react-dom` cambiano `apps/mobile/package.json` e
`package-lock.json`. Con ogni probabilità spostano l'impronta nativa di iOS
e di Android, cioè il runtime degli aggiornamenti OTA: un'impronta che si
muove lascia fuori dagli OTA chi ha la build di oggi.

Quindi la PR delle dipendenze entra in `main` **solo in uno di questi due
casi**:

- a un **taglio nativo**, insieme alle altre bozze che lo aspettano; oppure
- dopo la prova, su una copia pulita, che le due impronte **non cambiano**.
  Le calcola il Coordinatore (oggi iOS `8abaeb92…`, Android `3e94d1b9…`).
  Nessun `npm install` o `npm ci` sul Mac senza chiederglielo.

Finché la PR delle dipendenze non è in `main`, la parte A resta una bozza e
le fette B–D non partono. È il vincolo che fissa il calendario.

Un pacchetto `apps/web` a parte non evita il vincolo: la radice ha
`workspaces: ["apps/*", "packages/*"]`, quindi anche un pacchetto nuovo
cambia `package-lock.json`. Regola del Coordinatore (8 dicembre): niente
tocca `apps/mobile/package.json` o il lock fuori dal taglio nativo.

Per non restare fermi fino al taglio, la parte A si divide:

- **A1 — solo file nuovi, nessuna dipendenza**: la logica dei sostituti
  scritta come moduli puri, con i test di oggi (`jest-expo`). Nessun file
  dell'app li importa, quindi il pacchetto iOS/Android non li contiene e
  l'impronta non si muove. Può entrare in `main` subito.
- **A2 — dipendenze, configurazione, cornice**: `react-native-web`,
  `react-dom`, `app.config.ts`, `metro.config.js`, job `web`, la cornice a
  tutto schermo collegata. Bozza fino al taglio nativo (o alla prova delle
  impronte). La prova di compilazione si fa in una copia a parte, nel
  turno che il Coordinatore dà sul Mac.

### b. Dove gira il motore dei percorsi

Il principio non cambia: **l'AI interpreta, il motore decide il percorso**.
Nel browser nessuna geometria viene da altro che dal motore.

- **Prima fetta con «Draw» (parte C): solo il motore del server**, cioè
  `requestRoute` com'è oggi. `onPhone.ts` ha già il server come ripiego:
  nel browser «il telefono» risponde sempre «niente» e si passa al server.
- Il motore nella pagina (Pyodide con `engine.zip`, ADR-0177) nel browser
  girerebbe quasi com'è, ma chiede di scaricare `pyodide.zip`, `engine.zip`
  e le zone: decine di megabyte. Resta **fuori da questo task**; se il
  carico sul server lo chiede, è un task suo.
- Conseguenza da dire al Coordinatore: più percorsi chiesti al server. I
  limiti di richiesta di TASK-565 valgono anche per il browser.

### c. Come entra l'utente

- **Email e password**: `POST /session` e `POST /accounts` come oggi.
- **Il token**: nel browser non c'è il portachiavi. Due strade, scelta in
  ADR-0460 punto 4: `localStorage` (nessuna modifica al server, ma un
  JavaScript ostile nella pagina lo leggerebbe) oppure un cookie `httpOnly`
  messo dal server (più protetto, ma è una modifica all'API e al CORS con
  credenziali). **Previsione dell'agente**: `localStorage` per la prova su
  `localhost` della parte A; il cookie `httpOnly` prima della pubblicazione
  (parte E), come passo del Coordinatore. Da confermare con lui.
- **CORS**: l'API risponde all'origine nuova, e solo a quella. Modifica a
  `services/api` più passo server.
- **La chiave `X-API-Key`** finisce nel JavaScript pubblico. Oggi è già
  dentro l'app, ma nel browser si legge con un clic. Da decidere col
  Coordinatore: una chiave diversa per il web, con limiti suoi.
- **Apple e Google sul web**: fetta dopo, passi dell'utente nei suoi
  account.

### d. File condivisi che il task toccherà

Sono file a turno: la lista va al Coordinatore prima di ogni fetta.

- `apps/mobile/package.json`, `package-lock.json` (vedi «a»).
- `apps/mobile/app.config.ts`: la sezione `web`. Entra nell'impronta: da
  verificare che non la muova.
- `apps/mobile/metro.config.js`: la scelta dei file `.web.ts`. L'impronta
  iOS non lo legge (TASK-500).
- `apps/mobile/App.tsx` e `index.ts`: solo se il punto d'ingresso web non
  può essere un file nuovo. Si prova prima il file nuovo.
- `apps/mobile/src/i18n/**`: solo per i testi nuovi, se approvati.
- Privacy e Termini (`src/about/content/**`, `site/privacy`): parte E.
- `services/api`: CORS e, se scelto, il cookie.
- `.github/workflows/ci.yml`: il job del pacchetto web (vedi «f»).

### e. Nascosto nel browser

Confermato dall'utente l'8 dicembre 2026 («Sì, confermo»).

- Registrare un'attività dal vivo: corsa, bici, volo, sci, nuoto, partite,
  con GPS, voce, schermo acceso, Live Activity.
- Apple Watch e Wear OS.
- Apple Salute e Health Connect: passi, battito, sonno, calorie lette dal
  telefono.
- Notifiche push e promemoria (stretching, allenamento).
- Rubrica del telefono per trovare gli amici.
- Mappe salvate sul telefono e motore sul telefono («Offline maps»).
- Vibrazione, luminosità, schermo sempre acceso.
- Aggiornamenti OTA: il browser carica sempre l'ultima versione.
- Annunci: spenti (vedi «g»).

Restano: accesso, profilo, Feed, post con foto, messaggi, gruppi, Esplora,
«Draw» col motore del server, GPX, «My activities», piani di allenamento,
alimentazione, attrezzatura, importare un file di attività, impostazioni.

I dati che oggi stanno **solo sul telefono** (TASK-566) nel browser stanno
solo in quel browser: non passano dal telefono al computer finché non
passano dal server. Va detto all'utente in una riga dell'app web; il testo
è tra quelli da approvare.

### f. CI

Un job nuovo, `web`, in `ci.yml`: compila il pacchetto web
(`expo export --platform web`) e fa girare i test dei sostituti. Parte solo
quando cambiano `apps/mobile/**` o i sostituti (filtro per area, ADR-0437).
Tempo: **non misurato**; previsione 3–6 minuti, da leggere alla prima
corsa. I test di oggi (`jest-expo`) non cambiano.

### g. Annunci

Un interruttore, `WEB_ADS_ON`, falso. Finché è falso **nessun SDK
pubblicitario viene caricato**: nessuno script di terzi nella pagina,
nessuna richiesta a una rete pubblicitaria, nessun banner dei cookie per la
pubblicità. Lo spazio degli annunci nel Feed (ogni 5 post, ADR-0198) nel
browser resta vuoto come nella build di produzione di oggi. Accenderlo è un
task a parte, dopo la società: account AdSense, testi di privacy e Termini
(oggi «MuW non mostra pubblicità»), scheda dei cookie.

### h. A tutto schermo

Scelta dell'utente dell'8 dicembre 2026; il come qui sotto è confermato
dall'utente lo stesso giorno («Non serve, vai»), senza disegno. La soglia
in pixel e i dettagli di mouse e tastiera restano scelte tecniche.

- **Una cornice sola**, nuova: sopra una certa larghezza della finestra
  (previsione 900 px) le schede di `TabBar` stanno in una barra a sinistra,
  con le stesse icone e le stesse parole; sotto, la finestra stretta e il
  browser del telefono vedono l'app com'è oggi. Il nastro delle pagine da
  scorrere col dito (`tabStrip.ts`, ADR-0323) sul computer non c'è: si
  cambia pagina dalla barra.
- **Tre forme di pagina**, e ogni schermata ne prende una:
  1. *lista* (Feed, messaggi, attività, gruppi): una colonna di lettura
     larga al massimo quanto serve per leggere, con un pannello a destra
     quando c'è qualcosa da affiancare (il post aperto, la chat aperta);
  2. *mappa* («Draw», Esplora, il dettaglio di un percorso): la mappa a
     tutta finestra, i comandi in un pannello a lato invece che nel foglio
     dal basso;
  3. *scheda* (profilo, impostazioni, piani, ricette): contenuto centrato a
     larghezza di lettura, griglie a più colonne dove oggi c'è una colonna.
- I fogli dal basso diventano finestre al centro; le schermate che oggi
  coprono tutto il telefono diventano pagine o pannelli.
- Mouse e tastiera: stato al passaggio del mouse sui pulsanti di vetro
  (ADR-0441), Invio e Esc dove c'è un modulo o una finestra, il tasto
  «indietro» del browser.
- **Costo, detto chiaro**: non è più «la stessa schermata ricompilata».
  Ogni fetta porta anche la disposizione larga delle sue schermate, quindi
  B, C e D sono più lunghe che con la colonna centrata, e toccano i file
  delle schermate (file a turno), non solo i sostituti.
- Nessun colore scritto a mano: larghezze e soglie in `src/theme/tokens.ts`.

### i. La sessione nel browser (parte S)

Una parte a sé, con la sua PR e la sua lista file, come chiesto dal
Coordinatore l'8 dicembre: cambia come l'API riconosce chi entra. Qui c'è
il disegno e le minacce; **nessun codice** finché il Coordinatore non
approva la lista file. Le due scelte dell'utente, in fondo, sono state
fatte il 9 dicembre.

**Oggi** (`accounts.py`, `access.py`, letti su `main` 1a05f7cd):
`POST /session` risponde con un token casuale di 32 byte; l'app lo tiene
nel portachiavi e lo manda come `Authorization: Bearer`; il database ne
tiene solo lo SHA-256; la sessione finisce 90 giorni dopo l'ultimo uso.
Ogni richiesta porta `X-API-Key`; i POST hanno un limite al minuto per
client. Nessun CORS, tranne due risposte per il sito.

**Cosa cambia nel browser**: una pagina web non ha un portachiavi, gira
accanto a script di altri (estensioni, riquadri) e il browser manda da
solo i cookie. Le minacce, e cosa le ferma:

| Minaccia | Cosa succede | Cosa la ferma |
|---|---|---|
| Uno script ostile nella pagina legge il token | entra nell'account per 90 giorni | il token non è mai leggibile da JavaScript: cookie `HttpOnly`; `Content-Security-Policy` stretta sulle pagine dell'app |
| Un altro sito fa partire richieste con il cookie (CSRF) | azioni a nome di chi è entrato | `SameSite=Strict`; l'API accetta richieste che cambiano qualcosa solo con `Origin: https://app.getmuw.app`; `X-API-Key` è un header non standard, quindi ogni richiesta passa dal preflight |
| Un sottodominio fratello (la vetrina, uno futuro) è «same-site» | `SameSite` da solo non lo ferma | il controllo dell'`Origin` esatto; cookie col prefisso `__Host-`, cioè legato al solo host dell'API, senza `Domain` |
| CORS troppo largo | un altro sito legge le risposte | `Access-Control-Allow-Origin` uguale all'origine dell'app, mai `*`, mai l'origine ricopiata; `Allow-Credentials: true`; `Vary: Origin` |
| La pagina dentro un riquadro (mappa, motore) | codice di una pagina che prova a usare la sessione | riquadro con `sandbox="allow-scripts"` senza `allow-same-origin` (`frameBridge`, A1): origine opaca, nessun cookie, nessun deposito |
| L'app messa dentro la pagina di un altro (clickjacking) | clic fatti fare a chi è entrato | `frame-ancestors 'none'` sulle pagine dell'app (Caddy) |
| La chiave `X-API-Key` è nel JavaScript pubblico | chiunque la copia | per il web non è un segreto: una chiave sua (`SHAPEROUTE_WEB_API_KEY`, solo il nome in `.env.example`), accettata solo con l'origine dell'app e con limiti suoi (TASK-565) |
| Un computer condiviso | chi viene dopo trova l'account aperto e i dati nel browser | «Sign out» in vista chiude la sessione; i dati tenuti nel browser **restano** (scelta dell'utente, sotto), separati per account come sul telefono: rischio residuo accettato, scritto sotto |
| Token in un indirizzo o in un log | copiato con un link | mai nell'indirizzo (`webAddresses`, A1b: nessun id, nessun parametro) |

**Disegno proposto** (previsione dell'agente, da approvare dal
Coordinatore):

1. `POST /session` e `POST /accounts`, quando la richiesta viene dal web
   (la chiave del web e l'origine dell'app), mettono il token in un cookie
   `__Host-muw-session`; `Secure; HttpOnly; SameSite=Strict; Path=/`, e
   **non** lo scrivono nel corpo della risposta. Per iOS e Android non
   cambia niente: token nel corpo, `Bearer` come oggi.
2. `current_user` legge il token dall'header `Authorization` oppure, se
   manca, dal cookie. Il database e la durata non cambiano: è lo stesso
   token, tenuto altrove.
3. `DELETE /session` dal web cancella anche il cookie.
4. Il CORS e il controllo dell'`Origin` stanno in un modulo nuovo; il
   preflight (`OPTIONS`) risponde senza chiave, perché un browser non la
   manda lì.
5. In sviluppo, su `localhost`, l'app web tiene il token in `localStorage`
   e manda `Bearer`: è il solo caso, deciso da una variabile di build, mai
   in produzione (ADR-0460 punto 4).

**File**, previsione (lista vera al Coordinatore prima di partire):

```
services/api/shaperoute_api/web_session.py     (nuovo: cookie, origine, CORS)
services/api/tests/test_web_session.py         (nuovo)
services/api/shaperoute_api/accounts.py        (condiviso: token dal cookie, cookie alla risposta)
services/api/shaperoute_api/access.py          (condiviso: chiave del web, preflight)
services/api/shaperoute_api/app.py             (condiviso: il modulo collegato)
.env.example                                   (condiviso: il nome della variabile)
docs/API.md, docs/DEPLOY.md                    (condivisi: la parte nuova)
```

`schemas.py` non si tocca: è dentro `engine.zip`. Il lato app (la sessione
`.web`, le chiamate con le credenziali) viaggia con A2.

**Le due scelte dell'utente** (9 dicembre 2026, chieste una alla volta):

1. Quanto resta aperta la sessione in un browser. Domanda: «30 giorni
   dall'ultimo uso, oppure 90 come sul telefono?». Risposta: **«90 come il
   telefono»**. La durata è quella di oggi (`SESSION_DAYS = 90`, dall'ultimo
   uso): nessuna durata diversa per il web, nessuna colonna nuova.
2. «Sign out» nel browser cancella anche i dati che l'app ha tenuto in
   quel browser? Proposta dell'agente: sì. Risposta: **«No, restano»**.
   «Sign out» chiude la sessione (il cookie e la riga sul server) e basta,
   come sul telefono, dove `signOut` in `useAccount.ts` dimentica la
   sessione e il token delle notifiche e lascia le code dell'account
   (`forgetOutboxOf` e simili partono solo con «Delete account»).

Cosa ne segue, per la parte S e per A2:

- quello che l'app tiene nel browser resta legato all'account che l'ha
  scritto (le code hanno già l'id dell'utente nel nome, come sul
  telefono): chi entra dopo con un altro account non lo vede nell'app e
  non lo manda a nome suo. Una prova lo dimostra quando il deposito viene
  collegato (A2);
- «Delete account» cancella anche nel browser quello che aspettava per
  quell'account, come sul telefono;
- **rischio residuo, accettato con la scelta**: su un computer condiviso
  chi usa lo stesso profilo del browser può leggere i dati rimasti con gli
  strumenti del browser, anche senza entrare. La riga «i dati restano solo
  in questo browser» («Testi nuovi») lo dice a chi usa l'app. Un comando a
  parte per svuotare il browser sarebbe una scelta di prodotto nuova: non
  è nel task.

**Come è stata scritta** (PR #2241, 9 dicembre 2026; scelte tecniche
dell'agente su delega, lette dal Coordinatore e da una revisione di
sicurezza indipendente, rapporto in `out/coordinatore/review-2241.md`):

- `web_session.py` è un middleware ASGI **fuori** da `CheckAccess`. Tocca
  solo le richieste con `Origin` uguale a `https://app.getmuw.app`
  (costante, nessuna variabile la allarga). Con la chiave del web e
  quell'origine: scarta ogni `Authorization` arrivato, mette il token del
  cookie come `Authorization: Bearer` nella richiesta e la segna. Così
  nessun altro modulo dell'API cambia.
- Dall'origine dell'app passa **solo** la chiave del web; la chiave del web
  senza quell'origine non apre niente.
- `POST /session` e `POST /accounts` dal web rispondono `{"user": …}` e il
  token sta solo nel cookie. `POST /session/{provider}` dal web risponde
  503: la sua risposta ha il token nel corpo. Una prova legge il contratto
  servito: le risposte con un `token` sono queste tre e nessun'altra.
- Il cookie viene riscritto a ogni `GET /me` riuscito (90 giorni
  dall'ultimo uso) e cancellato a ogni risposta di `DELETE /session`,
  qualunque sia, e a un `DELETE /me` riuscito. Entrare di nuovo chiude la
  riga della sessione che il browser aveva.
- Ogni risposta al web senza un `Cache-Control` suo porta `no-store`.
- Il nome del cookie è confrontato togliendo solo spazio e tab: un nome
  con 0xA0, 0x85 o 0x1F davanti a `__Host-`, che un host fratello potrebbe
  scrivere per tutto il dominio, non è il nostro.
- All'avvio la chiave del web è controllata accanto a quella dei telefoni
  (`__main__.py`): troppo corta, o uguale a quella dei telefoni, e l'API
  non parte.

**Condizione dell'accensione — parte S2** (punto 1 della revisione; non
blocca il merge di S, blocca la variabile sul server): la chiave del web è
nel JavaScript pubblico, quindi chiunque mandi un `Origin` finto da un
programma passa `CheckAccess` su **ogni** percorso, e solo i POST hanno un
limite. `GET /places` spende la quota di Geoapify; `POST /route-jobs` vale
30 al minuto per indirizzo, 5–50 s di calcolo l'uno. Prima dell'accensione
serve una delle due: una lista dei percorsi ammessi alle richieste del web
(quelli che l'app web chiama davvero, da A2 in poi), oppure un limite per
indirizzo anche sui GET che costano. La lista file di S2 va al Coordinatore
prima di partire.

**Parte S2, come è stata scritta** (PR #2246, 9 dicembre 2026; numeri di
partenza concordati col Coordinatore, da rileggere sull'uso vero prima
dell'accensione): `web_limits.py`, chiesto da `web_session.py` solo per le
richieste del web.

- Non risponde al web: `/docs`, `/redoc`, `/openapi.json` e i percorsi
  solo-telefono (`/me/push-token…`, `/people/from-contacts`,
  `/phone-zones/…`, `/me/live-shares…`), una voce per ogni parte di
  `PHONE_ONLY` in `hiddenOnWeb.ts` (una prova legge quel file).
- Per client (indirizzo; un IPv6 conta per il suo /64): 300 richieste al
  minuto in tutto, 40 ricerche, 10 lavori del motore e del modello, 200
  ricerche al giorno, 600 preflight al minuto.
- Per tutto il web insieme: 30 lavori al minuto, 750 ricerche al giorno
  (numero di partenza basso: un giorno parte dalla prima ricerca, due
  giorni possono toccarsi, e la chiave di Geoapify è anche dei telefoni).
  I 30 lavori contano solo le richieste che l'API ha accettato (stato sotto
  400): quelle rifiutate (422 e simili) pesano solo sul minuto del client
  che le manda. Il tetto del lavoro è chiesto prima di quello del giorno
  delle ricerche: un percorso a tema fermato lì non spende ricerche.
- Ricerche = `GET /places`, `/cities`, `/city-suggestions`,
  `/nearby-cities` e `POST /themed-route-jobs` (stessa chiave Geoapify).
  Oltre un tetto del giorno la risposta è il 503 «spento» dell'endpoint.
- Tabelle a dimensione fissa (20.000 client), in memoria, un solo processo:
  si azzerano a ogni riavvio dell'API.

Cosa resta visibile o da sapere, **prima di fissare i numeri**:

- oltre un tetto delle ricerche solo la ricerca dei luoghi ripiega su
  Photon; nel browser la ricerca delle città e «Near me» di Explore restano
  vuote. Si chiude in A2 (vedi sotto);
- a un indirizzo condiviso (scuola, ufficio, rete mobile) i numeri valgono
  per tutti insieme: cinque persone che disegnano nello stesso momento
  riempiono le 300 al minuto;
- una ricerca sbagliata (422) o servita dalla cache conta lo stesso;
- gli altri percorsi senza account hanno solo le 300 al minuto (nessuno
  spende una chiave a pagamento);
- il conteggio per client vale finché Caddy non ha `trusted_proxies` e la
  porta 8000 resta solo su 127.0.0.1 (controllato dal Coordinatore il 9
  dicembre). **Da ricontrollare a ogni cambio di Caddy** (punto W4): con
  un `trusted_proxies` sbagliato ognuno sceglie il proprio indirizzo e i
  limiti per client non valgono più.

**Da dire all'utente quando il Coordinatore propone l'accensione** (punti
X1 e W5 dell'ultima revisione): la chiave del web è pubblica, quindi chi
la prende può far fallire **nel browser, per tutti**, il disegno dei
percorsi (riempiendo i 30 lavori al minuto con richieste valide da più
indirizzi) e la ricerca delle città (spendendo le 750 ricerche del
giorno). I telefoni, il server e la quota a pagamento restano protetti: è
un disservizio del solo sito, che finisce col minuto o col giorno.

**Limiti noti, accettati** (punto X4): con la tabella al minuto piena
(20.000 client diversi in un minuto) il web non risponde finché dura
l'ondata, e mai più di un minuto dopo; tra il «chiedo» e il «conto» dei
lavori di tutto il web, le richieste in volo insieme possono superare i 30
del loro numero (ogni client resta tenuto dai suoi 10 al minuto).

**Da fare in A2, deciso dal Coordinatore il 9 dicembre** (punto W5 della
revisione di #2246): quando la ricerca delle città o «Near me» di Explore
ricevono un 503 nel browser, non devono restare vuote. O ripiegano su
un'altra fonte come fa `placeFinder.ts` con Photon per i luoghi, oppure
mostrano un messaggio chiaro al posto della lista vuota: in quel caso è un
testo nuovo, da far approvare all'utente («Testi nuovi»).

**Da passare ad A2** (il lato app): le chiamate con le credenziali
(`credentials: "include"`), mai un `Authorization`; la risposta di accesso
senza `token`; se «Sign out» non riceve risposta (rete, errore 500 senza
intestazioni) il cookie può restare, e l'app deve dire che l'uscita non è
riuscita invece di mostrarsi uscita.

**Dei passi server del Coordinatore** (fuori dal codice): HSTS su `api.` e
`app.`; registri di Caddy senza cookie; CSP stretta anche sulle pagine HTML
che l'API serve (`/live`, `/post`, `/password/reset`); `app.` servita dallo
stesso server di `api.` (Safari); `frame-ancestors 'none'`.

## Le fette

Ogni fetta è una PR con la sua lista di file, mandata prima al Coordinatore.

- **0 — documenti** (questa): task file, ADR-0460.
- **A — fondamenta**, in due PR (A1 file nuovi senza dipendenze, A2
  dipendenze e configurazione: vedi «a»): compilazione web; sostituto di `expo-file-system`;
  sostituto di `react-native-webview`; sessione; i moduli solo-telefono che
  rispondono «niente»; la cornice a tutto schermo con la barra a sinistra
  («h»); job `web` in CI. Fatta quando la schermata d'accesso si apre su
  `localhost`, a tutto schermo, e si entra con un account di prova contro
  l'API locale. Bozza finché vale il vincolo «a».
- **B — accesso, profilo, Feed**, con la loro disposizione larga.
- **C — Esplora, «Draw» col motore del server, GPX**, forma «mappa».
- **D — allenamento, alimentazione, gruppi, messaggi, attrezzatura**, con
  la loro disposizione larga.
- **S — la sessione nel browser** («i»): server, parte a sé, prima di E.
- **S2 — cosa apre la chiave del web**: condizione dell'accensione, non
  del merge di S (vedi «i», in fondo). Prima che la variabile
  `SHAPEROUTE_WEB_API_KEY` venga proposta per il server.
- **E — pubblicazione**: sottodominio, Caddy, CORS in produzione, cookie,
  privacy («This website» e l'app web), pagina di accesso linkata dalla
  vetrina. Passi del Coordinatore, ognuno col sì dell'utente a lui.
- **Dopo, task a parte**: Apple e Google sul web, motore nella pagina,
  annunci.

## Testi nuovi

Da mostrare all'utente prima di ogni «pronta». Previsti, non ancora scritti:

- la riga «questo dato sta solo in questo browser»;
- cosa dice una schermata che nel browser non c'è («Open MuW on your
  phone to record»);
- privacy e Termini per l'app web (parte E).

## Criteri di accettazione

Parte 0:

- [x] Task file e ADR-0460 scritti, con le parole dell'utente e la data.
- [x] Dipendenze nuove dichiarate, con il vincolo dell'impronta.
- [x] Motore, accesso, file condivisi, elenco del nascosto, CI e annunci
      detti chiaro.
- [ ] Branch e commit mandati al Coordinatore per il lotto dei documenti.

Parte A (da confermare quando parte):

- [ ] `expo export --platform web` compila in CI, job `web` verde.
- [ ] La schermata d'accesso si apre su `localhost`; si entra e si esce.
- [ ] Sopra la soglia la barra delle schede è a sinistra e la pagina usa
      la finestra; sotto, l'app è quella del telefono.
- [ ] I test dei due sostituti sono deterministici e verdi.
- [ ] Le impronte iOS e Android sono le stesse di prima, oppure la PR resta
      bozza fino al taglio nativo.
- [ ] Il pacchetto iOS/Android non contiene i file `.web.*`.

## File toccati

Parte 0:

```
docs/tasks/TASK-594.md
docs/DECISIONS.md   (ADR-0460: riga d'indice e voce nuova)
docs/STATUS.md      (la voce di questo task)
```

Parte A1 (tutti nuovi; lista mandata al Coordinatore l'8 dicembre):

```
apps/mobile/src/web/memoryFiles.ts        + memoryFiles.test.ts
    i «file» del telefono in memoria: leggere, scrivere, togliere, elencare
    in modo sincrono; quello che il sostituto di expo-file-system userà
apps/mobile/src/web/fileStore.ts          + fileStore.test.ts
    da memoria a un deposito che dura (IndexedDB dietro un'interfaccia,
    finta nei test): caricare all'avvio, scrivere in coda, mai a metà
apps/mobile/src/web/frameBridge.ts        + frameBridge.test.ts
    i messaggi tra l'app e la pagina dentro un <iframe>: lo stesso
    contratto di injectJavaScript / ReactNativeWebView.postMessage
apps/mobile/src/web/wideFrame.ts          + wideFrame.test.ts
    la soglia e le tre forme di pagina: data una larghezza, cosa si mostra
apps/mobile/src/web/hiddenOnWeb.ts        + hiddenOnWeb.test.ts
    l'elenco «e» in un posto solo: quali funzioni il browser non ha
```

Parte A2, lista approvata dal Coordinatore il 9 dicembre 2026, in due PR.

A2a (PR #2252; solo file nuovi che nessun file dell'app importa, entra
subito come A1):

```
apps/mobile/src/web/webFetch.ts      + webFetch.test.ts
    il fetch del browser per l'app web: verso l'API parte col cookie
    (credentials: "include") e mai con Authorization; la risposta di
    accesso/iscrizione del web ({user}) riceve un token segnaposto fisso,
    così accounts.ts, useAccount e chi prende `token` restano com'erano;
    verso chiunque altro la richiesta passa com'è
apps/mobile/src/web/owedSignOut.ts   + owedSignOut.test.ts
    l'uscita «dovuta» finché l'API non ha risposto a DELETE /session: il
    segno resta nel browser, la richiesta viene ripetuta (al più ogni 5 s),
    e intanto nessun'altra richiesta parte col cookie. Nessun testo nuovo
apps/mobile/src/web/cityFallback.ts  + cityFallback.test.ts
    punto W5: a un 503 di /cities, /city-suggestions, /nearby-cities il
    browser chiede Photon e risponde nella forma dell'API ({places})
apps/mobile/src/web/keptSecrets.ts   + keptSecrets.test.ts
    le tre chiamate di expo-secure-store sopra localStorage (lì c'è
    l'utente e il segnaposto, mai un token)
```

A2b (bozza fino al taglio nativo o alla prova delle impronte; i file
condivisi sono a turno, da chiedere al Coordinatore quando parte):

```
apps/mobile/package.json            (condiviso: react-native-web, react-dom, "main": "./index";
                                     NIENTE script web: sposterebbe le due impronte, vedi
                                     «A2b — stato al 22 dicembre»)
package-lock.json                   (condiviso; `npx expo install` lo fa il Coordinatore nella copia pulita)
apps/mobile/metro.config.js         (condiviso: resolveRequest che solo per platform "web"
                                     manda i pacchetti solo-telefono ai sostituti; per le altre
                                     piattaforme restituisce context.resolveRequest invariato,
                                     con una prova e il confronto del bundle iOS prima/dopo)
apps/mobile/app.config.ts           (NON toccato in A2b: una sezione web sposta le due
                                     impronte; nome e icona per il browser passano alla parte E,
                                     con una voce «web» in fingerprint.config.js)
.github/workflows/ci.yml            (condiviso: job web)
apps/mobile/index.web.ts            (nuovo: monta webFetch, chiama settle() all'apertura e
                                     al ritorno della rete, carica il deposito, poi Root)
apps/mobile/src/web/shims/*.ts(x)   (nuovi: un sostituto per pacchetto; elenco chiuso alla
                                     prova di compilazione)
apps/mobile/src/web/WebFrame.tsx    (nuovo: la cornice a tutto schermo)
apps/mobile/src/tabs/TabBar.web.tsx (nuovo: Metro lo sceglie da solo nel browser)
apps/mobile/src/tabs/TabBarWeb.test.tsx (nuovo)
apps/mobile/src/web/openPage.ts     (nuovo, 22 dicembre: l'apertura della pagina, che
                                     index.web.ts chiama prima di caricare l'app)
apps/mobile/src/web/thisPage.ts     (nuovo: quel che i sostituti di una pagina condividono)
apps/mobile/src/web/standIns.js     (nuovo: la mappa nome → sostituto per webResolver.js)
apps/mobile/src/web/*.test.ts(x), src/web/shims/*.test.ts(x)   (nuove prove)
apps/mobile/src/web/owedSignOut.ts, sessionWatch.ts, cityFallback.ts, con le loro prove e
webFetch.test.ts                    (del task, già in main: C3, C1, C4 — codice già rivisto,
                                     il delta va al revisore del web)
```

Tolti dalla previsione: `src/tabs/TabShell.tsx`, `src/theme/tokens.ts`.
Non toccati: `App.tsx`, `accounts.ts`, `useAccount.ts`, `cities.ts`, i18n,
`services/api`. Un terzo pacchetto (`@expo/metro-runtime`, se expo 57 lo
chiede a parte) è una domanda all'utente. La data del taglio nativo la
decide l'utente (è nella lista di domande del Coordinatore); il turno sul
Mac per la prova di compilazione si chiede quando A2b è pronta.

Da ricordare dopo A2a:

- le domande a Photon (`layer=city`, `/reverse` con `radius` e `limit`)
  vengono dal documento della sua API e non sono state provate dal vivo:
  una prova alla compilazione di A2b. Se una è sbagliata resta il 503;
- con il ripiego le ricerche di città vanno dal browser a Photon: la riga
  della privacy è da rileggere nella parte E (condizione dell'accensione,
  segnata dal Coordinatore);
- l'app passa il token anche alle immagini (`<Image source={{ uri,
  headers }}>`), che non passano da `fetch`: le immagini private nel
  browser sono da risolvere nella fetta che porta ogni schermata (B);
- richieste già partite quando si preme «Sign out» non vengono richiamate;
  un browser che non riapre più il sito tiene il cookie fino ai 90 giorni.

Dalla rilettura di sicurezza di #2252 (9 dicembre 2026; B1, B2, B6 e
parte di B7 corretti nella stessa PR), **condizioni dell'accensione del
web**, tenute dal Coordinatore:

- B3 (in A2b): due schede, due account. La pagina sa chi è da quello che ha
  letto all'avvio, il server dal cookie, che è di tutte le schede: si
  ascolta l'evento `storage` su `shaperoute.session` e sul segno
  dell'uscita dovuta, e la pagina si azzera quando cambiano;
- B4: la risposta tardiva di un'uscita può togliere il cookie di una
  sessione aperta dopo in un'altra scheda (sempre verso «uscito»);
- B5: senza `localStorage` il segno dell'uscita dovuta dura quanto la
  pagina; finché l'uscita è dovuta chi è alla tastiera può togliere il
  segno a mano. Una riga «non sei ancora uscito: sei offline» sarebbe un
  **testo nuovo**: domanda all'utente quando si arriva alla fetta B;
- B7, il resto: ricordare «spento» per qualche minuto come fa
  `placeFinder` (oggi ogni tasto chiede prima all'API, e conta nelle 300
  al minuto); i nomi vengono da OpenStreetMap, che chiunque modifica:
  restano testo semplice quando arrivano le schermate (fetta B); la prova
  dal vivo delle domande a Photon;
- B8: un prefisso per le chiavi dell'app in `localStorage` — **fatto in
  A2c** (`muw.kept.`).

Fatti in A2c (PR #2256, 10 dicembre 2026): B3 la parte pura
(`sessionWatch.ts`), B7 «ricordare spento» (`webFetch.ts`, 3 minuti), B8.

Dalla rilettura di #2256, **da fare in A2b** quando si montano i moduli:

- C1, il montaggio: `watchSession` va chiamato all'apertura con
  `browserKept()`, l'evento `storage`, e «mostrata di nuovo» = `pageshow`
  con `persisted` più `visibilitychange` a visibile; il sostituto di
  `expo-secure-store` e l'uscita chiamano `ownChange()` dopo ogni loro
  scrittura, perché il browser non manda a una pagina l'evento di quello
  che ha scritto lei. `listen` dentro un `try` che azzera;
- C3: un segno d'uscita che compare ricarica ogni altra scheda, e ognuna
  manda la sua `DELETE /session`; una scheda può ripartire fino a tre volte
  per una sola uscita altrove. Rimedio: un segno che **sparisce** non
  riavvia la pagina, e `settle()` all'apertura aspetta un attimo se il
  segno è fresco;
- C4: la guardia «nessun file dell'app li importa» non legge
  `metro.config.js` né `index.web.ts`: in A2b va allargata o sostituita, e
  detto nella PR; i sottopercorsi (`expo-file-system/next`) vogliono voci
  loro nella mappa dei sostituti; il commento di `ASKING_PHOTON` deve dire
  che il browser manda comunque `Origin`; la riga della privacy (parte E)
  deve dire che un 503 su uno dei tre percorsi delle città sposta tutti e
  tre su Photon per la pausa;
- un browser senza `localStorage` non ha eventi: lì ogni pagina sa solo di
  sé (limite noto).

Dalla scansione del codice del 10 dicembre 2026 (gruppo G5, smistata dal
Coordinatore; ogni punto riletto sul codice di `main`), **prima di A2b o
dell'accensione del web**:

| # | Peso | Dove | Cosa | Quando |
|---|---|---|---|---|
| G5-1 | media | `web/fileStore.ts`, `memoryFiles.ts` | due schede caricano ognuna tutti i file all'apertura e scrivono la propria copia intera: vince l'ultima. Le code (`keptList`, `photoPostOutbox`) si perdono, o tornano dopo un «Delete account» fatto nell'altra scheda | fetta A2d, prima che A2b monti lo store |
| G5-2 | media | `web/indexedDepot.ts` | niente `onclose`/`onversionchange`, e l'apertura riuscita resta in cache: una connessione persa non si riapre e ogni scrittura fallisce in silenzio; un aumento di `DEPOT_VERSION` lascia le schede nuove senza file | A2d |
| G5-3 | media | `web/expoFiles.ts` | manca `UploadType`, e `upload`/`downloadFileAsync` rifiutano: li usano `api/messageMedia.ts`, `feed/PhotoViewer.tsx`, `api/dataCopy.ts` (il commento che li dice «solo mappe offline» è sbagliato). Quei percorsi oggi non passano da `fetch`, quindi non porterebbero il cookie | commento e `UploadType` in A2d; caricare e scaricare davvero nelle fette B/D |
| G5-4 | media | `account/useAccount.ts` | «Sign out» mostra subito «uscito» e manda `DELETE /session` senza aspettare. Nel browser lo copre `owedSignOut` (ripete, e intanto niente parte col cookie); dire all'utente che l'uscita non è ancora arrivata è la riga del punto B5 | testo nuovo: domanda all'utente alla fetta B |
| G5-5 | bassa | `account/messages.ts` | nel browser un `401 unauthorized` (chiave del web cambiata) dice «Update the app»: serve «ricarica la pagina», in en/it/de/fr/es | testo nuovo: domanda all'utente alla fetta B |
| G5-6 | bassa | `web/fileStore.ts` | una scrittura risulta riuscita prima di essere in IndexedDB: chiudere la scheda può perdere le ultime; `keptList.save` nel browser torna sempre vero | A2d: le scritture partono subito, non in fila; il resto è limite noto |
| G5-7 | bassa | `web_limits.py` | S2 è un elenco di esclusi: una rotta nuova è aperta alla chiave pubblica per impostazione. Proposta: una prova con l'elenco delle rotte raggiungibili **senza account** con la chiave del web | da disegnare col Coordinatore (non deve diventare un file che ogni task dell'API tocca) |
| G5-8 | bassa | `web/indexedDepot.ts` | tutto lo store, foto in base64 comprese, è caricato in memoria senza tetto | da misurare nella fetta B, dove arrivano le foto |
| G5-9 | bassa | `web/memoryFiles.ts` | gli indirizzi dei file non sono normalizzati (correttezza, non sicurezza) | A2d |
| G5-10 | — | server | `FORWARDED_ALLOW_IPS "*"` in `deploy/compose.yaml` con la verifica di Caddy; HSTS, CSP, `frame-ancestors`, log di Caddy senza cookie | passi del Coordinatore (`DEPLOY.md`, «La chiave dell'app nel browser») |
| G5-11 | prodotto | — | manca «Sign out everywhere»: una sessione del web dimenticata si chiude solo col reset della password, e il cambio email non chiude le altre sessioni. Il testo «questi dati restano in questo browser» va scritto e approvato prima dell'accensione («Testi nuovi») | domande all'utente, tenute dal Coordinatore |

Prove che mancavano, scritte con A2d: due schede su uno store; la
connessione a IndexedDB chiusa dopo l'apertura; le scritture in volo;
l'import di `UploadType` dal sostituto.

**A2d (PR #2269, 10 dicembre 2026)** chiude G5-1, G5-2, G5-6, G5-9 e la
parte piccola di G5-3. Tra le schede passa un **segno** dell'indirizzo del
file (`markOf`, 8 cifre esadecimali), non l'indirizzo: un indirizzo può
portare il numero dell'account. **Limiti noti, accettati:**

- due schede che scrivono lo **stesso file nello stesso istante**: ogni
  scrittura è intera, lo store tiene l'ultima, e la scheda che ha scritto
  per prima lo viene a sapere dal segno dell'altra; quello che la sua
  scrittura aveva aggiunto è perso. Una lista tenuta in un solo file (una
  coda di invio) può così perdere una voce aggiunta in due schede insieme;
- una scrittura è «fatta» per l'app prima che il browser l'abbia tenuta;
  quello che lo store rifiuta lo dice `unsaved()`;
- una scheda più vecchia della versione del database, dopo aver lasciato
  la connessione, riceve un rifiuto a ogni chiamata: va ricaricata.

**G5-7 (PR #2275, 10 dicembre 2026, solo prove):** in
`services/api/tests/test_web_limits.py` le rotte che rispondono **senza
account** sono nominate una per una (62); una rotta nuova senza account fa
fallire la prova finché qualcuno non decide se una pagina può chiamarla
così; una con account passa da sola. Scrivendo l'elenco sono uscite due
rotte che leggono le strade senza account e non avevano i tetti del web.
Deciso col Coordinatore il 10 dicembre, in una PR a parte su
`web_limits.py`: `POST /way-back` (la guida in corsa) non risponde più al
web; `POST /stroke-matches` ha tetti suoi, 40 al minuto per client e 300
per tutto il web, e **non** quelli dei lavori: il disegno a mano manda un
tratto a ogni dito alzato, e con i 10 e 30 al minuto dei lavori una sola
persona avrebbe fermato i percorsi di tutti. Numeri di partenza, da
rileggere sull'uso vero.
Dalla rilettura di #2280 (S1, S2): i tetti di tutto il web, lavori e
tratti, si contano all'ingresso e si restituiscono quando l'API rifiuta
(`4xx`, `3xx`); `5xx` e richieste senza risposta restano contati. Limite
noto: un corpo mandato lentamente di proposito tiene il posto finché il
server lo aspetta.

**R1 — condizione dell'accensione del web, PR #2288** (dalla rilettura
di #2280 a 5df7a8fc): un corpo che non arriva tiene un posto di tutto il
web. `POST /route-jobs` con `Content-Length` e nessun corpo, tenuto
aperto: contato all'ingresso, mai risposto, mai restituito; tre indirizzi
con dieci richieste al minuto tengono i 30 lavori. Il rimedio è **nel
codice**, non in Caddy (in Caddy 2.6 un tempo di lettura vale per tutto
l'ascolto, anche per il video da 40 MB di un telefono lento): per i POST
del web sui percorsi dei lavori e dei tratti il middleware legge lui il
corpo **prima** di contare il colpo di tutto il web (scadenza di circa
10 s, entro la dimensione che Caddy già concede), poi lo passa all'API; il
minuto del client resta contato all'ingresso; un corpo in ritardo riceve
`408` e non conta niente per il web. La lista dei file va al Coordinatore
prima del codice.

**Dalla rilettura di #2288 (12 dicembre 2026; F1, F2, N1b, N2, N3 corretti
nella stessa PR), condizioni dell'accensione del web — scelte dell'utente,
come X1, non codice:**

- N1: quindici client con quattro POST di soli header ciascuno, riaperti
  via via che scadono (ogni 5 secondi), tengono piena la sala dei corpi
  piccoli. Intanto lavori e tratti del web ricevono `429` (ricerche,
  letture, account e telefoni vanno avanti). Prima di R1 bastavano tre
  indirizzi e trenta connessioni;
- G1, quello che resta dopo i tre rimedi (sala scelta dalla dimensione
  dichiarata, attesa guadagnata coi byte arrivati, un posto per client):
  dieci client che tengono ciascuno un corpo grande in arrivo alla
  velocità minima (50 KB al secondo: 4,5 MB in 90 secondi) occupano la
  sala dei corpi grandi, e le foto e i percorsi lunghi del web ricevono
  `429` finché dura. Un corpo dichiarato e mai mandato tiene un posto 5
  secondi alla volta;
- W4, di nuovo: il conto «per client» delle sale, come ogni altro, vale
  finché Caddy non ha `trusted_proxies`. Da ricontrollare a ogni modifica
  di Caddy;
- dalla terza rilettura di #2288 (13 dicembre 2026), in una PR piccola di
  seguito sugli stessi tre file: **H1** — un corpo senza `Content-Length`
  non è più rifiutato a 1 MB: è letto fino al tetto del suo percorso,
  nella sala dei corpi di quella dimensione (una foto mandata a pezzi
  passa). Prima dell'accensione resta comunque da provare una foto oltre
  1 MB da Chrome e da Safari contro il server vero. **H2** — la sala dei
  corpi grandi resta a dieci posti e non sedici: sedici chiederebbero 16
  client lenti invece di 10, lo stesso ordine di fatica, per 96 MB in più
  nel caso peggiore su un server senza swap, dove ogni foto letta viene
  poi tenuta ancora due o tre volte mentre è decodificata (deciso
  dall'agente su delega; la ragione è accanto al numero in
  `web_limits.py`). **H3** — una prova che poteva fallire per i tempi;
- trovato misurando gli schemi, non cambiato (è `schemas.py`): il `text`
  di `POST /shape-readings` e i nomi `shape`, `activity`, `style`,
  `placement`, `word` non hanno `maxLength` nei modelli: li rifiuta chi li
  usa, dopo averli letti. Per il web li limita la dimensione del corpo;
  per i telefoni solo i 16 MB di Caddy. Da dare a chi ha quei modelli;
- il Caddyfile letto dalla prova è quello del repository: sul server gira
  `/etc/caddy/Caddyfile`, che deve restare uguale nei 16 MB.

**R2 — nota:** un `422` che arriva *dopo* che il motore ha provato
(`shape_not_drawable`) viene restituito come ogni altro `4xx`, in ritardo:
il posto è stato tenuto per tutta la durata del lavoro. È il male minore;
per distinguerlo da un corpo rifiutato servirebbe che chi rifiuta i corpi
non validi segnasse la sua risposta.

Per A2b: `openFileStore(depot, pages)` con un `BroadcastChannel`;
`refresh()` su `pageshow` (persisted) e al ritorno visibile, accanto al
controllo di `sessionWatch`.

## Fuori scope

- Funzioni che l'app del telefono non ha: il computer mostra le stesse,
  disposte in largo.
- Annunci veri, AdSense, banner dei cookie.
- Il motore dei percorsi nella pagina del browser.
- Registrare attività dal computer.
- Un'app da installare (Electron, Mac App Store, Microsoft Store): «desktop»
  qui vuol dire il browser del computer.
- Toccare `site/`: la vetrina è di TASK-588 e TASK-589.
- Qualunque geometria prodotta fuori dal motore.

## Esito

*(parte 0)* Misura fatta, scelte dell'utente registrate, ADR-0460 scritto.
L'utente ha scelto il tutto schermo e ne ha confermato la disposizione
(«h»), l'indirizzo `app.getmuw.app`, l'elenco del nascosto («e») e gli
indirizzi delle pagine in inglese.

*(A1, 8 dicembre 2026, #2216 in `main` 1a05f7cd)* Cinque moduli puri in
`apps/mobile/src/web/`, 57 test: `memoryFiles`, `fileStore`, `frameBridge`,
`wideFrame`, `hiddenOnWeb`. Nessun file dell'app li importa.

*(A1b, #2218 in `main` 49c02c7d)* `webAddresses`: un indirizzo per
schermata, in inglese (scelta dell'utente, «Sì, in inglese»), mai un id o
un dato personale nell'indirizzo.

*(A1c, 9 dicembre 2026, #2222 in `main` d4e71051)* `expoFiles`: File,
Directory, Paths con la forma di `expo-file-system` sopra `memoryFiles`.

*(A1d, 9 dicembre 2026, #2223 in `main` d1e08bae)* `indexedDepot`: il
deposito su IndexedDB. Con questa, in `apps/mobile/src/web/` ci sono otto
moduli puri; nessun file dell'app li importa ancora.

*(parte S, 9 dicembre 2026)* Le due scelte dell'utente sono fatte («i»):
sessione di 90 giorni come sul telefono; «Sign out» non cancella i dati
tenuti nel browser. Codice scritto: PR #2241, in bozza fino alla revisione
di sicurezza (fatta: niente di bloccante, i punti corretti nella stessa
PR). In `main` da 8bde0373. Spenta senza `SHAPEROUTE_WEB_API_KEY`.

*(parte S2, 9 dicembre 2026, #2246 in `main` 96e4a32d)* I limiti per la
chiave pubblica del web (`web_limits.py`), riletti due volte dal revisore
di sicurezza (W1–W4, poi X1–X3, corretti nella stessa PR). File: i due
nuovi, `web_session.py`, e una riga in `tools/ci_changes.py`
(`CROSS_READS`: una prova dell'API legge `hiddenOnWeb.ts` dell'app; il
file l'ha dato il Coordinatore per quella sola voce). S e S2 vanno sul
server col passo 50, **inerti**: nessuna variabile del web nel `.env`.
`docs/API.md` («L'app nel browser») e `docs/DEPLOY.md` («La chiave
dell'app nel browser») scritti.

*(A2a, 9 dicembre 2026, #2252 in `main` b0ecb2c8)* Il lato dell'app della
sessione nel browser, quattro moduli che nessun file dell'app importa:
`webFetch`, `owedSignOut`, `cityFallback` (punto W5), `keptSecrets`; 83
test. Riletta dal revisore di sicurezza: B1, B2, B6 e parte di B7 corretti
nella stessa PR; il resto è tra le condizioni dell'accensione («File
toccati», in fondo alla lista di A2). In `apps/mobile/src/web/` i moduli
sono dodici.

*(A2c, 10 dicembre 2026, #2256 in `main` c5b26093)* Tre condizioni
dell'accensione lasciate dal revisore di #2252, più il pezzo puro di
Metro: `sessionWatch` (la pagina riparte quando non mostra più chi il
browser tiene, anche tornando da «Indietro»), la ricerca delle città
«spenta» ricordata 3 minuti, il prefisso `muw.kept.` alle chiavi in
`localStorage`, `webResolver.js` (per iOS e Android restituisce il
risolutore di Metro invariato). Riletta dal revisore di sicurezza: C1 e C2
corretti nella stessa PR; C3 e C4 sono per A2b («File toccati»).

*(A2d, 10 dicembre 2026, #2269 in `main` 4e5d6239)* I punti G5-1, G5-2,
G5-6, G5-9 e la parte piccola di G5-3 della scansione del codice: le
schede di uno stesso browser condividono lo store dei file (tra loro passa
un segno dell'indirizzo, mai l'indirizzo), la connessione a IndexedDB
persa viene riaperta, le scritture partono subito, `UploadType`.

*(G5-7, 12 dicembre 2026, #2275 in `main` 6f4e72ae)* Solo prove: le rotte
che rispondono senza account sono nominate una per una in
`test_web_limits.py`.

*(limiti, 12 dicembre 2026, #2280 in `main` 317d20a9)* I tratti disegnati
a mano hanno tetti loro nel web (40 al minuto per client, 300 per tutti);
`/way-back` non risponde al web; i tetti di tutto il web si contano
all'ingresso e si restituiscono quando l'API rifiuta. Riletta due volte
dal revisore di sicurezza (S1, S2).

*(R1, 13 dicembre 2026, #2288 in `main` ac0fbe41)* Il corpo delle
richieste di lavoro e dei tratti del web è letto prima del conto di tutto
il web: attesa guadagnata coi byte arrivati (5 s + 50.000 byte al secondo,
90 s al più), una dimensione per percorso, due sale (60 e 4 per client;
10 e uno per client per i corpi dichiarati oltre 1 MB). Riletta tre volte
dal revisore indipendente (F1, F2, N1b, N2, N3, poi G1, N4).

*(seguito di R1, 13 dicembre 2026, #2304 in `main` 3248b3f0)* H1 (un corpo che
non dichiara la dimensione è letto fino al tetto del suo percorso, non
rifiutato), H3; H2 resta a dieci.

### A2b — stato al 23 dicembre 2026 (bozza #2433, ramo `feat/TASK-594-a2b-web-build`)

L'utente ha detto «Sì, riparti» il 22 dicembre. Il Coordinatore (12-21): via ai
file nuovi in bozza; i file condivisi in un ultimo commit, a turno, dopo #2378
e #2402; A2b **non** sale sul taglio nativo del 22 dicembre.

**Scritto e provato in locale** (sette commit, testa `a82c98c6`; CI della
bozza verde su quella testa il 23 dicembre, 13 controlli passati e nessuno
fallito; in locale 414 prove verdi fra `src/web`, la barra web e le guardie,
tipi, lint e formato puliti):

- `index.web.ts` → `openPage.ts`: prima si guarda chi mostra la pagina
  (`watchSession`), poi il `fetch` del browser diventa `webFetch` e l'uscita
  dovuta si salda (all'apertura e al ritorno della rete), poi i file tenuti in
  IndexedDB entrano in memoria (`openFileStore`, canale «muw-files», riletti
  quando la pagina torna in vista); solo dopo si carica l'app (`require`).
- Sostituti (`standIns.js` + `shims/`): `expo-file-system`,
  `expo-file-system/legacy`, `expo-secure-store`, `react-native-webview`
  (iframe `srcdoc` con `sandbox="allow-scripts"`, sopra `frameBridge.ts`).
- `TabBar.web.tsx`: sotto 900 px la barra del telefono; da 900 px le schede in
  colonna a sinistra, da 1200 px col nome della pagina. `WebFrame.tsx`: mette
  le parti di una pagina dove dice `wideFrame.ts`; nulla in finestra stretta.
- C1 fatto (`ownChange()` dopo le scritture della pagina stessa: sessione e
  segno d'uscita). C3 fatto. C4 fatto per quel che è codice (commento di
  `ASKING_PHOTON`, riga per `expo-file-system/legacy`, guardia allargata a
  tutto `src/web`, ai file `*.web.*` e a `index.web.ts`); la riga di privacy
  su Photon resta della parte E.

**Decisioni (decise dall'agente su delega dell'utente; da portare in
ADR-0460 come precisazione, numero dal Coordinatore):**

1. *C3, il segno porta la sua ora.* Un segno d'uscita che **se ne va** non
   riavvia nessuna pagina; uno che **arriva** sì. Un segno che la pagina non
   ha scritto lascia 2 secondi (`OTHERS_TRY_MS`) alla pagina che l'ha
   scritto, contati dall'ora che il segno porta (nessuna identità); un
   segno vecchio, o senza ora leggibile, non si aspetta.
2. *`ownChange({ key, newValue })`, solo per la chiave della sessione* nel
   sostituto del portachiavi: la pagina dice che cosa ha scritto e il
   browser non viene riletto.
3. *Prima dell'apertura i file lanciano un errore*, non rispondono «vuoto»:
   un'app che leggesse «niente tenuto» scriverebbe il suo inizio vuoto sopra
   quel che il browser conserva.
4. *L'ingresso del browser è `index.web.ts`*, e serve `"main": "./index"`
   nel `package.json`: con `"main": "index.ts"` Expo trova il file esatto e
   non sceglie mai quello del browser. Da provare alla compilazione che iOS e
   Android continuino a risolvere `index.ts`.
5. *La barra web esporta per nome tutto quel che esporta quella del telefono*
   (niente `export *`), e una prova segnala un nome dimenticato.

**Revisione indipendente del 22 dicembre (su `8604afc7`): 0 bloccanti, 7
non bloccanti, tutti accolti.** (1) la porta di un riquadro è della sua
pagina: chiave a 128 bit per pagina caricata, script solo su una
`MessagePort` data dalla pagina, link detti all'app e mai caricati nel
riquadro, `<base target="_blank">`, pagina rimessa al secondo caricamento
(al più 3 volte); (2) e (3) il segno d'uscita porta la sua ora; (4) si
scarta solo l'evento del `sessionStorage` della pagina; (5) `ownChange`
dice che cosa è stato scritto; (6) un deposito muto dopo 10 secondi apre
la pagina con file solo per la visita, e `index.web.ts` carica l'app anche
se l'apertura fallisse; (7) le prove di C1 passano dal sostituto del
portachiavi nell'ordine di `useAccount`. Il Coordinatore fa rileggere il
solo file del riquadro.

**Rilettura del punto 1, 23 dicembre (su `85a3cb68`): 0 bloccanti, 4 non
bloccanti, tutte accolte. Il buco è chiuso.** N1: la chiave non si legge
più dal DOM (le righe del ponte si tolgono dalla pagina appena partono, i
messaggi sono letterali, `ReactNativeWebView` è congelato e non
sostituibile). N2: al limite dei 3 ritorni il riquadro viene svuotato e
l'app avvisata con `onError` (la mappa mostra il suo stato d'errore, con
«riprova»): nessuna pagina altrui resta dentro l'app. N3: l'app sa che la
pagina è caricata solo dalla parola «caricata» che la pagina manda con la
sua chiave; un «load» del riquadro senza quella parola entro 1 secondo
(`LOADED_WORD_MS`) è una pagina portata via prima di caricare, e vale come
un secondo caricamento. Scaduto il secondo si aspetta ancora un giro breve
(`LOADED_WORD_GRACE_MS`, 250 ms): se l'app resta bloccata più di un
secondo (avvio su un telefono lento) il browser può far scattare il timer
prima di consegnare la parola già in coda, e la mappa si ricaricherebbe
per niente fino a svuotarsi (ritocco chiesto dal Coordinatore
all'approvazione del punto 1, 23 dicembre). N4: anche il clic centrale (`auxclick`) e i link
SVG (`href` letto com'è scritto, anche `xlink:href`) sono detti all'app.

**Chi riceve i messaggi delle pagine** (i 14 componenti dell'app con un
`WebView` e `onMessage`, letti uno per uno il 23 dicembre: `MapView`,
`FeedMaps`, `LiveMapScreen`, `TakeoffsMap`, `SpotsMap`, `SeasonMap`,
`FlightMap`, `AnalysisMap`, `GroundProbe`, `PitchCorners`, `VideoPoster`,
`VideoPreview`, `RunVideo`, `PhoneEngineView`). Nessuno usa il testo
ricevuto come HTML e nessuno lo esegue: ogni script mandato a una pagina
passa da `JSON.stringify` o è un intero controllato. Come indirizzo il
testo non è mai usato per aprire una pagina o un link; due usi vicini, da
sapere: (a) decolli, spot e mappa Live mettono nei percorsi dell'API i
numeri ricevuti, tutti controllati come numeri finiti (gli identificativi
come interi); (b) `FeedMaps` mostra come immagine una stringa che deve
cominciare per `data:image/` (accetta ogni sottotipo, anche SVG: in un
`<img>` non esegue nulla e non carica dalla rete). Tre lettori prendono i
campi senza controllarne il tipo (`pageMessageOf` dei video e
`phoneEngine`): finiscono in numeri mostrati, in file dal nome scelto
dall'app o in controlli fatti dopo (`isRouteJob` e simili); la pagina del
motore è data per indirizzo, quindi nel browser oggi non parla affatto.

**L'impronta nativa, letta sulla carta** (`@expo/fingerprint` 0.20.13 e
`fingerprint.config.js`; la domanda del Coordinatore):

- `react-native-web` e `react-dom` non hanno codice nativo: nessuna delle due
  liste di moduli nativi li conta, e il lock non è una fonte. **Non la
  spostano.**
- Uno **script `web`** nel `package.json` **la sposterebbe** su entrambi i
  telefoni: la sezione `scripts` è una fonte (`packageJson:scripts`) e la
  nostra configurazione esclude solo gli script `android`/`ios`. Quindi niente
  script: si chiama `npx expo export --platform web`.
- Una **sezione `web`** in `app.config.ts` **la sposterebbe**: tutto il config
  è una fonte e nulla toglie `web`. Quindi niente sezione in A2b (i valori
  predefiniti di Expo bastano: Metro, pagina singola).
- `main` e `metro.config.js` non sono letti da nessuna fonte.
- Conclusione sulla carta: **A2b non ha bisogno di una build nativa** e può
  uscire da sola. La prova vera sono le due impronte prima e dopo l'ultimo
  commit, sulla copia pulita (turno del Coordinatore).

**Resta, nell'ordine:**

1. turno sui file condivisi (dopo #2378 e #2402): `package.json` + lock
   (`npx expo install` del Coordinatore), `metro.config.js`; il job `web` in
   `ci.yml` col sì dell'utente;
2. turno sul Mac per `npx expo export --platform web`: chiude l'elenco dei
   sostituti (ogni pacchetto solo-telefono su cui il bundle inciampa: salute,
   orologio, notifiche, contatti…); se Expo chiede `@expo/metro-runtime` è
   una domanda all'utente;
3. da guardare in quella prova: che `./TabBar.tsx` scritto con l'estensione
   dia il file del telefono; la mappa in un riquadro senza origine (tessere con
   `Origin: null`, i worker di MapLibre da `blob:`); il riquadro nei browser
   veri (un solo «caricato» per pagina `srcdoc`, e uno o due se la pagina
   naviga mentre viene letta; la parola «caricata» entro 1 secondo dal
   «load» del riquadro, anche su un telefono lento all'avvio; la porta consegnata da un riquadro in sandbox, e
   che una porta di un documento navigato perda davvero i messaggi, anche
   in bfcache; un link della mappa che si apre in una scheda nuova dal
   gestore dell'app, cioè che `window.open` dal gestore del messaggio
   conti come gesto dell'utente; CSP e COOP dell'app ospitata sui riquadri
   `srcdoc`); le due domande a Photon dal vivo; il
   bundle iOS prima e dopo `metro.config.js`; le due impronte;
4. (fatta il 23 dicembre) la rilettura del file del riquadro: N1–N4 chiuse
   e punto 1 approvato dal Coordinatore;
5. poi «pronta». Limiti noti: un deposito che risponde dopo 10 secondi non è
   usato in quella visita; la colonna delle schede sta sopra il lato sinistro delle
   pagine finché ogni pagina non riceve la sua forma (fette B–D); i moduli di
   avvio del telefono non sono caricati nel browser.

**Dove si riparte.** Da #2433 (bozza, testa `a82c98c6`, CI verde) e da
«Resta» qui sopra. La sessione che ha scritto A2b è stata archiviata il 23
dicembre su parola dell'utente: non aveva altro da fare fino ai turni del
Coordinatore. Il suo worktree non c'è più; il ramo è su origin, questi
documenti su `docs/TASK-594-a2b`, la descrizione della PR in
`out/TASK-594/pr-a2b-body.md` del checkout principale. Alla parola
«condivisi tuoi» (dopo #2378 e #2402) riparte una sessione da questo file,
nuova o quella archiviata riaperta, con i due turni dati insieme
(Coordinatore, 23 dicembre):

1. unire `main` nel ramo (mai rebase). Se `tabs/TabBar.tsx` esporta nomi
   nuovi (TASK-666 F1: il context `TabSignLit`), aggiungerli a
   `TabBar.web.tsx`: `TabBarWeb.test.tsx` pretende gli stessi nomi. L'aspetto
   della capsula nella barra larga è un passo a parte;
2. i file condivisi in un ultimo commit: `npx expo install react-native-web
   react-dom` a Mac libero, `metro.config.js` con `webResolver(standIns)`,
   `"main": "./index"` con la prova scritta (i bundle di export delle due
   piattaforme) che iOS e Android prendono ancora `index.ts`. Nessuno script
   `web` in `package.json` e nessuna sezione `web` in `app.config.ts`:
   muoverebbero l'impronta;
3. chiedere al Coordinatore il Mac per `npx expo export --platform web`, e
   lì il punto 3 di «Resta»;
4. le due impronte (iOS e Android, prima e dopo) sulla copia pulita del
   Coordinatore; poi «pronta». Il job `web` in `ci.yml` è un sì dell'utente
   che chiede il Coordinatore.

Il lato server
del web è tutto in `main` e spento finché `SHAPEROUTE_WEB_API_KEY` è vuota.
Prima dell'accensione: le condizioni scritte in questo file (W4, X1, N1, G1,
H1 da provare con Chrome e Safari, la privacy di Photon, i testi nuovi).

Aspetta: i turni del Coordinatore per **A2b** (file condivisi, prova di
compilazione). Poi le fette B–E. L'accensione sul server è della parte E:
passi del Coordinatore, col sì dell'utente; i testi nuovi da far approvare.
