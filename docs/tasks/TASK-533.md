# TASK-533 — Gli sport d'acqua: vela, windsurf, kitesurf, surf

**Stato**: In corso · parte 0 chiusa il 2026-12-02 (scelte dell'utente
fatte); parte A (solo server) in `main` il 2026-12-02 (#1858,
`a78b3f91`), la `0095` sul server dal passo 34 (2026-12-03); parte B in
corso dal 2026-12-03: B1 in `main` (#1877, `e4320d08`, sport spenti), B2
in `main` (#1883, `4b655022`), l'accensione B3 in `main` (#1919,
`c20b6ece`), poi B2b = PR #2047 (2026-12-05, senza aspettare #1798) — vedi «Parte B —
dove siamo»; parte C
(«Today») in `main` il 2026-12-05: C1 server #1944 (`291d2fcf`, sul
server dal passo 40), C2 app #1952 (`271c1146`), C3 «Today» più ricca #1989
(`43061ff5`) — vedi «Parte C — dove siamo»
**Fase**: 5 · **Filone**: nuovo («Acqua»), fuori dai filoni del 2026-11-26:
l'ordine rispetto agli altri lo decide il Coordinatore con l'utente
**Branch**: parte 0 `docs/TASK-533-part-0`; poi una PR per parte
**ADR**: ADR-0428 · numero del task e dell'ADR dal Coordinatore (fork 3)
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
- #2047 in `main` il 2026-12-05. «Last km» in vela resta un chilometro in
  nodi, come deciso in B2.

**B2c — PR #2055** (`feat/TASK-533-b2c-sail-panel`, 2026-12-05): con B2b in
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

Le scelte tecniche sono in `DECISIONS.md`, «ADR-0428, precisazione B». Le
soglie delle onde sono una stima da scrivania: la prova è in
`PROVE-SUL-CAMPO.md`, «Sull'acqua».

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

**G**: da scrivere con la sua parte 0 (`services/route-engine/**`,
contratto, API, `apps/mobile/src/sports/sailing.ts` con `drawKm`).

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
- [ ] G: criteri nella sua parte 0.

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
