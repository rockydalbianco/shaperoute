# TASK-552 — Gli sport di campo: calcio, calcetto, basket, golf, tennis, padel

**Stato**: In corso · 2026-12-12: D1 + H1 (server e contratto di basket,
tennis e padel) nella PR #2298, vedi la sezione sua · al 2026-12-09 sono in main A, B (B1–B9) e G (G1, G2,
G3); G2 e la parte app di G3 sono uscite con l'OTA 41. Per G restano il
passo server 49 (i badge, sì dell'utente) e la prova sul telefono. Le
prossime parti (C golf, D basket, H tennis e padel; poi F e I) partono in
una sessione nuova, quando lo dice il Coordinatore. E è passata a TASK-579
**Fase**: 5 · **Filone**: nuovo («Campo»), aperto dalla richiesta diretta
dell'utente sopra la regola dei tre filoni del 2026-11-26, come TASK-549
(Coordinatore, 2026-12-04)
**Branch**: parte 0 `docs/TASK-552-part-0` (senza PR, la raccoglie il
Coordinatore); poi una PR per parte
**ADR**: ADR-0436 · numeri dal Coordinatore (fork 3) il 2026-12-04
**Dipende da**: TASK-376 (il registro degli sport, ADR-0320), TASK-526 (la
modalità degli sport senza «Disegna», ADR-0421)
**Si incrocia con**: TASK-495 e TASK-540 (Gruppi e chat di gruppo: parte E),
TASK-527 e TASK-545 (l'orologio nel taglio nativo: parte F), TASK-413 (la
forma piazzata libera: l'idea «disegna sul campo»), TASK-530 (la scheda
dello store), gli i18n (oggi contesi da 549, 542, 511 B, 548 B)

## Obiettivo

L'utente il 2026-12-04: «fai lo sport anche calcio e calcetto, basket, golf
e registriamo la partita km percorsi gol, buche movimenti nel campo
possibilità di inserire la squadra ruolo... e poi dammi suggerimenti».
Poi, lo stesso giorno: «aggiungi anche lo sport tennis e paddle».

Alla fine: nel pannello degli sport ci sono **calcio, calcetto, basket,
golf, tennis e padel**, registrati senza forma. Una partita salva tempo, km e la mappa di
dove si è giocato (quando c'è il GPS), il risultato, i propri gol o punti,
il ruolo e la squadra; una partita a golf salva i colpi buca per buca.

## Contesto da leggere

- `docs/sports/COME-AGGIUNGERE.md` (la ricetta, sezioni 0–5) e
  `docs/sports/CONDIVISO.md`.
- ADR-0421 e `tasks/TASK-526.md`: la barra e il guscio delle modalità.
- ADR-0428 e `tasks/TASK-533.md`: l'ultimo gruppo di sport senza forma
  aggiunti insieme (parte A solo server, poi B).
- Per la parte E: ADR-0402 e `tasks/TASK-495.md` (Gruppi e uscite di
  gruppo).
- La proposta di partenza, coi suggerimenti: `out/sport-di-campo/PROPOSTA.md`
  nella copia principale (fuori dal repository).

## Parte 0 — le scelte dell'utente

Una domanda per volta, ognuna con la proposta già pronta. Le risposte si
scrivono qui con le parole dell'utente, poi in ADR-0436.

1. **Quali sport e in che ordine** («Tutti e quattro insieme», 2026-12-04):
   calcio, calcetto, basket e golf escono insieme. Scartata la proposta
   «calcio e calcetto, poi golf, poi basket».
   **Aggiunta** (2026-12-04, «aggiungi anche lo sport tennis e paddle»):
   tennis e padel entrano in questo task, prima elencati fuori scope.
   Nomi, numeri e tempi nella scelta 1 bis.
1 bis. **Tennis e padel** («Sì, così», 2026-12-04, risposta data nella
   sessione «Sport tennis e paddle» e girata qui): `tennis` «Tennis» 🎾
   (singolo o doppio, si sceglie all'avvio) e `padel` «Padel» 🎾 (sempre
   doppio), nella famiglia «In campo»; risultato a set e game, scritto a
   fine partita o game per game; a un tocco ace, doppio fallo, vincente,
   errore; km e mappa del campo all'aperto, km «(stima)» dai passi al
   coperto (scelta 3); una parte loro (H) che si accende insieme alle altre.
   **Il ruolo** («Sì, così», 2026-12-04): nel padel il lato, «destra» o
   «sinistra», scelto prima della partita e ricordato per la volta dopo,
   come il ruolo della scelta 6; nel tennis nessun ruolo (basta singolo o
   doppio). Scartato «nessun ruolo neanche nel padel».
2. **Nomi, emoji, famiglia** («Sì, così», 2026-12-04): `football`
   «Football» / «Calcio» ⚽ (a 11 e a 7, il formato si sceglie all'avvio
   della partita), `futsal` «Five-a-side» / «Calcetto» ⚽, `basketball`
   «Basketball» / «Basket» 🏀, `golf` «Golf» ⛳; una famiglia nuova
   «On the field» / «In campo» nel pannello, dopo «On the water». Scartato
   il calcio a 7 come sport a sé.
3. **Cosa si promette senza GPS** («Km stimati dai passi», 2026-12-04): al
   chiuso (basket, calcetto nel palazzetto) i km si stimano dai passi del
   telefono o dell'orologio e si scrivono «(estimate)» / «(stima)»; niente
   mappa del campo. Resta il resto della partita: tempi, punteggio, gol o
   punti, ruolo, squadra, battito dall'orologio. Scartata la proposta
   «niente km al chiuso, con un avviso».
   **Come** (deciso dall'agente, da verificare nella parte B): la distanza
   a piedi e di corsa che telefono e orologio scrivono già in Salute (iOS,
   `@kingstinct/react-native-healthkit`) e in Health Connect (Android,
   `react-native-health-connect`), letta per la finestra della partita;
   nessuna dipendenza nuova. Da controllare in B: se il permesso di lettura
   di quel dato è già chiesto, o se chiederlo vuole una build nativa; e
   cosa si mostra quando Salute non dà il permesso (proposta: solo il tempo,
   senza km).
4. **I numeri di una partita** («Sì, così», 2026-12-04):
   - calcio e calcetto: 1° e 2° tempo (la pausa non conta), km, velocità
     massima, sprint «(stima)», risultato noi–loro; con un tocco gol, assist,
     cartellino giallo o rosso;
   - basket: 4 quarti, km «(stima)» al chiuso, risultato noi–loro; con un
     tocco 2 punti, 3 punti, tiro libero, rimbalzo, assist, fallo;
   - sempre: ruolo, battito (con l'orologio), calorie.
   Scartata «meno tocchi» (solo gol, solo punti).
5. **Quando si segnano gol e punti** («Sì, così», 2026-12-04), in tre modi
   insieme:
   - durante la partita, dal telefono: tasti grandi sullo schermo di
     registrazione; ogni tocco salva anche il minuto («gol al 23'»);
   - a fine partita, nel riepilogo prima di salvare: contatori + / −, per
     chi tiene il telefono in borsa e per correggere un tocco sbagliato;
   - dal polso, con gli stessi tasti sull'orologio (parte F, dopo la build
     nativa).
   Scartata «solo a fine partita».
6. **Ruolo e squadra** («Sì, così», 2026-12-04):
   - il ruolo si sceglie da una lista prima del fischio e resta per la
     partita dopo: calcio portiere, difensore, centrocampista, attaccante;
     calcetto portiere, laterale, pivot, universale; basket playmaker,
     guardia, ala, ala grande, centro; golf nessuno (tennis e padel: nella
     scelta 1 bis, se serve);
   - nelle parti B–D squadra e avversario sono testo libero, e l'app
     ricorda i nomi già usati;
   - nella parte E la squadra diventa un Gruppo: rosa coi ruoli, capitano,
     partite coi convocati, classifica marcatori, la chat che c'è già. Solo
     persone con l'account; l'ospite col soprannome, senza dati suoi.
   Scartata «subito come Gruppo» (avrebbe fatto aspettare #1923).
7. **La mappa del campo** («Sì, così», 2026-12-04): il campo da
   OpenStreetMap (`leisure=pitch` con `sport=*`); a fine partita la traccia
   riportata sul campo disegnato, con le linee e girato per il verso giusto,
   come mappa di calore (più colore dove si è stati di più); senza campo in
   OSM, due tocchi sugli angoli opposti. Solo all'aperto, con il GPS;
   mostra zone, non singoli passi. Scartata «solo la traccia sulla mappa».
8. **Il golf** («Sì, così», 2026-12-04):
   - scorecard buca per buca su 9 o 18 buche: colpi, putt, fairway preso,
     green in regolamento; a fine giro totale, sopra o sotto il par,
     birdie, par e bogey;
   - buche e par da OpenStreetMap (`golf=hole`) dove il campo è disegnato;
     altrimenti il par si inserisce a mano la prima volta e si ricorda;
   - in gioco la distanza dal green dal GPS (davanti, centro, dietro), solo
     dove OSM ha il green;
   - anche km a piedi, tempo del giro, battito con l'orologio;
   - il colpo si segna con un tocco (telefono, poi polso); niente
     rilevamento automatico dei colpi.
   Scartata «solo scorecard».
9. **La modalità di ogni sport** («Sì, così», 2026-12-04; scartata «senza
   modalità propria»): la barra di ADR-0421, Home ·
   Oggi · pagina dello sport · Explore · Profilo. «Oggi» = «Record your
   match» (golf «Record your round»), l'ultima partita, la settimana.
   Pagina dello sport: «Matches» per calcio, calcetto, basket, tennis e
   padel (totali della stagione: partite, vittorie, gol o punti, km; i
   record; l'elenco; nella parte E anche la squadra), «Rounds» per il golf
   (giri, miglior giro, media sul par, l'elenco).
10. **«Disegna sul campo»** («Sì, più avanti», 2026-12-04): una piccola
    forma (cuore, stella, numero di maglia) da correre sul prato del campo,
    piazzata libera come le ciaspole (TASK-413), nel Feed come ogni
    disegno; in una parte sua (I), dopo che i sei sport sono usciti, con le
    misure del motore prima. Scartato «no, non serve».
11. **Il post della partita e i badge** («Sì, così», 2026-12-04), nella
    parte G:
    - il post nel Feed: per i cinque sport a partita il risultato grande,
      le squadre, i propri gol o punti col minuto, km e mappa del campo;
      per il golf la scorecard a griglia col totale sul par, birdie e bogey
      colorati; la stessa immagine per la Storia di Instagram;
    - i badge col sistema che c'è: per tutti prima partita, 10, 50 partite;
      calcio e calcetto primo gol, tripletta, 10 km in una partita; basket
      20 punti in una partita, prima tripla; tennis e padel primo set vinto,
      10 ace; golf primo par, primo birdie, giro sotto i 100 e sotto i 90;
    - le sfide del mese dopo, fuori da questo task.
    Scartato «senza badge».
12. **I testi** dell'interfaccia («Sì, approvo», 2026-12-04): Allegato A.
    Resta da scegliere in B solo la chiave inglese di «Pareggio».

## Allegato A — testi nuovi in inglese (approvati il 2026-12-04, scelta 12)

Già nell'app e riusati: «Record your outing» e «Last outing» danno il
modello di quelli sotto; «Distance», «Time», «Calories», «Heart rate»,
«Top speed», «This week», «This month», «Your best», «Got it», «Undo».

**Attenzione** (le traduzioni sono per testo inglese, ADR-0172): «Back»
(«Indietro»), «Left» («Restano»), «Right» e «Goals» («Obiettivi») esistono
già con altri significati; qui si usano «Back of the green», «Left side»,
«Right side», «Goals scored».

| Inglese | Italiano | Dove |
|---|---|---|
| On the field | In campo | famiglia nel pannello degli sport |
| Football | Calcio | nome dello sport |
| Five-a-side | Calcetto | nome dello sport |
| Basketball | Basket | nome dello sport |
| Golf | Golf | nome dello sport |
| Tennis | Tennis | nome dello sport |
| Padel | Padel | nome dello sport |
| Matches | Partite | tab e titolo |
| Rounds | Giri | tab e titolo del golf |
| Record your match | Registra la partita | «Oggi» |
| Record your round | Registra il giro | «Oggi» del golf |
| Last match | Ultima partita | «Oggi» |
| Last round | Ultimo giro | «Oggi» del golf |
| 11-a-side | A 11 | formato del calcio |
| 7-a-side | A 7 | formato del calcio |
| Singles | Singolo | formato del tennis |
| Doubles | Doppio | formato di tennis e padel |
| Your team | La tua squadra | prima della partita |
| Opponent | Avversario | prima della partita |
| Position | Ruolo | prima della partita («Role» non c'è, ma «Position» è il termine del calcio e del basket) |
| Goalkeeper | Portiere | ruolo, calcio e calcetto |
| Defender | Difensore | ruolo, calcio |
| Midfielder | Centrocampista | ruolo, calcio |
| Forward | Attaccante | ruolo, calcio |
| Winger | Laterale | ruolo, calcetto |
| Pivot | Pivot | ruolo, calcetto |
| Universal | Universale | ruolo, calcetto |
| Point guard | Playmaker | ruolo, basket |
| Shooting guard | Guardia | ruolo, basket |
| Small forward | Ala | ruolo, basket |
| Power forward | Ala grande | ruolo, basket |
| Center | Centro | ruolo, basket |
| Left side | Sinistra | lato, padel |
| Right side | Destra | lato, padel |
| 1st half | 1° tempo | durante la partita |
| 2nd half | 2° tempo | durante la partita |
| Half-time | Intervallo | durante la partita |
| Q{number} | {number}° quarto | basket |
| Goal | Gol | tasto |
| Assist | Assist | tasto |
| Yellow card | Giallo | tasto |
| Red card | Rosso | tasto |
| 2 points | 2 punti | tasto, basket |
| 3 points | 3 punti | tasto, basket |
| Free throw | Tiro libero | tasto, basket |
| Rebound | Rimbalzo | tasto, basket |
| Foul | Fallo | tasto, basket |
| Ace | Ace | tasto, tennis e padel |
| Double fault | Doppio fallo | tasto, tennis e padel |
| Winner | Vincente | tasto, tennis e padel |
| Error | Errore | tasto, tennis e padel |
| Set {number} | Set {number} | tennis e padel |
| Final score | Risultato finale | fine partita |
| Us | Noi | risultato |
| Them | Loro | risultato |
| Won | Vinta | risultato |
| Lost | Persa | risultato |
| Draw | Pareggio | risultato (diverso da «Draw» = «Disegna»: chiave da scegliere in B, p. es. «Tied») |
| Goals scored | Gol segnati | numeri e stagione |
| Points scored | Punti segnati | numeri e stagione |
| Sprints (estimate) | Sprint (stima) | numeri |
| {distance} (estimate) | {distance} (stima) | km dai passi |
| Where you played | Dove hai giocato | mappa del campo |
| Tap two opposite corners of the pitch | Tocca due angoli opposti del campo | campo non in OSM |
| Indoors | Al chiuso | titolo dell'avviso |
| Indoors the GPS cannot reach you: distance is estimated from your steps and there is no pitch map. | Al chiuso il GPS non arriva: i km sono stimati dai passi e non c'è la mappa del campo. | testo dell'avviso, una volta sola |
| Matches played | Partite giocate | stagione |
| Wins | Vittorie | stagione |
| Hole {number} | Buca {number} | golf |
| Par {number} | Par {number} | golf |
| Strokes | Colpi | golf |
| Putts | Putt | golf |
| Fairway hit | Fairway preso | golf |
| Green in regulation | Green in regolamento | golf |
| 9 holes | 9 buche | golf |
| 18 holes | 18 buche | golf |
| Set the par | Imposta il par | golf, campo non in OSM |
| To the green | Al green | distanza in gioco |
| Front | Davanti | distanza in gioco |
| Middle | Centro | distanza in gioco |
| Back of the green | Dietro | distanza in gioco |
| Best round | Miglior giro | «Rounds» |
| Average to par | Media sul par | «Rounds» |
| Birdie | Birdie | golf, uguale in ogni lingua |
| Bogey | Bogey | golf, uguale in ogni lingua |

Tedesco, francese e spagnolo con ogni parte di codice, col sì
dell'utente. I nomi dei badge e i testi del post nascono con la parte G,
quelli dell'orologio con la F, e passano dall'utente.

## Le parti (proposta, ordine dal Coordinatore con l'utente)

- **A** — gli sport nel registro e la migrazione che allarga
  `runs_activity_check` (server prima del contratto, come TASK-533 A).
  Migrazione dal Coordinatore quando ci si arriva.
- **B** — calcio e calcetto: registrazione, numeri, gol a un tocco, ruolo,
  squadra come testo, mappa del campo.
- **C** — golf: scorecard, buche da OSM, distanza dal green.
- **D** — basket: punti e quarti, anche senza GPS.
- **H** — tennis e padel: set e game, tocchi, singolo o doppio (scelta
  1 bis).
- B, C, D e H si accendono insieme (scelta 1): gli sport restano «Soon»
  finché non sono pronte tutte.
- **E** — le squadre dentro i Gruppi: rosa, ruoli, partite, marcatori.
  Tocca `group_chat.py` e i Gruppi: dopo #1923 (TASK-540).
  **E → TASK-579 B, 12-07**: nella parte 0 di TASK-579 (ADR-0459, ramo
  `docs/TASK-579-part-0` 920c3eea) l'utente ha scelto «squadra = Gruppo di
  tipo Team»; le squadre nei Gruppi si fanno lì, non più in questo task.
- **F** — l'orologio: gol, punti e colpi dal polso. Dopo la build nativa
  (TASK-527, TASK-545).
- **G** — il post e la Storia della partita, i badge.
- **I** — «disegna sul campo» (scelta 10): dopo l'uscita dei sei sport;
  prima le misure al banco, poi il motore.

Prima del codice di ogni parte: la lista dei file al Coordinatore.

## Parte A — dove siamo (2026-12-04)

Via del Coordinatore il 2026-12-04, migrazione `0101` (la prossima libera
diventa `0102`). Ramo `feat/TASK-552-a-field-sports-server`.

**Solo server, prima del contratto** (come TASK-533 A e TASK-531 B1; deciso
dall'agente su delega dell'utente, approvato dal Coordinatore): un'attività
nel contratto senza profilo dell'app fa cadere l'app, quindi contratto
(`shared-types`) e profili «Soon» vanno insieme nella B1.

- Sei file in `services/api/shaperoute_api/sports/`: `football`, `futsal`,
  `basketball`, `golf`, `tennis`, `padel`, registrati senza forma con la
  traccia (`record_only`), dopo `surfing` e prima di `gym`; nessun record
  personale, nessuna zona. Strava: `Soccer` (calcio e calcetto: Strava non
  ha il calcetto), `Basketball`, `Golf`, `Tennis`, `Padel`; nel GPX
  `<type>` è il nome dell'attività.
- La migrazione `0101_field_sports.sql` allarga `runs_activity_check` e
  `group_runs_activity_check` come la `0095`.
- `SERVER_FIRST` torna in `test_sport_registry_api.py` coi sei nomi
  (`FIELD`): i test che tengono l'API al contratto li leggono con
  `in_the_contract`. La B1 lo svuota.
- `test_groups.py` usava «golf» come sport sconosciuto: ora «curling».
- `apps/mobile/assets/engine/engine.zip` ricostruito per ultimo, dopo
  l'ultimo merge di main (i moduli `sports/` vanno sul telefono).

**Al chiuso e la partita** (deciso dall'agente, approvato dal
Coordinatore): la partita senza traccia (km stimati dai passi, scelta 3) e
i dati della partita (risultato, eventi col minuto, ruolo, squadra) vanno
nella parte B, con una tabella e una migrazione loro che allargano anche
`runs_track_check`. In A le sei attività si salvano solo con la traccia.

**La migrazione misurata** su righe finte in un PostGIS 16 locale
(immagine amd64 emulata su Mac arm64, quindi tempi pessimisti), come la
API la esegue (una transazione, le due tabelle bloccate fino alla fine):

| corse | uscite di gruppo | heap di `runs` | migrazione |
|---:|---:|---:|---:|
| 1 000 | 10 | 0,2 MB | 0,54 s |
| 10 000 | 100 | 2,3 MB | 0,47 s |
| 100 000 | 1 000 | 22,8 MB | 1,34 s |
| 1 000 000 | 10 000 | 227,6 MB | 2,08 s |

Circa 0,4–0,5 s sono il costo fisso di `migrate`. Script e JSON fuori dal
repository: `out/TASK-552/parte-A/` della copia principale.

**Esito**: #1933 in main (20e4bd02); la `0101` sul server col passo 39
(776352d0, 2026-12-04).

## Parte B1 — contratto e profili «Soon» (2026-12-04)

#1936 in main (2026-12-04). I sei sport nel contratto
(`packages/shared-types`, fixture `run-activities.json` e `reads.json`),
`SERVER_FIRST` tolto dai test dell'API; nell'app i sei profili (Salute:
`.soccer` 41 per calcio e calcetto, `.basketball` 6, `.golf` 21, `.tennis`
48 anche per il padel; Health Connect SOCCER 64, BASKETBALL 5, GOLF 32,
TENNIS 76 anche per il padel; MET del Compendium 7,0 · 7,0 · 6,5 · 4,8 ·
7,3 · 6,0), le righe «Soon» nella famiglia nuova «On the field» dopo «On
the water», «Record your match» / «Record your round» in «Disegna», sei
segni a linea (sorgenti in `out/TASK-552/icons/`), fuori dall'orologio fino
alla F. Il nome del calcio è la chiave che c'era, «Football@@sport»
(«Football» è già «Pallone» nelle forme); i testi dell'orologio in inglese
ora tolgono il contesto. Tedesco, spagnolo e francese approvati
dall'utente il 2026-12-04 («Sì, approvo»).

## Parte B — come la divido (deciso dall'agente su delega dell'utente)

Calcio e calcetto sono tanti pezzi; ognuno ha la sua PR, la sua lista di
file al Coordinatore e i suoi criteri qui prima del codice. Il modello è la
nuotata in piscina (TASK-400): la corsa resta una corsa, quello che la
partita ha in più sta in una tabella sua legata alla corsa.

- **B2 — server e contratto della partita** (migrazione `0102`). Tabella
  `run_matches`, una riga per corsa di calcio o calcetto: formato (a 11 o
  a 7, solo calcio), squadra, avversario, ruolo, risultato noi–loro, i due
  tempi (inizio e fine, la pausa non conta), gli eventi a un tocco (gol,
  assist, giallo, rosso) col minuto e il tempo. `PUT /me/matches/{key}`
  li salva per una corsa già salvata con la sua traccia (201 la prima
  volta, 200 dopo; 404 se la corsa non c'è o non è di calcio o
  calcetto); `GET /me/matches/{key}` li rende al proprietario; cancellare
  la corsa li cancella. Il ruolo si controlla dalla lista dello sport
  (calcio portiere, difensore, centrocampista, attaccante; calcetto
  portiere, laterale, pivot, universale). Basket, tennis e padel
  allargano la tabella nelle loro parti (D, H). Nessuna partita senza
  traccia qui.
- **B3 — l'app: la partita registrata**. Prima del fischio formato,
  squadra e avversario (l'app ricorda i nomi), ruolo; durante, i due tempi
  e i tasti grandi gol, assist, giallo, rosso col minuto; a fine partita
  il riepilogo con i contatori + / − e il risultato, poi la corsa salvata
  come sempre e la partita con `PUT /me/matches/{key}`.
- **B4 — la modalità**: «Oggi» con «Record your match», l'ultima partita
  e la settimana; «Matches» coi totali della stagione e l'elenco.
- **B5 — la mappa del campo**: il campo da OSM (`leisure=pitch`) o due
  tocchi sugli angoli, la traccia come mappa di calore.
- **B6 — al chiuso**: la partita senza traccia (allarga `runs_track_check`
  e i punti che leggono la traccia: GPX, Strava, il post), i km stimati da
  Salute / Health Connect (prima: se il permesso c'è già o vuole una build
  nativa); senza permesso solo il tempo.

### Criteri della B2

**Esito**: #1950 (migrazione `0102`, 0,2 s anche con un milione di corse).

- [x] `0102` crea `run_matches` (chiave la corsa, `ON DELETE CASCADE`),
      con i vincoli su risultato, minuti, tipi di evento e formato.
- [x] `PUT` e `GET /me/matches/{key}`: salvata due volte, una sola riga;
      un'altra persona, una corsa che non c'è o di un altro sport → 404;
      ruolo fuori lista, evento fuori dai tempi, risultato negativo → 422.
- [x] Il contratto ha il corpo della partita (`shared-types`, fixture e
      test), letto uguale dai test dell'API.
- [x] Test deterministici dell'API con il database; `docs/API.md` e
      `docs/DATABASE.md` sul ramo dei documenti.

### Criteri della B3 (deciso dall'agente su delega dell'utente)

Il modello è l'uscita in acqua (TASK-533 B2): la registrazione resta quella
di ogni sport senza percorso (`FreeRunScreen`), con una scheda sopra durante
e la sua fine al posto dei numeri della corsa; quello che va al server
segue la corsa come l'attrezzatura (`gear/gearOut.ts`).

- [x] Prima del fischio, sopra la registrazione appena partita: formato (a
      11 o a 7, solo calcio), la tua squadra e l'avversario (i nomi usati
      ritornano come scelte), il ruolo dello sport; tutto si può saltare.
      Niente in `ChooseScreen`.
- [x] Durante: «1st half» / «Half-time» / «2nd half» e i quattro tasti
      grandi (gol, assist, giallo, rosso), ognuno col minuto («Goal 23'»),
      l'ultimo tocco si toglie; lo stato resta sul telefono se l'app si
      chiude a metà.
- [x] A fine partita, al posto dei numeri della corsa: risultato noi–loro,
      i contatori + / − dei quattro, km, tempo e calorie; i limiti sono
      quelli dell'API (gol più assist non oltre i gol della squadra, al più
      2 gialli e 1 rosso).
- [x] «Save»: la corsa come sempre; la partita aspetta in un file finché
      l'API ha la corsa, poi `PUT /me/matches/{key}`; «Discard» la toglie,
      un rifiuto dell'API la lascia cadere, 30 giorni al più.
- [x] Test deterministici dei file puri (tempi, minuto, contatori, corpo
      della richiesta, nomi ricordati, coda) e delle schede.
- [x] Testi inglesi della tabella dell'allegato A con le traduzioni
      italiane; tedesco, spagnolo e francese col sì dell'utente.
- [x] Gli sport restano «Soon»: nessun cambiamento visibile in una build
      dello store.

**Esito della B3** (2026-12-05): PR #1958, unita in main 2a625bd5 il
2026-12-05. La partita in corso sta in `match/matchStore.ts`, quella da
mandare in `match/matchOut.ts`; il cambio account le dimentica. Testi
tedeschi, spagnoli e francesi approvati dall'utente il 2026-12-04. Va in un
OTA solo dopo il passo 40 del server (0102, fatto il 2026-12-05 04:06Z).

### Criteri della B4 (deciso dall'agente su delega dell'utente)

La modalità di calcio e calcetto (scelta 9, ADR-0421) come quella delle
uscite (TASK-526) e dello yoga (TASK-531 B3): Home · Oggi · Matches ·
Explore · Profilo. Il server oggi dà una partita per chiave, non l'elenco:
la B4 si divide in due PR.

**B4a — server e contratto** (nessuna migrazione):

- [x] `GET /me/matches?sport=&from=&to=`: le partite del proprietario in
      quei giorni, la più recente prima (data, km, tempo, squadre,
      risultato, i propri gol e assist), con i totali (partite, vittorie,
      pareggi, sconfitte, gol, assist, km) e i record (più gol in una
      partita, più km); la stagione la sceglie l'app.
- [x] Contratto: i tipi in `match.ts`, `fixtures/match-list.json`, test;
      test dell'API col database (vuoto, un altro proprietario, un altro
      sport, fuori dai giorni).

**Esito della B4a** (2026-12-05): PR #1961, unita 446292be; sul server
col passo 41 (serve il sì dell'utente).

**B4b — l'app**, spenta (`MATCHES_ON` falso) fino all'accensione di B, C,
D e H insieme:

- [x] «Oggi»: «Record your match», l'ultima partita (risultato, squadre,
      gol, km), la settimana.
- [x] «Matches»: i totali della stagione (partite giocate, vittorie, gol
      segnati, km), i record, l'elenco; una partita apre la sua attività.
      **La stagione di calcio e calcetto va da agosto a luglio**
      («2026/27», come i campionati): risposta dell'utente del 2026-12-04,
      scartato l'anno solare. L'app chiede al server dal 1° agosto al 31
      luglio.
- [x] La modalità nel guscio dell'app (`trainingMode.ts`, `App.tsx`) come
      quella delle uscite; icone delle tab: il segno dello sport e il
      calendario che c'è.
- [x] Testi dell'allegato A; tedesco, spagnolo e francese col sì
      dell'utente. Test deterministici di stagione, totali, pagine e guscio.

**Esito della B4b** (2026-12-05): PR #2002, unita cbd41ec8; nell'OTA 35
(spenta). Usa solo testi dell'allegato A già approvati: l'elenco delle
partite non ha un titolo suo e una stagione vuota mostra i totali a zero.
Tedesco, spagnolo e francese delle 5 chiavi approvati dall'utente il
2026-12-05 («Approvo»). Calcio e calcetto non sono ancora sceglibili in
«Settings» (`canChoose`): la modalità si vede solo all'accensione.

### Criteri della B5 (deciso dall'agente su delega dell'utente)

La scelta 7: a fine partita la traccia sul campo disegnato, come mappa di
calore. Il campo viene da OpenStreetMap attraverso il server (il telefono
non parla con Overpass); senza campo in OSM, due tocchi sugli angoli. Tre
PR, ognuna con la sua lista al Coordinatore.

**B5a — server e contratto** (migrazione `0105`):

- [ ] `GET /pitches?lat=&lon=`: i campi da calcio (`leisure=pitch` con
      `sport=soccer` o `futsal`) entro 400 m, ognuno come rettangolo
      (i quattro angoli, il lato lungo, il lato corto), dal più vicino.
      Una richiesta a Overpass per cella, tenuta su disco 30 giorni; con
      Overpass che non risponde, 503 e l'app passa ai due tocchi. Solo con
      l'account.
- [ ] La partita salva il suo campo: `pitch` (quattro angoli e da dove
      viene, `osm` o `taps`) in `PUT` e `GET /me/matches/{key}`; il
      server controlla quattro angoli e lati fra 15 e 130 m. `0105` aggiunge
      la colonna a `run_matches`.
- [ ] Contratto (`match.ts`, fixture, test) e test dell'API col database;
      Overpass finto nei test.

**B5b — l'app, il campo da OSM**:

- [x] A fine partita, con la traccia GPS, la scheda «Where you played»: il
      campo con le sue linee (metà campo, cerchio, aree), il lato lungo in
      orizzontale, e sopra la griglia di calore (12 × 8 zone, più colore
      dove si è stati più tempo). Contano solo i punti dei due tempi,
      pesati col tempo; zone, non passi.
- [x] Il campo scelto è quello di OSM che contiene più tempo della
      partita; sotto metà del tempo dentro, nessun campo (la B5c).
- [x] Il campo va al server con la partita (`pitch`, `osm`).
- [x] Test deterministici della geometria (rettangolo, verso, griglia) e
      della scheda. Testo «Where you played» dell'allegato A; tedesco,
      spagnolo e francese col sì dell'utente.

**B5c — l'app, due tocchi** quando OSM non ha il campo:

- [x] La mappa con la traccia; due tocchi su due angoli opposti; il verso
      del campo lo dà la direzione in cui la traccia si allunga di più
      (due angoli opposti da soli non bastano a dire un rettangolo).
- [x] Il campo toccato va al server (`pitch`, `taps`) e la scheda è quella
      della B5b. Testo «Tap two opposite corners of the pitch»; tedesco,
      spagnolo e francese col sì dell'utente.

**Esito della B5a** (2026-12-05): PR #2025 «pronta» 495c4734. Due
fixture nuove al posto della modifica di `match.json` (i test B3 dell'app
confrontano la richiesta con quel file): `match-pitch.json`,
`pitches.json`. Il 503 usa il codice `map_data_unavailable` che c'era:
`schemas.py` non è toccato. Cache del server in
`/app/data/cache/pitches/`, pochi kB per cella. Sul server con un passo
dopo il 41 (`0105` e riavvio).

**Esito della B5b** (2026-12-05): PR #2033, merge 41e2fa4f. Righe
del campo e griglia 12 × 8 con sole View (nessuna mappa); il campo è
sempre disegnato col verso giusto, mai specchiato. Il punto chiesto a
`/pitches` è la mediana dei punti GPS. Senza account o con la modalità spenta
(`MATCHES_ON`) `/pitches` non viene mai chiesto. Foto dal simulatore
con dati di esempio, approvate dall'utente.

**Esito della B5c** (2026-12-05): PR #2053 «pronta» 5b475c7e. File di
geometria `match/cornerTaps.ts` invece di `pitchCorners.ts`: su macOS si
scontrava con `PitchCorners.tsx` (nomi senza maiuscole). Mappa MapLibre
in una WebView come quella dei decolli, che non ruota; traccia di al
massimo 1500 punti. La scheda appare anche quando `/pitches` non
risponde. Dopo il secondo tocco la mappa di calore prende subito il
posto della mappa. Tedesco, spagnolo e francese approvati
dall'utente; foto dal simulatore approvate insieme a quella della B5b.

**Bozza della riga privacy** (per la PR privacy dell'accensione di B; la
decide l'utente, la porta il Coordinatore): «Quando registri una partita
di calcio o calcetto all'aperto, a fine partita il nostro server chiede a
OpenStreetMap (Overpass) i campi da calcio nella zona di circa un
chilometro dove hai giocato, per disegnare la tua mappa di calore. A
OpenStreetMap arriva solo il riquadro della zona, mai chi sei o il punto
esatto; la risposta resta sul nostro server 30 giorni ed è la stessa per
chiunque giochi lì. Se OpenStreetMap non ha il tuo campo, puoi
toccarne due angoli sulla mappa: il campo che ne esce (i suoi quattro
angoli), come quello trovato su OpenStreetMap, resta salvato con la
partita nel tuo account e se ne va quando cancelli la partita.»

### La partita nella pagina dell'attività (B5d, B5e)

Scelta dell'utente (2026-12-05, «Sì, tasto Partita»): sulla scheda di
un'attività di calcio o calcetto un tasto «Match», come «Flight analysis»
per il parapendio, apre una pagina con il risultato, i quattro contatori
coi minuti e «Where you played» con la mappa di calore. La scheda resta
corta.

Deciso dall'agente su delega dell'utente: la pagina dell'attività riceve
la traccia accorciata e senza orari (`GET /me/activities/{key}` dà
`short_line`; gli orari restano solo nella linea di `runs`), mentre la
mappa di calore pesa ogni punto col tempo e conta solo i due tempi.
Invece di allargare la risposta dell'attività per ogni corsa, la griglia
(12 × 8 zone, secondi in ogni zona) si calcola a fine partita, quando il
campo viene fissato, e si salva con la partita. La pagina la ridisegna
uguale a quella vista a fine partita, su qualsiasi telefono.

**B5d — server e contratto** (una migrazione, numero dal Coordinatore):

- [x] `run_matches.heat`: 96 interi (secondi per zona, nell'ordine di
      `heatOf`: righe dall'alto come disegnato, colonne lungo il lato
      lungo); può essere null; mai senza `pitch`.
- [x] `PUT /me/matches/{key}` la accetta; 422 se manca il campo, se le
      zone non sono 96 o se un valore è negativo o oltre i due tempi.
      `GET` la rende.
- [x] Contratto: `heat` e le costanti delle zone in `match.ts`, una
      fixture nuova, letta uguale dai test dell'API. `docs/API.md` e
      `docs/DATABASE.md` sul ramo dei documenti.

**B5e — l'app**:

- [x] Quando il campo viene fissato (da OSM o coi due tocchi) la partita
      in corso tiene anche la griglia, e «Save» la manda insieme al campo.
- [x] Sulla scheda di un'attività di calcio o calcetto, con account, il
      tasto «Match» chiede la partita (`GET /me/matches/{key}`) e apre la
      pagina: risultato e esito, gol, assist, gialli e rossi coi minuti,
      «Where you played» col campo e la griglia salvata. Senza griglia
      niente mappa; senza partita (404) nessun tasto.
- [x] Test deterministici della pagina, del tasto e della griglia
      salvata. Testo «Match» dell'allegato A; tedesco, spagnolo e
      francese col sì dell'utente.

**Esito della B5d** (2026-12-05): PR #2064, merge 300949e8. Migrazione
`0108_match_heat.sql` (`heat integer[]`, vincolo NOT VALID come la `0105`);
ogni zona va da 0 a 10 800 s, con numeri interi stretti. Sul server con lo
step 43 del Coordinatore, col sì dell'utente.

**Esito della B5e** (2026-12-05): PR #2085 «pronta» ab998174. La griglia
sta nella partita in corso (`withHeat`) e si ricalcola se cambiano il
campo o i tempi; «Save» la manda col campo senza toccare
`activitiesDoor.ts`. Il disegno è condiviso tra la fine della partita e la
pagina (`PitchHeatCells`). Il tasto chiede `GET /me/matches/{key}` solo per
calcio e calcetto, con account e modalità accesa. Foto dal simulatore con
dati di esempio e traduzioni de/es/fr approvate dall'utente insieme
(«Sì, approvo tutto»).
La #2085 è in main (32dad611). La 0108 è sul server con lo step 43
(2026-12-05).

### La partita al chiuso (B6a, B6b)

**Il permesso** (controllato il 2026-12-05):
- **iPhone**: la distanza a piedi e di corsa
  (`HKQuantityTypeIdentifierDistanceWalkingRunning`) si chiede a Salute
  mentre l'app gira, senza build nativa. Il testo
  `NSHealthShareUsageDescription` però non nomina distanza né passi: il
  testo nuovo arriva solo con la prossima build nativa.
- **Android**: Health Connect non ha né il plugin né i permessi di lettura
  nella build nativa (`app.json`). Lì non si legge niente fino al taglio
  nativo.
- **Privacy**: la pagina dice che da Salute si legge il battito «e
  nient'altro». Serve una frase nuova nelle 5 lingue, approvata
  dall'utente; il turno sui file della privacy lo dà il Coordinatore
  all'inizio della B6b. L'etichetta App Privacy la legge il Coordinatore
  prima dell'accensione.

**Divisione** (deciso dall'agente su delega dell'utente, file approvati
dal Coordinatore):
- **B6a**, server e contratto, PR #2093:
  - la 0110 allarga `runs_track_check` a calcio, calcetto, basket, tennis
    e padel; il golf resta con la traccia;
  - `PUT` e `GET /me/indoor-matches/{key}`;
  - la partita senza campo né mappa di calore;
  - il tipo nuovo `indoor` di X-MuW-Reads: un'app che non lo dice non
    riceve mai una corsa di campo senza traccia, neanche nella stagione.
- **B6b**, l'app: parte dopo le scelte dell'utente.

**Le scelte dell'utente per la B6b**, una per volta:
- (a) 2026-12-05 «SI INTERRUTTORE»: un interruttore «Al chiuso» nella
  scheda prima del fischio, ricordato per la volta dopo;
- (b) 2026-12-05 «Sì, solo il tempo»: senza la distanza da Salute (su
  Android, o con il permesso negato) la partita mostra solo il tempo,
  senza km; scartato «Mostra un avviso»;
- (c) 2026-12-05 «Accesa da subito»: la lettura della distanza da Salute
  è accesa con la B6b, senza aspettare la build nativa col testo nuovo di
  `NSHealthShareUsageDescription`. Scartata la proposta del Coordinatore di
  tenerla spenta fino ad allora.

**La frase della privacy** (it ed en approvate dall'utente il 2026-12-05,
«Sì, approvo»): va in «Apple Salute e Health Connect», dopo la frase sul
battito (`apps/mobile/src/about/content/*.ts`, poi
`node site/tools/make_privacy.mjs`):
- it: «Durante una partita al chiuso (calcio o calcetto con «Al chiuso»
  acceso), alla fine MuW legge da Apple Salute la distanza a piedi e di
  corsa che il telefono o l'orologio hanno registrato in quel tempo, solo
  il totale. Resta con la partita sul nostro server come distanza stimata
  e si vede nel suo post. Senza il permesso, la partita ha solo il tempo.»
  Consenso: «la lettura del battito e della distanza da Apple Salute».
- en: «During a match indoors (football or five-a-side with «Indoors» on),
  at the end MuW reads from Apple Health the walking and running distance
  your phone or watch recorded in that time, only its total. It stays with
  the match on our server as its estimated distance and shows in its post.
  Without the permission, the match has only its time.» Consent: «reading
  your heart rate and distance from Apple Health».
- de, es, fr approvate dall'utente il 2026-12-05 («Sì, approvo»), con il
  nome dell'interruttore «Al chiuso»: de «In der Halle», es «Bajo techo»,
  fr «En salle». Testi:
  - de: «Während eines Spiels in der Halle (Fußball oder Futsal mit «In der
    Halle» eingeschaltet) liest MuW am Ende aus Apple Health die Geh- und
    Laufdistanz, die dein Telefon oder deine Uhr in dieser Zeit
    aufgezeichnet hat, nur die Summe. Sie bleibt mit dem Spiel auf unserem
    Server als geschätzte Distanz und ist in seinem Beitrag zu sehen. Ohne
    die Erlaubnis hat das Spiel nur seine Zeit.» Einwilligung: «das Lesen
    deiner Herzfrequenz und Distanz aus Apple Health».
  - es: «Durante un partido bajo techo (fútbol o fútbol sala con «Bajo
    techo» activado), al final MuW lee de Apple Salud la distancia andando
    y corriendo que tu teléfono o tu reloj registraron en ese tiempo, solo
    el total. Se guarda con el partido en nuestro servidor como distancia
    estimada y se ve en su publicación. Sin el permiso, el partido solo
    tiene su tiempo.» Consentimiento: «la lectura de tu frecuencia cardiaca
    y tu distancia desde Apple Salud».
  - fr: «Pendant un match en salle (football ou futsal avec «En salle»
    activé), à la fin MuW lit dans Apple Santé la distance de marche et de
    course que ton téléphone ou ta montre ont enregistrée pendant ce temps,
    seulement le total. Elle reste avec le match sur notre serveur comme
    distance estimée et se voit dans sa publication. Sans l'autorisation,
    le match n'a que son temps.» Consentement : «la lecture de ta fréquence
    cardiaque et de ta distance depuis Apple Santé».

**Esito della B6a** (2026-12-05): PR #2093, unita a 5f9efe82; la 0110 è
sul server con lo step 45.

**Esito della B6b-1** (2026-12-05): PR #2120, unita a 6017ee84. I dati
della partita al chiuso nell'app, ancora senza schermate: lettore della
distanza da Salute, partita in corso in un file dell'account (ADR-0446),
coda di invio (prima la corsa, poi la partita), «Al chiuso» ricordato per
sport. In `account/phoneOwners.ts` i due file dell'account (approvato dal
Coordinatore).

**Esito della B6b-2** (2026-12-05): PR #2142, unita a 934b4764 (2026-12-05
23:32Z), 39 file:
- l'interruttore «Al chiuso» nella scheda prima del fischio, con la nota;
- con «Fatto» la partita all'aperto lascia il posto a quella al chiuso,
  dallo stesso fischio; la corsa libera sotto si chiude
  (`useIndoorHandover`);
- la partita senza mappa né GPS, con lo stesso tabellone; alla fine i km
  «(stima)» e il battito da Salute, oppure solo il tempo;
- le righe in «Le mie attività», «Partite» e «Oggi»;
- `indoor` in X-MuW-Reads dell'app;
- la frase della privacy nelle 5 lingue e le pagine del sito rigenerate.
Le foto dal simulatore (dati di esempio, `out/TASK-552-b6b2/`) sono
piaciute all'utente: «Sì, così», 2026-12-05 15:52Z. Dalle foto: la
casella del battito massimo dice «Max» (chiave che c'era già), perché
«Frequenza cardiaca massima» veniva tagliata. File in più approvati dal
Coordinatore: `App.tsx`, `MatchEnd.tsx` (tre export), `accounts.test.ts`,
`test_reads.py`, `test_indoor_matches.py`, `fixtures/reads.json`,
`shared-types/test/indoorMatch.test.ts`. Dopo il merge: il controllo App
Privacy del Coordinatore, poi l'OTA e la copia della privacy sul sito, ognuno
con il sì dell'utente. Il post di una partita al chiuso è una parte dopo.
Uscita con l'OTA 39 (main 534e4bd3); provata dall'utente sul telefono:
«Provata, funziona» (2026-12-08). Correzione piccola dopo, B9 (#2188):
passando da calcio a calcetto le liste non mostrano più per un attimo
le partite dello sport di prima.

### Il post della partita (G1)

Cosa mostra la scheda viene dalla scelta 11 dell'utente: risultato grande,
squadre, propri gol col minuto, km e mappa del campo. Il resto è deciso
dall'agente su delega dell'utente: come dividere il lavoro, la parola del
risultato, che cosa resta fuori (ruolo, cartellini, assist, battito). Il
Coordinatore l'ha messo nella lista del mattino dell'utente come
«previsione, da confermare». Prima del passo server 48 e dell'OTA 40 non
si vede nulla; se l'utente cambia qualcosa, si fa una PR dopo.

Prima parte di G (scelta 11), partita dal post della partita al chiuso che
nel Feed era una casella vuota. In due PR, come le ha divise il
Coordinatore: G1a = server e contratto, PR #2198 (dcc40041), che entra
per prima e va sul server con il suo passo; G1b = app, PR a parte dopo
G1a, che può entrare prima del passo server perché con un 404, un errore
o senza rete il post resta com'è (testato):
- `GET /drawings/{id}/match` (`match_posts.py`), con la regola della
  piscina: risultato, squadre, formato, minuti dei propri gol e,
  all'aperto, il campo con la mappa di calore. Mai ruolo, cartellini,
  assist o battito. Le coordinate del campo non dicono più della traccia,
  che nel post è già intera (ADR-0330). Per un minorenne vale ciò che
  già vale per il suo post: la scheda segue la visibilità del disegno
  (`drawing_seen_sql`), non ne aggiunge una sua.
- Nel Feed la scheda prende il posto della linea; nella pagina del post sta
  sotto la mappa. Una partita al chiuso senza ancora la sua scheda mostra la
  casella dello sport; in «Già registrate» del «+» la riga è come in «Le mie
  attività».
- Nessun testo nuovo: solo chiavi che c'erano già.
- Dopo il merge: il passo server (sì dell'utente), poi l'OTA. Prima del
  passo server l'app fa come oggi.
Restano di G: la Storia di Instagram (G2) e i badge (G3), con i loro testi
che passano dall'utente.

### G2 e G3 — i testi

L'utente ha detto sì ai testi qui sotto («continua si ai testi»,
2026-12-08 ~15:00Z): la Storia senza testi nuovi e i sei nomi dei badge.
Poi «Sì, così» (2026-12-08): i badge del calcio compaiono nella sezione
«Badge» del proprio profilo solo dopo la prima partita registrata, ognuno
con la riga «come si prende»:

| Badge | Come si prende (inglese) | Italiano |
| --- | --- | --- |
| Prima partita | Record a match with MuW and publish it. | Registra una partita con MuW e pubblicala. |
| 10 partite | Publish 10 matches recorded with MuW. | Pubblica 10 partite registrate con MuW. |
| 50 partite | Publish 50 matches recorded with MuW. | Pubblica 50 partite registrate con MuW. |
| Primo gol | Publish a match with a goal of yours. | Pubblica una partita con un tuo gol. |
| Tripletta | Publish a match with 3 goals of yours. | Pubblica una partita con 3 tuoi gol. |
| 10 km in una partita | Publish a match of {distance} or more, recorded outdoors. | Pubblica una partita di {distance} o più, registrata all'aperto. |

**Esito G1 e G3 (2026-12-08).**
- G1: G1a #2198 (9e66face) e G1b #2208 (18cc550c) sono in main. Il passo
  server 48 è fatto (e5dda647) e la scheda è uscita con l'OTA 40
  (84e9176c).
- G3: #2212 in main 2a5b4599, una PR sola (server, contratto e app),
  perché allungare `PROFILE_BADGES` rompe il controllo dei tipi dell'app.
  Mancano il passo server, che prepara il Coordinatore con il sì
  dell'utente, e l'OTA 41.
- G2: #2232 in main 042eca81 (2026-12-09). Condividendo una partita di
  calcio o calcetto, l'immagine è la scheda del post da sola, come il nuoto
  in piscina, da tutti e tre i «Condividi» che c'erano già: fine partita,
  «Le mie attività», il proprio post nel Feed. Senza la partita (server
  vecchio, nessuna risposta) resta la locandina. Nessun testo nuovo, solo
  app: esce con il prossimo OTA.

Al chiuso i km sono stimati dai passi: per «10 km in una partita» contano
solo le partite all'aperto. Le altre contano anche al chiuso. Tedesco,
spagnolo e francese (al «tu») li scrive l'agente con il codice.

**G2, la Storia di Instagram.** È la stessa immagine della scheda del post
(scelta 11), condivisa dal bottone che c'è già. Previsione: nessun testo
nuovo, perché risultato, squadre, «Vinta/Persa/Pareggio», gol e km usano
chiavi che ci sono già.

**G3, i badge di calcio e calcetto** (gli altri sport con le loro parti).
Previsione dei nomi, corti come quelli che ci sono già («Primo disegno»,
«10 disegni»):

| Inglese (chiave) | Italiano | Tedesco | Spagnolo | Francese |
| --- | --- | --- | --- | --- |
| First match | Prima partita | Erstes Spiel | Primer partido | Premier match |
| 10 matches | 10 partite | 10 Spiele | 10 partidos | 10 matchs |
| 50 matches | 50 partite | 50 Spiele | 50 partidos | 50 matchs |
| First goal | Primo gol | Erstes Tor | Primer gol | Premier but |
| Hat-trick | Tripletta | Hattrick | Hat-trick | Coup du chapeau |
| 10 km in a match | 10 km in una partita | 10 km in einem Spiel | 10 km en un partido | 10 km en un match |

«Non ancora preso: {badge}» c'è già. Nessuna frase dà del «tu» o del «Lei»,
quindi il francese non ha da scegliere. Il numero è nel nome, come «10
disegni»: niente plurali con tPlural.

**Richieste nuove dell'utente** (2026-12-05, 15:51Z e dopo), fuori da
questo task: dati di tutta la partita (marcatori, angoli, posizioni),
squadre registrate con le loro rose, campionati e giocatori di tutto il
mondo fino alla Seconda Categoria, poi la trasmissione delle partite; «stessa
cosa per la pallavolo basket golf tennis». Chiesti al Coordinatore i
numeri di cinque task nuovi, ognuno con una parte 0 solo documento.

**Per il prossimo taglio nativo**:
- il testo `NSHealthShareUsageDescription` con la distanza;
- su Android, il plugin di Health Connect e il permesso di lettura della
  distanza (`READ_DISTANCE`).

### Basket, tennis e padel sul server (D1 + H1, 2026-12-12)

L'utente il 2026-12-12: «Continua anche gli sport calcio padel tennis...».
Il Coordinatore (fork 6) ha dato il via a D1 + H1 in **una** PR di server
e contratto, con la migrazione `0124`. **PR #2298**, ramo
`feat/TASK-552-dh1-match-sports-server`.

Deciso dall'agente su delega dell'utente:

- **endpoint propri** (`/me/court-matches`, modulo nuovo
  `court_matches.py`) invece di allargare `/me/matches`: così `matches.py`
  resta com'è (cambiano il commento in testa e due righe in
  `install_matches`), i test del calcio passano senza toccarli e le app di
  oggi (OTA 41–43, 1.2.2), che chiedono per `MATCH_SPORTS`, non ricevono
  mai una partita che non sanno leggere. Scartato «un solo corpo più
  largo»: avrebbe cambiato i limiti e gli errori del calcio;
- **stessa tabella** `run_matches`, allargata dalla `0124` (formato,
  ruolo, risultato fino a 250, colonna `sets`);
- per sport (scelte 1 bis, 4 e 6): basket 4 quarti e fino a 2
  supplementari, i sei tocchi, punti propri non oltre quelli della squadra,
  6 falli al massimo; tennis singolo o doppio e fino a 5 set; padel il
  lato e fino a 3 set; con i set il risultato sono i set vinti e persi;
- la stagione `GET /me/court-matches?sport=` coi tocchi contati e, nel
  basket, i punti propri e il record.

Criteri della D1 + H1:

- [x] La `0124` allarga soltanto: una partita di prima resta com'è, quello
      che scrive l'API di prima entra ancora (`test_the_migration_only_widens`).
- [x] Calcio e calcetto rispondono come prima: `test_matches.py`,
      `test_matches_list.py`, `test_indoor_matches.py`, `test_match_posts.py`
      non toccati e verdi.
- [x] I due endpoint non si vedono a vicenda (404), e le liste che l'app di
      oggi usa non sono cresciute.
- [x] Contratto ed esempi in `shared-types`, provati dalle due parti.
- [ ] CI verde, «pronta» al Coordinatore, poi il passo del server (suo, col
      sì dell'utente).

File della D1 + H1 (lista approvata dal Coordinatore; `court_matches.py` è
un file nuovo al posto dell'allargamento di `matches.py`,
`indoor_matches.py` non è toccato):

```
services/api/migrations/0124_match_sports.sql
services/api/shaperoute_api/court_matches.py
services/api/shaperoute_api/matches.py
services/api/tests/test_court_matches.py
packages/shared-types/src/match.ts
packages/shared-types/fixtures/court-match-list.json
packages/shared-types/fixtures/court-match-request-basketball.json
packages/shared-types/fixtures/court-match-request-tennis.json
packages/shared-types/test/courtMatch.test.ts
apps/mobile/src/api/fixtureContract.test.ts
```

Restano, in ordine: **D1b/H1b** la partita al chiuso dei tre sport
(`indoor_matches.py`; prima va chiarito cosa riceve un'app di oggi che
legge `indoor`); **D2** l'app del basket; **H2** l'app di tennis e padel;
il campo e la mappa di calore su un campo piccolo; poi **C** il golf. I
testi dell'Allegato A sono approvati dal 2026-12-04; un testo che lì non
c'è va chiesto all'utente.

### La partita di basket nell'app (D2, 2026-12-12)

L'utente il 2026-12-12: «SI VA BENE» a «parto con le schermate del basket
in una sessione nuova». Solo app, spenta: il basket resta «Soon»
(`MATCHES_ON` falso), in una build dello store non cambia nulla. Lo stampo
è il calcio (B3, B4b), ma l'app parla con `/me/court-matches` e coi tipi
`Court*` del contratto (D1 + H1, PR #2298). Due PR.

Deciso dall'agente su delega dell'utente:

- **file nuovi accanto a quelli del calcio** (`basket*`, `court*` in
  `apps/mobile/src/match/`), non un allargamento di `matchState.ts` e delle
  sue schede: i test del calcio restano com'erano. Quello che non dipende
  dallo sport di campo (file della partita in corso, coda d'invio, API) si
  chiama `court*` e servirà anche a tennis e padel (H2); lo stato coi
  quarti e i sei tocchi è del basket (`basketState.ts`);
- **i quarti**: «Q1» fischia l'inizio, poi il tasto è «Pause» (testo che
  l'app ha già, «Pausa») e dopo la pausa «Q2»… fino a «Q4»; la fine della
  registrazione chiude il quarto in corso. **Niente supplementari
  nell'app** (l'API ne accetta due): l'utente ha scelto «4 quarti» e
  l'Allegato A non ha un testo per il supplementare; il risultato finale
  si scrive comunque a mano;
- **il minuto** di un tocco è quello del suo quarto («Q2 3'»), non la somma
  come nel calcio: i quarti amatoriali durano quanto capita;
- **il risultato**: «Us» sale da solo coi propri punti (2, 3, 1) e non
  scende sotto; a fine partita «Us» e «Them» si scrivono coi numeri (fino
  a 250: con + / − sarebbero ottanta tocchi), i sei contatori con + / −;
  al più 6 falli;
- **la coda**: un `404` di `/me/court-matches` lascia la partita in coda
  (finché il passo 52 non porta la `0124` il server non ha la rotta) e la
  richiede non prima di un'ora dopo (`COURT_RETRY_MS`), mai in ciclo; un
  `422` la lascia cadere; 30 giorni al più e al più 50 partite per account
  (`COURT_OUTBOX_MAX`, esce la più vecchia);
- **l'interruttore** (chiesto dal Coordinatore): `COURT_MATCHES_ON` in
  `apps/mobile/src/match/courtOn.ts`, **spento**. Spento, a «Save» non si
  tiene nessuna partita e a `/me/court-matches` non parte nessuna
  richiesta. All'accensione dei sei sport va acceso insieme a `MATCHES_ON`;
- **la stagione** di «Matches» è quella del calcio (agosto–luglio,
  «2026/27»): da confermare con l'utente alla prova, prima dell'accensione;
- **fuori dalla D2**: la partita al chiuso (l'interruttore «Indoors» non
  c'è nel basket finché D1b non è sul server: oggi il basket si registra
  col GPS come ogni sport senza percorso), la partita nella pagina
  dell'attività, il post e la Storia, la mappa di calore sul campo, i
  badge, l'orologio.

**D2a — i dati** (nessun testo nuovo, nessuna schermata):

- [x] `api/courtMatches.ts`: `PUT` e `GET /me/court-matches/{key}`,
      `GET /me/court-matches?sport=&from=&to=`, con le guardie sugli
      esempi del contratto (`court-match-list.json` esce da
      `NOT_READ_BY_THE_APP`).
- [x] `basketState.ts`: i quattro quarti e le pause, i sei tocchi col
      loro istante, l'ultimo si toglie, i contatori + / −, i punti propri,
      «Us» che sale e scende coi tocchi (come la B7), i limiti dell'API
      (250 punti, 6 falli, 200 tocchi), e il corpo `CourtMatchRequest` coi
      quarti tagliati alla corsa.
- [x] `courtStore.ts`: la partita in corso in un file, per account; l'app
      chiusa a metà la ritrova.
- [x] `courtOut.ts`: a «Save» la partita aspetta la corsa, poi `PUT`;
      `404` aspetta (un'ora fra due richieste), `422` cade, 30 giorni e 50
      partite al più; «Discard» e il cambio account la dimenticano, in coda
      e in corso (`activitiesDoor.ts`, `phoneOwners.ts`); tutto fermo con
      `COURT_MATCHES_ON` spento.
- [x] Test deterministici di ogni file; il calcio non è toccato.

**D2b — le schermate** (spente):

- [x] Prima della partita: la tua squadra, l'avversario (i nomi già usati
      ritornano, gli stessi del calcio) e il ruolo fra i cinque; tutto si
      può saltare.
- [x] Dal vivo: il quarto e il suo minuto, il tasto dei quarti, i sei
      tasti grandi coi contatori, l'ultimo tocco con «Undo».
- [x] A fine partita: risultato noi–loro, vinta / persa / pari, i sei
      contatori + / −, i punti segnati, i tocchi col minuto, km, tempo,
      calorie.
- [x] «Oggi»: «Record your match», l'ultima partita coi punti propri, la
      settimana. «Matches»: partite giocate, vittorie, punti segnati, km;
      i record (punti in una partita, km); l'elenco.
- [x] La modalità nel guscio (`trainingMode.ts`, `App.tsx`) e la
      registrazione (`FreeRunScreen.tsx`) come per il calcio.
- [x] Testi dell'Allegato A; tedesco, spagnolo e francese col sì
      dell'utente. Test deterministici delle schede e del guscio.
- [x] Il basket resta «Soon»: nessun cambiamento visibile.

File della D2a (nuovi salvo gli ultimi tre):

```
apps/mobile/src/api/courtMatches.ts
apps/mobile/src/api/courtMatches.test.ts
apps/mobile/src/match/courtOn.ts
apps/mobile/src/match/basketState.ts
apps/mobile/src/match/basketState.test.ts
apps/mobile/src/match/courtStore.ts
apps/mobile/src/match/courtStore.test.ts
apps/mobile/src/match/courtOut.ts
apps/mobile/src/match/courtOut.test.ts
apps/mobile/src/api/fixtureContract.test.ts
apps/mobile/src/activities/activitiesDoor.ts
apps/mobile/src/account/phoneOwners.ts
```

File della D2b. Nuovi:

```
apps/mobile/src/match/courtSport.ts
apps/mobile/src/match/basketText.ts
apps/mobile/src/match/BasketStart.tsx
apps/mobile/src/match/BasketLive.tsx
apps/mobile/src/match/BasketEnd.tsx
apps/mobile/src/match/BasketCards.test.tsx
apps/mobile/src/match/useCourtMatches.ts
apps/mobile/src/match/useCourtMatches.test.tsx
apps/mobile/src/match/BasketToday.tsx
apps/mobile/src/match/BasketPage.tsx
apps/mobile/src/match/BasketPages.test.tsx
apps/mobile/src/match/basketModeShell.test.tsx
```

Del calcio, ritocchi che non ne cambiano il comportamento (un `export` in
più, o un tipo più largo perché una riga del basket ci entri):

```
apps/mobile/src/match/MatchStart.tsx      (export di NameField e Chip)
apps/mobile/src/match/MatchEnd.tsx        (export di Step)
apps/mobile/src/match/MatchesPage.tsx     (export di Row)
apps/mobile/src/match/MatchesToday.tsx    (tipo delle righe di ThisWeek)
apps/mobile/src/match/MatchesTabIcon.tsx  (tipo di sport)
apps/mobile/src/match/matchStats.ts       (tipo delle righe)
```

A turno, dal Coordinatore:

```
apps/mobile/src/screens/FreeRunScreen.tsx
apps/mobile/src/trainingmode/trainingMode.ts
apps/mobile/App.tsx
apps/mobile/src/i18n/it.ts
apps/mobile/src/i18n/de.ts
apps/mobile/src/i18n/es.ts
apps/mobile/src/i18n/fr.ts
```

**Testi della D2b** («Sì, approvo», 2026-12-12 05:22Z, alle cinque colonne
in chiaro): inglese e italiano dell'Allegato A; tedesco, spagnolo e
francese:

| Inglese | Tedesco | Spagnolo | Francese |
|---|---|---|---|
| Q{number} | {number}. Viertel | Cuarto {number} | Quart-temps {number} |
| 2 points | 2 Punkte | 2 puntos | 2 points |
| 3 points | 3 Punkte | 3 puntos | 3 points |
| Free throw | Freiwurf | Tiro libre | Lancer franc |
| Rebound | Rebound | Rebote | Rebond |
| Foul | Foul | Falta | Faute |
| Point guard | Point Guard | Base | Meneur |
| Shooting guard | Shooting Guard | Escolta | Arrière |
| Small forward | Small Forward | Alero | Ailier |
| Power forward | Power Forward | Ala-pívot | Ailier fort |
| Center | Center | Pívot | Pivot |
| Points scored | Erzielte Punkte | Puntos anotados | Points marqués |

**Esito della D2** (2026-12-16): **D2a = PR #2303**, unita 52aa6989;
**D2b = PR #2306**, unita 25ca2618 (main unito prima, CI verde; testi = il
sì dell'utente delle 05:22Z del 2026-12-12). Spenta: il basket resta
«Soon» finché `COURT_MATCHES_ON` e `MATCHES_ON` non si accendono insieme
agli altri sport. Rami e worktree della D2 cancellati; il turno di
`FreeRunScreen.tsx`, `trainingMode.ts`, `App.tsx` e degli i18n è passato
alla H2b.

Scelte nelle schede (deciso dall'agente su delega dell'utente): il basket
si vede solo con `COURT_MATCHES_ON` **e** `MATCHES_ON` (`isBasketMatch`,
`isMatchesModeSport` in `courtSport.ts`), così anche un allenamento di
basket arrivato dall'orologio resta una corsa come oggi; a fine partita
non c'è «Share» (il post del basket è della parte G); i segni dei sei
tasti sono 🏀 🎯 ☝️ 🙌 🤝 ✋ (da guardare con l'utente nelle foto).

**Cosa resta dopo la D2** (in ordine):

- **foto dal simulatore** delle schede del basket (turno del simulatore
  dal Coordinatore), da mostrare all'utente: segni dei tasti, risultato
  scritto coi numeri;
- **H2** l'app di tennis e padel, con `courtStore.ts`/`courtOut.ts`/
  `api/courtMatches.ts` che ci sono già (set e game, singolo/doppio, lato);
- **D1b/H1b** la partita al chiuso dei tre sport (`indoor_matches.py`;
  prima chiarire cosa riceve un'app di oggi che legge `indoor`), poi
  l'interruttore «Indoors» nel foglio del basket;
- la partita del basket nella pagina dell'attività, il post e la Storia
  (G), i badge (20 punti, prima tripla);
- **C** il golf;
- all'accensione dei sei sport: `COURT_MATCHES_ON` insieme a
  `MATCHES_ON`, dopo il passo 52 del server (migrazione `0124`, sì
  dell'utente); la stagione agosto–luglio del basket da confermare con
  l'utente alla prova.

### La partita di tennis e padel nell'app (H2, 2026-12-12)

L'utente il 2026-12-12: «vai avanti anche con tennis e padel». Solo app,
spenta dietro `COURT_MATCHES_ON` (courtOn.ts, della D2a): tennis e padel
restano «Soon», in una build dello store non cambia nulla. Lo stampo è il
basket (D2), l'API è `/me/court-matches` coi tipi `Court*` (D1 + H1, #2298).
Due PR, dopo la D2a (H2a) e la D2b (H2b) in `main`.

Deciso dall'agente su delega dell'utente:

- **file nuovi `tennis*`** in `apps/mobile/src/match/`, uno per i due
  sport (il padel è il tennis in doppio col lato): i file del basket
  (`basketState.ts`, `courtStore.ts`, `courtOut.ts`) non si toccano. La
  partita in corso ha un file suo (`tennis-match.json`, `tennisStore.ts`),
  come il calcio e il basket; la coda d'invio è quella del basket
  (`keepCourtMatchFor` e `sendWaitingCourtMatches` di `courtOut.ts`, già
  uguali per i tre sport): un `404` aspetta un'ora, un `422` cade, 30
  giorni e 50 partite al più;
- **i set sono i periodi**: il set 1 comincia al «Done» del foglio prima
  della partita, ogni set comincia quando il precedente si chiude, l'ultimo
  finisce con la registrazione; i periodi si tagliano alla corsa come i
  quarti. Un tocco (ace, doppio fallo, vincente, errore) porta il set e il
  secondo dentro il set; uno aggiunto a fine partita con + / − non li ha;
- **il risultato** sono i set vinti e persi, calcolati dai game (come vuole
  l'API): un set pari non conta per nessuno, uno lasciato a metà
  conta per chi è avanti nei game (è la regola dell'API); vinta /
  persa / pari dai set;
- **singolo o doppio** (solo tennis) e **il lato** (solo padel) si scelgono
  sul foglio prima della partita e l'app li ricorda per la volta dopo, per
  account (`tennisChoices.ts`, file suo; scelta 1 bis); si possono
  lasciare vuoti come la squadra e l'avversario (i nomi già usati del
  calcio e del basket, `matchNames.ts`);
- **a fine partita** i game di ogni set con + / − (0–`COURT_GAMES_MAX`),
  i set giocati più una riga vuota «Set {number}» per aggiungerne uno (al
  più 5 nel tennis, 3 nel padel); un set 0–0 non va all'API; i quattro
  contatori con + / −; 200 tocchi al più;
- **«Matches»**: partite giocate, vittorie, km, ace della stagione (la
  stagione del calcio, come il basket), il record dei km, l'elenco con i
  set («6-4 3-6 7-5»); «Oggi»: «Record your match», l'ultima partita coi
  set, la settimana;
- **fuori dalla H2**, come per il basket: al chiuso (H1b), la partita nella
  pagina dell'attività, il post e la Storia, i badge (G), l'orologio (F),
  la mappa del campo.

Da chiedere all'utente prima del codice delle schermate (una domanda):
**come si segna un game dal vivo e il tie-break.** Proposta: due tasti
grandi «Us» e «Them», un tocco = un game a chi l'ha vinto; il set si chiude
da solo a 6 con due di scarto o a 7 (7-5, 7-6: il tie-break è il game del
7-6, senza i suoi punti); la partita finisce quando si ferma la
registrazione; tutto si corregge a fine partita con + / −.
**Risposta dell'utente** («Sì, così», 2026-12-12): la proposta così com'è.

**H2a — i dati** (nessun testo, nessuna schermata):

- [x] `tennisState.ts`: lo sport (tennis o padel), il formato e il lato, i
      set coi game e i loro istanti, il set che si chiude da solo (regola
      sopra), i quattro tocchi col set e il secondo, l'ultimo (game o
      tocco) si toglie, i contatori + / −, i set a fine partita, i limiti
      dell'API (5 o 3 set, 99 game, 200 tocchi), il risultato dai set, e
      il corpo `CourtMatchRequest` coi `sets`, i periodi tagliati alla
      corsa (provato sull'esempio `court-match-request-tennis.json`).
- [x] `tennisStore.ts`: la partita in corso in un file, per account; l'app
      chiusa a metà la ritrova.
- [x] `tennisChoices.ts`: formato e lato ricordati, per account.
- [x] `tennisOut.ts`: a «Save» di una corsa di tennis o padel la partita
      entra nella coda del basket e lascia il file; fermo con
      `COURT_MATCHES_ON` spento. «Discard» e il cambio account la
      dimenticano (`activitiesDoor.ts`, `phoneOwners.ts`, a turno).
- [x] Test deterministici di ogni file; basket e calcio non toccati.

**H2b — le schermate** (spente):

- [x] Prima della partita: tennis «Singles» / «Doubles», padel «Left
      side» / «Right side», la tua squadra e l'avversario; tutto si salta.
- [x] Dal vivo: «Set {number}» coi game, i tasti «Us» e «Them» dei
      game (scelta dell'utente del 2026-12-12), i quattro tasti dei tocchi coi contatori,
      l'ultimo con «Undo».
- [x] A fine partita: i set con + / −, vinta / persa / pari, i quattro
      contatori, i tocchi col set e il minuto, km, tempo, calorie.
- [x] «Oggi» e «Matches» come sopra, coi set vinti.
- [x] La modalità nel guscio (`trainingMode.ts`, `App.tsx`) e la
      registrazione (`FreeRunScreen.tsx`) come per il basket.
- [x] Testi dell'Allegato A; tedesco, spagnolo e francese col sì
      dell'utente. Test deterministici delle schede e del guscio.
- [x] Tennis e padel restano «Soon»: nessun cambiamento visibile.

File della H2a (nuovi salvo gli ultimi due, a turno):

```
apps/mobile/src/match/tennisState.ts
apps/mobile/src/match/tennisState.test.ts
apps/mobile/src/match/tennisStore.ts
apps/mobile/src/match/tennisStore.test.ts
apps/mobile/src/match/tennisChoices.ts
apps/mobile/src/match/tennisChoices.test.ts
apps/mobile/src/match/tennisOut.ts
apps/mobile/src/match/tennisOut.test.ts
apps/mobile/src/activities/activitiesDoor.ts
apps/mobile/src/account/phoneOwners.ts
```

File della H2b. Nuovi:

```
apps/mobile/src/match/tennisText.ts
apps/mobile/src/match/TennisStart.tsx
apps/mobile/src/match/TennisLive.tsx
apps/mobile/src/match/TennisEnd.tsx
apps/mobile/src/match/TennisCards.test.tsx
apps/mobile/src/match/TennisToday.tsx
apps/mobile/src/match/TennisPage.tsx
apps/mobile/src/match/TennisPages.test.tsx
apps/mobile/src/match/tennisModeShell.test.tsx
```

Della D2b, dopo che è in `main` (un tipo più largo, nessun comportamento
del basket cambia): `apps/mobile/src/match/courtSport.ts`
(`isTennisMatch`, `MatchesModeSport` con tennis e padel). A turno, dal
Coordinatore: `FreeRunScreen.tsx`, `trainingMode.ts`, `App.tsx`, i
quattro file i18n.

**Testi della H2b** («Sì, approvo», 2026-12-12 05:45Z, alle cinque colonne
in chiaro). Due differenze dall'Allegato A, approvate con la tabella:
«Winner» nell'app è già «Vincitore» (concorso), quindi il tasto è
«Winning shot»; il lato del padel riusa «Left side» / «Right side» come
sono già («Lato sinistro» / «Lato destro»), senza chiavi nuove.

| Inglese | Italiano | Tedesco | Spagnolo | Francese |
|---|---|---|---|---|
| Singles | Singolo | Einzel | Individual | Simple |
| Doubles | Doppio | Doppel | Dobles | Double |
| Ace | Ace | Ass | Ace | Ace |
| Double fault | Doppio fallo | Doppelfehler | Doble falta | Double faute |
| Winning shot | Vincente | Gewinnschlag | Golpe ganador | Coup gagnant |
| Error | Errore | Fehler | Error | Faute |
| Set {number} | Set {number} | Satz {number} | Set {number} | Set {number} |
| Left side (c'è già) | Lato sinistro | Linke Seite | Lado izquierdo | Côté gauche |
| Right side (c'è già) | Lato destro | Rechte Seite | Lado derecho | Côté droit |

**Dove sono (2026-12-16)**: **H2a = PR #2307**, in `main` il 2026-12-16.
**H2b = PR #2313** (ramo `feat/TASK-552-h2b-tennis-screens`): schede,
pagine, `courtSport.ts`, montaggio in `FreeRunScreen.tsx` e `App.tsx`,
commento in `trainingMode.ts`, le 7 chiavi nei quattro i18n, una riga in
`BasketCards.test.tsx` (lista approvata dal Coordinatore). Unita due volte
con `main` (blocchi i18n di 609 e 611 tenuti prima del nostro); test
toccati e tabelle i18n verdi, «pronta» al Coordinatore a CI verde.
Foto dal simulatore fatte il 2026-12-16 (iPhone 17, Expo Go, chiaro e
scuro, cinque schermate: inizio tennis, inizio padel, dal vivo, fine,
«Oggi»/«Matches»), in `out/TASK-552-h2/` del checkout principale. L'utente
il 2026-12-16: «Sì, vanno bene» ai segni dei quattro tasti 🎯 2️⃣ ⚡ 🤦.

**Resta dopo la H2**: D1b/H1b la partita al chiuso dei tre sport, il
campo piccolo, C il golf; l'accensione di tennis e padel insieme agli
altri sport (scelta 1), poi OTA e prova sul telefono.

### La partita al chiuso di basket, tennis e padel (D1b/H1b, 2026-12-12)

L'utente il 2026-12-12: «vai avanti anche con la partita al chiuso». Tutto
dietro gli interruttori spenti: i tre sport restano «Soon».

**Cosa riceverebbe un'app di oggi** (controllato su `main` 52aa6989):
le app di oggi (OTA 41–43, 1.2.2) dicono in X-MuW-Reads `basketball`,
`tennis`, `padel`, `trackless` **e** `indoor`, e in `reads.py`
`INDOOR_ACTIVITIES` ha già i cinque sport. Se `/me/indoor-matches`
prendesse il basket così com'è, una partita al chiuso di basket di un
amico entrerebbe nel Feed, nei profili e in «Le mie attività» di quelle
app, che la mostrerebbero rotta: `isIndoorMatchRun` riconosce solo calcio
e calcetto, quindi un disegno vuoto che si apre su una mappa vuota e un
passo al km. Oggi una corsa senza traccia di quei tre sport non esiste
(gli unici `INSERT` senza traccia sono palestra, stretching, vasca e
`indoor_matches.py` coi due sport del calcio).

Deciso dall'agente su delega dell'utente:

- **un tipo nuovo di X-MuW-Reads, `indoor_court`**: una corsa senza
  traccia di basket, tennis o padel va solo a chi dice il suo sport,
  `trackless`, `indoor` **e** `indoor_court`. È la regola di sempre
  (ADR-0328: un'app che non sa leggere una cosa non la riceve), quindi le
  app di oggi non vedono niente di diverso: né adesso né dopo
  l'accensione ricevono una partita al chiuso dei tre sport. Per questo
  nessuna domanda di prodotto. `indoor` da solo continua a valere per
  calcio e calcetto come prima;
- **server: rotte proprie nello stesso modulo**, `PUT`/`GET
  /me/indoor-court-matches/{key}` in `indoor_matches.py`, col corpo del
  calcio e lo sport dei tre (`IndoorCourtMatchRequestBody`). Prima l'idea
  era allargare il corpo di `/me/indoor-matches`, ma le prove del calcio
  fissano «solo calcio e calcetto» (`INDOOR_SPORTS == MATCH_SPORTS`, il
  basket rifiutato): allargarlo le cambiava. Così il calcio resta identico
  (stesso corpo, limiti, errori, prove non toccate) e le due rotte non si
  vedono (404). La partita (quarti, set, tocchi) la tiene già
  `/me/court-matches`, che per una corsa senza traccia conta `duration_s`
  (D1 + H1); non serve toccare `app.py`: le rotte entrano con
  `install_indoor_matches`;
- **nessuna migrazione**: la `0110` lascia già entrare i tre sport senza
  traccia;
- **app**: l'interruttore «Indoors» nelle schede prima della partita di
  basket, tennis e padel, ricordato per sport come nel calcio
  (`indoorChoice.ts`); la stessa nota sotto l'interruttore del calcio
  (in italiano, tedesco, spagnolo e francese dice «campo», che va bene
  anche per basket e tennis); la lettura della distanza da Salute
  (`useIndoorReadings.ts`) e la coda: prima la corsa
  (`/me/indoor-court-matches`), poi la partita (`/me/court-matches`, `courtOut.ts`
  che aspetta già la corsa); l'app dice `indoor_court` solo con
  `COURT_MATCHES_ON` acceso, come `sleep` e `recipes`.

**D1b-S — server e contratto** (una PR):

- [x] `PUT`/`GET /me/indoor-court-matches/{key}` per `basketball`,
      `tennis`, `padel`: salvata una volta (201, poi 200), 409 sulla
      chiave di un'altra corsa, 404 fra le due rotte.
- [x] `reads.py`: il tipo `indoor_court`, nel registro col commento; un'app
      di oggi (X-MuW-Reads di `reads.json` `this_app`, con
      basketball, tennis, padel, trackless, indoor) non riceve mai una
      partita al chiuso dei tre sport: provato su «Le mie attività», il
      post, il Feed, i post del profilo e la stagione.
- [x] `/me/court-matches` su una corsa al chiuso: un periodo oltre
      `duration_s` → 422.
- [x] Il calcio identico: `test_indoor_matches.py`, `test_reads.py`,
      `test_court_matches.py` non toccati e verdi.
- [x] Contratto ed esempio nuovi in `shared-types`, provati dalle due
      parti; `fixtures/reads.json` col tipo nuovo, `this_app` uguale.
- [ ] CI verde, «pronta» al Coordinatore; poi il passo del server (suo,
      col sì dell'utente; nessuna migrazione).

File della D1b-S (lista approvata dal Coordinatore il 2026-12-16, ramo da
`main` dopo #2299; l'esempio si chiama `…-request.json`, così
`fixtureContract.test.ts` non va toccato):

```
services/api/shaperoute_api/indoor_matches.py      (le rotte dei tre sport)
services/api/shaperoute_api/reads.py               (il tipo indoor_court)
services/api/tests/test_indoor_court_matches.py    (nuovo)
packages/shared-types/src/indoorMatch.ts           (i tre sport, INDOOR_COURT_READ)
packages/shared-types/fixtures/indoor-court-match-request.json  (nuovo)
packages/shared-types/fixtures/reads.json
packages/shared-types/test/indoorCourtMatch.test.ts  (nuovo)
```

**D1b-A — l'app** (spenta; parte quando D2b e H2 sono in `main`, perché
tocca le loro schede):

- [ ] «Indoors» nelle schede prima della partita dei tre sport, ricordato
      per sport; acceso, la registrazione non usa il GPS (come
      `useIndoorHandover` nel calcio).
- [ ] Alla fine: km «(stima)» e battito da Salute, oppure solo il tempo
      (scelta (b) del 2026-12-05).
- [ ] Coda: corsa al chiuso, poi la partita; `404`/`422` come in
      `courtOut.ts`; tutto fermo con `COURT_MATCHES_ON` spento.
- [ ] Le righe in «Le mie attività», «Matches», «Oggi» e Feed
      (`isIndoorMatchRun` ai cinque sport); l'app dice `indoor_court`
      solo da accesa.
- [ ] La frase della privacy coi tre sport nelle 5 lingue, col sì
      dell'utente, e le pagine del sito rigenerate.
- [ ] Test deterministici; i test del calcio al chiuso non toccati.

Limite noto (rilettura di #2311, non una regressione): il push «ti ha
taggato in un post» e il «Post» nei messaggi (`push.py`) arrivano anche a
un'app vecchia, perché il token del push non sa cosa legge l'app; il tocco
dà 404, come oggi per il calcio al chiuso e la vasca, e il testo del push
non nomina l'attività. Nessun lavoro nella D1b-A.

Divisione della D1b-A (deciso dall'agente su delega dell'utente, 2026-12-17,
da `main` d55f4783 con D2b e H2b dentro):

- la partita al chiuso dei tre sport ha **file propri** accanto a quelli
  del calcio al chiuso (`courtIndoor*`), come il basket accanto al calcio:
  i test del calcio al chiuso restano com'erano. Lo stato della partita
  (quarti, set, tocchi) è quello di `basketState.ts` e `tennisState.ts`, e
  il tabellone è `BasketBoard` / `TennisBoard` già esportati;
- la coda tiene **corsa e partita insieme** (come `indoorOutbox.ts`): prima
  `PUT /me/indoor-court-matches/{key}`, poi `PUT /me/court-matches/{key}`;
  così la partita non parte mai prima della corsa. `404` aspetta
  `COURT_RETRY_MS`, `422` cade, come `courtOut.ts`; tutto fermo con
  `COURT_MATCHES_ON` spento;
- `App.tsx` non si tocca: la partita al chiuso dei tre sport si apre dentro
  `IndoorMatchHost` e `useIndoorHandover` guarda anche lei;
- **nessun testo nuovo**: «Indoors», la sua nota, «(estimate)», «Stop»,
  «Save», «Discard» ci sono già; quindi niente i18n. Se nelle foto serve
  un testo nuovo, va in coda (G4 → 615 → 614 → D1b-A).

**D1b-A1 — i dati** (nessuna schermata):

```
apps/mobile/src/api/indoorCourtMatches.ts            (nuovo: PUT/GET /me/indoor-court-matches)
apps/mobile/src/api/indoorCourtMatches.test.ts       (nuovo)
apps/mobile/src/match/courtIndoor.ts                 (nuovo: tipo, finestra, i due corpi)
apps/mobile/src/match/courtIndoor.test.ts            (nuovo)
apps/mobile/src/match/courtIndoorStore.ts            (nuovo: la partita in corso, file dell'account)
apps/mobile/src/match/courtIndoorStore.test.ts       (nuovo)
apps/mobile/src/match/useCourtIndoor.ts              (nuovo: avvio, tocchi, Stop, ripresa, fine)
apps/mobile/src/match/useCourtIndoor.test.ts         (nuovo)
apps/mobile/src/match/courtIndoorOut.ts              (nuovo: la coda corsa + partita)
apps/mobile/src/match/courtIndoorOut.test.ts         (nuovo)
apps/mobile/src/match/useCourtIndoorOutbox.ts        (nuovo: «Save» e l'invio)
apps/mobile/src/match/useCourtIndoorOutbox.test.tsx  (nuovo)
apps/mobile/src/match/courtIndoorChoice.ts          (nuovo: «Indoors» ricordato per i tre sport)
apps/mobile/src/match/courtIndoorChoice.test.ts     (nuovo)
apps/mobile/src/api/reads.ts                         (a turno: indoor_court solo con COURT_MATCHES_ON)
apps/mobile/src/api/readsIndoorCourt.test.ts         (nuovo)
apps/mobile/src/account/phoneOwners.ts               (a turno: i due file nuovi dell'account)
apps/mobile/src/account/phoneOwnersCourtIndoor.test.ts  (nuovo)
```

«Indoors» dei tre sport ha un file suo (`courtIndoorChoice.ts`) invece di
allargare `indoorChoice.ts`: le prove del calcio fissano il contenuto di
quel file, e così restano intatte (deciso dall'agente su delega
dell'utente, approvato dal Coordinatore il 2026-12-17).

**Esito della D1b-A1** (2026-12-17): PR #2331, f24ab7f2; test locali verdi
(i 9 file nuovi, reads, phoneOwners, fixtureContract e le guardie), tsc,
eslint, prettier. Condizione del Coordinatore per la A2: con
`COURT_MATCHES_ON` spento la scheda dei tre sport non mostra «Indoors»
(prova nella A2). **A1 in main** il 2026-12-17 (#2331).

**Stato della D1b-A2** (2026-12-17): scritta in locale sopra la A1
(commit 472e4ffa, branch `feat/TASK-552-d1b-a2-indoor-courts-screens`, non
ancora spinto): `CourtIndoorSwitch.tsx`, `CourtIndoorScreen.tsx`,
`CourtIndoorEnd.tsx`, `useCourtIndoorReadings.ts` (nuovi), l'interruttore
in `BasketStart`/`TennisStart`, l'avvio al chiuso in `BasketLive`/
`TennisLive`, `IndoorMatchHost` e `useIndoorHandover` anche per i tre
sport; prove `CourtIndoorFlow.test.tsx` (spento: niente «Indoors» e mai al
chiuso) e `useIndoorHandoverCourt.test.ts`. Aspetta: il sì del
Coordinatore per estrarre `BasketFinal`/`TennisFinal` dentro
`BasketEnd.tsx`/`TennisEnd.tsx` (senza cambiare comportamento); il turno di
`activityText.ts` (`isIndoorMatchRun` con i tre sport); la privacy dopo il
merge di #2310.

**Esito della D1b-A2** (2026-12-17): PR #2336 «pronta» c0316d5b, CI verde.
Fatti anche l'estrazione `BasketFinal`/`TennisFinal` (ok del Coordinatore),
`activityText.ts` (`isIndoorMatchRun` con i tre sport, prova
`indoorListsCourt.test.ts`) e la parentesi della privacy nelle cinque
lingue (testi approvati dall'utente il 2026-12-16), con `site/privacy`
rigenerato. **Resta per la D1b**: il codice di #2311 sul server (passo 52,
sì dell'utente); le foto al simulatore delle tre schermate al chiuso; il
controllo di App Privacy; l'accensione dei sei sport insieme
(`COURT_MATCHES_ON`), con l'`indoor_court` in `this_app` di `reads.json`.

**Controllo App Privacy della D1b** (2026-12-18): l'etichetta **non
cambia**. La partita al chiuso dei tre sport legge da Apple Salute la
distanza a piedi e di corsa e il battito nel suo tempo, li tiene con la
partita sul server, collegati alla persona, per il funzionamento, senza
tracciamento: gli stessi tipi già dichiarati, «Fitness» (dalla 1.0,
2026-10-10) e «Health» (dal 2026-11-10, TASK-409), con lo stesso scopo
della partita al chiuso di calcio (B6b). Nessun tipo né scopo nuovo:
niente da chiedere all'utente. A2 #2336 in main il 2026-12-17.

**Foto al simulatore della D1b** (2026-12-21, turno del Coordinatore):
iPhone 17, tema scuro, italiano, interruttore acceso solo in locale;
scheda, partita in corso e fine di basket e di padel in
`out/TASK-552/shots/` (cartella principale), mandate all'utente. Il codice
di #2311 è sul server col passo 52 (2026-12-20). **Resta per la D1b**
solo l'accensione dei sei sport insieme, col sì dell'utente nella
sessione del Coordinatore.

**D1b-A2 — le schermate** (dopo la A1):

```
apps/mobile/src/match/CourtIndoorScreen.tsx          (nuovo: tabellone, tempo, Stop)
apps/mobile/src/match/CourtIndoorEnd.tsx             (nuovo: risultato, tocchi, km «(stima)» o tempo, battito)
apps/mobile/src/match/CourtIndoorFlow.test.tsx       (nuovo)
apps/mobile/src/match/BasketStart.tsx                (della D2b: l'interruttore e la nota)
apps/mobile/src/match/TennisStart.tsx                (della H2b: l'interruttore e la nota)
apps/mobile/src/match/BasketLive.tsx                 (della D2b: «Done» acceso → al chiuso)
apps/mobile/src/match/TennisLive.tsx                 (della H2b: idem)
apps/mobile/src/match/IndoorMatchHost.tsx            (apre anche quella dei tre sport)
apps/mobile/src/match/useIndoorHandover.ts           (lascia andare la registrazione anche per lei)
apps/mobile/src/activities/activityText.ts           (a turno: isIndoorMatchRun ai cinque sport)
apps/mobile/src/about/content/{it,en,de,es,fr}.ts    (a turno: la parentesi approvata il 2026-12-16)
site/privacy/index.html, site/privacy/{it,de,es,fr}/index.html  (rigenerate da make_privacy.mjs)
```

Fuori dalla D1b-A: il post di una partita al chiuso dei tre sport nel Feed
(è della parte G, come il post del basket all'aperto).

**La frase della privacy** (approvata dall'utente il 2026-12-16, «Sì,
approvo», alle cinque colonne in chiaro): nella frase già approvata il
2026-12-05 cambia solo la parentesi:

| | adesso | proposta |
|---|---|---|
| it | (calcio o calcetto con «Al chiuso» acceso) | (calcio, calcetto, basket, tennis o padel con «Al chiuso» acceso) |
| en | (football or five-a-side with «Indoors» on) | (football, five-a-side, basketball, tennis or padel with «Indoors» on) |
| de | (Fußball oder Futsal mit «In der Halle» eingeschaltet) | (Fußball, Futsal, Basketball, Tennis oder Padel mit «In der Halle» eingeschaltet) |
| es | (fútbol o fútbol sala con «Bajo techo» activado) | (fútbol, fútbol sala, baloncesto, tenis o pádel con «Bajo techo» activado) |
| fr | (football ou futsal avec «En salle» activé) | (football, futsal, basket, tennis ou padel avec «En salle» activé) |

**Cosa resta dopo la D1b** (in ordine): il passo del server con la
D1b-S (del Coordinatore, col sì dell'utente; nessuna migrazione); le foto
dal simulatore delle schede con «Indoors» (turno del simulatore); il
controllo App Privacy del Coordinatore; l'accensione dei sei sport
insieme (`MATCHES_ON`, `COURT_MATCHES_ON`).

### La partita nella pagina dell'attività: basket, tennis e padel (D3/H3, 2026-12-16)

L'utente il 2026-12-16: «vai avanti anche con la partita nella pagina
attività». Come per il calcio (B5e, scelta del 2026-12-05 «Sì, tasto
Partita»): sulla scheda di un'attività di basket, tennis o padel un tasto
«Match» apre una pagina con la partita salvata. Spenta dietro
`COURT_MATCHES_ON` (`courtOn.ts`): spenta, il tasto non c'è e a
`/me/court-matches` non parte nessuna richiesta.

**Cosa mostra la pagina** (titolo «Match», tasto «Done», come il calcio):

- **tutti e tre**: «Final score» con la tua squadra e l'avversario (o «Us»
  e «Them»), il risultato grande, sotto «Won» / «Lost» / «Tied»; sotto il
  risultato il ruolo (basket), il formato (tennis: «Singles» /
  «Doubles») o il lato (padel: «Left side» / «Right side»), se scelto;
- **basket**: «Points scored» coi punti propri (2 × «2 points» +
  3 × «3 points» + «Free throw»), i sei contatori coi loro segni
  (🏀 🎯 ☝️ 🙌 🤝 ✋), i tocchi col quarto e il minuto del quarto
  («🏀 2 points Q2 3'»);
- **tennis e padel**: il risultato sono i set vinti e persi; sotto, una
  riga per set («Set 1  6–4»), i quattro contatori (🎯 2️⃣ ⚡ 🤦), i tocchi
  col set e il minuto del set («🎯 Ace Set 1 5'»);
- un tocco aggiunto a fine partita con + / − (senza periodo) conta nei
  contatori ma non è nella riga dei tocchi, come nel calcio;
- **nessuna mappa**: la mappa di calore su un campo piccolo è una parte
  dopo; la pagina non ha posto per lei finché non c'è.

**Una partita al chiuso** (D1b): la partita sta comunque in
`/me/court-matches`, quindi la pagina è la stessa, senza differenze (non
c'è mappa in nessun caso). Km «(stima)» e battito restano sulla scheda
dell'attività, non nella pagina.

**Un `404`** (nessuna partita per quella corsa, o un server che non ha
ancora la rotta, prima del passo 52 con la `0124`): nessun tasto, nessun
errore a schermo, nessuna nuova richiesta finché la scheda non si riapre;
anche un `422`/rete giù/senza account → nessun tasto.

Deciso dall'agente su delega dell'utente:

- **file nuovi** (`useActivityCourtMatch.ts`, `CourtMatchPage.tsx`) accanto
  a quelli del calcio, che non si toccano (`MatchPage.tsx`,
  `useActivityMatch.ts`, i loro test); in `ActivityCard.tsx` solo il
  secondo tasto e la seconda pagina, accanto a quelli del calcio (i due
  tasti non possono esserci insieme: lo sport è uno);
- **la richiesta** parte solo per `basketball`, `tennis`, `padel`, con
  account e `COURT_MATCHES_ON` acceso (`GET /me/court-matches/{key}`, la
  funzione `fetchCourtMatch` della D2a); una risposta che arriva per
  un'altra scheda non si mostra;
- **i testi** sono tutti già nell'app (Allegato A, D2b, H2b): «Match»,
  «Final score», «Us», «Them», «Won», «Lost», «Tied», «Points scored»,
  «Q{number}», «Set {number}», i tocchi, i ruoli, «Singles», «Doubles»,
  «Left side», «Right side». Nessun testo nuovo, quindi nessuna domanda di
  traduzione;
- **niente «Share» col post della partita** per questi tre sport: il post
  e la Storia sono della parte G; «Share» della scheda resta il post
  dell'attività di oggi;
- il minuto di un tocco è quello del suo periodo (quarto o set), come
  nelle schede dal vivo: `floor(second / 60) + 1`.

**Criteri della D3/H3**:

- [x] Con `COURT_MATCHES_ON` acceso, account e partita: il tasto «Match»
      sulla scheda di basket, tennis e padel apre la pagina; senza
      partita (`404`), da spento, per un altro sport o senza account
      nessun tasto e (da spento) nessuna richiesta.
- [x] La pagina del basket: risultato, esito, ruolo, punti propri, sei
      contatori, tocchi col quarto e il minuto.
- [x] La pagina di tennis e padel: set vinti e persi, esito, formato o
      lato, i set coi game, quattro contatori, tocchi col set e il minuto.
- [x] Il calcio identico: `MatchPage.test.tsx`, `ActivityCardMatch.test.tsx`
      non toccati e verdi.
- [x] Test deterministici dei file nuovi; `noToFixed`, `textGuards`,
      `noHandFontSize`, `fixtureContract`; tsc, eslint, prettier.
- [ ] Foto dal simulatore della pagina di basket e di tennis (dati
      d'esempio, interruttore acceso solo in locale, mai committato), col
      turno del Coordinatore, mandate all'utente.
- [x] CI verde, «pronta» al Coordinatore.

File della D3/H3. Nuovi:

```
apps/mobile/src/match/useActivityCourtMatch.ts
apps/mobile/src/match/useActivityCourtMatch.test.tsx
apps/mobile/src/match/CourtMatchPage.tsx
apps/mobile/src/match/CourtMatchPage.test.tsx
apps/mobile/src/activities/ActivityCardCourtMatch.test.tsx
```

A turno, dal Coordinatore:

```
apps/mobile/src/activities/ActivityCard.tsx   (il tasto e la pagina)
```

Prima del codice: la H2b (#2313, `tennisText.ts`) in `main`, perché la
pagina usa i suoi testi e segni.

**Esito della D3/H3** (2026-12-18): PR #2334 unita a a2ee72bb
(2026-12-18 06:43Z), CI verde, diff uguale alla lista approvata (5 file nuovi + `ActivityCard.tsx`).
Nessun testo nuovo. Accordo del Coordinatore con la parte J (campo
piccolo): la mappa di calore la aggiunge J in `CourtMatchPage.tsx` dopo
che la #2334 è in `main`; qui nessun segnaposto. Le due foto dal simulatore
passano a L2 (decisione del Coordinatore, 2026-12-21), al suo turno di
simulatore coi campi accesi: con `COURT_MATCHES_ON` acceso solo in locale,
la scheda di un'attività di basket → «Match» → la pagina (risultato,
ruolo, «Points scored», sei contatori, tocchi coi quarti) e quella di
tennis → «Match» → la pagina (set vinti, «Doubles», i set coi game,
quattro contatori, tocchi coi set). Dati d'esempio: gli esempi del
contratto `court-match-request-basketball.json` e
`court-match-request-tennis.json`. Poi mandate all'utente.

**Cosa resta dopo la D3/H3**: l'accensione dei sei sport insieme
(`MATCHES_ON`, `COURT_MATCHES_ON`, dopo il passo 52 del server col sì
dell'utente), l'OTA, la prova sul telefono; il post e la Storia dei tre
sport (G); la mappa di calore sul campo piccolo; il giro di golf nella
pagina dell'attività è della parte C.

### Il golf (C, 2026-12-12)

L'utente il 2026-12-12: «vai avanti anche con il golf». Scelte di prodotto
già prese il 2026-12-04: 8 (scorecard, buche e par da OSM o a mano,
distanza dal green, km, tempo, battito, un tocco a colpo), 9 («Oggi» =
«Record your round», pagina «Rounds»), 11 (il post e i badge del golf
sono della parte G) e l'Allegato A. Il golf resta «Soon» finché i sei
sport non si accendono insieme (scelta 1).

Deciso dall'agente su delega dell'utente:

- **tabella e rotte proprie**: il giro sta in una tabella nuova
  `run_golf_rounds` (una riga per corsa di golf, si cancella con la corsa)
  e in un modulo nuovo `golf_rounds.py` con `/me/golf-rounds`, come
  `court_matches.py`: `run_matches`, `matches.py` e `court_matches.py`
  restano come sono, e un'app di oggi (OTA 41–43, 1.2.2), che non chiede
  mai `/me/golf-rounds`, non riceve mai un giro che non sa leggere. Il
  golf è già nel registro dalla parte A (senza forma, con la traccia):
  nessuna migrazione allarga `runs_activity_check`. Scartato «un giro
  dentro `run_matches`»: colonne vuote per tutti, e i controlli del calcio
  da piegare;
- **il giro**: 9 o 18 buche; per ogni buca giocata numero (1–18), par
  (3–6), colpi (1–20), putt (0 fino ai colpi), fairway preso (sì / no; solo
  par 4 e 5, vuoto se non segnato). Si può lasciare a metà: le buche
  salvate sono quelle giocate, al più quante il giro. Il campo: il nome e
  l'id di OSM quando viene da lì, altrimenti nulla;
- **green in regolamento** non si tocca: lo calcola il server dai colpi e
  dai putt (colpi − putt ≤ par − 2), come fa ogni scorecard; un tocco in
  meno a buca;
- **a fine giro** il server dà totale, par del campo giocato, sopra o
  sotto il par, putt, fairway presi su quelli possibili, green in
  regolamento, e quante buche birdie o meglio, par, bogey, doppio bogey o
  peggio;
- **la stagione** `GET /me/golf-rounds?from=&to=`: i giri coi loro
  totali; «Best round» e «Average to par» contano solo i giri finiti,
  quelli da 18 buche se ce n'è almeno uno, altrimenti quelli da 9 (un giro
  da 9 non si confronta con uno da 18);
- **buche, par e green da OSM sul server** (C2), come i campi da calcio
  (B5a, B8): il telefono non parla con Overpass; una richiesta per cella,
  tenuta su disco 30 giorni, lock, attesa breve, 503 con Overpass giù, 10
  richieste al minuto per account. Riusa le funzioni di `pitches.py`
  senza cambiarlo;
- **davanti, centro, dietro**: il centro è il punto in mezzo al green; il
  davanti e il dietro sono dove la linea della buca (dal tee al green, il
  suo ultimo tratto) entra ed esce dal green. Il server li calcola, il
  telefono misura solo la distanza dal GPS ai tre punti. Senza green in
  OSM la scheda della distanza non c'è (scelta 8: «solo dove OSM ha il
  green»);
- **il par ricordato** (scelta 8) sta sul telefono, per account: col campo
  di OSM per il suo id, senza per il luogo (un giro che parte entro 1 km
  dal precedente ritrova i par messi a mano). Nessun nome del campo da
  scrivere: nessun testo nuovo;
- **correggere un colpo**: «Undo» toglie l'ultimo tocco (colpo o putt), e
  nella scorecard di fine giro ogni buca ha colpi e putt con + / −, come
  i contatori del calcio (scelta 5);
- **l'interruttore** `GOLF_ON` in `apps/mobile/src/golf/golfOn.ts`,
  **spento**: a «Save» nessun giro si tiene e nessuna richiesta parte a
  `/me/golf-rounds` né a `/golf-courses`. Si accende con `MATCHES_ON` e
  `COURT_MATCHES_ON`, dopo i passi sul server;
- **la coda** come quella del basket: `404` aspetta (un'ora fra due
  richieste, finché il server non ha la migrazione), `422` cade, 30 giorni
  e 50 giri al più; «Discard» e il cambio account la dimenticano.

**C1 — server e contratto** (migrazione `0125`, dal Coordinatore il 2026-12-12):

- [x] La migrazione crea soltanto `run_golf_rounds` (nessuna tabella di
      prima cambia), coi controlli sul numero di buche e i limiti.
- [x] `PUT /me/golf-rounds/{key}` per una corsa di golf dell'account: 201
      la prima volta, poi 200 e sostituisce; 404 per una corsa che non c'è,
      di un altro o di un altro sport; 422 per buche ripetute, oltre il
      giro, putt più dei colpi, fairway su un par 3.
- [x] `GET /me/golf-rounds/{key}` col giro e i suoi totali (sopra il par,
      birdie, par, bogey, green in regolamento calcolati).
- [x] `GET /me/golf-rounds?from=&to=`: i giri dal più recente, i totali
      della stagione, il miglior giro e la media sul par (giri finiti, 18
      se ce ne sono); i giri senza traccia solo per un'app che li legge
      (`reads.py`, come le partite).
- [x] Calcio, calcetto, basket, tennis e padel rispondono come prima: i
      loro test non toccati e verdi.
- [x] Contratto in un file nuovo `packages/shared-types/src/golf.ts`, gli
      esempi, i test delle due parti (`fixtureContract.test.ts`: la lista
      del giro è letta solo dall'app della C3, fino ad allora in
      `NOT_READ_BY_THE_APP`).
- [ ] CI verde, «pronta» al Coordinatore; il passo del server è suo, col
      sì dell'utente.

File della C1 (nuovi salvo gli ultimi due):

```
services/api/migrations/0125_golf_rounds.sql
services/api/shaperoute_api/golf_rounds.py
services/api/tests/test_golf_rounds.py
packages/shared-types/src/golf.ts
packages/shared-types/fixtures/golf-round-request.json
packages/shared-types/fixtures/golf-round-list.json
packages/shared-types/test/golf.test.ts
services/api/shaperoute_api/matches.py      (install_matches: una riga)
apps/mobile/src/api/fixtureContract.test.ts (NOT_READ_BY_THE_APP)
```

`docs/API.md` («Golf round») e `docs/DATABASE.md` (la tabella) vanno sul
ramo docs, non nella PR.

**Dove è la C1 (2026-12-12)**: via del Coordinatore con la `0125`; **PR
#2308**, ramo `feat/TASK-552-c1-golf-rounds-server` (73b8dd1e, `main`
unito: #2303 aveva tolto `court-match-list` dallo stesso elenco). In
locale 87 pytest (`test_golf_rounds.py`, `test_court_matches.py`), ruff,
black, `golf.test.ts`, tsc, prettier; il jest dell'app (una riga di
`fixtureContract.test.ts`) alla CI, col Mac carico. Le quattro condizioni
del Coordinatore (stesse dipendenze di `/me/court-matches`, copia e
cancellazione, tetti su ogni lista e stringa, solo `CREATE TABLE`) sono
nel corpo della PR coi loro test. `matches.py`: l'import, una riga
`include_router` e il commento di `install_matches`. `docs/API.md`
(«Golf round») e `docs/DATABASE.md` (la `0125`) su questo ramo.

**C1, 2026-12-16**: rilettura del Coordinatore «non blocca»; dentro la PR
i due SHOULD-FIX: (S1) `golf-round.json`, la risposta di PUT e GET, provata
da `golf.test.ts` e dal test Python che la confronta con quella del
server; (S2) `course_name` su una riga (a capo, tab e caratteri di
controllo: 422, e un vincolo `[[:cntrl:]]` nella `0125`, non ancora in
`main`). `main` unito di nuovo; testa 073dbb02.

**C2, 2026-12-16**: via del Coordinatore con quattro condizioni
(posizione arrotondata e mai in un log o su disco, Overpass con tetto e
timeout, tetti sulla risposta, scritture atomiche). Pronta in locale sul
ramo `feat/TASK-552-c2-golf-courses` (24 pytest, `golf.test.ts`, tsc);
si spinge da `main` dopo la #2308. Deciso dall'agente su delega
dell'utente: punto arrotondato a 3 decimali (circa 100 m) appena arriva;
buche e green chiesti fino a 3 km dalla cella (un campo vicino può
allungarsi oltre il chilometro); risposta di Overpass letta fino a 8 MB;
al più 5 campi e 18 buche; un green più largo di 120 m non è un green;
la riga del log dice solo quanti campi, né il punto né la cella.

**C2, rilettura del Coordinatore (2026-12-16)**: PR #2319. Corretti nella
PR: una risposta di Overpass con «runtime error» (fuori tempo o memoria:
200 senza elementi) non si tiene come cella vuota; ogni scrittura
cancella le celle più vecchie di 30 giorni (la promessa della privacy);
ogni altro errore è 503 e la cella resta ferma 5 minuti; la lettura ha
15 s in tutto, non per singola lettura; ora del file tagliata al giorno
(non si incrocia coi log d'accesso); id del campo controllato. Tutto con
prove (100 pytest con giri e campetti).

**C2 in main (2026-12-17)**: #2319 unita (d55f4783). La riga privacy è la
#2310 (main unito a fa30213e, armata dal Coordinatore). **C2b**: gli stessi
due buchi in `pitches.py` (runtime error salvato come cella vuota, file
scaduti mai cancellati) corretti con le stesse prove, più l'ora del file
tagliata al giorno: #2330 «pronta» 3cff5bee. Resta per la C2 il passo sul
server (solo codice nuovo e riavvio, nessuna migrazione: Coordinatore e
sì dell'utente) e la copia del sito per la privacy.

**C2 — buche, par e green da OpenStreetMap** (nessuna migrazione):

- [x] `GET /golf-courses?lat=&lon=`: i campi da golf entro 1 km
      (`leisure=golf_course`), ognuno col nome e l'id di OSM e le sue buche
      (`golf=hole`: numero da `ref`, `par`), e per le buche col green
      (`golf=green` che contiene la fine della buca, o il più vicino entro
      60 m) i tre punti davanti, centro, dietro. Dal più vicino. Solo con
      l'account.
- [x] Una richiesta a Overpass per cella, su disco 30 giorni, anche vuota;
      lock 5 s, cella senza risposta lasciata stare 5 minuti, 10 al minuto
      per account (429), 503 `map_data_unavailable` quando Overpass non
      risponde: l'app chiede il par a mano e non mostra distanze.
- [x] Una buca senza `par` o senza `ref` valido resta fuori (si mette a
      mano); un campo senza buche resta col nome solo.
- [x] Test deterministici della geometria (davanti, centro, dietro) con
      Overpass finto; contratto ed esempio in `golf.ts`.
- [x] **La riga privacy**, chiesta all'utente nelle cinque lingue in
      chiaro: «Sì, approvo» (2026-12-16). La PR della privacy
      (`site/privacy*`, `apps/mobile/src/about/content/*`) la faccio io, a
      turno del Coordinatore; la copia del sito sul server è sua, col sì
      dell'utente.

**La riga privacy approvata** (2026-12-16, «Sì, approvo»):

| Lingua | Testo |
|---|---|
| it | Quando inizi un giro di golf, il nostro server chiede a OpenStreetMap (Overpass) i campi da golf entro circa un chilometro da dove ti trovi, con buche, par e green, per mostrarti il par e la distanza dal green. A OpenStreetMap arriva solo il riquadro della zona, mai chi sei o il punto esatto; la risposta resta sul nostro server 30 giorni ed è la stessa per chiunque giochi lì. La distanza dal green la calcola il tuo telefono, non il nostro server. Il giro (buche, colpi, putt, il nome del campo) resta salvato con l'attività nel tuo account e se ne va quando la cancelli. |
| en | When you start a round of golf, our server asks OpenStreetMap (Overpass) for the golf courses within about a kilometre of where you are, with their holes, pars and greens, to show you the par and the distance to the green. OpenStreetMap only receives the box of the area, never who you are or your exact spot; the answer stays on our server for 30 days and is the same for anyone playing there. Your phone works out the distance to the green, not our server. The round (holes, strokes, putts, the course's name) is saved with the activity in your account and goes when you delete it. |
| de | Wenn du eine Golfrunde startest, fragt unser Server OpenStreetMap (Overpass) nach den Golfplätzen im Umkreis von etwa einem Kilometer um deinen Standort, mit Löchern, Par und Grüns, um dir das Par und die Entfernung zum Grün zu zeigen. OpenStreetMap erhält nur das Rechteck des Gebiets, nie wer du bist oder deinen genauen Standort; die Antwort bleibt 30 Tage auf unserem Server und ist für alle gleich, die dort spielen. Die Entfernung zum Grün berechnet dein Telefon, nicht unser Server. Die Runde (Löcher, Schläge, Putts, der Name des Platzes) wird mit der Aktivität in deinem Konto gespeichert und verschwindet, wenn du sie löschst. |
| es | Cuando empiezas una vuelta de golf, nuestro servidor pide a OpenStreetMap (Overpass) los campos de golf a un kilómetro aproximadamente de donde estás, con sus hoyos, pares y greens, para mostrarte el par y la distancia al green. A OpenStreetMap solo le llega el recuadro de la zona, nunca quién eres ni tu punto exacto; la respuesta se queda en nuestro servidor 30 días y es la misma para cualquiera que juegue allí. La distancia al green la calcula tu teléfono, no nuestro servidor. La vuelta (hoyos, golpes, putts, el nombre del campo) se guarda con la actividad en tu cuenta y se borra cuando la eliminas. |
| fr | Quand tu commences un parcours de golf, notre serveur demande à OpenStreetMap (Overpass) les parcours de golf à environ un kilomètre de l'endroit où tu te trouves, avec leurs trous, pars et greens, pour t'afficher le par et la distance au green. OpenStreetMap ne reçoit que le rectangle de la zone, jamais qui tu es ni ta position exacte ; la réponse reste 30 jours sur notre serveur et est la même pour tous ceux qui y jouent. La distance au green est calculée par ton téléphone, pas par notre serveur. Le parcours (trous, coups, putts, le nom du terrain) est enregistré avec l'activité dans ton compte et disparaît quand tu la supprimes. |

File della C2: nuovi `services/api/shaperoute_api/golf_courses.py`,
`services/api/tests/test_golf_courses.py`,
`packages/shared-types/fixtures/golf-courses.json`; della C1
`golf_rounds.py` (la rotta), `golf.ts`, `golf.test.ts`;
`fixtureContract.test.ts`.

**C3 — l'app, i dati** (nessun testo, nessuna schermata):

- [x] `api/golfRounds.ts` e `api/golfCourses.ts`, con le guardie sugli
      esempi del contratto.
- [x] `golfState.ts`: le buche, un tocco = un colpo, il putt = un colpo e
      un putt, il fairway, «Undo» dell'ultimo tocco, + / −, il par da OSM o
      a mano, i totali, il corpo della richiesta.
- [x] `greenDistance.ts`: la buca in corso e la distanza dal GPS a
      davanti, centro, dietro.
- [x] `golfStore.ts` (il giro in corso in un file, per account),
      `parMemory.ts` (i par ricordati), `golfOut.ts` (la coda), tutto
      fermo con `GOLF_ON` spento; «Discard» e il cambio account
      (`activitiesDoor.ts`, `phoneOwners.ts`, a turno con H2).
- [x] Test deterministici di ogni file.

File della C3: nuovi `apps/mobile/src/golf/` (`golfOn.ts`,
`golfState.ts`, `greenDistance.ts`, `golfStore.ts`, `parMemory.ts`,
`golfOut.ts` coi loro test), `apps/mobile/src/api/golfRounds.ts`,
`apps/mobile/src/api/golfCourses.ts` coi test; poi
`fixtureContract.test.ts`, `activitiesDoor.ts`, `phoneOwners.ts`.

**C4 — l'app, le schermate** (spente):

- [x] Prima del giro: 9 o 18 buche, il campo trovato in OSM (o nessuno).
- [x] Dal vivo: «Hole {number}», «Par {number}» (o «Set the par»), il
      tasto grande dei colpi, il tasto dei putt, «Fairway hit» sui par 4 e
      5, «Undo»; la scheda «To the green» con davanti, centro, dietro solo
      se OSM ha il green.
- [x] A fine giro: la scorecard a griglia con + / −, totale, sopra o sotto
      il par, birdie, par, bogey; km, tempo, calorie (il battito no: nessuna
      fine partita dell'app ha la casella del battito, come il basket).
- [x] «Oggi»: «Record your round», «Last round», la settimana. «Rounds»:
      giri, «Best round», «Average to par», l'elenco.
- [x] La modalità nel guscio (`trainingMode.ts`, `App.tsx`) e la
      registrazione (`FreeRunScreen.tsx`) come per il basket, a turno.
- [x] Testi dell'Allegato A; quelli che mancano e tedesco, spagnolo e
      francese col sì dell'utente, prima del codice della C4 (2026-12-17).
- [x] Il golf resta «Soon»: nessun cambiamento visibile.

**Risposte dell'utente prima della C4 (2026-12-17, 07:00:38Z)**, una domanda
per volta:

1. **L'anno di «Rounds»**: «Anno solare» (gennaio–dicembre; a gennaio la
   pagina riparte da zero). Le partite restano agosto–luglio.
2. **I testi**: «Sì, approvo» per le due parti, mostrate in cinque colonne
   nella domanda.

Parte 1, Allegato A (inglese e italiano già approvati il 2026-12-04):

| Inglese | Italiano | Tedesco | Spagnolo | Francese |
|---|---|---|---|---|
| Rounds | Giri | Runden | Recorridos | Parcours |
| Last round | Ultimo giro | Letzte Runde | Último recorrido | Dernier parcours |
| Hole {number} | Buca {number} | Loch {number} | Hoyo {number} | Trou {number} |
| Par {number} | Par {number} | Par {number} | Par {number} | Par {number} |
| Strokes | Colpi | Schläge | Golpes | Coups |
| Putts | Putt | Putts | Putts | Putts |
| Fairway hit | Fairway preso | Fairway getroffen | Calle acertada | Fairway touché |
| Green in regulation | Green in regolamento | Green in Regulation | Green en regulación | Green en régulation |
| 9 holes | 9 buche | 9 Löcher | 9 hoyos | 9 trous |
| 18 holes | 18 buche | 18 Löcher | 18 hoyos | 18 trous |
| Set the par | Imposta il par | Par festlegen | Fijar el par | Définir le par |
| To the green | Al green | Zum Grün | Al green | Jusqu'au green |
| Front | Davanti | Vorne | Delante | Avant |
| Middle | Centro | Mitte | Centro | Milieu |
| Back of the green | Dietro | Hinten | Detrás | Arrière |
| Best round | Miglior giro | Beste Runde | Mejor recorrido | Meilleur parcours |
| Average to par | Media sul par | Schnitt zum Par | Media sobre el par | Moyenne par rapport au par |
| Birdie | Birdie | Birdie | Birdie | Birdie |
| Bogey | Bogey | Bogey | Bogey | Bogey |

Parte 2, testi nuovi:

| Inglese | Italiano | Tedesco | Spagnolo | Francese |
|---|---|---|---|---|
| Stroke | Colpo | Schlag | Golpe | Coup |
| Putt | Putt | Putt | Putt | Putt |
| Fairway missed | Fairway mancato | Fairway verfehlt | Calle fallada | Fairway manqué |
| Scorecard | Scorecard | Scorekarte | Tarjeta | Carte de score |
| Pars | Par | Pars | Pares | Pars |
| Birdies or better | Birdie o meglio | Birdies oder besser | Birdies o mejor | Birdies ou mieux |
| Bogeys | Bogey | Bogeys | Bogeys | Bogeys |
| Double bogeys or worse | Doppi bogey o peggio | Doppelbogeys oder schlechter | Dobles bogeys o peor | Doubles bogeys ou pire |
| Even par | In par | Par gespielt | Al par | Dans le par |
| Holes played | Buche giocate | Gespielte Löcher | Hoyos jugados | Trous joués |
| Rounds played | Giri giocati | Gespielte Runden | Recorridos jugados | Parcours joués |
| No course found nearby | Nessun campo trovato qui vicino | Kein Platz in der Nähe gefunden | No hay ningún campo cerca | Aucun parcours trouvé à proximité |
| Next hole | Buca successiva | Nächstes Loch | Hoyo siguiente | Trou suivant |
| Previous hole | Buca precedente | Vorheriges Loch | Hoyo anterior | Trou précédent |

**C3 e C4 in main / pronte**: C3 = #2340 (80601484). C4 = #2358
«pronta» a ddee2409 (2026-12-21): schermate in `apps/mobile/src/golf/`
(`GolfStart`, `GolfLive`, `GolfEnd`, `GolfToday`, `GolfPage`,
`GolfTabIcon`, `golfText`, `golfMode`, `useGolfRounds`, coi test
`GolfCards`, `GolfPages`, `golfModeShell`), più `App.tsx`,
`trainingMode.ts`, `FreeRunScreen.tsx` e il blocco «TASK-552 C4» in
it/de/es/fr. Con `GOLF_ON` spento il test `golfModeShell` controlla che
l'app sia quella di oggi (tab Feed · Draw · Messages · Explore · Profile,
nessuna pagina e nessuna richiesta del golf). «Birdie», «Bogey» e «Green
in regulation» (Allegato A) non sono usati dalle schermate: restano fuori
dalle tabelle finché un codice li usa (`tables.test` vieta chiavi
inutilizzate).

**Cosa resta dopo la C** (aggiornato 2026-12-21): i passi sul server (la
migrazione della C1, la rotta `/golf-courses` della C2: Coordinatore e sì
dell'utente) e la copia del sito per la privacy; le foto dal simulatore
della C4 (turno del Coordinatore); la condizione su Overpass qui sotto;
l'accensione di `GOLF_ON` **da sola, più tardi, dopo gli altri cinque
sport** (indicazione dell'utente del 2026-12-17 via la sessione degli
sport); il post e i badge del golf (G); i colpi dal polso (F).

**C5 — il budget di Overpass per golf e campetti** (solo server, nessuna
migrazione): `golf_courses.py` e `pitches.py` prendono dallo stesso
`overpass_budget.py` di `courts.py` (20 celle nuove al minuto per
processo, 300 s di pausa dopo un 429 o 504 di Overpass). Prima la cella
su disco, poi il budget, solo per una chiamata vera; senza budget 503 e
la cella non resta ferma. Test «una cella in cache non consuma budget».
#2389 «pronta» 2230004b (2026-12-22): con questa la condizione qui sotto
è soddisfatta nel codice; va sul server col passo 53 o 54.

**C6 — etichette e scorecard del golf** (solo app, `GOLF_ON` spento). Le
foto della C4 (2026-12-22, cinque schermate, chiaro e scuro) mostravano
«Birdie o meglio» e «Doppi bogey o peggio» tagliati e, nella scorecard,
due numeri per buca senza dire quali sono i colpi e quali i putt. Alla
domanda se correggerlo in una piccola PR l'utente ha risposto «Sì,
correggi» (2026-12-23). #2472 (3dee5811): «Colpi» e «Putt» sopra le due
colonne; a fine giro e nella pagina «Giri» birdie, par e bogey su righe
intere, che vanno a capo e non si tagliano. Nessun testo nuovo. File:
`GolfEnd.tsx`, `GolfPage.tsx` e i test `GolfCards`, `GolfPages`. Resta:
le foto delle due schermate al turno di simulatore, guardando anche i
caratteri grandi e il tedesco. In `main` dal 2026-12-23 (79be0d5a).

**C7 — il golf acceso solo nell'app di prova** (#2502, 1712f0af; ok del
Coordinatore il 2026-12-23, dopo «vai avanti anche con il golf»
dell'utente). `GOLF_ON = isPreview()`: sul canale `preview` il golf si
sceglie, nelle build degli store non compare. File: `golfOn.ts`,
`sport.ts`, `sport.test.ts`. Letto nel codice del server (ac106363, senza
chiamarlo): `PUT/GET /me/golf-rounds`, `GET /golf-courses` e la migrazione
0125 ci sono; una parola ignota dell'intestazione (`golf_badges`) è
ignorata senza errori. Mancano i badge (G5) e il budget di Overpass (C5):
passo 54. Se il server non risponde il giro resta sul telefono e riparte
da solo (`golfOut.ts`; il 404 si ritenta dopo un'ora, fino a 30 giorni).

**Prova del golf sul telefono** (app di prova, dopo l'aggiornamento che
porta la C7). Il giro salvato è **vero**: resta fra le attività e sul
profilo finché non lo si elimina.

1. Scegli lo sport **Golf** e tocca «Registra il giro».
2. Scegli 9 o 18 buche. Se sei vicino a un campo, compare il suo nome;
   altrimenti c'è «Nessun campo trovato qui vicino» e si gioca lo stesso.
3. Cammina qualche minuto. Segna colpi e putt su due o tre buche, cambia
   buca e prova «Annulla».
4. Ferma. Nella scorecard guarda i titoli «Colpi» e «Putt», correggi un
   numero con + e −, poi salva.
5. Apri «Oggi» e «Giri»: il giro c'è, coi colpi giusti.
6. Se vuoi, ripeti senza rete: il giro parte quando la rete torna.
7. Per cancellarlo: apri l'attività, tocca «…» e poi «Elimina corsa». Con
   lei si cancella anche il giro di golf, e non si torna indietro.

I badge del golf non si vedono ancora: arrivano col passo 54.

**C8 — l'accensione per tutti**: PR in bozza dopo la C7. Si unisce solo
dopo il passo 54, le foto, la prova qui sopra e il sì dell'utente.

**Condizione per accendere `GOLF_ON`** (rilettura della #2319, S3): un
tetto globale alle chiamate a Overpass per celle nuove, condiviso con i
campetti (`pitches.py`), e una pausa globale di qualche minuto dopo un
429 o 504 di Overpass. Oggi il tetto è solo per account (10 al minuto):
pochi account che girano celle nuove supererebbero l'uso corretto del
server pubblico. I buchi uguali dei campetti sono la C2b (#2330).

### I badge di basket, tennis e padel (G4, 2026-12-16)

L'utente il 2026-12-16: «vai avanti anche con i badge di basket e tennis»
(il padel va col tennis, scelta 11). Come la G3 del calcio: col sistema dei
badge che c'è (`badges.py`, `PROFILE_BADGES`, `BadgeRow`/`BadgesSection`),
in **una** PR (server, contratto e app), perché allungare `PROFILE_BADGES`
rompe il controllo dei tipi dell'app se la PR è divisa.

**I quattro badge** (scelta 11):

| Chiave | Sport | Quando si prende |
| --- | --- | --- |
| `twenty_points` | basket | una partita pubblicata con almeno 20 punti propri: 2 per ogni `two`, 3 per ogni `three`, 1 per ogni `free_throw` dei propri tocchi (`court_matches.own_points`) |
| `first_three` | basket | una partita pubblicata con almeno un tocco `three` |
| `first_set` | tennis, padel | una partita pubblicata con almeno un set vinto nella colonna `sets` (`us` > `them`) |
| `ten_aces` | tennis, padel | 10 tocchi `ace` in tutto, sommati sulle partite pubblicate |

**Come si contano** (deciso dall'agente su delega dell'utente):

- la stessa regola della G3 e dei disegni: solo corse registrate con MuW
  (`source = 'muw'`), pubblicate, viste da chi guarda (`shown_sql`), mai
  una nascosta dalla moderazione;
- **all'aperto e al chiuso**: punti, triple, set e ace sono tocchi, non
  metri stimati dai passi (in G3 solo «10 km in una partita» è
  all'aperto);
- ogni badge legge soltanto le partite del suo sport (`r.activity`), anche
  se i tipi di tocco non si sovrappongono;
- una partita di tennis senza `sets` non dà «primo set vinto»: il
  risultato senza set non dice chi ha vinto un set;
- nessuna tabella e nessuna migrazione: come gli altri, un badge viene e va
  con le partite pubblicate.

**Quando si vedono.** Restano nascosti finché i tre sport non sono accesi
(`COURT_MATCHES_ON`, oggi `false`): senza una partita di basket, tennis o
padel nessuno può prenderli e nessuno li vede. Nella propria sezione
«Badges», come la regola del 2026-12-08 per il calcio, quelli del basket
compaiono solo dopo la prima partita di basket registrata (o quando uno è
preso), quelli di tennis e padel dopo la prima di tennis o padel, ognuno
con la riga «come si ottiene». Per saperlo il profilo dà al proprietario
un campo nuovo, `match_sports` (gli sport delle partite registrate,
pubblicate o no; null agli altri, assente da un'API di prima).
`plays_matches` resta com'è (solo calcio e calcetto), così un'app di oggi
non cambia: deciso dall'agente su delega dell'utente. Un'app di oggi
ignora i quattro badge nuovi, che non conosce.

**Le app di oggi non ricevono niente di nuovo** (deciso dall'agente su
delega dell'utente, chiesto dal Coordinatore): come `photo_urls`
(ADR-0440), l'app dice `court_badges` in X-MuW-Reads, e solo mentre
`COURT_MATCHES_ON` è acceso. Non è un tipo di corsa: `reads.py` non
cambia. Senza `court_badges` `GET /users/{id}` risponde come oggi (prima,
10 e 50 partite di calcio e calcetto, niente dei quattro badge nuovi,
niente `match_sports`); con `court_badges` i quattro badge, i tre comuni
sui cinque sport e `match_sports` al proprietario. Le app di oggi (OTA
41–43, 1.2.2) quindi non vedono cambiare niente, neanche dopo
l'accensione. In più nella lista dei file: `apps/mobile/src/api/reads.ts`.

**«Prima partita / 10 / 50 partite».** Fino alla G4 contavano solo calcio
e calcetto. L'utente, «Sì, tutti e cinque» (2026-12-16 ~10:05Z): contano
insieme le partite dei cinque sport (scelta 11, «per tutti»). Cambia
quello che vede un'app di oggi solo dopo l'accensione dei tre sport (chi
gioca solo a basket ha «Prima partita» sotto il nome); con la lettura
`court_badges` qui sopra, solo nelle app nuove. Nella propria
«Badges» della nuova app i tre comuni compaiono dopo la prima partita di
uno qualunque dei cinque; primo gol, tripletta e 10 km solo dopo una di
calcio o calcetto (o quando uno è preso).

**I testi**, approvati dall'utente («Sì, approvo», 2026-12-16 10:02Z):

| Badge | Come si ottiene |
| --- | --- |
| en: 20 points in a match | Publish a basketball match with 20 points of yours. |
| it: 20 punti in una partita | Pubblica una partita di basket con 20 tuoi punti. |
| de: 20 Punkte in einem Spiel | Veröffentliche ein Basketballspiel mit 20 Punkten von dir. |
| es: 20 puntos en un partido | Publica un partido de baloncesto con 20 puntos tuyos. |
| fr: 20 points en un match | Publie un match de basket avec 20 de tes points. |
| en: First three-pointer | Publish a basketball match with a three-pointer of yours. |
| it: Prima tripla | Pubblica una partita di basket con un tuo tiro da 3. |
| de: Erster Dreier | Veröffentliche ein Basketballspiel mit einem Dreier von dir. |
| es: Primer triple | Publica un partido de baloncesto con un triple tuyo. |
| fr: Premier tir à 3 points | Publie un match de basket avec un de tes tirs à 3 points. |
| en: First set won | Publish a tennis or padel match with a set won. |
| it: Primo set vinto | Pubblica una partita di tennis o padel con un set vinto. |
| de: Erster Satzgewinn | Veröffentliche ein Tennis- oder Padelspiel mit einem gewonnenen Satz. |
| es: Primer set ganado | Publica un partido de tenis o pádel con un set ganado. |
| fr: Premier set gagné | Publie un match de tennis ou de padel avec un set gagné. |
| en: 10 aces | Publish tennis or padel matches with 10 aces of yours in all. |
| it: 10 ace | Pubblica partite di tennis o padel con 10 tuoi ace in tutto. |
| de: 10 Asse | Veröffentliche Tennis- oder Padelspiele mit insgesamt 10 Assen von dir. |
| es: 10 aces | Publica partidos de tenis o pádel con 10 aces tuyos en total. |
| fr: 10 aces | Publie des matchs de tennis ou de padel avec 10 de tes aces au total. |

**Criteri della G4:**

- [x] I quattro badge si prendono con le partite pubblicate del loro
      sport, all'aperto e al chiuso; non con una privata, una nascosta, una
      importata, una di un altro sport (`test_court_badges.py`).
- [x] 20 punti in una partita sì, 20 punti in due partite no; 10 ace in
      più partite sì; un set perso o nessun set no.
- [x] I badge del calcio e dei disegni rispondono come prima
      (`test_match_badges.py`, `test_profiles.py` verdi).
- [x] `PROFILE_BADGES` nel contratto dice gli stessi badge di `badges.py`,
      nello stesso ordine (il test della G3).
- [x] Nella propria «Badges» quelli del basket solo dopo una partita di
      basket, quelli di tennis e padel solo dopo una di tennis o padel, o
      quando uno è preso; un'API di prima (senza `match_sports`) non li
      mostra se non presi.
- [x] Un'app di oggi non vede cambiare niente prima dell'accensione.
- [x] Testi in cinque lingue approvati dall'utente, con l'ora del sì.
- [x] «Prima partita / 10 / 50» contano i cinque sport; primo gol,
      tripletta e 10 km restano del calcio.
- [x] CI verde, «pronta <sha>» al Coordinatore; #2323 in main 001f1c59.

**File della G4** (lista da far approvare al Coordinatore prima del
codice):

```
services/api/shaperoute_api/badges.py
services/api/shaperoute_api/profiles.py
services/api/tests/test_court_badges.py           (nuovo)
packages/shared-types/src/index.ts                (a turno)
packages/shared-types/fixtures/public-profile.json
packages/shared-types/test/accounts.test.ts
packages/shared-types/test/matchBadges.test.ts
packages/shared-types/test/courtBadges.test.ts    (nuovo)
apps/mobile/src/api/reads.ts
apps/mobile/src/profile/BadgeRow.tsx
apps/mobile/src/profile/BadgesSection.tsx
apps/mobile/src/profile/ProfileHome.tsx
apps/mobile/src/profile/MatchBadges.test.tsx
apps/mobile/src/profile/CourtBadges.test.tsx      (nuovo)
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts   (a turno)
```

**Dove si riparte (2026-12-16).** PR **#2323** in bozza, ramo
`feat/TASK-552-g4-court-badges` (ae7c9abd): server, contratto e app con i
test verdi in locale (pytest 55, shared-types 384, jest 57). Lista dei
19 file approvata dal Coordinatore (fork 7), con la lettura `court_badges`.
2026-12-17: main unito dopo la H2b (#2313) e la #2327, blocco i18n in
fondo alle quattro tabelle; rilettura del Coordinatore «non blocca».

**Esito G4 (2026-12-17).** #2323 in main a 001f1c59. Restano, in ordine:
1. il passo sul server 52 (del Coordinatore, col sì dell'utente): prima
   che un'app dica `court_badges`;
2. nessun OTA serve oggi: con `COURT_MATCHES_ON` spento l'app non dice
   `court_badges` e non cambia niente;
3. l'accensione va con quella dei tre sport (`COURT_MATCHES_ON` a `true`,
   PR dell'accensione): lì si gira anche il test di `reads.test.ts`, poi
   OTA e prova sul telefono (badge sotto il nome e in «Badges»);
4. i badge del golf con la parte C (G5).

**Restano dopo la G4**: il passo sul server (del Coordinatore, col sì
dell'utente), l'OTA, la prova sul telefono; i badge del golf vanno con la
parte C. Nella PR dell'accensione (`COURT_MATCHES_ON` a `true`) va girato
anche `apps/mobile/src/api/reads.test.ts` (il test «said only while their
sports are on», che oggi si aspetta `court_badges` assente): nota della
rilettura del Coordinatore su #2323.

Rilettura indipendente (Coordinatore, 2026-12-17, report
`out/coordinatore/review-2323.md`): «non blocca», le quattro condizioni
verificate; corretti nella PR i due «should-fix»: il confronto dei set
senza cast a intero (un set non intero non dà più 500) e il test della
risposta senza `court_badges` con le stesse letture.

### La partita dall'orologio (F, 2026-12-16)

L'utente il 2026-12-16: «vai avanti anche con l'orologio». Scelte già
prese il 2026-12-04: 4 (battito dall'orologio), 5 (gol e punti anche dal
polso, «con gli stessi tasti»), 8 (il colpo del golf con un tocco, prima
il telefono poi il polso). Tutto dietro gli interruttori che ci sono
(`MATCHES_ON`, `COURT_MATCHES_ON`, `GOLF_ON`) più uno suo,
`WATCH_MATCH_ON`, **spento**.

**Come parlano oggi telefono e Apple Watch** (letto in `main` il
2026-12-16): i messaggi di `watch/watchMessages.ts` e di
`WatchCore/WatchMessage.swift`, provati sullo stesso
`Core/Fixtures/messages.json`; un tipo che un lato non conosce viene
lasciato cadere (`unknownType`), quindi un tipo nuovo non vuole una
versione nuova del protocollo. La corsa del telefono e l'allenamento
dell'orologio vanno insieme (`useWatch.ts`): il telefono avvia
l'orologio col suo sport, pausa e fine valgono dai due lati, il battito
arriva ogni 5 s. L'orologio da solo (telefono lontano o spento) registra
per conto suo e a fine allenamento manda un file (`WatchTrack`,
`TrackOutbox`) che il telefono tiene in «My activities» e apre nella fine
della corsa (`watchRuns.ts`, `watchRunEnd.ts`). Nell'elenco degli sport
dell'orologio (`sports.json`) i sei sport di campo ci sono già, ma spenti:
hanno `onWatch: false` (rettifica del 2026-12-25), quindi l'orologio non li
offre e il telefono non lo sveglia per loro. Cinque li accende la F6c e il
golf la F6d, con la build nativa 1.3.0: vedi in fondo alla parte F6.

**Cosa vale con un OTA e cosa solo con la build nativa** (regola del
Coordinatore del 2026-12-07, `fingerprint.config.js`): `targets/watch/**`
non muove il fingerprint dell'OTA, ma l'app dell'orologio arriva agli
utenti solo dentro una build nativa nuova. Quindi:

- il lato telefono (leggere i tocchi dell'orologio, mandargli lo stato
  della partita) va con un OTA, ma da solo non fa niente: l'orologio di
  oggi (1.2.2) lascia cadere i messaggi nuovi;
- `WatchCore` (Swift puro, `swift test` in CI) si unisce a CI verde;
- le schermate dell'orologio (`targets/watch/App/*.swift`) restano in
  **bozza** finché non passano una compilazione sul Mac, nel turno del
  Coordinatore; poi `main`, e agli utenti con la build nativa dopo.

Deciso dall'agente su delega dell'utente:

- **Apple Watch prima, Wear OS dopo.** L'app Wear (TASK-527) non è
  ancora uscita: la sua build aspetta il taglio nativo. I tocchi sul
  polso Android sono una parte loro (F3) dopo la build Wear, con lo
  stesso protocollo (il ponte `WearLink` ha gli stessi metodi). Nel task
  file «TASK-545» è citato accanto a 527 come «l'orologio nel taglio
  nativo»: TASK-545 è la parte nativa di Wear OS e di Salute (con la
  build di 527), non dell'Apple Watch (Coordinatore, 2026-12-16).
- **Il telefono resta il padrone della partita.** La partita in corso
  sta nei file del telefono (`matchStore.ts`, `courtStore.ts`,
  `tennisStore.ts`, poi `golfStore.ts`); l'orologio non ne tiene una
  copia sua quando il telefono registra: manda tocchi, riceve lo stato.
  Così niente due verità da mettere d'accordo.
- **Tre messaggi nuovi**, senza cambiare la versione del protocollo:
  - `match` (telefono → orologio, con `sendMessage` a ogni cambiamento e
    quando l'orologio manda il suo stato): lo sport, i tasti in ordine
    (le chiavi dell'API: `goal`, `assist`, `yellow`, `red`;
    `two`, `three`, `free_throw`…; `ace`, `double_fault`, `winner`,
    `error`; per il golf quelle della C3), il conteggio di ognuno, il periodo e il
    suo inizio (per il minuto), il risultato noi–loro; per il golf la
    buca, il par e i colpi della buca. Il testo lo scrive l'orologio coi
    suoi `Localizable.strings` (presi dalle tabelle dell'app): nessun
    testo nel messaggio.
  - `matchTap` (orologio → telefono): un id (UUID), il tasto, l'istante
    del tocco sull'orologio. Il telefono lo applica con le funzioni pure
    che i tasti del telefono usano già (`tap`, `basketTap`, i tocchi del
    tennis, poi quelli del golf) e **all'istante dell'orologio**, non a
    quello di arrivo: il minuto è quello giusto anche se il messaggio
    arriva dopo. Un id già visto non conta due volte.
  - `matchUndo` (orologio → telefono): toglie l'ultimo tocco, come
    «Undo» del telefono, solo se è quello che l'orologio crede ultimo
    (l'id): un undo che arriva dopo un tocco del telefono non toglie il
    tocco sbagliato.
- **Come parte un tocco**: con il telefono raggiungibile,
  `sendMessage`; se non risponde, `transferUserInfo` (WatchConnectivity
  lo consegna appena può, in ordine). Lo stato sul polso si aggiorna
  subito da sé (+1 ottimista) e si riallinea col prossimo `match` del
  telefono.
- **I limiti dell'API** li tiene il telefono (`canAdd`, `basketCanAdd`…):
  un tocco oltre il limite (un terzo giallo) cade, e il `match` che
  segue lo riporta giusto sul polso.
- **Il periodo** (fischio, pausa, tempo dopo) non si comanda dal polso in
  F: pausa e fine dell'allenamento ci sono già, e una pausa della corsa
  non è un intervallo della partita. Si può aggiungere dopo, se l'utente
  lo chiede alla prova.
- **I file nuovi accanto a quelli che ci sono**: `watchMessages.ts` si
  allarga coi tre tipi (è dell'orologio, nessun'altra sessione lo tiene);
  la logica pura sta in `watch/watchMatch.ts`; i file della partita
  (`match*`, `basket*`, `tennis*`, `golf/*`) si toccano solo per montare
  il gancio, quando le loro sessioni li hanno lasciati.

**Il taglio nativo** (Coordinatore, 2026-12-16): ultima build iOS 1.2.2
(19), taglio ab213d42, fingerprint iOS 8abaeb92; il prossimo taglio non ha
data, lo decide l'utente. La F2 si aggiunge alla sua lista d'attesa (528 B,
527 Wear, 545 N1, 489 G2/C2b, 482 D, 586, 598 C/D, 599 C, 594 A2b, R8);
la F3 va con la build Wear di 527.

**Le parti**:

- **F1 — il telefono** (TypeScript, va con un OTA, spenta):
  - [ ] `watchMessages.ts`: `match`, `matchTap`, `matchUndo`, letti e
        scritti con le regole di sempre; esempi in un file nuovo
        `targets/watch/Core/Fixtures/match-messages.json` (non in
        `messages.json`, così il test Swift di oggi resta verde finché
        non c'è la F2a).
  - [ ] `watchMatch.ts` (puro): lo stato `match` da ogni partita in corso
        (calcio e calcetto, basket, tennis e padel; il golf quando la C3
        è in `main`); un `matchTap` o un `matchUndo` applicato alla
        partita, con gli id visti, all'istante dell'orologio, dentro i
        limiti.
  - [ ] `useWatchMatch.ts`: con la partita in corso e un orologio
        collegato manda `match` a ogni cambiamento, ascolta i tocchi e
        salva la partita come fanno i tasti del telefono.
  - [ ] `watchMatchOn.ts`: `WATCH_MATCH_ON = false`. Spento, nessun
        messaggio parte e nessun tocco si applica.
  - [ ] Montaggio del gancio dove vive la partita dal vivo (a turno).
  - [ ] Test deterministici di ogni file; i test di calcio, basket e
        tennis non toccati e verdi.
  **Esito della F1** (2026-12-16): PR #2322 (40587a8d), solo i file
  della lista; spenta. Il gancio non è ancora montato (turno a parte dopo
  H2b #2313 e C4). Scelte nel codice: il punteggio dei set sul polso conta
  solo i set chiusi (quello in corso non va a nessuno); il `match` riparte
  quando l'allenamento dell'orologio cambia fase, non a ogni suo stato
  (ogni 5 s); gli id dei tocchi visti si tengono per la partita sullo
  schermo (al più 400), non in un file.
- **F1b — l'orologio senza il telefono** (dopo la risposta dell'utente):
  i tocchi fatti sul polso in un allenamento solo dell'orologio viaggiano
  nel suo file (`WatchTrack`, campo nuovo facoltativo); il telefono, che
  apre quel file nella fine della corsa, li mette nella fine della
  partita già contati.
- **F2a — `WatchCore`** (Swift puro, si unisce a CI verde): i tre
  messaggi, i tasti di ogni sport, i tocchi in attesa con l'id, «Undo»,
  il campo dei tocchi in `WatchTrack`; test XCTest sugli stessi esempi
  della F1 (`match-messages.json` entra nei test Swift).
  **Esito della F2a** (2026-12-16): PR #2325 (bda78bb9), solo
  `targets/watch/Core`; `swift test` in locale 145 verdi, in CI il job
  «Watch / watch-core». `match-messages.json` è identico a quello della
  #2322. `Fixtures.swift` non è servito. Il campo `matchTaps` di
  `WatchTrack` si scrive solo con dei tocchi: il telefono di oggi lo
  ignora.
- **F2b — le schermate dell'orologio** (`targets/watch/App/`, **bozza**
  fino alla compilazione sul Mac col turno del Coordinatore; agli utenti
  con la build nativa): una pagina «partita» nel `TabView`
  dell'allenamento, prima delle metriche, per i sei sport; i tasti, il
  risultato, il periodo e il minuto; la vibrazione; i tocchi verso il
  telefono da `PhoneLink.swift`.
  **Stato della F2b** (2026-12-16): PR #2328 **in bozza** (9ebad6cc),
  costruita sopra la #2325. Aspetta la compilazione sul Mac col turno del
  Coordinatore; poi `main`, e agli utenti con la prossima build nativa
  iOS. I testi del tennis («Ace», «Double fault», «Winning shot»,
  «Error», «Set {number}») entrano in `watchTexts.ts` dopo la H2b
  (#2313) in `main`: fino ad allora il polso li scrive in inglese. Quando
  il telefono registra la partita, l'orologio mette i tocchi anche nel
  suo file: la F1b deve contarli solo se il telefono non ha registrato
  quella partita (o saltare gli id già visti).
- **F3 — Wear OS**: dopo la build Wear (TASK-527).

**F1c e F1b (2026-12-17)**. L'utente oggi: «vai avanti anche con
l'orologio»; calcio, calcetto, basket, tennis e padel si accendono ora,
il golf dopo da solo: il gancio non aspetta il golf.

- **F1c — il gancio**: `watch/useWatchLiveMatch.ts` (nuovo) porta la
  partita di `MatchLive.tsx`, `BasketLive.tsx` e `TennisLive.tsx` a
  `useWatchMatch` (una riga in ognuno) e i tocchi dal polso al loro
  `update`, che salva come i tasti del telefono. Solo la partita
  registrata: quella al chiuso senza registrazione (B6b) non ha
  l'allenamento dell'orologio. `useWatchMatch` manda la scheda quando
  cambia la partita, non a ogni disegno.
- **F1b — l'allenamento solo dell'orologio**: `watchTrack.ts` legge
  `matchTaps`; prima di aprire l'allenamento, `watchMatchSeed.ts` crea la
  partita del suo sport dai tocchi, se il telefono non ne ha già una di
  quella registrazione (così i tocchi non contano due volte quando il
  telefono ha registrato). I tocchi vanno senza minuto (il telefono non
  ha i tempi della partita); tennis e padel cominciano dal set 1 coi
  game nell'ordine. Senza GPS la fine non ritrova la partita (`belongsToRun`
  vuole i punti): i tocchi restano fuori, come oggi.
- **Le squadre** (risposta dell'utente, «Sì, così», 2026-12-17): la fine
  partita di oggi fa scrivere il risultato ma non i nomi delle squadre
  (si scelgono prima del fischio). In una partita solo-orologio: tocchi
  contati, risultato a mano, squadre vuote. I nomi si aggiungeranno dalla
  pagina della partita quando ci sarà la modifica: un task a parte, da
  chiedere al Coordinatore. Scartato «aggiungi le squadre alla fine».

**Stato F1b/F1c (2026-12-17 sera)**: F1b = #2346 (94b8d1b2), CI in
corso; il telefono tiene l'allenamento anche con `matchTaps` sbagliati e
lascia fuori solo i tocchi (l'orologio invece rifiuta il file: condizione
del Coordinatore). F1c = bozza #2352: gancio in `useWatchLiveMatch.ts` e
riga in `MatchLive.tsx`; le righe in `BasketLive.tsx` e `TennisLive.tsx`
dopo la #2336 in `main` (tocca gli stessi file), poi «pronta».

**2026-12-21**: F1b #2346 e F1c #2352 in `main`. I test F (108) passano
sul ramo della #2385 (un set non finito non conta). Golf sul polso (F4)
mandato al Coordinatore, in attesa del via: F4a telefono (`watchMessages`,
`match-messages.json`, `watchMatch`, `useWatchLiveMatch`, `GolfLive.tsx`
una riga, `watchMatchSeed`), F4b WatchCore (`MatchPad.swift`,
`WatchMessage.swift`), F4c app dell'orologio dopo F2b. Tasti: Colpo,
Putt, Fairway preso/mancato, Buca dopo/prima, Annulla; testi già tradotti.

**2026-12-21 sera**: golf sul polso F4a+F4b = #2395, «pronta» 5a5bc327
(una PR sola: `match-messages.json` lo leggono sia jest sia XCTest). Sul
polso uno spostamento di buca azzera i conti della buca e non si annulla;
un giro solo-orologio ha 9 o 18 buche secondo quanto è andato avanti il
polso, i par si mettono alla fine. Sessione archiviata. Restano: F2b
#2328 al turno Mac (dopo 627); F4c (parole del golf in `MatchView.swift`,
PR a parte in bozza, dopo F2b); build nativa, prova sul polso,
accensione; F3.

**2026-12-22**: F4 golf sul polso #2395 in `main` (21-12). Ripresa su «vai
avanti anche con l'orologio» dell'utente. Chiesto al Coordinatore il turno
Mac di F2b #2328 e mandata la lista F4c (`MatchView.swift`, `watchTexts.ts`,
i cinque `Localizable.strings`; nessun testo nuovo), in attesa del via. F4c
si apre da `main` dopo che #2328 vi è entrata.

**2026-12-22, compilazione sul Mac (turno del Coordinatore)**: F2b #2328
con `main` 69addd38 unito (testa 352fbb13): col golf entrato in
`WatchCore` (#2395) lo `switch` dei periodi in `MatchView.swift` non era
più completo, aggiunto il caso golf. F4c = PR #2415 (328ee78e, ramo
`feat/TASK-552-f4c-watch-golf-words`, sopra F2b, base `main`): le parole
dei sei tasti del golf, la buca sopra i tasti («Hole 3», anche senza
telefono) al posto del risultato noi–loro, colpo e putt contati, il
fairway segnato (● / ○), «‹» a sinistra e «›» a destra come sul telefono,
nessuna buca prima della 1 o dopo la 18, la scritta del tocco senza minuto
(uno spostamento mostra la buca nuova); sette testi già tradotti in
`watchTexts.ts` e nei cinque `Localizable.strings`, nessuno nuovo.
**Il target `watch` compila**: BUILD SUCCEEDED alla testa di F4c (che
contiene F2b), una sola `xcodebuild -project ios/MuW.xcodeproj -target
watch -sdk watchsimulator` dopo il prebuild, senza simulatore né
`pod install`, 26 s (script `tmp/TASK-552-f-compile-watch.sh`, ricetta di
TASK-586; log `tmp/552-f-compile.log` sul disco T9). Nessun errore; un
avviso non di questa parte (`WorkoutManager.swift:407`). #2328 e #2415 unite
in `main` dal Coordinatore il 2026-12-22 (i `Localizable.strings` della
F4c, scritti a mano nell'ordine di `watchTexts.ts`, verificati dal job
mobile).

Deciso dall'agente su delega dell'utente (F4c): sul polso il golf non
mostra il totale dei colpi né lo scarto dal par (la scheda non dice se i
par delle buche giocate sono tutti noti); si vede alla prova sul polso se
serve.

Difetto visto e corretto (via del Coordinatore, 2026-12-22): un messaggio
del polso che non cambia la partita non riceveva una scheda di ritorno
(`useWatchMatch.ts` la mandava solo se la partita cambia), quindi il polso
restava sbagliato fino al cambiamento dopo: un terzo giallo, un tocco già
contato, un «Undo» del polso arrivato dopo un tocco del telefono. PR
**#2424** (2a6602c8, ramo `fix/TASK-552-f5-watch-card-after-refused-tap`,
solo `useWatchMatch.ts` e il suo test): in quei casi il telefono rimanda
la scheda com'è. Rettifica: «buca successiva» all'ultima buca di un giro
da 9, segnalata come secondo caso, andava già bene (`goToHole` dà sempre
un giro nuovo, lo schermo lo salva e la scheda riparte con la buca 9); un
test lo fissa. #2424 in `main` (c0b77e26), test verdi in CI.

**Dove si riparte (2026-12-22, sera)**: tutta la parte F dell'Apple Watch
è in `main`, spenta (`WATCH_MATCH_ON = false`): F1, F1b, F1c, F2a, F4
(telefono e `WatchCore`), F2b #2328 (4370f988), F4c #2415 (664c5634), la
scheda di ritorno #2424 (c0b77e26). Il target `watch` compila (F2b + F4c,
2026-12-22); i `Localizable.strings` della F4c e i test della #2424 sono
passati in CI. Niente è stato provato su un orologio vero. Restano, ognuno
col sì dell'utente chiesto dal Coordinatore: (1) la build nativa con
l'orologio (taglio chiesto dall'utente il 2026-12-22); (2) la prova sul
polso con un iPhone vero, i sei sport — da guardare nel golf: solo «Hole
N» sopra i tasti, il fairway ● / ○, «‹» e «›»; (3) l'accensione
`WATCH_MATCH_ON` coi sei sport, poi OTA; (4) F3 Wear OS dopo la build
Wear (TASK-527). #2203 (586 B2) tocca lo stesso `WorkoutManager.swift` e
si riallinea su `main`.

**2026-12-23, buco con la schermata di gioco (parte N)**: `play/PlayRun.tsx`
usa `useMatchUnderWay`/`useBasketUnderWay`/`useTennisUnderWay` e le
tavole direttamente, senza `MatchLive`/`BasketLive`/`TennisLive`, dove sta
il gancio: con `COURT_PLAY_ON` (#2485) il polso non riceverebbe la scheda
né i tocchi. Lista F1d al Coordinatore (tre righe `useWatch…` in
`FootballRun`, `BasketRun`, `TennisRun` di `PlayRun.tsx` + un test nuovo),
in attesa del via; va in `main` prima di accendere `WATCH_MATCH_ON`.
F3 Wear OS si può fare senza la build Wear (`wear.yml` prova WearCore e
compila l'app di debug; il telefono raggiunge il Wear con lo stesso
`watchLink`): lista al Coordinatore, in attesa del via.

**Rettifica (2026-12-23, dopo il via del Coordinatore)**: il buco non
c'era. `PlayRun.tsx` chiama già `useWatchFootball`/`useWatchBasket`/
`useWatchTennis` in `FootballRun`, `BasketRun`, `TennisRun` dal primo
commit della parte N (05bd3d75); l'avevo letto su una copia vecchia. La F1d
è quindi solo un test: PR **#2500** (`PlayRunWatch.test.tsx`), con la
schermata nuova accesa e spenta, per calcio, calcetto, basket, tennis e
padel il gancio dell'orologio è montato una volta sola, mai due.
F3 Wear OS = PR **#2505** in bozza (solo `targets/wear/**`, spenta con
`WEAR_MATCH_ON = false`): messaggi della partita in WearCore sul file
condiviso `match-messages.json` (non cambiato), `MatchPad.kt`,
`MatchWords.kt`, i tocchi nel file dell'allenamento, `MatchPage.kt` dopo i
comandi; nessun testo nuovo (le parole sono quelle già tradotte dell'Apple
Watch). Compila `wear.yml`, niente Gradle sul Mac.

**Prova al polso** (per l'utente, sulla 1.3.0 di TestFlight prima che sia
pubblica: dalla build 20 `WATCH_MATCH_ON` è acceso da solo, parte F6c):

1. *Calcio*: sul telefono «Calcio», squadre, fischio del primo tempo.
   Sull'orologio apri l'allenamento: prima pagina con punteggio, «1st
   half» e i quattro tasti. «Goal»: vibra e mostra «Goal 3'» per un
   secondo; sul telefono il gol c'è col minuto giusto. «Undo»: sparisce
   su tutti e due. Intervallo dal telefono: l'orologio lo mostra.
2. *Basket*: in un quarto «2 points» e «3 points» dal polso; il telefono
   sale di 5.
3. *Tennis o padel* (a punti, parte F6): dal polso quattro volte «Us»: 15,
   30, 40, poi 1–0 nei game sopra i punti, uguale sul telefono. «Undo»:
   torna 40–0. Tre «Them» e un «Us»: 40–40 e vantaggio. «Ace»: la scritta
   per un secondo, i punti non cambiano. Chiudi un set: il set dopo comincia
   su tutti e due.
4. *Golf* (non nella 1.3.0, che esce senza golf): giro avviato sul
   telefono; dal polso «Stroke» due volte, «Putt», «›»: il telefono è alla
   buca 2 con 3 colpi alla 1; sopra i tasti «Hole 2»; fairway ● / ○.
5. *Telefono lontano*: telefono in un'altra stanza, due «Goal» dal polso,
   torna vicino: arrivano col loro minuto, una volta sola.
6. *Solo orologio*, all'aperto (senza posizioni il telefono non rifà la
   partita): «Calcio» avviato solo dall'orologio, due «Goal», fine;
   sul telefono la fine partita ha 2 gol, squadre vuote, risultato da
   scrivere. Poi «Padel» solo dall'orologio, un game e due punti, fine: sul
   telefono gli stessi game.
7. *Avviati dal telefono*, con MuW chiusa sull'orologio: «Padel» e poi
   «Calcetto». L'orologio deve aprirsi su quello sport, non su tennis e
   calcio.

Esito da scrivere qui; poi l'accensione col sì dell'utente via
Coordinatore.

**Le risposte dell'utente** (2026-12-16, una domanda per volta):

1. **I tasti sul polso** («Sì, tutti»): gli stessi del telefono. Calcio e
   calcetto Gol, Assist, Giallo, Rosso (2 × 2); basket i sei (2 × 3, col
   segno grande); tennis e padel in alto i game «Us» / «Them», sotto Ace,
   Doppio fallo, Vincente, Errore; golf «Colpo» grande e «Putt». Sopra il
   risultato noi–loro e il periodo col minuto; «Undo» (l'ultimo tocco)
   scorrendo in giù. Scartato «solo i principali».
2. **A ogni tocco** («Sì, così»): una vibrazione breve, la stessa per
   tutti i tasti, e per un secondo la scritta del tocco col minuto
   («Goal 23'»), poi torna la griglia; il conteggio sale subito. Un tocco
   che il telefono rifiuta (un terzo giallo) torna giusto da solo, senza
   avvisi. Scartato «senza vibrazione».
3. **Senza il telefono vicino** («Sì, così»): i tasti ci sono sempre. Col
   telefono che registra ma lontano, i tocchi aspettano sull'orologio e
   arrivano appena si riavvicina, col minuto giusto (`transferUserInfo`).
   Con l'allenamento solo dell'orologio, i tocchi viaggiano nel suo file:
   aperto sul telefono, la fine della partita li ha già contati, e
   risultato e squadre si scrivono prima di salvare (F1b). Scartato «solo
   col telefono».

Nessun testo nuovo: il polso usa quelli dell'Allegato A e delle parti
B3, D2b, H2b, C4 già approvati (anche «Us», «Them», «Undo», «Goal {n}'»).

File della F1 (nuovi salvo i primi due e il montaggio):

```
apps/mobile/src/watch/watchMessages.ts
apps/mobile/src/watch/watchMessages.test.ts
apps/mobile/targets/watch/Core/Fixtures/match-messages.json
apps/mobile/src/watch/watchMatchOn.ts
apps/mobile/src/watch/watchMatch.ts
apps/mobile/src/watch/watchMatch.test.ts
apps/mobile/src/watch/useWatchMatch.ts
apps/mobile/src/watch/useWatchMatch.test.tsx
```

Montaggio, a turno e dopo le sessioni che li tengono: il punto dove la
partita dal vivo ha il suo stato (`MatchLive.tsx`, `BasketLive.tsx`,
`TennisLive.tsx` della H2b, la scheda dal vivo della C4, oppure
`FreeRunScreen.tsx` se lo stato sta lì): si sceglie leggendo il codice in
`main` quando H2b e C4 ci sono, e si scrive nella lista al Coordinatore.

File della F2a: `WatchCore/WatchMessage.swift`, `WatchCore/WatchTrack.swift`,
nuovo `WatchCore/MatchPad.swift`, i test `WatchMessageTests.swift`,
`WatchTrackTests.swift`, nuovo `MatchPadTests.swift`, e `Fixtures.swift`
se serve per leggere il file nuovo.

File della F2b: nuovo `App/MatchView.swift`; `App/MuWWatchApp.swift`
(la pagina nel `TabView`), `App/PhoneLink.swift` (tocchi e
`transferUserInfo`), `App/WorkoutManager.swift` (lo stato `match`
ricevuto); i testi del polso: `apps/mobile/src/watch/watchTexts.ts` (le
chiavi già tradotte dell'app che il polso usa, col suo test) e i
`targets/watch/<lingua>.lproj/Localizable.strings` riscritti da
`scripts/watch-texts.sh`.

**Cosa resta dopo F** (a fine parte si aggiorna): la build nativa con
l'orologio (Coordinatore, sì dell'utente); la prova sul polso con un
iPhone vero; l'accensione `WATCH_MATCH_ON` insieme ai sei sport, poi OTA;
F3 dopo la build Wear.

### I punti dal polso per tennis e padel (F6, 2026-12-25)

Fino a qui «Us» e «Them» al polso davano un game intero, mentre dalla parte
N sul telefono si va a punti. Le due scelte dell'utente del 2026-12-25:

1. **Si va a punti anche al polso** («Sì, a punti - si punti», nella sessione
   del Coordinatore).
2. **La pagina** («Game in alto», sul bozzetto): grandi i game del set, sotto
   il set e i set vinti, poi le due metà «Us» e «Them» coi punti, «Undo», e
   scorrendo Ace, Doppio fallo, Vincente ed Errore. Scartato il bozzetto coi
   punti in alto. Nessun testo nuovo: «Advantage» e «Tie-break» sono già
   dell'app, aggiunti alle cinque lingue dell'orologio.

**Come funziona**

- Un tocco è un punto; game e set si chiudono da soli con le regole di
  `tennisState.ts` (15, 30, 40, vantaggio, tie-break a 7 sul 6-6, set a 6 con
  due di scarto oppure a 7; cinque set nel tennis, tre nel padel). Ace, doppio
  fallo, vincente ed errore contano il colpo e non danno il punto, come sul
  telefono.
- Col telefono che registra, il padrone resta il telefono: il tocco passa da
  `tennisPoint` e la scheda riporta il punteggio giusto. Senza telefono conta
  l'orologio, e il telefono rigioca i tocchi dal file dell'allenamento.
- «Undo» toglie l'ultimo punto, anche se aveva chiuso un game, un set o la
  partita: un passo solo, come negli altri sport.

**Scelte tecniche** (deciso dall'agente su delega dell'utente)

- La scheda ha un campo in più, facoltativo: `points`, i punti contati uno a
  uno (0, 1, 2, 3 sono 0, 15, 30, 40). `games` e `counts` restano i game.
- **Versioni miste**: scheda senza `points` (telefono vecchio) → il polso
  mostra i game e un tocco è un game, come prima; orologio vecchio → il campo
  nuovo lo salta. Una prova per parte. I tocchi di un file scritto da un
  orologio di prima della F6 si leggono, ma ognuno vale un punto: nel file
  niente li distingue, e nessun orologio in pubblico ne ha scritti.
- Prima del via dal telefono il polso conta lo stesso (la scheda può essere
  andata persa): se il telefono rifiuta il tocco, la sua scheda lo toglie.
- Un punto non ha la scritta di un secondo: si vede già nel punteggio.
- Il file dell'allenamento tiene fino a 2000 tocchi (erano 400): una partita
  lunga a punti ne perdeva l'inizio e tornava con un altro punteggio. Alla
  misura massima i tocchi pesano 158 kB (cinque ore di posizioni 943 kB) e si
  rigiocano in 16 ms, misurati sul Mac anche senza JIT, non su un iPhone.
- Le sequenze di tocchi stanno in un file condiviso nuovo,
  `Core/Fixtures/match-points.json`, letto da jest, XCTest e dai test Wear:
  parità, vantaggio, tie-break, set chiusi, «Undo» che riapre un game, un set
  e un tie-break. A parte perché il test Wear riscrive ogni esempio di
  `match-messages.json`.

**Le PR** (la F6a l'accende la F6c, su iPhone; la F6b resta spenta)

- **F6a** #2527: telefono e Apple Watch. In `main` 53d8cf58 (2026-12-25).
- **F6b** #2530: Wear OS. In `main` 108b31e2 (2026-12-25).
- **F6c** #2548: i cinque sport nell'elenco dell'orologio e l'interruttore dalla
  build 20. In `main` c4d637cf (2026-12-25).
- **F6d** #2557, **ferma in bozza: non si unisce e non si chiude**. Metteva anche
  il golf nell'elenco. Il 2026-12-27 l'utente ha deciso che golf e pilates non si
  accendono in MuW, e questo annulla il suo «accendi il golf per tutti» della
  stessa mattina. Ferma anche la C8 (#2510). L'orologio della 1.3.0 esce con
  calcio, calcetto, basket, tennis e padel.
- **F6e** #2577 (solo `App/MatchView.swift`): le parole lunghe dei tasti intere.
  In `main` 18391bd6.
- **F6f** #2585: l'orologio legge i messaggi del telefono anche senza i campi
  vuoti. In `main` af2ddf47 (2026-12-27).
- **F6g** #2586, **chiusa senza unire** (2026-12-27): il telefono avrebbe mandato
  i percorsi con testi vuoti, mai `null`. L'app pubblica non ne ha bisogno, vedi
  sotto.
- **F6h** #2603: la partita del telefono non ancora salvata non si perde quando
  si apre un allenamento dell'orologio, qualunque cosa se ne faccia. La prima
  versione (partita dell'orologio in memoria, davanti) è stata scartata il
  2026-12-27: lasciata quella fine e toccato «Record», la fine del telefono non
  trovava più il suo punteggio, e un accesso fatto in mezzo le perdeva entrambe. Com'è adesso:
  - l'archivio di calcio, basket e tennis non scrive mai sopra la partita della
    corsa che aspetta nel telefono: la mette in fila, nello stesso file
    (`match/matchWaiting.ts`), finché la sua fine la richiede o la corsa va via;
  - ogni schermata cerca la **sua** partita, prima dall'ora del primo punto GPS;
    una fine la mostra com'era, senza riaprirla;
  - dall'orologio: uno 0–0 mai toccato non nasconde più i tocchi, più vecchio o
    più nuovo; senza GPS si parte da una partita vuota propria; una falsa
    partenza di pochi minuti prima non si scambia per questa.
  L'orologio manda il suo allenamento **anche quando registra il telefono**
  (`WorkoutManager.deliver`): la stessa partita da tutti e due è un caso normale.
  Se cominciano insieme resta una sola, quella del telefono, e la prende il primo
  «Save». Nessuna domanda, nessun testo nuovo. Il golf resta fuori, spento: solo
  l'apertura dall'orologio non scrive più sopra il giro non salvato. Risolve anche
  il caso noto della TASK-702 («una partita del telefono … più recente»).
  (Deciso dall'agente su delega dell'utente.)

**Dove si riparte (2026-12-27)**
- *F6h*: #2603 è in **bozza**, da non unire finché non ha la versione nuova
  (ramo `feat/TASK-552-f6h-keep-phone-match`, commit 5c075c0f, spinto). Chiude
  i cinque punti della rilettura di a90daba4 (`out/coordinatore/review-2603.md`)
  e quello «mancava»; `App.tsx` non si tocca. Provata col corridore leggero: 90
  casi con le schede vere, 2 sull'app intera, 35 sbagli messi apposta e tutti
  presi, 600 giri a caso senza errori. **Mancano**: `tsc` e il jest vero (solo in
  CI), e un lettore sul delta da a90daba4. Un punteggio corretto a mano sulla fine
  dell'orologio si perde se, prima di salvarlo, si mostra la fine del telefono:
  accettato, i tocchi tornano. Strumenti in `out/TASK-552-f6h/`.
- *Poi*: la prova al polso su TestFlight.
- *Attenzione alla 1.2.3*: `WATCH_MATCH_ON` si accende da sola dalla build 20 del
  telefono (`watch/watchMatchOn.ts`). Se la build 20 è una 1.2.3 e non la 1.3.0,
  prima si alza la soglia.
- *Da decidere*: una partita al chiuso fatta solo con l'orologio, senza GPS, non
  si salva (`recordedRun` vuole due punti) e la sua fine mostra 0–0. Per padel e
  calcetto è un caso normale. La TASK-702 parte B copre solo palestra, yoga e
  stretching.

*Fermo col golf* (rilettura della #2599): senza una traccia del GPS, «Fine»
dall'orologio e poi «Riprendi» sul telefono lasciano l'orologio sul riepilogo.
Basterebbe rimandargli l'avvio (`useWatch.ts` e una riga nella domanda della
C10): l'orologio della 1.3.0 sa ripartire da lì (TASK-713).

**2026-12-25, compilazione sul Mac (turno del Coordinatore)**: il target
`watch` compila con la F6a da sola (4c69cfc5) e con la F6a e la F6c unite
(4c69cfc5 + c0b36dcf), `BUILD SUCCEEDED`.

**2026-12-25, simulatore (turno del Coordinatore, «Sì, usalo» dell'utente)**:
Apple Watch SE 3 da 40 mm, watchOS 27.

- *App vera* (F6a e F6c): la lista mostra i cinque sport, il golf no.
  L'allenamento però si chiude appena parte: la compilazione di prova è senza
  firma e le manca il permesso di Apple Salute. Non è un difetto dell'app.
  Firmarla dopo non basta, il simulatore non la apre: serve una compilazione
  con la firma locale (`CODE_SIGN_IDENTITY=-`).
- *Pagina di tennis e padel* (i file veri di `App/`, dentro un'app di prova
  senza allenamento): le scritte entrano in italiano, tedesco, spagnolo e
  francese; in inglese guardato solo il 40–30. Con tocchi veri: da 40–30 «Us»
  chiude il game, «Undo» lo riapre, 40–40, vantaggio e ritorno al pari; «Ace»
  mostra la sua scritta per un secondo e non dà il punto. L'utente ha visto le
  foto e l'ha approvata: «Sì, va bene» (2026-12-25).
- *Testo molto grande* (accessibilità): in tedesco «Doppelfehler» e
  «Gewinnschlag» si tagliano, in `MatchView.swift`. Non blocca la prova.
- *Golf, misurato e non visto* (2026-12-26, col carattere dell'orologio): sui
  40 mm si taglierebbero già col testo normale «Buca precedente», «Buca
  successiva», «Fairway mancato» e «Fairway getroffen». Li corregge la F6e, su
  due righe. (Deciso dall'agente su delega dell'utente.)
- *Non ancora visti*: le pagine di calcio, calcetto, basket e golf, il giro
  completo nell'app vera, un orologio vero.

**2026-12-26, secondo turno: una compilazione sola per l'orologio della 1.3.0**
(`main` 9e186c19 + #2577 22e08858 + #2203 94321833 + #2580 bac3eab9 + #2557
9527b36e, uniti in locale senza conflitti): `BUILD SUCCEEDED` con la firma
locale, `swift test` 172 su 172. Poi l'SE 3 da 40 mm:

- *F6e*: nessuna parola tagliata nelle cinque lingue, col testo normale e molto
  grande. La pagina di tennis e padel approvata è uguale punto per punto (14
  foto).
- *App vera*: partita di tennis dall'avvio al riepilogo, con gli 8 tocchi nel
  file dell'allenamento; aperte anche le pagine di calcio, basket e golf.
- *Telefono imitato* (un aggancio di prova chiama le stesse funzioni): la sua
  scheda si vede, un tocco rifiutato torna indietro da solo, un telefono senza
  punti mostra i game. #2203: una fine vecchia viene ignorata. TASK-713: dal
  riepilogo parte un avvio nuovo, non uno vecchio né uno di uno sport
  sconosciuto; sei allenamenti di fila, sei file salvi.
- *Difetto trovato*: la scheda di calcio non compariva. React Native toglie i
  campi vuoti di quello che il telefono spedisce, e l'orologio rifiutava una
  scheda senza `games` o `periodFromMs`: calcio, calcetto, basket e golf sempre,
  tennis e padel fuori da un set. Lo corregge la F6f, nei tre lettori.
- *La prova* (2026-12-27; `tmp/task-552-f6-photos/out/prova-campi-vuoti/`): un
  programma col React Native 0.86.3 compilato dell'app, il suo gestore dei
  moduli, Hermes e la classe vera di `react-native-watch-connectivity` stampa
  cosa riceve la libreria. `sendMessage` (la scheda della partita) la riceve
  senza `games` e `periodFromMs`; `transferUserInfo` (percorsi e preferiti)
  riceve un percorso senza `word` e senza la `street` di una strada senza nome.
  Col flag `enableModuleArgumentNSNullConversionIOS` acceso gli stessi campi ci
  sono, come `NSNull`. Passano dizionari, non testo JSON, e la libreria non li
  cambia.
- *Percorsi sull'orologio pubblico* (codice della build 19, `ab213d42`): un
  percorso senza `word` la 1.2.2 lo rifiuta. Con `""` al posto di `null` li legge
  tutti e la guida è la stessa lungo 1895 posizioni; su una strada senza nome le
  resta una riga bianca. I messaggi della partita la 1.2.2 non li conosce.
- **Non spiegato**: l'utente ha mandato una forma dalla 1.2.2 al suo Apple Watch
  ed è arrivata (2026-12-26, confermato il 27). Le due prove qui sopra dicono di
  no, e l'anello che manca non è stato trovato: non è il server (una forma ha
  `word` vuota), né una versione vecchia del messaggio, né la modifica della
  libreria di TASK-517. Vale l'orologio vero: «Send to watch» funziona. La F6f
  resta, accetta solo di più: serve se i campi mancano, non cambia niente se
  arrivano.
- *Ancora da vedere*: la scheda della partita da un iPhone vero a un orologio
  vero. È il passo 1 della prova al polso: avviato il calcio sul telefono, in
  alto sull'orologio ci sono punteggio e tempo.

File della F6a: `src/watch/` (`watchMatch.ts`, `watchMessages.ts`,
`watchTrack.ts`, `watchTexts.ts`, i loro test, `useWatchLiveMatch.test.tsx` e
il nuovo `watchMatchPoints.test.ts`), `src/match/tennisState.ts` (un commento)
e `tennisPoints.test.tsx` (un titolo); in `targets/watch/`: `WatchCore`
(`MatchPad.swift`, `WatchMessage.swift`, `WatchTrack.swift`, nuovo
`TennisScore.swift`, i test), `App/MatchView.swift`, nuovo
`App/TennisMatchView.swift`, i cinque `Localizable.strings`, nuovo
`match-points.json`. File della F6b: `targets/wear/` (`MatchPad.kt`,
`MatchWords.kt`, `WatchMessage.kt`, `WatchTrack.kt`, nuovo `TennisScore.kt`,
i test, `MatchPage.kt`). File della F6c: `src/watch/` (`watchSports.ts`,
`watchMatchOn.ts`, `waterOnWatch.ts`, `watchWake.ts`, nuovo `phoneBuild.ts`, i
test), `src/sports/fieldSportProfiles.test.ts`, `sports.json`,
`WatchSportsTests.swift`, `WatchWakeTests.swift`, e in `targets/wear/`
`Exercises.kt` col suo test.

**I cinque sport sull'orologio (F6c, #2548).** Fino al 2026-12-25 la pagina
della partita al polso non poteva comparire: i sei sport di campo erano in
`NOT_ON_WATCH` (`src/watch/watchSports.ts`), quindi l'orologio non li metteva in
lista, il telefono non lo svegliava per loro e un avvio mandato dal telefono
veniva lasciato cadere, con `WATCH_MATCH_ON` acceso o spento. `sports.json` sta
dentro l'app dell'orologio e un OTA non lo cambia: la PR deve entrare prima
della build 1.3.0, o la partita dal polso aspetta un'altra build. L'utente ha
detto: «sì, scrivi la PR per i cinque sport sull'orologio» (2026-12-25).

- Calcio, calcetto, basket, tennis e padel escono da `NOT_ON_WATCH`.
- **Il golf** resta fuori (F6d, ferma). Se un giorno arriva al polso vuole un suo
  numero minimo di build: dalla build 20 il telefono sveglierebbe un orologio che
  non lo conosce.
- `WATCH_MATCH_ON` è vero dalla build 20 del telefono in su
  (`MIN_PHONE_BUILD_FOR_MATCH`; la 1.2.2 è la 19). Il controllo è quello degli
  sport d'acqua, ora in `phoneBuild.ts`: legge il numero di build dell'app
  installata, mai quello dell'aggiornamento. Sulla 1.2.2 nessun OTA cambia
  qualcosa, su Android resta spento. Se una build 20 di produzione esce senza
  la F6c, il numero si alza. (Deciso dall'agente su delega dell'utente.)
- Wear OS legge lo stesso elenco: alla sua prima build offre anche i cinque,
  come allenamenti normali (`WEAR_MATCH_ON` resta spento). `Exercises.kt` dice
  l'esercizio di ognuno, come Health Connect sul telefono.
- Un allenamento dell'orologio senza tocchi si apre sul telefono con la partita
  vuota: il risultato si scrive alla fine.
- La prova al polso si fa sulla 1.3.0 di TestFlight, che ha solo l'utente. La
  1.3.0 diventa pubblica quando la prova va bene.

Da guardare nella prova: padel e calcetto avviati dal telefono. Per Apple
padel e tennis sono lo stesso allenamento (48), calcetto e calcio pure (41):
se il messaggio d'avvio arriva dopo 3 secondi (`WatchWake.waitS`) l'orologio
parte col primo dei due, e la sua pagina scarta la scheda dell'altro sport.

### Difetti trovati dalla scansione del 2026-12-05 (B7, B8)

La scansione del pomeriggio (`out/scan-2026-12-05/PROPOSTE.md`, «Da
passare ai task aperti»; sì dell'utente a tutta la scansione alle 12:12Z)
ha letto 9216f809. Tutti e quattro i difetti sono confermati su main
8f1765ff.

- **(a) «Annulla» e «−» lasciano il punteggio alzato.** `tap` e il «+»
  del riepilogo alzano «Noi» fino a gol + assist (`raiseScore`). `undoLast`
  e il «−» tolgono il tocco ma non abbassano il punteggio: un gol toccato
  per sbaglio salva «1–0 · Vinta». Correzione: la partita ricorda quanti
  punti ha alzato da sola e li toglie quando toglie il tocco. Un punteggio
  scritto a mano non si tocca.
- **(b) «Continua» dopo «Stop» chiude il tempo in corso.** `endMatch`
  chiude il tempo aperto all'ultimo punto della traccia. Tornando con
  «Continua», `useMatchUnderWay` toglie solo `endedMs`, e la partita va in
  «Intervallo» (o finisce, se era il 2° tempo). Il fischio dopo apre un
  tempo nuovo e i minuti di mezzo si perdono. Correzione: `endMatch`
  ricorda il tempo che ha chiuso e «Continua» lo riapre. Scelta
  dell'utente del 2026-12-05 («Sì, contano»): i minuti fermi contano nel
  tempo, come l'orologio dell'arbitro. Scartato «No, non contano».
- **(c) «Oggi» chiede solo la stagione in corso** (`matchSeasonOf`): dal
  1° agosto l'ultima partita sparisce e la settimana a cavallo si taglia.
  Correzione: `lastYearOf`, come «Oggi» delle uscite e dell'acqua.
- **(d) `GET /pitches` senza limite.**
  - Il lucchetto `_asking` è globale e senza scadenza: ogni richiesta di
    una cella nuova aspetta in fila le altre, ognuna fino a 15 s, e tiene
    un thread dell'API.
  - Usa lo stesso Overpass del motore, senza un limite per account e
    senza ricordare i fallimenti: un Overpass giù viene richiesto a ogni
    richiesta.
  - Correzione:
    - il lucchetto con un'attesa massima, poi 503;
    - un fallimento ricordato per cella per qualche minuto, poi 503 senza
      chiedere;
    - un limite per account (`RateLimiter` di `access.py`), poi 429.

**Esito della B7** (2026-12-05): PR #2106, unita a 803abfff, va
nell'OTA 38. La partita ricorda i punti alzati da sola (`raisedUs`) e il
tempo chiuso dalla fine (`closedAtEnd`, riaperto da `resumeMatch`). «Oggi»
chiede `lastYearOf`. Una partita salvata prima si carica come prima.

**Esito della B8** (2026-12-05): PR #2114, unita a d97ffdca, va sul
server con lo step 46. `GET /pitches`:
- aspetta chi sta chiedendo a Overpass al massimo 5 s (`LOCK_WAIT_S`),
  poi 503;
- lascia stare per 5 minuti una cella a cui Overpass non ha risposto
  (`MISS_KEEP_S`, anche una risposta senza elementi): 503 senza chiedere;
- accetta al massimo 10 richieste al minuto per account
  (`LOOKS_PER_MINUTE`, `RateLimiter` di `access.py`), poi 429
  `too_many_requests` con `Retry-After`.

Niente contratto nuovo (`too_many_requests` c'è già) e niente app: per
`usePitch.ts` ogni risposta che non è ok vuol dire «tocca due angoli».
Deciso dall'agente su delega dell'utente: 5 s, 5 minuti e 10 al minuto.

**Dove vanno** (deciso dall'agente su delega dell'utente):
- **B7, app**: (a), (b) e (c), prima della B6b, perché (a) e (b) rovinano
  dati salvati.
- **B8, server**: (d), dopo la #2093 in main, perché tocca anche
  `matches.py`.

### I badge del golf (G5, 2026-12-16)

L'utente il 2026-12-16: «vai avanti anche con i badge del golf». Scelta 11
(«Sì, così», 2026-12-04): golf = primo par, primo birdie, giro sotto i 100,
giro sotto i 90. Come la G3 e la G4: col sistema che c'è (`badges.py`,
`PROFILE_BADGES`, `BadgeRow`/`BadgesSection`), in **una** PR (server,
contratto e app). Il giro è quello della C1 (#2308, `run_golf_rounds`):
per ogni buca giocata `number`, `par`, `strokes`, `putts`, `fairway_hit`.

**I quattro badge:**

| Chiave | Quando si prende |
| --- | --- |
| `first_par` | un giro pubblicato con almeno una buca chiusa al par o meglio (`strokes <= par`) |
| `first_birdie` | un giro pubblicato con almeno una buca un colpo sotto il par o meglio (`strokes <= par - 1`: anche un eagle) |
| `under_hundred` | un giro pubblicato **di 18 buche, finito** (18 buche giocate), con meno di 100 colpi in tutto (99 al più) |
| `under_ninety` | lo stesso, con meno di 90 colpi (89 al più) |

**Come si contano** (deciso dall'agente su delega dell'utente):

- la stessa regola della G3, della G4 e dei disegni: solo corse registrate
  con MuW (`source = 'muw'`), pubblicate, viste da chi guarda
  (`shown_sql`), mai una nascosta dalla moderazione; nessuna tabella e
  nessuna migrazione, un badge viene e va coi giri pubblicati;
- primo par e primo birdie si prendono su **una buca qualunque** di un
  giro, anche lasciato a metà o da 9 buche: la buca è stata giocata
  davvero;
- «sotto i 100» e «sotto i 90» solo per un giro **da 18 buche finito**:
  sono i numeri del golfista sul giro intero; un giro da 9 o a metà non
  li dà (approvata dall'utente coi testi: la riga «come si ottiene» dice
  «18 buche»). Scartato «due giri da 9 sommati»: non è un
  giro;
- solo le corse di golf (`r.activity = 'golf'`) con la loro riga in
  `run_golf_rounds`: i colpi si leggono dal jsonb `holes` dentro la
  sottoquery di `badges_sql`, come i gol da `run_matches.events`;
- sotto i 90 vuol dire anche sotto i 100: si prendono insieme.

**Quando si vedono.** Restano nascosti finché il golf non è acceso
(`GOLF_ON`, oggi `false`): senza un giro salvato nessuno può prenderli e
nessuno li vede. Nella propria «Badges», come la regola del 2026-12-08 e la
G4, i quattro del golf compaiono solo dopo il primo giro di golf registrato
(o quando uno è preso), ognuno con la riga «come si ottiene». Per saperlo
si usa il campo della G4 `match_sports` (gli sport registrati, solo al
proprietario), che conterà anche `golf`. Un'app di oggi ignora i quattro
badge nuovi, che non conosce.

**Le app di oggi non ricevono niente di nuovo** (deciso dall'agente su
delega dell'utente, chiesto dal Coordinatore il 2026-12-16): come la
lettura `court_badges` della G4, l'app dice `golf_badges` in X-MuW-Reads,
e solo mentre `GOLF_ON` è acceso; `reads.py` non cambia. Senza
`golf_badges` `GET /users/{id}` risponde come con la sola G4: niente dei
quattro badge del golf, i giri di golf fuori da «Prima partita / 10 / 50»,
niente `golf` in `match_sports`. Con `golf_badges` i quattro badge, i giri
nei tre comuni e `golf` in `match_sports` al proprietario. Le app di oggi
e quelle della G4 non vedono cambiare niente, neanche dopo l'accensione.

**«Prima partita / 10 / 50 partite» e il golf.** L'utente con la G4
(«Sì, tutti e cinque», 2026-12-16 ~10:05Z) li fa contare sui cinque sport
a partita. Per il golf l'utente ha scelto «Sì, conta anche il golf»
(2026-12-16 ~10:10Z): un giro di golf pubblicato vale come una partita
per «Prima partita», «10 partite», «50 partite» (sei sport insieme). Le
righe «come si ottiene» di quei tre restano quelle approvate. Nella
propria «Badges» i tre comuni compaiono anche dopo il primo giro di golf.
Con la lettura `golf_badges` qui sopra, solo nelle app nuove col golf
acceso.

**I testi**, approvati dall'utente con le cinque lingue in chiaro («Sì,
approvo», 2026-12-16 ~10:08Z), insieme alla regola «sotto i 100 / 90 solo
per un giro da 18 buche finito»:

| Badge | Come si ottiene |
| --- | --- |
| en: First par | Publish a round of golf with a hole at par or better. |
| it: Primo par | Pubblica un giro di golf con una buca al par o meglio. |
| de: Erstes Par | Veröffentliche eine Golfrunde mit einem Loch auf Par oder besser. |
| es: Primer par | Publica una vuelta de golf con un hoyo al par o mejor. |
| fr: Premier par | Publie un parcours de golf avec un trou au par ou mieux. |
| en: First birdie | Publish a round of golf with a hole under par. |
| it: Primo birdie | Pubblica un giro di golf con una buca sotto il par. |
| de: Erstes Birdie | Veröffentliche eine Golfrunde mit einem Loch unter Par. |
| es: Primer birdie | Publica una vuelta de golf con un hoyo bajo par. |
| fr: Premier birdie | Publie un parcours de golf avec un trou sous le par. |
| en: Under 100 | Publish a full round of 18 holes in fewer than 100 strokes. |
| it: Sotto i 100 | Pubblica un giro intero di 18 buche in meno di 100 colpi. |
| de: Unter 100 | Veröffentliche eine ganze Runde mit 18 Löchern in weniger als 100 Schlägen. |
| es: Menos de 100 | Publica una vuelta completa de 18 hoyos en menos de 100 golpes. |
| fr: Moins de 100 | Publie un parcours complet de 18 trous en moins de 100 coups. |
| en: Under 90 | Publish a full round of 18 holes in fewer than 90 strokes. |
| it: Sotto i 90 | Pubblica un giro intero di 18 buche in meno di 90 colpi. |
| de: Unter 90 | Veröffentliche eine ganze Runde mit 18 Löchern in weniger als 90 Schlägen. |
| es: Menos de 90 | Publica una vuelta completa de 18 hoyos en menos de 90 golpes. |
| fr: Moins de 90 | Publie un parcours complet de 18 trous en moins de 90 coups. |

**Quando parte il codice**: dopo che la #2308 (C1) e la PR della G4 sono in
`main` (toccano gli stessi file), con la lista dei file approvata dal
Coordinatore; ramo da `origin/main`.

**Criteri della G5:**

- [x] Primo par e primo birdie su una buca di un giro pubblicato, anche da
      9 o a metà; un bogey non dà il par, un par non dà il birdie, un eagle
      dà il birdie (`test_golf_badges.py`).
- [x] Sotto i 100 / 90 solo con un giro da 18 finito: 99 sì e 100 no, 89
      sì e 90 no; 18 buche a metà no, un giro da 9 no.
- [x] Nessun badge da un giro privato, nascosto, importato, o di una corsa
      che non è golf.
- [x] I badge dei disegni, del calcio, di basket, tennis e padel rispondono
      come prima (i loro test verdi).
- [x] `PROFILE_BADGES` nel contratto dice gli stessi badge di `badges.py`,
      nello stesso ordine.
- [x] Nella propria «Badges» i quattro del golf solo dopo un giro di golf
      registrato o quando uno è preso; un'API di prima non li mostra.
- [x] Un'app senza la lettura `golf_badges` riceve lo stesso profilo di
      prima (nessun badge del golf, giri fuori dai tre comuni, niente
      `golf` in `match_sports`), anche dopo l'accensione.
- [x] Testi in cinque lingue approvati dall'utente, con l'ora del sì.
- [x] «Prima partita / 10 / 50» contano anche i giri di golf pubblicati.
- [ ] CI verde, «pronta <sha>» al Coordinatore.

**File della G5** (lista approvata dal Coordinatore il 2026-12-17; più
una riga di `courtBadges.test.ts` della G4, chiesta a parte):

```
services/api/shaperoute_api/badges.py
services/api/shaperoute_api/profiles.py
services/api/tests/test_golf_badges.py             (nuovo)
packages/shared-types/src/index.ts                 (a turno)
packages/shared-types/test/golfBadges.test.ts      (nuovo)
packages/shared-types/test/courtBadges.test.ts     (slice(9) → slice(9, 13))
apps/mobile/src/api/reads.ts, reads.test.ts        (golf_badges con GOLF_ON)
apps/mobile/src/profile/BadgeRow.tsx
apps/mobile/src/profile/BadgesSection.tsx
apps/mobile/src/profile/GolfBadges.test.tsx        (nuovo)
apps/mobile/src/i18n/it.ts, de.ts, es.ts, fr.ts    (a turno)
```

**Dove è la G5 (2026-12-21)**: **PR #2366**, ramo
`feat/TASK-552-g5-golf-badges`, armata dal Coordinatore a e4ad2ca1: si
unisce a CI verde (era tutta verde su 2892af1e). Ogni blocco di testi
nuovo in `main` la rimette in conflitto in fondo ai file delle lingue: si
unisce `main`, si tengono i blocchi degli altri prima del G5, e il nuovo
sha va al Coordinatore, che la riarma. Le chiavi dei
due badge del giro sono in parole, `under_hundred` e `under_ninety`, come
`twenty_points` e `ten_aces` (deciso dall'agente su delega dell'utente: il
test del contratto della G3 legge solo lettere e `_`); i nomi visibili sono
quelli approvati. Condizioni del Coordinatore, ognuna col suo test: senza
`golf_badges` la risposta resta com'è; una sola query per profilo con 1 o 6
giri; l'app dice `golf_badges` solo con `GOLF_ON`. In locale verdi i pytest
dei badge (golf, campo, calcio: 27), `npm test` di shared-types (403), jest
dei file toccati, guardie e i18n, tsc, ruff, black, eslint, prettier.

**Restano dopo la G5**: il passo sul server 54 (non il 53, già fissato), insieme
al golf C5, del Coordinatore col sì dell'utente; l'OTA; la prova sul
telefono con un giro vero, dopo l'accensione del golf.

### Disegna sul campo (I) — 2026-12-16

**Anticipo della scelta 10.** La scelta 10 diceva «dopo che i sei sport
sono usciti». Il 2026-12-12 l'utente: «vai avanti anche con il disegno sul
campo». La parte I parte quindi adesso, prima dell'uscita dei sei sport;
resta spenta dietro un interruttore suo finché l'utente non dice di
accenderla.

**Cosa è**: una piccola forma (cuore, stella, numero di maglia) da correre
sul prato di un campo che OpenStreetMap conosce (o toccato sui due angoli,
B5c), piazzata libera dentro il rettangolo del campo come la forma delle
ciaspole (TASK-413), girata col campo; la corsa finisce nel Feed come ogni
disegno.

#### Le misure (prima del codice, motore non toccato)

Banco e dati in `out/TASK-552-I/` della copia principale
(`RISULTATI.md`, `results/`). 65 campi da calcio e calcetto di OSM a
Levico Terme, Caldonazzo e Trento (23 col lato corto sotto 25 m, 19 fra 25
e 40, 23 da 40 in su) e i rettangoli 100×60 e 40×20. La forma è il
percorso; una corsa simulata con l'errore del GPS (σ 2 m buono, 4 m medio)
misurata con `metrics.hausdorff_similarity` del motore:

| rettangolo | forma | metri | σ 2 m | σ 4 m |
|---|---|---|---|---|
| 40×20 | cuore / stella | 57 / 64 | 0,60 / 0,68 | 0,22 / 0,38 |
| 40×20 | una cifra / due cifre | 83–198 / 196–408 | 0,83 / 0,92 | 0,69 / 0,84 |
| 60×40 | cuore / stella | 127 / 145 | 0,81 / 0,80 | 0,63 / 0,64 |
| 100×60 | cuore / stella | 198 / 225 | 0,86 / 0,90 | 0,72 / 0,81 |
| 100×60 | una cifra / due cifre | 291–694 / 688–1428 | 0,95 / 0,97 | 0,90 / 0,94 |

Sui campi veri, col GPS buono, cuore e stella sono riconoscibili
(Hausdorff ≥ 0,80) sul 100 % dei campi col lato corto da 40 m in su e su
**nessuno** dei campi da calcetto (lato corto sotto 25 m); i numeri di due
cifre su tutti. Tempo di calcolo: 0,08 ms per piazzare la forma.

Tre fatti per il motore:

- le cifre 0–9 **non ci sono** (solo le lettere A–Z): vanno disegnate e
  approvate a occhio, come ogni forma nuova (ADR-0036);
- `shape_similarity` (tolleranza 2 % del perimetro) boccia anche corse
  buone a questa scala, e `score_track` (40 m) dà 100 a tutto: sul campo
  la somiglianza del piano è 1 (la forma è il percorso, come la neve) e il
  punteggio della corsa vuole una tolleranza sua;
- le forme sono corte: 150–290 m cuore e stella su un campo grande.

#### Scelte tecniche (deciso dall'agente su delega dell'utente)

- **La forma è il percorso**, come sulla neve: nessuna rete, nessuna
  ricerca. Il motore riceve i quattro angoli del campo (quelli di
  `/pitches` o dei due tocchi) e piazza la forma il più grande possibile
  dentro il rettangolo, **2 m dentro le linee**, coi lati del campo:
  cuore e stella dritti sul lato lungo o sul corto, dove vengono più
  grandi; i numeri sempre dritti e leggibili dal lato lungo più vicino a
  chi chiede. Nessuna rotazione libera: il campo dà il verso.
- **Moduli nuovi, fuori dall'impronta del motore**: `pitch_shape.py` e le
  cifre (`numbers.py`, `numbers.json`) in un `PITCH_ONLY` di
  `route_store.py`, come `SNOW_ONLY`: nessun percorso tenuto cambia, la
  prova «stessi percorsi» (`test_same_routes`) passa senza riga in
  `SAME_ROUTES_AS`. Nessun tocco a `models.py`, `schemas.py`, `jobs.py`:
  `engine.zip` non cambia.
- **Le cifre**: a blocchi come le lettere «block», un tratto, ripercorse
  fino all'inizio (nessuna base sotto che le unisca e le confonda); il
  foglio delle cifre va all'utente prima della PR (ADR-0036).
- **La richiesta col campo** è una rotta sua, `POST /pitch-shape` (angoli,
  forma o numero), sincrona: il calcolo dura meno di un millisecondo, non
  serve la coda di `jobs.py`. Solo con l'account; nessuna chiamata a
  Overpass (gli angoli li ha già l'app).
- **Il punteggio della corsa** sul campo: tolleranza proporzionale alla
  forma, non i 40 m della strada; si misura nella parte app con la prova
  sul telefono, prima di mostrarlo. Finché non c'è, il disegno nel Feed
  esce senza punteggio.

#### Le scelte dell'utente (una per volta, prima del codice)

- **I-1 — i campi piccoli** (2026-12-16): alla proposta «sui campi col
  lato corto sotto 40 m solo i numeri» l'utente: «no anche parole»; poi,
  sulla proposta coi limiti misurati, «ok continua». Quindi: sui campi
  piccoli numeri e **parole fino a 4 lettere**; sui campi grandi (lato
  corto da 40 m) anche le forme e **parole fino a 8 lettere**. Una parola
  più lunga di quanto il campo permette: l'app lo dice prima di partire.
  Misura delle parole (`out/TASK-552-I/words.csv`, lettere del motore,
  «block» e «round»): una lettera si legge da circa 8 m di altezza (il GPS
  buono sbaglia di circa 3 m); 40×20: GO, CIAO, GOAL 0,84–0,90, lettere
  16–9 m; 100×60: CAMPIONI 0,95, lettere 13 m.
- **I-2 — quali forme** (2026-12-17): alla proposta «sui campi grandi
  cinque forme del catalogo, cuore, stella, pallone, coppa e medaglia,
  senza disegnarne di nuove» l'utente: «continua». Quindi le forme sono
  `heart`, `star`, `ball`, `trophy`, `medal` (già in `shapes/`). Misura
  (`out/TASK-552-I/results/catalog.csv`, GPS buono, Hausdorff, 60×40 →
  100×60): cuore 0,82 → 0,87; stella 0,81 → 0,90; pallone 0,84 → 0,91;
  coppa 0,88 → 0,92; medaglia 0,90 → 0,93.
- **I-3 — il numero di maglia** (2026-12-17): alla proposta «dopo il
  campo si sceglie "Numero" e si scrive col tastierino un numero da 1 a 99,
  senza lista né suggerimenti; vale su tutti i campi, anche i piccoli»
  l'utente: «Sì». Misura: i numeri a due cifre 100 % riconoscibili sui
  65 campi veri col GPS buono.
- **I-4 — dove si parte e come si salva** (2026-12-17): alla proposta
  «nella pagina Partite, accanto all'inizio della partita, un pulsante
  "Draw on the pitch"; poi il campo come per la partita (mappa o due
  tocchi), la forma, il numero o la parola, l'anteprima coi metri, "Start";
  la corsa si salva come **corsa** col suo disegno, non come partita, e nel
  Feed esce come gli altri disegni, senza punteggio per ora» l'utente:
  «Sì». Il testo del pulsante si chiede con gli altri testi della parte I3.

#### Le parti

Prima del codice di ognuna la lista al Coordinatore. Interruttore
`PITCH_DRAW_ON` (spento) nell'app.

**I1 — motore** (`feat/TASK-552-i1-pitch-shape-engine`), **a turno**
(coda del Coordinatore 2026-12-12: 533 G2b → 605 A1 → 601 A2 → 552 I); PR
che unisce l'utente, dopo una rilettura indipendente:

```
services/route-engine/route_engine/pitch_shape.py      (nuovo: plan_on_pitch(corners, shape | number) → RouteResult)
services/route-engine/route_engine/numbers.py          (nuovo: le cifre, come words.py legge letters_block.json)
services/route-engine/route_engine/numbers.json        (nuovo: le cifre 0–9, approvate a occhio)
services/route-engine/tests/test_pitch_shape.py        (nuovo)
services/route-engine/tests/test_numbers.py            (nuovo)
services/api/shaperoute_api/route_store.py             (PITCH_ONLY fra i file mai tenuti)
services/api/tests/test_pitch_fingerprint.py           (nuovo: nessun modulo che disegna altro li importa; impronta ferma)
apps/mobile/assets/engine/engine.zip                   (ricostruito per ultimo: contiene tutto il motore)
```

Stato 2026-12-21: **PR #2393** (testa 86b714da), CI verde, «pronta» al
Coordinatore. Impronta di codice 49a3e9ee2993 prima e dopo (PITCH_ONLY),
nessuna riga SAME_ROUTES_AS; `engine.zip` ricostruito coi soli 3 file nuovi.
La unisce l'utente **dopo il passo 53**. `plan_on_pitch` disegna anche le
parole (scelta I-1, lettere «block» di words.py) e rifiuta lettere o cifre
sotto 8 m.

- [ ] La forma sta tutta nel rettangolo ristretto di 2 m, il più grande
      possibile, coi lati del campo; chiusa, parte e finisce nello stesso
      punto; i metri sono la sua lunghezza.
- [ ] Un campo sotto la misura minima della scelta I-1 dà un errore suo
      (`PitchTooSmallError`), mai una forma illeggibile.
- [ ] Le cifre 0–9 come le ha approvate l'utente; i numeri da 1 a 99.
- [ ] Test deterministici (rettangoli finti, nessuna rete); la riga di
      comando `python -m route_engine.pitch_shape` per il banco.
- [ ] Prova «stessi percorsi»: `test_same_routes` verde, impronta ferma
      (`test_pitch_fingerprint`).

**I2 — API e contratto** (`feat/TASK-552-i2-pitch-shape-api`), dopo I1:

```
services/api/shaperoute_api/pitch_shapes.py            (nuovo: POST /pitch-shape)
services/api/shaperoute_api/matches.py                 (una riga: la rotta dentro install_matches, accanto a /pitches; a turno)
services/api/tests/test_pitch_shapes_api.py            (nuovo)
packages/shared-types/src/pitchShape.ts                (nuovo)
packages/shared-types/src/index.ts                     (una riga)
packages/shared-types/fixtures/pitch-shape.json        (nuovo)
packages/shared-types/test/pitchShape.test.ts          (nuovo)
docs/API.md                                            (la rotta)
```

- [ ] Angoli controllati come in `PUT /me/matches` (quattro, lati 15–130 m);
      forma fra quelle della scelta I-2 o numero 1–99; 422 altrimenti.
- [ ] Risposta: punti, metri, centro, rotazione; 422 `pitch_too_small`
      per un campo sotto la misura minima.
- [ ] Solo con l'account; limite di richieste come `/pitches`.

**I3 — app** (`feat/TASK-552-i3-pitch-draw-app` da main), **dopo il passo
54 sul server** (porta I2), in una sessione nuova al «turno tuo» del
Coordinatore. Lista approvata in linea di massima dal Coordinatore il
2026-12-23 (i turni sono nelle sue note):

```
apps/mobile/src/pitchDraw/pitchDrawOn.ts               (nuovo: PITCH_DRAW_ON = false)
apps/mobile/src/pitchDraw/PitchDrawScreen.tsx          (nuovo: il campo, la scelta forma/numero/parola, l'anteprima coi metri, «Start»)
apps/mobile/src/pitchDraw/pitchDrawRoute.ts            (nuovo: dalla risposta a un percorso da correre, salvato come corsa)
apps/mobile/src/api/pitchShape.ts                      (nuovo)
apps/mobile/src/pitchDraw/*.test.ts(x)                 (nuovi)
apps/mobile/src/match/MatchesPage.tsx                  (il pulsante «Draw on the pitch», solo con PITCH_DRAW_ON; a turno)
apps/mobile/src/api/fixtureContract.test.ts            (la fixture pitch-shape.json; a turno)
i18n                                                   (a turno)
+ la registrazione della schermata nel navigatore (da precisare leggendo main all'avvio)
```

Ordine: **prima del codice** i testi inglesi all'utente con de/es/fr/it in
chiaro (cinque colonne nella domanda); poi la lista precisa al
Coordinatore; poi il codice coi turni.

- [ ] Dopo il campo (OSM o due tocchi) la scelta della forma, l'anteprima
      sul campo coi metri, «Start».
- [ ] La corsa registrata esce nel Feed come ogni disegno; senza
      punteggio finché la tolleranza del campo non è provata.
- [ ] Testi in inglese col sì dell'utente; de/es/fr col sì dell'utente.
- [ ] Prova sul telefono su un campo vero (Levico o Caldonazzo) prima
      dell'accensione: la corsa vera deve somigliare al banco.

#### Cosa resta (2026-12-17)

- Scelte I-1…I-4 prese (sopra).
- **Cifre approvate** (2026-12-17, ADR-0036): sul foglio
  `out/TASK-552-I/results/digits.svg.png` (cifre a sette segmenti, un
  tratto, ripassato; nei numeri a due cifre il raccordo corre lungo la
  base) l'utente: «Sì, approvo». In I1 `numbers.json` le copia da
  `out/TASK-552-I/digits_sheet.py` (W = 0,6; GAP = 0,35).
- Dove si riparte: da questa sezione e da `out/TASK-552-I/RISULTATI.md`;
  la sessione del banco è chiusa il 2026-12-17.
- I1 **in main** (#2393, 64a502bc, 2026-12-21). I2 = **PR #2411** (testa
  0e87ea04, 2026-12-22): POST /pitch-shape, 422 `shape_not_drawable` (non
  `pitch_too_small`: niente schemas.py), tetto 2 s → 503; fixture anche
  `pitch-shape-request.json`. A CI verde vale «pronta»; revisione
  indipendente del Coordinatore prima del merge; sul server col passo 54
  o 55. **Aggiornamento 2026-12-23**: I2 in main (#2411 c8700522) con la
  correzione I2b (#2446 913343bd, 503 per un errore del motore); il passo
  54 (bozza) le porta sul server. Poi I3 (sopra); la prova sul telefono;
  l'accensione col sì dell'utente.

### Il campo piccolo: basket, tennis e padel (J, 2026-12-17)

L'utente il 2026-12-17: «vai avanti anche con il campo piccolo». È la
scelta 7 (il campo da OSM o da due tocchi, la mappa di calore a zone) sui
tre campi piccoli: basket 28 × 15 m, tennis 23,77 × 10,97, padel 20 × 10.
Dietro `COURT_MATCHES_ON`, spento.

#### Le misure (prima di decidere)

Tracce sintetiche di un'ora a 1 Hz (giocatore di padel sul lato sinistro
fra rete e fondo, tennista da fondo campo, playmaker di basket fra le due
metà; cambio di campo ogni 8 minuti in tennis e padel) con un errore GPS
realistico: deriva lenta (Gauss-Markov, 60 s) più uno scarto fisso per
partita più rumore. Tre casi: **buono** ~3 m (cielo aperto), **tipico**
~5 m, **scarso** ~8 m (reti, palazzi, orologio). 40 partite per caso.
Script e numeri: `out/TASK-552-small-court/` (`sim.py`, `fold.py`,
`skill.py`, `taps.py`) nella copia principale.

Due misure: **giusto** = quota del tempo che cade nella zona giusta;
**informazione** = quanto di quello che la mappa dice in più di «ovunque
uguale» è vero (1 tutto, 0 niente, sotto zero inventa). Riferimento: il
calcetto 40 × 20 con la griglia del calcio (12 × 8), già approvata.

| Campo, GPS tipico | 12 × 8 (come il calcio) | proposta | informazione 12 × 8 → proposta |
|---|---|---|---|
| calcetto (riferimento) | giusto 76% | — | 0,47 |
| tennis | 55% | mezzo campo 3 × 2: 88% | 0,38 → 0,79 |
| basket | 61% | mezzo campo 3 fasce: 91% | −0,03 → 0,45 |
| padel | 50% | nessuna griglia regge: mezzo campo 3 × 3 73%, 3 fasce 90% | −0,05 → al più 0,36 (3 fasce 0,17) |

Cosa dicono:

- con la griglia del calcio i campi piccoli **inventano**: sul basket e sul
  padel la mappa non dice niente di più di «ovunque uguale», e sembra
  precisa (zone da 2 × 2 m con un errore di 5 m);
- **il cambio di campo** (tennis e padel a ogni game dispari, basket a
  metà partita) rende le due metà quasi uguali: ripiegarle in una (girata
  di 180°, così destra e sinistra restano quelle del giocatore) non perde
  niente e raddoppia i punti per zona;
- **tennis**: a metà campo con 3 profondità × 2 lati l'informazione sale
  sopra quella del calcetto (0,79 contro 0,47): fondo campo / metà /
  rete, destra / sinistra;
- **basket**: tre fasce dal canestro alla metà campo, informazione 0,45,
  come il calcetto; più zone di così di nuovo inventano;
- **padel**: rete e fondo sono a 5–6 m, quanto l'errore del GPS; il campo è
  chiuso da vetro e rete metallica (riflessi) e spesso coperto. Nessuna
  griglia arriva al calcetto: **niente mappa** è l'onesto. Il lato lo dice
  già il ruolo («Left side» / «Right side»);
- **GPS scarso** (mediana di `accuracyM` delle posizioni della partita
  oltre 10 m): anche il tennis scende a 0,56 col p10 a 0,09 → niente mappa.

**Due tocchi su un campo piccolo** (`taps.py`): due angoli opposti e la
misura regolamentare dello sport danno due rettangoli possibili (uno lo
specchio dell'altro sulla diagonale); sceglie quello col lato lungo più
vicino alla direzione in cui la traccia si allunga: giusto 100% dei casi
in tutti e tre gli sport e in tutti e tre i GPS. Scartato il metodo del
calcio (rettangolo dalla direzione della traccia): nel padel la traccia
pende verso la diagonale (il giocatore cambia lato a ogni cambio di
campo) e il rettangolo esce storto.

#### La proposta all'utente (cambia quello che si vede rispetto alla scelta 7)

Tennis e basket: **mezzo campo** con le sue linee, la rete (o la metà
campo) sul lato destro, le due metà sovrapposte, poche zone grandi con la
**percentuale di tempo scritta dentro** (tennis 6, basket 3). Padel:
**nessuna mappa**. Nessuna mappa con un GPS scarso. Una riga sotto il
campo dice che le due metà sono sovrapposte (testo nuovo, con le cinque
lingue nella domanda). Immagine d'esempio:
`out/TASK-552-small-court/esempio-campo-piccolo.png`.

**Risposta dell'utente** («Sì, così», 2026-12-17): la proposta così com'è,
con il testo nuovo:

| Inglese | Italiano | Tedesco | Spagnolo | Francese |
|---|---|---|---|---|
| Both ends in one half | Le due metà in una | Beide Hälften in einer | Las dos mitades en una | Les deux moitiés en une |

I due tocchi riusano il testo che c'è («Tap two opposite corners of the
pitch»): in italiano, tedesco, spagnolo e francese dice già «campo»;
«court» in inglese sarebbe un testo nuovo, da chiedere solo se l'utente
lo vuole alla prova (deciso dall'agente su delega dell'utente).

#### Scelte tecniche (deciso dall'agente su delega dell'utente)

- **Il campo da OSM** con un endpoint nuovo `GET /courts?lat=&lon=&sport=`
  (modulo nuovo `courts.py`, che usa le funzioni di `pitches.py` senza
  toccarle): `leisure=pitch` con `sport=basketball|tennis|padel`, entro
  400 m, lati fra 8 e 45 m, una cella Overpass tenuta 30 giorni in
  `/app/data/cache/courts/`, 503 senza Overpass (si passa ai due tocchi).
  `/pitches` e il calcio non cambiano; `pitches.py` è anche della C2b
  (#2330).
- **Il campo scelto** è quello che contiene più tempo della partita, con
  un margine di 3 m (non 4: su un campo largo 10 m sarebbe metà campo);
  sotto metà del tempo dentro, due tocchi. Campi da tennis affiancati sono
  uguali e paralleli: sceglierne uno vicino sbaglia poco.
- **La griglia** si calcola a fine partita sul mezzo campo ripiegato (solo
  il tempo dei periodi, ogni punto pesato col tempo come `heatOf`) e si
  salva con la partita: `court` (quattro angoli e `osm` / `taps`) e
  `heat` (6 interi nel tennis, 3 nel basket) in `PUT
  /me/court-matches/{key}`. La colonna `heat` di `run_matches` oggi vuole
  96 valori (`0108`): una migrazione nuova allarga il vincolo a 96, 6 o 3
  secondo lo sport (numero dal Coordinatore). Il padel non manda mai
  `heat`.
- **File nuovi** accanto a quelli del calcio (`courtMap.ts`,
  `CourtHeat.tsx`, `useCourt.ts`, `api/courts.ts`), che non si toccano;
  i due tocchi riusano la mappa di `PitchCorners.tsx` se basta un
  parametro, altrimenti un componente nuovo.
- **Dove si monta**: a fine partita nelle schede `BasketEnd.tsx` e
  `TennisEnd.tsx`; nella pagina della partita (`CourtMatchPage.tsx`, della
  D3/H3) un solo elemento `<CourtHeatCells>` sotto il risultato, montato
  da chi arriva secondo, accordo tramite il Coordinatore.

#### Le parti (dopo la risposta dell'utente e il via del Coordinatore)

**J1 — server e contratto**: `courts.py` + test (Overpass finto), il
corpo della partita con `court` e `heat`, la migrazione, gli esempi in
`shared-types`. **J2 — l'app a fine partita**: campo da OSM, due tocchi,
la griglia, la scheda, «Save» col campo. **J3 — la pagina**: la mappa
salvata nella pagina della partita, dopo la D3/H3 in `main`.

Criteri:

- [x] Le misure scritte qui; la risposta dell'utente alla proposta.
- [ ] J1: `/courts` coi tre sport, `/pitches` uguale; `court` e `heat`
      accettati e resi, 422 col numero di zone sbagliato o `heat` nel
      padel; i test del calcio non toccati e verdi.
- [ ] J2: tennis e basket all'aperto con il GPS buono mostrano la mappa a
      fine partita; padel mai; GPS scarso o al chiuso niente mappa; i due
      tocchi col rettangolo regolamentare; spento, nessuna richiesta.
- [ ] J3: la pagina ridisegna la griglia salvata; senza griglia niente.
- [ ] Test deterministici della geometria (ripiegare, zone, due tocchi,
      soglia del GPS), delle schede e del server; guardie `noToFixed`,
      `textGuards`, `noHandFontSize`, `fixtureContract`; tsc, eslint,
      prettier; ruff e black.
- [ ] Foto dal simulatore col turno del Coordinatore, mandate all'utente.
- [ ] CI verde, «pronta» al Coordinatore.

File della J1 (server e contratto). Nuovi:

```
services/api/migrations/0128_court_heat.sql
services/api/shaperoute_api/courts.py
services/api/tests/test_courts.py
services/api/tests/test_court_match_heat.py
packages/shared-types/fixtures/courts.json
packages/shared-types/fixtures/court-match-heat.json
packages/shared-types/test/courtHeat.test.ts
```

Esistenti (della D1 + H1, finita): `services/api/shaperoute_api/court_matches.py`
(`court` e `heat` nel corpo e nella risposta), `services/api/shaperoute_api/matches.py`
(una riga in `install_matches` per `/courts`), `packages/shared-types/src/match.ts`
(i tipi e le costanti). A turno: `apps/mobile/src/api/fixtureContract.test.ts`.

File della J2 (l'app a fine partita). Nuovi:

```
apps/mobile/src/api/courts.ts
apps/mobile/src/api/courts.test.ts
apps/mobile/src/match/courtMap.ts
apps/mobile/src/match/courtMap.test.ts
apps/mobile/src/match/useCourt.ts
apps/mobile/src/match/useCourt.test.tsx
apps/mobile/src/match/CourtHeat.tsx
apps/mobile/src/match/CourtCorners.tsx
apps/mobile/src/match/CourtHeat.test.tsx
```

Esistenti (della D2/H2, finite): `basketState.ts`, `tennisState.ts` (il
campo e la griglia nella partita in corso e nel corpo, come `withPitch`
del calcio), `BasketEnd.tsx`, `TennisEnd.tsx` (la scheda sotto i
risultati) e i loro test `BasketCards.test.tsx`, `TennisCards.test.tsx`.
A turno: i quattro i18n (una chiave). `PitchCorners.tsx` e
`pitchCornersMapPage.ts` non si toccano: `CourtCorners.tsx` usa la loro
pagina della mappa.

File della J3: `apps/mobile/src/match/CourtMatchPage.tsx` (della D3/H3)
e il suo test, dopo la D3/H3 in `main`; o la monta la D3/H3 se arriva
dopo la J2 (accordo dal Coordinatore).

**Dove sono (2026-12-17)**: il Coordinatore ha dato il via alla J1 con la
migrazione **0128** e le regole del golf C2 (#2319). **J1 = PR #2338**
(bozza), ramo `feat/TASK-552-j1-courts-server`, 0b85c6f9: `/courts`,
`court` e `heat` nella partita (resi solo a chi dice `court_heat` in
X-MuW-Reads; una richiesta che non li dice tiene quelli salvati), 0128 che
allarga il vincolo a 96, 6 o 3 zone. File in più rispetto alla lista:
`overpass_budget.py` (deciso dall'agente su delega dell'utente: il budget
Overpass del processo, 20 celle nuove al minuto e 5 minuti fermi dopo un
429 o 504 di Overpass; per ora lo usa solo `/courts`); l'esempio della
partita si chiama `court-match-request-heat.json`. 158 test toccati verdi
in locale, ruff e black. Restano: una riga in `fixtureContract.test.ts`
(turno del Coordinatore) per `courts.json`, poi «pronta»; la frase
privacy chiesta all'utente (la PR privacy in coda dopo 603 C2); il passo
del server dopo il 52; poi J2, J3 (montaggio in `CourtMatchPage.tsx`
d'accordo col Coordinatore, che avvisa la D3/H3).

**Condizione di `GOLF_ON`** (Coordinatore, 2026-12-17): un solo budget
Overpass per processo. `golf_courses.py` e `pitches.py` adottano
`overpass_budget.py` (della J1) prima dell'accensione del golf.
`fixtureContract.test.ts` toccato al turno dato dal Coordinatore; #2338
pronta per la revisione (77070fa8). Per la J2: anche la D1b-A2
(local_242cd8ba) tocca `BasketEnd.tsx` e `TennisEnd.tsx`; chi unisce per
secondo unisce `main`.

**J2 (2026-12-17)**: bozza **#2351**, ramo
`feat/TASK-552-j2-court-heat-app` sopra la J1 (resta bozza finché #2338
non è in `main`). File come da lista; in più, ai turni del Coordinatore,
la chiave «Both ends in one half» in it/de/es/fr (761fb0d6) e `courts`
tolto da `NOT_READ_BY_THE_APP`. Scelte (deciso dall'agente su delega
dell'utente): un solo elemento `<CourtWhere>` nelle due schede, per
toccarle il meno possibile (la D1b-A2 le tocca anche lei); la posizione
va a `/courts` arrotondata a 3 decimali, il campo lo sceglie il telefono
con le sue posizioni; senza `accuracyM` nelle posizioni la mappa si
mostra. 90 test toccati verdi in locale, guardie, tsc, eslint, prettier.
Restano: le foto dal simulatore al turno del Coordinatore, la J3.

**La frase privacy** («Sì, approvo», 2026-12-17, alle cinque colonne in
chiaro nella domanda), da mettere uguale, carattere per carattere, nella
PR privacy della J (in coda dopo #2310 → D1b-A2 → 612 → 603 C2):

| | Testo |
|---|---|
| it | Quando registri una partita di basket o di tennis all'aperto, a fine partita il nostro server chiede a OpenStreetMap (Overpass) i campi di basket, tennis e padel nella zona di circa un chilometro dove hai giocato, per disegnare dove sei stato sul campo. A OpenStreetMap arriva solo il riquadro della zona, mai chi sei o il punto esatto; la risposta resta sul nostro server 30 giorni ed è la stessa per chiunque giochi lì. Se OpenStreetMap non ha il tuo campo, puoi toccarne due angoli sulla mappa. Il campo (i suoi quattro angoli) e il tempo passato in ogni zona restano salvati con la partita nel tuo account e se ne vanno quando la cancelli. |
| en | When you record a game of basketball or tennis outdoors, at the end our server asks OpenStreetMap (Overpass) for the basketball, tennis and padel courts within about a kilometre of where you played, to draw where you were on the court. OpenStreetMap only receives the box of the area, never who you are or your exact spot; the answer stays on our server for 30 days and is the same for anyone playing there. If OpenStreetMap does not have your court, you can tap two of its corners on the map. The court (its four corners) and the time spent in each zone are saved with the match in your account and go when you delete it. |
| de | Wenn du ein Basketball- oder Tennisspiel im Freien aufzeichnest, fragt unser Server am Ende OpenStreetMap (Overpass) nach den Basketball-, Tennis- und Padelplätzen im Umkreis von etwa einem Kilometer um den Ort, an dem du gespielt hast, um zu zeigen, wo du auf dem Platz warst. OpenStreetMap erhält nur das Rechteck des Gebiets, nie wer du bist oder deinen genauen Standort; die Antwort bleibt 30 Tage auf unserem Server und ist für alle gleich, die dort spielen. Wenn OpenStreetMap deinen Platz nicht kennt, kannst du zwei seiner Ecken auf der Karte antippen. Der Platz (seine vier Ecken) und die Zeit in jeder Zone werden mit dem Spiel in deinem Konto gespeichert und verschwinden, wenn du es löschst. |
| es | Cuando registras un partido de baloncesto o de tenis al aire libre, al final nuestro servidor pide a OpenStreetMap (Overpass) las pistas de baloncesto, tenis y pádel a un kilómetro aproximadamente de donde jugaste, para dibujar dónde estuviste en la pista. A OpenStreetMap solo le llega el recuadro de la zona, nunca quién eres ni tu punto exacto; la respuesta se queda en nuestro servidor 30 días y es la misma para cualquiera que juegue allí. Si OpenStreetMap no tiene tu pista, puedes tocar dos de sus esquinas en el mapa. La pista (sus cuatro esquinas) y el tiempo en cada zona se guardan con el partido en tu cuenta y se borran cuando lo eliminas. |
| fr | Quand tu enregistres un match de basket ou de tennis en plein air, à la fin notre serveur demande à OpenStreetMap (Overpass) les terrains de basket, de tennis et de padel à environ un kilomètre de l'endroit où tu as joué, pour dessiner où tu étais sur le terrain. OpenStreetMap ne reçoit que le rectangle de la zone, jamais qui tu es ni ta position exacte ; la réponse reste 30 jours sur notre serveur et est la même pour tous ceux qui y jouent. Si OpenStreetMap n'a pas ton terrain, tu peux toucher deux de ses coins sur la carte. Le terrain (ses quatre coins) et le temps passé dans chaque zone sont enregistrés avec le match dans ton compte et disparaissent quand tu le supprimes. |

**Aggiunta alla frase privacy** («Sì, approvo l'aggiunta», 2026-12-21, alla
tabella delle cinque lingue; il sì è arrivato dalla sessione madre «Sport
calcio padel tennis»). Il motivo: con la 552 L il campo e le zone si vedono
nel post. Nell'ultima frase, dopo «nel tuo account»:

| | Aggiunta |
|---|---|
| it | , li vede chi può vedere il post, come la traccia, |
| en | , seen by anyone who can see the post, like the track, |
| de | , wer den Beitrag sehen kann, sieht sie, wie die Strecke, |
| es | , los ve quien pueda ver la publicación, como el recorrido, |
| fr | , ceux qui peuvent voir la publication les voient, comme le tracé, |

La PR privacy (ramo `docs/TASK-552-j-privacy`, #2381)
è in main a cf4c1a8a.

**J2, foto del simulatore** (2026-12-22, iPhone 17, dati di prova, in
`out/TASK-552-j2-photos/shots/` del checkout principale): tennis con le 6
zone e «Le due metà in una»; basket con le 3 fasce; basket senza campo in
OpenStreetMap, con i due tocchi e la mappa che compare dopo il secondo; GPS
scarso, nessuna mappa. L'utente: «Sì, vanno bene». J1 (#2338) e la privacy
sono in main; la J2 (#2351) va «pronta» a CI verde. Restano la J3 (la mappa
nella pagina della partita, dopo D3/H3), l'accensione dei sei sport, l'OTA e
la prova sul telefono.

**J2 in main** a 31742f85 (2026-12-22). **J3 = PR #2437** (2f7ef9fa), con i 4
file approvati dal Coordinatore: `CourtMatchPage.tsx` mostra «Where you
played» con la mappa salvata (basket e tennis, mai padel); `reads.ts` dice
`court_heat` con `COURT_MATCHES_ON`, come terzo argomento di `says()` messo
in fondo, così le liste esatte di `reads.test.ts` restano vere; due test
nuovi. Niente testi, privacy o server nuovi. **Cosa resta**: l'accensione
dei sei sport (`MATCHES_ON`, `COURT_MATCHES_ON`) col sì dell'utente, l'OTA,
la prova sul telefono.

**J3 in main** a 6cf073c1 (2026-12-23), dopo la K (#2353, i cinque sport
accesi, 79a722f2): con l'interruttore acceso `court_heat` è entrato anche
nelle liste esatte di `reads.test.ts`, `readsIndoorCourt.test.ts` e
`accounts.test.ts` (7 file in tutto, approvati dal Coordinatore); il terzo
argomento di `says()` vale `courtOn` se non lo si passa. **Esito della parte
J**: J1, J2, J3 e la riga privacy sono in main e accesi. Restano l'OTA che
porta J2 e J3 sui telefoni e la prova sul telefono (basket e tennis
all'aperto, un campo che OpenStreetMap non ha).

**OTA 49 pubblicato** (2026-12-25, da d62ca915): J2 e J3 sono sui telefoni,
le mappe di calore dei campi piccoli accese per tutti. **Resta solo la prova
di Luca sul telefono.**

**Cosa resta dopo**: l'accensione dei sei sport (`MATCHES_ON`,
`COURT_MATCHES_ON`) dopo il passo del server con la migrazione (sì
dell'utente), la riga privacy per `/courts` (come quella della B5),
l'OTA, la prova sul telefono su un campo vero di tennis e di basket.

## Parte K — l'accensione dei cinque sport (2026-12-17)

Scelta dell'utente: «Accendi senza il golf». Si accendono calcio, calcetto,
basket, tennis e padel; il golf resta spento col suo `GOLF_ON`.
PR #2353, in main il 2026-12-22 (79a722f2) dopo il sì dell'utente al
Coordinatore («Sì, accendili»): `MATCHES_ON` e `COURT_MATCHES_ON` veri, `ready` per i
cinque sport in `settings/sport.ts`, `indoor_court` in fondo al
`this_app` di `fixtures/reads.json`. Prima di lei: passo 53 con L1 e M, J2
#2351, L2 #2371.

Resta: l'OTA 49 (sì dell'utente a parte, la fa il Coordinatore), poi la
prova dei set dal telefono scritta in «Il conteggio dei set». Spenti: il
golf (`GOLF_ON`) e la partita sull'orologio (`WATCH_MATCH_ON`).

## Parte L — la scheda di basket, tennis e padel nel Feed (2026-12-17)

Scelta dell'utente: «Sì, così». Basket: punteggio grande, Vinta/Persa/
Pareggio, le due squadre, i propri «Points scored», km · tempo. Tennis e
padel: set vinti grandi, il risultato, le squadre, la riga dei set «6-4
3-6 7-6», km · tempo. Al chiuso come il calcio. Il campo con la mappa di
calore quando c'è. Nessun testo nuovo.

- **L1 (#2363)**: `GET /drawings/{id}/court-match` (`court_match_posts.py`),
  contratto `CourtMatchPost`. Stessa 404 per non visto, inesistente e id
  senza senso; al chiuso solo con `indoor_court`; una query a post. Con
  `court_heat` anche `court` e `heat` (parte J1), il campo anche da solo.
  Una partita che non è di un campo (calcio rimasto dopo un cambio di
  sport) dà 404. Passo 53.
- **L2 (#2371)**: la tessera nel Feed e nella pagina del post; al chiuso
  senza partita, la tessera dello sport. In main (2c01bede).
- **Foto dal simulatore** (2026-12-21, turno del Coordinatore, iPhone 17,
  dati d'esempio, interruttore acceso solo in una copia locale): le
  tessere nel Feed (tennis; basket al chiuso e padel fermato a 6-4 2-1 =
  1–0) e le due pagine «Match» della D3/H3 (basket, tennis), in
  `out/task-552-l2/`. L'utente: «Sì, le foto della scheda vanno bene».
- **Mappa di calore sulla tessera** (#2371 a5408732): basket e tennis
  all'aperto mostrano il mezzo campo a destra del punteggio, come il calcio;
  padel e partite al chiuso mai. `court_heat` lo dice solo la chiamata della
  scheda. Foto dal simulatore il 2026-12-22 (`l2-feed-tennis-court.png`,
  `l2-feed-basket-court.png`). L'utente: «Sì, va bene».

## Il conteggio dei set (2026-12-21)

Scelta dell'utente: «Sì, correggi il conteggio dei set». Dalle foto del
padel al chiuso: una partita fermata a 2-1 nel secondo set si leggeva
«2–0 · Vinta».

**Regola.** Nei set vinti conta solo un set finito: 6 game con due di
vantaggio (anche lungo, 8-6 o 70-68) oppure 7-5 e 7-6 (tie-break). Un set a
metà si mostra com'è nella riga dei set e non conta per nessuno. Vinta,
Persa e Pareggio vengono dai soli set finiti: 6-4 2-1 è «1–0 · Vinta»;
6-4 3-6 2-1 è «1–1 · Pareggio»; 0-6 1-0 è «0–1 · Persa».

L'app conta così (`match/setsWon.ts`, usato da `tennisScoreOf` e da
`tennisRequest`); il server accetta questo conteggio e quello di prima
(ogni set in vantaggio), che le app vecchie mandano ancora. Le partite già
salvate restano come sono. Il server va col passo 53, prima di K.

**Sul server** dal passo 53 (2026-12-21, ac106363), insieme alla L1. Lo
script del passo non poteva provare il validatore, perché serve un account.

**Prova dell'utente dal telefono, subito dopo l'OTA 49** (con gli sport
spenti il padel non si registra):

1. Salvare una partita di padel fermata a 6-4 2-1. Deve risultare
   «1–0 · Vinta» e la partita si deve salvare senza errore.
2. Salvarne una a 6-4 3-6 2-1. Deve risultare «1–1 · Pareggio».

## La distanza da Salute al chiuso sulla 1.2.2 (2026-12-22)

Con l'accensione (K), la prima partita al chiuso apre il foglio di Apple
Salute per la distanza a piedi e di corsa e il battito
(`health/distanceReader.ts`, B6b). La frase del permesso di Salute della
1.2.2 nomina il battito ma non la distanza. Alla domanda «spegnere i km
stimati al chiuso fino alla 1.3.0?» l'utente ha risposto, a voce:
«continua e tienii», letto come «continua e tienili», poi confermato:
«no tielini non toglieli»; al Coordinatore: «No, accesa subito». Quindi
la distanza è accesa già con l'OTA 49 sulla 1.2.2: i km stimati restano,
come nella scelta «Accesa da subito». La frase di Salute che la spiega c'è
solo dalla 1.3.0 (B6b). La PR che la spegneva (#2442) è chiusa.

## Parte N — la schermata di gioco (2026-12-23)

Parole dell'utente dopo la prova: «tennis da rivedere i punti si segnano a 15
30 45...», poi «la registrazione è più per la corsa bisogna farla per il
tennis paddle», e per calcio, calcetto e basket «No, anche quelli».

- **Punti (tennis e padel)**: un tocco un punto, 15, 30, 40, game; sul 40 pari
  i vantaggi, uguali per i due sport (scelta «Vantaggi»); tie-break a 7 con due
  di scarto; «Undo» punto per punto. I punti restano sul telefono, al server
  vanno set e game; il game a metà non conta. Testi «Advantage» e «Tie-break»
  approvati in cinque lingue.
- **Schermata**: una famiglia sola per i cinque sport, senza passo, km e mappa
  mentre si gioca. Un bozzetto e una domanda per sport, poi N1 (impalcatura,
  tennis e padel), N2 (calcio e calcetto), N3 (basket). L'OTA 49 aspetta.
- **Approvazioni dell'utente (2026-12-23)**: i bozzetti dei cinque sport
  (tennis e padel alla seconda versione, dopo «bello si fallo più elegante»);
  i testi «My goal», «Mine» e «End quarter» in cinque lingue; le foto dal
  simulatore di tennis e padel e poi di calcio, calcetto e basket («Sì, vanno
  bene»). Prova sul telefono superata, con l'app di prova da 1641344b:
  «Provati, accendi», detto nella sessione del Coordinatore.
- **PR**: punti #2469 e N1 #2476 in main; N2 #2480 e N3 #2483 in main;
  accensione (`COURT_PLAY_ON`) #2485 in main dopo quel sì. I passi della prova: `out/task-552-n/prova-telefono.md`.
- **Punteggio dal vivo** (`match/play/liveScore.ts`): i punti toccati restano
  sul telefono e riempiono il risultato alla fine, che si può correggere. Il
  mio gol o canestro alza «Noi» una volta sola. Al server va quello di prima.
- **«Undo»** torna indietro un passo alla volta, fischi compresi: un tempo o un
  quarto chiuso per sbaglio riparte, col tempo passato contato dentro.
- **Prima del fischio e negli intervalli** gol, punti, falli e cartellini sono
  spenti e il tasto per ripartire è l'unico giallo pieno. Quello che manca si
  aggiunge alla ripresa o nella pagina finale.
- Il basket ha quattro quarti, senza supplementari: «End quarter» non porta il
  numero, così la frase regge in tutte le lingue.
- Schermi bassi: nel basket +1, +2 e +3 vanno in fila e il punteggio resta
  grande finché c'è posto. A 320 punti coi caratteri molto grandi la fila in
  basso va fatta scorrere.
- Basket in parità dopo il 4° quarto: i punti restano aperti fino a Stop, e
  un supplementare conta nel 4° quarto; il pareggio si può tenere.
- **OTA 49** pubblicato il 2026-12-25 (03:45Z, da d62ca915): le schermate dei
  cinque sport sono accese per tutti.
- **Resta**: il controllo dei set sul telefono dell'utente (padel fermato sul
  6-4 2-1 → «1–0 · Vinta»; 6-4 3-6 2-1 → «1–1 · Pareggio», salvati senza
  errori).
- **Orologio**: deciso il 2026-12-25, anche al polso si segna punto per
  punto (parte F6). Cosa serve perché nella 1.3.0 la partita si veda al polso
  è in fondo alla parte F6.

## Criteri di accettazione

- [x] Parte 0: le scelte 1–12 e 1 bis hanno una risposta dell'utente, scritta qui.
- [x] ADR-0436 passa da «Proposta» ad «Attiva» con le scelte.
- [ ] Ogni parte A–I ha la sua PR, coi criteri scritti qui prima del codice.

## File toccati

Parte 0:

```
docs/tasks/TASK-552.md
docs/DECISIONS.md
```

Le parti A–G: la lista si manda al Coordinatore prima del codice.

## Fuori scope

- Disegnare forme per questi sport (salvo la scelta 10, nella parte I).
- Pallavolo e beach volley: con lo stesso stampo, in un task loro.
- Statistiche di squadra fra squadre diverse, campionati, calendari di lega.
- Dati di persone che non hanno l'account.

## Esito

*(a fine task)*
