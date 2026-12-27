# SITO — Il sito web

> Cosa c'è nel sito di MuW (già «Sgrava», ADR-0224), come si cambia e come
> si guarda in locale.
> Le scelte e i loro perché stanno in `DECISIONS.md` (ADR-0201); lo stato
> in `STATUS.md`.

## Cos'è

Una pagina sola, in inglese, in `site/`, che **spiega come si usa l'app**
(scelta dell'utente, 2026-10-05). HTML, CSS e JavaScript scritti a mano:
nessuna dipendenza, nessun passo di build, niente cookie, niente dati di
chi visita, niente caricato da altri siti. **Un'eccezione sola**: la mappa
della pagina dal vivo (`live/`, sotto) carica le tile e i font da
OpenFreeMap, scelta dell'utente del 2026-11-08 (TASK-424, scelta 8).

Dall'alto in basso:

1. **In cima**, il titolo e il pannello **«Try it»**: si sceglie una forma
   (sei) e una distanza (5, 10, 21 km) e il pannello disegna quel percorso
   a Milano, uno dei percorsi veri del catalogo.
2. **«How it works»**: si sceglie lo **sport** («Run», «Bike», «Canoe») e
   cambiano i tre fatti (distanze, dove, come guida) e i quattro passi.
   Sono i soli tre sport del sito (TASK-726, scelta dell'utente del
   2026-12-27): un test cade se la pagina ne nomina altri.
   Sotto, le quattro pagine dell'app: «Feed», «Draw», «Explore», «Profile».
3. **«Best drawings»**: dieci disegni, sei corse e quattro uscite in
   canoa, con un filtro («All», «Run», «Canoe»).
4. **«Get the app»**: «Download the app», in cima e in fondo, porta
   alla pagina di MuW sull'App Store (dal 2026-10-28, TASK-237 F).

## I file

| File | Cosa contiene |
|---|---|
| `site/index.html` | la pagina |
| `site/styles.css` | l'aspetto; i colori sono dichiarati una volta in cima e ricalcano `apps/mobile/src/theme/tokens.ts`, i toni più chiari si mescolano da quelli |
| `site/config.js` | **il link per scaricare l'app** (`downloadUrl`) |
| `site/content.js` | **i testi della guida**: sport, fatti, passi, le pagine dell'app |
| `site/data/drawings.js` | i disegni di «Try it» e di «Best drawings»; lo scrive `make_drawings.py`, non si tocca a mano |
| `site/render.js` | costruisce i pezzi della pagina (funzioni pure, provate dai test) |
| `site/main.js` | collega i tasti alla pagina |
| `site/assets/` | il segno e la scritta di MuW, ricavati da `docs/brand/muw-*.svg` (la scritta nel colore del testo, per lo sfondo scuro) |
| `site/tools/` | gli script che ricavano i disegni dai percorsi veri (`make_prints.py`: il cuore in cima e i file del marchio; `make_drawings.py`: i disegni) e quelli che scrivono le pagine in cinque lingue (`make_privacy.mjs`, `make_support.mjs`, `make_account_deletion.mjs`, coi testi in `support_text.mjs` e `account_deletion_text.mjs`) |
| `site/privacy/` | la privacy, in cinque lingue: scritta da `make_privacy.mjs`, non a mano (sotto) |
| `site/support/` | l'assistenza, in cinque lingue: scritta da `make_support.mjs` (sotto) |
| `site/account-deletion/` | come si cancella l'account, in cinque lingue, per Google Play: scritta da `make_account_deletion.mjs` |
| `site/live/` | la pagina di un link dal vivo (TASK-424, sotto) |
| `site/p/` | la pagina del link di un post (TASK-455 parte D, sotto) |
| `site/.well-known/` | i due file che l'iPhone e Android leggono per sapere che il link di un post può aprire l'app (TASK-482 parte C, sotto) |
| `site/tests/` | i test (`node --test`) |

## Mettere il link per scaricare l'app

In `site/config.js`, `downloadUrl`: l'indirizzo `https://…` dell'app
sull'App Store. Con `null` i due tasti dicono «Download — coming soon»;
con l'indirizzo diventano «Download the app». Il titolo e la frase di
«Get the app» in `index.html` si cambiano a mano insieme al link (oggi
«On iPhone, now.», «MuW is free on the App Store, for iPhone.»); quando
arriva Google Play (TASK-294) cambiano anche loro.

## Cambiare i testi della guida

In `site/content.js`. Ogni riga dice una cosa che l'app fa oggi: quando
l'app cambia (una distanza, uno sport, un passo), si cambia lì. I test
chiedono tre fatti e quattro passi per sport.

## I disegni

Nessuna geometria è inventata: ogni linea è un percorso tracciato dal
Route Engine su dati OpenStreetMap, che gli script proiettano in metri,
sfoltiscono e adattano a un quadrato.

- **«Try it»**: `catalog/seed/milano.json`, sei forme per tre distanze.
- **«Best drawings»**: sei corse dei disegni d'esempio del «Feed»
  dell'app (`apps/mobile/src/feed/sampleFeed.json`) e i quattro esempi
  sull'acqua che il «Feed» mostra (`apps/mobile/src/paddle/paddleExamples.json`),
  con gli stessi titoli. Il sito mostra titolo, luogo e km; **non** i nomi
  degli utenti d'esempio, i minuti e i punteggi, che nell'app sono
  inventati. Non ci sono disegni in bici: nei dati dell'app non ce ne sono.

I file dell'app vengono solo letti; i disegni restano copiati in `site/`,
quindi un cambio nell'app non cambia il sito finché non si rilancia:

```bash
python3 site/tools/make_prints.py
python3 site/tools/make_drawings.py
```

Il primo rifà il cuore scritto dentro `index.html` (quello che si
vede prima che parta JavaScript) e i file del marchio in `site/assets/`:
dopo un cambio di logo in `docs/brand/` basta rilanciarlo. Quali forme, quali città e quali dieci
disegni: gli elenchi in cima a `make_drawings.py`.

Il credito «© OpenStreetMap contributors» in fondo alla pagina deve
restare (lo controlla un test).

## La pagina della privacy

`getmuw.app/privacy/` (inglese) e `privacy/it/`, `de/`, `fr/`, `es/`: il
testo «Privacy» dell'app, lo stesso parola per parola, che Apple chiede a
un indirizzo pubblico. **Non si scrive a mano**: il testo sta in
`apps/mobile/src/about/content/*.ts`, e le pagine le scrive

```bash
node site/tools/make_privacy.mjs
```

Dopo un cambio del testo nell'app si rilancia: un test del sito confronta
le pagine con l'app e fallisce finché non sono uguali (la CI del sito gira
anche quando cambiano i testi dell'app). Il piede della pagina
principale porta a `privacy/`.

## La pagina di assistenza

`getmuw.app/support/` (inglese) e `support/it/`, `de/`, `fr/`, `es/`: come
scriverci (`muw2610@gmail.com`, lo stesso indirizzo della privacy) e tre
domande frequenti, per il Support URL dell'App Store. I testi stanno in
`site/tools/support_text.mjs`; dopo un cambio:

```bash
node site/tools/make_support.mjs
```

Le risposte nominano i tasti come li mostra l'app in ogni lingua (un test
lo controlla): se l'app cambia un nome, cambia anche qui.

