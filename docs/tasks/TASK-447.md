# TASK-447 — Togliere i «baffi»

**Stato**: In lavorazione — parte 0 (documenti e domande all'utente)
**Fase**: 5 · **Branch**: `docs/TASK-447-part-0`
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

## Scelte dell'utente (parte 0)

Tutte del 2026-12-02, con le immagini della pagina sopra.

1. **Prima il percorso senza baffi.** Quando il più simile ha baffi, esce
   per primo quello pulito: l'1 % di baffi costa 1 punto di somiglianza; il
   più simile resta fra le varianti.
2. **Sulle sette forme di oggi**: cuore, cerchio, stella, cavallo, luna,
   farfalla, lumaca (`W_DOUBLED`). Gatto, pesce, teste di cane e coniglio
   restano come sono (scelta dell'utente di TASK-140); parole, immagini e
   disegni a mano fuori.
3. **Il percorso pulito esce primo solo se resta almeno all'85 %** di
   somiglianza. Sotto, esce il percorso di oggi, identico. Nel banco
   cambiano il cuore 5 km di Trento, le due stelle e il cerchio; Trento
   10 km, Caldonazzo, Levico e la luna restano come oggi.
4. **Solo le richieste nuove.** Catalogo di «Explore» (1034 percorsi su
   2161 sono delle sette forme) e percorsi salvati restano come sono; gli
   esempi delle città sul server si rifanno da soli dopo il deploy, come a
   ogni cambio del motore.

## Come (deciso dall'agente su delega dell'utente, da confermare nella parte A)

- **Baffi a occhio** (`route_engine/whiskers.py`, nuovo): la quota della
  lunghezza entro 20 m da un altro tratto lontano almeno 60 m lungo il
  percorso (`validation.retraced`), più la quota negli anelli piccoli
  (ritorno entro 15 m dopo 60–400 m, la chiusura alla partenza esclusa),
  meno le stesse quote della forma piazzata. Un percorso è **pulito** con
  baffi a occhio ≤ 3 %. Nelle partenze vicine conta anche l'avvicinamento,
  che fa parte dei punti.
- **Ricerca** (`optimizer.search`, solo per le sette forme): non si ferma
  più a un percorso buono ma coi baffi; continua, con lo stesso budget di
  tracciamenti di oggi, finché trova un percorso buono e pulito. Alla fine:
  il più economico fra i buoni e puliti; se non c'è, il più economico fra i
  puliti con somiglianza ≥ 0,85 e distanza entro ±10 %; se non c'è
  nemmeno quello, **il percorso che la ricerca di oggi avrebbe dato**,
  calcolato coi tentativi fino al punto in cui oggi si fermava e col costo
  di oggi (stessa scelta, stessi punti).
- **Costo**: per un percorso pulito o candidato pulito, `W_SHAPE` × baffi
  a occhio (1 % = 1 punto di somiglianza, `W_SHAPE` = 3); il termine di
  oggi (`W_DOUBLED` 1,5 × stesso arco) resta per il ramo «come oggi».
- **Partenze vicine** (`nearby_starts`): se almeno un piano è pulito con
  somiglianza ≥ 0,85, vince il migliore fra quelli puliti per somiglianza
  meno baffi a occhio; altrimenti la scelta di oggi.
- **Varianti** (`alternatives`): quando il primo è un percorso pulito che
  ha preso il posto di uno più simile, quello più simile resta fra le
  varianti, per primo.
- **Tempi**: la ricerca può fare più tracciamenti di oggi (non più del
  budget); il banco della parte A li misura. Se la mediana cresce oltre il
  50 %, si dice all'utente prima del merge.

## Parti

- **0 — documenti e domande** (questa): task file, ADR-0368. Fatta il
  2026-12-02, PR `docs/TASK-447-part-0`.
- **A — il motore** (dopo il via del Coordinatore; PR del motore: la
  mergia l'utente): misura, ricerca, partenze vicine, varianti, test,
  banco prima/dopo sugli 8 casi sopra più i 7 cuori di TASK-131 e le 17
  forme di `measure_first_placement.py` nei luoghi finti (le forme fuori
  dalle sette: stessi percorsi). Prova `test_same_routes` per nuoto e
  pagaia (non cambiano: riga in `SAME_ROUTES_AS`); per corsa e camminata
  l'impronta cambia davvero (`ROUTES` in `test_walk_fingerprint.py`, come
  TASK-421). `engine.zip` rifatto per ultimo.
- **B — chiusura**: `ROUTE_ENGINE.md` §5 («I baffi del cuore» e
  «Strategia di ricerca»), ADR-0368 attiva, STATUS, COMPLETATI. Resta al
  Coordinatore: il passo del server (deploy del motore: gli esempi delle
  città si rifanno da soli) e l'OTA con `engine.zip`, ciascuno col sì
  dell'utente; poi la prova del cuore di Piazza del Duomo sull'iPhone.

## File toccati

Parte 0: `docs/tasks/TASK-447.md`, `docs/DECISIONS.md` (ADR-0368 in
«Voci nuove» e la sua riga nell'«Indice»).

Parte A (da confermare col Coordinatore prima del codice):

- `services/route-engine/route_engine/whiskers.py` (nuovo)
- `services/route-engine/route_engine/optimizer.py` (`search`, il costo)
- `services/route-engine/route_engine/nearby_starts.py` (`score`, la scelta)
- `services/route-engine/route_engine/alternatives.py`
- `services/route-engine/tests/test_whiskers.py` (nuovo)
- `services/route-engine/tests/measure_whiskers.py` (nuovo, il banco)
- `services/route-engine/tests/test_first_placement.py` (le impronte dei
  tracciamenti, se quelle delle sette forme si spostano)
- `services/api/shaperoute_api/route_store.py` (`SAME_ROUTES_AS`: nuoto e
  pagaia)
- `services/api/tests/fixtures/same_routes/` (la prova)
- `services/api/tests/test_walk_fingerprint.py` (`ROUTES`)
- `apps/mobile/assets/engine/engine.zip` (rifatto per ultimo)

Parte B: `docs/ROUTE_ENGINE.md`, `docs/DECISIONS.md`, `docs/STATUS.md`,
`docs/archive/COMPLETATI.md`, questo file.

## Criteri di accettazione

- Cuore 5 km da (46.0679, 11.1211): il primo percorso ha baffi a occhio
  ≤ 3 % e somiglianza ≥ 0,85; fra le varianti c'è quello da 0,94.
- Nel banco, dove nessun percorso pulito arriva a 0,85 (Trento 10 km,
  Caldonazzo, Levico 8 km, luna di Levico), il primo percorso è identico,
  punto per punto, a quello di `main`.
- Le forme fuori dalle sette, le parole, le immagini, i disegni, nuoto,
  pagaia e neve: stessi percorsi di `main` (prova `test_same_routes` e
  `measure_first_placement.py`).
- Test deterministici di `whiskers.py` (un baffo sul marciapiede di
  fronte, un anello, l'incavo del cuore che non conta) e della scelta.
- Banco prima/dopo con i tempi, nel task file.
