# TASK-552 — Gli sport di campo: calcio, calcetto, basket, golf, tennis, padel

**Stato**: In corso · parte 0 (solo docs e domande all'utente) aperta il
2026-12-04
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
11. **Il post della partita** e i badge (prima partita, primo gol, 10 km in
    una partita, birdie). Proposta: nella parte G. *(chiesta il 2026-12-04)*
12. **I testi** dell'interfaccia: lista in un allegato quando le scelte
    sopra sono fatte.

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

## Criteri di accettazione

- [ ] Parte 0: le scelte 1–12 e 1 bis hanno una risposta dell'utente, scritta qui.
- [ ] ADR-0436 passa da «Proposta» ad «Attiva» con le scelte.
- [ ] Ogni parte A–G ha la sua PR, coi criteri scritti qui prima del codice.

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
