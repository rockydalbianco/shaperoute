# TASK-605 — Sport nuovi adatti alla forma: e-bike, cicloturismo, orienteering, ghiaccio, corsa sul prato

**Stato**: In corso · A1, A1b, A2, A2b in `main`; server ai passi 52 e 53;
poi l'accensione col sito (vedi «Dove si riparte»)
**Fase**: 5 · **Branch**: `feat/TASK-605-a1-e-bike` (A1); documenti su
`docs/TASK-605-a1-notes` (spinto senza PR, nel lotto del Coordinatore)
**ADR**: ADR-0471 (proposta) · numeri dal Coordinatore (fork 6)
**Migrazione**: `0120_e_biking.sql` per la parte A (Coordinatore, fork 6,
2026-12-12: la `0119` passa a TASK-533 G2b, la vela, che entra prima e
allarga gli stessi CHECK). Ogni parte dopo chiede la sua.

## Obiettivo

Alla fine della parte 0: per ogni sport candidato è scritto se serve una
rete nuova del motore o se basta riusarne una, quanto costa, in che ordine
si fa e con quali file; le scelte di prodotto (quali sport, ordine, nomi,
icone, testi, avvisi) hanno una risposta dell'utente. Nessun codice.

## Da dove viene

Analisi di mercato del 2026-12-07
(`out/analisi-mercato-2026-12-07/ANALISI.md`, punto 14, «Sport nuovi
adatti alla forma»): orienteering e rogaining (punti → forma), e-bike e
cicloturismo (forme lunghe 30–100 km), pattinaggio su ghiaccio e lago,
corsa in pista / sul prato (micro-forme, come ciaspole e acqua libera),
drone / vela in regata (traccia libera sull'acqua). Esclusi gli sport al
chiuso senza GPS. L'utente il 2026-12-10: «Sì, sport nuovi» (riportato da
Pompo, `local_bc1a9101`).

## Contesto da leggere

- `docs/sports/COME-AGGIUNGERE.md` (la ricetta, sezioni 0–5) e
  `docs/sports/README.md` (zone fisse, banco).
