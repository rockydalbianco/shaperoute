# TASK-565 — Una richiesta non deve poter fermare il server

**Stato**: In corso · il 2026-12-05 in `main`: C1 #2034, E #2035 (solo il
file del repository), A+B+D #2042, C2 #2049, F2 #2069 (app, nell'OTA 37).
C1, C2 e A+B+D sul server col passo 43 (2026-12-05 11:41Z, `20384c34`);
OTA 37 uscita alle 11:26Z. Restano: il passo del Caddyfile vivo
(`out/TASK-565/Caddyfile-vivo-proposto`), col sì dell'utente; F1 (server delle mappe offline) qualche giorno dopo l'OTA 37,
col via del Coordinatore; la rilettura dei download di `/route-directions`
nei log (Coordinatore).
**Fase**: manutenzione · **Filone**: corsia piccola (scansione dei difetti
del 2026-12-05, gruppo G1)
**Branch**: parte 0 `docs/TASK-565-part-0` (senza PR, la raccoglie il
Coordinatore nel giro dei docs); poi una PR per parte
**ADR**: ADR-0443 (i tetti delle richieste: riquadro, distanza, pixel,
corpo, zone), dal Coordinatore il 2026-12-05 · **Migrazioni**: nessuna
**Numero**: dal Coordinatore (fork 4) il 2026-12-05, dopo il «Sì, tutti e
6» dell'utente alla scansione
**Si incrocia con**: TASK-553 (rifà `engine.zip`, #2026), TASK-559 (#2005
tocca `test_profile_photos.py` e `test_drawing_photos.py`), TASK-547
(`app.py`, #1888), TASK-347 (le parti E toccano il disegno a mano), TASK-486
(`gear.py`)

## Obiettivo

Tutti gli endpoint si chiamano con la sola chiave API, che è dentro l'app:
una richiesta fatta apposta non deve poter tenere occupato un worker per
minuti, scaricare mezza Italia da Overpass, consumare per tutti le mappe
offline del giorno o riempire la memoria del server (~666 MB liberi).

Alla fine ogni endpoint qui sotto ha un limite di grandezza, e oltre il
limite risponde con un errore che esiste già (`invalid_request`,
`map_data_unavailable`, `too_many_requests`). **Chi usa l'app normalmente
non vede niente di diverso**: i limiti stanno ben sopra quello che l'app
manda.

Fonte: `out/prova-app-2026-12-05/PROPOSTE.md`, «Gruppo 1», punti 2–6 (nella
copia principale, fuori dal repository).

**Fuori da questo task**: il punto 1-1 (parola lunga, `models.py` del
motore): aspetta TASK-553 M-c e la PR la unisce l'utente.

## Parte 0 — i punti, confermati su `origin/main` 9455b443

### 1-2 · `/route-directions` scarica una zona grande quanto si vuole

- `services/api/shaperoute_api/app.py:767` → `directions_of`
  (`line_directions.py:73`): `source.load(bbox_around(points))` senza
  limite al riquadro e senza guardare se la zona va scaricata.
- `points` ha `max_length=50_000` (`line_directions.py:33`), ma due punti
  Milano–Roma bastano: il riquadro è tutto ciò che sta fra loro.
- `/way-back` invece controlla (`way_back.py:133`, `_not_kept` a `:141`)
  e risponde `map_data_unavailable` senza scaricare.

**Proposta** (solo `line_directions.py`, `app.py` non si tocca):

- `MAX_SIDE_M = 25_500`: il lato del riquadro, margine compreso, non supera
  mezza corsa più lunga (`running` arriva a 50 km: un'andata e ritorno di
  50 km sta in 25 km) più i due margini da 250 m. Oltre: **422
  `invalid_request`**, «the route spans more than 25.5 km».
- Nessun download: se `needs_download(bbox)` è vero, **503
  `map_data_unavailable`**, come `/way-back` (stessa funzione `_not_kept`,
  riusata o copiata). I percorsi di «Explore» vengono dal catalogo, cioè da
  zone già in cache: l'app non dovrebbe mai cadere qui. Se cadesse,
  `requestDirections` «never throws» (`apps/mobile/src/api/routeDirections.ts:21`):
  il percorso si vede lo stesso, senza indicazioni. La lettura sul server
  (sotto) dice se negli ultimi giorni una richiesta ha mai scaricato; se sì,
  si torna qui prima del codice.
- **Il dato manca** (lettura del Coordinatore del 2026-12-05, 08:50Z): il
  container era stato ricreato alle 08:15Z col passo 41, quindi il log aveva
  35 minuti e tutti i conteggi erano zero. Si tiene il 503 come `/way-back`;
  il Coordinatore rilegge fra qualche giorno (il passo 42 salva il log prima
  del deploy).
- **`line_directions.py` è dentro `engine.zip`** (lo importa `way_back.py`,
  che `on_phone.py` usa): la parte A cambia lo zip, quindi va nella stessa
  PR di B e D, dopo la #2026. Toccare invece `app.py` vorrebbe dire entrare
  nel file di TASK-547.

### 1-3 · `/stroke-matches`: `from` senza limite di distanza

- `stroke_matches.py:105`: il tratto è limitato a `MAX_STROKE_M = 10_000`
  (`:49`), `from_` passa solo `check_start` (`:102`).
- `match_stroke` (`stroke_matches.py:145`, il `load` a `:150`) carica
  `area_around([*line, from_])`: un `from` a Roma per un tratto a Trento è
  un riquadro di 500 km, caricato sotto il lock della zona
  (`graphs.py:123`).

**Proposta**: `from` al massimo `MAX_STROKE_M` (10 km) dal primo punto del
tratto, in linea d'aria; oltre: **422 `invalid_request`**, «`from` is more
than 10 km from the stroke's first point». `from` è dove è finito il tratto
prima, e un disegno è di pochi km: nessun disegno vero ci arriva. Così il
riquadro resta sotto i ~20 km di lato, come un download della rete
(`network.DOWNLOAD_MAX_SIDE_M`).

Attenzione: `stroke_matches.py` gira anche sul telefono (lo importa
`on_phone.py:46`), quindi è dentro `engine.zip`: la PR rifà
`apps/mobile/assets/engine/engine.zip` per ultimo, dopo TASK-553 (#2026
tocca lo stesso file). Il telefono darà lo stesso 422: il tratto resta un
fantasma, come oggi per un tratto oltre i 10 km.

### 1-4 · GET `/phone-zones/{network}` mette in coda download

- `phone_zone_api.py:150-152`: senza zona attorno al punto, il GET chiama
  `missing.ask(network, point, phone_of(request))`, che mette in coda un
  download Overpass (`phone_zone_places.py:187`, `PlaceBuilds.ask`).
- Il tetto: `PLACES_A_DAY = 3` a telefono, `SERVER_PLACES_A_DAY = 20` per
  tutto il server (`phone_zone_places.py:64,67`), contati da `TrafficCap`.
- Il telefono è `phone_of(request)` (`phone_zone_cap.py:93`): l'header
  `X-Phone-Id` se c'è, altrimenti l'indirizzo IP. Sette id inventati
  esauriscono i 20 del giorno: poi `POST /phone-zones/{network}/places`
  (le mappe offline che l'utente tiene) dà 429 a tutti fino a mezzanotte
  UTC.
- Dato utile: **l'app vera non manda `X-Phone-Id` sul GET senza
  `prefetch`** (`apps/mobile/src/engine/zones.ts:418`, solo con
  `prefetch`); lo manda sul POST dei luoghi (`keptPlaces.ts:262`). Né il GET
  né il POST mandano il token dell'account.

**Scelta dell'utente del 2026-12-05** (chiesta dalla sessione della
scansione, local_132273f4; riferita dal Coordinatore, che la rilegge nel
transcript dello scan prima di armare la PR): «Sì, così» a «solo un
account chiede una zona offline nuova». Vuol dire:

- le zone già pronte si scaricano **senza account, come oggi**;
- solo una zona che il server deve ancora costruire richiede un account:
  `POST /phone-zones/{network}/places` senza token valido risponde **401
  `not_signed_in`** e non mette niente in coda;
- il GET **non mette più in coda** uno scarico (resta 404 `NO_ZONE` quando
  la zona non c'è);
- il tetto di 3 al giorno si conta **per account** (`user:<id>`), non per
  `X-Phone-Id`; quello del server resta 20;
- senza account l'app spiega che serve entrare per chiedere una zona nuova
  (parte F2, testo sotto).

Scartata la strada «senza account» (contare per indirizzo IP e dividere le
20 zone fra GET e luoghi), che non cambiava l'app.

**La zona attorno al telefono** (TASK-214 parte G) — *deciso dall'agente
su delega dell'utente, coerente con la scelta dell'utente del 12-05; via
del Coordinatore il 2026-12-05*: il GET **con un token valido** continua a
mettere in coda la zona attorno al telefono, contata nei 3 al giorno
dell'account; senza token no. L'app manda il token anche sul GET. La scelta
dell'utente è «solo un account chiede una zona nuova», non togliere la
parte G a chi ha un account: chi è entrato continua come oggi.

**L'ordine** (Coordinatore, 2026-12-05): l'app di oggi non manda il token,
quindi F1 sul server prima dell'OTA di F2 toglierebbe le zone nuove anche a
chi ha un account. Si fa **F2 → OTA → qualche giorno → F1** col passo sul
server, senza interruttore: è la via più semplice (niente variabile in
`deploy/.env`, niente doppio percorso nel codice). Finché F1 non c'è, il
server ignora il token su queste due chiamate e l'app nuova funziona come
oggi. F resta l'ultima parte, dopo A, C1, C2, B+D, E.

**Cosa cambia nel codice.** L'app oggi non manda il token né sul GET
(`zones.ts:412-419`) né sul POST dei luoghi (`keptPlaces.ts:259-263`):
- **F1, server**: `phone_zone_api.py` (GET in coda solo con token), `phone_zone_places.py` (`ask` con la persona dell'account, POST
  con utente obbligatorio → 401), un utente facoltativo dal token in un
  file nuovo `services/api/shaperoute_api/optional_user.py` (per non
  toccare `accounts.py`), nuovo
  `services/api/tests/test_phone_zone_account.py`. Le app di oggi senza
  token ricevono 401 sul POST: `keptPlaces.ts:281` lo tratta come «later»
  (riprova più tardi), quindi nessun errore, solo nessuna zona nuova finché
  non arriva l'OTA di F2.
- **F2, app**: `apps/mobile/src/engine/keptPlaces.ts` (token sul POST; 401
  → stato nuovo `sign_in`, non richiesto di nuovo finché si entra),
  `apps/mobile/src/engine/zones.ts` (token sul GET), `apps/mobile/src/engine/OfflineMapsSetting.tsx` (la riga e la
  nota), `apps/mobile/src/i18n/{it,de,es,fr}.ts`, i test accanto
  (`keptPlaces.test.ts`, `OfflineMapsSetting.test.tsx`). Poi OTA.

**Testo di F2 — approvato dall'utente il 2026-12-05** («Sì, approvo»),
nello stesso tono di «Accedi per condividere dal vivo» e «Riprovo più
tardi», già nell'app:

| | Riga del posto senza account | Nota sotto la lista, senza account |
|---|---|---|
| en | {posto} · Sign in to get this map | To ask for a new map, sign in. Maps already ready download anyway. |
| it | {posto} · Accedi per avere questa mappa | Per chiedere una mappa nuova, accedi. Quelle già pronte si scaricano comunque. |
| de | {posto} · Melde dich an, um diese Karte zu bekommen | Um eine neue Karte anzufordern, melde dich an. Fertige Karten werden trotzdem geladen. |
| es | {posto} · Inicia sesión para obtener este mapa | Para pedir un mapa nuevo, inicia sesión. Los mapas ya listos se descargan igualmente. |
| fr | {posto} · Connecte-toi pour obtenir cette carte | Pour demander une nouvelle carte, connecte-toi. Les cartes déjà prêtes se téléchargent quand même. |

La riga prende il posto di «Preparo la mappa…» per un posto che il server
deve ancora costruire; la nota appare solo senza account, sotto «Fino a
{count} posti.». La riga è grigia e non si tocca, come «Accedi per
condividere dal vivo» (scritto qui prima come «toccando la riga si apre
l'accesso»: cambiato in F2, #2069, e detto all'utente il 2026-12-05).

### 1-5 · Un PNG da 50 MP prende ~600 MB

- `profile_photos.py:52` `MAX_PIXELS = 50_000_000`, controllato a `:95`;
  `picture.draft(...)` a `:101` riduce solo i JPEG. Un PNG da 50 MP si apre
  intero: RGBA = 200 MB, più le copie di `exif_transpose`, `_opaque` e
  `fit`.
- Lo stesso `MAX_PIXELS` lo importano `drawing_photos.py:82` (controllo a
  `:180`) e `gear.py:73` (`:304`): stesso difetto.
- L'API gira in un solo processo uvicorn (i percorsi stanno in un pool a
  parte): un semaforo nel processo vale per tutto il server.

**Proposta**: un file nuovo `photo_limits.py` con
- `MAX_PNG_PIXELS = 12_000_000` (un PNG da 12 MP in RGBA = 48 MB): oltre,
  **422 `invalid_request`** con la frase che già c'è («image: at most 12
  megapixels, got N»). I JPEG restano a 50 MP: `draft` li apre già piccoli.
