# DATABASE — Persistenza

Da TASK-110 (ADR-0114, ADR-0115). Lo schema qui sotto è quello di
partenza: ogni task lo crea con la sua migrazione e aggiorna questo file.

## Dove e come

- **PostgreSQL 16 con PostGIS**, in Docker sulla stessa VM dell'API
  (ADR-0115; ADR-0114 la voleva su Oracle, l'API pubblicata oggi è su
  Hetzner): il servizio `db` di `deploy/compose.yaml` (TASK-122). L'indirizzo del database solo in `.env`
  (`SHAPEROUTE_DATABASE_URL`), mai da riga di comando: contiene una
  password. Codice in `services/api/shaperoute_api/db.py`.
- **Migrazioni**: `services/api/migrations/NNNN_cosa.sql`, applicate
  all'avvio dell'API in ordine, una transazione ciascuna, registrate in
  `schema_migrations`. Una migrazione già in `main` non si modifica mai:
  se ne scrive un'altra.
- **Accesso dal codice**: psycopg 3, SQL scritto a mano, senza ORM.
  L'API presta le connessioni da un pool (`psycopg_pool`, da 2 a 10,
  TASK-288 B): ognuna torna come una sessione nuova (`DISCARD ALL`).
- **Coordinate**: geometrie in WGS84 (SRID 4326), punti in `(lon, lat)`
  come vuole PostGIS; all'API e all'app escono `(lat, lon)` come sempre.
  Le distanze si misurano in metri con `geography`.
- **Test**: un database vero usa-e-getta, niente finti
  (`services/api/tests/conftest.py`). I test avviano l'immagine
  `postgis/postgis:16-3.4` con docker, una volta per giro, e danno a ogni
  test un database vuoto, cancellato dopo; con
  `SHAPEROUTE_TEST_DATABASE_URL` usano invece quel server. Senza docker né
  variabile i test del database si saltano sul PC e falliscono nella CI
  (`CI=true`), che ha docker. Sul Mac docker è Colima (`SETUP.md`, 10.4).

## Schema di partenza

