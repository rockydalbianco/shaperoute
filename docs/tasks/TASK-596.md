# TASK-596 — La galleria pubblica di GPS art su getmuw.app

**Stato**: In corso (parte 0: solo documenti) · **ADR**: ADR-0462 (bozza)
**Fase**: 5 · **Branch della parte 0**: `docs/TASK-596-part-0` (senza PR)
**Numeri**: dal Coordinatore (fork 6) il 2026-12-08, dopo il «Sì, i 5
rapidi» dell'utente all'analisi di mercato (§4(a) punto 2).

## Obiettivo

Una galleria pubblica su `getmuw.app/gallery/`, senza account e senza app,
con i disegni veri che gli iscritti hanno scelto di mostrare: una pagina per
forma. Serve a far crescere MuW con le condivisioni (Reddit, giornali,
chat), senza dire a nessuno dove abita chi ha corso.

## Contesto da leggere

- `out/analisi-mercato-2026-12-07/ANALISI.md` §4(a) punto 2 (nella copia
  principale, fuori da git).
- `docs/SITO.md` «La pagina di un post», «Online».
- `docs/API.md` «Post links», «Moderation» (`POST /reports`), «Report
  emails».
- ADR-0330 (in `docs/archive/DECISIONS-fino-al-2026-11.md`): nell'app gli
  altri vedono la traccia intera, partenza e arrivo compresi; ADR-0382 (il
  link di un post).
- `apps/mobile/src/about/content/en.ts`, le righe «A run often starts and
  ends at your door…» e «A post for «Everyone» can also be opened with a
  link…».

## Cosa c'è oggi (letto dal codice il 2026-12-08)

- **Il link di un post** (`site/p/`, `services/api/shaperoute_api/post_links.py`):
  `GET /post?id=` senza account, solo per un disegno `everyone` non
  nascosto di un autore che lascia acceso «Links to my posts»
  (`drawings.LINKABLE_SQL`). Mostra **la linea intera sulla mappa**, lo
  `username`, titolo, forma, sport e metri. È `noindex` e `no-store`: si
  apre solo con il link, non si trova cercando.
