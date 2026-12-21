# TASK-447 — Togliere i «baffi»

**Stato**: Done (2026-12-02) — parte 0 (#1810) e parte A (#1839) in
`main`; restano il passo del server, l'OTA e la prova sull'iPhone, vedi
«Esito»
**Fase**: 5 · **Branch**: `docs/TASK-447-part-0` (#1810),
`feat/TASK-447-a-whiskers` (#1839), `docs/TASK-447-closing`
**ADR**: ADR-0368 (riservata dal Coordinatore il 2026-11-11) · assegnata
dal Coordinatore (fork 3) il 2026-12-02

## Obiettivo

Quando il motore sceglie fra i percorsi di una forma, i tratti di andata e
ritorno sulla stessa via (anche sul marciapiede di fronte o su una via
parallela) e gli anelli piccoli costano: l'utente riceve per primo un
percorso pulito, anche se un po' meno simile alla forma.

## Da dove viene

La prova dell'app nel simulatore del 2026-11-11
(`out/prova-app-2026-11-11/PROPOSTE.md`, punto 2 e «P6»): cuore da 5 km da
Piazza del Duomo, Trento (46.0679, 11.1211), varianti A 4,7 km · 94 %,
B 5,2 km · 92 %, C 5,3 km · 91 %; «mozzicone sotto la punta del cuore,
tratto sul ponte nella B, piccolo anello vicino alla partenza nella A».
Idea approvata dall'utente lo stesso giorno («Anche le idee»).

## Contesto da leggere

- `docs/ROUTE_ENGINE.md` §5: «Strategia di ricerca», «Partenze vicine»,
  «Altri percorsi fra cui scegliere», «Funzione obiettivo» (i baffi del
  cuore), §6 «Validazione» (ripercorrenza visiva).
- ADR-0107, ADR-0109, ADR-0118 (`grep -n "## ADR-01NN —"
  docs/archive/DECISIONS-fino-al-2026-11.md`): la penalità di oggi.
- `services/route-engine/route_engine/retracing.py`, `optimizer.py`
  (`search`: `good`, il costo), `nearby_starts.py` (`score`),
  `validation.py` (`retraced`), `alternatives.py`.

## Verificato su `main` (`0eec8619`, 2026-12-02)

- Il motore rifà esattamente le tre varianti della prova (A 4,72 km ·
  0,94, B 5,17 km · 0,919, C 5,34 km · 0,909), in 4,6 s sul Mac
  (`plan_nearby` in un processo, come `on_phone.plan_on_phone`, zone di
  `data/cache`).
- La penalità di oggi (`W_DOUBLED` 1,5 per cuore, cerchio, stella,
  cavallo, luna, farfalla, lumaca) conta solo i **pezzi dello stesso arco**
  percorsi due volte (`retracing.doubled_share`). I baffi della prova non
  lo sono: il ponte della B va e torna su due marciapiedi, il mozzicone
  sotto la punta su due vie parallele. Per la B la misura di oggi dà 1,6 %;
  la ripercorrenza visiva di `validation.retraced` (entro 20 m da un tratto
  lontano almeno 60 m lungo il percorso) dà 15 %.
- L'anello della A vicino alla partenza è **l'avvicinamento**: la A parte
  da un incrocio a 59 m (partenze vicine, ADR-0071) e andata e ritorno
  passano per strade diverse (anello di 125 m a 26 m dalla partenza).
- **Cambiare solo la misura non cambia i percorsi**: con la misura a occhio
  al posto di quella di oggi, anche col peso doppio, le tre varianti sono le
  stesse e cambia solo il loro ordine. `search` si ferma al primo percorso
  con distanza ±10 % e somiglianza ≥ 0,90 (`good`); il costo dei baffi
  sceglie solo fra quelli trovati fino lì. Per togliere i baffi `good` deve
  chiedere anche pochi baffi, e la ricerca va avanti oltre un percorso
  buono ma coi baffi.

## La prova (parte 0, solo esperimento)

Nessun codice nel repository: un modulo in scratch rimpiazza la misura e
`good` nel processo che misura. Dati, immagini e script in `out/TASK-447/`
del checkout principale (`before/`, `H3/`, `bench/`, `svg/`, `pagina/`).
Pagina per l'utente: https://claude.ai/artifact/Y5tx56iC3CL4Qq1hK9XrH4

- **Baffi a occhio**: la quota della lunghezza entro 20 m da un altro
  tratto del percorso lontano almeno 60 m (`validation.retraced`), più la
  quota negli anelli piccoli (il percorso torna entro 15 m da sé dopo
  60–400 m, la chiusura alla partenza esclusa), meno le stesse quote della
  forma piazzata (l'incavo e la punta del cuore, i tratti voluti).
- **`good`**: anche baffi a occhio ≤ 3 %.
- **Peso**: 1 % di baffi costa 1 punto di somiglianza, nella ricerca e
  nella scelta fra le partenze vicine (oggi mezzo punto, e solo lo stesso
  arco).

Cuore 5 km, Trento, Piazza del Duomo:

| | Km | Somiglianza | Baffi di oggi | Baffi a occhio | Anelli piccoli |
|---|---|---|---|---|---|
| A di oggi (prima) | 4,72 | 0,94 | 4,0 % | 8,9 % | 4,3 % |
| B di oggi | 5,17 | 0,919 | 1,6 % | 15,1 % | 12,8 % |
| C di oggi | 5,34 | 0,909 | 5,2 % | 10,1 % | 5,1 % |
| **Con la prova (prima)** | **4,45** | **0,87** | 0 % | 0 % | 0 % |

Con la prova la prima è la B senza il ponte e senza il mozzicone (0 m di
baffi contro 175 m e un anello di 125 m della A di oggi); la A da 0,94
resta fra le varianti, seconda. Tempi: vedi il banco.

### Il banco (2026-12-02, Mac a carico sotto 15, un processo alla volta)

Il primo percorso di ogni richiesta, oggi (`base`) e con la prova senza
limite di somiglianza (`H3`): km · somiglianza · baffi (andata e ritorno
entro 25 m, in metri) · anelli piccoli (metri). Script `heart447.py`,
`proto447.py`, `bench447.sh`, `sum447.py` copiati in `out/TASK-447/script/`.

| Richiesta | Oggi | Con la prova | Tempo |
|---|---|---|---|
| Cuore 5 km, Trento Duomo | 4,72 · 0,940 · 175 · 203 | 4,45 · 0,870 · 0 · 0 | 5,7 → 5,9 s |
| Cuore 10 km, Trento | 10,20 · 0,915 · 940 · 1224 | 10,88 · 0,831 · 225 · 250 | 7,8 → 12,7 s |
| Cuore 10 km, Caldonazzo | 9,41 · 0,822 · 535 · 913 | 11,02 · 0,731 · 225 · 287 | 3,7 → 6,2 s |
| Cuore 8 km, Levico | 8,76 · 0,860 · 170 · 158 | uguale | 2,7 → 5,2 s |
| Stella 5 km, Trento | 4,94 · 0,992 · 495 · 1260 | 5,61 · 0,989 · 185 · 393 | 3,2 → 6,9 s |
| Stella 5 km, Levico | 4,90 · 0,892 · 370 · 500 | 4,96 · 0,939 · 340 · 466 | 2,4 → 3,4 s |
| Cerchio 5 km, Trento | 5,15 · 0,939 · 280 · 469 | 4,85 · 0,855 · 135 · 0 | 2,9 → 4,2 s |
| Luna 8 km, Levico | 6,24 · 0,911 · 165 · 331 | 7,30 · 0,822 · 135 · 241 | 2,8 → 4,1 s |

A occhio: cuore 5 km di Trento, stelle e cerchio più puliti; a Trento
10 km (tornanti) il lobo destro diventa uno zig-zag, a Caldonazzo la punta
si sfa in un anello: la misura si lascia aggirare da percorsi più storti.
Da qui il limite della scelta 3. Un primo giro col Mac a carico 40 aveva
dato 16,5 s sul cuore di Trento: non è un tempo del motore.

## Scelte dell'utente

Tutte del 2026-12-02, con le immagini della pagina sopra.

1. **Prima il percorso senza baffi.** Quando il più simile ha baffi, esce
   per primo quello pulito: l'1 % di baffi costa 1 punto di somiglianza; il
   più simile resta fra le varianti.
2. **Sulle sette forme di oggi**: cuore, cerchio, stella, cavallo, luna,
   farfalla, lumaca (`W_DOUBLED`). Gatto, pesce, teste di cane e coniglio
   restano come sono (scelta dell'utente di TASK-140); parole, immagini e
   disegni a mano fuori.
3. **Il percorso pulito esce primo solo se resta almeno all'85 %** di
   somiglianza. Sotto, esce il percorso di oggi, identico.
4. **Solo le richieste nuove.** Catalogo di «Explore» (1034 percorsi su
   2161 sono delle sette forme) e percorsi salvati restano come sono; gli
   esempi delle città sul server si rifanno da soli dopo il deploy, come a
   ogni cambio del motore.
5. **(Parte A) Entro il 15 % dei km chiesti.** Dopo il primo banco della
   parte A (un cavallo di Levico a 11,8 km su 10): un percorso con meno
   baffi esce primo solo entro il 15 % dei km, in più o in meno.
6. **(Parte A) Il cavallo di Levico a 11,1 km va bene** («Sì, il cavallo a
   11,1 km va bene», riportato dalla sessione che ha avviato questa): col
   limite esce una variante a +11 %, baffi dal 44 % al 32 %, 0,959.

L'utente ha detto sì alla PR del motore (#1839) con i due punti da
guardare (il cuore 10 km di Trento, i tempi +60 %), tramite il Coordinatore.

## Come è uscito (parte A, deciso dall'agente su delega dell'utente)

- **Baffi a occhio** (`route_engine/whiskers.py`): la quota della lunghezza
  entro 20 m da un altro tratto lontano almeno 60 m lungo il percorso (la
  stessa risposta di `validation.retraced`, coi punti vicini da uno
  `shapely.STRtree`: provata uguale su 342 percorsi e sagome) **più** la
  quota negli anelli piccoli (ritorno entro 15 m dopo 60–400 m, la
  chiusura alla partenza esclusa), meno le stesse quote della forma
  piazzata. Sommate come nella prova su cui l'utente ha scelto: un ritorno
  sul marciapiede di fronte conta in tutte e due. Contarlo una volta sola
  è stato provato e scartato: il cuore da 0,94 tornava primo di poco.
- **Ricerca** (`optimizer.search`, solo per le sette forme): prima la
  ricerca di oggi (`_search`, invariata); se il suo percorso ha baffi
  ≤ 3 % è il risultato. Altrimenti una seconda ricerca, in cui «buono»
  chiede anche ≤ 3 % e i baffi costano `W_WHISKERS` = `W_SHAPE` (1 % = 1
  punto) al posto del termine di oggi; i tracciamenti già fatti vengono da
  una memoria. Dei tentativi delle due ricerche con somiglianza ≥ 0,85,
  entro il 15 % e i 2 km dal bersaglio, quello che `_done` sceglie vince
  solo se costa meno, così pesato, del risultato di oggi; altrimenti il
  risultato di oggi, identico. Il 3 % è solo il punto in cui la seconda
  ricerca può fermarsi: chiederlo anche per vincere lasciava le stelle
  come oggi (le punte superano sempre il 3 %), contro quanto visto nella
  prova.
- **Partenze vicine** (`nearby_starts`): `clean_score` (somiglianza meno
  distanza oltre la tolleranza meno baffi a occhio, l'avvicinamento a una
  partenza vicina compreso) sceglie fra i piani ≥ 0,85 ed entro il 15 %;
  prende il posto della scelta di oggi solo se la batte di più di
  `TIE_MARGIN`. Il percorso sostituito va per primo fra le varianti.
  `alternatives.py` non è cambiato.
- **Limite noto**: quando il percorso più pulito nasce dalla stessa
  partenza di quello di oggi, quello di oggi non resta fra le varianti (ci
  restano i percorsi delle altre partenze).

## Il banco della parte A

`tests/measure_whiskers.py`; qui le stesse richieste su `main` c77c15bf e
sul ramo, Mac scarico, un processo alla volta, tutte le partenze una dopo
l'altra (sul server vanno in parallelo). Dati in `out/TASK-447/benchA*`
del checkout principale. Primo percorso: km · somiglianza · baffi a
occhio.

| Richiesta | `main` | Con #1839 |
|---|---|---|
| Cuore 5 km, Trento Duomo | 4,72 · 0,940 · 9,4 % | 4,45 · 0,870 · 0 % (lo 0,94 resta variante) |
| Cuore 10 km, Trento | 10,20 · 0,915 · 29 % | 10,48 · 0,888 · 13 % (incavo aggrovigliato) |
| Stella 5 km, Trento | 4,94 · 0,992 · 47 % | 5,61 · 0,989 · 13 % |
| Stella 5 km, Levico | 4,90 · 0,892 · 26 % | 4,96 · 0,939 · 23 % |
| Cerchio 5 km, Trento | 5,15 · 0,939 · 18 % | 4,85 · 0,855 · 1,6 % |
| Farfalla 8 km, Trento | 8,00 · 0,909 · 25 % | 7,76 · 0,874 · 4,8 % |
| Cavallo 10 km, Levico | 10,02 · 0,981 · 44 % | 11,10 · 0,959 · 32 % |
| Lumaca 8 km, Trento | 7,41 · 0,911 · 12 % | 7,37 · 0,914 · 4,0 % |
| Luna 8 km Levico, cuore 10 km Caldonazzo, cuore 8 km Levico, gatto 5 km Trento | | identici punto per punto |

Tempi, giro a Mac scarico prima del limite dei km (il limite filtra solo la
scelta finale): mediana 2,4 → 3,9 s (+60 %), peggiore +3,7 s. Oltre il
+50 % detto sopra: detto all'utente prima del merge. Giri successivi
sporcati da altre sessioni (carico fino a 100).

## Parti

- **0 — documenti e domande**: task file, ADR-0368. #1810, 2026-12-02.
- **A — il motore**: #1839 (merge dell'utente), 2026-12-02, dopo TASK-532
  (#1843): prova `a50f813f6892`, riga del nuoto `ad566e4cc2c6 →
  d92a2a5f3401`, `ROUTES` = `a50f813f6892`, `engine.zip` rifatto.
- **B — chiusura**: questa, `docs/TASK-447-closing` (raccolta dal
  Coordinatore).

## File toccati

Parte 0: `docs/tasks/TASK-447.md`, `docs/DECISIONS.md`.

Parte A: `services/route-engine/route_engine/whiskers.py` (nuovo),
`optimizer.py`, `nearby_starts.py`; `services/route-engine/tests/`
`test_whiskers.py` e `measure_whiskers.py` (nuovi), `test_stop_earlier.py`
(punta su `_search`), `test_pieces_before.py` (farfalla, cavallo, lumaca
sulla griglia: impronte nuove); `services/api/shaperoute_api/route_store.py`,
`services/api/tests/test_same_routes.py` (ogni riga confronta i percorsi
del suo tipo, con test che lo tengono stretto), `test_walk_fingerprint.py`,
`fixtures/same_routes/a50f813f6892.json`;
`apps/mobile/assets/engine/engine.zip`. I tre file di test fuori lista con
il sì del Coordinatore.

Parte B: `docs/ROUTE_ENGINE.md`, `docs/DECISIONS.md`,
`docs/archive/COMPLETATI.md`, questo file.

## Criteri di accettazione

- Cuore 5 km da (46.0679, 11.1211): primo percorso a 0 % di baffi e 0,870,
  lo 0,94 fra le varianti. **Sì.**
- Dove nessun percorso con meno baffi arriva a 0,85 (entro il 15 %) il
  primo percorso è identico a `main`: Caldonazzo, Levico 8 km, luna, gatto
  **sì**; il cuore 10 km di Trento invece cambia (un percorso da 0,888 c'è),
  e l'utente l'ha visto prima del merge.
- Forme fuori dalle sette, parole, immagini, disegni, nuoto, pagaia, neve:
  stessi percorsi (prova `test_same_routes`, suite del motore 3853 verde).
  `measure_first_placement.py` non è stato rifatto.
- Test deterministici di `whiskers.py` e della scelta (`test_whiskers.py`,
  15). **Sì.**
- Banco prima/dopo con i tempi: sopra. **Sì.**

## Esito

Fatto il 2026-12-02. Sulle sette forme esce prima un percorso con meno
baffi a occhio, se resta almeno a 0,85 ed entro il 15 % dei km; altrimenti
il percorso di prima. Restano, al Coordinatore col sì dell'utente: il
passo del server (deploy del motore; gli esempi delle città si ridisegnano)
e l'OTA con `engine.zip`; poi la prova del cuore di Piazza del Duomo
sull'iPhone.