| Tabella | Cosa | Chi la crea |
|---|---|---|
| `users` | email (unica, minuscola), hash della password (Argon2id), nome utente (unico, 3–20 caratteri), bio, id pubblico casuale del profilo, `role` (`user` o `admin`), quando ha detto di avere 16 anni, data d'iscrizione; il numero di telefono, facoltativo (TASK-183); i due interruttori delle notifiche, spenti all'inizio (TASK-185) | TASK-114, TASK-116, TASK-183, TASK-185 |
| `sessions` | hash del token (SHA-256), utente, ultimo uso, scadenza a 90 giorni | TASK-114 |
| `profile_photos` | utente, JPEG quadrato 256 px | TASK-178 |
| `generated_routes` | ogni percorso dell'API (ADR-0086): richiesta, tipo (forma, parola, immagine), distanza, somiglianza, linea, **punto di partenza mostrato** (a più di 500 m da quello vero), centro, data; utente se era entrato, se no nessuno | TASK-092 |
| `favorites` | percorso tenuto fra i preferiti: utente, chiave fatta dall'app sulla linea (unica per utente), città, forma o parola e stile, titolo, distanza chiesta e sulle strade, somiglianza, **linea intera**, data; i tratti a piedi di una parola con la penna alzata (TASK-199); i tratti con la bici a mano (TASK-206) | TASK-171, TASK-199, TASK-206 |
| `runs` | corsa salvata: utente, chiave fatta dall'app, percorso pianificato, cosa disegna, traccia (`LineStringM`, M = secondi dall'inizio), pause, inizio, distanza, durata, punteggio, fedeltà, luogo (TASK-172); i tratti a piedi del percorso di una parola con la penna alzata (TASK-199); l'attività, a piedi, in bici o in canoa (TASK-208); il post condiviso, emoji e risultati, mai l'immagine (TASK-258); i metri saliti (TASK-324) | TASK-172, TASK-199, TASK-208, TASK-258, TASK-324 |
| `drawings` | il disegno di una corsa: **traccia intera senza orari** (tagliata di 200 m all'inizio e alla fine fino ad ADR-0330), titolo dato dall'utente (TASK-117); chi lo vede (tutti, chi segue, solo io) e la descrizione (TASK-208) | TASK-117, TASK-208 |
| `drawing_photos` | fino a 3 foto di un disegno oltre alla mappa: posto 1–3, JPEG al più 1080 px di lato, senza EXIF, e la sua miniatura (lato corto 360 px, TASK-503) | TASK-208 |
| `drawing_tags` | gli iscritti taggati in un disegno, in ordine, al più 10 | TASK-208 |
| `reactions` | disegno, chi reagisce (coppia unica: una a testa), quale delle sei, data | TASK-119 |
| `comments` | disegno, autore, testo (1–500), data; il commento sotto cui sta una risposta e chi nomina (TASK-454) | TASK-120, TASK-454 |
| `comment_reactions` | commento, chi reagisce (coppia unica: una a testa), quale delle cinque, data | TASK-454 |
| `reports` | chi segnala, cosa (disegno, commento, utente) e il suo id, motivo da un elenco corto, data; una riga per chi segnala e per cosa | TASK-121 |
| `blocks` | chi blocca, chi è bloccato, data; una riga tiene lontani i due nei due sensi | TASK-121 |
| `report_links_used` | i link delle email delle segnalazioni già usati: il loro numero a caso e quando | TASK-291 |
| `feedback` | i messaggi di «Send feedback»: chi scrive, il testo, versione dell'app e sistema, data | TASK-308 |
| `conversations` | una per coppia di iscritti che si scrivono, i due id in ordine, data | TASK-319 |
| `conversation_members` | dove sta ognuno dei due in una conversazione: quando ha accettato, quando l'ha tolta dalla sua vista, quando l'ha letta | TASK-319 |
| `messages` | conversazione, chi scrive, testo (1–1000), data; nascosto da una segnalazione | TASK-319 |

Tutte le tabelle legate a un utente hanno `ON DELETE CASCADE`: cancellare
la riga di `users` cancella tutto il resto, anche i suoi
`generated_routes` (ADR-0114, punto 7). I percorsi generati senza account
non hanno utente e restano.

## Com'è oggi

Migrazione `0001_users_sessions.sql` (TASK-114, ADR-0120):

- `users`: `id`, `email` (minuscola, unica), `password_hash` (Argon2id),
  `username` (3–20 fra lettere, cifre, `_` e `.`; unico con
  `lower(username)`), `role` (`user` o `admin`, default `user`),
  `confirmed_16_at`, `created_at`. La bio arriva con il profilo
  (TASK-116).
- `sessions`: `token_hash` (SHA-256 del token, 32 byte, chiave),
  `user_id` (`ON DELETE CASCADE`), `created_at`, `last_used_at`. Valida
  finché `last_used_at` è più recente di 90 giorni; ogni uso la sposta.
  Una sessione scaduta si cancella quando qualcuno la usa. Da TASK-288
  (ADR-0249) un uso si scrive solo quando quello scritto ha un'ora, e la
  sessione vale 90 giorni e un'ora: mai meno di 90 dall'ultimo uso vero.
- L'estensione PostGIS la crea la prima migrazione che usa una geometria:
  è la `0002` (`CREATE EXTENSION IF NOT EXISTS postgis`); l'immagine la ha
  già.
- Un admin si nomina a mano sulla VM:
  `UPDATE users SET role = 'admin' WHERE email = '…';`

Migrazione `0002_favorites.sql` (TASK-171, ADR-0139):

- `favorites`: `id`, `user_id` (`ON DELETE CASCADE`), `key` (da 8 a 40 fra
  minuscole e cifre, unica con `user_id`), `city`, `shape`, `word`, `style`
  (`round` o `block`), `title`, `distance_m`, `route_m`, `similarity`,
  `line` (`geometry(LineString, 4326)`, punti in `(lon, lat)`),
  `created_at`. Un indice per l'elenco di un utente, dal più recente.
- Il preferito è una **copia** del percorso, non un rimando al catalogo o
  a `generated_routes`: resta com'era anche se il catalogo cambia, e un
  percorso disegnato sul telefono non sta da nessun'altra parte.
- La linea entra come WKT con tutte le cifre e torna con
  `ST_AsGeoJSON(line, 15)`: l'app ritrova gli stessi punti, e quindi la
  stessa chiave.

Migrazione `0003_runs.sql` (TASK-172, ADR-0140):

- `runs`: `id`, `user_id` (`ON DELETE CASCADE`), `key` (da 8 a 40 fra
  minuscole e cifre, unica con `user_id`), `route`
  (`geometry(LineString, 4326)`) e `route_similarity`, tutti e due o
  nessuno; `shape`, `word`, `style`, `title` (cosa disegna il percorso,
  come in `favorites`: non il titolo che l'utente darà alla corsa, che è di
  TASK-117); `track` (`geometry(LineStringM, 4326)`), `pauses` (`jsonb`),
  `started_at`, `distance_m`, `duration_s`, `score` e `fidelity` (tutti e
  due o nessuno, e solo con un percorso), `place`, `created_at`. Un indice
  per l'elenco di un utente, dall'inizio più recente.
- `track` è la traccia **pulita dal motore**, non quella grezza del
  telefono: le posizioni scartate non tornano. M sono i secondi dalla
  prima posizione, con l'orologio che corre anche nelle pause; `pauses` le
  dice, come `[{"from_s", "to_s", "auto"}]` sullo stesso orologio (più
  `"pen": true` per le pause della penna, da TASK-199); il dettaglio di una
  corsa le restituisce così, da TASK-200.
  `started_at` più M dà l'orario di ogni punto. L'altitudine non c'è.
- `distance_m`, `duration_s`, `score` e `fidelity` sono contati dall'API al
  salvataggio (`API.md`, «My activities») e non si ricalcolano: se il
  motore cambia il modo di giudicare, le corse già salvate tengono il loro
  punteggio.
- Solo il proprietario legge una riga. Quello che vedono gli altri di una
  corsa pubblicata sta in `drawings` (migrazione `0009`, TASK-117).

Migrazione `0004_strava.sql` (TASK-187, ADR-0156):

- `strava_states`: `state_hash` (SHA-256 dello `state`, chiave), `user_id`
  (unico, `ON DELETE CASCADE`), `created_at`. Un collegamento a Strava
  cominciato e non finito: vale una volta, per 10 minuti, uno per account.
- `strava_accounts`: `user_id` (chiave, `ON DELETE CASCADE`), `athlete_id`
  (unico: un atleta è di un account solo), `athlete_name`, `access_token`,
  `refresh_token`, `expires_at`, `connected_at`. I token sono **in
  chiaro**: l'API li deve rimandare a Strava, quindi un hash non basta.
  Quello d'accesso dura sei ore; il refresh token non serve a niente senza
  il Client Secret, che sta solo nell'ambiente del server. Una copia del
  database non fa entrare nessuno in Strava da sola.
- `runs` prende tre colonne: `strava_status` (assente: mai mandata;
  `processing`: Strava ha il file e lo sta leggendo; `sent`: è
  un'attività), `strava_upload_id` (l'upload su Strava) e
  `strava_activity_id` (l'attività; assente anche da `sent` quando Strava
  aveva già la corsa e non ha detto dove).
- «Disconnect» e la cancellazione dell'account non lasciano righe in
  `strava_accounts` né in `strava_states`.

Migrazione `0005_profile_photos.sql` (TASK-178, ADR-0146):

- `profile_photos`: `user_id` (chiave, `ON DELETE CASCADE`), `jpeg`
  (`bytea`, da 1 a 200 000 byte), `updated_at`. Una riga per account con
  la foto; senza riga, nessuna foto. Una foto nuova prende il posto di
  quella di prima.
- `jpeg` è il quadrato di 256 px fatto dall'API, mai il file del telefono:
  niente EXIF, quindi niente posizione dello scatto (`API.md`, «Profile
  picture»). Le copie di sicurezza la prendono con il resto (ADR-0115).
- Il nome utente e la bio di TASK-116 vengono con una migrazione sua.

Migrazione `0006_pen_up_walks.sql` (TASK-199, ADR-0157 e ADR-0158):

- `runs` e `favorites` prendono `walks` (`jsonb`, `NOT NULL`, default
  `[]`, sempre una lista): i tratti a piedi di una parola con la penna
  alzata, come `[[da, a], …]`, indici nei punti del percorso (`route` per
  `runs`, `line` per `favorites`), compresi tutti e due, come
  `RouteResult.walks`. Indici e non geometria: dicono quale pezzo della
  linea si cammina, la linea resta una sola.
- Le righe di prima prendono `[]` dal default, senza riscrivere la tabella
  (PostgreSQL 11 e dopo): si leggono come prima, una linea sola.
- In `runs` un vincolo vuole `walks` vuoto quando non c'è `route`: i tratti
  a piedi sono pezzi di un percorso.
- `pauses` non cambia colonna: una pausa della penna (l'app si è fermata
  da sola fra due lettere) ha in più `"pen": true`, e solo lei; le altre
  restano `{"from_s", "to_s", "auto"}` come prima. Per km e tempo conta
  come una pausa chiesta dal corridore (`auto` falso).

Migrazione `0007_profiles.sql` (TASK-116, ADR-0128):

- `users` prende `bio` (`text`, `NOT NULL`, default `''`, al più 160
  caratteri) e `public_id` (`uuid`, `NOT NULL`, unico, default
  `gen_random_uuid()`). Il nome utente c'era già dalla `0001`, obbligatorio
  all'iscrizione: ogni account ne ha uno, e `PATCH /me` lo cambia con la
  stessa regola.
- `public_id` è l'id con cui gli altri iscritti aprono il profilo (`GET
  /users/{public_id}`, `API.md` «Profile»): casuale, perché `id` è in
  sequenza e direbbe quanti sono gli account. Non cambia con il nome.
- Gli account di prima prendono la bio vuota e ognuno il suo `public_id`
  quando la colonna si aggiunge (il default si calcola riga per riga, e la
  tabella si riscrive una volta: pochi account, un attimo). Le sessioni di
  prima restano valide (test con dati sullo schema 0001–0006).
- Il numero di disegni del profilo non è una colonna: si conta sulle
  righe pubbliche di `drawings` (TASK-117); da TASK-208, su quelle che chi
  guarda può vedere.

Migrazione `0008_favorite_activity.sql` (TASK-200, ADR-0160):

- `favorites` prende `activity` (`text`, `NOT NULL`, default `'running'`,
  vincolo `activity IN ('running', 'cycling')`): l'attività per cui il
  percorso è stato disegnato, come `RouteRequest.activity`. Un percorso in
  bici, riaperto, si riapre in bici.
- I preferiti di prima prendono `'running'` dal default, senza riscrivere
  la tabella: erano tutti corse (test con dati sullo schema 0001–0007).
- Il vincolo elenca le attività dell'API (`SUPPORTED_ACTIVITIES`):
  un'attività nuova (la canoa, TASK-191) vuole una migrazione che lo
  allarghi. Un test di `test_favorites.py` tiene un preferito per ogni
  attività dell'API, e fallisce finché la migrazione manca.
- `runs` non cambia: `GET /me/activities/{key}` ora legge anche `pauses`,
  così come la colonna le tiene (`API.md`, «My activities»).

Migrazione `0009_drawings.sql` (TASK-117, ADR-0159):

- `drawings`: `id` (`uuid` casuale, chiave: con questo gli altri iscritti
  aprono un disegno, e contarli non dice niente), `run_id` (unico,
  `ON DELETE CASCADE` su `runs`), `title` (da 1 a 60 caratteri, o assente),
  `public`, `track` (`geometry(LineString, 4326)`), `published_at`
  (presente solo quando `public` è vero), `updated_at`. Una riga per una
  corsa che il suo iscritto ha titolato o pubblicato; una corsa mai
  toccata non ne ha, ed è privata.
- `track` è quello che vedono gli altri: la traccia intera della corsa,
  partenza e arrivo compresi (ADR-0330; fino ad allora senza i primi e
  gli ultimi 200 m), senza M (niente orari), presa dall'API da
  `runs.track` a ogni `PUT` del disegno: la stessa corsa dà la stessa
  linea. Assente sotto un metro: allora la riga non può essere pubblica
  (un vincolo). Le righe tagliate di prima le ridisegna
  `python -m shaperoute_api.drawing_retrack --apply` (TASK-390).
- Una tabella sua, non colonne in `runs`: la riga si legge con chi ne è
  l'autore (`runs.user_id`) e cade con la corsa e con l'account. L'id del
  disegno è un altro dalla chiave della corsa, che è del telefono e unica
  solo dentro un account.
- Le corse salvate prima non hanno righe: sono private, come erano, e si
  pubblicano come le altre (test con dati sullo schema 0001–0008).

Migrazione `0010_favorite_paddling.sql` (TASK-191, parte B, ADR-0164):

- Il vincolo di `favorites.activity` della `0008` prende anche
  `'paddling'`: la canoa è un'attività dell'API, e un percorso
  sull'acqua tenuto col cuore si riapre in canoa. Lo stesso nome
  (`favorites_activity_check`), tolto e rimesso; nessuna riga cambia.
- Dipende dalla `0008` (la colonna): il test dei preferiti di prima di
  TASK-200 applica lo schema senza tutte e due, poi tutte e due.

Migrazione `0011_follows.sql` (TASK-211, ADR-0173):

- `follows`: `follower_id` e `followed_id` (tutti e due `ON DELETE
  CASCADE` su `users`, insieme la chiave: una riga per coppia, in un
  verso), `status` (`pending` o `accepted`), `asked_at`, `accepted_at`
  (presente solo da accettata). Un vincolo vieta di seguire sé stessi. Un
  indice su `(followed_id, status)` per chi segue un account e le sue
  richieste; la chiave serve l'altro verso.
- Due persone che si seguono a vicenda hanno due righe, ognuna accettata
  dal suo. Rifiutare, ritirare, smettere e togliere **cancellano** la
  riga: nessuno stato «rifiutata» resta a dire di no a chi aveva chiesto.
- Contano solo le righe `accepted`: i numeri del profilo e gli elenchi si
  contano sulla tabella, senza colonne in `users`. Cancellato un account,
  le sue righe nei due versi spariscono con lui.
- Le righe non hanno niente di pubblico: chi segue chi lo legge solo il
  proprio account (`API.md`, «Follow»). Gli account di prima non seguono
  nessuno (test con dati sullo schema 0001–0010).

Migrazione `0012_favorite_on_foot.sql` (TASK-206, parte B, ADR-0167; il
numero è il primo libero in `main` quando la PR entra, `AGENTI.md` regola
10: la `0011` è di TASK-211):

- `favorites` prende `on_foot` (`jsonb`, `NOT NULL`, default `[]`, sempre
  una lista): dove un percorso in bici si fa con la bici a mano, come
  `[[da, a], …]`, indici nei punti di `line`, compresi tutti e due, come
  `RouteResult.on_foot`. Come `walks`: indici e non geometria, la linea
  resta una sola. Un preferito in bici riaperto ha i suoi tratti a mano
  sulla mappa e nella voce (TASK-206, parte C).
- Le righe di prima prendono `[]` dal default, senza riscrivere la
  tabella: si leggono come prima, senza tratti a mano (test con dati sullo
  schema senza la migrazione).
- `runs` non cambia: i tratti a mano non contano per il punteggio, e una
  corsa salvata non li mostra.

Migrazione `0013_comments.sql` (TASK-120, ADR-0175; il numero è il primo
libero in `main` al merge):

- `comments`: `id` (`uuid` casuale, chiave: con questo si cancella),
  `drawing_id` (`ON DELETE CASCADE` su `drawings`), `user_id` (chi l'ha
  scritto, `ON DELETE CASCADE` su `users`), `text` (da 1 a 500 caratteri,
  senza spazi in testa e in coda), `created_at`. Un indice per le pagine
  di un disegno (`drawing_id`, `created_at`, `id`), dal più vecchio, e uno
  su `user_id` per cancellare quelli di un account.
- Legati al **disegno**, non alla corsa: chi li legge è chi vede il
  disegno, e un disegno tornato privato li tiene. Cancellare la corsa
  cancella il disegno, e con lui i commenti.
- Niente colonna «nascosto» (lo schema di partenza la prevedeva): la
  aggiunge TASK-121, se una segnalazione deve nascondere un commento senza
  cancellarlo.

Migrazione `0014_drawing_details.sql` (TASK-208, ADR-0170):

- `drawings.public` diventa **`visibility`** (`everyone`, `followers`,
  `only_me`, default `only_me`): ogni riga pubblica di prima passa a
  `everyone`, ogni privata a `only_me`, e chi la vedeva la vede ancora
  (test con dati sullo schema 0001–0013). I due vincoli di `public` si
  riscrivono su `visibility`: `published_at` c'è quando la vede qualcun
  altro, e allora c'è anche `track`.
- **`public` resta**, colonna generata (`visibility = 'everyone'`), per
  l'SQL scritto prima: non si scrive mai. Chi può vedere un disegno si
  chiede con `drawings.drawing_seen_sql(viewer)`, una condizione su
  `drawings d JOIN runs r ON r.id = d.run_id`: il proprietario sempre;
  gli altri se è `everyone`, o se è `followers` e lo seguono con la
  richiesta accettata (`follows`). Foto e commenti (TASK-120) seguono la
  stessa domanda. `shown_sql(viewer)` è quella del profilo: solo i
  pubblicati, anche per il proprietario.
- `drawings.description`: da 1 a 500 caratteri, a capo compresi, o
  assente.
- `runs.activity` (`running`, `cycling`, `paddling`, default `running`):
  ogni corsa di prima era a piedi, e non si riscrive la tabella. Il
  vincolo elenca le attività dell'API, come `favorites.activity`.
- **`drawing_photos`**: `drawing_id` (`ON DELETE CASCADE` su `drawings`) e
  `n` (da 1 a 3) insieme la chiave, `jpeg` (`bytea`, al più 2 MB: il
  peggio misurato, puro rumore a 1080 px, è 0,8 MB), `width` e `height`
  (al più 1080), `updated_at`. Un posto svuotato resta vuoto, gli altri
  non si spostano. Il JPEG lo fa l'API (`drawing_photos.py`): il file del
  telefono e il suo EXIF non si tengono, come per `profile_photos`. Ci
  sono righe solo per i disegni che altri vedono (`everyone`,
  `followers`): passato a `only_me`, il disegno perde le sue foto, che
  restano sul telefono (scelta dell'utente, 2026-10-03).
- **`drawing_tags`**: `drawing_id` (`ON DELETE CASCADE` su `drawings`),
  `user_id` (`ON DELETE CASCADE` su `users`: cancellato l'account
  taggato, il suo nome sparisce dal disegno), `position` (da 1 a 10). Una
  riga per persona, una persona per posto; un indice su `user_id` per
  cancellare un account.
- Quanto pesano le foto: una foto vera a 1080 px è circa 0,1–0,3 MB; un
  disegno con tre foto al più 1 MB, di solito meno. Con mille disegni
  **visti da altri** con tre foto l'uno, circa 0,5–1 GB nel database, e
  altrettanto in **ognuna** delle 13 copie di notte (TASK-122): un JPEG non
  si comprime di più, e sul disco del server pesa circa 14 volte. Le foto
  delle corse private non ci sono. Le note per il deploy sono in
  `tasks/TASK-208.md`.

Migrazione `0015_reactions.sql` (TASK-119, ADR-0193; il numero è il primo
libero in `main` al merge):

- `reactions`: `drawing_id` (`ON DELETE CASCADE` su `drawings`) e
  `user_id` (chi reagisce, `ON DELETE CASCADE` su `users`) insieme la
  chiave: **una reazione a testa** per disegno, garantita dal database;
  un'altra prende il suo posto (`ON CONFLICT … DO UPDATE`). `kind` è un
  codice, mai l'emoji: `super_like` (il cuore di Sgrava), `fire`, `clap`,
  `strong`, `laugh`, `wow`, con un vincolo che li elenca come il contratto.
  `created_at` è quando è stata lasciata o cambiata l'ultima volta. Un
  indice su `user_id` per cancellare quelle di un account.
- Il **commento del super like** è una riga di `comments` come le altre,
  scritta nella stessa transazione della reazione: nessuna colonna lega
  le due righe, perché dopo vivono separate (ADR-0193).
- Legate al **disegno**, come i commenti: le vede chi vede il disegno, e
  un disegno tornato privato le tiene.

Migrazione `0016_contact.sql` (TASK-183, ADR-0150; il numero è il primo
libero in `main` al merge):

- `users.phone`: il numero di telefono in E.164 (`^\+[1-9][0-9]{7,14}$`,
  «+» e da 8 a 15 cifre), `NULL` senza, come per ogni account di prima.
  **Non unico**: nessuno ha provato che il numero è suo (niente SMS), e un
  vincolo direbbe a chi lo scrive che un altro account lo ha già. Lo legge
  solo il proprietario (`GET /me`). Nessun indice: lo chiederà la ricerca
  dalla rubrica, quando ci sarà.
- L'email cambia con un `UPDATE` della stessa riga (`PUT /me/email`): il
  vincolo `users_email_key` dice quando è di un altro account.

Migrazione `0017_notifications.sql` (TASK-185, ADR-0206; il numero è il
primo libero in `main` al merge):

- `users.notify_email` e `users.notify_push`: i due interruttori di
  «Settings», `boolean NOT NULL DEFAULT false`. **Spenti** per ogni
  account che non li ha mai toccati, quelli di prima compresi: il
  `DEFAULT` li riempie senza toccare le righe. Li legge solo il
  proprietario (`GET /me`, dove sono l'oggetto `notifications`) e li
  cambia `PUT /me/notifications`.
- `notify_push` lo legge l'invio delle push (TASK-262, migrazione
  `push_tokens` sotto) prima di ogni notifica; `notify_email` aspetta
  l'email (TASK-262, parte B). Nessun indice: si leggono per un account
  alla volta.

Migrazione `0018_route_rotation.sql` (TASK-232, parte C, ADR-0195; il
numero è il primo libero in `main` al merge):

- `runs.route_rotation_deg` e `favorites.rotation_deg` (`real`, fra −180 e
  180, facoltative): di quanti gradi il motore ha girato la forma del
  percorso (`RouteResult.rotation_deg`, antiorario), come l'app l'ha
  mandato. L'app mostra la corsa salvata, il preferito e il disegno visto
  dagli altri girati dall'altra parte, così la forma si legge dritta. In
  `runs` solo con un percorso (`CHECK`): una corsa libera non ha niente da
  girare.
- **Assenti** per ogni riga di prima, per un percorso che l'app ha mandato
  col nord in alto e per un'app precedente: si leggono `null`, e l'app li
  mostra col nord in alto, com'erano (test con dati sullo schema senza la
  migrazione). Nessun indice: non si cerca per inclinazione.

Migrazione `0019_run_posts.sql` (TASK-258, ADR-0222; il numero è il primo
libero in `main` al merge):

- `runs.post` (`jsonb`, facoltativa): il post della corsa come il suo
  proprietario l'ha condiviso, `{ title, results, emoji, shared_at }`
  (`API.md`, «My activities»): gli emoji con il centro come frazioni
  dell'immagine, i risultati accesi, il titolo scritto sul disegno, e
  quando. Scritto intero a ogni condivisione; **mai l'immagine**, che si
  rifà da questi dati e dalla corsa. Letto solo con la corsa intera.
- **Assente** per ogni corsa di prima e per una corsa mai condivisa: si
  legge `null`. Nessun indice: non si cerca per post. Cade con la corsa
  (è una colonna sua) e con l'account.

Migrazione `0020_moderation.sql` (TASK-121, ADR-0228; il numero è il primo
libero in `main` al merge):

- `blocks`: `blocker_id` e `blocked_id` (tutti e due `ON DELETE CASCADE`
  su `users`, chiave la coppia, mai sé stessi), `created_at`. Una riga per
  coppia, in un senso: **basta una delle due righe** perché i due non si
  vedano (`follows.apart_sql` la cerca nei due sensi; un indice su
  `blocked_id` per il senso inverso). Sbloccare cancella la riga.
- `reports`: `id` (uuid casuale), `reporter_id` (`ON DELETE CASCADE`),
  `kind` (`drawing`, `comment` o `user`), `target_id` (l'id del disegno o
  del commento, il `public_id` dell'iscritto), `reason` (`spam`,
  `offensive`, `harassment`, `sexual`, `other`; lo stesso elenco del
  codice e di `shared-types`), `created_at`. **Unica la terna**
  `(reporter_id, kind, target_id)`: segnalato di nuovo, la riga prende il
  motivo e l'ora nuovi. **Nessuna chiave esterna** su `target_id`: la
  segnalazione resta anche se il disegno, il commento o l'account
  spariscono. Indice su `(kind, target_id)` per leggere le segnalazioni
  di una cosa. Nessun endpoint le legge (ADR-0228): si leggono nel
  database.

Migrazione `0024_hidden_content.sql` (TASK-291, ADR-0251; il numero è il
primo libero in `main` al merge, dopo `0023` della #502):

- `hidden_at timestamptz` su `drawings`, `comments` e `users`: quando chi
  gestisce MuW l'ha nascosto dal link dell'email di una segnalazione;
  `NULL` quando si vede. Nascosto agli altri, mai all'autore: le
  condizioni sono in `drawings.drawing_seen_sql` e `shown_sql`,
  `comments.NOT_APART` e `follows.apart_sql` (`API.md`, «Report
  emails»). A mano: `UPDATE drawings SET hidden_at = now() WHERE id =
  '…'`, e `NULL` per rimostrare; per un iscritto si usa `public_id`.
- `report_links_used`: `nonce` (uuid, chiave) e `used_at`. Ogni link
  agisce una volta; scade dopo 7 giorni, quindi una riga più vecchia si
  può cancellare.
- Cancellare un account cancella i suoi blocchi, fatti e ricevuti, e le
  sue segnalazioni; le segnalazioni degli altri su di lui restano.

Migrazione `0021_push_tokens.sql` (TASK-262 parte A, ADR-0226; il numero
è il primo libero in `main` al merge):

- `push_tokens`: `token` (il token Expo, `ExponentPushToken[…]`, chiave),
  `user_id` (`ON DELETE CASCADE` su `users`), `platform` (`ios` o
  `android`), `language` (`en`, `de`, `it`, `es`, `fr`, o `NULL`: le
  notifiche in inglese), `updated_at` (l'ultima volta che l'app l'ha
  mandato). Un indice su `user_id`: i telefoni di un destinatario.
- **Una riga per token, un account per token**: il token è la chiave, e
  un altro account che lo manda (il telefono ha cambiato mano) prende la
  riga (`ON CONFLICT … DO UPDATE`). Un account ha tante righe quanti
  telefoni.
- Si cancella con `DELETE /me/push-token/{token}` (interruttore spento,
  uscita dall'account), quando Expo dice il token morto
  (`DeviceNotRegistered`) e con l'account. È **l'unico dato che lascia il
  server per un terzo**: il token, con il testo della notifica, va al
  servizio push di Expo, che lo passa ad Apple o a Google.

Migrazione `0022_faster_searches.sql` (TASK-288, ADR-0249; il numero è il
primo libero in `main` al merge):

- L'estensione **`pg_trgm`** (di PostgreSQL, nell'immagine PostGIS) e
  l'indice GIN `users_username_trgm_idx` su `lower(username)
  gin_trgm_ops`: «Find friends» (`lower(username) LIKE '%q%'`) lo usa da
  tre lettere in su, senza leggere ogni account.
- **`drawings.preview`**: colonna generata (`GENERATED ALWAYS AS …
  STORED`) dalla funzione `drawing_preview(track)`, al più 64 punti della
  traccia tagliata scelti per indice come `recommended.preview`, primo e
  ultimo compresi; `NULL` senza traccia. PostgreSQL la rifà a ogni
  scrittura di `track`. Il feed e i disegni di un profilo la leggono al
  posto della traccia intera, e il feed le chiede se un disegno è vicino.
  La funzione ha `search_path = public`: un ripristino la chiama con un
  `search_path` vuoto.
- L'indice parziale `drawings_published_idx` su `(published_at DESC, id
  DESC) WHERE visibility <> 'only_me'`: i disegni pubblicati, i più
  recenti prima, l'ordine del feed.

Migrazione `0023_away_email.sql` (TASK-284, ADR-0244; il numero è il primo
libero in `main` al merge):

- `users.notify_away` (`boolean NOT NULL DEFAULT true`): «Email when I'm
  away» di «Settings». **Acceso** per ogni account, quelli di prima
  compresi (scelta dell'utente: tutti gli iscritti); lo spengono
  `away_email: false` all'iscrizione, `PUT /me/notifications` e il link
  della email. In `GET /me` è `notifications.away`.
- `users.away_emailed_at` (`timestamptz`, facoltativa): l'ultima email di
  ritorno. Un account la riceve di nuovo solo quando l'app è stata usata
  dopo (`sessions.last_used_at` più recente di questa data).
- `users.language` (`en`, `de`, `it`, `es`, `fr`, o `NULL`): la lingua
  dell'app all'iscrizione, per i testi delle email; `NULL` per gli account
  di prima, e allora vale quella del telefono (`push_tokens.language`) o
  l'inglese.
- Nessun indice: il giro di ogni giorno legge tutti gli account con
  `notify_away` una volta. **L'indirizzo email lascia il server per un
  terzo**, Resend, solo dentro un'email di ritorno (ADR-0244).

Migrazione `0025_game.sql` (TASK-296 parte A, ADR-0255, `GIOCO.md`; il
numero è il primo libero in `main` al merge):

- `game_runs`: una riga per corsa salvata. `run_id` (chiave, `ON DELETE
  CASCADE` su `runs`), `user_id` (`ON DELETE CASCADE` su `users`),
  `rules_version`, `counted`, `reason` (`not_running`, `vehicle`,
  `overlap`, `daily_cap`, o `NULL`), `counted_m`, `best_s` (jsonb: i
  migliori secondi in movimento su 1000, 5000, 10000 e 21097 m, chiavi
  testo), `started_at` ed `ended_at` (primo e ultimo punto). Indice su
  `(user_id, started_at)`: i totali, le sovrapposizioni e il tetto del
  giorno. La scrive `PUT /me/activities/{key}` nella transazione della
  corsa, sotto il lock della riga di `users` che il salvataggio già
  prende; `game_backfill` la rifà per le corse di prima e a ogni
  `RULES_VERSION` nuova.
- `game_unlocks`: le forme di un account, chiave `(user_id, shape_id,
  edition)`. `edition` è `solo` o `team` (la sfida di squadra, parte C),
  poi `unlocked_at` e `run_id` (`ON DELETE SET NULL`: la forma resta
  quando si cancella la corsa che l'ha sbloccata).
- **Con l'account si cancella tutto** (`ON DELETE CASCADE` su `users`),
  con un test (`test_game_api.py`). Una corsa cancellata toglie la sua
  riga di `game_runs`, e i suoi metri escono dai totali; le forme restano.

Migrazione `0026_drawn_routes.sql` (TASK-297 parte A, ADR-0256; il numero
è il primo libero in `main` al merge):

- `drawn_routes`: una riga per ogni percorso che il motore finisce e per
  ogni sua alternativa (`API.md`, «L'archivio dei percorsi»). `id`,
  `drawn_at`, `engine` (l'impronta del motore: un motore cambiato
  ridisegna), la richiesta (`shape` o `word`, `style`, `distance_m`,
  `activity`, `pen_up`), `start` (`geography(Point, 4326)`, la partenza
  chiesta, dove stava l'utente: il percorso comincia al nodo stradale più
  vicino; indice GiST: «entro 100 m»), `route` (`geometry(LineString,
  4326)`), `result` (`jsonb`: il `RouteResult` com'è, con le indicazioni,
  senza le alternative, che sono righe loro), `similarity`, `line_key` (la
  chiave della linea, come `favoriteKey` dell'app e `best_routes.line_key`),
  `runs` e `favorites` (quante corse salvate lungo la linea, quanti
  preferiti). Indici sulla chiave della richiesta, su `line_key` e su
  `drawn_at`.
- **Nessun `user_id`**: la riga non dice chi ha chiesto il percorso né chi
  l'ha corso; cancellare un account non la tocca (test
  `test_route_archive.py`). Una partenza è spesso la casa di qualcuno: per
  questo (ADR-0256, scelta dell'utente di ADR-0086) i percorsi servono a
  rispondere a chi chiede lo stesso disegno entro 100 m e a consigliarli,
  mai a dire chi c'era. Il paragrafo della pagina privacy lo approva
  l'utente. Le immagini e le forme spostate a mano non entrano mai.
- Tetto di 50 000 righe nel codice (`MAX_ROUTES`): oltre, a ogni scrittura
  vanno via le più vecchie con `runs` e `favorites` a zero.

Migrazione `0027_game_teams.sql` (TASK-296 parte C, ADR-0255, `GIOCO.md`
§6–§7; il numero è il primo libero in `main` al merge: la 0026 è di
TASK-297 A, #539):

- `game_teams`: `id` (uuid), `name` (1–40), `invite_code` (unico, 6 di
  `A–Z` e `2–9` senza `I O 0 1`), `owner_id` (`ON DELETE SET NULL`: prima
  l'API passa la squadra all'iscritto più vecchio, `game_teams.py`),
  `created_at`. Nessuna ricerca: si entra solo con il codice.
- `game_team_members`: `(team_id, user_id)` con `joined_at`; `CASCADE`
  dalla squadra e dall'account; indice su `user_id`.
- `game_challenges`: `id`, `team_id` (`CASCADE`), `shape_id`, `created_by`
  (`SET NULL`), `starts_at`, `ends_at`, `completed_at`, `ending_told_at`
  (quando è partita la push «1 day left»: l'`UPDATE` condizionato su
  questa colonna la manda una volta sola, anche con più processi). Una
  sfida è attiva finché non è completa e non sono passate 3 ore da
  `ends_at`: lo stato non si scrive. Indice su `(team_id, starts_at DESC)`.
- `game_pieces`: `(challenge_id, idx)`; `required_m` **oppure**
  `fast_distance_m` + `max_pace_s` (`CHECK`); `holder_id` (`SET NULL`),
  `held_at`, `done_m`, `done_at`. Un pezzo lasciato ha `holder_id` e
  `held_at` a `NULL` e tiene `done_m`. Indice su `holder_id`.
- `game_contributions`: `id`, `(challenge_id, piece_idx)` (`CASCADE` dal
  pezzo), `user_id` (`CASCADE`: con l'account spariscono i suoi
  contributi, i metri restano nel pezzo), `run_id` (`SET NULL`: una corsa
  cancellata lascia i metri che ha dato), `metres`, `at`. Indici sul
  pezzo e su `run_id` (`GET /game/runs/{key}`).
- `game_unlocks.challenge_id` (`SET NULL`): la sfida che ha dato
  l'edizione squadra.
- **Con l'account** vanno via iscrizioni e contributi, e prima
  `before_account_delete` lo toglie dalle squadre (proprietà all'iscritto
  più vecchio, squadra vuota cancellata, pezzi liberi); sfide e pezzi
  restano alla squadra senza il nome (test in `test_game_teams.py` e
  `test_game_challenges.py`).

Migrazione `0028_email_notices.sql` (TASK-262 parte B, ADR-0226; nome
provvisorio, il numero si controlla al merge con il Coordinatore):

- `email_notices`: le notizie tenute per l'email del giorno, **solo** per
  chi ha «Email notifications» acceso. `id`, `recipient_id` e `actor_id`
  (`ON DELETE CASCADE` su `users`), `kind` (le cinque delle push:
  `follow_request`, `follow_accepted`, `reaction`, `comment`, `tag`),
  `drawing_id` (`CASCADE` su `drawings`; vuoto solo per i due del follow),
  `comment_id` (`CASCADE` su `comments`; solo per un commento), `at`.
  `UNIQUE NULLS NOT DISTINCT` su chi, cosa e dove: la stessa notizia una
  volta (una reazione cambiata, una richiesta rifatta). Nessun testo:
  commento, reazione e nomi si leggono quando si scrive l'email, e quello
  che non è più vero resta fuori. Le righe vanno via con l'email mandata,
  dopo 7 giorni, o quando l'interruttore si spegne. Indice su
  `actor_id` per la cancellazione di un account.
- `users.notices_emailed_at` (`timestamptz`, facoltativa): l'ultima email
  delle notizie; un'altra solo in un altro giorno (UTC).

Migrazione `0029_email_confirmation.sql` (TASK-300, ADR-0261; il numero è
il primo libero in `main` al merge: la 0028 è di TASK-262 B, #550; i test
la trovano dal nome):

- `users.email_confirmed` (`boolean NOT NULL DEFAULT false`): il
  proprietario ha aperto il link mandato all'indirizzo che ha adesso; un
  indirizzo nuovo torna falso. **Falso per gli account di prima** (scelta
  dell'utente): non confermati, e nessuna email parte da sola.
- `users.pending_email` (`text`, facoltativa): l'indirizzo chiesto in
  «Settings» che aspetta il suo link; si entra con `email` finché non è
  aperto. **Non unico**: lo prende chi lo conferma per primo, e il vincolo
  `users_email_key` decide al momento della conferma.
- Nessun token nel database: i link sono firmati (ADR-0261). Con
  l'account se ne vanno le due colonne; nessuna tabella nuova.

Migrazione `0030_contests.sql` (TASK-299 parte A, ADR-0260, `CONCORSI.md`
§9; il numero è il primo libero in `main` al merge):

- `contests`: una riga per concorso. `id` (uuid casuale), `starts_at` ed
  `ends_at` (`CHECK (ends_at > starts_at)`), `winner_drawing_id`
  (`REFERENCES drawings ON DELETE SET NULL`), `winner_user_id`
  (`REFERENCES users ON DELETE SET NULL`), `closed_at` (quando il
  vincitore è stato proclamato; `NULL` finché aperto, e allora i due
  `winner_*` sono `NULL` per `CHECK`), `created_at` (quando è stato
  aperto).
- **Un solo concorso aperto**: indice unico parziale
  `contests_one_open_idx` su `((TRUE)) WHERE closed_at IS NULL` (un indice
  su `closed_at` non basterebbe: in un indice unico i `NULL` non
  collidono). Indici su `winner_user_id` (`contest_wins` dei profili,
  `accounts.contest_wins_sql`) e su `winner_drawing_id`.
- **Niente colonne nuove** su `drawings` e `reactions`: chi partecipa e
  quante reazioni contano si leggono dalle tabelle così come sono
  (`contests.py`, una query); i post esclusi con `close --exclude` non si
  scrivono.
- **Cancellazioni**: la corsa vincitrice cancellata porta via il disegno e
  lascia `winner_user_id` (il badge resta); l'account cancellato lascia il
  concorso senza vincitore. Test in `test_contests.py`.

Migrazione `0031_feedback.sql` (TASK-308, ADR-0268; il numero è il primo
libero in `main` al merge):

- `feedback`: `id` (uuid casuale), `user_id` (`ON DELETE CASCADE`),
  `text` (1–2000 caratteri, già senza spazi ai due capi), `app_version`
  e `platform` (`ios` o `android`, per `CHECK`), facoltativi,
  `created_at`. Indice su `(user_id, created_at)` per il limite di 5 al
  giorno. Nessun endpoint li legge: arrivano per email (`API.md`,
  «Feedback») e si leggono nel database.

Migrazione `0032_group_runs.sql` (TASK-309 parte A, ADR-0269, `EVENTI.md`
§12; la 0031 è di TASK-308; i test la trovano dal nome):

- `group_runs`: una riga per corsa di gruppo. `id` (uuid casuale),
  `owner_id` (`ON DELETE CASCADE` su `users`), `title` (1–60),
  `starts_at`, `meeting_note` («Where exactly», 1–80 o `NULL`),
  `description` (1–500 o `NULL`), `visibility` (`everyone` o
  `followers`). **Il percorso** con i campi di un Preferito, copiato
  intero e mai cambiato: `activity`, `city`, `shape`, `word`, `style`,
  `distance_m`, `route_m`, `similarity`, `line` (`LineString` WGS84),
  `walks`, `on_foot`, `rotation_deg`. `start` (`geography(Point)`, il
  primo punto della linea: il ritrovo). `created_at`, `updated_at`;
  facoltativi `cancelled_at` (annullata dall'organizzatore),
  `reminded_at` (il promemoria partito; torna `NULL` con un cambio di ora
  o di luogo) e `hidden_at` (nascosta dal link di una segnalazione).
- `group_run_going`: chi ha detto «I'm going». `group_run_id`
  (`CASCADE` su `group_runs`), `user_id` (`CASCADE` su `users`),
  `created_at`; chiave `(group_run_id, user_id)`: dirlo due volte lascia
  una riga. «Not going» la cancella. **L'organizzatore non ha una riga**:
  va sempre.
- Indici: `starts_at` delle non annullate (la fila del Feed e
  l'orologio), GIST su `start` (i 50 km), `(owner_id, starts_at DESC)`
  (il profilo e le 10 in arrivo), `group_run_going.user_id` (le corse a
  cui si va, ovunque siano).
- `reports.kind` prende anche `group_run`: il `CHECK` è rifatto con i
  quattro tipi, e le segnalazioni di prima restano (test con le righe
  dentro, in `test_group_runs.py`).
- **Cancellazioni**: un account cancellato porta via le sue corse di
  gruppo e le sue risposte (`ON DELETE CASCADE`); prima, chi andava a una
  non ancora cominciata riceve la push dell'annullamento. Un blocco non
  cancella niente: chi è lontano non è contato, si legge
  (`group_runs.counted_sql`). Test in `test_group_runs.py`.

Migrazione `0033_messages.sql` (TASK-319, ADR-0279, `API.md`
«Messages»; il numero è il primo libero in `main` al merge):

- `conversations`: `id` (uuid casuale), `low_id` e `high_id` (i due
  account, il più basso per primo, tutti e due `ON DELETE CASCADE`),
  `created_at`. **Una per coppia** (unica `(low_id, high_id)`), chiunque
  abbia scritto per primo; indice su `high_id` per leggerla dall'altra
  parte. Cancellare uno dei due account la cancella, con i messaggi e le
  righe dei due; un blocco anche (`messages.on_block`).
- `conversation_members`: due righe per conversazione, fatte con lei
  (chiave `(conversation_id, user_id)`, unica `(user_id, other_id)`).
  `accepted_at`: da quando questo iscritto lascia scrivere l'altro
  liberamente (ha accettato, risposto, scritto per primo, o seguiva chi gli
  ha scritto); `NULL`, quello che l'altro scrive è una richiesta di un
  messaggio. `cleared_at`: i messaggi fino a lì sono fuori dalla sua vista
  («Delete»). `read_at`: quando l'ha letta, per il pallino; mai mostrato
  all'altro.
- `messages`: `id` (uuid casuale), `conversation_id` e `sender_id`
  (`ON DELETE CASCADE`), `text` (1–1000 caratteri, come scritto),
  `created_at`, `hidden_at` (nascosto dall'email di una segnalazione: lo
  vede solo chi l'ha scritto). Indici `(conversation_id, created_at, id)`
  per le pagine e `sender_id` per l'account. Un messaggio che nessuno dei
  due vede più (tutti e due l'hanno tolto dalla vista) si cancella.
- `reports.kind` ammette anche `message` (il vincolo è rifatto con un
  nome uguale, `reports_kind_check`); `target_id` è l'id del messaggio.
- **Privacy**: i messaggi stanno sul server come i commenti, senza
  crittografia end-to-end. Nessun endpoint li mostra a chi gestisce MuW:
  di una segnalazione arriva per email solo il messaggio segnalato. Test
  in `test_messages.py`.
Migrazione `0034_run_source.sql` (TASK-312 parte A, ADR-0272,
`IMPORTAZIONI.md`; il numero è il primo libero in `main` al merge, la 0033
è di TASK-319):

- `runs.source` (`text NOT NULL DEFAULT 'muw'`, `CHECK` fra `muw` e
  `file`): da dove viene la corsa. `muw`, registrata dall'app; `file`, un
  file GPX, TCX o FIT di un'altra app letto dal telefono e salvato con lo
  stesso `PUT /me/activities/{key}`. Lo scrive solo il primo `PUT`. **Le
  righe di prima sono tutte `muw`**. Apple Salute e i provider avranno i
  loro valori con le parti D ed E, con un'altra migrazione.
- **Solo le corse `muw` contano** per il gioco (`game_runs`,
  `game_unlocks`, `game_contributions`: `after_run_saved` e
  `game_backfill` le saltano, `GIOCO.md`) e per il concorso
  (`contests.py`, `CONCORSI.md`). Il segno lo manda l'app, come le
  posizioni: non è una prova. Nessun indice: si legge con la corsa.
- Gli orari di una corsa `file` sono quelli del file e stanno nella riga
  come quelli di ogni corsa: si cancellano con la corsa e con l'account. Il
  file non si tiene. Test in `test_imported_runs.py`.
Migrazione `0035_drawn_routes_placement.sql` (TASK-297 parte A2, aggiunta
ad ADR-0256; il numero è il primo libero in `main` al merge: dalla 0030
alla 0034 sono di altri task):

- In `drawn_routes`, **dove il motore ha messo la forma** del percorso,
  per ridisegnarlo da lì dopo un cambio del motore (`API.md`, «L'archivio
  dei percorsi»): `placed_start` (`geography(Point, 4326)`: la partenza
  chiesta, o il punto a 250–500 m dove la ricerca l'ha spostata),
  `offset_m` (quanto è lontano), `rotation_deg`, `phase` (dove il percorso
  entra nella forma, 0–1) e `scale_m` (i metri di un'unità della forma
  normalizzata). `double precision`: gli stessi numeri ridisegnano lo
  stesso percorso. Tutte e cinque o nessuna: niente per un percorso da una
  partenza vicina o da 2 km, sull'acqua, o tenuto prima di questa
  migrazione (quei percorsi si ridisegnano come prima, dalla partenza).
- Niente di chi: sono numeri del motore. Una riga ridisegnata uguale
  (stessa linea, stessa richiesta, stesso motore) non si ripete: prende
  il `drawn_at` di adesso, il risultato e il piazzamento nuovi, e tiene
  `runs` e `favorites`.

Migrazione `0036_user_identities.sql` (TASK-322 parte A, ADR-0282,
`API.md` «Sign in with Apple and Google»; il numero è il primo libero in
`main` al merge, la 0035 è di TASK-324):

- `user_identities`: un account Apple o Google che è entrato. Chiave
  `(provider, subject)`: `provider` (`apple` o `google`), `subject` (il
  `sub` del suo token, che non cambia). `user_id` (`ON DELETE CASCADE`,
  con un indice per la cancellazione), `email` (quella che il provider
  garantiva all'ultima entrata: con «Hide My Email» un indirizzo di
  Apple), `apple_refresh_token` (solo Apple, tenuto solo per revocare
  l'accesso a `DELETE /me`; `NULL` per Google, e per Apple quando lo
  scambio del codice non è riuscito), `created_at`. Un account può averne
  più d'una: Apple e Google con la stessa email aprono lo stesso.
- **`users` non cambia**: un account nato da Apple o Google ha un
  `password_hash` vero, l'Argon2id di 32 byte casuali buttati, così resta
  `NOT NULL` e «Forgot password» (TASK-300) funziona anche per lui; ha
  `email_confirmed` vero, perché il provider ha verificato l'email.
- **Stessa email, la sicurezza**: un'identità che si lega a un account con
  l'email non confermata gli cambia la password con una a caso e cancella
  le sue sessioni (`sign_in_providers.ProviderAccounts`). Del nome e della
  foto di Google non si tiene niente. Test in `test_sign_in_providers.py`.

Migrazione `0037_run_climb.sql` (TASK-324, ADR-0284; il numero è il primo
libero in `main` al merge: la 0036 è di TASK-322 A):

- **`ADD COLUMN IF NOT EXISTS`**: la stessa colonna è arrivata nei due
  repository con altri nomi mentre erano divergenti (`0034_run_climb` nel
  `main` di MUW, `0035_run_climb` in quello di `shaperoute`, TASK-325). Un
  database che ne ha applicata una ha la colonna e non la versione `0037`:
  la migrazione non fa niente e la registra. Test in
  `test_profile_totals.py`.

- `runs.climb_m` (`integer`, `>= 0`, facoltativa): i metri saliti, contati
  dall'API dalle altezze delle posizioni (`run_climb.py`). `NULL` per le
  corse salvate prima e per quelle senza altezze: i totali del profilo non
  le stimano. La traccia resta `LineStringM`: l'altezza non si tiene.
- Nessun indice nuovo: i totali del profilo (`profile_totals.py`) sommano
  le corse di un account con `runs_user_started_idx`; le foto di un
  profilo (`user_photos.py`) passano da `drawings` e `drawing_photos` come
  la griglia. Test in `test_profile_totals.py`.

Migrazione `0038_message_media.sql` (TASK-333 parte A, ADR-0289,
`API.md` «Gli allegati»; il numero è il primo libero in `main` al merge,
dato dal Coordinatore):

- `messages` ha tre colonne in più: `attachment` (`photo`, `video`,
  `drawing` o `NULL`), `drawing` (`jsonb`, il disegno intero, il corpo di
  un preferito) e `drawing_card` (`jsonb`, come la conversazione lo
  mostra: nomi, metri, sport, rotazione, al più 64 punti), tutte e due
  solo per un disegno. Il testo può essere vuoto solo con un allegato
  (`messages_text_check` rifatto).
- `message_media`: una riga per ogni foto o video caricato, con l'`id`
  casuale che è anche il nome del file in `data/media/messages/`
  (`<id>.jpg`, `.mp4` o `.mov`, la locandina `<id>.poster.jpg`). `owner_id`
  (`ON DELETE CASCADE`), `message_id` (unico, `ON DELETE CASCADE`: `NULL`
  finché non è mandato), `kind`, `media_type`, `bytes`, `width`, `height`
  (come si vede), `duration_ms` (solo i video), `poster_bytes`,
  `created_at`, `stored` (falso per un video scaduto: il file è andato).
  Due indici: i caricamenti di un account in un giorno, per i limiti, e
  quelli mai mandati, per il giro di ogni ora.
- **I file non sono nel database**, quindi nemmeno nelle copie di ogni
  notte: se il disco del server si rompe, i messaggi restano e i loro
  allegati dicono che non ci sono più. Cancellare un messaggio, una
  conversazione o un account toglie la riga subito, il file al giro di
  ogni ora (`message_media.MessageMedia.sweep`). Test in
  `test_message_media.py`.

Migrazione `0042_run_bests.sql` (TASK-368 parte A, ADR-0312, `API.md`
«Profile»; il numero è del Coordinatore, la `0040` era del nuoto):

- `run_bests`: i record di ogni corsa, una riga per sport e distanza che la
  corsa copre: `run_id` (`ON DELETE CASCADE`), `sport` (`running` o
  `cycling`), `distance` (il nome: `5k`, `half`, `marathon`, `160k`),
  `seconds` (`> 0`, in movimento). Chiave `(run_id, sport, distance)`.
- **Per corsa, non per account**: ogni corsa tiene i suoi tempi per tutti e
  due gli sport, qualunque fosse; il profilo prende il migliore fra le corse
  dello sport che hanno adesso (`runs.activity`). Così cambiare lo sport di
  una corsa pubblicandola non chiede di ricontare niente, e cancellarla
  porta via i suoi tempi lasciando il migliore dopo.
- Si scrivono nella transazione del salvataggio (`activities.save`), dal
  calcolo fatto prima di aprirla. Le corse salvate prima della `0042` non ne
  hanno finché non gira `python -m shaperoute_api.personal_bests_backfill`
  (una volta, col sì dell'utente; ripetuto non cambia niente).
- Nessun indice oltre la chiave: il profilo legge le corse di un account con
  `runs_user_started_idx` e i loro tempi per chiave. Con 1000 corse e 14 000
  righe la parte dei record costa circa 10 ms (TASK-368, PR). Test in
  `test_personal_bests.py`.

Migrazione `0040_swimming.sql` (TASK-323 parte B, ADR-0283; il numero è
quello che il Coordinatore teneva per il nuoto dal 2026-10-30. Entra dopo la
`0041`: il runner applica per nome quelle che mancano, quindi su ogni
database finisce applicata una volta sola):

- I vincoli dell'attività di `favorites` (`0010`), `runs` (`0014`) e
  `group_runs` (`0032`) prendono anche `'swimming'`: il nuoto in acque
  libere è un'attività dell'API, e un nuoto si tiene col cuore, si salva
  come corsa e si propone come corsa di gruppo. Gli stessi nomi
  (`*_activity_check`), tolti e rimessi; nessuna riga cambia.
- `drawn_routes.activity` (`0026`) non ha un elenco, solo la lunghezza: non
  cambia. I giri e le curve di un nuoto stanno nel corpo del risultato
  (`RouteResult.laps`, `.turns`), dove già sta il resto del percorso.

Migrazione `0043_walking.sql` (TASK-371 parte A, ADR-0315; numero del
Coordinatore, la `0042` è di TASK-368 A):

- Gli stessi tre vincoli (`favorites`, `runs`, `group_runs`) prendono anche
  `'walking'`: una camminata si tiene col cuore, si salva e si propone come
  corsa di gruppo come camminata, anche se il motore la disegna come una
  corsa. Nessuna riga cambia.

Migrazione `0044_record_only.sql` (TASK-375 parte A, ADR-0319; il numero
dal Coordinatore, uno solo per lo sci alpino e quello di fondo):

- Il vincolo `runs_activity_check` prende anche `'skiing'` e
  `'xc_skiing'`: una giornata sulla neve si salva come corsa. La
  migrazione **rilegge** il vincolo che trova (`pg_get_constraintdef`) e lo
  riscrive con i due nomi in più, invece di ripetere l'elenco: le attività
  aggiunte prima (la `0043` della camminata, TASK-371) restano. Lo riscrive come elenco di nomi fra
  apici, come gli altri, così la prossima lo rilegge allo stesso modo.
- `favorites` e `group_runs` no: tengono un percorso da rifare, e queste
  attività non ne hanno.
- Nessuna riga cambia. Test in `test_record_only.py`.

Migrazione `0045_notification_list.sql` (TASK-367 parte C1, ADR-0311, `API.md`
«The bell»; il numero è del Coordinatore: la `0043` è della camminata, la
`0044` di «Record only»):

- `notifications`: le righe della campanella. Una per ogni evento che
  `push.py` lascia passare (non il proprio, salvo i suoi tipi, una volta al
  giorno), **qualunque** sia l'interruttore delle push: la lista si legge
  nell'app, non si manda. Non i messaggi privati, che hanno la loro scheda.
  `id`, `recipient_id` e `actor_id` (`ON DELETE CASCADE` su `users`),
  `kind` (quello della push), `drawing_id` e `comment_id` (`CASCADE` su
  `drawings` e `comments`), `same` (cosa distingue due eventi dello stesso
  tipo fra le stesse persone: il disegno, il commento, la sfida, la corsa di
  gruppo, il concorso, il numero), `extra` (`jsonb`: il resto dell'evento
  per il testo e per cosa apre), `at`, `read_at` (vuota finché non è letta).
- `UNIQUE (recipient_id, actor_id, kind, same)`: lo stesso evento di nuovo
  (una reazione cambiata, una corsa di gruppo cambiata due volte) prende il
  posto di quello prima, non letto e in cima.
- **Nessun testo**: si scrive quando la lista si legge, nella lingua
  dell'account, e quello che non è più vero resta fuori (come l'email delle
  notizie). Le righe vanno via dopo `KEPT_DAYS` (90 giorni, approvati
  dall'utente con la frase della privacy), con l'account, con chi ha agito, con il
  disegno o il commento.
- Indici: `(recipient_id, id DESC)` per la lista, `at` per le righe
  vecchie, `actor_id`, `drawing_id` e `comment_id` per le cancellazioni.
  Test in `test_notification_list.py`.

Migrazione `0046_style_posts.sql` (TASK-384 parte A, ADR-0326, `API.md`
«Style», `STYLE.md`; il numero è del Coordinatore):

- **`style_posts`**: i post di MuW Style, caricati con `style_import.py`
  solo dopo il sì dell'utente. `id` (`MS-001`…), `theme` (`running`,
  `trail`, `bike`, `gym`, `athleisure`), `gender` (`women`, `men`), `title`
  (`jsonb`, le cinque lingue), `image` (il nome del file sotto
  `data/media/style`: la foto **non** è nel database né nelle copie),
  `image_tool` (cosa l'ha generata), `publish_at` (da quando si vede),
  `hidden_at` (nascosto: un post non si cancella, così i conteggi restano),
  `created_at`. Indice `(publish_at DESC, id DESC)` sui non nascosti.
- **`post_product_tags`**: i puntini. `id`, `post_id` (`ON DELETE CASCADE`),
  `x` e `y` (0–1 dall'alto a sinistra), `item`, `brand`, `product_name`,
  `price_eur` e `price_seen_at` (il prezzo e quando è stato letto),
  `retailer` (`zalando`, `amazon`, `decathlon`), `url` (la pagina del
  negozio, mai il link affiliato: quello si fa a ogni «Shop»),
  `checked_at` (l'ultimo controllo del link, per il controllo giornaliero
  che arriva col feed di Awin), `active` (falso per un prodotto finito: il
  puntino sparisce, e un post senza puntini attivi non si vede).
- **`product_tag_clicks`**: `(tag_id, day)` chiave, `opens` e `shops`. Solo
  numeri per puntino e per giorno: **nessun account, nessun indirizzo,
  nessun telefono** (ADR-0326 punto 3; `test_style_posts.py`,
  `test_nothing_personal_is_kept`, lo controlla sulle colonne).
- Nessuna riga di prima cambia, e `drawings` e `GET /feed` non si toccano.
  Test in `test_style_posts.py` e `test_style_import.py`.

Migrazione `0047_gym.sql` (TASK-385 parte A, ADR-0327, `API.md` «Gym»; il
numero è del Coordinatore):

- **`runs`**: `gym` entra nel CHECK delle attività (letto e allargato, come
  la 0044); `track` diventa facoltativa, ma solo per `gym`
  (`runs_track_check`: `track IS NOT NULL OR activity = 'gym'`). Le corse
  di prima restano come sono.
- **`drawings`**: una colonna `trackless` (falsa di base), che l'API mette
  vera quando pubblica una corsa senza traccia. Il CHECK di 0014 (un
  disegno visibile ha una traccia) diventa `drawings_track_check`:
  `visibility = 'only_me' OR track IS NOT NULL OR trackless`; e
  `drawings_trackless_check` vieta un disegno `trackless` con una traccia.
  `preview` resta nulla per questi.
- **`gym_sessions`**: una riga per allenamento, chiave la sua corsa (`ON
  DELETE CASCADE`): `show_exercises`, `rests` (quanti recuperi) e `rest_s`
  (i loro secondi sommati); ogni recupero resta sul telefono.
- **`gym_sets`**: le serie in ordine, `(run_id, n)` chiave (`ON DELETE
  CASCADE`): `exercise` (la chiave del catalogo) **o** `name` (scritto a
  mano), `kind` (`load`, `bodyweight`, `timed`, `cardio`), `reps`,
  `load_kg`, `duration_s`, `distance_m`, `speed_kmh`, `incline_pct`,
  `level`, `floors`, `at_s` (quando è stata segnata, dall'inizio) e `live`
  (durante l'allenamento o aggiunta dopo). I campi di ogni tipo li
  controlla `gym_sessions.py`; il database tiene solo i limiti larghi.
- Nessuna posizione: un allenamento in palestra non ha luoghi né distanza
  (`distance_m` 0, `place` nullo). Test in `test_gym.py`.

Migrazione `0058_gym_plans.sql` (TASK-411 parte C, ADR-0341):

- **`gym_plans`**: le schede di un account, chiave `(user_id, key)` con la
  chiave scelta dal telefono (`ON DELETE CASCADE` sull'account): `name`
  1–40, `days` (sette bit, il bit 0 lunedì), `items` (JSONB, gli esercizi
  in ordine con `sets` e i valori obiettivo; li controlla `gym_plans.py`),
  `position`, `updated_at` (l'ultima modifica sul telefono: una più vecchia
  non la sostituisce) e `created_at` (quando è arrivata all'API: i giorni
  saltati contano da lì). Test in `test_gym_plans.py`.
- **`gym_sessions.plan_key`**: la chiave della scheda seguita, nullable;
  una chiave e non un riferimento, l'allenamento può arrivare prima della
  scheda e una scheda eliminata lo lascia com'era.

Migrazione `0066_gym_plan_weeks.sql` (TASK-433, le schede guidate):

- **`gym_plans.program`**: JSONB nullable, le settimane di una scheda fatta
  con la guida (obiettivo, primo giorno, ciclo, modo, allenamenti della
  prima settimana, settimane scritte a mano; li controlla `gym_plans.py`);
  null per una scheda di un allenamento sui suoi giorni, come prima. Con un
  `program`, `days` tiene i giorni dei suoi allenamenti e `items` è vuoto.

Migrazione `0048_run_ski_names.sql` (TASK-375 parte D2, ADR-0319, `API.md`
«Ski names»; il numero è del Coordinatore. La `0047` è della palestra, e
questa non ne ha bisogno):

- **`runs.ski_names`** (`jsonb`, facoltativa, un oggetto): gli impianti presi e
  le piste fatte in una giornata di sci, in questa forma: `{"lifts": [...],
  "pistes": [...]}`. Ogni voce è `{"name", "type", "times"}`, nell'ordine
  della giornata.
- **Quando si scrive:** l'API la scrive una volta, quando la giornata si
  salva, dai riquadri dello sci della cache (`ski_names.py`). Le giornate
  già salvate restano come sono anche con riquadri nuovi.
- **Senza nome:** gli impianti senza nome non ci sono, come ha scelto
  l'utente.
- **Valori vuoti:** `NULL` per ogni altra attività e per una giornata
  salvata da un server senza i riquadri. Due elenchi vuoti per una
  giornata in cui non si è trovato niente.
- Nessuna riga di prima cambia, e nessun backfill: prima di questa nessuna
  giornata di sci si poteva salvare. Test in `test_ski_names_api.py`.

Migrazione `0049_vo2max.sql` (TASK-397 parte A, ADR-0332 e la sua
precisazione, `API.md` «VO₂ max»; il numero è del Coordinatore):

- **`vo2max`**, una riga per account che ha risposto a «Show your VO₂
  max?»: `user_id` (chiave, `ON DELETE CASCADE` su `users`), `show` (il sì
  del titolare, `false` finché non lo dà), `value` (ml/kg/min, fra 10 e 90),
  `source` (`apple_health` o `health_connect`) e `measured_on` (il giorno,
  mai l'ora).
- **Il valore viene da Salute e solo col sì**: `value`, `source` e
  `measured_on` sono tutti e tre `NULL` o tutti e tre presenti, e `show`
  spento vuole `value` `NULL` (`CHECK`). Spegnere il sì lo cancella nella
  stessa scrittura; un valore nuovo prende il posto del vecchio, nessuna
  cronologia.
- **La stima non si tiene**: si calcola a ogni lettura dai `run_bests`
  degli ultimi 365 giorni (`vo2max_estimate.py`), così non c'è niente da
  rimettere in pari quando un record cambia o una corsa si cancella.
- Nessun indice oltre la chiave; nessuna riga di prima cambia, nessun
  backfill. Test in `test_vo2max.py`.

Migrazione `0050_outfit_tags.sql` (TASK-394 parte A, ADR-0333, `API.md`
«Outfit tags»; il numero è del Coordinatore). Tabelle sue, fuori da quelle
di Style (`0046`): un post di MuW e uno di un iscritto hanno regole
diverse.

- **`drawing_outfit_tags`**: i capi su una foto. `id` (`uuid`),
  `drawing_id` e `n` con la chiave esterna su `drawing_photos` (`ON DELETE
  CASCADE`: **il capo segue la foto**, e se ne va con lei, con il disegno
  tornato `only_me` che toglie le foto dal server, con la corsa e con
  l'account), `position` (0–4, l'ordine mandato), `x` e `y` (0–1),
  `item` (la lista fissa), `brand` (1–40), `product_name` (1–80,
  facoltativo), `url` (`https://`, al più 1000, già pulito) e `store` (il
  nome che «Shop on» dice), tutti e due presenti o tutti e due `NULL`,
  `hidden_at` (nascosto da una segnalazione: lo vede solo il
  proprietario), `created_at`. Indice `(drawing_id, n, position)`.