- `docs/sports/bike.md` (rete bike, misure 10–30 km) e `gravel.md`.
- `docs/sports/snowshoes.md` e `services/route-engine/route_engine/snow.py`
  (forma libera su un'area, senza rete).
- `docs/tasks/TASK-533.md`, «Parte G» (la vela che disegna) e «Fuori
  scope» (regate e boe).
- `docs/tasks/TASK-552.md`, scelta 10 e parte I («disegna sul campo»).
- ADR-0320 (registro degli sport), ADR-0322 (gravel disegnato come bici),
  ADR-0342 (ciaspole sulla neve libera), ADR-0428 precisazione B (vela).

## Cosa c'è già (per non rifare)

| Candidato | Cosa esiste | Cosa manca | Strada proposta |
|---|---|---|---|
| **E-bike** | Rete `bike` (TASK-190); gravel disegnato come bici con `DRAWN_AS` in `walking.py` (ADR-0322), fuori dall'impronta | Il nome dello sport, i suoi record, le calorie (MET più bassi), il tipo Strava `EBikeRide` | **Riuso**: `e_biking` disegnato come `cycling`, 10–30 km, come il gravel. Nessuna rete nuova |
| **Cicloturismo** | Rete `bike`, ma 10–30 km; una zona da 30 km è ~26 × 26 km, scaricata da Overpass | Distanze 40–100 km: zone da ~90 × 90 km che Overpass non dà e che pesano 10 volte tanto | **Rete nuova** `touring` (strade e ciclabili, niente sentieri, marciapiedi né sterrati brutti) su zone preparate sul server da un estratto OSM, come le zone a piedi; solo sul server |
| **Orienteering** | Reti `foot` e `hike`; il GPX ha già i punti della traccia | I punti di controllo: dove stanno, numerati, nel GPX (`<wpt>`) e sulla mappa; il «punzone» quando ci passi | **Riuso** della rete (`hike` o `foot`) + un modulo nuovo del motore che sceglie i controlli sul percorso già disegnato, senza cambiarlo. Rogaining in una parte dopo |
| **Ghiaccio** | Pattini in linea (TASK-380) su strada; l'acqua come area (`water.py`) | Nessuna mappa sa quanto è spesso il ghiaccio | **Solo registrazione** (`recordOnly`), come la vela oggi; niente forma sul lago ghiacciato (vedi «Domande», 5) |
| **Corsa sul prato** | La forma libera su un'area (`snow.py`, che i parchi e i campi li **toglie**); TASK-552 parte I («disegna sul campo», scelta 10) vuole la stessa cosa sul prato del campo | L'area del prato: parchi, prati pubblici, campi aperti | **Modulo nuovo** `grass.py` sopra `water.WaterArea`, come `snow.py`; un solo modulo per questo task e per 552 I |
| **Vela in regata** | La vela disegna nella parte G di TASK-533 (PR #2117, motore, aperta); regate e boe sono nel «Fuori scope» di TASK-533 | — | **Nulla qui**: la forma sull'acqua è 533 G; le regate restano fuori: la sessione di 533 G è d'accordo (2026-12-10), 533 G non fa regate né boe; le regate sarebbero un task loro, dopo una scelta dell'utente |
| **Drone** | — | Il telefono non vola: la traccia è del drone; regole EU 2019/947 e zone vietate (D-Flight) | **Escluso** (proposta): MuW disegnerebbe rotte di volo che non può controllare |
| **Corsa in pista** (400 m) | La corsa registra già; sulla pista una forma non ci sta | — | **Nulla di nuovo** (proposta): la pista resta corsa; le micro-forme vanno sul prato |

## Il lavoro del motore, sport per sport

Le stime sono da scrivania: la parte «0b» di ogni sport le rifà col banco
(`tools/sport_bench/`, sei zone fisse, `--loader` per una rete che il
motore non ha ancora), al turno del Coordinatore, con `nice -n 10` e un
limite di tempo (il Mac si blocca sotto carico).

1. **E-bike — S, nessun cambio di percorsi.** Una riga in `DRAWN_AS`
   (`route_engine/walking.py`): `e_biking` → `cycling`, 10–30 km. È un file
   del motore, quindi PR del motore che unisce l'utente; `walking.py` è
   fuori dall'impronta (`WALK_ONLY`), i percorsi di prima restano identici
   (`test_same_routes`, nessuna riga in `SAME_ROUTES_AS`). Banco: nessuno
   nuovo, sono i numeri di `bike.md`. `engine.zip` si rifà per ultimo.
2. **Cicloturismo — L, il pezzo più caro.**
   - **Rete** `touring` (file nuovo `networks/touring.py`): da
     `BIKE_ROADS` via `track` (tranne `tracktype=grade1`), `path`,
     `footway`, `bridleway`, `pedestrian`, niente tratti a piedi con la
     bici. Le ciclovie (relazioni `route=bicycle`, EuroVelo) come
     preferite si misurano in B0: vanno scaricate a parte. Sui numeri di `bike.md` la rete
     cala di ~60 % a Trento (via 1 516 km di `track`, 1 070 di `path`,
     402 di `footway`) e di ~45 % a Milano (via 4 184 km di `footway`).
   - **Zone**: a 100 km il riquadro è ~87 × 87 km (11 volte quello da
     30 km). Stima della rete `touring` a 100 km: Trento ~23 000 km,
     Milano ~65 000 km. Overpass non risponde su riquadri così (lo dice già
     la vela a 45 km, TASK-533 G): le zone vanno tagliate sul server
     dall'estratto OSM con `zone_extract.py` (ADR-0119, c'è già), una zona in memoria
     alla volta (`Zones(in_memory=1)`). Passo sul server col sì
     dell'utente; spazio disco da misurare.
   - **Tempi e memoria**: a 30 km la bici impiega fino a 12,7 s a Milano.
     Il banco misura 40, 60, 80, 100 km su cerchio, cuore, stella; **la
     distanza massima la decide il banco** (se 100 km non sta in memoria o
     in 60 s sul server, si propone il tetto che ci sta).
   - **Solo server**: niente rete `touring` sul telefono (come la canoa).
   - Moduli nuovi: `activities/bike_touring.py`, `networks/touring.py`; due
     righe nei registri (`activities/__init__.py`, `networks/__init__.py`);
     `__main__.py` e `anchored.py` scelgono già la rete con
     `OsmnxSource.for_activity`. Prova `test_same_routes`: corsa, bici,
     canoa e gli altri danno i percorsi di prima.
3. **Orienteering — M.** Il percorso lo disegna la rete che c'è (`hike`
   proposta, perché i controlli stanno bene su sentieri e incroci); un
   modulo nuovo `controls.py` sceglie sul percorso già fatto i punti di
   controllo: gli angoli della forma, poi un punto ogni tanto fino al
   numero scelto, sempre su un nodo del grafo (incrocio, fine sentiero),
   mai a meno di 150 m l'uno dall'altro. Non cambia il percorso: resta
   fuori dall'impronta come `walking.py`. Nel GPX i controlli diventano
   `<wpt>` numerati (`export_gpx.py`, campo opzionale). Banco: le sei zone
   a 3/5/8 km, quanti controlli escono e quanto distano.