- un `threading.BoundedSemaphore(2)` attorno all'apertura e alla riduzione:
  al massimo due foto ridotte insieme. Chi aspetta più di 15 s riceve **429
  `too_many_requests`** con la frase di `TOO_MANY_PHOTOS` che già esiste.
Picco: ~2 × 100 MB invece di N × 600 MB. Un PNG oltre i 12 MP da un
telefono è raro (gli screenshot sono 3–4 MP, il selettore manda JPEG).

### 1-6 · Nessun limite alla grandezza del corpo

- `deploy/Caddyfile` (e sul server `/etc/caddy/Caddyfile`, Caddy 2.6.2):
  nessun `request_body max_size`.
- `POST /gpx` (`app.py:568`) prende `GpxRequestBody` (`schemas.py:504`), il
  cui `result: RouteResultBody` (`schemas.py:252`) ha `points`,
  `directions`, `alternatives` (ricorsivo), `on_foot`, `turns`,
  `placed_outline`, `warnings` senza `max_length` (solo `walks` ha
  `MAX_WALKS`). `to_gpx` scrive in XML ogni punto mandato.

**Correzione della scansione — 12 MB in Caddy romperebbero l'app**: i corpi
veri più grandi sono
- i video dei messaggi, fino a `VIDEO_MAX_BYTES = 40_000_000`
  (`messages.py:144`), su `POST /me/message-media` (`message_media.py:510`,
  letto a pezzi con il suo limite, `_body` a `:468`);