- **Il trigger `drawing_photo_replaced`**: quando il JPEG di una foto
  cambia nello stesso posto (`UPDATE OF jpeg`, con `OLD.jpeg IS DISTINCT
  FROM NEW.jpeg`), i capi di quel posto si cancellano: è un'altra foto. La
  stessa foto rimandata dall'app li tiene. Un trigger perché
  `drawing_photos.py` non cambi.
- **`outfit_tag_clicks`**: `(tag_id, day)` chiave, `opens` e `shops`, `ON
  DELETE CASCADE` sul capo. Solo numeri per capo e per giorno: **nessun
  account, nessun indirizzo, nessun telefono** (`test_outfit_tags.py`,
  `test_nothing_personal_is_kept`, lo controlla sulle colonne).
- **`outfit_blocked_domains`**: l'elenco di MuW, `domain` chiave (minuscolo,
  ASCII), `note`, `created_at`. Un dominio blocca anche gli host sotto di
  lui. Si scrive a mano sul server, dopo una segnalazione.
- **`reports`**: `outfit_tag` entra nel CHECK dei tipi
  (`reports_kind_check`, letto dalla `0033` e allargato).
- Nessuna riga di prima cambia, nessun backfill. Test in
  `test_outfit_tags.py`.

Migrazione `0053_pool_swims.sql` (TASK-400 parte A, ADR-0334, `API.md`
«Pool swim»; il numero è del Coordinatore, la `0052` è di TASK-378 A):