## La pagina dal vivo

`getmuw.app/live/#<token>` (TASK-424, ADR-0352): il link di «Share live»
dell'app. Chi lo apre, senza app né account, vede dal vivo la registrazione
di chi l'ha mandato. Il token sta dopo il `#`, quindi non arriva mai al
server del sito; la pagina lo manda all'API, `GET
https://api.getmuw.app/live?t=<token>&after=<seq>` (`API.md`, «Live
shares»), ogni 10 s, subito ancora quando la risposta dice `more`, ogni
minuto quando l'attività è finita, e smette quando il link è fermato o
scaduto. L'API lascia leggere `/live` solo a `https://getmuw.app` (CORS).

| File | Cosa contiene |
|---|---|
| `live/index.html` | la pagina |
| `live/view.js` | cosa mostrare, senza DOM: il token, la richiesta, le risposte, la riga sotto il titolo, i numeri, lo stile della mappa (funzioni pure, provate dai test con la fixture `live-view.json`) |
| `live/live.js` | la pagina, la mappa e i timer |
| `live/texts.js` | i testi approvati in «Testi» del task, in cinque lingue; la lingua viene dal browser, l'inglese se non è una di queste |
| `live/live.css` | l'aspetto, sopra `styles.css`; i colori della mappa ricalcano quelli scuri di `tokens.ts` (un test li confronta) |
| `live/maplibre-gl.js`, `.css` | MapLibre GL JS **copiato**, alla stessa versione dell'app (`apps/mobile/src/map/mapPage.ts`, oggi 5.24.0): un test controlla che i file abbiano gli hash SRI dell'app |