4. **Ghiaccio — nessuno.** Solo registrazione.
5. **Corsa sul prato — M.**
   - Modulo nuovo `grass.py` sopra `water.WaterArea`, come `snow.py`
     (che non cambia): dentro `leisure=park`, `leisure=recreation_ground`,
     `leisure=common`, `landuse=grass` e `landuse=meadow` **solo dentro un
     parco** (il prato agricolo è di qualcuno); fuori edifici, alberi e
     boschi, acqua, parchi giochi, `access=private`, campi da gioco
     (`leisure=pitch`, che sono di 552 I), con i margini da misurare.
   - Attività nuova `grass_running`, 0,3–2 km, forme del catalogo (come la
     carrozzina, `shapes=`), forma libera sul prato raggiunta da un
     sentiero o da una strada.
   - Banco sulle sei zone: a Trento, Milano (Sempione, Parco Nord) e
     Mantova i parchi ci sono; Fiemme e Asiago probabilmente «non ci sta»,
     e l'errore lo dice.
   - TASK-552 parte I riusa `grass.py` aggiungendo il campo (`leisure=
     pitch`): una regola sola, due sport. Chi lo scrive per primo lo decide
     il Coordinatore.

Ogni parte che tocca `services/route-engine/` è una PR del motore: la unisce
l'utente, con la prova `test_same_routes` (ADR-0320; `SAME_ROUTES_AS` solo
se cambia l'impronta senza cambiare i percorsi). Nella parte 0 il motore si nomina e non si tocca: è un file a turno
(Coordinatore, 2026-12-10). Il motore non importa
nulla da `api` né da `ai` e resta eseguibile senza rete; l'AI capisce la
richiesta («un cuore in e-bike di 20 km»), il motore decide il percorso.

## Le parti (proposta, una per sport)

Ogni parte segue la ricetta: 1 motore + contratto + API (profilo nascosto),
2 app («Soon»), poi l'accensione col sì dell'utente dopo il server. La
lista vera dei file va al Coordinatore prima del codice di ogni parte.

- **A — E-bike** (S). A1 motore + contratto + API + migrazione `0120`
  (allarga `runs`, `favorites`, `group_runs`); A2 app (profilo, riga in
  «Settings», Strava `EBikeRide`, Salute come bici, calorie sue, record
  suoi), «Soon» fino al server.
