# TASK-616 — Il meteo dell'uscita di gruppo

**Stato**: In corso · 0 chiusa (2026-12-17), A in `main` (#2360) e sul
server (passo 53); **B = #2551** (app, accesa solo nella preview), pronta a
CI verde; poi N1–N5 lato server (bozza, per il passo 55), P al turno privacy,
C (accensione) col sì dell'utente
**Fase**: 5 · **Branch**: `docs/TASK-616-part-0` (spinto senza PR, nel lotto
del Coordinatore)
**ADR**: ADR-0477 (accettata il 2026-12-17) · numero dal Coordinatore (fork 7)
**Migrazione**: nessuna (niente si salva per utente: solo la cache in memoria
di MET Norway che c'è già)
**Rimanda a**: TASK-495 / ADR-0402 (gruppi e uscite), TASK-309 / ADR-0269
(corse di gruppo), TASK-406 / ADR-0338 (`resort_weather.py`), TASK-410 E /
ADR-0340 (`run_weather.py`, il meteo di un post); proposta 2 del giro
prodotto del 2026-12-12, approvata dall'utente («Sì, tutte e 4»).

## Obiettivo

Sulla pagina di un'uscita di gruppo, nelle 48 ore prima della partenza, la
previsione di MET Norway **al punto d'incontro e all'ora d'incontro**:
temperatura, cielo, vento, pioggia, e la fonte. Risponde alla prima domanda
della chat di ogni gruppo («si va anche se piove?») senza uscire dall'app.

Solo numeri e fonte: **mai** «si può uscire», «tempo buono» o consigli.

## Da dove viene

- Proposta 2 del giro prodotto del 2026-12-12 (note delle sessioni,
  `scan-2026-12-12/PROPOSTE-2.md`), con il controllo dei doppioni: nessun
  meteo in `groupRuns/` né in `groups/`, nessun task file, PR, branch o
  sessione. Ricontrollato il 2026-12-17: nessun `TASK-616`, nessun branch.
- Numero dal Coordinatore; via dell'utente il 2026-12-17 («Sì, avviala»),
  in coda dopo 610 A (#2318, in `main`).

## Cosa vede l'utente

Nella pagina dell'uscita (`GroupRunPage`), sotto ora e punto d'incontro,
una card piccola come quella del meteo di un post (`feed/PostWeather.tsx`):

```
Weather at the meeting point
☁️ 14°      Forecast for 19:00
Wind 12 km/h · Rain 0.4 mm
MET Norway · updated 13:05
```

- **Più di 48 ore prima**: niente card (domanda D2 per la riga che lo dice).
- **Nelle 48 ore**: la card, con l'ora di MET Norway che contiene l'ora
  d'incontro.
- **Dalla partenza in poi** (iniziata, finita, annullata): niente card.
- **MET Norway non risponde** e c'è una risposta vecchia: la card con la
  riga «Older forecast: MET Norway is not answering.» (testo che c'è già).
  Senza nessuna risposta: niente card, nessun errore.
- Unità: °C/km/h/mm con i km, °F/mph/in con le miglia, come il meteo dei
  post.

Vale per tutte le pagine `GroupRunPage`: le corse di gruppo (TASK-309) e le
uscite dei gruppi, con percorso o senza (domanda D4).

## Come funziona oggi (da riusare)

- `resort_weather.py`: `MetTransport` (Locationforecast 2.0 compact, il
  server chiede, mai il telefono; `User-Agent` «MuW/1.0
  (https://getmuw.app)» più il contatto da `SHAPEROUTE_MET_CONTACT`,
  nessun dato personale; timeout 4 s), `ResortWeather` (cache per
  luogo/quota fino a `Expires`, poi `If-Modified-Since`; al più 4000
  luoghi; risposta vecchia se MET tace). Le ore singole coprono circa i
  primi due giorni e mezzo; dopo, passi di sei ore.
- `run_weather.py` (TASK-410 E): stessa istanza su `app.state.run_weather`,
  messa solo da `__main__` (`install_run_weather`): un'app dei test non va
  mai in rete. Punto arrotondato a 2 decimali (~1 km), senza quota;
  `hour_of`, `weather_of` (limiti di temperatura, vento, simbolo).
- `group_runs.py`: `seen_sql(viewer)` dice chi vede un'uscita (organizzatore;
  gli altri se non nascosta, nessun blocco, gruppo o follower come da
  ADR-0269/0402); `start` è il punto d'incontro (primo punto del percorso o
  punto scelto sulla mappa); `starts_at`, `cancelled_at`, `OVER_AFTER`.
- App: `feed/PostWeather.tsx`, `sportSigns/WeatherIcon.tsx` (simbolo MET →
  segno), le etichette di `feed/postSections.ts` (°F con le miglia, vento).

## Il piano tecnico (scelte dell'agente su delega, da ADR)

### 1. La rotta

`GET /group-runs/{id}/weather` in un modulo **nuovo**
`outing_weather.py` (niente modifiche a `group_runs.py`):

- **401** senza sessione; **404** per chi non vede l'uscita, come un id che
  non c'è: `seen_sql('%(viewer)s')` e il filtro `X-MuW-Reads` stanno nel
  `WHERE` della stessa query che legge punto e ora, mai un controllo dopo.
- Risposta `{ "weather": … | null, "source": "MET Norway" }`, con
  `weather` = `{ at, temperature_c, symbol, wind_ms, precipitation_mm,
  updated_at, stale }`. `null` fuori finestra, senza ora di MET che la
  copre, senza `run_weather` installato (i test, un server senza rete),
  con MET muto e niente in cache.
- Una sola query in sola lettura; niente scritto nel database.

### 2. La finestra e l'aggiornamento

- Finestra: `starts_at - 48 h ≤ adesso < starts_at`, non annullata.
- L'ora: quella di MET che contiene `starts_at` (`time ≤ starts_at <
  time + 1 h`); senza ora singola (oltre le ore di MET) → `null`, niente
  passi di sei ore (non hanno il vento).
- L'app chiede all'apertura della pagina e a ogni ritorno sulla pagina
  (focus), mai a intervalli. La cache del server fa il resto.

### 3. Cache e limiti

- Stessa istanza `ResortWeather` del meteo dei post (`app.state.run_weather`):
  stessa cache, stesso `User-Agent`, stessi `Expires`. Chiave: punto
  arrotondato a **2 decimali** (~1 km), quota `None`: le uscite vicine e i
  post vicini condividono la stessa chiamata.
- Al più una chiamata a MET per punto ogni ~30 minuti (il loro `Expires`),
  chiunque guardi; il tetto di 4000 luoghi in cache vale per tutti.
- `resort_weather.py` riceve un metodo pubblico piccolo che dà le ore di un
  luogo dalla stessa cache (oggi `forecasts` taglia a 24 ore; l'uscita può
  essere a 48). Le stazioni e i post non cambiano: test di prima verdi.
- I limiti di lettura di `run_weather.weather_of` (temperatura −90…60 °C,
  vento ≤ 120 m/s, simbolo ≤ 64) si riusano.

### 4. Senza previsione

Card assente, nessun messaggio d'errore; con risposta vecchia, la riga
«Older forecast…». Un errore di rete dell'app: card assente (il resto della
pagina non dipende dal meteo).

### 5. Attribuzione

MET Norway chiede il credito (CC BY 4.0): riga «MET Norway · updated
{time}» sulla card (domanda D3) e la riga dei crediti in «About» allargata
alle uscite («Services of others»).

### 6. Privacy

A MET Norway va **solo** il punto d'incontro arrotondato a ~1 km, che i
membri vedono già esatto; mai la posizione di qualcuno, mai nomi, mai chi
partecipa. Frase nuova nella «Privacy» (sotto), al turno della privacy del
Coordinatore, approvata dall'utente **prima del codice**.

### 7. Interruttore

`OUTING_WEATHER_ON` nell'app, **spento**: senza, la pagina è identica a
oggi e l'app non chiama la rotta. La rotta sul server risponde solo a chi
chiede, dal passo del server in poi.

### 7b. Le condizioni del Coordinatore (fork 7, 2026-12-17)

- Ordine: A appena chiusa la parte 0 (risposte dell'utente); B dopo 610 B2
  e 612 B su `GroupRunPage.tsx`; P nel turno privacy (coda: 482 E3 → 612 →
  603 C2 → 552 J → 616). A nel passo 53 del server o in quello dopo.
- `resort_weather.py` e `__main__.py` liberi (612 A tocca `app.py`, non
  `__main__`).
- La cache di MET dipende dal punto arrotondato, **mai dall'utente**.
- La **stessa 404** per un'uscita non vista e per una che non esiste
  (test).
- MET muto o lento: `weather: null` entro il timeout breve, **mai 500**
  (test con un trasporto che solleva e con uno lento).
- **Nessun log con le coordinate** (test sui log: né lat né lon nei
  messaggi).

### 8. Le PR piccole

- **A — server**: `outing_weather.py` (rotta, finestra, scelta dell'ora),
  il metodo pubblico in `resort_weather.py`, una riga in `__main__.py`,
  test deterministici (MET finto e orologio finto: 401, 404 per chi non
  vede — gruppo privato, blocco, nascosta, follower —, fuori finestra,
  iniziata, annullata, ora mancante, risposta vecchia, arrotondamento a 2
  decimali, una sola chiamata per due uscite vicine). Poi un passo del
  server (sì di Luca al Coordinatore).
- **B — app** (spenta): `outingWeatherApi.ts`, `OutingWeather.tsx`,
  `outingWeatherOn.ts`, la riga nella pagina, fixture, traduzioni. Poi OTA
  (sì di Luca al Coordinatore).
- **P — privacy** (turno del Coordinatore): la frase e la riga dei crediti
  nelle cinque lingue.
- **C — accensione**: `OUTING_WEATHER_ON = true` dopo le foto dal simulatore
  e la prova sul telefono, col sì dell'utente.

## File (mandati al Coordinatore il 2026-12-17, approvati lo stesso giorno)

A — server:
- nuovo `services/api/shaperoute_api/outing_weather.py`
- nuovo `services/api/tests/test_outing_weather.py`
- `services/api/shaperoute_api/resort_weather.py` (TASK-406/549, chiusi):
  un metodo pubblico
- `services/api/shaperoute_api/__main__.py` (un import e una riga)
- **non** si toccano `group_runs.py`, `app.py`, `push.py`, `data_copy.py`
- `docs/API.md` — solo nel lotto docs

B — app:
- nuovi `apps/mobile/src/groupRuns/weather/outingWeatherApi.ts`,
  `OutingWeather.tsx`, `outingWeatherOn.ts` (+ test)
- nuovo `packages/shared-types/fixtures/outing-weather.json`;
  `packages/shared-types/src/index.ts` solo se il contratto delle fixture
  vuole il tipo lì
- `apps/mobile/src/groupRuns/GroupRunPage.tsx` (una riga; + test), dopo 610
  B2 e 612 B
- le traduzioni dell'app (`apps/mobile/src/i18n/{it,de,fr,es}.ts`)

P — privacy:
- `apps/mobile/src/about/content/{en,it,de,fr,es}.ts`

## Domande di prodotto per Luca (una per volta)

- **D1 — Cosa mostra.** Proposta: temperatura, cielo (icona), vento e
  pioggia in **mm dell'ora** (la stessa risposta di MET che usiamo già). La
  **probabilità** di pioggia sta solo nella versione «complete» di MET, più
  pesante, e non dappertutto ora per ora: fuori da questa versione.
- **D2 — Prima delle 48 ore.** Proposta: una riga grigia «The forecast
  shows from 48 hours before.» al posto della card, così si sa che arriva.
- **D3 — La fonte sulla card.** Proposta: sì, «MET Norway · updated 13:05»
  sotto i numeri (il meteo dei post la tiene solo in «About»: qui è una
  previsione, l'ora dell'aggiornamento conta).
- **D4 — Su quali pagine.** Proposta: tutte quelle dell'uscita (corse di
  gruppo e uscite dei gruppi, con percorso o senza), per chi può vederle.
- **D5 — La frase della privacy e la riga dei crediti** (sotto).
- **D6 — I testi** (sotto).

## Testi da approvare (en / it / de / fr / es)

| # | en | it | de | fr | es |
|---|---|---|---|---|---|
| 1 | Weather at the meeting point | Meteo al punto di ritrovo | Wetter am Treffpunkt | Météo au point de rendez-vous | Tiempo en el punto de encuentro |
| 2 | Forecast for {time} | Previsione per le {time} | Vorhersage für {time} Uhr | Prévision pour {time} | Previsión para las {time} |
| 3 | Rain {amount} | Pioggia {amount} | Regen {amount} | Pluie {amount} | Lluvia {amount} |
| 4 | No rain | Niente pioggia | Kein Regen | Pas de pluie | Sin lluvia |
| 5 | MET Norway · updated {time} | MET Norway · aggiornata alle {time} | MET Norway · aktualisiert um {time} Uhr | MET Norway · mise à jour à {time} | MET Norway · actualizada a las {time} |
| 6 | The forecast shows from 48 hours before. | La previsione compare 48 ore prima. | Die Vorhersage erscheint 48 Stunden vorher. | La prévision s'affiche 48 heures avant. | La previsión aparece 48 horas antes. |
| 7 (VoiceOver) | Weather at the meeting point at {time}: {temperature}, wind {speed}, rain {amount} | Meteo al punto di ritrovo alle {time}: {temperature}, vento {speed}, pioggia {amount} | Wetter am Treffpunkt um {time} Uhr: {temperature}, Wind {speed}, Regen {amount} | Météo au point de rendez-vous à {time} : {temperature}, vent {speed}, pluie {amount} | Tiempo en el punto de encuentro a las {time}: {temperature}, viento {speed}, lluvia {amount} |

Riusati, già tradotti: «Wind {speed}», «Older forecast: MET Norway is not
answering.», le unità.

## La frase della privacy (da approvare PRIMA del codice)

Nuova, nella sezione dei servizi di altri, dopo quella del meteo dei post:

| en | it | de | fr | es |
|---|---|---|---|---|
| In the 48 hours before a group run or a group's outing, our server sends MET Norway its meeting point, rounded to about 1 km, to ask for the forecast of its hour; MET Norway does not get your name nor who goes. The forecast shows on the outing's page, for whoever can see it. | Nelle 48 ore prima di una corsa di gruppo o di un'uscita di un gruppo, il nostro server manda a MET Norway il suo punto di ritrovo, arrotondato a circa 1 km, per chiedere la previsione di quell'ora; MET Norway non riceve il tuo nome né chi partecipa. La previsione si vede sulla pagina dell'uscita, per chi può vederla. | In den 48 Stunden vor einem Gruppenlauf oder einem Ausflug einer Gruppe sendet unser Server MET Norway den Treffpunkt, auf etwa 1 km gerundet, um die Vorhersage für diese Stunde abzufragen; MET Norway erhält weder deinen Namen noch, wer teilnimmt. Die Vorhersage steht auf der Seite des Ausflugs, für alle, die ihn sehen können. | Dans les 48 heures avant une sortie de groupe, notre serveur envoie à MET Norway son point de rendez-vous, arrondi à environ 1 km, pour demander la prévision de cette heure ; MET Norway ne reçoit ni ton nom ni qui participe. La prévision apparaît sur la page de la sortie, pour qui peut la voir. | En las 48 horas antes de una salida de grupo, nuestro servidor envía a MET Norway su punto de encuentro, redondeado a cerca de 1 km, para pedir la previsión de esa hora; MET Norway no recibe tu nombre ni quién participa. La previsión se ve en la página de la salida, para quien pueda verla. |

Riga dei crediti («Services of others»), allargata:

| en | it | de | fr | es |
|---|---|---|---|---|
| The weather of posts, group outings and ski resorts comes from MET Norway (CC BY 4.0). | Il meteo dei post, delle uscite di gruppo e delle stazioni sciistiche viene da MET Norway (CC BY 4.0). | Das Wetter in Beiträgen, Gruppenausflügen und Skigebieten kommt von MET Norway (CC BY 4.0). | La météo des publications, des sorties de groupe et des stations de ski vient de MET Norway (CC BY 4.0). | El tiempo de las publicaciones, de las salidas de grupo y de las estaciones de esquí viene de MET Norway (CC BY 4.0). |

## Risposte dell'utente

- **D1** (2026-12-17): «Sì, mm» — temperatura, cielo, vento e pioggia in
  mm dell'ora; niente probabilità.
- **D2** (2026-12-17): «Sì, la riga» — più di 48 ore prima, al posto della
  card la riga grigia «The forecast shows from 48 hours before.» (testo 6).
- **D3** (2026-12-17): «Sì, sulla scheda» — la riga «MET Norway · updated
  {time}» (testo 5) sotto i numeri, oltre ai crediti in «About».
- **D4** (2026-12-17): «Sì, tutte» — su ogni `GroupRunPage`: corse di
  gruppo (TASK-309) e uscite dei gruppi, con percorso o senza.
- **D5** (2026-12-17): «Sì, approvo» — la frase della privacy e la riga dei
  crediti come nelle due tabelle sotto, nelle cinque lingue; entrano nel
  turno privacy del Coordinatore (parte P).
- **D6** (2026-12-17): «Sì, approvo» — i testi 1–7 della tabella, nelle
  cinque lingue.

## Dove si riparte (2026-12-25)

- **A** in `main`: #2360, merge 4c51ad6f; online col passo 53.
- **B — app** = #2551 (branch `feat/TASK-616-b-outing-weather`), lista dei
  file approvata dal Coordinatore (fork 7) il 2026-12-25:
  - nuovi `apps/mobile/src/groupRuns/weather/{outingWeatherApi.ts,
    OutingWeather.tsx, outingWeatherOn.ts}` + test,
    `groupRuns/GroupRunPageWeather.test.tsx`;
  - nuovi `packages/shared-types/src/outingWeather.ts`,
    `fixtures/outing-weather.json`, `test/outingWeather.test.ts`; una riga in
    `src/index.ts`;
  - nuovo `services/api/tests/test_outing_weather_fixture.py` (la fixture è il
    corpo dell'API);
  - `GroupRunPage.tsx` (import + la scheda sotto i km, prima delle note),
    `updates/previewOnly.test.ts` (una voce), i18n it/de/fr/es dopo
    `// end of TASK-628` (testi 1–7 di D6).
  - `GroupRunPage.tsx` lo tocca anche #2501 (592 E4b): il secondo che arriva
    unisce `main`.
- **Interruttore**: `OUTING_WEATHER_ON = isPreview()` (il posto di
  `OUTING_WEATHER_ON = false` del piano): acceso solo nell'app di prova, per
  le foto e la prova sul telefono; spento altrove, la pagina è come prima e
  non chiede niente.
- **Seguito server** (N1–N5) = #2556, bozza, branch `fix/TASK-616-n-met-pause`,
  per il passo 55, senza migrazioni (lista approvata dal Coordinatore il
  2026-12-25; revisione `out/coordinatore/review-2556.md`, corretta in
  c79e645b): la pausa dopo un errore di MET (60 s, o il `Retry-After` di
  429/503 in secondi o data HTTP, tetto 10 min, contata dalla fine della
  chiamata, vince la più lunga) la rispetta **solo** `series()` (le uscite);
  `forecasts()` (stazioni e meteo dei post) chiede sempre, come prima;
  `pause_of` non dà mai errore; N5 oltre 6 ore → `null`. File:
  `resort_weather.py`, `outing_weather.py`, `test_outing_weather.py` (N2,
  N3, N5), nuovi `test_resort_weather_pause.py`, `test_run_weather_pause.py`,
  `test_ski_resorts_pause.py`.
- **Da guardare prima di C** (Coordinatore, 2026-12-25): N5 conta da
  `updated_at`, come scelto da Luca. Prima di accendere la scheda per tutti,
  guardare `updated_at` in **una risposta vera di MET per Trento**: se anche
  da fresca ha spesso più di 6 ore, la domanda torna a Luca (contare invece
  dall'ultima conferma di MET). Vale per il server (`outing_weather.py`
  `MAX_STALE`) e per l'app (`outingWeatherApi.ts` `MAX_STALE_MS`, #2551).
- **P — privacy**: frase e riga dei crediti approvate (D5), al turno privacy
  del Coordinatore.
- **C — accensione**: dopo le foto dal simulatore e la prova sul telefono,
  col sì dell'utente; poi OTA.

### Scelte dell'agente nella parte B (su delega dell'utente)

- N5 anche nell'app: una previsione vecchia (`stale`) fatta da MET Norway più
  di 6 ore prima, o senza `updated_at`, non si mostra, già prima che il
  server dia `null` (seguito N5).
- «Forecast for {time}» scrive l'ora di MET Norway (`at`), non l'ora
  d'incontro: è l'ora di cui sono i numeri.
- L'app richiede al ritorno in primo piano (`AppState` «active»), mai a
  intervalli; un errore o un 404 non mostrano niente.
- Nella voce di VoiceOver (testo 7) «rain» è «0 mm» (o «0 in») quando non
  piove; senza vento o pioggia la voce elenca solo le righe che ci sono.

## Note della rilettura di #2360 (Coordinatore, 2026-12-18; non bloccano)

Testo intero: `out/coordinatore/review-2360.md` nel checkout principale.
Da fare con la parte B o in un seguito piccolo:

- **N1**: dopo un errore di MET, una pausa breve per luogo (~60 s) e il
  rispetto di 429/503: oggi, con MET muto e niente in cache, ogni apertura
  della pagina rifà la chiamata (fino a 4 s di un worker).
- **N2**: nel test della 404, anche un'uscita di un gruppo privato vista da
  chi non è membro.
- **N3**: i trasporti finti del `parametrize` costruiti dentro il test
  (fabbrica), non a livello di modulo.
- **N4**: docstring di `ResortWeather.series()`: l'arrotondamento per la
  privacy (~1 km) lo fa chi chiama.
- **N5** (prodotto, per la parte B): età massima di una previsione vecchia
  mostrata con «Older forecast…». Risposta dell'utente il 2026-12-18:
  «Sì, 6 ore» — oltre 6 ore da `updated_at` la scheda non si mostra (il
  server dà `weather: null`).

## Fuori da questa versione

- La probabilità di pioggia (MET «complete»), l'allerta meteo, il meteo
  lungo il percorso o all'arrivo.
- Una push «domani piove»: nessuna push nuova.
- La quota del punto d'incontro (MET usa il suo terreno; come per i post).