- **Cosa mostra**: la mappa col percorso fatto e la posizione (l'ultimo
  punto), poi distanza, tempo, passo o velocità medi (la velocità per le
  bici, il roller e lo sci, il passo per 500 m in canoa e per 100 m a nuoto,
  come nell'app), dislivello, calorie e battito quando ci sono. Nuoto in
  piscina: tempo, vasche stimate, calorie, battito, senza mappa. Palestra:
  tempo, esercizio in corso, calorie, battito, senza mappa. Parapendio
  (TASK-305 R3): al posto della media, velocità del momento, quota,
  variometro col segno e quota massima (ft/min in miglia); da un'app di
  prima, la velocità media. Miglia e piedi
  per un browser degli Stati Uniti e del Regno Unito, come l'app dal
  telefono.
- **La riga sotto il titolo**: «Updated N s ago»; «No update since HH:MM»
  dopo 2 minuti senza aggiornamenti (il tempo allora si ferma all'ultimo
  del telefono); «Finished at HH:MM»; «Sharing stopped»; «This link has
  expired», anche per un indirizzo senza token valido. Il tempo avanza fra
  due risposte solo mentre il link è `live`.
- **Il link di un avviso del controllo di sicurezza**, `#c.<token>`
  (TASK-597 parte B, ADR-0463): la stessa pagina chiede `GET
  /live/checkin` e mette sopra la live perché i contatti sono stati
  avvisati (l'ora di rientro passata, o il telefono fermo) e cosa fare;
  poi «sta bene» o «è al sicuro», senza più mappa né numeri. Ad attività
  finita dice solo a che ora: la posizione serviva per l'avviso. I testi
  sono quelli dell'email (`safety_email.py`), senza lo sport; la frase in
  fondo sulla durata del link non c'è, perché qui non vale. Finché il
  controllo è spento, l'API risponde «scaduto».
- **Da fuori** carica solo le tile e i font di OpenFreeMap, col credito
  OpenFreeMap, OpenMapTiles, OpenStreetMap sulla mappa. OpenFreeMap vede
  l'indirizzo IP di chi apre la pagina, non il token né la posizione (la
  privacy lo dice, «Sharing live»). La pagina non va nei motori di ricerca
  (`noindex`).
- **Cambiare versione di MapLibre**: quando l'app la cambia, si ricopiano
  `dist/maplibre-gl.js` e `.css` del pacchetto npm di quella versione; il
  test fallisce finché gli hash non sono quelli di `mapPage.ts`.

**Guardarla in locale.** L'API del Mac non va bene: lascia leggere `/live`
solo a `https://getmuw.app`. Con il server del sito (sotto) e un finto
`/live` che risponde dalla fixture, `?api=` (accettato solo da
`127.0.0.1` e `localhost`) porta la pagina lì:
`http://127.0.0.1:8237/live/?api=http://127.0.0.1:8299#<token>`. Il finto
`/live` usato per la parte A2 sta, fuori da git, in
`out/TASK-424/live-stand-in.mjs` della copia principale.

## La pagina di un post

`getmuw.app/p/#<id del disegno>` (TASK-455 parte D, ADR-0382): il link di
un post, quello che «Share link» dell'app dà. Chi lo apre, senza app né
account, vede il disegno sulla mappa. L'id sta dopo il `#`, quindi non
arriva mai al server del sito; la pagina lo manda all'API una volta sola,
`GET https://api.getmuw.app/post?id=<id>` (`API.md`, «Post links»). L'API
lascia leggere `/post` solo a `https://getmuw.app` (CORS).

| File | Cosa contiene |
|---|---|
| `p/index.html` | la pagina |
| `p/view.js` | cosa mostrare, senza DOM: l'id, la richiesta, cosa diventa una risposta, la riga sotto il nome, la linea per la mappa (funzioni pure, provate dai test con la fixture `post-link.json`) |
| `p/post.js` | la pagina e la mappa |
| `p/texts.js` | i testi approvati (tre il 2026-11-12, due il 2026-11-21) in cinque lingue, e i nomi degli sport, quelli dell'app |
| `p/post.css` | il poco che è solo suo |
| `p/bar.js` | la barra di Safari su iPhone: aggiunge il link del post al meta `apple-itunes-app` mentre la pagina viene letta |
| `p/link-card.png` | l'immagine dell'anteprima del link (1200×630), disegnata da `tools/link-card.html` |

- **MapLibre, lo stile e i colori della mappa sono quelli della pagina dal
  vivo**: la pagina carica `../live/maplibre-gl.js`, `.css` e
  `../live/live.css`, e prende da `live/view.js` l'indirizzo dell'API, lo
  stile e i confini. Un solo posto da aggiornare quando l'app cambia
  versione, e un solo test degli hash.
- **Cosa mostra**: il titolo del post (senza titolo, il nome di chi l'ha
  disegnato fa da titolo), «{user} drew this on MuW», lo sport come lo
  chiama l'app e la distanza («Run · 4.3 km»; miglia per un browser degli
  Stati Uniti e del Regno Unito), la mappa con **la linea intera, come la
  vede già un iscritto**, e «Get MuW», che porta dove si scarica l'app
  (`config.js`). Mai foto, commenti, reazioni, descrizione, luogo, giorno o
  tempi: l'API non li manda e la pagina non ha dove metterli.