- le immagini in base64: `MAX_IMAGE_BASE64` ≈ 13,4 MB
  (`schemas.py:41-42`) per i percorsi da immagine, le foto del profilo, dei
  post e dell'attrezzatura.

**Proposta**:
- **Caddy** (passo sul server, lo prepara il Coordinatore, sì
  dell'utente): nel blocco del sito dell'API `request_body { max_size 16MB }`
  e, prima, per `path /me/message-media*` `max_size 45MB`. Oltre: Caddy
  risponde 413 da solo (senza il nostro corpo d'errore: l'app vera non ci
  arriva mai). Il sito `getmuw.app` non cambia. Stessa riga in
  `deploy/Caddyfile` del repository, perché resti uguale al server.
- **`/gpx`**: un `model_validator` su `GpxRequestBody` (non su
  `RouteResultBody`, che è anche la *risposta* dei percorsi: un
  `max_length` lì farebbe un 500 su un risultato vero, come è successo con
  `walks`, gruppo 3 punto 1). Limiti: `points` ≤ `MAX_ROUTE_POINTS`
  (50 000, `schemas.py:518`) per il risultato e per ogni alternativa;
  `alternatives` ≤ 3 e senza alternative dentro; `directions` ≤ 10 000;
  `turns` ≤ 1 000; `on_foot` ≤ 1 000; `placed_outline` ≤ 50 000 punti in
  tutto; `warnings` ≤ 50. Oltre: **422 `invalid_request`** che dice quale
  lista. `schemas.py` è dentro `engine.zip`: la PR lo rifà per ultimo, dopo
  TASK-553.
- Resta (non in questo task): un corpo JSON da 16 MB viene comunque letto
  da `json.loads` prima di ogni controllo. Se servisse un tetto più basso
  per le sole rotte JSON, prima va misurato il corpo vero più grande (le
  attività lunghe): oggi né l'API né Caddy lo scrivono nel log.

## Le parti (una PR ciascuna)

| Parte | Punto | File | Note |
|---|---|---|---|
| A | 1-2 | `services/api/shaperoute_api/line_directions.py`, nuovo `services/api/tests/test_route_directions_limits.py`, `apps/mobile/assets/engine/engine.zip` | nella PR di B + D (un solo zip), dopo #2026 |
| B | 1-3 | `services/api/shaperoute_api/stroke_matches.py`, nuovo `services/api/tests/test_stroke_matches_limits.py`, `apps/mobile/assets/engine/engine.zip` | dopo #2026 (553); zip per ultimo |
| C1 | 1-5 | nuovo `services/api/shaperoute_api/photo_limits.py`, `profile_photos.py`, nuovo `services/api/tests/test_photo_limits.py` | #2034; copre anche la foto dei gruppi (`groups.py` usa `square_jpeg`) |
| C2 | 1-5 | `drawing_photos.py`, `gear.py`, `services/api/tests/test_photo_limits.py` | dopo C1 in `main` (`gear.py` libero: 486 Done) |
| D | 1-6 | `services/api/shaperoute_api/schemas.py` (`GpxRequestBody`), nuovo `services/api/tests/test_gpx_limits.py`, `apps/mobile/assets/engine/engine.zip` | una sola PR con A e B, un solo zip per ultimo, dopo #2026 |
| E | 1-6 | `deploy/Caddyfile` + passo sul server | #2035; Caddyfile vivo proposto in `out/TASK-565/Caddyfile-vivo-proposto`; il passo lo prepara il Coordinatore |
| F2 | 1-4 | `apps/mobile/src/engine/keptPlaces.ts`, `zones.ts`, `OfflineMapsSetting.tsx`, `apps/mobile/src/i18n/{it,de,es,fr}.ts`, `keptPlaces.test.ts`, `OfflineMapsSetting.test.tsx` | prima di F1 (testo approvato il 12-05); poi OTA |
| F1 | 1-4 | `services/api/shaperoute_api/phone_zone_api.py`, `phone_zone_places.py`, nuovo `services/api/shaperoute_api/optional_user.py`, nuovo `services/api/tests/test_phone_zone_account.py` | qualche giorno dopo l'OTA di F2, col passo sul server |

Nessuna parte tocca `app.py`, `messages.py`, `matches.py`, `pitches.py`,
`tools/`, `ci.yml`. Docs di chiusura (`API.md` per i nuovi 422/503,
`DEPLOY.md` per Caddy, `DECISIONS.md`) nel giro dei docs del Coordinatore.

Passi sul server: A, B, C, D, F1 vanno con il prossimo aggiornamento
dell'API; E è un `caddy validate` + `systemctl reload caddy` (l'API non si
ferma). B e D cambiano `engine.zip`, F2 è l'app: arrivano sui telefoni con l'OTA.

## Letture sul server (le esegue il Coordinatore)

`out/TASK-565/leggi-server.sh` nella copia principale, solo letture: il
Caddyfile e la versione di Caddy, la memoria libera, quante
`/route-directions` hanno messo più di 20 s (cioè hanno scaricato) negli
ultimi 7 giorni, quante zone il GET ha messo in coda e quanti 429 hanno dato
i luoghi.

## Criteri di accettazione

- [ ] Ogni limite qui sopra ha un test deterministico (sotto e sopra il
      limite, con l'errore e il codice giusti).
- [ ] `test_same_routes` non serve: nessuna parte tocca il motore.
- [ ] Le richieste dell'app vera (fixture di `packages/shared-types`)
      passano come prima.
- [ ] `engine.zip` rifatto per ultimo nelle parti B e D, e il test del
      motore sul telefono verde.
- [ ] Passo di Caddy fatto col sì dell'utente: 413 oltre i 16 MB, un video
      da 40 MB passa ancora.