- **`runs`**: `runs_track_check` diventa `track IS NOT NULL OR activity IN
  ('gym', 'swimming')`: un nuoto in piscina va senza traccia. Il nuoto in
  acque libere ha la traccia come prima; `pool_swims` dice quale è quale.
- **`pool_swims`**: una riga per nuoto in piscina, chiave la sua corsa (`ON
  DELETE CASCADE`): `pool_length_m` (`numeric(5, 2)`, da 10 a 100) e
  `lengths` (da 1 a 1000). `runs.distance_m` è il loro prodotto, al metro.
- Nessuna posizione, nessuna riga di prima cambia, nessun backfill. Test in
  `test_pool_swims.py`.

Migrazione `0063_live_shares.sql` (TASK-424 parte A1, ADR-0352, `API.md`
«Live shares»; numero in bozza del Coordinatore, quello vero il primo
libero al merge):

- **`live_shares`**: una riga per link. `id` (uuid casuale), `user_id`
  (`CASCADE` su `users`), `token_hash` (SHA-256 del token, 32 byte,
  unico: il token non si tiene), `activity`, `pool_length_m` (solo per la
  piscina), `created_at`, `expires_at`, `finished_at`, `stopped_at`,
  `paused`, `stats` (`jsonb`, gli ultimi numeri), `updated_at`.
- **`live_share_points`**: i punti del link, esatti (`lat`, `lon`, `at`
  l'ora del telefono; `received_at` dalla 0121, quella del server),
  `CASCADE` sul link; `id` è il `seq` che la pagina chiede.
- **Si cancellano presto**: punti e `stats` allo stop subito, alla
  scadenza dal giro di pulizia (5 minuti); la riga vuota un giorno dopo.
  Fuori dalle copie notturne (`backup.sh`, `--exclude-table-data`). Test
  in `test_live_shares.py`.

Migrazione `0073_live_audiences.sql` (TASK-468 parte A1a, ADR-0381, `API.md`
«Live shares», «In chat e nel Feed»; il numero è del Coordinatore, dopo
la `0072` di TASK-467 B1):

- **`live_shares`**: `token_hash` diventa facoltativo (una live solo in
  chat o nel Feed non ha link finché non lo si chiede; resta unico);
  `audience_feed` (`none`/`followers`/`everyone`, default `none`: i link
  di prima restano com'erano); `heart_visible` (default `false`).
- **`live_share_recipients`**: a chi la live è stata mandata in chat
  (`share_id`, `user_id`, `sent_at`), chiave sulla coppia; `CASCADE` sulla
  live e sull'account, quindi va via con la riga vuota della live, un
  giorno dopo la fine. Nessuna posizione. Test in `test_live_shares.py`.

Migrazione `0075_planned_lives.sql` (TASK-468 parte A2a, ADR-0381, `API.md`
«Le live programmate e la fila «Live» del Feed»; il numero è del
Coordinatore, dopo la `0074` di TASK-455 A):

- **`planned_lives`**: una live programmata. `owner_id` (`CASCADE` su
  `users`), `activity`, `title` (1–60), `starts_at`, `audience_feed`
  (`followers`/`everyone`), `heart_visible`, `created_at`, `updated_at`,
  `post_id` (il post che è diventata, `SET NULL` su `drawings`). Indice
  `(owner_id, starts_at, id)` per la fila e il profilo.
- **`planned_live_reminders`**: «Remind me» (`planned_live_id`, `user_id`,
  `created_at`), chiave sulla coppia; `CASCADE` sulla live e sull'account.
- **`live_shares.planned_live_id`**: la live programmata che la
  condivisione ha fatto partire (`SET NULL`). Il legame va dalla
  condivisione alla programmata e non al contrario: i dati di
  `live_shares` restano fuori dalle copie notturne, e una chiave da una
  tabella copiata a una lasciata fuori ne romperebbe il ripristino.
  Indici: `live_shares_planned` e `live_shares_in_feed` (`user_id,
  created_at` delle live con `audience_feed` diverso da `none`).
- **Le copie notturne**: `planned_lives` e `planned_live_reminders`
  restano nelle copie, come le corse di gruppo: niente posizioni, e
  nessuna chiave verso tabelle lasciate fuori. Test in
  `test_planned_lives.py`.

Migrazione `0113_live_map.sql` (TASK-592 parte A, ADR-0456, `API.md` «La
mappa Live»; il numero è del Coordinatore):

- **`live_map_prefs`**: chi può vedere l'account sulla mappa Live. Una
  riga per persona (`user_id`, chiave, `CASCADE` su `users`): `audience`
  (`nobody`/`followers`/`everyone`, default `nobody`; nessuna riga vale
  `nobody`), `adult_confirmed_at` (quando ha detto «ho almeno 18 anni»;
  l'età non si verifica), `updated_at`. Un `CHECK` rifiuta `everyone`
  senza la conferma. Nessuna posizione. È nella copia dei dati
  dell'account (`data_copy.USER_COLUMNS`).
- **`live_map_shares`**: le live che stanno sulla mappa (`share_id`,
  chiave, `CASCADE` su `live_shares`; `added_at`; `made_for_map`, dalla
  0138). Nessuna posizione: la
  mappa legge `live_share_points`. Va via con la live, quindi con
  l'account.
- **Cancellare l'account**: le due tabelle vanno via per `CASCADE`
  (`live_map_prefs` da `users`, `live_map_shares` da `live_shares`); test
  in `test_live_map.py`.
- **Le copie notturne**: i dati di `live_map_shares` restano fuori
  (`deploy/backup.sh`, `--exclude-table-data`), come quelli di
  `live_shares` a cui puntano: una copia che li tenesse senza la live non
  si ripristinerebbe. `live_map_prefs` resta nelle copie.

Migrazione `0140_safety_contact_removed.sql` (TASK-597 parte A5, ADR-0463):
solo colonne nuove. `safety_contacts.removed_at`: chi ha detto no compare a chi
l'ha chiesto come «in attesa», così il rifiuto non si deduce; se il
proprietario lo toglie, la riga resta ma non si vede più (né nella lista,
né nella copia dei dati, `data_copy.UNSEEN`), e riaggiungerlo non chiede
di nuovo: torna con un `id` nuovo, come chiunque altro. Un `CHECK` la
ammette solo con `declined_at`: il codice di prima nasconde già chi ha
rifiutato, quindi tornando indietro nessun tolto ricompare. Ogni altro contatto tolto si cancella. `accepted_at` e
`declined_at` insieme: ha accettato e poi ha smesso (`state: "left"`).
`safety_checkin_contacts.bell_at`: l'avviso è cominciato per questa
persona, con la sua riga nel campanello (una sola, qualunque sia il
numero dei tentativi); `ok_told_at`: «… sta bene» è partito per questo
contatto (push o lettera), e il giro riprova solo per gli altri. Nessuna
delle due va nella copia dei dati (`data_copy.SECRET_COLUMNS`): restano
vuote per chi ha bloccato, e a chi è uscito non lo si dice.

Migrazione `0123_safety_consents.sql` (TASK-597 parte A4, ADR-0463; il
numero è del Coordinatore): solo aggiunte. `safety_contacts.accepted_at`
(il contatto ha detto sì: in app o dal link dell'email; finché è vuota
non si sceglie e non si avvisa) e `declined_at` (una persona ha detto no:
la riga resta, così non si chiede di nuovo); indice parziale `safety_contacts_pending` sulle richieste da
rispondere. `safety_checkins.ok_by` (`ok` o `arrived`: il testo ai
contatti) e `ok_tried_at` (l'ultimo tentativo di «sta bene» per email, per
spargerli in un'ora).

Migrazione `0122_safety_checkins_a3.sql` (TASK-597 parte A3, ADR-0463;
il numero è del Coordinatore): solo aggiunte a `safety_checkins`.
`ask_tries` (`smallint`, 0): le volte che «Tutto ok?» non è partito;
`alert_last_at`: l'ora dell'ultimo punto all'avviso, tenuta dal primo
tentativo; `ok_mailed_at`: «… sta bene» per email partito (lo manda il
giro). Indice parziale `safety_checkins_ok_to_mail` per quelle ancora da
mandare. La copia dei dati porta le righe di `safety_checkin_contacts`
dei controlli di chi la chiede (`data_copy.EXTRA`).

Migrazione `0115_safety_checkins.sql` (TASK-597 parte A1, ADR-0463,
`API.md` «Il controllo di sicurezza»; il numero è del Coordinatore):

- **`safety_contacts`**: i contatti di sicurezza che un account tiene
  (`id` uuid; `owner_id`, `CASCADE` su `users`): o una persona di MuW
  (`contact_user_id`, `CASCADE` su `users`) o un indirizzo email scritto a
  mano (`email`), mai i due insieme né se stesso (`CHECK`). Uno per
  persona e uno per indirizzo (in minuscolo) per account; al più 10 (il
  limite lo tiene il server). Nella copia dei dati di chi li tiene
  (`data_copy.USER_COLUMNS`). Indici: `safety_contacts_owner`, i due
  unici, `safety_contacts_contact` (la chiave verso `users`, ADR-0450).
- **`safety_checkins`**: un controllo per live al più (`share_id`,
  chiave, `CASCADE` su `live_shares`): `back_by`, `utc_offset_min` (le
  ore dei testi), `language` (le email), `state`
  (`armed`/`asking`/`alerted`/`ok`/`ended`), `reason` (`late`/`still`),
  `quiet_from` (da quando si conta la quiete: l'inizio, poi ogni «Sto
  bene»), `still_since`, `asked_at`, `alerted_at`, `ok_at`,
  `alert_token_hash` (l'SHA-256 del link dei contatti, unico; il token
  non si tiene), `share_expires_at` (la fine della live al momento
  dell'avviso, solo da leggere: dalla parte A3b l'avviso non la sposta più,
  le 24 ore dei contatti si contano da `alerted_at` finché `closed_at` è
  vuoto), `alert_chat_at`,
  `alert_mailed_at` e `alert_sent_at` (la chat, la lettera, l'avviso
  tutto: finché manca, il giro lo rimanda), `alert_tries` (al più 10
  invii), `closed_at` (il link dei contatti chiuso), `armed_at`,
  `updated_at`. Nessuna posizione: il giro legge `live_share_points`.
  Indice parziale `safety_checkins_watched` sugli stati che il giro
  guarda (`armed`, `asking`, `alerted`). Nella copia dei dati
  `alert_token_hash` non va mai (`data_copy.SECRET_COLUMNS`).
- **`safety_checkin_contacts`**: i contatti di un controllo, copiati
  quando si arma (`share_id`, `n` da 1 a 3; `contact_user_id` o
  `email`): un contatto tolto dopo è avvisato lo stesso per l'attività in
  corso. `recipient_added`: l'avviso gli ha dato la live
  (`live_share_recipients`), e chiudere il link gliela toglie; `told_at`:
  la push dell'avviso è partita per lui (torna vuota se la ricevuta di
  Expo dice che i suoi telefoni non ci sono più). Va via col
  controllo.
- **`email_stops`**: gli indirizzi che non vogliono più queste email,
  come SHA-256 dell'indirizzo in minuscolo (`email_hash`, chiave;
  `stopped_at`). L'indirizzo non si tiene. Lo scrive la parte A2.
- **`safety_notices`**: le email «ti ha aggiunto» che un account ha
  causato (`owner_id`, `CASCADE`; `sent_at`), per il limite al giorno; il
  giro cancella quelle più vecchie di un giorno. Le scrive la parte A2.
- **Cancellare l'account**: tutto va via per `CASCADE` (i contatti da
  `users` in tutti e due i versi, i controlli dalla live).
- **Le copie notturne**: i dati di `safety_checkins` e
  `safety_checkin_contacts` restano fuori (`deploy/backup.sh`), come
  quelli di `live_shares` a cui puntano. `safety_contacts`,
  `email_stops` e `safety_notices` restano nelle copie.

Migrazione `0117_live_cheers.sql` (TASK-592 parte B, ADR-0456, `API.md`
«Il tifo dal vivo»; il numero è del Coordinatore):

- **`live_cheers`**: un tifo. `id` (chiave), `share_id` (la live a cui è
  arrivato, **senza chiave esterna**: la riga della live va via un giorno
  dopo la fine, il tifo resta 7 giorni per il «grazie»), `to_user_id` e
  `from_user_id` (`CASCADE` su `users`; un `CHECK` li vuole diversi),
  `cheer` (`bravo`/`go`/`clap`/`fire`), `created_at`, `alerted_at`
  (quando il telefono di chi fa sport ne è stato avvisato, da solo o
  sommato ad altri; `NULL` se era muto o aspetta), `thanked_at`. Mai un
  testo, mai una posizione. Indici su `(share_id, created_at)`,
  `to_user_id`, `from_user_id`, `created_at`.
- **`live_cheer_mutes`**: «Mute cheers» di un'attività (`share_id`, chiave,
  `CASCADE` su `live_shares`; `muted_at`).