- **La mappa è girata come il disegno** (correzione del 2026-11-21): se il
  motore ha girato la forma (`rotation_deg` di `GET /post`), la mappa
  prende il `bearing` opposto, come nell'app (`bearingOf` di `p/view.js`,
  lo stesso conto di `apps/mobile/src/map/turnedMap.ts`), e la linea è
  inquadrata sulla mappa già girata. Solo su una mappa girata c'è la
  bussola di MapLibre: un tocco rimette il nord in alto.
- **Un link che non apre niente**: «This post opens in the MuW app, if
  it's shared with you.» e «Get MuW», senza mappa, titolo, nome o fatti
  (testo approvato nelle cinque lingue il 2026-12-17, TASK-482 parte E2:
  da allora ogni post ha un link, e un post «Followers» si apre nell'app).
  Vale per un `404` dell'API (un post «Followers», privato, nascosto,
  cancellato, di un autore che ha spento «Links to my posts», un id che
  non c'è: l'API risponde uguale per tutti, corpo e intestazioni), per un
  indirizzo senza un id valido (nessuna richiesta all'API) e per una
  risposta che non è un disegno: la stessa pagina, da cui non si capisce
  se il post esiste. La barra di Safari tiene il link del post anche lì:
  dipende solo dall'id, mai dalla risposta dell'API, e «Apri» porta al post
  nell'app, che lo mostra solo a chi può vederlo (prima, al `404`, la barra
  apriva solo l'app).
- **Se l'API non risponde**: la pagina riprova dopo 2, 5 e 10 secondi,
  senza dire niente di un disegno di cui non sa niente; se ancora non ha
  risposta dice «We couldn't load this drawing.» con il pulsante «Try
  again», che ricomincia da capo (testi approvati il 2026-11-21, nelle
  cinque lingue; non è la frase del disegno che non c'è più, perché il
  disegno può esserci). A un `429` aspetta quanto dice `Retry-After`.
- **Non va nei motori di ricerca** (`noindex, nofollow, noarchive` nella
  pagina, `X-Robots-Tag` nella risposta dell'API), non manda da dove si
  arriva (`no-referrer`) e non tiene niente sul dispositivo. Da fuori
  carica solo le tile e i font di OpenFreeMap, come la pagina dal vivo.
- **L'anteprima nelle app di chat** (2026-11-21): chi riceve il link in
  WhatsApp o iMessage vede una scheda **uguale per ogni post**, con i testi
  approvati dall'utente («A post on MuW», «Open the link to see it in
  MuW.», dal 2026-12-17: prima «A drawing on MuW» e «Open the link to see
  the line on the map.», non più vero per un post senza linea) e
  `p/link-card.png`: il cuore del logo come percorso su
  strade inventate, senza tile di mappa. Non mostra il disegno del post e
  non può: l'id sta dopo il `#` e chi prepara l'anteprima non lo manda a
  nessuno. È in inglese per tutti, perché quelle app leggono la pagina
  senza eseguirla. Niente `og:url` né `canonical`: un'app che li seguisse
  aprirebbe la pagina senza l'id. L'immagine si rifà con Chrome dal file
  `site/tools/link-card.html` (il comando è in testa al file); poi, per
  stare sotto 80 KB, si porta a 64 colori con `shrink_card.py` (solo
  libreria standard; sta fuori da git, in `out/TASK-588/` della copia
  principale): `python3 shrink_card.py <png di Chrome> site/p/link-card.png 64`.
  Un test controlla il peso.
- **La barra di Safari su iPhone** (TASK-482 parte B2, una prova del
  2026-11-21 voluta dall'utente: «Sì, proviamola»): `p/index.html` ha il
  meta `apple-itunes-app` con il numero dell'app nell'App Store (lo stesso
  di `downloadUrl`: un test li tiene uguali), e subito dopo carica
  `p/bar.js`, uno script non modulo e senza `defer` che, mentre la pagina
  viene letta, aggiunge come `app-argument` l'indirizzo della pagina con
  l'id del post. Il meta è nella pagina così com'è, e non aggiunto dopo,
  perché Safari lo legge al caricamento (consiglio del Coordinatore);
  `post.js` lo tiene giusto se cambia il `#`. Safari mostra allora in cima
  la sua barra: «Apri» per chi ha MuW, «Visualizza» verso l'App Store per
  chi non l'ha; c'è anche per un link che non apre niente, col solo nome
  dell'app. La barra la disegna Safari, ed è Safari a chiedere ad Apple i
  dati dell'app: la pagina non carica niente di nuovo da fuori, e l'id del
  post non lascia il telefono (`app-argument` passa dall'iPhone all'app).
  **Che «Apri» porti al post dentro l'app dipende dalla parte A di
  TASK-482** (l'app che legge il link) e va provato su un telefono vero:
  fino ad allora, al più, apre l'app.

- **Il link che apre l'app senza passare dalla pagina** (TASK-482 parti C
  e D, ADR-0391; l'utente il 2026-11-22: «Sì, nella prossima» build
  nativa). Sul sito c'è la metà dell'iPhone:
  `site/.well-known/apple-app-site-association`, un JSON senza estensione
  che dice ad Apple quale app (la squadra e l'identificativo di
  `apps/mobile/app.json`: un test li tiene uguali) può aprire quali
  indirizzi — solo `/p/`, `/p` e `/p/index.html`, e solo con qualcosa a
  forma di id di un disegno dopo il `#`; nessun'altra pagina del sito.
  **Da solo non fa niente**: serve che l'app dichiari il dominio
  (`associatedDomains` in `app.json`, parte D), cosa che arriva solo con
  una build dagli store. Il server deve dire che il file è JSON
  (`DEPLOY.md` F.14, punto 4). La metà di Android è
  `site/.well-known/assetlinks.json`: dice a Google che l'app
  `app.getmuw.android` (il pacchetto di `app.json`: un test li tiene
  uguali), firmata con una delle chiavi di Play di cui porta l'impronta
  SHA-256, può aprire i link del sito. Le impronte sono pubbliche e le dà
  la Play Console («Firma dell'app»): la chiave in uso (certificato
  classico e post-quantistico) e la precedente, mai quella di caricamento
  (`DEPLOY.md` F.14, punto 4). A differenza del file dell'iPhone non sceglie le
  pagine: quali indirizzi l'app prende (solo `/p`) lo dirà il filtro in
  `app.json`, con la parte D. Anche questo **da solo non fa niente**.

**Guardarla in locale.** Come la pagina dal vivo: il server del sito
(sotto) e un finto `/post` che risponde dalla fixture, con `?api=`
(accettato solo da `127.0.0.1` e `localhost`):
`http://127.0.0.1:8237/p/?api=http://127.0.0.1:8299#<id>`. Il finto `/post`
usato per la parte D sta, fuori da git, in `out/TASK-455/post-stand-in.mjs`.

**Online** la pagina c'è solo dopo che il sito è stato copiato con dentro
`site/p` (`DEPLOY.md` F.14), e funziona solo dopo il passo sul server della
parte C: prima, ogni link dice «no longer available».

## Motori di ricerca, chat e telefoni (TASK-588)

- **`robots.txt`** lascia leggere tutto e indica `sitemap.xml`; non esclude
  `live/` e `p/`: hanno già `noindex`, e un `Disallow` impedirebbe ai
  motori di leggerlo e ad alcune app di chat di fare la scheda del link.
- **`sitemap.xml`**: la home e le 15 pagine in cinque lingue (privacy,
  assistenza, eliminazione account). Una pagina nuova si aggiunge lì (un
  test confronta la sitemap con le pagine).
- **Le lingue**: le pagine in cinque lingue dicono le altre con
  `<link rel="alternate" hreflang>` (inglese anche come `x-default`), e
  hanno una `meta description` fatta della loro prima frase (per la privacy
  la riga su cosa dice il testo): nessuna parola nuova.
- **La privacy** ha un indice in cima («Contents», «Indice», «Inhalt»,
  «Sommaire», «Índice», approvati dall'utente il 2026-12-08) e un `id` per
  sezione, ricavato dal titolo (`#your-rights`), così una parte si può
  linkare.
- **Il link che salta al contenuto** è in ogni pagina, nella lingua della
  pagina: le parole stanno in `live/texts.js` (`skip`), un posto solo per
  tutto il sito.
- **La home in una chat** mostra `p/link-card.png` (`og:image`, con
  `og:image:alt` approvato dall'utente), `canonical` è `https://getmuw.app/`.
- **Le icone**: `assets/apple-touch-icon.png` (180×180, il segno senza
  angoli tondi: li fa iOS) e `favicon.ico` (32×32, un PNG dentro un ICO),
  disegnati con Chrome headless da `docs/brand/muw-mark.svg`; i file per
  rifarli sono in `out/TASK-588/` della copia principale (`touch.html`,
  `favicon.html`, poi l'ICO con poche righe di Python, lì accanto).

## La galleria (TASK-596, ADR-0462)

`getmuw.app/gallery/` **non è nel sito**: le sue pagine le scrive l'API
(`shaperoute_api.gallery_build`, `docs/API.md` «Gallery») ogni 5 minuti e
Caddy le serve da `/srv/getmuw-gallery` (`DEPLOY.md` F.16). Nel sito ci
sono solo:

- **il link «Gallery»** nella barra della home, nascosto: `gallery.js`
  chiede `HEAD /gallery/` allo stesso sito (niente cookie, niente
  referrer, niente redirect) e lo mostra, con il suo indirizzo, solo a un
  `200`. Sotto 12 disegni la galleria non ha pagine e risponde `404`; un
  errore di rete lo lascia nascosto. Sul telefono la barra tiene solo
  l'ultimo link («Get the app»), quindi «Gallery» lì non si vede. Le
  pagine tradotte non hanno la barra della home: niente da aggiungere;
- **la seconda riga `Sitemap:`** di `robots.txt`, per
  `gallery/sitemap.xml` (che c'è solo dal passo E);
- **un test** (`tests/gallery.test.mjs`): il link, la richiesta, la riga
  di `robots.txt`, `gallery.js` nella copia di F.14, e che gli sport e il
  link dell'App Store delle pagine della galleria siano quelli del sito.

## Online

Il sito è su **https://getmuw.app** dal 2026-10-08, servito dal Caddy del
server Hetzner (`www.getmuw.app` rimanda lì). Sul server stanno solo i file
pubblici, copiati da `main` in `/srv/getmuw-site`: non i test, gli script e
`package.json`. **Non si aggiorna da solo**: dopo un
merge che cambia `site/` si ripete la copia di `DEPLOY.md` F.14 (il
server è del Coordinatore, con l'ok dell'utente). Un file pubblico nuovo
va aggiunto anche all'elenco di F.14.

## Guardarlo in locale

Da un terminale nella radice del repository, poi `http://127.0.0.1:8237`:

```bash
python3 -m http.server 8237 --bind 127.0.0.1 --directory site
```

Aprire `index.html` con un doppio clic non basta: senza un server il
browser non carica gli script, e passi e disegni non compaiono.

## I test

```bash
cd site && npm test
```

Solo Node, niente da installare. In CI li fa girare
`.github/workflows/site.yml`, quando cambia qualcosa in `site/`.

## Il merch, tolto

La prima versione della pagina aveva una sezione «Merch» con le magliette;
il 2026-10-05 era stata messa da parte, coi file ancora nel sito. Il
2026-12-07 l'utente ha detto di toglierla («Sì, toglilo», TASK-588): i file
del negozio, le stampe e i loro test non ci sono più. Un test controlla che
non tornino.

## Non ancora deciso (dell'utente)

Testi, dieci disegni e scelta dello sport sono confermati (2026-10-05 e
2026-10-08). Il sito andrà su `getmuw.app`, dal Caddy del server Hetzner
(scelta dell'utente, 2026-10-08; la configurazione è di TASK-265). Il link
per scaricare l'app arriva con l'App Store (TASK-152).