- **B — Cicloturismo** (L). B0 banco con `--loader` su un estratto (nessun
  file del motore), misure in `docs/sports/touring.md`; B1 rete e attività
  nel motore (PR dell'utente); B2 zone preparate sul server (passo col sì
  dell'utente); B3 contratto, API, migrazione; B4 app.
- **C — Orienteering** (M). C0 banco dei controlli; C1 `controls.py` e i
  `<wpt>` nel GPX (motore); C2 contratto e API (`controls` nella risposta
  del percorso, letture vecchie protette da `X-MuW-Reads`, ADR-0328);
  C3 app (controlli numerati sulla mappa, «punzone» a 20 m, tempi fra
  controlli). Rogaining (punteggi, ordine libero, tempo limite) in una
  parte dopo, se l'utente lo vuole.
- **D — Pattinaggio su ghiaccio** (S, solo registrazione). Contratto, API,
  migrazione, app; l'avviso di sicurezza alla prima uscita.
- **E — Corsa sul prato** (M). E0 banco con `--loader`; E1 `grass.py` e
  l'attività (motore); E2 contratto, API, migrazione; E3 app.

Ordine proposto: A, poi C, poi D (le più piccole), poi E e B. A e D non
toccano reti; B è la più cara e rischia di fermarsi a un tetto più basso
di 100 km.

## Domande di prodotto (all'utente, una alla volta)

Ognuna con la proposta pronta; le risposte si scrivono qui, con la data.

1. **Quali sport e in che ordine.** Proposta: e-bike, cicloturismo,
   orienteering, ghiaccio (solo registrazione), corsa sul prato; drone e
   regate fuori; la vela che disegna resta in TASK-533 G. Ordine: e-bike,
   poi orienteering, poi ghiaccio, poi prato, poi cicloturismo.
   **Risposta** («Sì, quest'ordine», 2026-12-10): i cinque sport, nell'ordine
   A e-bike, C orienteering, D ghiaccio, E prato, B cicloturismo; drone e
   regate fuori; la vela che disegna in TASK-533 G.
2. **E-bike**: nome «E-bike» in tutte e cinque le lingue, emoji ⚡ (🚴 è
   della bici, 🚲 del gravel); 10–30 km come la bici; record suoi, separati
   dalla bici; fuori dal gioco delle forme come bici e gravel (il gioco
   conta solo chi va a piedi, `game_rules.ON_FOOT`); a Strava come
   `EBikeRide`, in Salute come giro in bici.
   **Risposta** («Sì, così», 2026-12-10): tutto come proposto.
3. **Cicloturismo**: «Bike touring» / «Cicloturismo» 🧳; 40–100 km a
   passi di 10 (il tetto vero lo dice il banco, B0); solo strade e
   ciclabili, niente sentieri né sterrati brutti; solo dal server (serve la
   rete); record suoi come il gravel; fuori dal gioco come la bici. Sotto
   ogni percorso un avviso (`caution`, come Hike):

   | Inglese | Italiano |
   |---|---|
   | Long routes also use busy roads. Check the route before you set off. | I percorsi lunghi passano anche su strade trafficate. Guarda il percorso prima di partire. |

   **Risposta** («Sì, così», 2026-12-10): tutto come proposto.
4. **Orienteering**: nome «Orienteering» in tutte le lingue, 🧭; 2–15 km
   sulla rete `hike`. Sulla mappa solo i controlli numerati, la linea
   nascosta: la forma «appare» quando li hai presi tutti; «Show the line»
   per chi la vuole. 8 controlli di base, da 5 a 15. Il controllo si
   prende a 20 m, con una vibrazione e il tempo dal controllo prima.
   Rogaining in una parte dopo, se lo vuoi.
   **Risposta** («Sì, così», 2026-12-10): tutto come proposto.
5. **Ghiaccio**: «Ice skating» / «Pattinaggio su ghiaccio» ⛸️, solo
   registrazione, niente forma sul lago ghiacciato (MuW non sa quanto è
   spesso il ghiaccio, e un percorso disegnato inviterebbe a uscirci).
   L'avviso esce una volta, al primo avvio dello sport, e si rilegge dalla
   pagina dello sport:

   | Inglese | Italiano |
   |---|---|
   | Before you skate on natural ice | Prima di pattinare su ghiaccio naturale |
   | Go only where the ice is checked and skating is allowed. | Vai solo dove il ghiaccio è controllato e pattinare è permesso. |
   | MuW cannot know how thick the ice is. | MuW non può sapere quanto è spesso il ghiaccio. |
   | Never skate alone on a lake, and keep away from streams, outlets and reeds. | Mai da solo su un lago, e lontano da immissari, emissari e canneti. |

   **Risposta** («Sì, così», 2026-12-10): nome, emoji, solo registrazione e
   i testi dell'avviso come proposti; tedesco, francese e spagnolo con la
   domanda 7.
6. **Corsa sul prato**: «Grass run» / «Corsa sul prato» 🌿, uno sport a
   sé accanto alla corsa; 0,3–2 km; solo le forme del catalogo (niente
   parole né disegni: su un prato non ci stanno); solo nei parchi e prati
   pubblici; conta nel gioco come la corsa (è a piedi). Nessun avviso.
   **Risposta** («Sì, così», 2026-12-10): tutto come proposto.
7. **I testi** in inglese, italiano, tedesco, francese e spagnolo.
   Proposta: adesso quelli già scelti (nomi, avviso del ghiaccio, avviso
   del cicloturismo, «Show the line»); gli altri testi di ogni parte (per
   esempio i controlli dell'orienteering) in una tabella approvata prima
   del codice di quella parte. «… without a route» non cambia: e-bike e
   cicloturismo usano «Ride without a route», orienteering e prato «Run
   without a route», il ghiaccio «Skate without a route», che ci sono già.
   Bozza (tu nelle lingue che lo usano, come il resto dell'app):

   | Inglese | Italiano | Tedesco | Francese | Spagnolo |
   |---|---|---|---|---|
   | E-bike | E-bike | E-bike | E-bike | E-bike |
   | Orienteering | Orienteering | Orienteering | Orienteering | Orienteering |
   | Ice skating | Pattinaggio su ghiaccio | Eislaufen | Patinage sur glace | Patinaje sobre hielo |
   | Grass run | Corsa sul prato | Lauf auf der Wiese | Course sur l'herbe | Carrera sobre césped |
   | Bike touring | Cicloturismo | Radtour | Cyclotourisme | Cicloturismo |
   | Show the line | Mostra la linea | Linie zeigen | Afficher la ligne | Mostrar la línea |
   | Before you skate on natural ice | Prima di pattinare su ghiaccio naturale | Bevor du auf Natureis läufst | Avant de patiner sur glace naturelle | Antes de patinar sobre hielo natural |
   | Go only where the ice is checked and skating is allowed. | Vai solo dove il ghiaccio è controllato e pattinare è permesso. | Geh nur dort aufs Eis, wo es geprüft und Eislaufen erlaubt ist. | Va seulement là où la glace est contrôlée et où patiner est autorisé. | Ve solo donde el hielo está controlado y se permite patinar. |
   | MuW cannot know how thick the ice is. | MuW non può sapere quanto è spesso il ghiaccio. | MuW kann nicht wissen, wie dick das Eis ist. | MuW ne peut pas savoir quelle est l'épaisseur de la glace. | MuW no puede saber qué grosor tiene el hielo. |
   | Never skate alone on a lake, and keep away from streams, outlets and reeds. | Mai da solo su un lago, e lontano da immissari, emissari e canneti. | Lauf nie allein auf einem See und halte Abstand zu Zu- und Abflüssen und Schilf. | Ne patine jamais seul sur un lac et reste loin des arrivées et sorties d'eau et des roseaux. | Nunca patines solo en un lago y mantente lejos de entradas y salidas de agua y de los juncos. |
   | Long routes also use busy roads. Check the route before you set off. | I percorsi lunghi passano anche su strade trafficate. Guarda il percorso prima di partire. | Lange Strecken führen auch über stark befahrene Straßen. Sieh dir die Strecke vor dem Start an. | Les longs parcours empruntent aussi des routes fréquentées. Regarde le parcours avant de partir. | Las rutas largas también pasan por carreteras con tráfico. Mira la ruta antes de salir. |

   **Risposta** («Sì, approvo», 2026-12-10): la tabella come scritta; gli
   altri testi di ogni parte in una tabella sua, approvata prima del codice.

## File occupati da altri (da non toccare)

Dalle PR aperte e dai task file al 2026-12-10:

- **TASK-533 G1** (PR #2117, motore, aperta): `route_engine/__main__.py`,
  `activities/__init__.py`, `activities/sailing.py`, `sail_water.py`,
  `sailing.py`, `water_fit.py`, `tests/test_paddling.py`,
  `tests/test_sailing.py`, `tests/test_snowshoeing.py`,
  `tests/test_sport_registry.py`, `services/api/shaperoute_api/
  route_store.py`, `tests/test_record_only.py`,
  `tests/fixtures/same_routes/**`, `apps/mobile/assets/engine/engine.zip`.
  Poi G2/G3: `shared-types/src/sports/sailing.ts`, `src/sports/index.ts`,
  fixture, `api/sports/sailing.py`, `paddling.py`, `reads.py`, una
  migrazione, `apps/mobile/src/sports/sailing.ts`, `route/distance.ts`,
  `water/WaterToday.tsx`.
- **TASK-533 E** (mappa degli spot): `water_spots*.py`,
  `sportmode/sportMode.ts`, `App.tsx`.
- **TASK-552 C, D, H, F, I** (golf, basket, tennis e padel, orologio,
  disegno sul campo): lista al Coordinatore a ogni parte; `sports/
  golf.ts`, `basketball.ts`, `tennis.ts`, `padel.ts` e i registri.
- **TASK-598 B** (#2248): `apps/mobile/src/imports/NewWorkoutsCard*.tsx`.
- **TASK-592 C** (#2245): `migrations/0118_live_bells.sql`.
- **I registri condivisi** si toccano a turno, chiesto al Coordinatore:
  `packages/shared-types/src/sports/index.ts`, `fixtures/contract.json`,
  `run-activities.json`, `reads.json`, `services/api/shaperoute_api/
  sports/__init__.py`, `activities.py`, `reads.py`,
  `apps/mobile/src/sports/index.ts`, `settings/sport.ts`,
  `settings/sportFamilies.ts`, `screens/RunNoRouteButton.tsx`,
  `imports/fit.ts`, `imports/fileTrack.ts`, `social/PublicParts.tsx`,
  `watch/watchSports.ts`, i test «di prima» di TASK-376, `engine.zip`
  (una alla volta), le tabelle `i18n`.

## File toccati

Parte 0 (questo ramo):

```
docs/tasks/TASK-605.md        (nuovo)
docs/DECISIONS.md             (ADR-0471 e la riga d'indice)
docs/STATUS.md                (la voce del task)
docs/INDEX.md                 (una riga)
```

Lista **provvisoria** per parte, solo per stimare: quella vera si manda al
Coordinatore dopo il suo via, prima del codice. «(registro)» = una riga in un file condiviso, a turno.

**A — E-bike**

```
A1 services/route-engine/route_engine/walking.py               (DRAWN_AS)
   services/route-engine/tests/test_walking.py                 (una prova)
   packages/shared-types/src/sports/e_biking.ts                (nuovo)
   packages/shared-types/src/sports/index.ts                   (registro)
   packages/shared-types/fixtures/contract.json, run-activities.json, reads.json
   packages/shared-types/fixtures/route-request-e_biking.json  (nuovo)
   services/api/shaperoute_api/sports/e_biking.py              (nuovo)
   services/api/shaperoute_api/sports/__init__.py              (registro)
   services/api/shaperoute_api/activities.py                   (Literal)
   services/api/shaperoute_api/personal_bests.py               (Literal)
   services/api/shaperoute_api/reads.py                        (NEWER_ACTIVITIES)
   services/api/migrations/0120_e_biking.sql                   (nuovo)
   services/api/tests/test_e_biking_api.py                     (nuovo)
   apps/mobile/src/sports/e_biking.ts                          (nuovo, nascosto)
   apps/mobile/src/sports/index.ts                             (registro)
   apps/mobile/assets/engine/engine.zip                        (per ultimo)
   i test «di prima» di TASK-376 (una voce ciascuno)
A2 apps/mobile/src/settings/sport.ts, settings/sportFamilies.ts
   apps/mobile/src/screens/RunNoRouteButton.tsx
   apps/mobile/src/imports/fit.ts, imports/fileTrack.ts
   apps/mobile/src/social/PublicParts.tsx
   apps/mobile/src/watch/watchSports.ts                        (NOT_ON_WATCH)
   apps/mobile/src/i18n/it.ts, de.ts, fr.ts, es.ts
```

**B — Cicloturismo**

```
B0 tools/sport_bench/touring_loader.py                         (nuovo, solo banco)
   docs/sports/touring.md                                      (nuovo)
B1 services/route-engine/route_engine/networks/touring.py      (nuovo)
   services/route-engine/route_engine/networks/__init__.py     (registro)
   services/route-engine/route_engine/activities/bike_touring.py (nuovo)
   services/route-engine/route_engine/activities/__init__.py   (registro, dopo #2117)
   services/route-engine/tests/test_bike_touring.py            (nuovo)
B2 nessun file nuovo previsto: zone_extract.py (ADR-0119) taglia le zone sul server
B3 come A1 per bike_touring, con Zones(box="longest", in_memory=1)
B4 come A2
```

**C — Orienteering**

```
C1 services/route-engine/route_engine/controls.py              (nuovo)
   services/route-engine/route_engine/export_gpx.py            (<wpt> opzionali)
   services/route-engine/tests/test_controls.py                (nuovo)
C2 come A1 per orienteering, più il campo `controls` nella risposta
   (packages/shared-types, fixture nuova, services/api schemas.py → engine.zip)
C3 apps/mobile/src/orienteering/** (nuovi: controlli sulla mappa, punzone, tempi)
   più i registri di A2
```

**D — Ghiaccio**: come A1 e A2 senza il motore e senza fixture di
richiesta (`RecordedSport`); `apps/mobile/src/ice/IceNotice.tsx` (nuovo).

**E — Corsa sul prato**

```
E0 tools/sport_bench/grass_loader.py                           (nuovo, solo banco)
   docs/sports/grass.md                                        (nuovo)
E1 services/route-engine/route_engine/grass.py, grass_running.py (nuovi)
   services/route-engine/route_engine/activities/grass_running.py (nuovo)
   services/route-engine/route_engine/activities/__init__.py   (registro)
   services/route-engine/route_engine/__main__.py              (--activity, dopo #2117)
   services/route-engine/tests/test_grass.py                   (nuovo)
E2, E3 come A1 e A2
```

## Parte A — la lista approvata (Coordinatore, fork 6, 2026-12-12)

La lista provvisoria qui sopra vale come stima; questa è quella vera.
`walking.py` dà `API_ACTIVITIES` all'API e `test_sport_registry_api.py`
vuole `contract.json["activities"] == API_ACTIVITIES`: il motore da solo fa
la CI rossa. Quindi, come il gravel (#875):

- **A1 — una PR, la unisce l'utente** dopo una rilettura indipendente:
  motore (`walking.py`: `e_biking` disegnato come `cycling`, 10–30 km;
  `tests/test_walking.py`, `tests/test_e_biking.py` nuovo), contratto
  (`src/sports/e_biking.ts` nuovo, `src/sports/index.ts`, `src/index.ts`
  per `PersonalBest`, fixture `contract.json`, `run-activities.json`,
  `reads.json`, `route-request-e_biking.json` nuova, `test/eBiking.test.ts`
  nuovo, `test/sportRegistry.test.ts`), API (`sports/e_biking.py` nuovo,
  `sports/__init__.py`, `activities.py`, `personal_bests.py`, `reads.py`,
  `group_shape_rules.py`, `course_file.py`, `gallery_page.py`,
  `gym_plans.py`, `migrations/0120_e_biking.sql` nuova su `runs`,
  `favorites`, `group_runs`, `run_bests`; `tests/test_e_biking_api.py`
  nuovo, `test_sport_registry_api.py`, `test_record_only.py`,
  `test_personal_bests.py`, `test_course_file.py`,
  `test_group_shape_rules.py`), app col profilo nascosto
  (`sports/e_biking.ts` nuovo, `sports/index.ts`, `eBikeProfile.test.ts`
  nuovo, `sportProfiles.test.ts`, `activityName.test.ts`,
  `watch/watchSports.ts` con `NOT_ON_WATCH`), `engine.zip` per ultimo.
- **A2 — app, «Soon»**, dopo A1: `settings/sport.ts`, `sportFamilies.ts`,
  `RunNoRouteButton.tsx`, `imports/fit.ts`, `imports/fileTrack.ts`,
  `PublicParts.tsx`, `postMetrics.ts`, `GroupRunForm.tsx`,
  `PersonalBests.tsx`, `gym/outingHistory.ts`, `stretch/today.ts`,
  `sportSigns/sportIcons.ts`, i18n (nel proprio blocco in fondo), i test.
- **A3 — sito**, al turno del sito: `site/p/texts.js`, `site/content.js`,
  `site/live/view.js`, `site/tests/live.test.mjs`.

Condizioni del Coordinatore:

1. Nessun codice di A1 prima del «turno motore a 605», dopo 533 G2b in
   `main`; A1 parte da quel `main`.
2. File caldi, solo le righe dello sport nuovo: `activities.py`,
   `reads.py`, `sports/index.ts`, `src/index.ts`, le tre fixture,
   `engine.zip`; `gallery_page.py` dopo #2277 (596) e
   `group_shape_rules.py` dopo #2276 (602): si unisce `main` prima.
3. Le app vecchie (OTA 39–43, 1.2.2) non ricevono mai `e_biking` in una
   lettura che non sanno leggere (`X-MuW-Reads`, ADR-0328): una prova nel
   contratto, come per la vela.
4. L'impronta invariata si mostra: `test_same_routes` verde senza righe in
   `SAME_ROUTES_AS` (`walking.py` è in `WALK_ONLY`).

## A1 — com'è andata e cosa passa ad A2/A3 (2026-12-16)

- **PR #2326** (`feat/TASK-605-a1-e-bike`, head `a71e8b49`), dal turno del
  motore su `main` `c7615a91`. Motore (`walking.py`), contratto, API
  (`EBikeRide`, record suoi, `0120_e_biking.sql`), `X-MuW-Reads` (le app
  vecchie non la ricevono mai, prova nel test), profilo nascosto nell'app,
  `engine.zip`. `test_same_routes` verde senza righe in `SAME_ROUTES_AS`.
  Rilettura indipendente: «non blocca» (`out/coordinatore/review-2326.md`).
- **File in più**, approvati dal Coordinatore: `sport_words.py`,
  `settings/sport.ts` (`NOT_YET`: niente ricerca né modulo per pubblicare),
  `sportSigns/sportIcons.ts` + `assets/ui/sports/e-bike*.png`, `sports.json`
  e `Localizable.strings` dell'orologio rigenerati (`onWatch: false`), i test
  di elenchi e delle migrazioni di prima. `gallery_page.py` non toccato: va
  con A3.
- **Il segno**: la bici di Lucide con un fulmine, disegnato da
  `out/TASK-605/icons/draw.py`; l'utente l'ha approvato il 2026-12-16
  («Sì, va bene»).
- **Il nome** in A1 è «E-bike» fisso, non `tLater`: i test del sito
  (`guide.test`, `post.test`) chiedono sulla guida pubblica ogni sport che
  ha il nome in `tLater`, e `gallery.test` vuole i nomi di
  `gallery_page.py` uguali a quelli del sito.
- **Server**: la `0120` va nel passo 52, col sì dell'utente.

Da fare in A2/A3 (dalla rilettura del Coordinatore):

1. A2 rimette `tLater("E-bike")`: allora `guide.test` e `post.test` del sito
   chiedono l'e-bike. A2 porta le 4 chiavi i18n **e** le righe del sito di
   A3 (`site/p/texts.js`, `site/content.js`, `gallery_page.py`) nella stessa
   PR, oppure A3 va prima.
2. `E_BIKING` dell'app non ha `network: "bike"`: sul telefono non si
   disegna, mentre qui si dice di sì. Entra nella lista di A2.
3. Prima dell'accensione: una prova che un'app vecchia non si rompe con
   un'attività che non conosce in `planned_lives` e `group_shapes`, dove
   non c'è il filtro `X-MuW-Reads`.
4. Piccole: `safety_email.SPORTS` senza `e_biking` (la mail esce senza il
   nome dello sport); sulla mappa Live il tono è «other».
5. `gym_plans.py` (l'id «ebike» di «Settings») va con A2.

## A1b e A2 — com'è andata (2026-12-17)

- **A1** in `main` a `9c7069d0` (#2326). La `0120` e `engine.zip` vanno sul
  server al passo 52.
- **A1b = #2348**, una PR del server a sé (punto 3 sopra). Nel Feed, la riga
  Live delle app OTA 39–43 e 1.2.2 (`LivesRow.tsx`, TASK-468) chiama
  `activityName` → `profileOf`, che lancia un errore su uno sport che
  l'app non conosce. Ora `GET /lives` e `GET /users/{id}/lives` filtrano
  con `reads.sql("activity")` (`Shown`, lo stesso helper del Feed); prova
  in `test_e_biking_old_apps.py`. Le forme di gruppo sono sicure
  (`findProfile`, `sameSport` su stringhe, segno che ripiega sulla corsa).
  Va al **passo 53, prima dell'accensione**.
- **A2 = #2357**, in `main` a `975443ca`: riga «E-bike» «Soon» dopo «Gravel»; `network: "bike"`;
  gruppi, import (`e_biking` solo a sport pronto, prima `cycling`), post,
  record, stretching; `activityName` ripiega su «Activity»; una chiave
  i18n `"E-bike"` nelle 4 lingue (turno i18n del Coordinatore).
- **Scelta dell'utente (2026-12-17): «Sì, all'accensione»**. Il sito nomina
  l'e-bike solo quando è accesa. Fino ad allora, nell'app il nome resta
  «E-bike» fisso, non `tLater`.
- **PR di accensione** (dopo i passi 52 e 53, col sì dell'utente sulle
  schermate):
  - `ready: true`;
  - `tLater("E-bike")`;
  - `site/p/texts.js` e `site/content.js` con «30 sports» (anche
    `site/index.html`);
  - `gallery_page.py`.
- **`safety_email.py`**: la riga dell'e-bike in una PR piccola quando la
  597 A4 è in `main` (Coordinatore, 2026-12-17).
- **Scelta dell'utente (2026-12-17): «Sì, conta»**. Un giro in e-bike conta
  come uscita in bici nei piani di allenamento. **A2b = #2362**:
  `gym_plans.COUNTED_AS = {"e_biking": "cycling"}` è l'unica fonte;
  `gym_calendar.py` fa un giorno «bike» anche con un giro in e-bike;
  `gym/outingHistory.ts` mette l'e-bike nei traguardi di bici, gravel e MTB.
  Gravel e MTB non cambiano (non fanno un giorno «bike» lato server).
  Server al passo 53.
- Il tono «other» sulla mappa Live (`liveMap/sportColour.ts`) resta per la
  PR di accensione.

## Dove si riparte (2026-12-21)

A1 (#2326), A1b (#2348, `00eb3459`), A2 (#2357) e A2b (#2362, `9abb5431`)
sono in `main`. La sessione si chiude qui. Restano:

1. il server: la `0120` e `engine.zip` al passo 52; A1b e A2b al passo 53,
   sempre col sì dell'utente;
2. la PR di accensione, dopo i due passi: foto dal simulatore (turno del
   Coordinatore), poi il sì dell'utente sulle schermate. Contiene:
   - `ready: true` in `settings/sport.ts`;
   - `tLater("E-bike")` in `sports/e_biking.ts`;
   - `site/p/texts.js` e `site/content.js` con `e_biking: "E-bike"` in
     tutte e 5 le lingue;
   - «30 sports» in `content.js` e `site/index.html`;
   - `gallery_page.py` «E-bike»;
   - il tono bici in `liveMap/sportColour.ts`;
   - poi un'OTA;
3. `safety_email.py`: la riga dell'e-bike, quando la 597 A4 (#2361) è in
   `main`;
4. le parti B–E (cicloturismo, orienteering, ghiaccio, corsa sul prato), una
   alla volta, ognuna con la sua lista di file e i numeri dal Coordinatore.

## Server, migrazioni, motore

- **Migrazioni**: una per parte che aggiunge un'attività (A, B3, C2, D,
  E2): allarga i CHECK `activity` di `runs` e, se lo sport si disegna, di
  `favorites` e `group_runs`, leggendo il CHECK e allargandolo (come
  `0047_gym.sql`). `0120` ad A; le altre si chiedono al
  Coordinatore quando ci si arriva.
- **Server**: ogni parte con migrazione è un passo sul server col sì
  dell'utente. B2 è un passo a sé (zone del cicloturismo da un estratto
  OSM, spazio disco, `osmium`), col sì dell'utente.
- **Motore**: A1, B1, C1, E1 sono PR del motore che unisce l'utente, con
  `test_same_routes`; una alla volta per `engine.zip`, dopo #2117.
- **Telefono**: e-bike e orienteering anche sul telefono (reti `bike` e
  `hike` già lì); cicloturismo e prato solo dal server.
- **Impronta iOS**: nessun codice nativo previsto; se l'orologio entra
  (sport sul Watch), è una parte a sé al taglio nativo.

## Criteri di accettazione

- [x] Parte 0: le domande 1–7 hanno una risposta dell'utente, scritta qui.
- [x] ADR-0471 passa da «Proposta» ad «Attiva» con le scelte.
- [ ] Ogni parte ha la sua lista di file approvata dal Coordinatore prima
      del codice, e i suoi criteri scritti qui.
- [ ] Ogni PR del motore ha la prova `test_same_routes` verde e il banco
      di corsa, bici e canoa senza peggioramenti (`compare`).

## Fuori scope

- La vela che disegna (TASK-533 G) e le regate con le boe (fuori scope di
  TASK-533).
- Droni e ogni rotta di volo.
- Sport al chiuso senza GPS; la corsa in pista da 400 m come sport a sé.
- Forme sul ghiaccio naturale.
- Il disegno sul campo da gioco (TASK-552 parte I), salvo il modulo
  `grass.py` condiviso.
- Cambiare le distanze della bici o del gravel.

## Esito

*(a fine task)*