- **`live_cheer_prefs`**: l'interruttore di «Settings» (`user_id`, chiave,
  `CASCADE` su `users`; `muted`, `updated_at`). Nessuna riga vale «non
  muto».
- **Sette giorni**: `live_cheers` più vecchi di 7 giorni si cancellano
  (`live_cheers.py`, al più ogni 10 minuti, alla prima richiesta che
  arriva al modulo); nessuna lettura li usa più già prima.
- **Cancellare l'account**: i tifi mandati e ricevuti e la scelta vanno via
  per `CASCADE` da `users`, il muto da `live_shares`; test in
  `test_live_cheers.py`.
- **La copia dei dati** (`data_copy.USER_COLUMNS`): i tifi mandati e
  ricevuti negli ultimi 7 giorni e `live_cheer_prefs` sono dell'account.
- **Le copie notturne**: i dati di `live_cheers` e di `live_cheer_mutes`
  restano fuori (`deploy/backup.sh`): le copie si tengono più dei 7 giorni
  promessi, e il muto punta a una live che nelle copie non c'è.
  `live_cheer_prefs` resta nelle copie.

Migrazione `0118_live_bells.sql` (TASK-592 parte C, ADR-0456, `API.md`
«La campanella «è partito»»; il numero è del Coordinatore):

