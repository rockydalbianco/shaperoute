# TASK-552 — Gli sport di campo: calcio, calcetto, basket, golf, tennis, padel

**Stato**: In corso · parte 0 chiusa il 2026-12-04 (tutte le scelte
dell'utente fatte); la parte A aspetta il via e il numero di migrazione
del Coordinatore, in una sessione nuova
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

**Resta**: il passo sul server con la `0101` (Coordinatore, col sì
dell'utente); poi la B1 (contratto e profili «Soon») in questa sessione o
in una nuova, col via e il numero di migrazione della B dal Coordinatore.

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
