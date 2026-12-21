# TASK-533 — Gli sport d'acqua: vela, windsurf, kitesurf, surf

**Stato**: In corso · parte 0 chiusa il 2026-12-02 (scelte dell'utente
fatte); parte A (solo server) in `main` il 2026-12-02 (#1858,
`a78b3f91`), la `0095` sul server dal passo 34 (2026-12-03); parte B in
corso dal 2026-12-03: B1 in `main` (#1877, `e4320d08`, sport spenti), B2
in `main` (#1883, `4b655022`), l'accensione B3 in `main` (#1919,
`c20b6ece`), B2b in `main` (#2047, `376cd96a`, 2026-12-05, senza aspettare #1798) e
B2c (#2055, `2d968eb3`); parte B chiusa, resta OTA 37 e prova sul telefono — vedi «Parte B —
dove siamo»; parte C
(«Today») in `main` il 2026-12-05: C1 server #1944 (`291d2fcf`, sul
server dal passo 40), C2 app #1952 (`271c1146`), C3 «Today» più ricca #1989
(`43061ff5`) — vedi «Parte C — dove siamo»
**Fase**: 5 · **Filone**: nuovo («Acqua»), fuori dai filoni del 2026-11-26:
l'ordine rispetto agli altri lo decide il Coordinatore con l'utente
**Branch**: parte 0 `docs/TASK-533-part-0`; poi una PR per parte
**ADR**: ADR-0428 · ADR-0448 per la parte G (dal Coordinatore, fork 4, il 2026-12-05) · numero del task e dell'ADR-0428 dal Coordinatore (fork 3)
il 2026-12-02
**Dipende da**: TASK-376 (il registro degli sport, ADR-0320), TASK-526 (la
modalità degli sport senza «Disegna», ADR-0421: la barra e il guscio),
TASK-479 H (il lavoro del vento sul server, ADR-0388), TASK-493 (la mappa
dei decolli: il modello della mappa degli spot)
**Si incrocia con**: TASK-370 C e TASK-527 (l'orologio), TASK-510 (i segni
a linea degli sport), TASK-528 (i riquadri della pagina «Data»), TASK-530
(la scheda dello store), TASK-447 e TASK-532 (`engine.zip`), `App.tsx` (i
turni li dà il Coordinatore), il server (ogni passo col sì dell'utente)

## Obiettivo

L'utente il 2026-12-02: altri sport («surf, barca a vela…»), poi «Ora
avvia gli sport d'acqua». Oggi sull'acqua MuW ha la canoa (`paddle`, che
disegna forme) e il nuoto (`swim`).

Alla fine: nel pannello degli sport, sotto «On the water», ci sono
**Sailing, Windsurf, Kitesurf, Surf**. Si registrano col telefono (in una
custodia stagna) o con l'orologio; mostrano i loro numeri in nodi; hanno
la loro modalità con «Today» e «Spots»; prima di uscire si legge il vento
previsto sull'acqua. Più avanti la vela disegna anche forme.

## Contesto da leggere

- `docs/sports/COME-AGGIUNGERE.md` (la ricetta, sezioni 0–5) e
  `docs/sports/CONDIVISO.md`.
- `tasks/TASK-526.md` e ADR-0421: la barra e il guscio delle modalità.
- `tasks/TASK-479.md` «Parte H» (righe del vento): il lavoro
  `shaperoute_api.winds`, il cron ogni 6 ore, `GET /winds`.
- `tasks/TASK-493.md`: la mappa dei decolli da OpenStreetMap
  (`flying_sites`, `flying_sites_extract.py`, `apps/mobile/src/takeoffs/`).
- `services/api/migrations/0079_stretching.sql`: come si allarga
  `runs_activity_check` senza riscriverlo.
- `apps/mobile/src/watch/watchSports.ts`, `tasks/TASK-370.md` parte C,
  `tasks/TASK-527.md`.

## Le scelte dell'utente (2026-12-02)

1. **Quali sport** («Tutti e quattro insieme»): vela, windsurf, kitesurf e
   surf escono insieme. Scartate «prima i tre a vento, poi il surf» e
   «solo windsurf e kite».
2. **I numeri di vela, windsurf e kite** («Nodi per tutti, miglia nautiche
   solo vela»): tempo, distanza, velocità media, velocità massima (la
   migliore tenuta 10 secondi: uno scatto del GPS non conta). Velocità
   sempre in **nodi**; distanza in **miglia nautiche** per la vela, in km o
   miglia (come da «Settings») per windsurf e kite. Nessun interruttore
   nuovo in «Settings».
3. **Il surf** («Onde dalla traccia, orologio appena c'è»): onde prese,
   onda più lunga (metri), velocità massima, tempo in acqua. Le onde si
   contano dalla traccia GPS, da qualunque parte arrivi (telefono in
   custodia o orologio): **è una stima** e la pagina lo dice. Sull'Apple
   Watch arriva con la prossima build nativa, su Wear OS con TASK-527.
   Il surf scrive velocità in km/h o mph e onde in metri, non in nodi
   (approvato con lo schizzo).
4. **Il vento** («Anche la mappa degli spot»): una scheda «Wind» ora per
   ora in nodi, con le raffiche e la freccia della direzione, per dove si è
   e per ogni spot; più una **mappa degli spot** presi da OpenStreetMap,
   come la mappa dei decolli. Solo numeri e frecce: nessun «buono»,
   «sicuro», «si esce». Il vento del parapendio (850–500 hPa, da 1500 m in
   su) sull'acqua non serve: si aggiunge il vento a 10 m dal suolo allo
   stesso lavoro sul nostro server, senza servizi terzi nuovi.
5. **Le pagine** («Come il parapendio: Oggi + Spot»): scelto uno dei
   quattro sport, la barra è **Home · Today · Spots · Explore · Profile**.
   «Today»: «Record your outing», il vento qui, l'ultima uscita, le uscite
   del mese, i record (velocità massima, uscita più lunga; per il surf più
   onde e onda più lunga). «Spots»: la mappa a pagina intera, il filtro per
   sport, un tocco apre la scheda dello spot col vento.
6. **L'avviso e l'accensione** («Avviso una volta, accesi appena pronti»):
   «Before you go out» una volta sola, alla prima uscita in uno dei quattro
   sport. I quattro sport si accendono insieme quando il server ha la
   migrazione e l'utente ha approvato le foto dal simulatore; il vento e la
   mappa degli spot si accendono dopo, ognuno col suo passo sul server.
7. **Si disegnano o si registrano** («La vela disegna, gli altri no»,
   domanda chiesta dal Coordinatore): windsurf, kitesurf e surf sono solo
   registrati, fuori dal gioco delle forme. **La vela disegnerà forme**
   sull'acqua, ma dopo («Vela subito registrata, "Disegna" dopo»): esce
   registrata con gli altri tre; «Disegna» è una parte a sé (G), con le
   misure del motore e una sua piccola parte 0 (distanze in miglia
   nautiche, avviso). Quando arriva si apre da un pulsante «Draw a route»
   in «Today» della vela, senza cambiare la barra.
8. **Lo schizzo e i testi** («Sì, approvo tutto»): le quattro schermate
   del canvas e l'Allegato A; «outing» / «uscita» per tutti e quattro, così
   si riusano i testi di TASK-526.

## Parte 0 — senza codice (una domanda per volta all'utente)

- [x] Quali sport e in che ordine — scelta 1.
- [x] Cosa registra ogni sport e in che unità — scelte 2 e 3.
- [x] Il vento e gli spot — scelta 4.
- [x] Dove vivono nell'app — scelta 5.
- [x] L'avviso e l'accensione — scelta 6.
- [x] Disegnati o registrati — scelta 7.
- [x] Schizzo delle schermate — approvato il 2026-12-02:
      https://claude.ai/artifact/C3JvS4fM243wYoj8YL7WFe (sorgenti in
      `out/TASK-533/canvas/` nel checkout principale). Quattro schermate:
      «Today» del windsurf, «Spots» con uno spot aperto, la registrazione
      in barca a vela, la fine di un'uscita di surf.
- [x] Testi nuovi in inglese — Allegato A, approvati il 2026-12-02.
- [ ] Lista dei file per parte al Coordinatore (qui sotto, provvisoria) e
      l'ordine rispetto agli altri filoni.

## Allegato A — testi nuovi in inglese (approvati 2026-12-02)

Già nell'app e riusati: «On the water», «Record your outing», «Last
outing», «{count} outing(s)», «Longest outing», «Your best», «This month»,
«Top speed», «Avg speed», «Speed», «Distance», «Time», «Wind», «{source} ·
run of {time}», «© OpenStreetMap contributors», «Got it», «Outings mode».

| Inglese | Italiano | Dove |
|---|---|---|
| Sailing | Vela | nome dello sport («Sail» è già la vela dell'attrezzatura) |
| Windsurf | Windsurf | nome dello sport |
| Kitesurf | Kitesurf | nome dello sport |
| Surf | Surf | nome dello sport |
| Spots | Spot | tab e titolo |
| Search spots | Cerca spot | mappa degli spot |
| Gusts {speed} | Raffiche {speed} | scheda del vento |
| kn | kn | unità, uguale in ogni lingua |
| NM | NM | unità, uguale in ogni lingua |
| Wind not available | Vento non disponibile | scheda del vento senza corsa del modello |
| Your outings here: {count} | Le tue uscite qui: {count} | scheda dello spot |
| Waves | Onde | surf |
| Longest wave | Onda più lunga | surf |
| Most waves | Più onde | record del surf |
| Time in the water | Tempo in acqua | surf |
| Before you go out | Prima di uscire | titolo dell'avviso |
| Waves are counted from your GPS track: an estimate. Keep your phone on you, in a waterproof case. | Le onde sono contate dalla traccia GPS: è una stima. Tieni il telefono addosso, in una custodia stagna. | fine uscita di surf |
| MuW records your session and shows the forecast wind: it does not tell you whether to go out. Go with your own gear, skills and judgement, and check the conditions before you set off. | MuW registra la tua uscita e mostra il vento previsto: non ti dice se uscire. Vai con la tua attrezzatura, la tua esperienza e il tuo giudizio, e controlla le condizioni prima di partire. | testo dell'avviso |

Tedesco, francese e spagnolo con ogni parte di codice, col sì dell'utente.
I testi per il lettore di schermo (la direzione del vento, i tab) e quelli
dell'orologio nascono con la loro parte e passano dall'utente. «Draw a
route» e l'avviso della vela che disegna appartengono alla parte G.

## Ordine delle parti (proposto, da confermare col Coordinatore)

- **A — i quattro sport nel registro** (motore no; contratto, API,
  migrazione, profilo dell'app nascosto): le attività `sailing`,
  `windsurfing`, `kitesurfing`, `surfing`, registrate senza forma
  (`record_only`), con la traccia. **Server prima dell'app**: la
  migrazione allarga `runs_activity_check` (la traccia c'è, quindi
  `runs_track_check` resta com'è). Passo sul server col sì dell'utente.
- **B — registrare, coi numeri** (app): nodi e miglia nautiche, la
  velocità massima su 10 secondi, le onde del surf dalla traccia, l'avviso
  «Before you go out», le righe in `settings/sport.ts` e
  `sportFamilies.ts`, i segni degli sport. Foto dal simulatore, poi
  l'accensione dei quattro insieme.
- **C — la modalità «Today»** (app): i quattro sport nel guscio di
  TASK-526, «Today» con registrare, ultima uscita, mese e record. Dopo
  TASK-526 A (il guscio in `App.tsx`).
- **D — il vento a 10 m** (server, poi app): il campo a 10 m e le raffiche
  nel lavoro `winds`, `GET /winds` che li dà, la scheda «Wind» in «Today».
  Passo sul server col sì dell'utente.
- **E — la mappa degli spot** (server, poi app): la tabella degli spot da
  OpenStreetMap, l'endpoint per riquadro, il tab «Spots», la scheda dello
  spot col vento e «Your outings here». Migrazione e passo sul server.
- **F — l'orologio**: i quattro sport sull'Apple Watch con la prossima
  build nativa (TASK-370 C), il surf registrato dal polso; Wear OS con
  TASK-527.
- **G — la vela disegna**: piccola parte 0 sua (distanze, avviso), le
  misure col banco `tools/sport_bench/`, poi motore, contratto, API e app
  come uno sport disegnato (`COME-AGGIUNGERE.md`, sezioni 1–4).

A e B portano gli sport agli utenti; C, D, E si possono fare in
quest'ordine o in parallelo se i file non si toccano; F e G non bloccano
niente.

## Da verificare prima del codice

1. **Il vento a 10 m nei due modelli**: ICON-D2 ha `u_10m`, `v_10m` e la
   raffica `vmax_10m`; va controllato che ECMWF open data dia `10u`, `10v`
   e la raffica (`10fg`) negli stessi file già scaricati, e quanto pesano
   in più disco e tempo per corsa (oggi ~18 MB + ~4 MB tenuti, ~6 minuti
   per modello).
2. **Dove il vento è fine e dove no**: ICON-D2 è ritagliato sulle Alpi
   (43,5–48,5 N, 4,5–17,5 E: Garda e alto Adriatico sì). Il resto delle
   coste cade su ECMWF a 0,25° (~25 km), grezzo per le brezze di costa:
   misurare se allargare il ritaglio di ICON-D2 o aggiungere ICON-EU
   (~7 km), sempre DWD. La scheda dice comunque fonte e corsa.
3. **Gli spot su OpenStreetMap**: contare su Europa e USA `sport=sailing`,
   `sport=windsurfing`, `sport=kitesurfing`, `sport=surfing`,
   `leisure=marina`, i circoli (`club=sailing`); se sono pochi o sporchi,
   dirlo all'utente prima di costruire la mappa (scelta 4).
4. **La privacy**: la frase sul vento (#1636) copre la richiesta del vento
   per un posto? «Your outings here» usa solo le uscite dell'utente. Ogni
   frase nuova passa dall'utente prima della produzione.
5. **Le onde del surf**: soglie di velocità, durata e direzione verso riva
   da tarare su tracce vere (dell'utente o GPX pubblici con licenza
   adatta); una riga in `docs/PROVE-SUL-CAMPO.md`. Senza tracce vere il
   conto resta dichiarato «stima».
6. **La velocità massima su 10 secondi** col GPS del telefono (un punto al
   secondo) e con quello dell'orologio.
7. **`GET /me/sport-outings`** (TASK-526 A1): accetta le quattro attività
   nuove e dà la velocità massima e, per il surf, onde e onda più lunga?
   Se servono campi nuovi è una parte server in più (dove si salvano i
   numeri del surf: `stats` della corsa o una tabella sua).
8. **Salute, Strava, calorie**: i numeri di Apple (`sailing` 38,
   `surfingSports` 45; windsurf e kite senza tipo proprio), di Health
   Connect (vela, surf), i tipi Strava (`Sail`, `Windsurf`, `Kitesurf`,
   `Surfing`), i MET del Compendium 2024.
9. **Le app vecchie**: i post dei quattro sport non arrivano a chi non li
   sa leggere (`X-MuW-Reads`, ADR-0328, `reads.py`).
10. **`engine.zip`**: i moduli `shaperoute_api/sports/*.py` vanno sul
    telefono dentro lo zip; si rigenera per ultimo, d'accordo con TASK-447
    e TASK-532 che lo toccano.
11. **Il telefono in custodia stagna**: precisione del GPS, schermo
    bloccato, tocchi con le dita bagnate (pausa e fine).
12. **L'impronta iOS**: A–E non hanno codice nativo; F sì (orologio).
13. **L'attrezzatura** (TASK-486): «Sail», «Board», «Boat», «Wetsuit»
    esistono già; legarle ai quattro sport è fuori da questo task.
14. **La scheda dello store** (TASK-530): i quattro sport vi entrano solo
    quando sono accesi, col sì dell'utente.

## Parte A — dove siamo (2026-12-02)

**PR #1858** (`feat/TASK-533-a-water-sports-api`): i quattro sport sul solo
server, prima del contratto, sulla strada dell'alpinismo (TASK-463 parte A,
ADR-0373). L'utente il 2026-12-02: «Avvia la parte A»; via del Coordinatore
lo stesso giorno, migrazione `0095_water_sports`.

File veri della parte A (la lista provvisoria più sotto aveva anche
`shared-types` e l'app: entrano con la parte B):

```
services/api/shaperoute_api/sports/sailing.py, windsurfing.py, kitesurfing.py, surfing.py   (nuovi)
services/api/shaperoute_api/sports/__init__.py     (API_SPORTS: dopo alpinism, prima di gym)
services/api/shaperoute_api/activities.py          (Literal RunActivity)
services/api/shaperoute_api/reads.py               (NEWER_ACTIVITIES)
services/api/migrations/0095_water_sports.sql      (nuovo)
services/api/tests/test_water_sports_api.py        (nuovo)
services/api/tests/test_sport_registry_api.py      (SINCE_*, SERVER_FIRST, in_the_contract)
services/api/tests/test_reads.py, test_record_only.py, test_alpinism_api.py,
  test_paragliding_api.py, test_ski_touring_api.py, test_wheelchair_api.py,
  test_gravel_mtb_api.py, test_inline_skating_api.py, test_snowshoeing_api.py
apps/mobile/assets/engine/engine.zip               (rigenerato per ultimo, dopo #1843 e #1839)
docs/DATABASE.md
```

Cosa è venuto fuori facendola:

- **La `0095` allarga due vincoli**, `runs_activity_check` e
  `group_runs_activity_check`. Dalla `0090` un'uscita di gruppo senza
  percorso è di qualunque sport registrato all'aperto, e
  `test_group_outings.py` tiene il database a quella lista: ogni sport
  registrato che arriva dopo deve fare lo stesso. Confermato dal
  Coordinatore il 2026-12-02. `favorites`, `run_bests` e `runs_track_check`
  restano com'erano.
- **I quattro sport entrano da soli** fra gli sport di un gruppo
  (`groups.SPORTS`), nelle uscite di gruppo senza percorso
  (`group_runs.OUTING_SPORTS`) e nell'attrezzatura (`gear.ACTIVITIES`): le
  tre liste sono il Literal `RunActivity`. Nessun file di quei moduli è
  toccato. Le app di oggi non mandano quei nomi: niente si vede prima della
  parte B.
- **La deroga `SERVER_FIRST`** è tornata in `test_sport_registry_api.py`:
  i test che confrontano l'API col contratto passano da `in_the_contract`.
  La parte B la toglie, da quel file e dai dieci che la importano, quando
  porta contratto e profili dell'app insieme.
- `test_reads.py` usava `surfing` come esempio di valore sconosciuto: ora è
  `curling`.

Valori tecnici (decisi dall'agente su delega dell'utente, cambiabili prima
del passo sul server): Strava `Sail`, `Windsurf`, `Kitesurf`, `Surfing`
(controllati il 2026-12-02 sugli elenchi `SportType` e `ActivityType` di
Strava); `<type>` del GPX uguale al nome dell'attività; nessun
`SportBests`. **I nomi delle attività non si cambiano più** una volta che
la migrazione è sul server.

Misura della migrazione, su righe finte (PostGIS 16 in locale, una
transazione come la fa l'API; nessuna tabella riscritta, `runs` e
`group_runs` bloccate per quel tempo):

| Corse | Uscite di gruppo | Durata |
|---:|---:|---:|
| 1 000 | 10 | 0,19 s |
| 10 000 | 100 | 0,22 s |
| 100 000 | 1 000 | 0,34 s |
| 1 000 000 | 10 000 | 4,2 s |

Circa 0,19 s sono il costo fisso di `migrate`. Script e JSON in
`out/TASK-533/parte-A/` del checkout principale (non nel repository).

**In `main`** il 2026-12-02 (#1858, `a78b3f91`, CI verde). Le scelte
tecniche sono in `DECISIONS.md`, «ADR-0428, precisazione A». Resta,
nell'ordine: il passo sul server con la `0095` (Coordinatore, col sì
dell'utente); la voce in `STATUS.md` (Coordinatore, col giro dei
documenti); poi la **parte B** in una sessione nuova, che parte da qui.

## Parte B — dove siamo (2026-12-03)

Sessione «Sport d'acqua: parte B». Via del Coordinatore il 2026-12-03 sulla
lista vera dei file, divisa in tre pezzi: **B1** contratto e profili con gli
sport spenti, **B2** i numeri, **B3** l'accensione. La `0095` è sul server
dal passo 34 (2026-12-03, server a `40f537fb`): B3 aspetta solo le foto e il
sì dell'utente.

**B1 — in `main` il 2026-12-03** (#1877, `e4320d08`, col «Sì, unisci
1877» dell'utente su nomi, segni, emoji e traduzioni dei nomi; foto «Soon»
in `out/TASK-533/shots/b1-soon-sport-panel.png`): i quattro sport nel
contratto e nell'app, sotto
«On the water» dopo il nuoto, `ready=false` («Soon» in Expo Go e
`preview`, fuori dalle build dello store).

- Contratto: `packages/shared-types/src/sports/{sailing,windsurfing,
  kitesurfing,surfing}.ts`, `RECORDED_SPORTS`, `run-activities.json`,
  `reads.json` (l'app dice i quattro in `X-MuW-Reads`).
- API, solo test: via `SERVER_FIRST` e `in_the_contract` da
  `test_sport_registry_api.py` e dai dieci test che li usavano.
- App: i quattro profili in `src/sports/`, le righe in `settings/sport.ts`
  e `sportFamilies.ts`, i segni a linea in `assets/ui/sports/` (tre misure
  ciascuno), `sportIcons.ts`, `PublicParts.tsx` (fuori dagli sport sulla
  neve), `watchSports.ts` e `targets/watch/**` (non offerti dall'orologio
  fino alla parte F; quei file sono fuori dall'impronta iOS), i quattro
  nomi nelle tabelle delle lingue.
- Non toccati rispetto alla lista: `imports/fit.ts` e
  `imports/fileTrack.ts` (le loro tabelle danno solo attività disegnate,
  come per l'alpinismo: un file FIT o GPX di vela oggi non entra come vela;
  è un seguito, non di questa parte), `SettingsPage.test.tsx`, `engine.zip`,
  `App.tsx`.

**B2 — in `main` il 2026-12-03** (#1883, `4b655022`, col «Sì, unisci
1883» dell'utente, testi nuovi e traduzioni compresi). Foto dal simulatore
il 2026-12-03 in `out/TASK-533/shots/b2-*.png` (avviso, registrazione e
pagina «Data» in vela, fine in vela, registrazione e fine nel surf,
registrazione in windsurf), fatte accendendo i quattro sport solo in
locale.

- Nuovi in `apps/mobile/src/water/`: `waterSport.ts` (chi è in nodi, chi in
  miglia nautiche, chi conta le onde), `waterUnits.ts`, `topSpeed.ts`,
  `surfWaves.ts`, `waterNumbers.ts`, `outNotice.ts`, `WaterLive.tsx`,
  `WaterEnd.tsx`, `fakeTrack.ts` (le tracce finte dei test) e i loro test.
- Agganci: `screens/FreeRunScreen.tsx` (l'avviso, `WaterLive` sopra la
  card, `WaterEnd` e il titolo a fine uscita), `screens/RunPanel.tsx` e
  `runTiles/tileValues.ts` (le velocità della card in nodi),
  `activities/activityText.ts`, `feed/postSections.ts`,
  `sports/postMetrics.ts` (l'uscita salvata e il post), i testi nelle
  quattro tabelle delle lingue.
- Cosa si vede: durante l'uscita, sopra la card, «Top speed» (tenuta 10
  secondi) in nodi e per la vela «Distance» in miglia nautiche; nella card
  «Speed now», «Avg speed» e l'ultimo chilometro in nodi. Nel surf «Waves»
  e «Longest wave» in metri, due per riga (in tre i nomi venivano
  troncati: visto nel simulatore); la sua «Top speed» in km/h (o mph) è a
  fine uscita. Alla fine la
  scheda dell'uscita: per la vela le miglia nautiche in grande, velocità
  massima e media in nodi, tempo, calorie; per il surf onde, onda più
  lunga, velocità massima, «Time in the water», distanza, calorie e la
  frase della stima. In «Le mie attività» e nel post: «7.30 NM · 1:21:00 ·
  5.4 kn», niente tabella dei chilometri, niente dislivello.
- **Trovato facendola**: `isOnSnow` vale per ogni sport registrato senza
  forma, quindi senza un ramo suo un'uscita in acqua finiva sulla scheda
  della neve e sotto «Your day» / «White: where you skied.». B2 dà alle
  quattro la loro scheda e il loro titolo.

**B2b — dopo #1798** (TASK-528 B, che tiene `screens/RunDashboard.tsx`).
Visto nelle foto: in vela la card dice ancora «13.52 km» accanto a «7.30
NM» del pannello, la pagina «Data» ha il numero grande in «kilometres» e
la tabella dei parziali in km/h, e offre «Elev. gain» in acqua (`TileSport`
nasce in `RunDashboard.tsx`); la pagina «Data» copre il pannello, quindi
lì «Top speed» e le miglia nautiche non si vedono. Una PR piccola.

**B2b — fatta il 2026-12-05, senza aspettare #1798** (via e turno su
`RunDashboard.tsx` del Coordinatore, fork 4: #1798 è una bozza ferma e
unirà comunque `main`). PR #2047 (`feat/TASK-533-b2b-water-units`); foto
dal simulatore approvate dall'utente il 2026-12-05 in
`out/TASK-533/shots-b2b/` (vela card, «Dati», parziali; windsurf; surf).

- Cosa cambia: in vela la card (`RunStrip`), la riga di «Compass», il numero
  grande in pausa e il tile grande di «Data» sono in miglia nautiche («2.16
  NM»); in vela, windsurf e kite i parziali di «Data» sono in nodi (in vela
  una riga ogni miglio nautico, intestazione «NM», e prima del primo miglio
  nessuna frase: quella giusta sarebbe un testo nuovo); il surf resta in
  km/h. Nessuna delle quattro mostra «Elev. gain»: né la griglia in pausa
  (`RunGrid`) né i tile (`kindsFor` senza «climb»; un layout salvato col
  dislivello lo perde). Corsa, bici e gli altri sport identici: lo fissa
  `water/waterCardUnits.test.tsx`. Nessun testo nuovo: le etichette di
  VoiceOver dei parziali in nodi riusano «Kilometre {km}: {pace}» e «Mile
  {mile}: {pace}» col valore «9.7 kn»; in vela «1 NM: 9.7 kn».
- Come: `RunNumbers` prende `nautical` e `water` (opzionali, come `knots`),
  `distanceUnitOf()` in `screens/RunPanel.tsx`; `TileSport.water` in
  `runTiles/tiles.ts`. File: `screens/RunPanel.tsx`, `CompassLine.tsx`,
  `RunDashboard.tsx`, `runTiles/tiles.ts`, `tileValues.ts`, `RunTiles.tsx`
  (il «NM» sotto il numero grande, aggiunto chiedendo al Coordinatore),
  i commenti di `i18n/{it,de,fr,es}.ts`, il test nuovo.
- **Per chi riprende #1798** (TASK-528 B): in `RunDashboard.tsx` B2b tocca
  gli import (`distanceUnitOf`, le unità di `water/waterUnits`),
  `Kilometres` (etichetta e unità «NM»), una riga in `DataPage` dentro
  `has` (`water: numbers.water === true`), le due props `knots` e
  `nautical` passate a `<Splits>`, e sotto `MIN_SPLIT_SHARE` tutto il blocco
  dei parziali (`KnotsRow`, `rowKnots`, `splitSpeed`, `splitChange`,
  `splitName`, `Splits`). L'unico conflitto è `has`: #1798 lo sposta in
  `RunCard` col tipo `TileSport`; lì va aggiunta la riga `water:
  numbers.water === true`, altrimenti in acqua il dislivello torna tra i
  tile (e nella Live Activity).
- #2047 in `main` il 2026-12-05 (`376cd96a`). «Last km» in vela resta un chilometro in
  nodi, come deciso in B2.

**B2c — in `main` il 2026-12-05** (#2055, `2d968eb3`, nell'OTA 37): con B2b in
vela le miglia nautiche comparivano due volte durante l'uscita, nel
pannello sopra la card («Distance 7.30 NM») e nella card. L'utente il
2026-12-05: «togli il doppio 7.30 NM dal pannello in vela». In vela il
pannello (`water/WaterLive.tsx`) tiene solo «Top speed», come windsurf e
kite; la scheda a fine uscita tiene le sue miglia nautiche. File:
`water/WaterLive.tsx`, `water/WaterCards.test.tsx`. Nessun testo nuovo.

**B3 — l'accensione, PR #1919** (`feat/TASK-533-b3-water-sports-on`,
`main` unito, head `30826529`, «pronta» al Coordinatore il 2026-12-04): i
quattro `true` in `settings/sport.ts` e i sette test che contano gli sport
accesi. Il sì dell'utente il 2026-12-04, «Sì, accendi», sapendo che in vela
la card dice ancora i km accanto alle miglia nautiche fino a B2b. La merge
la fa il Coordinatore col «Sì, unisci 1919» dell'utente.

- **Trovato facendola**: nelle build dello store il pannello degli sport
  passa da 8 a 9 righe; su un iPhone da 390×844 punti il pannello è alto
  691 punti e nove righe ne fanno 756, quindi l'ultima riga (lo yoga) si
  raggiunge scorrendo.

**Risposte dell'utente** (tutte date): nomi, emoji (⛵ 🌬️ 🪁 🏄) e segni a
linea con #1877; le traduzioni dei dieci testi di B1 e B2 e i due testi
nuovi del titolo a fine uscita («Your outing», «White: your track.») con
#1883; l'accensione con #1919. Nelle tabelle delle lingue i commenti dicono
ancora «proposed to the user on 2026-12-03»: diventano «approved» con B2b
(fatto).

**Dopo B3**: B2b; la pubblicazione e la prova sul telefono (Coordinatore e
utente); le parti C–G nelle loro sessioni.

## Parte G — parte 0: la vela disegna (2026-12-05)

Senza codice. Misure con lo stesso motore della canoa (`plan_paddling`),
con la fascia cambiata al volo da uno script: nel repository non cambia
niente. `tools/sport_bench/` misura la canoa solo su zone senza vela
(Levico, Milano, Mantova), quindi lo script è a parte: script, risposte di
Overpass, risultati e immagini in `out/TASK-533/g-bench/` del checkout
principale (`sail_bench.py`, `fetch_light.py`, `draw_svg.py`, `*.svg.png`).

### Cosa dicono le misure

1. **Acqua come area, non come rete: il motore la sa già fare.** Dal
   TASK-191 (canoa) e dal TASK-323 (nuoto) `water.py` costruisce l'acqua
   da `natural=water` e `natural=coastline`, toglie gli ostacoli (moli,
   frangiflutti, scogliere, porti, marine) e posa la forma dove ci sta: la
   forma posata è il percorso. Nessuna rete nuova, nessun grafo, nessun
   dato OSM nuovo. Per la vela cambia solo **la fascia** e il resto si
   tiene in moduli suoi, come il nuoto (`swim_water.py`).
2. **La fascia provata per prima** (poi l'utente ha scelto 1 NM al mare,
   vedi sotto): entro 6 km dalla riva (la canoa 1 km), 300 m dalla
   riva al mare (la canoa 200), 150 m sul lago (la canoa 50), il tratto dal
   punto di partenza alla forma fino a 1,5 km (la canoa 300 m).
3. **I risultati** (cerchio, cuore, stella; «3/3» = tutte e tre entro il
   10% della distanza chiesta; tra parentesi quanto della forma resta):

   | Zona | 3 NM | 5 NM | 10 NM | 20 NM |
   |---|---|---|---|---|
   | Garda sud (Desenzano) | 3/3 (94%) | 3/3 (94–97%) | 3/3 (82–97%) | 0/3: entra a 10–14 NM |
   | Garda nord (Torbole) | 3/3 (91–94%) | 3/3 (79–94%) | 0/3: entra a 4,4–6,3 NM | 0/3 |
   | Rimini (porto) | 3/3 (88%) | 3/3 (91–94%) | 3/3 (94–97%) | non misurato |
   | Trieste (Barcola) | 3/3 (88%) | 3/3 (91–94%) | 3/3 (97%) | non misurato |

   Da 0,3 a 2,7 s per forma. Con la fascia allargata a tutto il lago
   (20 km) Garda sud a 20 NM resta 0/3: la forma deve stare vicino al
   porto e il bacino è largo 17 km. Garda nord a 10 NM con un tratto di
   avvicinamento di 6 km «esce», ma la forma è al 43–52% e il resto è
   strada per arrivarci: non è un disegno. **Sul lago stretto il tetto è
   ~5 NM, sul lago largo e al mare 10 NM.**
4. **Overpass non regge le misure della vela.** La query della canoa (che
   scarica anche le strade lungo la riva) va in 502 o in timeout sui
   riquadri da 20 NM (~45 km) e a tratti su quelli da 10 NM (~32 km); una
   query senza le strade risponde in 50–76 s. Sul server l'acqua della
   vela va quindi da **file preparati**, come la canoa dal 2026-10-04 (sei
   riquadri tagliati dall'estratto Italia dell'acqua, già sul server):
   dove non c'è il file la risposta è «Map data unavailable». Prepararli è
   un passo sul server, col sì dell'utente.
5. **Sul telefono niente**: l'acqua si disegna solo sul server
   (`engine/zones.ts`: la canoa è del server). `engine.zip` si rifà solo
   perché cambia `shaperoute_api/sports/sailing.py` (non più
   `record_only`).
6. **Le distanze**: il contratto resta in metri (regola del progetto); le
   miglia nautiche solo nell'app, con `water/waterUnits.ts` di B2.
7. **Controvento** una barca non risale oltre ~45° dal vento: i lati della
   forma col vento in faccia si fanno a bordi, e la traccia vera sarà a
   zig-zag sopra la linea. Il motore non conosce il vento e non lo usa (il
   vento non decide il percorso, ADR-0428): lo dice l'avviso.
8. **La partenza** resta quella della canoa: il punto di riva raggiungibile
   a piedi più vicino (spiaggia, scivolo, pontile, strada); porti e marine
   restano ostacoli. A Rimini la forma parte a 90–100 m dall'imboccatura
   del porto: anche questo va nell'avviso (traffico di barche).

### Le scelte dell'utente (2026-12-05)

1. **Quanto al largo** («1 NM al mare, lago intero»): al mare entro 1 NM
   (1852 m) dalla riva e almeno 300 m da essa; sul lago tutto il lago oltre
   150 m dalla riva. Scartate 3 NM (proposta) e 6 NM.
   Rimisurato con 1 NM al mare: Rimini e Trieste 2 e 3 NM 3/3 (82–88%);
   5 NM solo cuore e stella (67–85%), il cerchio entra a 3–3,7 NM; 10 NM
   0/3 (entra a 4–5 NM). Il lago non cambia.
2. **Le distanze** («Al mare 2–5, lago 2–10»): passo 1 NM; al mare fino a
   5 NM, sul lago fino a 10 NM. Prima scelta «2–10 NM, passo 1», cambiata
   dopo la misura con 1 NM al mare. «Disegna» non sa se si è al mare o al
   lago: lo sa il motore, che al mare oltre 5 NM rifiuta con un errore suo
   e l'app dice il testo qui sotto (deciso dall'agente su delega
   dell'utente).
3. **I testi** («Sì, approvo»), da tradurre in tedesco, francese e spagnolo
   con G3 e da far passare dall'utente:

   | Inglese | Italiano |
   |---|---|
   | Before you sail | Prima di uscire in barca |
   | Check the forecast wind and the weather before you go out. | Controlla il vento previsto e il meteo prima di uscire. |
   | Upwind the boat cannot follow the line: tack along it. | Controvento la barca non segue la linea: risalila a bordi. |
   | MuW does not know depths, rocks, buoys, boat lanes, harbour entrances or local rules. Follow the charts and the local rules. | MuW non conosce fondali, scogli, boe, corridoi di lancio, imboccature dei porti né le regole del posto. Segui le carte e le regole locali. |
   | At sea the route stays within 1 NM of the shore. That does not make it safe or allowed. | Al mare il percorso resta entro 1 NM dalla riva. Questo non lo rende sicuro né permesso. |
   | Draw a route | Disegna un percorso |
   | At sea, sailing routes go up to 5 NM. | Al mare i percorsi a vela arrivano fino a 5 NM. |

4. **Explore e il gioco** («Niente esempi, fuori dal gioco»): nessun
   esempio pronto in «Explore», niente notte di `draw_examples`; la vela
   resta fuori dal gioco delle forme e dalle sfide, come la canoa. I suoi
   percorsi vanno nel Feed come gli altri.

### Divisione proposta (da confermare col Coordinatore)

- **G1 — motore** (merge dell'utente): `activities/sailing.py`
  (`Activity("sailing", …, on_water=True)` in `ENGINE_ONLY`),
  `sail_water.py` (la fascia della vela sopra `water.build_area`, come
  `swim_water.py`: 300 m–1 NM al mare, tutto il lago oltre 150 m),
  `sailing.py` (`plan_sailing`, con il tetto di 5 NM al mare), `__main__.py`
  (`--activity sailing`), `tests/test_sailing.py` su acqua finta. `water.py`
  e `water_fit.py` restano byte per byte; prova `test_same_routes` che
  canoa, nuoto e strade non cambiano.
- **G2 — contratto e API** (server prima dell'app): `sailing` da
  `RecordedSport` a `PlannedSport` (si registra ancora senza percorso, come
  la canoa), fixture, `sports/sailing.py`, `paddling.py` dell'API che passa
  la vela a `plan_sailing`, `route_store.py` (`SAIL_ONLY` fuori
  dall'impronta), migrazione che allarga `favorites` e `group_runs`,
  `reads.py`, `engine.zip` per ultimo. Passo sul server: migrazione e file
  dell'acqua (Garda intero e i tratti di costa scelti), col sì
  dell'utente.
- **G3 — app**: `sports/sailing.ts` con `drawKm`, le distanze in NM in
  `route/distance.ts`, «Draw a route» in `water/WaterToday.tsx` (solo
  vela, la barra non cambia), `water/SailNotice.tsx` (nuovo), i18n. Foto
  dal simulatore, poi l'accensione col sì dell'utente.

Rischi da guardare in G2: `RUN_ACTIVITIES` cambia ordine (la vela passa
fra le attività dell'API) e le app vecchie conoscono la vela solo come
registrata: un percorso di vela (preferito, uscita di gruppo) non deve
arrivare a chi non lo sa leggere (`X-MuW-Reads`, ADR-0328).

Le scelte tecniche sono in `DECISIONS.md`, «ADR-0428, precisazione B». Le
soglie delle onde sono una stima da scrivania: la prova è in
`PROVE-SUL-CAMPO.md`, «Sull'acqua».

### G2 — dove disegna la vela (scelta dell'utente, 2026-12-10)

G1 in `main` dal 2026-12-10 (#2117, `6274fc5f`). Il piano di G2 è in
`out/TASK-533/task-533-g2-piano.md` del checkout principale (G2a impronta
del motore, G2b contratto e API, G2c l'acqua sul server).

**Dove** («Come la canoa», risposta dell'utente delle 05:46Z in questa
sessione di G2): la vela disegna negli stessi posti di
«Explore» della canoa: le 67 località di mare già scelte dall'utente
(TASK-245, `beach_catalog.py`) e i laghi del catalogo dei laghi
(`lake_catalog.py`) abbastanza grandi per una barca (sopra ~10 km²), il
Garda intero. Scartate «solo i laghi grandi» e «pochi posti di prova»
(Garda, Rimini, Trieste). Sono i riquadri dell'acqua che G2c prepara sul
server; altrove la risposta resta «Map data unavailable».

### G2a e G2b — fatte (2026-12-12)

- **G2a** (#2271, unita dall'agente col sì dell'utente): i file che
  disegnano solo a vela fuori dalle impronte delle altre rotte.
- **G2b** (#2299, la unisce l'utente dopo una rilettura indipendente):
  - il motore conta la vela fra le sue attività;
  - l'API la disegna solo sui file dell'acqua, con `sea_distance` oltre
    5 NM al mare;
  - `sail_routes` protegge le app di oggi;
  - migrazione `0119`; prova same_routes 9/9; `engine.zip` ricostruito.

  Il contratto dell'app resta fermo fino a G3 (`APP_LATER`, ADR-0428
  precisazione G2).
- **Resta**:
  - **G2c**: i file dell'acqua sul server, passo del Coordinatore col sì
    dell'utente;
  - **G3**: l'app pianifica la vela.

### Condizioni di G3 (rilettura indipendente di #2299, 2026-12-12)

Il revisore ha scritto «non blocca» per #2299 (rapporto in
`out/coordinatore/review-2299.md` del checkout principale). Queste
condizioni valgono per G3, non per quell'unione:

1. **Una vela su un percorso va nascosta ovunque, non solo negli elenchi
   di G2b.** Usano ancora `reads.sql` / `shows` semplici:
   - `drawing_search.py:310`;
   - `messages.py:709` e `:1403`;
   - `contest_entries.py:204`;
   - `contests.py:403` e `:409`;
   - `activities.py:921`;
   - `activity_calendar.py:156`.

   Senza `routes_sql` lì, dopo G3 chi segue qualcuno con la 1.2.2 può
   trovare una vela su un percorso in Ricerca o nella scheda di un
   messaggio, e avere `404` quando la apre. Vanno chiusi prima che l'app
   mandi percorsi a vela.
2. **«Mai un download» deve stare nella struttura.**
   `FilesOnlyWater.elements` controlla `needs_download` e poi chiama
   `ServerWater.elements`, che ricontrolla. Va letto con
   `OverpassWaterSource(cache, download=False)`, così un errore di logica
   non può mai arrivare a Overpass. Entra nella prossima PR che tocca
   `shaperoute_api/sailing.py`.
3. **`APP_LATER` è scritta due volte**, in
   `services/api/tests/test_sport_registry_api.py` e in
   `services/route-engine/tests/test_contract.py`. G3 le svuota tutte e
   due, quando la vela entra nel contratto dell'app.

**Note che restano aperte fino a G3:**

- `FilesOnlyWater` serve qualsiasi file d'acqua della cache che contiene il
  riquadro, anche quelli grandi della canoa. Una richiesta `sailing` fatta
  a mano può quindi essere disegnata in produzione già prima di G2c:
  nessuna rete, e nessuna app la manda.
- `PUT /me/favorites` e `POST /group-runs` accettano `sailing` da un
  client fatto a mano; gli elenchi la filtrano.

## Parte C — dove siamo (2026-12-04)

Sessione «task-533-c-water-today». Lista dei file al Coordinatore (fork 4)
il 2026-12-04, via su C1 e C2 lo stesso giorno, turno di `App.tsx` per una
riga. Le scelte tecniche sono in `DECISIONS.md`, «ADR-0428, precisazione C».

**Trovato leggendo il codice**: la velocità massima e le onde la parte B le
calcolava solo a fine uscita sul telefono, senza salvarle (il server teneva
`top_speed_mps` solo per il volo). Per «Today» serviva quindi una parte
server prima dell'app.

**C1 — server e contratto, PR #1944** (`feat/TASK-533-c1-water-outings-api`,
`28dcb261`, armata dal Coordinatore): `run_stats.py` tiene `top_speed_mps`
per i quattro e `waves` / `longest_wave_m` per il surf; `sport_outings.py`
accetta i quattro e li restituisce; `SportOuting` coi tre campi opzionali;
fixture `water-stats-request.json`; `test_water_outings.py` (nuovo) e
`test_run_stats.py` (i due campi fra quelli con un esempio loro). Nessuna
migrazione, `engine.zip` intatto. **Resta**: il passo sul server (solo
deploy) dal Coordinatore col sì dell'utente, prima dell'OTA con C2.

**C2 — l'app, PR #1952** (`feat/TASK-533-c2-water-today`):

- **La barra** (scelta dell'utente del 2026-12-04, «4 tab, Spots dopo»):
  Feed · Today · Explore · Profile, «Messages» in alto. Un modo `water` in
  `trainingMode.ts` (`WATER_PAGES`) con le pagine del blocco «outings» di
  `App.tsx`; in `App.tsx` una riga (`outingsActivity` anche per `water`).
  Un modo a sé perché chi passava dal tab «Outings» dell'alpinismo alla
  vela restava fuori dalla barra.
- **«Today»** (`water/WaterToday.tsx`, `water/waterOutings.ts`): «Record
  your outing», «Last outing» (velocità massima · distanza · tempo; nel surf
  onde · onda più lunga, poi velocità massima · tempo), «This month»
  (numero, distanza · tempo; nel surf il tempo), «Your best» (velocità
  massima, uscita più lunga; nel surf prima più onde e onda più lunga),
  ognuno apre la sua uscita. Le uscite dell'ultimo anno, come gli altri
  «Today».
- **A fine uscita** (`activities/runStatsOut.ts`): il telefono manda i
  numeri nuovi, con le stesse funzioni della scheda di fine uscita; un
  server senza C1 li rifiuta (422) e l'app li rimanda senza.
- `sportmode/sportMode.ts` (i quattro in `OUTING_SPORTS`, anno solare),
  `sportmode/OutingsToday.tsx` (passa a `WaterToday`), shared-types
  (`OUTING_ACTIVITIES`, fixture `water-outings.json`), i18n.
- **Testo nuovo**: «Most waves» / «Più onde» (Allegato A); tedesco «Meiste
  Wellen», francese «Le plus de vagues», spagnolo «Más olas» approvati
  dall'utente il 2026-12-04.
- Non toccati rispetto alla lista: `OutingsPage.tsx`, `outingText.ts`,
  `outingStats.ts` (nessuna misura nuova), `api/sportOutings.ts` (il
  controllo del corpo lascia passare i campi in più).

**C3 — «Today» più ricca, PR #1989** (`feat/TASK-533-c3-water-today-more`,
2026-12-05). Alle foto di C2 l'utente ha risposto «Da cambiare»: più numeri,
più colore, grafici, personalizzabile come la sezione volo. Schizzo
approvato il 2026-12-05, foto dal simulatore e 11 testi approvati lo
stesso giorno.

- **Stagione** (anno solare): ore in acqua e distanza; nel surf le onde
  prese.
- **Ultima uscita**: giorno e luogo, la traccia piccola (chiesta una volta
  per uscita), quattro riquadri colorati, un colore e un segno per numero.
  Tenendo premuto un riquadro si sceglie un altro numero.
- **Ore in acqua per mese**: dodici barre, il mese corrente pieno.
- **Onde per uscita** (surf) / **Vel. max per uscita** (gli altri tre):
  una linea sulle ultime 8 uscite, il punto più alto col suo valore.
- **I tuoi record** coi segni colorati.
- **Personalizza**: mostra, nasconde e riordina le carte; salvato sul
  telefono per sport (`water-today.json`).
- File: solo `water/*` (nuovi `waterSeason.ts`, `waterTodayLayout.ts`,
  `WaterCharts.tsx`, `WaterLastOuting.tsx`, `WaterTodayEditor.tsx`; cambiati
  `WaterToday.tsx`, `waterOutings.ts`) e 11 chiavi in it/de/fr/es nel blocco
  dell'acqua. «This month» di C2 è sostituito dalla stagione e dalle barre.
- Testi nuovi (it): Personalizza · Ore in acqua · Onde prese · Ore in acqua
  per mese · Onde per uscita · Vel. max per uscita · Ultime {count} ·
  Scegli un altro numero · Tieni premuto per scegliere un altro numero ·
  Tieni premuto un riquadro di «Ultima uscita» per sceglierne il numero. ·
  Ripristina.

**Resta dopo C**: l'OTA 35 (il Coordinatore, col sì dell'utente) e la prova
sul telefono; le uscite salvate prima di C1 restano senza velocità massima e
onde. Visti di passaggio, fuori da C: un'uscita d'acqua aperta dice «Corsa»;
da un record il «Back» passa prima dal Profilo. Poi D (vento a 10 m), E
(«Spots», terza pagina di `WATER_PAGES`), B2b dopo #1798.

## Parte D — dove siamo (2026-12-05)

Sessione «task-533-d-wind». Misure dei punti 1, 2 e 4 di «Da verificare» e
lista dei file al Coordinatore (fork 4) il 2026-12-05; via su D1a lo
stesso giorno. Le scelte tecniche sono in `DECISIONS.md`, «ADR-0388,
precisazione» (l'albero DWD) e «ADR-0428, precisazione D» (il vento a 10 m,
con D1b).

**Trovato misurando**: DWD ha spostato il suo open data. Sotto
`opendata.dwd.de/weather/nwp/` resta solo `v1/`; il vecchio
`icon-d2/grib/…regular-lat-lon…grib2.bz2` dà 404, e nel nuovo albero
(`v1/m/icon-d2/p/{VAR}/r/{run}/s/PT{HHH}H00M.grib2`) ICON-D2 c'è solo sulle
celle icosaedriche del modello (542 040, ~1,7 km), con i centri in `CLAT` e
`CLON`. Sul server `winds.job icon-d2` falliva dalla corsa del 2026-12-03
12:15 (8 volte, letto dal Coordinatore in `/var/log/muw-winds.log`):
`GET /winds` rispondeva solo grazie a ECMWF, a ~25 km sulle Alpi invece
che a ~2 km.

**Punto 1 — il vento a 10 m nei file**: ECMWF dà `10u`, `10v`, `10fg` negli
stessi file di ogni passo (+2,1 MB a passo, +87 MB a run; 10fg = raffica
massima nelle 3 h prima). ICON-D2 li ha in file a parte (`U_10M`, `V_10M`,
`VMAX_10M`, raffica massima nell'ora prima): 147 file, ~116 MB a run in
più.

**Punto 2 — dove arriva**: il dominio di ICON-D2 finisce a 43,0–58,2 N,
−4,2–20,5 E (Garda 0,5 km dalla cella più vicina, alto Adriatico, Liguria,
Mare del Nord, Baltico); allargare il ritaglio non serve. Sardegna, Sud
Italia, Francia del Sud, Spagna e Grecia cadrebbero su ECMWF a ~25 km;
ICON-EU (DWD, ~5 km) ha una cella entro 2,5–4 km da Cagliari, Taranto,
Tarifa e Leucate, ~155 MB e 1–2 min a run per il solo 10 m fino a 48 h.
Aggiungerlo è una domanda all'utente, fatta il 2026-12-05.

**Punto 4 — la privacy**: la frase di #1636 nomina solo «il vento in quota
per il volo»: per il vento sull'acqua serve una frase nuova, dall'utente,
online prima dell'accensione (parte D0, al turno «privacy: libera»).

**D1a — ICON-D2 dal nuovo albero, PR #2062**
(`fix/TASK-533-d1a-dwd-icosahedral`): `winds/sources.py` (indirizzi v1,
GRIB2 senza bz2, `cells_of`, CLAT/CLON una volta per run, un campo su altre
celle rifiutato) e `winds/icosahedral.py` (nuovo: ogni punto del reticolo
delle Alpi a 0,02° prende la cella più vicina; solo numpy, celle in
scatole da 0,1°, NaN oltre una scatola). `WindGrid`, i file tenuti e
`GET /winds` non cambiano; l'app non si tocca. `winds/store.py`
(aggiunto col sì del Coordinatore): `best()` salta una griglia senza vento
a 500 hPa nel punto più vicino. Test senza rete
(`test_winds.py`, `test_winds_icosahedral.py` nuovo). Prova vera dal Mac sul
run delle 06Z del 2026-12-05: reticolo 251 × 651, 2 ore in 13 s. Il 2 % dei punti
cade nella cornice del dominio, che DWD lascia vuota a tutti i livelli (la
striscia 43,5–43,6 N e il bordo est): lì `WindStore.best()` passa a ECMWF. **Resta**: lo step sul server
(deploy e un giro a mano di `winds.job icon-d2`) dal Coordinatore col sì
dell'utente; il pezzo dello step è nelle note della sessione.

D1a è in `main` (`fc828852`) e sul server dallo step 43 (2026-12-05
11:41Z, server `20384c34`): il giro a mano di ICON-D2 in 15 s,
`icon-d2-alps.npz` 10,8 MB, `GET /winds` sul Grappa di nuovo `icon-d2`.

**D1b — il vento a 10 m e le raffiche, PR #2083**
(`feat/TASK-533-d1b-surface-wind`): `SurfaceGrid` in `grid.py` (u, v e
raffica ora per ora, in byte come il vento in quota, file
`{fonte}-{zona}-surface.npz`); in `sources.py` `U_10M`, `V_10M`,
`VMAX_10M` di ICON-D2 sul reticolo delle Alpi e `10u`, `10v`, `10fg` di
ECMWF dagli stessi file del vento in quota (`ecmwf(…, surface=True)`);
`store.py` `best_surface()` (ICON-D2 dove ha un valore, poi ECMWF);
`job.py` tiene o perde per conto suo il vento in quota e quello a 10 m;
`api.py` `GET /winds/surface`. All'ora 0 nessuna raffica. Test senza rete
(`test_winds_surface.py` nuovo, una riga in `test_winds.py`). Prova vera dal
Mac: Torbole ~3 kn raffiche ~5, Cagliari 4–5 kn da NNO (ECMWF), Florida
13–15 kn da E raffiche ~19. In `main` il 2026-12-05 (`2594263d`).
**Resta**: lo step 44 sul server (deploy e un giro a mano).

**D1c — ICON-EU** (`feat/TASK-533-d1c-icon-eu`, sì dell'utente del
2026-12-05): `sources.py` (le funzioni DWD comuni a ICON-D2 e ICON-EU,
`icon_eu_surface` sull'Europa a 0,0625°), `store.py` (ICON-D2, ICON-EU,
ECMWF; ICON-EU fresco 18 h), `job.py` (sorgente `icon-eu`, corse ogni
6 h), `tests/test_winds_surface.py`. Prova vera dal Mac sul run delle 06Z:
reticolo 593 × 753, 4 ore in 19 s; Tarifa levante ~18 kn raffiche ~25,
Cagliari ~4 kn. PR #2101, in `main` il 2026-12-05 (`5311afad`); in più
un 404 o la rete scrivono una riga sola senza Traceback e il file buono di
prima resta, e senza argomenti il lavoro resta `icon-d2 ecmwf`. Misura del
giro intero (49 h): 191 s dal Mac, picco 142 MB, griglia 66 MB caricata da
un solo processo dell'API, file 19 MB. **Resta**: lo step 45 sul server
(riga di cron sua con lock `/tmp/muw-winds-icon-eu.lock`, giro a mano,
controlli: Torbole icon-d2, Cagliari e Tarifa icon-eu, Capo Nord ecmwf) col
sì dell'utente; il pezzo dello step è nelle note della sessione.

**D0 + E0 — privacy, PR #2089** (una sola per il vento e gli spot, al turno
«privacy: libera» del Coordinatore dopo #2051): nel paragrafo «La tua
posizione» la posizione arrotondata a ~1 km va anche per «il vento
sull'acqua», e «Il vento lo scarica il nostro server da DWD ed ECMWF per
zone intere» (prima «il vento in quota»); un paragrafo nuovo dopo quello dei
decolli sulla mappa degli spot (luoghi di OpenStreetMap, il conto delle
proprie uscite vicino a uno spot visto solo da chi apre e non conservato).
Testi approvati dall'utente il 2026-12-05 («Sì, approvo»), cinque lingue;
il sito rifatto con `site/tools/make_privacy.mjs`, online con lo step del
Coordinatore all'accensione. In `main` il 2026-12-05 (`b9c1e9e9`).

**D2 — la scheda «Wind», PR #2109** (`feat/TASK-533-d2-wind-card`, dopo
lo step 44): `api/surfaceWinds.ts` (`GET /winds/surface`, posto a 2
decimali), `water/surfaceWind.ts` (tenuto sul telefono fino a 5 posti, di
nuovo dopo 3 h o altrove; senza risposta resta il tenuto; nodi interi),
`water/SurfaceWindCard.tsx` (8 ore: ora, freccia verso dove va il vento,
nodi, «Gusts {speed}», `{source} · run of {time}`; «Wind not available»
senza corsa; solo numeri e frecce; un `place` facoltativo per gli spot).
In «Oggi» la scheda `wind` è la prima; un layout tenuto prima la riceve in
fondo, mostrata; si vede anche prima della prima uscita e senza account
(scelta dell'agente, detta al Coordinatore). Testi dell'Allegato A in
it/de/fr/es. In `main` il 2026-12-05 (`7f20e324`). Foto dal simulatore
(Torbole ICON-D2, Cagliari ICON-EU, posto senza vento) approvate
dall'utente il 2026-12-05 alle 13:34Z («Sì, approvo»).
Step 45 (D1c sul server) fatto il 2026-12-05 alle 13:42Z; OTA 38 uscito
alle 14:11Z da `51d0e7db`. Prova sul telefono fatta dall'utente il
2026-12-05: «la scheda funziona». **D chiusa.**

## Parte E — parte 0 (2026-12-05)

Sessione «task-533-e-spots», solo lettura. Nessuna sessione, PR o branch
aveva già la parte E. Codice letto: `water/*`, `trainingmode/trainingMode.ts`
(`WATER_PAGES` = Feed · Today · Explore · Profile), il blocco «outings» di
`App.tsx` (il modo `water` usa le pagine di `own.outings`), la mappa dei
decolli (`takeoffs/*`, `sportmode/TakeoffsTabPage.tsx`,
`api/flyingSites.ts`), sul server `flying_sites.py`,
`flying_sites_extract.py`, `0086_flying_sites.sql`, `0097_takeoff_point.sql`.
Lo schizzo approvato (`out/TASK-533/canvas/project/Spots.dc.html`): la
casella «Search spots», quattro pastiglie (Sailing, Windsurf, Kitesurf,
Surf), l'attribuzione, la scheda dello spot (nome, «Windsurf · Sailing ·
Lake Garda», vento ora e raffica in nodi, le ore, «Your outings here: 4»,
fonte e corsa).

**Da verificare 3 — gli spot su OpenStreetMap, contati** (taginfo, mondo, e
taginfo di Geofabrik per paese, 2026-12-05; oggetti, nodi + aree):

| | windsurf | kitesurf | surf | sailing | marina | club=sailing |
|---|---|---|---|---|---|---|
| Mondo | 192 | 428 | 1294 | 1770 | 32 062 | 626 |
| Italia | 7 | 24 | 51 | 105 | 1136 | — |
| Francia | 9 | 41 | 197 | 289 | 1571 | — |
| Spagna | 9 | 10 | 65 | 47 | 513 | — |
| Portogallo | 0 | 8 | 93 | 10 | 222 | — |
| Germania | 40 | 23 | 63 | 297 | 2776 | — |
| Grecia | 14 | 8 | 13 | 18 | 491 | — |
| USA | 6 | 6 | 87 | 86 | 5751 | — |

(`sport=…` per i primi quattro, `leisure=marina`; le chiavi a sé
`windsurfing=*`, `kitesurfing=*`, `surfing=*` sono quasi vuote: 33, 0, 6.)
**Gli spot di windsurf e kite su OSM sono pochissimi** (7 e 24 in tutta
Italia; Torbole dello schizzo va controllato a mano), il surf è scarso, la
vela c'è soprattutto come porti turistici e circoli. È il caso che la parte
0 aveva previsto: «se sono pochi o sporchi, dirlo all'utente prima di
costruire la mappa». Prima domanda all'utente, qui sotto.

**La lista vera dei file** (provvisoria fino al via del Coordinatore;
«occupato» = file di una PR aperta o di un task in lavorazione oggi):

**E1 — server e contratto** (una PR; prima dell'app)

```
services/api/migrations/0109_water_spots.sql        (nuova, numero dal Coordinatore)
services/api/shaperoute_api/water_spots.py          (nuovo: tabella, GET /water-spots per riquadro e sport, GET /water-spots/{id})
services/api/shaperoute_api/water_spots_extract.py  (nuovo: osmium tags-filter + water_extract.read_osm_xml, come flying_sites_extract)
services/api/shaperoute_api/app.py                  (una riga install_water_spots) — OCCUPATO da #2041 (TASK-564 A)
services/api/tests/test_water_spots.py, test_water_spots_extract.py   (nuovi)
services/api/tests/fixtures/water_spots.osm.xml     (nuovo)
packages/shared-types/src/waterSpots.ts             (nuovo)
packages/shared-types/src/index.ts                  (una riga export) — OCCUPATO da #2041
packages/shared-types/fixtures/water-spots.json, water-spot.json   (nuovi)
packages/shared-types/test/waterSpots.test.ts       (nuovo)
```

- Tabella `water_spots`: id OSM, punto, nome, `sports text[]` (i quattro),
  `kind` (`spot`, `club`, `marina` se l'utente li vuole), `updated_at`;
  indice su `point::geometry` dall'inizio (la lezione della `0097`).
- «Your outings here»: contato sul server dalle **sole uscite dell'utente
  che chiede** (i quattro sport, primo punto della traccia entro un raggio
  dallo spot), `null` senza accesso. Nessuna colonna nuova su `runs`:
  le uscite di una persona sono poche, si leggono col suo `user_id`.
- `schemas.py` non cambia: `engine.zip` intatto.
- **Passo sul server** (Coordinatore, col sì dell'utente): deploy, la
  migrazione, un giro dell'estrattore su estratti Geofabrik (quali paesi:
  col Coordinatore; 5 GB liberi per osmium come per le zone).

**E2 — l'app, spenta** (`SPOTS_ON = false`; dopo E1 in `main`; la scheda
col vento dopo D2)

```
apps/mobile/src/api/waterSpots.ts (+ test)            (nuovo: il client, controllo dei corpi)
apps/mobile/src/spots/spotsOn.ts                      (nuovo: SPOTS_ON)
apps/mobile/src/spots/SpotsMap.tsx, spotsMapPage.ts   (nuovi: MapLibre nella WebView, copiati dal modello dei decolli, col filtro per sport)
apps/mobile/src/spots/SpotsFilter.tsx                 (nuovo: le quattro pastiglie, lo sport scelto acceso all'apertura)
apps/mobile/src/spots/SpotSheet.tsx                   (nuovo: nome, sport · luogo, vento di D2, «Your outings here», attribuzione)
apps/mobile/src/spots/SpotsTabPage.tsx, SpotsTabIcon.tsx (nuovi: il tab, l'icona riusa assets/ui/icons/map-pin.png)
apps/mobile/src/spots/*.test.ts(x)                    (nuovi)
apps/mobile/src/trainingmode/trainingMode.ts (+ test) (BarPage "waterSpots", WATER_PAGES con «Spots» terzo se SPOTS_ON, OWN_PAGES) — lo prenderà TASK-526 B2 (lo stretching) al suo turno
apps/mobile/App.tsx                                    (il tipo Page e il tab nel blocco «outings», ~12 righe) — OCCUPATO da #2057 (TASK-347 E5), turno dal Coordinatore
apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts        — più PR aperte (#2053, #2057, #2060): turno dal Coordinatore
```

Letti e non toccati: `takeoffs/*` (il modello si copia, non si
generalizza: file nuovi invece di cambiare quelli del parapendio),
`water/*` (D li tocca), `sportmode/*`. Dalla parte D si **importano
soltanto** `api/surfaceWinds.ts` e `water/SurfaceWindCard.tsx` (nuovi di
D2): la scheda dello spot aspetta D2 in `main`, la mappa no.

**E0 — privacy** (prima dell'accensione): una frase sugli spot e su «Your
outings here» in `about/content/{en,it,de,fr,es}.ts` (OCCUPATI da #2051),
`site/privacy/**`, `about/documents.test.ts`. Proposta al Coordinatore:
**una sola PR privacy per D0 ed E0**, al turno «privacy: libera».

**E3 — l'accensione**: `spotsOn.ts` = `true` e i test che contano i tab
del modo `water`, dopo il passo sul server, le foto dal simulatore e il sì
dell'utente.

**Testi nuovi** (oltre all'Allegato A, dove ci sono già «Spots», «Search
spots», «Gusts {speed}», «Wind not available», «Your outings here:
{count}»; tutti da approvare dall'utente in italiano, uno per volta, poi
de/fr/es):

| Inglese | Italiano (proposta) | Dove |
|---|---|---|
| Zoom in to see the spots. | Avvicina la mappa per vedere gli spot. | mappa, riquadro troppo largo |
| Zoom in to see all the spots. | Avvicina la mappa per vederli tutti. | mappa, più di 1000 |
| The spots could not be loaded. | Non è stato possibile caricare gli spot. | mappa e scheda |
| Unnamed spot | Spot senza nome | scheda e segnaposto |
| Missing a spot? Add it on OpenStreetMap. | Manca uno spot? Aggiungilo su OpenStreetMap. | fondo della mappa |
| No spots here on OpenStreetMap yet. | Qui OpenStreetMap non ha ancora spot. | mappa vuota (con la copertura misurata, capiterà spesso) |
| Marina | Porto turistico | scheda, se l'utente vuole i porti |
| Sailing club | Circolo velico | scheda, se l'utente vuole i circoli |
| Spots map | Mappa degli spot | lettore di schermo |

«Try again», «© OpenStreetMap contributors», i nomi dei quattro sport e
«Wind» ci sono già.

**Risposte dell'utente (2026-12-05)**, tutte sulla proposta: 1) «OSM +
porti»: gli spot OSM dei quattro sport, più circoli velici e porti
turistici sotto la sola vela, e il link a OpenStreetMap; 2) «Search spots»
cerca i luoghi; 3) sotto il nome gli sport, e il luogo solo se OSM lo dice;
4) i 9 testi in italiano approvati così (de/fr/es con la parte di codice).
Via del Coordinatore lo stesso giorno: migrazione `0109_water_spots.sql`,
`app.py` e `shared-types/src/index.ts` dopo #2041 in `main`, `App.tsx`
dopo #2057 e 526 B2, `trainingMode.ts` dopo 526 B2, i18n nel blocco
«TASK-533 part E»; una PR privacy sola con D0, aperta dalla sessione D.
Scelte tecniche in `DECISIONS.md`, «ADR-0428, precisazione E».

**E1 — PR #2086** (`feat/TASK-533-e1-water-sport-spots`, 2026-12-05).
Il nome previsto `water_spots` era già preso dai punti di «Paddle»
(`water_spots.py`, `test_water_spots.py`, `paddle/waterSpots.ts`, TASK-246):
tutto si chiama **`water_sport_spots`** — tabella, migrazione
`0109_water_sport_spots.sql`, `water_sport_spots.py`,
`water_sport_spots_extract.py`, `GET /water-sport-spots`, shared-types
`waterSportSpots.ts`, fixture `water-sport-spots.json` e
`water-sport-spot.json`. «Your outings here» = uscite di chi chiede partite
entro 1500 m. **Resta**: il passo sul server (Coordinatore, col sì
dell'utente; i valori multipli come `sport=sailing;windsurfing` sfuggono ai
valori esatti di osmium: il passo conta quanti), poi E2.

**E2 — ramo `feat/TASK-533-e2-spots-app`** (2026-12-05, commit `82f56695`,
sopra E1, nessuna PR ancora). File nuovi in `apps/mobile/src/spots/`
(`SpotsMap.tsx`, `SpotSheet.tsx`, `SpotsFilter.tsx`, `spotsMapPage.ts`,
`spotText.ts`, `SpotsTabPage.tsx`, `SpotsTabIcon.tsx`, `spotsOn.ts` con
`SPOTS_ON = false`) e `api/waterSportSpots.ts`, coi test; i 12 testi nel
blocco «TASK-533 part E» delle quattro tabelle (de/fr/es approvati
dall'utente il 2026-12-05, «Sì, tutte»). La scheda dello spot prende il vento
da `windOf`, dove si aggancia la scheda di D2. Poi `trainingMode.ts`
(`waterPagesOf(spotsOn)`, «Spots» terzo solo con `SPOTS_ON`) e `App.tsx`
(il tab nel blocco «outings»); le pastiglie vanno a capo invece di
scorrere di lato (`tabs/TabSwipeOwners.test.ts`).
**E2 = PR #2095, in `main` 211b93cd** (2026-12-05), dopo E1 #2086 in `main`
8721b3b7; entra nell'OTA 38 a mappa spenta.

**Passo dell'estratto** (Coordinatore, dopo lo step 44 che porta la `0109`,
col sì dell'utente): le righe sono nella nota della sessione
`task-533-e-server-spots.md`. Otto estratti dei decolli già sul server,
osmium nel container `shaperoute-prefetch`, filtro `sport=*sailing` /
`sport=*surfing` (prende anche i valori multipli), circa 2.000–3.000 righe
attese, controlli: rotta = SQL su Genova, Antibes, Garda nord.

La docstring dell'estrattore (filtro `*sailing`/`*surfing`, `--osm`) =
**#2104, in `main` 36e972f9**. Il vento nella scheda dello spot = **#2124**
(`feat/TASK-533-e4-spot-wind`): `SpotWindCard` in `water/SurfaceWindCard.tsx`
usa solo il punto dello spot e non legge mai la posizione del telefono (la
mappa non la chiede mai); `SpotsTabPage` lo passa come `windOf`.
Step 44 (12-05 12:42Z, server 8f1765ff): `0109` applicata, tabella vuota.

**Resta per E** (sessione E archiviata dopo #2124; chi riprende parte da
qui): il passo dell'estratto del Coordinatore col sì dell'utente (righe
nella nota `task-533-e-server-spots.md`; i conteggi vanno scritti qui);
**E3** accensione (`SPOTS_ON = true` in `spots/spotsOn.ts`, una PR) = sì
dell'utente dopo estratto, foto dal simulatore al turno del Coordinatore e
la copia del sito con la frase degli spot (privacy #2089 in `main`).

**Passo dell'estratto fatto** (Coordinatore, 2026-12-05 14:06–14:12Z):
2793 righe in `water_sport_spots` (480 spot, 54 circoli, 2259 porti
turistici; per sport: sailing 2587, surfing 132, kitesurfing 62,
windsurfing 49); controllo delle rotte = SQL su Genova (14), Antibes (5),
Garda nord (9); mappa spenta. Resta E3.

Le domande com'erano state poste:

1. **Cos'è uno spot e da dove viene**, coi numeri qui sopra. Proposta: gli
   oggetti OSM `sport=windsurfing/kitesurfing/surfing/sailing`, più i
   circoli velici e i porti turistici sotto la sola «Sailing», e «Manca uno
   spot? Aggiungilo su OpenStreetMap.»; la mappa dice chiaro quando un posto
   non ha spot. Alternativa da spiegare: spot anche dalle uscite di MuW (dove
   almeno 3 persone diverse sono uscite, come lo storico dei decolli), una
   parte a sé, con una frase privacy nuova.
2. **Cosa cerca «Search spots»**. Proposta: i luoghi, come la ricerca di
   «Disegna» sull'acqua (laghi e spiagge), e sposta la mappa lì; i nomi
   degli spot sono già sulla mappa.
3. **La riga sotto il nome** («Windsurf · Sailing · Lake Garda» nello
   schizzo). Proposta: gli sport dello spot; il luogo solo quando OSM lo
   dice (`addr:city`, `is_in`), senza un servizio di luoghi nuovo.
4. **Cosa promette la mappa**: solo dove sono gli spot, il vento previsto
   e le proprie uscite; nessun «buono», «sicuro», nessuna altezza delle
   onde (fuori scope). Da confermare insieme alla 1, non è una domanda a sé.

**Domande per il Coordinatore**: il via; il numero della migrazione;
`app.py` e `shared-types/src/index.ts` dopo #2041; il turno di `App.tsx`,
`trainingMode.ts` (prima o dopo 526 B2) e i18n; una PR privacy sola con D0;
«ADR-0428, precisazione E» per le scelte tecniche (proposta).

## Parte F — l'orologio (2026-12-05)

Sessione «TASK-533 F watch». Via del Coordinatore (fork 4): F1 e F2, una PR
ciascuna; F2 unita in `main` come TASK-305 R4, non come bozza.
`targets/watch/**` è fuori da tutte e due le impronte (`WATCH_BUILD_PATHS`).
Scelta dell'utente sui numeri al polso: «Velocità, onde live».

- **F1 — #2094, in `main` 39bb5915.** Chiavi `speed` (`knots` / `units`),
  `nauticalMiles` e `waves` in `watchSports.ts` e `sports.json`, coi
  quattro ancora spenti. Testi dell'orologio «Speed now», «Avg speed», «Top
  speed», «Waves», «Longest wave», già nell'app e tradotti. Un'uscita
  dell'orologio aperta sul telefono prende il suo sport, non quello di
  «Settings», per la scheda, il titolo e «Save» (`FreeFinishCard`,
  `FreeFinishBanner`, `RunEnd`); prova in `watch/watchSurfRun.test.tsx`.
- **F1b — #2100, in `main` 1fa9a002.** La fine di un'uscita dell'orologio:
  - si salva la corsa dell'orologio, non il file del telefono;
  - Salute la scrive l'orologio, il telefono non la riscrive;
  - «Discard» non cancella una corsa del telefono rimasta da salvare
    (`watch/watchRunEnd.ts`, `activities/RunEndWatch.test.tsx`).
- **F2 — #2111, in `main` 37d5e573** (Swift; entra nella build iOS 1.2.2,
  non nell'OTA 38, che esce da 51d0e7db):
  - WatchCore: `TopSpeed.swift` (`TopSpeedScan`, `WaterLive`),
    `SurfWaves.swift` (`SurfScan`) e `Fixtures/water.json`. Sono 9 tracce
    finte; `src/water/waterParity.test.ts` le scrive
    (`WRITE_WATER_FIXTURE=1`) e le controlla dal lato JS, `WaterTests.swift`
    dal lato Swift. `WatchSports.swift` legge le chiavi nuove e accetta un
    file senza. `WatchFormat.swift` scrive nodi, km/h, mph e NM.
  - App dell'orologio:
    - nel surf, Waves e Speed now in diretta;
    - per vela, windsurf e kite, distanza (NM per la vela), Speed now e Top
      speed in nodi;
    - media, massima, onde e onda più lunga nei dettagli e nel riepilogo;
    - il blocco dell'acqua alla fine del conto alla rovescia;
    - la velocità massima tenuta 10 s, 3 s nel surf, come `waterNumbers`.
  - Telefono: i quattro escono da `NOT_ON_WATCH`. `WATER_ON_WATCH = false`
    (`src/watch/waterOnWatch.ts`): finché è spento, il telefono non sveglia
    l'orologio per loro. Anche con il JS della #2111 sull'orologio di oggi
    non cambia nulla (`waterOnWatch.test.ts`).
  - Wear OS legge lo stesso `sports.json`, quindi alla sua prima build offre
    anche i quattro, mappati in `Exercises.kt`: vela → `SAILING`; windsurf,
    kite e surf → `SURFING`, come Health Connect e l'iPhone.
    `ExercisesTest.kt` controlla solo gli sport offerti (via di fork 4).
    Prima era rosso anche su `main`, per yoga e gli sport di campo; si è
    visto solo perché la F2 tocca `Core/Fixtures/**`. Onde e nodi su Wear
    OS restano per la F4, dopo la build di TASK-527.
  - Prove: `swift test` verde; build del solo target dell'orologio verde
    (schema `watch`, simulatore watchOS, `CODE_SIGNING_ALLOWED=NO`, al
    turno Mac di fork 4).

### Per la build 1.2.2 e dopo

- La build iOS 1.2.2 porta la #2111 con `WATER_ON_WATCH = false`
  (Coordinatore, 2026-12-05). Il runtime resta 8abaeb92, quindi lo stesso
  JS arriva sia alla 1.2.1 (orologio vecchio) sia alla 1.2.2 (orologio
  nuovo).
- **F3 — #2136, in `main` ed21aad6.** L'utente ha detto «accendi gli sport
  d'acqua sull'orologio» (2026-12-05, 14:02Z, sessione della parte C).
  `WATER_ON_WATCH` non è più fisso: si legge una volta dal numero di build
  dell'app installata (`Constants.platform.ios.buildNumber`, il
  CFBundleVersion del binario, mai quello del manifest OTA).
  - Acceso da `MIN_PHONE_BUILD_FOR_WATER` = 19, la build EAS della 1.2.2
    (ee8553f7, commit ab213d42, impronta 8abaeb92). La 1.2.1 è la build 18.
  - Spento con un numero mancante (Expo Go), vuoto o non numerico, e su
    Android.
  - L'app dell'orologio viaggia dentro quella del telefono, quindi lo
    stesso JS lascia spenta la 1.2.1 (orologio vecchio) e accende la 1.2.2.
  - Resta un caso: un orologio con gli aggiornamenti automatici spenti si
    apre sulla lista degli sport, e il telefono registra normalmente.
  - Arriva sui telefoni con l'OTA 39, che il Coordinatore chiede
    all'utente dopo che la 1.2.2 è approvata e diffusa.
  - Strada scelta dal Coordinatore; niente `expo-application`, niente F2b.
- [ ] Criterio F sull'orologio vero: un'uscita di surf dall'Apple Watch
      senza telefono arriva sul telefono con le onde contate. Il percorso è
      provato dai test (`watchSurfRun.test.tsx`: Waves 2, Longest wave
      114 m). La prova vera è dell'utente, sull'orologio, dopo l'OTA 39.
- Wear OS (eventuale F4): onde e nodi in WearCore, dopo la build di
  TASK-527.

## File toccati

Parte 0 (questa PR): `docs/tasks/TASK-533.md`, `docs/STATUS.md` (la voce
del task), `docs/DECISIONS.md` (ADR-0428 e la riga d'indice),
`docs/INDEX.md` (una riga).

Lista **provvisoria** per parte; quella vera va al Coordinatore prima di
ogni parte. «(registro)» = una riga in un file condiviso.

**A**

```
packages/shared-types/src/sports/sailing.ts, windsurfing.ts, kitesurfing.ts, surfing.ts   (nuovi)
packages/shared-types/src/sports/index.ts                      (registro)
packages/shared-types/fixtures/contract.json, run-activities.json, reads.json
services/api/shaperoute_api/sports/sailing.py, windsurfing.py, kitesurfing.py, surfing.py (nuovi)
services/api/shaperoute_api/sports/__init__.py                 (registro)
services/api/shaperoute_api/activities.py                      (Literal RunActivity)
services/api/shaperoute_api/reads.py                           (NEWER_ACTIVITIES)
services/api/migrations/00NN_water_sports.sql                  (nuovo, numero dal Coordinatore)
services/api/tests/test_water_sports_api.py                    (nuovo)
apps/mobile/src/sports/sailing.ts, windsurfing.ts, kitesurfing.ts, surfing.ts            (nuovi, nascosti)
apps/mobile/src/sports/index.ts                                (registro)
apps/mobile/assets/engine/engine.zip                           (rigenerato per ultimo)
i test «di prima» di TASK-376 (una voce ciascuno)
```

**B**

```
apps/mobile/src/water/waterUnits.ts            (nuovo: nodi, miglia nautiche)
apps/mobile/src/water/topSpeed.ts              (nuovo: la migliore su 10 s)
apps/mobile/src/water/surfWaves.ts             (nuovo: le onde dalla traccia)
apps/mobile/src/water/outNotice.ts             (nuovo: «Before you go out»)
apps/mobile/src/water/WaterLive.tsx, WaterEnd.tsx (nuovi: i numeri in corsa e a fine uscita)
apps/mobile/src/settings/sport.ts              (Sport, ACTIVITY, ALL_SPORTS, withoutRouteLabel)
apps/mobile/src/settings/sportFamilies.ts      (FAMILY_OF: water)
apps/mobile/src/screens/RunNoRouteButton.tsx
apps/mobile/src/imports/fit.ts, imports/fileTrack.ts
apps/mobile/src/social/PublicParts.tsx
apps/mobile/src/sportSigns/**                  (quattro segni, con TASK-510)
apps/mobile/src/watch/watchSports.ts           (NOT_ON_WATCH fino alla parte F) e sports.json
apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts
```

**C** (vera, vedi «Parte C — dove siamo»): C1 `run_stats.py`,
`sport_outings.py`, `tests/test_water_outings.py` (nuovo),
`tests/test_run_stats.py`, `shared-types/src/sportOutings.ts`, fixture
`sport-outings.json` e `water-stats-request.json` (nuova); C2
`sportmode/sportMode.ts`, `sportmode/OutingsToday.tsx`,
`trainingmode/trainingMode.ts`, `App.tsx` (una riga, al suo turno),
`water/WaterToday.tsx` e `water/waterOutings.ts` (nuovi),
`activities/runStatsOut.ts`, `api/runStats.ts`, fixture
`water-outings.json` (nuova), i18n e i test; C3 `water/waterSeason.ts`,
`water/waterTodayLayout.ts`, `water/WaterCharts.tsx`,
`water/WaterLastOuting.tsx`, `water/WaterTodayEditor.tsx` (nuovi),
`water/WaterToday.tsx`, `water/waterOutings.ts`, i18n e i test.

**D** (lista vera, approvata dal Coordinatore il 2026-12-05):

```
D1a  services/api/shaperoute_api/winds/sources.py, winds/icosahedral.py (nuovo)
     services/api/tests/test_winds.py, tests/test_winds_icosahedral.py (nuovo)
D1b  services/api/shaperoute_api/winds/grid.py, sources.py, store.py, job.py, api.py
     services/api/tests/test_winds_surface.py (nuovo)
D1c  services/api/shaperoute_api/winds/sources.py, store.py, job.py,
     services/api/tests/test_winds_surface.py (ICON-EU, sì dell'utente)
D0   apps/mobile/src/about/content/{en,it,de,fr,es}.ts, about/documents.test.ts,
     site/privacy/**/index.html (al turno «privacy: libera»)
D2   apps/mobile/src/api/surfaceWinds.ts, water/surfaceWind.ts,
     water/SurfaceWindCard.tsx (nuovi, coi test); water/waterTodayLayout.ts,
     WaterToday.tsx, WaterTodayEditor.tsx, waterTodayLayout.test.ts; i18n
```

Il cron sul server ha una riga in più per `winds.job icon-eu` (D1c).

**E**: `services/api/shaperoute_api/water_spots.py`,
`water_spots_extract.py` (nuovi), `migrations/00NN_water_spots.sql`,
`app.py` (il router); `apps/mobile/src/spots/SpotsMap.tsx`,
`SpotSheet.tsx`, `spotsMapPage.ts` (nuovi), `sportmode/sportMode.ts`,
`App.tsx`, i18n.

**F**: `apps/mobile/src/watch/watchSports.ts`, `sports.json`,
`targets/watch/**`, `watch/watchTexts.ts`; per Wear OS i file di TASK-527.

**G** (provvisoria, dalla parte 0 del 2026-12-05):

```
G1 services/route-engine/route_engine/activities/sailing.py, sail_water.py, sailing.py   (nuovi)
   services/route-engine/route_engine/activities/__init__.py   (ENGINE_ONLY)
   services/route-engine/route_engine/__main__.py              (--activity sailing)
   services/route-engine/tests/test_sailing.py                 (nuovo)
G2 packages/shared-types/src/sports/sailing.ts, src/sports/index.ts, fixtures/*.json
   packages/shared-types/fixtures/route-request-sailing.json   (nuovo)
   services/api/shaperoute_api/sports/sailing.py, paddling.py, route_store.py, reads.py
   services/api/migrations/00NN_sailing_routes.sql             (nuovo, numero dal Coordinatore)
   services/api/tests/test_sailing_routes_api.py               (nuovo)
   apps/mobile/assets/engine/engine.zip                        (rigenerato per ultimo)
G3 apps/mobile/src/sports/sailing.ts, route/distance.ts, water/WaterToday.tsx
   apps/mobile/src/water/SailNotice.tsx                        (nuovo)
   apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts
```

## Criteri di accettazione

- [x] Parte 0: le scelte dell'utente sono scritte qui, schizzo e testi
      approvati, una PR di soli documenti.
- [x] A: un'uscita di ognuno dei quattro sport si salva sul server e si
      rilegge; un'app vecchia non riceve i loro post; migrazione provata.
      — #1858 (`test_water_sports_api.py`); sul server col passo della
      `0095`.
- [ ] B: a fine uscita i numeri sono quelli della scelta 2 (nodi, miglia
      nautiche per la vela) e della scelta 3 (surf); l'avviso esce una
      volta; test deterministici su tracce finte per velocità massima e
      onde.
- [x] C: scelto uno dei quattro sport la barra è Home · Today · Spots ·
      Explore · Profile. — «Today» in C2 (#1952) e C3 (#1989: stagione,
      grafici, Personalizza); fino alla parte E la barra è Home · Today ·
      Explore · Profile (scelta dell'utente del 2026-12-04), «Spots» arriva
      con E.
- [ ] D: la scheda «Wind» mostra vento e raffiche a 10 m in nodi, con
      fonte e corsa; senza corsa «Wind not available».
- [ ] E: la mappa mostra gli spot con «© OpenStreetMap contributors» e la
      scheda di uno spot col vento.
- [ ] F: un'uscita di surf registrata dall'Apple Watch senza telefono
      arriva sul telefono con le onde contate.
- [ ] G: il motore disegna cerchio, cuore e stella fino a 10 NM sul lago
      (oltre 150 m dalla riva) e fino a 3 NM al mare (fra 300 m e 1 NM
      dalla riva), con test deterministici su acqua finta; al mare oltre
      5 NM rifiuta con un errore suo; canoa, nuoto e strade danno i
      percorsi di prima (`test_same_routes`); una distanza che non entra
      dice a quanto entra; l'app offre 2–10 NM, mostra l'avviso prima del
      primo percorso di vela e apre «Disegna» da «Draw a route» in «Today»
      della vela senza cambiare la barra; niente esempi in «Explore».

## Fuori scope

- Canottaggio, arrampicata, equitazione, pilates: citati il 2026-12-02 e
  non avviati.
- Previsioni delle onde (altezza, periodo, marea) e ogni giudizio sul
  meteo («buono», «si esce», «sicuro»).
- Servizi meteo terzi (Windy, Windguru, Open-Meteo): solo DWD ed ECMWF dal
  nostro server.
- Carte nautiche, fondali, rotte delle navi, avvisi ai naviganti.
- Salti del kite, virate e strambate contate, regate, boe.
- Il gioco delle forme e i record di distanza per windsurf, kite e surf.
- Cambiare la canoa o il nuoto.

## Esito

*(a fine task)*