- **`live_bells`**: una campanella. `user_id` (chi l'ha accesa) e
  `of_user_id` (su chi), chiave i due insieme, `CASCADE` su `users`, un
  `CHECK` li vuole diversi; `created_at`; `told_at`, l'ultima volta che
  `user_id` è stato avvisato che `of_user_id` è partito (`NULL` mai): non
  di nuovo per un giorno. Mai una posizione, mai un luogo. Indice su
  `of_user_id`.
- **Nessuna riga vale «spenta»**. Una riga rimasta dopo la fine del follow
  non conta e `live_bells.py` la cancella (al più ogni 10 minuti).
- **Cancellare l'account**: le campanelle accese da lui e quelle accese su
  di lui vanno via per `CASCADE` da `users`.
- **La copia dei dati** (`data_copy.USER_COLUMNS`): le campanelle che
  l'account ha acceso sono sue (`user_id`); quelle che altri hanno acceso
  su di lui no (`of_user_id` è «l'altro»).
- **Le copie notturne**: `live_bells` resta nelle copie, è una preferenza.

Migrazione `0121_live_share_points_arrival.sql` (TASK-592, condizioni
di `LIVE_MAP_ON` N1 e S4b, ADR-0456, `API.md` «La mappa Live»; il numero
è del Coordinatore). Solo aggiunte:

- **`live_share_points.received_at`**: quando il punto è arrivato al
  server (l'ora del server all'aggiornamento che lo portava). Lo scrive
  solo il server (`live_shares.py`), mai dal corpo della richiesta. I punti
  già presenti prendono l'ora della migrazione (le loro live sono finite);
  il default non volatile resta nel catalogo: la tabella non si riscrive.
- **Indice `(share_id, at, id)`**: le quattro ricerche a ritroso della
  mappa (`live_map._look`) prendono il punto più recente per l'ora del
  telefono fino a una soglia, un passo d'indice ciascuna invece di
  scorrere i punti dal più nuovo. Sul server: contare le righe prima di
  crearlo (la migrazione gira in transazione, niente `CONCURRENTLY`).

Migrazione `0114_gallery.sql` (TASK-596 parte A, ADR-0462, `API.md`
«Gallery»; il numero è del Coordinatore):

- **`users.gallery_since`** (`timestamptz`, vuota): quando l'account ha
  acceso «Public gallery» confermando «I'm 18 or older»; vuota, spento.
  Spento per tutti all'inizio, anche gli account di prima (scelta
  dell'utente del 2026-12-08). Riacceso resta la data della prima volta;
  spento torna vuota.
- **`drawings.gallery_out`** (`boolean NOT NULL DEFAULT false`): il
  proprietario ha tolto quel disegno («Remove from gallery»), qualunque
  cosa dica l'interruttore.
- **`drawings.gallery_review`** (`text`, vuota, `CHECK` fra `waiting`,
  `shown`, `kept_out`): una parola, una foto o un disegno a mano entra solo
  dopo il sì di chi gestisce MuW (parte B lo chiede per email); una forma
  del catalogo non ne ha bisogno.
- **Chi entra** è una condizione sola, `gallery.GALLERY_SQL`, chiesta a
  ogni giro della galleria; il proprietario lo chiede con `GET
  /drawings/{id}/gallery` (`GALLERY_STATE_SQL`). Nessuna riga in più:
  niente da tenere allineato.
- Tre `ADD COLUMN` con un default costante o vuoto: solo il catalogo,
  nessuna riga riscritta, nessun indice (la galleria legge ogni 5 minuti,
  la parte B misura se ne serve uno).
- **Cancellare l'account**: le colonne vanno via con le righe di `users` e
  di `drawings`; **la copia dei dati** le porta da sola (colonne proprie
  dell'account, non chiavi verso `users`: nessuna riga in
  `data_copy.USER_COLUMNS`). Test in `test_gallery.py` e
  `test_data_copy.py`.

Migrazione `0116_group_shapes.sql` (TASK-602 parte A, ADR-0468, `API.md`
«Group shapes — le forme di gruppo»; il numero è del Coordinatore):

- **`group_shapes`**: una forma di un gruppo. `id` (uuid casuale),
  `group_id` (`CASCADE` su `groups`), `created_by` (`SET NULL` su
  `users`: la forma resta senza nome), `title` (1–60). Il percorso come lo
  tiene un Preferito: `activity`, `city`, `shape`, `word`, `style`,
  `distance_m`, `route_m`, `similarity`, `line` (`LineString` WGS84),
  `on_foot` (`jsonb`, oggi sempre `[]`), `rotation_deg`. Poi `pieces`
  (2–20), `starts_at`, `ends_at` (dopo `starts_at`), `cancelled_at`,
  `done_at` (l'ultimo pezzo fatto) ed `ending_told_at` (quando è partito
  «1 day left», una volta sola). Indici: `(group_id, starts_at DESC)` per
  la lista del gruppo, `created_by`, e `ends_at` delle forme ancora aperte
  per l'orologio. «Una forma in corso per gruppo» non è un indice (la
  scadenza non può stare in una condizione): si controlla con la riga del
  gruppo bloccata.
- **`group_shape_pieces`**: un pezzo, chiave `(shape_id, n)` con `n`
  1–20, `CASCADE` sulla forma. `holder_id` e `held_at` (chi lo tiene),
  `done_by`, `done_run_id` (`SET NULL` su `runs`), `covered` (0–1) e
  `done_at`. Il tratto del pezzo non si salva: lo taglia
  `group_shape_rules.pieces_of` da `line` e `pieces`. Indici unici: un
  pezzo tenuto e non fatto per persona in ogni forma, una corsa per un
  solo pezzo di una forma. Indici sulle tre chiavi verso `users` e `runs`.
  Chi esce dal gruppo non tiene più niente: si legge così, nessuna riga
  cambia.
- **Cancellare l'account**: `created_by`, `holder_id` e `done_by`
  diventano `NULL` (il pezzo fatto resta fatto, senza nome),
  `done_run_id` pure quando va via la corsa. Le tre colonne sono nella
  copia dei dati dell'account (`data_copy.USER_COLUMNS`). Cancellare il
  gruppo cancella forme e pezzi. Test in `test_group_shapes.py`.
- **Le copie notturne**: le due tabelle restano nelle copie, come le corse
  di gruppo: la linea è un percorso pianificato, non una posizione di
  qualcuno, e `runs` a cui punta `done_run_id` è anch'essa nelle copie.

Migrazione `0054_ski_resorts.sql` (TASK-406 parte A, ADR-0338, `API.md`
«Ski resorts»; il numero è del Coordinatore):

- **`ski_resorts`**: una riga per stazione sciistica.
  - **Identità:** `id` (chiave, l'id di OpenSkiData, stabile da un import
    all'altro), `name` (1–120), `country` (ISO a due lettere o `NULL`),
    `region`.
  - **Dove:** `center` (`geography(Point)`, indice GIST per le più vicine)
    e il riquadro `south`, `west`, `north`, `east`.
  - **Numeri:** `lifts`, `piste_km` e `piste_km_by_difficulty` (`jsonb`,
    un oggetto), `min_elevation_m`, `max_elevation_m`.
  - **Altro:** `website` (`http(s)://`, al più 300) e `updated_at`.
- **Chi la scrive:** solo l'import (`resort_import.py`), che rimpiazza
  ogni riga per `id`. Con `--clean` toglie anche le stazioni che il file
  non ha più.
- **Nessun dato degli utenti**: le stesse righe per tutti. Nessuna riga di
  prima cambia, nessun backfill. Test in `test_ski_resorts_api.py` e
  `test_resort_import.py`.

Migrazione `0099_resort_search_icons.sql` (TASK-549 parte C, ADR-0433,
`API.md` «Ski resorts»; il numero è del Coordinatore):

- **`ski_resorts.name_folded`** (testo, al più 240, `''` di partenza): il
  nome come lo legge la ricerca, senza accenti, minuscolo, i segni come
  spazi («Val d'Isère» → «val d isere»). Lo scrive l'import; finché non si
  rifà, è `''` e la ricerca legge `name` come prima.
- **L'icona del sito della stazione**: `icon` (`bytea`, 1–65.536 byte),
  `icon_type` (`image/png`, `image/jpeg` o `image/x-icon`; c'è se e solo
  se c'è `icon`), `icon_at` (l'ultima volta che il comando ha provato,
  trovata o no) e `icon_off` (tolta per quella stazione, `false` di
  partenza).
- **Chi le scrive:** `name_folded` l'import; `icon`, `icon_type` e
  `icon_at` solo il comando a mano `python -m shaperoute_api.resort_icons`,
  mai l'API; `icon_off` lo stesso comando con `--off` / `--on`. L'import
  non tocca le icone né `icon_off`.
- **Nessun dato degli utenti**: le stesse righe per tutti. Nessuna riga di
  prima cambia, nessun backfill. Test in `test_ski_resorts_api.py`,
  `test_resort_import.py` e `test_resort_icons.py`.

Migrazione `0100_stretch_routines.sql` (TASK-466 parte EA, «ADR-0378,
aggiunta C ed E», `API.md` «Stretching routines» e «Routine posts»; numero
del Coordinatore). **Le routine di stretching dell'utente e i loro post**:

- **`stretch_routines`**: chiave `(user_id, key)`, `user_id` su `users`
  `ON DELETE CASCADE`; `key` (`^[a-z0-9]{8,40}$`), `name` (1–40), `items`
  (`jsonb`, un array di `{ exercise, seconds }` controllato da
  `stretch_routines.py`, come il limite di 20 per account), `position`
  (0–100), `updated_at`, `created_at`.
- **`drawings.stretch_routine`** (`jsonb`, facoltativa): la copia della
  routine di un post. `drawings_stretch_routine_post_check` la vuole solo
  su un disegno senza corsa, senza notte e senza scheda, già pubblicato.
  La colonna non ha default e il vincolo è `NOT VALID`, quindi la
  migrazione non riscrive né legge la tabella: 0,621 s su 500 000 disegni
  (misura in `out/TASK-466/ea/`). Nessun backfill.

Migrazione `0103_ski_day_notes.sql` (TASK-549 parte G, ADR-0433,
`API.md` «Voto e après-ski condivisi»; il numero è del Coordinatore, la
`0102` è della TASK-552 B):

- **`runs.ski_rating`** (`smallint`, da 1 a 5) e **`runs.ski_apres`**
  (`boolean`): il voto e l'après-ski di una giornata di sci, solo quando chi
  scia li condivide. Tutti e due `NULL` è una giornata non condivisa.
- **Chi li scrive:** `PUT /me/activities/{key}/ski-notes`; `DELETE` li
  rimette a `NULL`. Li legge solo `GET /me/ski-evenings-board`, come somme.
- **Il vincolo** `runs_ski_rating_check` è `NOT VALID`: le colonne non
  hanno default e il vincolo non legge la tabella, quindi la migrazione
  tocca solo il catalogo (misurata su 200.000 giornate: 0,33 s, la tabella
  non è riscritta; `out/TASK-549/g1/`). Ogni riga di prima ha le colonne
  `NULL`, che il vincolo ammette.
- **Nessuna riga di prima cambia, nessun backfill.** Cancellare l'account
  cancella le sue giornate e con loro le note. Test in
  `test_ski_day_notes.py`.

Migrazione `0056_ski_days.sql` (TASK-406 parte D1, ADR-0338, `API.md`
«Ski resorts»; il numero è del Coordinatore, il primo libero al merge):

- **`runs`**: tre colonne per la giornata di sci, scritte da `PUT
  /me/activities/{key}/ski` solo su `skiing`. Sono `NULL` quando chi
  scia non le ha date.
  - `ski_resort_id`: riferimento a `ski_resorts(id)` con `ON DELETE SET
    NULL`. Una stazione tolta da un import lascia la giornata senza
    stazione.
  - `ski_gear`: testo libero, da 1 a 60.
  - `snow`: uno di `powder`, `groomed`, `icy`, `spring`, `heavy` (CHECK).
- **Indice `runs_ski_resort`** su `(ski_resort_id, started_at DESC)`,
  solo dove c'è la stazione: serve alla neve dei membri nelle ultime 24
  ore.
- Nessuna posizione nuova, nessuna riga di prima cambia, nessun backfill.
  Test in `test_ski_days_api.py`.

Migrazione `0057_ski_touring.sql` (TASK-415 parte A, ADR-0344; il numero è
del Coordinatore: la `0056` è di TASK-406 D1, entrata prima):

- Il vincolo `runs_activity_check` prende anche `'ski_touring'`: una gita
  di scialpinismo si salva come corsa, come una giornata di sci (`0044`).
  La migrazione rilegge il vincolo che trova e lo riscrive col nome in più,
  in fondo, come la `0044`.
- `favorites`, `group_runs` e `run_bests` no: nessun percorso da rifare,
  nessun record personale.
- Nessuna riga cambia. Test in `test_ski_touring_api.py`.

Migrazione `0068_snowshoeing.sql` (TASK-413 parte A2, ADR-0342; numero in
bozza, quello vero è il primo libero al merge, dal Coordinatore):

- I vincoli `runs_activity_check`, `favorites_activity_check` e
  `group_runs_activity_check` prendono anche `'snowshoeing'`: un percorso
  sulla neve si salva, si tiene tra i preferiti e si propone come corsa di
  gruppo. La migrazione rilegge ciascun vincolo e lo riscrive col nome in
  più, in fondo, come la `0055`.
- `run_bests` no: nessun record personale, come Hike.
- Nessuna riga cambia. Test in `test_snowshoeing_api.py`.

Migrazione `0069_paragliding.sql` (TASK-305 parte R1, ADR-0375; il numero
è del Coordinatore, il primo libero in `main` al merge):

- Il vincolo `runs_activity_check` prende anche `'paragliding'`: un volo
  si salva come corsa, come una giornata di sci (`0044`). La migrazione
  rilegge il vincolo che trova e lo riscrive col nome in più, in fondo,
  come la `0057`: l'ordine con un'altra migrazione che lo allarga non
  conta.
- `favorites`, `group_runs` e `run_bests` no: nessun percorso da rifare,
  nessun record personale.
- Nessuna riga cambia. Test in `test_paragliding_api.py`.

Migrazione `0070_comment_replies.sql` (TASK-454 parte C1, ADR-0377, `API.md`
«Comments», «Risposte e reazioni ai commenti»; il numero è il primo
libero in `main` al merge):

- **`comments.parent_id`** (`uuid`, null, `ON DELETE CASCADE` su
  `comments`): il commento sotto cui sta una risposta. **Un livello solo**:
  è sempre un commento senza `parent_id` (lo controlla `comments.py`, non
  un vincolo: la risposta a una risposta va sotto lo stesso commento).
  Cancellare un commento cancella le sue risposte.
- **`comments.mention_user_id`** (`bigint`, null, `ON DELETE SET NULL` su
  `users`): chi nomina la risposta a una risposta («@nome» davanti al
  testo, che resta com'è scritto). Null per una risposta al commento, e
  quando quell'account viene cancellato.
- Due indici parziali: le risposte di un commento dal più vecchio
  (`parent_id`, `created_at`, `id`), e quelle che nominano un account.
- **`comment_reactions`**: `comment_id` (`ON DELETE CASCADE` su
  `comments`), `user_id` (`ON DELETE CASCADE` su `users`), `kind` (uno fra
  `fire`, `clap`, `strong`, `laugh`, `wow`: quelli di `reactions` senza
  `super_like`, scelta dell'utente), `created_at`. Chiave la coppia: una
  reazione a testa per commento. Un indice su `user_id`.
- Una risposta è una riga di `comments` come le altre: `hidden_at`,
  segnalazioni, blocchi e `notifications.comment_id` valgono anche per lei.
- Nessuna riga cambia: i commenti di prima sono commenti senza risposte.
  Test in `test_comment_threads.py`.

Migrazione `0071_wheelchair.sql` (TASK-414 parte A, ADR-0343; numero in
bozza, quello vero è il primo libero al merge, dal Coordinatore):

- I vincoli `runs_activity_check`, `favorites_activity_check`,
  `group_runs_activity_check` e `run_bests_sport_check` prendono anche
  `'wheelchair'`: un percorso in carrozzina o col passeggino si salva, si
  tiene tra i preferiti, si propone come corsa di gruppo e ha record
  personali suoi su 1 e 5 km (scelta 7). La migrazione rilegge ciascun
  vincolo e lo riscrive col nome in più, in fondo, come la `0055`.
- Nessuna riga cambia. Test in `test_wheelchair_api.py`.

Migrazione `0076_alpinism.sql` (TASK-463 parte A, ADR-0373; il primo numero
libero dopo la `0075` di TASK-468 A2a, #1245):

- Il vincolo `runs_activity_check` prende anche `'alpinism'`: una giornata
  di alpinismo si salva come corsa, registrata senza percorso, come lo
  scialpinismo (`0057`) e il parapendio (`0069`). La migrazione rilegge il
  vincolo che trova e lo riscrive col nome in più, in fondo.
- `favorites`, `group_runs` e `run_bests` no: nessun percorso da rifare,
  nessun record personale.
- Il server la ha prima del contratto (`shared-types`): nessuna app la
  legge finché la parte app non porta contratto e profilo insieme.
- Nessuna riga cambia. Test in `test_alpinism_api.py`.

Migrazione `0061_run_heart.sql` (TASK-409 parte B1, ADR-0334 precisazione D;
numero in bozza dal Coordinatore, quello vero è il primo libero al merge):

- **`runs`**: `heart_avg_bpm` e `heart_max_bpm` (`smallint`, null) e
  `heart_shown` (`boolean`, `NOT NULL DEFAULT true`). Il vincolo
  `runs_heart_check`: tutti e due o nessuno, da 30 a 230, il medio non sopra
  il massimo. È un **dato sulla salute** (GDPR art. 9): arriva solo dopo il
  consenso alla lettura sul telefono (il pulsante a fine nuoto, TASK-409).
- Oggi li scrive solo un nuoto in piscina (`pool_swims.py`); le altre corse
  restano null (TASK-345 B li userà per ogni sport). Si cancellano con la
  corsa e con l'account. Nessun backfill. Test in `test_pool_swims.py`.

Migrazione `0062_followed_resorts.sql` (TASK-406 parte D3a, ADR-0338, `API.md`
«Seguire una stazione e i suoi post»; il numero è il primo libero al merge):

- **`resort_follows`**: le stazioni che un account segue, «Your resorts».
  - `user_id` verso `users(id)` e `resort_id` verso `ski_resorts(id)`, tutti
    e due con `ON DELETE CASCADE`: un account cancellato, o una stazione
    tolta da un import, se le porta via.
  - `created_at`, per l'ordine: l'ultima seguita prima.
  - Chiave `(user_id, resort_id)`: seguire due volte vale una.
- La vede solo l'account. Nessuna posizione, nessuna riga di prima cambia,
  nessun backfill. Test in `test_resort_follows.py`.

Migrazione `0064_run_stats.sql` (TASK-410 parte C, ADR-0340, `API.md`
«Run stats»; numero in bozza, il vero è del Coordinatore, il primo libero al
merge):

- **`run_stats`**: al più una riga per corsa, chiave `run_id` (`ON DELETE
  CASCADE`), `stats` (`jsonb`, un oggetto) e `updated_at`. In `stats`:
  `splits_km` e `splits_mile` (li conta il server dalla traccia), poi
  `elevation` (al più 120 punti), `cadence_spm` e `kcal` (li manda il
  telefono a fine attività). Una chiave assente o `null` è un dato che la
  corsa non ha.
- **Il battito non è qui**: sta in `runs` (`heart_avg_bpm`,
  `heart_max_bpm`, `heart_shown`, TASK-409 B), e `heart_shown` decide anche
  le calorie per chi guarda (scelta del Coordinatore, 2026-11-08).
- Nessuna colonna nuova in `runs`, nessuna riga di prima cambia. Il
  backfill dei passi delle corse vecchie (`python -m
  shaperoute_api.run_stats`) scrive solo le righe che mancano, e si lancia
  col sì dell'utente. Test in `test_run_stats.py`.
- **Due chiavi in più in `stats`** (TASK-424 parte C2b, con TASK-429;
  nessuna migrazione nuova): `ski_parts`, i tratti di una giornata di sci
  (risalite e discese, al più 500, con `start_s`/`end_s` sui secondi della
  traccia), e `ski_descents` `{metres, moving_s}`, la somma delle sole
  discese, calcolata al `PUT`. Le liste dei post leggono `ski_descents`
  con una sottoquery sulla chiave primaria (`drawings.py`, `_SEEN_FIELDS`).
  Test in `test_ski_parts.py`.

Migrazione `0072_sleep_nights.sql` (TASK-467 parte B1, ADR-0380, `API.md`
«Sleep»; numero in bozza dal Coordinatore, quello vero è il primo libero al
merge):

- **`sleep_nights`**: una riga per notte di sonno **pubblicata**, mai i
  campioni di Apple Salute né gli orari.
  - `user_id` verso `users(id)` con `ON DELETE CASCADE`: un account
    cancellato si porta via le sue notti.
  - `night` (`date`): il giorno del risveglio. `UNIQUE (user_id, night)`.
  - `score` (`smallint`, 0–100), `asleep_min` (1–1440), `awake_min`
    (0–1440); `rem_min`, `light_min`, `deep_min` (null se nessun orologio
    ha detto le fasi). Il vincolo `sleep_nights_stages_check`: le tre fasi
    tutte o nessuna, non negative, insieme non più di `asleep_min`.
  - `shared` (`boolean`, `NOT NULL DEFAULT false`): il sì del proprietario
    a mostrarla nel profilo. `saved_at`.
  - Un indice parziale `(user_id, night DESC) WHERE shared`: l'ultima notte
    condivisa di un profilo.
- **`runs`**: `sleep_night_id` (verso `sleep_nights(id)`, `ON DELETE SET
  NULL`: togliere la notte lascia l'attività com'era) e `sleep_shown`
  (`boolean`, `NOT NULL DEFAULT true`, la scelta dell'utente del
  2026-11-12: nel post dell'attività il sonno parte acceso). Un indice
  parziale su `sleep_night_id` dove non è null.
- **Si tiene solo quello che è pubblicato**, e questa regola sta **nel
  database**, non in `activities.py`: la funzione `sleep_night_left()` e
  due trigger su `runs`, `runs_sleep_night_deleted` (`AFTER DELETE`) e
  `runs_sleep_night_changed` (`AFTER UPDATE OF sleep_night_id`, quando il
  riferimento cambia o si toglie). Scattano solo per una corsa che aveva
  una notte, e cancellano quella notte se non è `shared` e nessun'altra
  corsa la porta. Così vale per ogni strada che cancella una corsa o le
  toglie la notte, anche quelle scritte dopo. Tre casi, coi test:
  l'attività cancellata, il sonno tolto dall'attività (o sostituito con
  un'altra notte), l'account cancellato (qui basta la cascata da `users`,
  e i trigger non trovano più niente). L'altra metà è in `sleep.py`:
  quando `shared` si spegne e nessuna attività porta la notte, la cancella.
- È un **dato sulla salute** (GDPR art. 9): arriva solo col gesto di chi lo
  pubblica («Share», o «Publish» con «Sleep last night» in vista). Si
  cancella con `DELETE /me/sleep/{night}` e con l'account, per cascata.
  **Non c'è un'esportazione automatica** dei dati di un account: la copia
  che uno chiede per email si fa a mano, e comprende il sonno con queste
  due query (sola lettura; `…` è `users.id`): le notti, `SELECT night,
  score, asleep_min, awake_min, rem_min, light_min, deep_min, shared,
  saved_at FROM sleep_nights WHERE user_id = … ORDER BY night`; e le due
  colonne nuove di `runs`, cioè in quali attività una notte compare e se si
  vede, `SELECT r.key, r.started_at, n.night, r.sleep_shown FROM runs r
  JOIN sleep_nights n ON n.id = r.sleep_night_id WHERE r.user_id = … ORDER
  BY r.started_at`.
- Nessuna riga di prima cambia, nessun backfill. Test in `test_sleep.py`.

Migrazione `0074_message_post.sql` (TASK-455 parte A, ADR-0382, `API.md`
«Un post in un messaggio»; il numero è il primo libero in `main` al merge,
dato dal Coordinatore):

- `messages.attachment` accetta anche `post` (`messages_attachment_check`
  rifatto).
- `messages.post_id` (`uuid`, `REFERENCES drawings (id) ON DELETE SET
  NULL`): il disegno a cui il messaggio rimanda. **Solo l'id**: la scheda
  si legge da `drawings` a ogni pagina, con `drawing_seen_sql` di chi
  chiede, e niente del disegno è copiato nel messaggio (`drawing` e
  `drawing_card` restano `NULL`). Cancellato il disegno (con la corsa o
  con l'account dell'autore) la colonna torna `NULL` e il messaggio resta,
  con `attachment` `post`: «non più disponibile». `messages_post_check`:
  un `post_id` solo con `attachment = 'post'`.
- `messages_of_post`: l'indice parziale dei messaggi che rimandano a un
  disegno, per il `SET NULL` quando si cancella. Test in
  `test_message_posts.py`.

Migrazione `0077_message_live.sql` (TASK-468 parte A1b, ADR-0381, `API.md`
«Una live in un messaggio»; il numero è del Coordinatore):

- `messages.attachment` accetta anche `live` (`messages_attachment_check`
  rifatto con tutti i tipi: `photo`, `video`, `drawing`, `post`, `live`).
- `messages.live_share_id` (`uuid`), **senza chiave esterna**: le copie
  notturne tengono `messages` e lasciano fuori i dati di `live_shares`
  (`deploy/backup.sh`), e una chiave dall'una all'altra ne romperebbe il
  ripristino. Quando la riga della live va via (un giorno dopo la fine)
  l'id non rimanda più a niente: la scheda è `null`, «Live ended».
  `messages_live_check`: un `live_share_id` solo con `attachment =
  'live'`. Test in `test_message_lives.py`.

Migrazione `0078_post_links.sql` (TASK-455 parte C, ADR-0382, `API.md`
«Post links»; numero provvisorio del Coordinatore, quello vero è il primo
libero al merge):

- `users.post_links` (`boolean NOT NULL DEFAULT true`): «Links to my
  posts». Acceso all'inizio anche per gli account di prima (scelta
  dell'utente del 2026-11-12, detta nella privacy). Finché è vero, i
  disegni `everyone` dell'account si aprono dal loro link senza account
  (`post_links.py`); falso, nessuno. Nessuna tabella dei link: il link è
  l'id del disegno, e chi lo può aprire si chiede a ogni richiesta
  (`drawings.LINKABLE_SQL`). Nessuna riga di prima cambia. Test in
  `test_post_links.py`.

Migrazione `0079_stretching.sql` (TASK-475 parte A, ADR-0386, `API.md`
«Stretching»; numero del Coordinatore):

- **`runs`**: `stretching` entra in `runs_activity_check` (letto e allargato
  come la `0047`), e `runs_track_check` diventa `track IS NOT NULL OR
  activity IN ('gym', 'swimming', 'stretching')`: una sessione di
  stretching va senza traccia.
- **`stretch_sessions`**: una riga per sessione, chiave la sua corsa (`ON
  DELETE CASCADE`): `routine` (la chiave sul telefono, `^[A-Za-z0-9_]{1,40}$`),
  `minutes` (da 1 a 60) ed `exercises` (da 0 a 100).
- Nessuna posizione, nessuna riga di prima cambia, nessun backfill. Test in
  `test_stretching_api.py`.

Migrazione `0080_photo_posts.sql` (TASK-312 parte C, ADR-0272, `API.md`
«Photo posts», `IMPORTAZIONI.md` §4; numero del Coordinatore,
dopo la 0079 di TASK-475 A). **Un post di sole foto è un disegno senza corsa**:

- `drawings.user_id` (`bigint NOT NULL`, `ON DELETE CASCADE` su `users`,
  indice `drawings_user_idx`): di chi è il disegno, riempito da `runs` per
  le righe di prima. Da qui leggono l'autore `drawing_seen_sql`,
  `shown_sql` e chi parte da un disegno (Feed, profilo, foto, commenti,
  reazioni, segnalazioni, push, campanello, email): così blocchi, nascosti
  e «Followers» valgono anche per un post senza corsa. Chi parte da `runs`
  (concorso, gioco, badge, totali, sport) non lo vede mai.
- `drawings.run_id` diventa facoltativo; `drawings.key` (stessa forma
  della chiave di una corsa) c'è solo senza corsa
  (`drawings_run_or_key_check`), unica per account
  (`drawings_user_key_key`): un post rimandato senza rete resta uno.
- `drawings_photo_post_check`: senza corsa mai `only_me`, mai traccia,
  sempre `trackless`.
- Il vincolo di 0014 fra `visibility` e `published_at` diventa
  `drawings_published_check` e vale solo con una corsa: un post senza
  corsa ha `published_at` vuoto finché non ha una foto (lo mette la prima,
  lo toglie l'ultima cancellata), e `drawing_seen_sql`/`shown_sql` per gli
  altri vogliono `published_at` pieno. Test in `test_photo_posts.py` e
  `test_photo_posts_seen.py`.

Migrazione `0081_gym_by_hand.sql` (TASK-484 parte A, ADR-0395, `API.md`
«Gym»; numero del Coordinatore: la prima entrata prende il primo libero). **Un allenamento in palestra
scritto a mano**: il vincolo `runs_source_check` di 0034 accetta anche
`manual`, che scrive solo `PUT /me/gym-sessions/{key}`. Nessuna colonna
nuova, nessuna riga di prima cambia, nessun backfill. I livelli
(`gym_levels.py`) leggono solo `source = 'muw'`, come già classifica,
badge, concorso e gioco. Test in `test_gym.py`, `test_gym_levels.py` e
`test_imported_runs.py`.

Migrazione `0082_sleep_posts.sql` (TASK-467 parte E, «ADR-0380,
precisazione E», `API.md` «Sleep»; numero del Coordinatore, dopo la 0081
di TASK-484 A). **Il post di una notte di sonno è un disegno
senza corsa che porta la sua notte**:

- `drawings.sleep_night_id` (`bigint`, `ON DELETE CASCADE` su
  `sleep_nights`): la notte di cui è il post. Vincolo
  `drawings_sleep_post_check`: solo un disegno senza corsa ne ha una sua
  (la notte di una corsa sta sulla corsa, `0072`), ed è pubblicato appena
  nasce (`published_at` pieno: non aspetta una foto). Indice unico
  `drawings_of_sleep_night`: un post per notte.
- La funzione `sleep_night_left` della `0072` è riscritta: una notte resta
  finché è nel profilo, una corsa la porta **o un post è suo**. Un trigger
  nuovo, `drawings_sleep_night_deleted`, la chiama quando il post viene
  cancellato, da chiunque: la notte va via se niente altro la pubblica.
- Una richiesta di copia dei dati comprende i post del sonno: sono righe
  di `drawings` con `sleep_night_id`, e le loro notti sono in
  `sleep_nights` (le query del sonno della `0072` le trovano già).

Migrazione `0083_gear.sql` (TASK-486 parte A, ADR-0393, `API.md`
«Gear»; numero del Coordinatore, dopo la 0081 di TASK-484 e la 0082 di
TASK-467 E1).
**L'attrezzatura di un iscritto**:

- **`gear`**: un attrezzo. `id` (`uuid`), `user_id` verso `users(id)` con
  `ON DELETE CASCADE`; `kind` dalla lista di `gear.GearKind` (il `CHECK`
  ha gli stessi nomi, un test lo legge); `brand` (1–40), `model` (1–80),
  `name` (1–40), `bought_on` (dal 1950), `note` (1–500), `limit_m`
  (1000–100 000 000); `off_profile` («Hide from profile»), `retired_at`
  («Retire»), `hidden_at` (nascosto dall'email di una segnalazione),
  `created_at`. Indice `(user_id, created_at)`.
- **`gear_photos`**: una foto per attrezzo, `jpeg` com'è uscito da
  `gear.gear_jpeg`, `updated_at` (la versione nell'indirizzo); via con
  l'attrezzo.
- **`activity_gear`**: `(run_id, gear_id)`, chiave primaria la coppia;
  via con l'attività o con l'attrezzo. Indice su `gear_id` per i totali,
  che si contano a ogni lettura da `runs.distance_m` e `runs.duration_s`
  (nessun totale salvato che possa sbagliare).
- **`gear_defaults`**: `(gear_id, activity)`, gli sport che partono con
  l'attrezzo già scelto. `activity` sono i nomi di `runs.activity`,
  controllati da `gear.py` e non da un `CHECK`: uno sport nuovo non chiede
  una migrazione qui.
- Il legame coi capi taggati (`drawing_outfit_tags.gear_id`) arriva con
  la parte F, nella migrazione `0085_outfit_gear_link.sql` (sotto).
- **`reports.kind`** con `gear`. Nessuna riga di prima cambia, nessun
  backfill. Test in `test_gear.py` e `test_moderation.py`.

Migrazione `0084_plan_posts.sql` (TASK-485 parte A, ADR-0394, `API.md`
«Plan posts»; numero del Coordinatore, dopo la 0083 di TASK-486).
**Una scheda della palestra pubblicata è un disegno senza corsa che porta
una copia della scheda**:

- `drawings.plan` (`jsonb`): la scheda com'era a «Post», controllata da
  `gym_plans.GymPlanPostedBody` (nome, giorni, esercizi coi kg, il
  programma; mai `starts_on`, `runner` né la data della meta). Una copia,
  non un riferimento a `gym_plans`: cambiare o cancellare la scheda non
  tocca il post, e rimandato il post la tiene com'era.
- Vincolo `drawings_plan_post_check`: solo un disegno senza corsa e senza
  notte ne ha una, pubblicato appena nasce (`published_at` pieno), e
  `plan` è un oggetto. Valgono anche i vincoli della `0080` (mai «Only
  me», nessuna traccia).
- Un disegno senza corsa è di sole foto solo senza notte e senza `plan`
  (`photo_posts.PHOTO_POST_SQL`). Una richiesta di copia dei dati
  comprende le schede pubblicate: sono righe di `drawings`. Nessuna riga di
  prima cambia, nessun backfill. Test in `test_plan_posts.py`.

Migrazione `0106_recipe_posts.sql` (TASK-564 parte A, ADR-0442, `API.md`
«Recipe posts»; numero del Coordinatore, dopo la 0105 di TASK-552).
**La ricetta di un utente pubblicata è un disegno senza corsa che porta la
ricetta**, come la scheda (`0084`) e la routine (`0100`):

- `drawings.recipe` (`jsonb`): nome, gruppo, porzioni, tempi, lingua,
  ingredienti (`{key, grams}` o `{text}`) e passi, controllati da
  `recipe_posts.RecipeBody`. **Nessun numero di calorie.** Non è una copia
  di qualcosa che sta altrove nel server: la ricetta vive sul telefono, e
  il post tiene quella mandata per ultima.
- Vincolo `drawings_recipe_post_check` (`NOT VALID`, come la `0100`): solo
  un disegno senza corsa, notte, scheda e routine ne ha una, è un oggetto, e
  `visibility` è `everyone`. `published_at` può essere vuoto: aspetta la
  prima foto, come un post di sole foto (`0080`).
- Indice parziale `drawings_recipes_idx` su `(published_at DESC, id DESC)`
  per le sole righe con `recipe`: l'elenco `GET /recipes`.
- `users.recipe_rules_at` (`timestamptz`, vuota: mai): quando l'account ha
  accettato le regole delle ricette. Senza default: la tabella non si
  riscrive.
- Le foto sono righe di `drawing_photos` (al più 4 per una ricetta, lo
  controlla l'API). Un disegno senza corsa è di sole foto solo senza
  `recipe` (`photo_posts.PHOTO_POST_SQL`). Una richiesta di copia dei dati
  comprende le ricette pubblicate: sono righe di `drawings`. Nessuna riga di
  prima cambia, nessun backfill. Test in `test_recipe_posts.py`.

Migrazione `0085_outfit_gear_link.sql` (TASK-486 parte F, ADR-0393,
`API.md` «Outfit tags»; numero del Coordinatore). Un capo taggato su una
foto può essere un attrezzo del suo proprietario (la scelta 3
dell'utente):

- **`drawing_outfit_tags.gear_id`** (`uuid`, facoltativo) con la chiave
  esterna su `gear` `ON DELETE SET NULL`: cancellato l'attrezzo, il capo
  resta con le sue parole, senza il legame. Indice parziale su `gear_id`.
  Nessuna riga di prima cambia, nessun backfill. Test in
  `test_outfit_gear.py`.

Migrazione `0086_flying_sites.sql` (TASK-493 parte A, ADR-0400, `API.md`
«Flying sites»; numero del Coordinatore):

- **`flying_sites`**: i decolli e gli atterraggi del volo libero da
  OpenStreetMap (ODbL), una riga per oggetto OSM e tipo.
  - **Identità:** `id` (generato, stabile da un'estrazione all'altra),
    `osm_type` (`node` o `way`), `osm_id`, `kind` (`takeoff` o `landing`),
    unici insieme: un oggetto decollo e atterraggio è due righe.
  - **Dove:** `point` (`geography(Point)`, indice GIST per il riquadro e
    per i vicini); una via è il centro dei suoi nodi.
  - **Altro:** `name` (1–120), `ele_m` (il tag `ele` in metri, −500–9000),
    `orientation` (i punti cardinali di `free_flying:site_orientation`,
    vuoto se OSM non lo dice), `official`, `updated_at`.
- **Chi la scrive:** solo l'estrazione (`flying_sites_extract.py`), che
  rimpiazza ogni riga per oggetto e tipo. Con `--clean` toglie i siti non
  riscritti in quel giro.
- **Nessun dato degli utenti**: le stesse righe per tutti. Lo storico dei
  voli è la parte B. Test in `test_flying_sites.py` e
  `test_flying_sites_extract.py`.

Migrazione `0087_groups.sql` (TASK-495 parte A, ADR-0402, `API.md`
«Groups», `GRUPPI.md` §12; numero del Coordinatore, dopo la 0086 di
TASK-493). **I gruppi per uscire insieme**:

- **`groups`**: nome (1–40), descrizione (al più 500), `sports` (`text[]`
  da 1 a 3 nomi di `runs.activity`, controllati da `groups.py`: uno sport
  nuovo non vuole una migrazione), `city`, `area` (`geography(Point)`
  arrotondato da `groups.py` a circa un chilometro, indice GIST per
  Explore), `access` (`public`, `request`, `invite`), `hidden_at` dal link
  di una segnalazione.
- **`group_photos`**: la foto, come `profile_photos.square_jpeg` la fa.
- **`group_members`**: chi è dentro, col ruolo (`admin`, `coadmin`,
  `member`), «Mute» (`muted`), da quando è entrato (`joined_at`) e da
  quando ha il ruolo (`role_since`: il co-admin più vecchio diventa
  admin). **Un solo admin per gruppo**: un indice unico parziale
  (`WHERE role = 'admin'`) tiene fuori il secondo; `groups.py` tiene
  dentro il primo.
- **`group_requests`** (chi ha chiesto) e **`group_invites`** (chi è
  invitato e da chi).
- Tutto va con l'account e col gruppo (`ON DELETE CASCADE`); prima della
  cancellazione di un account il suo ruolo di admin passa
  (`groups.before_account_delete`).
- **`reports.kind`** con `group`. Nessuna riga di prima cambia, nessun
  backfill. Test in `test_groups.py`.

Migrazione `0088_run_previews.sql` (TASK-501 parte A, ADR-0249; numero
del Coordinatore). **Le anteprime di una corsa**, come quella dei disegni
della 0022:

- **`runs.track_preview`** e **`runs.route_preview`**: colonne generate
  (`GENERATED ALWAYS AS … STORED`, `geometry(LineString, 4326)`) dalla
  funzione `drawing_preview` della 0022, la prima sulla traccia senza gli
  orari (`ST_Force2D(track)`), la seconda sul percorso pianificato. Al più
  64 punti scelti per indice come `recommended.preview`, primo e ultimo
  compresi; `NULL` senza traccia (un allenamento in palestra) e senza
  percorso. PostgreSQL le rifà a ogni scrittura della linea: nessun codice
  le scrive.
- **`GET /me/activities` e la risposta di un salvataggio leggono solo
  quelle** (`activities.LISTED_COLUMNS`); la corsa aperta
  (`GET /me/activities/{id}`) legge le linee intere come prima
  (`DETAIL_COLUMNS`). Le anteprime in risposta sono le stesse di prima,
  punto per punto (`test_activity_previews.py`).
- **La migrazione riscrive `runs`** una volta, per le corse già salvate,
  tenendo la tabella chiusa finché dura: i tempi misurati stanno in
  `tasks/TASK-501.md`.

Migrazione `0089_gym_stretch.sql` (TASK-466 parte C1, «ADR-0378, aggiunta
C ed E», `API.md` «Gym»; numero del Coordinatore). **Lo stretching fatto
alla fine di un allenamento in palestra** resta dentro l'allenamento (la
scelta dell'utente, «Dentro l'allenamento»), non è una corsa a sé:

- **`gym_stretches`**: al più una riga per allenamento, chiave la sua
  corsa (`run_id` su `gym_sessions`, `ON DELETE CASCADE`): `routine` (la
  chiave sul telefono, `^[A-Za-z0-9_]{1,40}$`), `minutes` (da 1 a 60),
  `duration_s` (da 1 a 14400, i secondi senza le pause) ed `exercises`
  (da 0 a 100), come `stretch_sessions` della 0079 più la durata.
- Un allenamento senza stretching non ha righe; nessuna riga di prima
  cambia, nessun backfill. Test in `test_gym_stretch.py`.

Migrazione `0090_group_outings.sql` (TASK-495 parte C1, ADR-0402
precisazione C, `GRUPPI.md` §6 e §12; numero del Coordinatore). **Le
uscite di un gruppo** sono righe di `group_runs`:

- **`group_id`** (facoltativo, `ON DELETE CASCADE` su `groups`: un gruppo
  cancellato porta via le sue uscite) e **`destination`** (1–80 o `NULL`,
  la meta scritta di un'uscita senza percorso). Indice su
  `(group_id, starts_at)` per la pagina del gruppo.
- **`visibility`** prende `group` (solo i membri): senza gruppo resta
  `everyone` o `followers`, con un gruppo è `group` o `everyone`
  (`group_runs_visibility_check` rifatto).
- **Un'uscita senza percorso**: `line`, `distance_m`, `route_m` e
  `similarity` diventano facoltativi; `group_runs_route_check` vuole o un
  percorso con le sue misure e senza `destination`, o nessuna linea, un
  gruppo e una `destination`. `start` resta: il primo punto della linea
  o il ritrovo scelto sulla mappa.
- **`group_runs_activity_check`** è riletto e allargato come fanno 0055,
  0068 e 0071, col suo nome, agli sport registrati all'aperto (tutti i
  `runs.activity` tranne palestra e stretching): la migrazione del
  prossimo sport lo allarga allo stesso modo. Le attività di un percorso
  le controlla l'API, come per un Preferito.
- Nessuna riga di prima cambia, nessun backfill. Test in
  `test_group_outings.py`.

Migrazione `0091_approve_followers.sql` (TASK-459 parte A, ADR-0370,
`API.md` «Follow»; numero del Coordinatore):

- `users.approve_followers` (`boolean NOT NULL DEFAULT false`): «Approve
  followers». Falso: chi chiede di seguire segue subito (`follows`
  scritta `accepted`); vero: la richiesta aspetta il sì, come da TASK-211.
  Spento all'inizio, ma la migrazione lo **accende per gli account che
  hanno almeno un disegno `followers`** (scelta dell'utente del
  2026-11-28): quei disegni non si aprono a chi chiede senza una scelta
  del proprietario.
- Le richieste in attesa verso un account lasciato aperto **non le tocca
  la migrazione**: le ha accettate, una volta sola, il comando
  `python -m shaperoute_api.accepted_after_0091` subito dopo, nel passo del
  server, avvisando chi aveva chiesto (`follow_accepted`, push e
  campanella). Fatto il passo, il comando è stato tolto (TASK-576, E1).
- `email_notices` prende il tipo `new_follower`:
  `email_notices_kind_check` ed `email_notices_check` (senza disegno per i
  tre tipi dei follow) rifatti coi loro nomi. Test in
  `test_approve_followers.py` e `test_follows.py`.

Migrazione `0092_track_photos.sql` (TASK-525 parte A, ADR-0422, `API.md`
«Track photos»; numero del Coordinatore):

- `users.track_photos` (`boolean NOT NULL DEFAULT true`): «Photos of my
  activities». Acceso all'inizio anche per gli account di prima (scelta
  dell'utente del 2026-11-29, detta nella privacy). Finché è vero, chi vede
  un disegno dell'account con una linea («Everyone» o «Followers») può
  farne una foto con la linea, il nome, la distanza e il tempo
  (`track_photos.py`); falso, l'app non la offre a nessun altro. La foto si
  fa sul telefono: **nessuna tabella e nessun dato della foto** sul
  server. La condizione si chiede a ogni richiesta
  (`drawings.TRACK_PHOTO_SQL`). `ADD COLUMN` con un default costante: solo
  il catalogo, nessuna riga riscritta. Test in `test_track_photos.py`.

Migrazione `0093_drawing_photo_thumbs.sql` (TASK-503 parte A, `API.md`
«Drawings»; numero del Coordinatore):

- `drawing_photos.thumb` (`bytea`, vuota): la foto col lato corto di
  360 px, per le celle delle griglie (`?size=thumb`). La scrive
  `drawing_photos.store_photo` insieme alla foto; per le foto di prima la
  fa `DrawingPhotos.seen` la prima volta che è chiesta, una per richiesta
  e al più due insieme, e la tiene solo se la foto è ancora quella
  (`updated_at` uguale). Nessuno script di recupero. `ADD COLUMN` senza
  default: solo il catalogo, nessuna riga riscritta. Test in
  `test_drawing_photos.py`.

Migrazione `0095_water_sports.sql` (TASK-533 parte A, ADR-0428; numero del
Coordinatore). **Gli sport d'acqua**:

- `runs_activity_check` prende anche `'sailing'`, `'windsurfing'`,
  `'kitesurfing'` e `'surfing'`: un'uscita in vela, in windsurf, in
  kitesurf o in surf si salva come corsa, registrata senza percorso e con
  la sua traccia, come l'alpinismo (`0076`). `runs_track_check` resta
  com'è: la traccia c'è sempre.
- `group_runs_activity_check` prende gli stessi quattro nomi: un'uscita di
  gruppo senza percorso è di qualunque sport registrato all'aperto
  (`0090`, `group_runs.OUTING_SPORTS`), e la `0090` chiede alla migrazione
  di ogni sport nuovo di allargarlo.
- La migrazione rilegge i due vincoli che trova e li riscrive coi nomi in
  più, in fondo. `favorites` e `run_bests` no: nessun percorso da rifare,
  nessun record personale sul server.
- Il server li ha prima del contratto (`shared-types`): nessuna app li
  legge finché la parte B non porta contratto e profili insieme.
- Nessuna riga cambia e nessuna tabella è riscritta: PostgreSQL rilegge
  `activity` di ogni riga di `runs` e di `group_runs` per convalidare i
  vincoli nuovi, con le due tabelle bloccate per quel tempo (misura su
  righe finte in `tasks/TASK-533.md`). Test in `test_water_sports_api.py`.

Migrazione `0096_yoga.sql` (TASK-531 parte B1, ADR-0426; numero del
Coordinatore). **Una sessione di yoga**:

- `runs_activity_check` prende anche `'yoga'` (letto e allargato come la
  `0079`), e `runs_track_check` diventa `track IS NOT NULL OR activity IN
  ('gym', 'swimming', 'stretching', 'yoga')`: una sessione di yoga va senza
  traccia, come una di stretching.
- Nessuna tabella nuova: la pratica fatta sta in `stretch_sessions`
  (`0079`), nella colonna `routine`, coi minuti e le posizioni fatte. Che
  sia yoga o stretching lo dice `runs.activity`.
- `group_runs_activity_check`, `favorites` e `run_bests` restano come sono:
  nessuna uscita di gruppo, nessun percorso da rifare, nessun record.
- Il server la ha prima del contratto (`shared-types`): nessuna app la
  manda né la legge finché la parte B2 non porta contratto e profilo.
- Nessuna riga cambia e nessuna tabella è riscritta: PostgreSQL rilegge
  ogni riga di `runs` per convalidare i due vincoli, con la tabella
  bloccata per quel tempo: le stesse due istruzioni della `0079`, già
  passata sul server; la `0096` non è stata misurata a parte (la `0095`,
  con un vincolo su `runs`, è misurata in `tasks/TASK-533.md`). Test in
  `test_yoga_api.py`.

Migrazione `0101_field_sports.sql` (TASK-552 parte A, ADR-0436; numero del
Coordinatore). **Gli sport di campo**:

- `runs_activity_check` prende anche `'football'`, `'futsal'`,
  `'basketball'`, `'golf'`, `'tennis'` e `'padel'`: una partita di calcio,
  calcetto, basket, tennis o padel e un giro di golf si salvano come corsa,
  registrata senza percorso e con la sua traccia, come gli sport d'acqua
  (`0095`). `runs_track_check` resta com'è: in questa parte la traccia c'è
  sempre.
- `group_runs_activity_check` prende gli stessi sei nomi: un'uscita di
  gruppo senza percorso è di qualunque sport registrato all'aperto
  (`0090`, `group_runs.OUTING_SPORTS`).
- La migrazione rilegge i due vincoli che trova e li riscrive coi nomi in
  più, in fondo, come la `0095`. `favorites` e `run_bests` no: nessun
  percorso da rifare, nessun record personale sul server.
- La partita al chiuso senza traccia (km stimati dai passi) e i dati della
  partita (risultato, gol o punti, ruolo, squadra) vengono con la parte B,
  con una tabella e una migrazione loro, che allargherà anche
  `runs_track_check`.
- Il server li ha prima del contratto (`shared-types`): nessuna app li
  legge finché la parte B non porta contratto e profili insieme.
- Nessuna riga cambia e nessuna tabella è riscritta: PostgreSQL rilegge
  `activity` di ogni riga di `runs` e di `group_runs` per convalidare i
  vincoli nuovi, con le due tabelle bloccate per quel tempo. Su righe
  finte (PostGIS 16 locale): 0,5 s con 1 000 corse, 1,3 s con 100 000,
  2,1 s con 1 000 000 (misura in `tasks/TASK-552.md`). Test in
  `test_field_sports_api.py`.

Migrazione `0102_matches.sql` (TASK-552 parte B2, ADR-0436; numero del
Coordinatore). **La partita di calcio o calcetto**, oltre alla sua corsa:

- tabella nuova `run_matches`, una riga per corsa (`run_id` chiave e
  `REFERENCES runs ON DELETE CASCADE`: cancellare la corsa o l'account
  cancella la partita), come `pool_swims` (`0053`);
- `format` `'eleven'` o `'seven'` (solo il calcio), `team` e `opponent`
  testo da 1 a 60 caratteri, `position` (portiere, difensore,
  centrocampista, attaccante del calcio; laterale, pivot, universale del
  calcetto), `score_us` e `score_them` da 0 a 99;
- `halves` (jsonb): i tempi `{from_s, to_s}` in secondi dall'inizio della
  corsa; `events` (jsonb): i tocchi `{kind, half, second}`, `kind` fra
  `goal`, `assist`, `yellow`, `red`, `half` e `second` nulli per un tocco
  aggiunto nel riepilogo; `updated_at`;
- quello che un vincolo non sa dire (il ruolo dello sport giusto, l'evento
  dentro il suo tempo, i tempi dentro la traccia) lo controlla l'API
  (`matches.py`). `runs_track_check` resta com'è: la partita senza traccia
  è la parte B6;
- tabella nuova e vuota: la chiave esterna non rilegge nessuna riga,
  `runs` resta bloccata in scrittura solo per il `CREATE TABLE`. Su righe
  finte (PostGIS locale): 0,2 s con 0, 10 000, 100 000 e 1 000 000 di
  corse (misura nella #1950). Test in `test_matches.py`.

Migrazione `0105_match_pitch.sql` (TASK-552 parte B5a, ADR-0436; numero del
Coordinatore). **Il campo della partita**: colonna `pitch` (jsonb) in
`run_matches`, `{corners: [[lat, lon] ×4], source: "osm" | "taps"}`, il
rettangolo su cui l'app disegna la mappa di calore della traccia. Il
vincolo dice solo che è un oggetto; angoli e lati li controlla l'API
(`matches.py`). Senza default e col vincolo `NOT VALID`, come la `0103`:
la tabella non è riscritta né letta, le partite di prima restano senza
campo (`NULL`). Su righe finte (PostGIS locale): 0,028 s con 1 000 000 di
partite (misura nella #2025). Test in `test_matches.py`.

Migrazione `0108_match_heat.sql` (TASK-552 parte B5d, ADR-0436; numero del
Coordinatore). **La mappa di calore della partita**: colonna `heat`
(`integer[]`) in `run_matches`, i secondi in ognuna delle 12 × 8 zone del
campo, calcolati dall'app a fine partita (la pagina dell'attività riceve
la traccia senza orari). Il vincolo vuole 96 valori e mai senza `pitch`;
gli estremi di ogni zona li controlla l'API. Senza default e col vincolo
`NOT VALID`, come la `0105`: le partite di prima restano senza mappa
(`NULL`). Test in `test_matches.py`.

Migrazione `0124_match_sports.sql` (TASK-552 parti D1 e H1, ADR-0436;
numero del Coordinatore). **Basket, tennis e padel in `run_matches`**,
solo allargando: `format` accetta anche `singles` e `doubles`, `position`
anche i cinque ruoli del basket e `left_side`, `right_side` (le due liste
sono rilette dai vincoli che ci sono, come la `0101`); il risultato arriva
a 250 (l'API tiene il calcio a 99); colonna nuova `sets` (`jsonb`, i game
di ogni set, `NULL` per gli altri sport e per le partite di prima). In
tabella un periodo resta un «half» (`halves`, e `half` nei tocchi), come
li ha scritti il calcio. I vincoli riaggiunti sono validati sulle righe
che ci sono: la tabella è piccola (una riga a partita) e ogni riga di
prima li rispetta già. Quello che scrive un'API di prima entra ancora.
Test in `test_court_matches.py`.

Migrazione `0125_golf_rounds.sql` (TASK-552 parte C1, ADR-0436; numero
del Coordinatore). **Tabella nuova `run_golf_rounds`**, solo
`CREATE TABLE`: una riga per corsa di golf (`run_id` chiave, verso `runs`
con `ON DELETE CASCADE`), `holes_count` 9 o 18, `course_name` (1–80) e
`course_osm` (`way/…` o `relation/…`) facoltativi, `holes` (`jsonb`, al
più 18 oggetti `{number, par, strokes, putts, fairway_hit}`), `updated_at`.
Il resto (ogni buca una volta, putt dentro i colpi, lo sport della corsa)
lo controlla l'API. La copia dei propri dati la prende dal catalogo, sotto
la corsa. Test in `test_golf_rounds.py`.

Migrazione `0097_takeoff_point.sql` (TASK-544 parte A, ADR-0430; numero del
Coordinatore). **Il punto di decollo dei voli**:

- **`runs.takeoff_point`** (`geography(Point)`, nullable, senza default:
  la tabella non si riscrive): dove un volo in parapendio lascia terra, il
  primo punto del primo tratto in aria, altrimenti il primo punto della
  traccia. `NULL` per ogni altro sport e per un volo senza traccia.
- **Chi la scrive**: l'API (`flight_takeoffs.py`) quando una corsa si
  salva, quando si salvano le parti del volo e quando lo sport cambia dal
  post; le corse di prima le riempie `python -m
  shaperoute_api.flight_takeoffs`, una alla volta, da rilanciare senza
  danni (la seconda volta riempie 0).
- **Indici**: `runs_takeoff_point`, GIST parziale `WHERE takeoff_point IS
  NOT NULL` (solo i voli), letto dallo storico di un decollo (parte B);
  `flying_sites_point_geom`, GIST sull'espressione `(point::geometry)`,
  letto dal riquadro della mappa (`GET /flying-sites`) senza cambiarne la
  query né i siti che escono.
- L'indice parziale nasce vuoto: nella transazione della migrazione
  PostgreSQL legge `runs` una volta, con le scritture ferme per quel tempo.
  Test in `test_flight_takeoffs.py`.
Migrazione `0098_yoga_classes.sql` (TASK-548 parte A, ADR-0432; numero del
Coordinatore). **Le lezioni di yoga degli insegnanti**, per ora solo di
prova, gratuite (`API.md` «Yoga classes»):

- `yoga_teachers`: `user_id` (chiave, `users` `ON DELETE CASCADE`),
  `verified_at` (il giorno in cui chi gestisce MuW ha guardato i documenti
  dell'insegnante, per e-mail), `about` (due righe, 1–300, `NULL` senza).
  **La riga c'è = l'account può pubblicare.** La scrive solo il comando a
  mano `python -m shaperoute_api.yoga_teachers`, col sì dell'utente.
  Documento d'identità, attestato e assicurazione **non** stanno da nessuna
  parte: solo la data (scelta 7 dell'utente).
- `yoga_classes`: `id` (uuid), `teacher_id` (`users` `ON DELETE CASCADE`:
  la lezione è dell'account, non della riga di `yoga_teachers`, così un
  insegnante spento tiene lo storico), `title` 1–80, `about` 1–300 o
  `NULL`, `starts_at` (`timestamptz`), `minutes` 15–180, `level`
  (`gentle`, `moderate`, `intense`), `language` (`en`, `de`, `it`, `es`,
  `fr`), `seats` 1–50, `link` (`CHECK (link LIKE 'https://%')`, al più
  500), `created_at`, `updated_at`, `cancelled_at` (`NULL` finché tiene).
  Indici: le non annullate per `starts_at` (l'elenco), e `(teacher_id,
  starts_at)` (le sue).
- `yoga_class_bookings`: `class_id` (`ON DELETE CASCADE`), `user_id`
  (`ON DELETE CASCADE`), `created_at`; chiave (`class_id`, `user_id`):
  un posto per account. Indice su `user_id` («Today»).
- Nessuna colonna di prezzo, credito o pagamento: arrivano con la parte E,
  in una migrazione sua.
- Il posto: la prenotazione blocca la riga della lezione (`FOR UPDATE`)
  prima di contare le prenotazioni, così due richieste insieme per
  l'ultimo posto ne prendono uno (`409` all'altra).
- Tre tabelle nuove e vuote: nessuna riga esistente toccata, nessun
  blocco su tabelle in uso. Test in `test_yoga_classes.py` e
  `test_yoga_teachers.py`.

Migrazione `0109_water_sport_spots.sql` (TASK-533 parte E1, ADR-0428
precisazione E, `API.md` «Water sport spots»; numero del Coordinatore):

- **`water_sport_spots`**: gli spot di vela, windsurf, kitesurf e surf da
  OpenStreetMap (ODbL), una riga per oggetto OSM. Non sono i punti di
  «Paddle» (`water_spots.py`, nessuna tabella).
  - **Identità:** `id` (generato, stabile da un'estrazione all'altra),
    `osm_type` (`node` o `way`), `osm_id`, unici insieme.
  - **Cosa:** `kind` (`spot` per `sport=*`, `club` per `club=sailing`,
    `marina` per `leisure=marina`), `sports` (almeno uno dei quattro;
    circoli e porti hanno sempre la vela).
  - **Dove:** `point` (`geography(Point)`, indice GIST su
    `(point::geometry)` dall'inizio); una via è il centro dei suoi nodi.
  - **Altro:** `name` e `place` (1–120; il luogo da `addr:city`, se no da
    `is_in`), `updated_at`.
- **Chi la scrive:** solo l'estrazione (`water_sport_spots_extract.py`), che
  rimpiazza ogni riga per oggetto. Con `--clean` toglie gli spot non
  riscritti in quel giro.
- **Nessun dato degli utenti**: le stesse righe per tutti. «Your outings
  here» si conta a ogni richiesta dalle sole corse di chi chiede, e non si
  tiene. Una tabella nuova e vuota. Test in `test_water_sport_spots.py` e
  `test_water_sport_spots_extract.py`.

Migrazione `0107_client_keys.sql` (TASK-569 parte D, ADR-0445; numero del
Coordinatore). **La chiave del telefono** di un messaggio di gruppo e di
una lezione di yoga (`API.md` «La chiave del telefono»):

- `group_messages.client_key` e `yoga_classes.client_key`: `text`, `NULL`
  senza chiave, `CHECK (client_key ~ '^[A-Za-z0-9_-]{8,64}$')`.
- Indici unici parziali `WHERE client_key IS NOT NULL`:
  `group_messages_client_key` su (`group_id`, `sender_id`, `client_key`) e
  `yoga_classes_client_key` su (`teacher_id`, `client_key`). Una riga
  senza chiave (le app di prima) non viene mai rifiutata.
- Colonne senza default: nessuna riga riscritta. Gli indici sono normali,
  nella transazione della migrazione: le due tabelle sono giovani (0094,
  0098) e piccole, le scritture si fermano solo per quel momento. Test in
  `test_group_chat.py` e `test_yoga_classes.py`.

Migrazione `0119_sailing_routes.sql` (TASK-533 parte G2b, ADR-0448; il
numero è del Coordinatore, prima di 605 che prende la `0120`):

- **`favorites_activity_check`** si allarga a `sailing`, letto e riscritto
  come fa la `0068`: le attività di prima restano, nel loro ordine.
  `runs` e `group_runs` prendono la vela dalla `0095`; `run_bests` resta
  com'è (nessun record).
- Solo un controllo allargato: le righe che ci sono lo passano tutte, ed
  è sicuro sul database in uso. Un'app che non dice `sail_routes` non
  riceve mai uno di questi preferiti (`reads.py`). Test in
  `test_sailing_routes_api.py`.

Migrazione `0131_prevention_posts.sql` (TASK-634 parte C, ADR-0481,
`API.md` «Prevention posts»; numero del Coordinatore). Sul server dal passo
54:

- **`drawings.prevention`** (`jsonb`, senza valore di partenza): la routine
  di «Prevenzione» finita e pubblicata, cioè zona, minuti e chiavi degli
  esercizi, controllati da `prevention_posts.py`. `NULL` per ogni altro
  disegno.
- `drawings_prevention_post_check`: una riga con `prevention` non ha corsa,
  notte, scheda, routine né ricetta, è pubblicata ed è `everyone` o
  `followers`. È aggiunto `NOT VALID`, con `lock_timeout` di 5 secondi: non
  legge la tabella, e le righe di prima, tutte `NULL`, lo rispettano.
- Nessuna tabella nuova: foto, reazioni, commenti e segnalazioni sono
  quelli dei disegni. Con «Post to Feed» spento non nasce nessuna riga.

Migrazione `0134_group_run_invites.sql` (TASK-592 parte E4, ADR-0456,
`API.md` «Invite to an outing»; numero del Coordinatore):

- **`group_run_invites`** (`group_run_id`, `user_id`, `created_at`; chiave
  primaria i primi due): chi è stato invitato a un'uscita, che la vede
  anche senza seguire chi invita. `ON DELETE CASCADE` da `group_runs` e da
  `users`; un blocco cancella la riga (`outing_invites.on_block`). Indice
  su (`user_id`, `created_at`).
- **`group_runs_route_check`** rifatto: un'uscita senza percorso può stare
  anche **senza gruppo**, e lì `destination` può essere `NULL`. Dentro un
  gruppo resta obbligatoria. `city` è `''`.
- **`messages.attachment`** accetta anche `outing`; `messages.group_run_id`
  (`uuid`) **senza chiave esterna**, come `post_id` e `live_share_id`:
  quando la riga dell'uscita va via l'id non rimanda più a niente e la
  scheda è `null`. `messages_outing_check`: un `group_run_id` solo con
  `attachment = 'outing'`.
- I tre controlli sono `NOT VALID`, come dalla `0100`: ogni file è una
  transazione sola, quindi un `VALIDATE` qui terrebbe ferma la tabella lo
  stesso. Valgono per ogni riga scritta da adesso; quelle di prima
  passavano controlli più stretti, e la prova che li convalida è in
  `test_group_run_invites.py`.
- Le copie notturne tengono la tabella (`deploy/backup.sh` non cambia); la
  copia dei propri dati ha gli inviti ricevuti, mai i testi o il ritrovo
  dell'uscita di un altro.

Migrazione `0136_group_run_invite_declined.sql` (TASK-592 parte E4c,
ADR-0456, `API.md` «Invite to an outing»; numero del Coordinatore):

- **`group_run_invites.declined_at`** (`timestamptz`, `NULL`): quando chi è
  invitato ha toccato «Not going»; «I'm going» la riporta a `NULL`. La
  legge solo la fila del Feed (`group_runs.declined_sql`), mai `seen_sql`.
- `SET LOCAL lock_timeout = '5s'`: se la tabella è occupata la migrazione
  si ferma invece di aspettare, e l'API non parte; si riavvia e riprova.
- L'API di prima ignora la colonna: tornare indietro non chiede pulizia.

Migrazione `0137_pilates.sql` (TASK-676 parte A, ADR-0492; numero del
Coordinatore). **Una sessione di pilates**:

- `runs_activity_check` e `runs_track_check` prendono anche `'pilates'`,
  letti e allargati come nella `0110`: gli sport di prima restano tutti,
  nel loro ordine. La sessione fatta sta in `stretch_sessions` (`0079`),
  come per yoga.
- `group_runs_activity_check`, `favorites` e `run_bests` restano come sono:
  nessuna uscita di gruppo, nessun percorso da rifare, nessun record.
- Nessuna riga cambia. I due vincoli entrano `NOT VALID` in un solo `ALTER
  TABLE`: PostgreSQL non rilegge `runs`, quindi il blocco non dura di più
  con più corse. Le righe di prima li rispettano già (i vincoli si allargano
  soltanto) e ogni riga nuova è controllata. Niente `VALIDATE` nello stesso
  file: una migrazione è una transazione sola e il blocco durerebbe quanto
  la lettura.
- `SET LOCAL lock_timeout = '5s'`: se `runs` è occupata la migrazione si
  ferma invece di aspettare, e l'API non parte; si riavvia e riprova.
- L'API di prima non conosce `pilates`: tornando indietro, prima si
  guarda se ne sono state salvate. Test in `test_pilates_api.py`.

Migrazione `0138_live_map_made.sql` (TASK-592, scelta 28 dell'utente,
ADR-0456, `API.md` «La mappa Live»; numero del Coordinatore):

- **`live_map_shares.made_for_map`** (`boolean NOT NULL`, default `false`):
  la live l'ha fatta l'app da sola, per la mappa. La scrive il primo
  `PUT /me/live-shares/{id}/map`, come dice l'app; la legge
  `PUT /me/live-map` con `nobody`, che ferma solo quelle
  (`live_map._take_back`). `false` se l'app non lo dice e per le righe che
  ci sono già: la mappa non le ferma mai.
- Il default è costante, quindi la tabella non si riscrive.
  `SET LOCAL lock_timeout = '5s'`, come la 0136.
- L'API di prima scrive senza la colonna e prende `false`: tornare indietro
  non chiede pulizia. I dati della tabella restano fuori dalle copie
  notturne, come prima.

## Come si memorizza una traccia

In PostGIS, non come GPX su un disco: le domande «vicino a me» si fanno
nel database. Una corsa salvata ha due linee: quella con gli orari in
`runs`, che vede solo il proprietario (TASK-172), e quella senza orari in
`drawings`, scritta quando la titola o la pubblica, che vedono gli altri
(TASK-117; intera da ADR-0330). Gli orari stanno nella
coordinata M della traccia intera. Il GPX si scrive al volo quando serve.

## Copie di sicurezza

Da TASK-122 (ADR-0123, `DEPLOY.md` F.13): `pg_dump` ogni notte sul
server, nel servizio `backup` di `deploy/compose.yaml`, in
`data/backups/`, 13 giorni tenuti; mezz'ora dopo il servizio `offsite` le
manda in uno Storage Box Hetzner, separato dal server (scelta dell'utente,
aggiornamento del 2026-10-02), dove restano le stesse: quelle con più di
13 giorni spariscono anche lì. Così un account cancellato è fuori da ogni
copia entro 14 giorni. Senza Storage Box le copie restano sul server.
`backup.sh check` prova che una copia si ripristina, in un database a
parte; il ripristino vero è in `DEPLOY.md` F.13. ADR-0115 le voleva
nell'Object Storage di Oracle, che non c'è più (l'API è su Hetzner,
ADR-0111).

## Privacy dei dati di posizione

- Agli altri iscritti una corsa arriva solo pubblicata e tagliata, senza
  orari, pause né il percorso pianificato (TASK-117); un
  percorso consigliato parte dal punto mostrato, mai da quello vero, e non
  dice chi l'ha chiesto (ADR-0114).
- Senza account non si legge niente degli iscritti.
- Nel database non ci sono indirizzi IP; i log dell'API non hanno
  posizioni (ADR-0092).
- Cancellare l'account cancella tutto, subito; le copie di sicurezza lo
  perdono entro 14 giorni.
- Una corsa va a Strava solo quando il suo proprietario lo chiede, e solo
  all'atleta che lui ha collegato (TASK-187); a Strava si chiede il solo
  permesso di aggiungere attività, niente in lettura.
- Una posizione condivisa dal vivo (TASK-424) va a chi ha il link solo
  finché il link vale; poi si cancella, e non entra nelle copie di
  sicurezza.
- Età minima 16 anni.
Migrazione `0111_data_copies.sql` (TASK-574 parte A, ADR-0447; numero del
Coordinatore, dopo la `0110`). **Le copie dei propri dati**, «Scarica i miei
dati» (`API.md` «Account»):

- `data_copies`: `id` (uuid, anche il nome del file
  `data/media/copies/<id>.zip`), `user_id` (`users` `ON DELETE CASCADE`),
  `asked_at`, `ready_at`, `bytes`, `expires_at` (`ready_at` + 7 giorni). Le
  tre colonne della copia pronta sono tutte `NULL` o tutte presenti
  (`CHECK`): una riga senza `ready_at` aspetta in coda.
- Indici: `(user_id, asked_at DESC)` (lo stato e «una al giorno»), e
  parziale su `asked_at` delle righe in coda (il lavoratore).
- Lo ZIP **non** è nel database né nelle sue copie notturne: è un file del
  volume `data/media`, mai servito da Caddy, tolto dal giro orario dopo 7
  giorni e subito alla cancellazione dell'account.
- Una tabella nuova e vuota: nessuna riga esistente toccata. Test in
  `test_data_copy.py`, che fallisce anche se una tabella nuova con una
  colonna verso `users` non è classificata in `data_copy.USER_COLUMNS`.

Migrazione `0135_indoor_runs.sql` (TASK-672 parte S2, ADR-0489, `API.md`
«Indoor run»; numero del Coordinatore):

- **`runs`**: `runs_track_check` ammette una traccia nulla anche per
  `running`, `walking` e `cycling` (una corsa al chiuso aggiunta da Apple
  Salute). L'elenco non è riscritto: si legge quello che c'è nel database e
  si aggiungono i tre sport in coda, come la `0110`; rieseguita non cambia
  niente.
- Il vincolo è aggiunto `NOT VALID` con `lock_timeout` di 5 secondi: il
  blocco su `runs` dura il tempo di togliere e rimettere il vincolo, senza
  leggere la tabella. Non è validato nella migrazione (un file è una sola
  transazione): allarga soltanto, quindi ogni riga già tenuta lo rispetta, e
  le righe nuove sono controllate comunque.
- Nessuna tabella e nessuna colonna nuova: metri, secondi e battito sono
  quelli della corsa; `source` è sempre `file`.