- **Partenza e arrivo**: dal 2026-11-05 (ADR-0330, scelta dell'utente) gli
  iscritti vedono la traccia intera. La galleria è diversa: è **pubblica,
  cercabile e ordinata**, quindi non può mostrare la stessa cosa.
- **Età**: per iscriversi si conferma di avere almeno 16 anni
  (`users`, il giorno della conferma). **Nessuna data di nascita**: l'app
  non sa chi ha 16 o 17 anni (`yoga_classes.py` lo dice già per «Adults
  only»).
- **Il paese** di un disegno: `drawn_routes.place`, la città da cui parte
  («Trento»), che gli iscritti vedono già.
- **Segnalazioni**: `POST /reports` (`kind: "drawing"`) dall'app; ogni
  segnalazione nuova arriva per email a chi gestisce MuW con il link firmato
  «Hide it from everyone else» (`report_email.py`). Un disegno nascosto
  (`hidden_at`) sparisce ovunque.
- **Il sito sul server**: Caddy serve `/srv/getmuw-site`, una copia dei
  file di `site/` da `main` che a ogni aggiornamento **sostituisce tutta la
  cartella** (`DEPLOY.md` F.14). Niente di generato sul server può vivere lì
  dentro.
- **Nessuna libreria di immagini** nell'API (niente Pillow): un'anteprima
  PNG per ogni disegno sarebbe una dipendenza nuova.

## Le risposte della parte 0

### 1. Quali post entrano

**Proposta (dell'utente decidere)**: **a scelta di chi pubblica (opt-in)**,
mai per difetto.

- Un interruttore nuovo in «Settings», **spento per tutti**, account di
  prima compresi: «Public gallery». Acceso, valgono **tutti** i suoi post
  «Everyone» che disegnano qualcosa, vecchi e nuovi: la scelta è esplicita
  e il foglio che la chiede lo dice.
- Entrano solo i disegni **a forma**: una forma del catalogo, una parola,
  una foto o un disegno a mano tracciati dal motore. Non una corsa libera
  senza forma, non un post di sole foto, non un allenamento senza linea.
- Restano fuori sempre: «Followers», «Only me», un post nascosto, un
  autore nascosto, un post cancellato, un account cancellato.
- **Perché non opt-out**: i post di prima sono stati pubblicati con la
  promessa «Search engines are asked not to list these pages»; metterli in
  una pagina cercabile senza chiedere cambierebbe quella promessa a
  cose fatte. E con l'opt-out non c'è modo di tenere fuori i minorenni
  (punto 4).
- **Conseguenza**: la galleria parte vuota. Il link dalla home del sito
  arriva (parte D) solo quando ci sono almeno **12 disegni**; prima le
  pagine non si scrivono.

### 2. Partenza e arrivo: cosa si taglia, e dove

Deciso dall'agente su delega, dentro la proposta 3 qui sotto:

- **Sul server**, nel programma che scrive le pagine (parte B): la
  traccia non lascia mai il server intera.
- **300 m tagliati all'inizio e 300 m alla fine, lungo la traccia**
  (in metri, su piano proiettato). Un disegno che dopo il taglio è più
  corto di 1 km non entra.
- **Nessuna mappa e nessuna coordinata**: la linea tagliata viene girata
  come la forma (`rotation_deg`), sfoltita (al più 300 punti) e
  **riportata in un quadrato 100×100** come percorso SVG. Nella pagina non
  c'è una latitudine, una longitudine, una scala in metri né una tile:
  solo il segno della forma. È come «Best drawings» della home, che già
  disegna i percorsi senza mappa.
- Con queste due cose insieme il taglio è una cintura in più: senza mappa
  e senza coordinate, dalla pagina non si risale alla via.

### 3. Cosa mostra una scheda

**Proposta (dell'utente decidere)**: la linea (punto 2), **cosa disegna**
(«Heart», la parola, «Drawing»), lo **sport** e la **distanza**, e
«by {username}». **Non** il titolo del post, la descrizione, le foto, i
commenti, le reazioni, il paese, il giorno, i tempi, le persone taggate.

- Niente titolo: è testo libero, e su una pagina pubblica e cercabile
  chiederebbe una moderazione di ogni post. Così l'unico testo libero è
  la parola disegnata (punto 5).
- Niente paese: con lo `username` e una pagina cercabile direbbe dove si
  allena una persona.
- **Nessun collegamento a `/p/`**: la pagina del link mostra la linea
  intera sulla mappa, e dalla galleria si arriverebbe proprio alla casa.
  «Open in MuW» porta all'App Store (`config.js`).

### 4. I minorenni

L'app sa solo «almeno 16». **Proposta (dell'utente decidere)**: accendere
«Public gallery» chiede di confermare **«I'm 18 or older»**, e il server
tiene quando (`users.gallery_since`): è la stessa conferma con cui oggi ci
si iscrive a 16 anni, alzata a 18. Senza conferma l'interruttore non si
accende (`422`). Non c'è un controllo vero dell'età (servirebbe un
documento): lo diciamo nella privacy come dichiarazione di chi accende.

### 5. Moderazione e segnalazioni

**Proposta (dell'utente decidere)**:

- **Forme del catalogo**: entrano da sole (non c'è testo libero).
- **Parole, foto e disegni a mano**: entrano **solo dopo un sì di chi
  gestisce MuW**. Quando un post così diventa candidato, parte un'email
  come quella delle segnalazioni, con due link firmati: «Show in the
  gallery» e «Keep it out». Finché nessuno risponde, resta fuori.
- **Su ogni scheda** «Report»: un link email a `muw2610@gmail.com` con
  l'id del disegno già scritto (la pagina è statica, senza account: niente
  endpoint aperto da proteggere dallo spam).
- Le segnalazioni dall'app e il link «Hide it from everyone else» valgono
  come oggi: un disegno nascosto esce anche dalla galleria.

### 6. Togliersi dalla galleria

- **Un post**: nel «…» del proprio post, «Remove from gallery» (e
  «Show in gallery» per rimetterlo). Tenuto in `drawings.gallery_out`.
- **Tutto**: spegnere «Public gallery». Anche cancellare il post o
  l'account, o passarlo a «Followers» o «Only me».
- **In quanto tempo**: le pagine si riscrivono ogni 5 minuti quando
  qualcosa è cambiato; la privacy promette **«within 10 minutes»**.

### 7. Il testo della privacy (le righe sono dell'utente)

Una riga nuova nel capitolo dei post, dopo «A post for «Everyone» can also
be opened with a link…», in inglese (poi le altre quattro lingue, scritte
dall'agente e rilette dall'utente come al solito):

> If you turn on «Public gallery» in Settings and confirm that you are 18
> or older, your posts for «Everyone» that draw a shape, a word or a
> picture can appear in the MuW gallery at getmuw.app/gallery, a public web
> page that search engines can list. The gallery shows only the drawn line,
> without a map, without its first and last 300 metres and without any
> coordinates, with your username, what it draws, the sport and the
> distance: never your title, photos, description, comments, place, date or
> times. The line keeps its real shape, so someone who knows the area may
> recognise the streets, and someone who watches the gallery may see when a
> drawing first appears. Words, photos and hand drawings appear only after
> the person who runs MuW has looked at them. We do this with your consent: remove a post
> with «Remove from gallery» in its «…» menu, or turn the setting off, and
> it leaves the gallery within 10 minutes. A post for «Followers» or «Only
> me», a hidden or a deleted post never appears there. Search engines are
> asked not to keep copies, but may still show an old result for a while.

In italiano, cosa dice: la galleria è solo per chi la accende e dichiara
18 anni; mostra la linea senza mappa, senza i primi e gli ultimi 300 m e
senza coordinate, con nome utente, forma, sport e km, mai il resto; parole,
foto e disegni a mano passano prima da te; si esce in 10 minuti; i motori
di ricerca possono mostrare per un po' un risultato vecchio (non possiamo
impedirlo, lo diciamo). Nient'altro nella privacy cambia: la riga sui link
dei post resta vera (le pagine `/p/` restano fuori dai motori).

### 8. Motori di ricerca

**Proposta (dell'utente decidere)**: **la galleria si fa trovare**
(`index, follow, noarchive`), con le sue pagine nella sitemap. È il motivo
per cui la si fa. Solo pagine per forma e la pagina generale: **nessuna
pagina per persona o per post**, così cercando un nome non si trova
un elenco di attività. `noarchive` perché una copia in cache non segua la
rimozione.

### 9. Pagine: per forma, non per città (per ora)

**Proposta (dell'utente decidere)**: `/gallery/` (gli ultimi 60 disegni e
le forme con quanti disegni) e `/gallery/<forma>/` (gli ultimi 60, poi
`/2/`… fino a 10 pagine); parole in `/gallery/words/`, foto e disegni a
mano in `/gallery/drawings/`. **Le pagine per città no**, per ora:
dicono dove ci si allena, e all'inizio avrebbero due disegni l'una. Se poi
servono, solo per una città con almeno 5 disegni di almeno 3 persone (da
chiedere di nuovo).

### 10. Carico del server e cache (deciso dall'agente)

- **Pagine statiche**, scritte da un programma dell'API
  (`python -m shaperoute_api.gallery_build --out DIR`), mai dall'API a
  ogni visita: chi guarda la galleria non tocca né l'API né il database.
- Un **timer di systemd ogni 5 minuti**: una sola query sui disegni
  candidati; se l'impronta delle righe non è cambiata non scrive niente.
  Se è cambiata scrive tutto in una cartella nuova e la scambia con un
  rename (`/srv/getmuw-gallery/current`), così nessuno vede mezza galleria.
- **Fuori da `/srv/getmuw-site`**, che la copia del sito sostituisce
  intera: Caddy serve `/gallery/*` da `/srv/getmuw-gallery/current` con
  `Cache-Control: public, max-age=300` e `X-Robots-Tag: noarchive` (passo
  sul server, col sì dell'utente).
- Pagine senza JavaScript, con `../styles.css` del sito; nessun file da
  fuori, nessun cookie. Peso: 60 schede da ~2 KB l'una.
- **Anteprima nelle chat**: la scheda uguale per tutte le pagine
  («GPS art drawn with MuW» e l'immagine del sito). Un'immagine per
  disegno chiederebbe Pillow, una dipendenza nuova: non ora.

### 11. Test (deterministici)

- **La condizione** (`GALLERY_SQL`), un test per ogni esclusione:
  «Followers», «Only me», nascosto, autore nascosto, interruttore spento,
  `gallery_out`, parola in attesa, parola rifiutata, corsa senza forma,
  post di sole foto, account cancellato; e una forma del catalogo che entra.
- **Il taglio**: 300 m dalla distanza lungo la linea (non in linea
  d'aria), un anello che torna alla partenza, una linea che dopo il taglio
  è sotto 1 km ed esce, nessun punto della linea tagliata entro 300 m
  lungo la traccia dagli estremi.
- **Nessuna coordinata nella pagina**: il test cerca nell'HTML scritto
  ogni latitudine e longitudine della traccia di prova (anche arrotondate)
  e non ne deve trovare.
- **Le pagine**: un file di riferimento per una galleria di prova
  (stessi dati → stessi byte), `username` e parole con `<`, `&`, `"`
  escapati, i meta `robots`, la sitemap, la soglia di 12 disegni.
- **API**: `PUT /me/gallery` senza «18 or older» → `422`; `PUT
  /drawings/{id}/gallery` di un altro → `404`; i link firmati
  dell'email (mostra, tieni fuori, firma sbagliata).
- **App**: l'interruttore con il foglio, la voce nel «…», il testo della
  privacy uguale sul sito (`make_privacy.mjs`, il test che c'è già).

### 12. Punti del Coordinatore per la parte A (2026-12-08)

- **Cancellare l'account**: `users.gallery_since` se ne va con la riga
  dell'account; `drawings.gallery_out` e `drawings.gallery_review` con le
  righe dei disegni (già cancellate da `DELETE /me`). Un test in A lo
  prova: dopo `DELETE /me` nessuna riga del candidato resta, e il
  programma della galleria non lo trova più.
- **La copia dei dati** (`data_copy.py`, TASK-574): le colonne nuove sono
  colonne semplici di `users` e `drawings`, righe proprie dell'account,
  quindi entrano nella copia da sole (il registro legge il catalogo, non
  una lista). Nessuna è un segreto. Un test in A lo controlla in
  `tests/test_data_copy.py`.
- **Uscire entro un giro**: la galleria non tiene niente di suo; ogni giro
  (5 minuti) rilegge `GALLERY_SQL` da capo. Un post cancellato, passato a
  «Followers» o «Only me», nascosto, tolto con «Remove from gallery», o un
  interruttore spento cambiano l'impronta delle righe: il giro dopo
  riscrive tutto senza di lui. Il test di B: una galleria scritta, una
  riga che esce per ognuno di questi motivi, la galleria riscritta senza
  quella scheda.
- **Il passo sul server** (dell'utente, uno solo, nella parte E). Il
  Caddyfile vero è `/etc/caddy/Caddyfile` sul server, fuori dalla copia del
  repository; cambia così, e solo così:
  1. `mkdir -p /srv/getmuw-gallery` (di `root`, leggibile da `caddy`);
  2. nel blocco del sito `getmuw.app`, **prima** del `file_server` di
     `/srv/getmuw-site`, un blocco nuovo:
     ```
     @gallery path /gallery /gallery/*
     handle @gallery {
         root * /srv/getmuw-gallery/current
         header Cache-Control "public, max-age=300"
         header X-Robots-Tag "noarchive"
         file_server
     }
     ```
     con una copia `Caddyfile.before-task596`, `caddy validate`,
     `systemctl reload caddy`;
  3. due file nuovi di systemd, `muw-gallery.service` (lancia
     `deploy/gallery.sh`) e `muw-gallery.timer` (`OnCalendar=*:0/5`);
     `systemctl enable --now muw-gallery.timer` solo dopo l'OTA con la
     parte C.
  `deploy/gallery.sh`: `docker compose exec -T api python -m
  shaperoute_api.gallery_build --out /data/gallery` (la cartella `data`
  che l'API ha già), poi copia `data/gallery/next/` in
  `/srv/getmuw-gallery/<ora>/` e sposta il link `current` con un rename;
  tiene le ultime due. Caddy non entra in `/root`, per questo la copia.
  Nessun cambio a `deploy/compose.yaml`. Tornare indietro: il Caddyfile
  di prima, `systemctl disable --now muw-gallery.timer`.

### 13. Lettura di sicurezza della parte B (2026-12-09)

Una lettura indipendente della #2235, chiesta dal Coordinatore (fork 6).
Corretti nella stessa PR: «forma del catalogo» = un nome di
`route_engine.shapes` (`CATALOG_SQL`), perché `runs.shape` è testo libero
per chi scrive la richiesta a mano, e ogni altro valore passa dalla
revisione; il limite delle richieste non vale per `/gallery-review` (come
`/report-link`); la pagina «Done» tiene la scadenza del link; `waiting`
scritto solo dopo l'email partita; la parola mostrata solo con lettere e
cifre; la linea ridotta a 2000 punti prima di sfoltirla e un tempo massimo
in `gallery.sh`; si cancellano solo le cartelle `build-<ora>`; `--dry-run`
di `gallery.sh` non scrive niente.

Restano, **da dire all'utente prima del passo E** (non codice ora):

- **La linea ha la sua forma vera**, a 3–5 m, col nord in alto quando la
  forma non è ruotata, e i km danno la scala; su un anello il vuoto dei
  600 m tagliati dice dove sono partenza e arrivo. Chi riconosce il paese
  può ritrovare le vie. Il testo della privacy (§7) dice «without a map …
  without any coordinates … never your … place»: vero alla lettera, ma una
  forma può dire il posto a chi lo conosce.
- **Quando**: le forme del catalogo entrano alla build dopo, le più nuove
  per prime; chi guarda la galleria ogni 5 minuti capisce quando uno ha
  pubblicato. Il testo dice «never your … date or times».
- **`ref_of`** è uno SHA-256 senza sale dell'id: chi conosce l'id di un
  disegno (un membro lo vede) ricalcola il riferimento e trova la sua
  scheda. Se serve, un sale segreto (la chiave delle email) in una parte
  dopo.
- **Nessuna soglia di somiglianza**: una corsa con `shape = "heart"` del
  catalogo entra anche se la traccia non somiglia a un cuore. La
  segnalazione resta il rimedio.
- **Da leggere al passo E** (fuori dal repository): se Caddy scrive nei suoi
  log l'indirizzo con `?t=` dei link di revisione.

Una sola domanda all'utente, prima del passo E: aggiungere al testo di §7
una frase che dica i primi due punti. **Risposta dell'utente, 2026-12-09
18:08Z: «Sì, aggiungila»** — la frase «The line keeps its real shape, so
someone who knows the area may recognise the streets, and someone who
watches the gallery may see when a drawing first appears.» è nel testo di
§7 (in inglese; le altre quattro lingue con la parte C, rilette
dall'utente).

**Pezzo della parte dopo** (non in B, deciso dal Coordinatore il
2026-12-09): un disegno `waiting` senza risposta per 7 giorni ha i link
scaduti e oggi non viene più chiesto (la build chiede solo i `NULL`).
Serve una colonna con la data della richiesta (`drawings.gallery_asked_at`)
e la build che richiede i `waiting` più vecchi di `LINK_DAYS`. Il numero
della migrazione si chiede al Coordinatore in quel momento.

## Le parti (PR) — ordine e file

Nessun codice e **nessun file di `site/`** prima della parola del
Coordinatore «589 D e 588 D in main» e del suo via. La migrazione si chiede
prima: il numero lo dà il Coordinatore quando le scelte sono chiuse e A
parte (la `0113` è di TASK-592 A; forse `0114`). Fino ad allora `NNNN`.

| Parte | Cosa | File |
|---|---|---|
| **A** | Migrazione e API: l'interruttore, il post fuori, la condizione, il campo per l'app. Nessuna pagina pubblica. | `services/api/migrations/NNNN_gallery.sql` (nuovo: `users.gallery_since`, `drawings.gallery_out`, `drawings.gallery_review` `waiting`/`shown`/`kept_out`), `services/api/shaperoute_api/gallery.py` (nuovo), `drawings.py` (`GALLERY_SQL`, il campo `gallery` nei disegni del proprietario), `app.py` (una riga), `packages/shared-types/src/gallery.ts` (nuovo) + export, fixture, `tests/test_gallery.py` (nuovo), `tests/test_data_copy.py` (le colonne nuove nella copia dei dati), `tests/test_accounts.py` o il test di `DELETE /me` (niente resta), `docs/API.md`, `docs/DATABASE.md` |
| **B** | Il programma che scrive le pagine e l'email di revisione. | `services/api/shaperoute_api/gallery_build.py`, `gallery_page.py` (nuovi), `report_email.py` (le due azioni), `tests/test_gallery_build.py` + file di riferimento (nuovi), `deploy/gallery.sh` (nuovo: lancia il programma nel container e copia le pagine fuori da `/root`) |
| **C** | App: «Public gallery» in Settings col foglio «I'm 18 or older», «Remove from gallery» nel «…» del post, il testo della privacy in 5 lingue e le pagine del sito rigenerate. | `apps/mobile/src/settings/GallerySetting.tsx` (nuovo), `profile/SettingsPage.tsx` (una riga), `api/gallery.ts` (nuovo), il menu del post del proprietario (file da confermare all'inizio della parte), `i18n`, `about/content/*.ts`, `site/privacy/**` (rigenerate) |
| **D** | Sito: il link «Gallery» dalla home (solo con ≥ 12 disegni), la seconda `Sitemap:` in `robots.txt`; i documenti. | `site/index.html`, `site/robots.txt`, test del sito, `docs/SITO.md`, `docs/DEPLOY.md` (il passo Caddy + timer) |
| **E** | Accendere: sul server migrazione, cartella, timer, Caddy (un passo del Coordinatore col sì dell'utente); OTA con la parte C. | `out/coordinatore/passoNN.sh` (fuori da git) |

A e B vanno in parallelo (file diversi). C dopo A (l'API deve esserci),
e la privacy sul sito prima che il timer scriva la prima pagina. D dopo
589 D e 588 D. Il timer parte solo dopo l'OTA con la parte C: prima
nessuno può accendere l'interruttore.

## Testi visibili (proposti, da approvare con la parte C)

- Settings: «Public gallery», sotto «Show my drawings on getmuw.app/gallery».
- Foglio: «Show your drawings in the gallery?» — «Your posts for Everyone
  that draw a shape, a word or a picture, old and new, can appear on
  getmuw.app/gallery, a public page that search engines can list. Only the
  line is shown, without a map and without its start and end, with your
  username, the sport and the distance.» — «I'm 18 or older, turn on» ·
  «Cancel».
- «…» del post: «Remove from gallery» / «Show in gallery»; in attesa,
  sotto il post solo per l'autore: «Waiting to be checked for the gallery».
- Pagine: «GPS art drawn with MuW» · «Real runs, rides and paddles that
  draw a shape on the map.» · «by {username}» · «Run · 5.2 km» · «Report»
  · «Get MuW».

**Parte C (#2240, in main b4493bc4).** Nell'app «Waiting to be checked for
the gallery» sta dentro il foglio del «…» (non sotto il post), e c'è un
testo nuovo per un post che non è nella galleria: «This post is not in the
gallery.» (scelta dell'utente del 2026-12-09: un «…» solo sui propri post,
solo con «Public gallery» accesa). Tutto resta nascosto con
`GALLERY_ON = false` in `apps/mobile/src/api/gallery.ts` fino al passo E.
Le traduzioni (gli inglesi approvati il 2026-12-08) sono approvate in due momenti:
- **2026-12-09 18:24Z**, «Sì, vanno bene»: il §7 della privacy in
  it/de/fr/es e «This post is not in the gallery.»;
- **2026-12-10 04:43Z**, «Sì, vanno bene»: i testi dell'interfaccia sopra
  in it/de/fr/es (lista in `out/TASK-596/testi-interfaccia-traduzioni.md`,
  fuori da git), compresa la conferma «I'm 18 or older, turn on».

## Accensione e controllo del codice (2026-12-10)

- **Passo 51 sul server** (Coordinatore, sì dell'utente): 2026-12-10
  05:22–05:24Z. Caddy col blocco `@gallery`, `/srv/getmuw-gallery`,
  `muw-gallery.timer` ogni 5 minuti; primo giro «0 drawings». Sotto i 12
  disegni il costruttore scrive comunque una build vuota e `current`:
  `/gallery/` resta 404.
- **`GALLERY_ON = true`** in main con #2260 (8d029b95). L'OTA 43 è ferma
  finché non sono sistemati i punti sotto.
- **Scelta dell'utente, 2026-12-10T05:43:19Z, «Sì, approvo»** (riferita
  dalla sessione «Controllo del codice nuovo», smistata dal Coordinatore):
  un disegno entra nella galleria **24 ore dopo l'attività**. Così chi
  guarda la galleria non sa quando qualcuno ha appena finito di correre.
  La promessa «leaves the gallery within 10 minutes» resta, mantenuta con
  un rimedio tecnico (pagine prima delle email, `max-age` 60).
- **Punti del controllo** (gruppo G3; note intere nella cartella note del
  Coordinatore, `scan-2026-12-10/`), da sistemare prima dell'OTA 43:
  1. le pagine prima delle email di revisione, con un tetto di tempo;
  2. `--hide REF` per togliere una scheda dopo un «Report» (anche una
     forma del catalogo);
  3. `Cache-Control: max-age=60` sulla galleria (caso peggiore ~10 min);
  4. la regola delle 24 ore;
  5. un `LIMIT` alla lettura delle tracce (al più quelle che le pagine
     mostrano);
  6. `flock` in `gallery.sh` e `Idempotency-Key` sulle email;
  7. un vecchio link «Show» non annulla più un «Keep it out»;
  8. app: un errore di rete alla prima lettura non spegne il «…» e la
     riga per tutta la sessione;
  9. le pagine: etichette dei «Report» distinte, l'svg letto una volta, un
     link alla home;
  10. la build vecchia non resta su disco dopo un giro (una sola build).
- **Parte F** (via del Coordinatore 2026-12-10, liste approvate):
  - **F1** server = #2277 (punti 1–7, 9, 10; `SETTLED_SQL` con l'orologio
    di chi chiede, stato `soon`, `--hide`, pagine prima delle email, 60 s
    di email, `MAX_READ`, `flock`, `KEEP=1`, `Idempotency-Key`). Va al
    revisore indipendente del Coordinatore, poi il **passo 52** (deploy di
    F1 + `max-age=60` nel Caddyfile), col sì dell'utente.
  - **F2** app = #2281 (punto 8: una lettura mancata non vale «spenta»,
    si richiede dopo 60 s; stato `soon` in `shared-types`, il testo
    «Shows in the gallery 24 hours after the activity.» con «Remove from
    gallery», traduzioni it/de/fr/es). «Pronta» solo dopo il sì
    dell'utente al testo.
- **Revisione indipendente di F1** (Coordinatore, rapporto
  `out/coordinatore/review-2277.md`): due giri, «non blocca». Corretti
  S2–S6, N5–N11, R1–R5, R7, R8. **R6, nota**: lo stesso giorno il corpo
  dell'email può ancora cambiare (il proprietario cambia sport, un deploy
  cambia testo o linea): un invio non segnato e poi ripetuto prende 409
  fino a mezzanotte UTC e il disegno resta fuori quel giorno. Raro e dal
  lato giusto; se servirà, trattare il 409 `invalid_idempotent_request`
  come «già partita».
- **Scelta dell'utente, 2026-12-10T21:17:19Z, «Sì, anche dal server»**
  (N1 della revisione): le 24 ore contano anche da quando il server ha
  salvato l'attività (`runs.created_at`); un'attività mandata in
  ritardo aspetta 24 ore dal suo arrivo. Nel codice e in `docs/API.md`
  c'è «2026-12-11», la data locale del Mac: vale l'ora Z scritta qui.
- **Testo di `soon` approvato** dall'utente, 2026-12-12T02:47Z, «Sì,
  approvo»: «Shows in the gallery 24 hours after the activity.»; it
  «Compare nella galleria 24 ore dopo l'attività.», de «Erscheint 24
  Stunden nach der Aktivität in der Galerie.», fr «Apparaît dans la
  galerie 24 heures après l'activité.», es «Aparece en la galería 24
  horas después de la actividad.». Va nell'app con F3, dopo F2.
- **Condizione: un giro alla volta.** `write()` toglie le `.build-…`
  lasciate a metà da una build fermata: è giusto solo finché gira un
  solo giro alla volta (l'unità col timer, il `flock` e il `docker rm
  -f` dei container a nome fisso). Nessun giro a mano mentre il timer
  è attivo (neanche al passo 52).
- **#2277 (F1) e #2281 (F2) armate** dal Coordinatore il 2026-12-12
  (859ee1cd e 103f22b9). OTA 43 pubblicata il 2026-12-12 02:45Z da
  2a467d00, con la galleria spenta. **Ordine per riaccenderla**, ogni
  passo col sì dell'utente: #2277 in main → passo 52 (deploy, `max-age`
  60, unità col timeout) → F2 e F3 in main → PR di riaccensione → OTA 44.
- **Controlli del passo 52** (deploy di F1; dal server, in
  `/root/shaperoute/deploy`):
  1. **Prima del deploy fermare il timer** e aspettare che il giro in
     corso finisca: `systemctl stop muw-gallery.timer`, poi
     `systemctl is-active muw-gallery.service` deve dire `inactive`. Lo
     script di prima prende `/run/lock/muw-gallery.lock`, il nuovo
     `/run/muw-gallery.lock`: un giro vecchio e il primo nuovo potrebbero
     sovrapporsi, e `write()` toglie le `.build-…` di un giro in corso.
  2. **Il codice nuovo nell'immagine**: `docker compose run --rm --no-deps
     -T api python -m shaperoute_api.gallery_build --help` elenca
     `--no-ask`, `--ask-only`, `--find`, `--hide`; `… --find
     000000000000` risponde «no drawing has it» (uscita 1) e `… --find
     Re:x` è rifiutato (uscita 2).
  3. **L'unità**: `systemctl daemon-reload`, poi `systemctl cat
     muw-gallery.service` mostra `TimeoutStartSec=300` e `OnFailure=`.
  4. **A vuoto**: `bash /root/shaperoute/deploy/gallery.sh --dry-run`
     (non prende il lock) stampa «N drawings, … not written (dry run or
     unchanged); M to look at», uscita 0.
  5. **Un giro vero dall'unità, col timer ancora fermo**: `systemctl start
     muw-gallery.service` (non `bash gallery.sh` a mano: così vale il
     timeout dell'unità), poi `systemctl show muw-gallery.service -p
     Result -p ExecMainStatus` = `success` / `0`, e `journalctl -u
     muw-gallery.service -n 30 --no-pager` mostra **due** righe del
     costruttore: quella delle pagine («… files written» o «not written…;
     0 to look at», perché `--no-ask`) e poi «K to look at» di
     `--ask-only`.
  6. **I file**: in `/root/shaperoute/data/gallery` e in
     `/srv/getmuw-gallery` nessuna `.build-…`; `current` punta a una
     cartella che c'è (`test -d /srv/getmuw-gallery/$(readlink
     /srv/getmuw-gallery/current)`). Con 0 disegni le pagine non cambiano
     e le copie di prima restano fino alla prima build diversa (N8):
     atteso.
  7. **Nessun container rimasto**: `docker ps -a --filter
     name=muw-gallery` vuoto.
  8. **Caddy**: dopo il Caddyfile con `max-age=60` e `systemctl reload
     caddy`, `curl -sI https://getmuw.app/gallery/ | grep -i
     cache-control` (anche sul `404`).
  9. **Il timer di nuovo**: `systemctl start muw-gallery.timer`;
     `systemctl list-timers muw-gallery.timer` mostra il prossimo giro;
     dopo 5 minuti `journalctl -u muw-gallery.service --since "-6 min"
     --no-pager` ha un giro con uscita 0, e `/run/muw-gallery.lock`
     esiste.
- **Galleria rispenta per l'OTA 43**: #2279 (Coordinatore, revert del
  merge di #2260) rimette `GALLERY_ON = false`, perché l'OTA 43 porta la
  correzione di privacy della 598 e non deve accendere la galleria prima
  della regola delle 24 ore sul server. Le prove di F2 reggono da spento e
  da acceso (passano `enabled` da sole).
- **Riaccensione** (PR di questo task, dopo il passo 52): `GALLERY_ON =
  true` in `apps/mobile/src/api/gallery.ts`, il suo pin in
  `api/gallery.test.ts` e le due prove del Feed con `galleryAsked()` come
  nella 30c3f9b6 (1 da dentro, 1 fra le schede, 0 da fuori); poi un OTA.

## Dove si riparte (2026-12-16)

La sessione del task è chiusa: tutto ciò che resta è scritto qui.

- **In main**: parti A–F (F1 #2277, F2 #2281, F3 #2293 con lo stato
  `soon` e il testo approvato). Nell'app `GALLERY_ON = false` da #2279
  (OTA 43, 2026-12-12 02:45Z): sui telefoni la galleria è spenta.
- **Sul server**: il passo 51 (timer ogni 5 minuti, codice di prima di F1).
  F1 non c'è ancora.
- **Resta, in quest'ordine, ogni passo col sì dell'utente**:
  1. **Passo 52** (Coordinatore, note in `out/coordinatore/passo52-note.md`):
     deploy di main, `gallery.sh` a due passi, unità con
     `TimeoutStartSec=300` e `OnFailure`, Caddy `max-age=60`; i
     «Controlli del passo 52» qui sopra, **prima il timer fermo**.
  2. **#2295** (bozza, branch `feat/TASK-596-gallery-on-again`, 63b0aa09):
     revert di a40ce55e, cioè `GALLERY_ON = true`, il pin in
     `api/gallery.test.ts`, le due prove del Feed con `galleryAsked()` come
     in 30c3f9b6. Dopo «passo 52 fatto»: unire main, rilanciare
     `src/api/gallery`, `src/screens/FeedScreen*`, `src/feed`,
     `GallerySetting`, togliere la bozza, «#2295 pronta <sha>».
  3. **OTA 44** con la galleria accesa.
  4. **Prova sul telefono**: interruttore in «Settings» con «I'm 18 or
     older»; un post nuovo mostra nel «…» «Shows in the gallery 24 hours
     after the activity.» e «Remove from gallery»; dopo 24 ore (e 24 ore
     dall'arrivo sul server) è in `getmuw.app/gallery/` quando i disegni
     sono almeno 12.
- **Note aperte**: R6 (un 409 di Resend possibile se il corpo cambia lo
  stesso giorno); la condizione «un giro alla volta»; la prova locale
  `DataCopySetting` dipende dal fuso del Mac (pulizie con AppFavorites).
- Poi: «Esito», stato `Done`, riga in `docs/archive/COMPLETATI.md`.

## Domande all'utente (prodotto)

Una alla volta, con la proposta pronta (Coordinatore, 2026-12-08), in
quest'ordine; le risposte si scrivono qui con data e parole:

1. Opt-in e «I'm 18 or older» (punti 1 e 4). **Approvata** dall'utente
   il 2026-12-08: «Sì, così» (interruttore spento per tutti, conferma
   «I'm 18 or older», vecchi e nuovi post «Everyone» a forma, «Remove from
   gallery» per post, link dalla home con 12 disegni).
2. Cosa mostra una scheda (punto 3) e le pagine per forma (punto 9).
   **Approvata** dall'utente il 2026-12-08: «Sì, così» (linea senza mappa
   né coordinate, 300 m tagliati, forma, sport, km, «by {username}»; niente
   titolo, paese, foto, tempi, nessun link a `/p/`; pagine generale, per
   forma, `words/`, `drawings/`; niente pagine per città).
3. Il sì per email a parole, foto e disegni a mano (punto 5).
   **Approvata** dall'utente il 2026-12-08: «Sì, così» (forme del catalogo
   dirette; parole, foto e disegni a mano dopo «Show in the gallery» /
   «Keep it out» per email, fuori finché nessuno risponde; «Report» per
   email su ogni scheda; un disegno nascosto esce).
4. La riga della privacy, in inglese e in italiano (punto 7).
   **Approvata** dall'utente il 2026-12-08: «Sì, approvata» — il testo
   inglese del punto 7 parola per parola; de/fr/es scritte dall'agente e
   rilette dall'utente nella parte C.
5. I motori di ricerca (punto 8) e i testi visibili.
   **Approvata** dall'utente il 2026-12-08: «Sì, così» (`index, follow,
   noarchive`, sitemap con pagina generale e per forma; i testi di «Testi
   visibili» parola per parola).

## Criteri di accettazione (della parte 0)

- [x] Chi entra, i vecchi post, il taglio, l'uscita, i minori, la
      moderazione, la privacy, i motori di ricerca, il carico, i test e le
      parti hanno una risposta in questo file.
- [x] Le scelte di prodotto approvate dall'utente (2026-12-08, tutte e
      cinque, «Domande all'utente»).
- [ ] Il via del Coordinatore e il numero della migrazione (`NNNN`).

## File toccati (parte 0)

```
docs/tasks/TASK-596.md
docs/DECISIONS.md
```

## Esito

Parte 0 scritta il 2026-12-08; scelte dell'utente chiuse lo stesso giorno.
In attesa del via del Coordinatore («589 D e 588 D in main») e del numero
della migrazione.
